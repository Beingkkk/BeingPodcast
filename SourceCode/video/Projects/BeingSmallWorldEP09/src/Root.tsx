import React from "react";
import { Composition } from "remotion";
import { EP09_FPS, EP09_TOTAL_FRAMES } from "./audio-cues";
import { BeingSmallWorldEP09Vertical } from "./BeingSmallWorldEP09Vertical";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BeingSmallWorldEP09Vertical"
        component={BeingSmallWorldEP09Vertical}
        durationInFrames={EP09_TOTAL_FRAMES}
        fps={EP09_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
