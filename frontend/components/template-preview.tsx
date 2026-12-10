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
};

/** Sample ad in the given template. Paused on a representative frame; plays while hovered. */
export function TemplatePreview({ compositionId, ratio = "9:16", media = [], className }: Props) {
  const ref = useRef<PlayerRef>(null);
  const template = TEMPLATE_COMPONENTS[compositionId];

  const inputProps = useMemo<VideoProps>(() => {
    let next = 0;
    const take = (n: number) => (media.length ? Array.from({ length: n }, () => media[next++ % media.length]) : []);
    return {
      ...SAMPLE_PROPS,
      ratio,
      scenes: SAMPLE_PROPS.scenes.map((s) => ({ ...s, media: take(s.type === "amenities" ? 2 : 1) })),
    };
  }, [media, ratio]);

  if (!template) return null;
  const { width, height } = RATIOS[ratio];

  return (
    <div
      className={className}
      onMouseEnter={() => ref.current?.play()}
      onMouseLeave={() => {
        ref.current?.pause();
        ref.current?.seekTo(45);
      }}
    >
      <Player
        ref={ref}
        component={template.component}
        inputProps={inputProps}
        durationInFrames={totalDurationInFrames(inputProps.scenes)}
        compositionWidth={width}
        compositionHeight={height}
        fps={FPS}
        initialFrame={45}
        loop
        acknowledgeRemotionLicense
        style={{ width: "100%", aspectRatio: `${width} / ${height}` }}
      />
    </div>
  );
}
