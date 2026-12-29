import React from "react";
import { Composition } from "remotion";
import { EP01_FPS, EP01_TOTAL_FRAMES } from "./audio-cues";
import { BeingSmallWorldEP01 } from "./BeingSmallWorldEP01";
import { BeingSmallWorldEP01Vertical } from "./BeingSmallWorldEP01Vertical";
import { Ep01Styleframes } from "./Ep01Styleframes";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BeingSmallWorldEP01Vertical"
        component={BeingSmallWorldEP01Vertical}
        durationInFrames={EP01_TOTAL_FRAMES}
        fps={EP01_FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="BeingSmallWorldEP01"
        component={BeingSmallWorldEP01}
        durationInFrames={EP01_TOTAL_FRAMES}
        fps={EP01_FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="BeingSmallWorldEP01Styleframes"
        component={Ep01Styleframes}
        durationInFrames={4}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
