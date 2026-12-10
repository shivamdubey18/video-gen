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
  {
    id: "Offer",
    name: "Offer",
    tag: "Launch",
    posterFrame: 930,
    blurb: "Leads with your price and offer: starburst price badge, ticker tape and a pulsing call button.",
  },
  {
    id: "LocationMap",
    name: "Location Map",
    tag: "Location",
    posterFrame: 300,
    blurb: "An animated map drops a pin on your project and draws routes to landmarks with travel times.",
  },
  {
    id: "SpecSheet",
    name: "Spec Sheet",
    tag: "Data-led",
    posterFrame: 760,
    blurb: "A clean fact sheet: sizes, prices and distances that count up, on a light background.",
  },
  {
    id: "Mosaic",
    name: "Mosaic",
    tag: "Collage",
    posterFrame: 480,
    blurb: "Magazine-style photo grids whose tiles slide in from every side. Great when you have lots of photos.",
  },
] as const;
