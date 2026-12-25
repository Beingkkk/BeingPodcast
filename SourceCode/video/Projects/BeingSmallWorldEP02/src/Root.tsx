import React from "react";
import { Composition } from "remotion";
import { EP02_FPS, EP02_TOTAL_FRAMES } from "./audio-cues";
import { BeingSmallWorldEP02Vertical } from "./BeingSmallWorldEP02Vertical";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BeingSmallWorldEP02Vertical"
        component={BeingSmallWorldEP02Vertical}
        durationInFrames={EP02_TOTAL_FRAMES}
        fps={EP02_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
