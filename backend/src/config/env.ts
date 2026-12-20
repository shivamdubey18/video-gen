import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  PUBLIC_API_URL: z.string().url().default("http://localhost:4000"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),

  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),

  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default("7d"),
  INTERNAL_API_KEY: z.string().min(8),

  SIGNUP_FREE_CREDITS: z.coerce.number().int().default(10),
  CREDITS_PER_RENDER: z.coerce.number().int().default(1),

  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_BASE_URL: z.string().optional(),

  LLM_PROVIDER: z.enum(["mock", "ollama", "anthropic"]).default("mock"),
  /** Local model server for LLM_PROVIDER=ollama (free; install from ollama.com and `ollama pull` the model). */
  OLLAMA_URL: z.string().default("http://localhost:11434"),
  OLLAMA_MODEL: z.string().default("gemma4:e4b"),
  OLLAMA_TIMEOUT_MS: z.coerce.number().int().positive().default(180_000),
  LLM_MODEL: z.string().default("claude-opus-5-5"),
  ANTHROPIC_API_KEY: z.string().optional(),

  TTS_PROVIDER: z.enum(["none", "dev", "kokoro", "google", "elevenlabs"]).default("none"),
  /** Kokoro (local, free, English-only) voice ids; see the kokoro-js voice list. af_heart is the highest-rated. */
  KOKORO_VOICE_FEMALE: z.string().default("af_heart"),
  KOKORO_VOICE_MALE: z.string().default("am_michael"),
  /** Model precision: q8 is small and fast on CPU; fp32 is slightly cleaner but ~4x larger. */
  KOKORO_DTYPE: z.enum(["fp32", "fp16", "q8", "q4", "q4f16"]).default("q8"),
  TTS_SPEAKING_RATE: z.coerce.number().min(0.25).max(2).default(1),
  GOOGLE_TTS_API_KEY: z.string().optional(),
  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_MODEL: z.string().default("eleven_multilingual_v2"),
  /** Default is an ElevenLabs premade voice from their docs; replace with voices you pick in their library. */
  ELEVENLABS_VOICE_FEMALE: z.string().default("JBFqnCBsd6RMkjVDRZzb"),
  ELEVENLABS_VOICE_MALE: z.string().default("JBFqnCBsd6RMkjVDRZzb"),

  /** Speech-to-text for captions from uploaded clips and recordings. */
  STT_PROVIDER: z.enum(["none", "dev", "elevenlabs"]).default("none"),
  ELEVENLABS_STT_MODEL: z.string().default("scribe_v2"),
  /** Optional: ffprobe binary (defaults to the one bundled with Remotion). */
  FFPROBE_PATH: z.string().optional(),

  RENDER_CONCURRENCY: z.coerce.number().int().positive().optional(),
  /** Optional: path to Chrome Headless Shell (Windows long-path workaround, custom images). */
  BROWSER_EXECUTABLE: z.string().optional(),
});

// Treat empty values in .env as unset.
const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
const parsed = EnvSchema.safeParse(raw);
if (!parsed.success) {
  console.error("Invalid environment:", z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
