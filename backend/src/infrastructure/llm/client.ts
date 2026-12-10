import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ScriptSchema, type Script } from "@propreel/renderer/schema";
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

export const scriptGenerator: ScriptGenerator =
  env.LLM_PROVIDER === "anthropic" ? new AnthropicScriptGenerator() : new MockScriptGenerator();
