/**
 * Shared contract between backend (LLM output validation, API) and renderer (Remotion props).
 * Keep this file dependency-free apart from zod so the backend can import it directly.
 */
import { z } from "zod";

export const FPS = 30;

export const RATIOS = {
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
  "16:9": { width: 1920, height: 1080 },
} as const;
export const RatioSchema = z.enum(["9:16", "1:1", "16:9"]);
export type Ratio = z.infer<typeof RatioSchema>;

export const SceneTypeSchema = z.enum([
  "hook",
  "location",
  "amenities",
  "configuration",
  "price",
  "trust",
  "cta",
]);
export type SceneType = z.infer<typeof SceneTypeSchema>;

export const MusicMoodSchema = z.enum(["luxury", "upbeat", "calm", "family", "corporate"]);
export type MusicMood = z.infer<typeof MusicMoodSchema>;

/** A trimmed piece of an uploaded video used as a scene. keepAudio plays its own sound (and captions it). */
export const ClipSchema = z.object({
  assetId: z.string().min(1),
  startSec: z.number().min(0),
  endSec: z.number().positive(),
  keepAudio: z.boolean(),
});
export type Clip = z.infer<typeof ClipSchema>;

/** Longest scene: regular scenes stay within their template slot; clip scenes follow the clip. */
export const MAX_SCENE_SEC = 30;

/** What the LLM writes (and the user edits). Media is referenced by asset id. */
export const ScriptSceneSchema = z.object({
  id: z.string().min(1).max(40),
  type: SceneTypeSchema,
  durationSec: z.number().min(1).max(MAX_SCENE_SEC),
  headline: z.string().min(1).max(60),
  subline: z.string().max(90).optional(),
  bullets: z.array(z.string().min(1).max(40)).max(4).optional(),
  /** Up to 600 chars so a user's own words fit; AI copy is kept short by the prompt. */
  voiceover: z.string().max(600),
  mediaIds: z.array(z.string()).max(3),
  /** When set, the scene shows this clip (instead of mediaIds) for its trimmed length. */
  clip: ClipSchema.optional(),
});
export type ScriptScene = z.infer<typeof ScriptSceneSchema>;

export const ScriptSchema = z.object({
  title: z.string().min(1).max(80),
  musicMood: MusicMoodSchema,
  scenes: z.array(ScriptSceneSchema).min(2).max(12),
});
export type Script = z.infer<typeof ScriptSchema>;

/** How a template wants copy written. "brief" goes to the LLM; "copy" drives the offline mock writer. */
export const TemplateStyleSchema = z.object({
  brief: z.string(),
  copy: z.enum(["standard", "punchy", "minimal", "reasons", "offer", "specs"]),
});
export type TemplateStyle = z.infer<typeof TemplateStyleSchema>;

/** Template slot schema: guides the LLM and validates scripts for a template. */
export const TemplateSlotSchema = z.object({
  style: TemplateStyleSchema.optional(),
  totalDurationSec: z.object({ min: z.number(), max: z.number() }),
  scenes: z.array(
    z.object({
      type: SceneTypeSchema,
      required: z.boolean(),
      durationSec: z.object({ min: z.number(), max: z.number() }),
      maxMedia: z.number().int().min(0).max(3),
      usesBullets: z.boolean(),
      guidance: z.string(),
    }),
  ),
});
export type TemplateSlots = z.infer<typeof TemplateSlotSchema>;

/** What the renderer receives. Media is resolved to URLs by the backend. */
export const MediaRefSchema = z.object({
  url: z.string(),
  type: z.enum(["image", "video"]),
  /** Video trims, in seconds of the source file */
  startSec: z.number().optional(),
  endSec: z.number().optional(),
  /** Play the video's own sound */
  keepAudio: z.boolean().optional(),
});
export type MediaRef = z.infer<typeof MediaRefSchema>;

/** A spoken word with timing in seconds. */
export const CaptionWordSchema = z.object({ text: z.string(), start: z.number(), end: z.number() });
export type CaptionWord = z.infer<typeof CaptionWordSchema>;

export const RenderSceneSchema = ScriptSceneSchema.extend({
  /** Words spoken in this scene's own clip, in seconds from the scene start. */
  captionWords: z.array(CaptionWordSchema).optional(),
  media: z.array(MediaRefSchema),
  voiceoverUrl: z.string().optional(),
  /** Length of the narration clip; templates use it to time captions. */
  voiceoverDurationSec: z.number().optional(),
});
export type RenderScene = z.infer<typeof RenderSceneSchema>;

export const BrandSchema = z.object({
  primaryColor: z.string().default("#0F172A"),
  accentColor: z.string().default("#C8A45D"),
  textColor: z.string().default("#FFFFFF"),
  fontFamily: z.string().default("Georgia, 'Times New Roman', serif"),
  logoUrl: z.string().optional(),
});
export type Brand = z.infer<typeof BrandSchema>;

export const VideoPropsSchema = z.object({
  ratio: RatioSchema,
  brand: BrandSchema,
  project: z.object({
    name: z.string(),
    location: z.string(),
    reraNumber: z.string().optional(),
    contactPhone: z.string().optional(),
    website: z.string().optional(),
  }),
  scenes: z.array(RenderSceneSchema).min(1),
  musicUrl: z.string().optional(),
  /** Burn word-by-word captions into every scene (some templates always show them). */
  captions: z.boolean().optional(),
  /** The user's own voiceover recording, played from the start; words in seconds from the start. */
  narration: z.object({ url: z.string(), words: z.array(CaptionWordSchema).optional() }).optional(),
});
export type VideoProps = z.infer<typeof VideoPropsSchema>;

/** Crossfade overlap between scenes, in frames. */
export const TRANSITION_FRAMES = 12;

/** Frame (within its scene) where narration starts: just after the incoming crossfade. */
export const voiceStartFrame = (sceneIndex: number) => (sceneIndex === 0 ? 6 : TRANSITION_FRAMES);

/** Start frame of every scene on the overall timeline (scenes overlap by TRANSITION_FRAMES). */
export function sceneStartFrames(scenes: Pick<ScriptScene, "durationSec">[]): number[] {
  let cursor = 0;
  return scenes.map((s) => {
    const from = cursor;
    cursor += Math.round(s.durationSec * FPS) - TRANSITION_FRAMES;
    return from;
  });
}

export function totalDurationInFrames(scenes: Pick<ScriptScene, "durationSec">[]): number {
  const sum = scenes.reduce((acc, s) => acc + Math.round(s.durationSec * FPS), 0);
  return Math.max(FPS, sum - TRANSITION_FRAMES * Math.max(0, scenes.length - 1));
}

/** Everything besides the script that a render needs; resolved by the backend. */
export type PreviewContext = {
  ratio: Ratio;
  brand: Brand;
  project: VideoProps["project"];
  musicUrl?: string;
  assets: Record<string, MediaRef>;
  voiceovers: Record<string, { url: string; durationSec: number }>;
  /** Transcripts of uploaded clips, by asset id (seconds of the source file). */
  transcripts?: Record<string, CaptionWord[]>;
  captions?: boolean;
  /** The user's own voiceover recording; replaces per-scene AI voiceovers. */
  narration?: { url: string; durationSec: number; words?: CaptionWord[] };
};

/** Pure mapping used by both the server render and the editor's live preview. */
export function scriptToProps(script: Script, ctx: PreviewContext): VideoProps {
  let scenes: RenderScene[] = script.scenes.map((scene) => {
    const clip = scene.clip;
    const source = clip ? ctx.assets[clip.assetId] : undefined;
    if (clip && source) {
      const length = Math.max(1, Math.min(MAX_SCENE_SEC, clip.endSec - clip.startSec));
      const captionWords = clip.keepAudio
        ? (ctx.transcripts?.[clip.assetId] ?? [])
            .filter((w) => w.start >= clip.startSec && w.end <= clip.endSec)
            .map((w) => ({ text: w.text, start: w.start - clip.startSec, end: w.end - clip.startSec }))
        : undefined;
      // A clip that keeps its own sound gets no AI voiceover.
      const vo = clip.keepAudio || ctx.narration ? undefined : ctx.voiceovers[scene.id];
      return {
        ...scene,
        durationSec: vo ? Math.min(MAX_SCENE_SEC, Math.max(length, vo.durationSec + 0.6)) : length,
        voiceoverUrl: vo?.url,
        voiceoverDurationSec: vo?.durationSec,
        captionWords,
        media: [{ url: source.url, type: "video" as const, startSec: clip.startSec, endSec: clip.endSec, keepAudio: clip.keepAudio }],
      };
    }
    const vo = ctx.narration ? undefined : ctx.voiceovers[scene.id];
    return {
      ...scene,
      clip: undefined,
      // Make sure the scene is long enough for its narration.
      durationSec: vo ? Math.min(MAX_SCENE_SEC, Math.max(scene.durationSec, vo.durationSec + 0.6)) : scene.durationSec,
      voiceoverUrl: vo?.url,
      voiceoverDurationSec: vo?.durationSec,
      media: scene.mediaIds.map((id) => ctx.assets[id]).filter((m): m is MediaRef => !!m),
    };
  });

  // An own recording plays across the whole video: stretch non-clip scenes so the video outlasts it.
  if (ctx.narration && scenes.length) {
    const need = ctx.narration.durationSec + 1;
    const have = totalDurationInFrames(scenes) / FPS;
    const pool = scenes.filter((s) => !s.clip).reduce((a, s) => a + s.durationSec, 0);
    if (have < need && pool > 0) {
      const factor = 1 + (need - have) / pool;
      scenes = scenes.map((s) => (s.clip ? s : { ...s, durationSec: Math.min(MAX_SCENE_SEC, s.durationSec * factor) }));
    }
  }

  return {
    ratio: ctx.ratio,
    brand: ctx.brand,
    project: ctx.project,
    musicUrl: ctx.musicUrl,
    captions: ctx.captions,
    narration: ctx.narration ? { url: ctx.narration.url, words: ctx.narration.words } : undefined,
    scenes,
  };
}
