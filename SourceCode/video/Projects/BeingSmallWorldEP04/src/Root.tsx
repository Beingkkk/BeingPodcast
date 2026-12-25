import React from "react";
import { Composition } from "remotion";
import { EP04_FPS, EP04_TOTAL_FRAMES } from "./audio-cues";
import { BeingSmallWorldEP04Vertical } from "./BeingSmallWorldEP04Vertical";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BeingSmallWorldEP04Vertical"
        component={BeingSmallWorldEP04Vertical}
        durationInFrames={EP04_TOTAL_FRAMES}
        fps={EP04_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
