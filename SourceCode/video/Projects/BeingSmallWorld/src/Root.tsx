import React from "react";
import { Composition } from "remotion";
import { V8_FPS, V8_TOTAL_FRAMES } from "./v8/audio-cues-v8";
import { BeingSmallWorldV8 } from "./v8/BeingSmallWorldV8";
import { V8Styleframes } from "./v8/V8Styleframes";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BeingSmallWorldV8"
        component={BeingSmallWorldV8}
        durationInFrames={V8_TOTAL_FRAMES}
        fps={V8_FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="BeingSmallWorldStyleframesV8"
        component={V8Styleframes}
        durationInFrames={5}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
