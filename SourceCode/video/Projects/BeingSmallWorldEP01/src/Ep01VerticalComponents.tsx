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
// 共享几何常数：exp01 (1920x1080) 在 9:16 (1080x1920) 中上部无硬边羽化画幅的精确映射
// 画幅占据 y = 185 .. 1025 (height = 840)，原图等比缩放 s = 840 / 1080 = 0.77778
// 原图视觉重心 x = 1045（摊开书页与小木盒中心）精准锚定在竖屏中轴 x = 540，
// 在 19.5:9 / 20:9 满屏手机下完整呈现更宽阔的左上斜阳、摊开纸页、小木盒与实木书桌，绝不显得放大局促！
// ============================================================================
export const V_OIL_BOX = {
  top: 185,
  height: 840,
  scale: 840 / 1080,
  scaledW: 1920 * (840 / 1080), // 1493.33
  offsetX: Math.round(540 - 1045 * (840 / 1080)), // -273
} as const;

/** 将原图 1920x1080 像素点等比映射到 1080x1920 竖屏中的精确屏幕坐标 */
export function mapOilPt(x: number, y: number): [number, number] {
  return [V_OIL_BOX.offsetX + x * V_OIL_BOX.scale, V_OIL_BOX.top + y * V_OIL_BOX.scale];
}

/**
 * 9:16 专属：无硬边羽化琥珀书桌活态油画舞台
 * - 内部 1:1 等比锁稳播放 oil-ultrasmooth/exp01（零裁切失真、零沸腾、骨稳光流）
 * - 上下边缘柔和光学羽化融入 #090D16 深普鲁士亚麻暗布，彻底消除横幅黑边硬框感
 */
export const VerticalFeatheredOilStage: React.FC<{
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
        top: topOverride ?? V_OIL_BOX.top,
        width: 1080,
        height: V_OIL_BOX.height,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: V_OIL_BOX.offsetX,
          top: 0,
          width: V_OIL_BOX.scaledW,
          height: V_OIL_BOX.height,
        }}
      >
        <FrameSequenceLayer
          dir="being-small-world-ep01/oil-ultrasmooth/exp01"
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

      {/* 顶部柔和融暗羽化，无缝衔接深普鲁士亚麻暗底 */}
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
      {/* 底部宽幅丝绒融暗羽化，自然承接下方无框书封主标题与院线歌词 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: bottomFeather,
          background:
            "linear-gradient(to top, #090D16 0%, rgba(9, 13, 22, 0.86) 36%, rgba(9, 13, 22, 0.34) 72%, rgba(9, 13, 22, 0) 100%)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
};

// ============================================================================
// ACT 1 竖屏松节油薄涂暗底（挂于 OpeningOilBrushReveal 底层，消灭前 3 秒纯黑平板空旷感）
// ============================================================================
const V_UNDERWASH_DUST = [
  { x0: 210, y0: 240, dx: 82, dy: 86, r: 2.8, cool: false, op: 0.48 },
  { x0: 360, y0: 370, dx: 74, dy: 78, r: 2.0, cool: true, op: 0.42 },
  { x0: 495, y0: 490, dx: 92, dy: 96, r: 3.1, cool: false, op: 0.52 },
  { x0: 635, y0: 640, dx: 76, dy: 74, r: 1.8, cool: true, op: 0.38 },
  { x0: 290, y0: 620, dx: 68, dy: 68, r: 2.2, cool: true, op: 0.38 },
  { x0: 760, y0: 780, dx: 72, dy: 72, r: 2.4, cool: false, op: 0.44 },
  { x0: 440, y0: 960, dx: 58, dy: 62, r: 1.8, cool: true, op: 0.32 },
] as const;

export const VerticalTurpentineUnderwash: React.FC<{
  frame: number;
  brushStart?: number;
  brushEnd?: number;
}> = ({ frame, brushStart = 86, brushEnd = 186 }) => {
  if (frame >= brushEnd) return null;

  const enterP = easeOut(prog(frame, 0, 26));
  const beamBreath = 0.88 + 0.16 * easeInOut(prog(frame, 0, brushStart));
  const preT = prog(frame, 0, brushEnd);
  const paintRevealFade = 1 - easeInOut(prog(frame, brushStart + 28, brushEnd - 8));

  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      {/* 同源 exp01 冷普鲁士松节油薄涂底画（0px 精确对齐中上部活画窗） */}
      <AbsoluteFill
        style={{
          opacity: mix(0.28, 0.38, enterP),
          filter: "blur(3.2px) saturate(0.46) brightness(0.48) contrast(1.08)",
        }}
      >
        <VerticalFeatheredOilStage frame={frame} startFrame={0} />
      </AbsoluteFill>

      {/* 深普鲁士夜幕轻罩染 */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 58% at 50% 42%, rgba(11, 18, 32, 0.40) 0%, rgba(7, 11, 20, 0.72) 64%, rgba(5, 8, 15, 0.90) 100%)",
        }}
      />

      {/* 顺书桌原斜阳角度倾泻的冷雾微光束 + 远景极淡星轨残影 + 7 粒纵深光尘 */}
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
            <filter
              id="ep01v-underwash-beam-soft"
              filterUnits="userSpaceOnUse"
              x="-120"
              y="-140"
              width="1320"
              height="2200"
            >
              <feGaussianBlur stdDeviation="54" />
            </filter>
            <linearGradient id="ep01v-underwash-beam-grad" x1="12%" y1="6%" x2="78%" y2="74%">
              <stop offset="0%" stopColor="rgba(166, 198, 218, 0.20)" />
              <stop offset="38%" stopColor="rgba(226, 190, 134, 0.16)" />
              <stop offset="74%" stopColor="rgba(218, 174, 108, 0.08)" />
              <stop offset="100%" stopColor="rgba(218, 174, 108, 0)" />
            </linearGradient>
            <radialGradient id="ep01v-underwash-desk-haze" cx="52%" cy="40%" r="40%">
              <stop offset="0%" stopColor="rgba(232, 188, 122, 0.12)" />
              <stop offset="56%" stopColor="rgba(116, 154, 182, 0.05)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
          </defs>

          <polygon
            points="40,120 340,120 960,1220 520,1220"
            fill="url(#ep01v-underwash-beam-grad)"
            filter="url(#ep01v-underwash-beam-soft)"
            opacity={beamBreath}
          />
          <rect width="1080" height="1920" fill="url(#ep01v-underwash-desk-haze)" opacity={beamBreath} />

          {/* 远景一缕极淡 -17° 香槟星轨残影 */}
          <ellipse
            cx={620}
            cy={610}
            rx={480}
            ry={192}
            transform="rotate(-17 620 610)"
            fill="none"
            stroke="rgba(226, 198, 146, 0.15)"
            strokeWidth={1.1}
          />

          {V_UNDERWASH_DUST.map((d, idx) => {
            const x = d.x0 + d.dx * preT;
            const y = d.y0 + d.dy * preT;
            const pulse = 0.72 + 0.28 * Math.sin(preT * Math.PI * 1.6 + idx * 1.1);
            return (
              <g key={idx} opacity={d.op * pulse}>
                <circle
                  cx={x}
                  cy={y}
                  r={d.r * 3.4}
                  fill={d.cool ? "rgba(176, 208, 228, 0.26)" : "rgba(246, 214, 152, 0.28)"}
                />
                <circle cx={x} cy={y} r={d.r} fill={d.cool ? "#DCECF7" : "#FCEAC2"} />
              </g>
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 1 竖屏游移刻度 → 制动收束成斜向光轨（直指书桌摊开纸页中心）
// ============================================================================
export const VerticalDriftingScaleField: React.FC<{
  frame: number;
  brakeFrame?: number;
  exitFrame?: number;
}> = ({ frame, brakeFrame = 86, exitFrame = 216 }) => {
  if (frame > exitFrame + 6) return null;

  const enterOp = easeOut(prog(frame, 0, 20));
  const exitOp = 1 - easeInOut(prog(frame, exitFrame - 28, exitFrame));
  const globalOp = enterOp * exitOp;
  if (globalOp <= 0.004) return null;

  const driftPhase =
    frame <= brakeFrame
      ? frame * 1.45
      : brakeFrame * 1.45 + 24 * easeOut(prog(frame, brakeFrame, brakeFrame + 32));

  const lockP = easeInOut(prog(frame, brakeFrame + 2, brakeFrame + 44));
  const rulerOp = (1 - lockP * 0.72) * 0.68;
  const beamGuideOp =
    easeOut(prog(frame, brakeFrame + 4, brakeFrame + 30)) *
    (1 - prog(frame, brakeFrame + 68, brakeFrame + 108));

  const [bookCx, bookCy] = mapOilPt(960, 620);
  const [beamX0, beamY0] = mapOilPt(440, 120);

  const ticks: number[] = [];
  for (let i = -3; i <= 26; i++) ticks.push(i);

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
        <linearGradient id="ep01v-scale-line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(226, 198, 148, 0)" />
          <stop offset="16%" stopColor="rgba(226, 198, 148, 0.44)" />
          <stop offset="50%" stopColor="rgba(244, 218, 168, 0.70)" />
          <stop offset="84%" stopColor="rgba(226, 198, 148, 0.44)" />
          <stop offset="100%" stopColor="rgba(226, 198, 148, 0)" />
        </linearGradient>
        <linearGradient id="ep01v-beam-guide-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(252, 228, 178, 0)" />
          <stop offset="35%" stopColor="rgba(248, 220, 166, 0.58)" />
          <stop offset="78%" stopColor="rgba(226, 182, 118, 0.24)" />
          <stop offset="100%" stopColor="rgba(226, 182, 118, 0)" />
        </linearGradient>
      </defs>

      {rulerOp > 0.01 && (
        <g opacity={rulerOp}>
          <line x1={180} y1={995} x2={900} y2={995} stroke="url(#ep01v-scale-line-grad)" strokeWidth={1.1} />
          <g transform={`translate(${(-driftPhase % 40).toFixed(2)}, 0)`}>
            {ticks.map((i) => {
              const x = 180 + i * 40;
              const isMajor = ((i % 5) + 5) % 5 === 0;
              const distCenter = Math.abs(x - 540) / 360;
              const edgeFade = Math.max(0, 1 - distCenter * distCenter);
              if (edgeFade <= 0.02) return null;
              return (
                <line
                  key={i}
                  x1={x}
                  y1={isMajor ? 983 : 989}
                  x2={x}
                  y2={isMajor ? 1007 : 1001}
                  stroke="#E8CCA0"
                  strokeWidth={isMajor ? 1.3 : 0.85}
                  opacity={edgeFade * (isMajor ? 0.76 : 0.38)}
                />
              );
            })}
          </g>
          {/* 远景慢速参考标尺 */}
          <g opacity={0.28} transform={`translate(${(-(driftPhase * 0.52) % 80).toFixed(2)}, 0)`}>
            {ticks.slice(0, 13).map((i) => {
              const x = 190 + i * 80;
              if (x < 190 || x > 890) return null;
              return (
                <line key={`b-${i}`} x1={x} y1={700} x2={x} y2={714} stroke="#BFD4E2" strokeWidth={0.85} />
              );
            })}
          </g>
        </g>
      )}

      {beamGuideOp > 0.008 && (
        <g opacity={beamGuideOp}>
          <path
            d={`M ${beamX0.toFixed(1)} ${beamY0.toFixed(1)} L ${bookCx.toFixed(1)} ${bookCy.toFixed(1)}`}
            stroke="url(#ep01v-beam-guide-grad)"
            strokeWidth={1.7}
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - easeOut(prog(frame, brakeFrame + 2, brakeFrame + 32))}
          />
          <circle
            cx={bookCx}
            cy={bookCy}
            r={mix(16, 4.5, easeOut(prog(frame, brakeFrame + 10, brakeFrame + 34)))}
            fill="none"
            stroke="#F6DCAA"
            strokeWidth={1.2}
            opacity={0.78}
          />
          <circle cx={bookCx} cy={bookCy} r={3.2} fill="#FCEAC2" />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// ACT 2A 竖屏暗房「三问留白」（安全区纵深错落三道暖琥珀短笔刷 + 大字无孤字衬线三问）
// ============================================================================
type VQuestionBeat = {
  id: string;
  num: string;
  line1: string;
  line2?: string;
  start: number;
  end: number;
  cy: number;
  brushPath: string;
};

const V_THREE_QUESTIONS: VQuestionBeat[] = [
  {
    id: "vq1",
    num: "QUESTION · 01",
    line1: "假如 AI 都能做，",
    line2: "我究竟会失去什么？",
    start: 226,
    end: 268,
    cy: 760,
    brushPath: "M 190 788 Q 540 764 890 792",
  },
  {
    id: "vq2",
    num: "QUESTION · 02",
    line1: "所谓「炮灰」，",
    line2: "我没有理由把它排除。",
    start: 262,
    end: 304,
    cy: 950,
    brushPath: "M 195 978 Q 535 954 885 982",
  },
  {
    id: "vq3",
    num: "QUESTION · 03",
    line1: "我也不再想反驳虚无。",
    start: 298,
    end: 344,
    cy: 1125,
    brushPath: "M 220 1138 Q 540 1118 860 1140",
  },
];

export const VerticalThreeQuestionsBrushReel: React.FC<{
  frame: number;
  startFrame?: number;
  endFrame?: number;
}> = ({ frame, startFrame = 220, endFrame = 348 }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const bgIn = easeInOut(prog(frame, startFrame, startFrame + 12));
  const labelOut = 1 - easeInOut(prog(frame, endFrame - 16, endFrame - 2));
  if (bgIn <= 0.004) return null;

  return (
    <AbsoluteFill style={{ backgroundColor: "#080A10", opacity: bgIn, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 52% at 50% 48%, rgba(162, 114, 72, 0.13) 0%, rgba(44, 62, 78, 0.08) 48%, rgba(8, 10, 16, 0.96) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* 顶部极轻索引标（落在视频号顶栏安全区之下 y=210） */}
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
          EXCERPTS · EP.01
        </span>
        <div style={{ width: 28, height: 1, background: "rgba(226, 198, 148, 0.45)" }} />
      </div>

      {/* 三道暖琥珀短笔刷（固定画布滤镜零漂移） */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <defs>
          <filter
            id="ep01v-q-brush-flt"
            filterUnits="userSpaceOnUse"
            x="40"
            y="600"
            width="1000"
            height="700"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.044" numOctaves="3" seed="17" result="qn" />
            <feDisplacementMap in="SourceGraphic" in2="qn" scale="28" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <linearGradient id="ep01v-q-brush-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(182, 122, 68, 0)" />
            <stop offset="16%" stopColor="rgba(182, 122, 68, 0.26)" />
            <stop offset="56%" stopColor="rgba(222, 168, 102, 0.30)" />
            <stop offset="88%" stopColor="rgba(104, 148, 174, 0.16)" />
            <stop offset="100%" stopColor="rgba(104, 148, 174, 0)" />
          </linearGradient>
        </defs>

        {V_THREE_QUESTIONS.map((q) => {
          if (frame < q.start - 2 || frame > q.end + 2) return null;
          const drawP = easeOut(prog(frame, q.start, q.start + 13));
          const fadeOut = 1 - easeInOut(prog(frame, q.end - 10, q.end));
          return (
            <g key={`b-${q.id}`} opacity={fadeOut} filter="url(#ep01v-q-brush-flt)">
              <path
                d={q.brushPath}
                fill="none"
                stroke="url(#ep01v-q-brush-grad)"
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

      {/* 无框大号衬线三问（精准错帧、严格对称 168px 安全栏内居中、无孤字折行） */}
      {V_THREE_QUESTIONS.map((q) => {
        if (frame < q.start || frame > q.end) return null;
        const inP = easeOut(prog(frame, q.start, q.start + 11));
        const outP = 1 - easeInOut(prog(frame, q.end - 9, q.end));
        const op = Math.min(inP, outP);
        if (op <= 0.004) return null;
        const shiftY = mix(16, 0, inP) - mix(0, 10, 1 - outP);
        const tracking = mix(0.12, 0.08, inP);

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
                color: "rgba(226, 186, 128, 0.76)",
              }}
            >
              {q.num}
            </span>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: 44,
                fontWeight: 400,
                lineHeight: 1.44,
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
// ACT 2B-入口 · 竖屏方案 A「暗房推门 · 暖光门缝展开」（在 9:16 里更有推开真实暗房门的纵深张力）
// ============================================================================
const V_DOOR_DUST = [
  { side: -1, y0: 460, dx: 180, dy: -24, r: 2.4, delay: 0.04, op: 0.62 },
  { side: -1, y0: 760, dx: 230, dy: 18, r: 2.9, delay: 0.00, op: 0.72 },
  { side: -1, y0: 1120, dx: 205, dy: 30, r: 2.0, delay: 0.08, op: 0.54 },
  { side: 1, y0: 540, dx: 210, dy: -16, r: 2.3, delay: 0.02, op: 0.58 },
  { side: 1, y0: 910, dx: 250, dy: 14, r: 3.0, delay: 0.05, op: 0.70 },
  { side: 1, y0: 1280, dx: 190, dy: 26, r: 2.1, delay: 0.10, op: 0.52 },
  { side: -1, y0: 1420, dx: 165, dy: 18, r: 1.7, delay: 0.12, op: 0.44 },
] as const;

export const VerticalPodcastDoorway: React.FC<{
  frame: number;
  startFrame?: number;
  voiceStartFrame?: number;
  revealStartFrame?: number;
  endFrame?: number;
  voiceEnergy: number;
  /** 手机暗房页面顶栏下沿的真实像素 Y 坐标（360x640@3x 含安全垫约为 268） */
  headerLineY?: number;
}> = ({
  frame,
  startFrame = 338,
  voiceStartFrame = 395,
  revealStartFrame = 452,
  endFrame = 482,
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
      {/* 左右两扇带 175px 电影柔光羽化边的物理暗房门扇 */}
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
              "radial-gradient(ellipse 84% 52% at 50% 48%, rgba(162, 114, 72, 0.13) 0%, rgba(44, 62, 78, 0.08) 48%, rgba(8, 10, 16, 0) 100%)",
          }}
        />
      )}

      {(slitPreOpenOp > 0.004 || rimGlowEnv > 0.004) && (
        <svg
          viewBox="0 0 1080 1920"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
        >
          <defs>
            <clipPath id="ep01v-door-aperture-clip">
              <rect
                x={Math.max(0, leftEdge)}
                y={0}
                width={Math.max(0, Math.min(1080, rightEdge) - Math.max(0, leftEdge))}
                height={1920}
              />
            </clipPath>
            <filter
              id="ep01v-door-sunwash-blur"
              filterUnits="userSpaceOnUse"
              x="-140"
              y="-140"
              width="1360"
              height="2200"
            >
              <feGaussianBlur stdDeviation="52" />
            </filter>
            <linearGradient id="ep01v-slit-v-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(244, 206, 138, 0)" />
              <stop offset="16%" stopColor="rgba(246, 212, 148, 0.72)" />
              <stop offset="36%" stopColor={`rgba(246, 212, 148, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="50%" stopColor={`rgba(255, 240, 202, ${mix(0.04, 0.94, slitUnite).toFixed(2)})`} />
              <stop offset="64%" stopColor={`rgba(246, 212, 148, ${mix(0.24, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="84%" stopColor="rgba(246, 212, 148, 0.72)" />
              <stop offset="100%" stopColor="rgba(244, 206, 138, 0)" />
            </linearGradient>
            <linearGradient id="ep01v-rim-hairline-v" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(248, 214, 148, 0)" />
              <stop offset="14%" stopColor="rgba(250, 222, 166, 0.44)" />
              <stop offset="50%" stopColor="rgba(255, 238, 198, 0.56)" />
              <stop offset="86%" stopColor="rgba(250, 222, 166, 0.44)" />
              <stop offset="100%" stopColor="rgba(248, 214, 148, 0)" />
            </linearGradient>
            <radialGradient id="ep01v-slit-mist" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(244, 200, 126, 0.24)" />
              <stop offset="48%" stopColor="rgba(216, 158, 92, 0.10)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            <linearGradient id="ep01v-rim-left-soft" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(232, 178, 98, 0)" />
              <stop offset="42%" stopColor="rgba(240, 194, 118, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 226, 172, 0.24)" />
              <stop offset="78%" stopColor="rgba(236, 192, 124, 0.08)" />
              <stop offset="100%" stopColor="rgba(128, 168, 194, 0)" />
            </linearGradient>
            <linearGradient id="ep01v-rim-right-soft" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(232, 178, 98, 0)" />
              <stop offset="42%" stopColor="rgba(240, 194, 118, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 226, 172, 0.24)" />
              <stop offset="78%" stopColor="rgba(236, 192, 124, 0.08)" />
              <stop offset="100%" stopColor="rgba(128, 168, 194, 0)" />
            </linearGradient>
            <linearGradient id="ep01v-door-sunwash" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="rgba(252, 224, 168, 0.28)" />
              <stop offset="46%" stopColor="rgba(232, 182, 112, 0.14)" />
              <stop offset="100%" stopColor="rgba(104, 148, 176, 0)" />
            </linearGradient>
          </defs>

          {slitPreOpenOp > 0.004 && (
            <g opacity={slitPreOpenOp}>
              <ellipse
                cx={540}
                cy={920}
                rx={mix(105, 180, slitUnite)}
                ry={mix(460, 740, slitUnite)}
                fill="url(#ep01v-slit-mist)"
                opacity={0.78 + slitUnite * 0.32}
              />
              <rect
                x={540 - mix(12, 22, slitUnite)}
                y={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                width={mix(24, 44, slitUnite)}
                height={mix(slitHeight, 1520, slitUnite)}
                fill="url(#ep01v-slit-v-grad)"
                opacity={0.28 + slitUnite * 0.26}
                style={{ filter: "blur(10px)" }}
              />
              <line
                x1={540}
                y1={920 - mix(slitHeight * 0.5, 760, slitUnite)}
                x2={540}
                y2={920 + mix(slitHeight * 0.5, 760, slitUnite)}
                stroke="url(#ep01v-slit-v-grad)"
                strokeWidth={mix(1.4, 2.1, slitUnite)}
              />
            </g>
          )}

          {rimGlowEnv > 0.004 && (
            <g>
              {sunWashOp > 0.004 && (
                <g clipPath="url(#ep01v-door-aperture-clip)" opacity={sunWashOp}>
                  <polygon
                    points="60,-80 720,-80 1020,2000 220,2000"
                    fill="url(#ep01v-door-sunwash)"
                    filter="url(#ep01v-door-sunwash-blur)"
                  />
                </g>
              )}

              {leftEdge > -180 && (
                <g opacity={rimGlowEnv}>
                  <rect x={leftEdge - 115} y={0} width={200} height={1920} fill="url(#ep01v-rim-left-soft)" />
                  <line x1={leftEdge} y1={110} x2={leftEdge} y2={1790} stroke="url(#ep01v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}
              {rightEdge < 1260 && (
                <g opacity={rimGlowEnv}>
                  <rect x={rightEdge - 85} y={0} width={200} height={1920} fill="url(#ep01v-rim-right-soft)" />
                  <line x1={rightEdge} y1={110} x2={rightEdge} y2={1790} stroke="url(#ep01v-rim-hairline-v)" strokeWidth={1.35} />
                </g>
              )}

              <g clipPath="url(#ep01v-door-aperture-clip)">
                {V_DOOR_DUST.map((d, idx) => {
                  const dt = prog(openT, d.delay, Math.min(1, d.delay + 0.80));
                  if (dt <= 0.002 || dt >= 0.998) return null;
                  const px = 540 + d.side * (28 + (halfGap * 0.62 + d.dx * 0.25) * easeOut(dt));
                  const py = d.y0 + d.dy * easeOut(dt);
                  const dop = Math.sin(dt * Math.PI) * d.op * 0.82;
                  return (
                    <g key={idx} opacity={dop}>
                      <circle cx={px} cy={py} r={d.r * 3.4} fill="rgba(248, 214, 148, 0.24)" />
                      <circle cx={px} cy={py} r={d.r * 0.85} fill="#FFF4D8" />
                    </g>
                  );
                })}
              </g>
            </g>
          )}
        </svg>
      )}

      {/* 居中单焦点播客开场主字（严格对齐双侧 168px 安全栏，零重复大字标） */}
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
                podcast.being.net.ai · EP.01
              </span>
              <div style={{ width: 28, height: 1, background: "rgba(226, 194, 138, 0.48)" }} />
            </div>
          </div>
        </div>
      )}

      {/* 推门同步：手机官网顶栏金线随门缝宽度从画心向外轻拂 */}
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
// 彩蛋 2（竖屏版）：从阅读页「乐观那一步」琥珀尾端轻扬金丝向上划弧，引出顶部黑胶并吻上落针点
// ============================================================================
const V_THREAD_MOTES = [
  { triggerT: 0.26, dx: 18, dy: -16, r: 2.4 },
  { triggerT: 0.54, dx: -16, dy: -20, r: 2.8 },
  { triggerT: 0.78, dx: 16, dy: 12, r: 2.2 },
] as const;

export const VerticalWordToVinylThread: React.FC<{
  frame: number;
  launchFrame: number;
  arriveFrame: number;
  fadeEndFrame: number;
  startPt: [number, number];
  endPt: [number, number];
}> = ({ frame, launchFrame, arriveFrame, fadeEndFrame, startPt, endPt }) => {
  if (frame < launchFrame - 2 || frame > fadeEndFrame + 2) return null;

  const p1: [number, number] = [startPt[0] + 95, startPt[1] - 75];
  const p2: [number, number] = [endPt[0] + 70, (startPt[1] + endPt[1]) * 0.5 + 20];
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
        <linearGradient id="ep01v-gold-thread-grad" x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="rgba(226, 170, 92, 0.36)" />
          <stop offset="48%" stopColor="rgba(246, 212, 144, 0.90)" />
          <stop offset="100%" stopColor="rgba(255, 246, 218, 0.98)" />
        </linearGradient>
        <radialGradient id="ep01v-gold-thread-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 232, 0.96)" />
          <stop offset="36%" stopColor="rgba(244, 206, 134, 0.52)" />
          <stop offset="100%" stopColor="rgba(244, 206, 134, 0)" />
        </radialGradient>
      </defs>

      {originEnv > 0.005 && (
        <g opacity={originEnv * 0.72}>
          <circle cx={startPt[0]} cy={startPt[1]} r={24} fill="url(#ep01v-gold-thread-spark)" />
          <circle cx={startPt[0]} cy={startPt[1]} r={2.4} fill="#FFF3D2" />
        </g>
      )}

      {segLen > 0.002 && trailFade > 0.005 && (
        <g opacity={trailFade}>
          <path
            d={bezierD}
            fill="none"
            stroke="rgba(238, 192, 118, 0.36)"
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
            stroke="url(#ep01v-gold-thread-grad)"
            strokeWidth={1.8}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${segLen.toFixed(5)} 2`}
            strokeDashoffset={(-tailT).toFixed(5)}
          />
        </g>
      )}

      {V_THREAD_MOTES.map((m, idx) => {
        const mt = prog(headT, m.triggerT, m.triggerT + 0.32);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const [ox, oy] = cubicPt(startPt, p1, p2, endPt, m.triggerT);
        const mx = ox + m.dx * easeOut(mt);
        const my = oy + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.78 * trailFade;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.4} fill="rgba(248, 218, 152, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill="#FFF4D4" />
          </g>
        );
      })}

      {headOp > 0.01 && (
        <g opacity={headOp}>
          <circle cx={headX} cy={headY} r={24} fill="url(#ep01v-gold-thread-spark)" />
          <FourPointStar x={headX} y={headY} r={8.2} fill="#FFF7DE" opacity={0.95} />
        </g>
      )}

      {kissEnv > 0.008 && (
        <g opacity={kissEnv}>
          <circle cx={endPt[0]} cy={endPt[1]} r={mix(14, 36, kissEnv)} fill="url(#ep01v-gold-thread-spark)" />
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
// 彩蛋 3（竖屏版）：「熄灯听画」时顺斜阳飘过一片暖阳绿叶（0px 遮挡居中油画与下方歌词）
// 540x960@2x 实测熄灯油画 x=254..707, y=558..1011，黑胶右沿 x=877，歌词 y~1150；
// 绿叶从油画右上方斜阳延展区 (640, 410) 拂过黑胶暖光右外缘 (888, 790) 轻飘落出 (815, 1070)，全轨稳居手机安全区内！
// ============================================================================
const V_LEAF_P0: [number, number] = [640, 410];
const V_LEAF_P1: [number, number] = [820, 520];
const V_LEAF_P2: [number, number] = [888, 790];
const V_LEAF_P3: [number, number] = [815, 1070];

const V_LEAF_POLLEN = [
  { trigger: 0.34, dx: -22, dy: -16, r: 2.5 },
  { trigger: 0.50, dx: 18, dy: 22, r: 2.2 },
  { trigger: 0.66, dx: -18, dy: 16, r: 2.0 },
] as const;

export const VerticalLightsOutLeafEgg: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
}> = ({ frame, startFrame, endFrame }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const rawT = prog(frame, startFrame, endFrame);
  const t = mix(rawT, easeInOut(rawT), 0.34);
  const [bx, by] = cubicPt(V_LEAF_P0, V_LEAF_P1, V_LEAF_P2, V_LEAF_P3, t);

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
        {V_LEAF_POLLEN.map((sp, idx) => {
          const spT = prog(rawT, sp.trigger, sp.trigger + 0.24);
          if (spT <= 0.002 || spT >= 0.998) return null;
          const [ox, oy] = cubicPt(V_LEAF_P0, V_LEAF_P1, V_LEAF_P2, V_LEAF_P3, sp.trigger);
          const spOp = Math.sin(spT * Math.PI) * 0.64 * fadeOut;
          const px = ox + sp.dx * easeOut(spT);
          const py = oy + sp.dy * easeOut(spT);
          return (
            <g key={idx} opacity={spOp}>
              <circle cx={px} cy={py} r={sp.r * 3.4} fill="rgba(248, 214, 146, 0.28)" />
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
            filter: `sepia(0.24) saturate(0.88) brightness(${bright.toFixed(3)}) hue-rotate(-5deg) blur(${blurPx.toFixed(2)}px) drop-shadow(0 0 ${glowR.toFixed(1)}px rgba(242, 198, 126, ${glowOp.toFixed(2)})) drop-shadow(0 10px 18px rgba(4, 6, 12, 0.55))`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3B 竖屏破框高潮舞台（中上部大画幅流光活画 + 下方深曜暗部院线双行歌词与实时频谱）
// ============================================================================
export const VerticalClimaxStage: React.FC<{
  frame: number;
  enterFrame: number;
  exitFrame: number;
  underlineStartFrame: number;
  energy: number;
  bands: number[];
}> = ({ frame, enterFrame, exitFrame, underlineStartFrame, energy, bands }) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 4) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 24));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 22, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const line1In = easeOut(prog(frame, enterFrame + 4, enterFrame + 24));
  const line2In = easeOut(prog(frame, underlineStartFrame - 8, underlineStartFrame + 14));
  const underlineP = easeOut(prog(frame, underlineStartFrame + 4, underlineStartFrame + 34));

  const dustSeeds = [
    { x0: 150, y0: 250, dx: 92, dy: 96, r: 2.4, phase: 0.1 },
    { x0: 320, y0: 360, dx: 84, dy: 82, r: 1.9, phase: 0.35 },
    { x0: 470, y0: 470, dx: 105, dy: 94, r: 2.8, phase: 0.6 },
    { x0: 250, y0: 560, dx: 76, dy: 72, r: 1.7, phase: 0.8 },
    { x0: 620, y0: 330, dx: 88, dy: 86, r: 2.1, phase: 0.22 },
    { x0: 410, y0: 680, dx: 80, dy: 74, r: 2.0, phase: 0.48 },
  ];
  const localT = prog(frame, enterFrame, exitFrame);

  return (
    <AbsoluteFill style={{ opacity: op, pointerEvents: "none" }}>
      {/* 温暖斜向「门缝光隙」与微尘，顺油画光束洒下并自然融入下方暗部 */}
      <svg
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
      >
        <defs>
          <filter id="ep01v-door-crack-soft" filterUnits="userSpaceOnUse" x="-80" y="-80" width="1240" height="2080">
            <feGaussianBlur stdDeviation="48" />
          </filter>
          <linearGradient id="ep01v-door-crack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255, 232, 178, 0)" />
            <stop offset="28%" stopColor={`rgba(255, 224, 164, ${(0.22 + energy * 0.14).toFixed(3)})`} />
            <stop offset="68%" stopColor={`rgba(226, 178, 108, ${(0.10 + energy * 0.08).toFixed(3)})`} />
            <stop offset="100%" stopColor="rgba(226, 178, 108, 0)" />
          </linearGradient>
        </defs>
        <polygon
          points="20,120 310,120 920,1360 480,1360"
          fill="url(#ep01v-door-crack)"
          filter="url(#ep01v-door-crack-soft)"
        />
        {dustSeeds.map((d, i) => {
          const t = (localT + d.phase) % 1;
          const x = d.x0 + d.dx * t;
          const y = d.y0 + d.dy * t;
          const dustOp = Math.sin(t * Math.PI) * (0.36 + energy * 0.28);
          return <circle key={i} cx={x} cy={y} r={d.r} fill="#FCEAC2" opacity={dustOp} />;
        })}
      </svg>

      {/* 下方安全区（严格对齐双侧 168px 安全栏 x = 168..912）无框大号院线歌词 + 5 根实时细金频谱 */}
      <div
        style={{
          position: "absolute",
          left: 168,
          right: 168,
          top: 1110,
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
                    backgroundColor: idx % 2 === 0 ? "#E8BE78" : "#F5E2BC",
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
            TRACK 01 · 乐观那一步
          </span>
        </div>

        <div
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 46,
            fontWeight: 400,
            lineHeight: 1.38,
            letterSpacing: "0.07em",
            color: "rgba(252, 247, 238, 0.97)",
            opacity: line1In,
            transform: `translate3d(0, ${mix(14, 0, line1In).toFixed(2)}px, 0)`,
            textShadow: "0 4px 28px rgba(5, 8, 14, 0.95)",
          }}
        >
          趁手边这件事还有温度
        </div>

        <div
          style={{
            position: "relative",
            display: "inline-block",
            fontFamily: FONT_SERIF,
            fontSize: 48,
            fontWeight: 500,
            lineHeight: 1.36,
            letterSpacing: "0.09em",
            color: "#FBE9C4",
            opacity: line2In,
            transform: `translate3d(0, ${mix(12, 0, line2In).toFixed(2)}px, 0)`,
            textShadow: "0 4px 28px rgba(5, 8, 14, 0.95), 0 0 24px rgba(232, 182, 108, 0.24)",
          }}
        >
          先往前走这一步
          {underlineP > 0.005 && (
            <div
              style={{
                position: "absolute",
                left: 0,
                bottom: -10,
                width: `${(underlineP * 100).toFixed(2)}%`,
                height: 2.4,
                background:
                  "linear-gradient(90deg, rgba(232, 180, 102, 0.94) 0%, rgba(250, 224, 170, 0.96) 75%, rgba(250, 224, 170, 0) 100%)",
                boxShadow: "0 0 14px rgba(244, 206, 138, 0.58)",
              }}
            />
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3C 竖屏归静闭环 + 彩蛋 4（远方刻度淡隐归零，只留中央琥珀星点与「此刻 · FOOTHOLD」）
// 左上安全区 (208, 212) 轻现 TIASAILE 小猫角标（左沿 184px，20:9 手机满屏零贴边），唤醒后甩出 G¹ 金星轨直切第四幕莫奈光环！
// ============================================================================
export const V_CAT_BADGE_PT: [number, number] = [208, 212];

const V_DISTANT_MARKS: Array<{
  id: string;
  label: string;
  x: number;
  inOffset: number;
  outOffset: number;
  driftDir: number;
  peakOp: number;
}> = [
  { id: "vl-q", label: "?", x: 96, inOffset: 24, outOffset: 58, driftDir: -1, peakOp: 0.56 },
  { id: "vl-dots", label: "· · ·", x: 192, inOffset: 18, outOffset: 64, driftDir: -1, peakOp: 0.60 },
  { id: "vr-2027", label: "2027", x: 434, inOffset: 16, outOffset: 70, driftDir: 1, peakOp: 0.74 },
  { id: "vr-2028", label: "2028", x: 514, inOffset: 21, outOffset: 64, driftDir: 1, peakOp: 0.66 },
  { id: "vr-q", label: "?", x: 584, inOffset: 26, outOffset: 58, driftDir: 1, peakOp: 0.58 },
];

export const VerticalFootholdClosure: React.FC<{
  frame: number;
  enterFrame: number;
  exitFrame: number;
  badgeAppearFrame: number;
}> = ({ frame, enterFrame, exitFrame, badgeAppearFrame }) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 6) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 26));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 22, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const ringT = prog(frame, enterFrame + 12, enterFrame + 56);
  const ringR = mix(7, 44, easeOut(ringT));
  const ringOp = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) * 0.72 : 0;

  const rulerW = mix(0, 580, easeOut(prog(frame, enterFrame + 4, enterFrame + 38)));
  const distantRecede = easeInOut(prog(frame, enterFrame + 64, enterFrame + 112));
  const outerLineOp = mix(1.0, 0.28, distantRecede);
  const centerGlowR = mix(10, 16, distantRecede);
  const centerGlowOp = mix(0.24, 0.38, distantRecede);

  const badgeOp =
    easeOut(prog(frame, badgeAppearFrame, badgeAppearFrame + 16)) *
    (1 - easeInOut(prog(frame, exitFrame - 10, exitFrame + 2)));

  return (
    <AbsoluteFill style={{ opacity: op, pointerEvents: "none" }}>
      {/* 下半屏深邃丝绒沉光，让归静点题句与单点坐标纯粹稳立 */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(to top, rgba(6, 9, 15, 0.94) 0%, rgba(6, 9, 15, 0.76) 34%, rgba(6, 9, 15, 0.14) 58%, rgba(6, 9, 15, 0.36) 100%)",
        }}
      />

      {/* 安全区居中落定句 + 静止刻度单点坐标（严格收进双侧 168px 安全栏） */}
      <div
        style={{
          position: "absolute",
          left: 168,
          right: 168,
          top: 1135,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 30,
        }}
      >
        <div
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 46,
            fontWeight: 400,
            letterSpacing: `${mix(0.14, 0.10, inP).toFixed(3)}em`,
            color: "rgba(252, 247, 236, 0.97)",
            textShadow: "0 4px 28px rgba(4, 6, 12, 0.96), 0 0 22px rgba(242, 206, 148, 0.26)",
            transform: `translate3d(0, ${mix(10, 0, inP).toFixed(2)}px, 0)`,
            whiteSpace: "nowrap",
          }}
        >
          此刻，我确实站在这里
        </div>

        <div style={{ position: "relative", width: 640, height: 100 }}>
          {V_DISTANT_MARKS.map((mk) => {
            const mIn = easeOut(prog(frame, enterFrame + mk.inOffset, enterFrame + mk.inOffset + 20));
            const mOut = 1 - easeInOut(prog(frame, enterFrame + mk.outOffset, enterFrame + mk.outOffset + 34));
            const mOp = Math.min(mIn, mOut) * mk.peakOp;
            if (mOp <= 0.004) return null;
            const fadeT = 1 - mOut;
            const blurPx = mix(0.75, 3.2, fadeT);
            const driftX = mk.driftDir * mix(0, 6, fadeT);
            return (
              <span
                key={mk.id}
                style={{
                  position: "absolute",
                  left: mk.x,
                  top: 4,
                  transform: `translate3d(calc(-50% + ${driftX.toFixed(2)}px), 0, 0)`,
                  fontFamily: FONT_MONO,
                  fontSize: 14,
                  letterSpacing: "0.18em",
                  color: "rgba(232, 218, 192, 0.96)",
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

          <svg viewBox="0 0 640 100" width={640} height={100} style={{ overflow: "visible", display: "block" }}>
            <defs>
              <linearGradient id="ep01v-still-ruler" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(232, 200, 146, 0)" />
                <stop offset="22%" stopColor={`rgba(232, 200, 146, ${(0.56 * outerLineOp).toFixed(3)})`} />
                <stop offset="50%" stopColor="rgba(252, 232, 186, 0.94)" />
                <stop offset="78%" stopColor={`rgba(232, 200, 146, ${(0.56 * outerLineOp).toFixed(3)})`} />
                <stop offset="100%" stopColor="rgba(232, 200, 146, 0)" />
              </linearGradient>
            </defs>
            <line
              x1={320 - rulerW / 2}
              y1={46}
              x2={320 + rulerW / 2}
              y2={46}
              stroke="url(#ep01v-still-ruler)"
              strokeWidth={1.2}
            />
            {[-7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const x = 320 + i * 36;
              if (Math.abs(i * 36) > rulerW / 2) return null;
              const isMajor = Math.abs(i) % 3 === 0;
              const edge = 1 - Math.abs(i) / 8.5;
              const distFade = Math.abs(i) >= 2 ? mix(1, 0.22, distantRecede) : mix(1, 0.52, distantRecede);
              return (
                <line
                  key={i}
                  x1={x}
                  y1={isMajor ? 37 : 41}
                  x2={x}
                  y2={isMajor ? 55 : 51}
                  stroke="#E8CCA0"
                  strokeWidth={isMajor ? 1.2 : 0.85}
                  opacity={edge * 0.68 * distFade}
                />
              );
            })}
            {ringOp > 0.005 && (
              <circle cx={320} cy={46} r={ringR} fill="none" stroke="#FAE4B4" strokeWidth={1.35} opacity={ringOp} />
            )}
            <circle cx={320} cy={46} r={centerGlowR} fill={`rgba(246, 210, 142, ${centerGlowOp.toFixed(3)})`} />
            <circle cx={320} cy={46} r={4.6} fill="#FCEAC2" />
            <FourPointStar x={320} y={46} r={mix(9, 11, distantRecede) * inP} fill="#FFF4D6" opacity={0.96} />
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
              opacity: mix(0.78, 0.98, distantRecede),
            }}
          >
            <span
              style={{
                fontFamily: FONT_SERIF,
                fontSize: 17,
                letterSpacing: "0.24em",
                color: "#FCEAC2",
                textShadow: "0 0 14px rgba(246, 208, 138, 0.45)",
              }}
            >
              此刻
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 13,
                letterSpacing: "0.28em",
                color: "rgba(232, 204, 154, 0.82)",
              }}
            >
              · FOOTHOLD
            </span>
          </div>
        </div>
      </div>

      {/* 左上安全区 TIASAILE 品牌角标：自然唤醒并甩出 G¹ 金星轨弧线接棒第四幕 */}
      {badgeOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            left: V_CAT_BADGE_PT[0] - 24,
            top: V_CAT_BADGE_PT[1] - 24,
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
