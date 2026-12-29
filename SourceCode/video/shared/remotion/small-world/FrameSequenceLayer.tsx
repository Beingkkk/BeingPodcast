import React from "react";
import { Img, staticFile } from "remotion";

export type FrameSequenceLayerProps = {
  /** 相对于 SourceCode/public/ 的帧目录路径 */
  dir: string;
  /** 该序列总帧数 */
  totalFrames: number;
  /** 帧序列采样帧率（默认 30fps） */
  sourceFps?: number;
  /** 合成帧率（默认 30fps） */
  compFps?: number;
  /** 本段在全局时间轴上的起始帧 */
  startFrame: number;
  /** 当前全局帧 */
  frame: number;
  /** 从序列的第几帧开始播放（0-based，默认 0） */
  startIndex?: number;
  /** 播放速度倍率（默认 1.0） */
  speed?: number;
  /** 是否循环（默认 false，播完定格末帧） */
  loop?: boolean;
  /** 可选：直接指定 0-based 帧索引 */
  explicitIndex?: number;
  /** 是否允许在 startFrame 之前沿 startIndex 向前预卷 */
  allowPreroll?: boolean;
  /** 可选：对非 30fps 序列开启相邻两帧线性微融 */
  smoothBlend?: boolean;
  /** 画面填充方式 */
  objectFit?: "cover" | "contain";
  style?: React.CSSProperties;
};

/**
 * 100% 帧驱动确定性图像序列播放器：
 * 依托 Remotion 原生 <Img> 的帧锁机制，在 Studio 拖动、still 抽帧与单并发成片渲染下
 * 绝对零跳帧、零解码卡顿、零首帧闪黑。
 */
export const FrameSequenceLayer: React.FC<FrameSequenceLayerProps> = ({
  dir,
  totalFrames,
  sourceFps = 30,
  compFps = 30,
  startFrame,
  frame,
  startIndex = 0,
  speed = 1.0,
  loop = false,
  explicitIndex,
  allowPreroll = false,
  smoothBlend = false,
  objectFit = "cover",
  style,
}) => {
  const rawElapsedSec = (frame - startFrame) / compFps;
  const elapsedSec = allowPreroll ? rawElapsedSec : Math.max(0, rawElapsedSec);
  const exactIdx =
    explicitIndex !== undefined
      ? explicitIndex
      : startIndex + elapsedSec * sourceFps * speed;

  const clampIdx = (i: number) =>
    loop
      ? ((i % totalFrames) + totalFrames) % totalFrames
      : Math.max(0, Math.min(totalFrames - 1, i));

  if (smoothBlend) {
    const idxA = clampIdx(Math.floor(exactIdx));
    const idxB = clampIdx(Math.floor(exactIdx) + 1);
    const frac = exactIdx - Math.floor(exactIdx);
    const srcA = staticFile(`${dir}/f${String(idxA + 1).padStart(3, "0")}.jpg`);
    const srcB = staticFile(`${dir}/f${String(idxB + 1).padStart(3, "0")}.jpg`);
    const showB = idxB !== idxA && frac > 0.008;

    return (
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          ...style,
        }}
      >
        <Img
          src={srcA}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit,
            display: "block",
          }}
        />
        {showB && (
          <Img
            src={srcB}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit,
              display: "block",
              opacity: frac,
            }}
          />
        )}
      </div>
    );
  }

  const idx = clampIdx(
    explicitIndex !== undefined ? Math.round(exactIdx) : Math.floor(exactIdx),
  );
  const padded = String(idx + 1).padStart(3, "0");
  const src = staticFile(`${dir}/f${padded}.jpg`);

  return (
    <Img
      src={src}
      style={{
        width: "100%",
        height: "100%",
        objectFit,
        display: "block",
        ...style,
      }}
    />
  );
};
