import React from "react";
import { Composition } from "remotion";
import { TEMPLATE_COMPONENTS } from "./templates";
import { FPS, type VideoProps } from "./schema";
import sample from "../sample-props.json";

export const RemotionRoot: React.FC = () => (
  <>
    {Object.entries(TEMPLATE_COMPONENTS).map(([id, t]) => (
      <Composition
        key={id}
        id={id}
        component={t.component}
        fps={FPS}
        width={1080}
        height={1920}
        durationInFrames={FPS * 60}
        defaultProps={sample as VideoProps}
        calculateMetadata={t.calculateMetadata}
      />
    ))}
  </>
);
