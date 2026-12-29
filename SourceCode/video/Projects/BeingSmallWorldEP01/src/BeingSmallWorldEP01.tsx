import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep01FilmEngine } from "./Ep01FilmEngine";

export const BeingSmallWorldEP01: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world-ep01/audio/master-mix-ep01.wav")} />
      <Ep01FilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
