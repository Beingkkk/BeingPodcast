import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import {
  CatBadgeToWreathArc,
  CelestialSpiralLayer,
  DarkroomExhibitTag,
  FONT_EDITORIAL_ITALIC,
  FONT_MONO,
  FONT_SERIF,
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
} from "../../../../shared/remotion/small-world";
import {
  V8_AUDIO_ENERGY,
  V8_TIMELINE,
  V8_TOTAL_FRAMES,
  V8_VOICE_CUES,
} from "./audio-cues-v8";
import {
  ConservatorySunlitLeaf,
  ImpressionistEpShowcase,
  PigmentNoteResonance,
  PigmentRiverRail,
  type PigmentStop,
} from "./V8FilmComponents";

/**
 * 8 段经离线「亚像素稳像 + 保动态去笔触沸腾 + 30fps 平滑重采样」后的原生 30fps 活态油画帧序列
 * 严格 1:1 speed=1.0、smoothBlend=false 播放，彻底根治源片微震、8 帧沸腾与 6Hz 补帧脉冲！
 */
const OIL_CLIPS = {
  open00_canvas: { dir: "being-small-world/v8-oil/frames-stab30/open00_canvas", totalFrames: 504, fps: 30 },
  exp01: { dir: "being-small-world/v8-oil/frames-stab30/exp01", totalFrames: 234, fps: 30 },
  exp02: { dir: "being-small-world/v8-oil/frames-stab30/exp02", totalFrames: 234, fps: 30 },
  exp03: { dir: "being-small-world/v8-oil/frames-stab30/exp03", totalFrames: 234, fps: 30 },
  exp04: { dir: "being-small-world/v8-oil/frames-stab30/exp04", totalFrames: 234, fps: 30 },
  exp05: { dir: "being-small-world/v8-oil/frames-stab30/exp05", totalFrames: 234, fps: 30 },
  exp06: { dir: "being-small-world/v8-oil/frames-stab30/exp06", totalFrames: 234, fps: 30 },
  exp07: { dir: "being-small-world/v8-oil/frames-stab30/exp07", totalFrames: 234, fps: 30 },
} as const;

/**
 * 新版 podcast.being.net.ai 真 2.8K (2880x1620 @ 30fps) 暗房实拍规格
 * 严格 1:1 speed=1.0 + scale(1.0) 零缩放稳像，杜绝极细网站文字亚像素爬行抖动！
 */
const SITE_CLIPS = {
  pigment: { dir: "being-small-world/v8-clips-28k/clip01_pigment_gallery", totalFrames: 270 },
  reading: { dir: "being-small-world/v8-clips-28k/clip02_brush_reading", totalFrames: 285 },
  vinyl: { dir: "being-small-world/v8-clips-28k/clip03_vinyl_aura", totalFrames: 270 },
} as const;

type RiverItem = {
  id: keyof typeof OIL_CLIPS;
  start: number;
  sweepEnd: number;
  end: number;
  direction: "rtl" | "ltr" | "diag" | "up";
  seed: number;
  glowColor: string;
  pigmentColor: string;
  moodEn: string;
  /** 方向 1：「流动画境 × 实体方形 EP 封面微露黑胶」双层景深展台（留第 4 幅 exp04 为纯全幅大提琴呼吸高潮） */
  showcase?: {
    coverSrc: string;
    tag: string;
    line: string;
    subline: string;
    side: "left" | "right";
  };
};

/**
 * 第二乐章（22.5s 紧致版 · 方向 1「流动画境 × 实体画框微露黑胶」+ 7 色颜料光谱线）：
 * 7 幅稳像活态印象派油画按 24 小时光线流淌，06 号已修复为真正暖灯暮色石墙庭院、07 号岸边仅出现一次！
 * 6 幅左右交替浮起 1:1 真实油画 EP 封面、微旋黑胶半月与大号衬线诗意题眼，中段第 4 幅玻璃穹顶留作全幅大提琴呼吸。
 */
const RIVER_PAINTINGS: RiverItem[] = [
  {
    id: "exp01", // 暗室斜光书桌
    start: 466,
    sweepEnd: 494,
    end: 584,
    direction: "diag",
    seed: 11,
    glowColor: "rgba(255, 224, 168, 0.28)",
    pigmentColor: "#C68E4E",
    moodEn: "AMBER DESK",
    showcase: {
      coverSrc: "being-small-world/v8-oil/covers-1x1/ep01.webp",
      tag: "ESSAY · 随笔",
      line: "在飞速变化里，\n找一个站得住的落脚点",
      subline: "把没写进架构图里的念头，摊在斜阳书桌上",
      side: "left",
    },
  },
  {
    id: "exp02", // 巴黎暮色阳台
    start: 556,
    sweepEnd: 584,
    end: 672,
    direction: "rtl",
    seed: 17,
    glowColor: "rgba(248, 206, 148, 0.26)",
    pigmentColor: "#7B78A8",
    moodEn: "TWILIGHT BALCONY",
    showcase: {
      coverSrc: "being-small-world/v8-oil/covers-1x1/ep02.webp",
      tag: "VOICE · 原声朗读",
      line: "兴奋与孤独之间，\n留下此刻真实的震动",
      subline: "暮色阳台的风里，听见自己说话的温度",
      side: "right",
    },
  },
  {
    id: "exp03", // 南法阳光敞窗
    start: 644,
    sweepEnd: 672,
    end: 760,
    direction: "ltr",
    seed: 23,
    glowColor: "rgba(255, 238, 196, 0.28)",
    pigmentColor: "#C8A96E",
    moodEn: "SUNLIT WINDOW",
    showcase: {
      coverSrc: "being-small-world/v8-oil/covers-1x1/ep03.webp",
      tag: "SONG · 同名主题曲",
      line: "和 AI 无负担聊起来的乐趣",
      subline: "阳光穿过白纱，思考本身重新变得好玩",
      side: "left",
    },
  },
  {
    id: "exp04", // 铁艺玻璃穹顶晨光（居中黄金呼吸拍：全幅纯活态画境承接大提琴与 S02 独白）
    start: 732,
    sweepEnd: 762,
    end: 858,
    direction: "up",
    seed: 29,
    glowColor: "rgba(255, 236, 192, 0.26)",
    pigmentColor: "#6EA2BC",
    moodEn: "GLASS CONSERVATORY",
  },
  {
    id: "exp05", // 雨后倒影巴黎大道
    start: 830,
    sweepEnd: 858,
    end: 946,
    direction: "rtl",
    seed: 37,
    glowColor: "rgba(246, 206, 158, 0.26)",
    pigmentColor: "#8A9BB0",
    moodEn: "RAIN BOULEVARD",
    showcase: {
      coverSrc: "being-small-world/v8-oil/covers-1x1/ep05.webp",
      tag: "WORLD · 并行小世界",
      line: "一幅画，一段声，\n一首写给此刻的歌",
      subline: "雨后街灯的倒影里，并行生长着自己的世界",
      side: "right",
    },
  },
  {
    id: "exp06", // 暖灯暮色石墙庭院（已修复：真正 06 号庭院活画！）
    start: 918,
    sweepEnd: 946,
    end: 1034,
    direction: "diag",
    seed: 43,
    glowColor: "rgba(252, 212, 152, 0.28)",
    pigmentColor: "#D4864A",
    moodEn: "LANTERN COURTYARD",
    showcase: {
      coverSrc: "being-small-world/v8-oil/covers-1x1/ep06.webp",
      tag: "TWILIGHT · 暮色驻足",
      line: "技术向前奔跑时，\n心里仍留着人的尺度",
      subline: "暖灯石墙庭院里，把慢下来的心绪好好安放",
      side: "left",
    },
  },
  {
    id: "exp07", // 石堤翡翠碎金海面（唯一一次出场，自然牵入第三乐章暗房画廊）
    start: 1006,
    sweepEnd: 1036,
    end: 1178,
    direction: "rtl",
    seed: 53,
    glowColor: "rgba(255, 234, 186, 0.28)",
    pigmentColor: "#59998E",
    moodEn: "EMERALD SHORE",
    showcase: {
      coverSrc: "being-small-world/v8-oil/covers-1x1/ep07.webp",
      tag: "DARKROOM · 走进暗房",
      line: "每一幅画，\n都通向一座可听可读的小世界",
      subline: "沿着岸边碎金微光，推开暗房画廊的门",
      side: "right",
    },
  },
];

const PIGMENT_STOPS: PigmentStop[] = RIVER_PAINTINGS.map((p) => ({
  id: p.id,
  color: p.pigmentColor,
  moodEn: p.moodEn,
  start: p.start,
  end: p.end,
}));

/** 根据音频时间轴返回当前可见字幕（仅 M1--M3；M4 纯声留给片尾品牌落款，绝不重叠打架） */
function getActiveWhisperCaption(frame: number): { text: string; opacity: number } {
  for (const cue of V8_VOICE_CUES) {
    if (cue.id === "m4_outro") continue;
    const s = cue.startFrame - 6;
    const e = cue.endFrame + 16;
    if (frame >= s && frame <= e) {
      const fadeIn = easeOut(prog(frame, s, s + 16));
      const fadeOut = 1 - easeInOut(prog(frame, e - 18, e));
      return { text: cue.text, opacity: Math.min(fadeIn, fadeOut) };
    }
  }
  return { text: "", opacity: 0 };
}

/**
 * BeingSmallWorld V8.2（印象派油画总序 · 79.0s 稳像画廊版 / 2370f @ 30fps）
 * - 8 段活态油画经离线「亚像素稳像 + 时域双边去沸腾 + 30fps 重采样」，1:1 零缩放零抖动播放
 * - 06 号已换真正暖灯暮色石墙庭院活画，彻底消除岸边景连闪两次 Bug
 * - 第二乐章升级方向 1：流动画境 × 1:1 实体方形 EP 封面微露黑胶 × 顶部 7 色颜料光谱线（22.5s 紧致无空窗）
 * - 第三乐章真 2.8K 暗房锁定 scale(1.0) 且自动避让亚麻网格，极细网站文字锐利如刀零爬行！
 */
export const V8FilmEngine: React.FC<{ frame: number }> = ({ frame }) => {
  const smoothEnergy =
    V8_AUDIO_ENERGY[Math.max(0, Math.min(V8_AUDIO_ENERGY.length - 1, frame))] ?? 0.25;

  // ============================================================================
  // 第一乐章 · 边界松动（f0 -- f502 / 0.00s -- 16.73s）
  // 新节奏：① f6..f94 (0.2s..3.1s) 先在深蓝亚麻画布中央手写出「Being 的世界」亮明主题；
  //        ② f78..f268 (2.6s..8.9s) 字标平滑右移入星璇怀抱，同步一点点勾勒星轨与三层油画笔触；
  //        ③ f150..f204 (5.0s..6.8s) 副标题逐渐显现，同步 f168 (5.6s) 声音出场！
  // ============================================================================
  const showM1 = frame <= 504;
  const m1ExitFade = 1 - easeInOut(prog(frame, 438, 476));

  // ① 开屏先居中手写「Being 的世界」（f6..f94），完稿瞬间平滑让位至星璇圆心右侧舞台（f88..f164: dx -185 -> 0）
  const m1WordmarkReveal = prog(frame, 6, 94);
  const m1WordmarkOp = easeOut(prog(frame, 4, 14)) * m1ExitFade;
  const m1TitleShiftP = easeInOut(prog(frame, 88, 164));
  const m1KickerOp = easeOut(prog(frame, 66, 108)) * m1ExitFade;

  // ② 星轨与三层油画笔触同步展开（f78..f246 星轨勾勒 / f82..f268 油画逐笔铺陈）
  const m1SpiralTrace = prog(frame, 78, 246);
  const m1SpiralOp = easeOut(prog(frame, 76, 104)) * m1ExitFade;
  const m1WarmAirOp = easeInOut(prog(frame, 126, 250));

  // ③ 副标题在画布与星轨半开时温柔浮现（f150..f204 / 5.0s..6.8s），紧接 f168 (5.6s) 原声独白入场
  const m1SubOp = easeOut(prog(frame, 150, 204)) * m1ExitFade;
  const m1SubLift = mix(10, 0, easeOut(prog(frame, 150, 204)));

  // ============================================================================
  // 第三乐章 · 新版真 2.8K 暗房画廊（f1140 -- f1802 / 38.00s -- 60.07s）
  // 严格 speed=1.0 + scale(1.0) 1:1 像素锁死；m3_brush 落音 (f1557) 后 0.23s 丝滑切入黑胶舞台，
  // 跳过 clip3 开头静态空等（startIndex=28），让光标点下黑胶 (f1626 / 54.20s) 精准踩中「点开黑胶」正拍！
  // 彩蛋 3：f1742 左上角官网 TIASAILE 小猫头像紫金星芒轻眨唤醒，f1754 甩出金星轨弧线牵引片尾！
  // ============================================================================
  const showClip1 = frame >= 1140 && frame <= 1410;
  const clip1Reveal = prog(frame, 1140, 1178);

  const showClip2 = frame >= 1374 && frame <= 1600;
  const clip2Reveal = prog(frame, 1374, 1404);

  const showClip3 = frame >= 1564 && frame <= 1790;
  const clip3Reveal = prog(frame, 1564, 1594);

  // 第三乐章暗房纯 UI 期间平滑退隐 8px 亚麻细网格（防止与 13px 细文字产生摩尔纹微闪）
  const m3LinenMute =
    easeInOut(prog(frame, 1140, 1176)) * (1 - easeInOut(prog(frame, 1764, 1788)));
  const linenOpacity = 0.038 * (1 - m3LinenMute);

  // ============================================================================
  // 第四乐章 · 彩蛋 4 莫奈光环一笔环绘成圆 × 破壁顶叶真猫 → TIASAILE 紫金徽章 + 样式 1 通栏大网址
  // （f1764 -- f2280 / 58.80s -- 76.00s）
  // ============================================================================
  const showM4 = frame >= 1764;
  const m4BgReveal = easeInOut(prog(frame, 1764, 1784));
  const haloShiftY = -112;
  const ringCx = 960;
  const ringCy = 528.1 + haloShiftY; // 416.1
  const wreathGlowIn = easeOut(prog(frame, 1784, 1818));
  const m4HaloGlowOp = (0.14 + Math.min(0.08, smoothEnergy * 0.12)) * wreathGlowIn;

  // 品牌落款精准承接 catMorphFrame (f1996) 变身完成，f2036 优雅渐现，留足 ~11s 从容可读时间！
  const lockupBase = V8_TIMELINE.catMorphFrame + 40;
  const lockupWordmarkReveal = prog(frame, lockupBase, lockupBase + 62);
  const lockupWordmarkOp = easeOut(prog(frame, lockupBase - 2, lockupBase + 18));
  const lockupSubOp = easeOut(prog(frame, lockupBase + 34, lockupBase + 68));
  const lockupSubY = mix(8, 0, lockupSubOp);
  const lockupUrlOp = easeOut(prog(frame, lockupBase + 52, lockupBase + 88));
  const lockupUrlY = mix(8, 0, lockupUrlOp);
  const lockupUrlRuleW = mix(0, 72, lockupUrlOp);
  const lockupBeingOp = easeOut(prog(frame, lockupBase + 76, lockupBase + 108));

  // 彩蛋 C · 终末画廊留灯（话音落净 f2137 后，f2142..f2206 暖金射灯光晕轻拂 podcast.being.net.ai 网址与两侧金线）
  const closingSheenT = prog(frame, 2142, 2206);
  const closingSheenEnv =
    closingSheenT > 0.002 && closingSheenT < 0.998 ? Math.sin(closingSheenT * Math.PI) : 0;
  const closingSheenPos = mix(-32, 132, easeInOut(closingSheenT));

  // 终末单琴余韵极缓收幕
  const endFadeOut = easeInOut(prog(frame, V8_TOTAL_FRAMES - 24, V8_TOTAL_FRAMES));
  const caption = getActiveWhisperCaption(frame);

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910", overflow: "hidden" }}>
      {/* ==================== M1 · 边界松动 ==================== */}
      {showM1 && (
        <AbsoluteFill style={{ backgroundColor: "#090D16", overflow: "hidden" }}>
          {/* 1) 三层刮刀油画笔触逐笔铺陈 + 稳像去沸腾 30fps 原生 1:1 暖阳亚麻油画（零微震、画完即旁路遮罩） */}
          <OpeningOilBrushReveal frame={frame}>
            <FrameSequenceLayer
              dir={OIL_CLIPS.open00_canvas.dir}
              totalFrames={OIL_CLIPS.open00_canvas.totalFrames}
              sourceFps={30}
              compFps={30}
              startFrame={0}
              frame={frame}
              speed={1.0}
            />
          </OpeningOilBrushReveal>

          {/* 2) 右侧丝绒暗房柔和径向羽化 */}
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 68% 92% at 84% 52%, rgba(8, 11, 20, 0.90) 0%, rgba(9, 13, 23, 0.78) 42%, rgba(11, 16, 28, 0.34) 72%, rgba(11, 16, 28, 0.02) 100%)",
              pointerEvents: "none",
            }}
          />
          <AbsoluteFill
            style={{
              background:
                "linear-gradient(108deg, rgba(10, 14, 24, 0) 0%, rgba(10, 14, 24, 0.08) 44%, rgba(8, 11, 20, 0.74) 70%, rgba(7, 10, 18, 0.90) 100%)",
              pointerEvents: "none",
            }}
          />

          {/* 3) www.being.net.ai 同源动态星璇架构 */}
          <CelestialSpiralLayer
            frame={frame}
            traceProgress={m1SpiralTrace}
            opacity={m1SpiralOp}
          />

          {/* 4) 左侧暖阳空气微光（随第二层暖金主光笔触落定渐亮） */}
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 56% 52% at 28% 36%, rgba(255, 226, 172, 0.16) 0%, rgba(238, 192, 128, 0.05) 48%, rgba(8, 11, 18, 0) 78%)",
              mixBlendMode: "screen",
              opacity: m1WarmAirOp,
              pointerEvents: "none",
            }}
          />

          {/* 5) 开屏居中手写「Being 的世界」→ 完稿顺滑右移入星璇焦点，随后副标题温柔显现 */}
          <div
            style={{
              position: "absolute",
              left: 930,
              top: 530 - 110,
              width: 520,
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              transform: `translate3d(${mix(-185, 0, m1TitleShiftP).toFixed(3)}px, 0, 0)`,
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 12,
                letterSpacing: "0.34em",
                color: "rgba(222, 198, 152, 0.74)",
                marginBottom: 20,
                opacity: m1KickerOp,
                visibility: m1KickerOp > 0.005 ? "visible" : "hidden",
              }}
            >
              BEING&apos;S SMALL WORLD · OVERTURE
            </div>

            {m1WordmarkOp > 0.005 && (
              <V8Wordmark
                width={430}
                idPrefix="m1wm"
                opacity={m1WordmarkOp}
                revealProgress={m1WordmarkReveal}
              />
            )}

            {m1SubOp > 0.005 && (
              <div
                style={{
                  fontFamily: FONT_SERIF,
                  fontSize: 24,
                  lineHeight: 1.75,
                  letterSpacing: "0.14em",
                  color: "rgba(244, 238, 226, 0.88)",
                  marginTop: 26,
                  opacity: m1SubOp,
                  transform: `translate3d(0, ${m1SubLift.toFixed(3)}px, 0)`,
                  textShadow: "0 2px 22px rgba(5, 8, 15, 0.92)",
                }}
              >
                一些没写进架构图里的念头与心绪。
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}

      {/* ==================== M2 · 光影长河（方向 1：流动画境 × 实体画框微露黑胶 + 7 色颜料光谱线） ==================== */}
      {RIVER_PAINTINGS.map((item) => {
        if (frame < item.start || frame > item.end) return null;
        const sweepP = prog(frame, item.start, item.sweepEnd);
        const clip = OIL_CLIPS[item.id];

        return (
          <ImpastoRevealWrapper
            key={item.id}
            id={`m2-${item.id}`}
            progress={sweepP}
            direction={item.direction}
            seed={item.seed}
            glowColor={item.glowColor}
          >
            <AbsoluteFill
              style={{
                backgroundColor: "#0A0D15",
                overflow: "hidden",
              }}
            >
              {/* 1:1 像素锁死稳像 30fps 活态油画底境（彻底零微震、零沸腾、零双线性重采样发抖！） */}
              <FrameSequenceLayer
                dir={clip.dir}
                totalFrames={clip.totalFrames}
                sourceFps={30}
                compFps={30}
                startFrame={item.start}
                frame={frame}
                speed={1.0}
              />

              {/* 彩蛋 A：第 4 幅铁艺玻璃穹顶晨光全幅呼吸拍，透光绿叶顺右上斜阳轻轻飘过（直通片尾猫头真叶闭环） */}
              {item.id === "exp04" && (
                <ConservatorySunlitLeaf frame={frame} startFrame={754} endFrame={842} />
              )}

              {/* 方向 1 双层景深展台：实体方形 EP 油画封面 + 微旋黑胶半月 + 诗意题眼 & 细金声波 */}
              {item.showcase && (
                <ImpressionistEpShowcase
                  frame={frame}
                  coverSrc={item.showcase.coverSrc}
                  pigmentColor={item.pigmentColor}
                  tag={item.showcase.tag}
                  line={item.showcase.line}
                  subline={item.showcase.subline}
                  side={item.showcase.side}
                  enterFrame={item.sweepEnd - 4}
                  exitFrame={item.end - 18}
                  energy={smoothEnergy}
                />
              )}
            </AbsoluteFill>
          </ImpastoRevealWrapper>
        );
      })}

      {/* 贯穿整个第二乐章顶部的「7 色颜料光谱线」，无缝伏笔接棒第三乐章官网 PIGMENT INDEX */}
      <PigmentRiverRail
        frame={frame}
        stops={PIGMENT_STOPS}
        enterFrame={474}
        exitFrame={1168}
      />

      {/* ==================== M3 · 新版真 2.8K 暗房画廊（1:1 30fps 零缩放稳像，丝绒暮光显影） ==================== */}
      {showClip1 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#0A090B",
            opacity: easeInOut(clip1Reveal),
            overflow: "hidden",
          }}
        >
          <FrameSequenceLayer
            dir={SITE_CLIPS.pigment.dir}
            totalFrames={SITE_CLIPS.pigment.totalFrames}
            sourceFps={30}
            compFps={30}
            startFrame={1140}
            frame={frame}
            speed={1.0}
          />
          {/* 彩蛋 D：按画色踩拍轻触 01/02/03 时的微光椭圆音环与极纤细飘升音符，及轻点 04 号确认双环 */}
          <PigmentNoteResonance frame={frame} />
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 84% 82% at 50% 46%, rgba(8, 8, 12, 0) 56%, rgba(6, 7, 11, 0.52) 100%)",
              pointerEvents: "none",
            }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="01 · PIGMENT"
            title="按画色入场"
            enterFrame={1180}
            exitFrame={1292}
            position={{ top: 128, right: 112 }}
          />
          {clip1Reveal > 0.02 && clip1Reveal < 0.98 && (
            <AbsoluteFill
              style={{
                background:
                  "radial-gradient(ellipse 72% 62% at 50% 48%, rgba(244, 212, 158, 0.20) 0%, rgba(16, 18, 28, 0.12) 55%, rgba(0, 0, 0, 0) 85%)",
                opacity: Math.sin(clip1Reveal * Math.PI) * 0.8,
                mixBlendMode: "screen",
                pointerEvents: "none",
              }}
            />
          )}
        </AbsoluteFill>
      )}

      {showClip2 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#0A090B",
            opacity: easeInOut(clip2Reveal),
            overflow: "hidden",
          }}
        >
          <FrameSequenceLayer
            dir={SITE_CLIPS.reading.dir}
            totalFrames={SITE_CLIPS.reading.totalFrames}
            sourceFps={30}
            compFps={30}
            startFrame={1374}
            frame={frame}
            speed={1.0}
          />
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 84% 82% at 50% 46%, rgba(8, 8, 12, 0) 56%, rgba(6, 7, 11, 0.54) 100%)",
              pointerEvents: "none",
            }}
          />
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 46% 42% at 24% 38%, rgba(246, 214, 158, 0.08) 0%, rgba(0, 0, 0, 0) 76%)",
              mixBlendMode: "screen",
              pointerEvents: "none",
            }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="02 · READING"
            title="随笔刷静读"
            enterFrame={1408}
            exitFrame={1570}
            position={{ top: 96, left: 106 }}
          />
        </AbsoluteFill>
      )}

      {showClip3 && (
        <AbsoluteFill
          style={{
            backgroundColor: "#0A090B",
            opacity: easeInOut(clip3Reveal),
            overflow: "hidden",
          }}
        >
          <FrameSequenceLayer
            dir={SITE_CLIPS.vinyl.dir}
            totalFrames={SITE_CLIPS.vinyl.totalFrames}
            sourceFps={30}
            compFps={30}
            startFrame={1564}
            startIndex={28}
            frame={frame}
            speed={1.0}
          />
          {/* 彩蛋 B：54.4s 光标精准点开黑胶瞬间，从封面背后黑胶外缘荡开两道香槟金 × 翡翠海蓝微光声波涟漪 */}
          <VinylClickOilRipple frame={frame} clickFrame={1632} />
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 82% 80% at 50% 46%, rgba(8, 8, 12, 0) 54%, rgba(6, 7, 11, 0.56) 100%)",
              pointerEvents: "none",
            }}
          />
          <DarkroomExhibitTag
            frame={frame}
            indexLabel="03 · VINYL"
            title="旋起一首同名歌"
            enterFrame={1592}
            exitFrame={1778}
            position={{ top: 108, left: 96 }}
          />
        </AbsoluteFill>
      )}

      {/* ==================== M4 · 彩蛋 4 莫奈光环一笔环绘成圆 × 破壁顶叶真猫 → TIASAILE 紫金徽章 + 样式 1 通栏大网址 ==================== */}
      {showM4 && (
        <AbsoluteFill
          style={{
            overflow: "hidden",
          }}
        >
          {/* 0) 深普鲁士夜幕亚麻底布（精确匹配 finale_halo.jpg 实测径向底色 #0E151F -> #172331 -> #181E2B -> #111620，绝无外圈色差缝） */}
          <AbsoluteFill
            style={{
              opacity: m4BgReveal,
              background:
                "radial-gradient(ellipse 46% 52% at 50% 39%, #0E151F 0%, #101B28 24%, #1A2635 44%, #18202D 64%, #121721 100%)",
            }}
          />

          {/* 1) 全幅 2.7K 莫奈夜水/碎金厚涂光环底盘：承接左上小猫金星轨在 f1776..f1812 一笔逆时针环绘成圆 */}
          <MonetWreathBrushReveal
            frame={frame}
            startFrame={1776}
            endFrame={1812}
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

          {/* 底部无缝接住深普鲁士暗房夜幕 */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 310,
              opacity: m4BgReveal,
              background:
                "linear-gradient(to top, #060910 0%, #060910 44%, rgba(6, 9, 16, 0.76) 72%, rgba(6, 9, 16, 0) 100%)",
              pointerEvents: "none",
            }}
          />

          <AbsoluteFill
            style={{
              opacity: m4BgReveal,
              background:
                "radial-gradient(ellipse 52% 56% at 50% 40%, rgba(7, 11, 18, 0) 36%, rgba(6, 9, 15, 0.58) 78%, rgba(5, 8, 13, 0.88) 100%)",
              pointerEvents: "none",
            }}
          />
          <AbsoluteFill
            style={{
              opacity: m4BgReveal,
              background:
                "linear-gradient(to top, rgba(6, 9, 15, 0.96) 0%, rgba(6, 9, 15, 0.56) 26%, rgba(6, 9, 15, 0) 48%)",
              pointerEvents: "none",
            }}
          />

          {/* 油画光环内侧极柔暖金平滑呼吸光晕（随花环环绘完成渐亮） */}
          {m4HaloGlowOp > 0.004 && (
            <div
              style={{
                position: "absolute",
                left: ringCx,
                top: ringCy,
                width: 720,
                height: 720,
                transform: "translate(-50%, -50%)",
                borderRadius: 999,
                background: `radial-gradient(circle, rgba(244, 212, 156, ${m4HaloGlowOp.toFixed(3)}) 0%, rgba(126, 174, 212, ${(m4HaloGlowOp * 0.55).toFixed(3)}) 46%, rgba(0, 0, 0, 0) 74%)`,
                mixBlendMode: "screen",
                pointerEvents: "none",
              }}
            />
          )}

          {/* 2) 顶绿叶真猫破窗探头（花环合拢 f1812 即起探头）→ 「感谢收听」(f1858) 精准慢眨眼 → 「我是 Being。」气口 (f1906) 变身徽章 → 彩蛋 C 终末三星轻眨 */}
          <V8CatToTiasaileHalo
            frame={frame}
            catEnterFrame={1811}
            blinkBeatFrame={1858}
            morphFrame={V8_TIMELINE.catMorphFrame}
            closingTwinkleFrame={2152}
            ringCx={ringCx}
            ringCy={ringCy}
          />

          {/* 3) 样式 1 · 美术馆通栏铭文落款（独立一整行 27px 大号网址 + 底部极轻 BEING 落款） */}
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
                idPrefix="m4wm"
                opacity={lockupWordmarkOp}
                revealProgress={lockupWordmarkReveal}
              />

              <div
                style={{
                  fontFamily: FONT_SERIF,
                  fontSize: 18,
                  letterSpacing: "0.18em",
                  color: "rgba(240, 232, 216, 0.80)",
                  opacity: lockupSubOp,
                  transform: `translate3d(0, ${lockupSubY.toFixed(3)}px, 0)`,
                }}
              >
                一些没写进架构图里的念头与心绪
              </div>

              {/* 独立一整行大号通栏网址：podcast.being.net.ai（附彩蛋 C 话音落净后美术馆暖射灯扫光） */}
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
                {/* 极柔画廊留灯背景暖晕（仅在终末扫光窗口轻轻亮起一丝氛围） */}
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
                  {/* 仅在字母笔画内部掠过的烫金斜射暖光（WebkitBackgroundClip: text，绝不在黑底留白框） */}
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

              {/* 极轻沉底落款（纯署 BEING，绝不与网址挤行） */}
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

      {/* 彩蛋 3 → 彩蛋 4 跨乐章贯通星轨层（位于 M3 与 M4 之上，保证小猫唤醒→弧线滑翔→环绘笔锋一气呵成） */}
      <CatBadgeToWreathArc
        frame={frame}
        wakeFrame={1742}
        launchFrame={1754}
        arriveFrame={1776}
        wreathEndFrame={1812}
        ringCx={ringCx}
        ringCy={ringCy}
      />

      {/* ==================== 全局统一层：极轻光学暗角 + 展签独白字幕 + 油画段专属亚麻纹理 ==================== */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 94% 92% at 50% 50%, rgba(6,8,14,0) 64%, rgba(4,6,11,0.44) 100%)",
          pointerEvents: "none",
        }}
      />

      <MuseumWhisperCaption text={caption.text} opacity={caption.opacity} />

      {linenOpacity > 0.002 && <LinenAtmosphereOverlay opacity={linenOpacity} />}

      {/* 终末单琴余韵柔沉收幕 */}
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
