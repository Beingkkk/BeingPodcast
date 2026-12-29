import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep08VerticalFilmEngine } from "./Ep08VerticalFilmEngine";

export const BeingSmallWorldEP08Vertical: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world-ep08/audio/master-mix-ep08.wav")} />
      <Ep08VerticalFilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
