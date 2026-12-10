import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadCormorant } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { TRANSITION_FRAMES, type Brand, type MediaRef, type RenderScene, type VideoProps } from "../../schema";
import { Timeline, captionBand } from "../../components/Timeline";
import { MediaItem } from "../../components/MediaItem";
import { useUnit } from "../../components/Text";

const { fontFamily: SERIF } = loadCormorant("normal", { weights: ["400", "500"], subsets: ["latin"] });
loadCormorant("italic", { weights: ["400"], subsets: ["latin"] });
const { fontFamily: SANS } = loadInter("normal", { weights: ["300", "400", "600"], subsets: ["latin"] });
const serif = `${SERIF}, Georgia, serif`;
const sans = `${SANS}, sans-serif`;

const ease = Easing.bezier(0.22, 1, 0.36, 1);
/** Slow, eased 0 -> 1 progress used for every reveal in this template. */
const useReveal = (delay: number, length = 28) => {
  const frame = useCurrentFrame();
  return interpolate(frame - delay, [0, length], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
};

/**
 * "Atelier": quiet editorial luxury. Framed photography with a wipe reveal, thin serif headlines,
 * hairline rules, chapter numerals and generous negative space. Slow dissolves between scenes.
 */
export const Atelier: React.FC<VideoProps> = ({ scenes, brand, project, musicUrl, captions, narration }) => (
  <Timeline
    scenes={scenes}
    musicUrl={musicUrl}
    captions={captions}
    narration={narration}
    captionHighlight={brand.accentColor}
    background={brand.primaryColor}
    renderScene={(scene, i, _words, captioned) => (
      <AtelierScene scene={scene} index={i} total={scenes.length} brand={brand} project={project} isLast={i === scenes.length - 1} captioned={captioned} />
    )}
  />
);

const Photo: React.FC<{ media: MediaRef[]; fallback: string; wipe: boolean }> = ({ media, fallback, wipe }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const reveal = useReveal(2, 30);
  if (!media.length) return <AbsoluteFill style={{ background: `linear-gradient(160deg, ${fallback}, #000)` }} />;
  const per = durationInFrames / media.length;
  const index = Math.min(media.length - 1, Math.floor(frame / per));
  const local = frame - index * per;
  const fade = index === 0 ? 1 : interpolate(local, [0, 18], [0, 1], { extrapolateRight: "clamp" });
  const scale = interpolate(local / per, [0, 1], [1.0, 1.06]);
  const item = media[index];
  const style: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale})` };
  return (
    <AbsoluteFill style={{ clipPath: wipe ? `inset(${(1 - reveal) * 100}% 0 0 0)` : undefined, opacity: fade, backgroundColor: fallback }}>
      <MediaItem item={item} style={style} />
    </AbsoluteFill>
  );
};

const AtelierScene: React.FC<{
  scene: RenderScene;
  index: number;
  total: number;
  brand: Brand;
  project: VideoProps["project"];
  isLast: boolean;
  captioned: boolean;
}> = ({ scene, index, total, brand, project, isLast, captioned }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width, height } = useVideoConfig();
  const unit = useUnit();
  const portrait = height > width;
  const landscape = width > height;

  const fadeIn = index === 0 ? 1 : interpolate(frame, [0, TRANSITION_FRAMES], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = isLast ? interpolate(frame, [durationInFrames - 20, durationInFrames], [1, 0], { extrapolateLeft: "clamp" }) : 1;
  const opacity = fadeIn * fadeOut;
  const base: React.CSSProperties = { opacity, color: brand.textColor, backgroundColor: brand.primaryColor };

  if (scene.type === "hook") {
    return (
      <AbsoluteFill style={base}>
        <Photo media={scene.media} fallback={brand.primaryColor} wipe={false} />
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.7) 100%)" }} />
        <Letterbox unit={unit} color={brand.primaryColor} />
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", textAlign: "center", padding: 90 * unit, gap: 28 * unit }}>
          <Label text={project.name} unit={unit} color={brand.accentColor} delay={6} />
          <Headline text={scene.headline} unit={unit} size={portrait ? 104 : 92} delay={14} />
          {scene.subline ? <Body text={scene.subline} unit={unit} delay={26} /> : null}
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }

  if (scene.type === "cta") {
    return (
      <AbsoluteFill style={{ ...base, justifyContent: "center", alignItems: "center", textAlign: "center", padding: 90 * unit, gap: 30 * unit }}>
        <Rule unit={unit} color={brand.accentColor} delay={0} />
        <Headline text={scene.headline} unit={unit} size={portrait ? 92 : 80} delay={6} />
        {scene.subline ? <Body text={scene.subline} unit={unit} delay={16} /> : null}
        <Reveal delay={20} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 * unit, marginTop: 16 * unit }}>
          {project.contactPhone ? (
            <div style={{ fontFamily: sans, fontWeight: 400, fontSize: 40 * unit, letterSpacing: 4 * unit, border: `1px solid ${brand.accentColor}`, padding: `${18 * unit}px ${40 * unit}px` }}>
              {project.contactPhone}
            </div>
          ) : null}
          {project.website ? <div style={{ fontFamily: sans, fontSize: 28 * unit, letterSpacing: 6 * unit, textTransform: "uppercase", opacity: 0.8 }}>{project.website}</div> : null}
          {project.reraNumber ? <div style={{ fontFamily: sans, fontSize: 20 * unit, opacity: 0.55, marginTop: 10 * unit }}>RERA {project.reraNumber}</div> : null}
        </Reveal>
        <Rule unit={unit} color={brand.accentColor} delay={10} />
      </AbsoluteFill>
    );
  }

  // Content scenes: framed photo + text panel.
  const inset = 56 * unit;
  // With burned-in captions the bottom band stays clear: shorter photo, text box ends above it.
  const bottom = captioned ? captionBand(portrait) * unit : inset;
  const photoBox: React.CSSProperties = landscape
    ? { left: inset, top: inset, bottom, width: "56%" }
    : { left: inset, right: inset, top: (portrait ? 150 : 56) * unit, height: portrait ? (captioned ? "48%" : "58%") : captioned ? "36%" : "52%" };
  const textBox: React.CSSProperties = landscape
    ? { left: `calc(56% + ${inset * 2}px)`, right: inset, top: inset, bottom, justifyContent: "center" }
    : { left: inset, right: inset, top: `calc(${photoBox.height} + ${(portrait ? 190 : 90) * unit}px)`, bottom, justifyContent: "flex-start" };

  return (
    <AbsoluteFill style={base}>
      <div style={{ position: "absolute", overflow: "hidden", ...photoBox }}>
        <Photo media={scene.media} fallback={brand.primaryColor} wipe />
      </div>
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", gap: 22 * unit, ...textBox }}>
        <Label text={`${String(index + 1).padStart(2, "0")}  —  ${String(total).padStart(2, "0")}`} unit={unit} color={brand.accentColor} delay={8} />
        <Headline text={scene.headline} unit={unit} size={portrait ? 92 : 68} delay={12} align="left" />
        {scene.subline ? <Body text={scene.subline} unit={unit} delay={22} align="left" /> : null}
        {scene.bullets?.length ? (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 8 * unit }}>
            {scene.bullets.map((b, i) => (
              <Reveal key={b + i} delay={24 + i * 6} style={{ fontFamily: sans, fontWeight: 400, fontSize: (portrait ? 30 : 26) * unit, letterSpacing: 4 * unit, textTransform: "uppercase", padding: `${14 * unit}px 0`, borderTop: `1px solid ${brand.accentColor}66` }}>
                {b}
              </Reveal>
            ))}
          </div>
        ) : null}
        {scene.type === "trust" && project.reraNumber ? <Body text={`RERA ${project.reraNumber}`} unit={unit} delay={34} align="left" /> : null}
      </div>
    </AbsoluteFill>
  );
};

const Letterbox: React.FC<{ unit: number; color: string }> = ({ unit, color }) => {
  const p = useReveal(0, 24);
  const h = 110 * unit * p;
  return (
    <>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: h, background: color }} />
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: h, background: color }} />
    </>
  );
};

const Reveal: React.FC<{ delay: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ delay, style, children }) => {
  const p = useReveal(delay);
  return <div style={{ opacity: p, transform: `translateY(${(1 - p) * 18}px)`, ...style }}>{children}</div>;
};

const Headline: React.FC<{ text: string; unit: number; size: number; delay: number; align?: "left" | "center" }> = ({ text, unit, size, delay, align = "center" }) => {
  const p = useReveal(delay, 36);
  return (
    <div
      style={{
        fontFamily: serif,
        fontWeight: 400,
        fontSize: size * unit,
        lineHeight: 1.05,
        letterSpacing: `${interpolate(p, [0, 1], [0.12, 0.005])}em`,
        textAlign: align,
        opacity: p,
      }}
    >
      {text}
    </div>
  );
};

const Body: React.FC<{ text: string; unit: number; delay: number; align?: "left" | "center" }> = ({ text, unit, delay, align = "center" }) => (
  <Reveal delay={delay} style={{ fontFamily: sans, fontWeight: 300, fontSize: 30 * unit, lineHeight: 1.45, opacity: 0.85, textAlign: align }}>
    {text}
  </Reveal>
);

const Label: React.FC<{ text: string; unit: number; color: string; delay: number }> = ({ text, unit, color, delay }) => (
  <Reveal delay={delay} style={{ fontFamily: sans, fontWeight: 600, fontSize: 22 * unit, letterSpacing: 8 * unit, textTransform: "uppercase", color, whiteSpace: "pre" }}>
    {text}
  </Reveal>
);

const Rule: React.FC<{ unit: number; color: string; delay: number }> = ({ unit, color, delay }) => {
  const p = useReveal(delay, 30);
  return <div style={{ width: 220 * unit * p, height: 1, background: color }} />;
};
