import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { MediaItem } from "./MediaItem";
import type { MediaRef } from "../schema";

/** Slow pan + zoom on stills; muted footage for clips. Cycles through up to 3 media items. */
export const MediaLayer: React.FC<{ media: MediaRef[]; seed: number; fallbackColor: string }> = ({
  media,
  seed,
  fallbackColor,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  if (media.length === 0) {
    return <AbsoluteFill style={{ background: `radial-gradient(circle at 30% 20%, ${fallbackColor}cc, ${fallbackColor})` }} />;
  }

  const per = durationInFrames / media.length;
  const index = Math.min(media.length - 1, Math.floor(frame / per));
  const item = media[index];
  const local = frame - index * per;
  const progress = local / per;

  const direction = (seed + index) % 4;
  const scale = interpolate(progress, [0, 1], direction % 2 === 0 ? [1.05, 1.18] : [1.18, 1.05]);
  const dx = interpolate(progress, [0, 1], direction < 2 ? [-2, 2] : [2, -2]);
  const dy = interpolate(progress, [0, 1], direction % 3 === 0 ? [1.5, -1.5] : [-1, 1]);
  const fade = media.length > 1 ? interpolate(local, [0, 8], [0, 1], { extrapolateRight: "clamp" }) : 1;

  const style: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    transform: `scale(${scale}) translate(${dx}%, ${dy}%)`,
  };

  return (
    <AbsoluteFill style={{ backgroundColor: fallbackColor, opacity: index === 0 ? 1 : fade }}>
      <MediaItem item={item} style={item.type === "video" ? { ...style, transform: "none" } : style} />
    </AbsoluteFill>
  );
};
