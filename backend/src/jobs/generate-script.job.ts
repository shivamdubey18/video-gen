import type { PipelineJobs } from "../infrastructure/queue/queues";
import { prisma } from "../infrastructure/db/prisma";
import { AppError } from "../lib/errors";
import { enqueue } from "../infrastructure/queue/queues";

/** Poll every 3s for clip transcripts, for up to ~3 minutes, then write the script without them. */
const WAIT_MS = 3000;
const MAX_WAITS = 60;
import * as scripts from "../modules/scripts/scripts.service";
import * as renders from "../modules/renders/renders.service";

export async function generateScriptJob(data: PipelineJobs["generate-script"]) {
  const waits = data.waits ?? 0;
  const version = await scripts.generateForVideo(data.videoId, { force: waits >= MAX_WAITS });
  if (!version) {
    await enqueue("generate-script", { ...data, waits: waits + 1 }, { delay: WAIT_MS });
    return { waitingForTranscripts: true };
  }
  if (data.autoRender) {
    try {
      await renders.start(data.orgId, data.videoId);
    } catch (err) {
      // Script is still usable; surface why auto-render didn't start.
      const message = err instanceof AppError ? err.message : "Auto-render failed to start";
      await prisma.video.update({ where: { id: data.videoId }, data: { error: message } });
    }
  }
  return { version: version.version };
}

export async function generateScriptFailed(data: PipelineJobs["generate-script"], error: string) {
  // updateMany: the video may have been deleted while its script was being written.
  await prisma.video.updateMany({ where: { id: data.videoId }, data: { status: "FAILED", error } });
}
