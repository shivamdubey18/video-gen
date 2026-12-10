"use client";
import { create } from "zustand";
import type { Asset, BrandOverride, CreateVideoInput, InputMode, Template, TextMode, VoiceOption } from "@/lib/data/types";

export const STEPS = ["Project", "Content", "Style", "Audio", "Branding", "Review"] as const;
export type StepIndex = 0 | 1 | 2 | 3 | 4 | 5;

export const MAX_CLIPS = 12;
export const MAX_TEMPLATES = 4;
export const MAX_TEXT = 4000;
export const HEX = /^#[0-9a-fA-F]{6}$/;

/** A project clip in "My clips" mode; `include: false` keeps its settings but leaves it out. */
export type ClipItem = { assetId: string; startSec: number; endSec: number; keepAudio: boolean; include: boolean };

export type WizardState = {
  step: StepIndex;
  /** Furthest step the user has reached; the header lets them jump to any step up to here. */
  maxStep: StepIndex;
  projectId: string | null;
  inputMode: InputMode;
  inputText: string;
  textMode: TextMode;
  clips: ClipItem[];
  mediaIds: string[];
  templateIds: string[];
  ratio: string;
  language: string;
  tone: string;
  prompt: string;
  voice: VoiceOption;
  narrationAssetId: string | null;
  musicMode: CreateVideoInput["musicMode"];
  musicTrackId: string | null;
  captions: boolean;
  brandMode: "kit" | "custom";
  brand: BrandOverride;
  /** URL of a logo uploaded in this wizard (for the preview). */
  logoUrl: string | null;
  autoRender: boolean;

  set: (patch: Partial<WizardState>) => void;
  reset: (projectId?: string | null) => void;
  goTo: (step: StepIndex) => void;
  setProject: (projectId: string | null) => void;
  /** Adds newly found clips, drops deleted ones, keeps the user's order and trims. */
  syncClips: (assets: Asset[]) => void;
  updateClip: (assetId: string, patch: Partial<ClipItem>) => void;
  moveClip: (assetId: string, dir: -1 | 1) => void;
  toggleMedia: (id: string) => void;
  toggleTemplate: (id: string) => void;
};

const initial = {
  step: 0 as StepIndex,
  maxStep: 0 as StepIndex,
  projectId: null,
  inputMode: "details" as InputMode,
  inputText: "",
  textMode: "adapt" as TextMode,
  clips: [] as ClipItem[],
  mediaIds: [] as string[],
  templateIds: [] as string[],
  ratio: "9:16",
  language: "en",
  tone: "",
  prompt: "",
  voice: "female" as VoiceOption,
  narrationAssetId: null,
  musicMode: "auto" as const,
  musicTrackId: null,
  captions: true,
  brandMode: "kit" as const,
  brand: {} as BrandOverride,
  logoUrl: null,
  autoRender: false,
};

/** Fields that point at a project's files and must be cleared when the project changes. */
const projectScoped = (): Partial<WizardState> => ({ clips: [], mediaIds: [], narrationAssetId: null, logoUrl: null });

export const useWizard = create<WizardState>((set) => ({
  ...initial,
  set: (patch) => set(patch),
  reset: (projectId) => set({ ...initial, projectId: projectId ?? null }),
  goTo: (step) => set((s) => ({ step, maxStep: (Math.max(s.maxStep, step) as StepIndex) })),
  setProject: (projectId) =>
    set((s) =>
      s.projectId === projectId
        ? s
        : { projectId, ...projectScoped(), brand: { ...s.brand, logoAssetId: undefined }, voice: s.voice === "recording" ? "female" : s.voice },
    ),
  syncClips: (assets) =>
    set((s) => {
      const videos = assets.filter((a) => a.type === "VIDEO");
      const ids = new Set(videos.map((a) => a.id));
      const kept = s.clips.filter((c) => ids.has(c.assetId));
      const known = new Set(kept.map((c) => c.assetId));
      const added = videos
        .filter((a) => !known.has(a.id))
        .map((a, i) => ({
          assetId: a.id,
          startSec: 0,
          endSec: round(Math.min(a.durationSec ?? 10, 30)),
          keepAudio: !!a.hasAudio,
          include: kept.filter((c) => c.include).length + i < MAX_CLIPS,
        }));
      if (!added.length && kept.length === s.clips.length) return s;
      return { clips: [...kept, ...added] };
    }),
  updateClip: (assetId, patch) => set((s) => ({ clips: s.clips.map((c) => (c.assetId === assetId ? { ...c, ...patch } : c)) })),
  moveClip: (assetId, dir) =>
    set((s) => {
      const i = s.clips.findIndex((c) => c.assetId === assetId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= s.clips.length) return s;
      const clips = [...s.clips];
      [clips[i], clips[j]] = [clips[j], clips[i]];
      return { clips };
    }),
  toggleMedia: (id) => set((s) => ({ mediaIds: s.mediaIds.includes(id) ? s.mediaIds.filter((m) => m !== id) : [...s.mediaIds, id] })),
  toggleTemplate: (id) =>
    set((s) =>
      s.templateIds.includes(id)
        ? { templateIds: s.templateIds.filter((t) => t !== id) }
        : s.templateIds.length >= MAX_TEMPLATES
          ? s
          : { templateIds: [...s.templateIds, id] },
    ),
}));

export const round = (n: number) => Math.round(n * 10) / 10;

/** Ratios every selected template supports. */
export function commonRatios(templates: Template[] | undefined, ids: string[]): string[] {
  const chosen = (templates ?? []).filter((t) => ids.includes(t.id));
  if (!chosen.length) return ["9:16", "1:1", "16:9"];
  return chosen.reduce<string[]>((acc, t) => acc.filter((r) => t.ratios.includes(r)), [...chosen[0].ratios]);
}

export type Ctx = { assets: Asset[] | undefined; templates: Template[] | undefined };

/** First problem with a step, or null when it is complete. */
export function validateStep(step: StepIndex, s: WizardState, ctx: Ctx): string | null {
  const assets = ctx.assets ?? [];
  switch (step) {
    case 0:
      return s.projectId ? null : "Pick a project or create a new one.";
    case 1: {
      const media = assets.filter((a) => a.type === "IMAGE" || a.type === "VIDEO");
      if (s.inputMode === "text") {
        if (!s.inputText.trim()) return "Add your script or story.";
        if (s.inputText.length > MAX_TEXT) return `Keep your text under ${MAX_TEXT} characters.`;
      }
      if (s.inputMode === "clips") {
        const used = s.clips.filter((c) => c.include);
        if (!used.length) return "Include at least one clip (upload clips if the project has none).";
        if (used.length > MAX_CLIPS) return `Use at most ${MAX_CLIPS} clips.`;
        for (const c of used) {
          const dur = assets.find((a) => a.id === c.assetId)?.durationSec ?? Infinity;
          if (!(c.startSec >= 0) || !(c.endSec > c.startSec)) return "Each clip's end must be after its start.";
          if (c.endSec > dur + 0.05) return "A clip's end is past the clip's length.";
          if (c.endSec - c.startSec > 30) return "Clip scenes can be at most 30 seconds; trim longer clips.";
        }
      }
      if (!media.length) return "Upload at least one photo or clip to this project.";
      return null;
    }
    case 2: {
      if (!s.templateIds.length) return "Pick at least one template.";
      if (s.templateIds.length > MAX_TEMPLATES) return `Pick at most ${MAX_TEMPLATES} templates.`;
      const ratios = commonRatios(ctx.templates, s.templateIds);
      if (!ratios.length) return "The selected templates have no format in common; change the selection.";
      if (!ratios.includes(s.ratio)) return "Pick a format supported by all selected templates.";
      if (s.prompt.length > 1000) return "Keep extra instructions under 1000 characters.";
      if (s.tone.length > 80) return "Keep the tone under 80 characters.";
      return null;
    }
    case 3:
      if (s.voice === "recording" && !s.narrationAssetId) return "Upload or pick your recording.";
      if (s.musicMode === "track" && !s.musicTrackId) return "Pick a music track.";
      return null;
    case 4:
      if (s.brandMode === "custom") {
        for (const k of ["primaryColor", "accentColor", "textColor"] as const) {
          const v = s.brand[k];
          if (v && !HEX.test(v)) return "Colours must be in #RRGGBB form.";
        }
      }
      return null;
    default:
      return null;
  }
}

/** Request body for POST /videos from the wizard state. */
export function toInput(s: WizardState): CreateVideoInput {
  const brand: BrandOverride = {};
  if (s.brandMode === "custom") {
    for (const [k, v] of Object.entries(s.brand) as [keyof BrandOverride, string | undefined][]) if (v) brand[k] = v;
  }
  return {
    projectId: s.projectId!,
    templateIds: s.templateIds,
    ratio: s.ratio,
    language: s.language,
    tone: s.tone.trim() || undefined,
    prompt: s.prompt.trim() || undefined,
    inputMode: s.inputMode,
    inputText: s.inputMode === "text" ? s.inputText.trim() : undefined,
    textMode: s.inputMode === "text" ? s.textMode : undefined,
    clipPlan:
      s.inputMode === "clips"
        ? s.clips.filter((c) => c.include).map(({ assetId, startSec, endSec, keepAudio }) => ({ assetId, startSec, endSec, keepAudio }))
        : undefined,
    mediaIds: s.mediaIds,
    voice: s.voice,
    narrationAssetId: s.voice === "recording" ? s.narrationAssetId ?? undefined : undefined,
    musicMode: s.musicMode,
    musicTrackId: s.musicMode === "track" ? s.musicTrackId ?? undefined : undefined,
    captions: s.captions,
    brandOverride: Object.keys(brand).length ? brand : undefined,
    autoRender: s.autoRender,
  };
}
