import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadManrope } from "@remotion/google-fonts/Manrope";
import { loadFont as loadMono } from "@remotion/google-fonts/DMMono";
import type { Brand, MediaRef, RenderScene, VideoProps } from "../../schema";
import { Timeline, captionBand } from "../../components/Timeline";
import { LogoBug } from "../../components/LogoBug";
import { MediaLayer } from "../../components/KenBurns";
import { useUnit } from "../../components/Text";
import { CountUp, isLightColor, parseSpec, parseTravel, seededRandom, splitPrice, useEnter, useSceneIn, useSceneOut, type Travel } from "../../components/kit";

const { fontFamily: MANROPE } = loadManrope("normal", { weights: ["500", "600", "700", "800"], subsets: ["latin"] });
const { fontFamily: DMMONO } = loadMono("normal", { weights: ["400", "500"], subsets: ["latin"] });
// Non-Latin scripts fall back to the system font for those glyphs.
const sans = `${MANROPE}, Helvetica, Arial, sans-serif`;
const mono = `${DMMONO}, ${MANROPE}, monospace`;

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// ---------- colour + text-fit helpers ----------

const toRgb = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [15, 23, 42];
};
const rgba = (hex: string, a: number) => `rgba(${toRgb(hex).join(",")},${a})`;
const mixHex = (hex: string, other: string, t: number) => {
  const a = toRgb(hex);
  const b = toRgb(other);
  return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
const inkOn = (bg: string, brand: Brand) => {
  const primaryLight = isLightColor(brand.primaryColor);
  return isLightColor(bg) ? (primaryLight ? "#111111" : brand.primaryColor) : primaryLight ? brand.primaryColor : "#FFFFFF";
};
/** Dark tint of the brand primary used as the map ground. */
const mapGround = (primary: string) => mixHex(primary, "#000000", isLightColor(primary) ? 0.78 : 0.42);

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
const fitFont = (text: string, boxW: number, boxH: number, max: number, min: number, em: number, lineHeight: number) => {
  for (let size = max; size > min; size *= 0.95) {
    const { lines, widest } = wrap(text, size, boxW, em);
    if (widest <= boxW && lines * size * lineHeight <= boxH) return size;
  }
  return min;
};
const linesOf = (text: string, size: number, boxW: number, em: number) => wrap(text, size, boxW, em).lines;
const chipRowsHeight = (items: string[], size: number, rowW: number, padX: number, gap: number, padY: number) => {
  if (!items.length) return 0;
  let rows = 1;
  let cur = 0;
  for (const b of items) {
    const w = Math.min(rowW, [...b].length * size * 0.6 + padX * 2);
    if (cur && cur + gap + w > rowW) {
      rows++;
      cur = w;
    } else cur += (cur ? gap : 0) + w;
  }
  return rows * (size * 1.25 + padY * 2) + (rows - 1) * gap;
};

// ---------- generated city map ----------

const WORLD = 2000;
const C = WORLD / 2;

type MapData = {
  streets: string;
  blocks: { x: number; y: number; w: number; h: number }[];
  parks: { x: number; y: number; w: number; h: number }[];
  roads: string[];
  river: string;
};

/** Deterministic stylised city around the project (world 2000x2000, project at the centre). */
function buildMap(seed: string): MapData {
  const r = seededRandom(seed || "map");
  const segs: string[] = [];
  const lines = (vertical: boolean) => {
    for (let a = 10 + r() * 50; a < WORLD; a += 72 + r() * 46) {
      const j1 = (r() - 0.5) * 40;
      const j2 = (r() - 0.5) * 40;
      let b = 0;
      while (b < WORLD) {
        const b2 = Math.min(WORLD, b + 160 + r() * 420);
        if (r() > 0.16) {
          const p1 = a + j1 + ((j2 - j1) * b) / WORLD;
          const p2 = a + j1 + ((j2 - j1) * b2) / WORLD;
          segs.push(vertical ? `M${p1.toFixed(1)} ${b.toFixed(1)}L${p2.toFixed(1)} ${b2.toFixed(1)}` : `M${b.toFixed(1)} ${p1.toFixed(1)}L${b2.toFixed(1)} ${p2.toFixed(1)}`);
        }
        b = b2;
      }
    }
  };
  lines(true);
  lines(false);

  const blocks = Array.from({ length: 170 }, () => ({ x: r() * WORLD, y: r() * WORLD, w: 18 + r() * 46, h: 14 + r() * 36 }));

  const parks: MapData["parks"] = [];
  for (let tries = 0; tries < 40 && parks.length < 6; tries++) {
    const w = 110 + r() * 170;
    const h = 90 + r() * 140;
    const x = 200 + r() * (WORLD - 400 - w);
    const y = 200 + r() * (WORLD - 400 - h);
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (Math.hypot(cx - C, cy - C) < 230) continue;
    if (parks.some((p) => Math.abs(p.x + p.w / 2 - cx) < (p.w + w) / 2 + 40 && Math.abs(p.y + p.h / 2 - cy) < (p.h + h) / 2 + 40)) continue;
    parks.push({ x, y, w, h });
  }

  const ya = C - 240 + r() * 120;
  const roadA = `M-50 ${ya.toFixed(0)} C600 ${(ya + 60 - r() * 160).toFixed(0)} 1300 ${(C + 40 + r() * 160).toFixed(0)} 2050 ${(C + 150 + r() * 150).toFixed(0)}`;
  const xb = C + 110 + r() * 140;
  const roadB = `M${xb.toFixed(0)} -50 C${(xb - 160 + r() * 120).toFixed(0)} 700 ${(xb + 140 + r() * 140).toFixed(0)} 1300 ${(xb - 60 + r() * 240).toFixed(0)} 2050`;

  const side = r() < 0.5 ? -1 : 1;
  const y0 = C + side * (430 + r() * 130);
  const river = `M-100 ${y0.toFixed(0)} C400 ${(y0 - side * 220).toFixed(0)} 900 ${(y0 + side * 170).toFixed(0)} 1300 ${(y0 - side * 40).toFixed(0)} S1900 ${(y0 + side * 150).toFixed(0)} 2100 ${(y0 + side * 30).toFixed(0)}`;

  return { streets: segs.join(""), blocks, parks, roads: [roadA, roadB], river };
}

const useMapData = (seed: string) => useMemo(() => buildMap(seed), [seed]);

/** The map, drawn with the project (world centre) at screen (cx, cy) and `scale` px per world unit. */
const CityMap: React.FC<{ data: MapData; w: number; h: number; cx: number; cy: number; scale: number; primary: string; children?: React.ReactNode }> = ({
  data,
  w,
  h,
  cx,
  cy,
  scale,
  primary,
  children,
}) => {
  // Keep line weights readable at any scale.
  const px = (n: number) => n / scale;
  const ground = mapGround(primary);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0, display: "block" }}>
      <rect width={w} height={h} fill={ground} />
      <g transform={`translate(${cx} ${cy}) scale(${scale}) translate(${-C} ${-C})`}>
        {data.blocks.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={4} fill="rgba(255,255,255,0.05)" />
        ))}
        {data.parks.map((p, i) => (
          <rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} rx={26} fill="rgba(110,196,130,0.16)" stroke="rgba(140,220,160,0.18)" strokeWidth={px(1.5)} />
        ))}
        <path d={data.river} fill="none" stroke="rgba(86,156,214,0.30)" strokeWidth={84} strokeLinecap="round" />
        <path d={data.river} fill="none" stroke="rgba(140,196,240,0.16)" strokeWidth={px(2)} strokeLinecap="round" strokeDasharray={`${px(14)} ${px(12)}`} />
        <path d={data.streets} fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth={px(2)} strokeLinecap="round" />
        {data.roads.map((d, i) => (
          <g key={i}>
            <path d={d} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth={Math.max(26, px(10))} strokeLinecap="round" />
            <path d={d} fill="none" stroke="rgba(255,255,255,0.30)" strokeWidth={px(2.5)} strokeLinecap="round" />
          </g>
        ))}
        {children}
      </g>
    </svg>
  );
};

/** Accent teardrop pin whose tip sits at (x, y); drops in and sends out pulse rings. */
const Pin: React.FC<{ x: number; y: number; size: number; brand: Brand; delay?: number; rings?: boolean }> = ({ x, y, size, brand, delay = 0, rings = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const drop = spring({ frame: frame - delay, fps, config: { damping: 11, stiffness: 150 } });
  const h = (size * 64) / 48;
  const landed = frame - delay - 10;
  return (
    <>
      {rings && landed > 0
        ? [0, 0.5].map((off) => {
            const t = ((landed / 48 + off) % 1 + 1) % 1;
            const r = size * (0.3 + t * 1.6);
            return (
              <div
                key={off}
                style={{
                  position: "absolute",
                  left: x - r,
                  top: y - r * 0.55,
                  width: r * 2,
                  height: r * 1.1,
                  borderRadius: "50%",
                  border: `${Math.max(1.5, size * 0.05)}px solid ${brand.accentColor}`,
                  background: rgba(brand.accentColor, 0.12),
                  opacity: 0.9 * (1 - t),
                }}
              />
            );
          })
        : null}
      <div
        style={{
          position: "absolute",
          left: x - size * 0.32,
          top: y - size * 0.1,
          width: size * 0.64,
          height: size * 0.2,
          borderRadius: "50%",
          background: "rgba(0,0,0,0.45)",
          opacity: drop,
          transform: `scale(${0.4 + drop * 0.6})`,
        }}
      />
      <svg
        width={size}
        height={h}
        viewBox="0 0 48 64"
        style={{
          position: "absolute",
          left: x - size / 2,
          top: y - h,
          overflow: "visible",
          transform: `translateY(${(1 - drop) * -h * 3}px)`,
          opacity: Math.min(1, drop * 3),
          filter: `drop-shadow(0 ${size * 0.08}px ${size * 0.14}px rgba(0,0,0,0.5))`,
        }}
      >
        <path d="M24 63C24 63 4 39 4 24A20 20 0 1 1 44 24C44 39 24 63 24 63Z" fill={brand.accentColor} stroke={rgba("#000000", 0.25)} strokeWidth={1.5} />
        <circle cx={24} cy={24} r={8.5} fill={mapGround(brand.primaryColor)} />
      </svg>
    </>
  );
};

const PinIcon: React.FC<{ size: number; color: string }> = ({ size, color }) => (
  <svg width={size * 0.75} height={size} viewBox="0 0 48 64" style={{ flexShrink: 0 }}>
    <path d="M24 63C24 63 4 39 4 24A20 20 0 1 1 44 24C44 39 24 63 24 63Z" fill={color} />
    <circle cx={24} cy={24} r={8} fill="rgba(0,0,0,0.45)" />
  </svg>
);

// ---------- template ----------

/**
 * "Location Map": a location-first story. A generated city map with the project pin is the recurring
 * motif: the location scene routes to each nearby landmark with travel times, other scenes carry a
 * mini-map inset, and the CTA sits on the map.
 */
export const LocationMap: React.FC<VideoProps> = ({ scenes, brand, project, musicUrl, captions, narration }) => (
  <Timeline
    scenes={scenes}
    musicUrl={musicUrl}
    captions={captions}
    narration={narration}
    captionHighlight={brand.accentColor}
    captionFont={sans}
    background={brand.primaryColor}
    renderScene={(scene, i, _words, captioned) => (
      <FadeZoom index={i} isLast={i === scenes.length - 1} background={brand.primaryColor}>
        <MapScene scene={scene} index={i} brand={brand} project={project} captioned={captioned} />
      </FadeZoom>
    )}
    overlay={
      <OverlayFade>
        <LogoBug logoUrl={brand.logoUrl} name={project.name} color={brand.textColor} />
      </OverlayFade>
    }
  />
);

const OverlayFade: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return <AbsoluteFill style={{ opacity: interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], clamp) }}>{children}</AbsoluteFill>;
};

/** Entry: fade + slight zoom-out to rest; complete (opaque, scale 1) by the end of the overlap. */
const FadeZoom: React.FC<{ index: number; isLast: boolean; background: string; children: React.ReactNode }> = ({ index, isLast, background, children }) => {
  const p = useSceneIn(index);
  const out = useSceneOut(isLast);
  const e = Easing.out(Easing.cubic)(p);
  return <AbsoluteFill style={{ backgroundColor: background, opacity: p * out, transform: `scale(${1.06 - 0.06 * e})` }}>{children}</AbsoluteFill>;
};

type SceneProps = { scene: RenderScene; index: number; brand: Brand; project: VideoProps["project"]; captioned: boolean };

const MapScene: React.FC<SceneProps> = (props) => {
  if (props.scene.type === "location") return <LocationScene {...props} />;
  if (props.scene.type === "cta") return <CtaScene {...props} />;
  return <StoryScene {...props} />;
};

const useLayout = () => {
  const { width, height } = useVideoConfig();
  const unit = useUnit();
  return { width, height, unit, portrait: height > width, landscape: width > height };
};

const Backdrop: React.FC<{ media: MediaRef[]; seed: number; brand: Brand }> = ({ media, seed, brand }) =>
  media.length ? (
    <MediaLayer media={media} seed={seed} fallbackColor={brand.primaryColor} />
  ) : (
    <AbsoluteFill
      style={{
        background: `radial-gradient(90% 60% at 70% 25%, ${rgba(brand.accentColor, 0.28)}, transparent 65%), linear-gradient(170deg, ${mixHex(brand.primaryColor, "#ffffff", 0.08)}, ${mixHex(brand.primaryColor, "#000000", 0.55)})`,
      }}
    />
  );

const Rise: React.FC<{ delay: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ delay, style, children }) => {
  const p = useEnter(delay);
  const unit = useUnit();
  const base = typeof style?.opacity === "number" ? style.opacity : 1;
  return <div style={{ ...style, opacity: p * base, transform: `translateY(${(1 - p) * 26 * unit}px)` }}>{children}</div>;
};

/** Bullet chips; configuration specs show their value in mono. */
const Chips: React.FC<{ items: string[]; brand: Brand; size: number; delay: number; specs?: boolean; dark?: boolean }> = ({ items, brand, size, delay, specs, dark }) => {
  const unit = useUnit();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12 * unit }}>
      {items.map((b, i) => {
        const spec = specs ? parseSpec(b) : { label: b };
        return (
          <Rise
            key={b + i}
            delay={delay + i * 5}
            style={{
              fontFamily: sans,
              fontWeight: 700,
              fontSize: size,
              lineHeight: 1.25,
              padding: `${11 * unit}px ${24 * unit}px`,
              borderRadius: 999,
              background: dark ? rgba(mapGround(brand.primaryColor), 0.85) : "rgba(255,255,255,0.14)",
              border: `${1.5 * unit}px solid rgba(255,255,255,0.24)`,
              color: "#FFFFFF",
            }}
          >
            {spec.label}
            {spec.value ? <span style={{ fontFamily: mono, fontWeight: 500, color: brand.accentColor, marginLeft: 12 * unit }}>{spec.value}</span> : null}
          </Rise>
        );
      })}
    </div>
  );
};

// ---------- location: the map story ----------

/** Order of landmark directions around the pin (degrees, 0 = east, y down): NE, SW, SE, NW. */
const ANGLES = [-32, 148, 32, -148];

const LocationScene: React.FC<SceneProps> = ({ scene, index, brand, project, captioned }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const { width, height, unit, portrait, landscape } = useLayout();
  const data = useMapData(project.name);

  // Map area and pin position.
  const aw = landscape ? width * 0.6 : width;
  const ah = landscape ? height : height * (portrait ? 0.62 : 0.6);
  const px = aw / 2;
  const py = ah / 2 + (landscape ? 0 : 10 * unit);
  const s = Math.max(aw, ah) / 1150;
  const ZOOM_END = 1.1;
  const zoom = interpolate(frame, [0, durationInFrames], [1, ZOOM_END], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const scale = s * zoom;

  const bullets = scene.bullets ?? [];
  const parsed = bullets.map((b) => ({ text: b, travel: parseTravel(b) }));
  const travels = parsed.filter((p): p is { text: string; travel: Travel } => !!p.travel).slice(0, 4);
  const others = parsed.filter((p) => !travels.includes(p as { text: string; travel: Travel })).map((p) => p.text);
  const maxMin = Math.max(1, ...travels.map((t) => t.travel.minutes));

  // Landmark geometry, designed at the final zoom.
  const timeSize = (portrait ? 30 : 26) * unit;
  const placeSize = (portrait ? 24 : 21) * unit;
  const chipPad = { x: 18 * unit, y: 12 * unit };
  const edge = 26 * unit;
  const topMin = 140 * unit; // clear of the logo
  // The scene's photo / clip sits as a framed inset in the map's top-left corner.
  const inset = scene.media.length ? (portrait ? 250 : landscape ? 240 : 150) * unit : 0;
  const topMinLeft = inset ? 48 * unit + inset * 0.75 + 24 * unit : 48 * unit;
  const bottomMax = ah - (landscape ? 40 : 70) * unit;
  const landmarks = travels.map(({ travel }, i) => {
    const angle = (ANGLES[i] * Math.PI) / 180;
    // Farther for longer trips (sqrt keeps short trips readable next to long ones).
    const f = 0.55 + 0.42 * Math.sqrt(travel.minutes / maxMin);
    const rx = (aw / 2) * 0.86;
    const ry = (ah / 2) * 0.72;
    const right = Math.cos(angle) > 0;
    const up = Math.sin(angle) < 0;
    let fx = Math.cos(angle) * f * rx;
    let fy = Math.sin(angle) * f * ry;
    // Chip box: anchored at the marker, extending toward the pin's side (never past the centre line).
    const anchorX = right ? Math.min(px + fx + 24 * unit, aw - edge) : Math.max(px + fx - 24 * unit, edge);
    const maxW = Math.max(160 * unit, right ? anchorX - (px + 44 * unit) : px - 44 * unit - anchorX);
    // Shrink the place name so its longest word fits the chip.
    const longest = Math.max(1, ...travel.place.split(/\s+/).map((w) => [...w].length));
    const pSize = Math.max(15 * unit, Math.min(placeSize, (maxW - chipPad.x * 2) / (longest * 0.62)));
    const placeLines = Math.min(3, linesOf(travel.place, pSize, maxW - chipPad.x * 2, 0.6));
    const chipH = chipPad.y * 2 + timeSize * 1.15 + 4 * unit + placeLines * pSize * 1.25;
    // Keep the chip inside the map vertically.
    if (up) fy = Math.max(fy, (right ? topMin : topMinLeft) + chipH + 20 * unit - py);
    else fy = Math.min(fy, bottomMax - chipH - 20 * unit - py);
    // Keep markers off the pin.
    if (Math.abs(fy) < 50 * unit) fy = (up ? -1 : 1) * 50 * unit;
    fx = right ? Math.max(fx, 70 * unit) : Math.min(fx, -70 * unit);
    const start = 24 + i * 16;
    return { travel, right, up, fx, fy, maxW, pSize, start, wx: fx / (s * ZOOM_END), wy: fy / (s * ZOOM_END) };
  });

  // Text panel.
  const pad = 72 * unit;
  const textBottom = captioned ? (captionBand(portrait) + 16) * unit : (portrait ? 110 : 56) * unit;
  const panel = landscape
    ? { left: aw + 10 * unit, right: width - 80 * unit, top: 150 * unit, bottom: height - textBottom }
    : { left: pad, right: width - pad, top: ah - 20 * unit, bottom: height - textBottom };
  const panelW = panel.right - panel.left;
  const locSize = (portrait ? 26 : 22) * unit;
  const subSize = (portrait ? 34 : 28) * unit;
  const chipSize = (portrait ? 28 : 24) * unit;
  const used =
    locSize * 1.3 +
    18 * unit +
    (scene.subline ? linesOf(scene.subline, subSize, panelW, 0.55) * subSize * 1.35 + 18 * unit : 0) +
    (others.length ? chipRowsHeight(others, chipSize, panelW, 24 * unit, 12 * unit, 11 * unit) + 24 * unit : 0);
  const headSize = fitFont(scene.headline, panelW, panel.bottom - panel.top - used, (portrait ? 92 : landscape ? 80 : 64) * unit, 34 * unit, 0.6, 1.08);

  const toScreen = (wx: number, wy: number) => ({ x: px + wx * scale, y: py + wy * scale });

  return (
    <AbsoluteFill style={{ color: brand.textColor }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: aw, height: ah, overflow: "hidden" }}>
        <CityMap data={data} w={aw} h={ah} cx={px} cy={py} scale={scale} primary={brand.primaryColor}>
          {landmarks.map((l, i) => {
            const mx = C + l.wx * 0.55;
            const d = `M${C} ${C}L${mx} ${C}L${mx} ${C + l.wy}L${C + l.wx} ${C + l.wy}`;
            const len = Math.abs(l.wx) + Math.abs(l.wy);
            const p = interpolate(frame, [l.start, l.start + 26], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
            return (
              <g key={i}>
                <path d={d} fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth={(13 * unit) / scale} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - p)} />
                <path d={d} fill="none" stroke={brand.accentColor} strokeWidth={(6 * unit) / scale} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${len} ${len}`} strokeDashoffset={len * (1 - p)} />
              </g>
            );
          })}
        </CityMap>
        {landmarks.map((l, i) => {
          const m = toScreen(l.wx, l.wy);
          const pop = spring({ frame: frame - (l.start + 22), fps: 30, config: { damping: 12, stiffness: 200 } });
          const chip = spring({ frame: frame - (l.start + 18), fps: 30, config: { damping: 200 } });
          const r = 13 * unit;
          const anchorX = l.right ? Math.min(m.x + 24 * unit, aw - edge) : Math.max(m.x - 24 * unit, edge);
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  position: "absolute",
                  left: m.x - r,
                  top: m.y - r,
                  width: r * 2,
                  height: r * 2,
                  borderRadius: "50%",
                  background: "#FFFFFF",
                  border: `${5 * unit}px solid ${brand.accentColor}`,
                  boxSizing: "border-box",
                  transform: `scale(${pop})`,
                  boxShadow: `0 0 0 ${6 * unit}px ${rgba(brand.accentColor, 0.25)}`,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  ...(l.right ? { right: aw - anchorX } : { left: anchorX }),
                  ...(l.up ? { bottom: ah - (m.y - 22 * unit) } : { top: m.y + 22 * unit }),
                  maxWidth: l.maxW,
                  padding: `${chipPad.y}px ${chipPad.x}px`,
                  borderRadius: 16 * unit,
                  background: rgba(mapGround(brand.primaryColor), 0.9),
                  border: `${1.5 * unit}px solid rgba(255,255,255,0.16)`,
                  boxShadow: `0 ${10 * unit}px ${30 * unit}px rgba(0,0,0,0.45)`,
                  textAlign: l.right ? "right" : "left",
                  opacity: chip,
                  transform: `translateY(${(1 - chip) * (l.up ? 12 : -12) * unit}px)`,
                }}
              >
                <div style={{ fontFamily: mono, fontWeight: 500, fontSize: timeSize, lineHeight: 1.15, color: brand.accentColor, whiteSpace: "nowrap" }}>{l.travel.time}</div>
                <div style={{ marginTop: 4 * unit, fontFamily: sans, fontWeight: 700, fontSize: l.pSize, lineHeight: 1.25, color: "#FFFFFF", overflowWrap: "break-word" }}>{l.travel.place}</div>
              </div>
            </React.Fragment>
          );
        })}
        <Pin x={px} y={py} size={(portrait ? 76 : 66) * unit} brand={brand} delay={4} />
        {inset ? <MediaInset media={scene.media} seed={index} brand={brand} w={inset} h={inset * 0.75} /> : null}
        <AbsoluteFill
          style={{
            background: landscape
              ? `linear-gradient(90deg, transparent 62%, ${brand.primaryColor} 100%)`
              : `linear-gradient(180deg, ${rgba(brand.primaryColor, 0.35)} 0%, transparent 14%, transparent 72%, ${brand.primaryColor} 100%)`,
          }}
        />
      </div>
      <div style={{ position: "absolute", left: panel.left, width: panelW, top: panel.top, bottom: height - panel.bottom, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <Rise delay={8} style={{ display: "flex", alignItems: "center", gap: 10 * unit, fontFamily: mono, fontWeight: 500, fontSize: locSize, lineHeight: 1.3, color: brand.accentColor, textTransform: "uppercase", letterSpacing: 2 * unit, marginBottom: 18 * unit }}>
          <PinIcon size={locSize * 1.1} color={brand.accentColor} />
          {project.location}
        </Rise>
        <Rise delay={12} style={{ fontFamily: sans, fontWeight: 800, fontSize: headSize, lineHeight: 1.08, letterSpacing: -0.01 * headSize, overflowWrap: "anywhere" }}>
          {scene.headline}
        </Rise>
        {scene.subline ? (
          <Rise delay={18} style={{ marginTop: 18 * unit, fontFamily: sans, fontWeight: 500, fontSize: subSize, lineHeight: 1.35, opacity: 0.88 }}>
            {scene.subline}
          </Rise>
        ) : null}
        {others.length ? (
          <div style={{ marginTop: 24 * unit }}>
            <Chips items={others} brand={brand} size={chipSize} delay={26} />
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/** Framed photo / clip of the location scene, top-left like the mini-map elsewhere. */
const MediaInset: React.FC<{ media: MediaRef[]; seed: number; brand: Brand; w: number; h: number }> = ({ media, seed, brand, w, h }) => {
  const unit = useUnit();
  const p = useEnter(10);
  return (
    <div
      style={{
        position: "absolute",
        left: 48 * unit,
        top: 48 * unit,
        width: w,
        height: h,
        borderRadius: 24 * unit,
        overflow: "hidden",
        border: `${3 * unit}px solid rgba(255,255,255,0.85)`,
        boxShadow: `0 ${14 * unit}px ${40 * unit}px rgba(0,0,0,0.5)`,
        opacity: p,
        transform: `scale(${0.85 + 0.15 * p}) rotate(${(1 - p) * -4}deg)`,
        transformOrigin: "top left",
      }}
    >
      <MediaLayer media={media} seed={seed} fallbackColor={brand.primaryColor} />
    </div>
  );
};

// ---------- mini-map inset (recurring motif) ----------

const MiniMap: React.FC<{ seed: string; size: number; brand: Brand }> = ({ seed, size, brand }) => {
  const frame = useCurrentFrame();
  const unit = useUnit();
  const data = useMapData(seed);
  const p = useEnter(6);
  const t = ((frame % 45) + 45) % 45 / 45;
  const c = size / 2;
  return (
    <div
      style={{
        position: "absolute",
        left: 48 * unit,
        top: 48 * unit,
        width: size,
        height: size,
        borderRadius: 30 * unit,
        overflow: "hidden",
        border: `${3 * unit}px solid rgba(255,255,255,0.85)`,
        boxShadow: `0 ${14 * unit}px ${40 * unit}px rgba(0,0,0,0.5)`,
        opacity: p,
        transform: `scale(${0.85 + 0.15 * p})`,
        transformOrigin: "top left",
      }}
    >
      <CityMap data={data} w={size} h={size} cx={c} cy={c} scale={(size / 720) * (1 + frame * 0.0006)} primary={brand.primaryColor} />
      <div style={{ position: "absolute", left: c - size * 0.22 * t, top: c - size * 0.22 * t, width: size * 0.44 * t, height: size * 0.44 * t, borderRadius: "50%", border: `${2.5 * unit}px solid ${brand.accentColor}`, opacity: 1 - t }} />
      <div style={{ position: "absolute", left: c - 11 * unit, top: c - 11 * unit, width: 22 * unit, height: 22 * unit, borderRadius: "50%", background: brand.accentColor, border: `${4 * unit}px solid #FFFFFF`, boxSizing: "border-box" }} />
    </div>
  );
};

// ---------- hook / amenities / configuration / price / trust ----------

const StoryScene: React.FC<SceneProps> = ({ scene, index, brand, project, captioned }) => {
  const { width, height, unit, portrait, landscape } = useLayout();
  const pad = 64 * unit;
  const bottom = captioned ? (captionBand(portrait) + 16) * unit : (portrait ? 130 : 70) * unit;
  const boxW = landscape ? width * 0.56 : width - pad * 2;
  const miniSize = (portrait ? 230 : landscape ? 210 : 180) * unit;
  const topLimit = 48 * unit + miniSize + 40 * unit;

  const isPrice = scene.type === "price";
  const { price, rest } = isPrice ? splitPrice(scene.headline) : { price: undefined, rest: scene.headline };
  const bullets = scene.bullets ?? [];
  const rera = scene.type === "trust" && project.reraNumber ? `RERA: ${project.reraNumber}` : undefined;

  const locSize = (portrait ? 28 : 24) * unit;
  const subSize = (portrait ? 34 : 28) * unit;
  const chipSize = (portrait ? 30 : 25) * unit;
  const restSize = (portrait ? 40 : 32) * unit;
  const used =
    (scene.type === "hook" ? locSize * 1.3 + 22 * unit + 24 * unit : 0) +
    (price && rest ? restSize * 1.2 + 8 * unit : 0) +
    (scene.subline ? linesOf(scene.subline, subSize, boxW, 0.55) * subSize * 1.35 + 18 * unit : 0) +
    (bullets.length ? chipRowsHeight(bullets, chipSize, boxW, 24 * unit, 12 * unit, 11 * unit) + 26 * unit : 0) +
    (rera ? 24 * unit * 1.3 + 18 * unit : 0);
  const headBox = Math.min(height - topLimit - bottom - used, height * (portrait ? 0.3 : 0.42));
  const headText = price ?? scene.headline;
  const headSize = price
    ? fitFont(price, boxW, headBox, (portrait ? 150 : 128) * unit, 40 * unit, 0.62, 1.05)
    : fitFont(headText, boxW, headBox, (portrait ? 100 : landscape ? 88 : 76) * unit, 36 * unit, 0.6, 1.08);

  return (
    <AbsoluteFill style={{ color: brand.textColor }}>
      <Backdrop media={scene.media} seed={index} brand={brand} />
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0) 38%, ${rgba(brand.primaryColor, 0.72)} 66%, ${rgba(mapGround(brand.primaryColor), 0.96)} 100%)`,
        }}
      />
      {landscape ? <AbsoluteFill style={{ background: `linear-gradient(90deg, ${rgba(brand.primaryColor, 0.55)} 0%, transparent 60%)` }} /> : null}
      <MiniMap seed={project.name} size={miniSize} brand={brand} />
      <div style={{ position: "absolute", left: pad, bottom, width: boxW, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
        {scene.type === "hook" ? (
          <Rise
            delay={6}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12 * unit,
              padding: `${11 * unit}px ${24 * unit}px ${11 * unit}px ${18 * unit}px`,
              borderRadius: 999,
              background: "rgba(0,0,0,0.5)",
              border: `${1.5 * unit}px solid rgba(255,255,255,0.22)`,
              fontFamily: sans,
              fontWeight: 700,
              fontSize: locSize,
              lineHeight: 1.3,
              color: "#FFFFFF",
              marginBottom: 24 * unit,
            }}
          >
            <PinIcon size={locSize * 1.15} color={brand.accentColor} />
            {project.location}
          </Rise>
        ) : null}
        {price && rest ? (
          <Rise delay={8} style={{ fontFamily: sans, fontWeight: 700, fontSize: restSize, lineHeight: 1.2, marginBottom: 8 * unit, opacity: 0.92 }}>
            {rest}
          </Rise>
        ) : null}
        <Rise
          delay={10}
          style={{
            fontFamily: sans,
            fontWeight: 800,
            fontSize: headSize,
            lineHeight: price ? 1.05 : 1.08,
            letterSpacing: -0.015 * headSize,
            color: isPrice ? brand.accentColor : brand.textColor,
            overflowWrap: "anywhere",
            textShadow: `0 ${6 * unit}px ${30 * unit}px rgba(0,0,0,0.45)`,
          }}
        >
          {price ? <CountUp text={price} from={10} to={40} /> : scene.headline}
        </Rise>
        {scene.subline ? (
          <Rise delay={16} style={{ marginTop: 18 * unit, fontFamily: sans, fontWeight: 500, fontSize: subSize, lineHeight: 1.35, opacity: 0.92 }}>
            {scene.subline}
          </Rise>
        ) : null}
        {bullets.length ? (
          <div style={{ marginTop: 26 * unit }}>
            <Chips items={bullets} brand={brand} size={chipSize} delay={20} specs={scene.type === "configuration"} />
          </div>
        ) : null}
        {rera ? (
          <Rise delay={30} style={{ marginTop: 18 * unit, fontFamily: mono, fontSize: 24 * unit, lineHeight: 1.3, opacity: 0.8 }}>
            {rera}
          </Rise>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------- cta ----------

const CtaScene: React.FC<SceneProps> = ({ scene, brand, project, captioned }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { width, height, unit, portrait, landscape } = useLayout();
  const data = useMapData(project.name);
  const pinY = height * (portrait ? 0.27 : landscape ? 0.2 : 0.2);
  const bottom = captioned ? (captionBand(portrait) + 16) * unit : (portrait ? 110 : 50) * unit;
  const cardTop = pinY + 46 * unit;
  const cardW = landscape ? width * 0.48 : width * (portrait ? 0.84 : 0.8);
  const cardPad = (portrait ? 56 : 40) * unit;
  const innerW = cardW - cardPad * 2;
  const s = Math.max(width, height) / 1300;
  const zoom = interpolate(frame, [0, durationInFrames], [1, 1.08], clamp);

  const action = project.contactPhone ? `📞 ${project.contactPhone}` : project.website;
  const website = project.contactPhone ? project.website : undefined;
  const rera = project.reraNumber ? `RERA: ${project.reraNumber}` : undefined;
  const subSize = (portrait ? 32 : 26) * unit;
  const btnSize = (portrait ? 46 : 38) * unit;
  const smallSize = (portrait ? 28 : 23) * unit;
  const reraSize = (portrait ? 22 : 19) * unit;
  const used =
    cardPad * 2 +
    (scene.subline ? linesOf(scene.subline, subSize, innerW, 0.55) * subSize * 1.35 + 16 * unit : 0) +
    (action ? btnSize * 1.25 + 44 * unit + 36 * unit : 0) +
    (website ? smallSize * 1.3 + 22 * unit : 0) +
    smallSize * 1.3 + 14 * unit +
    (rera ? reraSize * 1.3 + 12 * unit : 0);
  const headSize = fitFont(scene.headline, innerW, height - cardTop - bottom - used, (portrait ? 76 : 62) * unit, 30 * unit, 0.6, 1.1);

  const card = spring({ frame: frame - 10, fps, config: { damping: 16, stiffness: 140 } });
  const pulse = 1 + Math.sin((frame / fps) * Math.PI * 2) * 0.03;
  const btn = spring({ frame: frame - 20, fps, config: { damping: 12, stiffness: 170 } });

  return (
    <AbsoluteFill style={{ color: brand.textColor }}>
      <CityMap data={data} w={width} h={height} cx={width / 2} cy={pinY} scale={s * zoom} primary={brand.primaryColor} />
      <AbsoluteFill style={{ background: `radial-gradient(70% 55% at 50% ${(pinY / height) * 100}%, ${rgba(brand.primaryColor, 0.25)}, ${rgba(brand.primaryColor, 0.82)} 100%)` }} />
      <Pin x={width / 2} y={pinY} size={(portrait ? 84 : 66) * unit} brand={brand} delay={2} />
      <div style={{ position: "absolute", top: cardTop, bottom, left: (width - cardW) / 2, width: cardW, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start" }}>
        <div
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: cardPad,
            borderRadius: 36 * unit,
            background: rgba(mapGround(brand.primaryColor), 0.9),
            border: `${2 * unit}px solid ${rgba(brand.accentColor, 0.65)}`,
            boxShadow: `0 ${24 * unit}px ${70 * unit}px rgba(0,0,0,0.55)`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            opacity: Math.min(1, card * 1.5),
            transform: `translateY(${(1 - card) * 60 * unit}px)`,
          }}
        >
          <div style={{ fontFamily: sans, fontWeight: 800, fontSize: headSize, lineHeight: 1.1, letterSpacing: -0.01 * headSize, overflowWrap: "anywhere" }}>{scene.headline}</div>
          {scene.subline ? <div style={{ marginTop: 16 * unit, fontFamily: sans, fontWeight: 500, fontSize: subSize, lineHeight: 1.35, opacity: 0.88 }}>{scene.subline}</div> : null}
          {action ? (
            <div
              style={{
                marginTop: 36 * unit,
                padding: `${22 * unit}px ${46 * unit}px`,
                borderRadius: 999,
                background: brand.accentColor,
                color: inkOn(brand.accentColor, brand),
                fontFamily: sans,
                fontWeight: 800,
                fontSize: btnSize,
                lineHeight: 1.25,
                whiteSpace: "nowrap",
                transform: `scale(${btn * pulse})`,
                boxShadow: `0 ${12 * unit}px ${36 * unit}px ${rgba(brand.accentColor, 0.4)}`,
              }}
            >
              {action}
            </div>
          ) : null}
          {website ? <div style={{ marginTop: 22 * unit, fontFamily: mono, fontWeight: 500, fontSize: smallSize, lineHeight: 1.3 }}>{website}</div> : null}
          <div style={{ marginTop: 14 * unit, display: "flex", alignItems: "center", gap: 10 * unit, fontFamily: sans, fontWeight: 700, fontSize: smallSize, lineHeight: 1.3, color: brand.accentColor }}>
            <PinIcon size={smallSize * 1.1} color={brand.accentColor} />
            {project.location}
          </div>
          {rera ? <div style={{ marginTop: 12 * unit, fontFamily: mono, fontSize: reraSize, lineHeight: 1.3, opacity: 0.7 }}>{rera}</div> : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
