import type { Script, PreviewContext } from "@propreel/renderer/schema";
export type { Script, ScriptScene, SceneType, Ratio, PreviewContext, Clip, CaptionWord } from "@propreel/renderer/schema";

export type VoiceOption = "female" | "male" | "none" | "recording";
export const VOICE_LABELS: Record<VoiceOption, string> = {
  female: "Female voice",
  male: "Male voice",
  none: "No voiceover",
  recording: "My own recording",
};

/** Where a video's story comes from. */
export type InputMode = "details" | "text" | "clips";
export type TextMode = "exact" | "adapt";
export type TranscriptStatus = "none" | "pending" | "done" | "failed";
export type Transcript = { language: string | null; text: string; words: { text: string; start: number; end: number }[] };

/** Per-video branding; unset fields fall back to the org brand kit. */
export type BrandOverride = {
  primaryColor?: string;
  accentColor?: string;
  textColor?: string;
  fontFamily?: string;
  logoAssetId?: string;
};

/** Body of POST /videos. One video is created per template id (shared batchId). */
export type CreateVideoInput = {
  projectId: string;
  templateIds: string[];
  ratio: string;
  language: string;
  tone?: string;
  prompt?: string;
  inputMode: InputMode;
  inputText?: string;
  textMode?: TextMode;
  clipPlan?: { assetId: string; startSec: number; endSec: number; keepAudio: boolean }[];
  mediaIds: string[];
  voice: VoiceOption;
  narrationAssetId?: string;
  musicMode: "auto" | "track" | "none";
  musicTrackId?: string;
  captions: boolean;
  brandOverride?: BrandOverride;
  autoRender: boolean;
};

export type VideoStatus = "DRAFT" | "SCRIPTING" | "SCRIPTED" | "VOICING" | "RENDERING" | "READY" | "FAILED";
export type JobStatus = "QUEUED" | "RUNNING" | "DONE" | "FAILED";

export type BrandKit = {
  primaryColor?: string;
  accentColor?: string;
  textColor?: string;
  fontFamily?: string;
  logoAssetId?: string | null;
};

export type Me = {
  id: string;
  email: string;
  name: string;
  role: "OWNER" | "MEMBER";
  orgId: string;
  org: { id: string; name: string; credits: number };
};

export type Org = { id: string; name: string; credits: number; brandKit: BrandKit };

export type ProjectDetails = {
  configurations: string[];
  priceRange?: string;
  amenities: string[];
  usps: string[];
  nearby: string[];
  possession?: string;
  offer?: string;
  targetAudience?: string;
  notes?: string;
};

export type Asset = {
  id: string;
  projectId: string;
  type: "IMAGE" | "VIDEO" | "LOGO" | "AUDIO";
  url: string;
  mimeType: string;
  sizeBytes: number;
  tags: string[];
  caption: string | null;
  /** Video/audio only */
  durationSec: number | null;
  hasAudio: boolean | null;
  width: number | null;
  height: number | null;
  transcript: Transcript | null;
  transcriptStatus: TranscriptStatus;
};

export type Project = {
  id: string;
  name: string;
  location: string;
  builderName: string | null;
  reraNumber: string | null;
  contactPhone: string | null;
  website: string | null;
  details: ProjectDetails;
  updatedAt: string;
  _count?: { assets: number; videos: number };
};

export type ProjectWithRelations = Project & { assets: Asset[]; videos: Video[] };

export type Template = {
  id: string;
  key: string;
  name: string;
  description: string;
  compositionId: string;
  ratios: string[];
  previewUrl: string | null;
};

export type RenderJob = {
  id: string;
  videoId: string;
  scriptVersion: number;
  status: JobStatus;
  progress: number;
  outputUrl: string | null;
  error: string | null;
  creditsCharged: number;
  createdAt: string;
  endedAt: string | null;
};

export type ScriptVersion = { id: string; videoId: string; version: number; script: Script; source: "LLM" | "USER_EDIT"; createdAt: string };

export type Video = {
  id: string;
  projectId: string;
  templateId: string;
  language: string;
  ratio: string;
  tone: string | null;
  voice: VoiceOption;
  musicMode: MusicMode;
  musicTrackId: string | null;
  musicTrack?: Pick<MusicTrack, "id" | "title" | "mood"> | null;
  narrationAssetId: string | null;
  batchId: string | null;
  inputMode: InputMode;
  inputText: string | null;
  textMode: TextMode | null;
  clipPlan: CreateVideoInput["clipPlan"] | null;
  mediaIds: string[];
  captions: boolean;
  brandOverride: BrandOverride | null;
  prompt: string | null;
  status: VideoStatus;
  error: string | null;
  outputUrl: string | null;
  createdAt: string;
  updatedAt: string;
  template?: Pick<Template, "name" | "key">;
  project?: { id?: string; name: string; location?: string };
};

export type VideoDetail = Video & {
  template: Template;
  project: { id: string; name: string; location: string };
  scripts: ScriptVersion[];
  renders: RenderJob[];
};

export type CreditsSummary = {
  balance: number;
  ledger: { id: string; delta: number; reason: string; refId: string | null; createdAt: string }[];
};

export type Preview = PreviewContext;

export const BUSY_STATUSES: VideoStatus[] = ["SCRIPTING", "VOICING", "RENDERING"];

export type MusicMood = "luxury" | "upbeat" | "calm" | "family" | "corporate";
export const MUSIC_MOODS: MusicMood[] = ["luxury", "upbeat", "calm", "family", "corporate"];
export type MusicMode = "auto" | "track" | "none";

export type MusicTrack = {
  id: string;
  /** null for built-in tracks */
  orgId: string | null;
  title: string;
  mood: MusicMood;
  url: string;
  durationSec: number | null;
  bpm: number | null;
  credit: string | null;
};
