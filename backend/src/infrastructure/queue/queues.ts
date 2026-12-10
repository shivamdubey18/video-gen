import { Queue } from "bullmq";
import { redisConnection } from "./connection";

export const PIPELINE_QUEUE = "video-pipeline";

export type PipelineJobs = {
  /** waits: how many times the job was re-queued while clips were still being transcribed */
  "generate-script": { videoId: string; autoRender?: boolean; orgId: string; waits?: number };
  "analyze-asset": { assetId: string; language?: string };
  "generate-voiceover": { videoId: string; renderJobId: string };
  "render-video": { videoId: string; renderJobId: string };
};
export type PipelineJobName = keyof PipelineJobs;

export const pipelineQueue = new Queue(PIPELINE_QUEUE, {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: 500,
    removeOnFail: 1000,
  },
});

export function enqueue<N extends PipelineJobName>(name: N, data: PipelineJobs[N], opts?: { delay?: number }) {
  return pipelineQueue.add(name, data, opts);
}
