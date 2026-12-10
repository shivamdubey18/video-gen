import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, useVideoConfig } from "remotion";
import { FPS, sceneStartFrames, voiceStartFrame, type CaptionWord, type RenderScene, type VideoProps } from "../schema";
import { Captions, sceneCaptionWords } from "./Captions";
import { useUnit } from "./Text";

/** Music sits lower whenever someone is speaking so the voice stays clear. */
const MUSIC_VOLUME = 0.22;
const MUSIC_UNDER_VOICE = 0.08;
const MUSIC_FADE_IN = 30;
const MUSIC_FADE_OUT = 45;

/** Caption line position from the bottom edge, in 1080-based units. */
const CAPTION_BOTTOM = { portrait: 120, other: 50 };
/** Height templates keep free at the bottom of captioned scenes (caption position + two caption lines). */
export const captionBand = (portrait: boolean) => (portrait ? 120 + 2 * 58 * 1.15 + 40 : 50 + 2 * 46 * 1.15 + 30);

type Props = Pick<VideoProps, "scenes" | "musicUrl" | "captions" | "narration"> & {
  background: string;
  /**
   * Rendered inside each scene's Sequence, so useCurrentFrame() is scene-local. `words` are the
   * scene's timed caption words for templates that draw their own captions; `captioned` is true when
   * the default caption layer shows on this scene, so the template keeps CAPTION_BAND clear at the bottom.
   */
  renderScene: (scene: RenderScene, index: number, words: CaptionWord[], captioned: boolean) => React.ReactNode;
  /** Rendered once above all scenes (logo, progress bars); frame is global. */
  overlay?: React.ReactNode;
  /** Template draws captions itself (via `words`), so skip the default caption layer. */
  ownCaptions?: boolean;
  captionFont?: string;
  captionHighlight?: string;
};

/**
 * Shared timeline for every template: overlapping scene sequences, per-scene AI narration that starts
 * after the crossfade (or the user's own recording across the video), clip sound, captions, and
 * background music ducked under any voice.
 */
export const Timeline: React.FC<Props> = ({
  scenes,
  musicUrl,
  captions,
  narration,
  background,
  renderScene,
  overlay,
  ownCaptions,
  captionFont = "Inter, Helvetica, Arial, sans-serif",
  captionHighlight = "#FFD54A",
}) => {
  const starts = sceneStartFrames(scenes);
  const voiced = !!narration || scenes.some((s) => s.voiceoverUrl || s.clip?.keepAudio);
  const musicVolume = voiced ? MUSIC_UNDER_VOICE : MUSIC_VOLUME;
  const { durationInFrames, width, height } = useVideoConfig();
  const unit = useUnit();
  const portrait = height > width;
  // Fade in, hold, and fade out with the last scene so the track never cuts off mid-phrase.
  const volumeAt = (f: number) =>
    musicVolume *
    interpolate(f, [0, MUSIC_FADE_IN, durationInFrames - MUSIC_FADE_OUT, durationInFrames], [0, 1, 1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  return (
    <AbsoluteFill style={{ backgroundColor: background }}>
      {scenes.map((scene, i) => {
        const words = sceneCaptionWords(scene, i, starts[i] / FPS, narration?.words, FPS);
        // Clips that keep their own speech are always captioned; others when captions are on.
        const showCaptions = !ownCaptions && (captions || !!scene.captionWords?.length) && scene.type !== "cta";
        return (
          <Sequence
            key={scene.id}
            from={starts[i]}
            durationInFrames={Math.round(scene.durationSec * FPS)}
            name={`${i + 1}. ${scene.type}`}
          >
            {renderScene(scene, i, words, showCaptions && words.length > 0)}
            {showCaptions ? (
              <Captions
                words={words}
                fontFamily={captionFont}
                fontSize={(portrait ? 58 : 46) * unit}
                color="#fff"
                highlight={captionHighlight}
                // Bottom band; templates move their own text up out of it (see captionBand).
                bottom={`${(portrait ? CAPTION_BOTTOM.portrait : CAPTION_BOTTOM.other) * unit}px`}
              />
            ) : null}
            {scene.voiceoverUrl ? (
              <Sequence from={voiceStartFrame(i)} layout="none">
                <Audio src={scene.voiceoverUrl} />
              </Sequence>
            ) : null}
          </Sequence>
        );
      })}
      {overlay}
      {narration ? <Audio src={narration.url} /> : null}
      {musicUrl ? <Audio src={musicUrl} volume={volumeAt} loop /> : null}
    </AbsoluteFill>
  );
};
