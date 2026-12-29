import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep06VerticalFilmEngine } from "./Ep06VerticalFilmEngine";

export const BeingSmallWorldEP06Vertical: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world-ep06/audio/master-mix-ep06.wav")} />
      <Ep06VerticalFilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
