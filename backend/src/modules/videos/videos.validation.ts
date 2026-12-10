import { z } from "zod";
import { ClipSchema, RatioSchema } from "@propreel/renderer/schema";

const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a #RRGGBB colour");

/** Per-video branding; anything left out falls back to the org brand kit. */
export const BrandOverrideSchema = z.object({
  primaryColor: HexColor.optional(),
  accentColor: HexColor.optional(),
  textColor: HexColor.optional(),
  fontFamily: z.string().max(120).optional(),
  logoAssetId: z.string().min(1).optional(),
});
export type BrandOverride = z.infer<typeof BrandOverrideSchema>;

export const VOICE_OPTIONS = ["female", "male", "none", "recording"] as const;

export const CreateVideoBody = z
  .object({
    projectId: z.string().min(1),
    /** One video is created per template (same inputs, shared batchId). */
    templateIds: z.array(z.string().min(1)).min(1).max(4).optional(),
    /** Single-template shorthand, kept for existing clients. */
    templateId: z.string().min(1).optional(),
    ratio: RatioSchema.default("9:16"),
    language: z.string().min(2).max(20).default("en"),
    tone: z.string().max(80).optional(),
    prompt: z.string().max(1000).optional(),

    /** Where the story comes from: project details, the user's own text, or their clips in order. */
    inputMode: z.enum(["details", "text", "clips"]).default("details"),
    inputText: z.string().max(4000).optional(),
    /** exact: keep the user's words as the voiceover; adapt: AI rewrites them to fit the template. */
    textMode: z.enum(["exact", "adapt"]).default("adapt"),
    clipPlan: z.array(ClipSchema).max(12).optional(),
    /** Photos/clips to use; empty = all project media. */
    mediaIds: z.array(z.string().min(1)).max(60).default([]),

    voice: z.enum(VOICE_OPTIONS).default("female"),
    /** Audio asset with the user's own voiceover, for voice "recording". */
    narrationAssetId: z.string().min(1).optional(),
    musicMode: z.enum(["auto", "track", "none"]).default("auto"),
    musicTrackId: z.string().min(1).optional(),
    captions: z.boolean().default(false),
    brandOverride: BrandOverrideSchema.optional(),

    /** Charge credits and render as soon as the script is ready (1 render per template). */
    autoRender: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    if (!v.templateIds?.length && !v.templateId) ctx.addIssue({ code: "custom", path: ["templateIds"], message: "Pick at least one template" });
    if (v.inputMode === "text" && !v.inputText?.trim()) ctx.addIssue({ code: "custom", path: ["inputText"], message: "Add your script or story" });
    if (v.inputMode === "clips" && !v.clipPlan?.length) ctx.addIssue({ code: "custom", path: ["clipPlan"], message: "Add at least one clip" });
    if (v.voice === "recording" && !v.narrationAssetId) ctx.addIssue({ code: "custom", path: ["narrationAssetId"], message: "Upload your recording" });
    if (v.musicMode === "track" && !v.musicTrackId) ctx.addIssue({ code: "custom", path: ["musicTrackId"], message: "Pick a track" });
    v.clipPlan?.forEach((c, i) => {
      if (c.endSec <= c.startSec) ctx.addIssue({ code: "custom", path: ["clipPlan", i, "endSec"], message: "End must be after start" });
    });
  });
export type CreateVideoBody = z.infer<typeof CreateVideoBody>;

export const VideoParams = z.object({ id: z.string().min(1) });
export const ListVideosQuery = z.object({
  projectId: z.string().optional(),
  batchId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const UpdateVideoBody = z.object({
  voice: z.enum(VOICE_OPTIONS).optional(),
  narrationAssetId: z.string().min(1).nullable().optional(),
  ratio: RatioSchema.optional(),
  musicMode: z.enum(["auto", "track", "none"]).optional(),
  musicTrackId: z.string().min(1).nullable().optional(),
  captions: z.boolean().optional(),
  brandOverride: BrandOverrideSchema.nullable().optional(),
  /** Switching template refits the current script, or writes a new one if it cannot fit. */
  templateId: z.string().min(1).optional(),
});
export type UpdateVideoBody = z.infer<typeof UpdateVideoBody>;
