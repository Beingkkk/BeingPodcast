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
  EP06_AUDIO_ENERGY,
  EP06_BAND_SPECTRUM,
  EP06_TIMELINE,
  EP06_TOTAL_FRAMES,
  EP06_VOICE_ENERGY,
} from "./audio-cues";
import {
  CourtyardLanternTeacupEgg,
  V6_CAT_BADGE_PT,
  VerticalEp06ClimaxStage,
  VerticalEp06HumanScaleClosure,
  VerticalEp06LightsOutLeafEgg,
  VerticalEp06OilStage,
  VerticalEp06PodcastDoorway,
  VerticalEp06SolitudeStudyStage,
  VerticalEp06SunlitTerraceStage,
  VerticalEp06ThreeQuotesReel,
  VerticalEp06TurpentineUnderwash,
  VerticalGentleApertureField,
  VerticalScaleToVinylThread,
} from "./Ep06VerticalComponents";

const V_READING_CLIP = {
  dir: "being-small-world-ep06/clips-v1080/clip01_v_reading",
  totalFrames: 474,
  fps: 30,
} as const;

const V_VINYL_LIGHTSOUT_CLIP = {
  dir: "being-small-world-ep06/clips-v1080/clip02_v_vinyl_lightsout",
  totalFrames: 528,
  fps: 30,
  // 实测 clip2 f21 -> comp f969 (点击黑胶落针 32.30s); clip2 f217 -> comp f1165 (点击熄灯听画 38.83s，精准咬合 f1163!)
  startFrame: 948,
} as const;

/** ACT 1 后半段独白极克制底栏字幕（竖屏安全区抬升避开视频号底部栏，与上方书封主标题留足净空） */
function getAct1WhisperCaption(frame: number): { text: string; opacity: number } {
  const segs = [
    { start: 164, end: 212, text: "仔细数起来，" },
    { start: 214, end: 300, text: "其实都是一些原本非常朴素的体验。" },
  ];
  for (const seg of segs) {
    if (frame >= seg.start && frame <= seg.end) {
      const fi = easeOut(prog(frame, seg.start, seg.start + 10));
      const fo = 1 - easeInOut(prog(frame, seg.end - 11, seg.end));
      return { text: seg.text, opacity: Math.min(fi, fo) };
    }
  }
  return { text: "", opacity: 0 };
}

/**
 * Being 的世界 · EP.06 竖屏视频号预告版（9:16 · 1080×1920 · 86.4s / 2592f @ 30fps）
 * - 100% 声学同源《温热的回响》（G 大调音乐会竖琴 + 毡面钢琴 + 木管与暖弦乐）与 EP.06 原声干声 S01/S06
 * - 三境温润长卷：第一境暮色暖灯石墙庭院 (exp06 中值稳骨活画) → 第二境独处半窗暖灯书案 (Nano Banana 3 4:5 2K) → 第三境穿叶晨光露台花园 (Nano Banana 3 4:5 2K)
 * - ACT 2B + 3A 采用方案 A 满屏原生手机暗房实拍（540×960@2.0x 精确 1080×1920，双侧 168px 全面屏安全栏）
 */
export const Ep06VerticalFilmEngine: React.FC<{ frame: number }> = ({ frame }) => {
  const safeIdx = Math.max(0, Math.min(EP06_AUDIO_ENERGY.length - 1, frame));
  const smoothEnergy = EP06_AUDIO_ENERGY[safeIdx] ?? 0.25;
  const smoothVoiceEnergy = EP06_VOICE_ENERGY[safeIdx] ?? 0;
  const bands = EP06_BAND_SPECTRUM[safeIdx] ?? [0.2, 0.2, 0.2, 0.2, 0.2];

  // ============================================================================
  // ACT 1 · 暮色庭院定锚与书封主标题（f0 -- f312 / 0.00s -- 10.40s）
  // ============================================================================
  const showAct1 = frame <= 314;
  const act1ExitFade = 1 - easeInOut(prog(frame, 292, 310));

  // 顶部缩微官网手写字标 + No. 06（稳居视频号顶栏安全区之下 y=176，双侧 168px 安全栏内）
  const eyebrowOp =
    easeOut(prog(frame, 2, 16)) * (1 - easeInOut(prog(frame, 174, 198)));
  const eyebrowWmReveal = easeOut(prog(frame, 2, 26));

  // 开篇灵魂发问钩子「很多时候我会忍不住想，/ 人身上最可贵的，究竟是什么？」
  const hookExit = 1 - easeInOut(prog(frame, 138, 156));
  const hookL1In = easeOut(prog(frame, 8, 26));
  const hookL2In = easeOut(prog(frame, 54, 74));
  const hookAccentIn = easeOut(prog(frame, 88, 108));
  const hookL1Op = hookL1In * hookExit;
  const hookL2Op = hookL2In * hookExit;
  const hookAccentOp = hookAccentIn * hookExit;

  // 香槟金星璇与三层刮刀油画随「究竟是什么？」(f148) 同步展开
  const spiralTrace = prog(frame, EP06_TIMELINE.brushStart, EP06_TIMELINE.brushEnd - 6);
  const spiralOp =
    easeOut(prog(frame, EP06_TIMELINE.brushStart - 2, EP06_TIMELINE.brushStart + 18)) * 0.56 * act1ExitFade;

  // 油画下方黄金暗部书封反差主标题四拍错帧入场
  const titleMetaIn = easeOut(prog(frame, 184, 206));
  const titleMainIn = easeOut(prog(frame, 192, 216));
  const titleSub1In = easeOut(prog(frame, 204, 228));
  const titleSub2In = easeOut(prog(frame, 216, 240));
  const titleOp = titleMetaIn * act1ExitFade;
  const titleKnifeW = mix(0, 126, easeOut(prog(frame, 222, 252)));

  // ============================================================================
  // ACT 2A · 竖屏暗房「三句留白」（f304 -- f416）
  // ============================================================================
  const showQuestions = frame >= 304 && frame <= 416;

  // ============================================================================
  // ACT 2B-入口 · 方案 A 竖屏暗房暖光门缝推门（f414 -- f520）
  // ============================================================================
  const showDoorway = frame >= 414 && frame <= 520;

  // ============================================================================
  // ACT 2B-静读 + ACT 3A · 原生 9:16 手机暗房两段无缝实拍（f486 -- f1418）
  //   - Clip 1（静读）：f486..f962（f486..f512 停在干净首帧待推门显影，f512 起播，f518 开口同步笔刷扫亮收官段 S06）
  //   - f952..f959（7 帧沉暗）+ f958..f966（8 帧浮明）：暗房先沉后起零重影切镜 + 彩蛋 2 蜜金星丝跨镜吻上黑胶
  //   - Clip 2（黑胶落针 -> 熄灯听画）：startFrame=948 -> f969 点落针 -> f1165 点熄灯听画
  // ============================================================================
  const showDarkroom = frame >= 486 && frame <= EP06_TIMELINE.breakoutFrame + 26;
  const darkroomIn = easeInOut(prog(frame, 486, 490));

  const switchOut = 1 - easeInOut(prog(frame, 952, 959));
  const switchIn = easeOut(prog(frame, 958, 966));
  const showReadingClip = frame >= 486 && frame <= 960;
  const showVinylClip = frame >= 958 && frame <= EP06_TIMELINE.breakoutFrame + 26;
  const readingShiftY = mix(0, -18, 1 - switchOut);
  const readingOp = switchOut;
  const vinylShiftY = mix(14, 0, switchIn);
  const vinylOp = switchIn;

  // 顶部黑胶播歌期间（f973..f1160）：EP06 双行标题使简介底沿落于 y=1312.38px，
  // 羽化幕精确锁 height=600（顶沿 y=1320px，零压简介且 100% 盖净下方 y>=1358px 控台），托起两行首句歌词！
  const firstLyricCurtainOp =
    easeOut(prog(frame, 973, 985)) * (1 - easeInOut(prog(frame, 1148, 1160)));
  const firstLyricIn = easeOut(prog(frame, 981, 995));
  const firstLyricOut = 1 - easeInOut(prog(frame, 1146, 1158));
  const firstLyricOp = Math.min(firstLyricIn, firstLyricOut);

  // 真 1:1 手机暗房 UI 期间退隐亚麻网格，破框进油画时平滑恢复
  const darkroomLinenMute =
    easeInOut(prog(frame, 484, 498)) *
    (1 - easeInOut(prog(frame, EP06_TIMELINE.breakoutFrame - 4, EP06_TIMELINE.breakoutFrame + 18)));
  const linenOpacity = 0.038 * (1 - darkroomLinenMute);

  // ============================================================================
  // ACT 3B + ACT 3C · 破框跨入第二境《独处半窗 · 温热回响》→ 刮刀溶入第三境《穿叶晨光 · 喘息缝隙》→ 人的尺度闭环
  // ============================================================================
  const showAct3Oil = frame >= EP06_TIMELINE.breakoutFrame - 4 && frame <= EP06_TIMELINE.act4Start + 18;
  const breakoutSweep = prog(frame, EP06_TIMELINE.breakoutFrame - 4, EP06_TIMELINE.breakoutFrame + 26);
  const terraceTransitionStart = EP06_TIMELINE.terraceFrame - 14;
  const terraceTransitionEnd = EP06_TIMELINE.terraceFrame + 24;
  const showStudy = frame < terraceTransitionEnd + 4;
  const showTerrace = frame >= terraceTransitionStart;
  const terraceRevealSweep = prog(frame, terraceTransitionStart, terraceTransitionEnd);
  const act3OilExit = 1 - easeInOut(prog(frame, EP06_TIMELINE.act4Start - 2, EP06_TIMELINE.act4Start + 16));

  // ============================================================================
  // ACT 4 · 固定品牌终章（9:16 纵向大留白版 · 统一收束进 168px 双侧安全护栏 x=168..912）
  // ============================================================================
  const showAct4 = frame >= EP06_TIMELINE.act4Start - 4;
  const act4BgReveal = easeInOut(prog(frame, EP06_TIMELINE.act4Start - 4, EP06_TIMELINE.act4Start + 14));
  const haloScale = 0.78;
  const ringCx = 540;
  const ringCy = 635;
  const ringR = Math.round(334 * haloScale); // 261px，亮瓣外沿稳落 x ≈ 200..880
  const haloImgW = Math.round(1920 * haloScale); // 1498
  const haloImgH = Math.round(1080 * haloScale); // 842
  const haloImgLeft = Math.round(ringCx - haloImgW / 2); // -209
  const haloImgTop = Math.round(ringCy - 528.1 * haloScale); // 223

  const wreathGlowIn = easeOut(
    prog(frame, EP06_TIMELINE.wreathStartFrame + 6, EP06_TIMELINE.wreathEndFrame + 4),
  );
  const act4HaloGlowOp = (0.15 + Math.min(0.08, smoothEnergy * 0.12)) * wreathGlowIn;

  // 品牌落款精准承接 catMorphFrame 变身完成
  const lockupBase = EP06_TIMELINE.catMorphFrame + 32;
  const lockupWordmarkReveal = prog(frame, lockupBase, lockupBase + 54);
  const lockupWordmarkOp = easeOut(prog(frame, lockupBase - 2, lockupBase + 16));
  const lockupSubOp = easeOut(prog(frame, lockupBase + 28, lockupBase + 58));
  const lockupSubY = mix(10, 0, lockupSubOp);
  const lockupUrlOp = easeOut(prog(frame, lockupBase + 44, lockupBase + 76));
  const lockupUrlY = mix(10, 0, lockupUrlOp);
  const lockupUrlRuleW = mix(0, 42, lockupUrlOp);
  const lockupBeingOp = easeOut(prog(frame, lockupBase + 62, lockupBase + 92));

  // 终末画廊留灯（话音落净 outroEndFrame 后，烫金暖光仅沿网址笔画内部轻拂掠过）
  const sheenStart = EP06_TIMELINE.outroEndFrame + 6;
  const closingSheenT = prog(frame, sheenStart, sheenStart + 62);
  const closingSheenEnv =
    closingSheenT > 0.002 && closingSheenT < 0.998 ? Math.sin(closingSheenT * Math.PI) : 0;
  const closingSheenPos = mix(-32, 132, easeInOut(closingSheenT));

  const endFadeOut = easeInOut(prog(frame, EP06_TOTAL_FRAMES - 28, EP06_TOTAL_FRAMES));
  const whisperCap = getAct1WhisperCaption(frame);

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910", overflow: "hidden" }}>
      {/* ==================== ACT 1 · 暮色冷钴薄涂 × 灵魂发问 × 刮刀点燃庭院活画 + 书封主标题 ==================== */}
      {showAct1 && (
        <AbsoluteFill style={{ backgroundColor: "#090D16", overflow: "hidden" }}>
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
              startFrame={EP06_TIMELINE.brushStart}
              endFrame={EP06_TIMELINE.brushEnd}
              showOrbitSpark={false}
              canvasWidth={1080}
              canvasHeight={840}
              idPrefix="ep06v-open-oil"
              underwashLayer={
                <div style={{ position: "absolute", left: 0, top: -185, width: 1080, height: 1920 }}>
                  <VerticalEp06TurpentineUnderwash
                    frame={frame}
                    brushStart={EP06_TIMELINE.brushStart}
                    brushEnd={EP06_TIMELINE.brushEnd}
                  />
                </div>
              }
            >
              <VerticalEp06OilStage
                frame={frame}
                startFrame={144}
                topOverride={0}
                overlayInsideOil={
                  /* 彩蛋 1：0.00px 嵌套在 exp06 原画坐标系内，暖灯 (838, 636) 与热陶杯 (1024, 738) 蜜金微光 + 暖茶微尘 */
                  <CourtyardLanternTeacupEgg
                    frame={frame}
                    startFrame={226}
                    endFrame={304}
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
                height: 165,
                background:
                  "linear-gradient(to top, #090D16 0%, rgba(9, 13, 22, 0.86) 36%, rgba(9, 13, 22, 0.30) 70%, rgba(9, 13, 22, 0) 100%)",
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

          <VerticalGentleApertureField
            frame={frame}
            igniteFrame={EP06_TIMELINE.brushStart}
            exitFrame={304}
          />

          {/* 顶部缩微官网手写字标 + No. 06（稳居视频号顶栏安全区之下 y=176，双侧 168px 安全栏内） */}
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
                idPrefix="ep06v-openwm"
                opacity={0.94}
                revealProgress={eyebrowWmReveal}
              />
              <div style={{ width: 1, height: 15, marginTop: 4, background: "rgba(236, 204, 148, 0.36)" }} />
              <span
                style={{
                  fontFamily: FONT_EDITORIAL_ITALIC,
                  fontStyle: "italic",
                  fontSize: 18,
                  letterSpacing: "0.14em",
                  color: "rgba(243, 201, 122, 0.88)",
                  marginTop: 4,
                }}
              >
                No. 06
              </span>
            </div>
          )}

          {/* 开篇灵魂发问钩子「很多时候我会忍不住想，/ 人身上最可贵的，究竟是什么？」（双侧 168px 安全栏居中 y=860） */}
          {hookL1Op > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 168,
                right: 168,
                top: 860,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 20,
                transform: "translate3d(0, -50%, 0)",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  fontFamily: FONT_KAI,
                  fontSize: 40,
                  fontWeight: 400,
                  letterSpacing: `${mix(0.12, 0.085, hookL1In).toFixed(3)}em`,
                  color: "rgba(246, 239, 226, 0.92)",
                  textShadow: "0 6px 32px rgba(4, 6, 12, 0.95)",
                  opacity: hookL1Op,
                  transform: `translate3d(0, ${mix(10, 0, hookL1In).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                }}
              >
                很多时候我会忍不住想，
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 42,
                    fontWeight: 400,
                    letterSpacing: "0.085em",
                    color: "rgba(242, 234, 220, 0.92)",
                    textShadow: "0 6px 32px rgba(4, 6, 12, 0.96)",
                    opacity: hookL2Op,
                    transform: `translate3d(0, ${mix(8, 0, hookL2In).toFixed(2)}px, 0)`,
                    display: "inline-block",
                  }}
                >
                  人身上最可贵的，
                </span>
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 45,
                    fontWeight: 400,
                    letterSpacing: "0.09em",
                    color: "#F6CE82",
                    textShadow: "0 0 32px rgba(243, 201, 122, 0.44), 0 6px 32px rgba(4, 6, 12, 0.96)",
                    opacity: hookAccentOp,
                    transform: `translate3d(0, ${mix(8, 0, hookAccentIn).toFixed(2)}px, 0)`,
                    display: "inline-block",
                  }}
                >
                  究竟是什么
                </span>
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 42,
                    color: "rgba(236, 206, 148, 0.86)",
                    opacity: hookAccentOp,
                    display: "inline-block",
                  }}
                >
                  ？
                </span>
              </div>
            </div>
          )}

          {/* 油画下方黄金暗部无框书封反差主标题（严格对齐双侧 168px 安全栏 x=168..912） */}
          {titleOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 168,
                right: 168,
                top: 1082,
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
                    color: "#F3C97A",
                    textShadow: "0 2px 16px rgba(4, 6, 12, 0.9)",
                  }}
                >
                  No. 06
                </span>
                <div style={{ width: 24, height: 1, background: "rgba(236, 198, 130, 0.52)" }} />
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 12.5,
                    letterSpacing: "0.20em",
                    color: "rgba(228, 216, 192, 0.78)",
                  }}
                >
                  2026.12.09 · GENTLE EXPECTATION
                </span>
              </div>

              {/* 主句首行：「作为一个普通人，」霞鹜文楷暖金渐变大字（8字 50px 总宽 ~430px <= 744px） */}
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
                    fontSize: 50,
                    fontWeight: 400,
                    lineHeight: 1.2,
                    letterSpacing: "0.08em",
                    backgroundImage:
                      "linear-gradient(108deg, #FCF8EE 0%, #F7E6C4 54%, #EEC06E 100%)",
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                    WebkitTextFillColor: "transparent",
                    filter: "drop-shadow(0 5px 24px rgba(4, 6, 12, 0.94))",
                    display: "inline-block",
                  }}
                >
                  作为一个普通人
                </span>
                <span
                  style={{
                    fontFamily: FONT_SERIF_VF,
                    fontWeight: 250,
                    fontSize: 38,
                    color: "rgba(154, 198, 232, 0.86)",
                  }}
                >
                  ，
                </span>
              </div>

              {/* 主句次行：「对世界依然保有的温柔期待」清透暖白（12字 46px 总宽 ~590px <= 744px） */}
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
                    fontSize: 46,
                    fontWeight: 400,
                    lineHeight: 1.2,
                    letterSpacing: "0.065em",
                    color: "rgba(250, 245, 234, 0.96)",
                    textShadow: "0 5px 24px rgba(4, 6, 12, 0.94)",
                  }}
                >
                  对世界依然保有的温柔期待
                </span>
              </div>

              {/* 副句落点题眼：「留出一点喘息的缝隙」蜜金 + 暮岚钴蓝渐隐刮刀细线 */}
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
                    fontSize: 29,
                    letterSpacing: "0.16em",
                    color: "#B6D8EE",
                    textShadow:
                      "0 0 22px rgba(111, 154, 200, 0.38), 0 4px 20px rgba(4, 6, 12, 0.94)",
                  }}
                >
                  留出一点喘息的缝隙
                </span>
                <div
                  style={{
                    width: Number(titleKnifeW.toFixed(2)),
                    height: 2,
                    marginTop: 2,
                    background:
                      "linear-gradient(90deg, rgba(243, 201, 122, 0.92) 0%, rgba(142, 184, 220, 0.68) 64%, rgba(142, 184, 220, 0) 100%)",
                  }}
                />
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2A · 竖屏暗房「三句留白」 ==================== */}
      {showQuestions && (
        <VerticalEp06ThreeQuotesReel frame={frame} startFrame={304} endFrame={416} />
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
          {/* A) 手机阅读页 S06-P01-02 + S06-P02-01 蜜金笔刷静读（f486..f512 停在干净首帧待推门显影，f512 起播） */}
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
                startFrame={EP06_TIMELINE.darkroomStart}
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

              {/* 顶部播歌期间（f973..f1160）：自实测简介底沿 y=1312.38px 下方接住纯实暗房羽化幕（height: 600 -> 顶沿 y=1320px），零压标题与简介且 100% 盖净下方控台 */}
              {firstLyricCurtainOp > 0.004 && (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: 600,
                    background:
                      "linear-gradient(to top, #0B0A0C 0%, #0B0A0C 82%, rgba(11, 10, 12, 0.96) 92%, rgba(11, 10, 12, 0) 100%)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    paddingBottom: 235,
                    paddingLeft: 168,
                    paddingRight: 168,
                    gap: 12,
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
                        gap: 12,
                        opacity: firstLyricOp,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: FONT_MONO,
                          fontSize: 12.5,
                          letterSpacing: "0.26em",
                          color: "rgba(240, 210, 154, 0.82)",
                        }}
                      >
                        TRACK 06 · 《温热的回响》
                      </span>
                      <div
                        style={{
                          fontFamily: FONT_SERIF,
                          fontSize: 38,
                          fontWeight: 400,
                          lineHeight: 1.54,
                          letterSpacing: "0.09em",
                          textAlign: "center",
                          color: "rgba(250, 246, 236, 0.97)",
                          textShadow: "0 4px 24px rgba(4, 6, 12, 0.98)",
                          transform: `translate3d(0, ${mix(10, 0, firstLyricIn).toFixed(2)}px, 0)`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        <div>就算日子，仍有重担</div>
                        <div>世间喧闹，从未走远</div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </AbsoluteFill>
          )}

          {/* 彩蛋 2（540x960@2x 实测 0px 对齐）：从「人的尺度。」尾字 (683.05, 784.28) 轻扬蜜金星丝吻上黑胶落针点 (747.53, 525.77) */}
          <VerticalScaleToVinylThread
            frame={frame}
            launchFrame={949}
            arriveFrame={969}
            fadeEndFrame={983}
            startPt={[683.05, 784.28]}
            endPt={[747.53, 525.77]}
          />

          {/* 彩蛋：点开黑胶落针瞬间（实测 clip2 f21 -> comp f969），按 540x960@2x 实测封面矩形精确挖空 */}
          <VinylClickOilRipple
            frame={frame}
            clickFrame={969}
            coverRect={{ x: 272, y: 294, w: 439.53, h: 439.53 }}
            vinylStartX={592.37}
            vinylEndX={652.79}
            vinylY={513.77}
            vinylR={202.19}
            maxExpand={64}
            accentRgb="111, 154, 200"
          />

          {/* 彩蛋 3：「熄灯听画」期间顺微风拂过黑胶光晕外缘飘过透光真绿叶（0px 遮挡油画与同步歌词） */}
          <VerticalEp06LightsOutLeafEgg frame={frame} startFrame={1212} endFrame={1372} />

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
            enterFrame={528}
            exitFrame={942}
            position={{ top: 1210, left: 168 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="02 · VINYL"
            title="旋起《温热的回响》"
            enterFrame={983}
            exitFrame={1146}
            position={{ top: 246, left: 168 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="03 · IMMERSION"
            title="熄灯听画"
            enterFrame={1192}
            exitFrame={1374}
            position={{ top: 462, left: 168 }}
          />
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2B-入口 · 竖屏方案 A 暗房暖光门缝推门显影 ==================== */}
      {showDoorway && (
        <VerticalEp06PodcastDoorway
          frame={frame}
          startFrame={EP06_TIMELINE.doorwayStart}
          voiceStartFrame={EP06_TIMELINE.welcomeVoiceFrame}
          revealStartFrame={EP06_TIMELINE.doorRevealFrame}
          endFrame={518}
          voiceEnergy={smoothVoiceEnergy}
          headerLineY={226}
        />
      )}

      {/* ==================== ACT 3B + ACT 3C · 第二境《独处半窗》→ 刮刀溶流第三境《穿叶晨光》→ 人的尺度闭环 ==================== */}
      {showAct3Oil && (
        <ImpastoRevealWrapper
          id="ep06v-breakout"
          progress={breakoutSweep}
          direction="diag"
          seed={71}
          glowColor="rgba(248, 212, 144, 0.34)"
        >
          <AbsoluteFill
            style={{
              backgroundColor: "#090D16",
              opacity: act3OilExit,
              overflow: "hidden",
            }}
          >
            {/* 第二境（46.41 -- 58.91s）：原生 4:5 2K 厚涂油画《独处半窗 · 温热回响》 */}
            {showStudy && (
              <VerticalEp06SolitudeStudyStage
                frame={frame}
                startFrame={EP06_TIMELINE.breakoutFrame - 4}
                scaleLyricFrame={EP06_TIMELINE.scaleLyricFrame}
                endFrame={terraceTransitionEnd}
                energy={smoothEnergy}
              />
            )}

            {/* 第三境（58.91 -- 76.00s）：顺光影自左向右刮刀厚涂溶入《穿叶晨光 · 喘息缝隙》 */}
            {showTerrace && (
              <ImpastoRevealWrapper
                id="ep06v-terrace-reveal"
                progress={terraceRevealSweep}
                direction="ltr"
                seed={97}
                glowColor="rgba(246, 214, 150, 0.34)"
              >
                <VerticalEp06SunlitTerraceStage
                  frame={frame}
                  startFrame={terraceTransitionStart}
                  closureFrame={EP06_TIMELINE.closureFrame}
                  endFrame={EP06_TIMELINE.act4Start + 14}
                  energy={smoothEnergy}
                />
              </ImpastoRevealWrapper>
            )}

            {/* ACT 3B：破框高潮舞台（四段中英院线大字歌词顺 Chorus 1 丝滑交棒） */}
            <VerticalEp06ClimaxStage
              frame={frame}
              enterFrame={EP06_TIMELINE.breakoutFrame + 2}
              scaleLyricFrame={EP06_TIMELINE.scaleLyricFrame}
              terraceFrame={EP06_TIMELINE.terraceFrame}
              breatheFrame={EP06_TIMELINE.breatheFrame}
              exitFrame={EP06_TIMELINE.closureFrame + 4}
              energy={smoothEnergy}
              bands={bands}
            />

            {/* ACT 3C：收官咏叹「Soft as sunlight through the leaves」+ 人的尺度穿叶晨光闭环 */}
            <VerticalEp06HumanScaleClosure
              frame={frame}
              enterFrame={EP06_TIMELINE.closureFrame}
              exitFrame={EP06_TIMELINE.act4Start + 10}
              badgeAppearFrame={EP06_TIMELINE.catWakeFrame - 20}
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
            startFrame={EP06_TIMELINE.wreathStartFrame}
            endFrame={EP06_TIMELINE.wreathEndFrame}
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
                background: `radial-gradient(circle, rgba(244, 212, 156, ${act4HaloGlowOp.toFixed(3)}) 0%, rgba(126, 174, 212, ${(act4HaloGlowOp * 0.55).toFixed(3)}) 46%, rgba(0, 0, 0, 0) 74%)`,
                mixBlendMode: "screen",
                pointerEvents: "none",
              }}
            />
          )}

          <V8CatToTiasaileHalo
            frame={frame}
            catEnterFrame={EP06_TIMELINE.wreathEndFrame - 2}
            blinkBeatFrame={EP06_TIMELINE.blinkBeatFrame}
            morphFrame={EP06_TIMELINE.catMorphFrame}
            closingTwinkleFrame={EP06_TIMELINE.outroEndFrame + 10}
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
                idPrefix="ep06v-m4wm"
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
                    color: "rgba(232, 200, 146, 0.72)",
                  }}
                >
                  EP.06
                </span>
                <span
                  style={{
                    fontFamily: FONT_SERIF,
                    fontSize: 21,
                    letterSpacing: "0.06em",
                    color: "rgba(242, 234, 218, 0.88)",
                    textAlign: "center",
                    whiteSpace: "nowrap",
                  }}
                >
                  作为一个普通人，对这个世界依然保有的那一点温柔期待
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
        wakeFrame={EP06_TIMELINE.catWakeFrame}
        launchFrame={EP06_TIMELINE.arcLaunchFrame}
        arriveFrame={EP06_TIMELINE.wreathStartFrame}
        wreathEndFrame={EP06_TIMELINE.wreathEndFrame}
        ringCx={ringCx}
        ringCy={ringCy}
        ringR={ringR}
        startPt={V6_CAT_BADGE_PT}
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
