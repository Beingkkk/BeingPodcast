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
// 共享几何常数：exp04 (1920x1080) 在 9:16 (1080x1920) 中上部无硬边羽化画幅的精确映射
// 画幅占据 y = 185 .. 1025 (height = 840)，原图等比缩放 s = 840 / 1080 = 0.77778
// 原图视觉重心 x = 960 锚定竖屏中轴 x = 540（offsetX = -207），
// 完整展现对称铸铁拱肋、敞开蔚蓝晨空积云、斜射金色晨光与彩光石板长廊。
// ============================================================================
export const V4_OIL_BOX = {
  top: 185,
  height: 840,
  scale: 840 / 1080,
  scaledW: 1920 * (840 / 1080), // 1493.33
  offsetX: Math.round(540 - 960 * (840 / 1080)), // -207
} as const;

export function mapEp04OilPt(x: number, y: number): [number, number] {
  return [V4_OIL_BOX.offsetX + x * V4_OIL_BOX.scale, V4_OIL_BOX.top + y * V4_OIL_BOX.scale];
}

/**
 * 9:16 专属：无硬边羽化铸铁玻璃穹顶长廊活态油画舞台（exp04）
 * - 播放经 5 帧边缘保持去沸腾的 oil-ultrasmooth/exp04（保留原生匀速前推走向晨空的运镜）
 * - speed=0.78 使 ACT 1 (f82..f276) 舒缓推进 f001..f152，单程无循环跳变且自然避开 f161
 */
export const VerticalEp04OilStage: React.FC<{
  frame: number;
  startFrame?: number;
  startIndex?: number;
  overlayInsideOil?: React.ReactNode;
  topFeather?: number;
  bottomFeather?: number;
  topOverride?: number;
}> = ({
  frame,
  startFrame = 82,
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
        top: topOverride ?? V4_OIL_BOX.top,
        width: 1080,
        height: V4_OIL_BOX.height,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: V4_OIL_BOX.offsetX,
          top: 0,
          width: V4_OIL_BOX.scaledW,
          height: V4_OIL_BOX.height,
        }}
      >
        <FrameSequenceLayer
          dir="being-small-world-ep04/oil-ultrasmooth/exp04"
          totalFrames={234}
          sourceFps={30}
          compFps={30}
          startFrame={startFrame}
          startIndex={startIndex}
          frame={frame}
          speed={0.78}
          loop={false}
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
// 彩蛋 1（嵌套在 exp04 1920x1080 原画同坐标系，0.00px 精准咬合！）：
// 斜射穿过铸铁拱肋的晨阳光束在拱廊中央彩石地面 (960, 845) 漫开一圈暖金 × 天青折光微息，
// 5 粒晨光微尘沿拱门斜阳轻拂过长廊石板一轮即止（呼应「视野和余地都在一点点打开」）
// ============================================================================
const EXP04_SUNBEAM_MOTES = [
  { x0: 1210, y0: 290, dx: -175, dy: 215, r: 3.1, col: "#FFF4D4", delay: 0, dur: 62 },
  { x0: 1130, y0: 380, dx: -195, dy: 230, r: 2.6, col: "#D4F1FF", delay: 7, dur: 60 },
  { x0: 1265, y0: 410, dx: -165, dy: 200, r: 2.9, col: "#FFE0AE", delay: 14, dur: 62 },
  { x0: 1055, y0: 510, dx: -150, dy: 185, r: 2.4, col: "#FFF8E4", delay: 21, dur: 58 },
  { x0: 1160, y0: 565, dx: -135, dy: 165, r: 2.7, col: "#CBEBFF", delay: 27, dur: 56 },
] as const;

export const ConservatorySunbeamCausticEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const t = prog(frame, startFrame, endFrame);
  const env = Math.sin(t * Math.PI);
  const ringT = prog(frame, startFrame + 5, startFrame + 64);
  const ringEnv = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) : 0;
  const ringRx = mix(38, 136, easeOut(ringT));
  const ringRy = mix(14, 48, easeOut(ringT));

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
        <radialGradient id="ep04v-egg1-floor-caustic" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 224, 0.90)" />
          <stop offset="38%" stopColor="rgba(246, 208, 134, 0.42)" />
          <stop offset="72%" stopColor="rgba(123, 196, 223, 0.20)" />
          <stop offset="100%" stopColor="rgba(123, 196, 223, 0)" />
        </radialGradient>
        <linearGradient id="ep04v-egg1-arch-ray" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(255, 244, 208, 0)" />
          <stop offset="40%" stopColor="rgba(255, 232, 174, 0.24)" />
          <stop offset="76%" stopColor="rgba(156, 218, 240, 0.14)" />
          <stop offset="100%" stopColor="rgba(156, 218, 240, 0)" />
        </linearGradient>
      </defs>

      {/* 斜射穿过玻璃拱顶的一束柔和晨阳呼吸 */}
      <polygon
        points="1260,180 1370,255 1030,865 835,810"
        fill="url(#ep04v-egg1-arch-ray)"
        opacity={env * 0.72}
      />

      {/* 长廊中央彩光石板 (960, 845) 折射暖金 × 天青光环一次涟漪 */}
      <ellipse
        cx={960}
        cy={845}
        rx={124}
        ry={48}
        fill="url(#ep04v-egg1-floor-caustic)"
        opacity={env * 0.88}
      />
      {ringEnv > 0.005 && (
        <g opacity={ringEnv * 0.88}>
          <ellipse
            cx={960}
            cy={845}
            rx={ringRx}
            ry={ringRy}
            fill="none"
            stroke="#FCE8B6"
            strokeWidth={2.4}
          />
          <ellipse
            cx={960}
            cy={845}
            rx={ringRx * 1.18}
            ry={ringRy * 1.18}
            fill="none"
            stroke="rgba(136, 212, 238, 0.74)"
            strokeWidth={1.5}
          />
          <FourPointStar x={960} y={838} r={18 * ringEnv} fill="#FFF8E2" opacity={0.96} />
        </g>
      )}

      {/* 顺斜光束轻拂过拱廊石板的 5 粒晨光微尘 */}
      {EXP04_SUNBEAM_MOTES.map((m, idx) => {
        const mt = prog(frame, startFrame + m.delay, startFrame + m.delay + m.dur);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const mx = m.x0 + m.dx * easeOut(mt);
        const my = m.y0 + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.84;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.8} fill="rgba(252, 226, 162, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill={m.col} />
          </g>
        );
      })}
    </svg>
  );
};

// ============================================================================
// 第二境（ACT 3B 前半 44.87 -- 58.99s）：原生 4:5 2K 厚涂油画《拱廊画角 · 自在日常》
// 对应歌词：「前路开阔 管它坎坷 / 走着走着 天就自己高起来 / 刚亮起的念头 顺手留下来 / 写几行字 哼半句调 先让自己自在」
// 骨稳光流：极缓舒展推进 + 拱门斜阳呼吸 + 实测石台手稿本 (1325, 1740) 与斜倚木吉他 (1545, 1865) 晨光金边微息
// ============================================================================
export const VerticalEp04ConservatoryAlcoveStage: React.FC<{
  frame: number;
  startFrame: number;
  notesFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, notesFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  const scale = mix(1.0, 1.032, easeInOut(t));
  const shiftY = mix(8, -18, easeInOut(t));
  const skyGlowOp = 0.16 + clamp01(energy) * 0.16;
  const craftWake = easeOut(prog(frame, notesFrame - 8, notesFrame + 38));
  const craftPulse = 0.62 + 0.38 * Math.sin(t * Math.PI * 2.4);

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
          transformOrigin: "54% 44%",
          transform: `translate3d(0, ${shiftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
        }}
      >
        <Img
          src={staticFile("being-small-world-ep04/images/scene01_conservatory_alcove.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1817x2272 坐标系内的拱门斜阳、摊开手稿本与斜倚木吉他金边微息 */}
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
            <radialGradient id="ep04v-alcove-sky" cx="62%" cy="32%" r="46%">
              <stop offset="0%" stopColor="rgba(255, 244, 206, 0.56)" />
              <stop offset="48%" stopColor="rgba(148, 214, 240, 0.20)" />
              <stop offset="100%" stopColor="rgba(148, 214, 240, 0)" />
            </radialGradient>
            <radialGradient id="ep04v-alcove-craft" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 248, 220, 0.88)" />
              <stop offset="44%" stopColor="rgba(246, 206, 128, 0.36)" />
              <stop offset="100%" stopColor="rgba(246, 206, 128, 0)" />
            </radialGradient>
          </defs>

          <ellipse cx={1160} cy={690} rx={760} ry={460} fill="url(#ep04v-alcove-sky)" opacity={skyGlowOp} />

          {/* 唱至「写几行字 哼半句调」时，石台手稿本 (1325, 1740) 与木吉他 (1545, 1865) 温柔泛起晨光微息 */}
          <g opacity={(0.28 + craftWake * 0.56) * craftPulse}>
            <ellipse cx={1325} cy={1740} rx={148} ry={88} fill="url(#ep04v-alcove-craft)" />
            <ellipse cx={1545} cy={1865} rx={136} ry={170} fill="url(#ep04v-alcove-craft)" opacity={0.78} />
            {craftWake > 0.15 && (
              <FourPointStar x={1330} y={1725} r={15 * craftWake * craftPulse} fill="#FFF8E2" opacity={0.92} />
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
// 第三境（ACT 3B 后半 -> ACT 3C 穹拱开阔闭环 58.99 -- 69.67s）：原生 4:5 2K 厚涂油画《高坡晴径 · 前路开阔》
// 对应歌词：「前路开阔 管它坎坷 / 抬头望 远方正慢慢亮开 / 脚下的石子 也踩出清脆节拍」
// 骨稳光流：极缓定格退远打开视野 + 辽阔晨空斜阳呼吸 + 坡道彩石节拍微光星点错相轻闪
// ============================================================================
const RIDGE_PEBBLE_GLINTS = [
  { x: 640, y: 1710, r: 9.5, phase: 0.2 },
  { x: 825, y: 1625, r: 10.5, phase: 1.0 },
  { x: 1015, y: 1685, r: 10.0, phase: 1.8 },
  { x: 740, y: 1850, r: 9.0, phase: 2.5 },
  { x: 935, y: 1815, r: 11.0, phase: 0.7 },
  { x: 1140, y: 1875, r: 9.5, phase: 1.5 },
  { x: 870, y: 1515, r: 8.5, phase: 2.2 },
  { x: 1065, y: 1560, r: 8.5, phase: 2.9 },
] as const;

export const VerticalEp04SunlitRidgeStage: React.FC<{
  frame: number;
  startFrame: number;
  closureFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, closureFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  const scale = mix(1.034, 1.0, easeOut(t));
  const shiftY = mix(-18, 6, easeOut(t));
  const pebbleWake = easeOut(prog(frame, closureFrame - 12, closureFrame + 36));
  const skyGlowOp = 0.18 + clamp01(energy) * 0.18;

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
          transformOrigin: "50% 46%",
          transform: `translate3d(0, ${shiftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
        }}
      >
        <Img
          src={staticFile("being-small-world-ep04/images/scene02_sunlit_stone_ridge.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1817x2272 坐标系内的辽阔晨空斜阳与石径碎金微闪 */}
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
            <radialGradient id="ep04v-ridge-sky" cx="72%" cy="28%" r="48%">
              <stop offset="0%" stopColor="rgba(255, 246, 212, 0.56)" />
              <stop offset="46%" stopColor="rgba(146, 216, 244, 0.22)" />
              <stop offset="100%" stopColor="rgba(146, 216, 244, 0)" />
            </radialGradient>
            <radialGradient id="ep04v-pebble-glint" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 250, 226, 0.94)" />
              <stop offset="40%" stopColor="rgba(248, 210, 134, 0.44)" />
              <stop offset="100%" stopColor="rgba(248, 210, 134, 0)" />
            </radialGradient>
            <radialGradient id="ep04v-horizon-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 240, 194, 0.44)" />
              <stop offset="56%" stopColor="rgba(136, 210, 238, 0.16)" />
              <stop offset="100%" stopColor="rgba(136, 210, 238, 0)" />
            </radialGradient>
          </defs>

          <ellipse cx={1280} cy={620} rx={780} ry={480} fill="url(#ep04v-ridge-sky)" opacity={skyGlowOp} />
          <ellipse cx={890} cy={1380} rx={580} ry={210} fill="url(#ep04v-horizon-glow)" opacity={0.28 + pebbleWake * 0.48} />

          {/* 唱至「脚下的石子，也踩出清脆节拍」时，坡道彩石碎光错相轻闪 */}
          {RIDGE_PEBBLE_GLINTS.map((gp, idx) => {
            const b = 0.48 + 0.52 * Math.sin(t * Math.PI * 3.2 + gp.phase);
            const gOp = (0.24 + pebbleWake * 0.62) * b;
            return (
              <g key={idx} opacity={gOp}>
                <circle cx={gp.x} cy={gp.y} r={gp.r * 4.8} fill="url(#ep04v-pebble-glint)" />
                <circle cx={gp.x} cy={gp.y} r={gp.r * 0.72} fill="#FFF8E2" />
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
// ACT 1 竖屏晨光松节油薄涂暗底（挂于 OpeningOilBrushReveal 底层）
// 淡透铸铁拱顶的普鲁士蓝与暖金晨光余韵，彻底消灭前 3 秒纯黑空旷感
// ============================================================================
const V4_UNDERWASH_MOTES = [
  { x0: 215, y0: 350, dx: -42, dy: 50, r: 2.6, warm: true, op: 0.50 },
  { x0: 375, y0: 515, dx: -48, dy: 56, r: 2.3, warm: false, op: 0.46 },
  { x0: 545, y0: 395, dx: -54, dy: 62, r: 2.9, warm: true, op: 0.52 },
  { x0: 715, y0: 470, dx: -46, dy: 52, r: 2.2, warm: true, op: 0.48 },
  { x0: 820, y0: 635, dx: -38, dy: 44, r: 2.0, warm: false, op: 0.44 },
  { x0: 450, y0: 785, dx: -34, dy: 40, r: 2.2, warm: true, op: 0.38 },
] as const;

export const VerticalEp04TurpentineUnderwash: React.FC<{
  frame: number;
  brushStart?: number;
  brushEnd?: number;
}> = ({ frame, brushStart = 86, brushEnd = 178 }) => {
  if (frame >= brushEnd) return null;

  const enterP = easeOut(prog(frame, 0, 24));
  const preT = prog(frame, 0, brushEnd);
  const paintRevealFade = 1 - easeInOut(prog(frame, brushStart + 22, brushEnd - 8));
  const sunBuild = 0.78 + 0.32 * easeInOut(prog(frame, 14, brushStart));

  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          opacity: mix(0.24, 0.36, enterP),
          filter: "blur(3.6px) saturate(0.46) brightness(0.42) contrast(1.08)",
        }}
      >
        <VerticalEp04OilStage frame={frame} startFrame={82} />
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 58% at 50% 42%, rgba(10, 18, 32, 0.44) 0%, rgba(7, 11, 20, 0.76) 64%, rgba(5, 8, 15, 0.92) 100%)",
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
            <radialGradient id="ep04v-under-sun" cx="56%" cy="34%" r="44%">
              <stop offset="0%" stopColor="rgba(246, 208, 132, 0.22)" />
              <stop offset="52%" stopColor="rgba(196, 166, 108, 0.09)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <radialGradient id="ep04v-under-sky" cx="42%" cy="40%" r="44%">
              <stop offset="0%" stopColor="rgba(123, 196, 223, 0.16)" />
              <stop offset="58%" stopColor="rgba(68, 126, 168, 0.07)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
          </defs>

          <rect width="1080" height="1920" fill="url(#ep04v-under-sun)" opacity={sunBuild} />
          <rect width="1080" height="1920" fill="url(#ep04v-under-sky)" />

          <ellipse
            cx={555}
            cy={600}
            rx={480}
            ry={192}
            transform="rotate(-17 555 600)"
            fill="none"
            stroke="rgba(232, 206, 152, 0.14)"
            strokeWidth={1.1}
          />

          {V4_UNDERWASH_MOTES.map((m, idx) => {
            const x = m.x0 + m.dx * preT;
            const y = m.y0 + m.dy * preT;
            const pulse = 0.72 + 0.28 * Math.sin(preT * Math.PI * 1.6 + idx * 1.2);
            return (
              <g key={idx} opacity={m.op * pulse}>
                <circle
                  cx={x}
                  cy={y}
                  r={m.r * 3.4}
                  fill={m.warm ? "rgba(248, 212, 134, 0.28)" : "rgba(136, 208, 236, 0.24)"}
                />
                <circle cx={x} cy={y} r={m.r} fill={m.warm ? "#FFF0C8" : "#D6F3FF"} />
              </g>
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 1 EP.04 专属图形母题：铸铁拱顶与开阔地平线微标线（随「这一年」起笔轻点中央石板晨光焦点）
// ============================================================================
export const VerticalVaultOrderField: React.FC<{
  frame: number;
  igniteFrame?: number;
  exitFrame?: number;
}> = ({ frame, igniteFrame = 86, exitFrame = 258 }) => {
  if (frame > exitFrame + 6) return null;

  const enterOp = easeOut(prog(frame, 0, 22));
  const exitOp = 1 - easeInOut(prog(frame, exitFrame - 26, exitFrame));
  const globalOp = enterOp * exitOp;
  if (globalOp <= 0.004) return null;

  const surgeP = easeInOut(prog(frame, igniteFrame, igniteFrame + 40));
  const axisOp = (1 - surgeP * 0.72) * 0.64;
  const rippleT = prog(frame, 14, igniteFrame + 24);
  const [floorCx, floorCy] = mapEp04OilPt(960, 845);
  const guideOp =
    easeOut(prog(frame, igniteFrame + 2, igniteFrame + 24)) *
    (1 - prog(frame, igniteFrame + 56, igniteFrame + 92));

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
        <linearGradient id="ep04v-vault-axis" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(123, 196, 223, 0)" />
          <stop offset="22%" stopColor="rgba(123, 196, 223, 0.62)" />
          <stop offset="50%" stopColor="rgba(252, 228, 174, 0.88)" />
          <stop offset="78%" stopColor="rgba(198, 157, 107, 0.58)" />
          <stop offset="100%" stopColor="rgba(198, 157, 107, 0)" />
        </linearGradient>
      </defs>

      {axisOp > 0.01 && (
        <g opacity={axisOp}>
          {/* 极轻铸铁拱线隐喻 + 水平标尺（稳收双侧 168px 安全栏内） */}
          <path
            d="M 220 995 A 320 148 0 0 1 860 995"
            fill="none"
            stroke="url(#ep04v-vault-axis)"
            strokeWidth={1.0}
            opacity={0.44}
          />
          <line x1={180} y1={995} x2={900} y2={995} stroke="url(#ep04v-vault-axis)" strokeWidth={1.15} />
          {[0, 0.45].map((phase, idx) => {
            const rt = (rippleT + phase) % 1;
            const rr = mix(10, 108, easeOut(rt));
            const ro = Math.sin(rt * Math.PI) * 0.34;
            return (
              <circle
                key={idx}
                cx={540}
                cy={995}
                r={rr}
                fill="none"
                stroke="#F5D28C"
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
              fill={i < 3 ? "#9AD8EE" : "#F4CF86"}
              opacity={0.54 - Math.abs(i - 2.5) * 0.08}
            />
          ))}
          <circle cx={540} cy={995} r={3.2} fill="#FFF2CE" />
        </g>
      )}

      {guideOp > 0.008 && (
        <g opacity={guideOp}>
          <circle
            cx={floorCx}
            cy={floorCy}
            r={mix(22, 6, easeOut(prog(frame, igniteFrame + 4, igniteFrame + 28)))}
            fill="none"
            stroke="#FAE0A6"
            strokeWidth={1.25}
            opacity={0.76}
          />
          <circle cx={floorCx} cy={floorCy} r={3.4} fill="#FFF6DA" />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// ACT 2A 竖屏暗房「三句留白」（踩 Bb4 -> D5 -> F5 错拍显影 EP.04 核心底盘与世界）
// ============================================================================
type V4QuoteBeat = {
  id: string;
  num: string;
  line1: string;
  line2?: string;
  start: number;
  end: number;
  cy: number;
  brushPath: string;
};

const V4_THREE_QUOTES: V4QuoteBeat[] = [
  {
    id: "v4q1",
    num: "EXCERPT · 01",
    line1: "讨厌一直在表层救火 --",
    line2: "宁愿退半步，把边界立稳。",
    start: 266,
    end: 312,
    cy: 750,
    brushPath: "M 185 778 Q 540 752 895 782",
  },
  {
    id: "v4q2",
    num: "EXCERPT · 02",
    line1: "在工程推进的间隙里，",
    line2: "并行经营自己的「世界」。",
    start: 300,
    end: 346,
    cy: 950,
    brushPath: "M 190 978 Q 535 952 890 982",
  },
  {
    id: "v4q3",
    num: "EXCERPT · 03",
    line1: "这些表达不急着迎合谁，",
    line2: "首先是让自己满意。",
    start: 334,
    end: 380,
    cy: 1145,
    brushPath: "M 190 1172 Q 540 1146 890 1176",
  },
];

export const VerticalEp04ThreeQuotesReel: React.FC<{
  frame: number;
  startFrame?: number;
  endFrame?: number;
}> = ({ frame, startFrame = 258, endFrame = 384 }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const bgIn = easeInOut(prog(frame, startFrame, startFrame + 12));
  const labelOut = 1 - easeInOut(prog(frame, endFrame - 14, endFrame - 2));
  if (bgIn <= 0.004) return null;

  return (
    <AbsoluteFill style={{ backgroundColor: "#080A10", opacity: bgIn, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(212, 166, 88, 0.14) 0%, rgba(92, 160, 192, 0.11) 50%, rgba(8, 10, 16, 0.96) 100%)",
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
        <div style={{ width: 28, height: 1, background: "rgba(232, 206, 152, 0.45)" }} />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 14,
            letterSpacing: "0.30em",
            color: "rgba(238, 214, 164, 0.86)",
          }}
        >
          EXCERPTS · EP.04
        </span>
        <div style={{ width: 28, height: 1, background: "rgba(232, 206, 152, 0.45)" }} />
      </div>

      {/* 三道晨光暖金 × 天青短笔刷（filterUnits="userSpaceOnUse" 锁锚零漂移） */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <defs>
          <filter
            id="ep04v-q-brush-flt"
            filterUnits="userSpaceOnUse"
            x="40"
            y="600"
            width="1000"
            height="740"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.044" numOctaves="3" seed="41" result="qn" />
            <feDisplacementMap in="SourceGraphic" in2="qn" scale="28" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <linearGradient id="ep04v-q-brush-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(232, 184, 96, 0)" />
            <stop offset="18%" stopColor="rgba(238, 194, 112, 0.28)" />
            <stop offset="56%" stopColor="rgba(244, 210, 134, 0.24)" />
            <stop offset="86%" stopColor="rgba(123, 196, 223, 0.24)" />
            <stop offset="100%" stopColor="rgba(123, 196, 223, 0)" />
          </linearGradient>
        </defs>

        {V4_THREE_QUOTES.map((q) => {
          if (frame < q.start - 2 || frame > q.end + 2) return null;
          const drawP = easeOut(prog(frame, q.start, q.start + 13));
          const fadeOut = 1 - easeInOut(prog(frame, q.end - 10, q.end));
          return (
            <g key={`b-${q.id}`} opacity={fadeOut} filter="url(#ep04v-q-brush-flt)">
              <path
                d={q.brushPath}
                fill="none"
                stroke="url(#ep04v-q-brush-grad)"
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

      {V4_THREE_QUOTES.map((q) => {
        if (frame < q.start || frame > q.end) return null;
        const inP = easeOut(prog(frame, q.start, q.start + 11));
        const outP = 1 - easeInOut(prog(frame, q.end - 9, q.end));
        const op = Math.min(inP, outP);
        if (op <= 0.004) return null;
        const shiftY = mix(16, 0, inP) - mix(0, 10, 1 - outP);
        const tracking = mix(0.11, 0.075, inP);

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
                color: "rgba(240, 206, 138, 0.80)",
              }}
            >
              {q.num}
            </span>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: 42,
                fontWeight: 400,
                lineHeight: 1.44,
                letterSpacing: `${tracking.toFixed(3)}em`,
                color: "rgba(250, 246, 236, 0.96)",
                textShadow: "0 4px 28px rgba(4, 6, 12, 0.95)",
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
// ACT 2B-入口 · 竖屏方案 A「暗房推门 · 晨光门缝展开」
// ============================================================================
const V4_DOOR_DUST = [
  { side: -1, y0: 460, dx: 180, dy: -24, r: 2.4, delay: 0.04, op: 0.62 },
  { side: -1, y0: 760, dx: 230, dy: 18, r: 2.9, delay: 0.00, op: 0.72 },
  { side: -1, y0: 1120, dx: 205, dy: 30, r: 2.0, delay: 0.08, op: 0.54 },
  { side: 1, y0: 540, dx: 210, dy: -16, r: 2.3, delay: 0.02, op: 0.58 },
  { side: 1, y0: 910, dx: 250, dy: 14, r: 3.0, delay: 0.05, op: 0.70 },
  { side: 1, y0: 1280, dx: 190, dy: 26, r: 2.1, delay: 0.10, op: 0.52 },
  { side: -1, y0: 1420, dx: 165, dy: 18, r: 1.7, delay: 0.12, op: 0.44 },
] as const;

export const VerticalEp04PodcastDoorway: React.FC<{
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

  const slitDrawIn = easeOut(prog(frame, startFrame + 6, voiceStartFrame));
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
              "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(212, 166, 88, 0.14) 0%, rgba(92, 160, 192, 0.10) 48%, rgba(8, 10, 16, 0) 100%)",
          }}
        />
      )}

      {(slitPreOpenOp > 0.004 || rimGlowEnv > 0.004) && (
        <svg
          viewBox="0 0 1080 1920"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
        >
          <defs>
            <clipPath id="ep04v-door-aperture-clip">
              <rect
                x={Math.max(0, leftEdge)}
                y={0}
                width={Math.max(0, Math.min(1080, rightEdge) - Math.max(0, leftEdge))}
                height={1920}
              />
            </clipPath>
            <filter
              id="ep04v-door-sunwash-blur"
              filterUnits="userSpaceOnUse"
              x="-140"
              y="-140"
              width="1360"
              height="2200"
            >
              <feGaussianBlur stdDeviation="52" />
            </filter>
            <linearGradient id="ep04v-slit-v-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(246, 208, 134, 0)" />
              <stop offset="16%" stopColor="rgba(248, 216, 148, 0.72)" />
              <stop offset="36%" stopColor={`rgba(248, 216, 148, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="50%" stopColor={`rgba(255, 242, 202, ${mix(0.04, 0.94, slitUnite).toFixed(2)})`} />
              <stop offset="64%" stopColor={`rgba(248, 216, 148, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="84%" stopColor="rgba(248, 216, 148, 0.72)" />
              <stop offset="100%" stopColor="rgba(246, 208, 134, 0)" />
            </linearGradient>
            <linearGradient id="ep04v-rim-hairline-v" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(248, 214, 144, 0)" />
              <stop offset="14%" stopColor="rgba(250, 222, 162, 0.44)" />
              <stop offset="50%" stopColor="rgba(255, 242, 200, 0.56)" />
              <stop offset="86%" stopColor="rgba(250, 222, 162, 0.44)" />
              <stop offset="100%" stopColor="rgba(248, 214, 144, 0)" />
            </linearGradient>
            <radialGradient id="ep04v-slit-mist" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(244, 198, 120, 0.24)" />
              <stop offset="48%" stopColor="rgba(216, 162, 88, 0.10)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <linearGradient id="ep04v-rim-left-soft" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(238, 186, 102, 0)" />
              <stop offset="42%" stopColor="rgba(244, 198, 118, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 228, 174, 0.24)" />
              <stop offset="78%" stopColor="rgba(238, 196, 124, 0.08)" />
              <stop offset="100%" stopColor="rgba(123, 196, 223, 0)" />
            </linearGradient>
            <linearGradient id="ep04v-rim-right-soft" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(238, 186, 102, 0)" />
              <stop offset="42%" stopColor="rgba(244, 198, 118, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 228, 174, 0.24)" />
              <stop offset="78%" stopColor="rgba(238, 196, 124, 0.08)" />
              <stop offset="100%" stopColor="rgba(123, 196, 223, 0)" />
            </linearGradient>
            <linearGradient id="ep04v-door-sunwash" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="rgba(255, 228, 166, 0.28)" />
              <stop offset="46%" stopColor="rgba(236, 190, 114, 0.14)" />
              <stop offset="100%" stopColor="rgba(123, 196, 223, 0)" />
            </linearGradient>
          </defs>

          {slitPreOpenOp > 0.004 && (
            <g opacity={slitPreOpenOp}>
              <ellipse
                cx={540}
                cy={920}
                rx={mix(105, 180, slitUnite)}
                ry={mix(460, 740, slitUnite)}
                fill="url(#ep04v-slit-mist)"
                opacity={0.78 + slitUnite * 0.32}
              />
              <rect
                x={540 - mix(12, 22, slitUnite)}
                y={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                width={mix(24, 44, slitUnite)}
                height={mix(slitHeight, 1520, slitUnite)}
                fill="url(#ep04v-slit-v-grad)"
                opacity={0.28 + slitUnite * 0.26}
                style={{ filter: "blur(10px)" }}
              />
              <line
                x1={540}
                y1={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                x2={540}
                y2={920 + mix(slitHeight * 0.5, 760, slitUnite)}
                stroke="url(#ep04v-slit-v-grad)"
                strokeWidth={mix(1.4, 2.1, slitUnite)}
              />
            </g>
          )}

          {rimGlowEnv > 0.004 && (
            <g>
              {sunWashOp > 0.004 && (
                <g clipPath="url(#ep04v-door-aperture-clip)" opacity={sunWashOp}>
                  <polygon
                    points="60,-80 720,-80 1020,2000 220,2000"
                    fill="url(#ep04v-door-sunwash)"
                    filter="url(#ep04v-door-sunwash-blur)"
                  />
                </g>
              )}

              {leftEdge > -180 && (
                <g opacity={rimGlowEnv}>
                  <rect x={leftEdge - 115} y={0} width={200} height={1920} fill="url(#ep04v-rim-left-soft)" />
                  <line x1={leftEdge} y1={110} x2={leftEdge} y2={1790} stroke="url(#ep04v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}
              {rightEdge < 1260 && (
                <g opacity={rimGlowEnv}>
                  <rect x={rightEdge - 85} y={0} width={200} height={1920} fill="url(#ep04v-rim-right-soft)" />
                  <line x1={rightEdge} y1={110} x2={rightEdge} y2={1790} stroke="url(#ep04v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}

              <g clipPath="url(#ep04v-door-aperture-clip)">
                {V4_DOOR_DUST.map((d, idx) => {
                  const dt = prog(openT, d.delay, Math.min(1, d.delay + 0.80));
                  if (dt <= 0.002 || dt >= 0.998) return null;
                  const px = 540 + d.side * (28 + (halfGap * 0.62 + d.dx * 0.25) * easeOut(dt));
                  const py = d.y0 + d.dy * easeOut(dt);
                  const dop = Math.sin(dt * Math.PI) * d.op * 0.82;
                  return (
                    <g key={idx} opacity={dop}>
                      <circle cx={px} cy={py} r={d.r * 3.4} fill="rgba(250, 216, 146, 0.24)" />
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
              color: "rgba(236, 206, 152, 0.80)",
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
              textShadow: "0 8px 34px rgba(4, 6, 12, 0.98), 0 0 26px rgba(242, 204, 130, 0.22)",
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
                color: "#F6D48C",
                textShadow: "0 0 26px rgba(246, 204, 120, 0.44), 0 8px 34px rgba(4, 6, 12, 0.98)",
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
                      backgroundColor: idx === 2 ? "#FAE0A4" : "rgba(236, 204, 146, 0.84)",
                      transform: `scaleY(${scaleY.toFixed(3)})`,
                    }}
                  />
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: 0.80 }}>
              <div style={{ width: 28, height: 1, background: "rgba(230, 198, 142, 0.48)" }} />
              <span style={{ fontFamily: FONT_MONO, fontSize: 14, letterSpacing: "0.26em", color: "rgba(238, 212, 164, 0.88)" }}>
                podcast.being.net.ai · EP.04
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
              "linear-gradient(90deg, rgba(248, 220, 154, 0) 0%, rgba(255, 238, 190, 0.94) 50%, rgba(248, 220, 154, 0) 100%)",
            boxShadow: "0 0 18px rgba(246, 212, 142, 0.58)",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// 彩蛋 2（竖屏版）：从「管它坎坷。」尾字实测点 (589.38, 805.39) 飘出晨光金丝吻上黑胶落针点 (747.53, 525.77)
// ============================================================================
const V4_THREAD_MOTES = [
  { triggerT: 0.25, dx: 18, dy: -16, r: 2.5, col: "#FFE9B4" },
  { triggerT: 0.52, dx: -16, dy: -20, r: 2.8, col: "#AEE6F8" },
  { triggerT: 0.78, dx: 16, dy: 14, r: 2.3, col: "#FBC8A4" },
] as const;

export const VerticalSparkToVinylThread: React.FC<{
  frame: number;
  launchFrame: number;
  arriveFrame: number;
  fadeEndFrame: number;
  startPt: [number, number];
  endPt: [number, number];
}> = ({ frame, launchFrame, arriveFrame, fadeEndFrame, startPt, endPt }) => {
  if (frame < launchFrame - 2 || frame > fadeEndFrame + 2) return null;

  const p1: [number, number] = [startPt[0] + 140, startPt[1] - 72];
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
        <linearGradient id="ep04v-gold-thread-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(123, 196, 223, 0.48)" />
          <stop offset="48%" stopColor="rgba(248, 214, 138, 0.92)" />
          <stop offset="100%" stopColor="rgba(255, 248, 224, 0.98)" />
        </linearGradient>
        <radialGradient id="ep04v-gold-thread-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 232, 0.96)" />
          <stop offset="36%" stopColor="rgba(246, 206, 128, 0.52)" />
          <stop offset="100%" stopColor="rgba(246, 206, 128, 0)" />
        </radialGradient>
      </defs>

      {originEnv > 0.005 && (
        <g opacity={originEnv * 0.72}>
          <circle cx={startPt[0]} cy={startPt[1]} r={24} fill="url(#ep04v-gold-thread-spark)" />
          <circle cx={startPt[0]} cy={startPt[1]} r={2.4} fill="#FFF4D4" />
        </g>
      )}

      {segLen > 0.002 && trailFade > 0.005 && (
        <g opacity={trailFade}>
          <path
            d={bezierD}
            fill="none"
            stroke="rgba(242, 194, 114, 0.36)"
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
            stroke="url(#ep04v-gold-thread-grad)"
            strokeWidth={1.8}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${segLen.toFixed(5)} 2`}
            strokeDashoffset={(-tailT).toFixed(5)}
          />
        </g>
      )}

      {V4_THREAD_MOTES.map((m, idx) => {
        const mt = prog(headT, m.triggerT, m.triggerT + 0.32);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const [ox, oy] = cubicPt(startPt, p1, p2, endPt, m.triggerT);
        const mx = ox + m.dx * easeOut(mt);
        const my = oy + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.80 * trailFade;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.4} fill="rgba(248, 214, 148, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill={m.col} />
          </g>
        );
      })}

      {headOp > 0.01 && (
        <g opacity={headOp}>
          <circle cx={headX} cy={headY} r={24} fill="url(#ep04v-gold-thread-spark)" />
          <FourPointStar x={headX} y={headY} r={8.2} fill="#FFF8E0" opacity={0.95} />
        </g>
      )}

      {kissEnv > 0.008 && (
        <g opacity={kissEnv}>
          <circle cx={endPt[0]} cy={endPt[1]} r={mix(14, 36, kissEnv)} fill="url(#ep04v-gold-thread-spark)" />
          <circle
            cx={endPt[0]}
            cy={endPt[1]}
            r={mix(6, 24, easeOut(kissT))}
            fill="none"
            stroke="#FCECC4"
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
// 彩蛋 3（竖屏版）：「熄灯听画」顺晨风拂过黑胶光晕外缘的透光真绿叶（0px 遮挡封面与歌词，全轨稳收 20:9 安全区）
// ============================================================================
const V4_LEAF_P0: [number, number] = [640, 410];
const V4_LEAF_P1: [number, number] = [820, 520];
const V4_LEAF_P2: [number, number] = [888, 790];
const V4_LEAF_P3: [number, number] = [815, 1070];

const V4_LEAF_POLLEN = [
  { trigger: 0.34, dx: -22, dy: -16, r: 2.5 },
  { trigger: 0.50, dx: 18, dy: 22, r: 2.2 },
  { trigger: 0.66, dx: -18, dy: 16, r: 2.0 },
] as const;

export const VerticalEp04LightsOutLeafEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const rawT = prog(frame, startFrame, endFrame);
  const t = mix(rawT, easeInOut(rawT), 0.34);
  const [bx, by] = cubicPt(V4_LEAF_P0, V4_LEAF_P1, V4_LEAF_P2, V4_LEAF_P3, t);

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
        {V4_LEAF_POLLEN.map((sp, idx) => {
          const spT = prog(rawT, sp.trigger, sp.trigger + 0.24);
          if (spT <= 0.002 || spT >= 0.998) return null;
          const [ox, oy] = cubicPt(V4_LEAF_P0, V4_LEAF_P1, V4_LEAF_P2, V4_LEAF_P3, sp.trigger);
          const spOp = Math.sin(spT * Math.PI) * 0.64 * fadeOut;
          const px = ox + sp.dx * easeOut(spT);
          const py = oy + sp.dy * easeOut(spT);
          return (
            <g key={idx} opacity={spOp}>
              <circle cx={px} cy={py} r={sp.r * 3.4} fill="rgba(248, 214, 142, 0.28)" />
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
            filter: `sepia(0.14) saturate(0.96) brightness(${bright.toFixed(3)}) hue-rotate(-2deg) blur(${blurPx.toFixed(2)}px) drop-shadow(0 0 ${glowR.toFixed(1)}px rgba(246, 206, 130, ${glowOp.toFixed(2)})) drop-shadow(0 10px 18px rgba(4, 6, 12, 0.55))`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3B 竖屏破框高潮舞台（三段院线大字歌词顺 Chorus 1 丝滑交棒，零叠字，全员 <= 744px 安全栏）
//   S1 (breakoutFrame..notesFrame): 前路开阔，管它坎坷 / 走着走着，天就自己高起来
//   S2 (notesFrame..ridgeFrame):    刚亮起的念头 顺手留下来 / 写几行字 哼半句调，先让自己自在
//   S3 (ridgeFrame..closureFrame):  前路开阔，管它坎坷 / 抬头望，远方正慢慢亮开
// ============================================================================
export const VerticalEp04ClimaxStage: React.FC<{
  frame: number;
  enterFrame: number;
  notesFrame: number;
  ridgeFrame: number;
  exitFrame: number;
  energy: number;
  bands: number[];
}> = ({
  frame,
  enterFrame,
  notesFrame,
  ridgeFrame,
  exitFrame,
  energy,
  bands,
}) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 4) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 22));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 18, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const stanzas = [
    {
      id: "s1",
      start: enterFrame + 4,
      end: notesFrame - 6,
      line1: "前路开阔，管它坎坷",
      line2: "走着走着，天就自己高起来",
      fontSize1: 43,
      fontSize2: 43,
      letterSpacing2: "0.06em",
      accent: "#FCE8B8",
      hasUnderline: true,
    },
    {
      id: "s2",
      start: notesFrame - 2,
      end: ridgeFrame - 6,
      line1: "刚亮起的念头 顺手留下来",
      line2: "写几行字 哼半句调，先让自己自在",
      fontSize1: 41,
      fontSize2: 39,
      letterSpacing2: "0.045em",
      accent: "#B8E8F8",
      hasUnderline: false,
    },
    {
      id: "s3",
      start: ridgeFrame - 2,
      end: exitFrame - 4,
      line1: "前路开阔，管它坎坷",
      line2: "抬头望，远方正慢慢亮开",
      fontSize1: 43,
      fontSize2: 44,
      letterSpacing2: "0.065em",
      accent: "#FCE8B8",
      hasUnderline: true,
    },
  ] as const;

  const dustSeeds = [
    { x0: 150, y0: 270, dx: 92, dy: 76, r: 2.4, phase: 0.1 },
    { x0: 290, y0: 410, dx: 84, dy: 72, r: 2.0, phase: 0.35 },
    { x0: 410, y0: 540, dx: 108, dy: 80, r: 2.7, phase: 0.6 },
    { x0: 230, y0: 680, dx: 80, dy: 64, r: 1.9, phase: 0.8 },
    { x0: 520, y0: 420, dx: 88, dy: 74, r: 2.2, phase: 0.22 },
    { x0: 360, y0: 810, dx: 82, dy: 64, r: 2.0, phase: 0.48 },
  ];
  const localT = prog(frame, enterFrame, exitFrame);

  return (
    <AbsoluteFill style={{ opacity: op, pointerEvents: "none" }}>
      {/* 轻盈晨阳空气微光与微尘 */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
      >
        <defs>
          <filter id="ep04v-sun-wash-soft" filterUnits="userSpaceOnUse" x="-80" y="-80" width="1240" height="2080">
            <feGaussianBlur stdDeviation="52" />
          </filter>
          <linearGradient id="ep04v-sun-wash" x1="88%" y1="12%" x2="12%" y2="88%">
            <stop offset="0%" stopColor={`rgba(255, 226, 158, ${(0.18 + energy * 0.12).toFixed(3)})`} />
            <stop offset="48%" stopColor={`rgba(148, 214, 240, ${(0.10 + energy * 0.06).toFixed(3)})`} />
            <stop offset="100%" stopColor="rgba(123, 196, 223, 0)" />
          </linearGradient>
        </defs>
        <polygon
          points="560,120 1100,120 760,1360 120,1360"
          fill="url(#ep04v-sun-wash)"
          filter="url(#ep04v-sun-wash-soft)"
        />
        {dustSeeds.map((d, i) => {
          const t = (localT + d.phase) % 1;
          const x = d.x0 + d.dx * t;
          const y = d.y0 + d.dy * t;
          const dustOp = Math.sin(t * Math.PI) * (0.32 + energy * 0.24);
          return <circle key={i} cx={x} cy={y} r={d.r} fill="#FFF2CA" opacity={dustOp} />;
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
                    backgroundColor: idx % 2 === 0 ? "#F2CA7A" : "#9CD8EE",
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
              color: "rgba(238, 210, 156, 0.88)",
            }}
          >
            TRACK 04 · 管它坎坷
          </span>
        </div>

        <div style={{ position: "relative", width: "100%", height: 180 }}>
          {stanzas.map((st) => {
            if (frame < st.start || frame > st.end) return null;
            const sIn = easeOut(prog(frame, st.start, st.start + 16));
            const sOut = 1 - easeInOut(prog(frame, st.end - 14, st.end));
            const sOp = Math.min(sIn, sOut);
            if (sOp <= 0.004) return null;
            const l2In = easeOut(prog(frame, st.start + 12, st.start + 30));
            const ulP = st.hasUnderline ? easeOut(prog(frame, st.start + 18, st.start + 54)) : 0;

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
                    lineHeight: 1.38,
                    letterSpacing: "0.06em",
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
                    fontFamily: FONT_SERIF,
                    fontSize: st.fontSize2,
                    fontWeight: 500,
                    lineHeight: 1.36,
                    letterSpacing: st.letterSpacing2,
                    color: st.accent,
                    opacity: l2In,
                    transform: `translate3d(0, ${mix(10, 0, l2In).toFixed(2)}px, 0)`,
                    textShadow: "0 4px 28px rgba(5, 8, 14, 0.96), 0 0 24px rgba(242, 198, 118, 0.28)",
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
                          "linear-gradient(90deg, rgba(244, 198, 114, 0.96) 0%, rgba(123, 196, 223, 0.88) 72%, rgba(123, 196, 223, 0) 100%)",
                        boxShadow: "0 0 14px rgba(244, 206, 134, 0.56)",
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
// ACT 3C 竖屏穹拱开阔闭环 + 彩蛋 4：
// 与前两集向内收束不同，EP.04 呼应「不再只有一条窄路可走，视野和余地都在一点点打开」：
// 双坐标「立稳结构 · ORDER」与「自在表达 · WORLD」沿 640px 安全标尺向两侧优雅舒展打开，
// 上方同期一笔绘出开阔香槟金穹拱光弧，中央亮起「前路开阔 · OPEN ROAD AHEAD」！
// 左上安全区 (208, 212) 轻现 TIASAILE 小猫角标，唤醒甩出 G¹ 金星轨直切第四幕莫奈光环！
// ============================================================================
export const V4_CAT_BADGE_PT: [number, number] = [208, 212];

export const VerticalEp04OpenRoadClosure: React.FC<{
  frame: number;
  enterFrame: number;
  exitFrame: number;
  badgeAppearFrame: number;
}> = ({ frame, enterFrame, exitFrame, badgeAppearFrame }) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 6) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 20));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 22, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const rulerW = mix(120, 600, easeOut(prog(frame, enterFrame + 4, enterFrame + 48)));
  // 双轨自中轴向两侧优雅打开（视野和余地都在一点点打开！）
  const openP = easeInOut(prog(frame, enterFrame + 24, enterFrame + 92));
  const leftOrbX = mix(270, 118, openP);
  const rightOrbX = mix(370, 522, openP);
  const archDraw = easeOut(prog(frame, enterFrame + 28, enterFrame + 96));

  const ringT = prog(frame, enterFrame + 72, enterFrame + 122);
  const ringR = mix(8, 44, easeOut(ringT));
  const ringOp = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) * 0.72 : 0;
  const centerStarIn = easeOut(prog(frame, enterFrame + 64, enterFrame + 102));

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

      {/* 安全区居中收官主句 + 640px 开阔穹拱标尺（13字 41px 总宽 ~566px <= 744px） */}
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
            fontFamily: FONT_SERIF,
            fontSize: 41,
            fontWeight: 400,
            letterSpacing: `${mix(0.11, 0.075, inP).toFixed(3)}em`,
            color: "rgba(252, 248, 238, 0.97)",
            textShadow: "0 4px 28px rgba(4, 6, 12, 0.96), 0 0 22px rgba(246, 206, 134, 0.28)",
            transform: `translate3d(0, ${mix(10, 0, inP).toFixed(2)}px, 0)`,
            whiteSpace: "nowrap",
          }}
        >
          脚下的石子，也踩出清脆节拍
        </div>

        <div style={{ position: "relative", width: 640, height: 138 }}>
          <div
            style={{
              position: "absolute",
              left: leftOrbX,
              top: 4,
              transform: "translateX(-50%)",
              display: "flex",
              alignItems: "baseline",
              gap: 6,
              opacity: mix(0.45, 0.92, openP),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_SERIF, fontSize: 15, letterSpacing: "0.16em", color: "#AEE4F6" }}>
              立稳结构
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.16em", color: "rgba(154, 214, 236, 0.76)" }}>
              ORDER
            </span>
          </div>
          <div
            style={{
              position: "absolute",
              left: rightOrbX,
              top: 4,
              transform: "translateX(-50%)",
              display: "flex",
              alignItems: "baseline",
              gap: 6,
              opacity: mix(0.45, 0.92, openP),
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_SERIF, fontSize: 15, letterSpacing: "0.16em", color: "#FCE6B4" }}>
              自在表达
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.16em", color: "rgba(244, 212, 148, 0.76)" }}>
              WORLD
            </span>
          </div>

          <svg viewBox="0 0 640 138" width={640} height={138} style={{ overflow: "visible", display: "block" }}>
            <defs>
              <linearGradient id="ep04v-open-ruler" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(123, 196, 223, 0)" />
                <stop offset="22%" stopColor="rgba(123, 196, 223, 0.74)" />
                <stop offset="50%" stopColor="rgba(255, 242, 200, 0.96)" />
                <stop offset="78%" stopColor="rgba(244, 204, 128, 0.74)" />
                <stop offset="100%" stopColor="rgba(244, 204, 128, 0)" />
              </linearGradient>
              <radialGradient id="ep04v-orb-sky" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(232, 248, 255, 0.96)" />
                <stop offset="45%" stopColor="rgba(123, 196, 223, 0.48)" />
                <stop offset="100%" stopColor="rgba(123, 196, 223, 0)" />
              </radialGradient>
              <radialGradient id="ep04v-orb-gold" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255, 248, 220, 0.96)" />
                <stop offset="45%" stopColor="rgba(248, 208, 128, 0.46)" />
                <stop offset="100%" stopColor="rgba(248, 208, 128, 0)" />
              </radialGradient>
            </defs>

            {/* 穹拱开阔光弧：位于标签之下、星芒之上（顶点 y=38，距标签底沿 y=24 留 14px 净空，零触字） */}
            {archDraw > 0.005 && (
              <path
                d="M 118 78 Q 320 -2 522 78"
                fill="none"
                stroke="url(#ep04v-open-ruler)"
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
              y1={78}
              x2={320 + rulerW / 2}
              y2={78}
              stroke="url(#ep04v-open-ruler)"
              strokeWidth={1.25}
            />

            {/* 左侧「立稳结构」电光天青坐标珠 */}
            <g>
              <circle cx={leftOrbX} cy={78} r={16} fill="url(#ep04v-orb-sky)" />
              <circle cx={leftOrbX} cy={78} r={4.0} fill="#E4F7FF" />
            </g>

            {/* 右侧「自在表达」晨光香槟坐标珠 */}
            <g>
              <circle cx={rightOrbX} cy={78} r={16} fill="url(#ep04v-orb-gold)" />
              <circle cx={rightOrbX} cy={78} r={4.0} fill="#FFF5D4" />
            </g>

            {/* 中央晨光星芒：视野和余地豁然打开 */}
            {ringOp > 0.005 && (
              <circle cx={320} cy={78} r={ringR} fill="none" stroke="#FCEAC0" strokeWidth={1.4} opacity={ringOp} />
            )}
            {centerStarIn > 0.01 && (
              <g opacity={centerStarIn}>
                <circle cx={320} cy={78} r={20} fill="url(#ep04v-orb-gold)" />
                <FourPointStar x={320} y={78} r={11.5 * centerStarIn} fill="#FFF8E2" opacity={0.96} />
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
                letterSpacing: "0.24em",
                color: "#FCEAC2",
                textShadow: "0 0 14px rgba(246, 206, 134, 0.48)",
              }}
            >
              前路开阔
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 13,
                letterSpacing: "0.26em",
                color: "rgba(236, 210, 160, 0.86)",
              }}
            >
              · OPEN ROAD AHEAD
            </span>
          </div>
        </div>
      </div>

      {/* 左上安全区 TIASAILE 品牌角标 */}
      {badgeOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            left: V4_CAT_BADGE_PT[0] - 24,
            top: V4_CAT_BADGE_PT[1] - 24,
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
