import React from "react";
import { Composition } from "remotion";
import { EP05_FPS, EP05_TOTAL_FRAMES } from "./audio-cues";
import { BeingSmallWorldEP05Vertical } from "./BeingSmallWorldEP05Vertical";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BeingSmallWorldEP05Vertical"
        component={BeingSmallWorldEP05Vertical}
        durationInFrames={EP05_TOTAL_FRAMES}
        fps={EP05_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
