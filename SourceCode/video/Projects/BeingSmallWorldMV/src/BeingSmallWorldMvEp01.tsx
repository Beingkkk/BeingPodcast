import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { clamp01, usePodcastFonts } from "../../../shared/remotion/small-world";
import { DarkroomFolioEngine } from "./DarkroomFolioEngine";
import { useMvEditorialFonts } from "./SvgEditorialArt";
import { EP01_MV_FPS } from "./ep01AudioData";

/** Full 3:40 EP01 MV ("Darkroom Folio") */
export const BeingSmallWorldMvEp01: React.FC = () => {
  usePodcastFonts();
  useMvEditorialFonts();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ backgroundColor: "#08090D" }}>
      <Audio src={staticFile("being-small-world-ep01/mv/theme-song.mp3")} />
      <DarkroomFolioEngine songFrame={frame} />
    </AbsoluteFill>
  );
};

/**
 * 35-second real-audio prototype slice: 2:21.00 -- 2:56.00 (frames 4230..5280)
 * Covers Act IV Bridge ("天还没有全亮" -> "就留一道没关死的门缝" -> "那一点乐观")
 * + ultra-slow 3s optical aperture reshape into Act V Final Chorus ("我能确认的地方很小").
 */
export const EP01_PREVIEW_START_SEC = 141.0;
export const EP01_PREVIEW_DURATION_SEC = 35.0;
export const EP01_PREVIEW_START_FRAME = Math.round(EP01_PREVIEW_START_SEC * EP01_MV_FPS);
export const EP01_PREVIEW_FRAMES = Math.round(EP01_PREVIEW_DURATION_SEC * EP01_MV_FPS);

export const Ep01MvPreview35s: React.FC = () => {
  usePodcastFonts();
  useMvEditorialFonts();
  const localFrame = useCurrentFrame();
  const songFrame = EP01_PREVIEW_START_FRAME + localFrame;

  const edgeFadeIn = clamp01(localFrame / 22);
  const edgeFadeOut = clamp01((EP01_PREVIEW_FRAMES - 1 - localFrame) / 28);
  const previewEdgeOp = Math.min(edgeFadeIn, edgeFadeOut);

  return (
    <AbsoluteFill style={{ backgroundColor: "#08090D" }}>
      <Audio
        src={staticFile("being-small-world-ep01/mv/theme-song.mp3")}
        trimBefore={EP01_PREVIEW_START_FRAME}
        trimAfter={EP01_PREVIEW_START_FRAME + EP01_PREVIEW_FRAMES}
        volume={(f) => {
          const fin = clamp01(f / 20);
          const fout = clamp01((EP01_PREVIEW_FRAMES - 1 - f) / 28);
          return Math.min(fin, fout);
        }}
      />
      <AbsoluteFill style={{ opacity: previewEdgeOp }}>
        <DarkroomFolioEngine songFrame={songFrame} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const EP01_PREVIEW_ACT23_START_SEC = 44.0;
export const EP01_PREVIEW_ACT23_DURATION_SEC = 18.0;
export const EP01_PREVIEW_ACT23_START_FRAME = Math.round(EP01_PREVIEW_ACT23_START_SEC * EP01_MV_FPS);
export const EP01_PREVIEW_ACT23_FRAMES = Math.round(EP01_PREVIEW_ACT23_DURATION_SEC * EP01_MV_FPS);

/** 18-second preview covering Act II (flowing blue tide) -> 2.6s reshape -> Act III (rock-solid warm stone foothold) */
export const Ep01MvPreviewAct23: React.FC = () => {
  usePodcastFonts();
  useMvEditorialFonts();
  const localFrame = useCurrentFrame();
  const songFrame = EP01_PREVIEW_ACT23_START_FRAME + localFrame;

  const edgeFadeIn = clamp01(localFrame / 18);
  const edgeFadeOut = clamp01((EP01_PREVIEW_ACT23_FRAMES - 1 - localFrame) / 22);
  const previewEdgeOp = Math.min(edgeFadeIn, edgeFadeOut);

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B1320" }}>
      <Audio
        src={staticFile("being-small-world-ep01/mv/theme-song.mp3")}
        trimBefore={EP01_PREVIEW_ACT23_START_FRAME}
        trimAfter={EP01_PREVIEW_ACT23_START_FRAME + EP01_PREVIEW_ACT23_FRAMES}
        volume={(f) => {
          const fin = clamp01(f / 18);
          const fout = clamp01((EP01_PREVIEW_ACT23_FRAMES - 1 - f) / 22);
          return Math.min(fin, fout);
        }}
      />
      <AbsoluteFill style={{ opacity: previewEdgeOp }}>
        <DarkroomFolioEngine songFrame={songFrame} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * 5 representative hero frames -- one for each of the 5 quiet architectural movements:
 *   0 -> Act I   (0:05.5)  Opening monograph title + 6% right morning slit
 *   1 -> Act II  (0:16.8)  Verse 1 "刚量好的刻度 / 一抬头又往后退" + left vertical slit
 *   2 -> Act III (0:55.4)  Chorus 1 "我能确认的地方很小 / 只够脚尖稳稳站住" + 1:1 square foothold
 *   3 -> Act IV  (2:37.2)  Bridge "既然雾还没散 / 就留一道没关死的门缝" + tall amber doorway slit
 *   4 -> Act V   (2:50.5)  Final Chorus "我能确认的地方很小" + 22% widescreen gallery band
 */
const FIVE_ACT_HERO_SECONDS = [5.5, 16.8, 55.4, 157.2, 170.5] as const;

export const Ep01MvFiveActsStills: React.FC = () => {
  usePodcastFonts();
  useMvEditorialFonts();
  const idx = useCurrentFrame();
  const targetSec = FIVE_ACT_HERO_SECONDS[idx % FIVE_ACT_HERO_SECONDS.length] ?? 5.5;
  return (
    <AbsoluteFill style={{ backgroundColor: "#08090D" }}>
      <DarkroomFolioEngine songFrame={Math.round(targetSec * EP01_MV_FPS)} />
    </AbsoluteFill>
  );
};
