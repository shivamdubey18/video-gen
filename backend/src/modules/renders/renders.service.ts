import {
  BrandSchema,
  ScriptSchema,
  VideoPropsSchema,
  scriptToProps,
  type CaptionWord,
  type PreviewContext,
  type Ratio,
  type Script,
  type VideoProps,
} from "@propreel/renderer/schema";
import { env } from "../../config/env";
import { prisma } from "../../infrastructure/db/prisma";
import { enqueue } from "../../infrastructure/queue/queues";
import { renderVideo } from "../../infrastructure/render/client";
import { storage } from "../../infrastructure/storage";
import { AppError } from "../../lib/errors";
import { sendEmail } from "../../shared/email";
import * as credits from "../credits/credits.service";
import * as music from "../music/music.service";
import { assertVideoInOrg } from "../videos/videos.service";
import { ensureVoiceovers, type VideoVoice, type VoiceoverMap } from "../voiceovers/voiceovers.service";

const BUSY = ["SCRIPTING", "VOICING", "RENDERING"];

/** Charges credits, creates a RenderJob for the latest script and queues voiceover -> render. */
export async function start(orgId: string, videoId: string, opts: { force?: boolean } = {}) {
  const video = await assertVideoInOrg(orgId, videoId);
  if (!opts.force && BUSY.includes(video.status)) throw AppError.conflict(`Video is busy (${video.status})`);

  const script = await prisma.scriptVersion.findFirst({ where: { videoId }, orderBy: { version: "desc" } });
  if (!script) throw AppError.badRequest("Generate a script before rendering");

  const job = await prisma.$transaction(async (tx) => {
    const created = await tx.renderJob.create({
      data: { videoId, scriptVersion: script.version, creditsCharged: env.CREDITS_PER_RENDER },
    });
    await credits.charge(tx, orgId, env.CREDITS_PER_RENDER, "render", created.id);
    await tx.video.update({ where: { id: videoId }, data: { status: "VOICING", error: null } });
    return created;
  });

  try {
    await enqueue("generate-voiceover", { videoId, renderJobId: job.id });
  } catch (err) {
    // Refund and reset status rather than leaving the video stuck.
    await fail(videoId, job.id, "Could not queue render");
    throw err;
  }
  return job;
}

/** Worker step 1: voiceovers. */
export async function runVoiceover(videoId: string, renderJobId: string) {
  const { video, script } = await loadJobContext(videoId, renderJobId);
  await ensureVoiceovers(videoId, video.project.orgId, script, video.language, video.voice as VideoVoice);
  await prisma.video.update({ where: { id: videoId }, data: { status: "RENDERING" } });
  await enqueue("render-video", { videoId, renderJobId });
}

/** Worker step 2: render, upload, mark ready. */
export async function runRender(videoId: string, renderJobId: string, onProgress?: (p: number) => void) {
  const { video, script } = await loadJobContext(videoId, renderJobId);
  await prisma.renderJob.update({ where: { id: renderJobId }, data: { status: "RUNNING", startedAt: new Date() } });

  const inputProps = await buildInputProps(videoId, script);
  await prisma.renderJob.update({ where: { id: renderJobId }, data: { inputProps } });

  let lastSaved = 0;
  const result = await renderVideo(video.template.compositionId, inputProps, (p) => {
    onProgress?.(p);
    if (p - lastSaved >= 0.1) {
      lastSaved = p;
      void prisma.renderJob.update({ where: { id: renderJobId }, data: { progress: p } }).catch(() => undefined);
    }
  });

  try {
    const { url } = await storage.putFile(
      `orgs/${video.project.orgId}/videos/${videoId}/renders/${renderJobId}.mp4`,
      result.filePath,
      "video/mp4",
    );
    await prisma.$transaction([
      prisma.renderJob.update({ where: { id: renderJobId }, data: { status: "DONE", progress: 1, outputUrl: url, endedAt: new Date() } }),
      prisma.video.update({ where: { id: videoId }, data: { status: "READY", outputUrl: url } }),
    ]);
    const owner = await prisma.user.findFirst({ where: { orgId: video.project.orgId, role: "OWNER" } });
    if (owner) await sendEmail(owner.email, `Your video "${script.title}" is ready`, url);
    return url;
  } finally {
    await result.cleanup();
  }
}

/** Called when a render job fails permanently: refund and surface the error. */
export async function fail(videoId: string, renderJobId: string, error: string) {
  const job = await prisma.renderJob.findUnique({ where: { id: renderJobId }, include: { video: { include: { project: true } } } });
  if (!job || job.status === "FAILED" || job.status === "DONE") return;
  await prisma.$transaction([
    prisma.renderJob.update({ where: { id: renderJobId }, data: { status: "FAILED", error, endedAt: new Date() } }),
    prisma.video.update({ where: { id: videoId }, data: { status: "FAILED", error } }),
  ]);
  await credits.refund(job.video.project.orgId, job.creditsCharged, "render_refund", renderJobId);
}

async function loadJobContext(videoId: string, renderJobId: string) {
  const job = await prisma.renderJob.findUniqueOrThrow({ where: { id: renderJobId } });
  const video = await prisma.video.findUniqueOrThrow({ where: { id: videoId }, include: { template: true, project: true } });
  const version = await prisma.scriptVersion.findUniqueOrThrow({
    where: { videoId_version: { videoId, version: job.scriptVersion } },
  });
  return { job, video, script: ScriptSchema.parse(version.script) };
}

/** Resolves brand kit, project info, asset URLs, voiceovers and music for a video. */
export async function buildPreviewContext(videoId: string, musicMood?: string): Promise<PreviewContext> {
  const video = await prisma.video.findUniqueOrThrow({
    where: { id: videoId },
    include: { project: { include: { assets: true, org: true } } },
  });
  const { project } = video;
  // Per-video branding overrides the org brand kit field by field.
  const override = (video.brandOverride ?? {}) as Record<string, unknown>;
  const brandKit = { ...((project.org.brandKit ?? {}) as Record<string, unknown>), ...override };
  const logoId = typeof brandKit.logoAssetId === "string" ? brandKit.logoAssetId : undefined;
  const logo = logoId ? await prisma.asset.findUnique({ where: { id: logoId } }) : null;
  const track = await music.resolveForVideo(video, project.orgId, musicMood);
  const byId = new Map(project.assets.map((a) => [a.id, a]));
  const wordsOf = (id: string | null | undefined) =>
    ((id ? byId.get(id)?.transcript : null) as { words?: CaptionWord[] } | null)?.words;
  const recording = video.voice === "recording" && video.narrationAssetId ? byId.get(video.narrationAssetId) : undefined;

  return {
    ratio: video.ratio as Ratio,
    brand: BrandSchema.parse({ ...brandKit, logoUrl: logo?.url }),
    project: {
      name: project.name,
      location: project.location,
      reraNumber: project.reraNumber ?? undefined,
      contactPhone: project.contactPhone ?? undefined,
      website: project.website ?? undefined,
    },
    musicUrl: track?.url,
    assets: Object.fromEntries(
      project.assets
        .filter((a) => a.type === "IMAGE" || a.type === "VIDEO")
        .map((a) => [a.id, { url: a.url, type: a.type === "VIDEO" ? ("video" as const) : ("image" as const) }]),
    ),
    voiceovers: (video.voiceovers ?? {}) as VoiceoverMap,
    transcripts: Object.fromEntries(
      project.assets.filter((a) => a.type === "VIDEO" && wordsOf(a.id)).map((a) => [a.id, wordsOf(a.id)!]),
    ),
    captions: video.captions,
    narration:
      recording && recording.durationSec
        ? { url: recording.url, durationSec: recording.durationSec, words: wordsOf(recording.id) }
        : undefined,
  };
}

export async function buildInputProps(videoId: string, script: Script): Promise<VideoProps> {
  return VideoPropsSchema.parse(scriptToProps(script, await buildPreviewContext(videoId, script.musicMood)));
}

/** For the live preview: same context as a render, including the music the render will use. */
export async function previewContext(orgId: string, videoId: string) {
  await assertVideoInOrg(orgId, videoId);
  const latest = await prisma.scriptVersion.findFirst({ where: { videoId }, orderBy: { version: "desc" } });
  const mood = latest ? ScriptSchema.parse(latest.script).musicMood : undefined;
  return buildPreviewContext(videoId, mood);
}

export async function list(orgId: string, videoId: string) {
  await assertVideoInOrg(orgId, videoId);
  return prisma.renderJob.findMany({ where: { videoId }, orderBy: { createdAt: "desc" }, omit: { inputProps: true } });
}

export async function get(orgId: string, renderId: string) {
  const job = await prisma.renderJob.findFirst({ where: { id: renderId, video: { project: { orgId } } } });
  if (!job) throw AppError.notFound("Render");
  return job;
}
