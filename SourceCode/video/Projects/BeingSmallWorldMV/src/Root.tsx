import React from "react";
import { Composition } from "remotion";
import {
  BeingSmallWorldMvEp01,
  EP01_PREVIEW_ACT23_FRAMES,
  EP01_PREVIEW_FRAMES,
  Ep01MvFiveActsStills,
  Ep01MvPreview35s,
  Ep01MvPreviewAct23,
} from "./BeingSmallWorldMvEp01";
import { EP01_MV_FPS, EP01_MV_TOTAL_FRAMES } from "./ep01AudioData";
import { Ep01PaintGenesisFull } from "./Ep01PaintGenesisFull";
import { Ep01PaintGenesisProbe, GENESIS_PROBE_FRAMES } from "./Ep01PaintGenesisProbe";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Ep01PaintGenesisFull"
        component={Ep01PaintGenesisFull}
        durationInFrames={EP01_MV_TOTAL_FRAMES}
        fps={EP01_MV_FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="Ep01PaintGenesisProbe"
        component={Ep01PaintGenesisProbe}
        durationInFrames={GENESIS_PROBE_FRAMES}
        fps={EP01_MV_FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="Ep01MvPreview35s"
        component={Ep01MvPreview35s}
        durationInFrames={EP01_PREVIEW_FRAMES}
        fps={EP01_MV_FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="Ep01MvPreviewAct23"
        component={Ep01MvPreviewAct23}
        durationInFrames={EP01_PREVIEW_ACT23_FRAMES}
        fps={EP01_MV_FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="Ep01MvFiveActsStills"
        component={Ep01MvFiveActsStills}
        durationInFrames={5}
        fps={EP01_MV_FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="BeingSmallWorldMvEp01Full"
        component={BeingSmallWorldMvEp01}
        durationInFrames={EP01_MV_TOTAL_FRAMES}
        fps={EP01_MV_FPS}
        width={1920}
        height={1080}
      />
    </>
  );
};
