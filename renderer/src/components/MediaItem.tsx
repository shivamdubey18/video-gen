import React from "react";
import { Img, OffthreadVideo } from "remotion";
import { FPS, type MediaRef } from "../schema";

/**
 * One photo or video. Videos honour their trim (startSec/endSec) and play their own sound only
 * when keepAudio is set; everything else is muted footage.
 */
export const MediaItem: React.FC<{ item: MediaRef; style: React.CSSProperties }> = ({ item, style }) => {
  if (item.type !== "video") return <Img src={item.url} style={style} />;
  const trimBefore = item.startSec ? Math.round(item.startSec * FPS) : undefined;
  const durationInFrames =
    item.endSec !== undefined ? Math.max(1, Math.round((item.endSec - (item.startSec ?? 0)) * FPS)) : undefined;
  return (
    <OffthreadVideo
      src={item.url}
      trimBefore={trimBefore}
      durationInFrames={durationInFrames}
      muted={!item.keepAudio}
      style={style}
    />
  );
};
