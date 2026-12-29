import React from "react";
import { Composition } from "remotion";
import { PureEditionOutro, type PureEditionOutroProps } from "./PureEditionOutro";

export const PureOutroRoot: React.FC = () => {
  return (
    <Composition
      id="PureEditionOutro"
      component={PureEditionOutro}
      durationInFrames={360}
      fps={30}
      width={1920}
      height={1080}
      calculateMetadata={({ props }) => {
        const p = props as PureEditionOutroProps;
        return {
          durationInFrames: p.totalFrames && p.totalFrames > 0 ? p.totalFrames : 360,
        };
      }}
      defaultProps={{
        epNumber: 4,
        epTitle: "前路开阔，管它坎坷",
        badgeX: 870,
        badgeY: 28,
        badgeR: 16,
        voiceStartSec: 2.85,
        voiceDurationSec: 2.55,
        totalFrames: 360,
      }}
    />
  );
};
