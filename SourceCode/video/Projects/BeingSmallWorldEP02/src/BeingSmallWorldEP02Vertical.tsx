import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep02VerticalFilmEngine } from "./Ep02VerticalFilmEngine";

export const BeingSmallWorldEP02Vertical: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world-ep02/audio/master-mix-ep02.wav")} />
      <Ep02VerticalFilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
