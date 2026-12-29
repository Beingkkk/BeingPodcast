import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep05VerticalFilmEngine } from "./Ep05VerticalFilmEngine";

export const BeingSmallWorldEP05Vertical: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world-ep05/audio/master-mix-ep05.wav")} />
      <Ep05VerticalFilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
