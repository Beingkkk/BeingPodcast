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
  EP02_AUDIO_ENERGY,
  EP02_BAND_SPECTRUM,
  EP02_TIMELINE,
  EP02_TOTAL_FRAMES,
  EP02_VOICE_ENERGY,
} from "./audio-cues";
import {
  TerraceHeatAndLampsEgg,
  V2_CAT_BADGE_PT,
  VerticalDoorToVinylThread,
  VerticalEp02AmberWildernessStage,
  VerticalEp02ClimaxStage,
  VerticalEp02FrostShoreStage,
  VerticalEp02LightsOutLeafEgg,
  VerticalEp02OilStage,
  VerticalEp02PodcastDoorway,
  VerticalEp02ThermalClosure,
  VerticalEp02ThreeQuotesReel,
  VerticalEp02TurpentineUnderwash,
  VerticalThermalSplitField,
} from "./Ep02VerticalComponents";

const V_READING_CLIP = {
  dir: "being-small-world-ep02/clips-v1080/clip01_v_reading",
  totalFrames: 300,
  fps: 30,
} as const;

const V_VINYL_LIGHTSOUT_CLIP = {
  dir: "being-small-world-ep02/clips-v1080/clip02_v_vinyl_lightsout",
  totalFrames: 390,
  fps: 30,
  // clip2 f20 -> comp f867 (点击黑胶落针 16.42s); clip2 f155 -> comp f1002 (点击熄灯听画 33.40s)
  startFrame: 847,
} as const;

/** ACT 1 后半段独白极克制底栏字幕（竖屏安全区抬升避开视频号底部栏，与上方书封主标题留足 250px 净空） */
function getAct1WhisperCaption(frame: number): { text: string; opacity: number } {
  const segs = [
    { start: 112, end: 204, text: "周围却安静得像什么都没有发生，" },
    { start: 206, end: 294, text: "久了，话到嘴边也就咽回去了。" },
  ];
  for (const seg of segs) {
    if (frame >= seg.start && frame <= seg.end) {
      const fi = easeOut(prog(frame, seg.start, seg.start + 14));
      const fo = 1 - easeInOut(prog(frame, seg.end - 16, seg.end));
      return { text: seg.text, opacity: Math.min(fi, fo) };
    }
  }
  return { text: "", opacity: 0 };
}

/**
 * Being 的世界 · EP.02 竖屏视频号预告版（9:16 · 1080×1920 · 70.0s / 2100f @ 30fps）
 * - 100% 声学同源《静默热浪》与 EP.02 干声 S02/S04，外部 AIGC 消耗 $0 / 0 点数
 * - 唯一视觉母题：双温场域的静默热浪（左熔琥珀 #E29D52 × 右暮蓝 #596C89）→ 眼前已敞开的门 → 各自守夜的远处孤灯
 * - ACT 2B + 3A 采用方案 A 满屏原生手机暗房实拍（360×640@3x 精确 1080×1920，安全区注入零压字）
 */
export const Ep02VerticalFilmEngine: React.FC<{ frame: number }> = ({ frame }) => {
  const safeIdx = Math.max(0, Math.min(EP02_AUDIO_ENERGY.length - 1, frame));
  const smoothEnergy = EP02_AUDIO_ENERGY[safeIdx] ?? 0.25;
  const smoothVoiceEnergy = EP02_VOICE_ENERGY[safeIdx] ?? 0;
  const bands = EP02_BAND_SPECTRUM[safeIdx] ?? [0.2, 0.2, 0.2, 0.2, 0.2];

  // ============================================================================
  // ACT 1 · 暮城热浪与书封定锚（f0 -- f328 / 0.00s -- 10.93s）
  // ============================================================================
  const showAct1 = frame <= 328;
  const act1ExitFade = 1 - easeInOut(prog(frame, 306, 326));

  // 顶部缩微官网手写字标 + No. 02（稳居视频号顶栏安全区之下 y=162）
  const eyebrowOp =
    easeOut(prog(frame, 2, 18)) * (1 - easeInOut(prog(frame, 148, 174)));
  const eyebrowWmReveal = easeOut(prog(frame, 2, 30));

  // 开篇共情钩子「你心里正为一种 / 新的可能性发热，」
  const hookExit = 1 - easeInOut(prog(frame, 94, 112));
  const hookL1In = easeOut(prog(frame, 14, 32));
  const hookL2In = easeOut(prog(frame, 36, 56));
  const hookHeatIn = easeOut(prog(frame, 58, 78));
  const hookL1Op = hookL1In * hookExit;
  const hookL2Op = hookL2In * hookExit;
  const hookHeatOp = hookHeatIn * hookExit;

  // 香槟金星璇与三层刮刀油画随「发热」(f104) 同步展开
  const spiralTrace = prog(frame, EP02_TIMELINE.brushStart, EP02_TIMELINE.brushEnd - 6);
  const spiralOp = easeOut(prog(frame, EP02_TIMELINE.brushStart - 2, EP02_TIMELINE.brushStart + 20)) * 0.56 * act1ExitFade;

  // 油画下方黄金暗部书封反差主标题四拍错帧入场
  const titleMetaIn = easeOut(prog(frame, 152, 174));
  const titleMainIn = easeOut(prog(frame, 160, 186));
  const titleSub1In = easeOut(prog(frame, 172, 198));
  const titleSub2In = easeOut(prog(frame, 184, 212));
  const titleOp = titleMetaIn * act1ExitFade;
  const titleKnifeW = mix(0, 148, easeOut(prog(frame, 192, 222)));

  // ============================================================================
  // ACT 2A · 竖屏暗房「三句留白」（f316 -- f448）
  // ============================================================================
  const showQuestions = frame >= 316 && frame <= 448;

  // ============================================================================
  // ACT 2B-入口 · 方案 A 竖屏暗房暖光门缝推门（f444 -- f592）
  // ============================================================================
  const showDoorway = frame >= 444 && frame <= 592;

  // ============================================================================
  // ACT 2B-静读 + ACT 3A · 原生 9:16 手机暗房两段无缝实拍（f556 -- f1276）
  //   - Clip 1（静读）：f556..f856（f556..f594 停在干净首帧待门推开，f594 起播，f603 开口同步笔刷扫亮「当一扇门已经在我眼前打开」）
  //   - f848..f855（7 帧沉暗）+ f854..f862（8 帧浮明）：暗房先沉后起零重影切镜 + 彩蛋 2 金丝跨镜向上牵引
  //   - Clip 2（黑胶落针 -> 熄灯听画）：startFrame=847 -> f867 点落针 -> f1050 点熄灯听画
  // ============================================================================
  const showDarkroom = frame >= 556 && frame <= EP02_TIMELINE.breakoutFrame + 24;
  const darkroomIn = easeInOut(prog(frame, 556, 560));

  const switchOut = 1 - easeInOut(prog(frame, 848, 855));
  const switchIn = easeOut(prog(frame, 854, 862));
  const showReadingClip = frame >= 556 && frame <= 856;
  const showVinylClip = frame >= 854 && frame <= EP02_TIMELINE.breakoutFrame + 24;
  const readingShiftY = mix(0, -18, 1 - switchOut);
  const readingOp = switchOut;
  const vinylShiftY = mix(14, 0, switchIn);
  const vinylOp = switchIn;

  // 顶部黑胶播歌期间（f884..f998）在主标题下方用实黑暗房羽化幕自然托起第一句清唱歌词，熄灯前 4 帧退净交棒原生歌词
  const firstLyricIn = easeOut(prog(frame, 884, 902));
  const firstLyricOut = 1 - easeInOut(prog(frame, 986, 998));
  const firstLyricOp = Math.min(firstLyricIn, firstLyricOut);

  // 真 1:1 手机暗房 UI 期间退隐亚麻网格，破框进油画时平滑恢复
  const darkroomLinenMute =
    easeInOut(prog(frame, 554, 568)) * (1 - easeInOut(prog(frame, EP02_TIMELINE.breakoutFrame - 4, EP02_TIMELINE.breakoutFrame + 18)));
  const linenOpacity = 0.038 * (1 - darkroomLinenMute);

  // ============================================================================
  // ACT 3B + ACT 3C · 破框跨入第二境《琥珀旷野》→ 顺晚风刮刀溶入第三境《新岸薄霜》→ 双温孤灯闭环
  // ============================================================================
  const showAct3Oil = frame >= EP02_TIMELINE.breakoutFrame - 4 && frame <= EP02_TIMELINE.act4Start + 18;
  const breakoutSweep = prog(frame, EP02_TIMELINE.breakoutFrame - 4, EP02_TIMELINE.breakoutFrame + 26);
  const shoreTransitionStart = EP02_TIMELINE.windEaseFrame - 14;
  const shoreTransitionEnd = EP02_TIMELINE.windEaseFrame + 24;
  const showWilderness = frame < shoreTransitionEnd + 4;
  const showFrostShore = frame >= shoreTransitionStart;
  const shoreRevealSweep = prog(frame, shoreTransitionStart, shoreTransitionEnd);
  const act3OilExit = 1 - easeInOut(prog(frame, EP02_TIMELINE.act4Start - 2, EP02_TIMELINE.act4Start + 16));

  // ============================================================================
  // ACT 4 · 固定品牌终章（9:16 纵向大留白版 · 100% 沿用 V8.4 莫奈光环 × 顶叶真猫 × 通栏网址）
  // ============================================================================
  const showAct4 = frame >= EP02_TIMELINE.act4Start - 4;
  const act4BgReveal = easeInOut(prog(frame, EP02_TIMELINE.act4Start - 4, EP02_TIMELINE.act4Start + 14));
  const haloScale = 0.88;
  const ringCx = 540;
  const ringCy = 648;
  const ringR = Math.round(334 * haloScale); // 294px
  const haloImgW = Math.round(1920 * haloScale); // 1690
  const haloImgH = Math.round(1080 * haloScale); // 950
  const haloImgLeft = Math.round(ringCx - haloImgW / 2); // -305
  const haloImgTop = Math.round(ringCy - 528.1 * haloScale); // 183

  const wreathGlowIn = easeOut(
    prog(frame, EP02_TIMELINE.wreathStartFrame + 6, EP02_TIMELINE.wreathEndFrame + 4),
  );
  const act4HaloGlowOp = (0.15 + Math.min(0.08, smoothEnergy * 0.12)) * wreathGlowIn;

  // 品牌落款精准承接 catMorphFrame 变身完成
  const lockupBase = EP02_TIMELINE.catMorphFrame + 32;
  const lockupWordmarkReveal = prog(frame, lockupBase, lockupBase + 54);
  const lockupWordmarkOp = easeOut(prog(frame, lockupBase - 2, lockupBase + 16));
  const lockupSubOp = easeOut(prog(frame, lockupBase + 28, lockupBase + 58));
  const lockupSubY = mix(10, 0, lockupSubOp);
  const lockupUrlOp = easeOut(prog(frame, lockupBase + 44, lockupBase + 76));
  const lockupUrlY = mix(10, 0, lockupUrlOp);
  const lockupUrlRuleW = mix(0, 56, lockupUrlOp);
  const lockupBeingOp = easeOut(prog(frame, lockupBase + 62, lockupBase + 92));

  // 终末画廊留灯（话音落净 outroEndFrame 后，烫金暖光仅沿网址笔画内部轻拂掠过）
  const sheenStart = EP02_TIMELINE.outroEndFrame + 6;
  const closingSheenT = prog(frame, sheenStart, sheenStart + 62);
  const closingSheenEnv =
    closingSheenT > 0.002 && closingSheenT < 0.998 ? Math.sin(closingSheenT * Math.PI) : 0;
  const closingSheenPos = mix(-32, 132, easeInOut(closingSheenT));

  const endFadeOut = easeInOut(prog(frame, EP02_TOTAL_FRAMES - 28, EP02_TOTAL_FRAMES));
  const whisperCap = getAct1WhisperCaption(frame);

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910", overflow: "hidden" }}>
      {/* ==================== ACT 1 · 双温薄涂 × 热浪钩子 × 刮刀点燃露台活画 + 书封主标题 ==================== */}
      {showAct1 && (
        <AbsoluteFill style={{ backgroundColor: "#090D16", overflow: "hidden" }}>
          {/* 1) 三层刮刀油画笔触精准凝聚在中上部露台活画窗内逐笔点燃（绝不溢到下方主标题暗部） */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 170,
              width: 1080,
              height: 930,
              overflow: "hidden",
            }}
          >
            <OpeningOilBrushReveal
              frame={frame}
              startFrame={EP02_TIMELINE.brushStart}
              endFrame={EP02_TIMELINE.brushEnd}
              showOrbitSpark={false}
              canvasWidth={1080}
              canvasHeight={930}
              idPrefix="ep02v-open-oil"
              underwashLayer={
                <div style={{ position: "absolute", left: 0, top: -170, width: 1080, height: 1920 }}>
                  <VerticalEp02TurpentineUnderwash
                    frame={frame}
                    brushStart={EP02_TIMELINE.brushStart}
                    brushEnd={EP02_TIMELINE.brushEnd}
                  />
                </div>
              }
            >
              <VerticalEp02OilStage
                frame={frame}
                startFrame={0}
                topOverride={0}
                overlayInsideOil={
                  /* 彩蛋 1：直接嵌套在 exp02 1920x1080 原图同坐标系，0.00px 咬合左门暖雾与右城三灯！ */
                  <TerraceHeatAndLampsEgg
                    frame={frame}
                    startFrame={204}
                    endFrame={306}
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
                height: 165,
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
                height: 215,
                background:
                  "linear-gradient(to top, #090D16 0%, rgba(9, 13, 22, 0.88) 38%, rgba(9, 13, 22, 0.36) 72%, rgba(9, 13, 22, 0) 100%)",
                pointerEvents: "none",
              }}
            />
          </div>

          {/* 2) 香槟金星璇 */}
          <CelestialSpiralLayer
            frame={frame}
            traceProgress={spiralTrace}
            opacity={spiralOp}
            cx={600}
            cy={600}
            scale={0.72}
          />

          {/* 3) 双温场域微标线：左熔琥珀热浪 ↔ 右暮蓝孤城，随「发热」(f104) 点燃门缘 */}
          <VerticalThermalSplitField
            frame={frame}
            igniteFrame={EP02_TIMELINE.brushStart}
            exitFrame={306}
          />

          {/* 4) 顶部缩微官网手写字标 + No. 02 */}
          {eyebrowOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                top: 162,
                left: 0,
                right: 0,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 14,
                opacity: eyebrowOp * 0.84,
                pointerEvents: "none",
              }}
            >
              <V8Wordmark
                width={142}
                idPrefix="ep02v-openwm"
                opacity={0.94}
                revealProgress={eyebrowWmReveal}
              />
              <div style={{ width: 1, height: 15, marginTop: 4, background: "rgba(226, 198, 148, 0.36)" }} />
              <span
                style={{
                  fontFamily: FONT_EDITORIAL_ITALIC,
                  fontStyle: "italic",
                  fontSize: 19,
                  letterSpacing: "0.14em",
                  color: "rgba(232, 202, 148, 0.88)",
                  marginTop: 4,
                }}
              >
                No. 02
              </span>
            </div>
          )}

          {/* 5) 开篇共情钩子独白「你心里正为一种 / 新的可能性发热，」（黄金居中 y=880） */}
          {hookL1Op > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 84,
                right: 84,
                top: 875,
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
                  fontSize: 44,
                  fontWeight: 400,
                  letterSpacing: `${mix(0.20, 0.16, hookL1In).toFixed(3)}em`,
                  color: "rgba(244, 236, 222, 0.92)",
                  textShadow: "0 6px 32px rgba(4, 6, 12, 0.95)",
                  opacity: hookL1Op,
                  transform: `translate3d(0, ${mix(10, 0, hookL1In).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                }}
              >
                你心里正为一种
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
                    fontSize: 48,
                    fontWeight: 400,
                    letterSpacing: "0.15em",
                    color: "rgba(246, 239, 226, 0.95)",
                    textShadow: "0 6px 32px rgba(4, 6, 12, 0.95)",
                    opacity: hookL2Op,
                    transform: `translate3d(0, ${mix(10, 0, hookL2In).toFixed(2)}px, 0)`,
                    display: "inline-block",
                  }}
                >
                  新的可能性
                </span>
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 56,
                    fontWeight: 400,
                    letterSpacing: "0.16em",
                    color: "#F6BE74",
                    textShadow: "0 0 32px rgba(236, 158, 72, 0.46), 0 6px 32px rgba(4, 6, 12, 0.96)",
                    opacity: hookHeatOp,
                    transform: `translate3d(0, ${mix(8, 0, hookHeatIn).toFixed(2)}px, 0)`,
                    display: "inline-block",
                  }}
                >
                  发热
                </span>
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 48,
                    color: "rgba(232, 196, 136, 0.84)",
                    opacity: hookHeatOp,
                    display: "inline-block",
                  }}
                >
                  ，
                </span>
              </div>
            </div>
          )}

          {/* 6) 油画下方黄金暗部无框书封反差主标题（y = 1130..1410，与底部字幕留足 250px 净空） */}
          {titleOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 108,
                right: 132,
                top: 1130,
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
                  gap: 14,
                  marginBottom: 22,
                  opacity: titleMetaIn,
                  transform: `translate3d(0, ${mix(8, 0, titleMetaIn).toFixed(2)}px, 0)`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_EDITORIAL_ITALIC,
                    fontStyle: "italic",
                    fontSize: 28,
                    letterSpacing: "0.06em",
                    color: "#E8B772",
                    textShadow: "0 2px 16px rgba(4, 6, 12, 0.9)",
                  }}
                >
                  No. 02
                </span>
                <div style={{ width: 28, height: 1, background: "rgba(226, 182, 124, 0.52)" }} />
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 13.5,
                    letterSpacing: "0.24em",
                    color: "rgba(224, 210, 186, 0.78)",
                  }}
                >
                  2026.12.06 · SILENT HEATWAVE
                </span>
              </div>

              {/* 主句：霞鹜文楷「兴奋与孤独之间」象牙香槟微渐变 */}
              <div
                style={{
                  opacity: titleMainIn,
                  transform: `translate3d(0, ${mix(12, 0, titleMainIn).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                  marginBottom: 16,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 66,
                    fontWeight: 400,
                    lineHeight: 1.22,
                    letterSpacing: "0.09em",
                    backgroundImage:
                      "linear-gradient(108deg, #FCF7EC 0%, #F5E6CA 54%, #E6B978 100%)",
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                    WebkitTextFillColor: "transparent",
                    filter: "drop-shadow(0 5px 24px rgba(4, 6, 12, 0.94))",
                    display: "inline-block",
                  }}
                >
                  兴奋与孤独之间
                </span>
              </div>

              {/* 副句上行：收轻极细宋「AI 改变了我，」 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 10,
                  marginBottom: 12,
                  paddingLeft: 2,
                  opacity: titleSub1In,
                  transform: `translate3d(0, ${mix(10, 0, titleSub1In).toFixed(2)}px, 0)`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_EDITORIAL_ITALIC,
                    fontStyle: "italic",
                    fontSize: 38,
                    letterSpacing: "0.08em",
                    color: "rgba(210, 224, 240, 0.88)",
                    textShadow: "0 3px 18px rgba(4, 6, 12, 0.9)",
                  }}
                >
                  AI
                </span>
                <span
                  style={{
                    fontFamily: FONT_SERIF_VF,
                    fontWeight: 250,
                    fontSize: 34,
                    letterSpacing: "0.18em",
                    color: "rgba(222, 230, 240, 0.84)",
                    textShadow: "0 3px 18px rgba(4, 6, 12, 0.9)",
                  }}
                >
                  改变了我，
                </span>
              </div>

              {/* 副句落点题眼：「但我不敢劝你跟上」暖熔琥珀金 + 双温渐隐刮刀细线 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  paddingLeft: 2,
                  opacity: titleSub2In,
                  transform: `translate3d(0, ${mix(8, 0, titleSub2In).toFixed(2)}px, 0)`,
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_KAI,
                    fontSize: 42,
                    fontWeight: 400,
                    letterSpacing: "0.14em",
                    color: "#F4C278",
                    textShadow:
                      "0 0 24px rgba(232, 162, 82, 0.36), 0 4px 22px rgba(4, 6, 12, 0.94)",
                  }}
                >
                  但我不敢劝你跟上
                </span>
                <div
                  style={{
                    width: Number(titleKnifeW.toFixed(2)),
                    height: 2,
                    marginTop: 4,
                    background:
                      "linear-gradient(90deg, rgba(236, 172, 92, 0.90) 0%, rgba(114, 152, 194, 0.58) 64%, rgba(114, 152, 194, 0) 100%)",
                  }}
                />
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2A · 竖屏暗房「三句留白」 ==================== */}
      {showQuestions && (
        <VerticalEp02ThreeQuotesReel frame={frame} startFrame={316} endFrame={448} />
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
          {/* A) 手机阅读页 S04-P02-02 琥珀笔刷静读（f556..f594 停在干净首帧待推门显影，f594 起播） */}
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
                startFrame={EP02_TIMELINE.darkroomStart}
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

              {/* 顶部播歌期间（f884..f1046）：自两行主标题下方柔和接住实黑暗房幕，零压主标题且盖净简介区 */}
              {firstLyricOp > 0.004 && (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: 416,
                    background:
                      "linear-gradient(to top, #0B0A0C 0%, #0B0A0C 78%, rgba(11, 10, 12, 0.92) 90%, rgba(11, 10, 12, 0) 100%)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    paddingBottom: 196,
                    paddingLeft: 96,
                    paddingRight: 116,
                    gap: 10,
                    opacity: firstLyricOp,
                    pointerEvents: "none",
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 13,
                      letterSpacing: "0.28em",
                      color: "rgba(232, 200, 146, 0.78)",
                    }}
                  >
                    TRACK 02 · 《静默热浪》
                  </span>
                  <div
                    style={{
                      fontFamily: FONT_SERIF,
                      fontSize: 39,
                      fontWeight: 400,
                      lineHeight: 1.46,
                      letterSpacing: "0.10em",
                      textAlign: "center",
                      color: "rgba(250, 245, 234, 0.97)",
                      textShadow: "0 4px 24px rgba(4, 6, 12, 0.98)",
                      transform: `translate3d(0, ${mix(10, 0, firstLyricIn).toFixed(2)}px, 0)`,
                    }}
                  >
                    <div>风从更高的地方</div>
                    <div>缓缓吹来</div>
                  </div>
                </div>
              )}
            </AbsoluteFill>
          )}

          {/* 彩蛋 2（DOM Range 实测 0px 对齐）：从「走进去看看。」尾端 (658, 777) 轻扬熔琥珀金丝吻上黑胶落针点 (827, 747) */}
          <VerticalDoorToVinylThread
            frame={frame}
            launchFrame={845}
            arriveFrame={869}
            fadeEndFrame={881}
            startPt={[658, 777]}
            endPt={[827, 747]}
          />

          {/* 彩蛋：点开黑胶落针瞬间（实测 clip2 f20 -> comp f867），按 1080x1920 实测封面矩形精确挖空，熔琥珀 × 暮蓝双色涟漪 */}
          <VinylClickOilRipple
            frame={frame}
            clickFrame={869}
            coverRect={{ x: 120, y: 399, w: 659.28, h: 659.28 }}
            vinylStartX={600.56}
            vinylEndX={690.78}
            vinylY={728.64}
            vinylR={303.28}
            maxExpand={92}
            accentRgb="98, 128, 168"
          />

          {/* 彩蛋 3：「熄灯听画」期间顺晚风拂过黑胶光晕外缘飘过暮风真绿叶（0px 遮挡油画与同步歌词） */}
          <VerticalEp02LightsOutLeafEgg frame={frame} startFrame={1044} endFrame={1156} />

          {/* 极轻暗房四周光学收晕 */}
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 92% 88% at 50% 46%, rgba(8, 8, 12, 0) 62%, rgba(6, 7, 11, 0.40) 100%)",
              pointerEvents: "none",
            }}
          />

          {/* 克制无框暗房展签（01 落于 Being 落款下方纯暗留白区 y=1346，02/03 落于封面顶上方纯暗空区，100% 零遮字） */}
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="01 · READING"
            title="随笔刷静读"
            enterFrame={602}
            exitFrame={838}
            position={{ top: 1346, left: 108 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="02 · VINYL"
            title="旋起《静默热浪》"
            enterFrame={882}
            exitFrame={982}
            position={{ top: 288, left: 108 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="03 · IMMERSION"
            title="熄灯听画"
            enterFrame={1026}
            exitFrame={1172}
            position={{ top: 264, left: 108 }}
          />
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2B-入口 · 竖屏方案 A 暗房暖光门缝推门显影 ==================== */}
      {showDoorway && (
        <VerticalEp02PodcastDoorway
          frame={frame}
          startFrame={EP02_TIMELINE.doorwayStart}
          voiceStartFrame={EP02_TIMELINE.welcomeVoiceFrame}
          revealStartFrame={EP02_TIMELINE.doorRevealFrame}
          endFrame={588}
          voiceEnergy={smoothVoiceEnergy}
          headerLineY={273}
        />
      )}

      {/* ==================== ACT 3B + ACT 3C · 第二境《琥珀旷野》→ 刮刀溶流第三境《新岸薄霜》→ 孤灯闭环 ==================== */}
      {showAct3Oil && (
        <ImpastoRevealWrapper
          id="ep02v-breakout"
          progress={breakoutSweep}
          direction="diag"
          seed={41}
          glowColor="rgba(255, 212, 148, 0.34)"
        >
          <AbsoluteFill
            style={{
              backgroundColor: "#090D16",
              opacity: act3OilExit,
              overflow: "hidden",
            }}
          >
            {/* 第二境（39.73 -- 51.97s）：原生 4:5 2K 厚涂油画《长夜边缘 · 琥珀旷野》，真正跨出阳台走进旷野 */}
            {showWilderness && (
              <VerticalEp02AmberWildernessStage
                frame={frame}
                startFrame={EP02_TIMELINE.breakoutFrame - 4}
                endFrame={shoreTransitionEnd}
                energy={smoothEnergy}
              />
            )}

            {/* 第三境（51.97 -- 61.60s）：顺晚风自左向右刮刀厚涂溶入《新岸薄霜 · 远灯水岸》 */}
            {showFrostShore && (
              <ImpastoRevealWrapper
                id="ep02v-shore-reveal"
                progress={shoreRevealSweep}
                direction="ltr"
                seed={67}
                glowColor="rgba(196, 218, 244, 0.28)"
              >
                <VerticalEp02FrostShoreStage
                  frame={frame}
                  startFrame={shoreTransitionStart}
                  closureFrame={EP02_TIMELINE.closureFrame}
                  endFrame={EP02_TIMELINE.act4Start + 14}
                  energy={smoothEnergy}
                />
              </ImpastoRevealWrapper>
            )}

            {/* ACT 3B：破框高潮舞台（暖浪体积光 + 下方安全区大号院线歌词与自然过渡句） */}
            <VerticalEp02ClimaxStage
              frame={frame}
              enterFrame={EP02_TIMELINE.breakoutFrame + 4}
              exitFrame={EP02_TIMELINE.closureFrame + 4}
              underlineStartFrame={EP02_TIMELINE.climaxLine2Frame}
              windEaseFrame={EP02_TIMELINE.windEaseFrame}
              energy={smoothEnergy}
              bands={bands}
            />

            {/* ACT 3C：骤然归静，唱出「我的鞋尖，已经落向新岸的霜」+ 双温标尺收束至中央孤灯闭环 */}
            <VerticalEp02ThermalClosure
              frame={frame}
              enterFrame={EP02_TIMELINE.closureFrame}
              exitFrame={EP02_TIMELINE.act4Start + 10}
              badgeAppearFrame={EP02_TIMELINE.catWakeFrame - 20}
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
            startFrame={EP02_TIMELINE.wreathStartFrame}
            endFrame={EP02_TIMELINE.wreathEndFrame}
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
                width: 660,
                height: 660,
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
            catEnterFrame={EP02_TIMELINE.wreathEndFrame - 2}
            blinkBeatFrame={EP02_TIMELINE.blinkBeatFrame}
            morphFrame={EP02_TIMELINE.catMorphFrame}
            closingTwinkleFrame={EP02_TIMELINE.outroEndFrame + 10}
            ringCx={ringCx}
            ringCy={ringCy}
            scale={haloScale}
          />

          {lockupWordmarkOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 72,
                right: 72,
                top: 1095,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 20,
                pointerEvents: "none",
              }}
            >
              <V8Wordmark
                width={318}
                idPrefix="ep02v-m4wm"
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
                    fontSize: 13.5,
                    letterSpacing: "0.30em",
                    color: "rgba(232, 200, 146, 0.72)",
                  }}
                >
                  EP.02
                </span>
                <span
                  style={{
                    fontFamily: FONT_SERIF,
                    fontSize: 23,
                    letterSpacing: "0.10em",
                    color: "rgba(240, 232, 216, 0.86)",
                    textAlign: "center",
                    whiteSpace: "nowrap",
                  }}
                >
                  兴奋与孤独之间：AI 改变了我，但我不敢劝你跟上
                </span>
              </div>

              <div
                style={{
                  position: "relative",
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 22,
                  marginTop: 18,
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
                      width: 640,
                      height: 98,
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
                    fontSize: 31,
                    fontWeight: 400,
                    letterSpacing: "0.14em",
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
                  fontSize: 15,
                  letterSpacing: "0.36em",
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
        wakeFrame={EP02_TIMELINE.catWakeFrame}
        launchFrame={EP02_TIMELINE.arcLaunchFrame}
        arriveFrame={EP02_TIMELINE.wreathStartFrame}
        wreathEndFrame={EP02_TIMELINE.wreathEndFrame}
        ringCx={ringCx}
        ringCy={ringCy}
        ringR={ringR}
        startPt={V2_CAT_BADGE_PT}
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
        bottomOffset={204}
        fontSize={32}
        maxWidth={840}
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
