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
// 共享几何常数：exp07 (1920x1080) 在 9:16 (1080x1920) 中上部无硬边羽化画幅的精确映射
// 画幅占据 y = 185 .. 1025 (height = 840)，原图等比缩放 s = 840 / 1080 = 0.77778
// 原图视觉重心 x = 960 锚定竖屏中轴 x = 540（offsetX = -207），
// 完整展现玄武岩老石堤、翡翠珊瑚早潮、远景水城与破晓朝霞。
// ============================================================================
export const V7_OIL_BOX = {
  top: 185,
  height: 840,
  scale: 840 / 1080,
  scaledW: 1920 * (840 / 1080), // 1493.33
  offsetX: Math.round(540 - 960 * (840 / 1080)), // -207
} as const;

export function mapEp07OilPt(x: number, y: number): [number, number] {
  return [V7_OIL_BOX.offsetX + x * V7_OIL_BOX.scale, V7_OIL_BOX.top + y * V7_OIL_BOX.scale];
}

/**
 * 9:16 专属：无硬边羽化清晨石堤与翡翠早潮活态油画舞台（exp07）
 * - 播放经石堤+远城中值稳骨 + 早潮浪花半周期双相无缝涌动的 oil-ultrasmooth/exp07
 *   (cityBoneMAE=0.027, pierBoneMAE=0.080, loopSeam=0.723)
 */
export const VerticalEp07OilStage: React.FC<{
  frame: number;
  startFrame?: number;
  startIndex?: number;
  overlayInsideOil?: React.ReactNode;
  topFeather?: number;
  bottomFeather?: number;
  topOverride?: number;
}> = ({
  frame,
  startFrame = 126,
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
        top: topOverride ?? V7_OIL_BOX.top,
        width: 1080,
        height: V7_OIL_BOX.height,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: V7_OIL_BOX.offsetX,
          top: 0,
          width: V7_OIL_BOX.scaledW,
          height: V7_OIL_BOX.height,
        }}
      >
        <FrameSequenceLayer
          dir="being-small-world-ep07/oil-ultrasmooth/exp07"
          totalFrames={234}
          sourceFps={30}
          compFps={30}
          startFrame={startFrame}
          startIndex={startIndex}
          frame={frame}
          speed={0.92}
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
// 彩蛋 1（嵌套在 exp07 1920x1080 原画同坐标系，0.00px 精准咬合！）：
// 石堤湿缘与翡翠早潮拍岸处 (965, 650) 及碎金水光 (1085, 560) 泛起一轮珍珠金 × 翡翠孔雀青潮光涟漪，
// 5 粒清晨海风微尘顺晨光轻拂上升一轮即止（呼应「站在岸边，隔岸张望」）
// ============================================================================
const EXP07_SHORE_MOTES = [
  { x0: 972, y0: 642, dx: 26, dy: -94, r: 2.8, col: "#FFF4D8", delay: 0, dur: 54 },
  { x0: 1068, y0: 572, dx: 34, dy: -102, r: 2.4, col: "#9CE8E0", delay: 6, dur: 52 },
  { x0: 912, y0: 718, dx: 22, dy: -82, r: 2.6, col: "#FAD2AC", delay: 10, dur: 54 },
  { x0: 1132, y0: 618, dx: 28, dy: -88, r: 2.3, col: "#D4F4F0", delay: 15, dur: 50 },
  { x0: 1020, y0: 690, dx: -16, dy: -78, r: 2.4, col: "#FFE6BC", delay: 20, dur: 48 },
] as const;

export const PierTidalFoamEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const t = prog(frame, startFrame, endFrame);
  const env = Math.sin(t * Math.PI);
  const ringT = prog(frame, startFrame + 3, startFrame + 56);
  const ringEnv = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) : 0;
  const ringRx = mix(36, 152, easeOut(ringT));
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
        <radialGradient id="ep07v-egg1-gold" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 246, 224, 0.90)" />
          <stop offset="40%" stopColor="rgba(244, 185, 138, 0.44)" />
          <stop offset="76%" stopColor="rgba(106, 210, 200, 0.16)" />
          <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
        </radialGradient>
        <radialGradient id="ep07v-egg1-foam" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(220, 255, 250, 0.86)" />
          <stop offset="44%" stopColor="rgba(106, 210, 200, 0.40)" />
          <stop offset="80%" stopColor="rgba(244, 185, 138, 0.16)" />
          <stop offset="100%" stopColor="rgba(244, 185, 138, 0)" />
        </radialGradient>
      </defs>

      {/* 海面珊瑚金碎光带 (1085, 560) 一次晨光轻亮 */}
      <ellipse cx={1085} cy={560} rx={168} ry={66} fill="url(#ep07v-egg1-gold)" opacity={env * 0.72} />

      {/* 石堤湿缘早潮 (965, 650) 珍珠金 × 翡翠孔雀青潮光涟漪 */}
      <ellipse cx={965} cy={650} rx={142} ry={58} fill="url(#ep07v-egg1-foam)" opacity={env * 0.78} />
      {ringEnv > 0.005 && (
        <g opacity={ringEnv * 0.88}>
          <ellipse cx={965} cy={650} rx={ringRx} ry={ringRy} fill="none" stroke="#9EEAE2" strokeWidth={2.2} />
          <ellipse
            cx={965}
            cy={650}
            rx={ringRx * 1.18}
            ry={ringRy * 1.18}
            fill="none"
            stroke="rgba(248, 202, 152, 0.72)"
            strokeWidth={1.4}
          />
          <FourPointStar x={965} y={644} r={14 * ringEnv} fill="#FFF8E4" opacity={0.94} />
        </g>
      )}

      {/* 5 粒清晨海风微尘 */}
      {EXP07_SHORE_MOTES.map((m, idx) => {
        const mt = prog(frame, startFrame + m.delay, startFrame + m.delay + m.dur);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const mx = m.x0 + m.dx * easeOut(mt);
        const my = m.y0 + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.84;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.8} fill="rgba(120, 214, 206, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill={m.col} />
          </g>
        );
      })}
    </svg>
  );
};

// ============================================================================
// 第二境（ACT 3B 前半 47.42 -- 58.86s）：原生 4:5 2K 厚涂油画《旧柜微光 · 滴答与沉默》
// 对应 Final Chorus：「真好奇哪天，你会笑我多老派 / 还是凑过来，听我讲这时代」
// 骨稳光流：极缓推进 + 实测黄铜机械怀表 (1102, 1830) 珍珠金心跳 + 青瓷热茶 (1435, 1520) 晨光薄烟
//         + 摊开厚纸书 (640, 1640) 柔光 + 窗外海面珊瑚金波光 (1320, 960) 呼吸
// ============================================================================
export const VerticalEp07QuietDeskStage: React.FC<{
  frame: number;
  startFrame: number;
  listenLyricFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, listenLyricFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  const scale = mix(1.0, 1.030, easeInOut(t));
  const shiftY = mix(8, -16, easeInOut(t));
  const watchPulse = 0.62 + 0.38 * Math.sin(t * Math.PI * 5.2);
  const bookWake = easeOut(prog(frame, listenLyricFrame - 8, listenLyricFrame + 32));
  const bayPulse = 0.70 + 0.30 * Math.sin(t * Math.PI * 2.4);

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
          src={staticFile("being-small-world-ep07/images/scene01_quiet_shore_desk.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1817x2272 坐标系内的海面波光、黄铜怀表、青瓷茶烟与旧纸书微息 */}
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
            <radialGradient id="ep07v-desk-bay" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 240, 206, 0.72)" />
              <stop offset="46%" stopColor="rgba(244, 185, 138, 0.34)" />
              <stop offset="80%" stopColor="rgba(106, 210, 200, 0.14)" />
              <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
            </radialGradient>
            <radialGradient id="ep07v-desk-watch" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 250, 224, 0.94)" />
              <stop offset="42%" stopColor="rgba(246, 208, 138, 0.44)" />
              <stop offset="100%" stopColor="rgba(246, 208, 138, 0)" />
            </radialGradient>
            <radialGradient id="ep07v-desk-book" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 248, 226, 0.76)" />
              <stop offset="52%" stopColor="rgba(244, 198, 146, 0.28)" />
              <stop offset="100%" stopColor="rgba(244, 198, 146, 0)" />
            </radialGradient>
          </defs>

          {/* 窗外海面破晓珊瑚金倒影呼吸 (1320, 960) */}
          <ellipse
            cx={1320}
            cy={960}
            rx={340}
            ry={185}
            fill="url(#ep07v-desk-bay)"
            opacity={(0.26 + clamp01(energy) * 0.24) * bayPulse}
          />

          {/* 黄铜机械老怀表 (1102, 1830) 温柔滴答微光 */}
          <g opacity={(0.26 + clamp01(energy) * 0.28) * watchPulse}>
            <circle cx={1102} cy={1830} r={145} fill="url(#ep07v-desk-watch)" />
            <FourPointStar x={1102} y={1822} r={12 * watchPulse} fill="#FFF8E2" opacity={0.90} />
          </g>

          {/* 青瓷热茶杯 (1435, 1520) 上升的 3 粒晨光微雾尘 */}
          {[0, 0.34, 0.68].map((ph, idx) => {
            const st = (t * 1.45 + ph) % 1;
            const sx = 1435 + Math.sin(st * Math.PI * 2 + idx) * 16;
            const sy = 1480 - st * 210;
            const sop = Math.sin(st * Math.PI) * 0.56;
            return (
              <g key={idx} opacity={sop}>
                <circle cx={sx} cy={sy} r={14} fill="rgba(220, 248, 244, 0.28)" />
                <circle cx={sx} cy={sy} r={3.0} fill="#FFF9EC" />
              </g>
            );
          })}

          {/* 唱至「还是凑过来，听我讲这时代」时，摊开厚纸质书 (640, 1640) 泛起柔光 */}
          <g opacity={(0.14 + bookWake * 0.44) * bayPulse}>
            <ellipse cx={640} cy={1640} rx={300} ry={148} fill="url(#ep07v-desk-book)" />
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
// 第三境（ACT 3B 后半 -> ACT 3C 潮汐闭环 58.86 -- 70.80s）：原生 4:5 2K 厚涂油画《晴朗开海 · 破晓新风》
// 对应 Final Chorus 收官：「心里没不安，只攒着满兜期待」「等你带新眼睛，把世界打开」
// 骨稳光流：极缓定格展开视野 + 云隙破晓金光束 + 海平线珊瑚金水光柱 + 三片白帆星点微息
// ============================================================================
const HORIZON_SAILS = [
  { x: 574, y: 1126, r: 54, phase: 0.4 },
  { x: 1224, y: 1118, r: 72, phase: 1.7 },
  { x: 1412, y: 1124, r: 44, phase: 2.8 },
] as const;

export const VerticalEp07OpenHorizonStage: React.FC<{
  frame: number;
  startFrame: number;
  closureFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, closureFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  const scale = mix(1.032, 1.0, easeOut(t));
  const shiftY = mix(-16, 6, easeOut(t));
  const dawnWake = easeOut(prog(frame, startFrame + 8, closureFrame + 28));
  const sunGlowOp = 0.24 + clamp01(energy) * 0.20;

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
          src={staticFile("being-small-world-ep07/images/scene02_open_horizon_morning.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1817x2272 坐标系内的云隙晨光、海面珊瑚金水光柱与三片白帆星微息 */}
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
            <filter id="ep07v-horizon-beam-blur" filterUnits="userSpaceOnUse" x="-60" y="-60" width="1940" height="2400">
              <feGaussianBlur stdDeviation="46" />
            </filter>
            <radialGradient id="ep07v-horizon-sun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 246, 222, 0.72)" />
              <stop offset="46%" stopColor="rgba(244, 188, 140, 0.28)" />
              <stop offset="100%" stopColor="rgba(244, 188, 140, 0)" />
            </radialGradient>
            <linearGradient id="ep07v-horizon-ray" x1="68%" y1="12%" x2="38%" y2="86%">
              <stop offset="0%" stopColor="rgba(255, 246, 220, 0.34)" />
              <stop offset="52%" stopColor="rgba(244, 190, 142, 0.14)" />
              <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
            </linearGradient>
            <radialGradient id="ep07v-horizon-sail" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 250, 234, 0.88)" />
              <stop offset="52%" stopColor="rgba(244, 200, 152, 0.34)" />
              <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
            </radialGradient>
          </defs>

          {/* 云隙破晓金心与海面水光柱呼吸 */}
          <ellipse cx={1020} cy={880} rx={680} ry={460} fill="url(#ep07v-horizon-sun)" opacity={sunGlowOp} />
          <ellipse cx={980} cy={1380} rx={420} ry={240} fill="url(#ep07v-horizon-sun)" opacity={0.18 + dawnWake * 0.24} />

          {/* 两道柔和破晓斜射海天光束 */}
          <g filter="url(#ep07v-horizon-beam-blur)" opacity={0.30 + dawnWake * 0.28 + clamp01(energy) * 0.14}>
            <polygon points="1080,200 1440,200 1120,1680 760,1680" fill="url(#ep07v-horizon-ray)" />
            <polygon points="820,260 1050,260 860,1620 580,1620" fill="url(#ep07v-horizon-ray)" opacity={0.68} />
          </g>

          {/* 海平线三片远帆错相星光微息 */}
          {HORIZON_SAILS.map((s, idx) => {
            const b = 0.56 + 0.44 * Math.sin(t * Math.PI * 2.8 + s.phase);
            return (
              <g key={idx} opacity={(0.24 + dawnWake * 0.48) * b}>
                <circle cx={s.x} cy={s.y} r={s.r} fill="url(#ep07v-horizon-sail)" />
                <FourPointStar x={s.x} y={s.y - 6} r={(idx === 1 ? 10 : 7) * b} fill="#FFF8E8" opacity={0.86} />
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
// ACT 1 竖屏海岸冷青松节油薄涂暗底（挂于 OpeningOilBrushReveal 底层）
// 淡透清晨石堤与翡翠早潮余韵，彻底消灭前 4 秒纯黑空旷感
// ============================================================================
const V7_UNDERWASH_MOTES = [
  { x0: 240, y0: 360, dx: 42, dy: -36, r: 2.6, warm: false, op: 0.48 },
  { x0: 415, y0: 515, dx: 38, dy: -44, r: 2.4, warm: true, op: 0.46 },
  { x0: 560, y0: 405, dx: 46, dy: -40, r: 2.8, warm: false, op: 0.50 },
  { x0: 715, y0: 495, dx: 36, dy: -38, r: 2.2, warm: true, op: 0.46 },
  { x0: 800, y0: 640, dx: 32, dy: -34, r: 2.1, warm: false, op: 0.42 },
  { x0: 460, y0: 760, dx: 30, dy: -32, r: 2.2, warm: true, op: 0.40 },
] as const;

export const VerticalEp07TurpentineUnderwash: React.FC<{
  frame: number;
  brushStart?: number;
  brushEnd?: number;
}> = ({ frame, brushStart = 130, brushEnd = 204 }) => {
  if (frame >= brushEnd) return null;

  const enterP = easeOut(prog(frame, 0, 20));
  const preT = prog(frame, 0, brushEnd);
  const paintRevealFade = 1 - easeInOut(prog(frame, brushStart + 18, brushEnd - 8));
  const warmBuild = 0.78 + 0.32 * easeInOut(prog(frame, 12, brushStart));

  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          opacity: mix(0.24, 0.36, enterP),
          filter: "blur(3.6px) saturate(0.48) brightness(0.40) contrast(1.08)",
        }}
      >
        <VerticalEp07OilStage frame={frame} startFrame={126} />
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 58% at 50% 42%, rgba(10, 18, 30, 0.44) 0%, rgba(7, 11, 20, 0.76) 64%, rgba(5, 8, 15, 0.92) 100%)",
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
            <radialGradient id="ep07v-under-teal" cx="56%" cy="38%" r="46%">
              <stop offset="0%" stopColor="rgba(106, 210, 200, 0.22)" />
              <stop offset="54%" stopColor="rgba(76, 150, 180, 0.10)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <radialGradient id="ep07v-under-coral" cx="44%" cy="34%" r="42%">
              <stop offset="0%" stopColor="rgba(244, 185, 138, 0.20)" />
              <stop offset="56%" stopColor="rgba(220, 158, 122, 0.08)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
          </defs>

          <rect width="1080" height="1920" fill="url(#ep07v-under-teal)" opacity={warmBuild} />
          <rect width="1080" height="1920" fill="url(#ep07v-under-coral)" />

          <ellipse
            cx={555}
            cy={600}
            rx={480}
            ry={192}
            transform="rotate(-17 555 600)"
            fill="none"
            stroke="rgba(156, 224, 216, 0.16)"
            strokeWidth={1.1}
          />

          {V7_UNDERWASH_MOTES.map((m, idx) => {
            const x = m.x0 + m.dx * preT;
            const y = m.y0 + m.dy * preT;
            const pulse = 0.72 + 0.28 * Math.sin(preT * Math.PI * 1.6 + idx * 1.2);
            return (
              <g key={idx} opacity={m.op * pulse}>
                <circle
                  cx={x}
                  cy={y}
                  r={m.r * 3.4}
                  fill={m.warm ? "rgba(244, 185, 138, 0.28)" : "rgba(106, 210, 200, 0.26)"}
                />
                <circle cx={x} cy={y} r={m.r} fill={m.warm ? "#FFEBD2" : "#CEFAF4"} />
              </g>
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 1 EP.07 专属图形母题：海平线极细潮汐标尺（随刮刀起笔轻点石堤尖端早潮交汇处）
// ============================================================================
export const VerticalShoreHorizonField: React.FC<{
  frame: number;
  igniteFrame?: number;
  exitFrame?: number;
}> = ({ frame, igniteFrame = 130, exitFrame = 222 }) => {
  if (frame > exitFrame + 6) return null;

  const enterOp = easeOut(prog(frame, 0, 18));
  const exitOp = 1 - easeInOut(prog(frame, exitFrame - 20, exitFrame));
  const globalOp = enterOp * exitOp;
  if (globalOp <= 0.004) return null;

  const surgeP = easeInOut(prog(frame, igniteFrame, igniteFrame + 32));
  const axisOp = (1 - surgeP * 0.72) * 0.66;
  const rippleT = prog(frame, 12, igniteFrame + 22);
  const [pierCx, pierCy] = mapEp07OilPt(965, 650);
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
        <linearGradient id="ep07v-shore-axis" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(106, 210, 200, 0)" />
          <stop offset="22%" stopColor="rgba(106, 210, 200, 0.64)" />
          <stop offset="50%" stopColor="rgba(252, 232, 188, 0.92)" />
          <stop offset="78%" stopColor="rgba(244, 185, 138, 0.62)" />
          <stop offset="100%" stopColor="rgba(244, 185, 138, 0)" />
        </linearGradient>
      </defs>

      {axisOp > 0.01 && (
        <g opacity={axisOp}>
          <path
            d="M 225 992 Q 360 952 510 966"
            fill="none"
            stroke="url(#ep07v-shore-axis)"
            strokeWidth={1.0}
            opacity={0.44}
          />
          <path
            d="M 570 966 Q 720 952 855 992"
            fill="none"
            stroke="url(#ep07v-shore-axis)"
            strokeWidth={1.0}
            opacity={0.44}
          />
          <line x1={180} y1={995} x2={900} y2={995} stroke="url(#ep07v-shore-axis)" strokeWidth={1.15} />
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
                stroke="#8EE0D8"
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
              fill={i < 3 ? "#7ADAD0" : "#F4B98A"}
              opacity={0.54 - Math.abs(i - 2.5) * 0.08}
            />
          ))}
          <circle cx={540} cy={995} r={3.2} fill="#FFF2D6" />
        </g>
      )}

      {guideOp > 0.008 && (
        <g opacity={guideOp}>
          <circle
            cx={pierCx}
            cy={pierCy}
            r={mix(22, 6, easeOut(prog(frame, igniteFrame + 4, igniteFrame + 24)))}
            fill="none"
            stroke="#9BECE4"
            strokeWidth={1.25}
            opacity={0.78}
          />
          <circle cx={pierCx} cy={pierCy} r={3.4} fill="#FFF8E2" />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// ACT 2A 竖屏暗房「三句留白」（踩 Bb 大调 D5 -> F5 -> Bb5 错拍显影 EP.07 三处跨代洞察）
// ============================================================================
type V7QuoteBeat = {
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

const V7_THREE_QUOTES: V7QuoteBeat[] = [
  {
    id: "v7q1",
    num: "EXCERPT · 01",
    line1: "工具的前摇被折叠，",
    line2: "门槛退回「想表达什么」。",
    fontSize: 40,
    start: 224,
    end: 262,
    cy: 750,
    brushPath: "M 185 778 Q 540 752 895 782",
  },
  {
    id: "v7q2",
    num: "EXCERPT · 02",
    line1: "万物默认有回应，",
    line2: "彻底的沉默反而很奢侈。",
    fontSize: 40,
    start: 254,
    end: 292,
    cy: 950,
    brushPath: "M 190 978 Q 535 952 890 982",
  },
  {
    id: "v7q3",
    num: "EXCERPT · 03",
    line1: "不是时代割裂，",
    line2: "只是淡淡的体验时差。",
    fontSize: 42,
    start: 284,
    end: 316,
    cy: 1145,
    brushPath: "M 190 1172 Q 540 1146 890 1176",
  },
];

export const VerticalEp07ThreeQuotesReel: React.FC<{
  frame: number;
  startFrame?: number;
  endFrame?: number;
}> = ({ frame, startFrame = 222, endFrame = 318 }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const bgIn = easeInOut(prog(frame, startFrame, startFrame + 8));
  const labelOut = 1 - easeInOut(prog(frame, endFrame - 10, endFrame - 2));
  if (bgIn <= 0.004) return null;

  return (
    <AbsoluteFill style={{ backgroundColor: "#080A10", opacity: bgIn, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(106, 210, 200, 0.13) 0%, rgba(244, 185, 138, 0.11) 50%, rgba(8, 10, 16, 0.96) 100%)",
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
        <div style={{ width: 28, height: 1, background: "rgba(140, 216, 208, 0.48)" }} />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 14,
            letterSpacing: "0.30em",
            color: "rgba(244, 204, 164, 0.88)",
          }}
        >
          EXCERPTS · EP.07
        </span>
        <div style={{ width: 28, height: 1, background: "rgba(140, 216, 208, 0.48)" }} />
      </div>

      {/* 三道翡翠孔雀青 × 珊瑚杏金短笔刷（filterUnits="userSpaceOnUse" 锁锚零漂移） */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <defs>
          <filter
            id="ep07v-q-brush-flt"
            filterUnits="userSpaceOnUse"
            x="40"
            y="600"
            width="1000"
            height="740"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.044" numOctaves="3" seed="73" result="qn" />
            <feDisplacementMap in="SourceGraphic" in2="qn" scale="28" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <linearGradient id="ep07v-q-brush-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(106, 210, 200, 0)" />
            <stop offset="18%" stopColor="rgba(106, 210, 200, 0.26)" />
            <stop offset="56%" stopColor="rgba(126, 202, 218, 0.22)" />
            <stop offset="86%" stopColor="rgba(244, 185, 138, 0.26)" />
            <stop offset="100%" stopColor="rgba(244, 185, 138, 0)" />
          </linearGradient>
        </defs>

        {V7_THREE_QUOTES.map((q) => {
          if (frame < q.start - 2 || frame > q.end + 2) return null;
          const drawP = easeOut(prog(frame, q.start, q.start + 11));
          const fadeOut = 1 - easeInOut(prog(frame, q.end - 8, q.end));
          return (
            <g key={`b-${q.id}`} opacity={fadeOut} filter="url(#ep07v-q-brush-flt)">
              <path
                d={q.brushPath}
                fill="none"
                stroke="url(#ep07v-q-brush-grad)"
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

      {V7_THREE_QUOTES.map((q) => {
        if (frame < q.start || frame > q.end) return null;
        const inP = easeOut(prog(frame, q.start, q.start + 9));
        const outP = 1 - easeInOut(prog(frame, q.end - 7, q.end));
        const op = Math.min(inP, outP);
        if (op <= 0.004) return null;
        const shiftY = mix(16, 0, inP) - mix(0, 10, 1 - outP);
        const tracking = mix(0.095, 0.062, inP);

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
                color: "rgba(136, 222, 214, 0.86)",
              }}
            >
              {q.num}
            </span>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: q.fontSize ?? 40,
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
const V7_DOOR_DUST = [
  { side: -1, y0: 460, dx: 180, dy: -24, r: 2.4, delay: 0.04, op: 0.62 },
  { side: -1, y0: 760, dx: 230, dy: 18, r: 2.9, delay: 0.00, op: 0.72 },
  { side: -1, y0: 1120, dx: 205, dy: 30, r: 2.0, delay: 0.08, op: 0.54 },
  { side: 1, y0: 540, dx: 210, dy: -16, r: 2.3, delay: 0.02, op: 0.58 },
  { side: 1, y0: 910, dx: 250, dy: 14, r: 3.0, delay: 0.05, op: 0.70 },
  { side: 1, y0: 1280, dx: 190, dy: 26, r: 2.1, delay: 0.10, op: 0.52 },
  { side: -1, y0: 1420, dx: 165, dy: 18, r: 1.7, delay: 0.12, op: 0.44 },
] as const;

export const VerticalEp07PodcastDoorway: React.FC<{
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
              "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(106, 210, 200, 0.13) 0%, rgba(244, 185, 138, 0.11) 48%, rgba(8, 10, 16, 0) 100%)",
          }}
        />
      )}

      {(slitPreOpenOp > 0.004 || rimGlowEnv > 0.004) && (
        <svg
          viewBox="0 0 1080 1920"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
        >
          <defs>
            <clipPath id="ep07v-door-aperture-clip">
              <rect
                x={Math.max(0, leftEdge)}
                y={0}
                width={Math.max(0, Math.min(1080, rightEdge) - Math.max(0, leftEdge))}
                height={1920}
              />
            </clipPath>
            <filter
              id="ep07v-door-sunwash-blur"
              filterUnits="userSpaceOnUse"
              x="-140"
              y="-140"
              width="1360"
              height="2200"
            >
              <feGaussianBlur stdDeviation="52" />
            </filter>
            <linearGradient id="ep07v-slit-v-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(106, 210, 200, 0)" />
              <stop offset="16%" stopColor="rgba(244, 198, 146, 0.74)" />
              <stop offset="36%" stopColor={`rgba(244, 198, 146, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="50%" stopColor={`rgba(255, 242, 206, ${mix(0.04, 0.94, slitUnite).toFixed(2)})`} />
              <stop offset="64%" stopColor={`rgba(244, 198, 146, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="84%" stopColor="rgba(126, 214, 206, 0.72)" />
              <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
            </linearGradient>
            <linearGradient id="ep07v-rim-hairline-v" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(244, 198, 146, 0)" />
              <stop offset="14%" stopColor="rgba(248, 216, 166, 0.44)" />
              <stop offset="50%" stopColor="rgba(255, 242, 206, 0.56)" />
              <stop offset="86%" stopColor="rgba(136, 218, 210, 0.44)" />
              <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
            </linearGradient>
            <radialGradient id="ep07v-slit-mist" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(244, 196, 142, 0.24)" />
              <stop offset="48%" stopColor="rgba(106, 210, 200, 0.10)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <linearGradient id="ep07v-rim-left-soft" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(106, 210, 200, 0)" />
              <stop offset="42%" stopColor="rgba(244, 194, 142, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 224, 174, 0.24)" />
              <stop offset="78%" stopColor="rgba(126, 214, 206, 0.08)" />
              <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
            </linearGradient>
            <linearGradient id="ep07v-rim-right-soft" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(106, 210, 200, 0)" />
              <stop offset="42%" stopColor="rgba(244, 194, 142, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 224, 174, 0.24)" />
              <stop offset="78%" stopColor="rgba(126, 214, 206, 0.08)" />
              <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
            </linearGradient>
            <linearGradient id="ep07v-door-sunwash" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="rgba(255, 224, 172, 0.28)" />
              <stop offset="46%" stopColor="rgba(126, 214, 206, 0.14)" />
              <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
            </linearGradient>
          </defs>

          {slitPreOpenOp > 0.004 && (
            <g opacity={slitPreOpenOp}>
              <ellipse
                cx={540}
                cy={920}
                rx={mix(105, 180, slitUnite)}
                ry={mix(460, 740, slitUnite)}
                fill="url(#ep07v-slit-mist)"
                opacity={0.78 + slitUnite * 0.32}
              />
              <rect
                x={540 - mix(12, 22, slitUnite)}
                y={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                width={mix(24, 44, slitUnite)}
                height={mix(slitHeight, 1520, slitUnite)}
                fill="url(#ep07v-slit-v-grad)"
                opacity={0.28 + slitUnite * 0.26}
                style={{ filter: "blur(10px)" }}
              />
              <line
                x1={540}
                y1={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                x2={540}
                y2={920 + mix(slitHeight * 0.5, 760, slitUnite)}
                stroke="url(#ep07v-slit-v-grad)"
                strokeWidth={mix(1.4, 2.1, slitUnite)}
              />
            </g>
          )}

          {rimGlowEnv > 0.004 && (
            <g>
              {sunWashOp > 0.004 && (
                <g clipPath="url(#ep07v-door-aperture-clip)" opacity={sunWashOp}>
                  <polygon
                    points="60,-80 720,-80 1020,2000 220,2000"
                    fill="url(#ep07v-door-sunwash)"
                    filter="url(#ep07v-door-sunwash-blur)"
                  />
                </g>
              )}

              {leftEdge > -180 && (
                <g opacity={rimGlowEnv}>
                  <rect x={leftEdge - 115} y={0} width={200} height={1920} fill="url(#ep07v-rim-left-soft)" />
                  <line x1={leftEdge} y1={110} x2={leftEdge} y2={1790} stroke="url(#ep07v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}
              {rightEdge < 1260 && (
                <g opacity={rimGlowEnv}>
                  <rect x={rightEdge - 85} y={0} width={200} height={1920} fill="url(#ep07v-rim-right-soft)" />
                  <line x1={rightEdge} y1={110} x2={rightEdge} y2={1790} stroke="url(#ep07v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}

              <g clipPath="url(#ep07v-door-aperture-clip)">
                {V7_DOOR_DUST.map((d, idx) => {
                  const dt = prog(openT, d.delay, Math.min(1, d.delay + 0.80));
                  if (dt <= 0.002 || dt >= 0.998) return null;
                  const px = 540 + d.side * (28 + (halfGap * 0.62 + d.dx * 0.25) * easeOut(dt));
                  const py = d.y0 + d.dy * easeOut(dt);
                  const dop = Math.sin(dt * Math.PI) * d.op * 0.82;
                  return (
                    <g key={idx} opacity={dop}>
                      <circle cx={px} cy={py} r={d.r * 3.4} fill="rgba(126, 214, 206, 0.24)" />
                      <circle cx={px} cy={py} r={d.r * 0.85} fill="#FFF6DE" />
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
              color: "rgba(156, 224, 216, 0.84)",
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
              textShadow: "0 8px 34px rgba(4, 6, 12, 0.98), 0 0 26px rgba(244, 185, 138, 0.22)",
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
                color: "#F6C892",
                textShadow: "0 0 26px rgba(244, 185, 138, 0.44), 0 8px 34px rgba(4, 6, 12, 0.98)",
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
                      backgroundColor: idx === 2 ? "#F8DCA4" : "rgba(136, 218, 210, 0.84)",
                      transform: `scaleY(${scaleY.toFixed(3)})`,
                    }}
                  />
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: 0.82 }}>
              <div style={{ width: 28, height: 1, background: "rgba(136, 218, 210, 0.48)" }} />
              <span style={{ fontFamily: FONT_MONO, fontSize: 14, letterSpacing: "0.26em", color: "rgba(244, 212, 168, 0.90)" }}>
                podcast.being.net.ai · EP.07
              </span>
              <div style={{ width: 28, height: 1, background: "rgba(136, 218, 210, 0.48)" }} />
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
              "linear-gradient(90deg, rgba(106, 210, 200, 0) 0%, rgba(255, 240, 200, 0.94) 50%, rgba(244, 185, 138, 0) 100%)",
            boxShadow: "0 0 18px rgba(136, 218, 210, 0.56)",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// 彩蛋 2（竖屏版）：从「安静的好奇。」尾字实测点 (651.6, 860.3) 飘出翡翠金丝吻上黑胶落针点 (747.53, 525.77)
// ============================================================================
const V7_THREAD_MOTES = [
  { triggerT: 0.25, dx: 18, dy: -16, r: 2.5, col: "#9AEBE2" },
  { triggerT: 0.52, dx: -16, dy: -20, r: 2.8, col: "#FCE6B6" },
  { triggerT: 0.78, dx: 16, dy: 14, r: 2.3, col: "#F6BE94" },
] as const;

export const VerticalCuriosityToVinylThread: React.FC<{
  frame: number;
  launchFrame: number;
  arriveFrame: number;
  fadeEndFrame: number;
  startPt: [number, number];
  endPt: [number, number];
}> = ({ frame, launchFrame, arriveFrame, fadeEndFrame, startPt, endPt }) => {
  if (frame < launchFrame - 2 || frame > fadeEndFrame + 2) return null;

  const p1: [number, number] = [startPt[0] + 114, startPt[1] - 58];
  const p2: [number, number] = [endPt[0] + 68, (startPt[1] + endPt[1]) * 0.5 - 30];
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
        <linearGradient id="ep07v-coastal-thread-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(106, 210, 200, 0.56)" />
          <stop offset="48%" stopColor="rgba(244, 198, 142, 0.92)" />
          <stop offset="100%" stopColor="rgba(255, 248, 224, 0.98)" />
        </linearGradient>
        <radialGradient id="ep07v-coastal-thread-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 234, 0.96)" />
          <stop offset="36%" stopColor="rgba(106, 210, 200, 0.52)" />
          <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
        </radialGradient>
      </defs>

      {originEnv > 0.005 && (
        <g opacity={originEnv * 0.72}>
          <circle cx={startPt[0]} cy={startPt[1]} r={24} fill="url(#ep07v-coastal-thread-spark)" />
          <circle cx={startPt[0]} cy={startPt[1]} r={2.4} fill="#D8FAF6" />
        </g>
      )}

      {segLen > 0.002 && trailFade > 0.005 && (
        <g opacity={trailFade}>
          <path
            d={bezierD}
            fill="none"
            stroke="rgba(106, 210, 200, 0.36)"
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
            stroke="url(#ep07v-coastal-thread-grad)"
            strokeWidth={1.8}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${segLen.toFixed(5)} 2`}
            strokeDashoffset={(-tailT).toFixed(5)}
          />
        </g>
      )}

      {V7_THREAD_MOTES.map((m, idx) => {
        const mt = prog(headT, m.triggerT, m.triggerT + 0.32);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const [ox, oy] = cubicPt(startPt, p1, p2, endPt, m.triggerT);
        const mx = ox + m.dx * easeOut(mt);
        const my = oy + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.80 * trailFade;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.4} fill="rgba(136, 218, 210, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill={m.col} />
          </g>
        );
      })}

      {headOp > 0.01 && (
        <g opacity={headOp}>
          <circle cx={headX} cy={headY} r={24} fill="url(#ep07v-coastal-thread-spark)" />
          <FourPointStar x={headX} y={headY} r={8.2} fill="#FFF8E2" opacity={0.95} />
        </g>
      )}

      {kissEnv > 0.008 && (
        <g opacity={kissEnv}>
          <circle cx={endPt[0]} cy={endPt[1]} r={mix(14, 36, kissEnv)} fill="url(#ep07v-coastal-thread-spark)" />
          <circle
            cx={endPt[0]}
            cy={endPt[1]}
            r={mix(6, 24, easeOut(kissT))}
            fill="none"
            stroke="#9EEBE2"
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
// 彩蛋 3（竖屏版）：「熄灯听画」顺清晨海风拂过黑胶光晕外缘的透光真绿叶（0px 遮挡封面与歌词，伏笔片尾顶叶真猫）
// ============================================================================
const V7_LEAF_P0: [number, number] = [640, 410];
const V7_LEAF_P1: [number, number] = [820, 520];
const V7_LEAF_P2: [number, number] = [888, 790];
const V7_LEAF_P3: [number, number] = [815, 1070];

const V7_LEAF_POLLEN = [
  { trigger: 0.34, dx: -22, dy: -16, r: 2.5 },
  { trigger: 0.50, dx: 18, dy: 22, r: 2.2 },
  { trigger: 0.66, dx: -18, dy: 16, r: 2.0 },
] as const;

export const VerticalEp07LightsOutLeafEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const rawT = prog(frame, startFrame, endFrame);
  const t = mix(rawT, easeInOut(rawT), 0.34);
  const [bx, by] = cubicPt(V7_LEAF_P0, V7_LEAF_P1, V7_LEAF_P2, V7_LEAF_P3, t);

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
        {V7_LEAF_POLLEN.map((sp, idx) => {
          const spT = prog(rawT, sp.trigger, sp.trigger + 0.24);
          if (spT <= 0.002 || spT >= 0.998) return null;
          const [ox, oy] = cubicPt(V7_LEAF_P0, V7_LEAF_P1, V7_LEAF_P2, V7_LEAF_P3, sp.trigger);
          const spOp = Math.sin(spT * Math.PI) * 0.64 * fadeOut;
          const px = ox + sp.dx * easeOut(spT);
          const py = oy + sp.dy * easeOut(spT);
          return (
            <g key={idx} opacity={spOp}>
              <circle cx={px} cy={py} r={sp.r * 3.4} fill="rgba(126, 214, 206, 0.28)" />
              <circle cx={px} cy={py} r={sp.r} fill="#FFF6DC" />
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
            filter: `sepia(0.10) saturate(1.0) brightness(${bright.toFixed(3)}) hue-rotate(4deg) blur(${blurPx.toFixed(2)}px) drop-shadow(0 0 ${glowR.toFixed(1)}px rgba(106, 210, 200, ${glowOp.toFixed(2)})) drop-shadow(0 10px 18px rgba(4, 6, 12, 0.55))`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3B 竖屏破框高潮舞台（三段中文院线大字歌词顺 Final Chorus 丝滑交棒，零叠字，全员 <= 744px 安全栏）
//   S1 (breakoutFrame..listenLyricFrame): 真好奇哪天，/ 你会笑我多老派
//   S2 (listenLyricFrame..horizonFrame):  还是凑过来，/ 听我讲这时代
//   S3 (horizonFrame..closureFrame):      心里没不安，/ 只攒着满兜期待
// ============================================================================
export const VerticalEp07ClimaxStage: React.FC<{
  frame: number;
  enterFrame: number;
  listenLyricFrame: number;
  horizonFrame: number;
  exitFrame: number;
  energy: number;
  bands: number[];
}> = ({
  frame,
  enterFrame,
  listenLyricFrame,
  horizonFrame,
  exitFrame,
  energy,
  bands,
}) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 4) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 20));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 14, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const stanzas = [
    {
      id: "s1",
      start: enterFrame + 4,
      end: listenLyricFrame - 6,
      line1: "真好奇哪天，",
      line2: "你会笑我多老派",
      fontSize1: 44,
      fontSize2: 46,
      accent: "#FCE5B6",
      hasUnderline: true,
    },
    {
      id: "s2",
      start: listenLyricFrame - 2,
      end: horizonFrame - 6,
      line1: "还是凑过来，",
      line2: "听我讲这时代",
      fontSize1: 44,
      fontSize2: 46,
      accent: "#9AEAE2",
      hasUnderline: false,
    },
    {
      id: "s3",
      start: horizonFrame - 2,
      end: exitFrame - 4,
      line1: "心里没不安，",
      line2: "只攒着满兜期待",
      fontSize1: 44,
      fontSize2: 46,
      accent: "#FAD0A6",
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
      {/* 清晨海岸空气微光与微尘 */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
      >
        <defs>
          <filter id="ep07v-air-wash-soft" filterUnits="userSpaceOnUse" x="-80" y="-80" width="1240" height="2080">
            <feGaussianBlur stdDeviation="52" />
          </filter>
          <linearGradient id="ep07v-air-wash" x1="16%" y1="12%" x2="86%" y2="88%">
            <stop offset="0%" stopColor={`rgba(248, 212, 162, ${(0.18 + energy * 0.12).toFixed(3)})`} />
            <stop offset="48%" stopColor={`rgba(106, 210, 200, ${(0.10 + energy * 0.06).toFixed(3)})`} />
            <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
          </linearGradient>
        </defs>
        <polygon
          points="-20,120 520,120 960,1360 320,1360"
          fill="url(#ep07v-air-wash)"
          filter="url(#ep07v-air-wash-soft)"
        />
        {dustSeeds.map((d, i) => {
          const t = (localT + d.phase) % 1;
          const x = d.x0 + d.dx * t;
          const y = d.y0 + d.dy * t;
          const dustOp = Math.sin(t * Math.PI) * (0.32 + energy * 0.24);
          return <circle key={i} cx={x} cy={y} r={d.r} fill="#E6FAF6" opacity={dustOp} />;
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
                    backgroundColor: idx % 2 === 0 ? "#76D8CE" : "#F4B98A",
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
              color: "rgba(244, 210, 166, 0.88)",
            }}
          >
            TRACK 07 · 嗨，未来小孩
          </span>
        </div>

        <div style={{ position: "relative", width: "100%", height: 180 }}>
          {stanzas.map((st) => {
            if (frame < st.start || frame > st.end) return null;
            const sIn = easeOut(prog(frame, st.start, st.start + 15));
            const sOut = 1 - easeInOut(prog(frame, st.end - 13, st.end));
            const sOp = Math.min(sIn, sOut);
            if (sOp <= 0.004) return null;
            const l2In = easeOut(prog(frame, st.start + 12, st.start + 26));
            const ulP = st.hasUnderline ? easeOut(prog(frame, st.start + 18, st.start + 50)) : 0;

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
                    lineHeight: 1.34,
                    letterSpacing: "0.075em",
                    color: st.accent,
                    opacity: l2In,
                    transform: `translate3d(0, ${mix(10, 0, l2In).toFixed(2)}px, 0)`,
                    textShadow: "0 4px 28px rgba(5, 8, 14, 0.96), 0 0 24px rgba(106, 210, 200, 0.28)",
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
                          "linear-gradient(90deg, rgba(106, 210, 200, 0.96) 0%, rgba(244, 185, 138, 0.90) 72%, rgba(244, 185, 138, 0) 100%)",
                        boxShadow: "0 0 14px rgba(106, 210, 200, 0.52)",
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
// ACT 3C 竖屏「旧尺子 ↔ 新眼睛」晴朗海平线闭环 + 彩蛋 4：
// 呼应「等你带新眼睛，把世界打开」与「我倒没什么不安 -- 更多的，还是一份安静的好奇」：
// 双坐标「旧尺子 · OLD RULER」与「新眼睛 · NEW EYES」沿 640px 安全标尺向两侧舒展打开，
// 上方绘出晴朗海平线微光弧（顶点 y=42，距顶部标签底沿 y=22 留足 20px 净空零触字！），
// 中央亮起「隔着淡淡时差 · 安静的好奇」！
// 左上安全区 (208, 212) 轻现 TIASAILE 小猫角标，唤醒甩出 G¹ 金星轨直切第四幕莫奈光环！
// ============================================================================
export const V7_CAT_BADGE_PT: [number, number] = [208, 212];

export const VerticalEp07TidalHorizonClosure: React.FC<{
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

  const rulerW = mix(120, 600, easeOut(prog(frame, enterFrame + 4, enterFrame + 42)));
  const openP = easeInOut(prog(frame, enterFrame + 18, enterFrame + 82));
  const leftOrbX = mix(270, 122, openP);
  const rightOrbX = mix(370, 518, openP);
  const archDraw = easeOut(prog(frame, enterFrame + 22, enterFrame + 86));

  const ringT = prog(frame, enterFrame + 62, enterFrame + 112);
  const ringR = mix(8, 44, easeOut(ringT));
  const ringOp = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) * 0.74 : 0;
  const centerStarIn = easeOut(prog(frame, enterFrame + 54, enterFrame + 92));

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

      {/* 安全区居中压轴终句 + 640px 潮汐标尺（12字 44px 总宽 ~565px <= 744px） */}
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
            fontSize: 44,
            fontWeight: 400,
            letterSpacing: `${mix(0.09, 0.068, inP).toFixed(3)}em`,
            color: "rgba(252, 248, 238, 0.97)",
            textShadow: "0 4px 28px rgba(4, 6, 12, 0.96), 0 0 24px rgba(106, 210, 200, 0.30)",
            transform: `translate3d(0, ${mix(10, 0, inP).toFixed(2)}px, 0)`,
            whiteSpace: "nowrap",
          }}
        >
          等你带新眼睛，把世界打开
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
            <span style={{ fontFamily: FONT_SERIF, fontSize: 15, letterSpacing: "0.14em", color: "#9CE8E0" }}>
              旧尺子
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.16em", color: "rgba(136, 218, 210, 0.78)" }}>
              OLD RULER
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
            <span style={{ fontFamily: FONT_SERIF, fontSize: 15, letterSpacing: "0.14em", color: "#FAD4AA" }}>
              新眼睛
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.16em", color: "rgba(244, 185, 138, 0.80)" }}>
              NEW EYES
            </span>
          </div>

          <svg viewBox="0 0 640 142" width={640} height={142} style={{ overflow: "visible", display: "block" }}>
            <defs>
              <linearGradient id="ep07v-tidal-ruler" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(106, 210, 200, 0)" />
                <stop offset="22%" stopColor="rgba(106, 210, 200, 0.78)" />
                <stop offset="50%" stopColor="rgba(255, 244, 212, 0.96)" />
                <stop offset="78%" stopColor="rgba(244, 185, 138, 0.80)" />
                <stop offset="100%" stopColor="rgba(244, 185, 138, 0)" />
              </linearGradient>
              <radialGradient id="ep07v-orb-teal" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(218, 255, 250, 0.96)" />
                <stop offset="45%" stopColor="rgba(106, 210, 200, 0.52)" />
                <stop offset="100%" stopColor="rgba(106, 210, 200, 0)" />
              </radialGradient>
              <radialGradient id="ep07v-orb-coral" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255, 246, 224, 0.96)" />
                <stop offset="45%" stopColor="rgba(244, 185, 138, 0.50)" />
                <stop offset="100%" stopColor="rgba(244, 185, 138, 0)" />
              </radialGradient>
            </defs>

            {/* 晴朗海平线微光弧：顶点 y=42（距顶部标签底沿 y=22 留足 20px 净空，100% 零触字） */}
            {archDraw > 0.005 && (
              <path
                d="M 122 82 Q 320 2 518 82"
                fill="none"
                stroke="url(#ep07v-tidal-ruler)"
                strokeWidth={1.6}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - archDraw}
                opacity={0.84}
              />
            )}

            <line
              x1={320 - rulerW / 2}
              y1={82}
              x2={320 + rulerW / 2}
              y2={82}
              stroke="url(#ep07v-tidal-ruler)"
              strokeWidth={1.25}
            />

            <g>
              <circle cx={leftOrbX} cy={82} r={16} fill="url(#ep07v-orb-teal)" />
              <circle cx={leftOrbX} cy={82} r={4.0} fill="#D6FCF8" />
            </g>

            <g>
              <circle cx={rightOrbX} cy={82} r={16} fill="url(#ep07v-orb-coral)" />
              <circle cx={rightOrbX} cy={82} r={4.0} fill="#FFF2D6" />
            </g>

            {ringOp > 0.005 && (
              <circle cx={320} cy={82} r={ringR} fill="none" stroke="#BEEFE8" strokeWidth={1.4} opacity={ringOp} />
            )}
            {centerStarIn > 0.01 && (
              <g opacity={centerStarIn}>
                <circle cx={320} cy={82} r={20} fill="url(#ep07v-orb-coral)" />
                <FourPointStar x={320} y={82} r={11.5 * centerStarIn} fill="#FFF9E6" opacity={0.96} />
                <FourPointStar x={242} y={53} r={5.2 * centerStarIn} fill="#BEEFE8" opacity={0.84} />
                <FourPointStar x={398} y={53} r={5.8 * centerStarIn} fill="#FAD4AA" opacity={0.88} />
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
                color: "#FCE8C2",
                textShadow: "0 0 14px rgba(106, 210, 200, 0.44)",
              }}
            >
              隔着淡淡时差 · 安静的好奇
            </span>
          </div>
        </div>
      </div>

      {/* 左上安全区 TIASAILE 品牌角标 */}
      {badgeOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            left: V7_CAT_BADGE_PT[0] - 24,
            top: V7_CAT_BADGE_PT[1] - 24,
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
