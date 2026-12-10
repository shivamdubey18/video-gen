import { z } from "zod";
import { MusicMoodSchema } from "@propreel/renderer/schema";

export const MusicQuery = z.object({ mood: MusicMoodSchema.optional() });

export const MusicParams = z.object({ trackId: z.string().min(1) });

/** Multipart fields sent with the audio file. */
export const UploadMusicBody = z.object({
  title: z.string().trim().min(1).max(80),
  mood: MusicMoodSchema,
  /** Measured by the browser before upload; WAV files are measured on the server. */
  durationSec: z.coerce.number().positive().max(3600).optional(),
  bpm: z.coerce.number().int().min(40).max(220).optional(),
  credit: z.string().trim().max(200).optional(),
});
export type UploadMusicBody = z.infer<typeof UploadMusicBody>;

export const UpdateMusicBody = UploadMusicBody.pick({ title: true, mood: true, bpm: true, credit: true }).partial();
export type UpdateMusicBody = z.infer<typeof UpdateMusicBody>;
