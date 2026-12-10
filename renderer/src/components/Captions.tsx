import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { voiceStartFrame, type CaptionWord, type RenderScene } from "../schema";

/** Spoken pace used when there is no narration clip to time against. */
const WORDS_PER_SEC = 2.5;
const MAX_WORDS_PER_LINE = 3;

/**
 * Timed words for one scene, in seconds from the scene start. In order of preference: words heard in
 * the scene's own clip, the user's own recording (global timings), or the scene's voiceover text spread
 * evenly across its narration clip (or an estimate when there is no audio).
 */
export function sceneCaptionWords(
  scene: RenderScene,
  index: number,
  sceneStartSec: number,
  narrationWords: CaptionWord[] | undefined,
  fps: number,
): CaptionWord[] {
  if (scene.captionWords?.length) return scene.captionWords;
  if (scene.clip?.keepAudio) return [];
  if (narrationWords) {
    const end = sceneStartSec + scene.durationSec;
    return narrationWords
      .filter((w) => w.start >= sceneStartSec && w.start < end)
      .map((w) => ({ text: w.text, start: w.start - sceneStartSec, end: w.end - sceneStartSec }));
  }
  const words = scene.voiceover.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const spoken = scene.voiceoverDurationSec ?? words.length / WORDS_PER_SEC;
  // Leave a little tail silence out of the per-word timing.
  const per = Math.max(0.15, (spoken - 0.2) / words.length);
  const offset = voiceStartFrame(index) / fps;
  return words.map((text, i) => ({ text, start: offset + i * per, end: offset + (i + 1) * per }));
}

/** Short caption lines, breaking early after punctuation or a pause. */
function lines(words: CaptionWord[]): { start: number; count: number }[] {
  const out: { start: number; count: number }[] = [];
  let start = 0;
  words.forEach((w, i) => {
    const count = i - start + 1;
    const pause = i < words.length - 1 && words[i + 1].start - w.end > 0.6;
    if (count >= MAX_WORDS_PER_LINE || /[.,!?;:–—]$/.test(w.text) || pause || i === words.length - 1) {
      out.push({ start, count });
      start = i + 1;
    }
  });
  return out;
}

/** Word-by-word "Reels style" captions, highlighting the word being spoken. */
export const Captions: React.FC<{
  words: CaptionWord[];
  fontFamily: string;
  fontSize: number;
  color: string;
  highlight: string;
  /** Anchor from the top, or from the bottom (the line grows upwards). */
  top?: string;
  bottom?: string;
}> = ({ words, fontFamily, fontSize, color, highlight, top, bottom }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!words.length) return null;
  const t = frame / fps;
  if (t < words[0].start - 0.05 || t > words[words.length - 1].end + 0.5) return null;

  // The word being spoken, or the last one already said during a pause.
  let active = 0;
  for (let i = 0; i < words.length; i++) if (words[i].start <= t) active = i;
  const line = lines(words).find((l) => active >= l.start && active < l.start + l.count)!;
  // Hide the line during long silences.
  if (t > words[line.start + line.count - 1].end + 0.8) return null;

  return (
    <div
      style={{
        position: "absolute",
        top,
        bottom,
        left: "6%",
        right: "6%",
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: `0 ${fontSize * 0.28}px`,
        fontFamily,
        fontSize,
        fontWeight: 800,
        lineHeight: 1.15,
        textTransform: "uppercase",
        textAlign: "center",
      }}
    >
      {words.slice(line.start, line.start + line.count).map((w, i) => {
        const wordIndex = line.start + i;
        const isActive = wordIndex === active;
        const pop = spring({ frame: frame - Math.round(w.start * fps), fps, config: { damping: 12, stiffness: 220 } });
        return (
          <span
            key={wordIndex}
            style={{
              color: isActive ? highlight : color,
              opacity: wordIndex <= active ? 1 : 0.55,
              transform: `scale(${isActive ? 0.85 + 0.2 * pop : 1})`,
              display: "inline-block",
              WebkitTextStroke: `${fontSize * 0.06}px rgba(0,0,0,0.85)`,
              paintOrder: "stroke fill",
              textShadow: "0 6px 18px rgba(0,0,0,0.55)",
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};
