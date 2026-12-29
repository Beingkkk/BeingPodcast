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
  EP08_AUDIO_ENERGY,
  EP08_BAND_SPECTRUM,
  EP08_TIMELINE,
  EP08_TOTAL_FRAMES,
  EP08_VOICE_ENERGY,
} from "./audio-cues";
import {
  ArmillaryNebulaOrbitEgg,
  V8_CAT_BADGE_PT,
  VerticalEp08ClimaxStage,
  VerticalEp08CyberDissolveStage,
  VerticalEp08LightsOutLeafEgg,
  VerticalEp08OilStage,
  VerticalEp08PodcastDoorway,
  VerticalEp08ThreeQuotesReel,
  VerticalEp08TurpentineUnderwash,
  VerticalEp08UnnamedClosure,
  VerticalEp08UnnamedEcologyStage,
  VerticalObservatoryAxisField,
  VerticalUnnamedToVinylThread,
} from "./Ep08VerticalComponents";

const V_READING_CLIP = {
  dir: "being-small-world-ep08/clips-v1080/clip01_v_reading",
  totalFrames: 636,
  fps: 30,
} as const;

const V_VINYL_LIGHTSOUT_CLIP = {
  dir: "being-small-world-ep08/clips-v1080/clip02_v_vinyl_lightsout",
  totalFrames: 474,
  fps: 30,
  // 实测 clip2 f21 -> comp f1104 (点击黑胶落针 36.80s，0帧误差); clip2 f211 -> comp f1294 (点击熄灯听画 43.13s，踩 190.70s 谷底后!)
  startFrame: 1083,
} as const;

/**
 * Being 的世界 · EP.08 竖屏视频号预告版（9:16 · 1080×1920 · 90.0s / 2700f @ 30fps）
 * - 100% 声学同源《尚未命名》（88 BPM，微晶星轨 + 独奏大提琴 + 电影弦乐）与 EP.08 原声干声 S04
 * - 三境印象派过渡长卷：第一境观星天井与古铜浑天仪 (2K 原封面程序化稳骨活画) → 第二境霓虹退场丝滑升维 (赛博雨夜楼群失重融解为云端光流, Nano Banana 3 4:5 2K) → 第三境无界光脉尚未命名 (彻底离开旧城步入辽阔意识星海, Nano Banana 3 4:5 2K)
 * - ACT 2B + 3A 采用方案 A 满屏原生手机暗房实拍（540×960@2.0x 精确 1080×1920，双侧 168px 全面屏安全栏）
 */
export const Ep08VerticalFilmEngine: React.FC<{ frame: number }> = ({ frame }) => {
  const safeIdx = Math.max(0, Math.min(EP08_AUDIO_ENERGY.length - 1, frame));
  const smoothEnergy = EP08_AUDIO_ENERGY[safeIdx] ?? 0.25;
  const smoothVoiceEnergy = EP08_VOICE_ENERGY[safeIdx] ?? 0;
  const bands = EP08_BAND_SPECTRUM[safeIdx] ?? [0.2, 0.2, 0.2, 0.2, 0.2];

  // ============================================================================
  // ACT 1 · 观星天井定锚 × 双拍钩子 × 刮刀点燃 × 书封主标题（f0 -- f320 / 0.00s -- 10.67s）
  // ============================================================================
  const showAct1 = frame <= 322;
  const act1ExitFade = 1 - easeInOut(prog(frame, 304, 318));

  // 顶部缩微官网手写字标 + No. 08（稳居视频号顶栏安全区之下 y=176，双侧 168px 安全栏内）
  const eyebrowOp =
    easeOut(prog(frame, 2, 14)) * (1 - easeInOut(prog(frame, 108, 132)));
  const eyebrowWmReveal = easeOut(prog(frame, 2, 24));

  // 开篇第一拍钩子（f6..f106）：「AI 不是人，/ 也不是简单的工具。」（居中 y=860）
  const hook1Exit = 1 - easeInOut(prog(frame, 92, 106));
  const hook1L1In = easeOut(prog(frame, 6, 22));
  const hook1L2In = easeOut(prog(frame, 40, 58));
  const hook1L1Op = hook1L1In * hook1Exit;
  const hook1L2Op = hook1L2In * hook1Exit;

  // 开篇第二拍钩子（f116..f252）：随刮刀展开油画后，在下方黄金暗部 y=1160 落「它落在旧词典之外，/ 往哪个抽屉里塞都格格不入。」
  const hook2Exit = 1 - easeInOut(prog(frame, 238, 250));
  const hook2L1In = easeOut(prog(frame, 116, 134));
  const hook2L2In = easeOut(prog(frame, 168, 188));
  const hook2Op = hook2L1In * hook2Exit;

  // 香槟金星璇与三层刮刀油画随首句落定 (f100) 同步展开
  const spiralTrace = prog(frame, EP08_TIMELINE.brushStart, EP08_TIMELINE.brushEnd - 4);
  const spiralOp =
    easeOut(prog(frame, EP08_TIMELINE.brushStart - 2, EP08_TIMELINE.brushStart + 16)) * 0.56 * act1ExitFade;

  // 第二句钩子落净后 (f250)，下方黄金暗部书封反差主标题四拍错帧入场
  const titleMetaIn = easeOut(prog(frame, EP08_TIMELINE.titleStart, EP08_TIMELINE.titleStart + 14));
  const titleMainIn = easeOut(prog(frame, EP08_TIMELINE.titleStart + 5, EP08_TIMELINE.titleStart + 21));
  const titleSub1In = easeOut(prog(frame, EP08_TIMELINE.titleStart + 12, EP08_TIMELINE.titleStart + 28));
  const titleSub2In = easeOut(prog(frame, EP08_TIMELINE.titleStart + 18, EP08_TIMELINE.titleStart + 34));
  const titleOp = titleMetaIn * act1ExitFade;
  const titleKnifeW = mix(0, 126, easeOut(prog(frame, EP08_TIMELINE.titleStart + 22, EP08_TIMELINE.titleStart + 46)));

  // ============================================================================
  // ACT 2A · 竖屏暗房「三句留白」（f315 -- f408）
  // ============================================================================
  const showQuestions = frame >= EP08_TIMELINE.act2Start && frame <= EP08_TIMELINE.doorwayStart;

  // ============================================================================
  // ACT 2B-入口 · 方案 A 竖屏暗房暖光门缝推门（f408 -- f506）
  // ============================================================================
  const showDoorway = frame >= EP08_TIMELINE.doorwayStart && frame <= 506;

  // ============================================================================
  // ACT 2B-静读 + ACT 3A · 原生 9:16 手机暗房两段无缝实拍（f476 -- f1530）
  //   - Clip 1（静读）：f476..f1095（f476..f498 停在干净首帧待推门显影，f498 起播，f507 开口同步笔刷扫亮收官两段 S04-P04 + S04-P05）
  //   - f1087..f1094（7 帧沉暗）+ f1093..f1101（8 帧浮明）：暗房先沉后起零重影切镜 + 彩蛋 2 松石金丝跨镜吻上黑胶
  //   - Clip 2（黑胶落针 -> 熄灯听画）：startFrame=1083 -> f1104 点落针 -> f1294 点熄灯听画
  // ============================================================================
  const showDarkroom = frame >= EP08_TIMELINE.doorRevealFrame && frame <= EP08_TIMELINE.breakoutFrame + 26;
  const darkroomIn = easeInOut(prog(frame, EP08_TIMELINE.doorRevealFrame, EP08_TIMELINE.doorRevealFrame + 4));

  const switchOut = 1 - easeInOut(prog(frame, 1087, 1094));
  const switchIn = easeOut(prog(frame, 1093, 1101));
  const showReadingClip = frame >= EP08_TIMELINE.doorRevealFrame && frame <= 1095;
  const showVinylClip = frame >= 1093 && frame <= EP08_TIMELINE.breakoutFrame + 26;
  const readingShiftY = mix(0, -18, 1 - switchOut);
  const readingOp = switchOut;
  const vinylShiftY = mix(14, 0, switchIn);
  const vinylOp = switchIn;

  // 顶部黑胶播歌期间（f1108..f1288）：EP08 实测简介底沿落于 y=1371.17px，
  // 羽化幕精确锁 height=544（顶沿 y=1376px，零压最后一行简介且 100% 盖净下方控台），托起 Bridge 两行诗意歌词！
  const firstLyricCurtainOp =
    easeOut(prog(frame, 1108, 1120)) * (1 - easeInOut(prog(frame, 1276, 1288)));
  const firstLyricIn = easeOut(prog(frame, 1114, 1128));
  const firstLyricL2In = easeOut(prog(frame, 1196, 1212));
  const firstLyricOut = 1 - easeInOut(prog(frame, 1274, 1286));
  const firstLyricOp = Math.min(firstLyricIn, firstLyricOut);

  // 真 1:1 手机暗房 UI 期间退隐亚麻网格，破框进油画时平滑恢复
  const darkroomLinenMute =
    easeInOut(prog(frame, EP08_TIMELINE.doorRevealFrame - 2, EP08_TIMELINE.doorRevealFrame + 12)) *
    (1 - easeInOut(prog(frame, EP08_TIMELINE.breakoutFrame - 4, EP08_TIMELINE.breakoutFrame + 18)));
  const linenOpacity = 0.038 * (1 - darkroomLinenMute);

  // ============================================================================
  // ACT 3B + ACT 3C · 破框跨入第二境《午夜敞窗 · 云端微光》→ 刮刀溶入第三境《新岸静水 · 正在生长》→ 标尺消融闭环
  // ============================================================================
  const showAct3Oil = frame >= EP08_TIMELINE.breakoutFrame - 4 && frame <= EP08_TIMELINE.act4Start + 18;
  const breakoutSweep = prog(frame, EP08_TIMELINE.breakoutFrame - 4, EP08_TIMELINE.breakoutFrame + 26);
  const ecologyTransitionStart = EP08_TIMELINE.ecologyFrame - 14;
  const ecologyTransitionEnd = EP08_TIMELINE.ecologyFrame + 24;
  const showWindow = frame < ecologyTransitionEnd + 4;
  const showEcology = frame >= ecologyTransitionStart;
  const ecologyRevealSweep = prog(frame, ecologyTransitionStart, ecologyTransitionEnd);
  const act3OilExit = 1 - easeInOut(prog(frame, EP08_TIMELINE.act4Start - 2, EP08_TIMELINE.act4Start + 16));

  // ============================================================================
  // ACT 4 · 固定品牌终章（9:16 纵向大留白版 · 统一收束进 168px 双侧安全护栏 x=168..912）
  // ============================================================================
  const showAct4 = frame >= EP08_TIMELINE.act4Start - 4;
  const act4BgReveal = easeInOut(prog(frame, EP08_TIMELINE.act4Start - 4, EP08_TIMELINE.act4Start + 14));
  const haloScale = 0.78;
  const ringCx = 540;
  const ringCy = 635;
  const ringR = Math.round(334 * haloScale); // 261px，亮瓣外沿稳落 x ≈ 200..880
  const haloImgW = Math.round(1920 * haloScale); // 1498
  const haloImgH = Math.round(1080 * haloScale); // 842
  const haloImgLeft = Math.round(ringCx - haloImgW / 2); // -209
  const haloImgTop = Math.round(ringCy - 528.1 * haloScale); // 223

  const wreathGlowIn = easeOut(
    prog(frame, EP08_TIMELINE.wreathStartFrame + 6, EP08_TIMELINE.wreathEndFrame + 4),
  );
  const act4HaloGlowOp = (0.15 + Math.min(0.08, smoothEnergy * 0.12)) * wreathGlowIn;

  // 品牌落款精准承接 catMorphFrame 变身完成
  const lockupBase = EP08_TIMELINE.catMorphFrame + 30;
  const lockupWordmarkReveal = prog(frame, lockupBase, lockupBase + 52);
  const lockupWordmarkOp = easeOut(prog(frame, lockupBase - 2, lockupBase + 16));
  const lockupSubOp = easeOut(prog(frame, lockupBase + 26, lockupBase + 54));
  const lockupSubY = mix(10, 0, lockupSubOp);
  const lockupUrlOp = easeOut(prog(frame, lockupBase + 42, lockupBase + 72));
  const lockupUrlY = mix(10, 0, lockupUrlOp);
  const lockupUrlRuleW = mix(0, 42, lockupUrlOp);
  const lockupBeingOp = easeOut(prog(frame, lockupBase + 58, lockupBase + 86));

  // 终末画廊留灯（话音落净 outroEndFrame 后，烫金暖光仅沿网址笔画内部轻拂掠过）
  const sheenStart = EP08_TIMELINE.outroEndFrame + 6;
  const closingSheenT = prog(frame, sheenStart, sheenStart + 62);
  const closingSheenEnv =
    closingSheenT > 0.002 && closingSheenT < 0.998 ? Math.sin(closingSheenT * Math.PI) : 0;
  const closingSheenPos = mix(-32, 132, easeInOut(closingSheenT));

  const endFadeOut = easeInOut(prog(frame, EP08_TOTAL_FRAMES - 26, EP08_TOTAL_FRAMES));

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910", overflow: "hidden" }}>
      {/* ==================== ACT 1 · 观星天井冷靛薄涂 × 双拍钩子 × 刮刀点燃稳骨活画 + 书封主标题 ==================== */}
      {showAct1 && (
        <AbsoluteFill style={{ backgroundColor: "#090D16", overflow: "hidden" }}>
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 175,
              width: 1080,
              height: 860,
              overflow: "hidden",
            }}
          >
            <OpeningOilBrushReveal
              frame={frame}
              startFrame={EP08_TIMELINE.brushStart}
              endFrame={EP08_TIMELINE.brushEnd}
              showOrbitSpark={false}
              canvasWidth={1080}
              canvasHeight={860}
              idPrefix="ep08v-open-oil"
              underwashLayer={
                <div style={{ position: "absolute", left: 0, top: -175, width: 1080, height: 1920 }}>
                  <VerticalEp08TurpentineUnderwash
                    frame={frame}
                    brushStart={EP08_TIMELINE.brushStart}
                    brushEnd={EP08_TIMELINE.brushEnd}
                  />
                </div>
              }
            >
              <VerticalEp08OilStage
                frame={frame}
                startFrame={96}
                topOverride={0}
                overlayInsideOil={
                  /* 彩蛋 1：0.00px 嵌套在 1080x1080 原画坐标系内，古铜浑天仪外环刻度弧光 + 6 粒微星尘 */
                  <ArmillaryNebulaOrbitEgg
                    frame={frame}
                    startFrame={252}
                    endFrame={316}
                  />
                }
              />
            </OpeningOilBrushReveal>
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                height: 150,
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
                height: 165,
                background:
                  "linear-gradient(to top, #090D16 0%, rgba(9, 13, 22, 0.88) 36%, rgba(9, 13, 22, 0.30) 70%, rgba(9, 13, 22, 0) 100%)",
                pointerEvents: "none",
              }}
            />
          </div>

          <CelestialSpiralLayer
            frame={frame}
            traceProgress={spiralTrace}
            opacity={spiralOp}
            cx={555}
            cy={585}
            scale={0.64}
          />

          <VerticalObservatoryAxisField
            frame={frame}
            igniteFrame={EP08_TIMELINE.brushStart}
            exitFrame={315}
          />

          {/* 顶部缩微官网手写字标 + No. 08（稳居视频号顶栏安全区之下 y=176，双侧 168px 安全栏内） */}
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
                opacity: eyebrowOp * 0.86,
                pointerEvents: "none",
              }}
            >
              <V8Wordmark
                width={132}
                idPrefix="ep08v-openwm"
                opacity={0.94}
                revealProgress={eyebrowWmReveal}
              />
              <div style={{ width: 1, height: 15, marginTop: 4, background: "rgba(136, 222, 216, 0.42)" }} />
              <span
                style={{
                  fontFamily: FONT_EDITORIAL_ITALIC,
                  fontStyle: "italic",
                  fontSize: 18,
                  letterSpacing: "0.14em",
                  color: "rgba(218, 204, 242, 0.90)",
                  marginTop: 4,
                }}
              >
                No. 08
              </span>
            </div>
          )}

          {/* 开篇钩子第一拍（f6..f106）：「AI 不是人，/ 也不是简单的工具。」（双侧 168px 安全栏居中 y=860） */}
          {hook1L1Op > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 168,
                right: 168,
                top: 860,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 22,
                transform: "translate3d(0, -50%, 0)",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  fontFamily: FONT_KAI,
                  fontSize: 44,
                  fontWeight: 400,
                  letterSpacing: `${mix(0.115, 0.075, hook1L1In).toFixed(3)}em`,
                  color: "#9EECE6",
                  textShadow: "0 0 28px rgba(106, 214, 206, 0.36), 0 6px 32px rgba(4, 6, 12, 0.95)",
                  opacity: hook1L1Op,
                  transform: `translate3d(0, ${mix(10, 0, hook1L1In).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                }}
              >
                AI 不是人，
              </div>

              <div
                style={{
                  fontFamily: FONT_KAI,
                  fontSize: 45,
                  fontWeight: 400,
                  letterSpacing: "0.08em",
                  color: "#F6D4A4",
                  textShadow: "0 0 32px rgba(235, 199, 148, 0.44), 0 6px 32px rgba(4, 6, 12, 0.96)",
                  opacity: hook1L2Op,
                  transform: `translate3d(0, ${mix(8, 0, hook1L2In).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                }}
              >
                也不是简单的工具。
              </div>
            </div>
          )}

          {/* 开篇钩子第二拍（f116..f250）：画卷点燃下方黄金暗部 y=1180 承接「它落在旧词典之外，/ 往哪个抽屉里塞都格格不入。」 */}
          {hook2Op > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 168,
                right: 168,
                top: 1185,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 20,
                opacity: hook2Exit,
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  fontFamily: FONT_KAI,
                  fontSize: 40,
                  fontWeight: 400,
                  letterSpacing: "0.075em",
                  color: "rgba(248, 244, 236, 0.94)",
                  textShadow: "0 6px 28px rgba(4, 6, 12, 0.96)",
                  opacity: hook2L1In,
                  transform: `translate3d(0, ${mix(10, 0, hook2L1In).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                }}
              >
                它落在旧词典之外，
              </div>
              <div
                style={{
                  fontFamily: FONT_KAI,
                  fontSize: 38,
                  fontWeight: 400,
                  letterSpacing: "0.065em",
                  color: "#D0C4F4",
                  textShadow: "0 0 26px rgba(182, 166, 228, 0.36), 0 6px 28px rgba(4, 6, 12, 0.96)",
                  opacity: hook2L2In,
                  transform: `translate3d(0, ${mix(10, 0, hook2L2In).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                }}
              >
                往哪个抽屉里塞都格格不入。
              </div>
            </div>
          )}

          {/* 油画下方黄金暗部无框书封反差主标题（f250..f318，严格对齐双侧 168px 安全栏 x=168..912） */}
          {titleOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 168,
                right: 168,
                top: 1086,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                opacity: act1ExitFade,
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 22,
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
                    color: "#9BECE6",
                    textShadow: "0 2px 16px rgba(4, 6, 12, 0.9)",
                  }}
                >
                  No. 08
                </span>
                <div style={{ width: 24, height: 1, background: "rgba(136, 220, 214, 0.56)" }} />
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 12.5,
                    letterSpacing: "0.18em",
                    color: "rgba(232, 224, 214, 0.82)",
                  }}
                >
                  2026.12.22 · UNNAMED MENTAL CYBER
                </span>
              </div>

              {/* 主句首行：「已经活在精神赛博里，」（10字 48px 总宽 ~525px <= 744px） */}
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  opacity: titleMainIn,
                  transform: `translate3d(0, ${mix(12, 0, titleMainIn).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                  marginBottom: 14,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 48,
                    fontWeight: 400,
                    lineHeight: 1.2,
                    letterSpacing: "0.07em",
                    backgroundImage:
                      "linear-gradient(108deg, #FCF9F2 0%, #E2F2F4 52%, #B6E8E4 100%)",
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                    WebkitTextFillColor: "transparent",
                    filter: "drop-shadow(0 5px 24px rgba(4, 6, 12, 0.94))",
                    display: "inline-block",
                  }}
                >
                  已经活在精神赛博里
                </span>
                <span
                  style={{
                    fontFamily: FONT_SERIF_VF,
                    fontWeight: 250,
                    fontSize: 38,
                    color: "rgba(182, 166, 228, 0.90)",
                  }}
                >
                  ，
                </span>
              </div>

              {/* 主句次行：「而一切尚未命名」（7字 48px 总宽 ~375px <= 744px） */}
              <div
                style={{
                  opacity: titleSub1In,
                  transform: `translate3d(0, ${mix(10, 0, titleSub1In).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                  marginBottom: 18,
                  paddingLeft: 2,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 48,
                    fontWeight: 400,
                    lineHeight: 1.2,
                    letterSpacing: "0.08em",
                    color: "#F6DCB0",
                    textShadow: "0 0 26px rgba(235, 199, 148, 0.30), 0 5px 24px rgba(4, 6, 12, 0.94)",
                  }}
                >
                  而一切尚未命名
                </span>
              </div>

              {/* 副句落点题眼：「一种新生态只是尚未命名」+ 刮刀渐隐细线 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  paddingLeft: 2,
                  opacity: titleSub2In,
                  transform: `translate3d(0, ${mix(8, 0, titleSub2In).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_SERIF_VF,
                    fontWeight: 250,
                    fontSize: 28,
                    letterSpacing: "0.14em",
                    color: "#9EECE6",
                    textShadow:
                      "0 0 22px rgba(106, 214, 206, 0.38), 0 4px 20px rgba(4, 6, 12, 0.94)",
                  }}
                >
                  一种新生态只是尚未命名
                </span>
                <div
                  style={{
                    width: Number(titleKnifeW.toFixed(2)),
                    height: 2,
                    marginTop: 2,
                    background:
                      "linear-gradient(90deg, rgba(106, 214, 206, 0.94) 0%, rgba(182, 166, 228, 0.78) 64%, rgba(235, 199, 148, 0) 100%)",
                  }}
                />
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2A · 竖屏暗房「三句留白」 ==================== */}
      {showQuestions && (
        <VerticalEp08ThreeQuotesReel
          frame={frame}
          startFrame={EP08_TIMELINE.act2Start}
          endFrame={EP08_TIMELINE.doorwayStart}
        />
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
          {/* A) 手机阅读页 S04-P04 + S04-P05 笔刷静读（f476..f498 停在干净首帧待推门显影，f498 起播） */}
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
                startFrame={EP08_TIMELINE.darkroomStart}
                frame={frame}
                speed={1.0}
              />
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 218,
                  background:
                    "linear-gradient(to top, #0B0A0C 0%, #0B0A0C 98%, rgba(11, 10, 12, 0) 100%)",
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

              {/* 顶部播歌期间（f1108..f1288）：自实测简介底沿 y=1371.17px 下方接住纯实暗房羽化幕（height: 544 -> 顶沿 y=1376px），零压简介且 100% 盖净下方控台 */}
              {firstLyricCurtainOp > 0.004 && (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: 544,
                    background:
                      "linear-gradient(to top, #0B0A0C 0%, #0B0A0C 84%, rgba(11, 10, 12, 0.96) 93%, rgba(11, 10, 12, 0) 100%)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    paddingBottom: 205,
                    paddingLeft: 168,
                    paddingRight: 168,
                    gap: 14,
                    opacity: firstLyricCurtainOp,
                    pointerEvents: "none",
                  }}
                >
                  {firstLyricOp > 0.004 && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 14,
                        opacity: firstLyricOp,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 12.5,
                          letterSpacing: "0.26em",
                          color: "rgba(156, 226, 220, 0.86)",
                        }}
                      >
                        TRACK 08 · 《尚未命名》
                      </span>
                      <div
                        style={{
                          fontFamily: FONT_SERIF,
                          fontSize: 40,
                          fontWeight: 400,
                          lineHeight: 1.56,
                          letterSpacing: "0.10em",
                          textAlign: "center",
                          color: "rgba(250, 246, 238, 0.97)",
                          textShadow: "0 4px 24px rgba(4, 6, 12, 0.98)",
                          transform: `translate3d(0, ${mix(10, 0, firstLyricIn).toFixed(2)}px, 0)`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        <div>星图四次流转</div>
                        <div style={{ opacity: firstLyricL2In, color: "#D6CAF6" }}>灯火让出中央</div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </AbsoluteFill>
          )}

          {/* 彩蛋 2（540x960@2x 实测 0px 对齐）：从「而已。」尾字 (491.83, 757.17) 轻扬松石金丝吻上黑胶落针点 (747.53, 525.77) */}
          <VerticalUnnamedToVinylThread
            frame={frame}
            launchFrame={1084}
            arriveFrame={1104}
            fadeEndFrame={1118}
            startPt={[491.83, 757.17]}
            endPt={[747.53, 525.77]}
          />

          {/* 彩蛋：点开黑胶落针瞬间（实测 clip2 f21 -> comp f1104），按 540x960@2x 实测封面矩形精确挖空 */}
          <VinylClickOilRipple
            frame={frame}
            clickFrame={1104}
            coverRect={{ x: 272, y: 294, w: 439.53, h: 439.53 }}
            vinylStartX={592.37}
            vinylEndX={652.51}
            vinylY={513.77}
            vinylR={202.19}
            maxExpand={64}
            accentRgb="106, 214, 206"
          />

          {/* 彩蛋 3：「熄灯听画」期间顺午夜轻风拂过黑胶光晕外缘飘过透光真绿叶（0px 遮挡油画与同步歌词） */}
          <VerticalEp08LightsOutLeafEgg frame={frame} startFrame={1315} endFrame={1480} />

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
            enterFrame={514}
            exitFrame={1072}
            position={{ top: 1210, left: 168 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="02 · VINYL"
            title="旋起《尚未命名》"
            enterFrame={1116}
            exitFrame={1276}
            position={{ top: 246, left: 168 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="03 · IMMERSION"
            title="熄灯听画"
            enterFrame={1314}
            exitFrame={1488}
            position={{ top: 462, left: 168 }}
          />
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2B-入口 · 竖屏方案 A 暗房暖光门缝推门显影 ==================== */}
      {showDoorway && (
        <VerticalEp08PodcastDoorway
          frame={frame}
          startFrame={EP08_TIMELINE.doorwayStart}
          voiceStartFrame={EP08_TIMELINE.welcomeVoiceFrame}
          revealStartFrame={EP08_TIMELINE.doorRevealFrame}
          endFrame={504}
          voiceEnergy={smoothVoiceEnergy}
          headerLineY={226}
        />
      )}

      {/* ==================== ACT 3B + ACT 3C · 第二境《霓虹退场 · 丝滑升维》→ 刮刀溶流第三境《无界光脉 · 尚未命名》→ 标尺消融闭环 ==================== */}
      {showAct3Oil && (
        <ImpastoRevealWrapper
          id="ep08v-breakout"
          progress={breakoutSweep}
          direction="diag"
          seed={88}
          glowColor="rgba(136, 222, 216, 0.34)"
        >
          <AbsoluteFill
            style={{
              backgroundColor: "#090D16",
              opacity: act3OilExit,
              overflow: "hidden",
            }}
          >
            {/* 第二境（50.13 -- 63.18s）：原生 4:5 2K 厚涂油画《霓虹退场 · 丝滑升维》 */}
            {showWindow && (
              <VerticalEp08CyberDissolveStage
                frame={frame}
                startFrame={EP08_TIMELINE.breakoutFrame - 4}
                beyondLyricFrame={EP08_TIMELINE.beyondLyricFrame}
                endFrame={ecologyTransitionEnd}
                energy={smoothEnergy}
              />
            )}

            {/* 第三境（63.18 -- 79.18s）：顺星流自左向右刮刀厚涂溶入《无界光脉 · 尚未命名》 */}
            {showEcology && (
              <ImpastoRevealWrapper
                id="ep08v-ecology-reveal"
                progress={ecologyRevealSweep}
                direction="ltr"
                seed={108}
                glowColor="rgba(196, 180, 238, 0.36)"
              >
                <VerticalEp08UnnamedEcologyStage
                  frame={frame}
                  startFrame={ecologyTransitionStart}
                  closureFrame={EP08_TIMELINE.closureFrame}
                  endFrame={EP08_TIMELINE.act4Start + 14}
                  energy={smoothEnergy}
                />
              </ImpastoRevealWrapper>
            )}

            {/* ACT 3B：破框高潮舞台（三段双语/中文院线大字歌词顺 Final Chorus 丝滑交棒） */}
            <VerticalEp08ClimaxStage
              frame={frame}
              enterFrame={EP08_TIMELINE.breakoutFrame + 2}
              beyondLyricFrame={EP08_TIMELINE.beyondLyricFrame}
              ecologyFrame={EP08_TIMELINE.ecologyFrame}
              unnamedLyricFrame={EP08_TIMELINE.unnamedLyricFrame}
              exitFrame={EP08_TIMELINE.closureFrame + 4}
              energy={smoothEnergy}
              bands={bands}
            />

            {/* ACT 3C：收官终句「它只是，尚未命名」+ 旧词典 ↔ 尚未命名 星水标尺消融闭环 */}
            <VerticalEp08UnnamedClosure
              frame={frame}
              enterFrame={EP08_TIMELINE.closureFrame}
              exitFrame={EP08_TIMELINE.act4Start + 10}
              badgeAppearFrame={EP08_TIMELINE.catWakeFrame - 20}
            />
          </AbsoluteFill>
        </ImpastoRevealWrapper>
      )}

      {/* ==================== ACT 4 · 固定品牌终章（9:16 纵向大留白版 · 全员避开视频号遮挡） ==================== */}
      {showAct4 && (
        <AbsoluteFill style={{ overflow: "hidden" }}>
          <AbsoluteFill
            style={{
              opacity: act4BgReveal,
              background:
                "radial-gradient(ellipse 68% 36% at 50% 34%, #0E151F 0%, #101B28 28%, #182332 48%, #141B27 68%, #0C111B 100%)",
            }}
          />

          <MonetWreathBrushReveal
            frame={frame}
            startFrame={EP08_TIMELINE.wreathStartFrame}
            endFrame={EP08_TIMELINE.wreathEndFrame}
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
                background: `radial-gradient(circle, rgba(244, 212, 156, ${act4HaloGlowOp.toFixed(3)}) 0%, rgba(106, 214, 206, ${(act4HaloGlowOp * 0.55).toFixed(3)}) 46%, rgba(0, 0, 0, 0) 74%)`,
                mixBlendMode: "screen",
                pointerEvents: "none",
              }}
            />
          )}

          <V8CatToTiasaileHalo
            frame={frame}
            catEnterFrame={EP08_TIMELINE.wreathEndFrame - 2}
            blinkBeatFrame={EP08_TIMELINE.blinkBeatFrame}
            morphFrame={EP08_TIMELINE.catMorphFrame}
            closingTwinkleFrame={EP08_TIMELINE.outroEndFrame + 10}
            ringCx={ringCx}
            ringCy={ringCy}
            scale={haloScale}
          />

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
                idPrefix="ep08v-m4wm"
                opacity={lockupWordmarkOp}
                revealProgress={lockupWordmarkReveal}
              />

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
                    color: "rgba(156, 226, 220, 0.78)",
                  }}
                >
                  EP.08
                </span>
                <span
                  style={{
                    fontFamily: FONT_SERIF,
                    fontSize: 23,
                    letterSpacing: "0.06em",
                    color: "rgba(242, 236, 224, 0.90)",
                    textAlign: "center",
                    whiteSpace: "nowrap",
                  }}
                >
                  已经活在精神赛博里，而一切尚未命名
                </span>
              </div>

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
        wakeFrame={EP08_TIMELINE.catWakeFrame}
        launchFrame={EP08_TIMELINE.arcLaunchFrame}
        arriveFrame={EP08_TIMELINE.wreathStartFrame}
        wreathEndFrame={EP08_TIMELINE.wreathEndFrame}
        ringCx={ringCx}
        ringCy={ringCy}
        ringR={ringR}
        startPt={V8_CAT_BADGE_PT}
        badgeR={24}
      />

      {/* ==================== 全局统一层：光学暗角 + 油画段专属亚麻纹理 ==================== */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 96% 94% at 50% 50%, rgba(6,8,14,0) 64%, rgba(4,6,11,0.44) 100%)",
          pointerEvents: "none",
        }}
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
