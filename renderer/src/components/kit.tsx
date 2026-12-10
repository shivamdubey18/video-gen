import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { TRANSITION_FRAMES } from "../schema";

/** Spring from 0 to 1 starting at `delay` frames (scene-local). */
export const useEnter = (delay = 0, config: { damping?: number; stiffness?: number } = { damping: 200 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config });
};

/** 0..1 over the crossfade at the start of a scene (always 1 for the first scene). */
export const useSceneIn = (index: number, frames = TRANSITION_FRAMES) => {
  const frame = useCurrentFrame();
  return index === 0 ? 1 : interpolate(frame, [0, frames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
};

/** 1..0 over the last half second of the final scene. */
export const useSceneOut = (isLast: boolean) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return isLast ? interpolate(frame, [durationInFrames - 15, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
};

export const pad2 = (n: number) => String(n).padStart(2, "0");

/** A travel-time fact such as "5 min to Hinjewadi IT Park" or "Baner Metro – 10 mins". */
export type Travel = { time: string; minutes: number; place: string };

export function parseTravel(text: string): Travel | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(minutes?|mins?|hours?|hrs?|km)\b/i);
  if (!m || m.index === undefined) return null;
  const n = parseFloat(m[1]);
  const unit = m[2].toLowerCase();
  const hours = unit.startsWith("h");
  const km = unit === "km";
  const place = (text.slice(0, m.index) + " " + text.slice(m.index + m[0].length))
    .replace(/^[\s\-–—·:|,]*(?:(?:to|from)\s+)?/i, "")
    .replace(/[\s\-–—·:|,]+$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return {
    time: `${m[1]} ${hours ? "hr" : km ? "km" : "min"}`,
    minutes: hours ? n * 60 : km ? n * 2.5 : n,
    place: place || text,
  };
}

/** "3 BHK · 1,650 sq.ft" -> { label: "3 BHK", value: "1,650 sq.ft" }. Without a separator, value is undefined. */
export function parseSpec(text: string): { label: string; value?: string } {
  const m = text.match(/^(.+?)\s+[·|–—-]\s+(.+)$/) ?? text.match(/^(.+?):\s+(.+)$/);
  return m ? { label: m[1].trim(), value: m[2].trim() } : { label: text };
}

/** Prices such as "₹1.85 Cr*", "Rs 95 L", "$450K", "AED 1.2M". */
export const PRICE_RE = /(?:₹|Rs\.?|INR|\$|AED|£|€)\s?\d[\d.,]*\s?(?:Crores?|Cr|Lakhs?|Lacs?|L|K|Mn|M)?\*?/i;

export function splitPrice(text: string): { price?: string; rest: string } {
  const m = text.match(PRICE_RE);
  if (!m) return { rest: text };
  const rest = text.replace(m[0], " ").replace(/\s{2,}/g, " ").replace(/^[\s\-–—:·,]+|[\s\-–—:·,]+$/g, "").trim();
  return { price: m[0].trim(), rest };
}

/** Counts the first number in `text` up from zero as `progress` goes 0..1, keeping its format. */
export function countUp(text: string, progress: number): string {
  const m = text.match(/\d[\d,]*(?:\.(\d+))?/);
  if (!m || m.index === undefined) return text;
  const raw = m[0];
  const target = parseFloat(raw.replace(/,/g, ""));
  if (!Number.isFinite(target)) return text;
  const decimals = m[1]?.length ?? 0;
  const value = target * Math.min(1, Math.max(0, progress));
  let out = value.toFixed(decimals);
  if (raw.includes(",")) {
    const indian = /\d,\d\d,\d{3}/.test(raw);
    out = value.toLocaleString(indian ? "en-IN" : "en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
  return text.slice(0, m.index) + out + text.slice(m.index + raw.length);
}

/** Text that counts up its number with an eased progress between two frames. */
export const CountUp: React.FC<{ text: string; from: number; to: number; style?: React.CSSProperties }> = ({ text, from, to, style }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const eased = 1 - Math.pow(1 - p, 3);
  return <span style={{ fontVariantNumeric: "tabular-nums", ...style }}>{countUp(text, eased)}</span>;
};

/** Relative luminance check for picking ink on top of a brand colour. */
export function isLightColor(hex: string): boolean {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return false;
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45;
}

/** Deterministic PRNG for generated artwork (stable across frames and renders). */
export function seededRandom(seedText: string) {
  let s = [...seedText].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7) || 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
