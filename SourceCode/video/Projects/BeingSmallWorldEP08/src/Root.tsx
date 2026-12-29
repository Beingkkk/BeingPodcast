import React from "react";
import { Composition } from "remotion";
import { EP08_FPS, EP08_TOTAL_FRAMES } from "./audio-cues";
import { BeingSmallWorldEP08Vertical } from "./BeingSmallWorldEP08Vertical";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BeingSmallWorldEP08Vertical"
        component={BeingSmallWorldEP08Vertical}
        durationInFrames={EP08_TOTAL_FRAMES}
        fps={EP08_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
