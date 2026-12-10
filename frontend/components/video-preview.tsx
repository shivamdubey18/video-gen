"use client";
import { forwardRef, useMemo } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { FPS, RATIOS, scriptToProps, totalDurationInFrames, type PreviewContext, type Script } from "@propreel/renderer/schema";
import { TEMPLATE_COMPONENTS } from "@propreel/renderer/templates";

type Props = { compositionId: string; script: Script; context: PreviewContext; className?: string };

/** Live in-browser preview using the same template component the server renders. */
export const VideoPreview = forwardRef<PlayerRef, Props>(({ compositionId, script, context, className }, ref) => {
  const template = TEMPLATE_COMPONENTS[compositionId];
  // Narration from the last render may not match edited text, so the preview stays silent.
  const inputProps = useMemo(() => scriptToProps(script, { ...context, voiceovers: {} }), [script, context]);
  const { width, height } = RATIOS[context.ratio];
  const durationInFrames = totalDurationInFrames(inputProps.scenes);

  if (!template) return <div className="p-6 text-sm text-red-600">Unknown template “{compositionId}”.</div>;
  if (!inputProps.scenes.length) return <div className="p-6 text-sm text-slate-500">Add a scene to preview.</div>;

  return (
    <Player
      ref={ref}
      component={template.component}
      inputProps={inputProps}
      durationInFrames={durationInFrames}
      compositionWidth={width}
      compositionHeight={height}
      fps={FPS}
      controls
      acknowledgeRemotionLicense
      style={{ width: "100%", aspectRatio: `${width} / ${height}` }}
      className={className}
    />
  );
});
VideoPreview.displayName = "VideoPreview";
