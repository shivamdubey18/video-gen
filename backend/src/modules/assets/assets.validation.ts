import { z } from "zod";

export const ProjectParams = z.object({ projectId: z.string().min(1) });
export const AssetParams = z.object({ projectId: z.string().min(1), assetId: z.string().min(1) });

const tagList = z
  .union([z.string(), z.array(z.string())])
  .transform((v) => (Array.isArray(v) ? v : v.split(",")))
  .transform((tags) => tags.map((t) => t.trim().toLowerCase().replace(/\s+/g, "_")).filter(Boolean).slice(0, 10));

/** Multipart fields that accompany uploaded files. */
export const UploadFields = z.object({
  tags: tagList.optional(),
  type: z.enum(["IMAGE", "VIDEO", "LOGO", "AUDIO"]).optional(),
  /** Spoken language hint for transcription, e.g. "en", "hi" */
  language: z.string().min(2).max(20).optional(),
});

export const TranscribeBody = z.object({ language: z.string().min(2).max(20).optional() });

export const UpdateAssetBody = z.object({
  tags: tagList.optional(),
  caption: z.string().max(200).nullable().optional(),
});
