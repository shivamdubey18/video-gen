import { createHash } from "node:crypto";
import type { Script } from "@propreel/renderer/schema";
import { prisma } from "../../infrastructure/db/prisma";
import { storage } from "../../infrastructure/storage";
import { tts, type Voice } from "../../infrastructure/tts/client";

export const VOICES = ["female", "male", "none", "recording"] as const;
export type VideoVoice = (typeof VOICES)[number];

export type VoiceoverMap = Record<string, { url: string; durationSec: number; hash: string }>;

/** Same text + language + provider + voice => same audio, so unchanged scenes are never re-synthesized. */
const hashOf = (text: string, language: string, voice: Voice) =>
  createHash("sha1").update(`${tts.name}:${voice}:${language}:${text}`).digest("hex").slice(0, 16);

/**
 * Synthesizes narration per scene and stores it on Video.voiceovers keyed by scene id.
 * Returns an empty map when the video has no voice or the provider is "none".
 */
export async function ensureVoiceovers(
  videoId: string,
  orgId: string,
  script: Script,
  language: string,
  voice: VideoVoice,
): Promise<VoiceoverMap> {
  const video = await prisma.video.findUniqueOrThrow({ where: { id: videoId }, select: { voiceovers: true } });
  const existing = (video.voiceovers ?? {}) as VoiceoverMap;
  const next: VoiceoverMap = {};

  // "recording" uses the user's own audio file instead of AI voices.
  if (voice === "female" || voice === "male") {
    for (const scene of script.scenes) {
      const text = scene.voiceover.trim();
      // Clips that keep their own sound are not narrated over.
      if (!text || scene.clip?.keepAudio) continue;
      const hash = hashOf(text, language, voice);
      const cached = Object.values(existing).find((v) => v.hash === hash);
      if (cached) {
        next[scene.id] = cached;
        continue;
      }
      const result = await tts.synthesize(text, language, voice);
      if (!result) continue;
      const ext = result.contentType.includes("wav") ? "wav" : "mp3";
      const { url } = await storage.put(`orgs/${orgId}/videos/${videoId}/vo/${hash}.${ext}`, result.audio, result.contentType);
      next[scene.id] = { url, durationSec: Math.round(result.durationSec * 100) / 100, hash };
    }
  }

  await prisma.video.update({ where: { id: videoId }, data: { voiceovers: next } });
  return next;
}
