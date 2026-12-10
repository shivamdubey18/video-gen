import React from "react";
import type { CalculateMetadataFunction } from "remotion";
import { FPS, RATIOS, totalDurationInFrames, type VideoProps } from "../../schema";
import { Scene } from "../../scenes/Scene";
import { LogoBug } from "../../components/LogoBug";
import { Timeline } from "../../components/Timeline";

/**
 * "Signature" template: elegant serif typography, slow Ken Burns, gold accent.
 * Scenes overlap by TRANSITION_FRAMES for a crossfade.
 */
export const Signature: React.FC<VideoProps> = ({ scenes, brand, project, musicUrl, captions, narration }) => (
  <Timeline
    scenes={scenes}
    musicUrl={musicUrl}
    captions={captions}
    narration={narration}
    captionHighlight={brand.accentColor}
    background={brand.primaryColor}
    renderScene={(scene, i, _words, captioned) => (
      <Scene scene={scene} index={i} brand={brand} project={project} isFirst={i === 0} isLast={i === scenes.length - 1} captioned={captioned} />
    )}
    overlay={<LogoBug logoUrl={brand.logoUrl} name={project.name} color={brand.accentColor} />}
  />
);

/** Duration and size from the props; shared by every template. */
export const calculateMetadata: CalculateMetadataFunction<VideoProps> = ({ props }) => {
  const { width, height } = RATIOS[props.ratio];
  return { durationInFrames: totalDurationInFrames(props.scenes), width, height, fps: FPS };
};
/** @deprecated use calculateMetadata */
export const calculateSignatureMetadata = calculateMetadata;
