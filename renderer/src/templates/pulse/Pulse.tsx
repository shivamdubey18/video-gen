import React from "react";
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import type { Brand, CaptionWord, MediaRef, RenderScene, VideoProps } from "../../schema";
import { Timeline } from "../../components/Timeline";
import { MediaItem } from "../../components/MediaItem";
import { Captions } from "../../components/Captions";
import { LogoBug } from "../../components/LogoBug";
import { useUnit } from "../../components/Text";

const { fontFamily: DISPLAY } = loadAnton("normal", { weights: ["400"], subsets: ["latin"] });
const { fontFamily: SANS } = loadInter("normal", { weights: ["700", "800"], subsets: ["latin"] });
// Non-Latin scripts (Hindi, Marathi...) fall back to the system font for those glyphs.
const display = `${DISPLAY}, ${SANS}, sans-serif`;
const sans = `${SANS}, sans-serif`;

/**
 * "Pulse": fast Reels style. Punch-zoom cuts with a flash, big uppercase type, a "sticker" keyword,
 * word-by-word captions synced to the voiceover and a progress bar.
 */
export const Pulse: React.FC<VideoProps> = ({ scenes, brand, project, musicUrl, captions, narration }) => (
  <Timeline
    scenes={scenes}
    musicUrl={musicUrl}
    captions={captions}
    narration={narration}
    captionHighlight={brand.accentColor}
    ownCaptions
    background="#000"
    renderScene={(scene, i, words) => (
      <PulseScene scene={scene} index={i} words={words} brand={brand} project={project} isFirst={i === 0} isLast={i === scenes.length - 1} />
    )}
    overlay={
      <>
        <ProgressBar color={brand.accentColor} />
        <LogoBug logoUrl={brand.logoUrl} name={project.name} color="#fff" />
      </>
    }
  />
);

const ProgressBar: React.FC<{ color: string }> = ({ color }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const unit = useUnit();
  return (
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 10 * unit, background: "rgba(255,255,255,0.2)" }}>
      <div style={{ width: `${(frame / durationInFrames) * 100}%`, height: "100%", background: color }} />
    </div>
  );
};

/** Each media item slams in (scale 1.35 -> 1.08) and keeps creeping forward. */
const PunchMedia: React.FC<{ media: MediaRef[]; fallback: string }> = ({ media, fallback }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();
  if (!media.length) {
    return <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 30%, ${fallback}, #000)` }} />;
  }
  const per = durationInFrames / media.length;
  const index = Math.min(media.length - 1, Math.floor(frame / per));
  const local = frame - index * per;
  const hit = spring({ frame: local, fps, config: { damping: 18, stiffness: 160 } });
  const scale = interpolate(hit, [0, 1], [1.35, 1.08]) + local * 0.0012;
  const item = media[index];
  const style: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale})` };
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <MediaItem item={item} style={style} />
    </AbsoluteFill>
  );
};

/** The longest word becomes the highlighted "sticker" word. */
const stickerIndex = (words: string[]) =>
  words.reduce((best, w, i) => (w.replace(/[^\p{L}\p{N}]/gu, "").length > words[best].replace(/[^\p{L}\p{N}]/gu, "").length ? i : best), 0);

const PopHeadline: React.FC<{ text: string; brand: Brand; size: number; delay?: number; stamp?: boolean }> = ({
  text,
  brand,
  size,
  delay = 4,
  stamp,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(/\s+/).filter(Boolean);
  const sticker = stamp ? -1 : stickerIndex(words);
  const stampIn = spring({ frame: frame - delay, fps, config: { damping: 10, stiffness: 180 } });
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: `${size * 0.08}px ${size * 0.22}px`,
        fontFamily: display,
        fontSize: size,
        lineHeight: 1.02,
        textTransform: "uppercase",
        textAlign: "center",
        maxWidth: "92%",
        ...(stamp
          ? {
              background: brand.accentColor,
              color: brand.primaryColor,
              padding: `${size * 0.18}px ${size * 0.3}px`,
              transform: `rotate(-3deg) scale(${interpolate(stampIn, [0, 1], [1.6, 1])})`,
              opacity: Math.min(1, stampIn * 2),
              boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
            }
          : {}),
      }}
    >
      {words.map((w, i) => {
        const p = stamp ? 1 : spring({ frame: frame - delay - i * 3, fps, config: { damping: 14, stiffness: 200 } });
        const isSticker = i === sticker;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: p,
              transform: `scale(${interpolate(p, [0, 1], [0.4, 1])})`,
              color: isSticker ? brand.primaryColor : stamp ? undefined : "#fff",
              background: isSticker ? brand.accentColor : undefined,
              padding: isSticker ? `0 ${size * 0.12}px` : undefined,
              textShadow: isSticker || stamp ? undefined : "0 8px 30px rgba(0,0,0,0.6)",
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

const PulseScene: React.FC<{
  scene: RenderScene;
  index: number;
  words: CaptionWord[];
  brand: Brand;
  project: VideoProps["project"];
  isFirst: boolean;
  isLast: boolean;
}> = ({ scene, index, words, brand, project, isFirst, isLast }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps, width, height } = useVideoConfig();
  const unit = useUnit();
  const portrait = height > width;

  const enter = isFirst ? 1 : interpolate(frame, [0, 4], [0, 1], { extrapolateRight: "clamp" });
  const flash = isFirst ? 0 : interpolate(frame, [0, 7], [0.6, 0], { extrapolateRight: "clamp" });
  const exit = isLast ? interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], { extrapolateLeft: "clamp" }) : 1;

  const headSize = (scene.type === "hook" || scene.type === "price" ? 132 : 112) * unit * (portrait ? 1 : 0.85);
  const isCta = scene.type === "cta";
  const pulse = 1 + Math.sin((frame / fps) * Math.PI * 2) * 0.04;

  return (
    <AbsoluteFill style={{ opacity: enter * exit, color: "#fff" }}>
      <PunchMedia media={scene.media} fallback={brand.primaryColor} />
      <AbsoluteFill
        style={{
          background: isCta
            ? `linear-gradient(180deg, ${brand.primaryColor}cc, ${brand.primaryColor}f2)`
            : "linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.05) 45%, rgba(0,0,0,0.65) 100%)",
        }}
      />
      <AbsoluteFill
        style={{
          padding: `${(portrait ? 190 : 130) * unit}px ${56 * unit}px`,
          justifyContent: isCta ? "center" : "flex-start",
          alignItems: "center",
          gap: 26 * unit,
        }}
      >
        <PopHeadline text={scene.headline} brand={brand} size={headSize} stamp={scene.type === "price"} />
        {scene.subline ? (
          <Chip delay={12} unit={unit} style={{ fontSize: 36 * unit, background: "rgba(0,0,0,0.55)" }}>
            {scene.subline}
          </Chip>
        ) : null}
        {scene.bullets?.length ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 * unit, marginTop: 8 * unit }}>
            {scene.bullets.map((b, i) => (
              <Chip key={b + i} delay={14 + i * 5} unit={unit} style={{ fontSize: 38 * unit, background: "#fff", color: "#111" }}>
                <span style={{ display: "inline-block", width: 16 * unit, height: 16 * unit, background: brand.accentColor, marginRight: 16 * unit }} />
                {b}
              </Chip>
            ))}
          </div>
        ) : null}
        {isCta ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 * unit, marginTop: 24 * unit }}>
            {project.contactPhone ? (
              <div
                style={{
                  fontFamily: sans,
                  fontWeight: 800,
                  fontSize: 54 * unit,
                  background: brand.accentColor,
                  color: brand.primaryColor,
                  padding: `${18 * unit}px ${44 * unit}px`,
                  borderRadius: 999,
                  transform: `scale(${pulse})`,
                  boxShadow: `0 0 ${40 * unit}px ${brand.accentColor}88`,
                }}
              >
                📞 {project.contactPhone}
              </div>
            ) : null}
            {project.website ? <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 34 * unit }}>{project.website}</div> : null}
            {project.reraNumber ? <div style={{ fontFamily: sans, fontSize: 22 * unit, opacity: 0.75 }}>RERA: {project.reraNumber}</div> : null}
          </div>
        ) : null}
        {scene.type === "trust" && project.reraNumber ? (
          <Chip delay={20} unit={unit} style={{ fontSize: 28 * unit, background: "rgba(0,0,0,0.55)" }}>
            RERA: {project.reraNumber}
          </Chip>
        ) : null}
      </AbsoluteFill>
      {!isCta ? (
        <Captions
          words={words}
          fontFamily={sans}
          fontSize={(portrait ? 66 : 52) * unit}
          color="#fff"
          highlight={brand.accentColor}
          top={portrait ? "71%" : "74%"}
        />
      ) : null}
      <AbsoluteFill style={{ background: "#fff", opacity: flash, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

const Chip: React.FC<{ children: React.ReactNode; delay: number; unit: number; style?: React.CSSProperties }> = ({
  children,
  delay,
  unit,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 200 } });
  return (
    <div
      style={{
        fontFamily: sans,
        fontWeight: 800,
        textTransform: "uppercase",
        padding: `${12 * unit}px ${26 * unit}px`,
        borderRadius: 14 * unit,
        display: "flex",
        alignItems: "center",
        textAlign: "center",
        opacity: p,
        transform: `translateY(${interpolate(p, [0, 1], [40, 0])}px) scale(${interpolate(p, [0, 1], [0.8, 1])})`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
