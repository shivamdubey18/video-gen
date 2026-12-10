import type { MusicMood, Script, ScriptScene, SceneType, TemplateStyle } from "@propreel/renderer/schema";
import type { StoryInput } from "../../prompts/real-estate-story";

const str = (v: unknown) => (typeof v === "string" ? v : undefined);
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

const TAG_HINTS: Record<SceneType, string[]> = {
  hook: ["exterior", "aerial", "hero", "facade"],
  location: ["aerial", "location", "map", "exterior"],
  amenities: ["pool", "gym", "clubhouse", "garden", "amenity"],
  configuration: ["interior", "living_room", "bedroom", "kitchen"],
  price: ["exterior", "interior"],
  trust: ["builder", "exterior"],
  cta: ["exterior", "hero"],
};

type Copy = TemplateStyle["copy"];
type Facts = {
  name: string;
  location: string;
  builder?: string;
  amenities: string[];
  configs: string[];
  nearby: string[];
  usps: string[];
  price?: string;
  offer?: string;
  possession?: string;
};
type Lines = { headline: string; subline?: string; bullets?: string[]; voiceover: string } | null;

const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"];
const MOOD: Record<Copy, MusicMood> = { standard: "luxury", punchy: "upbeat", minimal: "calm", reasons: "upbeat", offer: "upbeat", specs: "corporate" };

/** Scene copy per template style. Returns null when the project has no facts for that scene. */
function lines(type: SceneType, copy: Copy, f: Facts, reason: number): Lines {
  const ord = ORDINALS[reason - 1] ?? "Next";
  const bulletCount = copy === "punchy" || copy === "minimal" || copy === "offer" ? 3 : 4;
  const bullets = (xs: string[]) => xs.slice(0, bulletCount).map((x) => clip(x, 40));
  switch (type) {
    case "hook": {
      const headline = {
        standard: f.usps[0] ?? `Discover ${f.name}`,
        punchy: f.usps[0] ?? `This is ${f.name}`,
        minimal: f.usps[0] ?? `A quieter address in ${f.location}`,
        reasons: `Reasons to choose ${f.name}`,
        offer: f.offer ?? f.usps[0] ?? `Now launching: ${f.name}`,
        specs: f.name,
      }[copy];
      const voiceover = {
        standard: `Introducing ${f.name}, in ${f.location}.`,
        punchy: `Stop scrolling. ${f.name}, ${f.location}.`,
        minimal: `${f.name}. ${f.location}.`,
        reasons: `Here's why ${f.name} belongs on your list.`,
        offer: f.offer ? `${f.name}, ${f.location}. ${f.offer}.` : `${f.name} is now launching in ${f.location}.`,
        specs: `${f.name}, ${f.location}. Here are the facts.`,
      }[copy];
      return { headline: clip(headline, 60), subline: clip(`${f.configs.join(" & ") || "Premium homes"} in ${f.location}`, 90), voiceover };
    }
    case "location":
      if (!f.nearby.length && copy !== "standard") return null;
      return {
        headline: { standard: "Everything, minutes away", punchy: "Minutes from everything", minimal: "The address", reasons: "Connected to everything", offer: "Prime location", specs: "Connectivity" }[copy],
        bullets: bullets(f.nearby),
        voiceover: clip(
          {
            standard: `Perfectly connected in ${f.location}.`,
            punchy: f.nearby.length ? `${f.nearby[0]}.` : `Right in ${f.location}.`,
            minimal: `In ${f.location}, with everything close at hand.`,
            reasons: `${ord}, the location. ${f.nearby[0] ?? ""}.`,
            offer: f.nearby.length ? `${f.nearby[0]}.` : `Right in ${f.location}.`,
            specs: f.nearby.length ? `${f.nearby.slice(0, 3).join(". ")}.` : `Located in ${f.location}.`,
          }[copy],
          240,
        ),
      };
    case "amenities":
      if (!f.amenities.length) return null;
      return {
        headline: { standard: "Live the resort life", punchy: "Resort life, daily", minimal: "Considered amenities", reasons: "Resort-style amenities", offer: "Resort-style living", specs: "Amenities" }[copy],
        bullets: bullets(f.amenities),
        voiceover: clip(
          {
            standard: `Enjoy ${f.amenities.slice(0, 3).join(", ")} and more.`,
            punchy: `${f.amenities.slice(0, 3).join(". ")}.`,
            minimal: `${f.amenities.slice(0, 2).join(" and ")}, quietly at your doorstep.`,
            reasons: `${ord}, the lifestyle: ${f.amenities.slice(0, 3).join(", ")}.`,
            offer: `${f.amenities.slice(0, 3).join(", ")}, all included.`,
            specs: `Amenities include ${f.amenities.slice(0, 4).join(", ")}.`,
          }[copy],
          240,
        ),
      };
    case "configuration":
      if (!f.configs.length) return null;
      return {
        headline: { standard: "Homes designed for you", punchy: "Space that fits", minimal: "The residences", reasons: "Homes with room to grow", offer: "Spacious homes", specs: "Configurations" }[copy],
        bullets: bullets(f.configs),
        voiceover: clip(
          {
            standard: `Choose from ${f.configs.join(" and ")}.`,
            punchy: `${f.configs.join(". ")}.`,
            minimal: `Residences of ${f.configs.join(" and ")}.`,
            reasons: `${ord}, the homes: ${f.configs.join(" and ")}.`,
            offer: `${f.configs.join(" and ")}.`,
            specs: `Configurations: ${f.configs.join(", ")}.`,
          }[copy],
          240,
        ),
      };
    case "price":
      if (!f.price) return null;
      return {
        headline: clip({ standard: `Starting ${f.price}`, punchy: `From ${f.price}`, minimal: `From ${f.price}`, reasons: "Smart value", offer: `Starting ${f.price}`, specs: `Starting ${f.price}` }[copy], 60),
        subline: clip(copy === "reasons" ? [`Starting ${f.price}`, f.offer].filter(Boolean).join(" · ") : (f.offer ?? ""), 90) || undefined,
        voiceover: clip(copy === "reasons" ? `${ord}, the value. Starting at ${f.price}.` : `Starting at just ${f.price}.`, 240),
      };
    case "trust":
      if (!f.builder && !f.possession) return null;
      return {
        headline: clip(f.builder ? `By ${f.builder}` : "Built on trust", 60),
        bullets: f.possession ? [clip(copy === "specs" ? `Possession · ${f.possession}` : `Possession ${f.possession}`, 40)] : undefined,
        voiceover: copy === "reasons" ? `${ord}, a developer you can trust.` : copy === "minimal" ? "Crafted with care, delivered with certainty." : "Built with quality you can trust.",
      };
    case "cta":
      return {
        headline: { standard: "Book your site visit today", punchy: "Book your visit now", minimal: "Visit by appointment", reasons: "Book your site visit", offer: "Book your visit now", specs: "Schedule a site visit" }[copy],
        voiceover: { standard: "Call now to book your site visit.", punchy: "Tap to call. Book your site visit today.", minimal: "We would be delighted to show you around.", reasons: "Book your site visit today.", offer: "Call now to book your site visit.", specs: "Call to schedule your site visit." }[copy],
      };
  }
}

/** Deterministic script for local dev without an LLM key. Uses only provided facts and follows the template's copy style. */
export function mockScript(input: StoryInput): Script {
  const d = input.project.details;
  const copy: Copy = input.slots.style?.copy ?? "standard";
  const facts: Facts = {
    name: input.project.name,
    location: input.project.location,
    builder: input.project.builderName ?? undefined,
    amenities: list(d.amenities),
    configs: list(d.configurations),
    nearby: list(d.nearby),
    usps: list(d.usps),
    price: str(d.priceRange),
    offer: str(d.offer),
    possession: str(d.possession),
  };

  const used = new Set<string>();
  const pickMedia = (type: SceneType, max: number) => {
    if (max === 0) return [];
    const images = input.assets.filter((a) => a.type === "IMAGE" || a.type === "VIDEO");
    const preferred = images.filter((a) => !used.has(a.id) && a.tags.some((t) => TAG_HINTS[type].includes(t)));
    const rest = images.filter((a) => !used.has(a.id));
    // Once every asset has been shown, allow reuse so no scene is left without media.
    const reuse = images.filter((a) => a.tags.some((t) => TAG_HINTS[type].includes(t))).concat(images);
    const chosen = [...new Set([...preferred, ...rest, ...reuse].map((a) => a.id))].slice(0, max);
    chosen.forEach((id) => used.add(id));
    return chosen;
  };

  const scenes: ScriptScene[] = [];
  let reason = 0;
  for (const slot of input.slots.scenes) {
    const isReason = slot.type !== "hook" && slot.type !== "cta";
    const text = lines(slot.type, copy, facts, reason + 1);
    if (!text) {
      if (slot.required) throw new Error(`Project details have nothing for the required "${slot.type}" scene`);
      continue;
    }
    if (isReason) reason++;
    scenes.push({
      id: `s${scenes.length + 1}`,
      type: slot.type,
      durationSec: Math.min(slot.durationSec.max, slot.durationSec.min + 1),
      mediaIds: pickMedia(slot.type, Math.min(slot.maxMedia, 2)),
      ...text,
      bullets: slot.usesBullets && text.bullets?.length ? text.bullets : undefined,
    });
  }
  return { title: clip(`${input.project.name} – ${input.project.location}`, 80), musicMood: MOOD[copy], scenes };
}
