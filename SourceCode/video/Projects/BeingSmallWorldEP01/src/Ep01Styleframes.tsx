import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { usePodcastFonts } from "../../../shared/remotion/small-world";
import { Ep01FilmEngine } from "./Ep01FilmEngine";

/**
 * 4 张核心风格帧（对应 4 幕审美关键节点，供开工视觉定标与抽帧验收）：
 *  - frame 0 -> f172 (ACT 1 刻度制动 + 刮刀绘出琥珀书桌 + EP.01 铭文主标题)
 *  - frame 1 -> f270 (ACT 2A 暗房「三问留白」暖琥珀油画短笔刷快切)
 *  - frame 2 -> f1128 (ACT 3B 踩鼓点破框全屏书桌活画 + 半月黑胶频谱 + 院线歌词落墨)
 *  - frame 3 -> f1648 (ACT 4 莫奈光环 × TIASAILE 徽章 + 样式 1 通栏大网址烫金扫光)
 */
const STYLEFRAME_MAP = [188, 422, 1302, 1822];

export const Ep01Styleframes: React.FC = () => {
  usePodcastFonts();
  const idx = useCurrentFrame();
  const targetFrame = STYLEFRAME_MAP[idx % STYLEFRAME_MAP.length] ?? 172;
  return (
    <AbsoluteFill style={{ backgroundColor: "#060910" }}>
      <Ep01FilmEngine frame={targetFrame} />
    </AbsoluteFill>
  );
};
