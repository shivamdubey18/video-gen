import type { MediaRef } from "@propreel/renderer/schema";

/** Original illustrations (public/landing) used as sample footage in the landing page demos. */
export const LANDING_MEDIA: MediaRef[] = ["exterior", "aerial", "pool", "living", "kitchen"].map((name) => ({
  url: `/landing/${name}.svg`,
  type: "image",
}));

export const LANDING_TEMPLATES = [
  {
    id: "Pulse",
    name: "Pulse",
    tag: "Reels",
    posterFrame: 45,
    blurb: "Punch-zoom cuts, bold type and word-by-word captions for fast social feeds.",
  },
  {
    id: "Signature",
    name: "Signature",
    tag: "Luxury",
    posterFrame: 240,
    blurb: "Serif headlines, slow camera moves and a gold accent for premium launches.",
  },
  {
    id: "Atelier",
    name: "Atelier",
    tag: "Editorial",
    posterFrame: 470,
    blurb: "Framed photography, hairline rules and chapter numerals. Quiet and refined.",
  },
  {
    id: "TopReasons",
    name: "Top Reasons",
    tag: "Listicle",
    posterFrame: 700,
    blurb: "“N reasons to choose” countdown with swipe-in cards and story-style progress.",
  },
] as const;
