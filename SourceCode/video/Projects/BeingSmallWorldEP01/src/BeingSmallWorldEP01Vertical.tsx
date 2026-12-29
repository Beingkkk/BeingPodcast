import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep01VerticalFilmEngine } from "./Ep01VerticalFilmEngine";

export const BeingSmallWorldEP01Vertical: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world-ep01/audio/master-mix-ep01.wav")} />
      <Ep01VerticalFilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
