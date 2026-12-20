import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { ScriptSceneSchema, ScriptSchema, type Script } from "@propreel/renderer/schema";
import { env } from "../../config/env";
import { STORY_SYSTEM_PROMPT, buildStoryUserPrompt, type StoryInput } from "../../prompts/real-estate-story";
import { mockScript } from "./mock";

export interface ScriptGenerator {
  generate(input: StoryInput): Promise<{ script: Script; usage?: unknown }>;
}

class AnthropicScriptGenerator implements ScriptGenerator {
  // Zero-arg client: picks up ANTHROPIC_API_KEY or an `ant auth login` profile.
  private client = new Anthropic();

  async generate(input: StoryInput) {
    const response = await this.client.beta.messages.parse({
      model: env.LLM_MODEL,
      max_tokens: 16000,
      // Server-side fallback if the primary model declines; routes by refusal category.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(ScriptSchema) },
      system: STORY_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildStoryUserPrompt(input) }],
    });

    if (response.stop_reason === "refusal") throw new Error("Script generation was declined by the model");
    if (response.stop_reason === "max_tokens") throw new Error("Script generation was truncated");
    if (!response.parsed_output) throw new Error("Model did not return a valid script");

    return { script: ScriptSchema.parse(response.parsed_output), usage: response.usage };
  }
}

class MockScriptGenerator implements ScriptGenerator {
  async generate(input: StoryInput) {
    return { script: mockScript(input) };
  }
}

/** What the model is asked to fill: the script minus `clip`, which only the app sets for clip-based videos. */
const LlmScriptSchema = ScriptSchema.extend({ scenes: z.array(ScriptSceneSchema.omit({ clip: true })).min(2).max(12) });
const LLM_SCRIPT_JSON_SCHEMA = z.toJSONSchema(LlmScriptSchema);

/** Extra rules for small local models, which tend to rephrase numbers and pad with generic claims. */
const SMALL_MODEL_RULES = `Extra rules:
- Copy every number, price, size, distance and date exactly as written in the project details, using digits (e.g. "₹1.1 Cr", "850 sq ft", "Dec 2027"). Never convert units, round, or spell numbers out as words.
- Do not add any claim that is not in the project details (no payment plans, approvals, awards, guarantees, "best", "No. 1").
- Keep each bullet under 35 characters so it is never cut off.
- Give every scene at least one mediaId when assets are available.`;

const NUMBER_RE = /\d+(?:[.,]\d+)*/g;
const numbersIn = (text: string) => new Set((text.match(NUMBER_RE) ?? []).map((n) => n.replace(/,/g, "")));
const SPELLED_AMOUNT_RE =
  /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred|thousand|point)\b[\s-]+(lakh|lakhs|crore|crores|cr|sq|square|bhk)\b/i;
/** Promises an ad must not make unless the client stated them (misleading-advertising risk). */
const RISKY_CLAIMS = [
  /\bguarantee[ds]?\b/i,
  /\bassured\b/i,
  /\bbest\b/i,
  /\bno\.?\s?1\b/i,
  /\bnumber one\b/i,
  /\baward[- ]?winning\b/i,
  /\bawards?\b/i,
  /\bapproved\b/i,
  /\breturns?\b/i,
  /\bappreciation\b/i,
];

/**
 * Rejects scripts whose copy has a number that is not in the input (a wrong price, size or date), an
 * amount spelled out in words (how small models slip, e.g. "eleven lakh" for ₹1.1 Cr), or a promise
 * such as "guaranteed" that the client did not make. Rejection triggers a retry, so these never
 * reach a finished ad.
 */
function checkFacts(script: Script, input: StoryInput) {
  const source = JSON.stringify(input.project) + " " + (input.userPrompt ?? "");
  const allowed = numbersIn(source);
  for (const s of script.scenes) {
    const text = [s.headline, s.subline, ...(s.bullets ?? []), s.voiceover].filter(Boolean).join(" ");
    const unknown = [...numbersIn(text)].filter((n) => !allowed.has(n));
    if (unknown.length) throw new Error(`scene ${s.id} has numbers not in the project details: ${unknown.join(", ")}`);
    const spelled = text.match(SPELLED_AMOUNT_RE);
    if (spelled) throw new Error(`scene ${s.id} spells out an amount: "${spelled[0]}"`);
    const claim = RISKY_CLAIMS.map((re) => text.match(re)).find((m) => m && !source.toLowerCase().includes(m[0].toLowerCase()));
    if (claim) throw new Error(`scene ${s.id} makes a claim not in the project details: "${claim[0]}"`);
  }
}

/** Small models often leave mediaIds empty; give such scenes the least-used project media instead of a blank frame. */
function fillEmptyMedia(script: Script, input: StoryInput): Script {
  const media = input.assets.filter((a) => a.type === "IMAGE" || a.type === "VIDEO").map((a) => a.id);
  if (!media.length) return script;
  const uses = new Map(media.map((id) => [id, 0]));
  for (const s of script.scenes) for (const id of s.mediaIds) if (uses.has(id)) uses.set(id, uses.get(id)! + 1);
  const scenes = script.scenes.map((s) => {
    const slot = input.slots.scenes.find((x) => x.type === s.type);
    if (s.mediaIds.some((id) => uses.has(id)) || !slot?.maxMedia) return s;
    const pick = [...uses.entries()].sort((a, b) => a[1] - b[1])[0][0];
    uses.set(pick, uses.get(pick)! + 1);
    return { ...s, mediaIds: [pick] };
  });
  return { ...script, scenes };
}

/**
 * Local model through Ollama (free, runs on this machine). The JSON schema goes in `format`, so the
 * model is constrained to the script shape. Small models still slip sometimes (a missing required
 * scene, a wrong number), so a bad reply is retried up to twice. If it still fails and the video has no
 * user-written text to honour, the deterministic mock script is used so the user still gets a video.
 */
class OllamaScriptGenerator implements ScriptGenerator {
  private async attempt(input: StoryInput): Promise<Script> {
    const res = await fetch(`${env.OLLAMA_URL.replace(/\/$/, "")}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(env.OLLAMA_TIMEOUT_MS),
      body: JSON.stringify({
        model: env.OLLAMA_MODEL,
        stream: false,
        think: false,
        format: LLM_SCRIPT_JSON_SCHEMA,
        options: { temperature: 0.7, num_ctx: 8192 },
        messages: [
          { role: "system", content: `${STORY_SYSTEM_PROMPT}\n\n${SMALL_MODEL_RULES}` },
          { role: "user", content: buildStoryUserPrompt(input) },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Ollama request failed (${res.status}): ${(await res.text().catch(() => "")).slice(0, 300)}`);
    const body = (await res.json()) as { message?: { content?: string }; done_reason?: string };
    if (body.done_reason === "length") throw new Error("Ollama reply was truncated");
    const script = ScriptSchema.parse(JSON.parse(body.message?.content ?? ""));
    const missing = input.slots.scenes.filter((s) => s.required && !script.scenes.some((x) => x.type === s.type));
    if (missing.length) throw new Error(`Ollama script is missing required scenes: ${missing.map((m) => m.type).join(", ")}`);
    checkFacts(script, input);
    return fillEmptyMedia(script, input);
  }

  async generate(input: StoryInput) {
    let lastError: unknown;
    for (let i = 0; i < 3; i++) {
      try {
        return { script: await this.attempt(input) };
      } catch (e) {
        lastError = e;
        console.warn(`[llm] ollama attempt ${i + 1} failed: ${e instanceof Error ? e.message : e}`);
      }
    }
    // The mock ignores user-written text and clip notes, so only fall back when there are none.
    if (!input.userPrompt) {
      console.warn("[llm] falling back to the template script writer");
      return { script: mockScript(input) };
    }
    throw lastError instanceof Error ? lastError : new Error("Script generation failed");
  }
}

export const scriptGenerator: ScriptGenerator =
  env.LLM_PROVIDER === "anthropic"
    ? new AnthropicScriptGenerator()
    : env.LLM_PROVIDER === "ollama"
      ? new OllamaScriptGenerator()
      : new MockScriptGenerator();
