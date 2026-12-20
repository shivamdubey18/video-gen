import { readFileSync } from "node:fs";
import path from "node:path";
import { TemplateSlotSchema } from "@propreel/renderer/schema";
import { prisma } from "../src/infrastructure/db/prisma";
import { storage } from "../src/infrastructure/storage";
import { PRESETS, synthesize } from "./music-synth";
import { hashPassword } from "../src/lib/hash";
import seed from "./raw/seed-data.json";

async function main() {
  for (const t of seed.templates) {
    const slots = TemplateSlotSchema.parse(JSON.parse(readFileSync(path.resolve(__dirname, "..", t.slotsFile), "utf8")));
    const data = { name: t.name, description: t.description, compositionId: t.compositionId, slotSchema: slots, ratios: t.ratios };
    await prisma.template.upsert({ where: { key: t.key }, create: { key: t.key, ...data }, update: data });
    console.info(`template: ${t.key}`);
  }

  // Built-in tracks: the audio file is always (re)written, because the database can outlive storage
  // (e.g. a reused Postgres volume with a fresh checkout); skipping on an existing row would leave
  // every built-in track pointing at a missing file and fail all renders that use music.
  const upsertBuiltinTrack = async (title: string, data: { mood: string; url: string; durationSec?: number; bpm?: number; credit?: string }) => {
    const existing = await prisma.musicTrack.findFirst({ where: { orgId: null, title } });
    if (existing) await prisma.musicTrack.update({ where: { id: existing.id }, data: { url: data.url } });
    else await prisma.musicTrack.create({ data: { title, ...data } });
  };

  // Built-in starter tracks, generated in code (no licensed audio needed). Synthesis is deterministic.
  const STARTER_CREDIT = "PropReel starter track (generated, free to use)";
  for (const preset of PRESETS) {
    const { wav, durationSec } = synthesize(preset);
    const slug = preset.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const { url } = await storage.put(`music/builtin/${slug}.wav`, wav, "audio/wav");
    await upsertBuiltinTrack(preset.title, { mood: preset.mood, url, durationSec, bpm: preset.bpm, credit: STARTER_CREDIT });
    console.info(`music: ${preset.title} (${preset.mood}, ${Math.round(durationSec)}s)`);
  }

  // Licensed tracks you add to seed-data.json: { title, mood, file (path relative to prisma/raw), bpm?, credit }.
  for (const m of seed.music as { title: string; mood: string; file: string; bpm?: number; credit?: string }[]) {
    const body = readFileSync(path.resolve(__dirname, "raw", m.file));
    const type = m.file.endsWith(".wav") ? "audio/wav" : m.file.endsWith(".m4a") ? "audio/mp4" : "audio/mpeg";
    const { url } = await storage.put(`music/builtin/${path.basename(m.file)}`, body, type);
    await upsertBuiltinTrack(m.title, { mood: m.mood, url, bpm: m.bpm, credit: m.credit });
    console.info(`music: ${m.title}`);
  }

  const d = seed.demo;
  if (!(await prisma.user.findUnique({ where: { email: d.email } }))) {
    const org = await prisma.org.create({ data: { name: d.orgName, credits: d.credits } });
    await prisma.creditLedger.create({ data: { orgId: org.id, delta: d.credits, reason: "seed" } });
    await prisma.user.create({
      data: { email: d.email, name: d.name, passwordHash: await hashPassword(d.password), orgId: org.id, role: "OWNER" },
    });
    console.info(`demo user: ${d.email}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
