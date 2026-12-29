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
// 共享几何常数：exp02 (1920x1080) 在 9:16 (1080x1920) 中上部无硬边羽化画幅的精确映射
// 画幅占据 y = 185 .. 1025 (height = 840)，原图等比缩放 s = 840 / 1080 = 0.77778
// 原图视觉重心 x = 1130 精准锚定竖屏中轴 x = 540（offsetX = -339），在 19.5:9 / 20:9 满屏手机下
// 完整保留更宽阔的熔琥珀敞门与暮蓝都市天际线，绝不显得放大局促！
// ============================================================================
export const V2_OIL_BOX = {
  top: 185,
  height: 840,
  scale: 840 / 1080,
  scaledW: 1920 * (840 / 1080), // 1493.33
  offsetX: Math.round(540 - 1130 * (840 / 1080)), // -339
} as const;

export function mapEp02OilPt(x: number, y: number): [number, number] {
  return [V2_OIL_BOX.offsetX + x * V2_OIL_BOX.scale, V2_OIL_BOX.top + y * V2_OIL_BOX.scale];
}

/**
 * 9:16 专属：无硬边羽化露台双温活态油画舞台（exp02）
 * - 1:1 等比锁稳播放 oil-ultrasmooth/exp02（建筑纹丝不动、暮云无缝循环缓漂、门光柔缓呼吸）
 * - 上下边缘柔和光学羽化融入 #090D16 深普鲁士亚麻暗布
 */
export const VerticalEp02OilStage: React.FC<{
  frame: number;
  startFrame?: number;
  startIndex?: number;
  overlayInsideOil?: React.ReactNode;
  topFeather?: number;
  bottomFeather?: number;
  topOverride?: number;
}> = ({
  frame,
  startFrame = 0,
  startIndex = 0,
  overlayInsideOil,
  topFeather = 155,
  bottomFeather = 195,
  topOverride,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: topOverride ?? V2_OIL_BOX.top,
        width: 1080,
        height: V2_OIL_BOX.height,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: V2_OIL_BOX.offsetX,
          top: 0,
          width: V2_OIL_BOX.scaledW,
          height: V2_OIL_BOX.height,
        }}
      >
        <FrameSequenceLayer
          dir="being-small-world-ep02/oil-ultrasmooth/exp02"
          totalFrames={234}
          sourceFps={30}
          compFps={30}
          startFrame={startFrame}
          startIndex={startIndex}
          frame={frame}
          speed={1.0}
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
// 第二境（ACT 3B 高潮 39.73 -- 51.97s）：原生 4:5 2K 厚涂印象派油画《长夜边缘 · 琥珀旷野》
// 对应歌词：「长夜的边缘，浮起一片琥珀色的光 / 把眼前的旷野，悄悄照出了模样」
// 骨稳光流：极缓电影景深推进 + 精准锁死原画天际线的熔琥珀光雾呼吸 + 原野三颗孤灯微息 + 顺风漂浮金尘
// ============================================================================
const WILDERNESS_LANTERNS = [
  { x: 696, y: 1055, r: 9, phase: 0.2 },
  { x: 1314, y: 1085, r: 10, phase: 1.5 },
  { x: 1378, y: 1207, r: 8.5, phase: 2.7 },
] as const;

export const VerticalEp02AmberWildernessStage: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  const scale = mix(1.0, 1.036, easeInOut(t));
  const shiftY = mix(8, -22, easeInOut(t));
  const horizonGlowOp = 0.16 + clamp01(energy) * 0.16;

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
          height: 1341,
          transformOrigin: "54% 40%",
          transform: `translate3d(0, ${shiftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
        }}
      >
        <Img
          src={staticFile("being-small-world-ep02/images/scene01_amber_wilderness.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1856x2304 坐标系内的天际线熔琥珀呼吸光晕与旷野三灯微息 */}
        <svg
          viewBox="0 0 1856 2304"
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
            <radialGradient id="ep02v-wild-horizon-glow" cx="62%" cy="37%" r="42%">
              <stop offset="0%" stopColor="rgba(255, 204, 118, 0.72)" />
              <stop offset="45%" stopColor="rgba(236, 150, 68, 0.28)" />
              <stop offset="100%" stopColor="rgba(236, 150, 68, 0)" />
            </radialGradient>
            <radialGradient id="ep02v-wild-lamp-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 246, 214, 0.94)" />
              <stop offset="38%" stopColor="rgba(246, 198, 118, 0.42)" />
              <stop offset="100%" stopColor="rgba(246, 198, 118, 0)" />
            </radialGradient>
          </defs>

          <ellipse
            cx={1160}
            cy={850}
            rx={820}
            ry={240}
            fill="url(#ep02v-wild-horizon-glow)"
            opacity={horizonGlowOp}
          />

          {WILDERNESS_LANTERNS.map((lp, idx) => {
            const breath = 0.56 + 0.44 * Math.sin(t * Math.PI * 2.4 + lp.phase);
            return (
              <g key={idx} opacity={breath * 0.85}>
                <circle cx={lp.x} cy={lp.y} r={lp.r * 5.8} fill="url(#ep02v-wild-lamp-glow)" />
                <circle cx={lp.x} cy={lp.y} r={lp.r * 0.95} fill="#FFF5D6" />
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
      {/* 底部宽幅丝绒融暗羽化，自然承接下方大号院线歌词 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 290,
          background:
            "linear-gradient(to top, #090D16 0%, rgba(9, 13, 22, 0.94) 32%, rgba(9, 13, 22, 0.48) 68%, rgba(9, 13, 22, 0) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
};

// ============================================================================
// 第三境（ACT 3B 穿风舒缓 -> ACT 3C 骤静闭环 51.97 -- 61.60s）：原生 4:5 2K 厚涂油画《新岸薄霜 · 远灯水岸》
// 对应歌词：「风穿过衣袖，带着未曾走过的远方 / 我的鞋尖，已经落向新岸的霜」
// 骨稳光流：极缓定格慢退 + 彼岸双灯与水面碎金倒影呼吸 + 水面轻雾缓移 + 左下薄霜石阶微光唤醒
// ============================================================================
const SHORE_LANTERNS = [
  { x: 1378, y: 893, phase: 0.4 },
  { x: 1525, y: 891, phase: 1.9 },
] as const;

export const VerticalEp02FrostShoreStage: React.FC<{
  frame: number;
  startFrame: number;
  closureFrame: number;
  endFrame: number;
  energy: number;
}> = ({ frame, startFrame, closureFrame, endFrame, energy }) => {
  const t = prog(frame, startFrame, endFrame);
  // 随旋律从舒缓步入骤静，景深轻柔收回稳立在新岸石阶前
  const scale = mix(1.032, 1.0, easeOut(t));
  const shiftY = mix(-18, 6, easeOut(t));
  const mistShiftX = mix(-28, 34, t);
  const frostWake = easeOut(prog(frame, closureFrame - 8, closureFrame + 38));
  const waterGlowOp = 0.14 + clamp01(energy) * 0.14;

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
          height: 1341,
          transformOrigin: "50% 48%",
          transform: `translate3d(0, ${shiftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
        }}
      >
        <Img
          src={staticFile("being-small-world-ep02/images/scene02_frost_new_shore.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />

        {/* 0.00px 锁死在原画 1856x2304 坐标系内的水波金影、彼岸双灯、水面晨雾与左下薄霜微光 */}
        <svg
          viewBox="0 0 1856 2304"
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
            <filter id="ep02v-shore-mist-blur" filterUnits="userSpaceOnUse" x="-120" y="700" width="2100" height="800">
              <feGaussianBlur stdDeviation="42" />
            </filter>
            <radialGradient id="ep02v-shore-water-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(252, 206, 134, 0.54)" />
              <stop offset="52%" stopColor="rgba(228, 162, 86, 0.18)" />
              <stop offset="100%" stopColor="rgba(228, 162, 86, 0)" />
            </radialGradient>
            <radialGradient id="ep02v-shore-lamp-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 246, 214, 0.94)" />
              <stop offset="35%" stopColor="rgba(248, 202, 124, 0.44)" />
              <stop offset="100%" stopColor="rgba(248, 202, 124, 0)" />
            </radialGradient>
            <radialGradient id="ep02v-shore-frost-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(222, 236, 252, 0.24)" />
              <stop offset="56%" stopColor="rgba(168, 198, 232, 0.10)" />
              <stop offset="100%" stopColor="rgba(168, 198, 232, 0)" />
            </radialGradient>
          </defs>

          {/* 水面碎金倒影柔光呼吸 */}
          <ellipse
            cx={1390}
            cy={1160}
            rx={520}
            ry={240}
            fill="url(#ep02v-shore-water-glow)"
            opacity={waterGlowOp}
          />

          {/* 低空水平薄雾极轻缓漂 */}
          <g transform={`translate(${mistShiftX.toFixed(2)}, 0)`} opacity={0.22} filter="url(#ep02v-shore-mist-blur)">
            <ellipse cx={540} cy={1020} rx={480} ry={78} fill="rgba(176, 204, 236, 0.42)" />
            <ellipse cx={1120} cy={975} rx={420} ry={58} fill="rgba(196, 216, 242, 0.30)" />
          </g>

          {/* 彼岸两盏守夜孤灯与水波金影温柔呼吸 */}
          {SHORE_LANTERNS.map((lp, idx) => {
            const b = 0.62 + 0.38 * Math.sin(t * Math.PI * 2.2 + lp.phase);
            return (
              <g key={idx} opacity={b * 0.88}>
                <circle cx={lp.x} cy={lp.y} r={54} fill="url(#ep02v-shore-lamp-halo)" />
                <circle cx={lp.x} cy={lp.y} r={8.5} fill="#FFF7DE" />
                <ellipse
                  cx={lp.x}
                  cy={lp.y + 185}
                  rx={16 + b * 7}
                  ry={140}
                  fill="url(#ep02v-shore-water-glow)"
                  opacity={0.48 * b}
                />
              </g>
            );
          })}

          {/* 唱至「新岸的霜」时，左下覆霜石阶泛起极克制的清银微光 */}
          {frostWake > 0.005 && (
            <ellipse
              cx={540}
              cy={1690}
              rx={520}
              ry={260}
              fill="url(#ep02v-shore-frost-glow)"
              opacity={frostWake * 0.86}
            />
          )}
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
          height: 290,
          background:
            "linear-gradient(to top, #090D16 0%, rgba(9, 13, 22, 0.94) 32%, rgba(9, 13, 22, 0.48) 68%, rgba(9, 13, 22, 0) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
};

// ============================================================================
// 彩蛋 1（嵌套在 exp02 1920x1080 原画同坐标系，0.00px 精准咬合！）：
// 左侧敞开玻璃门内缘泛起一次性熔琥珀暖晕呼吸，右侧暮城远处三颗孤灯依次温柔明灭一轮即止
// 暗号：「远近不同的灯，各自守着各自的秋冬」
// ============================================================================
const DISTANT_CITY_LAMPS = [
  { x: 1292, y: 556, delay: 14, dur: 46, r: 5.0, col: "#FDE7B4" },
  { x: 1446, y: 590, delay: 26, dur: 48, r: 4.4, col: "#F7D49A" },
  { x: 1602, y: 540, delay: 38, dur: 46, r: 4.8, col: "#FCEAC2" },
] as const;

export const TerraceHeatAndLampsEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const t = prog(frame, startFrame, endFrame);
  const doorBreath = Math.sin(t * Math.PI);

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
        <radialGradient id="ep02v-egg1-door-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 214, 138, 0.32)" />
          <stop offset="45%" stopColor="rgba(232, 152, 72, 0.14)" />
          <stop offset="100%" stopColor="rgba(232, 152, 72, 0)" />
        </radialGradient>
        <radialGradient id="ep02v-egg1-lamp-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 242, 206, 0.92)" />
          <stop offset="32%" stopColor="rgba(244, 198, 122, 0.42)" />
          <stop offset="100%" stopColor="rgba(244, 198, 122, 0)" />
        </radialGradient>
      </defs>

      {/* 左侧敞开玻璃门内缘一次性熔琥珀暖雾呼吸 */}
      <ellipse
        cx={740}
        cy={480}
        rx={260}
        ry={340}
        fill="url(#ep02v-egg1-door-glow)"
        opacity={doorBreath * 0.88}
      />

      {/* 右侧暮蓝都市远处三颗守夜孤灯依次亮起又归于油画颜料 */}
      {DISTANT_CITY_LAMPS.map((lamp, idx) => {
        const lt = prog(frame, startFrame + lamp.delay, startFrame + lamp.delay + lamp.dur);
        if (lt <= 0.002 || lt >= 0.998) return null;
        const env = Math.sin(lt * Math.PI);
        return (
          <g key={idx} opacity={env * 0.92}>
            <circle cx={lamp.x} cy={lamp.y} r={lamp.r * 7.2} fill="url(#ep02v-egg1-lamp-halo)" />
            <circle cx={lamp.x} cy={lamp.y} r={lamp.r * 1.15} fill={lamp.col} />
            <FourPointStar x={lamp.x} y={lamp.y} r={lamp.r * 2.8 * env} fill="#FFF7DF" opacity={0.92} />
          </g>
        );
      })}
    </svg>
  );
};

// ============================================================================
// ACT 1 竖屏双温松节油薄涂暗底（挂于 OpeningOilBrushReveal 底层）
// 左侧隐约透出熔琥珀微暖，右侧保持深普鲁士暮蓝静谧，消灭前 3.5 秒纯黑平板空旷感
// ============================================================================
const V2_UNDERWASH_MOTES = [
  { x0: 170, y0: 320, dx: 64, dy: -38, r: 2.8, warm: true, op: 0.52 },
  { x0: 295, y0: 540, dx: 76, dy: -26, r: 2.3, warm: true, op: 0.46 },
  { x0: 390, y0: 720, dx: 58, dy: -42, r: 3.0, warm: true, op: 0.50 },
  { x0: 660, y0: 360, dx: 42, dy: 24, r: 2.0, warm: false, op: 0.40 },
  { x0: 790, y0: 520, dx: 36, dy: 30, r: 2.2, warm: false, op: 0.44 },
  { x0: 860, y0: 760, dx: 34, dy: 20, r: 1.8, warm: false, op: 0.36 },
  { x0: 520, y0: 940, dx: 48, dy: -22, r: 2.0, warm: true, op: 0.36 },
] as const;

export const VerticalEp02TurpentineUnderwash: React.FC<{
  frame: number;
  brushStart?: number;
  brushEnd?: number;
}> = ({ frame, brushStart = 104, brushEnd = 204 }) => {
  if (frame >= brushEnd) return null;

  const enterP = easeOut(prog(frame, 0, 28));
  const preT = prog(frame, 0, brushEnd);
  const paintRevealFade = 1 - easeInOut(prog(frame, brushStart + 28, brushEnd - 8));
  const warmBuild = 0.78 + 0.32 * easeInOut(prog(frame, 18, brushStart));

  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          opacity: mix(0.26, 0.38, enterP),
          filter: "blur(3.4px) saturate(0.48) brightness(0.46) contrast(1.08)",
        }}
      >
        <VerticalEp02OilStage frame={frame} startFrame={0} />
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 58% at 50% 42%, rgba(11, 18, 32, 0.42) 0%, rgba(7, 11, 20, 0.74) 64%, rgba(5, 8, 15, 0.92) 100%)",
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
            <radialGradient id="ep02v-under-amber" cx="24%" cy="38%" r="42%">
              <stop offset="0%" stopColor="rgba(234, 156, 78, 0.22)" />
              <stop offset="52%" stopColor="rgba(182, 112, 62, 0.09)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <radialGradient id="ep02v-under-cobalt" cx="76%" cy="34%" r="44%">
              <stop offset="0%" stopColor="rgba(104, 140, 188, 0.16)" />
              <stop offset="58%" stopColor="rgba(64, 92, 134, 0.06)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
          </defs>

          <rect width="1080" height="1920" fill="url(#ep02v-under-amber)" opacity={warmBuild} />
          <rect width="1080" height="1920" fill="url(#ep02v-under-cobalt)" />

          {/* 远景一缕极淡 -17° 香槟星轨残影 */}
          <ellipse
            cx={600}
            cy={600}
            rx={480}
            ry={192}
            transform="rotate(-17 600 600)"
            fill="none"
            stroke="rgba(226, 198, 146, 0.14)"
            strokeWidth={1.1}
          />

          {V2_UNDERWASH_MOTES.map((m, idx) => {
            const x = m.x0 + m.dx * preT;
            const y = m.y0 + m.dy * preT;
            const pulse = 0.72 + 0.28 * Math.sin(preT * Math.PI * 1.6 + idx * 1.2);
            return (
              <g key={idx} opacity={m.op * pulse}>
                <circle
                  cx={x}
                  cy={y}
                  r={m.r * 3.4}
                  fill={m.warm ? "rgba(244, 184, 108, 0.28)" : "rgba(154, 188, 224, 0.24)"}
                />
                <circle cx={x} cy={y} r={m.r} fill={m.warm ? "#FDE6BA" : "#D6E6F6"} />
              </g>
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 1 EP.02 专属图形母题：双温场域微标线（左熔琥珀热浪 ↔ 右暮蓝孤城，随「发热」向画心点燃）
// ============================================================================
export const VerticalThermalSplitField: React.FC<{
  frame: number;
  igniteFrame?: number;
  exitFrame?: number;
}> = ({ frame, igniteFrame = 104, exitFrame = 296 }) => {
  if (frame > exitFrame + 6) return null;

  const enterOp = easeOut(prog(frame, 0, 22));
  const exitOp = 1 - easeInOut(prog(frame, exitFrame - 30, exitFrame));
  const globalOp = enterOp * exitOp;
  if (globalOp <= 0.004) return null;

  const surgeP = easeInOut(prog(frame, igniteFrame, igniteFrame + 44));
  const axisOp = (1 - surgeP * 0.72) * 0.66;
  const rippleT = prog(frame, 18, igniteFrame + 24);
  const [doorCx, doorCy] = mapEp02OilPt(770, 500);
  const doorGuideOp =
    easeOut(prog(frame, igniteFrame + 2, igniteFrame + 28)) *
    (1 - prog(frame, igniteFrame + 64, igniteFrame + 104));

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
        <linearGradient id="ep02v-thermal-axis" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(226, 157, 82, 0)" />
          <stop offset="22%" stopColor="rgba(236, 174, 98, 0.72)" />
          <stop offset="48%" stopColor="rgba(248, 224, 178, 0.84)" />
          <stop offset="76%" stopColor="rgba(126, 162, 204, 0.56)" />
          <stop offset="100%" stopColor="rgba(104, 140, 184, 0)" />
        </linearGradient>
      </defs>

      {axisOp > 0.01 && (
        <g opacity={axisOp}>
          <line x1={180} y1={995} x2={900} y2={995} stroke="url(#ep02v-thermal-axis)" strokeWidth={1.15} />
          {/* 左侧缓慢扩开的熔琥珀热浪微环 */}
          {[0, 0.45].map((phase, idx) => {
            const rt = (rippleT + phase) % 1;
            const rr = mix(12, 108, easeOut(rt));
            const ro = Math.sin(rt * Math.PI) * 0.36;
            return (
              <circle
                key={idx}
                cx={310}
                cy={995}
                r={rr}
                fill="none"
                stroke="#EAA862"
                strokeWidth={1.0}
                opacity={ro}
              />
            );
          })}
          {/* 右侧静默的暮蓝城市孤点 */}
          {[690, 765, 835].map((cx, i) => (
            <circle key={i} cx={cx} cy={995} r={2.2} fill="#9DBAE0" opacity={0.55 - i * 0.12} />
          ))}
          {/* 中央双温交界微星 */}
          <circle cx={540} cy={995} r={3.2} fill="#FBE8C2" />
        </g>
      )}

      {/* 「发热」起笔瞬间，一道柔金光标轻点敞开玻璃门门缘 */}
      {doorGuideOp > 0.008 && (
        <g opacity={doorGuideOp}>
          <circle
            cx={doorCx}
            cy={doorCy}
            r={mix(22, 6, easeOut(prog(frame, igniteFrame + 4, igniteFrame + 32)))}
            fill="none"
            stroke="#F6D49A"
            strokeWidth={1.25}
            opacity={0.76}
          />
          <circle cx={doorCx} cy={doorCy} r={3.4} fill="#FFF2D0" />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// ACT 2A 竖屏暗房「三句留白」（踩 C5 -> Eb5 -> G5 错拍显影 EP.02 三句清醒态度）
// ============================================================================
type V2QuoteBeat = {
  id: string;
  num: string;
  line1: string;
  line2?: string;
  start: number;
  end: number;
  cy: number;
  brushPath: string;
};

const V2_THREE_QUOTES: V2QuoteBeat[] = [
  {
    id: "v2q1",
    num: "EXCERPT · 01",
    line1: "不再事事亲手写代码，",
    line2: "真的不会失落吗？",
    start: 322,
    end: 368,
    cy: 750,
    brushPath: "M 190 778 Q 540 754 890 782",
  },
  {
    id: "v2q2",
    num: "EXCERPT · 02",
    line1: "我没法把这套工作方式，",
    line2: "推荐给所有人。",
    start: 358,
    end: 404,
    cy: 950,
    brushPath: "M 195 978 Q 535 954 885 982",
  },
  {
    id: "v2q3",
    num: "EXCERPT · 03",
    line1: "绝不把自己的路，",
    line2: "包装成制造恐慌的时代必选项。",
    start: 394,
    end: 444,
    cy: 1150,
    brushPath: "M 185 1178 Q 540 1154 895 1182",
  },
];

export const VerticalEp02ThreeQuotesReel: React.FC<{
  frame: number;
  startFrame?: number;
  endFrame?: number;
}> = ({ frame, startFrame = 316, endFrame = 448 }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const bgIn = easeInOut(prog(frame, startFrame, startFrame + 12));
  const labelOut = 1 - easeInOut(prog(frame, endFrame - 16, endFrame - 2));
  if (bgIn <= 0.004) return null;

  return (
    <AbsoluteFill style={{ backgroundColor: "#080A10", opacity: bgIn, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 52% at 46% 48%, rgba(176, 114, 66, 0.14) 0%, rgba(62, 84, 116, 0.10) 48%, rgba(8, 10, 16, 0.96) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* 顶部索引标（稳居视频号顶栏安全区之下 y=210） */}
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
        <div style={{ width: 28, height: 1, background: "rgba(226, 198, 148, 0.45)" }} />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 14,
            letterSpacing: "0.30em",
            color: "rgba(232, 206, 160, 0.84)",
          }}
        >
          EXCERPTS · EP.02
        </span>
        <div style={{ width: 28, height: 1, background: "rgba(226, 198, 148, 0.45)" }} />
      </div>

      {/* 三道熔琥珀 × 暮蓝短笔刷（filterUnits="userSpaceOnUse" 锁锚零漂移） */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <defs>
          <filter
            id="ep02v-q-brush-flt"
            filterUnits="userSpaceOnUse"
            x="40"
            y="600"
            width="1000"
            height="740"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.044" numOctaves="3" seed="23" result="qn" />
            <feDisplacementMap in="SourceGraphic" in2="qn" scale="28" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <linearGradient id="ep02v-q-brush-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(196, 124, 62, 0)" />
            <stop offset="18%" stopColor="rgba(216, 142, 74, 0.28)" />
            <stop offset="56%" stopColor="rgba(226, 164, 96, 0.26)" />
            <stop offset="86%" stopColor="rgba(96, 126, 168, 0.20)" />
            <stop offset="100%" stopColor="rgba(96, 126, 168, 0)" />
          </linearGradient>
        </defs>

        {V2_THREE_QUOTES.map((q) => {
          if (frame < q.start - 2 || frame > q.end + 2) return null;
          const drawP = easeOut(prog(frame, q.start, q.start + 13));
          const fadeOut = 1 - easeInOut(prog(frame, q.end - 10, q.end));
          return (
            <g key={`b-${q.id}`} opacity={fadeOut} filter="url(#ep02v-q-brush-flt)">
              <path
                d={q.brushPath}
                fill="none"
                stroke="url(#ep02v-q-brush-grad)"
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

      {/* 无框大号衬线三句（严格对称 168px 安全栏内居中、长句稳收 744px 内零孤字） */}
      {V2_THREE_QUOTES.map((q) => {
        if (frame < q.start || frame > q.end) return null;
        const inP = easeOut(prog(frame, q.start, q.start + 11));
        const outP = 1 - easeInOut(prog(frame, q.end - 9, q.end));
        const op = Math.min(inP, outP);
        if (op <= 0.004) return null;
        const shiftY = mix(16, 0, inP) - mix(0, 10, 1 - outP);
        const tracking = mix(0.10, 0.07, inP);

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
                color: "rgba(232, 184, 122, 0.78)",
              }}
            >
              {q.num}
            </span>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: 40,
                fontWeight: 400,
                lineHeight: 1.46,
                letterSpacing: `${tracking.toFixed(3)}em`,
                color: "rgba(250, 245, 236, 0.96)",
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
// ACT 2B-入口 · 竖屏方案 A「暗房推门 · 暖光门缝展开」（扣题「当一扇门已经在我眼前打开」）
// ============================================================================
const V2_DOOR_DUST = [
  { side: -1, y0: 460, dx: 180, dy: -24, r: 2.4, delay: 0.04, op: 0.62 },
  { side: -1, y0: 760, dx: 230, dy: 18, r: 2.9, delay: 0.00, op: 0.72 },
  { side: -1, y0: 1120, dx: 205, dy: 30, r: 2.0, delay: 0.08, op: 0.54 },
  { side: 1, y0: 540, dx: 210, dy: -16, r: 2.3, delay: 0.02, op: 0.58 },
  { side: 1, y0: 910, dx: 250, dy: 14, r: 3.0, delay: 0.05, op: 0.70 },
  { side: 1, y0: 1280, dx: 190, dy: 26, r: 2.1, delay: 0.10, op: 0.52 },
  { side: -1, y0: 1420, dx: 165, dy: 18, r: 1.7, delay: 0.12, op: 0.44 },
] as const;

export const VerticalEp02PodcastDoorway: React.FC<{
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

  const slitDrawIn = easeOut(prog(frame, startFrame + 12, voiceStartFrame - 4));
  const slitHeight = mix(0, 1120, slitDrawIn);
  const slitUnite = easeInOut(prog(frame, revealStartFrame - 8, revealStartFrame + 1));
  const slitPreOpenOp =
    stageIn * slitDrawIn * (1 - easeOut(prog(frame, revealStartFrame + 1, revealStartFrame + 6)));

  const welcomeIn = easeOut(prog(frame, voiceStartFrame - 4, voiceStartFrame + 15));
  const welcomeOut = 1 - easeInOut(prog(frame, revealStartFrame - 10, revealStartFrame));
  const welcomeOp = Math.min(welcomeIn, welcomeOut);

  const urlOp =
    easeOut(prog(frame, voiceStartFrame + 5, voiceStartFrame + 22)) *
    (1 - easeInOut(prog(frame, revealStartFrame - 10, revealStartFrame)));

  const rimGlowEnv =
    openT > 0.002 && openT < 0.998 ? Math.sin(Math.pow(openT, 0.82) * Math.PI) : 0;
  const sunWashOp = openT > 0.02 && openT < 0.98 ? Math.sin(openT * Math.PI) * 0.22 : 0;

  const headerSweepW = Math.min(744, halfGap * 1.55);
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
              "radial-gradient(ellipse 84% 52% at 48% 48%, rgba(176, 114, 66, 0.14) 0%, rgba(56, 78, 110, 0.09) 48%, rgba(8, 10, 16, 0) 100%)",
          }}
        />
      )}

      {(slitPreOpenOp > 0.004 || rimGlowEnv > 0.004) && (
        <svg
          viewBox="0 0 1080 1920"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
        >
          <defs>
            <clipPath id="ep02v-door-aperture-clip">
              <rect
                x={Math.max(0, leftEdge)}
                y={0}
                width={Math.max(0, Math.min(1080, rightEdge) - Math.max(0, leftEdge))}
                height={1920}
              />
            </clipPath>
            <filter
              id="ep02v-door-sunwash-blur"
              filterUnits="userSpaceOnUse"
              x="-140"
              y="-140"
              width="1360"
              height="2200"
            >
              <feGaussianBlur stdDeviation="52" />
            </filter>
            <linearGradient id="ep02v-slit-v-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(244, 198, 128, 0)" />
              <stop offset="16%" stopColor="rgba(246, 204, 138, 0.72)" />
              <stop offset="36%" stopColor={`rgba(246, 204, 138, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="50%" stopColor={`rgba(255, 238, 196, ${mix(0.04, 0.94, slitUnite).toFixed(2)})`} />
              <stop offset="64%" stopColor={`rgba(246, 204, 138, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="84%" stopColor="rgba(246, 204, 138, 0.72)" />
              <stop offset="100%" stopColor="rgba(244, 198, 128, 0)" />
            </linearGradient>
            <linearGradient id="ep02v-rim-hairline-v" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(248, 206, 138, 0)" />
              <stop offset="14%" stopColor="rgba(250, 214, 154, 0.44)" />
              <stop offset="50%" stopColor="rgba(255, 236, 192, 0.56)" />
              <stop offset="86%" stopColor="rgba(250, 214, 154, 0.44)" />
              <stop offset="100%" stopColor="rgba(248, 206, 138, 0)" />
            </linearGradient>
            <radialGradient id="ep02v-slit-mist" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(240, 186, 112, 0.24)" />
              <stop offset="48%" stopColor="rgba(208, 142, 78, 0.10)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <linearGradient id="ep02v-rim-left-soft" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(232, 168, 88, 0)" />
              <stop offset="42%" stopColor="rgba(240, 184, 108, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 222, 166, 0.24)" />
              <stop offset="78%" stopColor="rgba(236, 186, 114, 0.08)" />
              <stop offset="100%" stopColor="rgba(104, 144, 188, 0)" />
            </linearGradient>
            <linearGradient id="ep02v-rim-right-soft" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(232, 168, 88, 0)" />
              <stop offset="42%" stopColor="rgba(240, 184, 108, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 222, 166, 0.24)" />
              <stop offset="78%" stopColor="rgba(236, 186, 114, 0.08)" />
              <stop offset="100%" stopColor="rgba(104, 144, 188, 0)" />
            </linearGradient>
            <linearGradient id="ep02v-door-sunwash" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="rgba(252, 218, 156, 0.28)" />
              <stop offset="46%" stopColor="rgba(232, 174, 102, 0.14)" />
              <stop offset="100%" stopColor="rgba(96, 134, 178, 0)" />
            </linearGradient>
          </defs>

          {slitPreOpenOp > 0.004 && (
            <g opacity={slitPreOpenOp}>
              <ellipse
                cx={540}
                cy={920}
                rx={mix(105, 180, slitUnite)}
                ry={mix(460, 740, slitUnite)}
                fill="url(#ep02v-slit-mist)"
                opacity={0.78 + slitUnite * 0.32}
              />
              <rect
                x={540 - mix(12, 22, slitUnite)}
                y={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                width={mix(24, 44, slitUnite)}
                height={mix(slitHeight, 1520, slitUnite)}
                fill="url(#ep02v-slit-v-grad)"
                opacity={0.28 + slitUnite * 0.26}
                style={{ filter: "blur(10px)" }}
              />
              <line
                x1={540}
                y1={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                x2={540}
                y2={920 + mix(slitHeight * 0.5, 760, slitUnite)}
                stroke="url(#ep02v-slit-v-grad)"
                strokeWidth={mix(1.4, 2.1, slitUnite)}
              />
            </g>
          )}

          {rimGlowEnv > 0.004 && (
            <g>
              {sunWashOp > 0.004 && (
                <g clipPath="url(#ep02v-door-aperture-clip)" opacity={sunWashOp}>
                  <polygon
                    points="60,-80 720,-80 1020,2000 220,2000"
                    fill="url(#ep02v-door-sunwash)"
                    filter="url(#ep02v-door-sunwash-blur)"
                  />
                </g>
              )}

              {leftEdge > -180 && (
                <g opacity={rimGlowEnv}>
                  <rect x={leftEdge - 115} y={0} width={200} height={1920} fill="url(#ep02v-rim-left-soft)" />
                  <line x1={leftEdge} y1={110} x2={leftEdge} y2={1790} stroke="url(#ep02v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}
              {rightEdge < 1260 && (
                <g opacity={rimGlowEnv}>
                  <rect x={rightEdge - 85} y={0} width={200} height={1920} fill="url(#ep02v-rim-right-soft)" />
                  <line x1={rightEdge} y1={110} x2={rightEdge} y2={1790} stroke="url(#ep02v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}

              <g clipPath="url(#ep02v-door-aperture-clip)">
                {V2_DOOR_DUST.map((d, idx) => {
                  const dt = prog(openT, d.delay, Math.min(1, d.delay + 0.80));
                  if (dt <= 0.002 || dt >= 0.998) return null;
                  const px = 540 + d.side * (28 + (halfGap * 0.62 + d.dx * 0.25) * easeOut(dt));
                  const py = d.y0 + d.dy * easeOut(dt);
                  const dop = Math.sin(dt * Math.PI) * d.op * 0.82;
                  return (
                    <g key={idx} opacity={dop}>
                      <circle cx={px} cy={py} r={d.r * 3.4} fill="rgba(248, 206, 138, 0.24)" />
                      <circle cx={px} cy={py} r={d.r * 0.85} fill="#FFF4D8" />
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
              color: "rgba(232, 200, 148, 0.80)",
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
              textShadow: "0 8px 34px rgba(4, 6, 12, 0.98), 0 0 26px rgba(238, 196, 124, 0.22)",
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ fontFamily: FONT_KAI, fontSize: 42, fontWeight: 400, letterSpacing: "0.14em", color: "rgba(250, 244, 232, 0.98)" }}>
              欢迎收听
            </span>
            <span
              style={{
                fontFamily: FONT_EDITORIAL_ITALIC,
                fontStyle: "italic",
                fontSize: 48,
                letterSpacing: "0.05em",
                color: "#F3CC86",
                textShadow: "0 0 26px rgba(242, 196, 114, 0.44), 0 8px 34px rgba(4, 6, 12, 0.98)",
              }}
            >
              Being
            </span>
            <span style={{ fontFamily: FONT_KAI, fontSize: 42, fontWeight: 400, letterSpacing: "0.14em", color: "rgba(250, 244, 232, 0.98)" }}>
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
                      backgroundColor: idx === 2 ? "#F8DCA0" : "rgba(234, 200, 142, 0.84)",
                      transform: `scaleY(${scaleY.toFixed(3)})`,
                    }}
                  />
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: 0.80 }}>
              <div style={{ width: 28, height: 1, background: "rgba(226, 194, 138, 0.48)" }} />
              <span style={{ fontFamily: FONT_MONO, fontSize: 14, letterSpacing: "0.26em", color: "rgba(234, 208, 160, 0.88)" }}>
                podcast.being.net.ai · EP.02
              </span>
              <div style={{ width: 28, height: 1, background: "rgba(226, 194, 138, 0.48)" }} />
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
              "linear-gradient(90deg, rgba(246, 214, 148, 0) 0%, rgba(252, 232, 184, 0.94) 50%, rgba(246, 214, 148, 0) 100%)",
            boxShadow: "0 0 18px rgba(244, 206, 138, 0.58)",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// 彩蛋 2（竖屏版）：从「走进去看看。」尾端飘出熔琥珀金丝吻上顶部黑胶落针点
// ============================================================================
const V2_THREAD_MOTES = [
  { triggerT: 0.26, dx: 18, dy: -16, r: 2.4 },
  { triggerT: 0.54, dx: -16, dy: -20, r: 2.8 },
  { triggerT: 0.78, dx: 16, dy: 12, r: 2.2 },
] as const;

export const VerticalDoorToVinylThread: React.FC<{
  frame: number;
  launchFrame: number;
  arriveFrame: number;
  fadeEndFrame: number;
  startPt: [number, number];
  endPt: [number, number];
}> = ({ frame, launchFrame, arriveFrame, fadeEndFrame, startPt, endPt }) => {
  if (frame < launchFrame - 2 || frame > fadeEndFrame + 2) return null;

  const p1: [number, number] = [Math.min(905, startPt[0] + 22), startPt[1] - 58];
  const p2: [number, number] = [endPt[0] + 95, endPt[1] + 24];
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
        <linearGradient id="ep02v-gold-thread-grad" x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="rgba(226, 157, 82, 0.36)" />
          <stop offset="48%" stopColor="rgba(246, 206, 134, 0.90)" />
          <stop offset="100%" stopColor="rgba(255, 246, 218, 0.98)" />
        </linearGradient>
        <radialGradient id="ep02v-gold-thread-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 232, 0.96)" />
          <stop offset="36%" stopColor="rgba(244, 198, 124, 0.52)" />
          <stop offset="100%" stopColor="rgba(244, 198, 124, 0)" />
        </radialGradient>
      </defs>

      {originEnv > 0.005 && (
        <g opacity={originEnv * 0.72}>
          <circle cx={startPt[0]} cy={startPt[1]} r={24} fill="url(#ep02v-gold-thread-spark)" />
          <circle cx={startPt[0]} cy={startPt[1]} r={2.4} fill="#FFF3D2" />
        </g>
      )}

      {segLen > 0.002 && trailFade > 0.005 && (
        <g opacity={trailFade}>
          <path
            d={bezierD}
            fill="none"
            stroke="rgba(238, 182, 108, 0.36)"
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
            stroke="url(#ep02v-gold-thread-grad)"
            strokeWidth={1.8}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${segLen.toFixed(5)} 2`}
            strokeDashoffset={(-tailT).toFixed(5)}
          />
        </g>
      )}

      {V2_THREAD_MOTES.map((m, idx) => {
        const mt = prog(headT, m.triggerT, m.triggerT + 0.32);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const [ox, oy] = cubicPt(startPt, p1, p2, endPt, m.triggerT);
        const mx = ox + m.dx * easeOut(mt);
        const my = oy + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.78 * trailFade;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.4} fill="rgba(248, 212, 146, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill="#FFF4D4" />
          </g>
        );
      })}

      {headOp > 0.01 && (
        <g opacity={headOp}>
          <circle cx={headX} cy={headY} r={24} fill="url(#ep02v-gold-thread-spark)" />
          <FourPointStar x={headX} y={headY} r={8.2} fill="#FFF7DE" opacity={0.95} />
        </g>
      )}

      {kissEnv > 0.008 && (
        <g opacity={kissEnv}>
          <circle cx={endPt[0]} cy={endPt[1]} r={mix(14, 36, kissEnv)} fill="url(#ep02v-gold-thread-spark)" />
          <circle
            cx={endPt[0]}
            cy={endPt[1]}
            r={mix(6, 24, easeOut(kissT))}
            fill="none"
            stroke="#FCEAC0"
            strokeWidth={1.25}
            opacity={kissEnv * 0.75}
          />
          <FourPointStar x={endPt[0]} y={endPt[1]} r={11 * kissEnv} fill="#FFF7DE" opacity={0.96} />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// 彩蛋 3（竖屏版）：「熄灯听画」随「新风已悄悄拂过眼前」拂过黑胶光晕外缘的暮风真绿叶
// 540x960@2x 实测熄灯油画 x=254..707, y=558..1011，黑胶右沿 x=877，歌词 y~1150；全轨收束在安全区内！
// ============================================================================
const V2_LEAF_P0: [number, number] = [640, 410];
const V2_LEAF_P1: [number, number] = [820, 520];
const V2_LEAF_P2: [number, number] = [888, 790];
const V2_LEAF_P3: [number, number] = [815, 1070];

const V2_LEAF_POLLEN = [
  { trigger: 0.34, dx: -22, dy: -16, r: 2.5 },
  { trigger: 0.50, dx: 18, dy: 22, r: 2.2 },
  { trigger: 0.66, dx: -18, dy: 16, r: 2.0 },
] as const;

export const VerticalEp02LightsOutLeafEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const rawT = prog(frame, startFrame, endFrame);
  const t = mix(rawT, easeInOut(rawT), 0.34);
  const [bx, by] = cubicPt(V2_LEAF_P0, V2_LEAF_P1, V2_LEAF_P2, V2_LEAF_P3, t);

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
  const opacity = Math.min(fadeIn, fadeOut) * 0.84;
  if (opacity <= 0.004) return null;

  const blurPx = mix(1.6, 0.5, haloBell);
  const bright = mix(0.74, 1.0, haloBell);
  const glowR = mix(6, 18, haloBell);
  const glowOp = 0.22 + haloBell * 0.34;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
      >
        {V2_LEAF_POLLEN.map((sp, idx) => {
          const spT = prog(rawT, sp.trigger, sp.trigger + 0.24);
          if (spT <= 0.002 || spT >= 0.998) return null;
          const [ox, oy] = cubicPt(V2_LEAF_P0, V2_LEAF_P1, V2_LEAF_P2, V2_LEAF_P3, sp.trigger);
          const spOp = Math.sin(spT * Math.PI) * 0.64 * fadeOut;
          const px = ox + sp.dx * easeOut(spT);
          const py = oy + sp.dy * easeOut(spT);
          return (
            <g key={idx} opacity={spOp}>
              <circle cx={px} cy={py} r={sp.r * 3.4} fill="rgba(246, 206, 138, 0.28)" />
              <circle cx={px} cy={py} r={sp.r} fill="#FFF4D4" />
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
            filter: `sepia(0.20) saturate(0.86) brightness(${bright.toFixed(3)}) hue-rotate(-4deg) blur(${blurPx.toFixed(2)}px) drop-shadow(0 0 ${glowR.toFixed(1)}px rgba(238, 190, 118, ${glowOp.toFixed(2)})) drop-shadow(0 10px 18px rgba(4, 6, 12, 0.55))`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3B 竖屏破框高潮舞台（中上部露台流光活画 + 下方深曜暗部院线双行歌词与实时频谱）
// ============================================================================
export const VerticalEp02ClimaxStage: React.FC<{
  frame: number;
  enterFrame: number;
  exitFrame: number;
  underlineStartFrame: number;
  windEaseFrame: number;
  energy: number;
  bands: number[];
}> = ({ frame, enterFrame, exitFrame, underlineStartFrame, windEaseFrame, energy, bands }) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 4) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 24));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 22, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  // 第一乐句（长夜的边缘 / 把眼前的旷野）与自然舒缓过渡句（风穿过衣袖）先后温柔交棒，零叠字
  const stanza1Out = 1 - easeInOut(prog(frame, windEaseFrame - 24, windEaseFrame - 8));
  const line1In = easeOut(prog(frame, enterFrame + 4, enterFrame + 24));
  const line2In = easeOut(prog(frame, underlineStartFrame - 8, underlineStartFrame + 14));
  const underlineP = easeOut(prog(frame, underlineStartFrame + 4, underlineStartFrame + 38));

  const stanza2In = easeOut(prog(frame, windEaseFrame - 4, windEaseFrame + 18));
  const stanza2Op = stanza2In * outP;
  const stanza2LineP = easeOut(prog(frame, windEaseFrame + 10, windEaseFrame + 44));

  const dustSeeds = [
    { x0: 140, y0: 290, dx: 96, dy: 82, r: 2.4, phase: 0.1 },
    { x0: 270, y0: 410, dx: 88, dy: 76, r: 2.0, phase: 0.35 },
    { x0: 380, y0: 540, dx: 112, dy: 84, r: 2.8, phase: 0.6 },
    { x0: 220, y0: 670, dx: 82, dy: 68, r: 1.8, phase: 0.8 },
    { x0: 480, y0: 420, dx: 92, dy: 78, r: 2.2, phase: 0.22 },
    { x0: 340, y0: 790, dx: 84, dy: 66, r: 2.0, phase: 0.48 },
  ];
  const localT = prog(frame, enterFrame, exitFrame);

  return (
    <AbsoluteFill style={{ opacity: op, pointerEvents: "none" }}>
      {/* 顺左敞开玻璃门漫溢而出的熔琥珀热浪体积光幕与金色微尘 */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
      >
        <defs>
          <filter id="ep02v-heat-wash-soft" filterUnits="userSpaceOnUse" x="-80" y="-80" width="1240" height="2080">
            <feGaussianBlur stdDeviation="52" />
          </filter>
          <linearGradient id="ep02v-heat-wash" x1="0%" y1="15%" x2="88%" y2="85%">
            <stop offset="0%" stopColor={`rgba(255, 206, 132, ${(0.22 + energy * 0.14).toFixed(3)})`} />
            <stop offset="48%" stopColor={`rgba(226, 157, 82, ${(0.11 + energy * 0.08).toFixed(3)})`} />
            <stop offset="100%" stopColor="rgba(89, 108, 137, 0)" />
          </linearGradient>
        </defs>
        <polygon
          points="-20,160 440,160 880,1360 120,1360"
          fill="url(#ep02v-heat-wash)"
          filter="url(#ep02v-heat-wash-soft)"
        />
        {dustSeeds.map((d, i) => {
          const t = (localT + d.phase) % 1;
          const x = d.x0 + d.dx * t;
          const y = d.y0 + d.dy * t;
          const dustOp = Math.sin(t * Math.PI) * (0.34 + energy * 0.26);
          return <circle key={i} cx={x} cy={y} r={d.r} fill="#FCE6B8" opacity={dustOp} />;
        })}
      </svg>

      {/* 下方安全区（严格对齐双侧 168px 安全栏 x = 168..912）无框院线歌词 + 5 频带细金声波 */}
      <div
        style={{
          position: "absolute",
          left: 168,
          right: 168,
          top: 1215,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: line1In * 0.90 }}>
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
                    backgroundColor: idx % 2 === 0 ? "#E6A860" : "#F5E2BC",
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
              color: "rgba(232, 200, 146, 0.86)",
            }}
          >
            TRACK 02 · 静默热浪
          </span>
        </div>

        {/* 乐句一：直呼画境的琥珀之光（15 字长句稳收 744px 安全栏内，绝不贴右缘） */}
        {stanza1Out > 0.004 && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 20, opacity: stanza1Out }}>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: 38,
                fontWeight: 400,
                lineHeight: 1.38,
                letterSpacing: "0.045em",
                color: "rgba(252, 247, 238, 0.97)",
                opacity: line1In,
                transform: `translate3d(0, ${mix(14, 0, line1In).toFixed(2)}px, 0)`,
                textShadow: "0 4px 28px rgba(5, 8, 14, 0.95)",
                whiteSpace: "nowrap",
              }}
            >
              长夜的边缘，浮起一片琥珀色的光
            </div>

            <div
              style={{
                position: "relative",
                display: "inline-block",
                fontFamily: FONT_SERIF,
                fontSize: 40,
                fontWeight: 500,
                lineHeight: 1.36,
                letterSpacing: "0.05em",
                color: "#FBE6BE",
                opacity: line2In,
                transform: `translate3d(0, ${mix(12, 0, line2In).toFixed(2)}px, 0)`,
                textShadow: "0 4px 28px rgba(5, 8, 14, 0.95), 0 0 24px rgba(226, 157, 82, 0.28)",
                whiteSpace: "nowrap",
              }}
            >
              把眼前的旷野，悄悄照出了模样
              {underlineP > 0.005 && (
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    bottom: -10,
                    width: `${(underlineP * 100).toFixed(2)}%`,
                    height: 2.4,
                    background:
                      "linear-gradient(90deg, rgba(226, 157, 82, 0.96) 0%, rgba(250, 222, 166, 0.96) 72%, rgba(126, 162, 204, 0) 100%)",
                    boxShadow: "0 0 14px rgba(240, 186, 114, 0.58)",
                  }}
                />
              )}
            </div>
          </div>
        )}

        {/* 乐句二：一刀不剪自然舒缓过渡至骤静尾声 */}
        {stanza2Op > 0.004 && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              gap: 16,
              opacity: stanza2Op,
              transform: `translate3d(0, ${mix(12, 0, stanza2In).toFixed(2)}px, 0)`,
            }}
          >
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: 39,
                fontWeight: 400,
                lineHeight: 1.44,
                letterSpacing: "0.045em",
                color: "rgba(250, 244, 232, 0.96)",
                textShadow: "0 4px 28px rgba(5, 8, 14, 0.95)",
                whiteSpace: "nowrap",
              }}
            >
              风穿过衣袖，带着未曾走过的远方
            </div>
            <div
              style={{
                width: `${(stanza2LineP * 210).toFixed(1)}px`,
                height: 1.6,
                background:
                  "linear-gradient(90deg, rgba(232, 184, 118, 0.82) 0%, rgba(132, 166, 204, 0.45) 70%, rgba(132, 166, 204, 0) 100%)",
              }}
            />
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3C 竖屏归静闭环 + 彩蛋 4（双温标尺两侧「兴奋 / 孤独」柔焦退隐，唯留中央孤灯「此刻 · 静默热浪」）
// 左上安全区 (208, 212) 轻现 TIASAILE 小猫角标（左沿 184px，20:9 满屏零贴边），唤醒甩出 G¹ 金星轨直切第四幕莫奈光环！
// ============================================================================
export const V2_CAT_BADGE_PT: [number, number] = [208, 212];

const V2_THERMAL_POLES: Array<{
  id: string;
  label: string;
  x: number;
  inOffset: number;
  outOffset: number;
  driftDir: number;
  color: string;
  peakOp: number;
}> = [
  { id: "pole-heat-en", label: "EXCITEMENT", x: 86, inOffset: 16, outOffset: 54, driftDir: -1, color: "rgba(236, 178, 108, 0.95)", peakOp: 0.66 },
  { id: "pole-heat-cn", label: "兴奋", x: 204, inOffset: 10, outOffset: 62, driftDir: -1, color: "rgba(248, 212, 152, 0.96)", peakOp: 0.78 },
  { id: "pole-cold-cn", label: "孤独", x: 436, inOffset: 10, outOffset: 62, driftDir: 1, color: "rgba(176, 202, 232, 0.96)", peakOp: 0.78 },
  { id: "pole-cold-en", label: "SOLITUDE", x: 554, inOffset: 16, outOffset: 54, driftDir: 1, color: "rgba(146, 178, 216, 0.94)", peakOp: 0.64 },
];

export const VerticalEp02ThermalClosure: React.FC<{
  frame: number;
  enterFrame: number;
  exitFrame: number;
  badgeAppearFrame: number;
}> = ({ frame, enterFrame, exitFrame, badgeAppearFrame }) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 6) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 24));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 22, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const ringT = prog(frame, enterFrame + 10, enterFrame + 52);
  const ringR = mix(7, 44, easeOut(ringT));
  const ringOp = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) * 0.72 : 0;

  const rulerW = mix(0, 580, easeOut(prog(frame, enterFrame + 4, enterFrame + 36)));
  const polesRecede = easeInOut(prog(frame, enterFrame + 56, enterFrame + 104));
  const outerLineOp = mix(1.0, 0.28, polesRecede);
  const centerGlowR = mix(10, 17, polesRecede);
  const centerGlowOp = mix(0.24, 0.40, polesRecede);

  const badgeOp =
    easeOut(prog(frame, badgeAppearFrame, badgeAppearFrame + 16)) *
    (1 - easeInOut(prog(frame, exitFrame - 10, exitFrame + 2)));

  return (
    <AbsoluteFill style={{ opacity: op, pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(to top, rgba(6, 9, 15, 0.95) 0%, rgba(6, 9, 15, 0.78) 34%, rgba(6, 9, 15, 0.14) 58%, rgba(6, 9, 15, 0.36) 100%)",
        }}
      />

      {/* 安全区居中归静主句 + 双温标尺收束至中央孤灯（严格收进双侧 168px 安全栏） */}
      <div
        style={{
          position: "absolute",
          left: 168,
          right: 168,
          top: 1225,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 30,
        }}
      >
        <div
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 42,
            fontWeight: 400,
            letterSpacing: `${mix(0.11, 0.08, inP).toFixed(3)}em`,
            color: "rgba(252, 247, 236, 0.97)",
            textShadow: "0 4px 28px rgba(4, 6, 12, 0.96), 0 0 22px rgba(242, 198, 134, 0.28)",
            transform: `translate3d(0, ${mix(10, 0, inP).toFixed(2)}px, 0)`,
            whiteSpace: "nowrap",
          }}
        >
          我的鞋尖，已经落向新岸的霜
        </div>

        <div style={{ position: "relative", width: 640, height: 102 }}>
          {V2_THERMAL_POLES.map((mk) => {
            const mIn = easeOut(prog(frame, enterFrame + mk.inOffset, enterFrame + mk.inOffset + 18));
            const mOut = 1 - easeInOut(prog(frame, enterFrame + mk.outOffset, enterFrame + mk.outOffset + 34));
            const mOp = Math.min(mIn, mOut) * mk.peakOp;
            if (mOp <= 0.004) return null;
            const fadeT = 1 - mOut;
            const blurPx = mix(0.6, 3.2, fadeT);
            const driftX = mk.driftDir * mix(0, 7, fadeT);
            const isEn = /^[A-Z]/.test(mk.label);
            return (
              <span
                key={mk.id}
                style={{
                  position: "absolute",
                  left: mk.x,
                  top: isEn ? 6 : 2,
                  transform: `translate3d(calc(-50% + ${driftX.toFixed(2)}px), 0, 0)`,
                  fontFamily: isEn ? FONT_MONO : FONT_SERIF,
                  fontSize: isEn ? 12 : 15,
                  letterSpacing: isEn ? "0.20em" : "0.22em",
                  color: mk.color,
                  textShadow: "0 2px 10px rgba(4, 6, 12, 0.94)",
                  opacity: mOp,
                  filter: `blur(${blurPx.toFixed(2)}px)`,
                  whiteSpace: "nowrap",
                }}
              >
                {mk.label}
              </span>
            );
          })}

          <svg viewBox="0 0 640 102" width={640} height={102} style={{ overflow: "visible", display: "block" }}>
            <defs>
              <linearGradient id="ep02v-thermal-still-ruler" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(226, 157, 82, 0)" />
                <stop offset="22%" stopColor={`rgba(234, 174, 100, ${(0.60 * outerLineOp).toFixed(3)})`} />
                <stop offset="50%" stopColor="rgba(252, 232, 186, 0.96)" />
                <stop offset="78%" stopColor={`rgba(136, 172, 214, ${(0.56 * outerLineOp).toFixed(3)})`} />
                <stop offset="100%" stopColor="rgba(104, 140, 184, 0)" />
              </linearGradient>
            </defs>
            <line
              x1={320 - rulerW / 2}
              y1={46}
              x2={320 + rulerW / 2}
              y2={46}
              stroke="url(#ep02v-thermal-still-ruler)"
              strokeWidth={1.2}
            />
            {[-7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const x = 320 + i * 36;
              if (Math.abs(i * 36) > rulerW / 2) return null;
              const isMajor = Math.abs(i) % 3 === 0;
              const edge = 1 - Math.abs(i) / 8.5;
              const distFade = Math.abs(i) >= 2 ? mix(1, 0.22, polesRecede) : mix(1, 0.52, polesRecede);
              const strokeCol = i < 0 ? "#EBB672" : "#9DBCE0";
              return (
                <line
                  key={i}
                  x1={x}
                  y1={isMajor ? 37 : 41}
                  x2={x}
                  y2={isMajor ? 55 : 51}
                  stroke={strokeCol}
                  strokeWidth={isMajor ? 1.2 : 0.85}
                  opacity={edge * 0.68 * distFade}
                />
              );
            })}
            {ringOp > 0.005 && (
              <circle cx={320} cy={46} r={ringR} fill="none" stroke="#FAE4B4" strokeWidth={1.35} opacity={ringOp} />
            )}
            <circle cx={320} cy={46} r={centerGlowR} fill={`rgba(246, 204, 134, ${centerGlowOp.toFixed(3)})`} />
            <circle cx={320} cy={46} r={4.6} fill="#FCEAC2" />
            <FourPointStar x={320} y={46} r={mix(9, 11.5, polesRecede) * inP} fill="#FFF4D6" opacity={0.96} />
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
              opacity: mix(0.78, 0.98, polesRecede),
            }}
          >
            <span
              style={{
                fontFamily: FONT_SERIF,
                fontSize: 17,
                letterSpacing: "0.24em",
                color: "#FCEAC2",
                textShadow: "0 0 14px rgba(246, 202, 132, 0.48)",
              }}
            >
              此刻
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 13,
                letterSpacing: "0.26em",
                color: "rgba(232, 204, 154, 0.84)",
              }}
            >
              · SILENT HEATWAVE
            </span>
          </div>
        </div>
      </div>

      {/* 左上安全区 TIASAILE 品牌角标 */}
      {badgeOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            left: V2_CAT_BADGE_PT[0] - 24,
            top: V2_CAT_BADGE_PT[1] - 24,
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
