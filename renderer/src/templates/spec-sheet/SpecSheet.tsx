import React from "react";
import { AbsoluteFill, Easing, Img, Loop, Sequence, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { FPS, type Brand, type MediaRef, type RenderScene, type VideoProps } from "../../schema";
import { Timeline, captionBand } from "../../components/Timeline";
import { MediaItem } from "../../components/MediaItem";
import { useUnit } from "../../components/Text";
import { CountUp, isLightColor, pad2, parseSpec, parseTravel, splitPrice, useSceneIn, useSceneOut } from "../../components/kit";

const { fontFamily: GROTESK } = loadGrotesk("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin", "latin-ext"] });
const { fontFamily: MONO_FAMILY } = loadMono("normal", { weights: ["400", "500", "700"], subsets: ["latin", "latin-ext"] });
const grotesk = `${GROTESK}, "Helvetica Neue", Arial, sans-serif`;
const mono = `${MONO_FAMILY}, Consolas, monospace`;

const PAPER = "#F3F0E8";
/** Header hairline position and content top, in 1080-based units. */
const HEADER_LINE = 118;
const CONTENT_TOP = 152;

/** Approximate glyph widths (em) used to estimate wrapping when fitting text. */
const CW = { head: 0.56, body: 0.52, mono: 0.6 };

const ease = Easing.bezier(0.16, 1, 0.3, 1);
/** Eased 0 -> 1 between `delay` and `delay + length` (scene-local frames). */
const useProgress = (delay: number, length = 18) => {
  const frame = useCurrentFrame();
  return interpolate(frame - delay, [0, length], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
};

/** Greedy word-wrap estimate: number of lines `text` needs at font size `fs` in `width` px. */
function lineCount(text: string, fs: number, width: number, cw: number): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length || width <= 0) return 1;
  const space = fs * 0.28;
  let lines = 1;
  let cur = 0;
  for (const w of words) {
    const len = w.length * fs * cw;
    if (cur === 0) cur = len;
    else if (cur + space + len <= width) cur += space + len;
    else {
      lines++;
      cur = len;
    }
    while (cur > width) {
      lines++;
      cur -= width;
    }
  }
  return lines;
}

type Palette = { ink: string; muted: string; hair: string; accent: string; accentInk: string };

function palette(brand: Brand): Palette {
  const ink = isLightColor(brand.primaryColor) ? "#17181C" : brand.primaryColor;
  return {
    ink,
    muted: `color-mix(in srgb, ${ink} 64%, ${PAPER})`,
    hair: `color-mix(in srgb, ${ink} 24%, ${PAPER})`,
    accent: brand.accentColor,
    // Accent darkened towards the ink so small accent text stays readable on paper.
    accentInk: `color-mix(in srgb, ${brand.accentColor} 72%, ${ink})`,
  };
}

/**
 * "Spec Sheet": a clean, data-led fact sheet on light paper. A running header with an accent progress
 * line, framed media that wipes in, a numbered section counter and a data block per scene type
 * (spec cards, travel-time bars, checklists, tables) with hairlines that draw as rows arrive.
 */
export const SpecSheet: React.FC<VideoProps> = ({ scenes, brand, project, musicUrl, captions, narration }) => {
  const pal = palette(brand);
  return (
    <Timeline
      scenes={scenes}
      musicUrl={musicUrl}
      captions={captions}
      narration={narration}
      captionHighlight={brand.accentColor}
      background={pal.ink}
      renderScene={(scene, i, _words, captioned) => (
        <SheetScene
          scene={scene}
          index={i}
          total={scenes.length}
          brand={brand}
          pal={pal}
          project={project}
          isLast={i === scenes.length - 1}
          captioned={captioned}
        />
      )}
      overlay={<Header brand={brand} pal={pal} project={project} />}
    />
  );
};

/** Running header: location left, logo or name right, hairline with an accent line tracking the whole video. */
const Header: React.FC<{ brand: Brand; pal: Palette; project: VideoProps["project"] }> = ({ brand, pal, project }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width, height } = useVideoConfig();
  const unit = useUnit();
  const m = margin(width, height) * unit;
  const progress = interpolate(frame, [0, durationInFrames - 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fade = interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const intro = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp", easing: ease });
  return (
    <AbsoluteFill style={{ opacity: fade, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: m,
          right: m,
          top: 0,
          height: HEADER_LINE * unit,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 32 * unit,
          opacity: intro,
        }}
      >
        <div
          style={{
            fontFamily: mono,
            fontSize: 22 * unit,
            letterSpacing: 2.5 * unit,
            textTransform: "uppercase",
            color: pal.ink,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            display: "flex",
            alignItems: "center",
            gap: 12 * unit,
            minWidth: 0,
          }}
        >
          <span style={{ width: 10 * unit, height: 10 * unit, background: pal.accent, flexShrink: 0 }} />
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{project.location}</span>
        </div>
        {brand.logoUrl ? (
          <Img src={brand.logoUrl} style={{ height: 52 * unit, maxWidth: 320 * unit, objectFit: "contain", flexShrink: 0 }} />
        ) : (
          <div style={{ fontFamily: grotesk, fontWeight: 700, fontSize: 28 * unit, color: pal.ink, letterSpacing: -0.3 * unit, whiteSpace: "nowrap", flexShrink: 0 }}>
            {project.name}
          </div>
        )}
      </div>
      <div style={{ position: "absolute", left: m, right: m, top: HEADER_LINE * unit, height: 1.5 * unit, background: pal.hair, transform: `scaleX(${intro})`, transformOrigin: "left" }} />
      <div style={{ position: "absolute", left: m, top: HEADER_LINE * unit - 1.5 * unit, height: 4.5 * unit, width: `calc((100% - ${2 * m}px) * ${progress})`, background: pal.accent }} />
    </AbsoluteFill>
  );
};

const margin = (width: number, height: number) => (height > width ? 64 : width > height ? 72 : 56);

type Rect = { left: number; top: number; width: number; height: number };

/** Media frame and content column for a scene, in px. */
function geometry(width: number, height: number, unit: number, type: RenderScene["type"], captioned: boolean) {
  const portrait = height > width;
  const landscape = width > height;
  const m = margin(width, height) * unit;
  const top = CONTENT_TOP * unit;
  const bottom = captioned ? (captionBand(portrait) + 18) * unit : (portrait ? 76 : 56) * unit;
  if (portrait) {
    const mediaH = (captioned ? (type === "hook" ? 600 : 500) : type === "hook" ? 760 : type === "cta" ? 600 : 660) * unit;
    const media: Rect = { left: m, top, width: width - 2 * m, height: mediaH };
    const gap = 48 * unit;
    const content: Rect = { left: m, top: top + mediaH + gap, width: width - 2 * m, height: height - bottom - (top + mediaH + gap) };
    return { portrait, landscape, media, content };
  }
  const inner = width - 2 * m;
  const mediaW = inner * (landscape ? 0.43 : 0.4);
  const gap = (landscape ? 72 : 44) * unit;
  const media: Rect = { left: m, top, width: mediaW, height: height - bottom - top };
  const content: Rect = { left: m + mediaW + gap, top, width: inner - mediaW - gap, height: height - bottom - top };
  return { portrait, landscape, media, content };
}

/** Base type sizes (units) per orientation, before fitting. */
function baseSizes(portrait: boolean, landscape: boolean) {
  if (portrait) return { counter: 26, head: 90, hookHead: 118, sub: 38, row: 41, card: 80, price: 230, label: 24 };
  if (landscape) return { counter: 24, head: 80, hookHead: 104, sub: 34, row: 36, card: 68, price: 190, label: 22 };
  return { counter: 21, head: 58, hookHead: 74, sub: 27, row: 29, card: 52, price: 132, label: 19 };
}
type Sizes = ReturnType<typeof baseSizes>;

type ContactRow = { icon: "phone" | "web" | "pin" | "rera"; text: string };

/** Everything the content block shows, resolved once per scene. */
function contentModel(scene: RenderScene, project: VideoProps["project"]) {
  const bullets = scene.bullets?.filter((b) => b.trim()) ?? [];
  let headline = scene.headline;
  let price: string | undefined;
  if (scene.type === "price") {
    const split = splitPrice(scene.headline);
    if (split.price) {
      price = split.price;
      headline = split.rest;
    }
  }
  const contacts: ContactRow[] = [];
  if (scene.type === "cta") {
    if (project.contactPhone) contacts.push({ icon: "phone", text: project.contactPhone });
    if (project.website) contacts.push({ icon: "web", text: project.website });
    if (project.location) contacts.push({ icon: "pin", text: project.location });
    if (project.reraNumber) contacts.push({ icon: "rera", text: project.reraNumber });
  }
  const rera = (scene.type === "trust" || scene.type === "hook") && project.reraNumber ? project.reraNumber : undefined;
  return { bullets, headline, price, contacts, rera, subline: scene.subline?.trim() || undefined };
}
type Model = ReturnType<typeof contentModel>;

/** Estimated content height at scale `s` (px). Mirrors the layout rendered below. */
function measure(scene: RenderScene, model: Model, z: Sizes, s: number, u: number, w: number, project: VideoProps["project"]): number {
  const k = s * u;
  const rowPad = 15 * k;
  let h = z.counter * k * 1.3 + 24 * k; // counter row
  const headFs = (scene.type === "hook" ? z.hookHead : z.head) * k;
  if (model.headline) h += lineCount(model.headline, headFs, w, CW.head) * headFs * 1.06 + 14 * k;
  const subFs = z.sub * k;
  const subInBox = scene.type === "price" && model.price;
  if (model.subline && !subInBox) h += lineCount(model.subline, subFs, w, CW.body) * subFs * 1.32 + 10 * k;
  h += 26 * k; // gap before data
  const rowFs = z.row * k;
  const rows = (texts: string[], width: number) => texts.reduce((a, t) => a + lineCount(t, rowFs, width, CW.body) * rowFs * 1.25 + 2 * rowPad, 0);
  switch (scene.type) {
    case "configuration": {
      const cardW = (w - 16 * k) / 2;
      const specs = model.bullets.map(parseSpec);
      for (let r = 0; r < specs.length; r += 2) {
        const pair = specs.slice(r, r + 2).map((sp) => cardHeight(sp, z, k, cardW));
        h += Math.max(...pair) + 16 * k;
      }
      break;
    }
    case "location":
      h += model.bullets.reduce((a, b) => {
        const t = parseTravel(b);
        const fs = rowFs;
        if (!t) return a + lineCount(b, fs, w, CW.body) * fs * 1.25 + 2 * rowPad;
        return a + lineCount(t.place, fs, w - 150 * k, CW.body) * fs * 1.25 + 14 * k + 6 * k + 2 * rowPad;
      }, 0);
      break;
    case "amenities": {
      const colW = (w - 28 * k) / 2 - 46 * k;
      for (let r = 0; r < model.bullets.length; r += 2) {
        const lines = Math.max(...model.bullets.slice(r, r + 2).map((b) => lineCount(b, rowFs, colW, CW.body)));
        h += lines * rowFs * 1.25 + 2 * rowPad + 4 * k;
      }
      break;
    }
    case "trust":
      h += rows(model.bullets.map((b) => b), w * 0.62);
      if (model.rera) h += rowFs * 1.25 + 2 * rowPad;
      break;
    case "price":
      if (model.price) h += priceSize(model.price, z, k, w) * 1.05 + 18 * k;
      if (model.subline && model.price) h += lineCount(model.subline, subFs, w - 60 * k, CW.body) * subFs * 1.32 + 40 * k + 18 * k;
      h += rows(model.bullets, w * 0.62);
      break;
    case "hook": {
      const chips = [project.location, model.rera ? `RERA ${model.rera}` : ""].filter(Boolean);
      const chipFs = z.label * k;
      const chipsW = chips.reduce((a, c) => a + c.length * chipFs * CW.mono + 80 * k, 0);
      h += (chipsW > w ? 2 : 1) * (chipFs * 1.3 + 26 * k) + 10 * k;
      h += rows(model.bullets, w);
      break;
    }
    case "cta":
      h += model.contacts.reduce((a, c) => a + lineCount(c.text, rowFs * 1.1, w - 70 * k, CW.body) * rowFs * 1.1 * 1.25 + 2 * rowPad, 0);
      h += rows(model.bullets, w);
      break;
  }
  return h;
}

function cardHeight(sp: { label: string; value?: string }, z: Sizes, k: number, cardW: number) {
  const inner = cardW - 40 * k;
  const label = lineCount(sp.value ? sp.label : "00", z.label * k * 1.2, inner, CW.mono) * z.label * k * 1.2 * 1.3 + 10 * k;
  const fs = cardValueSize(sp.value ?? sp.label, z, k, inner);
  return 2 * 20 * k + label + lineCount(sp.value ?? sp.label, fs, inner, CW.head) * fs * 1.08;
}

/** Card value size: as large as the card allows, never below 55% of the base. */
const cardValueSize = (text: string, z: Sizes, k: number, inner: number) => {
  const longest = Math.max(...text.split(/\s+/).map((w) => w.length), 1);
  return Math.max(z.card * k * 0.55, Math.min(z.card * k, inner / (Math.max(text.length, 4) * CW.head), inner / (longest * CW.head)));
};

const priceSize = (price: string, z: Sizes, k: number, w: number) => Math.min(z.price * k, w / (Math.max(price.length, 3) * 0.6));

const SheetScene: React.FC<{
  scene: RenderScene;
  index: number;
  total: number;
  brand: Brand;
  pal: Palette;
  project: VideoProps["project"];
  isLast: boolean;
  captioned: boolean;
}> = ({ scene, index, total, brand, pal, project, isLast, captioned }) => {
  const { width, height } = useVideoConfig();
  const unit = useUnit();
  const frame = useCurrentFrame();
  const geo = geometry(width, height, unit, scene.type, captioned);
  const z = baseSizes(geo.portrait, geo.landscape);
  const model = contentModel(scene, project);

  // Largest scale (<= 1) whose estimated height fits the content column.
  let s = 1;
  while (s > 0.5 && measure(scene, model, z, s, unit, geo.content.width, project) > geo.content.height) s -= 0.04;
  const k = s * unit;
  if (geo.portrait) {
    // Short content in portrait: give the spare height to the photo instead of leaving paper empty.
    const spare = geo.content.height - measure(scene, model, z, s, unit, geo.content.width, project) - 40 * unit;
    const extra = Math.max(0, Math.min(spare, (captioned ? 300 : 420) * unit));
    geo.media.height += extra;
    geo.content.top += extra;
    geo.content.height -= extra;
  }

  // Page wipes up from the bottom over the previous sheet; the last one fades out.
  const pageIn = interpolate(useSceneIn(index), [0, 1], [0, 1], { easing: ease });
  const out = useSceneOut(isLast);
  const grid = `color-mix(in srgb, ${pal.ink} 5%, transparent)`;
  const d = index === 0 ? 0 : 4; // content starts once the page has mostly arrived

  return (
    <AbsoluteFill style={{ opacity: out, clipPath: index === 0 ? undefined : `inset(${(1 - pageIn) * 100}% 0 0 0)` }}>
      <AbsoluteFill
        style={{
          backgroundColor: PAPER,
          backgroundImage: `linear-gradient(${grid} ${unit}px, transparent ${unit}px), linear-gradient(90deg, ${grid} ${unit}px, transparent ${unit}px)`,
          backgroundSize: `${40 * unit}px ${40 * unit}px`,
        }}
      />
      {index > 0 && pageIn < 1 ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: `${(1 - pageIn) * 100}%`, height: 5 * unit, background: pal.accent }} />
      ) : null}
      <MediaFrame rect={geo.media} media={scene.media} pal={pal} delay={d} index={index} />
      <div
        style={{
          position: "absolute",
          left: geo.content.left,
          top: geo.content.top,
          width: geo.content.width,
          height: geo.content.height,
          display: "flex",
          flexDirection: "column",
          justifyContent: geo.portrait ? "flex-start" : "center",
          color: pal.ink,
          fontFamily: grotesk,
          overflow: "hidden",
        }}
      >
        <Counter index={index} total={total} pal={pal} fs={z.counter * k} delay={d + 2} />
        {model.headline ? (
          <Reveal delay={d + 6} style={{ fontSize: (scene.type === "hook" ? z.hookHead : z.head) * k, fontWeight: 600, lineHeight: 1.06, letterSpacing: "-0.025em", marginBottom: 14 * k }}>
            {model.headline}
          </Reveal>
        ) : null}
        {model.subline && !(scene.type === "price" && model.price) ? (
          <Reveal delay={d + 11} style={{ fontSize: z.sub * k, fontWeight: 400, lineHeight: 1.32, color: pal.muted, marginBottom: 10 * k }}>
            {model.subline}
          </Reveal>
        ) : null}
        <div style={{ height: 26 * k, flexShrink: 0 }} />
        <DataBlock scene={scene} model={model} pal={pal} z={z} k={k} w={geo.content.width} delay={d + 16} project={project} frame={frame} brand={brand} />
      </div>
    </AbsoluteFill>
  );
};

/** "02 / 07" in mono with an accent rule that draws out to the right. */
const Counter: React.FC<{ index: number; total: number; pal: Palette; fs: number; delay: number }> = ({ index, total, pal, fs, delay }) => {
  const p = useProgress(delay, 22);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: fs * 0.8, marginBottom: fs * 1.1, height: fs * 1.3, flexShrink: 0 }}>
      <div style={{ fontFamily: mono, fontSize: fs, fontWeight: 500, letterSpacing: fs * 0.08, color: pal.ink, opacity: p, whiteSpace: "nowrap" }}>
        {pad2(index + 1)}
        <span style={{ color: pal.muted }}> / {pad2(total)}</span>
      </div>
      <div style={{ height: Math.max(2, fs * 0.14), width: fs * 4.2 * p, background: pal.accent }} />
    </div>
  );
};

const Reveal: React.FC<{ delay: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ delay, style, children }) => {
  const p = useProgress(delay, 18);
  return <div style={{ opacity: p, transform: `translateY(${(1 - p) * 26}px)`, flexShrink: 0, ...style }}>{children}</div>;
};

/** Rounded frame whose media wipes in from the left; corner registration marks for the drawing-sheet feel. */
const MediaFrame: React.FC<{ rect: Rect; media: MediaRef[]; pal: Palette; delay: number; index: number }> = ({ rect, media, pal, delay, index }) => {
  const unit = useUnit();
  const p = useProgress(delay, 22);
  const marks = useProgress(delay + 8, 14);
  const r = 22 * unit;
  const markLen = 22 * unit;
  const off = 12 * unit;
  const corner = (pos: React.CSSProperties, bt: "Top" | "Bottom", lr: "Left" | "Right"): React.CSSProperties => ({
    position: "absolute",
    width: markLen,
    height: markLen,
    [`border${bt}`]: `${2 * unit}px solid ${pal.ink}`,
    [`border${lr}`]: `${2 * unit}px solid ${pal.ink}`,
    opacity: marks * 0.7,
    ...pos,
  });
  return (
    <>
      <div style={corner({ left: rect.left - off, top: rect.top - off }, "Top", "Left")} />
      <div style={corner({ left: rect.left + rect.width + off - markLen, top: rect.top - off }, "Top", "Right")} />
      <div style={corner({ left: rect.left - off, top: rect.top + rect.height + off - markLen }, "Bottom", "Left")} />
      <div style={corner({ left: rect.left + rect.width + off - markLen, top: rect.top + rect.height + off - markLen }, "Bottom", "Right")} />
      <div
        style={{
          position: "absolute",
          ...rect,
          borderRadius: r,
          overflow: "hidden",
          clipPath: `inset(0 ${(1 - p) * 100}% 0 0 round ${r}px)`,
          backgroundColor: pal.ink,
        }}
      >
        <MediaCycle media={media} pal={pal} index={index} />
      </div>
    </>
  );
};

/** Cycles through the scene's media with a slow push-in; each item starts its own clip from its trim. */
const MediaCycle: React.FC<{ media: MediaRef[]; pal: Palette; index: number }> = ({ media, pal, index }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const unit = useUnit();
  if (!media.length) {
    // No media: a hatched drawing panel with the sheet number.
    return (
      <AbsoluteFill
        style={{
          background: `repeating-linear-gradient(135deg, ${pal.ink} 0 ${2 * unit}px, color-mix(in srgb, ${pal.ink} 88%, ${PAPER}) ${2 * unit}px ${22 * unit}px)`,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <div style={{ fontFamily: mono, fontSize: 120 * unit, color: PAPER, opacity: 0.18, fontWeight: 700 }}>{pad2(index + 1)}</div>
      </AbsoluteFill>
    );
  }
  const per = durationInFrames / media.length;
  const current = Math.min(media.length - 1, Math.floor(frame / per));
  return (
    <>
      {media.map((item, i) => {
        if (i !== current) return null;
        const from = Math.round(i * per);
        const local = frame - from;
        const fade = i === 0 ? 1 : interpolate(local, [0, 10], [0, 1], { extrapolateRight: "clamp" });
        const scale = interpolate(local / per, [0, 1], [1.02, 1.1]);
        return (
          <AbsoluteFill key={i} style={{ opacity: fade }}>
            <Sequence from={from} layout="none">
              <Footage item={item} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale})` }} />
            </Sequence>
          </AbsoluteFill>
        );
      })}
    </>
  );
};

/** A table row whose top hairline draws in while the row rises. */
const Row: React.FC<{ delay: number; pal: Palette; pad: number; style?: React.CSSProperties; children: React.ReactNode; last?: boolean }> = ({ delay, pal, pad, style, children, last }) => {
  const line = useProgress(delay, 20);
  const p = useProgress(delay + 3, 16);
  return (
    <div style={{ position: "relative", padding: `${pad}px 0`, flexShrink: 0 }}>
      <div style={{ position: "absolute", left: 0, top: 0, height: Math.max(1, pad * 0.1), width: `${line * 100}%`, background: pal.hair }} />
      {last ? <div style={{ position: "absolute", left: 0, bottom: 0, height: Math.max(1, pad * 0.1), width: `${line * 100}%`, background: pal.hair }} /> : null}
      <div style={{ opacity: p, transform: `translateY(${(1 - p) * 14}px)`, ...style }}>{children}</div>
    </div>
  );
};

const DataBlock: React.FC<{
  scene: RenderScene;
  model: Model;
  pal: Palette;
  z: Sizes;
  k: number;
  w: number;
  delay: number;
  project: VideoProps["project"];
  frame: number;
  brand: Brand;
}> = ({ scene, model, pal, z, k, w, delay, project, frame }) => {
  const rowFs = z.row * k;
  const pad = 15 * k;
  const stagger = 5;
  const labelStyle: React.CSSProperties = { fontFamily: mono, fontSize: z.label * k, letterSpacing: z.label * k * 0.06, color: pal.muted, textTransform: "uppercase" };

  /** Label/value table used by trust, price and hook extras. */
  const table = (items: string[], start: number) =>
    items.map((b, i) => {
      const sp = parseSpec(b);
      return (
        <Row key={b + i} delay={delay + start + i * stagger} pal={pal} pad={pad} last={i === items.length - 1}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 24 * k }}>
            {sp.value ? (
              <>
                <span style={{ ...labelStyle, fontSize: rowFs * 0.72, flexShrink: 0, maxWidth: "45%" }}>{sp.label}</span>
                <span style={{ fontSize: rowFs, fontWeight: 500, lineHeight: 1.25, textAlign: "right" }}>{sp.value}</span>
              </>
            ) : (
              <>
                <span style={{ fontSize: rowFs, fontWeight: 500, lineHeight: 1.25 }}>{b}</span>
                <span style={{ ...labelStyle, fontSize: rowFs * 0.62 }}>{pad2(i + 1)}</span>
              </>
            )}
          </div>
        </Row>
      );
    });

  switch (scene.type) {
    case "configuration": {
      const specs = model.bullets.map(parseSpec);
      const cardW = (w - 16 * k) / 2;
      return (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 * k, flexShrink: 0 }}>
          {specs.map((sp, i) => (
            <SpecCard key={i} sp={sp} index={i} pal={pal} z={z} k={k} cardW={cardW} delay={delay + i * stagger} />
          ))}
        </div>
      );
    }
    case "location": {
      const travels = model.bullets.map(parseTravel);
      const max = Math.max(1, ...travels.map((t) => t?.minutes ?? 0));
      return (
        <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
          {model.bullets.map((b, i) => {
            const t = travels[i];
            const rowDelay = delay + i * stagger;
            const fill = interpolate(frame - rowDelay - 6, [0, 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
            return (
              <Row key={b + i} delay={rowDelay} pal={pal} pad={pad} last={i === model.bullets.length - 1}>
                {t ? (
                  <>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 24 * k }}>
                      <span style={{ fontSize: rowFs, fontWeight: 500, lineHeight: 1.25 }}>{t.place}</span>
                      <span style={{ fontFamily: mono, fontSize: rowFs * 0.86, fontWeight: 700, color: pal.accentInk, whiteSpace: "nowrap" }}>
                        <CountUp text={t.time} from={rowDelay + 6} to={rowDelay + 36} />
                      </span>
                    </div>
                    <div style={{ marginTop: 14 * k, height: 6 * k, background: pal.hair, borderRadius: 3 * k, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${Math.max(0.06, t.minutes / max) * fill * 100}%`, background: pal.accent, borderRadius: 3 * k }} />
                    </div>
                  </>
                ) : (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 24 * k }}>
                    <span style={{ fontSize: rowFs, fontWeight: 500, lineHeight: 1.25 }}>{b}</span>
                    <span style={{ fontFamily: mono, fontSize: rowFs * 0.86, color: pal.accentInk }}>●</span>
                  </div>
                )}
              </Row>
            );
          })}
        </div>
      );
    }
    case "amenities":
      return (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 28 * k, flexShrink: 0 }}>
          {model.bullets.map((b, i) => (
            <Row key={b + i} delay={delay + i * stagger} pal={pal} pad={pad + 2 * k} last={i >= model.bullets.length - 2 && (i % 2 === 1 || i === model.bullets.length - 1)}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 16 * k }}>
                <TickBox size={rowFs * 0.95} pal={pal} delay={delay + i * stagger + 8} />
                <span style={{ fontSize: rowFs, fontWeight: 500, lineHeight: 1.25 }}>{b}</span>
              </div>
            </Row>
          ))}
        </div>
      );
    case "trust":
      return (
        <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
          {table([...model.bullets, ...(model.rera ? [`RERA · ${model.rera}`] : [])], 0)}
        </div>
      );
    case "price": {
      const priceFs = model.price ? priceSize(model.price, z, k, w) : 0;
      return (
        <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
          {model.price ? (
            <Reveal delay={delay - 4} style={{ fontSize: priceFs, fontWeight: 700, lineHeight: 1.05, letterSpacing: "-0.04em", marginBottom: 18 * k, whiteSpace: "nowrap" }}>
              <CountUp text={model.price} from={delay} to={delay + 34} />
            </Reveal>
          ) : null}
          {model.price && model.subline ? (
            <Reveal
              delay={delay + 10}
              style={{
                borderLeft: `${6 * k}px solid ${pal.accent}`,
                background: `color-mix(in srgb, ${pal.accent} 12%, ${PAPER})`,
                padding: `${20 * k}px ${26 * k}px`,
                fontSize: z.sub * k,
                lineHeight: 1.32,
                fontWeight: 500,
                marginBottom: 18 * k,
              }}
            >
              {model.subline}
            </Reveal>
          ) : null}
          {table(model.bullets, 14)}
        </div>
      );
    }
    case "hook": {
      const chipFs = z.label * k;
      const chip: React.CSSProperties = {
        fontFamily: mono,
        fontSize: chipFs,
        letterSpacing: chipFs * 0.06,
        textTransform: "uppercase",
        padding: `${13 * k}px ${18 * k}px`,
        border: `${Math.max(1, 1.5 * k)}px solid ${pal.ink}`,
        borderRadius: 6 * k,
        display: "flex",
        alignItems: "center",
        gap: 10 * k,
        whiteSpace: "nowrap",
      };
      return (
        <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 * k, marginBottom: 10 * k }}>
            {project.location ? (
              <Reveal delay={delay} style={chip}>
                <Icon kind="pin" size={chipFs * 1.1} color={pal.accentInk} />
                {project.location}
              </Reveal>
            ) : null}
            {model.rera ? (
              <Reveal delay={delay + 5} style={{ ...chip, background: pal.ink, color: PAPER }}>
                RERA {model.rera}
              </Reveal>
            ) : null}
          </div>
          {table(model.bullets, 10)}
        </div>
      );
    }
    case "cta":
      return (
        <div style={{ display: "flex", flexDirection: "column", flexShrink: 0 }}>
          {model.contacts.map((c, i) => (
            <Row key={c.icon} delay={delay + i * stagger} pal={pal} pad={pad} last={i === model.contacts.length - 1}>
              <div style={{ display: "flex", alignItems: "center", gap: 22 * k }}>
                <div style={{ width: rowFs * 1.9, flexShrink: 0, display: "flex", justifyContent: "flex-start", color: pal.accentInk }}>
                  {c.icon === "rera" ? (
                    <span style={{ fontFamily: mono, fontSize: rowFs * 0.5, fontWeight: 700, letterSpacing: rowFs * 0.02 }}>RERA</span>
                  ) : (
                    <Icon kind={c.icon} size={rowFs * 0.95} color={pal.accentInk} />
                  )}
                </div>
                <span
                  style={{
                    fontSize: (c.icon === "phone" ? 1.1 : c.icon === "rera" ? 0.8 : 0.95) * rowFs,
                    fontWeight: c.icon === "phone" ? 700 : 500,
                    fontFamily: c.icon === "rera" ? mono : grotesk,
                    lineHeight: 1.25,
                    fontVariantNumeric: "tabular-nums",
                    wordBreak: "break-word",
                  }}
                >
                  {c.text}
                </span>
              </div>
            </Row>
          ))}
          {table(model.bullets, model.contacts.length * stagger)}
        </div>
      );
  }
  return null;
};

const SpecCard: React.FC<{ sp: { label: string; value?: string }; index: number; pal: Palette; z: Sizes; k: number; cardW: number; delay: number }> = ({
  sp,
  index,
  pal,
  z,
  k,
  cardW,
  delay,
}) => {
  const p = useProgress(delay, 18);
  const border = useProgress(delay, 26);
  const inner = cardW - 40 * k;
  const value = sp.value ?? sp.label;
  const fs = cardValueSize(value, z, k, inner);
  return (
    <div
      style={{
        position: "relative",
        padding: 20 * k,
        background: `color-mix(in srgb, ${pal.ink} 4%, ${PAPER})`,
        borderRadius: 10 * k,
        opacity: Math.min(1, p * 1.4),
        transform: `translateY(${(1 - p) * 18}px)`,
        overflow: "hidden",
      }}
    >
      <div style={{ position: "absolute", left: 0, top: 0, height: 4 * k, width: `${border * 100}%`, background: pal.accent }} />
      <div style={{ fontFamily: mono, fontSize: z.label * k * 1.2, fontWeight: 500, letterSpacing: z.label * k * 0.06, color: pal.muted, textTransform: "uppercase", marginBottom: 10 * k, lineHeight: 1.3 }}>
        {sp.value ? sp.label : pad2(index + 1)}
      </div>
      <div style={{ fontSize: fs, fontWeight: 600, lineHeight: 1.08, letterSpacing: "-0.03em" }}>
        <CountUp text={value} from={delay + 4} to={delay + 34} />
      </div>
    </div>
  );
};

/** Square check box whose tick strokes in. */
const TickBox: React.FC<{ size: number; pal: Palette; delay: number }> = ({ size, pal, delay }) => {
  const p = useProgress(delay, 14);
  const box = useProgress(delay - 6, 12);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0, marginTop: size * 0.12 }}>
      <rect x={1.5} y={1.5} width={21} height={21} rx={3} fill={`color-mix(in srgb, ${pal.accent} ${p * 22}%, transparent)`} stroke={pal.ink} strokeWidth={2} opacity={box} />
      <path d="M6 12.5l4 4 8-9" fill="none" stroke={pal.ink} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
    </svg>
  );
};

/** Language-neutral symbols drawn as SVG so they never depend on system fonts. */
const Icon: React.FC<{ kind: "phone" | "web" | "pin"; size: number; color: string }> = ({ kind, size, color }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
    {kind === "phone" ? (
      <path
        fill={color}
        d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"
      />
    ) : kind === "web" ? (
      <path d="M6 18L18 6M9 6h9v9" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="square" />
    ) : (
      <g fill="none" stroke={color} strokeWidth={2.2}>
        <circle cx={12} cy={12} r={6.5} />
        <path d="M12 1.5v6M12 16.5v6M1.5 12h6M16.5 12h6" />
        <circle cx={12} cy={12} r={1.6} fill={color} stroke="none" />
      </g>
    )}
  </svg>
);

/**
 * Trimmed clips shorter than their slot loop instead of ending on an empty frame. A clip with its own
 * sound plays once with sound, then keeps looping muted.
 */
const Footage: React.FC<{ item: MediaRef; style: React.CSSProperties }> = ({ item, style }) => {
  if (item.type !== "video" || item.endSec === undefined) return <MediaItem item={item} style={style} />;
  const frames = Math.max(1, Math.round((item.endSec - (item.startSec ?? 0)) * FPS));
  const muted = (
    <Loop durationInFrames={frames} layout="none">
      <MediaItem item={{ ...item, keepAudio: false }} style={style} />
    </Loop>
  );
  if (!item.keepAudio) return muted;
  return (
    <>
      <Sequence durationInFrames={frames} layout="none">
        <MediaItem item={item} style={style} />
      </Sequence>
      <Sequence from={frames} layout="none">
        {muted}
      </Sequence>
    </>
  );
};
