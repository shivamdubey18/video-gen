import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadBebas } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { FPS, sceneStartFrames, type Brand, type MediaRef, type RenderScene, type VideoProps } from "../../schema";
import { Timeline, captionBand } from "../../components/Timeline";
import { LogoBug } from "../../components/LogoBug";
import { MediaItem } from "../../components/MediaItem";
import { useUnit } from "../../components/Text";

const { fontFamily: BEBAS } = loadBebas("normal", { weights: ["400"], subsets: ["latin"] });
const { fontFamily: SANS } = loadInter("normal", { weights: ["500", "800"], subsets: ["latin"] });
const numeric = `${BEBAS}, ${SANS}, sans-serif`;
const sans = `${SANS}, sans-serif`;

const isReason = (s: RenderScene) => s.type !== "hook" && s.type !== "cta";
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * "Top Reasons": listicle countdown. The hook announces how many reasons, every middle scene is a
 * numbered reason with a swipe-in card, and a story-style segmented bar tracks progress.
 */
export const TopReasons: React.FC<VideoProps> = ({ scenes, brand, project, musicUrl, captions, narration }) => {
  const reasonNumber = new Map<string, number>();
  scenes.filter(isReason).forEach((s, i) => reasonNumber.set(s.id, i + 1));
  const count = reasonNumber.size;
  return (
    <Timeline
      scenes={scenes}
      musicUrl={musicUrl}
    captions={captions}
    narration={narration}
    captionHighlight={brand.accentColor}
      background={brand.primaryColor}
      renderScene={(scene, i, _words, captioned) => (
        <ReasonScene scene={scene} index={i} number={reasonNumber.get(scene.id)} count={count} brand={brand} project={project} isLast={i === scenes.length - 1} captioned={captioned} />
      )}
      overlay={
        <>
          <Segments scenes={scenes} color={brand.accentColor} />
          <LogoBug logoUrl={brand.logoUrl} name={project.name} color={brand.textColor} top={66} />
        </>
      }
    />
  );
};

/** Instagram-story style bar: one segment per reason, the current one filling up. */
const Segments: React.FC<{ scenes: RenderScene[]; color: string }> = ({ scenes, color }) => {
  const frame = useCurrentFrame();
  const unit = useUnit();
  const starts = sceneStartFrames(scenes);
  const reasons = scenes.map((s, i) => ({ s, start: starts[i], end: starts[i] + Math.round(s.durationSec * FPS) })).filter((r) => isReason(r.s));
  if (!reasons.length) return null;
  return (
    <div style={{ position: "absolute", top: 28 * unit, left: 40 * unit, right: 40 * unit, display: "flex", gap: 10 * unit }}>
      {reasons.map((r) => {
        const fill = interpolate(frame, [r.start, r.end], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div key={r.s.id} style={{ flex: 1, height: 8 * unit, borderRadius: 8 * unit, background: "rgba(255,255,255,0.25)", overflow: "hidden" }}>
            <div style={{ width: `${fill * 100}%`, height: "100%", background: color }} />
          </div>
        );
      })}
    </div>
  );
};

const Media: React.FC<{ media: MediaRef[]; fallback: string }> = ({ media, fallback }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  if (!media.length) return <AbsoluteFill style={{ background: `linear-gradient(135deg, ${fallback}, #000)` }} />;
  const per = durationInFrames / media.length;
  const index = Math.min(media.length - 1, Math.floor(frame / per));
  const local = frame - index * per;
  const item = media[index];
  const style: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.04 + (local / per) * 0.08})` };
  return (
    <AbsoluteFill style={{ backgroundColor: fallback }}>
      <MediaItem item={item} style={style} />
    </AbsoluteFill>
  );
};

const ReasonScene: React.FC<{
  scene: RenderScene;
  index: number;
  number?: number;
  count: number;
  brand: Brand;
  project: VideoProps["project"];
  isLast: boolean;
  captioned: boolean;
}> = ({ scene, index, number, count, brand, project, isLast, captioned }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const unit = useUnit();
  const portrait = height > width;
  const landscape = width > height;

  // Swipe in from the right over the previous scene.
  const swipe = index === 0 ? 1 : spring({ frame, fps, config: { damping: 22, stiffness: 140 } });
  const fadeOut = isLast ? interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp" }) : 1;
  const pop = (delay: number) => spring({ frame: frame - delay, fps, config: { damping: 12, stiffness: 170 } });
  const base: React.CSSProperties = {
    transform: `translateX(${(1 - swipe) * 100}%)`,
    opacity: fadeOut,
    color: brand.textColor,
    background: `linear-gradient(160deg, ${brand.primaryColor} 0%, #000 140%)`,
  };

  if (scene.type === "hook") {
    const p = pop(4);
    return (
      <AbsoluteFill style={base}>
        <Media media={scene.media} fallback={brand.primaryColor} />
        <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(0,0,0,0.35), ${brand.primaryColor}ee)` }} />
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", textAlign: "center", padding: 70 * unit }}>
          <div style={{ fontFamily: numeric, fontSize: (portrait ? 560 : 420) * unit, lineHeight: 0.85, color: brand.accentColor, transform: `scale(${interpolate(p, [0, 1], [2.2, 1])})`, opacity: Math.min(1, p * 1.5), textShadow: "0 20px 60px rgba(0,0,0,0.5)" }}>
            {count || ""}
          </div>
          <Text delay={14} style={{ fontFamily: sans, fontWeight: 800, fontSize: 76 * unit, lineHeight: 1.05, textTransform: "uppercase", maxWidth: "92%" }}>
            {scene.headline}
          </Text>
          {scene.subline ? (
            <Text delay={22} style={{ fontFamily: sans, fontWeight: 500, fontSize: 34 * unit, marginTop: 20 * unit, opacity: 0.9 }}>
              {scene.subline}
            </Text>
          ) : null}
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }

  if (scene.type === "cta") {
    return (
      <AbsoluteFill style={{ ...base, justifyContent: "center", alignItems: "center", textAlign: "center", padding: 70 * unit, gap: 24 * unit }}>
        <AbsoluteFill style={{ opacity: 0.35 }}>
          <Media media={scene.media} fallback={brand.primaryColor} />
        </AbsoluteFill>
        <Text delay={4} style={{ fontFamily: numeric, fontSize: (portrait ? 150 : 120) * unit, lineHeight: 0.95, color: brand.accentColor, maxWidth: "92%" }}>
          {scene.headline}
        </Text>
        {scene.subline ? <Text delay={10} style={{ fontFamily: sans, fontWeight: 500, fontSize: 34 * unit }}>{scene.subline}</Text> : null}
        {project.contactPhone ? (
          <Text delay={14} style={{ fontFamily: sans, fontWeight: 800, fontSize: 52 * unit, background: brand.accentColor, color: brand.primaryColor, padding: `${18 * unit}px ${44 * unit}px`, borderRadius: 999, transform: `scale(${1 + Math.sin((frame / fps) * Math.PI * 2) * 0.03})` }}>
            📞 {project.contactPhone}
          </Text>
        ) : null}
        {project.website ? <Text delay={18} style={{ fontFamily: sans, fontWeight: 500, fontSize: 32 * unit }}>{project.website}</Text> : null}
        {project.reraNumber ? <Text delay={20} style={{ fontFamily: sans, fontSize: 22 * unit, opacity: 0.7 }}>RERA: {project.reraNumber}</Text> : null}
      </AbsoluteFill>
    );
  }

  // Numbered reason: media card with the big number overlapping its corner.
  const inset = 48 * unit;
  // With burned-in captions the bottom band stays clear: shorter card, text column ends above it.
  const bottom = captioned ? captionBand(portrait) * unit : inset;
  const card: React.CSSProperties = landscape
    ? { left: inset, top: 90 * unit, bottom, width: "52%" }
    : { left: inset, right: inset, top: (portrait ? 160 : 110) * unit, height: portrait ? (captioned ? "45%" : "55%") : captioned ? "36%" : "46%" };
  const textTop = landscape ? undefined : `calc(${card.height} + ${(portrait ? 230 : 150) * unit}px)`;
  const n = pop(8);

  return (
    <AbsoluteFill style={base}>
      <div style={{ position: "absolute", overflow: "hidden", borderRadius: 32 * unit, boxShadow: "0 30px 80px rgba(0,0,0,0.45)", ...card }}>
        <Media media={scene.media} fallback={brand.primaryColor} />
      </div>
      <div
        style={{
          position: "absolute",
          ...(landscape ? { left: `calc(52% + ${inset * 2}px)`, right: inset, top: 0, bottom: captioned ? bottom : 0, justifyContent: "center" } : { left: inset, right: inset, top: textTop }),
          display: "flex",
          flexDirection: "column",
          gap: 18 * unit,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 * unit, marginTop: landscape ? 0 : -150 * unit }}>
          <div style={{ fontFamily: numeric, fontSize: 230 * unit, lineHeight: 0.8, color: brand.accentColor, transform: `scale(${interpolate(n, [0, 1], [0.3, 1])})`, transformOrigin: "left bottom", textShadow: "0 12px 40px rgba(0,0,0,0.6)" }}>
            {pad(number ?? 0)}
          </div>
          <div style={{ fontFamily: numeric, fontSize: 60 * unit, opacity: 0.55 * n }}>/ {pad(count)}</div>
        </div>
        <Text delay={12} style={{ fontFamily: sans, fontWeight: 800, fontSize: (portrait ? 76 : 58) * unit, lineHeight: 1.08, textTransform: "uppercase" }}>
          {scene.headline}
        </Text>
        {scene.subline ? <Text delay={18} style={{ fontFamily: sans, fontWeight: 500, fontSize: 32 * unit, opacity: 0.9, lineHeight: 1.35 }}>{scene.subline}</Text> : null}
        {scene.bullets?.length ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 * unit, marginTop: 6 * unit }}>
            {scene.bullets.map((b, i) => (
              <Text key={b + i} delay={20 + i * 5} style={{ fontFamily: sans, fontWeight: 500, fontSize: (portrait ? 34 : 28) * unit, padding: `${12 * unit}px ${26 * unit}px`, borderRadius: 999, border: `${2 * unit}px solid ${brand.accentColor}`, background: "rgba(255,255,255,0.06)" }}>
                {b}
              </Text>
            ))}
          </div>
        ) : null}
        {scene.type === "trust" && project.reraNumber ? <Text delay={30} style={{ fontFamily: sans, fontSize: 26 * unit, opacity: 0.8 }}>RERA: {project.reraNumber}</Text> : null}
      </div>
    </AbsoluteFill>
  );
};

const Text: React.FC<{ delay: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ delay, style, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  return <div style={{ opacity: p, transform: `translateY(${interpolate(p, [0, 1], [24, 0])}px)`, ...style }}>{children}</div>;
};
