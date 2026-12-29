import React from "react";
import { Composition } from "remotion";
import { EP06_FPS, EP06_TOTAL_FRAMES } from "./audio-cues";
import { BeingSmallWorldEP06Vertical } from "./BeingSmallWorldEP06Vertical";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BeingSmallWorldEP06Vertical"
        component={BeingSmallWorldEP06Vertical}
        durationInFrames={EP06_TOTAL_FRAMES}
        fps={EP06_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
