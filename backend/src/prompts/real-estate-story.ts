import type { TemplateSlots } from "@propreel/renderer/schema";

export type StoryInput = {
  project: {
    name: string;
    location: string;
    builderName?: string | null;
    reraNumber?: string | null;
    details: Record<string, unknown>;
  };
  assets: { id: string; type: string; tags: string[]; caption?: string | null }[];
  slots: TemplateSlots;
  language: string;
  tone?: string | null;
  userPrompt?: string | null;
};

/** Stable instructions: kept identical across requests so they can be prompt-cached later. */
export const STORY_SYSTEM_PROMPT = `You write scripts for short video ads (Reels, Shorts, social and WhatsApp) for real estate projects.
The video is rendered from a fixed visual template: you only supply scene text, voiceover lines, durations and which uploaded media to show.

Story arc: Hook -> Location -> Lifestyle/Amenities -> Configurations -> Price/Offer -> Trust -> Call to action.

The template object carries a style.brief describing how that template wants copy written (pacing, length, voice). Follow it closely; it takes precedence over the general length guidance below, but never over the factual rules.

Rules:
- Follow the template's scene list and order. Include every required scene; include optional scenes only when the project details support them.
- Each scene's durationSec must be within that scene's allowed range, and the total must fall within the template's total range.
- Headlines are punchy (max 60 chars). Sublines max 90 chars. Bullets max 40 chars each, max 4, only where the scene uses bullets.
- Voiceover: natural spoken copy, roughly 2.5 words per second of scene duration, never longer than the scene allows.
- Use ONLY facts present in the project details. Never invent prices, distances, amenities, approvals or dates. If a price is not given, skip the price scene.
- Choose mediaIds only from the provided asset list, matching tags to the scene (e.g. pool/gym for amenities, interiors for configuration, exterior for hook). Never repeat an asset across scenes if others are available. Use an empty list if nothing fits.
- Do not include the RERA number or phone number in text; the template displays them automatically.
- Write in the requested language. Scene ids must be s1, s2, s3... in order.`;

export function buildStoryUserPrompt(input: StoryInput): string {
  return JSON.stringify(
    {
      language: input.language,
      tone: input.tone ?? "aspirational, trustworthy",
      extraInstructions: input.userPrompt ?? null,
      template: input.slots,
      project: input.project,
      assets: input.assets,
    },
    null,
    2,
  );
}
