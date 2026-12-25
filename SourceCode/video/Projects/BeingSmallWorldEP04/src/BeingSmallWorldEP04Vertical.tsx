import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep04VerticalFilmEngine } from "./Ep04VerticalFilmEngine";

export const BeingSmallWorldEP04Vertical: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world-ep04/audio/master-mix-ep04.wav")} />
      <Ep04VerticalFilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
