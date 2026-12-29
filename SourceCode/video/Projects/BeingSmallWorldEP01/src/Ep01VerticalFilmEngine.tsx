import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import {
  CatBadgeToWreathArc,
  CelestialSpiralLayer,
  DarkroomExhibitTag,
  FONT_EDITORIAL_ITALIC,
  FONT_KAI,
  FONT_MONO,
  FONT_SERIF,
  FONT_SERIF_VF,
  FrameSequenceLayer,
  ImpastoRevealWrapper,
  LinenAtmosphereOverlay,
  MonetWreathBrushReveal,
  MuseumWhisperCaption,
  OpeningOilBrushReveal,
  V8CatToTiasaileHalo,
  V8Wordmark,
  VinylClickOilRipple,
  easeInOut,
  easeOut,
  mix,
  prog,
} from "../../../shared/remotion/small-world";
import {
  EP01_AUDIO_ENERGY,
  EP01_BAND_SPECTRUM,
  EP01_TIMELINE,
  EP01_TOTAL_FRAMES,
  EP01_VOICE_CUES,
  EP01_VOICE_ENERGY,
} from "./audio-cues";
import { DeskBookInkLineEgg } from "./Ep01Components";
import {
  V_CAT_BADGE_PT,
  VerticalClimaxStage,
  VerticalDriftingScaleField,
  VerticalFeatheredOilStage,
  VerticalFootholdClosure,
  VerticalLightsOutLeafEgg,
  VerticalPodcastDoorway,
  VerticalThreeQuestionsBrushReel,
  VerticalTurpentineUnderwash,
  VerticalWordToVinylThread,
} from "./Ep01VerticalComponents";

const SHIFT = 174; // 与 16:9 终版共享 100% 同一条 63.8s / 1914f 音画节拍轴

const V_READING_CLIP = {
  dir: "being-small-world-ep01/clips-v1080/clip01_v_reading",
  totalFrames: 300,
  fps: 30,
} as const;

const V_VINYL_LIGHTSOUT_CLIP = {
  dir: "being-small-world-ep01/clips-v1080/clip02_v_vinyl_lightsout",
  totalFrames: 444,
  fps: 30,
  startFrame: 736, // clip2 f21 -> comp f757 (点击黑胶落针); clip2 f181 -> comp f917 (点击熄灯听画)
} as const;

/** ACT 1 第二句独白极克制底栏字幕（竖屏安全区抬升避开视频号底部栏） */
function getAct1WhisperCaption(frame: number): { text: string; opacity: number } {
  const cue = EP01_VOICE_CUES.find((c) => c.id === "act1_foothold");
  if (!cue) return { text: "", opacity: 0 };
  const s = cue.startFrame - 4;
  const e = cue.endFrame + 14;
  if (frame < s || frame > e) return { text: "", opacity: 0 };
  const fi = easeOut(prog(frame, s, s + 14));
  const fo = 1 - easeInOut(prog(frame, e - 16, e));
  return { text: cue.text, opacity: Math.min(fi, fo) };
}

/**
 * Being 的世界 · EP.01 竖屏视频号预告版（9:16 · 1080×1920 · 63.8s / 1914f @ 30fps）
 * - 100% 复用已定稿的 master-mix-ep01.wav 与全部音画节拍，外部 AIGC 消耗 $0 / 0 点数
 * - 全程严格遵守视频号 9:16 防裁切与右侧点赞栏 / 底部信息栏安全区规范
 * - ACT 2B + 3A 采用方案 A 满屏原生手机暗房实拍（360×640@3x 精确 1080×1920，安全区注入零压字）
 */
export const Ep01VerticalFilmEngine: React.FC<{ frame: number }> = ({ frame }) => {
  const safeIdx = Math.max(0, Math.min(EP01_AUDIO_ENERGY.length - 1, frame));
  const smoothEnergy = EP01_AUDIO_ENERGY[safeIdx] ?? 0.25;
  const smoothVoiceEnergy = EP01_VOICE_ENERGY[safeIdx] ?? 0;
  const bands = EP01_BAND_SPECTRUM[safeIdx] ?? [0.2, 0.2, 0.2, 0.2, 0.2];

  // ============================================================================
  // ACT 1 · 刻度与斜光（f0 -- f234 / 0.00s -- 7.80s）
  // ============================================================================
  const showAct1 = frame <= 234;
  const act1ExitFade = 1 - easeInOut(prog(frame, 214, 232));

  // 顶部缩微手写字标 + No. 01（稳居视频号顶栏安全区之下 y=156）
  const eyebrowOp =
    easeOut(prog(frame, 2, 18)) * (1 - easeInOut(prog(frame, 126, 152)));
  const eyebrowWmReveal = easeOut(prog(frame, 2, 30));

  // 开篇反套路钩子「我偶尔会感到焦虑。」
  const hookExit = 1 - easeInOut(prog(frame, 68, 86));
  const hookLeadIn = easeOut(prog(frame, 12, 28));
  const hookAnxIn = easeOut(prog(frame, 26, 44));
  const hookLeadOp = hookLeadIn * hookExit;
  const hookAnxOp = hookAnxIn * hookExit;
  const hookLeadY = mix(10, 0, hookLeadIn);
  const hookAnxY = mix(8, 0, hookAnxIn);

  // 星璇与油画笔触同步展开
  const spiralTrace = prog(frame, 86, 178);
  const spiralOp = easeOut(prog(frame, 84, 106)) * 0.58 * act1ExitFade;

  // 油画下方黄金暗部书封反差主标题四拍错帧入场
  const titleMetaIn = easeOut(prog(frame, 134, 156));
  const titleFastIn = easeOut(prog(frame, 140, 164));
  const titleMainIn = easeOut(prog(frame, 148, 176));
  const titleSmallIn = easeOut(prog(frame, 158, 184));
  const titleOp = titleMetaIn * act1ExitFade;
  const titleKnifeW = mix(0, 118, easeOut(prog(frame, 162, 188)));

  // ============================================================================
  // ACT 2A · 暗房「三问留白」（f220 -- f350）
  // ============================================================================
  const showQuestions = frame >= 220 && frame <= 350;

  // ============================================================================
  // ACT 2B-入口 · 方案 A 竖屏暗房暖光门缝推门（f338 -- f486）
  // ============================================================================
  const showDoorway = frame >= 338 && frame <= 486;

  // ============================================================================
  // ACT 2B-静读 + ACT 3A · 原生 9:16 手机暗房两段无缝实拍（f448 -- f1172）
  //   - Clip 1（静读）：f448..f754（f452..f480 停在干净首帧待门推开，f480 起随笔刷静读）
  //   - f740..f752（0.40s）：极温润暗房纵向滑推交接至 Clip 2（顶部封面黑胶页）
  //   - Clip 2（黑胶落针 -> 熄灯听画）：startFrame=736 -> f759 点落针 -> f919 点熄灯听画
  // ============================================================================
  const showDarkroom = frame >= 448 && frame <= 998 + SHIFT;
  const darkroomIn = easeInOut(prog(frame, 448, 452));

  const switchOut = 1 - easeInOut(prog(frame, 737, 744)); // f737..f744 阅读页柔和沉暗归零（零重影）
  const switchIn = easeOut(prog(frame, 743, 751));        // f743..f751 顶部封面黑胶页顺金丝浮明亮相
  const showReadingClip = frame >= 448 && frame <= 745;
  const showVinylClip = frame >= 743 && frame <= 998 + SHIFT;
  const readingShiftY = mix(0, -18, 1 - switchOut);
  const readingOp = switchOut;
  const vinylShiftY = mix(14, 0, switchIn);
  const vinylOp = switchIn;

  // 顶部黑胶播歌期间（f774..f916）在安全区下方呈现第一句同步院线歌词（熄灯前 4 帧柔退交棒官网原生歌词）
  const firstLyricIn = easeOut(prog(frame, 774, 792));
  const firstLyricOut = 1 - easeInOut(prog(frame, 904, 916));
  const firstLyricOp = Math.min(firstLyricIn, firstLyricOut);

  // 真 1:1 手机暗房 UI 期间退隐亚麻网格，破框进全屏油画时平滑恢复
  const darkroomLinenMute =
    easeInOut(prog(frame, 446, 460)) * (1 - easeInOut(prog(frame, 974 + SHIFT, 996 + SHIFT)));
  const linenOpacity = 0.038 * (1 - darkroomLinenMute);

  // ============================================================================
  // ACT 3B + ACT 3C · 踩鼓点破框入中上部大画幅活画 → 坐标落定闭环（f1148 -- f1578）
  // ============================================================================
  const showAct3Oil = frame >= 974 + SHIFT && frame <= 1404 + SHIFT;
  const breakoutSweep = prog(frame, 974 + SHIFT, 1004 + SHIFT);
  const act3OilExit = 1 - easeInOut(prog(frame, 1384 + SHIFT, 1402 + SHIFT));

  // ============================================================================
  // ACT 4 · 固定品牌终章（9:16 纵向大留白版 · 100% 沿用 V8.4 莫奈光环 × 顶叶真猫 × 通栏网址）
  // 统一收束进 168px 双侧安全护栏（x = 168..912），19.5:9 / 20:9 满屏手机下四周皆有从容呼吸感
  // ============================================================================
  const showAct4 = frame >= 1382 + SHIFT;
  const act4BgReveal = easeInOut(prog(frame, 1382 + SHIFT, 1400 + SHIFT));
  const haloScale = 0.78;
  const ringCx = 540;
  const ringCy = 635;
  const ringR = Math.round(334 * haloScale); // 261px，亮瓣外沿稳落 x ≈ 200..880
  const haloImgW = Math.round(1920 * haloScale); // 1498
  const haloImgH = Math.round(1080 * haloScale); // 842
  const haloImgLeft = Math.round(ringCx - haloImgW / 2); // -209
  const haloImgTop = Math.round(ringCy - 528.1 * haloScale); // 223

  const wreathGlowIn = easeOut(
    prog(frame, EP01_TIMELINE.wreathStartFrame + 6, EP01_TIMELINE.wreathEndFrame + 4),
  );
  const act4HaloGlowOp = (0.15 + Math.min(0.08, smoothEnergy * 0.12)) * wreathGlowIn;

  // 品牌落款精准承接 catMorphFrame 变身完成
  const lockupBase = EP01_TIMELINE.catMorphFrame + 32;
  const lockupWordmarkReveal = prog(frame, lockupBase, lockupBase + 54);
  const lockupWordmarkOp = easeOut(prog(frame, lockupBase - 2, lockupBase + 16));
  const lockupSubOp = easeOut(prog(frame, lockupBase + 28, lockupBase + 58));
  const lockupSubY = mix(10, 0, lockupSubOp);
  const lockupUrlOp = easeOut(prog(frame, lockupBase + 44, lockupBase + 76));
  const lockupUrlY = mix(10, 0, lockupUrlOp);
  const lockupUrlRuleW = mix(0, 42, lockupUrlOp);
  const lockupBeingOp = easeOut(prog(frame, lockupBase + 62, lockupBase + 92));

  // 终末画廊留灯（话音落净 outroEndFrame 后，烫金暖光仅沿网址笔画内部轻拂掠过）
  const sheenStart = EP01_TIMELINE.outroEndFrame + 6;
  const closingSheenT = prog(frame, sheenStart, sheenStart + 62);
  const closingSheenEnv =
    closingSheenT > 0.002 && closingSheenT < 0.998 ? Math.sin(closingSheenT * Math.PI) : 0;
  const closingSheenPos = mix(-32, 132, easeInOut(closingSheenT));

  const endFadeOut = easeInOut(prog(frame, EP01_TOTAL_FRAMES - 24, EP01_TOTAL_FRAMES));
  const whisperCap = getAct1WhisperCaption(frame);

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910", overflow: "hidden" }}>
      {/* ==================== ACT 1 · 游移刻度 × 焦虑钩子 × 刮刀绘出琥珀书桌 + 书封主标题 ==================== */}
      {showAct1 && (
        <AbsoluteFill style={{ backgroundColor: "#090D16", overflow: "hidden" }}>
          {/* 1) 三层刮刀油画笔触精准凝聚在中上部书桌活画画卷内逐笔点燃（绝不溢到下方主标题暗部） */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 185,
              width: 1080,
              height: 840,
              overflow: "hidden",
            }}
          >
            <OpeningOilBrushReveal
              frame={frame}
              startFrame={EP01_TIMELINE.brushStart}
              endFrame={EP01_TIMELINE.brushEnd}
              showOrbitSpark={false}
              canvasWidth={1080}
              canvasHeight={840}
              idPrefix="ep01v-open-oil"
              underwashLayer={
                <div style={{ position: "absolute", left: 0, top: -185, width: 1080, height: 1920 }}>
                  <VerticalTurpentineUnderwash
                    frame={frame}
                    brushStart={EP01_TIMELINE.brushStart}
                    brushEnd={EP01_TIMELINE.brushEnd}
                  />
                </div>
              }
            >
              <VerticalFeatheredOilStage
                frame={frame}
                startFrame={0}
                topOverride={0}
                overlayInsideOil={
                  /* 彩蛋 1：直接嵌套在 exp01 1920x1080 原图同坐标系中，0.00px 精准咬合摊开纸页透视！ */
                  <DeskBookInkLineEgg
                    frame={frame}
                    startFrame={158}
                    writeEndFrame={186}
                    fadeStartFrame={202}
                    fadeEndFrame={222}
                  />
                }
              />
            </OpeningOilBrushReveal>
            {/* 确保笔触展开全过程上下边缘始终柔滑融入深普鲁士暗布 */}
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                height: 155,
                background:
                  "linear-gradient(to bottom, #090D16 0%, rgba(9, 13, 22, 0.72) 38%, rgba(9, 13, 22, 0) 100%)",
                pointerEvents: "none",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                height: 195,
                background:
                  "linear-gradient(to top, #090D16 0%, rgba(9, 13, 22, 0.88) 38%, rgba(9, 13, 22, 0.36) 72%, rgba(9, 13, 22, 0) 100%)",
                pointerEvents: "none",
              }}
            />
          </div>

          {/* 2) 极轻香槟金星璇（随油画起笔在中上部星轨舒展） */}
          <CelestialSpiralLayer
            frame={frame}
            traceProgress={spiralTrace}
            opacity={spiralOp}
            cx={600}
            cy={585}
            scale={0.64}
          />

          {/* 3) 游移刻度场：f0..f86 向后漂移，f86 制动收束成斜阳参考光轨直指书页 */}
          <VerticalDriftingScaleField
            frame={frame}
            brakeFrame={EP01_TIMELINE.brushStart}
            exitFrame={216}
          />

          {/* 4) 顶部缩微官网手写字标 + No. 01（稳居视频号顶栏安全区之下 y=176） */}
          {eyebrowOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                top: 176,
                left: 168,
                right: 168,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 14,
                opacity: eyebrowOp * 0.84,
                pointerEvents: "none",
              }}
            >
              <V8Wordmark
                width={132}
                idPrefix="ep01v-openwm"
                opacity={0.94}
                revealProgress={eyebrowWmReveal}
              />
              <div style={{ width: 1, height: 15, marginTop: 4, background: "rgba(226, 198, 148, 0.36)" }} />
              <span
                style={{
                  fontFamily: FONT_EDITORIAL_ITALIC,
                  fontStyle: "italic",
                  fontSize: 18,
                  letterSpacing: "0.14em",
                  color: "rgba(232, 202, 148, 0.88)",
                  marginTop: 4,
                }}
              >
                No. 01
              </span>
            </div>
          )}

          {/* 5) 开篇反套路钩子独白「我偶尔会感到焦虑。」（双侧 168px 安全栏居中黄金视觉区 y=860） */}
          {hookLeadOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 168,
                right: 168,
                top: 860,
                display: "flex",
                justifyContent: "center",
                alignItems: "baseline",
                transform: "translate3d(0, -50%, 0)",
                pointerEvents: "none",
                whiteSpace: "nowrap",
              }}
            >
              <span
                style={{
                  fontFamily: FONT_KAI,
                  fontSize: 46,
                  fontWeight: 400,
                  letterSpacing: `${mix(0.20, 0.16, hookLeadIn).toFixed(3)}em`,
                  color: "rgba(246, 238, 224, 0.95)",
                  textShadow: "0 6px 32px rgba(4, 6, 12, 0.95)",
                  opacity: hookLeadOp,
                  transform: `translate3d(0, ${hookLeadY.toFixed(2)}px, 0)`,
                  display: "inline-block",
                }}
              >
                我偶尔会感到
              </span>
              <span
                style={{
                  fontFamily: FONT_KAI,
                  fontSize: 46,
                  fontWeight: 400,
                  letterSpacing: "0.16em",
                  color: "rgba(190, 212, 228, 0.94)",
                  textShadow: "0 0 26px rgba(132, 172, 202, 0.32), 0 6px 32px rgba(4, 6, 12, 0.95)",
                  opacity: hookAnxOp,
                  transform: `translate3d(0, ${hookAnxY.toFixed(2)}px, 0)`,
                  display: "inline-block",
                }}
              >
                焦虑
              </span>
              <span
                style={{
                  fontFamily: FONT_KAI,
                  fontSize: 44,
                  color: "rgba(232, 196, 136, 0.86)",
                  marginLeft: 2,
                  opacity: hookAnxOp,
                  transform: `translate3d(0, ${hookAnxY.toFixed(2)}px, 0)`,
                  display: "inline-block",
                }}
              >
                。
              </span>
            </div>
          )}

          {/* 6) 油画下方黄金深暗部无框书封反差主标题（严格对齐双侧 168px 安全栏 x=168..912） */}
          {titleOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 168,
                right: 168,
                top: 1085,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                opacity: act1ExitFade,
                pointerEvents: "none",
              }}
            >
              {/* 复古书封刊号眉标 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 20,
                  opacity: titleMetaIn,
                  transform: `translate3d(0, ${mix(8, 0, titleMetaIn).toFixed(2)}px, 0)`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_EDITORIAL_ITALIC,
                    fontStyle: "italic",
                    fontSize: 24,
                    letterSpacing: "0.06em",
                    color: "#E6BE7C",
                    textShadow: "0 2px 16px rgba(4, 6, 12, 0.9)",
                  }}
                >
                  No. 01
                </span>
                <div style={{ width: 24, height: 1, background: "rgba(226, 190, 132, 0.50)" }} />
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 12.5,
                    letterSpacing: "0.22em",
                    color: "rgba(228, 208, 176, 0.76)",
                  }}
                >
                  2026.11.26 · SMALL FOOTHOLD
                </span>
              </div>

              {/* 上行：收轻的「AI 很快，」 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 9,
                  marginBottom: 14,
                  paddingLeft: 2,
                  opacity: titleFastIn,
                  transform: `translate3d(0, ${mix(10, 0, titleFastIn).toFixed(2)}px, 0)`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_EDITORIAL_ITALIC,
                    fontStyle: "italic",
                    fontSize: 33,
                    letterSpacing: "0.08em",
                    color: "rgba(214, 224, 234, 0.86)",
                    textShadow: "0 3px 18px rgba(4, 6, 12, 0.9)",
                  }}
                >
                  AI
                </span>
                <span
                  style={{
                    fontFamily: FONT_SERIF_VF,
                    fontWeight: 250,
                    fontSize: 30,
                    letterSpacing: "0.18em",
                    color: "rgba(224, 230, 238, 0.82)",
                    textShadow: "0 3px 18px rgba(4, 6, 12, 0.9)",
                  }}
                >
                  很快，
                </span>
              </div>

              {/* 主句：霞鹜文楷人文手写体沉稳定锚（稳收 744px 安全栏内，左右皆留呼吸） */}
              <div
                style={{
                  opacity: titleMainIn,
                  transform: `translate3d(0, ${mix(12, 0, titleMainIn).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 54,
                    fontWeight: 400,
                    lineHeight: 1.24,
                    letterSpacing: "0.07em",
                    backgroundImage:
                      "linear-gradient(108deg, #FCF7EC 0%, #F5E8CF 56%, #E3C187 100%)",
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                    WebkitTextFillColor: "transparent",
                    filter: "drop-shadow(0 5px 24px rgba(4, 6, 12, 0.94))",
                    display: "inline-block",
                  }}
                >
                  我所能确认的落脚点
                </span>
              </div>

              {/* 落点题眼：「很小」暖琥珀金 + 渐隐刮刀细线 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  marginTop: 14,
                  paddingLeft: 2,
                  opacity: titleSmallIn,
                  transform: `translate3d(0, ${mix(8, 0, titleSmallIn).toFixed(2)}px, 0)`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 42,
                    fontWeight: 400,
                    letterSpacing: "0.18em",
                    color: "#F3C67C",
                    textShadow:
                      "0 0 24px rgba(232, 174, 88, 0.36), 0 4px 22px rgba(4, 6, 12, 0.94)",
                  }}
                >
                  很小
                </span>
                <div
                  style={{
                    width: Number(titleKnifeW.toFixed(2)),
                    height: 2,
                    marginTop: 4,
                    background:
                      "linear-gradient(90deg, rgba(238, 186, 104, 0.88) 0%, rgba(114, 158, 182, 0.54) 64%, rgba(114, 158, 182, 0) 100%)",
                  }}
                />
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2A · 竖屏暗房「三问留白」 ==================== */}
      {showQuestions && (
        <VerticalThreeQuestionsBrushReel frame={frame} startFrame={220} endFrame={348} />
      )}

      {/* ==================== ACT 2B-静读 + ACT 3A · 满屏原生 9:16 手机暗房实拍 ==================== */}
      {showDarkroom && (
        <AbsoluteFill
          style={{
            backgroundColor: "#0B0A0C",
            opacity: darkroomIn,
            overflow: "hidden",
          }}
        >
          {/* A) 手机阅读页 S04 琥珀笔刷静读（f452..f480 停在干净首帧待推门显影，f480 起随原声扫亮） */}
          {showReadingClip && (
            <AbsoluteFill
              style={{
                opacity: readingOp,
                transform: `translate3d(0, ${readingShiftY.toFixed(2)}px, 0)`,
              }}
            >
              <FrameSequenceLayer
                dir={V_READING_CLIP.dir}
                totalFrames={V_READING_CLIP.totalFrames}
                sourceFps={30}
                compFps={30}
                startFrame={EP01_TIMELINE.darkroomStart}
                frame={frame}
                speed={1.0}
              />
              {/* 底部视频号安全区柔和暗房收底，温柔压淡最底部被平台栏覆盖的区域 */}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 210,
                  background:
                    "linear-gradient(to top, #080709 0%, rgba(11, 10, 12, 0.82) 55%, rgba(11, 10, 12, 0) 100%)",
                  pointerEvents: "none",
                }}
              />
            </AbsoluteFill>
          )}

          {/* B) 手机顶部封面黑胶落针 -> 点击「熄灯听画」进入纯黑剧场（1:1 零缩放锁稳） */}
          {showVinylClip && (
            <AbsoluteFill
              style={{
                opacity: vinylOp,
                transform: `translate3d(0, ${vinylShiftY.toFixed(2)}px, 0)`,
              }}
            >
              <FrameSequenceLayer
                dir={V_VINYL_LIGHTSOUT_CLIP.dir}
                totalFrames={V_VINYL_LIGHTSOUT_CLIP.totalFrames}
                sourceFps={30}
                compFps={30}
                startFrame={V_VINYL_LIGHTSOUT_CLIP.startFrame}
                frame={frame}
                speed={1.0}
              />

              {/* 顶部播歌第一句清唱（f774..f916）：从简介下方 y=1255 柔和接住暗幕，零压标题与简介且盖净下方控台 */}
              {firstLyricOp > 0.004 && (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: 665,
                    background:
                      "linear-gradient(to top, #0B0A0C 0%, #0B0A0C 82%, rgba(11, 10, 12, 0.96) 92%, rgba(11, 10, 12, 0) 100%)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    paddingBottom: 270,
                    paddingLeft: 168,
                    paddingRight: 168,
                    gap: 12,
                    opacity: firstLyricOp,
                    pointerEvents: "none",
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 12.5,
                      letterSpacing: "0.26em",
                      color: "rgba(232, 200, 146, 0.78)",
                    }}
                  >
                    TRACK 01 · 《乐观那一步》
                  </span>
                  <div
                    style={{
                      fontFamily: FONT_SERIF,
                      fontSize: 34,
                      fontWeight: 400,
                      lineHeight: 1.50,
                      letterSpacing: "0.09em",
                      textAlign: "center",
                      color: "rgba(250, 245, 234, 0.97)",
                      textShadow: "0 4px 24px rgba(4, 6, 12, 0.98)",
                      transform: `translate3d(0, ${mix(10, 0, firstLyricIn).toFixed(2)}px, 0)`,
                    }}
                  >
                    <div>我能确认的地方很小</div>
                    <div>只够脚尖稳稳站住</div>
                  </div>
                </div>
              )}
            </AbsoluteFill>
          )}

          {/* 彩蛋 2（540x960@2x 实测对齐）：从「乐观那一步」琥珀尾端 (665, 773) 轻扬金丝吻上顶部黑胶落针点 (748, 526) */}
          <VerticalWordToVinylThread
            frame={frame}
            launchFrame={734}
            arriveFrame={758}
            fadeEndFrame={770}
            startPt={[665, 773]}
            endPt={[748, 526]}
          />

          {/* 彩蛋：点开黑胶落针瞬间（实测 clip2 f21 -> comp f757），按 540x960@2x 实测封面矩形精确挖空 */}
          <VinylClickOilRipple
            frame={frame}
            clickFrame={759}
            coverRect={{ x: 272, y: 294, w: 439.53, h: 439.53 }}
            vinylStartX={592.37}
            vinylEndX={652.79}
            vinylY={513.77}
            vinylR={202.19}
            maxExpand={64}
            accentRgb="104, 152, 182"
          />

          {/* 彩蛋 3：「熄灯听画」期间顺油画斜阳拂过黑胶暖光外缘飘过暖阳绿叶（0px 遮挡油画中心与歌词） */}
          <VerticalLightsOutLeafEgg frame={frame} startFrame={968} endFrame={1074} />

          {/* 极轻暗房四周光学收晕 */}
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 92% 88% at 50% 46%, rgba(8, 8, 12, 0) 62%, rgba(6, 7, 11, 0.40) 100%)",
              pointerEvents: "none",
            }}
          />

          {/* 克制无框暗房展签（全员左对齐 168px 安全栏，稳落纯暗空区 100% 零遮字） */}
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="01 · READING"
            title="随笔刷静读"
            enterFrame={488}
            exitFrame={726}
            position={{ top: 1245, left: 168 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="02 · VINYL"
            title="旋起《乐观那一步》"
            enterFrame={772}
            exitFrame={894}
            position={{ top: 246, left: 168 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="03 · IMMERSION"
            title="熄灯听画"
            enterFrame={942}
            exitFrame={1126}
            position={{ top: 462, left: 168 }}
          />
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2B-入口 · 竖屏方案 A 暗房暖光门缝推门显影 ==================== */}
      {showDoorway && (
        <VerticalPodcastDoorway
          frame={frame}
          startFrame={338}
          voiceStartFrame={395}
          revealStartFrame={452}
          endFrame={482}
          voiceEnergy={smoothVoiceEnergy}
          headerLineY={226}
        />
      )}

      {/* ==================== ACT 3B + ACT 3C · 踩鼓点破框入中上部大画幅活画 → 坐标落定闭环 ==================== */}
      {showAct3Oil && (
        <ImpastoRevealWrapper
          id="ep01v-breakout"
          progress={breakoutSweep}
          direction="diag"
          seed={31}
          glowColor="rgba(255, 226, 168, 0.34)"
        >
          <AbsoluteFill
            style={{
              backgroundColor: "#090D16",
              opacity: act3OilExit,
              overflow: "hidden",
            }}
          >
            {/* 中上部无硬边羽化琥珀书桌活画（骨稳光流，完整保留书桌与斜阳） */}
            <VerticalFeatheredOilStage
              frame={frame}
              startFrame={974 + SHIFT}
              startIndex={20}
              topFeather={165}
              bottomFeather={210}
            />

            {/* ACT 3B：破框高潮舞台（斜阳门缝光尘 + 下方安全区大号院线歌词与实时频谱） */}
            <VerticalClimaxStage
              frame={frame}
              enterFrame={982 + SHIFT}
              exitFrame={1208 + SHIFT}
              underlineStartFrame={1098 + SHIFT}
              energy={smoothEnergy}
              bands={bands}
            />

            {/* ACT 3C：骤然归静，唱出「此刻，我确实站在这里」+ 远方刻度淡隐单点坐标闭环 */}
            <VerticalFootholdClosure
              frame={frame}
              enterFrame={1204 + SHIFT}
              exitFrame={1396 + SHIFT}
              badgeAppearFrame={1340 + SHIFT}
            />
          </AbsoluteFill>
        </ImpastoRevealWrapper>
      )}

      {/* ==================== ACT 4 · 固定品牌终章（9:16 纵向大留白版 · 全员避开视频号遮挡） ==================== */}
      {showAct4 && (
        <AbsoluteFill style={{ overflow: "hidden" }}>
          {/* 0) 深普鲁士夜幕亚麻底布（精确匹配 finale_halo.jpg 边缘色值，上下无缝融合） */}
          <AbsoluteFill
            style={{
              opacity: act4BgReveal,
              background:
                "radial-gradient(ellipse 68% 36% at 50% 34%, #0E151F 0%, #101B28 28%, #182332 48%, #141B27 68%, #0C111B 100%)",
            }}
          />

          {/* 1) 莫奈夜水/碎金厚涂光环：承接左上小猫金星轨一笔逆时针环绘成圆 */}
          <MonetWreathBrushReveal
            frame={frame}
            startFrame={EP01_TIMELINE.wreathStartFrame}
            endFrame={EP01_TIMELINE.wreathEndFrame}
            ringCx={ringCx}
            ringCy={ringCy}
            ringR={ringR}
          >
            <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
              <Img
                src={staticFile("being-small-world/v8-oil/images/finale_halo.jpg")}
                style={{
                  position: "absolute",
                  left: haloImgLeft,
                  top: haloImgTop,
                  width: haloImgW,
                  height: haloImgH,
                  objectFit: "cover",
                  WebkitMaskImage:
                    "radial-gradient(ellipse 36% 49% at 50% 49%, rgba(0,0,0,1) 58%, rgba(0,0,0,0.72) 76%, rgba(0,0,0,0) 98%)",
                  maskImage:
                    "radial-gradient(ellipse 36% 49% at 50% 49%, rgba(0,0,0,1) 58%, rgba(0,0,0,0.72) 76%, rgba(0,0,0,0) 98%)",
                }}
              />
            </div>
          </MonetWreathBrushReveal>

          {/* 底部深邃沉底渐变，托住四层通栏铭文落款 */}
          <AbsoluteFill
            style={{
              opacity: act4BgReveal,
              background:
                "linear-gradient(to top, rgba(6, 9, 15, 0.96) 0%, rgba(6, 9, 15, 0.68) 28%, rgba(6, 9, 15, 0) 52%)",
              pointerEvents: "none",
            }}
          />

          {act4HaloGlowOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: ringCx,
                top: ringCy,
                width: 580,
                height: 580,
                transform: "translate(-50%, -50%)",
                borderRadius: 999,
                background: `radial-gradient(circle, rgba(244, 212, 156, ${act4HaloGlowOp.toFixed(3)}) 0%, rgba(126, 174, 212, ${(act4HaloGlowOp * 0.55).toFixed(3)}) 46%, rgba(0, 0, 0, 0) 74%)`,
                mixBlendMode: "screen",
                pointerEvents: "none",
              }}
            />
          )}

          {/* 2) 顶绿叶真猫破窗探头 → 「感谢收听」正拍慢眨眼 → 「我是 Being。」后气口变身 TIASAILE 徽章 */}
          <V8CatToTiasaileHalo
            frame={frame}
            catEnterFrame={EP01_TIMELINE.wreathEndFrame - 2}
            blinkBeatFrame={EP01_TIMELINE.blinkBeatFrame}
            morphFrame={EP01_TIMELINE.catMorphFrame}
            closingTwinkleFrame={EP01_TIMELINE.outroEndFrame + 10}
            ringCx={ringCx}
            ringCy={ringCy}
            scale={haloScale}
          />

          {/* 3) 样式 1 · 9:16 纵向舒展美术馆通栏落款（严格收进双侧 168px 安全栏，稳居 y = 1055..1540） */}
          {lockupWordmarkOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 168,
                right: 168,
                top: 1055,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 18,
                pointerEvents: "none",
              }}
            >
              <V8Wordmark
                width={272}
                idPrefix="ep01v-m4wm"
                opacity={lockupWordmarkOp}
                revealProgress={lockupWordmarkReveal}
              />

              {/* 单篇副题（居中舒展无孤字） */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 6,
                  opacity: lockupSubOp,
                  transform: `translate3d(0, ${lockupSubY.toFixed(3)}px, 0)`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 13,
                    letterSpacing: "0.30em",
                    color: "rgba(232, 200, 146, 0.72)",
                  }}
                >
                  EP.01
                </span>
                <span
                  style={{
                    fontFamily: FONT_SERIF,
                    fontSize: 22,
                    letterSpacing: "0.12em",
                    color: "rgba(240, 232, 216, 0.86)",
                    textAlign: "center",
                  }}
                >
                  AI 很快，我所能确认的落脚点很小
                </span>
              </div>

              {/* 独立一整行大号香槟金通栏网址（带笔画内烫金暖扫光） */}
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 18,
                  marginTop: 16,
                  marginBottom: 8,
                  opacity: lockupUrlOp,
                  transform: `translate3d(0, ${lockupUrlY.toFixed(3)}px, 0)`,
                }}
              >
                {closingSheenEnv > 0.01 && (
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: "50%",
                      width: 560,
                      height: 92,
                      transform: "translate(-50%, -50%)",
                      background:
                        "radial-gradient(ellipse 56% 52% at 50% 50%, rgba(255, 232, 178, 0.16) 0%, rgba(240, 200, 134, 0.05) 55%, rgba(0, 0, 0, 0) 100%)",
                      opacity: closingSheenEnv,
                      mixBlendMode: "screen",
                      pointerEvents: "none",
                    }}
                  />
                )}
                <div
                  style={{
                    width: Number(lockupUrlRuleW.toFixed(2)),
                    height: 1,
                    background: `linear-gradient(to left, rgba(248, 224, 168, ${(0.72 + closingSheenEnv * 0.28).toFixed(3)}), rgba(232, 200, 140, 0))`,
                    boxShadow:
                      closingSheenEnv > 0.01
                        ? `0 0 ${(10 * closingSheenEnv).toFixed(1)}px rgba(255, 234, 184, ${(0.65 * closingSheenEnv).toFixed(3)})`
                        : undefined,
                  }}
                />
                <span
                  style={{
                    position: "relative",
                    display: "inline-block",
                    fontFamily: FONT_MONO,
                    fontSize: 27,
                    fontWeight: 400,
                    letterSpacing: "0.12em",
                    color: "#F7E9CC",
                    whiteSpace: "nowrap",
                    textShadow:
                      closingSheenEnv > 0.01
                        ? `0 0 ${(22 * closingSheenEnv).toFixed(1)}px rgba(255, 238, 196, ${(0.45 * closingSheenEnv).toFixed(3)}), 0 2px 24px rgba(242, 206, 142, 0.34), 0 2px 14px rgba(4, 6, 12, 0.95)`
                        : "0 2px 24px rgba(242, 206, 142, 0.32), 0 2px 14px rgba(4, 6, 12, 0.95)",
                  }}
                >
                  podcast.being.net.ai
                  {closingSheenEnv > 0.005 && (
                    <span
                      aria-hidden
                      style={{
                        position: "absolute",
                        inset: 0,
                        backgroundImage: `linear-gradient(108deg, rgba(255,250,236,0) ${(closingSheenPos - 22).toFixed(1)}%, rgba(255,252,240,0.96) ${closingSheenPos.toFixed(1)}%, rgba(255,250,236,0) ${(closingSheenPos + 22).toFixed(1)}%)`,
                        WebkitBackgroundClip: "text",
                        backgroundClip: "text",
                        color: "transparent",
                        WebkitTextFillColor: "transparent",
                        opacity: closingSheenEnv * 0.92,
                        textShadow: "none",
                        pointerEvents: "none",
                      }}
                    >
                      podcast.being.net.ai
                    </span>
                  )}
                </span>
                <div
                  style={{
                    width: Number(lockupUrlRuleW.toFixed(2)),
                    height: 1,
                    background: `linear-gradient(to right, rgba(248, 224, 168, ${(0.72 + closingSheenEnv * 0.28).toFixed(3)}), rgba(232, 200, 140, 0))`,
                    boxShadow:
                      closingSheenEnv > 0.01
                        ? `0 0 ${(10 * closingSheenEnv).toFixed(1)}px rgba(255, 234, 184, ${(0.65 * closingSheenEnv).toFixed(3)})`
                        : undefined,
                  }}
                />
              </div>

              <div
                style={{
                  fontFamily: FONT_EDITORIAL_ITALIC,
                  fontSize: 14,
                  letterSpacing: "0.34em",
                  color: "rgba(218, 204, 178, 0.56)",
                  opacity: lockupBeingOp,
                  marginTop: 6,
                }}
              >
                BEING
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* 跨乐章贯通星轨：左上安全区 TIASAILE 小猫唤醒 → G¹ 精确切线金星轨直入莫奈光环 */}
      <CatBadgeToWreathArc
        frame={frame}
        wakeFrame={EP01_TIMELINE.catWakeFrame}
        launchFrame={EP01_TIMELINE.arcLaunchFrame}
        arriveFrame={EP01_TIMELINE.wreathStartFrame}
        wreathEndFrame={EP01_TIMELINE.wreathEndFrame}
        ringCx={ringCx}
        ringCy={ringCy}
        ringR={ringR}
        startPt={V_CAT_BADGE_PT}
        badgeR={24}
      />

      {/* ==================== 全局统一层：光学暗角 + ACT 1 安全区字幕 + 油画段专属亚麻纹理 ==================== */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 96% 94% at 50% 50%, rgba(6,8,14,0) 64%, rgba(4,6,11,0.44) 100%)",
          pointerEvents: "none",
        }}
      />

      <MuseumWhisperCaption
        text={whisperCap.text}
        opacity={whisperCap.opacity}
        bottomOffset={220}
        fontSize={29}
        maxWidth={744}
      />

      {linenOpacity > 0.002 && <LinenAtmosphereOverlay opacity={linenOpacity} />}

      {endFadeOut > 0.002 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#05070D",
            opacity: endFadeOut,
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};
