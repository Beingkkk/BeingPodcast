import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import {
  FONT_EDITORIAL_ITALIC,
  FONT_KAI,
  FONT_MONO,
  FONT_SERIF,
  FourPointStar,
  FrameSequenceLayer,
  clamp01,
  easeInOut,
  easeOut,
  mix,
  prog,
} from "../../../shared/remotion/small-world";

function cubicPt(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  t: number,
): [number, number] {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  return [
    uu * u * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + tt * t * p3[0],
    uu * u * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + tt * t * p3[1],
  ];
}

// ============================================================================
// 共享几何常数：exp06 (1920x1080) 在 9:16 (1080x1920) 中上部无硬边羽化画幅的精确映射
// 画幅占据 y = 185 .. 1025 (height = 840)，原图等比缩放 s = 840 / 1080 = 0.77778
// 原图视觉重心 x = 960 锚定竖屏中轴 x = 540（offsetX = -207），
// 完整展现暮色老城石墙庭院、暖黄壁灯、粗木桌热茶与上方破云杏金暮霞。
// ============================================================================
export const V6_OIL_BOX = {
  top: 185,
  height: 840,
  scale: 840 / 1080,
  scaledW: 1920 * (840 / 1080), // 1493.33
  offsetX: Math.round(540 - 960 * (840 / 1080)), // -207
} as const;

export function mapEp06OilPt(x: number, y: number): [number, number] {
  return [V6_OIL_BOX.offsetX + x * V6_OIL_BOX.scale, V6_OIL_BOX.top + y * V6_OIL_BOX.scale];
}

/**
 * 9:16 专属：无硬边羽化暮色暖灯石墙庭院活态油画舞台（exp06）
 * - 播放经逐像素时域中值稳骨 + 半周期双相无缝柔动的 oil-ultrasmooth/exp06（wallBone MAE=0.204, loopSeam=0.364）
 */
export const VerticalEp06OilStage: React.FC<{
  frame: number;
  startFrame?: number;
  startIndex?: number;
  overlayInsideOil?: React.ReactNode;
  topFeather?: number;
  bottomFeather?: number;
  topOverride?: number;
}> = ({
  frame,
  startFrame = 144,
  startIndex = 0,
  overlayInsideOil,
  topFeather = 155,
  bottomFeather = 165,
  topOverride,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: topOverride ?? V6_OIL_BOX.top,
        width: 1080,
        height: V6_OIL_BOX.height,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: V6_OIL_BOX.offsetX,
          top: 0,
          width: V6_OIL_BOX.scaledW,
          height: V6_OIL_BOX.height,
        }}
      >
        <FrameSequenceLayer
          dir="being-small-world-ep06/oil-ultrasmooth/exp06"
          totalFrames={234}
          sourceFps={30}
          compFps={30}
          startFrame={startFrame}
          startIndex={startIndex}
          frame={frame}
          speed={0.90}
          loop
        />
        {overlayInsideOil}
      </div>

      {/* 顶部柔和融暗羽化 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: topFeather,
          background:
            "linear-gradient(to bottom, #090D16 0%, rgba(9, 13, 22, 0.72) 38%, rgba(9, 13, 22, 0) 100%)",
          pointerEvents: "none",
        }}
      />
      {/* 底部宽幅丝绒融暗羽化 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: bottomFeather,
          background:
            "linear-gradient(to top, #090D16 0%, rgba(9, 13, 22, 0.88) 38%, rgba(9, 13, 22, 0.36) 74%, rgba(9, 13, 22, 0) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
};

// ============================================================================
// 彩蛋 1（嵌套在 exp06 1920x1080 原画同坐标系，0.00px 精准咬合！）：
// 庭院暖黄壁灯 (838, 636) 与粗木桌热陶杯 (1024, 738) 同时泛起一轮温润蜜金光晕，
// 5 粒暖茶微光尘自陶杯与木桌轻飘上升一轮即止（呼应「原本非常朴素的体验」）
// ============================================================================
const EXP06_COURTYARD_MOTES = [
  { x0: 1018, y0: 726, dx: -16, dy: -98, r: 2.8, col: "#FFF4D4", delay: 0, dur: 56 },
  { x0: 1044, y0: 734, dx: 24, dy: -112, r: 2.4, col: "#FAD49C", delay: 7, dur: 54 },
  { x0: 846, y0: 632, dx: 34, dy: -66, r: 2.7, col: "#FFECC4", delay: 11, dur: 58 },
  { x0: 1085, y0: 750, dx: 18, dy: -88, r: 2.3, col: "#D4E6FA", delay: 17, dur: 52 },
  { x0: 988, y0: 742, dx: -22, dy: -82, r: 2.5, col: "#FFDFB0", delay: 22, dur: 50 },
] as const;

export const CourtyardLanternTeacupEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const t = prog(frame, startFrame, endFrame);
  const env = Math.sin(t * Math.PI);
  const ringT = prog(frame, startFrame + 4, startFrame + 60);
  const ringEnv = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) : 0;
  const ringRx = mix(34, 132, easeOut(ringT));
  const ringRy = mix(12, 42, easeOut(ringT));

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        mixBlendMode: "screen",
        pointerEvents: "none",
      }}
    >
      <defs>
        <radialGradient id="ep06v-egg1-lantern" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 248, 218, 0.94)" />
          <stop offset="38%" stopColor="rgba(243, 201, 122, 0.46)" />
          <stop offset="76%" stopColor="rgba(240, 185, 142, 0.16)" />
          <stop offset="100%" stopColor="rgba(240, 185, 142, 0)" />
        </radialGradient>
        <radialGradient id="ep06v-egg1-cup" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 246, 216, 0.88)" />
          <stop offset="44%" stopColor="rgba(243, 201, 122, 0.40)" />
          <stop offset="80%" stopColor="rgba(111, 154, 200, 0.16)" />
          <stop offset="100%" stopColor="rgba(111, 154, 200, 0)" />
        </radialGradient>
      </defs>

      {/* 墙面暖黄壁灯 (838, 636) 柔亮一次呼吸 */}
      <circle cx={838} cy={636} r={148} fill="url(#ep06v-egg1-lantern)" opacity={env * 0.78} />

      {/* 粗木桌热陶杯与素描本 (1048, 746) 温润光晕 + 单次暖光涟漪 */}
      <ellipse cx={1048} cy={746} rx={138} ry={58} fill="url(#ep06v-egg1-cup)" opacity={env * 0.82} />
      {ringEnv > 0.005 && (
        <g opacity={ringEnv * 0.86}>
          <ellipse cx={1024} cy={742} rx={ringRx} ry={ringRy} fill="none" stroke="#FCE5B4" strokeWidth={2.2} />
          <ellipse
            cx={1024}
            cy={742}
            rx={ringRx * 1.18}
            ry={ringRy * 1.18}
            fill="none"
            stroke="rgba(138, 178, 218, 0.68)"
            strokeWidth={1.4}
          />
          <FourPointStar x={1024} y={734} r={15 * ringEnv} fill="#FFF7DF" opacity={0.95} />
        </g>
      )}

      {/* 5 粒自热陶杯与暖灯飘起的微光尘 */}
      {EXP06_COURTYARD_MOTES.map((m, idx) => {
        const mt = prog(frame, startFrame + m.delay, startFrame + m.delay + m.dur);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const mx = m.x0 + m.dx * easeOut(mt);
        const my = m.y0 + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.84;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.8} fill="rgba(246, 210, 140, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill={m.col} />
          </g>
        );
      })}
    </svg>
  );
};

// ============================================================================
// 第二境（ACT 3B 前半 46.41 -- 58.91s）：原生 4:5 2K 厚涂油画《独处半窗 · 温热回响》
// 对应中文副歌：「愿独处时，听见回响 / 愿心深处，亮起微光」「不必借尺，为谁丈量 / 亲手把梦，做成模样」
// 骨稳光流：极缓推进 + 实测黄铜暖灯 (1322, 1042) + 粗陶茶杯暖烟 (1205, 1340) + 远楼三扇琥珀暖窗 + 摊开素描本 (890, 1640) 呼吸
// ============================================================================
const STUDY_FAR_WINDOWS = [
  { x: 526, y: 748, r: 74, phase: 0.2 },
  { x: 792, y: 740, r: 52, phase: 1.5 },
  { x: 960, y: 816, r: 78, phase: 2.7 },
] as const;

export const VerticalEp06SolitudeStudyStage: React.FC<{
  frame: number;
  startFrame: number;
  scaleLyricFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, scaleLyricFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  const scale = mix(1.0, 1.032, easeInOut(t));
  const shiftY = mix(8, -18, easeInOut(t));
  const lampPulse = 0.72 + 0.28 * Math.sin(t * Math.PI * 2.6);
  const bookWake = easeOut(prog(frame, scaleLyricFrame - 8, scaleLyricFrame + 36));
  const bookPulse = 0.66 + 0.34 * Math.sin(t * Math.PI * 2.2);

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 68,
        width: 1080,
        height: 1250,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: -36,
          width: 1080,
          height: 1350,
          transformOrigin: "50% 48%",
          transform: `translate3d(0, ${shiftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
        }}
      >
        <Img
          src={staticFile("being-small-world-ep06/images/scene01_solitude_lamp_study.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1817x2272 坐标系内的黄铜暖台灯、热茶暖烟、远楼暖窗与彩色素描本微息 */}
        <svg
          viewBox="0 0 1817 2272"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        >
          <defs>
            <radialGradient id="ep06v-study-sky" cx="44%" cy="24%" r="42%">
              <stop offset="0%" stopColor="rgba(255, 224, 178, 0.44)" />
              <stop offset="56%" stopColor="rgba(111, 154, 200, 0.16)" />
              <stop offset="100%" stopColor="rgba(111, 154, 200, 0)" />
            </radialGradient>
            <radialGradient id="ep06v-study-lamp" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 248, 214, 0.92)" />
              <stop offset="38%" stopColor="rgba(243, 198, 114, 0.46)" />
              <stop offset="76%" stopColor="rgba(232, 168, 86, 0.16)" />
              <stop offset="100%" stopColor="rgba(232, 168, 86, 0)" />
            </radialGradient>
            <radialGradient id="ep06v-study-win" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 242, 198, 0.88)" />
              <stop offset="48%" stopColor="rgba(243, 192, 108, 0.36)" />
              <stop offset="100%" stopColor="rgba(243, 192, 108, 0)" />
            </radialGradient>
            <radialGradient id="ep06v-study-book" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 248, 224, 0.82)" />
              <stop offset="48%" stopColor="rgba(243, 201, 122, 0.32)" />
              <stop offset="100%" stopColor="rgba(243, 201, 122, 0)" />
            </radialGradient>
          </defs>

          <ellipse cx={760} cy={520} rx={520} ry={340} fill="url(#ep06v-study-sky)" opacity={0.16 + clamp01(energy) * 0.16} />

          {/* 窗外远楼三扇琥珀暖窗温柔错相呼吸 */}
          {STUDY_FAR_WINDOWS.map((w, idx) => {
            const b = 0.56 + 0.44 * Math.sin(t * Math.PI * 2.8 + w.phase);
            return <circle key={idx} cx={w.x} cy={w.y} r={w.r} fill="url(#ep06v-study-win)" opacity={(0.42 + clamp01(energy) * 0.34) * b} />;
          })}

          {/* 复古黄铜台灯 (1322, 1042) 洒下暖金灯晕 */}
          <circle
            cx={1322}
            cy={1042}
            r={235}
            fill="url(#ep06v-study-lamp)"
            opacity={(0.36 + clamp01(energy) * 0.28) * lampPulse}
          />

          {/* 粗陶热茶杯 (1205, 1340) 上升的 3 粒细微暖光蒸气尘 */}
          {[0, 0.34, 0.68].map((ph, idx) => {
            const st = (t * 1.45 + ph) % 1;
            const sx = 1205 + Math.sin(st * Math.PI * 2 + idx) * 14;
            const sy = 1365 - st * 140;
            const sop = Math.sin(st * Math.PI) * 0.58;
            return (
              <g key={idx} opacity={sop}>
                <circle cx={sx} cy={sy} r={14} fill="rgba(255, 236, 192, 0.26)" />
                <circle cx={sx} cy={sy} r={3.2} fill="#FFF7E2" />
              </g>
            );
          })}

          {/* 唱至「不必借尺，为谁丈量 / 亲手把梦，做成模样」时，素描本色块 (890, 1640) 泛起柔光 */}
          <g opacity={(0.18 + bookWake * 0.54) * bookPulse}>
            <ellipse cx={890} cy={1640} rx={270} ry={135} fill="url(#ep06v-study-book)" />
            {bookWake > 0.15 && (
              <FourPointStar x={918} y={1622} r={14 * bookWake * bookPulse} fill="#FFF7DF" opacity={0.92} />
            )}
          </g>
        </svg>
      </div>

      {/* 顶部柔和融暗羽化 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 185,
          background:
            "linear-gradient(to bottom, #090D16 0%, rgba(9, 13, 22, 0.72) 38%, rgba(9, 13, 22, 0) 100%)",
          pointerEvents: "none",
        }}
      />
      {/* 底部宽幅丝绒融暗羽化，自然托起大号院线歌词 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 320,
          background:
            "linear-gradient(to top, #090D16 0%, rgba(9, 13, 22, 0.96) 36%, rgba(9, 13, 22, 0.58) 70%, rgba(9, 13, 22, 0) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
};

// ============================================================================
// 第三境（ACT 3B 后半 -> ACT 3C 人的尺度闭环 58.91 -- 76.00s）：原生 4:5 2K 厚涂油画《穿叶晨光 · 喘息缝隙》
// 对应英文副歌：「May the world stay soft and bright / Keep a little warmth in sight / May the days leave room to breathe / Soft as sunlight through the leaves」
// 骨稳光流：极缓定格退远展开视野 + 上方穿叶丁达尔晨光 (870, 560) 呼吸 + 露台双杯茶壶与石板碎金光斑微息
// ============================================================================
const TERRACE_DAPPLE_SPOTS = [
  { x: 540, y: 1710, rx: 118, ry: 48, phase: 0.3 },
  { x: 895, y: 1845, rx: 140, ry: 52, phase: 1.4 },
  { x: 1270, y: 1790, rx: 128, ry: 46, phase: 2.2 },
  { x: 1125, y: 1412, rx: 110, ry: 85, phase: 0.8 }, // 粗陶茶壶高光
  { x: 972, y: 1445, rx: 64, ry: 46, phase: 1.9 },   // 左茶杯
  { x: 1216, y: 1468, rx: 64, ry: 46, phase: 2.9 },  // 右茶杯
] as const;

export const VerticalEp06SunlitTerraceStage: React.FC<{
  frame: number;
  startFrame: number;
  closureFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, closureFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  const scale = mix(1.034, 1.0, easeOut(t));
  const shiftY = mix(-18, 6, easeOut(t));
  const sunWake = easeOut(prog(frame, startFrame + 8, closureFrame + 28));
  const canopyGlowOp = 0.22 + clamp01(energy) * 0.20;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 68,
        width: 1080,
        height: 1250,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: -36,
          width: 1080,
          height: 1350,
          transformOrigin: "50% 48%",
          transform: `translate3d(0, ${shiftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
        }}
      >
        <Img
          src={staticFile("being-small-world-ep06/images/scene02_sunlit_leaves_terrace.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1817x2272 坐标系内的穿叶晨光束、茶壶双杯与石板碎金光斑 */}
        <svg
          viewBox="0 0 1817 2272"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        >
          <defs>
            <filter id="ep06v-terrace-beam-blur" filterUnits="userSpaceOnUse" x="-60" y="-60" width="1940" height="2400">
              <feGaussianBlur stdDeviation="44" />
            </filter>
            <radialGradient id="ep06v-terrace-canopy" cx="48%" cy="28%" r="48%">
              <stop offset="0%" stopColor="rgba(255, 246, 212, 0.66)" />
              <stop offset="46%" stopColor="rgba(246, 208, 142, 0.26)" />
              <stop offset="100%" stopColor="rgba(246, 208, 142, 0)" />
            </radialGradient>
            <linearGradient id="ep06v-terrace-ray" x1="36%" y1="16%" x2="72%" y2="86%">
              <stop offset="0%" stopColor="rgba(255, 248, 220, 0.34)" />
              <stop offset="52%" stopColor="rgba(243, 201, 122, 0.14)" />
              <stop offset="100%" stopColor="rgba(243, 201, 122, 0)" />
            </linearGradient>
            <radialGradient id="ep06v-terrace-dapple" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 248, 222, 0.68)" />
              <stop offset="52%" stopColor="rgba(243, 201, 122, 0.24)" />
              <stop offset="100%" stopColor="rgba(243, 201, 122, 0)" />
            </radialGradient>
          </defs>

          {/* 穿过树叶缝隙的奶金晨光核心呼吸 (870, 560) */}
          <ellipse cx={870} cy={560} rx={680} ry={430} fill="url(#ep06v-terrace-canopy)" opacity={canopyGlowOp} />

          {/* 两道柔和透叶斜射晨光束 */}
          <g filter="url(#ep06v-terrace-beam-blur)" opacity={0.34 + sunWake * 0.28 + clamp01(energy) * 0.14}>
            <polygon points="720,280 980,280 1320,1780 940,1780" fill="url(#ep06v-terrace-ray)" />
            <polygon points="480,360 690,360 880,1720 560,1720" fill="url(#ep06v-terrace-ray)" opacity={0.72} />
          </g>

          {/* 露台茶壶、双杯与石板碎金光斑错相微息 */}
          {TERRACE_DAPPLE_SPOTS.map((sp, idx) => {
            const b = 0.54 + 0.46 * Math.sin(t * Math.PI * 2.6 + sp.phase);
            return (
              <ellipse
                key={idx}
                cx={sp.x}
                cy={sp.y}
                rx={sp.rx}
                ry={sp.ry}
                fill="url(#ep06v-terrace-dapple)"
                opacity={(0.22 + sunWake * 0.40) * b}
              />
            );
          })}
        </svg>
      </div>

      {/* 顶部柔和融暗羽化 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 185,
          background:
            "linear-gradient(to bottom, #090D16 0%, rgba(9, 13, 22, 0.72) 38%, rgba(9, 13, 22, 0) 100%)",
          pointerEvents: "none",
        }}
      />
      {/* 底部宽幅丝绒融暗羽化 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 320,
          background:
            "linear-gradient(to top, #090D16 0%, rgba(9, 13, 22, 0.96) 36%, rgba(9, 13, 22, 0.56) 70%, rgba(9, 13, 22, 0) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
};

// ============================================================================
// ACT 1 竖屏暮色冷钴蓝松节油薄涂暗底（挂于 OpeningOilBrushReveal 底层）
// 淡透老城暮蓝石墙与暖灯余韵，彻底消灭前 4 秒纯黑空旷感
// ============================================================================
const V6_UNDERWASH_MOTES = [
  { x0: 245, y0: 355, dx: 40, dy: -38, r: 2.6, warm: true, op: 0.48 },
  { x0: 410, y0: 520, dx: 36, dy: -46, r: 2.3, warm: false, op: 0.44 },
  { x0: 555, y0: 400, dx: 44, dy: -42, r: 2.8, warm: true, op: 0.50 },
  { x0: 710, y0: 495, dx: 38, dy: -40, r: 2.2, warm: true, op: 0.46 },
  { x0: 795, y0: 645, dx: 32, dy: -36, r: 2.0, warm: false, op: 0.42 },
  { x0: 455, y0: 765, dx: 30, dy: -34, r: 2.2, warm: true, op: 0.38 },
] as const;

export const VerticalEp06TurpentineUnderwash: React.FC<{
  frame: number;
  brushStart?: number;
  brushEnd?: number;
}> = ({ frame, brushStart = 148, brushEnd = 236 }) => {
  if (frame >= brushEnd) return null;

  const enterP = easeOut(prog(frame, 0, 22));
  const preT = prog(frame, 0, brushEnd);
  const paintRevealFade = 1 - easeInOut(prog(frame, brushStart + 20, brushEnd - 8));
  const warmBuild = 0.78 + 0.32 * easeInOut(prog(frame, 14, brushStart));

  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          opacity: mix(0.24, 0.36, enterP),
          filter: "blur(3.6px) saturate(0.46) brightness(0.40) contrast(1.08)",
        }}
      >
        <VerticalEp06OilStage frame={frame} startFrame={144} />
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 58% at 50% 42%, rgba(10, 16, 30, 0.44) 0%, rgba(7, 11, 20, 0.76) 64%, rgba(5, 8, 15, 0.92) 100%)",
        }}
      />

      {paintRevealFade > 0.005 && (
        <svg
          viewBox="0 0 1080 1920"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            mixBlendMode: "screen",
            opacity: enterP * paintRevealFade,
          }}
        >
          <defs>
            <radialGradient id="ep06v-under-lantern" cx="48%" cy="38%" r="44%">
              <stop offset="0%" stopColor="rgba(243, 201, 122, 0.22)" />
              <stop offset="52%" stopColor="rgba(240, 185, 142, 0.09)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <radialGradient id="ep06v-under-twilight" cx="62%" cy="34%" r="46%">
              <stop offset="0%" stopColor="rgba(111, 154, 200, 0.16)" />
              <stop offset="58%" stopColor="rgba(68, 92, 142, 0.08)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
          </defs>

          <rect width="1080" height="1920" fill="url(#ep06v-under-lantern)" opacity={warmBuild} />
          <rect width="1080" height="1920" fill="url(#ep06v-under-twilight)" />

          <ellipse
            cx={555}
            cy={600}
            rx={480}
            ry={192}
            transform="rotate(-17 555 600)"
            fill="none"
            stroke="rgba(232, 200, 146, 0.14)"
            strokeWidth={1.1}
          />

          {V6_UNDERWASH_MOTES.map((m, idx) => {
            const x = m.x0 + m.dx * preT;
            const y = m.y0 + m.dy * preT;
            const pulse = 0.72 + 0.28 * Math.sin(preT * Math.PI * 1.6 + idx * 1.2);
            return (
              <g key={idx} opacity={m.op * pulse}>
                <circle
                  cx={x}
                  cy={y}
                  r={m.r * 3.4}
                  fill={m.warm ? "rgba(243, 201, 122, 0.28)" : "rgba(128, 174, 214, 0.24)"}
                />
                <circle cx={x} cy={y} r={m.r} fill={m.warm ? "#FFEEC4" : "#CCE6FA"} />
              </g>
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 1 EP.06 专属图形母题：喘息缝隙与温柔庭院微标线（随刮刀起笔轻点粗木桌热陶杯中心）
// ============================================================================
export const VerticalGentleApertureField: React.FC<{
  frame: number;
  igniteFrame?: number;
  exitFrame?: number;
}> = ({ frame, igniteFrame = 148, exitFrame = 304 }) => {
  if (frame > exitFrame + 6) return null;

  const enterOp = easeOut(prog(frame, 0, 20));
  const exitOp = 1 - easeInOut(prog(frame, exitFrame - 24, exitFrame));
  const globalOp = enterOp * exitOp;
  if (globalOp <= 0.004) return null;

  const surgeP = easeInOut(prog(frame, igniteFrame, igniteFrame + 38));
  const axisOp = (1 - surgeP * 0.72) * 0.64;
  const rippleT = prog(frame, 14, igniteFrame + 24);
  const [cupCx, cupCy] = mapEp06OilPt(1024, 742);
  const guideOp =
    easeOut(prog(frame, igniteFrame + 2, igniteFrame + 22)) *
    (1 - prog(frame, igniteFrame + 52, igniteFrame + 86));

  return (
    <svg
      viewBox="0 0 1080 1920"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        opacity: globalOp,
      }}
    >
      <defs>
        <linearGradient id="ep06v-gentle-axis" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(111, 154, 200, 0)" />
          <stop offset="22%" stopColor="rgba(111, 154, 200, 0.60)" />
          <stop offset="50%" stopColor="rgba(252, 228, 174, 0.90)" />
          <stop offset="78%" stopColor="rgba(240, 185, 142, 0.58)" />
          <stop offset="100%" stopColor="rgba(240, 185, 142, 0)" />
        </linearGradient>
      </defs>

      {axisOp > 0.01 && (
        <g opacity={axisOp}>
          <path
            d="M 225 992 Q 360 944 510 960"
            fill="none"
            stroke="url(#ep06v-gentle-axis)"
            strokeWidth={1.0}
            opacity={0.44}
          />
          <path
            d="M 570 960 Q 720 944 855 992"
            fill="none"
            stroke="url(#ep06v-gentle-axis)"
            strokeWidth={1.0}
            opacity={0.44}
          />
          <line x1={180} y1={995} x2={900} y2={995} stroke="url(#ep06v-gentle-axis)" strokeWidth={1.15} />
          {[0, 0.45].map((phase, idx) => {
            const rt = (rippleT + phase) % 1;
            const rr = mix(10, 102, easeOut(rt));
            const ro = Math.sin(rt * Math.PI) * 0.34;
            return (
              <circle
                key={idx}
                cx={540}
                cy={995}
                r={rr}
                fill="none"
                stroke="#F3C97A"
                strokeWidth={1.0}
                opacity={ro}
              />
            );
          })}
          {[-240, -165, -90, 90, 165, 240].map((dx, i) => (
            <circle
              key={i}
              cx={540 + dx}
              cy={995}
              r={2.1}
              fill={i < 3 ? "#8EB8DC" : "#F3C97A"}
              opacity={0.54 - Math.abs(i - 2.5) * 0.08}
            />
          ))}
          <circle cx={540} cy={995} r={3.2} fill="#FFF2CE" />
        </g>
      )}

      {guideOp > 0.008 && (
        <g opacity={guideOp}>
          <circle
            cx={cupCx}
            cy={cupCy}
            r={mix(22, 6, easeOut(prog(frame, igniteFrame + 4, igniteFrame + 26)))}
            fill="none"
            stroke="#FAE0A6"
            strokeWidth={1.25}
            opacity={0.76}
          />
          <circle cx={cupCx} cy={cupCy} r={3.4} fill="#FFF6DA" />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// ACT 2A 竖屏暗房「三句留白」（踩 G 大调 B4 -> D5 -> G5 错拍显影 EP.06 朴素体验三折）
// ============================================================================
type V6QuoteBeat = {
  id: string;
  num: string;
  line1: string;
  line2?: string;
  fontSize?: number;
  start: number;
  end: number;
  cy: number;
  brushPath: string;
};

const V6_THREE_QUOTES: V6QuoteBeat[] = [
  {
    id: "v6q1",
    num: "EXCERPT · 01",
    line1: "安静的独处，",
    line2: "听见温和的回响。",
    fontSize: 42,
    start: 308,
    end: 350,
    cy: 750,
    brushPath: "M 185 778 Q 540 752 895 782",
  },
  {
    id: "v6q2",
    num: "EXCERPT · 02",
    line1: "让好奇与创造，",
    line2: "不必总向尺子低头。",
    fontSize: 42,
    start: 342,
    end: 384,
    cy: 950,
    brushPath: "M 190 978 Q 535 952 890 982",
  },
  {
    id: "v6q3",
    num: "EXCERPT · 03",
    line1: "当屏幕越来越光滑，",
    line2: "带着毛边的温度反而最金贵。",
    fontSize: 38,
    start: 374,
    end: 412,
    cy: 1145,
    brushPath: "M 190 1172 Q 540 1146 890 1176",
  },
];

export const VerticalEp06ThreeQuotesReel: React.FC<{
  frame: number;
  startFrame?: number;
  endFrame?: number;
}> = ({ frame, startFrame = 304, endFrame = 416 }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const bgIn = easeInOut(prog(frame, startFrame, startFrame + 10));
  const labelOut = 1 - easeInOut(prog(frame, endFrame - 12, endFrame - 2));
  if (bgIn <= 0.004) return null;

  return (
    <AbsoluteFill style={{ backgroundColor: "#080A10", opacity: bgIn, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(232, 182, 102, 0.14) 0%, rgba(86, 128, 174, 0.12) 50%, rgba(8, 10, 16, 0.96) 100%)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          position: "absolute",
          top: 210,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 14,
          opacity: 0.58 * labelOut,
          pointerEvents: "none",
        }}
      >
        <div style={{ width: 28, height: 1, background: "rgba(236, 204, 148, 0.45)" }} />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 14,
            letterSpacing: "0.30em",
            color: "rgba(240, 212, 162, 0.86)",
          }}
        >
          EXCERPTS · EP.06
        </span>
        <div style={{ width: 28, height: 1, background: "rgba(236, 204, 148, 0.45)" }} />
      </div>

      {/* 三道蜜金 × 暮蓝短笔刷（filterUnits="userSpaceOnUse" 锁锚零漂移） */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <defs>
          <filter
            id="ep06v-q-brush-flt"
            filterUnits="userSpaceOnUse"
            x="40"
            y="600"
            width="1000"
            height="740"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.044" numOctaves="3" seed="61" result="qn" />
            <feDisplacementMap in="SourceGraphic" in2="qn" scale="28" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <linearGradient id="ep06v-q-brush-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(240, 185, 142, 0)" />
            <stop offset="18%" stopColor="rgba(243, 201, 122, 0.28)" />
            <stop offset="56%" stopColor="rgba(243, 201, 122, 0.24)" />
            <stop offset="86%" stopColor="rgba(111, 154, 200, 0.26)" />
            <stop offset="100%" stopColor="rgba(111, 154, 200, 0)" />
          </linearGradient>
        </defs>

        {V6_THREE_QUOTES.map((q) => {
          if (frame < q.start - 2 || frame > q.end + 2) return null;
          const drawP = easeOut(prog(frame, q.start, q.start + 12));
          const fadeOut = 1 - easeInOut(prog(frame, q.end - 9, q.end));
          return (
            <g key={`b-${q.id}`} opacity={fadeOut} filter="url(#ep06v-q-brush-flt)">
              <path
                d={q.brushPath}
                fill="none"
                stroke="url(#ep06v-q-brush-grad)"
                strokeWidth={84}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - drawP}
              />
            </g>
          );
        })}
      </svg>

      {V6_THREE_QUOTES.map((q) => {
        if (frame < q.start || frame > q.end) return null;
        const inP = easeOut(prog(frame, q.start, q.start + 10));
        const outP = 1 - easeInOut(prog(frame, q.end - 8, q.end));
        const op = Math.min(inP, outP);
        if (op <= 0.004) return null;
        const shiftY = mix(16, 0, inP) - mix(0, 10, 1 - outP);
        const tracking = mix(0.10, 0.068, inP);

        return (
          <div
            key={q.id}
            style={{
              position: "absolute",
              left: 168,
              right: 168,
              top: q.cy,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              gap: 15,
              opacity: op,
              transform: `translate3d(0, calc(-50% + ${shiftY.toFixed(2)}px), 0)`,
              pointerEvents: "none",
            }}
          >
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 13,
                letterSpacing: "0.26em",
                color: "rgba(243, 201, 122, 0.82)",
              }}
            >
              {q.num}
            </span>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: q.fontSize ?? 42,
                fontWeight: 400,
                lineHeight: 1.44,
                letterSpacing: `${tracking.toFixed(3)}em`,
                color: "rgba(250, 246, 236, 0.96)",
                textShadow: "0 4px 28px rgba(4, 6, 12, 0.95)",
                whiteSpace: "nowrap",
              }}
            >
              <div>{q.line1}</div>
              {q.line2 && <div>{q.line2}</div>}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 2B-入口 · 竖屏方案 A「暗房推门 · 暖光门缝展开」
// ============================================================================
const V6_DOOR_DUST = [
  { side: -1, y0: 460, dx: 180, dy: -24, r: 2.4, delay: 0.04, op: 0.62 },
  { side: -1, y0: 760, dx: 230, dy: 18, r: 2.9, delay: 0.00, op: 0.72 },
  { side: -1, y0: 1120, dx: 205, dy: 30, r: 2.0, delay: 0.08, op: 0.54 },
  { side: 1, y0: 540, dx: 210, dy: -16, r: 2.3, delay: 0.02, op: 0.58 },
  { side: 1, y0: 910, dx: 250, dy: 14, r: 3.0, delay: 0.05, op: 0.70 },
  { side: 1, y0: 1280, dx: 190, dy: 26, r: 2.1, delay: 0.10, op: 0.52 },
  { side: -1, y0: 1420, dx: 165, dy: 18, r: 1.7, delay: 0.12, op: 0.44 },
] as const;

export const VerticalEp06PodcastDoorway: React.FC<{
  frame: number;
  startFrame: number;
  voiceStartFrame: number;
  revealStartFrame: number;
  endFrame: number;
  voiceEnergy: number;
  headerLineY?: number;
}> = ({
  frame,
  startFrame,
  voiceStartFrame,
  revealStartFrame,
  endFrame,
  voiceEnergy,
  headerLineY = 226,
}) => {
  if (frame < startFrame || frame > endFrame + 2) return null;

  const stageIn = easeInOut(prog(frame, startFrame, startFrame + 10));
  const openT = prog(frame, revealStartFrame, endFrame);
  const openEased = mix(easeInOut(openT), easeOut(openT), 0.32);
  const halfGap = mix(0, 740, openEased);
  const leftEdge = 540 - halfGap;
  const rightEdge = 540 + halfGap;

  const featherW = mix(0, 175, easeOut(prog(frame, revealStartFrame, revealStartFrame + 7)));
  const doorPanelW = Math.max(0, leftEdge + featherW * 0.45);

  const slitDrawIn = easeOut(prog(frame, startFrame + 5, voiceStartFrame));
  const slitHeight = mix(0, 1120, slitDrawIn);
  const slitUnite = easeInOut(prog(frame, revealStartFrame - 8, revealStartFrame + 1));
  const slitPreOpenOp =
    stageIn * slitDrawIn * (1 - easeOut(prog(frame, revealStartFrame + 1, revealStartFrame + 6)));

  const welcomeIn = easeOut(prog(frame, voiceStartFrame - 4, voiceStartFrame + 14));
  const welcomeOut = 1 - easeInOut(prog(frame, revealStartFrame - 10, revealStartFrame));
  const welcomeOp = Math.min(welcomeIn, welcomeOut);

  const urlOp =
    easeOut(prog(frame, voiceStartFrame + 4, voiceStartFrame + 20)) *
    (1 - easeInOut(prog(frame, revealStartFrame - 10, revealStartFrame)));

  const rimGlowEnv =
    openT > 0.002 && openT < 0.998 ? Math.sin(Math.pow(openT, 0.82) * Math.PI) : 0;
  const sunWashOp = openT > 0.02 && openT < 0.98 ? Math.sin(openT * Math.PI) * 0.22 : 0;

  const headerSweepW = Math.min(820, halfGap * 1.65);
  const headerSweepOp = openT > 0.03 && openT < 0.98 ? Math.sin(openT * Math.PI) * 0.84 : 0;

  const waveWeights = [0.54, 0.86, 1.0, 0.84, 0.50];
  const waveLevel = clamp01(voiceEnergy * 1.08);
  const closedAmbientOp = stageIn * (1 - easeOut(prog(frame, revealStartFrame, revealStartFrame + 14)));

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      {doorPanelW > 0.5 && stageIn > 0.004 && (
        <>
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: Number(doorPanelW.toFixed(2)),
              opacity: stageIn,
              background:
                featherW > 2
                  ? `linear-gradient(90deg, #080A10 0%, #080A10 calc(100% - ${featherW.toFixed(1)}px), rgba(8, 10, 16, 0.92) calc(100% - ${(featherW * 0.68).toFixed(1)}px), rgba(11, 12, 18, 0.54) calc(100% - ${(featherW * 0.34).toFixed(1)}px), rgba(16, 15, 20, 0) 100%)`
                  : "#080A10",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              right: 0,
              width: Number(doorPanelW.toFixed(2)),
              opacity: stageIn,
              background:
                featherW > 2
                  ? `linear-gradient(270deg, #080A10 0%, #080A10 calc(100% - ${featherW.toFixed(1)}px), rgba(8, 10, 16, 0.92) calc(100% - ${(featherW * 0.68).toFixed(1)}px), rgba(11, 12, 18, 0.54) calc(100% - ${(featherW * 0.34).toFixed(1)}px), rgba(16, 15, 20, 0) 100%)`
                  : "#080A10",
            }}
          />
        </>
      )}

      {closedAmbientOp > 0.004 && (
        <AbsoluteFill
          style={{
            opacity: closedAmbientOp,
            background:
              "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(232, 182, 102, 0.14) 0%, rgba(86, 128, 174, 0.10) 48%, rgba(8, 10, 16, 0) 100%)",
          }}
        />
      )}

      {(slitPreOpenOp > 0.004 || rimGlowEnv > 0.004) && (
        <svg
          viewBox="0 0 1080 1920"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
        >
          <defs>
            <clipPath id="ep06v-door-aperture-clip">
              <rect
                x={Math.max(0, leftEdge)}
                y={0}
                width={Math.max(0, Math.min(1080, rightEdge) - Math.max(0, leftEdge))}
                height={1920}
              />
            </clipPath>
            <filter
              id="ep06v-door-sunwash-blur"
              filterUnits="userSpaceOnUse"
              x="-140"
              y="-140"
              width="1360"
              height="2200"
            >
              <feGaussianBlur stdDeviation="52" />
            </filter>
            <linearGradient id="ep06v-slit-v-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(243, 201, 122, 0)" />
              <stop offset="16%" stopColor="rgba(246, 210, 140, 0.72)" />
              <stop offset="36%" stopColor={`rgba(246, 210, 140, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="50%" stopColor={`rgba(255, 240, 198, ${mix(0.04, 0.94, slitUnite).toFixed(2)})`} />
              <stop offset="64%" stopColor={`rgba(246, 210, 140, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="84%" stopColor="rgba(246, 210, 140, 0.72)" />
              <stop offset="100%" stopColor="rgba(243, 201, 122, 0)" />
            </linearGradient>
            <linearGradient id="ep06v-rim-hairline-v" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(244, 206, 134, 0)" />
              <stop offset="14%" stopColor="rgba(248, 218, 156, 0.44)" />
              <stop offset="50%" stopColor="rgba(255, 240, 198, 0.56)" />
              <stop offset="86%" stopColor="rgba(248, 218, 156, 0.44)" />
              <stop offset="100%" stopColor="rgba(244, 206, 134, 0)" />
            </linearGradient>
            <radialGradient id="ep06v-slit-mist" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(243, 198, 118, 0.24)" />
              <stop offset="48%" stopColor="rgba(218, 162, 92, 0.10)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <linearGradient id="ep06v-rim-left-soft" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(232, 178, 96, 0)" />
              <stop offset="42%" stopColor="rgba(243, 198, 118, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 224, 168, 0.24)" />
              <stop offset="78%" stopColor="rgba(236, 192, 120, 0.08)" />
              <stop offset="100%" stopColor="rgba(111, 154, 200, 0)" />
            </linearGradient>
            <linearGradient id="ep06v-rim-right-soft" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(232, 178, 96, 0)" />
              <stop offset="42%" stopColor="rgba(243, 198, 118, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 224, 168, 0.24)" />
              <stop offset="78%" stopColor="rgba(236, 192, 120, 0.08)" />
              <stop offset="100%" stopColor="rgba(111, 154, 200, 0)" />
            </linearGradient>
            <linearGradient id="ep06v-door-sunwash" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="rgba(255, 224, 158, 0.28)" />
              <stop offset="46%" stopColor="rgba(232, 176, 108, 0.14)" />
              <stop offset="100%" stopColor="rgba(111, 154, 200, 0)" />
            </linearGradient>
          </defs>

          {slitPreOpenOp > 0.004 && (
            <g opacity={slitPreOpenOp}>
              <ellipse
                cx={540}
                cy={920}
                rx={mix(105, 180, slitUnite)}
                ry={mix(460, 740, slitUnite)}
                fill="url(#ep06v-slit-mist)"
                opacity={0.78 + slitUnite * 0.32}
              />
              <rect
                x={540 - mix(12, 22, slitUnite)}
                y={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                width={mix(24, 44, slitUnite)}
                height={mix(slitHeight, 1520, slitUnite)}
                fill="url(#ep06v-slit-v-grad)"
                opacity={0.28 + slitUnite * 0.26}
                style={{ filter: "blur(10px)" }}
              />
              <line
                x1={540}
                y1={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                x2={540}
                y2={920 + mix(slitHeight * 0.5, 760, slitUnite)}
                stroke="url(#ep06v-slit-v-grad)"
                strokeWidth={mix(1.4, 2.1, slitUnite)}
              />
            </g>
          )}

          {rimGlowEnv > 0.004 && (
            <g>
              {sunWashOp > 0.004 && (
                <g clipPath="url(#ep06v-door-aperture-clip)" opacity={sunWashOp}>
                  <polygon
                    points="60,-80 720,-80 1020,2000 220,2000"
                    fill="url(#ep06v-door-sunwash)"
                    filter="url(#ep06v-door-sunwash-blur)"
                  />
                </g>
              )}

              {leftEdge > -180 && (
                <g opacity={rimGlowEnv}>
                  <rect x={leftEdge - 115} y={0} width={200} height={1920} fill="url(#ep06v-rim-left-soft)" />
                  <line x1={leftEdge} y1={110} x2={leftEdge} y2={1790} stroke="url(#ep06v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}
              {rightEdge < 1260 && (
                <g opacity={rimGlowEnv}>
                  <rect x={rightEdge - 85} y={0} width={200} height={1920} fill="url(#ep06v-rim-right-soft)" />
                  <line x1={rightEdge} y1={110} x2={rightEdge} y2={1790} stroke="url(#ep06v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}

              <g clipPath="url(#ep06v-door-aperture-clip)">
                {V6_DOOR_DUST.map((d, idx) => {
                  const dt = prog(openT, d.delay, Math.min(1, d.delay + 0.80));
                  if (dt <= 0.002 || dt >= 0.998) return null;
                  const px = 540 + d.side * (28 + (halfGap * 0.62 + d.dx * 0.25) * easeOut(dt));
                  const py = d.y0 + d.dy * easeOut(dt);
                  const dop = Math.sin(dt * Math.PI) * d.op * 0.82;
                  return (
                    <g key={idx} opacity={dop}>
                      <circle cx={px} cy={py} r={d.r * 3.4} fill="rgba(248, 212, 142, 0.24)" />
                      <circle cx={px} cy={py} r={d.r * 0.85} fill="#FFF6DC" />
                    </g>
                  );
                })}
              </g>
            </g>
          )}
        </svg>
      )}

      {welcomeOp > 0.004 && (
        <div
          style={{
            position: "absolute",
            left: 168,
            right: 168,
            top: 920,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            transform: "translate3d(0, -50%, 0)",
          }}
        >
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 13,
              letterSpacing: "0.32em",
              color: "rgba(236, 204, 148, 0.80)",
              marginBottom: 20,
              opacity: welcomeOp * 0.92,
              textShadow: "0 2px 16px rgba(6, 8, 14, 0.96)",
            }}
          >
            PODCAST SOUNDSCAPE
          </span>

          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 9,
              opacity: welcomeOp,
              transform: `translate3d(0, ${mix(10, 0, welcomeIn).toFixed(2)}px, 0)`,
              textShadow: "0 8px 34px rgba(4, 6, 12, 0.98), 0 0 26px rgba(243, 201, 122, 0.22)",
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_KAI, fontSize: 42, fontWeight: 400, letterSpacing: "0.14em", color: "rgba(250, 245, 234, 0.98)" }}>
              欢迎收听
            </span>
            <span
              style={{
                fontFamily: FONT_EDITORIAL_ITALIC,
                fontStyle: "italic",
                fontSize: 48,
                letterSpacing: "0.05em",
                color: "#F5CF86",
                textShadow: "0 0 26px rgba(243, 201, 122, 0.44), 0 8px 34px rgba(4, 6, 12, 0.98)",
              }}
            >
              Being
            </span>
            <span style={{ fontFamily: FONT_KAI, fontSize: 42, fontWeight: 400, letterSpacing: "0.14em", color: "rgba(250, 245, 234, 0.98)" }}>
              的声场
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 16,
              marginTop: 28,
              opacity: urlOp,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, height: 22 }}>
              {waveWeights.map((w, idx) => {
                const scaleY = 0.20 + waveLevel * w * 0.80;
                return (
                  <div
                    key={idx}
                    style={{
                      width: 2.6,
                      height: 22,
                      borderRadius: 2,
                      backgroundColor: idx === 2 ? "#F8DCA0" : "rgba(236, 202, 144, 0.84)",
                      transform: `scaleY(${scaleY.toFixed(3)})`,
                    }}
                  />
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: 0.80 }}>
              <div style={{ width: 28, height: 1, background: "rgba(230, 198, 142, 0.48)" }} />
              <span style={{ fontFamily: FONT_MONO, fontSize: 14, letterSpacing: "0.26em", color: "rgba(238, 210, 160, 0.88)" }}>
                podcast.being.net.ai · EP.06
              </span>
              <div style={{ width: 28, height: 1, background: "rgba(230, 198, 142, 0.48)" }} />
            </div>
          </div>
        </div>
      )}

      {headerSweepOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            top: headerLineY,
            left: "50%",
            width: Number(headerSweepW.toFixed(1)),
            height: 2,
            transform: "translateX(-50%)",
            opacity: headerSweepOp,
            background:
              "linear-gradient(90deg, rgba(248, 218, 152, 0) 0%, rgba(255, 238, 190, 0.94) 50%, rgba(248, 218, 152, 0) 100%)",
            boxShadow: "0 0 18px rgba(246, 210, 140, 0.58)",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// 彩蛋 2（竖屏版）：从「人的尺度。」尾字实测点 (683.05, 784.28) 飘出蜜金星尘丝吻上黑胶落针点 (747.53, 525.77)
// ============================================================================
const V6_THREAD_MOTES = [
  { triggerT: 0.25, dx: 18, dy: -16, r: 2.5, col: "#FFE9B4" },
  { triggerT: 0.52, dx: -16, dy: -20, r: 2.8, col: "#A0C4E4" },
  { triggerT: 0.78, dx: 16, dy: 14, r: 2.3, col: "#F6C296" },
] as const;

export const VerticalScaleToVinylThread: React.FC<{
  frame: number;
  launchFrame: number;
  arriveFrame: number;
  fadeEndFrame: number;
  startPt: [number, number];
  endPt: [number, number];
}> = ({ frame, launchFrame, arriveFrame, fadeEndFrame, startPt, endPt }) => {
  if (frame < launchFrame - 2 || frame > fadeEndFrame + 2) return null;

  const p1: [number, number] = [startPt[0] + 108, startPt[1] - 48];
  const p2: [number, number] = [endPt[0] + 72, (startPt[1] + endPt[1]) * 0.5 - 32];
  const bezierD = `M ${startPt[0]} ${startPt[1]} C ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}, ${endPt[0]} ${endPt[1]}`;

  const originT = prog(frame, launchFrame - 2, launchFrame + 12);
  const originEnv = originT > 0.002 && originT < 0.998 ? Math.sin(originT * Math.PI) : 0;

  const headT = easeInOut(prog(frame, launchFrame, arriveFrame));
  const tailT = easeInOut(prog(frame, launchFrame + 4, arriveFrame + 6));
  const segLen = Math.max(0, headT - tailT);
  const trailFade = 1 - easeInOut(prog(frame, arriveFrame + 2, fadeEndFrame));

  const [headX, headY] = cubicPt(startPt, p1, p2, endPt, headT);
  const headOp =
    easeOut(prog(frame, launchFrame, launchFrame + 4)) *
    (1 - easeInOut(prog(frame, arriveFrame + 1, arriveFrame + 7)));

  const kissT = prog(frame, arriveFrame - 2, fadeEndFrame - 1);
  const kissEnv = kissT > 0.002 && kissT < 0.998 ? Math.sin(kissT * Math.PI) : 0;

  return (
    <svg
      viewBox="0 0 1080 1920"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        mixBlendMode: "screen",
        pointerEvents: "none",
      }}
    >
      <defs>
        <linearGradient id="ep06v-gold-thread-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(111, 154, 200, 0.52)" />
          <stop offset="48%" stopColor="rgba(243, 201, 122, 0.92)" />
          <stop offset="100%" stopColor="rgba(255, 246, 218, 0.98)" />
        </linearGradient>
        <radialGradient id="ep06v-gold-thread-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 232, 0.96)" />
          <stop offset="36%" stopColor="rgba(243, 201, 122, 0.52)" />
          <stop offset="100%" stopColor="rgba(243, 201, 122, 0)" />
        </radialGradient>
      </defs>

      {originEnv > 0.005 && (
        <g opacity={originEnv * 0.72}>
          <circle cx={startPt[0]} cy={startPt[1]} r={24} fill="url(#ep06v-gold-thread-spark)" />
          <circle cx={startPt[0]} cy={startPt[1]} r={2.4} fill="#FFF4D4" />
        </g>
      )}

      {segLen > 0.002 && trailFade > 0.005 && (
        <g opacity={trailFade}>
          <path
            d={bezierD}
            fill="none"
            stroke="rgba(243, 194, 114, 0.36)"
            strokeWidth={7}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${segLen.toFixed(5)} 2`}
            strokeDashoffset={(-tailT).toFixed(5)}
            style={{ filter: "blur(3px)" }}
          />
          <path
            d={bezierD}
            fill="none"
            stroke="url(#ep06v-gold-thread-grad)"
            strokeWidth={1.8}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${segLen.toFixed(5)} 2`}
            strokeDashoffset={(-tailT).toFixed(5)}
          />
        </g>
      )}

      {V6_THREAD_MOTES.map((m, idx) => {
        const mt = prog(headT, m.triggerT, m.triggerT + 0.32);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const [ox, oy] = cubicPt(startPt, p1, p2, endPt, m.triggerT);
        const mx = ox + m.dx * easeOut(mt);
        const my = oy + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.80 * trailFade;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.4} fill="rgba(248, 212, 146, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill={m.col} />
          </g>
        );
      })}

      {headOp > 0.01 && (
        <g opacity={headOp}>
          <circle cx={headX} cy={headY} r={24} fill="url(#ep06v-gold-thread-spark)" />
          <FourPointStar x={headX} y={headY} r={8.2} fill="#FFF8E0" opacity={0.95} />
        </g>
      )}

      {kissEnv > 0.008 && (
        <g opacity={kissEnv}>
          <circle cx={endPt[0]} cy={endPt[1]} r={mix(14, 36, kissEnv)} fill="url(#ep06v-gold-thread-spark)" />
          <circle
            cx={endPt[0]}
            cy={endPt[1]}
            r={mix(6, 24, easeOut(kissT))}
            fill="none"
            stroke="#FCEAC2"
            strokeWidth={1.25}
            opacity={kissEnv * 0.75}
          />
          <FourPointStar x={endPt[0]} y={endPt[1]} r={11 * kissEnv} fill="#FFF8E0" opacity={0.96} />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// 彩蛋 3（竖屏版）：「熄灯听画」顺微风拂过黑胶光晕外缘的透光真绿叶（0px 遮挡封面与歌词，双伏笔穿叶晨光与片尾顶叶真猫）
// ============================================================================
const V6_LEAF_P0: [number, number] = [640, 410];
const V6_LEAF_P1: [number, number] = [820, 520];
const V6_LEAF_P2: [number, number] = [888, 790];
const V6_LEAF_P3: [number, number] = [815, 1070];

const V6_LEAF_POLLEN = [
  { trigger: 0.34, dx: -22, dy: -16, r: 2.5 },
  { trigger: 0.50, dx: 18, dy: 22, r: 2.2 },
  { trigger: 0.66, dx: -18, dy: 16, r: 2.0 },
] as const;

export const VerticalEp06LightsOutLeafEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const rawT = prog(frame, startFrame, endFrame);
  const t = mix(rawT, easeInOut(rawT), 0.34);
  const [bx, by] = cubicPt(V6_LEAF_P0, V6_LEAF_P1, V6_LEAF_P2, V6_LEAF_P3, t);

  const swayX = Math.sin(t * Math.PI * 2.1) * 12;
  const swayY = Math.sin(t * Math.PI * 2.7 + 0.45) * 10;
  const x = bx + swayX;
  const y = by + swayY;

  const rotZ = -32 + Math.sin(t * Math.PI * 2.1) * 22 + t * 28;
  const rotX = 16 + Math.sin(t * Math.PI * 1.9 + 0.3) * 20;
  const rotY = Math.cos(t * Math.PI * 1.7) * 26;

  const haloBell = Math.sin(t * Math.PI);
  const size = mix(54, 66, haloBell) - t * 4;
  const height = size * (512 / 350);

  const fadeIn = easeOut(prog(frame, startFrame, startFrame + 18));
  const fadeOut = 1 - easeInOut(prog(frame, endFrame - 22, endFrame));
  const opacity = Math.min(fadeIn, fadeOut) * 0.86;
  if (opacity <= 0.004) return null;

  const blurPx = mix(1.6, 0.5, haloBell);
  const bright = mix(0.76, 1.04, haloBell);
  const glowR = mix(6, 18, haloBell);
  const glowOp = 0.24 + haloBell * 0.34;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
      >
        {V6_LEAF_POLLEN.map((sp, idx) => {
          const spT = prog(rawT, sp.trigger, sp.trigger + 0.24);
          if (spT <= 0.002 || spT >= 0.998) return null;
          const [ox, oy] = cubicPt(V6_LEAF_P0, V6_LEAF_P1, V6_LEAF_P2, V6_LEAF_P3, sp.trigger);
          const spOp = Math.sin(spT * Math.PI) * 0.64 * fadeOut;
          const px = ox + sp.dx * easeOut(spT);
          const py = oy + sp.dy * easeOut(spT);
          return (
            <g key={idx} opacity={spOp}>
              <circle cx={px} cy={py} r={sp.r * 3.4} fill="rgba(246, 208, 136, 0.28)" />
              <circle cx={px} cy={py} r={sp.r} fill="#FFF6DA" />
            </g>
          );
        })}
      </svg>

      <div
        style={{
          position: "absolute",
          left: x,
          top: y,
          width: size,
          height,
          opacity,
          transform: `translate(-50%, -50%) perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg)`,
          transformOrigin: "50% 50%",
        }}
      >
        <Img
          src={staticFile("being-small-world/brand/hero-leaf.png")}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            display: "block",
            filter: `sepia(0.14) saturate(0.96) brightness(${bright.toFixed(3)}) hue-rotate(-2deg) blur(${blurPx.toFixed(2)}px) drop-shadow(0 0 ${glowR.toFixed(1)}px rgba(243, 201, 122, ${glowOp.toFixed(2)})) drop-shadow(0 10px 18px rgba(4, 6, 12, 0.55))`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3B 竖屏破框高潮舞台（四段中英院线大字歌词顺 Chorus 1 丝滑交棒，零叠字，全员 <= 744px 安全栏）
//   S1 (breakoutFrame..scaleLyricFrame):  愿独处时，听见回响 / 愿心深处，亮起微光
//   S2 (scaleLyricFrame..terraceFrame):   不必借尺，为谁丈量 / 亲手把梦，做成模样
//   S3 (terraceFrame..breatheFrame):      May the world stay soft and bright / Keep a little warmth in sight
//   S4 (breatheFrame..closureFrame):      May the days / leave room to breathe
// ============================================================================
export const VerticalEp06ClimaxStage: React.FC<{
  frame: number;
  enterFrame: number;
  scaleLyricFrame: number;
  terraceFrame: number;
  breatheFrame: number;
  exitFrame: number;
  energy: number;
  bands: number[];
}> = ({
  frame,
  enterFrame,
  scaleLyricFrame,
  terraceFrame,
  breatheFrame,
  exitFrame,
  energy,
  bands,
}) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 4) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 22));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 16, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const stanzas = [
    {
      id: "s1",
      start: enterFrame + 4,
      end: scaleLyricFrame - 6,
      line1: "愿独处时，听见回响",
      line2: "愿心深处，亮起微光",
      isEnglish: false,
      fontSize1: 44,
      fontSize2: 44,
      letterSpacing1: "0.07em",
      letterSpacing2: "0.07em",
      accent: "#FCE5B2",
      hasUnderline: true,
    },
    {
      id: "s2",
      start: scaleLyricFrame - 2,
      end: terraceFrame - 6,
      line1: "不必借尺，为谁丈量",
      line2: "亲手把梦，做成模样",
      isEnglish: false,
      fontSize1: 44,
      fontSize2: 44,
      letterSpacing1: "0.07em",
      letterSpacing2: "0.07em",
      accent: "#B4D6F0",
      hasUnderline: false,
    },
    {
      id: "s3",
      start: terraceFrame - 2,
      end: breatheFrame - 6,
      line1: "May the world stay soft and bright",
      line2: "Keep a little warmth in sight",
      isEnglish: true,
      fontSize1: 37,
      fontSize2: 37,
      letterSpacing1: "0.025em",
      letterSpacing2: "0.025em",
      accent: "#FCE5B2",
      hasUnderline: true,
    },
    {
      id: "s4",
      start: breatheFrame - 2,
      end: exitFrame - 4,
      line1: "May the days",
      line2: "leave room to breathe",
      isEnglish: true,
      fontSize1: 39,
      fontSize2: 42,
      letterSpacing1: "0.03em",
      letterSpacing2: "0.03em",
      accent: "#FCE5B2",
      hasUnderline: true,
    },
  ] as const;

  const dustSeeds = [
    { x0: 150, y0: 270, dx: 96, dy: 64, r: 2.4, phase: 0.1 },
    { x0: 290, y0: 410, dx: 88, dy: 62, r: 2.0, phase: 0.35 },
    { x0: 410, y0: 540, dx: 112, dy: 68, r: 2.7, phase: 0.6 },
    { x0: 230, y0: 680, dx: 84, dy: 56, r: 1.9, phase: 0.8 },
    { x0: 520, y0: 420, dx: 92, dy: 62, r: 2.2, phase: 0.22 },
    { x0: 360, y0: 810, dx: 86, dy: 54, r: 2.0, phase: 0.48 },
  ];
  const localT = prog(frame, enterFrame, exitFrame);

  return (
    <AbsoluteFill style={{ opacity: op, pointerEvents: "none" }}>
      {/* 轻盈暖灯与穿叶空气微光与微尘 */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
      >
        <defs>
          <filter id="ep06v-air-wash-soft" filterUnits="userSpaceOnUse" x="-80" y="-80" width="1240" height="2080">
            <feGaussianBlur stdDeviation="52" />
          </filter>
          <linearGradient id="ep06v-air-wash" x1="16%" y1="12%" x2="86%" y2="88%">
            <stop offset="0%" stopColor={`rgba(248, 214, 146, ${(0.18 + energy * 0.12).toFixed(3)})`} />
            <stop offset="48%" stopColor={`rgba(146, 186, 220, ${(0.09 + energy * 0.06).toFixed(3)})`} />
            <stop offset="100%" stopColor="rgba(111, 154, 200, 0)" />
          </linearGradient>
        </defs>
        <polygon
          points="-20,120 520,120 960,1360 320,1360"
          fill="url(#ep06v-air-wash)"
          filter="url(#ep06v-air-wash-soft)"
        />
        {dustSeeds.map((d, i) => {
          const t = (localT + d.phase) % 1;
          const x = d.x0 + d.dx * t;
          const y = d.y0 + d.dy * t;
          const dustOp = Math.sin(t * Math.PI) * (0.32 + energy * 0.24);
          return <circle key={i} cx={x} cy={y} r={d.r} fill="#FFF0C6" opacity={dustOp} />;
        })}
      </svg>

      {/* 下方安全区（严格对齐双侧 168px 安全栏 x = 168..912）无框大号院线歌词 + 5 频带细金声波 */}
      <div
        style={{
          position: "absolute",
          left: 168,
          right: 168,
          top: 1215,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: 22,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: inP * 0.90 }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 3.5, height: 18 }}>
            {bands.slice(0, 5).map((b, idx) => {
              const h = 0.22 + clamp01(b) * 0.78;
              return (
                <div
                  key={idx}
                  style={{
                    width: 2.6,
                    height: 18,
                    borderRadius: 2,
                    backgroundColor: idx % 2 === 0 ? "#F3C97A" : "#8EB8DC",
                    transformOrigin: "bottom center",
                    transform: `scaleY(${h.toFixed(3)})`,
                  }}
                />
              );
            })}
          </div>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 13,
              letterSpacing: "0.24em",
              color: "rgba(240, 210, 156, 0.88)",
            }}
          >
            TRACK 06 · 温热的回响
          </span>
        </div>

        <div style={{ position: "relative", width: "100%", height: 180 }}>
          {stanzas.map((st) => {
            if (frame < st.start || frame > st.end) return null;
            const sIn = easeOut(prog(frame, st.start, st.start + 16));
            const sOut = 1 - easeInOut(prog(frame, st.end - 14, st.end));
            const sOp = Math.min(sIn, sOut);
            if (sOp <= 0.004) return null;
            const l2In = easeOut(prog(frame, st.start + 12, st.start + 28));
            const ulP = st.hasUnderline ? easeOut(prog(frame, st.start + 18, st.start + 52)) : 0;
            const fontFam = st.isEnglish ? FONT_EDITORIAL_ITALIC : FONT_SERIF;

            return (
              <div
                key={st.id}
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: 18,
                  opacity: sOp,
                }}
              >
                <div
                  style={{
                    fontFamily: fontFam,
                    fontStyle: st.isEnglish ? "italic" : "normal",
                    fontSize: st.fontSize1,
                    fontWeight: 400,
                    lineHeight: 1.36,
                    letterSpacing: st.letterSpacing1,
                    color: "rgba(252, 248, 238, 0.97)",
                    transform: `translate3d(0, ${mix(12, 0, sIn).toFixed(2)}px, 0)`,
                    textShadow: "0 4px 28px rgba(5, 8, 14, 0.96)",
                    whiteSpace: "nowrap",
                  }}
                >
                  {st.line1}
                </div>

                <div
                  style={{
                    position: "relative",
                    display: "inline-block",
                    fontFamily: fontFam,
                    fontStyle: st.isEnglish ? "italic" : "normal",
                    fontSize: st.fontSize2,
                    fontWeight: st.isEnglish ? 400 : 500,
                    lineHeight: 1.34,
                    letterSpacing: st.letterSpacing2,
                    color: st.accent,
                    opacity: l2In,
                    transform: `translate3d(0, ${mix(10, 0, l2In).toFixed(2)}px, 0)`,
                    textShadow: "0 4px 28px rgba(5, 8, 14, 0.96), 0 0 24px rgba(243, 201, 122, 0.28)",
                    whiteSpace: "nowrap",
                  }}
                >
                  {st.line2}
                  {ulP > 0.005 && (
                    <div
                      style={{
                        position: "absolute",
                        left: 0,
                        bottom: -10,
                        width: `${(ulP * 100).toFixed(2)}%`,
                        height: 2.4,
                        background:
                          "linear-gradient(90deg, rgba(243, 201, 122, 0.96) 0%, rgba(142, 184, 220, 0.88) 72%, rgba(142, 184, 220, 0) 100%)",
                        boxShadow: "0 0 14px rgba(243, 201, 122, 0.56)",
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3C 竖屏「人的尺度」穿叶晨光闭环 + 彩蛋 4：
// 呼应「当技术不断往前推进的时候，总得有人心里还惦记着『人的尺度』」与「Soft as sunlight through the leaves」：
// 双坐标「现实摩擦 · REALITY」与「人的尺度 · WARMTH」沿 640px 安全标尺向两侧舒展打开，
// 上方绘出穿叶晨光弧（顶点 y=42，距顶部标签底沿 y=22 留足 20px 净空零触字！），沿弧点亮 3 颗晨光星点，
// 中央亮起「留出喘息的缝隙 · HUMAN SCALE」！
// 左上安全区 (208, 212) 轻现 TIASAILE 小猫角标，唤醒甩出 G¹ 金星轨直切第四幕莫奈光环！
// ============================================================================
export const V6_CAT_BADGE_PT: [number, number] = [208, 212];

export const VerticalEp06HumanScaleClosure: React.FC<{
  frame: number;
  enterFrame: number;
  exitFrame: number;
  badgeAppearFrame: number;
}> = ({ frame, enterFrame, exitFrame, badgeAppearFrame }) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 6) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 18));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 20, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const rulerW = mix(120, 600, easeOut(prog(frame, enterFrame + 4, enterFrame + 44)));
  const openP = easeInOut(prog(frame, enterFrame + 20, enterFrame + 86));
  const leftOrbX = mix(270, 122, openP);
  const rightOrbX = mix(370, 518, openP);
  const archDraw = easeOut(prog(frame, enterFrame + 24, enterFrame + 90));

  const ringT = prog(frame, enterFrame + 66, enterFrame + 116);
  const ringR = mix(8, 44, easeOut(ringT));
  const ringOp = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) * 0.72 : 0;
  const centerStarIn = easeOut(prog(frame, enterFrame + 58, enterFrame + 96));

  const badgeOp =
    easeOut(prog(frame, badgeAppearFrame, badgeAppearFrame + 16)) *
    (1 - easeInOut(prog(frame, exitFrame - 10, exitFrame + 2)));

  return (
    <AbsoluteFill style={{ opacity: op, pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(to top, rgba(6, 9, 15, 0.96) 0%, rgba(6, 9, 15, 0.80) 34%, rgba(6, 9, 15, 0.16) 58%, rgba(6, 9, 15, 0.36) 100%)",
        }}
      />

      {/* 安全区居中压轴英文句 + 640px 人的尺度标尺（35字符 38px 总宽 ~620px <= 744px） */}
      <div
        style={{
          position: "absolute",
          left: 168,
          right: 168,
          top: 1225,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
        }}
      >
        <div
          style={{
            fontFamily: FONT_EDITORIAL_ITALIC,
            fontStyle: "italic",
            fontSize: 38,
            fontWeight: 400,
            letterSpacing: `${mix(0.045, 0.025, inP).toFixed(3)}em`,
            color: "rgba(252, 248, 238, 0.97)",
            textShadow: "0 4px 28px rgba(4, 6, 12, 0.96), 0 0 22px rgba(243, 201, 122, 0.30)",
            transform: `translate3d(0, ${mix(10, 0, inP).toFixed(2)}px, 0)`,
            whiteSpace: "nowrap",
          }}
        >
          Soft as sunlight through the leaves
        </div>

        <div style={{ position: "relative", width: 640, height: 142 }}>
          <div
            style={{
              position: "absolute",
              left: leftOrbX,
              top: 2,
              transform: "translateX(-50%)",
              display: "flex",
              alignItems: "baseline",
              gap: 6,
              opacity: mix(0.45, 0.92, openP),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_SERIF, fontSize: 15, letterSpacing: "0.14em", color: "#A2CEE8" }}>
              现实摩擦
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.16em", color: "rgba(142, 184, 220, 0.78)" }}>
              REALITY
            </span>
          </div>
          <div
            style={{
              position: "absolute",
              left: rightOrbX,
              top: 2,
              transform: "translateX(-50%)",
              display: "flex",
              alignItems: "baseline",
              gap: 6,
              opacity: mix(0.45, 0.92, openP),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_SERIF, fontSize: 15, letterSpacing: "0.14em", color: "#FCE4B0" }}>
              人的尺度
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.16em", color: "rgba(243, 201, 122, 0.78)" }}>
              WARMTH
            </span>
          </div>

          <svg viewBox="0 0 640 142" width={640} height={142} style={{ overflow: "visible", display: "block" }}>
            <defs>
              <linearGradient id="ep06v-scale-ruler" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(111, 154, 200, 0)" />
                <stop offset="22%" stopColor="rgba(111, 154, 200, 0.74)" />
                <stop offset="50%" stopColor="rgba(255, 240, 196, 0.96)" />
                <stop offset="78%" stopColor="rgba(243, 201, 122, 0.78)" />
                <stop offset="100%" stopColor="rgba(243, 201, 122, 0)" />
              </linearGradient>
              <radialGradient id="ep06v-orb-cool" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(220, 240, 255, 0.96)" />
                <stop offset="45%" stopColor="rgba(111, 154, 200, 0.50)" />
                <stop offset="100%" stopColor="rgba(111, 154, 200, 0)" />
              </radialGradient>
              <radialGradient id="ep06v-orb-gold" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255, 248, 220, 0.96)" />
                <stop offset="45%" stopColor="rgba(243, 201, 122, 0.48)" />
                <stop offset="100%" stopColor="rgba(243, 201, 122, 0)" />
              </radialGradient>
            </defs>

            {/* 穿叶晨光弧：顶点 y=42（距顶部标签底沿 y=22 留足 20px 净空，100% 零触字） */}
            {archDraw > 0.005 && (
              <path
                d="M 122 82 Q 320 2 518 82"
                fill="none"
                stroke="url(#ep06v-scale-ruler)"
                strokeWidth={1.6}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - archDraw}
                opacity={0.82}
              />
            )}

            <line
              x1={320 - rulerW / 2}
              y1={82}
              x2={320 + rulerW / 2}
              y2={82}
              stroke="url(#ep06v-scale-ruler)"
              strokeWidth={1.25}
            />

            <g>
              <circle cx={leftOrbX} cy={82} r={16} fill="url(#ep06v-orb-cool)" />
              <circle cx={leftOrbX} cy={82} r={4.0} fill="#D8EEFF" />
            </g>

            <g>
              <circle cx={rightOrbX} cy={82} r={16} fill="url(#ep06v-orb-gold)" />
              <circle cx={rightOrbX} cy={82} r={4.0} fill="#FFF4D2" />
            </g>

            {ringOp > 0.005 && (
              <circle cx={320} cy={82} r={ringR} fill="none" stroke="#FCE8BC" strokeWidth={1.4} opacity={ringOp} />
            )}
            {centerStarIn > 0.01 && (
              <g opacity={centerStarIn}>
                <circle cx={320} cy={82} r={20} fill="url(#ep06v-orb-gold)" />
                <FourPointStar x={320} y={82} r={11.5 * centerStarIn} fill="#FFF8E2" opacity={0.96} />
                <FourPointStar x={242} y={53} r={5.2 * centerStarIn} fill="#D8EEFF" opacity={0.82} />
                <FourPointStar x={398} y={53} r={5.8 * centerStarIn} fill="#FCE6B4" opacity={0.88} />
              </g>
            )}
          </svg>

          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              display: "flex",
              justifyContent: "center",
              alignItems: "baseline",
              gap: 10,
              opacity: mix(0.62, 0.98, centerStarIn),
            }}
          >
            <span
              style={{
                fontFamily: FONT_SERIF,
                fontSize: 17,
                letterSpacing: "0.22em",
                color: "#FCE8BE",
                textShadow: "0 0 14px rgba(243, 201, 122, 0.48)",
              }}
            >
              留出喘息的缝隙
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 13,
                letterSpacing: "0.22em",
                color: "rgba(236, 208, 158, 0.86)",
              }}
            >
              · HUMAN SCALE
            </span>
          </div>
        </div>
      </div>

      {/* 左上安全区 TIASAILE 品牌角标 */}
      {badgeOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            left: V6_CAT_BADGE_PT[0] - 24,
            top: V6_CAT_BADGE_PT[1] - 24,
            width: 48,
            height: 48,
            borderRadius: 999,
            background: "radial-gradient(circle at 35% 30%, #FAF6EE 0%, #EADAC0 100%)",
            boxShadow: "0 6px 20px rgba(4, 7, 14, 0.68), 0 0 0 1px rgba(240, 214, 166, 0.48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: badgeOp,
          }}
        >
          <Img
            src={staticFile("being-small-world/brand/tiasaile-logo-icon.svg")}
            style={{ width: 38, height: 38, display: "block" }}
          />
        </div>
      )}
    </AbsoluteFill>
  );
};
