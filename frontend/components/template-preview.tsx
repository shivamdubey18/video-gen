"use client";
import { useMemo, useRef } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { FPS, RATIOS, totalDurationInFrames, type MediaRef, type Ratio, type VideoProps } from "@propreel/renderer/schema";
import { SAMPLE_PROPS } from "@propreel/renderer/sample";
import { TEMPLATE_COMPONENTS } from "@propreel/renderer/templates";

type Props = {
  compositionId: string;
  ratio?: Ratio;
  /** Photos to show instead of the plain sample backgrounds (e.g. from the user's latest project). */
  media?: MediaRef[];
  className?: string;
  /** Play on load and keep looping (hero demos) instead of playing on hover. */
  autoPlay?: boolean;
  /** Frame shown while paused (and returned to after hover). */
  posterFrame?: number;
  /** Project shown in the sample (name, location, contact). */
  project?: Partial<VideoProps["project"]>;
};

/** Sample ad in the given template. Paused on a representative frame; plays while hovered (or loops, with autoPlay). */
export function TemplatePreview({ compositionId, ratio = "9:16", media = [], className, autoPlay = false, posterFrame = 45, project }: Props) {
  const ref = useRef<PlayerRef>(null);
  const template = TEMPLATE_COMPONENTS[compositionId];

  const inputProps = useMemo<VideoProps>(() => {
    let next = 0;
    const take = (n: number) => (media.length ? Array.from({ length: n }, () => media[next++ % media.length]) : []);
    return {
      ...SAMPLE_PROPS,
      project: { ...SAMPLE_PROPS.project, ...project },
      ratio,
      scenes: SAMPLE_PROPS.scenes.map((s) => ({ ...s, media: take(s.type === "amenities" ? 2 : 1) })),
    };
  }, [media, ratio, project]);

  if (!template) return null;
  const { width, height } = RATIOS[ratio];

  return (
    <div
      className={className}
      onMouseEnter={autoPlay ? undefined : () => ref.current?.play()}
      onMouseLeave={
        autoPlay
          ? undefined
          : () => {
              ref.current?.pause();
              ref.current?.seekTo(posterFrame);
            }
      }
    >
      <Player
        ref={ref}
        component={template.component}
        inputProps={inputProps}
        durationInFrames={totalDurationInFrames(inputProps.scenes)}
        compositionWidth={width}
        compositionHeight={height}
        fps={FPS}
        initialFrame={autoPlay ? 0 : posterFrame}
        autoPlay={autoPlay}
        loop
        acknowledgeRemotionLicense
        style={{ width: "100%", aspectRatio: `${width} / ${height}` }}
      />
    </div>
  );
}
