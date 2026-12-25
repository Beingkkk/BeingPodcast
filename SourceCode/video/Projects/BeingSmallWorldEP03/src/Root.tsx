import React from "react";
import { Composition } from "remotion";
import { EP03_FPS, EP03_TOTAL_FRAMES } from "./audio-cues";
import { BeingSmallWorldEP03Vertical } from "./BeingSmallWorldEP03Vertical";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BeingSmallWorldEP03Vertical"
        component={BeingSmallWorldEP03Vertical}
        durationInFrames={EP03_TOTAL_FRAMES}
        fps={EP03_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
