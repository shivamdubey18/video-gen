import { z } from "zod";
import { ScriptSchema } from "@propreel/renderer/schema";

export const VideoParams = z.object({ id: z.string().min(1) });
export const UpdateScriptBody = ScriptSchema;
export const RegenerateBody = z.object({
  prompt: z.string().max(1000).optional(),
  tone: z.string().max(80).optional(),
});
