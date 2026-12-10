import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { Brand, RenderScene, VideoProps } from "../schema";
import { TRANSITION_FRAMES } from "../schema";
import { MediaLayer } from "../components/KenBurns";
import { captionBand } from "../components/Timeline";
import { AccentBar, RevealText, useUnit } from "../components/Text";

type Props = {
  scene: RenderScene;
  index: number;
  brand: Brand;
  project: VideoProps["project"];
  isFirst: boolean;
  isLast: boolean;
  /** Burned-in captions show at the bottom of this scene, so keep that band clear. */
  captioned?: boolean;
};

/** One scene: media background, readability gradient, and a layout chosen by scene type. */
export const Scene: React.FC<Props> = ({ scene, index, brand, project, isFirst, isLast, captioned }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, width, height } = useVideoConfig();
  const unit = useUnit();
  const portrait = height > width;

  const fadeIn = isFirst ? 1 : interpolate(frame, [0, TRANSITION_FRAMES], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = isLast
    ? interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp" })
    : 1;

  const centered = scene.type === "hook" || scene.type === "price" || scene.type === "cta";
  const darkOverlay = scene.type === "cta" || scene.type === "trust" || scene.type === "price";

  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut, fontFamily: brand.fontFamily, color: brand.textColor }}>
      <MediaLayer media={scene.media} seed={index} fallbackColor={brand.primaryColor} />
      <AbsoluteFill
        style={{
          background: darkOverlay
            ? `linear-gradient(180deg, ${brand.primaryColor}99 0%, ${brand.primaryColor}e6 100%)`
            : `linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.05) 40%, ${brand.primaryColor}f0 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          padding: `${(portrait ? 160 : 80) * unit}px ${72 * unit}px ${(captioned ? captionBand(portrait) : portrait ? 220 : 90) * unit}px`,
          justifyContent: centered ? "center" : "flex-end",
          alignItems: centered ? "center" : "flex-start",
          textAlign: centered ? "center" : "left",
          gap: 22 * unit,
        }}
      >
        <SceneBody scene={scene} brand={brand} project={project} unit={unit} centered={centered} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const SceneBody: React.FC<{
  scene: RenderScene;
  brand: Brand;
  project: VideoProps["project"];
  unit: number;
  centered: boolean;
}> = ({ scene, brand, project, unit, centered }) => {
  const eyebrow: Partial<Record<RenderScene["type"], string>> = {
    location: "📍 " + project.location,
    amenities: "Lifestyle",
    configuration: "Residences",
    trust: "Trusted & Approved",
  };

  const headlineSize = scene.type === "hook" || scene.type === "price" ? 92 : 72;

  return (
    <>
      {eyebrow[scene.type] ? (
        <RevealText
          style={{ fontSize: 30 * unit, letterSpacing: 6 * unit, textTransform: "uppercase", color: brand.accentColor }}
        >
          {eyebrow[scene.type]}
        </RevealText>
      ) : null}
      <AccentBar color={brand.accentColor} delay={4} />
      <RevealText
        delay={6}
        style={{
          fontSize: headlineSize * unit,
          lineHeight: 1.08,
          fontWeight: 700,
          maxWidth: centered ? "90%" : "95%",
          textShadow: "0 4px 24px rgba(0,0,0,0.35)",
        }}
      >
        {scene.headline}
      </RevealText>
      {scene.subline ? (
        <RevealText delay={14} style={{ fontSize: 38 * unit, lineHeight: 1.3, opacity: 0.92, maxWidth: "90%" }}>
          {scene.subline}
        </RevealText>
      ) : null}
      {scene.bullets?.length ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14 * unit,
            marginTop: 10 * unit,
            alignItems: centered ? "center" : "flex-start",
          }}
        >
          {scene.bullets.map((b, i) => (
            <RevealText
              key={b + i}
              delay={18 + i * 7}
              style={{
                fontSize: 36 * unit,
                padding: `${12 * unit}px ${24 * unit}px`,
                background: "rgba(255,255,255,0.12)",
                borderLeft: `${6 * unit}px solid ${brand.accentColor}`,
                backdropFilter: "blur(6px)",
              }}
            >
              {b}
            </RevealText>
          ))}
        </div>
      ) : null}
      {scene.type === "trust" && project.reraNumber ? (
        <RevealText delay={20} style={{ fontSize: 30 * unit, marginTop: 12 * unit, opacity: 0.9 }}>
          RERA: {project.reraNumber}
        </RevealText>
      ) : null}
      {scene.type === "cta" ? (
        <RevealText
          delay={18}
          style={{ display: "flex", flexDirection: "column", gap: 12 * unit, alignItems: "center", marginTop: 20 * unit }}
        >
          {project.contactPhone ? (
            <div
              style={{
                fontSize: 48 * unit,
                fontWeight: 700,
                background: brand.accentColor,
                color: brand.primaryColor,
                padding: `${16 * unit}px ${40 * unit}px`,
                borderRadius: 999,
              }}
            >
              📞 {project.contactPhone}
            </div>
          ) : null}
          {project.website ? <div style={{ fontSize: 32 * unit, opacity: 0.9 }}>{project.website}</div> : null}
          {project.reraNumber ? (
            <div style={{ fontSize: 22 * unit, opacity: 0.7, marginTop: 8 * unit }}>RERA: {project.reraNumber}</div>
          ) : null}
        </RevealText>
      ) : null}
    </>
  );
};
