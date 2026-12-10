import type { Job } from "bullmq";
import type { PipelineJobs } from "../infrastructure/queue/queues";
import * as renders from "../modules/renders/renders.service";

export async function renderVideoJob(job: Job<PipelineJobs["render-video"]>) {
  const url = await renders.runRender(job.data.videoId, job.data.renderJobId, (p) => void job.updateProgress(Math.round(p * 100)));
  return { url };
}
