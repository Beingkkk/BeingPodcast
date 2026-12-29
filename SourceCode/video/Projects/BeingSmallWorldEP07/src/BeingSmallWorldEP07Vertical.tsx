import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep07VerticalFilmEngine } from "./Ep07VerticalFilmEngine";

export const BeingSmallWorldEP07Vertical: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world-ep07/audio/master-mix-ep07.wav")} />
      <Ep07VerticalFilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
