import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../../shared/remotion/small-world";
import { V8FilmEngine } from "./V8FilmEngine";

/**
 * Being 的世界（podcast.being.net.ai）V8 · 印象派油画总序（91.0s / 2730 frames @ 30fps）
 * 四乐章结构：边界松动（星璇融厚涂油画）→ 光影长河（7 幅活态印象派油画）→ 暗房画廊（真 2.8K 新官网）→ 笔触光环 × 破壁顶叶真猫 → TIASAILE 紫金徽章
 */
export const BeingSmallWorldV8: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Audio src={staticFile("being-small-world/v8-oil/audio/master-mix-v8.wav")} />
      <V8FilmEngine frame={frame} />
    </AbsoluteFill>
  );
};
