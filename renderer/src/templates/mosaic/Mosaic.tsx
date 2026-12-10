import React from "react";
import { AbsoluteFill, Easing, Loop, Sequence, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadFraunces } from "@remotion/google-fonts/Fraunces";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { FPS, type Brand, type MediaRef, type RenderScene, type VideoProps } from "../../schema";
import { Timeline, captionBand } from "../../components/Timeline";
import { LogoBug } from "../../components/LogoBug";
import { MediaItem } from "../../components/MediaItem";
import { useUnit } from "../../components/Text";
import { isLightColor, pad2, splitPrice, useSceneIn, useSceneOut } from "../../components/kit";

const { fontFamily: FRAUNCES } = loadFraunces("normal", { weights: ["400", "500", "600"], subsets: ["latin", "latin-ext"] });
loadFraunces("italic", { weights: ["300", "400", "500"], subsets: ["latin", "latin-ext"] });
const { fontFamily: INTER } = loadInter("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin", "latin-ext"] });
const serif = `${FRAUNCES}, Georgia, serif`;
const sans = `${INTER}, "Helvetica Neue", Arial, sans-serif`;

const PAPER = "#F5F0E6";
/** Grid frame in 1080-based units. */
const GRID_TOP = 120;
const GRID_SIDE = 40;
const GAP = 14;

const ease = Easing.bezier(0.65, 0, 0.35, 1);

type Kind = "media" | "text" | "color";
/** A tile as a fraction of the grid: x, y, width, height (tiles in a layout cover the grid exactly). */
type Tile = { kind: Kind; r: [number, number, number, number] };
const t = (kind: Kind, x: number, y: number, w: number, h: number): Tile => ({ kind, r: [x, y, w, h] });

type Orientation = "portrait" | "square" | "landscape";

/** Regular scene layouts, cycled per scene. */
const LAYOUTS: Record<Orientation, Tile[][]> = {
  portrait: [
    [t("media", 0, 0, 1, 0.44), t("text", 0, 0.44, 0.62, 0.56), t("media", 0.62, 0.44, 0.38, 0.31), t("color", 0.62, 0.75, 0.38, 0.25)],
    [t("text", 0, 0, 1, 0.4), t("media", 0, 0.4, 0.52, 0.6), t("media", 0.52, 0.4, 0.48, 0.36), t("color", 0.52, 0.76, 0.48, 0.24)],
    [t("media", 0, 0, 0.58, 0.54), t("color", 0.58, 0, 0.42, 0.2), t("media", 0.58, 0.2, 0.42, 0.34), t("text", 0, 0.54, 1, 0.46)],
    [t("media", 0, 0, 1, 0.3), t("media", 0, 0.3, 0.5, 0.26), t("media", 0.5, 0.3, 0.5, 0.26), t("text", 0, 0.56, 1, 0.44)],
  ],
  square: [
    [t("media", 0, 0, 0.44, 1), t("text", 0.44, 0, 0.56, 0.66), t("color", 0.44, 0.66, 0.22, 0.34), t("media", 0.66, 0.66, 0.34, 0.34)],
    [t("text", 0, 0, 0.58, 0.62), t("media", 0.58, 0, 0.42, 0.62), t("media", 0, 0.62, 0.58, 0.38), t("color", 0.58, 0.62, 0.42, 0.38)],
    [t("media", 0, 0, 1, 0.4), t("text", 0, 0.4, 0.62, 0.6), t("media", 0.62, 0.4, 0.38, 0.6)],
    [t("media", 0, 0, 0.36, 0.5), t("media", 0, 0.5, 0.36, 0.5), t("text", 0.36, 0, 0.64, 0.7), t("color", 0.36, 0.7, 0.64, 0.3)],
  ],
  landscape: [
    [t("media", 0, 0, 0.48, 1), t("text", 0.48, 0, 0.32, 1), t("media", 0.8, 0, 0.2, 0.6), t("color", 0.8, 0.6, 0.2, 0.4)],
    [t("text", 0, 0, 0.36, 1), t("media", 0.36, 0, 0.38, 1), t("media", 0.74, 0, 0.26, 0.55), t("media", 0.74, 0.55, 0.26, 0.45)],
    [t("media", 0, 0, 0.3, 0.56), t("color", 0, 0.56, 0.3, 0.44), t("media", 0.3, 0, 0.36, 1), t("text", 0.66, 0, 0.34, 1)],
    [t("media", 0, 0, 0.6, 0.6), t("media", 0, 0.6, 0.29, 0.4), t("media", 0.29, 0.6, 0.31, 0.4), t("text", 0.6, 0, 0.4, 1)],
  ],
};

/** Opening: one big hero photo. */
const HOOK: Record<Orientation, Tile[]> = {
  portrait: [t("media", 0, 0, 1, 0.66), t("text", 0, 0.66, 0.66, 0.34), t("media", 0.66, 0.66, 0.34, 0.34)],
  square: [t("media", 0, 0, 0.6, 1), t("text", 0.6, 0, 0.4, 0.64), t("media", 0.6, 0.64, 0.4, 0.36)],
  landscape: [t("media", 0, 0, 0.66, 1), t("text", 0.66, 0, 0.34, 0.64), t("media", 0.66, 0.64, 0.34, 0.36)],
};

/** Closing: a large text tile with the contact details. */
const CTA: Record<Orientation, Tile[]> = {
  portrait: [t("text", 0, 0, 1, 0.6), t("media", 0, 0.6, 0.56, 0.4), t("color", 0.56, 0.6, 0.44, 0.4)],
  square: [t("text", 0, 0, 0.64, 1), t("media", 0.64, 0, 0.36, 0.62), t("color", 0.64, 0.62, 0.36, 0.38)],
  landscape: [t("media", 0, 0, 0.4, 0.64), t("color", 0, 0.64, 0.4, 0.36), t("text", 0.4, 0, 0.6, 1)],
};

/** Crops used when a photo is repeated across tiles, so each tile reads as a different detail. */
const CROPS = [
  { pos: "50% 50%", scale: 1 },
  { pos: "22% 35%", scale: 1.35 },
  { pos: "78% 65%", scale: 1.5 },
  { pos: "50% 18%", scale: 1.3 },
  { pos: "30% 80%", scale: 1.6 },
];

type Colors = { tileBg: string; tileInk: string; muted: string; accent: string; colorInk: string; headerInk: string; bg: string };

function colors(brand: Brand): Colors {
  const primaryLight = isLightColor(brand.primaryColor);
  const tileBg = isLightColor(brand.textColor) ? brand.textColor : PAPER;
  const tileInk = primaryLight ? "#1B1B1F" : brand.primaryColor;
  return {
    bg: brand.primaryColor,
    tileBg,
    tileInk,
    muted: `color-mix(in srgb, ${tileInk} 68%, ${tileBg})`,
    accent: brand.accentColor,
    colorInk: !primaryLight ? brand.primaryColor : isLightColor(brand.accentColor) ? "#1B1B1F" : "#FFFFFF",
    headerInk: primaryLight === isLightColor(brand.textColor) ? (primaryLight ? "#1B1B1F" : "#FFFFFF") : brand.textColor,
  };
}

/**
 * "Mosaic": a magazine collage. Every scene is a grid of photo tiles, an editorial text tile and an
 * accent numeral tile over the brand colour; tiles wipe in one after another from alternating sides.
 */
export const Mosaic: React.FC<VideoProps> = ({ scenes, brand, project, musicUrl, captions, narration }) => {
  const c = colors(brand);
  return (
    <Timeline
      scenes={scenes}
      musicUrl={musicUrl}
      captions={captions}
      narration={narration}
      captionHighlight={brand.accentColor}
      background={brand.primaryColor}
      renderScene={(scene, i, _words, captioned) => (
        <MosaicScene scene={scene} index={i} total={scenes.length} c={c} project={project} isLast={i === scenes.length - 1} captioned={captioned} />
      )}
      overlay={<Masthead brand={brand} c={c} project={project} />}
    />
  );
};

const Masthead: React.FC<{ brand: Brand; c: Colors; project: VideoProps["project"] }> = ({ brand, c, project }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const unit = useUnit();
  const fade = interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const intro = interpolate(frame, [0, 16], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: fade * intro, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: GRID_SIDE * unit,
          top: 0,
          height: GRID_TOP * unit,
          right: 420 * unit,
          display: "flex",
          alignItems: "center",
          gap: 16 * unit,
          color: c.headerInk,
        }}
      >
        <span style={{ width: 34 * unit, height: 2 * unit, background: c.accent, flexShrink: 0 }} />
        <span
          style={{
            fontFamily: sans,
            fontWeight: 600,
            fontSize: 22 * unit,
            letterSpacing: 3 * unit,
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {project.location}
        </span>
      </div>
      <LogoBug logoUrl={brand.logoUrl} name={project.name} color={c.headerInk} top={brand.logoUrl ? 24 : 34} />
    </AbsoluteFill>
  );
};

const MosaicScene: React.FC<{
  scene: RenderScene;
  index: number;
  total: number;
  c: Colors;
  project: VideoProps["project"];
  isLast: boolean;
  captioned: boolean;
}> = ({ scene, index, total, c, project, isLast, captioned }) => {
  const { width, height } = useVideoConfig();
  const unit = useUnit();
  const o: Orientation = height > width ? "portrait" : width > height ? "landscape" : "square";
  const tiles = scene.type === "hook" ? HOOK[o] : scene.type === "cta" ? CTA[o] : LAYOUTS[o][Math.max(0, index - 1) % LAYOUTS[o].length];

  const gx = GRID_SIDE * unit;
  const gy = GRID_TOP * unit;
  const gw = width - 2 * gx;
  const gh = height - gy - (captioned ? captionBand(o === "portrait") * unit : GRID_SIDE * unit);
  const gap = GAP * unit;

  // Incoming background covers the previous scene within 10 frames; tiles follow.
  const bgIn = useSceneIn(index, 10);
  const out = useSceneOut(isLast);
  const start = index === 0 ? 0 : 4;

  let mediaSlot = 0;
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <AbsoluteFill style={{ backgroundColor: c.bg, opacity: bgIn }} />
      {tiles.map((tile, order) => {
        const [fx, fy, fw, fh] = tile.r;
        const left = gx + fx * gw + (fx > 0.001 ? gap / 2 : 0);
        const top = gy + fy * gh + (fy > 0.001 ? gap / 2 : 0);
        const right = gx + (fx + fw) * gw - (fx + fw < 0.999 ? gap / 2 : 0);
        const bottom = gy + (fy + fh) * gh - (fy + fh < 0.999 ? gap / 2 : 0);
        const rect = { left, top, width: right - left, height: bottom - top };
        const slot = tile.kind === "media" ? mediaSlot++ : -1;
        return (
          <TileFrame key={order} rect={rect} delay={start + order * 3} direction={(order + index) % 4}>
            {tile.kind === "media" ? (
              <MediaTile media={scene.media} slot={slot} c={c} name={project.name} seed={index} />
            ) : tile.kind === "color" ? (
              <ColorTile index={index} total={total} c={c} w={rect.width} h={rect.height} />
            ) : (
              <TextTile scene={scene} index={index} c={c} project={project} w={rect.width} h={rect.height} delay={start + order * 3 + 6} />
            )}
          </TileFrame>
        );
      })}
    </AbsoluteFill>
  );
};

/** Clip-path wipe from one of four sides. */
const TileFrame: React.FC<{ rect: { left: number; top: number; width: number; height: number }; delay: number; direction: number; children: React.ReactNode }> = ({
  rect,
  delay,
  direction,
  children,
}) => {
  const frame = useCurrentFrame();
  const unit = useUnit();
  const p = interpolate(frame - delay, [0, 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const hidden = `${(1 - p) * 100}%`;
  const inset = [
    `inset(0 ${hidden} 0 0)`, // from the left
    `inset(0 0 ${hidden} 0)`, // from the top
    `inset(0 0 0 ${hidden})`, // from the right
    `inset(${hidden} 0 0 0)`, // from the bottom
  ][direction];
  return (
    <div style={{ position: "absolute", ...rect, overflow: "hidden", clipPath: p >= 1 ? undefined : inset, borderRadius: 3 * unit }}>
      {children}
    </div>
  );
};

const MediaTile: React.FC<{ media: MediaRef[]; slot: number; c: Colors; name: string; seed: number }> = ({ media, slot, c, name, seed }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const unit = useUnit();
  const drift = interpolate(frame, [0, durationInFrames], [0, 1]);
  if (!media.length) {
    return (
      <AbsoluteFill
        style={{
          background: `linear-gradient(${150 + slot * 40}deg, color-mix(in srgb, ${c.bg} 78%, #FFFFFF), color-mix(in srgb, ${c.bg} 88%, #000000))`,
          justifyContent: "center",
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        <div style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 300, fontSize: 420 * unit, lineHeight: 1, color: c.accent, opacity: 0.22, transform: `scale(${1 + drift * 0.08})` }}>
          {name.trim().charAt(0)}
        </div>
      </AbsoluteFill>
    );
  }
  const n = media.length;
  const repeat = slot >= n;
  const source = media[slot % n];
  // Only the first appearance of a clip may keep its sound, or repeats would echo.
  const item: MediaRef = repeat ? { ...source, keepAudio: false } : source;
  const crop = repeat ? CROPS[1 + ((slot + seed) % (CROPS.length - 1))] : CROPS[0];
  const zoomIn = (slot + seed) % 2 === 0;
  const scale = crop.scale * (zoomIn ? 1.02 + drift * 0.08 : 1.1 - drift * 0.08);
  return (
    <AbsoluteFill style={{ backgroundColor: c.bg }}>
      <Footage
        item={item}
        style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: crop.pos, transform: `scale(${scale})`, transformOrigin: crop.pos }}
      />
    </AbsoluteFill>
  );
};

/** Accent block with a big italic numeral "03 / 07". */
const ColorTile: React.FC<{ index: number; total: number; c: Colors; w: number; h: number }> = ({ index, total, c, w, h }) => {
  const frame = useCurrentFrame();
  const unit = useUnit();
  const pad = Math.max(22 * unit, Math.min(w, h) * 0.1);
  const fs = Math.min((h - 2 * pad) * 0.95, (w - 2 * pad) / 2.05);
  const rise = interpolate(frame, [8, 30], [0.3, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  return (
    <AbsoluteFill style={{ background: c.accent, padding: pad, justifyContent: "flex-end", color: c.colorInk }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", transform: `translateY(${rise * fs}px)` }}>
        <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 300, fontSize: fs, lineHeight: 0.8, letterSpacing: "-0.04em" }}>{pad2(index + 1)}</span>
        <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, fontSize: fs * 0.3, lineHeight: 1, opacity: 0.75, marginBottom: fs * 0.02 }}>/ {pad2(total)}</span>
      </div>
    </AbsoluteFill>
  );
};

/** Greedy word-wrap estimate. */
function lineCount(text: string, fs: number, width: number, cw: number): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length || width <= 0) return 1;
  const space = fs * 0.27;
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

const CW_SERIF = 0.55;
const CW_SANS = 0.53;
const BASE = { num: 62, head: 74, price: 120, sub: 30, bullet: 28, phone: 46, web: 30, small: 21 };

type TextModel = {
  headline: string;
  price?: string;
  subline?: string;
  bullets: string[];
  phone?: string;
  web?: string;
  small: string[];
};

function textModel(scene: RenderScene, project: VideoProps["project"]): TextModel {
  let headline = scene.headline;
  let price: string | undefined;
  if (scene.type === "price") {
    const s = splitPrice(scene.headline);
    if (s.price) {
      price = s.price;
      headline = s.rest;
    }
  }
  const small: string[] = [];
  if (scene.type === "hook" && project.location) small.push(project.location);
  if ((scene.type === "trust" || scene.type === "cta") && project.reraNumber) small.push(`RERA · ${project.reraNumber}`);
  return {
    headline,
    price,
    subline: scene.subline?.trim() || undefined,
    bullets: scene.bullets?.filter((b) => b.trim()) ?? [],
    phone: scene.type === "cta" ? project.contactPhone : undefined,
    web: scene.type === "cta" ? project.website : undefined,
    small,
  };
}

/**
 * Estimated height of the text tile content. `k` scales the display type (numeral, headline, price),
 * `b` the body copy, which never shrinks as far so it stays readable.
 */
function textHeight(m: TextModel, hk: number, k: number, w: number): number {
  let h = BASE.num * hk * 0.9 + 22 * k;
  const head = BASE.head * hk;
  if (m.headline) h += lineCount(m.headline, head, w, CW_SERIF) * head * 1.06;
  if (m.price) h += priceSize(m.price, hk, w) * 1.05 + 8 * k;
  const sub = BASE.sub * k;
  if (m.subline) h += 18 * k + lineCount(m.subline, sub, w, CW_SANS) * sub * 1.38;
  const b = BASE.bullet * k;
  if (m.bullets.length) h += 20 * k + m.bullets.reduce((a, x) => a + lineCount(`— ${x}`, b, w, CW_SANS) * b * 1.35 + 8 * k, 0);
  if (m.phone) h += 26 * k + lineCount(m.phone, BASE.phone * hk, w, 0.6) * BASE.phone * hk * 1.2;
  if (m.web) h += 10 * k + lineCount(m.web, BASE.web * k, w, CW_SANS) * BASE.web * k * 1.3;
  const sm = BASE.small * k;
  if (m.small.length) h += 16 * k + m.small.reduce((a, x) => a + lineCount(x, sm, w, 0.68) * sm * 1.4 + 4 * k, 0);
  return h;
}

/** Display and body scales that fit the tile; drops the subline, then extra bullets, as a last resort. */
function fitText(model: TextModel, iw: number, ih: number, unit: number) {
  let m = model;
  const attempt = () => {
    for (let s = 1.3; s >= 0.4; s -= 0.04) {
      const body = Math.max(s, 0.8);
      if (textHeight(m, s * unit, body * unit, iw) <= ih * 0.97) return { hk: s * unit, k: body * unit };
    }
    return null;
  };
  let fit = attempt();
  if (!fit && m.subline) {
    m = { ...m, subline: undefined };
    fit = attempt();
  }
  while (!fit && m.bullets.length > 2) {
    m = { ...m, bullets: m.bullets.slice(0, -1) };
    fit = attempt();
  }
  return { m, ...(fit ?? { hk: 0.4 * unit, k: 0.8 * unit }) };
}

const priceSize = (price: string, k: number, w: number) => Math.min(BASE.price * k, w / (Math.max(price.length, 3) * 0.56));

const TextTile: React.FC<{
  scene: RenderScene;
  index: number;
  c: Colors;
  project: VideoProps["project"];
  w: number;
  h: number;
  delay: number;
}> = ({ scene, index, c, project, w, h, delay }) => {
  const frame = useCurrentFrame();
  const unit = useUnit();
  const pad = Math.min(56 * unit, Math.max(28 * unit, Math.min(w, h) * 0.08));
  const iw = w - 2 * pad;
  const ih = h - 2 * pad;
  const { m, hk, k } = fitText(textModel(scene, project), iw, ih, unit);

  const rise = (d: number) => {
    const p = interpolate(frame - delay - d, [0, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
    return { opacity: p, transform: `translateY(${(1 - p) * 20 * unit}px)` };
  };
  const rule = interpolate(frame - delay, [0, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

  return (
    <AbsoluteFill style={{ background: c.tileBg, padding: pad, color: c.tileInk, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 * k, ...rise(0) }}>
        <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, fontSize: BASE.num * hk, lineHeight: 0.9, color: c.accent }}>{pad2(index + 1)}</span>
        <span style={{ flex: 1, height: Math.max(1, 1.5 * unit), background: c.tileInk, opacity: 0.25, transform: `scaleX(${rule})`, transformOrigin: "left" }} />
      </div>
      <div style={{ flex: 1, minHeight: 22 * k }} />
      {m.headline ? (
        <div style={{ fontFamily: serif, fontWeight: 500, fontSize: BASE.head * hk, lineHeight: 1.06, letterSpacing: "-0.02em", ...rise(2) }}>{m.headline}</div>
      ) : null}
      {m.price ? (
        <div style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, fontSize: priceSize(m.price, hk, iw), lineHeight: 1.05, color: c.accent, marginTop: 8 * k, whiteSpace: "nowrap", ...rise(5) }}>
          {m.price}
        </div>
      ) : null}
      {m.subline ? (
        <div style={{ fontFamily: sans, fontWeight: 400, fontSize: BASE.sub * k, lineHeight: 1.38, color: c.muted, marginTop: 18 * k, ...rise(7) }}>{m.subline}</div>
      ) : null}
      {m.bullets.length ? (
        <div style={{ marginTop: 20 * k, display: "flex", flexDirection: "column", gap: 8 * k }}>
          {m.bullets.map((b, i) => (
            <div key={b + i} style={{ display: "flex", gap: 12 * k, fontFamily: sans, fontWeight: 500, fontSize: BASE.bullet * k, lineHeight: 1.35, ...rise(10 + i * 4) }}>
              <span style={{ color: c.accent, flexShrink: 0 }}>—</span>
              <span>{b}</span>
            </div>
          ))}
        </div>
      ) : null}
      {m.phone ? (
        <div style={{ marginTop: 26 * k, fontFamily: sans, fontWeight: 700, fontSize: BASE.phone * hk, lineHeight: 1.2, letterSpacing: "-0.01em", fontVariantNumeric: "tabular-nums", ...rise(10) }}>
          {m.phone}
        </div>
      ) : null}
      {m.web ? (
        <div style={{ marginTop: 10 * k, fontFamily: serif, fontStyle: "italic", fontSize: BASE.web * k, lineHeight: 1.3, color: c.accent, wordBreak: "break-word", ...rise(14) }}>{m.web}</div>
      ) : null}
      {m.small.length ? (
        <div style={{ marginTop: 16 * k, display: "flex", flexDirection: "column", gap: 4 * k }}>
          {m.small.map((x, i) => (
            <div key={x} style={{ fontFamily: sans, fontWeight: 600, fontSize: BASE.small * k, lineHeight: 1.4, letterSpacing: 2 * k, textTransform: "uppercase", color: c.muted, ...rise(16 + i * 3) }}>
              {x}
            </div>
          ))}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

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
