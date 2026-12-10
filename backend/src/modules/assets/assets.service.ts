import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { prisma, type AssetType, type Prisma } from "../../infrastructure/db/prisma";
import { probeMedia } from "../../infrastructure/media/probe";
import { enqueue } from "../../infrastructure/queue/queues";
import { LOCAL_STORAGE_DIR, storage } from "../../infrastructure/storage";
import { stt } from "../../infrastructure/stt/client";
import { env } from "../../config/env";
import { AppError } from "../../lib/errors";
import { assertProjectInOrg } from "../projects/projects.service";

export const ALLOWED_MIME =
  /^(image\/(jpeg|png|webp)|video\/(mp4|quicktime|webm)|audio\/(mpeg|mp3|wav|x-wav|wave|mp4|x-m4a|aac|ogg|webm))$/;

function typeFromMime(mime: string): AssetType {
  if (mime.startsWith("video/")) return "VIDEO";
  if (mime.startsWith("audio/")) return "AUDIO";
  return "IMAGE";
}

/** Runs fn with the file on local disk (downloads it first when storage is remote). */
async function withLocalFile<T>(key: string, url: string, fn: (filePath: string) => Promise<T>): Promise<T> {
  if (env.STORAGE_DRIVER === "local") return fn(path.join(LOCAL_STORAGE_DIR, key));
  const dir = await mkdtemp(path.join(os.tmpdir(), "propreel-asset-"));
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Could not download asset (${res.status})`);
    const file = path.join(dir, path.basename(key));
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
    return await fn(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function probeBuffer(buffer: Buffer, ext: string) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "propreel-probe-"));
  try {
    const file = path.join(dir, `upload${ext}`);
    await writeFile(file, buffer);
    return await probeMedia(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function upload(
  orgId: string,
  projectId: string,
  files: Express.Multer.File[],
  fields: { tags?: string[]; type?: AssetType; language?: string },
) {
  await assertProjectInOrg(orgId, projectId);
  if (!files.length) throw AppError.badRequest("No files uploaded");

  const created = [];
  for (const file of files) {
    const ext = path.extname(file.originalname).toLowerCase() || "";
    const type = fields.type ?? typeFromMime(file.mimetype);
    const timed = type === "VIDEO" || type === "AUDIO";
    const info = timed ? await probeBuffer(file.buffer, ext) : null;
    if (timed && !info) throw AppError.badRequest(`Could not read ${file.originalname}; is it a valid ${type.toLowerCase()} file?`);

    const key = `orgs/${orgId}/projects/${projectId}/assets/${randomUUID()}${ext}`;
    const { url } = await storage.put(key, file.buffer, file.mimetype);
    // Clips and recordings with sound get transcribed in the background (when a provider is configured).
    const transcribe = !!info?.hasAudio && stt.name !== "none";
    const asset = await prisma.asset.create({
      data: {
        projectId,
        type,
        storageKey: key,
        url,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        tags: fields.tags ?? [],
        durationSec: info?.durationSec,
        hasAudio: info?.hasAudio,
        width: info?.width,
        height: info?.height,
        transcriptStatus: transcribe ? "pending" : "none",
      },
    });
    if (transcribe) await queueTranscript(asset.id, fields.language);
    created.push(asset);
  }
  return created;
}

async function queueTranscript(assetId: string, language?: string) {
  try {
    await enqueue("analyze-asset", { assetId, language });
  } catch {
    await prisma.asset.update({ where: { id: assetId }, data: { transcriptStatus: "failed" } });
  }
}

/** Worker: speech-to-text for one clip or recording. */
export async function transcribe(assetId: string, language?: string) {
  const asset = await prisma.asset.findUniqueOrThrow({ where: { id: assetId } });
  const transcript = await withLocalFile(asset.storageKey, asset.url, (file) =>
    stt.transcribe(file, { language, durationSec: asset.durationSec }),
  );
  await prisma.asset.update({
    where: { id: assetId },
    data: transcript
      ? { transcript: transcript as unknown as Prisma.InputJsonValue, transcriptStatus: "done" }
      : { transcriptStatus: "none" },
  });
}

export async function markTranscriptFailed(assetId: string) {
  await prisma.asset.update({ where: { id: assetId }, data: { transcriptStatus: "failed" } }).catch(() => undefined);
}

/** Re-run speech-to-text (e.g. after a failure or with a different language). */
export async function retranscribe(orgId: string, projectId: string, assetId: string, language?: string) {
  const asset = await assertAsset(orgId, projectId, assetId);
  if (!asset.hasAudio) throw AppError.badRequest("This file has no sound to transcribe");
  if (stt.name === "none") throw AppError.badRequest("Speech-to-text is not configured (STT_PROVIDER)");
  await prisma.asset.update({ where: { id: assetId }, data: { transcriptStatus: "pending" } });
  await queueTranscript(assetId, language);
  return prisma.asset.findUniqueOrThrow({ where: { id: assetId } });
}

export async function list(orgId: string, projectId: string) {
  await assertProjectInOrg(orgId, projectId);
  return prisma.asset.findMany({ where: { projectId }, orderBy: { createdAt: "asc" } });
}

async function assertAsset(orgId: string, projectId: string, assetId: string) {
  const asset = await prisma.asset.findFirst({ where: { id: assetId, projectId, project: { orgId } } });
  if (!asset) throw AppError.notFound("Asset");
  return asset;
}

export async function update(orgId: string, projectId: string, assetId: string, patch: { tags?: string[]; caption?: string | null }) {
  await assertAsset(orgId, projectId, assetId);
  return prisma.asset.update({ where: { id: assetId }, data: patch });
}

/** Deletes the DB row. Storage objects are left for a periodic cleanup job (renders may still reference them). */
export async function remove(orgId: string, projectId: string, assetId: string) {
  await assertAsset(orgId, projectId, assetId);
  await prisma.asset.delete({ where: { id: assetId } });
}
