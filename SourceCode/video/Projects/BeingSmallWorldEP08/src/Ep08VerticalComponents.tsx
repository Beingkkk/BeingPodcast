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
// 共享几何常数：EP.08 第一境稳骨活画 (1080x1080) 在 9:16 (1080x1920) 中上部无硬边羽化画幅的精确映射
// 画幅占据 y = 175 .. 1035 (height = 860)，1080x1080 原画 1:1 零缩放，垂直偏移 offsetY = -95，
// 100% 完整展现左下古铜浑天仪、弧形古石台、中上星云光流与右下静水倒影。
// ============================================================================
export const V8_OIL_BOX = {
  top: 175,
  height: 860,
  srcSize: 1080,
  offsetY: -95,
} as const;

export function mapEp08OilPt(x: number, y: number): [number, number] {
  return [x, V8_OIL_BOX.top + V8_OIL_BOX.offsetY + y];
}

/**
 * 9:16 专属：无硬边羽化《观星天井与古铜浑天仪》原画程序化稳骨活画舞台（ep08）
 * - 播放经浑天仪+古石台 0.00px 稳骨 + 星云光呼吸 + 静水双相微澜生成的 oil-ultrasmooth/ep08
 *   (armillaryStoneBoneMAE=0.021, waterFlowMAE=0.270, loopSeam=0.079)
 */
export const VerticalEp08OilStage: React.FC<{
  frame: number;
  startFrame?: number;
  startIndex?: number;
  overlayInsideOil?: React.ReactNode;
  topFeather?: number;
  bottomFeather?: number;
  topOverride?: number;
}> = ({
  frame,
  startFrame = 96,
  startIndex = 0,
  overlayInsideOil,
  topFeather = 150,
  bottomFeather = 165,
  topOverride,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: topOverride ?? V8_OIL_BOX.top,
        width: 1080,
        height: V8_OIL_BOX.height,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: V8_OIL_BOX.offsetY,
          width: V8_OIL_BOX.srcSize,
          height: V8_OIL_BOX.srcSize,
        }}
      >
        <FrameSequenceLayer
          dir="being-small-world-ep08/oil-ultrasmooth/ep08"
          totalFrames={180}
          sourceFps={30}
          compFps={30}
          startFrame={startFrame}
          startIndex={startIndex}
          frame={frame}
          speed={0.95}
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
// 彩蛋 1（嵌套在 1080x1080 原画同坐标系，0.00px 精准咬合！）：
// 顺着左下古旧青铜浑天仪外环实测弧线，轻轻泛起一缕香槟古铜金 × 松石月白刻度微光，
// 6 粒微光星尘顺势飘向中上观星星云一轮即止（呼应「旧刻度轻退，未命名星海正在展开」）
// ============================================================================
const EP08_ARMILLARY_MOTES = [
  { x0: 242, y0: 472, dx: 96, dy: -82, r: 2.6, col: "#E8F6F8", delay: 0, dur: 52 },
  { x0: 274, y0: 545, dx: 118, dy: -74, r: 2.4, col: "#9BECE6", delay: 5, dur: 50 },
  { x0: 282, y0: 625, dx: 108, dy: -66, r: 2.5, col: "#F6D4A4", delay: 10, dur: 50 },
  { x0: 256, y0: 702, dx: 94, dy: -78, r: 2.2, col: "#C8BAEE", delay: 15, dur: 48 },
  { x0: 196, y0: 424, dx: 112, dy: -72, r: 2.3, col: "#FFF4DC", delay: 19, dur: 46 },
  { x0: 325, y0: 590, dx: 92, dy: -90, r: 2.1, col: "#B2F0EA", delay: 24, dur: 44 },
] as const;

export const ArmillaryNebulaOrbitEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const t = prog(frame, startFrame, endFrame);
  const env = Math.sin(t * Math.PI);
  const arcSweep = easeOut(prog(frame, startFrame + 2, startFrame + 42));
  const arcFade = 1 - easeInOut(prog(frame, endFrame - 18, endFrame));

  return (
    <svg
      viewBox="0 0 1080 1080"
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
        <linearGradient id="ep08v-egg1-arc" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(235, 199, 148, 0.12)" />
          <stop offset="45%" stopColor="rgba(246, 214, 162, 0.92)" />
          <stop offset="80%" stopColor="rgba(116, 224, 218, 0.88)" />
          <stop offset="100%" stopColor="rgba(182, 166, 228, 0.20)" />
        </linearGradient>
        <radialGradient id="ep08v-egg1-neb" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(226, 250, 252, 0.78)" />
          <stop offset="44%" stopColor="rgba(106, 214, 206, 0.34)" />
          <stop offset="80%" stopColor="rgba(182, 166, 228, 0.14)" />
          <stop offset="100%" stopColor="rgba(182, 166, 228, 0)" />
        </radialGradient>
      </defs>

      {/* 观星星云亮心 (645, 325) 一次温润呼应微亮 */}
      <ellipse cx={645} cy={325} rx={210} ry={125} fill="url(#ep08v-egg1-neb)" opacity={env * 0.64} />

      {/* 顺浑天仪外环右缘弧线轻扫香槟古铜×松石刻度光弧 */}
      <g opacity={arcFade * 0.92}>
        <path
          d="M 162 418 A 206 206 0 0 1 248 748"
          fill="none"
          stroke="rgba(106, 214, 206, 0.36)"
          strokeWidth={8}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - arcSweep}
          style={{ filter: "blur(3px)" }}
        />
        <path
          d="M 162 418 A 206 206 0 0 1 248 748"
          fill="none"
          stroke="url(#ep08v-egg1-arc)"
          strokeWidth={2.0}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - arcSweep}
        />
        <FourPointStar x={274} y={548} r={11 * env} fill="#FFF6DE" opacity={0.94} />
      </g>

      {/* 6 粒微光星尘从浑天仪外环飘向未命名星云 */}
      {EP08_ARMILLARY_MOTES.map((m, idx) => {
        const mt = prog(frame, startFrame + m.delay, startFrame + m.delay + m.dur);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const mx = m.x0 + m.dx * easeOut(mt);
        const my = m.y0 + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.86;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.8} fill="rgba(116, 224, 218, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill={m.col} />
          </g>
        );
      })}
    </svg>
  );
};

// ============================================================================
// 第二境（ACT 3B 前半 50.13 -- 63.18s）：原生 4:5 2K 厚涂油画《霓虹退场 · 丝滑升维》
// 对应 Final Chorus 前半：「浮在静水的微光 / 喧嚣慢慢都退场」「Beyond the old pages / 一切都在生长」
// 骨稳光流：极缓向上推镜（视线从雨夜赛博高架/霓虹缓缓升向云端意识星流）+ 下方克制雨夜霓虹倒影由明渐柔退场
//         + 中央失重光柱与 6 粒松石月白思想微尘自楼群顶部无痛飘升入漫天云浪！
// ============================================================================
const CYBER_NEON_REFLECTIONS = [
  { x: 492, y: 1455, rx: 92, ry: 120, warm: false },
  { x: 515, y: 1985, rx: 110, ry: 85, warm: false },
  { x: 390, y: 1815, rx: 96, ry: 72, warm: true },
  { x: 1110, y: 1690, rx: 94, ry: 86, warm: true },
  { x: 1455, y: 1795, rx: 98, ry: 74, warm: true },
] as const;

const CYBER_ASCEND_MOTES = [
  { x0: 660, y0: 1340, dx: 42, dy: -520, r: 3.4, phase: 0.05, col: "#E8FAF8" },
  { x0: 860, y0: 1460, dx: 58, dy: -610, r: 3.8, phase: 0.22, col: "#9EECE6" },
  { x0: 985, y0: 1380, dx: -24, dy: -580, r: 3.2, phase: 0.40, col: "#FFF4DC" },
  { x0: 1120, y0: 1440, dx: -48, dy: -540, r: 3.5, phase: 0.58, col: "#D0C4F4" },
  { x0: 760, y0: 1220, dx: 36, dy: -490, r: 2.9, phase: 0.74, col: "#B4F0EC" },
  { x0: 1260, y0: 1280, dx: -52, dy: -470, r: 3.0, phase: 0.88, col: "#F6DCB0" },
] as const;

export const VerticalEp08CyberDissolveStage: React.FC<{
  frame: number;
  startFrame: number;
  beyondLyricFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, beyondLyricFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  // 视线缓缓由雨夜都市向上抬升，体验「从赛博高架无痛浮升进云端光流」
  const scale = mix(1.012, 1.040, easeInOut(t));
  const shiftY = mix(-28, 22, easeInOut(t));
  const neonRecede = mix(1.0, 0.32, easeInOut(t));
  const ascendWake = easeOut(prog(frame, beyondLyricFrame - 10, beyondLyricFrame + 36));
  const cloudPulse = 0.68 + 0.32 * Math.sin(t * Math.PI * 2.6);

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
          src={staticFile("being-small-world-ep08/images/scene01_cyber_dissolve_cloud.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1817x2272 坐标系内的霓虹渐收、中央失重光峡与漫天意识星流呼吸 */}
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
            <filter id="ep08v-cyber-beam-blur" filterUnits="userSpaceOnUse" x="-60" y="-60" width="1940" height="2400">
              <feGaussianBlur stdDeviation="46" />
            </filter>
            <radialGradient id="ep08v-cyber-cloud" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(232, 248, 252, 0.72)" />
              <stop offset="46%" stopColor="rgba(106, 214, 206, 0.34)" />
              <stop offset="80%" stopColor="rgba(182, 166, 228, 0.14)" />
              <stop offset="100%" stopColor="rgba(182, 166, 228, 0)" />
            </radialGradient>
            <radialGradient id="ep08v-neon-rose" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(244, 158, 192, 0.62)" />
              <stop offset="48%" stopColor="rgba(196, 112, 168, 0.24)" />
              <stop offset="100%" stopColor="rgba(196, 112, 168, 0)" />
            </radialGradient>
            <radialGradient id="ep08v-neon-amber" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(252, 224, 168, 0.66)" />
              <stop offset="48%" stopColor="rgba(232, 178, 114, 0.26)" />
              <stop offset="100%" stopColor="rgba(232, 178, 114, 0)" />
            </radialGradient>
            <linearGradient id="ep08v-ascend-stream" x1="50%" y1="100%" x2="52%" y2="0%">
              <stop offset="0%" stopColor="rgba(106, 214, 206, 0)" />
              <stop offset="42%" stopColor="rgba(156, 232, 228, 0.24)" />
              <stop offset="78%" stopColor="rgba(222, 212, 248, 0.20)" />
              <stop offset="100%" stopColor="rgba(235, 199, 148, 0)" />
            </linearGradient>
          </defs>

          {/* 底部雨夜赛博霓虹倒影：起初轻亮，随后顺「喧嚣慢慢都退场」逐渐柔和收敛 */}
          {CYBER_NEON_REFLECTIONS.map((nr, idx) => {
            const flicker = 0.78 + 0.22 * Math.sin(t * Math.PI * 5.0 + idx * 1.4);
            return (
              <ellipse
                key={idx}
                cx={nr.x}
                cy={nr.y}
                rx={nr.rx}
                ry={nr.ry}
                fill={nr.warm ? "url(#ep08v-neon-amber)" : "url(#ep08v-neon-rose)"}
                opacity={0.34 * neonRecede * flicker}
              />
            );
          })}

          {/* 中央高楼峡谷向漫天意识云浪升腾的无重力光雾 */}
          <g filter="url(#ep08v-cyber-beam-blur)" opacity={0.28 + ascendWake * 0.34 + clamp01(energy) * 0.14}>
            <polygon points="730,1540 1160,1540 1340,260 640,260" fill="url(#ep08v-ascend-stream)" />
          </g>

          {/* 上半漫天云端意识星流亮心 (1020, 620) 随音流呼吸 */}
          <ellipse
            cx={1020}
            cy={620}
            rx={520}
            ry={340}
            fill="url(#ep08v-cyber-cloud)"
            opacity={(0.22 + ascendWake * 0.24 + clamp01(energy) * 0.22) * cloudPulse}
          />

          {/* 6 粒自楼顶失重飘升入云端星海的轻盈光尘 */}
          {CYBER_ASCEND_MOTES.map((m, idx) => {
            const mt = (t * 1.35 + m.phase) % 1;
            const mx = m.x0 + m.dx * mt + Math.sin(mt * Math.PI * 2 + idx) * 16;
            const my = m.y0 + m.dy * easeOut(mt);
            const mop = Math.sin(mt * Math.PI) * (0.44 + ascendWake * 0.36);
            return (
              <g key={idx} opacity={mop}>
                <circle cx={mx} cy={my} r={m.r * 3.8} fill="rgba(116, 224, 218, 0.28)" />
                <circle cx={mx} cy={my} r={m.r} fill={m.col} />
              </g>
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
// 第三境（ACT 3B 后半 -> ACT 3C 标尺消融 63.18 -- 79.18s）：原生 4:5 2K 厚涂油画《无界光脉 · 尚未命名》
// 对应 Final Chorus 收官：「Still unnamed...」「只是，尚未命名」
// 骨稳光流：极缓定格展开辽阔无界星海 + 意识星云脉络 8 颗真实香槟金/月白节点错相呼吸共振 + 水天静水微光涟漪
// ============================================================================
const ECOLOGY_STARS = [
  { x: 1152, y: 412, r: 68, phase: 0.2, starR: 10 },
  { x: 1168, y: 582, r: 78, phase: 1.1, starR: 11 },
  { x: 1288, y: 762, r: 74, phase: 2.0, starR: 10.5 },
  { x: 1126, y: 922, r: 84, phase: 0.7, starR: 11.5 },
  { x: 1096, y: 1152, r: 66, phase: 2.6, starR: 9 },
  { x: 778, y: 1082, r: 70, phase: 1.7, starR: 9.5 },
  { x: 368, y: 1296, r: 62, phase: 3.1, starR: 8.5 },
  { x: 1356, y: 938, r: 64, phase: 2.9, starR: 8.5 },
] as const;

export const VerticalEp08UnnamedEcologyStage: React.FC<{
  frame: number;
  startFrame: number;
  closureFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, closureFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  const scale = mix(1.034, 1.0, easeOut(t));
  const shiftY = mix(-14, 6, easeOut(t));
  const ecoWake = easeOut(prog(frame, startFrame + 8, closureFrame + 24));
  const skyGlowOp = 0.24 + clamp01(energy) * 0.22;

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
          src={staticFile("being-small-world-ep08/images/scene02_unnamed_light_ecology.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1817x2272 坐标系内的无界意识星云光脉、8 颗香槟金星点共振与静水微光呼吸 */}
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
            <filter id="ep08v-eco-beam-blur" filterUnits="userSpaceOnUse" x="-60" y="-60" width="1940" height="2400">
              <feGaussianBlur stdDeviation="50" />
            </filter>
            <radialGradient id="ep08v-eco-sky" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(234, 248, 252, 0.72)" />
              <stop offset="46%" stopColor="rgba(106, 214, 206, 0.30)" />
              <stop offset="82%" stopColor="rgba(182, 166, 228, 0.14)" />
              <stop offset="100%" stopColor="rgba(182, 166, 228, 0)" />
            </radialGradient>
            <radialGradient id="ep08v-eco-node" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 248, 232, 0.90)" />
              <stop offset="46%" stopColor="rgba(235, 199, 148, 0.38)" />
              <stop offset="82%" stopColor="rgba(106, 214, 206, 0.16)" />
              <stop offset="100%" stopColor="rgba(182, 166, 228, 0)" />
            </radialGradient>
            <linearGradient id="ep08v-eco-ray" x1="56%" y1="8%" x2="46%" y2="88%">
              <stop offset="0%" stopColor="rgba(236, 248, 252, 0.28)" />
              <stop offset="52%" stopColor="rgba(182, 166, 228, 0.14)" />
              <stop offset="100%" stopColor="rgba(106, 214, 206, 0)" />
            </linearGradient>
          </defs>

          {/* 意识星云光心 (980, 840) 与水天交界静水微光 (895, 1675) 呼吸 */}
          <ellipse cx={980} cy={840} rx={620} ry={460} fill="url(#ep08v-eco-sky)" opacity={skyGlowOp} />
          <ellipse cx={895} cy={1675} rx={520} ry={175} fill="url(#ep08v-eco-sky)" opacity={0.18 + ecoWake * 0.26} />

          {/* 极柔和的水天垂落星光幕 */}
          <g filter="url(#ep08v-eco-beam-blur)" opacity={0.28 + ecoWake * 0.24 + clamp01(energy) * 0.14}>
            <polygon points="780,180 1280,180 1160,1740 700,1740" fill="url(#ep08v-eco-ray)" />
          </g>

          {/* 原画 8 颗真实暖香槟金/月白星云节点错相轻息，呼应新生态无声共振 */}
          {ECOLOGY_STARS.map((st, idx) => {
            const pulse = 0.54 + 0.46 * Math.sin(t * Math.PI * 2.8 + st.phase);
            return (
              <g key={idx} opacity={(0.22 + ecoWake * 0.52) * pulse}>
                <circle cx={st.x} cy={st.y} r={st.r} fill="url(#ep08v-eco-node)" />
                <FourPointStar x={st.x} y={st.y} r={st.starR * pulse} fill="#FFF8E8" opacity={0.88} />
              </g>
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
// ACT 1 竖屏午夜冷靛松节油薄涂暗底（挂于 OpeningOilBrushReveal 底层）
// 淡透观星天井与松石星云余韵，彻底消灭前 3.3 秒纯黑空旷感
// ============================================================================
const V8_UNDERWASH_MOTES = [
  { x0: 250, y0: 360, dx: 44, dy: -36, r: 2.5, warm: false, op: 0.48 },
  { x0: 425, y0: 510, dx: 36, dy: -42, r: 2.3, warm: true, op: 0.46 },
  { x0: 575, y0: 410, dx: 48, dy: -38, r: 2.7, warm: false, op: 0.52 },
  { x0: 725, y0: 495, dx: 34, dy: -36, r: 2.2, warm: true, op: 0.46 },
  { x0: 810, y0: 635, dx: 30, dy: -32, r: 2.1, warm: false, op: 0.42 },
  { x0: 470, y0: 755, dx: 28, dy: -30, r: 2.2, warm: true, op: 0.40 },
] as const;

export const VerticalEp08TurpentineUnderwash: React.FC<{
  frame: number;
  brushStart?: number;
  brushEnd?: number;
}> = ({ frame, brushStart = 100, brushEnd = 184 }) => {
  if (frame >= brushEnd) return null;

  const enterP = easeOut(prog(frame, 0, 20));
  const preT = prog(frame, 0, brushEnd);
  const paintRevealFade = 1 - easeInOut(prog(frame, brushStart + 18, brushEnd - 8));
  const glowBuild = 0.78 + 0.32 * easeInOut(prog(frame, 10, brushStart));

  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          opacity: mix(0.24, 0.36, enterP),
          filter: "blur(3.6px) saturate(0.52) brightness(0.42) contrast(1.08)",
        }}
      >
        <VerticalEp08OilStage frame={frame} startFrame={96} />
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 58% at 50% 42%, rgba(12, 18, 34, 0.44) 0%, rgba(8, 11, 22, 0.76) 64%, rgba(5, 8, 16, 0.92) 100%)",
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
            <radialGradient id="ep08v-under-teal" cx="56%" cy="38%" r="46%">
              <stop offset="0%" stopColor="rgba(106, 214, 206, 0.22)" />
              <stop offset="54%" stopColor="rgba(96, 136, 198, 0.12)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <radialGradient id="ep08v-under-lav" cx="44%" cy="34%" r="42%">
              <stop offset="0%" stopColor="rgba(182, 166, 228, 0.20)" />
              <stop offset="56%" stopColor="rgba(235, 199, 148, 0.08)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
          </defs>

          <rect width="1080" height="1920" fill="url(#ep08v-under-teal)" opacity={glowBuild} />
          <rect width="1080" height="1920" fill="url(#ep08v-under-lav)" />

          <ellipse
            cx={555}
            cy={600}
            rx={480}
            ry={192}
            transform="rotate(-17 555 600)"
            fill="none"
            stroke="rgba(166, 226, 224, 0.16)"
            strokeWidth={1.1}
          />

          {V8_UNDERWASH_MOTES.map((m, idx) => {
            const x = m.x0 + m.dx * preT;
            const y = m.y0 + m.dy * preT;
            const pulse = 0.72 + 0.28 * Math.sin(preT * Math.PI * 1.6 + idx * 1.2);
            return (
              <g key={idx} opacity={m.op * pulse}>
                <circle
                  cx={x}
                  cy={y}
                  r={m.r * 3.4}
                  fill={m.warm ? "rgba(235, 199, 148, 0.28)" : "rgba(106, 214, 206, 0.26)"}
                />
                <circle cx={x} cy={y} r={m.r} fill={m.warm ? "#FBEBD0" : "#D6FAF8"} />
              </g>
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 1 EP.08 专属图形母题：浑天星轨极细标尺（随刮刀起笔轻点古青铜浑天仪外环）
// ============================================================================
export const VerticalObservatoryAxisField: React.FC<{
  frame: number;
  igniteFrame?: number;
  exitFrame?: number;
}> = ({ frame, igniteFrame = 100, exitFrame = 315 }) => {
  if (frame > exitFrame + 6) return null;

  const enterOp = easeOut(prog(frame, 0, 18));
  const exitOp = 1 - easeInOut(prog(frame, exitFrame - 20, exitFrame));
  const globalOp = enterOp * exitOp;
  if (globalOp <= 0.004) return null;

  const surgeP = easeInOut(prog(frame, igniteFrame, igniteFrame + 32));
  const axisOp = (1 - surgeP * 0.76) * 0.68;
  const rippleT = prog(frame, 12, igniteFrame + 22);
  const [armCx, armCy] = mapEp08OilPt(274, 548);
  const guideOp =
    easeOut(prog(frame, igniteFrame + 2, igniteFrame + 20)) *
    (1 - prog(frame, igniteFrame + 44, igniteFrame + 74));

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
        <linearGradient id="ep08v-obs-axis" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(106, 214, 206, 0)" />
          <stop offset="22%" stopColor="rgba(106, 214, 206, 0.64)" />
          <stop offset="50%" stopColor="rgba(232, 242, 246, 0.92)" />
          <stop offset="78%" stopColor="rgba(182, 166, 228, 0.66)" />
          <stop offset="100%" stopColor="rgba(235, 199, 148, 0)" />
        </linearGradient>
      </defs>

      {axisOp > 0.01 && (
        <g opacity={axisOp}>
          <path
            d="M 225 992 Q 360 952 510 966"
            fill="none"
            stroke="url(#ep08v-obs-axis)"
            strokeWidth={1.0}
            opacity={0.44}
          />
          <path
            d="M 570 966 Q 720 952 855 992"
            fill="none"
            stroke="url(#ep08v-obs-axis)"
            strokeWidth={1.0}
            opacity={0.44}
          />
          <line x1={180} y1={995} x2={900} y2={995} stroke="url(#ep08v-obs-axis)" strokeWidth={1.15} />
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
                stroke="#9EECE6"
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
              fill={i < 3 ? "#7ADCD4" : "#C2B4EC"}
              opacity={0.54 - Math.abs(i - 2.5) * 0.08}
            />
          ))}
          <circle cx={540} cy={995} r={3.2} fill="#F5EEE2" />
        </g>
      )}

      {guideOp > 0.008 && (
        <g opacity={guideOp}>
          <circle
            cx={armCx}
            cy={armCy}
            r={mix(22, 6, easeOut(prog(frame, igniteFrame + 4, igniteFrame + 24)))}
            fill="none"
            stroke="#F4D2A0"
            strokeWidth={1.25}
            opacity={0.78}
          />
          <circle cx={armCx} cy={armCy} r={3.4} fill="#FFF8E2" />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// ACT 2A 竖屏暗房「三句留白」（踩 C 小调 / Eb 大调 G4 -> Bb4 -> Eb5 错拍显影 EP.08 三处核心洞察）
// ============================================================================
type V8QuoteBeat = {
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

const V8_THREE_QUOTES: V8QuoteBeat[] = [
  {
    id: "v8q1",
    num: "EXCERPT · 01",
    line1: "精神赛博无痛且丝滑，",
    line2: "思考早就有一半长在云端。",
    fontSize: 38,
    start: 317,
    end: 355,
    cy: 750,
    brushPath: "M 185 778 Q 540 752 895 782",
  },
  {
    id: "v8q2",
    num: "EXCERPT · 02",
    line1: "大模型的温床极其体面，",
    line2: "泡在认知失重里察觉不到退化。",
    fontSize: 37,
    start: 347,
    end: 385,
    cy: 950,
    brushPath: "M 190 978 Q 535 952 890 982",
  },
  {
    id: "v8q3",
    num: "EXCERPT · 03",
    line1: "拿「我有缺陷」画护城河，",
    line2: "只是把定义权交给了技术边界。",
    fontSize: 37,
    start: 377,
    end: 406,
    cy: 1145,
    brushPath: "M 190 1172 Q 540 1146 890 1176",
  },
];

export const VerticalEp08ThreeQuotesReel: React.FC<{
  frame: number;
  startFrame?: number;
  endFrame?: number;
}> = ({ frame, startFrame = 315, endFrame = 408 }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const bgIn = easeInOut(prog(frame, startFrame, startFrame + 8));
  const labelOut = 1 - easeInOut(prog(frame, endFrame - 10, endFrame - 2));
  if (bgIn <= 0.004) return null;

  return (
    <AbsoluteFill style={{ backgroundColor: "#080A10", opacity: bgIn, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(106, 214, 206, 0.13) 0%, rgba(182, 166, 228, 0.12) 50%, rgba(8, 10, 16, 0.96) 100%)",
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
        <div style={{ width: 28, height: 1, background: "rgba(136, 220, 214, 0.48)" }} />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 14,
            letterSpacing: "0.30em",
            color: "rgba(218, 204, 242, 0.88)",
          }}
        >
          EXCERPTS · EP.08
        </span>
        <div style={{ width: 28, height: 1, background: "rgba(136, 220, 214, 0.48)" }} />
      </div>

      {/* 三道松石翡翠青 × 薰衣草香槟金短笔刷（filterUnits="userSpaceOnUse" 锁锚零漂移） */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <defs>
          <filter
            id="ep08v-q-brush-flt"
            filterUnits="userSpaceOnUse"
            x="40"
            y="600"
            width="1000"
            height="740"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.044" numOctaves="3" seed="83" result="qn" />
            <feDisplacementMap in="SourceGraphic" in2="qn" scale="28" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <linearGradient id="ep08v-q-brush-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(106, 214, 206, 0)" />
            <stop offset="18%" stopColor="rgba(106, 214, 206, 0.26)" />
            <stop offset="56%" stopColor="rgba(182, 166, 228, 0.24)" />
            <stop offset="86%" stopColor="rgba(235, 199, 148, 0.24)" />
            <stop offset="100%" stopColor="rgba(235, 199, 148, 0)" />
          </linearGradient>
        </defs>

        {V8_THREE_QUOTES.map((q) => {
          if (frame < q.start - 2 || frame > q.end + 2) return null;
          const drawP = easeOut(prog(frame, q.start, q.start + 11));
          const fadeOut = 1 - easeInOut(prog(frame, q.end - 8, q.end));
          return (
            <g key={`b-${q.id}`} opacity={fadeOut} filter="url(#ep08v-q-brush-flt)">
              <path
                d={q.brushPath}
                fill="none"
                stroke="url(#ep08v-q-brush-grad)"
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

      {V8_THREE_QUOTES.map((q) => {
        if (frame < q.start || frame > q.end) return null;
        const inP = easeOut(prog(frame, q.start, q.start + 9));
        const outP = 1 - easeInOut(prog(frame, q.end - 7, q.end));
        const op = Math.min(inP, outP);
        if (op <= 0.004) return null;
        const shiftY = mix(16, 0, inP) - mix(0, 10, 1 - outP);
        const tracking = mix(0.088, 0.056, inP);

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
                color: "rgba(136, 224, 218, 0.86)",
              }}
            >
              {q.num}
            </span>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: q.fontSize ?? 38,
                fontWeight: 400,
                lineHeight: 1.44,
                letterSpacing: `${tracking.toFixed(3)}em`,
                color: "rgba(250, 246, 238, 0.96)",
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
const V8_DOOR_DUST = [
  { side: -1, y0: 460, dx: 180, dy: -24, r: 2.4, delay: 0.04, op: 0.62 },
  { side: -1, y0: 760, dx: 230, dy: 18, r: 2.9, delay: 0.00, op: 0.72 },
  { side: -1, y0: 1120, dx: 205, dy: 30, r: 2.0, delay: 0.08, op: 0.54 },
  { side: 1, y0: 540, dx: 210, dy: -16, r: 2.3, delay: 0.02, op: 0.58 },
  { side: 1, y0: 910, dx: 250, dy: 14, r: 3.0, delay: 0.05, op: 0.70 },
  { side: 1, y0: 1280, dx: 190, dy: 26, r: 2.1, delay: 0.10, op: 0.52 },
  { side: -1, y0: 1420, dx: 165, dy: 18, r: 1.7, delay: 0.12, op: 0.44 },
] as const;

export const VerticalEp08PodcastDoorway: React.FC<{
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

  const stageIn = easeInOut(prog(frame, startFrame, startFrame + 8));
  const openT = prog(frame, revealStartFrame, endFrame);
  const openEased = mix(easeInOut(openT), easeOut(openT), 0.32);
  const halfGap = mix(0, 740, openEased);
  const leftEdge = 540 - halfGap;
  const rightEdge = 540 + halfGap;

  const featherW = mix(0, 175, easeOut(prog(frame, revealStartFrame, revealStartFrame + 7)));
  const doorPanelW = Math.max(0, leftEdge + featherW * 0.45);

  const slitDrawIn = easeOut(prog(frame, startFrame + 3, voiceStartFrame));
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
              "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(106, 214, 206, 0.13) 0%, rgba(182, 166, 228, 0.11) 48%, rgba(8, 10, 16, 0) 100%)",
          }}
        />
      )}

      {(slitPreOpenOp > 0.004 || rimGlowEnv > 0.004) && (
        <svg
          viewBox="0 0 1080 1920"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
        >
          <defs>
            <clipPath id="ep08v-door-aperture-clip">
              <rect
                x={Math.max(0, leftEdge)}
                y={0}
                width={Math.max(0, Math.min(1080, rightEdge) - Math.max(0, leftEdge))}
                height={1920}
              />
            </clipPath>
            <filter
              id="ep08v-door-sunwash-blur"
              filterUnits="userSpaceOnUse"
              x="-140"
              y="-140"
              width="1360"
              height="2200"
            >
              <feGaussianBlur stdDeviation="52" />
            </filter>
            <linearGradient id="ep08v-slit-v-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(106, 214, 206, 0)" />
              <stop offset="16%" stopColor="rgba(235, 199, 148, 0.74)" />
              <stop offset="36%" stopColor={`rgba(235, 199, 148, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="50%" stopColor={`rgba(252, 242, 214, ${mix(0.04, 0.94, slitUnite).toFixed(2)})`} />
              <stop offset="64%" stopColor={`rgba(182, 166, 228, ${mix(0.24, 0.86, slitUnite).toFixed(2)})`} />
              <stop offset="84%" stopColor="rgba(116, 220, 214, 0.72)" />
              <stop offset="100%" stopColor="rgba(106, 214, 206, 0)" />
            </linearGradient>
            <linearGradient id="ep08v-rim-hairline-v" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(235, 199, 148, 0)" />
              <stop offset="14%" stopColor="rgba(244, 216, 172, 0.44)" />
              <stop offset="50%" stopColor="rgba(255, 244, 218, 0.56)" />
              <stop offset="86%" stopColor="rgba(126, 222, 216, 0.44)" />
              <stop offset="100%" stopColor="rgba(106, 214, 206, 0)" />
            </linearGradient>
            <radialGradient id="ep08v-slit-mist" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(235, 199, 148, 0.24)" />
              <stop offset="48%" stopColor="rgba(106, 214, 206, 0.12)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <linearGradient id="ep08v-rim-left-soft" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(106, 214, 206, 0)" />
              <stop offset="42%" stopColor="rgba(182, 166, 228, 0.14)" />
              <stop offset="60%" stopColor="rgba(246, 220, 176, 0.24)" />
              <stop offset="78%" stopColor="rgba(116, 220, 214, 0.08)" />
              <stop offset="100%" stopColor="rgba(106, 214, 206, 0)" />
            </linearGradient>
            <linearGradient id="ep08v-rim-right-soft" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(106, 214, 206, 0)" />
              <stop offset="42%" stopColor="rgba(182, 166, 228, 0.14)" />
              <stop offset="60%" stopColor="rgba(246, 220, 176, 0.24)" />
              <stop offset="78%" stopColor="rgba(116, 220, 214, 0.08)" />
              <stop offset="100%" stopColor="rgba(106, 214, 206, 0)" />
            </linearGradient>
            <linearGradient id="ep08v-door-sunwash" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="rgba(248, 222, 178, 0.28)" />
              <stop offset="46%" stopColor="rgba(116, 220, 214, 0.14)" />
              <stop offset="100%" stopColor="rgba(182, 166, 228, 0)" />
            </linearGradient>
          </defs>

          {slitPreOpenOp > 0.004 && (
            <g opacity={slitPreOpenOp}>
              <ellipse
                cx={540}
                cy={920}
                rx={mix(105, 180, slitUnite)}
                ry={mix(460, 740, slitUnite)}
                fill="url(#ep08v-slit-mist)"
                opacity={0.78 + slitUnite * 0.32}
              />
              <rect
                x={540 - mix(12, 22, slitUnite)}
                y={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                width={mix(24, 44, slitUnite)}
                height={mix(slitHeight, 1520, slitUnite)}
                fill="url(#ep08v-slit-v-grad)"
                opacity={0.28 + slitUnite * 0.26}
                style={{ filter: "blur(10px)" }}
              />
              <line
                x1={540}
                y1={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                x2={540}
                y2={920 + mix(slitHeight * 0.5, 760, slitUnite)}
                stroke="url(#ep08v-slit-v-grad)"
                strokeWidth={mix(1.4, 2.1, slitUnite)}
              />
            </g>
          )}

          {rimGlowEnv > 0.004 && (
            <g>
              {sunWashOp > 0.004 && (
                <g clipPath="url(#ep08v-door-aperture-clip)" opacity={sunWashOp}>
                  <polygon
                    points="60,-80 720,-80 1020,2000 220,2000"
                    fill="url(#ep08v-door-sunwash)"
                    filter="url(#ep08v-door-sunwash-blur)"
                  />
                </g>
              )}

              {leftEdge > -180 && (
                <g opacity={rimGlowEnv}>
                  <rect x={leftEdge - 115} y={0} width={200} height={1920} fill="url(#ep08v-rim-left-soft)" />
                  <line x1={leftEdge} y1={110} x2={leftEdge} y2={1790} stroke="url(#ep08v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}
              {rightEdge < 1260 && (
                <g opacity={rimGlowEnv}>
                  <rect x={rightEdge - 85} y={0} width={200} height={1920} fill="url(#ep08v-rim-right-soft)" />
                  <line x1={rightEdge} y1={110} x2={rightEdge} y2={1790} stroke="url(#ep08v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}

              <g clipPath="url(#ep08v-door-aperture-clip)">
                {V8_DOOR_DUST.map((d, idx) => {
                  const dt = prog(openT, d.delay, Math.min(1, d.delay + 0.80));
                  if (dt <= 0.002 || dt >= 0.998) return null;
                  const px = 540 + d.side * (28 + (halfGap * 0.62 + d.dx * 0.25) * easeOut(dt));
                  const py = d.y0 + d.dy * easeOut(dt);
                  const dop = Math.sin(dt * Math.PI) * d.op * 0.82;
                  return (
                    <g key={idx} opacity={dop}>
                      <circle cx={px} cy={py} r={d.r * 3.4} fill="rgba(116, 220, 214, 0.24)" />
                      <circle cx={px} cy={py} r={d.r * 0.85} fill="#FFF6E2" />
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
              color: "rgba(156, 224, 218, 0.84)",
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
              textShadow: "0 8px 34px rgba(4, 6, 12, 0.98), 0 0 26px rgba(182, 166, 228, 0.24)",
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_KAI, fontSize: 42, fontWeight: 400, letterSpacing: "0.14em", color: "rgba(250, 246, 238, 0.98)" }}>
              欢迎收听
            </span>
            <span
              style={{
                fontFamily: FONT_EDITORIAL_ITALIC,
                fontStyle: "italic",
                fontSize: 48,
                letterSpacing: "0.05em",
                color: "#F4CE98",
                textShadow: "0 0 26px rgba(235, 199, 148, 0.44), 0 8px 34px rgba(4, 6, 12, 0.98)",
              }}
            >
              Being
            </span>
            <span style={{ fontFamily: FONT_KAI, fontSize: 42, fontWeight: 400, letterSpacing: "0.14em", color: "rgba(250, 246, 238, 0.98)" }}>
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
                      backgroundColor: idx === 2 ? "#F6DBA8" : "rgba(126, 222, 216, 0.84)",
                      transform: `scaleY(${scaleY.toFixed(3)})`,
                    }}
                  />
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: 0.82 }}>
              <div style={{ width: 28, height: 1, background: "rgba(136, 220, 214, 0.48)" }} />
              <span style={{ fontFamily: FONT_MONO, fontSize: 14, letterSpacing: "0.26em", color: "rgba(235, 210, 174, 0.90)" }}>
                podcast.being.net.ai · EP.08
              </span>
              <div style={{ width: 28, height: 1, background: "rgba(136, 220, 214, 0.48)" }} />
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
              "linear-gradient(90deg, rgba(106, 214, 206, 0) 0%, rgba(252, 242, 214, 0.94) 50%, rgba(182, 166, 228, 0) 100%)",
            boxShadow: "0 0 18px rgba(126, 222, 216, 0.56)",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// 彩蛋 2（竖屏版）：从「它只是尚未命名而已。」尾字实测点 (491.83, 757.17) 飘出松石金丝吻上黑胶落针点 (747.53, 525.77)
// ============================================================================
const V8_THREAD_MOTES = [
  { triggerT: 0.24, dx: 18, dy: -16, r: 2.5, col: "#9AECE6" },
  { triggerT: 0.52, dx: -16, dy: -20, r: 2.8, col: "#F6E2BC" },
  { triggerT: 0.78, dx: 16, dy: 14, r: 2.3, col: "#C8BAEE" },
] as const;

export const VerticalUnnamedToVinylThread: React.FC<{
  frame: number;
  launchFrame: number;
  arriveFrame: number;
  fadeEndFrame: number;
  startPt: [number, number];
  endPt: [number, number];
}> = ({ frame, launchFrame, arriveFrame, fadeEndFrame, startPt, endPt }) => {
  if (frame < launchFrame - 2 || frame > fadeEndFrame + 2) return null;

  const p1: [number, number] = [startPt[0] + 150, startPt[1] - 42];
  const p2: [number, number] = [endPt[0] + 72, (startPt[1] + endPt[1]) * 0.5 - 24];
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
        <linearGradient id="ep08v-thread-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(106, 214, 206, 0.58)" />
          <stop offset="48%" stopColor="rgba(218, 202, 246, 0.92)" />
          <stop offset="100%" stopColor="rgba(255, 246, 224, 0.98)" />
        </linearGradient>
        <radialGradient id="ep08v-thread-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 236, 0.96)" />
          <stop offset="36%" stopColor="rgba(106, 214, 206, 0.52)" />
          <stop offset="100%" stopColor="rgba(106, 214, 206, 0)" />
        </radialGradient>
      </defs>

      {originEnv > 0.005 && (
        <g opacity={originEnv * 0.72}>
          <circle cx={startPt[0]} cy={startPt[1]} r={24} fill="url(#ep08v-thread-spark)" />
          <circle cx={startPt[0]} cy={startPt[1]} r={2.4} fill="#D8FAF8" />
        </g>
      )}

      {segLen > 0.002 && trailFade > 0.005 && (
        <g opacity={trailFade}>
          <path
            d={bezierD}
            fill="none"
            stroke="rgba(106, 214, 206, 0.36)"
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
            stroke="url(#ep08v-thread-grad)"
            strokeWidth={1.8}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${segLen.toFixed(5)} 2`}
            strokeDashoffset={(-tailT).toFixed(5)}
          />
        </g>
      )}

      {V8_THREAD_MOTES.map((m, idx) => {
        const mt = prog(headT, m.triggerT, m.triggerT + 0.32);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const [ox, oy] = cubicPt(startPt, p1, p2, endPt, m.triggerT);
        const mx = ox + m.dx * easeOut(mt);
        const my = oy + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.80 * trailFade;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.4} fill="rgba(136, 222, 216, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill={m.col} />
          </g>
        );
      })}

      {headOp > 0.01 && (
        <g opacity={headOp}>
          <circle cx={headX} cy={headY} r={24} fill="url(#ep08v-thread-spark)" />
          <FourPointStar x={headX} y={headY} r={8.2} fill="#FFF8E2" opacity={0.95} />
        </g>
      )}

      {kissEnv > 0.008 && (
        <g opacity={kissEnv}>
          <circle cx={endPt[0]} cy={endPt[1]} r={mix(14, 36, kissEnv)} fill="url(#ep08v-thread-spark)" />
          <circle
            cx={endPt[0]}
            cy={endPt[1]}
            r={mix(6, 24, easeOut(kissT))}
            fill="none"
            stroke="#9EECE6"
            strokeWidth={1.25}
            opacity={kissEnv * 0.78}
          />
          <FourPointStar x={endPt[0]} y={endPt[1]} r={11 * kissEnv} fill="#FFF8E2" opacity={0.96} />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// 彩蛋 3（竖屏版）：「熄灯听画」顺午夜轻风拂过黑胶光晕外缘的透光真绿叶（0px 遮挡封面与歌词，伏笔片尾顶叶真猫）
// ============================================================================
const V8_LEAF_P0: [number, number] = [640, 410];
const V8_LEAF_P1: [number, number] = [820, 520];
const V8_LEAF_P2: [number, number] = [888, 790];
const V8_LEAF_P3: [number, number] = [815, 1070];

const V8_LEAF_POLLEN = [
  { trigger: 0.34, dx: -22, dy: -16, r: 2.5 },
  { trigger: 0.50, dx: 18, dy: 22, r: 2.2 },
  { trigger: 0.66, dx: -18, dy: 16, r: 2.0 },
] as const;

export const VerticalEp08LightsOutLeafEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const rawT = prog(frame, startFrame, endFrame);
  const t = mix(rawT, easeInOut(rawT), 0.34);
  const [bx, by] = cubicPt(V8_LEAF_P0, V8_LEAF_P1, V8_LEAF_P2, V8_LEAF_P3, t);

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
        {V8_LEAF_POLLEN.map((sp, idx) => {
          const spT = prog(rawT, sp.trigger, sp.trigger + 0.24);
          if (spT <= 0.002 || spT >= 0.998) return null;
          const [ox, oy] = cubicPt(V8_LEAF_P0, V8_LEAF_P1, V8_LEAF_P2, V8_LEAF_P3, sp.trigger);
          const spOp = Math.sin(spT * Math.PI) * 0.64 * fadeOut;
          const px = ox + sp.dx * easeOut(spT);
          const py = oy + sp.dy * easeOut(spT);
          return (
            <g key={idx} opacity={spOp}>
              <circle cx={px} cy={py} r={sp.r * 3.4} fill="rgba(126, 222, 216, 0.28)" />
              <circle cx={px} cy={py} r={sp.r} fill="#FFF6DE" />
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
            filter: `sepia(0.08) saturate(1.0) brightness(${bright.toFixed(3)}) hue-rotate(4deg) blur(${blurPx.toFixed(2)}px) drop-shadow(0 0 ${glowR.toFixed(1)}px rgba(106, 214, 206, ${glowOp.toFixed(2)})) drop-shadow(0 10px 18px rgba(4, 6, 12, 0.55))`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3B 竖屏破框高潮舞台（三段院线大字歌词顺 Final Chorus 丝滑交棒，零叠字，全员 <= 744px 安全栏）
//   S1 (breakoutFrame..beyondLyricFrame):  浮在静水的微光 / 喧嚣慢慢都退场
//   S2 (beyondLyricFrame..ecologyFrame):   Beyond the old pages / 一切都在生长
//   S3 (ecologyFrame..closureFrame):       Still unnamed... / 只是，尚未命名
// ============================================================================
export const VerticalEp08ClimaxStage: React.FC<{
  frame: number;
  enterFrame: number;
  beyondLyricFrame: number;
  ecologyFrame: number;
  unnamedLyricFrame: number;
  exitFrame: number;
  energy: number;
  bands: number[];
}> = ({
  frame,
  enterFrame,
  beyondLyricFrame,
  ecologyFrame,
  unnamedLyricFrame,
  exitFrame,
  energy,
  bands,
}) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 4) return null;

  const inP = easeOut(prog(frame, enterFrame + 14, enterFrame + 30));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 14, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const stanzas = [
    {
      id: "s1",
      start: enterFrame + 18,
      end: beyondLyricFrame - 6,
      line1: "浮在静水的微光",
      line2: "喧嚣慢慢都退场",
      line1Italic: false,
      line2Delay: 32,
      fontSize1: 45,
      fontSize2: 46,
      accent: "#9BECE6",
      hasUnderline: true,
    },
    {
      id: "s2",
      start: beyondLyricFrame - 2,
      end: ecologyFrame - 6,
      line1: "Beyond the old pages",
      line2: "一切都在生长",
      line1Italic: true,
      line2Delay: 52,
      fontSize1: 42,
      fontSize2: 47,
      accent: "#FCE5B8",
      hasUnderline: false,
    },
    {
      id: "s3",
      start: ecologyFrame - 2,
      end: exitFrame - 4,
      line1: "Still unnamed...",
      line2: "只是，尚未命名",
      line1Italic: true,
      line2Delay: Math.max(18, unnamedLyricFrame - ecologyFrame),
      fontSize1: 42,
      fontSize2: 48,
      accent: "#D2C6F6",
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
      {/* 午夜观星微光幕与星尘 */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
      >
        <defs>
          <filter id="ep08v-air-wash-soft" filterUnits="userSpaceOnUse" x="-80" y="-80" width="1240" height="2080">
            <feGaussianBlur stdDeviation="52" />
          </filter>
          <linearGradient id="ep08v-air-wash" x1="16%" y1="12%" x2="86%" y2="88%">
            <stop offset="0%" stopColor={`rgba(182, 166, 228, ${(0.16 + energy * 0.12).toFixed(3)})`} />
            <stop offset="48%" stopColor={`rgba(106, 214, 206, ${(0.12 + energy * 0.08).toFixed(3)})`} />
            <stop offset="100%" stopColor="rgba(106, 214, 206, 0)" />
          </linearGradient>
        </defs>
        <polygon
          points="-20,120 520,120 960,1360 320,1360"
          fill="url(#ep08v-air-wash)"
          filter="url(#ep08v-air-wash-soft)"
        />
        {dustSeeds.map((d, i) => {
          const t = (localT + d.phase) % 1;
          const x = d.x0 + d.dx * t;
          const y = d.y0 + d.dy * t;
          const dustOp = Math.sin(t * Math.PI) * (0.32 + energy * 0.24);
          return <circle key={i} cx={x} cy={y} r={d.r} fill="#E6FAF8" opacity={dustOp} />;
        })}
      </svg>

      {/* 下方安全区（严格对齐双侧 168px 安全栏 x = 168..912）无框大号院线歌词 + 5 频带声波 */}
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
                    backgroundColor: idx % 2 === 0 ? "#76DED6" : "#C4B4EE",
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
              color: "rgba(222, 212, 242, 0.88)",
            }}
          >
            TRACK 08 · 尚未命名
          </span>
        </div>

        <div style={{ position: "relative", width: "100%", height: 185 }}>
          {stanzas.map((st) => {
            if (frame < st.start || frame > st.end) return null;
            const sIn = easeOut(prog(frame, st.start, st.start + 15));
            const sOut = 1 - easeInOut(prog(frame, st.end - 13, st.end));
            const sOp = Math.min(sIn, sOut);
            if (sOp <= 0.004) return null;
            const l2In = easeOut(prog(frame, st.start + st.line2Delay, st.start + st.line2Delay + 18));
            const ulP = st.hasUnderline ? easeOut(prog(frame, st.start + st.line2Delay + 6, st.start + st.line2Delay + 40)) : 0;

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
                    fontFamily: st.line1Italic ? FONT_EDITORIAL_ITALIC : FONT_SERIF,
                    fontStyle: st.line1Italic ? "italic" : "normal",
                    fontSize: st.fontSize1,
                    fontWeight: 400,
                    lineHeight: 1.36,
                    letterSpacing: st.line1Italic ? "0.045em" : "0.075em",
                    color: st.line1Italic ? "rgba(244, 218, 178, 0.94)" : "rgba(252, 248, 242, 0.97)",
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
                    fontFamily: FONT_SERIF,
                    fontSize: st.fontSize2,
                    fontWeight: 500,
                    lineHeight: 1.34,
                    letterSpacing: "0.075em",
                    color: st.accent,
                    opacity: l2In,
                    transform: `translate3d(0, ${mix(10, 0, l2In).toFixed(2)}px, 0)`,
                    textShadow: "0 4px 28px rgba(5, 8, 14, 0.96), 0 0 24px rgba(106, 214, 206, 0.30)",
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
                          "linear-gradient(90deg, rgba(106, 214, 206, 0.96) 0%, rgba(196, 180, 238, 0.90) 68%, rgba(235, 199, 148, 0) 100%)",
                        boxShadow: "0 0 14px rgba(106, 214, 206, 0.52)",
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
// ACT 3C 竖屏「旧词典 ↔ 尚未命名」星水标尺消融闭环 + 彩蛋 4：
// 呼应「旧的刻度全都退场」「它只是尚未命名而已」：
// 左侧「旧词典 · OLD PAGES」随进度温柔淡隐退场让出中央，右侧「尚未命名 · UNNAMED」点亮松石月白，
// 上方绘出宽广星水微光弧（顶点 y=42，距顶部标签底沿 y=22 留足 20px 净空零触字！），
// 中央亮起「旧刻度退场 · 新生态正在生长」！
// 左上安全区 (208, 212) 轻现 TIASAILE 小猫角标，唤醒甩出 G¹ 金星轨直切第四幕莫奈光环！
// ============================================================================
export const V8_CAT_BADGE_PT: [number, number] = [208, 212];

export const VerticalEp08UnnamedClosure: React.FC<{
  frame: number;
  enterFrame: number;
  exitFrame: number;
  badgeAppearFrame: number;
}> = ({ frame, enterFrame, exitFrame, badgeAppearFrame }) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 6) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 16));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 18, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const rulerW = mix(140, 600, easeOut(prog(frame, enterFrame + 4, enterFrame + 40)));
  const releaseP = easeInOut(prog(frame, enterFrame + 16, enterFrame + 82));
  const leftOrbX = mix(250, 118, releaseP);
  const rightOrbX = mix(390, 522, releaseP);
  const oldPageFade = mix(0.84, 0.28, releaseP);
  const archDraw = easeOut(prog(frame, enterFrame + 20, enterFrame + 86));

  const ringT = prog(frame, enterFrame + 58, enterFrame + 110);
  const ringR = mix(8, 44, easeOut(ringT));
  const ringOp = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) * 0.74 : 0;
  const centerStarIn = easeOut(prog(frame, enterFrame + 50, enterFrame + 88));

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

      {/* 安全区居中压轴终句 + 640px 消融标尺 */}
      <div
        style={{
          position: "absolute",
          left: 168,
          right: 168,
          top: 1222,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
        }}
      >
        <div
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 45,
            fontWeight: 400,
            letterSpacing: `${mix(0.095, 0.072, inP).toFixed(3)}em`,
            color: "rgba(252, 248, 242, 0.97)",
            textShadow: "0 4px 28px rgba(4, 6, 12, 0.96), 0 0 24px rgba(106, 214, 206, 0.32)",
            transform: `translate3d(0, ${mix(10, 0, inP).toFixed(2)}px, 0)`,
            whiteSpace: "nowrap",
          }}
        >
          它只是，尚未命名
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
              opacity: oldPageFade,
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_SERIF, fontSize: 15, letterSpacing: "0.14em", color: "rgba(222, 204, 174, 0.88)" }}>
              旧词典
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.16em", color: "rgba(204, 186, 158, 0.74)" }}>
              OLD PAGES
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
              opacity: mix(0.55, 0.96, releaseP),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_SERIF, fontSize: 15, letterSpacing: "0.14em", color: "#9EECE6" }}>
              尚未命名
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.16em", color: "rgba(182, 166, 228, 0.88)" }}>
              UNNAMED
            </span>
          </div>

          <svg viewBox="0 0 640 142" width={640} height={142} style={{ overflow: "visible", display: "block" }}>
            <defs>
              <linearGradient id="ep08v-closure-ruler" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(235, 199, 148, 0)" />
                <stop offset="22%" stopColor="rgba(235, 199, 148, 0.34)" />
                <stop offset="50%" stopColor="rgba(238, 248, 250, 0.96)" />
                <stop offset="78%" stopColor="rgba(106, 214, 206, 0.86)" />
                <stop offset="100%" stopColor="rgba(182, 166, 228, 0)" />
              </linearGradient>
              <radialGradient id="ep08v-orb-old" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(246, 222, 182, 0.84)" />
                <stop offset="45%" stopColor="rgba(235, 199, 148, 0.34)" />
                <stop offset="100%" stopColor="rgba(235, 199, 148, 0)" />
              </radialGradient>
              <radialGradient id="ep08v-orb-new" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(228, 255, 252, 0.96)" />
                <stop offset="45%" stopColor="rgba(106, 214, 206, 0.54)" />
                <stop offset="100%" stopColor="rgba(182, 166, 228, 0)" />
              </radialGradient>
            </defs>

            {/* 宽广星水微光弧：顶点 y=42（距顶部标签底沿 y=22 留足 20px 净空，100% 零触字） */}
            {archDraw > 0.005 && (
              <path
                d="M 118 82 Q 320 2 522 82"
                fill="none"
                stroke="url(#ep08v-closure-ruler)"
                strokeWidth={1.6}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - archDraw}
                opacity={0.86}
              />
            )}

            <line
              x1={320 - rulerW / 2}
              y1={82}
              x2={320 + rulerW / 2}
              y2={82}
              stroke="url(#ep08v-closure-ruler)"
              strokeWidth={1.25}
            />

            <g opacity={oldPageFade}>
              <circle cx={leftOrbX} cy={82} r={14} fill="url(#ep08v-orb-old)" />
              <circle cx={leftOrbX} cy={82} r={3.6} fill="#F2DEC0" />
            </g>

            <g>
              <circle cx={rightOrbX} cy={82} r={17} fill="url(#ep08v-orb-new)" />
              <circle cx={rightOrbX} cy={82} r={4.2} fill="#E4FDFB" />
            </g>

            {ringOp > 0.005 && (
              <circle cx={320} cy={82} r={ringR} fill="none" stroke="#BEEFE8" strokeWidth={1.4} opacity={ringOp} />
            )}
            {centerStarIn > 0.01 && (
              <g opacity={centerStarIn}>
                <circle cx={320} cy={82} r={20} fill="url(#ep08v-orb-new)" />
                <FourPointStar x={320} y={82} r={11.5 * centerStarIn} fill="#FFF9EE" opacity={0.96} />
                <FourPointStar x={242} y={53} r={5.2 * centerStarIn} fill="#D2C6F6" opacity={0.84} />
                <FourPointStar x={398} y={53} r={5.8 * centerStarIn} fill="#9EECE6" opacity={0.90} />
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
                color: "#E8F4F4",
                textShadow: "0 0 14px rgba(106, 214, 206, 0.44)",
              }}
            >
              旧刻度退场 · 新生态正在生长
            </span>
          </div>
        </div>
      </div>

      {/* 左上安全区 TIASAILE 品牌角标 */}
      {badgeOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            left: V8_CAT_BADGE_PT[0] - 24,
            top: V8_CAT_BADGE_PT[1] - 24,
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
