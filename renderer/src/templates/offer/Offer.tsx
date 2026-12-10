import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import type { Brand, MediaRef, RenderScene, VideoProps } from "../../schema";
import { Timeline, captionBand } from "../../components/Timeline";
import { LogoBug } from "../../components/LogoBug";
import { MediaLayer } from "../../components/KenBurns";
import { useUnit } from "../../components/Text";
import { CountUp, isLightColor, parseSpec, splitPrice, useEnter, useSceneOut } from "../../components/kit";

const { fontFamily: ANTON } = loadAnton("normal", { weights: ["400"], subsets: ["latin"] });
const { fontFamily: INTER } = loadInter("normal", { weights: ["500", "600", "700", "800"], subsets: ["latin"] });
// Non-Latin scripts fall back to the system font for those glyphs.
const display = `${ANTON}, ${INTER}, Impact, sans-serif`;
const sans = `${INTER}, Helvetica, Arial, sans-serif`;

/** Ticker band height and logo position, in 1080-based units. */
const TICKER_H = 64;
const LOGO_TOP = 110;
/** Top of the content area (below ticker + logo). */
const CONTENT_TOP = 200;
const WIPE_FRAMES = 12;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const EASE = Easing.bezier(0.65, 0, 0.35, 1);

// ---------- colour + text-fit helpers ----------

const toRgb = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [15, 23, 42];
};
const rgba = (hex: string, a: number) => `rgba(${toRgb(hex).join(",")},${a})`;
const mix = (hex: string, other: string, t: number) => {
  const a = toRgb(hex);
  const b = toRgb(other);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;
};
/** Readable ink on a coloured surface, preferring the brand primary. */
const inkOn = (bg: string, brand: Brand) => {
  const primaryLight = isLightColor(brand.primaryColor);
  return isLightColor(bg) ? (primaryLight ? "#111111" : brand.primaryColor) : primaryLight ? brand.primaryColor : "#FFFFFF";
};

/** Estimated greedy word wrap (average glyph width `em` x font size). */
const wrap = (text: string, size: number, boxW: number, em: number) => {
  const words = text.split(/\s+/).filter(Boolean);
  const space = size * 0.28;
  let lines = 1;
  let cur = 0;
  let widest = 0;
  for (const w of words) {
    const ww = [...w].length * em * size;
    widest = Math.max(widest, ww);
    if (cur === 0) cur = ww;
    else if (cur + space + ww <= boxW) cur += space + ww;
    else {
      lines++;
      cur = ww;
    }
  }
  return { lines, widest };
};
/** Largest font size (<= max) whose estimated wrap fits the box. */
const fitFont = (text: string, boxW: number, boxH: number, max: number, min: number, em: number, lineHeight: number, maxLines = 99) => {
  for (let size = max; size > min; size *= 0.95) {
    const { lines, widest } = wrap(text, size, boxW, em);
    if (widest <= boxW && lines <= maxLines && lines * size * lineHeight <= boxH) return size;
  }
  return min;
};
const linesOf = (text: string, size: number, boxW: number, em: number) => wrap(text, size, boxW, em).lines;

const stripes = (color: string, unit: number, alpha = 0.09) =>
  `repeating-linear-gradient(-55deg, ${rgba(color, alpha)} 0px, ${rgba(color, alpha)} ${20 * unit}px, transparent ${20 * unit}px, transparent ${68 * unit}px)`;

const starClip = (points = 18, inner = 0.86) => {
  const pts: string[] = [];
  for (let k = 0; k < points * 2; k++) {
    const r = k % 2 ? inner : 1;
    const a = (k * Math.PI) / points - Math.PI / 2;
    pts.push(`${(50 + 50 * r * Math.cos(a)).toFixed(2)}% ${(50 + 50 * r * Math.sin(a)).toFixed(2)}%`);
  }
  return `polygon(${pts.join(", ")})`;
};
const STAR = starClip();

// ---------- template ----------

/**
 * "Offer": performance / pre-launch ad that leads with the deal. Accent ticker tape on top, diagonal
 * wipe cuts, a slammed-in hook, a rotating starburst price badge and punchy check-list panels.
 */
export const Offer: React.FC<VideoProps> = ({ scenes, brand, project, musicUrl, captions, narration }) => {
  const priceScene = scenes.find((s) => s.type === "price");
  const tickerItems = [project.name, project.location, priceScene?.subline].filter((s): s is string => !!s && !!s.trim());
  return (
    <Timeline
      scenes={scenes}
      musicUrl={musicUrl}
      captions={captions}
      narration={narration}
      captionHighlight={brand.accentColor}
      background={brand.primaryColor}
      renderScene={(scene, i, _words, captioned) => (
        <Wipe index={i} isLast={i === scenes.length - 1} accent={brand.accentColor}>
          <OfferScene scene={scene} index={i} brand={brand} project={project} captioned={captioned} />
        </Wipe>
      )}
      overlay={
        <OverlayFade>
          <Ticker items={tickerItems} brand={brand} />
          <LogoBug logoUrl={brand.logoUrl} name={project.name} color={brand.textColor} top={LOGO_TOP} />
        </OverlayFade>
      }
    />
  );
};

/** Overlay fades with the last scene. Global frame (rendered outside the scene sequences). */
const OverlayFade: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const o = interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], clamp);
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

/** Scrolling tape: name ★ location ★ offer, repeated. Two identical copies scroll by exactly one copy. */
const Ticker: React.FC<{ items: string[]; brand: Brand }> = ({ items, brand }) => {
  const frame = useCurrentFrame();
  const unit = useUnit();
  const { width } = useVideoConfig();
  if (!items.length) return null;
  const size = 34 * unit;
  const seg = items.map((s) => s.toUpperCase()).join("   ★   ") + "   ★   ";
  const segW = [...seg].length * size * 0.42;
  const reps = Math.max(1, Math.ceil((width * 1.2) / segW));
  const copyW = segW * reps;
  const period = copyW / (3.4 * unit);
  const phase = (frame / period) % 1;
  const ink = inkOn(brand.accentColor, brand);
  const copy = seg.repeat(reps);
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: TICKER_H * unit,
        background: brand.accentColor,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        boxShadow: `0 ${6 * unit}px ${24 * unit}px rgba(0,0,0,0.35)`,
        borderBottom: `${3 * unit}px solid ${rgba(ink === "#FFFFFF" ? "#000000" : ink, 0.25)}`,
      }}
    >
      <div style={{ display: "flex", flexShrink: 0, whiteSpace: "pre", transform: `translateX(${-phase * 50}%)`, fontFamily: display, fontSize: size, color: ink, letterSpacing: 1.5 * unit, lineHeight: 1 }}>
        <span>{copy}</span>
        <span>{copy}</span>
      </div>
    </div>
  );
};

/** Diagonal wipe: an accent slash leads, the scene follows, slanted edge sweeping up from the bottom. */
const Wipe: React.FC<{ index: number; isLast: boolean; accent: string; children: React.ReactNode }> = ({ index, isLast, accent, children }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const out = useSceneOut(isLast);
  const active = index > 0 && frame < WIPE_FRAMES;
  // Same visual angle (~18deg) in every ratio.
  const slant = 32.5 * (width / height);
  const poly = (p: number) => {
    const left = (1 - p) * (100 + slant);
    return `polygon(0% ${left}%, 100% ${left - slant}%, 100% 100%, 0% 100%)`;
  };
  const p = active ? interpolate(frame, [0, WIPE_FRAMES], [0, 1], { ...clamp, easing: EASE }) : 1;
  const lead = active ? interpolate(frame, [0, WIPE_FRAMES - 3], [0, 1], { ...clamp, easing: EASE }) : 1;
  return (
    <AbsoluteFill style={{ opacity: out }}>
      {active ? <AbsoluteFill key="slash" style={{ background: accent, clipPath: poly(lead) }} /> : null}
      <AbsoluteFill key="content" style={{ clipPath: active ? poly(p) : undefined }}>
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Media (photos with Ken Burns, or a clip) or a branded gradient when the scene has none. */
const Backdrop: React.FC<{ media: MediaRef[]; seed: number; brand: Brand }> = ({ media, seed, brand }) =>
  media.length ? (
    <MediaLayer media={media} seed={seed} fallbackColor={brand.primaryColor} />
  ) : (
    <AbsoluteFill
      style={{
        background: `radial-gradient(110% 70% at 85% 8%, ${rgba(brand.accentColor, 0.38)}, transparent 60%), linear-gradient(160deg, ${brand.primaryColor}, ${mix(brand.primaryColor, "#000000", 0.6)})`,
      }}
    />
  );

type SceneProps = { scene: RenderScene; index: number; brand: Brand; project: VideoProps["project"]; captioned: boolean };

const OfferScene: React.FC<SceneProps> = (props) => {
  switch (props.scene.type) {
    case "hook":
      return <HookScene {...props} />;
    case "price":
      return <PriceScene {...props} />;
    case "cta":
      return <CtaScene {...props} />;
    default:
      return <PanelScene {...props} />;
  }
};

const useLayout = () => {
  const { width, height } = useVideoConfig();
  const unit = useUnit();
  return { width, height, unit, portrait: height > width, landscape: width > height, square: width === height };
};

/** Bottom edge for text: clear of captions when they show. */
const useTextBottom = (captioned: boolean, free: number) => {
  const { portrait, unit } = useLayout();
  return captioned ? (captionBand(portrait) + 16) * unit : free * unit;
};

// ---------- hook ----------

const HookScene: React.FC<SceneProps> = ({ scene, index, brand, captioned }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { width, height, unit, portrait, landscape } = useLayout();
  const pad = 64 * unit;
  const bottom = useTextBottom(captioned, portrait ? 150 : 80);
  const boxW = landscape ? width * 0.6 : width - pad * 2;
  const pillSize = (portrait ? 36 : 30) * unit;
  const pillLines = scene.subline ? linesOf(scene.subline, pillSize, boxW - 60 * unit, 0.56) : 0;
  const pillH = scene.subline ? pillLines * pillSize * 1.25 + 30 * unit + 34 * unit : 0;
  const barH = 36 * unit;
  const boxH = Math.min(height - CONTENT_TOP * unit - bottom - pillH - barH, height * (portrait ? 0.42 : 0.56));
  const upper = scene.headline.toUpperCase();
  const size = fitFont(upper, boxW, boxH, (portrait ? 190 : landscape ? 170 : 150) * unit, 44 * unit, 0.5, 0.96);
  const words = scene.headline.split(/\s+/).filter(Boolean);
  const last = words.length > 1 ? words.pop() : undefined;

  const slam = spring({ frame: frame - 4, fps, config: { damping: 13, stiffness: 210, mass: 0.9 } });
  const bar = useEnter(14);
  const pill = useEnter(18, { damping: 16, stiffness: 160 });
  // A short shake on impact.
  const shake = interpolate(frame, [10, 13, 16, 19], [0, 6, -4, 0], clamp) * unit;

  return (
    <AbsoluteFill style={{ backgroundColor: brand.primaryColor, color: brand.textColor }}>
      <AbsoluteFill style={{ transform: `translate(${shake}px, ${-shake / 2}px)` }}>
        <Backdrop media={scene.media} seed={index} brand={brand} />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0.12) 42%, ${rgba(brand.primaryColor, 0.94)} 100%)`,
        }}
      />
      {landscape ? <AbsoluteFill style={{ background: `linear-gradient(90deg, ${rgba(brand.primaryColor, 0.75)} 0%, transparent 70%)` }} /> : null}
      <div style={{ position: "absolute", left: pad, bottom, width: boxW, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
        <div
          style={{
            fontFamily: display,
            fontSize: size,
            lineHeight: 0.96,
            textTransform: "uppercase",
            overflowWrap: "anywhere",
            transform: `scale(${interpolate(slam, [0, 1], [1.5, 1])})`,
            transformOrigin: "left bottom",
            opacity: Math.min(1, slam * 4),
            textShadow: `0 ${10 * unit}px ${40 * unit}px rgba(0,0,0,0.55)`,
          }}
        >
          {words.join(" ")}
          {last ? (
            <>
              {" "}
              <span style={{ color: brand.accentColor }}>{last}</span>
            </>
          ) : null}
        </div>
        <div style={{ width: 200 * unit * bar, height: 12 * unit, background: brand.accentColor, marginTop: 20 * unit, transform: "skewX(-20deg)", transformOrigin: "left" }} />
        {scene.subline ? (
          <div
            style={{
              marginTop: 30 * unit,
              fontFamily: sans,
              fontWeight: 800,
              fontSize: pillSize,
              lineHeight: 1.25,
              padding: `${15 * unit}px ${30 * unit}px`,
              borderRadius: 40 * unit,
              background: brand.accentColor,
              color: inkOn(brand.accentColor, brand),
              boxShadow: `0 ${12 * unit}px ${36 * unit}px rgba(0,0,0,0.4)`,
              opacity: Math.min(1, pill * 2),
              transform: `translateX(${(1 - pill) * -60 * unit}px)`,
            }}
          >
            {scene.subline}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------- price ----------

const Chips: React.FC<{ items: string[]; brand: Brand; size: number; delay: number; center?: boolean }> = ({ items, brand, size, delay, center }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const unit = useUnit();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 14 * unit, justifyContent: center ? "center" : "flex-start" }}>
      {items.map((b, i) => {
        const p = spring({ frame: frame - delay - i * 5, fps, config: { damping: 14, stiffness: 180 } });
        return (
          <div
            key={b + i}
            style={{
              fontFamily: sans,
              fontWeight: 700,
              fontSize: size,
              lineHeight: 1.2,
              padding: `${12 * unit}px ${26 * unit}px`,
              borderRadius: 999,
              border: `${2.5 * unit}px solid ${brand.accentColor}`,
              background: rgba(brand.primaryColor, 0.7),
              color: brand.textColor,
              opacity: Math.min(1, p * 2),
              transform: `scale(${interpolate(p, [0, 1], [0.7, 1])})`,
            }}
          >
            {b}
          </div>
        );
      })}
    </div>
  );
};

const chipsHeight = (items: string[] | undefined, size: number, rowW: number, unit: number) => {
  if (!items?.length) return 0;
  // Pack chips into rows by estimated width.
  let rows = 1;
  let cur = 0;
  for (const b of items) {
    const w = Math.min(rowW, [...b].length * size * 0.58 + 57 * unit);
    if (cur && cur + 14 * unit + w > rowW) {
      rows++;
      cur = w;
    } else cur += (cur ? 14 * unit : 0) + w;
  }
  return rows * (size * 1.2 + 29 * unit) + (rows - 1) * 14 * unit;
};

const PriceScene: React.FC<SceneProps> = ({ scene, index, brand, captioned }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { width, height, unit, portrait, landscape } = useLayout();
  const bottom = useTextBottom(captioned, portrait ? 110 : 60);
  const top = CONTENT_TOP * unit;
  const avail = height - top - bottom;
  const pad = 64 * unit;

  const colW = landscape ? width * 0.4 : width - pad * 2;
  const ribbonSize = (portrait ? 42 : landscape ? 42 : 34) * unit;
  const ribbonH = scene.subline ? linesOf(scene.subline, ribbonSize, colW - 90 * unit, 0.58) * ribbonSize * 1.2 + 36 * unit + 50 * unit : 0;
  const chipSize = (portrait ? 32 : 28) * unit;
  const chipsH = scene.bullets?.length ? chipsHeight(scene.bullets, chipSize, colW, unit) + 30 * unit : 0;

  // Badge diameter, including the dashed orbit around it (x1.12).
  const D = landscape
    ? Math.min((avail - 20 * unit) / 1.12, width * 0.38)
    : Math.min(width * 0.66, (avail - ribbonH - chipsH - 10 * unit) / 1.12);

  const { price, rest } = splitPrice(scene.headline);
  const pop = spring({ frame: frame - 3, fps, config: { damping: 10, stiffness: 150 } });
  const spin = frame * 0.35;
  const ink = inkOn(brand.accentColor, brand);
  const inner = D * 0.62;
  const restText = rest.toUpperCase();
  const restSize = restText ? fitFont(restText, inner, D * 0.17, D * 0.08, D * 0.035, 0.68, 1.1, 2) : 0;
  const priceSize = price ? fitFont(price, D * 0.72, D * 0.36, D * 0.3, D * 0.08, 0.5, 1, 1) : 0;
  const headSize = price ? 0 : fitFont(scene.headline.toUpperCase(), inner, inner, D * 0.2, D * 0.06, 0.5, 1);
  const restIn = useEnter(12);

  const ribbon = spring({ frame: frame - 16, fps, config: { damping: 18, stiffness: 120 } });

  const badge = (
    <div style={{ position: "relative", width: D * 1.12, height: D * 1.12, flexShrink: 0, transform: `scale(${pop})` }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: `${3 * unit}px dashed ${rgba(brand.accentColor, 0.7)}`,
          transform: `rotate(${-spin * 1.4}deg)`,
        }}
      />
      <div style={{ position: "absolute", left: D * 0.06, top: D * 0.06, width: D, height: D, filter: `drop-shadow(0 ${18 * unit}px ${40 * unit}px rgba(0,0,0,0.45))` }}>
        <div style={{ position: "absolute", inset: 0, background: brand.accentColor, clipPath: STAR, transform: `rotate(${spin}deg)` }} />
        <div style={{ position: "absolute", inset: D * 0.1, borderRadius: "50%", border: `${2 * unit}px solid ${rgba(ink === "#FFFFFF" ? "#FFFFFF" : ink, 0.3)}` }} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            color: ink,
            padding: D * 0.19,
          }}
        >
          {price ? (
            <>
              {restText ? (
                <div style={{ fontFamily: sans, fontWeight: 800, fontSize: restSize, letterSpacing: restSize * 0.08, lineHeight: 1.1, marginBottom: D * 0.025, opacity: restIn, transform: `translateY(${(1 - restIn) * 10 * unit}px)` }}>
                  {restText}
                </div>
              ) : null}
              <CountUp text={price} from={6} to={36} style={{ fontFamily: display, fontSize: priceSize, lineHeight: 1, whiteSpace: "nowrap" }} />
            </>
          ) : (
            <div style={{ fontFamily: display, fontSize: headSize, lineHeight: 1, textTransform: "uppercase", overflowWrap: "anywhere" }}>{scene.headline}</div>
          )}
        </div>
      </div>
    </div>
  );

  const ribbonEl = scene.subline ? (
    <div
      style={{
        marginTop: landscape ? 0 : 26 * unit,
        transform: `translateX(${(1 - ribbon) * -1.2 * width}px) rotate(-3deg)`,
        background: "#FFFFFF",
        color: isLightColor(brand.primaryColor) ? "#111111" : brand.primaryColor,
        fontFamily: sans,
        fontWeight: 800,
        fontSize: ribbonSize,
        lineHeight: 1.2,
        padding: `${18 * unit}px ${40 * unit}px ${18 * unit}px ${50 * unit}px`,
        borderLeft: `${14 * unit}px solid ${brand.accentColor}`,
        boxShadow: `0 ${14 * unit}px ${40 * unit}px rgba(0,0,0,0.4)`,
        maxWidth: colW,
        textAlign: landscape ? "left" : "center",
      }}
    >
      {scene.subline}
    </div>
  ) : null;

  const chipsEl = scene.bullets?.length ? (
    <div style={{ marginTop: 40 * unit, width: colW }}>
      <Chips items={scene.bullets} brand={brand} size={chipSize} delay={24} center={!landscape} />
    </div>
  ) : null;

  return (
    <AbsoluteFill style={{ backgroundColor: brand.primaryColor, color: brand.textColor }}>
      <AbsoluteFill style={{ opacity: 0.16, filter: "grayscale(0.4)" }}>
        <Backdrop media={scene.media} seed={index} brand={brand} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: stripes(brand.accentColor, unit), transform: `translateX(${(frame * 0.6 * unit) % (68 * unit * 1.22)}px)`, left: -100 * unit }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${landscape ? "30% 55%" : "50% 40%"}, ${rgba(brand.accentColor, 0.22)}, transparent 55%)` }} />
      {landscape && (ribbonEl || chipsEl) ? (
        <>
          <div style={{ position: "absolute", left: width * 0.3 - (D * 1.12) / 2, top: top + (avail - D * 1.12) / 2 }}>{badge}</div>
          <div style={{ position: "absolute", left: width * 0.53, right: 90 * unit, top, bottom, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start" }}>
            {ribbonEl}
            {chipsEl}
          </div>
        </>
      ) : (
        <div style={{ position: "absolute", left: 0, right: 0, top, bottom, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          {badge}
          {ribbonEl}
          {chipsEl}
        </div>
      )}
    </AbsoluteFill>
  );
};

// ---------- panel scenes (location / amenities / configuration / trust) ----------

const Check: React.FC<{ size: number; brand: Brand }> = ({ size, brand }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
    <circle cx={12} cy={12} r={12} fill={brand.accentColor} />
    <path d="M6.8 12.4l3.4 3.4 7-7.2" fill="none" stroke={inkOn(brand.accentColor, brand)} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const PanelScene: React.FC<SceneProps> = ({ scene, index, brand, project, captioned }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { width, height, unit, portrait, landscape } = useLayout();
  const bottom = useTextBottom(captioned, portrait ? 110 : 60);
  const stripe = 14 * unit;

  const panelH = portrait ? height * (captioned ? 0.42 : 0.48) : height * (captioned ? 0.36 : 0.43);
  const panelW = width * 0.5;
  const col = landscape
    ? { left: panelW + 80 * unit, right: width - 90 * unit, top: CONTENT_TOP * unit - 10 * unit, bottom: height - bottom }
    : { left: 72 * unit, right: width - 72 * unit, top: panelH + stripe + (portrait ? 50 : 30) * unit, bottom: height - bottom };
  const colW = col.right - col.left;
  const avail = col.bottom - col.top;

  const bullets = scene.bullets ?? [];
  const rera = scene.type === "trust" && project.reraNumber ? `RERA: ${project.reraNumber}` : undefined;
  const isConfig = scene.type === "configuration";

  // Shrink bullets/subline until the headline gets a reasonable box.
  let k = 1;
  let layout = { bulletSize: 0, subSize: 0, headSize: 0, gap: 0 };
  for (let tries = 0; tries < 6; tries++) {
    const bulletSize = (portrait ? 40 : landscape ? 36 : 33) * unit * k;
    const subSize = (portrait ? 32 : 27) * unit * k;
    const gap = (portrait ? 20 : 14) * unit * k;
    const circle = bulletSize * 1.25;
    const textW = colW - circle - 22 * unit;
    const bulletsH = bullets.reduce((h, b) => h + Math.max(circle, linesOf(b, bulletSize, textW, 0.58) * bulletSize * 1.3) + gap, 0) + (bullets.length ? 14 * unit : 0);
    const subH = scene.subline ? linesOf(scene.subline, subSize, colW, 0.55) * subSize * 1.35 + 16 * unit : 0;
    const reraH = rera ? 26 * unit * 1.3 + 22 * unit : 0;
    const barH = 12 * unit + 40 * unit;
    const headBox = avail - bulletsH - subH - reraH - barH;
    const max = (portrait ? 118 : landscape ? 104 : 86) * unit;
    const headSize = fitFont(scene.headline.toUpperCase(), colW, headBox, max, 36 * unit, 0.5, 1.02);
    layout = { bulletSize, subSize, headSize, gap };
    if (headBox >= headSize * 1.02 * wrap(scene.headline.toUpperCase(), headSize, colW, 0.5).lines || k < 0.65) break;
    k *= 0.9;
  }
  const { bulletSize, subSize, headSize, gap } = layout;

  const panelIn = spring({ frame: frame - 2, fps, config: { damping: 200 } });
  const head = useEnter(6);
  const bar = useEnter(12, { damping: 18, stiffness: 120 });
  const sub = useEnter(14);

  const panelClip = landscape ? "polygon(0% 0%, 100% 0%, 84% 100%, 0% 100%)" : "polygon(0% 0%, 100% 0%, 100% 80%, 0% 100%)";
  const panelBox: React.CSSProperties = landscape
    ? { position: "absolute", left: 0, top: 0, bottom: 0, width: panelW }
    : { position: "absolute", left: 0, right: 0, top: 0, height: panelH };
  const stripeBox: React.CSSProperties = landscape
    ? { position: "absolute", left: 0, top: 0, bottom: 0, width: panelW + stripe * 1.6 }
    : { position: "absolute", left: 0, right: 0, top: 0, height: panelH + stripe };

  return (
    <AbsoluteFill style={{ backgroundColor: brand.primaryColor, color: brand.textColor }}>
      <AbsoluteFill style={{ background: stripes(brand.accentColor, unit, 0.05) }} />
      <div style={{ ...stripeBox, background: brand.accentColor, clipPath: panelClip }} />
      <div style={{ ...panelBox, clipPath: panelClip, overflow: "hidden", backgroundColor: brand.primaryColor }}>
        <AbsoluteFill style={{ transform: `scale(${interpolate(panelIn, [0, 1], [1.12, 1])})` }}>
          <Backdrop media={scene.media} seed={index} brand={brand} />
        </AbsoluteFill>
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 28%)" }} />
      </div>
      <div style={{ position: "absolute", left: col.left, width: colW, top: col.top, bottom: height - col.bottom, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ overflow: "hidden", paddingBottom: 4 * unit }}>
          <div
            style={{
              fontFamily: display,
              fontSize: headSize,
              lineHeight: 1.02,
              textTransform: "uppercase",
              overflowWrap: "anywhere",
              transform: `translateY(${(1 - head) * 105}%)`,
            }}
          >
            {scene.headline}
          </div>
        </div>
        <div style={{ height: 12 * unit, width: Math.min(colW, 220 * unit) * bar, background: brand.accentColor, margin: `${18 * unit}px 0 ${22 * unit}px`, transform: "skewX(-20deg)", transformOrigin: "left" }} />
        {scene.subline ? (
          <div style={{ fontFamily: sans, fontWeight: 500, fontSize: subSize, lineHeight: 1.35, opacity: 0.88 * sub, marginBottom: 16 * unit, transform: `translateY(${(1 - sub) * 16 * unit}px)` }}>
            {scene.subline}
          </div>
        ) : null}
        {bullets.length ? (
          <div style={{ display: "flex", flexDirection: "column", gap, marginTop: 14 * unit }}>
            {bullets.map((b, i) => {
              const p = spring({ frame: frame - 16 - i * 6, fps, config: { damping: 16, stiffness: 170 } });
              const spec = isConfig ? parseSpec(b) : { label: b };
              return (
                <div key={b + i} style={{ display: "flex", alignItems: "center", gap: 22 * unit, opacity: Math.min(1, p * 2), transform: `translateX(${(1 - p) * -50 * unit}px)` }}>
                  <div style={{ transform: `scale(${p})` }}>
                    <Check size={bulletSize * 1.25} brand={brand} />
                  </div>
                  <div style={{ fontFamily: sans, fontSize: bulletSize, lineHeight: 1.3, fontWeight: 700 }}>
                    {spec.label}
                    {spec.value ? <span style={{ fontWeight: 500, opacity: 0.75, marginLeft: 14 * unit }}>{spec.value}</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
        {rera ? (
          <div style={{ marginTop: 22 * unit, fontFamily: sans, fontWeight: 600, fontSize: 26 * unit, opacity: 0.75 * enterValue(frame, 30, fps), borderLeft: `${5 * unit}px solid ${brand.accentColor}`, paddingLeft: 14 * unit }}>
            {rera}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/** Non-hook spring value (safe inside conditionals). */
const enterValue = (frame: number, delay: number, fps: number) => spring({ frame: frame - delay, fps, config: { damping: 200 } });

// ---------- cta ----------

const CtaScene: React.FC<SceneProps> = ({ scene, index, brand, project, captioned }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { width, height, unit, portrait, landscape } = useLayout();
  const bottom = useTextBottom(captioned, portrait ? 110 : 50);
  const top = CONTENT_TOP * unit;
  const colW = landscape ? width * 0.62 : width - 120 * unit;
  const ink = inkOn(brand.accentColor, brand);

  const action = project.contactPhone ? `📞 ${project.contactPhone}` : project.website;
  const website = project.contactPhone ? project.website : undefined;
  const rera = project.reraNumber ? `RERA: ${project.reraNumber}` : undefined;

  const subSize = (portrait ? 36 : 30) * unit;
  const btnSize = (portrait ? 54 : 44) * unit;
  const webSize = (portrait ? 34 : 28) * unit;
  const reraSize = (portrait ? 24 : 21) * unit;
  const used =
    (scene.subline ? linesOf(scene.subline, subSize, colW, 0.55) * subSize * 1.3 + 24 * unit : 0) +
    (action ? btnSize * 1.2 + 52 * unit + 60 * unit : 0) +
    (website ? webSize * 1.3 + 26 * unit : 0) +
    (rera ? reraSize * 1.3 + 16 * unit : 0) +
    60 * unit;
  const headSize = fitFont(scene.headline.toUpperCase(), colW, height - top - bottom - used, (portrait ? 150 : 124) * unit, 44 * unit, 0.5, 1);

  const head = spring({ frame: frame - 4, fps, config: { damping: 13, stiffness: 190 } });
  const sub = useEnter(12);
  const btn = spring({ frame: frame - 16, fps, config: { damping: 11, stiffness: 160 } });
  const info = useEnter(24);
  const pulse = 1 + Math.sin((frame / fps) * Math.PI * 2.2) * 0.035;
  const ring = ((frame - 16) % 36) / 36;

  return (
    <AbsoluteFill style={{ backgroundColor: brand.primaryColor, color: brand.textColor }}>
      <AbsoluteFill style={{ opacity: 0.22 }}>
        <Backdrop media={scene.media} seed={index} brand={brand} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: stripes(brand.accentColor, unit, 0.1), transform: `translateX(${(frame * 0.6 * unit) % (68 * unit * 1.22)}px)`, left: -100 * unit }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, ${rgba(brand.primaryColor, 0.2)}, ${rgba(brand.primaryColor, 0.85)} 75%)` }} />
      <div style={{ position: "absolute", top, bottom, left: (width - colW) / 2, width: colW, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div
          style={{
            fontFamily: display,
            fontSize: headSize,
            lineHeight: 1,
            textTransform: "uppercase",
            color: brand.accentColor,
            overflowWrap: "anywhere",
            transform: `scale(${interpolate(head, [0, 1], [1.4, 1])})`,
            opacity: Math.min(1, head * 3),
            textShadow: `0 ${10 * unit}px ${40 * unit}px rgba(0,0,0,0.5)`,
          }}
        >
          {scene.headline}
        </div>
        {scene.subline ? (
          <div style={{ marginTop: 24 * unit, fontFamily: sans, fontWeight: 600, fontSize: subSize, lineHeight: 1.3, opacity: sub, transform: `translateY(${(1 - sub) * 16 * unit}px)` }}>
            {scene.subline}
          </div>
        ) : null}
        {action ? (
          <div style={{ position: "relative", marginTop: 52 * unit, transform: `scale(${btn * pulse})` }}>
            {frame > 16 ? (
              <div style={{ position: "absolute", inset: 0, borderRadius: 999, border: `${4 * unit}px solid ${brand.accentColor}`, transform: `scale(${1 + ring * 0.35}, ${1 + ring * 0.8})`, opacity: 0.8 * (1 - ring) }} />
            ) : null}
            <div
              style={{
                position: "relative",
                fontFamily: sans,
                fontWeight: 800,
                fontSize: btnSize,
                lineHeight: 1.2,
                padding: `${26 * unit}px ${56 * unit}px`,
                borderRadius: 999,
                background: brand.accentColor,
                color: ink,
                whiteSpace: "nowrap",
                boxShadow: `0 ${16 * unit}px ${48 * unit}px ${rgba(brand.accentColor, 0.45)}`,
              }}
            >
              {action}
            </div>
          </div>
        ) : null}
        {website ? (
          <div style={{ marginTop: 26 * unit, fontFamily: sans, fontWeight: 700, fontSize: webSize, opacity: info, letterSpacing: 0.5 * unit }}>{website}</div>
        ) : null}
        {rera ? <div style={{ marginTop: 16 * unit, fontFamily: sans, fontWeight: 500, fontSize: reraSize, opacity: 0.7 * info }}>{rera}</div> : null}
      </div>
    </AbsoluteFill>
  );
};
