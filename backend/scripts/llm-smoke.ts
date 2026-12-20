/**
 * LLM smoke test: writes a script for a sample project with the configured provider and prints it.
 * Usage (from backend/): node --import tsx scripts/llm-smoke.ts [template-key] [language]
 * Compare local models with e.g. OLLAMA_MODEL=gemma4:e4b npm run llm:smoke -- pulse
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { TemplateSlotSchema } from "@propreel/renderer/schema";
import { env } from "../src/config/env";
import { scriptGenerator } from "../src/infrastructure/llm/client";
import { normalizeScript } from "../src/modules/scripts/scripts.service";

async function main() {
  const [template = "signature", language = "en"] = process.argv.slice(2);
  const slotsFile = path.resolve(__dirname, "../../renderer/src/templates", template, "slots.json");
  const slots = TemplateSlotSchema.parse(JSON.parse(readFileSync(slotsFile, "utf8")));
  const assets = [
    { id: "a1", type: "IMAGE", tags: ["exterior", "hero"], caption: null },
    { id: "a2", type: "IMAGE", tags: ["pool"], caption: null },
    { id: "a3", type: "IMAGE", tags: ["living_room", "interior"], caption: null },
    { id: "a4", type: "IMAGE", tags: ["bedroom"], caption: null },
    { id: "a5", type: "VIDEO", tags: ["aerial"], caption: null },
  ];

  const started = Date.now();
  const { script } = await scriptGenerator.generate({
    project: {
      name: "Lumina Towers",
      location: "Baner, Pune",
      builderName: "Nilaya Builders",
      reraNumber: "DEMO-RERA-0001",
      details: {
        configurations: ["2 BHK, 850 sq ft", "3 BHK, 1,250 sq ft"],
        amenities: ["Infinity pool", "Gym", "Clubhouse", "Kids play area", "Jogging track"],
        nearby: ["Balewadi High Street, 5 min", "Hinjewadi IT Park, 15 min", "Mumbai-Pune Expressway, 10 min"],
        usps: ["Lake-facing towers", "Only 4 homes per floor"],
        priceRange: "₹1.1 Cr onwards",
        offer: "Zero stamp duty till 31 Jan",
        possession: "Dec 2027",
      },
    },
    assets,
    slots,
    language,
  });
  const secs = ((Date.now() - started) / 1000).toFixed(1);

  // Same check the app applies before saving, so a pass here means the script is usable.
  const normalized = normalizeScript(script, slots, new Set(assets.map((a) => a.id)));
  const provider = env.LLM_PROVIDER === "ollama" ? `ollama/${env.OLLAMA_MODEL}` : env.LLM_PROVIDER;
  console.log(`provider=${provider} template=${template} ${secs}s  "${normalized.title}" mood=${normalized.musicMood}`);
  for (const s of normalized.scenes) {
    console.log(`\n[${s.id} ${s.type} ${s.durationSec}s] ${s.headline}${s.subline ? ` | ${s.subline}` : ""}`);
    if (s.bullets?.length) console.log(`  • ${s.bullets.join("  • ")}`);
    console.log(`  VO: ${s.voiceover}`);
    console.log(`  media: ${s.mediaIds.join(", ") || "-"}`);
  }
}

// Exit explicitly: importing the scripts service opens a Redis (queue) connection that keeps Node alive.
main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
