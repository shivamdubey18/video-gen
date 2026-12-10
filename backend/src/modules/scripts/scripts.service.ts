import { MAX_SCENE_SEC, ScriptSchema, TemplateSlotSchema, type Clip, type Script, type TemplateSlots } from "@propreel/renderer/schema";
import { prisma, type ScriptSource } from "../../infrastructure/db/prisma";
import { scriptGenerator } from "../../infrastructure/llm/client";
import { enqueue } from "../../infrastructure/queue/queues";
import { AppError } from "../../lib/errors";
import { assertVideoInOrg } from "../videos/videos.service";

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * Makes any script (LLM or user) safe for the template: known scene types only, durations within
 * slot ranges, media limited to the project's assets and the slot's maxMedia, unique ids.
 */
export function normalizeScript(script: Script, slots: TemplateSlots, assetIds: Set<string>): Script {
  const slotByType = new Map(slots.scenes.map((s) => [s.type, s]));
  const hasClips = script.scenes.some((s) => s.clip);
  const scenes = script.scenes
    // Clip scenes follow the user's clip order and length rather than the template's slots.
    .filter((s) => (s.clip ? assetIds.has(s.clip.assetId) : slotByType.has(s.type)))
    .map((s, i) => {
      if (s.clip) {
        const length = clamp(s.clip.endSec - s.clip.startSec, 1, MAX_SCENE_SEC);
        return { ...s, id: `s${i + 1}`, durationSec: length, mediaIds: [], bullets: undefined };
      }
      const slot = slotByType.get(s.type)!;
      return {
        ...s,
        id: `s${i + 1}`,
        durationSec: clamp(s.durationSec, slot.durationSec.min, slot.durationSec.max),
        bullets: slot.usesBullets ? s.bullets : undefined,
        mediaIds: s.mediaIds.filter((id) => assetIds.has(id)).slice(0, slot.maxMedia),
      };
    });
  // A clip-based video is the user's own sequence; only template-built scripts must have every required scene.
  const missing = hasClips ? [] : slots.scenes.filter((s) => s.required && !scenes.some((x) => x.type === s.type));
  if (missing.length) throw new Error(`Script is missing required scenes: ${missing.map((m) => m.type).join(", ")}`);
  return ScriptSchema.parse({ ...script, scenes });
}

async function saveVersion(videoId: string, script: Script, source: ScriptSource) {
  return prisma.$transaction(async (tx) => {
    const last = await tx.scriptVersion.findFirst({ where: { videoId }, orderBy: { version: "desc" } });
    const version = (last?.version ?? 0) + 1;
    const saved = await tx.scriptVersion.create({ data: { videoId, version, script, source } });
    await tx.video.update({ where: { id: videoId }, data: { status: "SCRIPTED", error: null } });
    return saved;
  });
}

type TranscriptJson = { text?: string; words?: { text: string; start: number; end: number }[] };

/** Splits text into sentences and deals them out to n scenes, balancing word counts. */
export function splitAcrossScenes(text: string, n: number): string[] {
  const sentences = text.replace(/\s+/g, " ").trim().match(/[^.!?।]+[.!?।]*\s*/g)?.map((x) => x.trim()).filter(Boolean) ?? [];
  if (n <= 0) return [];
  // Fewer sentences than scenes: split the longest piece (at a comma near the middle, else mid-word-count)
  // so no scene ends up silent while there are words to share.
  while (sentences.length < n) {
    let longest = 0;
    sentences.forEach((x, i) => {
      if (x.split(" ").length > sentences[longest].split(" ").length) longest = i;
    });
    const words = sentences[longest].split(" ");
    if (words.length < 4) break;
    const mid = words.length / 2;
    const commas = words.map((w, i) => (/[,;:]$/.test(w) ? i + 1 : -1)).filter((i) => i > 1 && i < words.length - 1);
    const cut = commas.length ? commas.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a)) : Math.round(mid);
    sentences.splice(longest, 1, words.slice(0, cut).join(" "), words.slice(cut).join(" "));
  }
  const out: string[] = Array.from({ length: n }, () => "");
  const total = sentences.reduce((a, x) => a + x.split(" ").length, 0);
  let words = 0;
  for (const [k, sentence] of sentences.entries()) {
    // Proportional by word count, but never leave a later scene with nothing left to say.
    const proportional = Math.floor((words / Math.max(1, total)) * n);
    const i = Math.min(n - 1, k, Math.max(proportional, n - (sentences.length - k)));
    out[i] = (out[i] + " " + sentence).trim();
    words += sentence.split(" ").length;
  }
  return out;
}

/** Called by the worker. Returns null when transcripts are still pending (the job re-queues itself). */
export async function generateForVideo(videoId: string, opts: { force?: boolean } = {}) {
  const video = await prisma.video.findUniqueOrThrow({
    where: { id: videoId },
    include: { template: true, project: { include: { assets: true } } },
  });
  const slots = TemplateSlotSchema.parse(video.template.slotSchema);
  const assetsById = new Map(video.project.assets.map((a) => [a.id, a]));
  const clips = ((video.inputMode === "clips" ? video.clipPlan : null) ?? []) as Clip[];
  const narration = video.voice === "recording" && video.narrationAssetId ? assetsById.get(video.narrationAssetId) : undefined;

  // Clip speech and the user's recording feed the story, so wait for their transcripts (bounded by the job).
  const waitingOn = [...clips.map((c) => assetsById.get(c.assetId)), narration].filter((a) => a?.transcriptStatus === "pending");
  if (waitingOn.length && !opts.force) return null;

  const picked = new Set(video.mediaIds);
  const media = video.project.assets.filter(
    (a) => (a.type === "IMAGE" || a.type === "VIDEO") && (!picked.size || picked.has(a.id)),
  );
  const transcriptOf = (id?: string) => ((id ? assetsById.get(id)?.transcript : null) as TranscriptJson | null)?.text?.trim();

  const notes: string[] = [];
  if (video.prompt) notes.push(video.prompt);
  if (video.inputMode === "text" && video.inputText) {
    notes.push(
      video.textMode === "exact"
        ? `The client wrote the voiceover below and it will be used word for word. Write on-screen headlines, sublines and bullets that match it, scene by scene:\n${video.inputText}`
        : `Base the story on this script/story from the client. Keep their key messages and facts, but rewrite it to fit the template:\n${video.inputText}`,
    );
  }
  if (clips.length) {
    const lines = clips.map((c, i) => {
      const said = c.keepAudio ? transcriptOf(c.assetId) : undefined;
      return `Clip ${i + 1}: ${(c.endSec - c.startSec).toFixed(1)}s, ${c.keepAudio ? `plays its own sound${said ? ` (says: "${said.slice(0, 300)}")` : ""}` : "muted, needs narration"}`;
    });
    notes.push(`The video is built from the client's clips in this order; write one scene of text per clip, then the call to action:\n${lines.join("\n")}`);
  }
  if (narration) {
    const said = transcriptOf(narration.id);
    notes.push(`The client recorded their own voiceover${said ? `: "${said.slice(0, 1500)}"` : ""}. Match the on-screen text to it.`);
  }

  const { script } = await scriptGenerator.generate({
    project: {
      name: video.project.name,
      location: video.project.location,
      builderName: video.project.builderName,
      reraNumber: video.project.reraNumber,
      details: video.project.details as Record<string, unknown>,
    },
    assets: media.map((a) => ({ id: a.id, type: a.type, tags: a.tags, caption: a.caption })),
    slots,
    language: video.language,
    tone: video.tone,
    userPrompt: notes.length ? notes.join("\n\n") : null,
  });

  let result: Script = script;
  if (clips.length) {
    // One scene per clip in the user's order, borrowing the generated copy, then the call to action.
    const copy = script.scenes.filter((s) => s.type !== "cta" && s.type !== "hook");
    const pool = copy.length ? copy : script.scenes;
    const cta = script.scenes.find((s) => s.type === "cta");
    result = {
      ...script,
      scenes: [
        ...clips.map((clip, i) => {
          const base = i === 0 ? (script.scenes.find((s) => s.type === "hook") ?? pool[0]) : pool[(i - 1) % pool.length];
          return { ...base, id: `c${i + 1}`, clip, mediaIds: [], bullets: undefined, voiceover: clip.keepAudio ? "" : base.voiceover, durationSec: clip.endSec - clip.startSec };
        }),
        ...(cta ? [cta] : []),
      ],
    };
  }
  if (video.inputMode === "text" && video.textMode === "exact" && video.inputText) {
    // The user's words, verbatim, spread over the scenes (the call to action keeps its short line).
    const spoken = result.scenes.filter((s) => s.type !== "cta");
    const parts = splitAcrossScenes(video.inputText, spoken.length);
    const byId = new Map(spoken.map((s, i) => [s.id, parts[i]]));
    result = { ...result, scenes: result.scenes.map((s) => (byId.has(s.id) ? { ...s, voiceover: byId.get(s.id)!.slice(0, 600) } : s)) };
  }

  const allowed = new Set([...media.map((a) => a.id), ...clips.map((c) => c.assetId)]);
  return saveVersion(videoId, normalizeScript(result, slots, allowed), "LLM");
}

export async function latest(videoId: string) {
  const v = await prisma.scriptVersion.findFirst({ where: { videoId }, orderBy: { version: "desc" } });
  if (!v) throw AppError.notFound("Script");
  return v;
}

export async function listVersions(orgId: string, videoId: string) {
  await assertVideoInOrg(orgId, videoId);
  return prisma.scriptVersion.findMany({ where: { videoId }, orderBy: { version: "desc" } });
}

export async function updateByUser(orgId: string, videoId: string, script: Script) {
  await assertVideoInOrg(orgId, videoId);
  const video = await prisma.video.findUniqueOrThrow({
    where: { id: videoId },
    include: { template: true, project: { include: { assets: { select: { id: true } } } } },
  });
  if (video.status === "SCRIPTING" || video.status === "VOICING" || video.status === "RENDERING") {
    throw AppError.conflict(`Video is busy (${video.status})`);
  }
  const slots = TemplateSlotSchema.parse(video.template.slotSchema);
  try {
    const normalized = normalizeScript(script, slots, new Set(video.project.assets.map((a) => a.id)));
    return await saveVersion(videoId, normalized, "USER_EDIT");
  } catch (err) {
    throw AppError.badRequest(err instanceof Error ? err.message : "Invalid script");
  }
}

export async function regenerate(orgId: string, videoId: string, opts: { prompt?: string; tone?: string }) {
  const video = await assertVideoInOrg(orgId, videoId);
  if (["SCRIPTING", "VOICING", "RENDERING"].includes(video.status)) throw AppError.conflict(`Video is busy (${video.status})`);
  await prisma.video.update({
    where: { id: videoId },
    data: { status: "SCRIPTING", error: null, prompt: opts.prompt ?? video.prompt, tone: opts.tone ?? video.tone },
  });
  try {
    await enqueue("generate-script", { videoId, orgId });
  } catch (err) {
    await prisma.video.update({ where: { id: videoId }, data: { status: video.status, error: "Could not queue script generation" } });
    throw err;
  }
  return { videoId, status: "SCRIPTING" as const };
}

/**
 * Moves a video to another template. The latest script is refitted to the new template (scene
 * types, durations, media limits); if it lacks a scene the new template requires, a fresh script
 * is generated instead.
 */
export async function switchTemplate(orgId: string, videoId: string, templateId: string) {
  const video = await assertVideoInOrg(orgId, videoId);
  if (["SCRIPTING", "VOICING", "RENDERING"].includes(video.status)) throw AppError.conflict(`Video is busy (${video.status})`);
  const template = await prisma.template.findFirst({ where: { OR: [{ id: templateId }, { key: templateId }], active: true } });
  if (!template) throw AppError.notFound("Template");
  if (template.id === video.templateId) return { videoId, templateId: template.id, regenerating: false };

  const current = await prisma.scriptVersion.findFirst({ where: { videoId }, orderBy: { version: "desc" } });
  const assets = await prisma.asset.findMany({ where: { projectId: video.projectId }, select: { id: true } });
  const slots = TemplateSlotSchema.parse(template.slotSchema);

  let refitted: Script | undefined;
  if (current) {
    try {
      refitted = normalizeScript(ScriptSchema.parse(current.script), slots, new Set(assets.map((a) => a.id)));
    } catch {
      refitted = undefined;
    }
  }
  await prisma.video.update({ where: { id: videoId }, data: { templateId: template.id } });
  if (refitted) {
    await saveVersion(videoId, refitted, "USER_EDIT");
    return { videoId, templateId: template.id, regenerating: false };
  }
  await regenerate(orgId, videoId, {});
  return { videoId, templateId: template.id, regenerating: true };
}
