import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep03VerticalFilmEngine } from "./Ep03VerticalFilmEngine";

export const BeingSmallWorldEP03Vertical: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world-ep03/audio/master-mix-ep03.wav")} />
      <Ep03VerticalFilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
