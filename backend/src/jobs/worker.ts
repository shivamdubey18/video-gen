import { Worker, type Job } from "bullmq";
import { redisConnection } from "../infrastructure/queue/connection";
import { PIPELINE_QUEUE, type PipelineJobName, type PipelineJobs } from "../infrastructure/queue/queues";
import { prisma } from "../infrastructure/db/prisma";
import * as renders from "../modules/renders/renders.service";
import { generateScriptFailed, generateScriptJob } from "./generate-script.job";
import { generateVoiceoverJob } from "./generate-voiceover.job";
import { renderVideoJob } from "./render-video.job";
import * as assets from "../modules/assets/assets.service";

type AnyJob = Job<PipelineJobs[PipelineJobName], unknown, PipelineJobName>;

async function processor(job: AnyJob) {
  switch (job.name) {
    case "generate-script":
      return generateScriptJob(job.data as PipelineJobs["generate-script"]);
    case "generate-voiceover":
      return generateVoiceoverJob(job.data as PipelineJobs["generate-voiceover"]);
    case "analyze-asset": {
      const data = job.data as PipelineJobs["analyze-asset"];
      return assets.transcribe(data.assetId, data.language);
    }
    case "render-video":
      return renderVideoJob(job as Job<PipelineJobs["render-video"]>);
    default:
      throw new Error(`Unknown job ${job.name}`);
  }
}

const worker = new Worker(PIPELINE_QUEUE, processor, {
  connection: redisConnection,
  // Rendering is CPU-heavy; scale with more worker processes/containers rather than concurrency.
  concurrency: 2,
  lockDuration: 10 * 60 * 1000,
});

worker.on("completed", (job) => console.info(`[worker] ${job.name} ${job.id} done`));
worker.on("failed", async (job, err) => {
  if (!job) return;
  console.error(`[worker] ${job.name} ${job.id} failed (attempt ${job.attemptsMade}):`, err.message);
  const final = job.attemptsMade >= (job.opts.attempts ?? 1);
  if (!final) return;
  const message = err.message.slice(0, 500);
  // This runs outside BullMQ's error handling: an exception here (e.g. the video was deleted while its
  // job ran) would be an unhandled rejection and crash the worker, stalling every other user's job.
  try {
    if (job.name === "analyze-asset") await assets.markTranscriptFailed((job.data as PipelineJobs["analyze-asset"]).assetId);
    else if (job.name === "generate-script") await generateScriptFailed(job.data as PipelineJobs["generate-script"], message);
    else {
      const data = job.data as PipelineJobs["render-video"];
      await renders.fail(data.videoId, data.renderJobId, message);
    }
  } catch (e) {
    console.error(`[worker] could not record failure of ${job.name} ${job.id}:`, e instanceof Error ? e.message : e);
  }
});

console.info(`[worker] listening on queue "${PIPELINE_QUEUE}"`);

const shutdown = async () => {
  await worker.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
