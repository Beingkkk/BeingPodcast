import React from "react";
import { Composition } from "remotion";
import { EP07_FPS, EP07_TOTAL_FRAMES } from "./audio-cues";
import { BeingSmallWorldEP07Vertical } from "./BeingSmallWorldEP07Vertical";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BeingSmallWorldEP07Vertical"
        component={BeingSmallWorldEP07Vertical}
        durationInFrames={EP07_TOTAL_FRAMES}
        fps={EP07_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
