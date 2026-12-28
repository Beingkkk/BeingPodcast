import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep09VerticalFilmEngine } from "./Ep09VerticalFilmEngine";

export const BeingSmallWorldEP09Vertical: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world-ep09/audio/master-mix-ep09.wav")} />
      <Ep09VerticalFilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
