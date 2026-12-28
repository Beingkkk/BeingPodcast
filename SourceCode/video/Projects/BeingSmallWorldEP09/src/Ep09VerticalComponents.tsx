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
// 共享几何常数：EP.09 第一境稳骨活画 (1080x1080) 在 9:16 (1080x1920) 中上部无硬边羽化画幅的精确映射
// 画幅占据 y = 175 .. 1035 (height = 860)，1080x1080 原画 1:1 零缩放，垂直偏移 offsetY = -65，
// 100% 完整展现上方阿根廷天蓝云涡、六簇炽暖球场聚光灯与底部湿润深翠绿茵弯弧。
// ============================================================================
export const V9_OIL_BOX = {
  top: 175,
  height: 860,
  srcSize: 1080,
  offsetY: -65,
} as const;

export function mapEp09OilPt(x: number, y: number): [number, number] {
  return [x, V9_OIL_BOX.top + V9_OIL_BOX.offsetY + y];
}

/**
 * 9:16 专属：无硬边羽化《穹顶绿茵 · 炙热共振》原画程序化稳骨活画舞台（ep09）
 * - 播放经看台与绿茵 0.00px 稳骨 + 天穹云涡轻柔旋息 + 六簇场灯错相呼吸生成的 oil-ultrasmooth/ep09
 *   (stadiumTurfBoneMAE=0.003, skyVortexFlowMAE=0.240, loopSeam=0.054)
 */
export const VerticalEp09OilStage: React.FC<{
  frame: number;
  startFrame?: number;
  startIndex?: number;
  overlayInsideOil?: React.ReactNode;
  topFeather?: number;
  bottomFeather?: number;
  topOverride?: number;
}> = ({
  frame,
  startFrame = 130,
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
        top: topOverride ?? V9_OIL_BOX.top,
        width: 1080,
        height: V9_OIL_BOX.height,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: V9_OIL_BOX.offsetY,
          width: V9_OIL_BOX.srcSize,
          height: V9_OIL_BOX.srcSize,
        }}
      >
        <FrameSequenceLayer
          dir="being-small-world-ep09/oil-ultrasmooth/ep09"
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
// 实测 EP.09 cover.jpg 六簇球场聚光灯峰位，在书封主标题落定瞬间泛起一轮香槟金 × 阿根廷天蓝
// 声波共振光纹，6 粒微光星尘自灯簇向中央天蓝云涡 (540, 395) 温柔汇流，一轮即止！
// ============================================================================
const EP09_FLOODLIGHT_CLUSTERS = [
  { x: 125, y: 182, delay: 0, col: "#FFF3D4" },
  { x: 932, y: 209, delay: 4, col: "#F8D294" },
  { x: 163, y: 560, delay: 8, col: "#92DCFA" },
  { x: 908, y: 573, delay: 11, col: "#F7C884" },
  { x: 474, y: 718, delay: 15, col: "#FCE6BA" },
  { x: 771, y: 621, delay: 18, col: "#8ED4F6" },
] as const;

export const StadiumOculusResonanceEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const t = prog(frame, startFrame, endFrame);
  const env = Math.sin(t * Math.PI);
  const ring1T = prog(frame, startFrame + 4, startFrame + 92);
  const ring2T = prog(frame, startFrame + 24, startFrame + 114);
  const ring1Env = ring1T > 0.002 && ring1T < 0.998 ? Math.sin(ring1T * Math.PI) : 0;
  const ring2Env = ring2T > 0.002 && ring2T < 0.998 ? Math.sin(ring2T * Math.PI) : 0;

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
        <radialGradient id="ep09v-egg1-vortex" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(222, 244, 255, 0.72)" />
          <stop offset="45%" stopColor="rgba(114, 204, 242, 0.34)" />
          <stop offset="78%" stopColor="rgba(244, 194, 114, 0.16)" />
          <stop offset="100%" stopColor="rgba(244, 194, 114, 0)" />
        </radialGradient>
        <radialGradient id="ep09v-egg1-lamp" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 248, 224, 0.92)" />
          <stop offset="42%" stopColor="rgba(244, 194, 114, 0.44)" />
          <stop offset="100%" stopColor="rgba(244, 194, 114, 0)" />
        </radialGradient>
      </defs>

      {/* 中央阿根廷天蓝云涡亮心 (540, 395) 温润呼应微亮 */}
      <ellipse cx={540} cy={395} rx={240} ry={178} fill="url(#ep09v-egg1-vortex)" opacity={env * 0.56} />

      {/* 两道由六簇场灯弧位向中央天蓝云涡温柔收拢的声波共振椭圆环 */}
      {ring1Env > 0.005 && (
        <ellipse
          cx={540}
          cy={395}
          rx={mix(392, 168, easeOut(ring1T))}
          ry={mix(298, 126, easeOut(ring1T))}
          fill="none"
          stroke="rgba(246, 206, 136, 0.82)"
          strokeWidth={2.0}
          opacity={ring1Env * 0.68}
        />
      )}
      {ring2Env > 0.005 && (
        <ellipse
          cx={540}
          cy={395}
          rx={mix(368, 138, easeOut(ring2T))}
          ry={mix(276, 102, easeOut(ring2T))}
          fill="none"
          stroke="rgba(130, 214, 248, 0.84)"
          strokeWidth={1.6}
          opacity={ring2Env * 0.62}
        />
      )}

      {/* 六簇实测场灯轻闪 + 6 粒微光星尘向天穹云涡汇流 */}
      {EP09_FLOODLIGHT_CLUSTERS.map((fl, idx) => {
        const mt = prog(frame, startFrame + fl.delay, startFrame + fl.delay + 82);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const fEnv = Math.sin(mt * Math.PI);
        const mx = mix(fl.x, 540 + (fl.x - 540) * 0.24, easeOut(mt));
        const my = mix(fl.y, 395 + (fl.y - 395) * 0.24, easeOut(mt));
        return (
          <g key={idx} opacity={fEnv * 0.88}>
            <circle cx={fl.x} cy={fl.y} r={34} fill="url(#ep09v-egg1-lamp)" opacity={fEnv * 0.65} />
            <FourPointStar x={fl.x} y={fl.y} r={10.5 * fEnv} fill="#FFF7DF" opacity={0.92} />
            <circle cx={mx} cy={my} r={8.5} fill="rgba(114, 204, 242, 0.28)" />
            <circle cx={mx} cy={my} r={2.5} fill={fl.col} />
          </g>
        );
      })}
    </svg>
  );
};

// ============================================================================
// 第二境（ACT 3B 前半 54.80 -- 66.22s）：原生 4:5 2K 厚涂油画《聚光灯下 · 远方守望》
// 对应 Chorus 1 前半：「只要还在场，心跳依然滚烫」「任凭夜色漫长，眼里有光」
// 骨稳光流：极缓向远方金色光池推进 + 三座聚光灯暖光柱穿透雨雾呼吸 + 看台碎彩欢呼星火微息升腾
// ============================================================================
const STADIUM_FLOOD_TOWERS = [
  { x: 356, y: 430, beamPts: "260,395 450,445 1290,1275 880,1275", phase: 0.0 },
  { x: 970, y: 668, beamPts: "880,650 1075,665 1350,1275 940,1275", phase: 1.4 },
  { x: 1562, y: 682, beamPts: "1470,665 1650,700 1320,1275 980,1275", phase: 2.6 },
] as const;

const STADIUM_CHEER_SPARKS = [
  { x0: 420, y0: 1080, dx: 55, dy: -260, r: 3.1, phase: 0.06, col: "#FFF3D2" },
  { x0: 710, y0: 1120, dx: 36, dy: -310, r: 3.4, phase: 0.22, col: "#F8CE88" },
  { x0: 1090, y0: 1180, dx: 24, dy: -340, r: 3.6, phase: 0.38, col: "#FFF6DE" },
  { x0: 1245, y0: 1165, dx: -18, dy: -350, r: 3.5, phase: 0.54, col: "#90DCFA" },
  { x0: 1465, y0: 1090, dx: -44, dy: -280, r: 3.0, phase: 0.72, col: "#FAD292" },
  { x0: 960, y0: 1190, dx: 32, dy: -320, r: 2.9, phase: 0.86, col: "#E8F6FF" },
] as const;

export const VerticalEp09StadiumRoarStage: React.FC<{
  frame: number;
  startFrame: number;
  nightLightFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, nightLightFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  const scale = mix(1.008, 1.036, easeInOut(t));
  const shiftY = mix(-14, 14, easeInOut(t));
  const roarWake = easeOut(prog(frame, nightLightFrame - 12, nightLightFrame + 32));
  const skyPulse = 0.72 + 0.28 * Math.sin(t * Math.PI * 2.4);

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
          transformOrigin: "54% 52%",
          transform: `translate3d(0, ${shiftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
        }}
      >
        <Img
          src={staticFile("being-small-world-ep09/images/scene01_pitch_team_embrace.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1817x2272 坐标系内的三座场灯光柱、金色光池与看台欢呼星火呼吸 */}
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
            <filter id="ep09v-beam-blur" filterUnits="userSpaceOnUse" x="-80" y="-80" width="1980" height="2440">
              <feGaussianBlur stdDeviation="44" />
            </filter>
            <linearGradient id="ep09v-flood-beam" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="rgba(255, 240, 198, 0.42)" />
              <stop offset="52%" stopColor="rgba(244, 194, 114, 0.20)" />
              <stop offset="100%" stopColor="rgba(244, 194, 114, 0)" />
            </linearGradient>
            <radialGradient id="ep09v-lamp-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 250, 232, 0.88)" />
              <stop offset="44%" stopColor="rgba(244, 194, 114, 0.36)" />
              <stop offset="100%" stopColor="rgba(235, 133, 102, 0)" />
            </radialGradient>
            <radialGradient id="ep09v-pitch-pool" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 246, 212, 0.72)" />
              <stop offset="45%" stopColor="rgba(244, 194, 114, 0.30)" />
              <stop offset="100%" stopColor="rgba(114, 204, 242, 0)" />
            </radialGradient>
            <radialGradient id="ep09v-sky-celeste" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(220, 244, 255, 0.64)" />
              <stop offset="50%" stopColor="rgba(114, 204, 242, 0.28)" />
              <stop offset="100%" stopColor="rgba(114, 204, 242, 0)" />
            </radialGradient>
          </defs>

          {/* 顶部天蓝云涡呼应脉动 */}
          <ellipse
            cx={1180}
            cy={390}
            rx={470}
            ry={270}
            fill="url(#ep09v-sky-celeste)"
            opacity={(0.20 + clamp01(energy) * 0.20) * skyPulse}
          />

          {/* 三座聚光灯塔灯心与向远方绿茵光池汇聚的光束呼吸 */}
          {STADIUM_FLOOD_TOWERS.map((tw, idx) => {
            const pulse = 0.74 + 0.26 * Math.sin(t * Math.PI * 3.4 + tw.phase);
            return (
              <g key={idx}>
                <g filter="url(#ep09v-beam-blur)" opacity={(0.22 + clamp01(energy) * 0.16) * pulse}>
                  <polygon points={tw.beamPts} fill="url(#ep09v-flood-beam)" />
                </g>
                <circle
                  cx={tw.x}
                  cy={tw.y}
                  r={155}
                  fill="url(#ep09v-lamp-glow)"
                  opacity={(0.36 + clamp01(energy) * 0.20) * pulse}
                />
              </g>
            );
          })}

          {/* 远方聚光灯汇聚的金色光池与欢呼背影周围温润共振光晕 (1185, 1225) */}
          <ellipse
            cx={1185}
            cy={1248}
            rx={300}
            ry={115}
            fill="url(#ep09v-pitch-pool)"
            opacity={0.28 + roarWake * 0.22 + clamp01(energy) * 0.18}
          />

          {/* 6 粒自看台与光池升腾的温暖欢呼星火 */}
          {STADIUM_CHEER_SPARKS.map((m, idx) => {
            const mt = (t * 1.45 + m.phase) % 1;
            const mx = m.x0 + m.dx * mt + Math.sin(mt * Math.PI * 2 + idx) * 14;
            const my = m.y0 + m.dy * easeOut(mt);
            const mop = Math.sin(mt * Math.PI) * (0.46 + roarWake * 0.34);
            return (
              <g key={idx} opacity={mop}>
                <circle cx={mx} cy={my} r={m.r * 3.6} fill="rgba(244, 194, 114, 0.28)" />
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
      {/* 底部宽幅丝绒融暗羽化，稳托院线歌词 */}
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
// 第三境（ACT 3B 后半 -> ACT 3C 标尺闭环 66.22 -- 85.68s）：原生 4:5 2K 厚涂油画《长风破晓 · 晨光旷野》
// 对应 Chorus 1 收官：「所有沉默的守望，终会照亮」「就算世界说不行，心仍坦荡」「长风万里，我们还站在场上」
// 骨稳光流：极缓向外展开辽阔天地 + 远方球场轮廓上方 (917, 1169) 破晓金阳涌流 + 迎风草浪微尘顺长风向右轻飘
// ============================================================================
const DAWN_WIND_MOTES = [
  { x0: 260, y0: 1580, dx: 420, dy: -165, r: 3.2, phase: 0.04, col: "#FFF6DE" },
  { x0: 540, y0: 1690, dx: 480, dy: -195, r: 3.6, phase: 0.20, col: "#FAD494" },
  { x0: 820, y0: 1490, dx: 460, dy: -210, r: 3.1, phase: 0.36, col: "#E8F6FF" },
  { x0: 380, y0: 1320, dx: 440, dy: -175, r: 2.9, phase: 0.52, col: "#9ADDFB" },
  { x0: 1020, y0: 1640, dx: 420, dy: -180, r: 3.4, phase: 0.68, col: "#FFF4D6" },
  { x0: 680, y0: 1120, dx: 410, dy: -220, r: 3.0, phase: 0.84, col: "#F8CE92" },
] as const;

export const VerticalEp09DawnFieldStage: React.FC<{
  frame: number;
  startFrame: number;
  closureFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, closureFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  const scale = mix(1.034, 1.0, easeOut(t));
  const shiftY = mix(-14, 6, easeOut(t));
  const dawnWake = easeOut(prog(frame, startFrame + 8, closureFrame + 18));
  const horizonPulse = 0.72 + 0.28 * Math.sin(t * Math.PI * 2.2);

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
          src={staticFile("being-small-world-ep09/images/scene02_dawn_open_field.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1817x2272 坐标系内的破晓金光涌流、漫天阿根廷天蓝云海与长风微尘 */}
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
            <filter id="ep09v-dawn-blur" filterUnits="userSpaceOnUse" x="-80" y="-80" width="1980" height="2440">
              <feGaussianBlur stdDeviation="52" />
            </filter>
            <radialGradient id="ep09v-dawn-sun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 250, 228, 0.86)" />
              <stop offset="42%" stopColor="rgba(248, 206, 128, 0.40)" />
              <stop offset="78%" stopColor="rgba(235, 146, 124, 0.16)" />
              <stop offset="100%" stopColor="rgba(235, 146, 124, 0)" />
            </radialGradient>
            <radialGradient id="ep09v-dawn-sky" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(232, 248, 255, 0.64)" />
              <stop offset="48%" stopColor="rgba(114, 204, 242, 0.28)" />
              <stop offset="100%" stopColor="rgba(114, 204, 242, 0)" />
            </radialGradient>
            <linearGradient id="ep09v-dawn-ray" x1="56%" y1="52%" x2="26%" y2="6%">
              <stop offset="0%" stopColor="rgba(255, 236, 186, 0.34)" />
              <stop offset="56%" stopColor="rgba(130, 212, 246, 0.16)" />
              <stop offset="100%" stopColor="rgba(130, 212, 246, 0)" />
            </linearGradient>
          </defs>

          {/* 远方球场剪影正上方破晓金阳核 (917, 1169) 呼吸涌光 */}
          <ellipse
            cx={917}
            cy={1169}
            rx={560}
            ry={240}
            fill="url(#ep09v-dawn-sun)"
            opacity={(0.26 + dawnWake * 0.26 + clamp01(energy) * 0.18) * horizonPulse}
          />

          {/* 上半漫天阿根廷天蓝 × 曙光玫金云海亮心 (881, 480) */}
          <ellipse
            cx={881}
            cy={480}
            rx={620}
            ry={380}
            fill="url(#ep09v-dawn-sky)"
            opacity={0.18 + clamp01(energy) * 0.20}
          />

          {/* 自球场地平线向上方开阔天穹散射的破晓暖风斜光幕 */}
          <g filter="url(#ep09v-dawn-blur)" opacity={0.26 + dawnWake * 0.24 + clamp01(energy) * 0.14}>
            <polygon points="620,1240 1440,1240 1620,120 260,120" fill="url(#ep09v-dawn-ray)" />
          </g>

          {/* 6 粒顺着「长风万里」自左下向右上轻拂草浪的晨光微尘 */}
          {DAWN_WIND_MOTES.map((m, idx) => {
            const mt = (t * 1.35 + m.phase) % 1;
            const mx = m.x0 + m.dx * easeOut(mt);
            const my = m.y0 + m.dy * mt + Math.sin(mt * Math.PI * 2 + idx) * 18;
            const mop = Math.sin(mt * Math.PI) * (0.44 + dawnWake * 0.32);
            return (
              <g key={idx} opacity={mop}>
                <circle cx={mx} cy={my} r={m.r * 3.6} fill="rgba(248, 206, 128, 0.26)" />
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
// ACT 1 竖屏冷普鲁士 × 阿根廷天蓝松节油薄涂暗底（挂于 OpeningOilBrushReveal 底层）
// 淡透球场穹顶余韵，彻底消灭前 4.4 秒纯黑空旷感
// ============================================================================
const V9_UNDERWASH_MOTES = [
  { x0: 250, y0: 360, dx: 44, dy: -36, r: 2.5, warm: false, op: 0.48 },
  { x0: 425, y0: 510, dx: 36, dy: -42, r: 2.3, warm: true, op: 0.46 },
  { x0: 575, y0: 410, dx: 48, dy: -38, r: 2.7, warm: false, op: 0.52 },
  { x0: 725, y0: 495, dx: 34, dy: -36, r: 2.2, warm: true, op: 0.46 },
  { x0: 810, y0: 635, dx: 30, dy: -32, r: 2.1, warm: false, op: 0.42 },
  { x0: 470, y0: 755, dx: 28, dy: -30, r: 2.2, warm: true, op: 0.40 },
] as const;

export const VerticalEp09TurpentineUnderwash: React.FC<{
  frame: number;
  brushStart?: number;
  brushEnd?: number;
}> = ({ frame, brushStart = 134, brushEnd = 218 }) => {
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
          filter: "blur(3.6px) saturate(0.56) brightness(0.42) contrast(1.08)",
        }}
      >
        <VerticalEp09OilStage frame={frame} startFrame={130} />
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
            <radialGradient id="ep09v-under-celeste" cx="54%" cy="36%" r="46%">
              <stop offset="0%" stopColor="rgba(114, 204, 242, 0.24)" />
              <stop offset="54%" stopColor="rgba(86, 134, 204, 0.12)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <radialGradient id="ep09v-under-amber" cx="46%" cy="44%" r="42%">
              <stop offset="0%" stopColor="rgba(244, 194, 114, 0.20)" />
              <stop offset="56%" stopColor="rgba(235, 133, 102, 0.08)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
          </defs>

          <rect width="1080" height="1920" fill="url(#ep09v-under-celeste)" opacity={glowBuild} />
          <rect width="1080" height="1920" fill="url(#ep09v-under-amber)" />

          <ellipse
            cx={540}
            cy={560}
            rx={440}
            ry={185}
            transform="rotate(-14 540 560)"
            fill="none"
            stroke="rgba(148, 214, 244, 0.18)"
            strokeWidth={1.1}
          />

          {V9_UNDERWASH_MOTES.map((m, idx) => {
            const x = m.x0 + m.dx * preT;
            const y = m.y0 + m.dy * preT;
            const pulse = 0.72 + 0.28 * Math.sin(preT * Math.PI * 1.6 + idx * 1.2);
            return (
              <g key={idx} opacity={m.op * pulse}>
                <circle
                  cx={x}
                  cy={y}
                  r={m.r * 3.4}
                  fill={m.warm ? "rgba(244, 194, 114, 0.28)" : "rgba(114, 204, 242, 0.26)"}
                />
                <circle cx={x} cy={y} r={m.r} fill={m.warm ? "#FCEBD0" : "#DCF6FF"} />
              </g>
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 1 EP.09 专属图形母题：绿茵声波共振极细标尺（随大提琴入场与刮刀起笔轻点穹顶云涡中心）
// ============================================================================
export const VerticalStadiumResonanceAxis: React.FC<{
  frame: number;
  igniteFrame?: number;
  exitFrame?: number;
}> = ({ frame, igniteFrame = 134, exitFrame = 402 }) => {
  if (frame > exitFrame + 6) return null;

  const enterOp = easeOut(prog(frame, 0, 18));
  const exitOp = 1 - easeInOut(prog(frame, exitFrame - 20, exitFrame));
  const globalOp = enterOp * exitOp;
  if (globalOp <= 0.004) return null;

  const surgeP = easeInOut(prog(frame, igniteFrame, igniteFrame + 32));
  const axisOp = (1 - surgeP * 0.76) * 0.68;
  const rippleT = prog(frame, 12, igniteFrame + 22);
  const [vortexCx, vortexCy] = mapEp09OilPt(540, 395);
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
        <linearGradient id="ep09v-res-axis" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(114, 204, 242, 0)" />
          <stop offset="22%" stopColor="rgba(114, 204, 242, 0.68)" />
          <stop offset="50%" stopColor="rgba(252, 244, 224, 0.94)" />
          <stop offset="78%" stopColor="rgba(244, 194, 114, 0.72)" />
          <stop offset="100%" stopColor="rgba(235, 133, 102, 0)" />
        </linearGradient>
      </defs>

      {axisOp > 0.01 && (
        <g opacity={axisOp}>
          <path
            d="M 225 992 Q 360 952 510 966"
            fill="none"
            stroke="url(#ep09v-res-axis)"
            strokeWidth={1.0}
            opacity={0.44}
          />
          <path
            d="M 570 966 Q 720 952 855 992"
            fill="none"
            stroke="url(#ep09v-res-axis)"
            strokeWidth={1.0}
            opacity={0.44}
          />
          <line x1={180} y1={995} x2={900} y2={995} stroke="url(#ep09v-res-axis)" strokeWidth={1.15} />
          {[0, 0.45].map((phase, idx) => {
            const rt = (rippleT + phase) % 1;
            const rr = mix(10, 104, easeOut(rt));
            const ro = Math.sin(rt * Math.PI) * 0.36;
            return (
              <circle
                key={idx}
                cx={540}
                cy={995}
                r={rr}
                fill="none"
                stroke="#96DCFA"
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
              fill={i < 3 ? "#80D0F4" : "#F4C272"}
              opacity={0.56 - Math.abs(i - 2.5) * 0.08}
            />
          ))}
          <circle cx={540} cy={995} r={3.2} fill="#FFF4DE" />
        </g>
      )}

      {guideOp > 0.008 && (
        <g opacity={guideOp}>
          <circle
            cx={vortexCx}
            cy={vortexCy}
            r={mix(34, 8, easeOut(prog(frame, igniteFrame + 4, igniteFrame + 24)))}
            fill="none"
            stroke="#F6D092"
            strokeWidth={1.3}
            opacity={0.78}
          />
          <circle cx={vortexCx} cy={vortexCy} r={3.4} fill="#FFF8E2" />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// ACT 2A 竖屏暗房「三句留白」（踩 D 小调 / F 大调 A4 -> D5 -> F5 错拍显影 EP.09 三处核心洞察）
// ============================================================================
type V9QuoteBeat = {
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

const V9_THREE_QUOTES: V9QuoteBeat[] = [
  {
    id: "v9q1",
    num: "EXCERPT · 01",
    line1: "绿茵场上的时间不会停，",
    line2: "没有存档，没有退路。",
    fontSize: 39,
    start: 406,
    end: 466,
    cy: 750,
    brushPath: "M 185 778 Q 540 752 895 782",
  },
  {
    id: "v9q2",
    num: "EXCERPT · 02",
    line1: "绝境里呼应出的集体心流，",
    line2: "让无数陌生人呼吸在同一频率。",
    fontSize: 36,
    start: 458,
    end: 518,
    cy: 950,
    brushPath: "M 190 978 Q 535 952 890 982",
  },
  {
    id: "v9q3",
    num: "EXCERPT · 03",
    line1: "再炫目的 AI 高能镜头，",
    line2: "没真实心跳，也只是划过指尖的热闹。",
    fontSize: 34,
    start: 510,
    end: 562,
    cy: 1145,
    brushPath: "M 190 1172 Q 540 1146 890 1176",
  },
];

export const VerticalEp09ThreeQuotesReel: React.FC<{
  frame: number;
  startFrame?: number;
  endFrame?: number;
}> = ({ frame, startFrame = 402, endFrame = 564 }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const bgIn = easeInOut(prog(frame, startFrame, startFrame + 8));
  const labelOut = 1 - easeInOut(prog(frame, endFrame - 10, endFrame - 2));
  if (bgIn <= 0.004) return null;

  return (
    <AbsoluteFill style={{ backgroundColor: "#080A10", opacity: bgIn, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(114, 204, 242, 0.13) 0%, rgba(244, 194, 114, 0.10) 50%, rgba(8, 10, 16, 0.96) 100%)",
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
        <div style={{ width: 28, height: 1, background: "rgba(130, 212, 246, 0.48)" }} />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 14,
            letterSpacing: "0.30em",
            color: "rgba(244, 212, 158, 0.88)",
          }}
        >
          EXCERPTS · EP.09
        </span>
        <div style={{ width: 28, height: 1, background: "rgba(130, 212, 246, 0.48)" }} />
      </div>

      {/* 三道阿根廷天蓝 × 熔金琥珀短笔刷（filterUnits="userSpaceOnUse" 锁锚零漂移） */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <defs>
          <filter
            id="ep09v-q-brush-flt"
            filterUnits="userSpaceOnUse"
            x="40"
            y="600"
            width="1000"
            height="740"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.044" numOctaves="3" seed="93" result="qn" />
            <feDisplacementMap in="SourceGraphic" in2="qn" scale="28" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <linearGradient id="ep09v-q-brush-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(114, 204, 242, 0)" />
            <stop offset="18%" stopColor="rgba(114, 204, 242, 0.26)" />
            <stop offset="56%" stopColor="rgba(244, 194, 114, 0.24)" />
            <stop offset="86%" stopColor="rgba(235, 133, 102, 0.22)" />
            <stop offset="100%" stopColor="rgba(235, 133, 102, 0)" />
          </linearGradient>
        </defs>

        {V9_THREE_QUOTES.map((q) => {
          if (frame < q.start - 2 || frame > q.end + 2) return null;
          const drawP = easeOut(prog(frame, q.start, q.start + 12));
          const fadeOut = 1 - easeInOut(prog(frame, q.end - 9, q.end));
          return (
            <g key={`b-${q.id}`} opacity={fadeOut} filter="url(#ep09v-q-brush-flt)">
              <path
                d={q.brushPath}
                fill="none"
                stroke="url(#ep09v-q-brush-grad)"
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

      {V9_THREE_QUOTES.map((q) => {
        if (frame < q.start || frame > q.end) return null;
        const inP = easeOut(prog(frame, q.start, q.start + 10));
        const outP = 1 - easeInOut(prog(frame, q.end - 8, q.end));
        const op = Math.min(inP, outP);
        if (op <= 0.004) return null;
        const shiftY = mix(16, 0, inP) - mix(0, 10, 1 - outP);
        const tracking = mix(0.082, 0.052, inP);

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
                color: "rgba(136, 214, 248, 0.88)",
              }}
            >
              {q.num}
            </span>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: q.fontSize ?? 37,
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
const V9_DOOR_DUST = [
  { side: -1, y0: 460, dx: 180, dy: -24, r: 2.4, delay: 0.04, op: 0.62 },
  { side: -1, y0: 760, dx: 230, dy: 18, r: 2.9, delay: 0.00, op: 0.72 },
  { side: -1, y0: 1120, dx: 205, dy: 30, r: 2.0, delay: 0.08, op: 0.54 },
  { side: 1, y0: 540, dx: 210, dy: -16, r: 2.3, delay: 0.02, op: 0.58 },
  { side: 1, y0: 910, dx: 250, dy: 14, r: 3.0, delay: 0.05, op: 0.70 },
  { side: 1, y0: 1280, dx: 190, dy: 26, r: 2.1, delay: 0.10, op: 0.52 },
  { side: -1, y0: 1420, dx: 165, dy: 18, r: 1.7, delay: 0.12, op: 0.44 },
] as const;

export const VerticalEp09PodcastDoorway: React.FC<{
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
              "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(114, 204, 242, 0.13) 0%, rgba(244, 194, 114, 0.11) 48%, rgba(8, 10, 16, 0) 100%)",
          }}
        />
      )}

      {(slitPreOpenOp > 0.004 || rimGlowEnv > 0.004) && (
        <svg
          viewBox="0 0 1080 1920"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
        >
          <defs>
            <clipPath id="ep09v-door-aperture-clip">
              <rect
                x={Math.max(0, leftEdge)}
                y={0}
                width={Math.max(0, Math.min(1080, rightEdge) - Math.max(0, leftEdge))}
                height={1920}
              />
            </clipPath>
            <filter
              id="ep09v-door-sunwash-blur"
              filterUnits="userSpaceOnUse"
              x="-140"
              y="-140"
              width="1360"
              height="2200"
            >
              <feGaussianBlur stdDeviation="52" />
            </filter>
            <linearGradient id="ep09v-slit-v-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(114, 204, 242, 0)" />
              <stop offset="16%" stopColor="rgba(244, 194, 114, 0.78)" />
              <stop offset="36%" stopColor={`rgba(244, 194, 114, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="50%" stopColor={`rgba(252, 242, 214, ${mix(0.04, 0.94, slitUnite).toFixed(2)})`} />
              <stop offset="64%" stopColor={`rgba(130, 212, 246, ${mix(0.24, 0.86, slitUnite).toFixed(2)})`} />
              <stop offset="84%" stopColor="rgba(114, 204, 242, 0.72)" />
              <stop offset="100%" stopColor="rgba(114, 204, 242, 0)" />
            </linearGradient>
            <linearGradient id="ep09v-rim-hairline-v" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(244, 194, 114, 0)" />
              <stop offset="14%" stopColor="rgba(248, 212, 152, 0.46)" />
              <stop offset="50%" stopColor="rgba(255, 244, 218, 0.56)" />
              <stop offset="86%" stopColor="rgba(126, 212, 246, 0.44)" />
              <stop offset="100%" stopColor="rgba(114, 204, 242, 0)" />
            </linearGradient>
            <radialGradient id="ep09v-slit-mist" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(244, 194, 114, 0.24)" />
              <stop offset="48%" stopColor="rgba(114, 204, 242, 0.12)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <linearGradient id="ep09v-rim-left-soft" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(114, 204, 242, 0)" />
              <stop offset="42%" stopColor="rgba(114, 204, 242, 0.14)" />
              <stop offset="60%" stopColor="rgba(246, 212, 156, 0.24)" />
              <stop offset="78%" stopColor="rgba(126, 212, 246, 0.08)" />
              <stop offset="100%" stopColor="rgba(114, 204, 242, 0)" />
            </linearGradient>
            <linearGradient id="ep09v-rim-right-soft" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(114, 204, 242, 0)" />
              <stop offset="42%" stopColor="rgba(114, 204, 242, 0.14)" />
              <stop offset="60%" stopColor="rgba(246, 212, 156, 0.24)" />
              <stop offset="78%" stopColor="rgba(126, 212, 246, 0.08)" />
              <stop offset="100%" stopColor="rgba(114, 204, 242, 0)" />
            </linearGradient>
            <linearGradient id="ep09v-door-sunwash" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="rgba(248, 216, 156, 0.28)" />
              <stop offset="46%" stopColor="rgba(114, 204, 242, 0.14)" />
              <stop offset="100%" stopColor="rgba(235, 133, 102, 0)" />
            </linearGradient>
          </defs>

          {slitPreOpenOp > 0.004 && (
            <g opacity={slitPreOpenOp}>
              <ellipse
                cx={540}
                cy={920}
                rx={mix(105, 180, slitUnite)}
                ry={mix(460, 740, slitUnite)}
                fill="url(#ep09v-slit-mist)"
                opacity={0.78 + slitUnite * 0.32}
              />
              <rect
                x={540 - mix(12, 22, slitUnite)}
                y={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                width={mix(24, 44, slitUnite)}
                height={mix(slitHeight, 1520, slitUnite)}
                fill="url(#ep09v-slit-v-grad)"
                opacity={0.28 + slitUnite * 0.26}
                style={{ filter: "blur(10px)" }}
              />
              <line
                x1={540}
                y1={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                x2={540}
                y2={920 + mix(slitHeight * 0.5, 760, slitUnite)}
                stroke="url(#ep09v-slit-v-grad)"
                strokeWidth={mix(1.4, 2.1, slitUnite)}
              />
            </g>
          )}

          {rimGlowEnv > 0.004 && (
            <g>
              {sunWashOp > 0.004 && (
                <g clipPath="url(#ep09v-door-aperture-clip)" opacity={sunWashOp}>
                  <polygon
                    points="60,-80 720,-80 1020,2000 220,2000"
                    fill="url(#ep09v-door-sunwash)"
                    filter="url(#ep09v-door-sunwash-blur)"
                  />
                </g>
              )}

              {leftEdge > -180 && (
                <g opacity={rimGlowEnv}>
                  <rect x={leftEdge - 115} y={0} width={200} height={1920} fill="url(#ep09v-rim-left-soft)" />
                  <line x1={leftEdge} y1={110} x2={leftEdge} y2={1790} stroke="url(#ep09v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}
              {rightEdge < 1260 && (
                <g opacity={rimGlowEnv}>
                  <rect x={rightEdge - 85} y={0} width={200} height={1920} fill="url(#ep09v-rim-right-soft)" />
                  <line x1={rightEdge} y1={110} x2={rightEdge} y2={1790} stroke="url(#ep09v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}

              <g clipPath="url(#ep09v-door-aperture-clip)">
                {V9_DOOR_DUST.map((d, idx) => {
                  const dt = prog(openT, d.delay, Math.min(1, d.delay + 0.80));
                  if (dt <= 0.002 || dt >= 0.998) return null;
                  const px = 540 + d.side * (28 + (halfGap * 0.62 + d.dx * 0.25) * easeOut(dt));
                  const py = d.y0 + d.dy * easeOut(dt);
                  const dop = Math.sin(dt * Math.PI) * d.op * 0.82;
                  return (
                    <g key={idx} opacity={dop}>
                      <circle cx={px} cy={py} r={d.r * 3.4} fill="rgba(114, 204, 242, 0.26)" />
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
              color: "rgba(146, 218, 248, 0.86)",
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
              textShadow: "0 8px 34px rgba(4, 6, 12, 0.98), 0 0 26px rgba(114, 204, 242, 0.24)",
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
                color: "#F6CE90",
                textShadow: "0 0 26px rgba(244, 194, 114, 0.44), 0 8px 34px rgba(4, 6, 12, 0.98)",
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
                      backgroundColor: idx === 2 ? "#F6D89E" : "rgba(114, 204, 242, 0.86)",
                      transform: `scaleY(${scaleY.toFixed(3)})`,
                    }}
                  />
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: 0.82 }}>
              <div style={{ width: 28, height: 1, background: "rgba(130, 212, 246, 0.48)" }} />
              <span style={{ fontFamily: FONT_MONO, fontSize: 14, letterSpacing: "0.26em", color: "rgba(244, 212, 162, 0.90)" }}>
                podcast.being.net.ai · EP.09
              </span>
              <div style={{ width: 28, height: 1, background: "rgba(130, 212, 246, 0.48)" }} />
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
              "linear-gradient(90deg, rgba(114, 204, 242, 0) 0%, rgba(252, 242, 214, 0.94) 50%, rgba(244, 194, 114, 0) 100%)",
            boxShadow: "0 0 18px rgba(114, 204, 242, 0.56)",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// 彩蛋 2（竖屏版）：从「再慢慢讲出来。」尾字实测点 (835.19, 1132.13) 沿右侧暗槽飘出天蓝金丝吻上黑胶落针点 (747.53, 525.77)
// ============================================================================
const V9_THREAD_MOTES = [
  { triggerT: 0.24, dx: -18, dy: -16, r: 2.5, col: "#92DCFA" },
  { triggerT: 0.52, dx: 16, dy: -20, r: 2.8, col: "#F8DEAC" },
  { triggerT: 0.78, dx: -16, dy: 14, r: 2.3, col: "#F2A082" },
] as const;

export const VerticalResonanceToVinylThread: React.FC<{
  frame: number;
  launchFrame: number;
  arriveFrame: number;
  fadeEndFrame: number;
  startPt: [number, number];
  endPt: [number, number];
}> = ({ frame, launchFrame, arriveFrame, fadeEndFrame, startPt, endPt }) => {
  if (frame < launchFrame - 2 || frame > fadeEndFrame + 2) return null;

  const p1: [number, number] = [startPt[0] + 54, startPt[1] - 180];
  const p2: [number, number] = [endPt[0] + 108, (startPt[1] + endPt[1]) * 0.48];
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
        <linearGradient id="ep09v-thread-grad" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(114, 204, 242, 0.64)" />
          <stop offset="50%" stopColor="rgba(244, 194, 114, 0.94)" />
          <stop offset="100%" stopColor="rgba(255, 248, 228, 0.98)" />
        </linearGradient>
        <radialGradient id="ep09v-thread-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 236, 0.96)" />
          <stop offset="36%" stopColor="rgba(114, 204, 242, 0.54)" />
          <stop offset="100%" stopColor="rgba(114, 204, 242, 0)" />
        </radialGradient>
      </defs>

      {originEnv > 0.005 && (
        <g opacity={originEnv * 0.72}>
          <circle cx={startPt[0]} cy={startPt[1]} r={24} fill="url(#ep09v-thread-spark)" />
          <circle cx={startPt[0]} cy={startPt[1]} r={2.4} fill="#E0F7FF" />
        </g>
      )}

      {segLen > 0.002 && trailFade > 0.005 && (
        <g opacity={trailFade}>
          <path
            d={bezierD}
            fill="none"
            stroke="rgba(114, 204, 242, 0.38)"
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
            stroke="url(#ep09v-thread-grad)"
            strokeWidth={1.85}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${segLen.toFixed(5)} 2`}
            strokeDashoffset={(-tailT).toFixed(5)}
          />
        </g>
      )}

      {V9_THREAD_MOTES.map((m, idx) => {
        const mt = prog(headT, m.triggerT, m.triggerT + 0.32);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const [ox, oy] = cubicPt(startPt, p1, p2, endPt, m.triggerT);
        const mx = ox + m.dx * easeOut(mt);
        const my = oy + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.80 * trailFade;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.4} fill="rgba(244, 194, 114, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill={m.col} />
          </g>
        );
      })}

      {headOp > 0.01 && (
        <g opacity={headOp}>
          <circle cx={headX} cy={headY} r={24} fill="url(#ep09v-thread-spark)" />
          <FourPointStar x={headX} y={headY} r={8.2} fill="#FFF8E2" opacity={0.95} />
        </g>
      )}

      {kissEnv > 0.008 && (
        <g opacity={kissEnv}>
          <circle cx={endPt[0]} cy={endPt[1]} r={mix(14, 36, kissEnv)} fill="url(#ep09v-thread-spark)" />
          <circle
            cx={endPt[0]}
            cy={endPt[1]}
            r={mix(6, 24, easeOut(kissT))}
            fill="none"
            stroke="#94DCFA"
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
// 彩蛋 3（竖屏版）：「熄灯听画」顺长风拂过黑胶光晕外缘飘过的透光真绿叶（0px 遮挡封面与歌词，伏笔片尾猫头真叶）
// ============================================================================
const V9_LEAF_P0: [number, number] = [640, 410];
const V9_LEAF_P1: [number, number] = [820, 520];
const V9_LEAF_P2: [number, number] = [888, 790];
const V9_LEAF_P3: [number, number] = [815, 1070];

const V9_LEAF_POLLEN = [
  { trigger: 0.34, dx: -22, dy: -16, r: 2.5 },
  { trigger: 0.50, dx: 18, dy: 22, r: 2.2 },
  { trigger: 0.66, dx: -18, dy: 16, r: 2.0 },
] as const;

export const VerticalEp09LightsOutLeafEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const rawT = prog(frame, startFrame, endFrame);
  const t = mix(rawT, easeInOut(rawT), 0.34);
  const [bx, by] = cubicPt(V9_LEAF_P0, V9_LEAF_P1, V9_LEAF_P2, V9_LEAF_P3, t);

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
        {V9_LEAF_POLLEN.map((sp, idx) => {
          const spT = prog(rawT, sp.trigger, sp.trigger + 0.24);
          if (spT <= 0.002 || spT >= 0.998) return null;
          const [ox, oy] = cubicPt(V9_LEAF_P0, V9_LEAF_P1, V9_LEAF_P2, V9_LEAF_P3, sp.trigger);
          const spOp = Math.sin(spT * Math.PI) * 0.64 * fadeOut;
          const px = ox + sp.dx * easeOut(spT);
          const py = oy + sp.dy * easeOut(spT);
          return (
            <g key={idx} opacity={spOp}>
              <circle cx={px} cy={py} r={sp.r * 3.4} fill="rgba(244, 194, 114, 0.30)" />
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
            filter: `sepia(0.08) saturate(1.04) brightness(${bright.toFixed(3)}) hue-rotate(4deg) blur(${blurPx.toFixed(2)}px) drop-shadow(0 0 ${glowR.toFixed(1)}px rgba(244, 194, 114, ${glowOp.toFixed(2)})) drop-shadow(0 10px 18px rgba(4, 6, 12, 0.55))`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3B 竖屏破框高潮舞台（五段院线大字歌词顺 Chorus 1 丝滑交棒，零叠字，全员 <= 744px 安全栏）
//   S1 (breakoutFrame..nightLightFrame):   只要还在场 / 心跳依然滚烫
//   S2 (nightLightFrame..dawnFieldFrame):  任凭夜色漫长 / 眼里有光
//   S3 (dawnFieldFrame..steadfastFrame):   所有沉默的守望 / 终会照亮
//   S4 (steadfastFrame..pitchClimaxFrame): 就算世界说不行 / 心仍坦荡
//   S5 (pitchClimaxFrame..closureFrame):   长风万里 / 我们还站在场上
// ============================================================================
export const VerticalEp09ClimaxStage: React.FC<{
  frame: number;
  enterFrame: number;
  nightLightFrame: number;
  dawnFieldFrame: number;
  steadfastFrame: number;
  pitchClimaxFrame: number;
  exitFrame: number;
  energy: number;
  bands: number[];
}> = ({
  frame,
  enterFrame,
  nightLightFrame,
  dawnFieldFrame,
  steadfastFrame,
  pitchClimaxFrame,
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
      end: nightLightFrame - 6,
      line1: "只要还在场",
      line2: "心跳依然滚烫",
      line2Delay: 38,
      fontSize1: 46,
      fontSize2: 48,
      accent: "#F8D698",
      hasUnderline: true,
    },
    {
      id: "s2",
      start: nightLightFrame - 2,
      end: dawnFieldFrame - 6,
      line1: "任凭夜色漫长",
      line2: "眼里有光",
      line2Delay: 62,
      fontSize1: 45,
      fontSize2: 49,
      accent: "#8ED8FA",
      hasUnderline: false,
    },
    {
      id: "s3",
      start: dawnFieldFrame - 2,
      end: steadfastFrame - 6,
      line1: "所有沉默的守望",
      line2: "终会照亮",
      line2Delay: 68,
      fontSize1: 44,
      fontSize2: 49,
      accent: "#FBE0A8",
      hasUnderline: true,
    },
    {
      id: "s4",
      start: steadfastFrame - 2,
      end: pitchClimaxFrame - 6,
      line1: "就算世界说不行",
      line2: "心仍坦荡",
      line2Delay: 56,
      fontSize1: 44,
      fontSize2: 48,
      accent: "#98DEFA",
      hasUnderline: false,
    },
    {
      id: "s5",
      start: pitchClimaxFrame - 2,
      end: exitFrame - 4,
      line1: "长风万里",
      line2: "我们还站在场上",
      line2Delay: 34,
      fontSize1: 44,
      fontSize2: 48,
      accent: "#F8CE88",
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
      {/* 天蓝 × 破晓暖金微光幕与微尘 */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
      >
        <defs>
          <filter id="ep09v-air-wash-soft" filterUnits="userSpaceOnUse" x="-80" y="-80" width="1240" height="2080">
            <feGaussianBlur stdDeviation="52" />
          </filter>
          <linearGradient id="ep09v-air-wash" x1="16%" y1="12%" x2="86%" y2="88%">
            <stop offset="0%" stopColor={`rgba(244, 194, 114, ${(0.14 + energy * 0.12).toFixed(3)})`} />
            <stop offset="48%" stopColor={`rgba(114, 204, 242, ${(0.12 + energy * 0.08).toFixed(3)})`} />
            <stop offset="100%" stopColor="rgba(114, 204, 242, 0)" />
          </linearGradient>
        </defs>
        <polygon
          points="-20,120 520,120 960,1360 320,1360"
          fill="url(#ep09v-air-wash)"
          filter="url(#ep09v-air-wash-soft)"
        />
        {dustSeeds.map((d, i) => {
          const t = (localT + d.phase) % 1;
          const x = d.x0 + d.dx * t;
          const y = d.y0 + d.dy * t;
          const dustOp = Math.sin(t * Math.PI) * (0.32 + energy * 0.24);
          return <circle key={i} cx={x} cy={y} r={d.r} fill="#FFF4DC" opacity={dustOp} />;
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
                    backgroundColor: idx % 2 === 0 ? "#7AD2F6" : "#F4C272",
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
              color: "rgba(244, 218, 174, 0.88)",
            }}
          >
            TRACK 09 · 只要还在场
          </span>
        </div>

        <div style={{ position: "relative", width: "100%", height: 185 }}>
          {stanzas.map((st) => {
            if (frame < st.start || frame > st.end) return null;
            const sIn = easeOut(prog(frame, st.start, st.start + 14));
            const sOut = 1 - easeInOut(prog(frame, st.end - 12, st.end));
            const sOp = Math.min(sIn, sOut);
            if (sOp <= 0.004) return null;
            const l2In = easeOut(prog(frame, st.start + st.line2Delay, st.start + st.line2Delay + 16));
            const ulP = st.hasUnderline ? easeOut(prog(frame, st.start + st.line2Delay + 6, st.start + st.line2Delay + 36)) : 0;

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
                    fontFamily: FONT_SERIF,
                    fontSize: st.fontSize1,
                    fontWeight: 400,
                    lineHeight: 1.36,
                    letterSpacing: "0.075em",
                    color: "rgba(252, 248, 242, 0.97)",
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
                    textShadow: "0 4px 28px rgba(5, 8, 14, 0.96), 0 0 24px rgba(244, 194, 114, 0.30)",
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
                          "linear-gradient(90deg, rgba(114, 204, 242, 0.96) 0%, rgba(244, 194, 114, 0.92) 68%, rgba(235, 133, 102, 0) 100%)",
                        boxShadow: "0 0 14px rgba(244, 194, 114, 0.52)",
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
// ACT 3C 竖屏「沉默守望 ↔ 心跳同频」破晓共鸣标尺闭环 + 彩蛋 4：
// 左侧「沉默守望 · SOLITUDE」与右侧「心跳同频 · RESONANCE」向中央破晓共振弧汇聚合拢，
// 上方绘出宽广破晓共鸣弧（顶点 y=42，距顶部标签底沿 y=22 留足 20px 净空零触字！），
// 中央亮起「只要人还在场 · 天就会亮」！
// 左上安全区 (208, 212) 轻现 TIASAILE 小猫角标，唤醒甩出 G¹ 金星轨直切第四幕莫奈光环！
// ============================================================================
export const V9_CAT_BADGE_PT: [number, number] = [208, 212];

export const VerticalEp09ResonanceClosure: React.FC<{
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
  const convergeP = easeInOut(prog(frame, enterFrame + 14, enterFrame + 80));
  const leftOrbX = mix(128, 216, convergeP);
  const rightOrbX = mix(512, 424, convergeP);
  const archDraw = easeOut(prog(frame, enterFrame + 18, enterFrame + 82));

  const ringT = prog(frame, enterFrame + 54, enterFrame + 108);
  const ringR = mix(8, 46, easeOut(ringT));
  const ringOp = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) * 0.78 : 0;
  const centerStarIn = easeOut(prog(frame, enterFrame + 46, enterFrame + 84));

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

      {/* 安全区居中压轴终句 + 640px 共鸣标尺 */}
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
            textShadow: "0 4px 28px rgba(4, 6, 12, 0.96), 0 0 24px rgba(244, 194, 114, 0.34)",
            transform: `translate3d(0, ${mix(10, 0, inP).toFixed(2)}px, 0)`,
            whiteSpace: "nowrap",
          }}
        >
          只要人还在场
        </div>

        <div style={{ position: "relative", width: 640, height: 142 }}>
          <div
            style={{
              position: "absolute",
              left: 118,
              top: 2,
              transform: "translateX(-50%)",
              display: "flex",
              alignItems: "baseline",
              gap: 6,
              opacity: mix(0.86, 0.62, convergeP),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_SERIF, fontSize: 15, letterSpacing: "0.14em", color: "rgba(164, 214, 242, 0.90)" }}>
              沉默守望
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.16em", color: "rgba(154, 194, 224, 0.78)" }}>
              SOLITUDE
            </span>
          </div>
          <div
            style={{
              position: "absolute",
              left: 522,
              top: 2,
              transform: "translateX(-50%)",
              display: "flex",
              alignItems: "baseline",
              gap: 6,
              opacity: mix(0.60, 0.98, convergeP),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_SERIF, fontSize: 15, letterSpacing: "0.14em", color: "#F8D492" }}>
              心跳同频
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.16em", color: "rgba(244, 194, 114, 0.88)" }}>
              RESONANCE
            </span>
          </div>

          <svg viewBox="0 0 640 142" width={640} height={142} style={{ overflow: "visible", display: "block" }}>
            <defs>
              <linearGradient id="ep09v-closure-ruler" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(114, 204, 242, 0)" />
                <stop offset="22%" stopColor="rgba(114, 204, 242, 0.72)" />
                <stop offset="50%" stopColor="rgba(255, 248, 232, 0.98)" />
                <stop offset="78%" stopColor="rgba(244, 194, 114, 0.88)" />
                <stop offset="100%" stopColor="rgba(235, 133, 102, 0)" />
              </linearGradient>
              <radialGradient id="ep09v-orb-sky" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(222, 246, 255, 0.90)" />
                <stop offset="45%" stopColor="rgba(114, 204, 242, 0.44)" />
                <stop offset="100%" stopColor="rgba(114, 204, 242, 0)" />
              </radialGradient>
              <radialGradient id="ep09v-orb-gold" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255, 248, 224, 0.96)" />
                <stop offset="45%" stopColor="rgba(244, 194, 114, 0.56)" />
                <stop offset="100%" stopColor="rgba(235, 133, 102, 0)" />
              </radialGradient>
            </defs>

            {/* 宽广破晓共鸣弧：顶点 y=42（距顶部标签底沿 y=22 留足 20px 净空，100% 零触字） */}
            {archDraw > 0.005 && (
              <path
                d="M 118 82 Q 320 2 522 82"
                fill="none"
                stroke="url(#ep09v-closure-ruler)"
                strokeWidth={1.65}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - archDraw}
                opacity={0.88}
              />
            )}

            <line
              x1={320 - rulerW / 2}
              y1={82}
              x2={320 + rulerW / 2}
              y2={82}
              stroke="url(#ep09v-closure-ruler)"
              strokeWidth={1.25}
            />

            <g>
              <circle cx={leftOrbX} cy={82} r={15} fill="url(#ep09v-orb-sky)" />
              <circle cx={leftOrbX} cy={82} r={3.8} fill="#DDF4FF" />
            </g>

            <g>
              <circle cx={rightOrbX} cy={82} r={17} fill="url(#ep09v-orb-gold)" />
              <circle cx={rightOrbX} cy={82} r={4.2} fill="#FFF6DE" />
            </g>

            {ringOp > 0.005 && (
              <circle cx={320} cy={82} r={ringR} fill="none" stroke="#F8D89E" strokeWidth={1.45} opacity={ringOp} />
            )}
            {centerStarIn > 0.01 && (
              <g opacity={centerStarIn}>
                <circle cx={320} cy={82} r={22} fill="url(#ep09v-orb-gold)" />
                <FourPointStar x={320} y={82} r={12.0 * centerStarIn} fill="#FFF9EE" opacity={0.96} />
                <FourPointStar x={242} y={53} r={5.4 * centerStarIn} fill="#90D8FA" opacity={0.86} />
                <FourPointStar x={398} y={53} r={5.8 * centerStarIn} fill="#F8D292" opacity={0.90} />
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
                color: "#F6EFE2",
                textShadow: "0 0 14px rgba(244, 194, 114, 0.44)",
              }}
            >
              只要人还在场 · 天就会亮
            </span>
          </div>
        </div>
      </div>

      {/* 左上安全区 TIASAILE 品牌角标 */}
      {badgeOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            left: V9_CAT_BADGE_PT[0] - 24,
            top: V9_CAT_BADGE_PT[1] - 24,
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
