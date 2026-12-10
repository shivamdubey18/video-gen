import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export const useUnit = () => {
  const { width, height } = useVideoConfig();
  return Math.min(width, height) / 1080;
};

export const RevealText: React.FC<{
  children: React.ReactNode;
  delay?: number;
  style?: React.CSSProperties;
}> = ({ children, delay = 0, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  return (
    <div
      style={{
        opacity: p,
        transform: `translateY(${interpolate(p, [0, 1], [30, 0])}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const AccentBar: React.FC<{ color: string; delay?: number }> = ({ color, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const unit = useUnit();
  const p = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  return <div style={{ width: 120 * unit * p, height: 6 * unit, background: color, borderRadius: 3 * unit }} />;
};
