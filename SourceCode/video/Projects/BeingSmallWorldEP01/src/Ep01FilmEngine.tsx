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
import {
  ClimaxBookVinylStage,
  DeskBookInkLineEgg,
  DriftingScaleField,
  FootholdCoordinateClosure,
  FormalPodcastDoorway,
  LightsOutSunlitLeafEgg,
  OpeningTurpentineUnderwash,
  OptimisticWordToVinylThread,
  ThreeQuestionsBrushReel,
} from "./Ep01Components";

const SHIFT = 174; // +5.80s 独立三拍正式播客接入过门章顺移量（声音方案 A：官网原版孤琴片头）

const EXP01_OIL = {
  dir: "being-small-world-ep01/oil-ultrasmooth/exp01",
  totalFrames: 234,
  fps: 30,
} as const;

const DARKROOM_CLIP = {
  dir: "being-small-world-ep01/clips-28k/clip01_ep01_darkroom_journey",
  totalFrames: 696,
  fps: 30,
} as const;

/** 仅在 ACT 1 的第二句独白显示克制底栏字幕（第一句在画心大字呈现，ACT 2 网页自带笔刷高亮，ACT 4 品牌终章零字幕打架） */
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
 * Being 的世界 · EP.01《AI 很快，我所能确认的落脚点很小》（58.0s / 1740f @ 30fps）
 * - 唯一动态视觉母题：游移刻度 → 没关死的门缝光隙 → 落定单点坐标（Foothold）
 * - 100% 延续总序 V8.4 印象派油画暗房 × 真 2.8K 一镜到底官网 × 莫奈光环顶叶真猫固定终章
 */
export const Ep01FilmEngine: React.FC<{ frame: number }> = ({ frame }) => {
  const safeIdx = Math.max(0, Math.min(EP01_AUDIO_ENERGY.length - 1, frame));
  const smoothEnergy = EP01_AUDIO_ENERGY[safeIdx] ?? 0.25;
  const smoothVoiceEnergy = EP01_VOICE_ENERGY[safeIdx] ?? 0;
  const bands = EP01_BAND_SPECTRUM[safeIdx] ?? [0.2, 0.2, 0.2, 0.2, 0.2];

  // ============================================================================
  // ACT 1 · 刻度与斜光（f0 -- f232 / 0.00s -- 7.73s）
  // ============================================================================
  const showAct1 = frame <= 234;
  const act1ExitFade = 1 - easeInOut(prog(frame, 214, 232));

  // 顶部缩微官网手写字标 + No. 01 刊号在开篇暗底轻柔落笔，待左侧书封主标题含 No. 01 浮出后优雅淡隐
  const eyebrowOp =
    easeOut(prog(frame, 2, 18)) * (1 - easeInOut(prog(frame, 126, 152)));
  const eyebrowWmReveal = easeOut(prog(frame, 2, 30));

  // 第一句原声钩子「我偶尔会感到焦虑。」（方案 A 霞鹜文楷：前六字轻落，半拍后「焦虑。」微透冷雾蓝灰吐出）
  const hookExit = 1 - easeInOut(prog(frame, 68, 86));
  const hookLeadIn = easeOut(prog(frame, 12, 28));
  const hookAnxIn = easeOut(prog(frame, 26, 44));
  const hookLeadOp = hookLeadIn * hookExit;
  const hookAnxOp = hookAnxIn * hookExit;
  const hookLeadY = mix(8, 0, hookLeadIn);
  const hookAnxY = mix(6, 0, hookAnxIn);

  // 星璇与油画笔触同步展开（f86 制动瞬间起笔！）
  const spiralTrace = prog(frame, 86, 178);
  const spiralOp = easeOut(prog(frame, 84, 106)) * 0.62 * act1ExitFade;

  // 左侧暗部无框主标题定锚（方案 A · 人文手写 × 电影书封反差四拍错帧入场）
  const titleMetaIn = easeOut(prog(frame, 134, 156));
  const titleFastIn = easeOut(prog(frame, 140, 164));
  const titleMainIn = easeOut(prog(frame, 148, 176));
  const titleSmallIn = easeOut(prog(frame, 158, 184));
  const titleOp = titleMetaIn * act1ExitFade;
  const titleKnifeW = mix(0, 128, easeOut(prog(frame, 162, 188)));

  // ============================================================================
  // ACT 2A · 暗房「三问留白」舒展三道琥珀短笔刷（f220 -- f348 / 7.33s -- 11.60s）
  // ============================================================================
  const showQuestions = frame >= 220 && frame <= 350;

  // ============================================================================
  // ACT 2B-入口 · 提琴落音留白 -> 纯声「欢迎收听 Being 的声场」-> 同调揭幕（f338 -- f484）
  // ============================================================================
  const showDoorway = frame >= 338 && frame <= 486;

  // ============================================================================
  // ACT 2B-静读 + ACT 3A · 真 2.8K EP01 暗房一镜到底（f448 -- f1172）
  // f448..f452 官网本体在闭合的暗房门扇后提前满亮就位（1:1 零缩放），
  // f452..f482 随方案 A 暗房暖光门缝向左右推开物理显影亮相，f480 起随笔刷静读
  // ============================================================================
  const showDarkroom = frame >= 448 && frame <= 998 + SHIFT;
  const darkroomIn = easeInOut(prog(frame, 448, 452));

  // 真 2.8K 暗房 UI 期间退隐亚麻细网格（f446..f1158），破框进全屏油画时平滑恢复！
  const darkroomLinenMute =
    easeInOut(prog(frame, 446, 460)) * (1 - easeInOut(prog(frame, 974 + SHIFT, 996 + SHIFT)));
  const linenOpacity = 0.038 * (1 - darkroomLinenMute);

  // ============================================================================
  // ACT 3B + ACT 3C · 踩鼓点破框入全屏 16:9 琥珀书桌活画（f1049 -- f1477）
  // ============================================================================
  const showAct3Oil = frame >= 974 + SHIFT && frame <= 1404 + SHIFT;
  const breakoutSweep = prog(frame, 974 + SHIFT, 1004 + SHIFT);
  const act3OilExit = 1 - easeInOut(prog(frame, 1384 + SHIFT, 1402 + SHIFT));

  // ============================================================================
  // ACT 4 · 固定品牌终章（f1457 -- f1815 / 100% 沿用 V8.4 终定标准）
  // ============================================================================
  const showAct4 = frame >= 1382 + SHIFT;
  const act4BgReveal = easeInOut(prog(frame, 1382 + SHIFT, 1400 + SHIFT));
  const haloShiftY = -112;
  const ringCx = 960;
  const ringCy = 528.1 + haloShiftY; // 416.1
  const wreathGlowIn = easeOut(prog(frame, EP01_TIMELINE.wreathStartFrame + 6, EP01_TIMELINE.wreathEndFrame + 4));
  const act4HaloGlowOp = (0.14 + Math.min(0.08, smoothEnergy * 0.12)) * wreathGlowIn;

  // 品牌落款精准承接 catMorphFrame 变身完成（+34f 起优雅渐现）
  const lockupBase = EP01_TIMELINE.catMorphFrame + 32;
  const lockupWordmarkReveal = prog(frame, lockupBase, lockupBase + 54);
  const lockupWordmarkOp = easeOut(prog(frame, lockupBase - 2, lockupBase + 16));
  const lockupSubOp = easeOut(prog(frame, lockupBase + 28, lockupBase + 58));
  const lockupSubY = mix(8, 0, lockupSubOp);
  const lockupUrlOp = easeOut(prog(frame, lockupBase + 44, lockupBase + 76));
  const lockupUrlY = mix(8, 0, lockupUrlOp);
  const lockupUrlRuleW = mix(0, 72, lockupUrlOp);
  const lockupBeingOp = easeOut(prog(frame, lockupBase + 62, lockupBase + 92));

  // 终末画廊留灯（话音落净 outroEndFrame 后，烫金暖光仅沿网址笔画内部轻拂掠过）
  const sheenStart = EP01_TIMELINE.outroEndFrame + 6;
  const closingSheenT = prog(frame, sheenStart, sheenStart + 62);
  const closingSheenEnv =
    closingSheenT > 0.002 && closingSheenT < 0.998 ? Math.sin(closingSheenT * Math.PI) : 0;
  const closingSheenPos = mix(-32, 132, easeInOut(closingSheenT));

  // 终末吉他与大提琴余韵柔沉收幕
  const endFadeOut = easeInOut(prog(frame, EP01_TOTAL_FRAMES - 24, EP01_TOTAL_FRAMES));
  const whisperCap = getAct1WhisperCaption(frame);

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910", overflow: "hidden" }}>
      {/* ==================== ACT 1 · 游移刻度 × 焦虑钩子 × 刮刀绘出琥珀斜光书桌 ==================== */}
      {showAct1 && (
        <AbsoluteFill style={{ backgroundColor: "#090D16", overflow: "hidden" }}>
          {/* 1) 三层刮刀油画笔触逐笔铺陈 exp01 稳像 30fps 琥珀书桌活画（底层挂方向 1 松节油薄涂暗底与斜雾光尘） */}
          <OpeningOilBrushReveal
            frame={frame}
            startFrame={EP01_TIMELINE.brushStart}
            endFrame={EP01_TIMELINE.brushEnd}
            showOrbitSpark={false}
            underwashLayer={
              <OpeningTurpentineUnderwash
                frame={frame}
                brushStart={EP01_TIMELINE.brushStart}
                brushEnd={EP01_TIMELINE.brushEnd}
              />
            }
          >
            <FrameSequenceLayer
              dir={EXP01_OIL.dir}
              totalFrames={EXP01_OIL.totalFrames}
              sourceFps={30}
              compFps={30}
              startFrame={0}
              frame={frame}
              speed={1.0}
              loop
            />
          </OpeningOilBrushReveal>

          {/* 2) 左侧深曜丝绒轻羽化（油画铺开后柔和托起左暗部主标题，右侧书桌斜光保持饱满通透） */}
          <AbsoluteFill
            style={{
              background:
                "linear-gradient(102deg, rgba(7, 10, 18, 0.84) 0%, rgba(8, 11, 20, 0.62) 38%, rgba(8, 11, 20, 0.10) 68%, rgba(8, 11, 20, 0.24) 100%)",
              opacity: easeInOut(prog(frame, 104, 152)),
              pointerEvents: "none",
            }}
          />

          {/* 3) www.being.net.ai 同源极轻香槟金星璇（随油画起笔在右上方轻柔勾勒） */}
          <CelestialSpiralLayer
            frame={frame}
            traceProgress={spiralTrace}
            opacity={spiralOp}
            cx={1260}
            cy={490}
          />

          {/* 彩蛋 1：书桌摊开纸页顺透视写下半行琥珀金手写微迹 + 暖金句点，亮起 1 秒多后融进油画颜料 */}
          <DeskBookInkLineEgg
            frame={frame}
            startFrame={158}
            writeEndFrame={186}
            fadeStartFrame={202}
            fadeEndFrame={222}
          />

          {/* 4) 本篇专属游移刻度场：f0..f86 向后漂移，f86 制动收束成斜阳参考光轨 */}
          <DriftingScaleField
            frame={frame}
            brakeFrame={EP01_TIMELINE.brushStart}
            exitFrame={216}
          />

          {/* 5) 顶部缩微官网手写字标 + Baskerville 刊号 No. 01 */}
          {eyebrowOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                top: 64,
                left: 0,
                right: 0,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 14,
                opacity: eyebrowOp * 0.78,
                pointerEvents: "none",
              }}
            >
              <V8Wordmark
                width={124}
                idPrefix="ep01-openwm"
                opacity={0.92}
                revealProgress={eyebrowWmReveal}
              />
              <div
                style={{
                  width: 1,
                  height: 14,
                  marginTop: 4,
                  background: "rgba(226, 198, 148, 0.34)",
                }}
              />
              <span
                style={{
                  fontFamily: FONT_EDITORIAL_ITALIC,
                  fontStyle: "italic",
                  fontSize: 16,
                  letterSpacing: "0.14em",
                  color: "rgba(232, 202, 148, 0.88)",
                  marginTop: 4,
                }}
              >
                No. 01
              </span>
            </div>
          )}

          {/* 6) 开篇反套路钩子独白「我偶尔会感到焦虑。」（方案 A 霞鹜文楷手写体 + 错拍冷雾情绪色） */}
          {hookLeadOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: "46%",
                display: "flex",
                justifyContent: "center",
                alignItems: "baseline",
                transform: "translate3d(0, -50%, 0)",
                pointerEvents: "none",
              }}
            >
              <span
                style={{
                  fontFamily: FONT_KAI,
                  fontSize: 48,
                  fontWeight: 400,
                  letterSpacing: `${mix(0.25, 0.22, hookLeadIn).toFixed(3)}em`,
                  color: "rgba(246, 238, 224, 0.94)",
                  textShadow: "0 6px 32px rgba(4, 6, 12, 0.94)",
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
                  fontSize: 48,
                  fontWeight: 400,
                  letterSpacing: "0.22em",
                  color: "rgba(190, 212, 228, 0.92)",
                  textShadow:
                    "0 0 26px rgba(132, 172, 202, 0.30), 0 6px 32px rgba(4, 6, 12, 0.94)",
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
                  fontSize: 46,
                  color: "rgba(232, 196, 136, 0.84)",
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

          {/* 7) 油画绘出后，左侧暗部定锚 EP.01 篇目主标题（方案 A · 人文手写 × 电影书封反差排印） */}
          {titleOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 124,
                top: 308,
                width: 720,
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
                  marginBottom: 26,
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
                <div
                  style={{
                    width: 28,
                    height: 1,
                    background: "rgba(226, 190, 132, 0.48)",
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_MONO,
                    fontSize: 11.5,
                    letterSpacing: "0.28em",
                    color: "rgba(228, 208, 176, 0.72)",
                  }}
                >
                  2026.11.26 · SMALL FOOTHOLD
                </span>
              </div>

              {/* 上行：收轻的「AI 很快，」演外部疾驰掠过 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 10,
                  marginBottom: 18,
                  paddingLeft: 2,
                  opacity: titleFastIn,
                  transform: `translate3d(0, ${mix(10, 0, titleFastIn).toFixed(2)}px, 0)`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_EDITORIAL_ITALIC,
                    fontStyle: "italic",
                    fontSize: 34,
                    letterSpacing: "0.08em",
                    color: "rgba(214, 224, 234, 0.84)",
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
                    letterSpacing: "0.22em",
                    color: "rgba(224, 230, 238, 0.80)",
                    textShadow: "0 3px 18px rgba(4, 6, 12, 0.9)",
                  }}
                >
                  很快，
                </span>
              </div>

              {/* 主句：霞鹜文楷人文手写体沉稳定锚（象牙奶油 -> 淡香槟金微渐变） */}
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
                    fontSize: 58,
                    fontWeight: 400,
                    lineHeight: 1.25,
                    letterSpacing: "0.10em",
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

              {/* 落点题眼：「很小」刻意收小半阶 + 暖琥珀金 + 渐隐刮刀细线，与右侧纸面落墨同频落定 */}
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
                    letterSpacing: "0.20em",
                    color: "#F3C67C",
                    textShadow:
                      "0 0 24px rgba(232, 174, 88, 0.34), 0 4px 22px rgba(4, 6, 12, 0.94)",
                  }}
                >
                  很小
                </span>
                <div
                  style={{
                    width: Number(titleKnifeW.toFixed(2)),
                    height: 1.8,
                    marginTop: 4,
                    background:
                      "linear-gradient(90deg, rgba(238, 186, 104, 0.88) 0%, rgba(114, 158, 182, 0.52) 64%, rgba(114, 158, 182, 0) 100%)",
                  }}
                />
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2A · 暗房「三问留白」舒展快切 ==================== */}
      {showQuestions && (
        <ThreeQuestionsBrushReel frame={frame} startFrame={220} endFrame={348} />
      )}

      {/* ==================== ACT 2B-静读 + ACT 3A · 真 2.8K EP01 暗房一镜到底 ==================== */}
      {showDarkroom && (
        <AbsoluteFill
          style={{
            backgroundColor: "#0A090B",
            opacity: darkroomIn,
            overflow: "hidden",
          }}
        >
          {/* 严格 1:1 speed=1.0 + scale(1.0) 零缩放锁稳播放（f452..f480 停在干净首帧随过门幕揭幕亮相，零模糊零跳切） */}
          <FrameSequenceLayer
            dir={DARKROOM_CLIP.dir}
            totalFrames={DARKROOM_CLIP.totalFrames}
            sourceFps={30}
            compFps={30}
            startFrame={EP01_TIMELINE.darkroomStart}
            frame={frame}
            speed={1.0}
          />

          {/* 彩蛋 2：念完「乐观那一步」尾音瞬间，从琥珀高亮尾端飘出一缕暖金光丝落上左侧黑胶外缘，引爆落针涟漪 */}
          <OptimisticWordToVinylThread
            frame={frame}
            launchFrame={560 + SHIFT}
            arriveFrame={585 + SHIFT}
            fadeEndFrame={596 + SHIFT}
          />

          {/* 彩蛋：点开黑胶落针瞬间（实测像素激活帧 comp 588 + SHIFT），按 EP01 实测封面矩形精确挖空，克制外扩 94px 绝不碰上下 UI */}
          <VinylClickOilRipple
            frame={frame}
            clickFrame={588 + SHIFT}
            coverRect={{ x: 167, y: 182, w: 425, h: 425 }}
            vinylStartX={457.44}
            vinylEndX={555.01}
            vinylY={394.99}
            vinylR={195.14}
            maxExpand={94}
            accentRgb="104, 152, 182"
          />

          {/* 彩蛋 3：「熄灯听画」时顺油画斜阳方向拂过黑胶暖光外缘飘过一片暖阳绿叶（跨幕呼应片尾猫头真叶） */}
          <LightsOutSunlitLeafEgg
            frame={frame}
            startFrame={796 + SHIFT}
            endFrame={898 + SHIFT}
          />

          {/* 极轻暗房边缘收光 */}
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 86% 84% at 50% 48%, rgba(8, 8, 12, 0) 58%, rgba(6, 7, 11, 0.44) 100%)",
              pointerEvents: "none",
            }}
          />

          {/* 克制无框暗房展签（严守零遮字、官网正式亮相后再轻落、点击前提前优雅退隐） */}
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="01 · READING"
            title="随笔刷静读"
            enterFrame={488}
            exitFrame={552 + SHIFT}
            position={{ top: 102, left: 108 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="02 · VINYL"
            title="旋起《乐观那一步》"
            enterFrame={602 + SHIFT}
            exitFrame={724 + SHIFT}
            position={{ top: 102, left: 108 }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="03 · IMMERSION"
            title="熄灯听画"
            enterFrame={780 + SHIFT}
            exitFrame={954 + SHIFT}
            position={{ top: 102, left: 108 }}
          />
        </AbsoluteFill>
      )}

      {/* ==================== ACT 2B-入口 · 方案 A 暗房暖光门缝推门显影（零叠字、物理推门） ==================== */}
      {showDoorway && (
        <FormalPodcastDoorway
          frame={frame}
          startFrame={338}
          voiceStartFrame={395}
          revealStartFrame={452}
          endFrame={482}
          voiceEnergy={smoothVoiceEnergy}
        />
      )}

      {/* ==================== ACT 3B + ACT 3C · 踩鼓点破框入全屏活画 → 坐标落定闭环 ==================== */}
      {showAct3Oil && (
        <ImpastoRevealWrapper
          id="ep01-breakout"
          progress={breakoutSweep}
          direction="diag"
          seed={31}
          glowColor="rgba(255, 226, 168, 0.34)"
        >
          <AbsoluteFill
            style={{
              backgroundColor: "#0A0D15",
              opacity: act3OilExit,
              overflow: "hidden",
            }}
          >
            {/* 全屏 16:9 稳像 30fps 琥珀斜光书桌活画（骨稳光流，严格 speed=1.0 零抖动） */}
            <FrameSequenceLayer
              dir={EXP01_OIL.dir}
              totalFrames={EXP01_OIL.totalFrames}
              sourceFps={30}
              compFps={30}
              startFrame={974 + SHIFT}
              startIndex={20}
              frame={frame}
              speed={1.0}
              loop
            />

            {/* ACT 3B：破框高潮舞台（斜光门缝 + 半月黑胶实时频谱 + 院线双行歌词落墨） */}
            <ClimaxBookVinylStage
              frame={frame}
              enterFrame={982 + SHIFT}
              exitFrame={1208 + SHIFT}
              underlineStartFrame={1098 + SHIFT}
              energy={smoothEnergy}
              bands={bands}
            />

            {/* ACT 3C：骤然归静，唱出「此刻，我确实站在这里」+ 静止刻度单点坐标闭环开篇伏笔 */}
            <FootholdCoordinateClosure
              frame={frame}
              enterFrame={1204 + SHIFT}
              exitFrame={1396 + SHIFT}
              badgeAppearFrame={1340 + SHIFT}
            />
          </AbsoluteFill>
        </ImpastoRevealWrapper>
      )}

      {/* ==================== ACT 4 · 固定品牌终章（100% 沿用 V8.4 终定标准） ==================== */}
      {showAct4 && (
        <AbsoluteFill style={{ overflow: "hidden" }}>
          {/* 0) 深普鲁士夜幕亚麻底布（精确匹配 finale_halo.jpg 边缘色值，零色差缝） */}
          <AbsoluteFill
            style={{
              opacity: act4BgReveal,
              background:
                "radial-gradient(ellipse 46% 52% at 50% 39%, #0E151F 0%, #101B28 24%, #1A2635 44%, #18202D 64%, #121721 100%)",
            }}
          />

          {/* 1) 莫奈夜水/碎金厚涂光环：承接左上小猫金星轨一笔逆时针环绘成圆 */}
          <MonetWreathBrushReveal
            frame={frame}
            startFrame={EP01_TIMELINE.wreathStartFrame}
            endFrame={EP01_TIMELINE.wreathEndFrame}
            ringCx={ringCx}
            ringCy={ringCy}
          >
            <Img
              src={staticFile("being-small-world/v8-oil/images/finale_halo.jpg")}
              style={{
                position: "absolute",
                left: 0,
                top: haloShiftY,
                width: 1920,
                height: 1080,
                objectFit: "cover",
              }}
            />
          </MonetWreathBrushReveal>

          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 310,
              opacity: act4BgReveal,
              background:
                "linear-gradient(to top, #060910 0%, #060910 44%, rgba(6, 9, 16, 0.76) 72%, rgba(6, 9, 16, 0) 100%)",
              pointerEvents: "none",
            }}
          />
          <AbsoluteFill
            style={{
              opacity: act4BgReveal,
              background:
                "radial-gradient(ellipse 52% 56% at 50% 40%, rgba(7, 11, 18, 0) 36%, rgba(6, 9, 15, 0.58) 78%, rgba(5, 8, 13, 0.88) 100%)",
              pointerEvents: "none",
            }}
          />
          <AbsoluteFill
            style={{
              opacity: act4BgReveal,
              background:
                "linear-gradient(to top, rgba(6, 9, 15, 0.96) 0%, rgba(6, 9, 15, 0.56) 26%, rgba(6, 9, 15, 0) 48%)",
              pointerEvents: "none",
            }}
          />

          {act4HaloGlowOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: ringCx,
                top: ringCy,
                width: 720,
                height: 720,
                transform: "translate(-50%, -50%)",
                borderRadius: 999,
                background: `radial-gradient(circle, rgba(244, 212, 156, ${act4HaloGlowOp.toFixed(3)}) 0%, rgba(126, 174, 212, ${(act4HaloGlowOp * 0.55).toFixed(3)}) 46%, rgba(0, 0, 0, 0) 74%)`,
                mixBlendMode: "screen",
                pointerEvents: "none",
              }}
            />
          )}

          {/* 2) 顶绿叶真猫破窗探头 → 「感谢收听」正拍慢眨眼 → 「我是 Being。」后气口变身 TIASAILE 紫金徽章 */}
          <V8CatToTiasaileHalo
            frame={frame}
            catEnterFrame={EP01_TIMELINE.wreathEndFrame - 2}
            blinkBeatFrame={EP01_TIMELINE.blinkBeatFrame}
            morphFrame={EP01_TIMELINE.catMorphFrame}
            closingTwinkleFrame={EP01_TIMELINE.outroEndFrame + 10}
            ringCx={ringCx}
            ringCy={ringCy}
          />

          {/* 3) 样式 1 · 美术馆通栏铭文落款（零卡片框，纯署 BEING） */}
          {lockupWordmarkOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 34,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 10,
                pointerEvents: "none",
              }}
            >
              <V8Wordmark
                width={276}
                idPrefix="ep01-m4wm"
                opacity={lockupWordmarkOp}
                revealProgress={lockupWordmarkReveal}
              />

              <div
                style={{
                  fontFamily: FONT_SERIF,
                  fontSize: 18,
                  letterSpacing: "0.16em",
                  color: "rgba(240, 232, 216, 0.82)",
                  opacity: lockupSubOp,
                  transform: `translate3d(0, ${lockupSubY.toFixed(3)}px, 0)`,
                }}
              >
                EP.01 · AI 很快，我所能确认的落脚点很小
              </div>

              <div
                style={{
                  position: "relative",
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 28,
                  marginTop: 10,
                  marginBottom: 6,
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
                    letterSpacing: "0.18em",
                    color: "#F7E9CC",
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
                  fontSize: 13,
                  letterSpacing: "0.34em",
                  color: "rgba(218, 204, 178, 0.52)",
                  opacity: lockupBeingOp,
                }}
              >
                BEING
              </div>
            </div>
          )}
        </AbsoluteFill>
      )}

      {/* 跨乐章贯通星轨：左上角 TIASAILE 小猫唤醒 → G¹ 切线金星轨直入莫奈光环 */}
      <CatBadgeToWreathArc
        frame={frame}
        wakeFrame={EP01_TIMELINE.catWakeFrame}
        launchFrame={EP01_TIMELINE.arcLaunchFrame}
        arriveFrame={EP01_TIMELINE.wreathStartFrame}
        wreathEndFrame={EP01_TIMELINE.wreathEndFrame}
        ringCx={ringCx}
        ringCy={ringCy}
      />

      {/* ==================== 全局统一层：光学暗角 + ACT 1 字幕 + 油画段专属亚麻纹理 ==================== */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 94% 92% at 50% 50%, rgba(6,8,14,0) 64%, rgba(4,6,11,0.44) 100%)",
          pointerEvents: "none",
        }}
      />

      <MuseumWhisperCaption text={whisperCap.text} opacity={whisperCap.opacity} />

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
