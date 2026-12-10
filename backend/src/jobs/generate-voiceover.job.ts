import type { PipelineJobs } from "../infrastructure/queue/queues";
import * as renders from "../modules/renders/renders.service";

export const generateVoiceoverJob = (data: PipelineJobs["generate-voiceover"]) => renders.runVoiceover(data.videoId, data.renderJobId);
