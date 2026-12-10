import { readFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env";

export type TranscriptWord = { text: string; start: number; end: number };
export type Transcript = { language: string | null; text: string; words: TranscriptWord[] };

export interface SpeechToText {
  readonly name: string;
  /** Returns null when transcription is turned off. */
  transcribe(filePath: string, opts: { language?: string; durationSec?: number | null }): Promise<Transcript | null>;
}

class NoStt implements SpeechToText {
  readonly name = "none";
  async transcribe() {
    return null;
  }
}

/** Offline stand-in: a fixed sentence spread over the clip, so caption timing can be tested without a key. */
class DevStt implements SpeechToText {
  readonly name = "dev";
  async transcribe(_filePath: string, opts: { durationSec?: number | null }) {
    const text = "This is a sample transcript from your clip so you can check caption timing";
    const words = text.split(" ");
    const span = Math.max(1, (opts.durationSec ?? words.length / 2.5) - 0.5);
    const per = span / words.length;
    return {
      language: "en",
      text,
      words: words.map((w, i) => ({ text: w, start: +(0.25 + i * per).toFixed(2), end: +(0.25 + (i + 0.9) * per).toFixed(2) })),
    };
  }
}

/** ISO-639-1 codes from our language field ("en", "en-IN", "hi"...). */
const isoLanguage = (language?: string) => language?.split("-")[0].toLowerCase() || undefined;

/** ElevenLabs Scribe: accepts audio or video files and returns word timestamps. */
class ElevenLabsStt implements SpeechToText {
  readonly name = "elevenlabs";
  async transcribe(filePath: string, opts: { language?: string }) {
    if (!env.ELEVENLABS_API_KEY) throw new Error("ELEVENLABS_API_KEY is not set");
    const form = new FormData();
    form.append("model_id", env.ELEVENLABS_STT_MODEL);
    form.append("timestamps_granularity", "word");
    form.append("tag_audio_events", "false");
    const language = isoLanguage(opts.language);
    if (language) form.append("language_code", language);
    form.append("file", new Blob([await readFile(filePath)]), path.basename(filePath));

    const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
      method: "POST",
      headers: { "xi-api-key": env.ELEVENLABS_API_KEY },
      body: form,
    });
    if (!res.ok) throw new Error(`ElevenLabs speech-to-text failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const body = (await res.json()) as {
      language_code?: string;
      text?: string;
      words?: { text: string; type: string; start?: number | null; end?: number | null }[];
    };
    const words = (body.words ?? [])
      .filter((w) => w.type === "word" && w.start != null && w.end != null)
      .map((w) => ({ text: w.text.trim(), start: w.start!, end: w.end! }))
      .filter((w) => w.text);
    return { language: body.language_code ?? null, text: body.text ?? words.map((w) => w.text).join(" "), words };
  }
}

export const stt: SpeechToText =
  env.STT_PROVIDER === "elevenlabs" ? new ElevenLabsStt() : env.STT_PROVIDER === "dev" ? new DevStt() : new NoStt();
