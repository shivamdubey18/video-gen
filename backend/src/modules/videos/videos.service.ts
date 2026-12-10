import { randomUUID } from "node:crypto";
import { Prisma, prisma } from "../../infrastructure/db/prisma";
import { enqueue } from "../../infrastructure/queue/queues";
import { AppError } from "../../lib/errors";
import { toSkipTake } from "../../shared/pagination";
import { assertProjectInOrg } from "../projects/projects.service";
import * as templates from "../templates/templates.service";
// Circular with scripts.service (it uses assertVideoInOrg); safe because both only call each other at runtime.
import * as scripts from "../scripts/scripts.service";
import * as music from "../music/music.service";
import type { CreateVideoBody, UpdateVideoBody } from "./videos.validation";

export async function assertVideoInOrg(orgId: string, videoId: string) {
  const video = await prisma.video.findFirst({ where: { id: videoId, project: { orgId } } });
  if (!video) throw AppError.notFound("Video");
  return video;
}

/** Checks that every referenced asset belongs to the project (and is the right kind). */
async function assertAssets(projectId: string, refs: { ids: string[]; types: string[]; label: string }[]) {
  const all = [...new Set(refs.flatMap((r) => r.ids))];
  if (!all.length) return;
  const found = await prisma.asset.findMany({ where: { projectId, id: { in: all } }, select: { id: true, type: true } });
  const byId = new Map(found.map((a) => [a.id, a.type]));
  for (const ref of refs) {
    for (const id of ref.ids) {
      const type = byId.get(id);
      if (!type || !ref.types.includes(type)) throw AppError.badRequest(`${ref.label}: file ${id} is not in this project`);
    }
  }
}

/**
 * Creates one video per selected template from the same inputs. They share a batchId so the
 * results can be compared side by side. Credits are charged per render, not here.
 */
export async function create(orgId: string, input: CreateVideoBody) {
  await assertProjectInOrg(orgId, input.projectId);
  const templateKeys = [...new Set(input.templateIds?.length ? input.templateIds : [input.templateId!])];
  const chosen = await Promise.all(templateKeys.map((t) => templates.get(t)));
  const unsupported = chosen.filter((t) => !t.ratios.includes(input.ratio));
  if (unsupported.length) throw AppError.badRequest(`${unsupported.map((t) => t.name).join(", ")} do not support ${input.ratio}`);

  await assertAssets(input.projectId, [
    { ids: input.mediaIds, types: ["IMAGE", "VIDEO"], label: "Media" },
    { ids: (input.clipPlan ?? []).map((c) => c.assetId), types: ["VIDEO"], label: "Clips" },
    { ids: input.narrationAssetId ? [input.narrationAssetId] : [], types: ["AUDIO", "VIDEO"], label: "Recording" },
    { ids: input.brandOverride?.logoAssetId ? [input.brandOverride.logoAssetId] : [], types: ["LOGO", "IMAGE"], label: "Logo" },
  ]);
  if (input.musicTrackId) await music.getUsable(orgId, input.musicTrackId);

  const batchId = chosen.length > 1 ? randomUUID() : null;
  const videos = [];
  for (const template of chosen) {
    const video = await prisma.video.create({
      data: {
        projectId: input.projectId,
        templateId: template.id,
        batchId,
        ratio: input.ratio,
        language: input.language,
        tone: input.tone,
        prompt: input.prompt,
        inputMode: input.inputMode,
        inputText: input.inputMode === "text" ? input.inputText : null,
        textMode: input.inputMode === "text" ? input.textMode : null,
        clipPlan: input.inputMode === "clips" ? input.clipPlan : undefined,
        mediaIds: input.mediaIds,
        voice: input.voice,
        narrationAssetId: input.voice === "recording" ? input.narrationAssetId : null,
        musicMode: input.musicMode,
        musicTrackId: input.musicMode === "track" ? input.musicTrackId : null,
        captions: input.captions,
        brandOverride: input.brandOverride,
        status: "SCRIPTING",
      },
    });
    try {
      await enqueue("generate-script", { videoId: video.id, orgId, autoRender: input.autoRender });
    } catch (err) {
      // Never leave a video stuck in SCRIPTING if the queue is unreachable.
      await prisma.video.update({ where: { id: video.id }, data: { status: "FAILED", error: "Could not queue script generation" } });
      throw err;
    }
    videos.push(video);
  }
  // First video at the top level keeps single-template clients working.
  return { ...videos[0], batchId, videos };
}

export async function list(orgId: string, q: { projectId?: string; batchId?: string; page: number; pageSize: number }) {
  const where = { project: { orgId }, ...(q.projectId ? { projectId: q.projectId } : {}), ...(q.batchId ? { batchId: q.batchId } : {}) };
  const [items, total] = await Promise.all([
    prisma.video.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...toSkipTake(q),
      include: { template: { select: { name: true, key: true } }, project: { select: { name: true } } },
    }),
    prisma.video.count({ where }),
  ]);
  return { items, total };
}

export async function get(orgId: string, id: string) {
  await assertVideoInOrg(orgId, id);
  return prisma.video.findUniqueOrThrow({
    where: { id },
    include: {
      template: true,
      project: { select: { id: true, name: true, location: true } },
      musicTrack: { select: { id: true, title: true, mood: true } },
      scripts: { orderBy: { version: "desc" }, take: 1 },
      renders: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });
}

/** Voice/format changes apply to the next render; not allowed while the video is busy. */
export async function update(orgId: string, id: string, input: UpdateVideoBody) {
  const video = await assertVideoInOrg(orgId, id);
  if (["SCRIPTING", "VOICING", "RENDERING"].includes(video.status)) throw AppError.conflict(`Video is busy (${video.status})`);
  const { templateId, ...rest } = input;
  if (rest.musicTrackId) {
    await music.getUsable(orgId, rest.musicTrackId);
    rest.musicMode ??= "track";
  }
  if (rest.voice === "recording" && !(rest.narrationAssetId ?? video.narrationAssetId)) throw AppError.badRequest("Upload your recording first");
  await assertAssets(video.projectId, [
    { ids: rest.narrationAssetId ? [rest.narrationAssetId] : [], types: ["AUDIO", "VIDEO"], label: "Recording" },
    { ids: rest.brandOverride?.logoAssetId ? [rest.brandOverride.logoAssetId] : [], types: ["LOGO", "IMAGE"], label: "Logo" },
  ]);
  if (rest.musicMode === "track" && !(rest.musicTrackId ?? video.musicTrackId)) throw AppError.badRequest("Pick a track for musicMode \"track\"");
  const template = await templates.get(templateId ?? video.templateId);
  const ratio = input.ratio ?? video.ratio;
  if (!template.ratios.includes(ratio)) throw AppError.badRequest(`${template.name} does not support ${ratio}`);
  const { brandOverride, ...fields } = rest;
  const updated = await prisma.video.update({
    where: { id },
    data: { ...fields, ...(brandOverride !== undefined ? { brandOverride: brandOverride ?? Prisma.DbNull } : {}) },
  });
  if (template.id === video.templateId) return updated;
  await scripts.switchTemplate(orgId, id, template.id);
  return prisma.video.findUniqueOrThrow({ where: { id } });
}

export async function remove(orgId: string, id: string) {
  await assertVideoInOrg(orgId, id);
  await prisma.video.delete({ where: { id } });
}
