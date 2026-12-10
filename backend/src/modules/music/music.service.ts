import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import type { MusicTrack } from "../../infrastructure/db/prisma";
import { prisma } from "../../infrastructure/db/prisma";
import { storage } from "../../infrastructure/storage";
import { wavDurationSec } from "../../infrastructure/tts/wav";
import { AppError } from "../../lib/errors";
import type { UpdateMusicBody, UploadMusicBody } from "./music.validation";

export const ALLOWED_AUDIO = /^audio\/(mpeg|mp3|wav|x-wav|wave|vnd\.wave|mp4|x-m4a|aac|ogg)$/;
export const MAX_MUSIC_BYTES = 25 * 1024 * 1024;

/** Built-in tracks plus the org's own uploads. */
export const list = (orgId: string, mood?: string) =>
  prisma.musicTrack.findMany({
    where: { OR: [{ orgId: null }, { orgId }], ...(mood ? { mood } : {}) },
    orderBy: [{ orgId: { sort: "asc", nulls: "first" } }, { title: "asc" }],
  });

/** A track the org may use: built-in or its own. */
export async function getUsable(orgId: string, trackId: string) {
  const track = await prisma.musicTrack.findFirst({ where: { id: trackId, OR: [{ orgId: null }, { orgId }] } });
  if (!track) throw AppError.notFound("Music track");
  return track;
}

async function getOwned(orgId: string, trackId: string) {
  const track = await prisma.musicTrack.findFirst({ where: { id: trackId } });
  if (!track || (track.orgId !== null && track.orgId !== orgId)) throw AppError.notFound("Music track");
  if (track.orgId === null) throw AppError.forbidden("Built-in tracks can't be changed");
  return track;
}

export async function upload(orgId: string, file: Express.Multer.File, input: UploadMusicBody) {
  let durationSec = input.durationSec;
  if (/wav/.test(file.mimetype)) {
    try {
      durationSec = wavDurationSec(file.buffer);
    } catch {
      throw AppError.badRequest("Could not read that WAV file");
    }
  }
  const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, "") || ".audio";
  const { url } = await storage.put(`orgs/${orgId}/music/${randomUUID()}${ext}`, file.buffer, file.mimetype);
  return prisma.musicTrack.create({ data: { orgId, url, ...input, durationSec } });
}

export async function update(orgId: string, trackId: string, input: UpdateMusicBody) {
  await getOwned(orgId, trackId);
  return prisma.musicTrack.update({ where: { id: trackId }, data: input });
}

/** Videos using the track fall back to "auto" (the relation is SetNull; mode is reset here). */
export async function remove(orgId: string, trackId: string) {
  await getOwned(orgId, trackId);
  await prisma.$transaction([
    prisma.video.updateMany({ where: { musicTrackId: trackId }, data: { musicMode: "auto" } }),
    prisma.musicTrack.delete({ where: { id: trackId } }),
  ]);
}

/**
 * Picks a track for a mood, the same one every time for a given video, so the editor preview and
 * every re-render use identical music. Prefers the org's own tracks, then built-ins, then any mood.
 */
export async function pickForMood(orgId: string, mood: string, seed: string): Promise<MusicTrack | undefined> {
  const available = await prisma.musicTrack.findMany({ where: { OR: [{ orgId: null }, { orgId }] }, orderBy: { id: "asc" } });
  const own = available.filter((t) => t.orgId === orgId && t.mood === mood);
  const builtIn = available.filter((t) => t.orgId === null && t.mood === mood);
  const pool = own.length ? own : builtIn.length ? builtIn : available;
  if (!pool.length) return undefined;
  const n = parseInt(createHash("sha1").update(seed).digest("hex").slice(0, 8), 16);
  return pool[n % pool.length];
}

/** The track a video will render with, or undefined for no music. */
export async function resolveForVideo(
  video: { id: string; musicMode: string; musicTrackId: string | null },
  orgId: string,
  mood: string | undefined,
) {
  if (video.musicMode === "none") return undefined;
  if (video.musicMode === "track" && video.musicTrackId) {
    const track = await prisma.musicTrack.findFirst({ where: { id: video.musicTrackId, OR: [{ orgId: null }, { orgId }] } });
    if (track) return track;
  }
  return mood ? pickForMood(orgId, mood, video.id) : undefined;
}
