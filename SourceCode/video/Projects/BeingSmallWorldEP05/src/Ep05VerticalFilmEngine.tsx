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
  EP05_AUDIO_ENERGY,
  EP05_BAND_SPECTRUM,
  EP05_TIMELINE,
  EP05_TOTAL_FRAMES,
  EP05_VOICE_ENERGY,
} from "./audio-cues";
import {
  PostStormPlazaReflectionEgg,
  V5_CAT_BADGE_PT,
  VerticalEp05BoulevardWalkStage,
  VerticalEp05ClimaxStage,
  VerticalEp05EveningCrossroadStage,
  VerticalEp05EveningWindClosure,
  VerticalEp05LightsOutLeafEgg,
  VerticalEp05OilStage,
  VerticalEp05PodcastDoorway,
  VerticalEp05ThreeQuotesReel,
  VerticalEp05TurpentineUnderwash,
  VerticalShellRiftField,
  VerticalSparkToVinylThread,
} from "./Ep05VerticalComponents";

const V_READING_CLIP = {
  dir: "being-small-world-ep05/clips-v1080/clip01_v_reading",
  totalFrames: 486,
  fps: 30,
} as const;

const V_VINYL_LIGHTSOUT_CLIP = {
  dir: "being-small-world-ep05/clips-v1080/clip02_v_vinyl_lightsout",
  totalFrames: 546,
  fps: 30,
  // 实测 clip2 f21 -> comp f912 (点击黑胶落针 30.40s); clip2 f244 -> comp f1135 (点击熄灯听画 37.83s，误差 1 帧!)
  startFrame: 891,
} as const;

/** ACT 1 后半段独白极克制底栏字幕（竖屏安全区抬升避开视频号底部栏，与上方书封主标题留足净空） */
function getAct1WhisperCaption(frame: number): { text: string; opacity: number } {
  const segs = [
    { start: 98, end: 152, text: "如果要我诚实说一句，" },
    { start: 154, end: 234, text: "我并不想再经历第二个今年。" },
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
 * Being 的世界 · EP.05 竖屏视频号预告版（9:16 · 1080×1920 · 82.6s / 2478f @ 30fps）
 * - 100% 声学同源《风穿过肩膀》（F 大调纯钢琴 + 轻木吉他）与 EP.05 原声干声 S01/S05
 * - 三境雨后暮光长卷：第一境雨后石板广场 (exp05 中值稳骨活画) → 第二境晚风林荫街角 (Nano Banana 3 4:5 2K) → 第三境暮光开阔路口 (Nano Banana 3 4:5 2K)
 * - ACT 2B + 3A 采用方案 A 满屏原生手机暗房实拍（540×960@2.0x 精确 1080×1920，双侧 168px 全面屏安全栏）
 */
export const Ep05VerticalFilmEngine: React.FC<{ frame: number }> = ({ frame }) => {
  const safeIdx = Math.max(0, Math.min(EP05_AUDIO_ENERGY.length - 1, frame));
  const smoothEnergy = EP05_AUDIO_ENERGY[safeIdx] ?? 0.25;
  const smoothVoiceEnergy = EP05_VOICE_ENERGY[safeIdx] ?? 0;
  const bands = EP05_BAND_SPECTRUM[safeIdx] ?? [0.2, 0.2, 0.2, 0.2, 0.2];

  // ============================================================================
  // ACT 1 · 破云定锚与书封主标题（f0 -- f244 / 0.00s -- 8.13s）
  // ============================================================================
  const showAct1 = frame <= 246;
  const act1ExitFade = 1 - easeInOut(prog(frame, 224, 242));

  // 顶部缩微官网手写字标 + No. 05（稳居视频号顶栏安全区之下 y=176，双侧 168px 安全栏内）
  const eyebrowOp =
    easeOut(prog(frame, 2, 16)) * (1 - easeInOut(prog(frame, 118, 140)));
  const eyebrowWmReveal = easeOut(prog(frame, 2, 26));

  // 开篇共情钩子「累是真的，/ 不适感也非常真切。」
  const hookExit = 1 - easeInOut(prog(frame, 72, 90));
  const hookL1In = easeOut(prog(frame, 8, 22));
  const hookL2In = easeOut(prog(frame, 28, 44));
  const hookAccentIn = easeOut(prog(frame, 42, 58));
  const hookL1Op = hookL1In * hookExit;
  const hookL2Op = hookL2In * hookExit;
  const hookAccentOp = hookAccentIn * hookExit;

  // 香槟金星璇与三层刮刀油画随「非常真切。」(f80) 同步展开
  const spiralTrace = prog(frame, EP05_TIMELINE.brushStart, EP05_TIMELINE.brushEnd - 6);
  const spiralOp =
    easeOut(prog(frame, EP05_TIMELINE.brushStart - 2, EP05_TIMELINE.brushStart + 18)) * 0.56 * act1ExitFade;

  // 油画下方黄金暗部书封反差主标题四拍错帧入场
  const titleMetaIn = easeOut(prog(frame, 120, 142));
  const titleMainIn = easeOut(prog(frame, 128, 152));
  const titleSub1In = easeOut(prog(frame, 140, 164));
  const titleSub2In = easeOut(prog(frame, 152, 176));
  const titleOp = titleMetaIn * act1ExitFade;
  const titleKnifeW = mix(0, 132, easeOut(prog(frame, 158, 188)));

  // ============================================================================
  // ACT 2A · 竖屏暗房「三句留白」（f236 -- f348）
  // ============================================================================
  const showQuestions = frame >= 236 && frame <= 348;

  // ============================================================================
  // ACT 2B-入口 · 方案 A 竖屏暗房暖光门缝推门（f344 -- f446）
  // ============================================================================
  const showDoorway = frame >= 344 && frame <= 448;

  // ============================================================================
  // ACT 2B-静读 + ACT 3A · 原生 9:16 手机暗房两段无缝实拍（f414 -- f1426）
  //   - Clip 1（静读）：f414..f905（f414..f440 停在干净首帧待推门显影，f440 起播，f446 开口同步笔刷扫亮收官段 S05）
  //   - f895..f902（7 帧沉暗）+ f901..f909（8 帧浮明）：暗房先沉后起零重影切镜 + 彩蛋 2 金丝跨镜吻上黑胶
  //   - Clip 2（黑胶落针 -> 熄灯听画）：startFrame=891 -> f912 点落针 -> f1135 点熄灯听画
  // ============================================================================
  const showDarkroom = frame >= 414 && frame <= EP05_TIMELINE.breakoutFrame + 26;
  const darkroomIn = easeInOut(prog(frame, 414, 418));

  const switchOut = 1 - easeInOut(prog(frame, 895, 902));
  const switchIn = easeOut(prog(frame, 901, 909));
  const showReadingClip = frame >= 414 && frame <= 903;
  const showVinylClip = frame >= 901 && frame <= EP05_TIMELINE.breakoutFrame + 26;
  const readingShiftY = mix(0, -18, 1 - switchOut);
  const readingOp = switchOut;
  const vinylShiftY = mix(14, 0, switchIn);
  const vinylOp = switchIn;

  // 顶部黑胶播歌期间（f916..f1130）：EP05 双行标题使简介底沿落于 y=1312.38px，
  // 羽化幕精确锁 height=600（顶沿 y=1320px，零压简介且 100% 盖净下方 y>=1358px 控台），托起两行首句歌词！
  const firstLyricCurtainOp =
    easeOut(prog(frame, 916, 928)) * (1 - easeInOut(prog(frame, 1118, 1130)));
  const firstLyricIn = easeOut(prog(frame, 924, 938));
  const firstLyricOut = 1 - easeInOut(prog(frame, 1116, 1128));
  const firstLyricOp = Math.min(firstLyricIn, firstLyricOut);

  // 真 1:1 手机暗房 UI 期间退隐亚麻网格，破框进油画时平滑恢复
  const darkroomLinenMute =
    easeInOut(prog(frame, 412, 426)) *
    (1 - easeInOut(prog(frame, EP05_TIMELINE.breakoutFrame - 4, EP05_TIMELINE.breakoutFrame + 18)));
  const linenOpacity = 0.038 * (1 - darkroomLinenMute);

  // ============================================================================
  // ACT 3B + ACT 3C · 破框跨入第二境《晚风林荫街角》→ 顺晚风刮刀溶入第三境《暮光开阔路口》→ 晚风星火闭环
  // ============================================================================
  const showAct3Oil = frame >= EP05_TIMELINE.breakoutFrame - 4 && frame <= EP05_TIMELINE.act4Start + 18;
  const breakoutSweep = prog(frame, EP05_TIMELINE.breakoutFrame - 4, EP05_TIMELINE.breakoutFrame + 26);
  const crossroadTransitionStart = EP05_TIMELINE.crossroadFrame - 14;
  const crossroadTransitionEnd = EP05_TIMELINE.crossroadFrame + 24;
  const showBoulevard = frame < crossroadTransitionEnd + 4;
  const showCrossroad = frame >= crossroadTransitionStart;
  const crossroadRevealSweep = prog(frame, crossroadTransitionStart, crossroadTransitionEnd);
  const act3OilExit = 1 - easeInOut(prog(frame, EP05_TIMELINE.act4Start - 2, EP05_TIMELINE.act4Start + 16));

  // ============================================================================
  // ACT 4 · 固定品牌终章（9:16 纵向大留白版 · 统一收束进 168px 双侧安全护栏 x=168..912）
  // ============================================================================
  const showAct4 = frame >= EP05_TIMELINE.act4Start - 4;
  const act4BgReveal = easeInOut(prog(frame, EP05_TIMELINE.act4Start - 4, EP05_TIMELINE.act4Start + 14));
  const haloScale = 0.78;
  const ringCx = 540;
  const ringCy = 635;
  const ringR = Math.round(334 * haloScale); // 261px，亮瓣外沿稳落 x ≈ 200..880
  const haloImgW = Math.round(1920 * haloScale); // 1498
  const haloImgH = Math.round(1080 * haloScale); // 842
  const haloImgLeft = Math.round(ringCx - haloImgW / 2); // -209
  const haloImgTop = Math.round(ringCy - 528.1 * haloScale); // 223

  const wreathGlowIn = easeOut(
    prog(frame, EP05_TIMELINE.wreathStartFrame + 6, EP05_TIMELINE.wreathEndFrame + 4),
  );
  const act4HaloGlowOp = (0.15 + Math.min(0.08, smoothEnergy * 0.12)) * wreathGlowIn;

  // 品牌落款精准承接 catMorphFrame 变身完成
  const lockupBase = EP05_TIMELINE.catMorphFrame + 32;
  const lockupWordmarkReveal = prog(frame, lockupBase, lockupBase + 54);
  const lockupWordmarkOp = easeOut(prog(frame, lockupBase - 2, lockupBase + 16));
  const lockupSubOp = easeOut(prog(frame, lockupBase + 28, lockupBase + 58));
  const lockupSubY = mix(10, 0, lockupSubOp);
  const lockupUrlOp = easeOut(prog(frame, lockupBase + 44, lockupBase + 76));
  const lockupUrlY = mix(10, 0, lockupUrlOp);
  const lockupUrlRuleW = mix(0, 42, lockupUrlOp);
  const lockupBeingOp = easeOut(prog(frame, lockupBase + 62, lockupBase + 92));

  // 终末画廊留灯（话音落净 outroEndFrame 后，烫金暖光仅沿网址笔画内部轻拂掠过）
  const sheenStart = EP05_TIMELINE.outroEndFrame + 6;
  const closingSheenT = prog(frame, sheenStart, sheenStart + 62);
  const closingSheenEnv =
    closingSheenT > 0.002 && closingSheenT < 0.998 ? Math.sin(closingSheenT * Math.PI) : 0;
  const closingSheenPos = mix(-32, 132, easeInOut(closingSheenT));

  const endFadeOut = easeInOut(prog(frame, EP05_TOTAL_FRAMES - 28, EP05_TOTAL_FRAMES));
  const whisperCap = getAct1WhisperCaption(frame);

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910", overflow: "hidden" }}>
      {/* ==================== ACT 1 · 破云薄涂 × 共情钩子 × 刮刀点燃雨后广场活画 + 书封主标题 ==================== */}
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
              startFrame={EP05_TIMELINE.brushStart}
              endFrame={EP05_TIMELINE.brushEnd}
              showOrbitSpark={false}
              canvasWidth={1080}
              canvasHeight={840}
              idPrefix="ep05v-open-oil"
              underwashLayer={
                <div style={{ position: "absolute", left: 0, top: -185, width: 1080, height: 1920 }}>
                  <VerticalEp05TurpentineUnderwash
                    frame={frame}
                    brushStart={EP05_TIMELINE.brushStart}
                    brushEnd={EP05_TIMELINE.brushEnd}
                  />
                </div>
              }
            >
              <VerticalEp05OilStage
                frame={frame}
                startFrame={76}
                topOverride={0}
                overlayInsideOil={
                  /* 彩蛋 1：0.00px 嵌套在 exp05 原画坐标系内，湿石板镜面中央 (960, 868) 液态熔金涟漪 + 晚风微尘 */
                  <PostStormPlazaReflectionEgg
                    frame={frame}
                    startFrame={164}
                    endFrame={240}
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

          <VerticalShellRiftField
            frame={frame}
            igniteFrame={EP05_TIMELINE.brushStart}
            exitFrame={236}
          />

          {/* 顶部缩微官网手写字标 + No. 05（稳居视频号顶栏安全区之下 y=176，双侧 168px 安全栏内） */}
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
                idPrefix="ep05v-openwm"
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
                  color: "rgba(242, 204, 142, 0.88)",
                  marginTop: 4,
                }}
              >
                No. 05
              </span>
            </div>
          )}

          {/* 开篇共情钩子独白「累是真的，/ 不适感也非常真切。」（双侧 168px 安全栏居中 y=860） */}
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
                gap: 18,
                transform: "translate3d(0, -50%, 0)",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  fontFamily: FONT_KAI,
                  fontSize: 42,
                  fontWeight: 400,
                  letterSpacing: `${mix(0.14, 0.10, hookL1In).toFixed(3)}em`,
                  color: "rgba(246, 239, 226, 0.92)",
                  textShadow: "0 6px 32px rgba(4, 6, 12, 0.95)",
                  opacity: hookL1Op,
                  transform: `translate3d(0, ${mix(10, 0, hookL1In).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                }}
              >
                累是真的，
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
                    fontSize: 44,
                    fontWeight: 400,
                    letterSpacing: "0.11em",
                    color: "rgba(242, 234, 220, 0.92)",
                    textShadow: "0 6px 32px rgba(4, 6, 12, 0.96)",
                    opacity: hookL2Op,
                    transform: `translate3d(0, ${mix(8, 0, hookL2In).toFixed(2)}px, 0)`,
                    display: "inline-block",
                  }}
                >
                  不适感也
                </span>
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 48,
                    fontWeight: 400,
                    letterSpacing: "0.12em",
                    color: "#F6CE82",
                    textShadow: "0 0 32px rgba(242, 198, 124, 0.44), 0 6px 32px rgba(4, 6, 12, 0.96)",
                    opacity: hookAccentOp,
                    transform: `translate3d(0, ${mix(8, 0, hookAccentIn).toFixed(2)}px, 0)`,
                    display: "inline-block",
                  }}
                >
                  非常真切
                </span>
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 42,
                    color: "rgba(236, 206, 148, 0.84)",
                    opacity: hookL2Op,
                    display: "inline-block",
                  }}
                >
                  。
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
                    color: "#F2C67C",
                    textShadow: "0 2px 16px rgba(4, 6, 12, 0.9)",
                  }}
                >
                  No. 05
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
                  2026.12.09 · SHEDDING THE SHELL
                </span>
              </div>

              {/* 主句首行：「不想再来第二个今年，」霞鹜文楷暖金渐变大字（10字 50px 总宽 ~535px <= 744px） */}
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
                    letterSpacing: "0.07em",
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
                  不想再来第二个今年
                </span>
                <span
                  style={{
                    fontFamily: FONT_SERIF_VF,
                    fontWeight: 250,
                    fontSize: 38,
                    color: "rgba(154, 200, 230, 0.86)",
                  }}
                >
                  ，
                </span>
              </div>

              {/* 主句次行：「但旧壳子确实剥掉了」清透暮光白（9字 48px 总宽 ~468px <= 744px） */}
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
                    color: "rgba(250, 245, 234, 0.96)",
                    textShadow: "0 5px 24px rgba(4, 6, 12, 0.94)",
                  }}
                >
                  但旧壳子确实剥掉了
                </span>
              </div>

              {/* 副句落点题眼：「不设限，边走边看」破云金 + 暮岚天青渐隐刮刀细线 */}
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
                    fontSize: 30,
                    letterSpacing: "0.18em",
                    color: "#B4D8EE",
                    textShadow:
                      "0 0 22px rgba(104, 155, 196, 0.38), 0 4px 20px rgba(4, 6, 12, 0.94)",
                  }}
                >
                  不设限，边走边看
                </span>
                <div
                  style={{
                    width: Number(titleKnifeW.toFixed(2)),
                    height: 2,
                    marginTop: 2,
                    background:
                      "linear-gradient(90deg, rgba(242, 198, 124, 0.92) 0%, rgba(139, 187, 216, 0.68) 64%, rgba(139, 187, 216, 0) 100%)",
                  }}
                />
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2A · 竖屏暗房「三句留白」 ==================== */}
      {showQuestions && (
        <VerticalEp05ThreeQuotesReel frame={frame} startFrame={236} endFrame={348} />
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
          {/* A) 手机阅读页 S05-P01-01..02 熔金笔刷静读（f414..f440 停在干净首帧待推门显影，f440 起播） */}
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
                startFrame={EP05_TIMELINE.darkroomStart}
                frame={frame}
                speed={1.0}
              />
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

              {/* 顶部播歌期间（f916..f1130）：自实测简介底沿 y=1312.38px 下方接住纯实暗房羽化幕（height: 600 -> 顶沿 y=1320px），零压标题与简介且 100% 盖净下方控台 */}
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
                        TRACK 05 · 《风穿过肩膀》
                      </span>
                      <div
                        style={{
                          fontFamily: FONT_SERIF,
                          fontSize: 36,
                          fontWeight: 400,
                          lineHeight: 1.54,
                          letterSpacing: "0.08em",
                          textAlign: "center",
                          color: "rgba(250, 246, 236, 0.97)",
                          textShadow: "0 4px 24px rgba(4, 6, 12, 0.98)",
                          transform: `translate3d(0, ${mix(10, 0, firstLyricIn).toFixed(2)}px, 0)`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        <div>呼出一口气，心里多了余地</div>
                        <div>晚风吹过来，带着雨后气息</div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </AbsoluteFill>
          )}

          {/* 彩蛋 2（540x960@2x 实测 0px 对齐）：从「边走边看就好。」尾字 (683.05, 618.59) 轻扬晚风金丝吻上黑胶落针点 (747.53, 525.77) */}
          <VerticalSparkToVinylThread
            frame={frame}
            launchFrame={892}
            arriveFrame={912}
            fadeEndFrame={926}
            startPt={[683.05, 618.59]}
            endPt={[747.53, 525.77]}
          />

          {/* 彩蛋：点开黑胶落针瞬间（实测 clip2 f21 -> comp f912），按 540x960@2x 实测封面矩形精确挖空 */}
          <VinylClickOilRipple
            frame={frame}
            clickFrame={912}
            coverRect={{ x: 272, y: 294, w: 439.53, h: 439.53 }}
            vinylStartX={592.37}
            vinylEndX={652.67}
            vinylY={513.77}
            vinylR={202.19}
            maxExpand={64}
            accentRgb="104, 155, 196"
          />

          {/* 彩蛋 3：「熄灯听画」期间顺雨后晚风拂过黑胶光晕外缘飘过透光真绿叶（0px 遮挡油画与同步歌词） */}
          <VerticalEp05LightsOutLeafEgg frame={frame} startFrame={1182} endFrame={1348} />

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
            enterFrame={456}
            exitFrame={886}
            position={{ top: 1210, left: 168 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="02 · VINYL"
            title="旋起《风穿过肩膀》"
            enterFrame={926}
            exitFrame={1116}
            position={{ top: 246, left: 168 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="03 · IMMERSION"
            title="熄灯听画"
            enterFrame={1160}
            exitFrame={1378}
            position={{ top: 462, left: 168 }}
          />
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2B-入口 · 竖屏方案 A 暗房暖光门缝推门显影 ==================== */}
      {showDoorway && (
        <VerticalEp05PodcastDoorway
          frame={frame}
          startFrame={EP05_TIMELINE.doorwayStart}
          voiceStartFrame={EP05_TIMELINE.welcomeVoiceFrame}
          revealStartFrame={EP05_TIMELINE.doorRevealFrame}
          endFrame={446}
          voiceEnergy={smoothVoiceEnergy}
          headerLineY={226}
        />
      )}

      {/* ==================== ACT 3B + ACT 3C · 第二境《晚风林荫街角》→ 刮刀溶流第三境《暮光开阔路口》→ 晚风星火闭环 ==================== */}
      {showAct3Oil && (
        <ImpastoRevealWrapper
          id="ep05v-breakout"
          progress={breakoutSweep}
          direction="diag"
          seed={67}
          glowColor="rgba(248, 212, 144, 0.34)"
        >
          <AbsoluteFill
            style={{
              backgroundColor: "#090D16",
              opacity: act3OilExit,
              overflow: "hidden",
            }}
          >
            {/* 第二境（46.66 -- 62.40s）：原生 4:5 2K 厚涂油画《晚风林荫街角 · 敞怀听风》 */}
            {showBoulevard && (
              <VerticalEp05BoulevardWalkStage
                frame={frame}
                startFrame={EP05_TIMELINE.breakoutFrame - 4}
                notesFrame={EP05_TIMELINE.notesFrame}
                endFrame={crossroadTransitionEnd}
                energy={smoothEnergy}
              />
            )}

            {/* 第三境（62.40 -- 72.00s）：顺晚风自左向右刮刀厚涂溶入《暮光开阔路口 · 火花点亮》 */}
            {showCrossroad && (
              <ImpastoRevealWrapper
                id="ep05v-crossroad-reveal"
                progress={crossroadRevealSweep}
                direction="ltr"
                seed={89}
                glowColor="rgba(164, 208, 238, 0.32)"
              >
                <VerticalEp05EveningCrossroadStage
                  frame={frame}
                  startFrame={crossroadTransitionStart}
                  closureFrame={EP05_TIMELINE.closureFrame}
                  endFrame={EP05_TIMELINE.act4Start + 14}
                  energy={smoothEnergy}
                />
              </ImpastoRevealWrapper>
            )}

            {/* ACT 3B：破框高潮舞台（三段院线大字歌词顺 Chorus 1 丝滑交棒） */}
            <VerticalEp05ClimaxStage
              frame={frame}
              enterFrame={EP05_TIMELINE.breakoutFrame + 2}
              notesFrame={EP05_TIMELINE.notesFrame}
              crossroadFrame={EP05_TIMELINE.crossroadFrame}
              exitFrame={EP05_TIMELINE.closureFrame + 4}
              energy={smoothEnergy}
              bands={bands}
            />

            {/* ACT 3C：收官句「前路这么长，边走边看晴朗」+ 晚风星火开阔光弧闭环 */}
            <VerticalEp05EveningWindClosure
              frame={frame}
              enterFrame={EP05_TIMELINE.closureFrame}
              exitFrame={EP05_TIMELINE.act4Start + 10}
              badgeAppearFrame={EP05_TIMELINE.catWakeFrame - 20}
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
            startFrame={EP05_TIMELINE.wreathStartFrame}
            endFrame={EP05_TIMELINE.wreathEndFrame}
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
            catEnterFrame={EP05_TIMELINE.wreathEndFrame - 2}
            blinkBeatFrame={EP05_TIMELINE.blinkBeatFrame}
            morphFrame={EP05_TIMELINE.catMorphFrame}
            closingTwinkleFrame={EP05_TIMELINE.outroEndFrame + 10}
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
                idPrefix="ep05v-m4wm"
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
                  EP.05
                </span>
                <span
                  style={{
                    fontFamily: FONT_SERIF,
                    fontSize: 22.5,
                    letterSpacing: "0.10em",
                    color: "rgba(242, 234, 218, 0.88)",
                    textAlign: "center",
                    whiteSpace: "nowrap",
                  }}
                >
                  不想再来第二个今年，但旧壳子确实剥掉了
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
        wakeFrame={EP05_TIMELINE.catWakeFrame}
        launchFrame={EP05_TIMELINE.arcLaunchFrame}
        arriveFrame={EP05_TIMELINE.wreathStartFrame}
        wreathEndFrame={EP05_TIMELINE.wreathEndFrame}
        ringCx={ringCx}
        ringCy={ringCy}
        ringR={ringR}
        startPt={V5_CAT_BADGE_PT}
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
