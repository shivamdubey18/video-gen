import { env } from "../../config/env";
import { pcmToWav, wavDurationSec } from "./wav";

export type Voice = "female" | "male";
export type VoiceoverResult = { audio: Buffer; contentType: string; durationSec: number };

export interface TtsProvider {
  readonly name: string;
  /** Returns null when the provider produces no audio ("none"). */
  synthesize(text: string, language: string, voice: Voice): Promise<VoiceoverResult | null>;
}

/** App language codes -> BCP-47 locales used for Indian-English and regional voices. */
const LOCALES: Record<string, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
  ta: "ta-IN",
  te: "te-IN",
  kn: "kn-IN",
  gu: "gu-IN",
  bn: "bn-IN",
  ml: "ml-IN",
};
const localeFor = (language: string) => LOCALES[language] ?? (language.includes("-") ? language : "en-IN");

const wavResult = (wav: Buffer): VoiceoverResult => ({ audio: wav, contentType: "audio/wav", durationSec: wavDurationSec(wav) });

async function failIfNotOk(res: Response, provider: string) {
  if (res.ok) return;
  const body = await res.text().catch(() => "");
  throw new Error(`${provider} TTS failed (${res.status}): ${body.slice(0, 300)}`);
}

class NoTts implements TtsProvider {
  readonly name = "none";
  async synthesize() {
    return null;
  }
}

/**
 * Local development voice: no API key, one soft beep per word at ~2.5 words/sec.
 * Lets you test timing, scene stretching and music ducking end to end.
 */
class DevTts implements TtsProvider {
  readonly name = "dev";
  async synthesize(text: string, _language: string, voice: Voice) {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const sampleRate = 24000;
    const perWord = 0.4;
    const total = Math.max(0.5, words * perWord + 0.2);
    const pcm = Buffer.alloc(Math.round(total * sampleRate) * 2);
    const freq = voice === "male" ? 220 : 440;
    for (let w = 0; w < words; w++) {
      const start = Math.round((0.1 + w * perWord) * sampleRate);
      const len = Math.round(0.12 * sampleRate);
      for (let i = 0; i < len; i++) {
        const fade = Math.min(1, i / 240, (len - i) / 240);
        pcm.writeInt16LE(Math.round(Math.sin((2 * Math.PI * freq * i) / sampleRate) * 6000 * fade), (start + i) * 2);
      }
    }
    return wavResult(pcmToWav(pcm, sampleRate));
  }
}

/** Google Cloud Text-to-Speech (REST, API key). Broad Indian-language coverage, low cost. */
class GoogleTts implements TtsProvider {
  readonly name = "google";
  async synthesize(text: string, language: string, voice: Voice) {
    if (!env.GOOGLE_TTS_API_KEY) throw new Error("GOOGLE_TTS_API_KEY is not set");
    const res = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": env.GOOGLE_TTS_API_KEY },
      body: JSON.stringify({
        input: { text },
        // Gender + locale lets Google pick its default voice for that language.
        voice: { languageCode: localeFor(language), ssmlGender: voice === "male" ? "MALE" : "FEMALE" },
        audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24000, speakingRate: env.TTS_SPEAKING_RATE },
      }),
    });
    await failIfNotOk(res, "Google");
    const { audioContent } = (await res.json()) as { audioContent?: string };
    if (!audioContent) throw new Error("Google TTS returned no audio");
    return wavResult(Buffer.from(audioContent, "base64")); // LINEAR16 responses include a WAV header
  }
}

/** ElevenLabs (REST). Most natural voices; set voice ids per gender in env. */
class ElevenLabsTts implements TtsProvider {
  readonly name = "elevenlabs";
  async synthesize(text: string, _language: string, voice: Voice) {
    if (!env.ELEVENLABS_API_KEY) throw new Error("ELEVENLABS_API_KEY is not set");
    const voiceId = voice === "male" ? env.ELEVENLABS_VOICE_MALE : env.ELEVENLABS_VOICE_FEMALE;
    const sampleRate = 24000;
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=pcm_${sampleRate}`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "xi-api-key": env.ELEVENLABS_API_KEY },
        body: JSON.stringify({ text, model_id: env.ELEVENLABS_MODEL }),
      },
    );
    await failIfNotOk(res, "ElevenLabs");
    const pcm = Buffer.from(await res.arrayBuffer()); // raw 16-bit mono PCM
    return wavResult(pcmToWav(pcm, sampleRate));
  }
}

export const tts: TtsProvider = (() => {
  switch (env.TTS_PROVIDER) {
    case "dev":
      return new DevTts();
    case "google":
      return new GoogleTts();
    case "elevenlabs":
      return new ElevenLabsTts();
    case "none":
    default:
      return new NoTts();
  }
})();

/** Rough spoken duration used to size scenes when there is no audio. */
export const estimateSpeechSec = (text: string) => text.trim().split(/\s+/).filter(Boolean).length / 2.5;
