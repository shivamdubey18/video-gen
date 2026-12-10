/**
 * TTS smoke test: synthesizes one line with the configured provider and prints duration.
 * Usage (from backend/): node --import tsx scripts/tts-smoke.ts [language] [female|male]
 */
import { writeFileSync } from "node:fs";
import { pcmToWav, wavDurationSec } from "../src/infrastructure/tts/wav";
import { tts } from "../src/infrastructure/tts/client";

async function main() {
  const check = wavDurationSec(pcmToWav(Buffer.alloc(24000 * 2 * 3), 24000));
  if (Math.abs(check - 3) > 0.001) throw new Error(`WAV duration check failed: ${check}`);

  const [language = "en", voice = "female"] = process.argv.slice(2);
  const text = language === "hi" ? "बानेर, पुणे में आपका नया घर।" : "Introducing Aurum Heights, in Baner, Pune.";
  const result = await tts.synthesize(text, language, voice === "male" ? "male" : "female");
  if (!result) return console.log(`provider=${tts.name}: no audio (TTS disabled)`);
  writeFileSync("tts-smoke.wav", result.audio);
  console.log(`provider=${tts.name} ${result.contentType} ${result.durationSec.toFixed(2)}s ${result.audio.length} bytes -> tts-smoke.wav`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
