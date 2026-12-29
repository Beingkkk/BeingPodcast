import React from "react";
import { AbsoluteFill, Easing, Img, staticFile, useVideoConfig } from "remotion";
import { FONT_MONO, FONT_SERIF } from "./fonts";

export const EASE_EDITORIAL = Easing.bezier(0.16, 1, 0.3, 1);

export function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function prog(frame: number, start: number, end: number): number {
  if (end <= start) return frame >= end ? 1 : 0;
  return clamp01((frame - start) / (end - start));
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

export function easeOut(t: number): number {
  return EASE_EDITORIAL(clamp01(t));
}

export function easeInOut(t: number): number {
  return Easing.inOut(Easing.cubic)(clamp01(t));
}

/** 全片统一极轻静态编织亚麻肌理（零逐帧 CPU feTurbulence 重算） */
export const LinenAtmosphereOverlay: React.FC<{
  opacity?: number;
}> = ({ opacity = 0.038 }) => (
  <svg
    style={{
      position: "absolute",
      inset: 0,
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      opacity,
      mixBlendMode: "overlay",
    }}
  >
    <defs>
      <pattern id="sw-film-linen" width="8" height="8" patternUnits="userSpaceOnUse">
        <path d="M 0 2 H 8 M 0 6 H 8" stroke="#F7EFE0" strokeWidth="0.6" strokeOpacity="0.45" />
        <path d="M 2 0 V 8 M 6 0 V 8" stroke="#E8DBC4" strokeWidth="0.5" strokeOpacity="0.32" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#sw-film-linen)" />
  </svg>
);

export const FourPointStar: React.FC<{
  x: number;
  y: number;
  r?: number;
  fill?: string;
  opacity?: number;
}> = ({ x, y, r = 9, fill = "#DFC184", opacity = 0.85 }) => (
  <path
    transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
    d={`M 0 ${-r} Q ${r * 0.14} ${-r * 0.14} ${r} 0 Q ${r * 0.14} ${r * 0.14} 0 ${r} Q ${-r * 0.14} ${r * 0.14} ${-r} 0 Q ${-r * 0.14} ${-r * 0.14} 0 ${-r} Z`}
    fill={fill}
    opacity={opacity}
  />
);

/** 无框暗房展签（边缘轻落，绝不遮挡正文与油画） */
export const DarkroomExhibitTag: React.FC<{
  frame: number;
  indexLabel: string;
  title: string;
  enterFrame: number;
  exitFrame: number;
  position: { top: number; left?: number; right?: number };
}> = ({ frame, indexLabel, title, enterFrame, exitFrame, position }) => {
  if (frame < enterFrame || frame > exitFrame) return null;
  const inP = easeOut(prog(frame, enterFrame, enterFrame + 22));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 18, exitFrame));
  const opacity = Math.min(inP, outP);
  if (opacity <= 0.004) return null;

  const isRight = position.right !== undefined;
  const shiftY = mix(6, 0, inP);
  const lineW = mix(0, 34, inP);

  return (
    <div
      style={{
        position: "absolute",
        top: position.top,
        left: position.left,
        right: position.right,
        display: "flex",
        flexDirection: "column",
        alignItems: isRight ? "flex-end" : "flex-start",
        gap: 6,
        opacity,
        transform: `translate3d(0, ${shiftY.toFixed(3)}px, 0)`,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            width: 5,
            height: 5,
            borderRadius: 99,
            backgroundColor: "rgba(232, 200, 140, 0.9)",
            boxShadow: "0 0 10px rgba(232, 200, 140, 0.55)",
          }}
        />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 12,
            letterSpacing: "0.26em",
            color: "rgba(228, 200, 148, 0.78)",
          }}
        >
          {indexLabel}
        </span>
        <div
          style={{
            width: Number(lineW.toFixed(2)),
            height: 1,
            background: "rgba(228, 200, 148, 0.42)",
          }}
        />
        <span
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 19,
            fontWeight: 400,
            letterSpacing: "0.14em",
            color: "rgba(248, 242, 230, 0.92)",
            textShadow: "0 2px 16px rgba(4, 6, 12, 0.92)",
          }}
        >
          {title}
        </span>
      </div>
    </div>
  );
};

/** 美术馆级极克制底部羽化字幕条（兼容 16:9 横屏与 9:16 竖屏安全区抬升） */
export const MuseumWhisperCaption: React.FC<{
  text: string;
  opacity: number;
  sub?: string;
  bottomOffset?: number;
  fontSize?: number;
  maxWidth?: number;
}> = ({ text, opacity, sub, bottomOffset = 0, fontSize = 27, maxWidth }) => {
  if (opacity <= 0.004 || !text) return null;
  const liftY = mix(8, 0, opacity);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: bottomOffset,
        height: 176,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-end",
        paddingBottom: 36,
        paddingLeft: maxWidth ? 24 : 0,
        paddingRight: maxWidth ? 24 : 0,
        gap: 6,
        opacity,
        background:
          bottomOffset > 0
            ? "linear-gradient(to top, rgba(7, 8, 12, 0.88) 0%, rgba(7, 8, 12, 0.56) 52%, rgba(7, 8, 12, 0) 100%)"
            : "linear-gradient(to top, rgba(7, 8, 12, 0.95) 0%, rgba(7, 8, 12, 0.78) 46%, rgba(7, 8, 12, 0) 100%)",
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          fontFamily: FONT_SERIF,
          fontSize,
          fontWeight: 400,
          lineHeight: 1.48,
          letterSpacing: "0.14em",
          maxWidth,
          textAlign: "center",
          color: "rgba(250, 245, 234, 0.97)",
          textShadow: "0 2px 22px rgba(4, 6, 12, 0.98), 0 0 12px rgba(4, 6, 12, 0.85)",
          transform: `translate3d(0, ${liftY.toFixed(2)}px, 0)`,
        }}
      >
        {text}
      </span>
      {sub && (
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: "0.26em",
            color: "rgba(226, 206, 170, 0.56)",
          }}
        >
          {sub}
        </span>
      )}
    </div>
  );
};

/** www.being.net.ai 同源「建筑师星璇结构」动态层（自动适配 16:9 / 9:16 画幅） */
export const CelestialSpiralLayer: React.FC<{
  frame: number;
  traceProgress: number;
  opacity: number;
  cx?: number;
  cy?: number;
  scale?: number;
}> = ({ frame, traceProgress, opacity, cx = 1120, cy = 530, scale = 1 }) => {
  const { width: W, height: H } = useVideoConfig();
  if (opacity <= 0.004) return null;
  const p = clamp01(traceProgress);
  const driftDeg = frame * 0.055;
  const counterDeg = -frame * 0.038;

  const orbitPt = (rx: number, ry: number, rotDeg: number, angleDeg: number) => {
    const a = (angleDeg * Math.PI) / 180;
    const t = (rotDeg * Math.PI) / 180;
    const lx = rx * scale * Math.cos(a);
    const ly = ry * scale * Math.sin(a);
    return {
      x: cx + lx * Math.cos(t) - ly * Math.sin(t),
      y: cy + lx * Math.sin(t) + ly * Math.cos(t),
    };
  };

  const starPts = [
    { ...orbitPt(690, 268, -17, -142 + driftDeg * 1.2), r: 10, op: 0.9 },
    { ...orbitPt(690, 268, -17, -42 + driftDeg * 1.2), r: 11, op: 0.92 },
    { ...orbitPt(690, 268, -17, 18 + driftDeg * 1.2), r: 8.5, op: 0.78 },
    { ...orbitPt(690, 268, -17, 128 + driftDeg * 1.2), r: 9.5, op: 0.85 },
    { ...orbitPt(520, 445, 11, -74 + counterDeg * 1.4), r: 8, op: 0.72 },
    { ...orbitPt(520, 445, 11, 66 + counterDeg * 1.4), r: 7.5, op: 0.68 },
  ];

  const beadPts = [
    orbitPt(690, 268, -17, -110 + driftDeg),
    orbitPt(690, 268, -17, -76 + driftDeg),
    orbitPt(690, 268, -17, -12 + driftDeg),
    orbitPt(690, 268, -17, 56 + driftDeg),
    orbitPt(690, 268, -17, 94 + driftDeg),
    orbitPt(690, 268, -17, 165 + driftDeg),
    orbitPt(520, 445, 11, -135 + counterDeg),
    orbitPt(520, 445, 11, -24 + counterDeg),
    orbitPt(520, 445, 11, 112 + counterDeg),
    orbitPt(365, 365, 0, -52 + driftDeg * 0.9),
    orbitPt(365, 365, 0, 148 + driftDeg * 0.9),
  ];

  const beadOp = easeOut(prog(p, 0.35, 0.9));

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        opacity,
      }}
    >
      <defs>
        <linearGradient id="sw-spiral-gold" x1="18%" y1="35%" x2="96%" y2="55%">
          <stop offset="0%" stopColor="rgba(248, 224, 174, 0.22)" />
          <stop offset="42%" stopColor="rgba(226, 194, 132, 0.56)" />
          <stop offset="100%" stopColor="rgba(218, 182, 116, 0.74)" />
        </linearGradient>
        <linearGradient id="sw-spiral-ivory" x1="15%" y1="50%" x2="95%" y2="50%">
          <stop offset="0%" stopColor="rgba(232, 226, 212, 0.10)" />
          <stop offset="48%" stopColor="rgba(224, 218, 204, 0.26)" />
          <stop offset="100%" stopColor="rgba(218, 214, 204, 0.34)" />
        </linearGradient>
        <radialGradient id="sw-spiral-glow" cx={`${((cx / W) * 100).toFixed(1)}%`} cy={`${((cy / H) * 100).toFixed(1)}%`} r="42%">
          <stop offset="0%" stopColor="rgba(232, 198, 136, 0.10)" />
          <stop offset="65%" stopColor="rgba(128, 162, 198, 0.03)" />
          <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
        </radialGradient>
      </defs>

      <rect width={W} height={H} fill="url(#sw-spiral-glow)" />

      <g fill="none">
        <circle
          cx={cx}
          cy={cy}
          r={365 * scale}
          stroke="url(#sw-spiral-ivory)"
          strokeWidth="1.05"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - easeOut(prog(p, 0.0, 0.65))}
        />
        <circle
          cx={cx}
          cy={cy}
          r={478 * scale}
          stroke="url(#sw-spiral-ivory)"
          strokeWidth="0.85"
          strokeDasharray="2 10"
          opacity={0.72 * easeOut(prog(p, 0.15, 0.85))}
          transform={`rotate(${(driftDeg * 0.5).toFixed(2)} ${cx} ${cy})`}
        />
        <ellipse
          cx={cx}
          cy={cy}
          rx={690 * scale}
          ry={268 * scale}
          transform={`rotate(-17 ${cx} ${cy})`}
          stroke="url(#sw-spiral-gold)"
          strokeWidth="1.45"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - easeOut(prog(p, 0.05, 0.78))}
        />
        <ellipse
          cx={cx}
          cy={cy}
          rx={732 * scale}
          ry={292 * scale}
          transform={`rotate(-17 ${cx} ${cy})`}
          stroke="url(#sw-spiral-gold)"
          strokeWidth="0.75"
          strokeDasharray="3 12"
          opacity={0.58 * easeOut(prog(p, 0.22, 0.92))}
        />
        <ellipse
          cx={cx}
          cy={cy}
          rx={520 * scale}
          ry={445 * scale}
          transform={`rotate(11 ${cx} ${cy})`}
          stroke="url(#sw-spiral-ivory)"
          strokeWidth="0.95"
          opacity="0.82"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - easeOut(prog(p, 0.12, 0.88))}
        />
        <path
          d={`M ${cx - 560 * scale} ${cy + 260 * scale} C ${cx - 320 * scale} ${cy - 360 * scale}, ${cx + 420 * scale} ${cy - 390 * scale}, ${cx + 580 * scale} ${cy - 40 * scale}`}
          stroke="url(#sw-spiral-gold)"
          strokeWidth="0.9"
          opacity="0.48"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - easeOut(prog(p, 0.25, 0.95))}
        />
        <path
          d={`M ${cx + 540 * scale} ${cy + 280 * scale} C ${cx + 210 * scale} ${cy + 420 * scale}, ${cx - 420 * scale} ${cy + 220 * scale}, ${cx - 610 * scale} ${cy - 180 * scale}`}
          stroke="url(#sw-spiral-ivory)"
          strokeWidth="0.85"
          opacity="0.38"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - easeOut(prog(p, 0.3, 1.0))}
        />
      </g>

      {beadOp > 0.01 && (
        <g opacity={beadOp}>
          {beadPts.map((pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={idx % 3 === 0 ? 3.2 : 2.1}
              fill={idx % 2 === 0 ? "#DFC184" : "#E8E2D4"}
              opacity={idx % 2 === 0 ? 0.78 : 0.45}
            />
          ))}
          {starPts.map((s, idx) => (
            <FourPointStar key={idx} x={s.x} y={s.y} r={s.r} opacity={s.op} />
          ))}
        </g>
      )}
    </svg>
  );
};

/** 高光刮刀笔触溶流动态遮罩容器（支持 rtl / ltr / diag / up，锁锚防漂移，自适应横竖画幅，完成即旁路） */
export const ImpastoRevealWrapper: React.FC<{
  id: string;
  progress: number;
  direction?: "rtl" | "ltr" | "diag" | "up";
  seed?: number;
  glowColor?: string;
  children: React.ReactNode;
}> = ({
  id,
  progress,
  direction = "rtl",
  seed = 29,
  glowColor = "rgba(255, 232, 188, 0.28)",
  children,
}) => {
  const { width: W, height: H } = useVideoConfig();
  const p = clamp01(progress);
  if (p <= 0.001) return null;
  if (p >= 0.999) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  const eased = easeInOut(p);
  let frontX = 0;
  let frontY = 0;
  let shape: React.ReactNode = null;
  let glowStyle: React.CSSProperties = {};

  if (direction === "rtl") {
    frontX = mix(W + 360, -340, eased);
    shape = (
      <>
        <polygon
          points={`${frontX + 60},-180 ${W + 400},-180 ${W + 400},${H + 180} ${frontX - 110},${H + 180} ${frontX + 10},${Math.round(H * 0.63)} ${frontX + 120},${Math.round(H * 0.31)}`}
          fill="white"
        />
        <path d={`M ${frontX + 340} ${Math.round(H * 0.31)} L ${frontX - 240} ${Math.round(H * 0.39)}`} stroke="white" strokeWidth="104" strokeLinecap="round" />
        <path d={`M ${frontX + 310} ${Math.round(H * 0.62)} L ${frontX - 290} ${Math.round(H * 0.68)}`} stroke="white" strokeWidth="136" strokeLinecap="round" />
      </>
    );
    const glowPct = (frontX / W) * 100;
    glowStyle = {
      background: `radial-gradient(ellipse 30% 76% at ${glowPct.toFixed(1)}% 50%, ${glowColor} 0%, rgba(0,0,0,0) 76%)`,
    };
  } else if (direction === "ltr") {
    frontX = mix(-360, W + 360, eased);
    shape = (
      <>
        <polygon
          points={`-360,-180 ${frontX + 110},-180 ${frontX - 20},${Math.round(H * 0.39)} ${frontX + 90},${Math.round(H * 0.70)} ${frontX - 80},${H + 180} -360,${H + 180}`}
          fill="white"
        />
        <path d={`M ${frontX - 320} ${Math.round(H * 0.31)} L ${frontX + 260} ${Math.round(H * 0.38)}`} stroke="white" strokeWidth="108" strokeLinecap="round" />
        <path d={`M ${frontX - 290} ${Math.round(H * 0.65)} L ${frontX + 280} ${Math.round(H * 0.60)}`} stroke="white" strokeWidth="128" strokeLinecap="round" />
      </>
    );
    const glowPct = (frontX / W) * 100;
    glowStyle = {
      background: `radial-gradient(ellipse 30% 76% at ${glowPct.toFixed(1)}% 50%, ${glowColor} 0%, rgba(0,0,0,0) 76%)`,
    };
  } else if (direction === "diag") {
    const skew = Math.round(H * 0.48);
    const t = mix(-420, W + skew + 440, eased);
    shape = (
      <>
        <polygon points={`-400,-300 ${t},-300 ${t - skew},${H + 300} -400,${H + 300}`} fill="white" />
        <path d={`M ${t - 260} ${Math.round(H * 0.24)} L ${t + 260} ${Math.round(H * 0.11)}`} stroke="white" strokeWidth="112" strokeLinecap="round" />
        <path d={`M ${t - Math.round(skew * 0.92)} ${Math.round(H * 0.70)} L ${t + 90} ${Math.round(H * 0.59)}`} stroke="white" strokeWidth="128" strokeLinecap="round" />
      </>
    );
    const glowPct = ((t - skew * 0.46) / W) * 100;
    glowStyle = {
      background: `radial-gradient(ellipse 34% 78% at ${glowPct.toFixed(1)}% 48%, ${glowColor} 0%, rgba(0,0,0,0) 76%)`,
    };
  } else {
    frontY = mix(H + 300, -340, eased);
    shape = (
      <>
        <polygon
          points={`-200,${frontY + 40} ${Math.round(W * 0.35)},${frontY - 80} ${Math.round(W * 0.70)},${frontY + 20} ${W + 200},${frontY - 60} ${W + 200},${H + 300} -200,${H + 300}`}
          fill="white"
        />
        <path d={`M ${Math.round(W * 0.20)} ${frontY + 180} L ${Math.round(W * 0.45)} ${frontY - 190}`} stroke="white" strokeWidth="120" strokeLinecap="round" />
        <path d={`M ${Math.round(W * 0.61)} ${frontY + 200} L ${Math.round(W * 0.81)} ${frontY - 170}`} stroke="white" strokeWidth="120" strokeLinecap="round" />
      </>
    );
    const glowPctY = (frontY / H) * 100;
    glowStyle = {
      background: `radial-gradient(ellipse 76% 32% at 50% ${glowPctY.toFixed(1)}%, ${glowColor} 0%, rgba(0,0,0,0) 76%)`,
    };
  }

  const glowOp = Math.sin(p * Math.PI);

  return (
    <AbsoluteFill>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <defs>
          <filter id={`${id}-knife-flt`} filterUnits="userSpaceOnUse" x="-200" y="-200" width={W + 400} height={H + 400}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency={direction === "up" ? "0.028 0.010" : "0.008 0.042"}
              numOctaves="4"
              seed={seed}
              result="streak"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="streak"
              scale="180"
              xChannelSelector="R"
              yChannelSelector="G"
              result="knifeEdge"
            />
            <feGaussianBlur in="knifeEdge" stdDeviation="3.4" />
          </filter>
          <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <rect width={W} height={H} fill="black" />
            <g filter={`url(#${id}-knife-flt)`}>{shape}</g>
          </mask>
        </defs>
      </svg>

      <AbsoluteFill style={{ WebkitMask: `url(#${id}-mask)`, mask: `url(#${id}-mask)` }}>
        {children}
      </AbsoluteFill>

      {glowOp > 0.02 && (
        <AbsoluteFill
          style={{
            ...glowStyle,
            opacity: glowOp * 0.88,
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// 开场「三层刮刀油画笔触逐笔铺陈」遮罩容器（支持灵活 startFrame / endFrame 时间重映射）
// ============================================================================

type OilBrushStrokeDef = {
  id: string;
  layer: 1 | 2 | 3;
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  width: number;
  start: number;
  end: number;
  sheenColor?: string;
};

const OPENING_OIL_STROKES: OilBrushStrokeDef[] = [
  { id: "l1a", layer: 1, x0: 80, y0: 360, cx: 480, cy: 560, x1: 940, y1: 780, width: 320, start: 82, end: 118 },
  { id: "l1b", layer: 1, x0: -100, y0: 520, cx: 240, cy: 760, x1: 680, y1: 1020, width: 340, start: 90, end: 126 },
  { id: "l1c", layer: 1, x0: 320, y0: 30, cx: 820, cy: 170, x1: 1380, y1: 310, width: 310, start: 96, end: 134 },
  { id: "l1d", layer: 1, x0: 140, y0: 930, cx: 680, cy: 870, x1: 1280, y1: 840, width: 330, start: 104, end: 142 },
  { id: "l1e", layer: 1, x0: 540, y0: 210, cx: 920, cy: 360, x1: 1320, y1: 520, width: 290, start: 112, end: 148 },
  { id: "l1f", layer: 1, x0: 1120, y0: 140, cx: 1520, cy: 480, x1: 1960, y1: 860, width: 420, start: 120, end: 156 },

  { id: "l2a", layer: 2, x0: -60, y0: 40, cx: 250, cy: 160, x1: 580, y1: 295, width: 260, start: 124, end: 156, sheenColor: "rgba(255, 240, 206, 0.30)" },
  { id: "l2b", layer: 2, x0: -40, y0: -20, cx: 340, cy: 40, x1: 720, y1: 140, width: 250, start: 131, end: 162, sheenColor: "rgba(255, 236, 198, 0.24)" },
  { id: "l2c", layer: 2, x0: 140, y0: 390, cx: 390, cy: 235, x1: 660, y1: 105, width: 245, start: 138, end: 168, sheenColor: "rgba(252, 232, 190, 0.26)" },
  { id: "l2d", layer: 2, x0: -80, y0: 230, cx: 205, cy: 365, x1: 520, y1: 505, width: 265, start: 145, end: 175, sheenColor: "rgba(248, 222, 174, 0.26)" },
  { id: "l2e", layer: 2, x0: 280, y0: 195, cx: 610, cy: 350, x1: 960, y1: 495, width: 260, start: 152, end: 184, sheenColor: "rgba(255, 238, 200, 0.30)" },
  { id: "l2f", layer: 2, x0: -80, y0: 430, cx: 210, cy: 560, x1: 540, y1: 690, width: 270, start: 160, end: 190, sheenColor: "rgba(242, 210, 158, 0.22)" },
  { id: "l2g", layer: 2, x0: 530, y0: 365, cx: 830, cy: 485, x1: 1140, y1: 595, width: 255, start: 167, end: 198, sheenColor: "rgba(255, 242, 210, 0.30)" },
  { id: "l2h", layer: 2, x0: 430, y0: 635, cx: 690, cy: 470, x1: 970, y1: 310, width: 245, start: 175, end: 205, sheenColor: "rgba(244, 210, 154, 0.24)" },
  { id: "l2i", layer: 2, x0: 260, y0: 485, cx: 565, cy: 640, x1: 880, y1: 790, width: 260, start: 183, end: 213, sheenColor: "rgba(238, 198, 138, 0.24)" },
  { id: "l2j", layer: 2, x0: 810, y0: 455, cx: 1105, cy: 560, x1: 1420, y1: 670, width: 250, start: 191, end: 221, sheenColor: "rgba(250, 226, 182, 0.26)" },
  { id: "l2k", layer: 2, x0: -60, y0: 710, cx: 310, cy: 860, x1: 720, y1: 990, width: 280, start: 196, end: 225 },

  { id: "l3a", layer: 3, x0: 190, y0: 595, cx: 485, cy: 505, x1: 790, y1: 420, width: 235, start: 202, end: 230, sheenColor: "rgba(206, 192, 236, 0.22)" },
  { id: "l3b", layer: 3, x0: 710, y0: 235, cx: 1030, cy: 320, x1: 1360, y1: 410, width: 250, start: 209, end: 237, sheenColor: "rgba(186, 214, 236, 0.22)" },
  { id: "l3c", layer: 3, x0: 980, y0: 505, cx: 1300, cy: 575, x1: 1640, y1: 650, width: 260, start: 217, end: 245, sheenColor: "rgba(246, 192, 166, 0.24)" },
  { id: "l3d", layer: 3, x0: 960, y0: 10, cx: 1480, cy: 130, x1: 2020, y1: 310, width: 340, start: 224, end: 252 },
  { id: "l3e", layer: 3, x0: 1240, y0: 320, cx: 1620, cy: 540, x1: 2020, y1: 740, width: 360, start: 231, end: 259 },
  { id: "l3f", layer: 3, x0: -80, y0: 960, cx: 560, cy: 1040, x1: 1240, y1: 1050, width: 340, start: 236, end: 264 },
  { id: "l3g", layer: 3, x0: 1020, y0: 820, cx: 1520, cy: 960, x1: 2020, y1: 1060, width: 380, start: 240, end: 268 },
];

function quadPointAndAngle(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number,
): { x: number; y: number; angleDeg: number } {
  const u = 1 - t;
  const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
  const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
  const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx);
  const dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
  return { x, y, angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

function offsetQuadPath(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  offset: number,
): string {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  return `M ${(x0 + nx * offset).toFixed(1)} ${(y0 + ny * offset).toFixed(1)} Q ${(cx + nx * offset).toFixed(1)} ${(cy + ny * offset).toFixed(1)} ${(x1 + nx * offset).toFixed(1)} ${(y1 + ny * offset).toFixed(1)}`;
}

export const OpeningOilBrushReveal: React.FC<{
  frame: number;
  /** 笔触起笔帧（默认 82，对应 V8.4） */
  startFrame?: number;
  /** 笔触完全封口旁路帧（默认 276，对应 V8.4） */
  endFrame?: number;
  showOrbitSpark?: boolean;
  /** 可选：自定义遮罩画布尺寸（缺省自动取 useVideoConfig()，适配 16:9 与 9:16 局部或全屏） */
  canvasWidth?: number;
  canvasHeight?: number;
  idPrefix?: string;
  /** 可选：铺在油画遮罩底层的自定义暗底松节油薄涂/斜光雾氛围层（零切缝承接笔触起笔） */
  underwashLayer?: React.ReactNode;
  children: React.ReactNode;
}> = ({
  frame,
  startFrame = 82,
  endFrame = 276,
  showOrbitSpark = true,
  canvasWidth,
  canvasHeight,
  idPrefix = "sw-open-oil",
  underwashLayer,
  children,
}) => {
  const vc = useVideoConfig();
  const W = canvasWidth ?? vc.width;
  const H = canvasHeight ?? vc.height;
  const sx = W / 1920;
  const sy = H / 1080;
  const swScale = Math.max(sx, sy);

  if (frame >= endFrame) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  // 将 [startFrame, endFrame] 映射到原始标准区间 [82, 276]
  const normFrame =
    frame < startFrame
      ? 0
      : 82 + ((frame - startFrame) / Math.max(1, endFrame - startFrame)) * (276 - 82);

  const sealOp = easeInOut(prog(normFrame, 246, 274));
  const underwashOp = easeInOut(prog(normFrame, 90, 200)) * 0.19;
  const sparkT = showOrbitSpark ? prog(normFrame, 148, 186) : 0;
  const sparkOp = sparkT > 0.002 && sparkT < 0.998 ? Math.sin(sparkT * Math.PI) * 0.62 : 0;

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 76% 74% at 32% 40%, #151E30 0%, #0C1220 52%, #070B13 100%)",
        }}
      />
      <svg
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          opacity: 0.065,
          mixBlendMode: "overlay",
          pointerEvents: "none",
        }}
      >
        <defs>
          <pattern id={`${idPrefix}-raw-linen`} width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 2 H 8 M 0 6 H 8" stroke="#F7EFE0" strokeWidth="0.6" strokeOpacity="0.45" />
            <path d="M 2 0 V 8 M 6 0 V 8" stroke="#E8DBC4" strokeWidth="0.5" strokeOpacity="0.34" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${idPrefix}-raw-linen)`} />
      </svg>

      {underwashLayer}
      {underwashOp > 0.004 && <AbsoluteFill style={{ opacity: underwashOp }}>{children}</AbsoluteFill>}

      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <defs>
          <filter
            id={`${idPrefix}-bristle-flt`}
            filterUnits="userSpaceOnUse"
            x="-140"
            y="-140"
            width={W + 280}
            height={H + 280}
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.010 0.036"
              numOctaves="4"
              seed="42"
              result="bristleNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="bristleNoise"
              scale="64"
              xChannelSelector="R"
              yChannelSelector="G"
              result="impastoEdge"
            />
            <feGaussianBlur in="impastoEdge" stdDeviation="1.6" />
          </filter>

          <mask id={`${idPrefix}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <rect width={W} height={H} fill="black" />
            <g filter={`url(#${idPrefix}-bristle-flt)`} fill="none" stroke="white">
              {OPENING_OIL_STROKES.map((st) => {
                const rawP = prog(normFrame, st.start, st.end);
                if (rawP <= 0.002) return null;
                const mainP = easeOut(rawP);
                const leadP = easeOut(clamp01(rawP * 1.08));
                const lagP = easeOut(clamp01((rawP - 0.06) / 0.94));
                const x0 = st.x0 * sx;
                const y0 = st.y0 * sy;
                const cx = st.cx * sx;
                const cy = st.cy * sy;
                const x1 = st.x1 * sx;
                const y1 = st.y1 * sy;
                const sw = st.width * swScale;
                const mainD = `M ${x0.toFixed(1)} ${y0.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
                const upperD = offsetQuadPath(x0, y0, cx, cy, x1, y1, sw * 0.34);
                const lowerD = offsetQuadPath(x0, y0, cx, cy, x1, y1, -sw * 0.34);
                return (
                  <g key={st.id}>
                    <path
                      d={mainD}
                      strokeWidth={sw}
                      strokeLinecap="butt"
                      pathLength={1}
                      strokeDasharray={1}
                      strokeDashoffset={1 - mainP}
                    />
                    <path
                      d={upperD}
                      strokeWidth={sw * 0.28}
                      strokeLinecap="butt"
                      opacity={0.92}
                      pathLength={1}
                      strokeDasharray={1}
                      strokeDashoffset={1 - leadP}
                    />
                    {lagP > 0.002 && (
                      <path
                        d={lowerD}
                        strokeWidth={sw * 0.26}
                        strokeLinecap="butt"
                        opacity={0.88}
                        pathLength={1}
                        strokeDasharray={1}
                        strokeDashoffset={1 - lagP}
                      />
                    )}
                  </g>
                );
              })}
            </g>
            {sealOp > 0.002 && <rect width={W} height={H} fill="white" opacity={sealOp} />}
          </mask>
        </defs>
      </svg>

      <AbsoluteFill style={{ WebkitMask: `url(#${idPrefix}-mask)`, mask: `url(#${idPrefix}-mask)` }}>
        {children}

        <svg
          viewBox={`0 0 ${W} ${H}`}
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
            <radialGradient id={`${idPrefix}-wet-sheen-warm`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 244, 214, 0.72)" />
              <stop offset="48%" stopColor="rgba(246, 216, 162, 0.28)" />
              <stop offset="100%" stopColor="rgba(246, 216, 162, 0)" />
            </radialGradient>
            <radialGradient id={`${idPrefix}-wet-sheen-cool`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(224, 216, 248, 0.58)" />
              <stop offset="50%" stopColor="rgba(182, 206, 238, 0.22)" />
              <stop offset="100%" stopColor="rgba(182, 206, 238, 0)" />
            </radialGradient>
          </defs>
          {OPENING_OIL_STROKES.map((st) => {
            if (!st.sheenColor) return null;
            const rawP = prog(normFrame, st.start, st.end);
            if (rawP <= 0.02 || rawP >= 0.98) return null;
            const t = easeOut(rawP);
            const { x, y, angleDeg } = quadPointAndAngle(
              st.x0 * sx,
              st.y0 * sy,
              st.cx * sx,
              st.cy * sy,
              st.x1 * sx,
              st.y1 * sy,
              t,
            );
            const sheenOp = Math.sin(rawP * Math.PI) * (st.layer === 2 ? 0.28 : 0.20);
            const sw = st.width * swScale;
            return (
              <ellipse
                key={`sh-${st.id}`}
                cx={0}
                cy={0}
                rx={sw * 0.34}
                ry={sw * 0.68}
                transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angleDeg.toFixed(1)})`}
                fill={st.layer === 2 ? `url(#${idPrefix}-wet-sheen-warm)` : `url(#${idPrefix}-wet-sheen-cool)`}
                opacity={sheenOp}
              />
            );
          })}
        </svg>
      </AbsoluteFill>

      {sparkOp > 0.005 && (
        <svg
          viewBox={`0 0 ${W} ${H}`}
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
            <radialGradient id={`${idPrefix}-orbit-kiss-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 246, 222, 0.85)" />
              <stop offset="46%" stopColor="rgba(244, 212, 152, 0.26)" />
              <stop offset="100%" stopColor="rgba(244, 212, 152, 0)" />
            </radialGradient>
          </defs>
          <g opacity={sparkOp}>
            <circle cx={577 * sx} cy={508 * sy} r={48} fill={`url(#${idPrefix}-orbit-kiss-glow)`} />
            <FourPointStar x={577 * sx} y={508 * sy} r={12 * Math.sin(sparkT * Math.PI)} fill="#FFF4D4" opacity={0.94} />
          </g>
        </svg>
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// 固定品牌终章几何（莫奈光环环绘 + 顶叶真猫变身 TIASAILE 紫金徽章 + 小猫星轨弧线）
// ============================================================================

const CAT_HEAD_PATH =
  "M322.9 218.1 L315 162.8 L359 197.2 A120 120 0 0 1 441 197.2 L485 162.8 L477.1 218.1 A120 120 0 1 1 322.9 218.1 Z";
const CAT_PATH_LEN = 980;
const WREATH_START_DEG = 155;
const WREATH_R = 334;
const EASE_COMET_LAUNCH = Easing.bezier(0.42, 0.0, 0.72, 1.0);
const EASE_WREATH_SWEEP = Easing.bezier(0.22, 0.26, 0.2, 1.0);

function cubicPoint(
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

function buildCcwCirclePath(cx: number, cy: number, r: number, startDeg: number): string {
  const rad0 = (startDeg * Math.PI) / 180;
  const sx = cx + r * Math.cos(rad0);
  const sy = cy + r * Math.sin(rad0);
  const mx = cx - r * Math.cos(rad0);
  const my = cy - r * Math.sin(rad0);
  return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 0 0 ${mx.toFixed(2)} ${my.toFixed(2)} A ${r} ${r} 0 0 0 ${sx.toFixed(2)} ${sy.toFixed(2)}`;
}

/**
 * 官网小猫头像唤醒 + G¹ 精确切线金星轨弧线划入第四幕莫奈光环
 * 支持自定义 startPt / badgeR，默认 V8.4 实测左上 (138, 49) r=21
 */
export const CatBadgeToWreathArc: React.FC<{
  frame: number;
  wakeFrame: number;
  launchFrame: number;
  arriveFrame: number;
  wreathEndFrame: number;
  ringCx?: number;
  ringCy?: number;
  ringR?: number;
  startPt?: [number, number];
  badgeR?: number;
}> = ({
  frame,
  wakeFrame,
  launchFrame,
  arriveFrame,
  wreathEndFrame,
  ringCx = 960,
  ringCy = 416.1,
  ringR = WREATH_R,
  startPt = [138, 49],
  badgeR = 21,
}) => {
  const { width: W, height: H } = useVideoConfig();
  if (frame < wakeFrame - 2 || frame > wreathEndFrame + 14) return null;

  const rScale = ringR / WREATH_R;
  const rad0 = (WREATH_START_DEG * Math.PI) / 180;
  const touchPt: [number, number] = [
    ringCx + ringR * Math.cos(rad0),
    ringCy + ringR * Math.sin(rad0),
  ];
  // 保持末端在切点 155° 处严格沿逆时针切向量 (+0.4226, +0.9063) 射入
  const ctrl2: [number, number] = [touchPt[0] - 105.6 * rScale, touchPt[1] - 226.6 * rScale];
  const ctrl1: [number, number] = [
    startPt[0] + (ctrl2[0] - startPt[0]) * 0.42,
    startPt[1] + Math.max(40, (ctrl2[1] - startPt[1]) * 0.14),
  ];

  const bezierD = `M ${startPt[0]} ${startPt[1]} C ${ctrl1[0].toFixed(1)} ${ctrl1[1].toFixed(1)}, ${ctrl2[0].toFixed(1)} ${ctrl2[1].toFixed(1)}, ${touchPt[0].toFixed(2)} ${touchPt[1].toFixed(2)}`;

  const wakeT = prog(frame, wakeFrame, wakeFrame + 26);
  const wakeEnv = wakeT > 0.002 && wakeT < 0.998 ? Math.sin(wakeT * Math.PI) : 0;
  const wakeRingR = mix(badgeR, badgeR + 17, easeOut(wakeT));
  const blinkPulse =
    frame >= wakeFrame + 3 && frame <= wakeFrame + 19
      ? Math.sin(prog(frame, wakeFrame + 3, wakeFrame + 19) * Math.PI)
      : 0;

  const arcHead = EASE_COMET_LAUNCH(prog(frame, launchFrame, arriveFrame));
  const arcTail = easeInOut(prog(frame, launchFrame + 8, arriveFrame + 6));
  const arcSeg = Math.max(0, arcHead - arcTail);
  const arcFade = 1 - easeInOut(prog(frame, arriveFrame, arriveFrame + 7));

  const isOnArc = frame >= launchFrame && frame <= arriveFrame;
  const isOnWreath = frame > arriveFrame && frame <= wreathEndFrame + 10;
  const sweepP = EASE_WREATH_SWEEP(prog(frame, arriveFrame, wreathEndFrame));
  const curThetaRad = ((WREATH_START_DEG - 360 * sweepP) * Math.PI) / 180;

  let headX = startPt[0];
  let headY = startPt[1];
  let headOp = 0;

  if (isOnArc) {
    [headX, headY] = cubicPoint(startPt, ctrl1, ctrl2, touchPt, arcHead);
    headOp = easeOut(prog(frame, launchFrame, launchFrame + 5));
  } else if (isOnWreath) {
    headX = ringCx + ringR * Math.cos(curThetaRad);
    headY = ringCy + ringR * Math.sin(curThetaRad);
    headOp = 1 - easeInOut(prog(frame, wreathEndFrame - 6, wreathEndFrame + 8));
  }

  const wreathTrailTail = Math.max(0, sweepP - 0.13);
  const wreathTrailSeg = Math.max(0, sweepP - wreathTrailTail);
  const wreathTrailOp = isOnWreath
    ? easeOut(prog(frame, arriveFrame, arriveFrame + 5)) *
      (1 - easeInOut(prog(frame, wreathEndFrame - 6, wreathEndFrame + 8)))
    : 0;
  const circleTrailD = buildCcwCirclePath(ringCx, ringCy, ringR, WREATH_START_DEG);

  const motes: Array<{ x: number; y: number; r: number; op: number }> = [];
  if (headOp > 0.02) {
    for (let i = 1; i <= 4; i++) {
      if (isOnArc) {
        const mt = Math.max(0, arcHead - i * 0.045);
        if (mt > arcTail) {
          const [mx, my] = cubicPoint(startPt, ctrl1, ctrl2, touchPt, mt);
          motes.push({ x: mx, y: my, r: 3.2 - i * 0.45, op: headOp * (0.72 - i * 0.14) });
        }
      } else if (isOnWreath) {
        const mTheta = ((WREATH_START_DEG - 360 * Math.max(0, sweepP - i * 0.024)) * Math.PI) / 180;
        const rJitter = (i % 2 === 0 ? 1 : -1) * (8 + i * 3);
        motes.push({
          x: ringCx + (ringR + rJitter) * Math.cos(mTheta),
          y: ringCy + (ringR + rJitter) * Math.sin(mTheta),
          r: 3.4 - i * 0.45,
          op: headOp * (0.76 - i * 0.14),
        });
      }
    }
  }

  const closeT = prog(frame, wreathEndFrame - 3, wreathEndFrame + 12);
  const closeOp = closeT > 0.002 && closeT < 0.998 ? Math.sin(closeT * Math.PI) * 0.55 : 0;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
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
        <radialGradient id="sw-cat-wake-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 244, 214, 0.92)" />
          <stop offset="38%" stopColor="rgba(218, 184, 118, 0.52)" />
          <stop offset="68%" stopColor="rgba(128, 102, 208, 0.34)" />
          <stop offset="100%" stopColor="rgba(128, 102, 208, 0)" />
        </radialGradient>
        <radialGradient id="sw-comet-head-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 232, 0.98)" />
          <stop offset="32%" stopColor="rgba(248, 218, 152, 0.56)" />
          <stop offset="68%" stopColor="rgba(148, 124, 216, 0.22)" />
          <stop offset="100%" stopColor="rgba(148, 124, 216, 0)" />
        </radialGradient>
        <linearGradient id="sw-arc-stroke-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(156, 132, 224, 0.65)" />
          <stop offset="36%" stopColor="rgba(232, 198, 136, 0.88)" />
          <stop offset="100%" stopColor="rgba(255, 242, 206, 0.96)" />
        </linearGradient>
      </defs>

      {wakeEnv > 0.005 && (
        <g>
          <circle cx={startPt[0]} cy={startPt[1]} r={badgeR * 2.1} fill="url(#sw-cat-wake-glow)" opacity={wakeEnv * 0.68} />
          <circle cx={startPt[0]} cy={startPt[1]} r={wakeRingR} fill="none" stroke="#EAD09A" strokeWidth={1.6} opacity={wakeEnv * 0.86} />
          <circle cx={startPt[0]} cy={startPt[1]} r={badgeR + 1.5} fill="none" stroke="#9B82E0" strokeWidth={2.2} opacity={blinkPulse * 0.78} />
          {blinkPulse > 0.01 && (
            <circle cx={startPt[0]} cy={startPt[1]} r={badgeR - 1} fill="rgba(255, 246, 226, 0.42)" opacity={blinkPulse} />
          )}
          <FourPointStar x={startPt[0] + 19} y={startPt[1] - 17} r={9.5 * wakeEnv} fill="#FCE8BA" opacity={wakeEnv * 0.96} />
          <FourPointStar x={startPt[0] - 18} y={startPt[1] + 15} r={6.8 * wakeEnv} fill="#C8B6F6" opacity={wakeEnv * 0.88} />
          <FourPointStar x={startPt[0] + 24} y={startPt[1] + 10} r={4.8 * blinkPulse} fill="#F4D596" opacity={blinkPulse * 0.84} />
        </g>
      )}

      {arcSeg > 0.002 && arcFade > 0.005 && (
        <g opacity={arcFade}>
          <path
            d={bezierD}
            fill="none"
            stroke="rgba(244, 212, 148, 0.34)"
            strokeWidth={7.5}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${arcSeg.toFixed(5)} 2`}
            strokeDashoffset={(-arcTail).toFixed(5)}
            style={{ filter: "blur(3px)" }}
          />
          <path
            d={bezierD}
            fill="none"
            stroke="url(#sw-arc-stroke-grad)"
            strokeWidth={2.1}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${arcSeg.toFixed(5)} 2`}
            strokeDashoffset={(-arcTail).toFixed(5)}
          />
        </g>
      )}

      {wreathTrailOp > 0.005 && wreathTrailSeg > 0.002 && (
        <g opacity={wreathTrailOp}>
          <path
            d={circleTrailD}
            fill="none"
            stroke="rgba(248, 218, 154, 0.32)"
            strokeWidth={10}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${wreathTrailSeg.toFixed(5)} 2`}
            strokeDashoffset={(-wreathTrailTail).toFixed(5)}
            style={{ filter: "blur(4px)" }}
          />
          <path
            d={circleTrailD}
            fill="none"
            stroke="rgba(255, 240, 204, 0.82)"
            strokeWidth={2.2}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${wreathTrailSeg.toFixed(5)} 2`}
            strokeDashoffset={(-wreathTrailTail).toFixed(5)}
          />
        </g>
      )}

      {headOp > 0.01 && (
        <g opacity={headOp}>
          {motes.map((m, idx) => (
            <circle key={idx} cx={m.x} cy={m.y} r={m.r} fill={idx % 2 === 0 ? "#FCE8BA" : "#D4C2F8"} opacity={m.op} />
          ))}
          <circle cx={headX} cy={headY} r={isOnWreath ? 44 : 34} fill="url(#sw-comet-head-glow)" />
          <FourPointStar x={headX} y={headY} r={isOnWreath ? 13 : 11} fill="#FFF6DE" opacity={0.96} />
        </g>
      )}

      {closeOp > 0.01 && (
        <g opacity={closeOp}>
          <circle cx={touchPt[0]} cy={touchPt[1]} r={56} fill="url(#sw-comet-head-glow)" />
          <FourPointStar x={touchPt[0]} y={touchPt[1]} r={14 * Math.sin(closeT * Math.PI)} fill="#FFF4D6" opacity={0.92} />
        </g>
      )}
    </svg>
  );
};

/** 莫奈夜水碎金油画光环「一笔环绘成圆」遮罩容器（自适应横竖画幅与半径） */
export const MonetWreathBrushReveal: React.FC<{
  frame: number;
  startFrame: number;
  endFrame: number;
  ringCx?: number;
  ringCy?: number;
  ringR?: number;
  children: React.ReactNode;
}> = ({ frame, startFrame, endFrame, ringCx = 960, ringCy = 416.1, ringR = WREATH_R, children }) => {
  const { width: W, height: H } = useVideoConfig();
  if (frame < startFrame) return null;
  if (frame >= endFrame + 8) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  const rScale = ringR / WREATH_R;
  const rawP = prog(frame, startFrame, endFrame);
  const mainP = EASE_WREATH_SWEEP(rawP);
  const innerP = EASE_WREATH_SWEEP(clamp01(rawP * 1.07));
  const midLeadP = EASE_WREATH_SWEEP(clamp01(rawP * 1.04));
  const midLagP = EASE_WREATH_SWEEP(clamp01((rawP - 0.03) / 0.97));
  const outerP = EASE_WREATH_SWEEP(clamp01((rawP - 0.06) / 0.94));
  const sealOp = easeInOut(prog(frame, endFrame - 5, endFrame + 7));

  const mainPath = buildCcwCirclePath(ringCx, ringCy, ringR, WREATH_START_DEG);
  const innerPath = buildCcwCirclePath(ringCx, ringCy, ringR - 46 * rScale, WREATH_START_DEG);
  const midLeadPath = buildCcwCirclePath(ringCx, ringCy, ringR - 18 * rScale, WREATH_START_DEG);
  const midLagPath = buildCcwCirclePath(ringCx, ringCy, ringR + 22 * rScale, WREATH_START_DEG);
  const outerPath = buildCcwCirclePath(ringCx, ringCy, ringR + 48 * rScale, WREATH_START_DEG);

  return (
    <AbsoluteFill>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <defs>
          <filter id="sw-wreath-bristle-flt" filterUnits="userSpaceOnUse" x="-120" y="-120" width={W + 240} height={H + 240}>
            <feTurbulence type="fractalNoise" baseFrequency="0.022 0.022" numOctaves="4" seed="73" result="wreathNoise" />
            <feDisplacementMap in="SourceGraphic" in2="wreathNoise" scale="64" xChannelSelector="R" yChannelSelector="G" result="wreathImpasto" />
            <feGaussianBlur in="wreathImpasto" stdDeviation="4.2" />
          </filter>
          <mask id="sw-wreath-brush-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <rect width={W} height={H} fill="black" />
            <g filter="url(#sw-wreath-bristle-flt)" fill="none" stroke="white">
              {mainP > 0.002 && (
                <path d={mainPath} strokeWidth={206 * rScale} strokeLinecap="butt" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - mainP} />
              )}
              {innerP > 0.002 && (
                <path d={innerPath} strokeWidth={84 * rScale} strokeLinecap="butt" opacity={0.94} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - innerP} />
              )}
              {midLeadP > 0.002 && (
                <path d={midLeadPath} strokeWidth={74 * rScale} strokeLinecap="butt" opacity={0.96} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - midLeadP} />
              )}
              {midLagP > 0.002 && (
                <path d={midLagPath} strokeWidth={76 * rScale} strokeLinecap="butt" opacity={0.92} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - midLagP} />
              )}
              {outerP > 0.002 && (
                <path d={outerPath} strokeWidth={80 * rScale} strokeLinecap="butt" opacity={0.88} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - outerP} />
              )}
            </g>
            {sealOp > 0.002 && <rect width={W} height={H} fill="white" opacity={sealOp} />}
          </mask>
        </defs>
      </svg>

      <AbsoluteFill style={{ WebkitMask: "url(#sw-wreath-brush-mask)", mask: "url(#sw-wreath-brush-mask)" }}>
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** 破壁顶叶真猫 → 精准踩气口变身 TIASAILE 原色紫金徽章 */
export const V8CatToTiasaileHalo: React.FC<{
  frame: number;
  catEnterFrame: number;
  blinkBeatFrame: number;
  morphFrame: number;
  closingTwinkleFrame?: number;
  ringCx?: number;
  ringCy?: number;
  scale?: number;
}> = ({
  frame,
  catEnterFrame,
  blinkBeatFrame,
  morphFrame,
  closingTwinkleFrame,
  ringCx = 960,
  ringCy = 416.1,
  scale = 1,
}) => {
  const appearP = easeInOut(prog(frame, catEnterFrame - 8, catEnterFrame + 16));
  const peekLiftP = easeOut(prog(frame, catEnterFrame, catEnterFrame + 32));
  const traceP = easeInOut(prog(frame, morphFrame, morphFrame + 24));
  const morphP = easeInOut(prog(frame, morphFrame + 10, morphFrame + 36));
  const dockP = easeInOut(prog(frame, morphFrame + 26, morphFrame + 56));

  const bStart = blinkBeatFrame - 12;
  const bEnd = blinkBeatFrame + 10;
  let exactCatIdx = 0;
  if (frame <= catEnterFrame) {
    exactCatIdx = 0;
  } else if (frame <= bStart) {
    exactCatIdx = mix(0, 40, prog(frame, catEnterFrame, bStart));
  } else if (frame <= bEnd) {
    exactCatIdx = mix(40, 60, prog(frame, bStart, bEnd));
  } else if (frame <= morphFrame) {
    exactCatIdx = mix(60, 122, prog(frame, bEnd, morphFrame));
  } else {
    exactCatIdx = mix(122, 149, prog(frame, morphFrame, morphFrame + 36));
  }
  const catFrameIdx = Math.max(0, Math.min(149, Math.round(exactCatIdx)));
  const catFile = `being-small-world/cat-cameo-v1/f${String(catFrameIdx + 1).padStart(3, "0")}.png`;

  const curD = mix(344 * scale, 202 * scale, dockP);
  const curR = curD / 2;
  const curY = ringCy;

  const catHeadRadiusRatio = 0.42;
  const catHeadR = curD * catHeadRadiusRatio;
  const catBoxSize = catHeadR / 0.312;
  const peekBreakOffset = -curD * 0.03 * peekLiftP * (1 - morphP * 0.65);
  const catImgLeft = curR - catBoxSize * 0.502;
  const catImgTop = curR + peekBreakOffset - catBoxSize * 0.525;

  const catInOp = easeOut(prog(frame, catEnterFrame, catEnterFrame + 14));
  const catOutOp = 1 - easeInOut(prog(frame, morphFrame + 14, morphFrame + 38));
  const catOpacity = catInOp * catOutOp;
  const catGlowLift = prog(frame, morphFrame + 8, morphFrame + 34);

  const logoSvgSizeMatch = curD * (catHeadRadiusRatio / 0.15);
  const logoSvgSizeStd = curD * 1.12;
  const logoScaleT = easeInOut(prog(frame, morphFrame + 14, morphFrame + 42));
  const curLogoSvgSize = mix(logoSvgSizeMatch, logoSvgSizeStd, logoScaleT);
  const svgCenterYOffset = mix(peekBreakOffset - curLogoSvgSize * 0.01875, 0, logoScaleT);

  const morphFlash = Math.sin(prog(frame, morphFrame + 12, morphFrame + 40) * Math.PI);
  const ivoryOp = easeInOut(prog(frame, morphFrame + 18, morphFrame + 44));
  const ringStageOp = appearP * (1 - easeInOut(prog(frame, morphFrame + 20, morphFrame + 42)));
  const finalLogoOp = easeOut(prog(frame, morphFrame + 18, morphFrame + 38));
  const traceGlowOp =
    easeOut(prog(frame, morphFrame, morphFrame + 10)) *
    (1 - easeInOut(prog(frame, morphFrame + 28, morphFrame + 44)));

  const outerHaloRot = (frame - catEnterFrame) * 0.16;
  const maskBox = curD * 2.2;
  const maskCx = curD * 1.1;
  const maskCy = curD * 1.25;
  const catMaskSvg = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 220 220'><defs><filter id='f'><feGaussianBlur stdDeviation='2.4'/></filter></defs><rect x='0' y='0' width='220' height='126' fill='white'/><circle cx='110' cy='125' r='47.2' fill='white' filter='url(#f)'/></svg>`,
  )}")`;

  if (appearP <= 0.004) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: ringCx,
        top: curY,
        width: curD,
        height: curD,
        transform: "translate(-50%, -50%)",
        opacity: appearP,
        pointerEvents: "none",
      }}
    >
      {ivoryOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 999,
            background: "radial-gradient(circle at 34% 28%, #FAF6EE 0%, #EFE5D4 78%, #DFCEB4 100%)",
            boxShadow:
              "0 18px 54px rgba(4, 7, 14, 0.72), 0 0 42px rgba(236, 198, 138, 0.28), 0 0 0 1.2px rgba(255, 248, 236, 0.62), 0 0 0 12px rgba(238, 210, 168, 0.08)",
            opacity: ivoryOp,
            transform: `scale(${mix(0.84, 1.0, ivoryOp).toFixed(4)})`,
          }}
        />
      )}

      {ringStageOp > 0.01 && (
        <svg
          viewBox="0 0 360 360"
          style={{ position: "absolute", inset: -36, width: curD + 72, height: curD + 72, overflow: "visible", opacity: ringStageOp }}
        >
          <g transform={`rotate(${outerHaloRot.toFixed(2)} 180 180)`}>
            <circle cx="180" cy="180" r="154" fill="none" stroke="rgba(242, 212, 160, 0.34)" strokeWidth="1" strokeDasharray="3 11" />
          </g>
          <g transform="rotate(-18 180 184)">
            <path d="M 16 184 A 164 46 0 0 1 344 184" fill="none" stroke="rgba(232, 198, 136, 0.56)" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {catOpacity > 0.005 && (
        <div
          style={{
            position: "absolute",
            left: curR - maskCx,
            top: curR - maskCy,
            width: maskBox,
            height: maskBox,
            opacity: catOpacity,
            WebkitMaskImage: catMaskSvg,
            maskImage: catMaskSvg,
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
          }}
        >
          <Img
            src={staticFile(catFile)}
            style={{
              position: "absolute",
              left: maskCx - curR + catImgLeft,
              top: maskCy - curR + catImgTop,
              width: catBoxSize,
              height: catBoxSize,
              objectFit: "contain",
              filter:
                catGlowLift > 0.01
                  ? `sepia(0.08) saturate(1.08) brightness(${(1.02 + catGlowLift * 0.28).toFixed(3)}) blur(${(catGlowLift * 2.4).toFixed(2)}px) drop-shadow(0 0 ${(22 + catGlowLift * 18).toFixed(1)}px rgba(248, 218, 162, 0.62))`
                  : "sepia(0.08) saturate(1.06) brightness(1.02) drop-shadow(0 0 22px rgba(244, 208, 146, 0.34)) drop-shadow(0 12px 26px rgba(4, 7, 14, 0.72))",
            }}
          />
        </div>
      )}

      {ringStageOp > 0.01 && (
        <svg
          viewBox="0 0 360 360"
          style={{ position: "absolute", inset: -36, width: curD + 72, height: curD + 72, overflow: "visible", opacity: ringStageOp }}
        >
          <g transform="rotate(-18 180 184)">
            <path d="M 16 184 A 164 46 0 0 0 344 184" fill="none" stroke="rgba(240, 210, 152, 0.84)" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {traceGlowOp > 0.01 && (
        <svg
          viewBox="0 0 800 800"
          style={{
            position: "absolute",
            left: curR - curLogoSvgSize / 2,
            top: curR + svgCenterYOffset - curLogoSvgSize / 2,
            width: curLogoSvgSize,
            height: curLogoSvgSize,
            overflow: "visible",
            opacity: traceGlowOp,
          }}
        >
          <g transform="translate(0, 105)">
            <path
              d={CAT_HEAD_PATH}
              fill="none"
              stroke="#FAE2B4"
              strokeWidth={22}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={CAT_PATH_LEN}
              strokeDashoffset={(1 - traceP) * CAT_PATH_LEN}
              style={{ filter: "blur(3px) drop-shadow(0 0 18px rgba(250, 222, 166, 0.92))" }}
              opacity={0.72}
            />
            <path
              d={CAT_HEAD_PATH}
              fill="none"
              stroke="#6B56B2"
              strokeWidth={8}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={CAT_PATH_LEN}
              strokeDashoffset={(1 - traceP) * CAT_PATH_LEN}
              opacity={0.9}
            />
          </g>
        </svg>
      )}

      {finalLogoOp > 0.005 && (
        <svg
          viewBox="0 0 800 800"
          style={{
            position: "absolute",
            left: curR - curLogoSvgSize / 2,
            top: curR + svgCenterYOffset - curLogoSvgSize / 2,
            width: curLogoSvgSize,
            height: curLogoSvgSize,
            overflow: "visible",
            opacity: finalLogoOp,
          }}
        >
          <defs>
            <mask id="sw-tiasaile-behind" maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="800">
              <rect width="800" height="800" fill="#FFFFFF" />
              <circle cx="400" cy="310" r="136" fill="#000000" />
            </mask>
            <radialGradient id="sw-tiasaile-star-glint" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(218, 164, 62, 0.72)" />
              <stop offset="46%" stopColor="rgba(212, 175, 106, 0.34)" />
              <stop offset="100%" stopColor="rgba(212, 175, 106, 0)" />
            </radialGradient>
          </defs>
          <g transform="translate(0, 105)">
            <g fill="#D4AF6A">
              {[
                { x: 180, y: 170, baseScale: 1.0, offset: 0 },
                { x: 628, y: 188, baseScale: 0.75, offset: 14 },
                { x: 602, y: 430, baseScale: 0.6, offset: 28 },
              ].map((st, idx) => {
                const twRaw =
                  closingTwinkleFrame !== undefined
                    ? prog(frame, closingTwinkleFrame + st.offset, closingTwinkleFrame + st.offset + 36)
                    : 0;
                const tw = twRaw > 0.002 && twRaw < 0.998 ? Math.sin(twRaw * Math.PI) : 0;
                const s = st.baseScale * (1 + 0.68 * tw);
                return (
                  <g key={idx} transform={`translate(${st.x},${st.y})`}>
                    {tw > 0.01 && (
                      <circle cx={0} cy={0} r={38 * st.baseScale * (0.75 + 0.5 * tw)} fill="url(#sw-tiasaile-star-glint)" opacity={tw * 0.85} />
                    )}
                    <path
                      transform={`scale(${s.toFixed(4)})`}
                      d="M0 -12 C1.4 -3.6 3.6 -1.4 12 0 C3.6 1.4 1.4 3.6 0 12 C-1.4 3.6 -3.6 1.4 -12 0 C-3.6 -1.4 -1.4 -3.6 0 -12 Z"
                      fill="#D4AF6A"
                    />
                    {tw > 0.01 && (
                      <path
                        transform={`scale(${(s * 1.15).toFixed(4)}) rotate(${(tw * 12).toFixed(1)})`}
                        d="M0 -13 C0.9 -2.2 2.2 -0.9 13 0 C2.2 0.9 0.9 2.2 0 13 C-0.9 2.2 -2.2 0.9 -13 0 C-2.2 -0.9 -0.9 -2.2 0 -13 Z"
                        fill="#B98830"
                        opacity={tw * 0.78}
                      />
                    )}
                  </g>
                );
              })}
              <circle cx="216" cy="428" r="4.5" />
            </g>
            <g mask="url(#sw-tiasaile-behind)">
              <ellipse cx="400" cy="310" rx="235" ry="72" transform="rotate(-18 400 310)" fill="none" stroke="#D4AF6A" strokeWidth="8.5" />
            </g>
            <path d={CAT_HEAD_PATH} fill="none" stroke="#3B2E6E" strokeWidth="11" strokeLinejoin="round" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {morphFlash > 0.02 && (
        <div
          style={{
            position: "absolute",
            inset: -curD * 0.28,
            borderRadius: 999,
            background:
              "radial-gradient(circle, rgba(255, 245, 224, 0.54) 0%, rgba(242, 206, 146, 0.24) 36%, rgba(126, 174, 212, 0.10) 60%, rgba(0, 0, 0, 0) 78%)",
            opacity: morphFlash * 0.85,
            mixBlendMode: "screen",
          }}
        />
      )}
    </div>
  );
};

/**
 * 「点开黑胶」瞬间的封面挖空油彩声波涟漪（支持按实测像素坐标与篇目颜料色参数化）
 */
export const VinylClickOilRipple: React.FC<{
  frame: number;
  clickFrame: number;
  coverRect?: { x: number; y: number; w: number; h: number };
  vinylStartX?: number;
  vinylEndX?: number;
  vinylY?: number;
  vinylR?: number;
  /** 第一道涟漪最大外扩半径（默认 V8.4 为 132，EP01 可收至 94 防触及上下 UI） */
  maxExpand?: number;
  /** 第二道颜料回响色 RGB（默认 V8.4 翡翠海蓝 "116, 194, 182"；EP01 可传普鲁士蓝 "102, 152, 182"） */
  accentRgb?: string;
}> = ({
  frame,
  clickFrame,
  coverRect = { x: 267, y: 246, w: 414, h: 414 },
  vinylStartX = 588,
  vinylEndX = 611,
  vinylY = 453,
  vinylR = 201,
  maxExpand = 132,
  accentRgb = "116, 194, 182",
}) => {
  const { width: W, height: H } = useVideoConfig();
  const endFrame = clickFrame + 44;
  if (frame < clickFrame || frame > endFrame) return null;

  const slideP = easeOut(prog(frame, clickFrame, clickFrame + 8));
  const vx = mix(vinylStartX, vinylEndX, slideP);
  const vy = vinylY;
  const baseR = vinylR;

  const rimT = prog(frame, clickFrame, clickFrame + 20);
  const rimOp = rimT > 0.002 && rimT < 0.998 ? Math.sin(rimT * Math.PI) * 0.72 : 0;

  const w1T = prog(frame, clickFrame, clickFrame + 34);
  const w1E = easeOut(w1T);
  const w1R = mix(baseR, baseR + maxExpand, w1E);
  const w1Op = w1T > 0.002 && w1T < 0.998 ? Math.sin(w1T * Math.PI) * (1 - w1T * 0.25) * 0.86 : 0;

  const w2T = prog(frame, clickFrame + 6, clickFrame + 42);
  const w2E = easeOut(w2T);
  const w2R = mix(baseR + 2, baseR + Math.round(maxExpand * 1.24), w2E);
  const w2Op = w2T > 0.002 && w2T < 0.998 ? Math.sin(w2T * Math.PI) * (1 - w2T * 0.2) * 0.68 : 0;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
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
        <mask id="sw-vinyl-behind-cover-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
          <rect width={W} height={H} fill="white" />
          <rect x={coverRect.x} y={coverRect.y} width={coverRect.w} height={coverRect.h} fill="black" />
        </mask>
        <filter
          id="sw-vinyl-ripple-brush-flt"
          filterUnits="userSpaceOnUse"
          x={Math.max(0, Math.round(vx - baseR - 220))}
          y={Math.max(0, Math.round(vy - baseR - 220))}
          width={Math.round((baseR + 220) * 2)}
          height={Math.round((baseR + 220) * 2)}
        >
          <feTurbulence type="fractalNoise" baseFrequency="0.025 0.025" numOctaves="3" seed="19" result="ripNoise" />
          <feDisplacementMap in="SourceGraphic" in2="ripNoise" scale="9" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <radialGradient id="sw-vinyl-accent-halo" cx="50%" cy="50%" r="50%">
          <stop offset="68%" stopColor={`rgba(${accentRgb}, 0)`} />
          <stop offset="88%" stopColor={`rgba(${accentRgb}, 0.26)`} />
          <stop offset="96%" stopColor="rgba(244, 214, 156, 0.22)" />
          <stop offset="100%" stopColor="rgba(244, 214, 156, 0)" />
        </radialGradient>
      </defs>

      <g mask="url(#sw-vinyl-behind-cover-mask)">
        {rimOp > 0.005 && (
          <g opacity={rimOp}>
            <circle cx={vx} cy={vy} r={baseR + 1.5} fill="none" stroke="rgba(255, 240, 202, 0.55)" strokeWidth={7} style={{ filter: "blur(3.5px)" }} />
            <circle cx={vx} cy={vy} r={baseR + 1} fill="none" stroke="#FCEAC0" strokeWidth={1.6} />
          </g>
        )}

        {w1Op > 0.005 && (
          <g opacity={w1Op} filter="url(#sw-vinyl-ripple-brush-flt)">
            <circle cx={vx} cy={vy} r={w1R} fill="none" stroke="rgba(244, 212, 152, 0.34)" strokeWidth={7.5} style={{ filter: "blur(3px)" }} />
            <circle cx={vx} cy={vy} r={w1R} fill="none" stroke="#F7DFAC" strokeWidth={1.7} strokeDasharray="16 6 42 8 10 5" />
          </g>
        )}

        {w2Op > 0.005 && (
          <g opacity={w2Op}>
            <circle cx={vx} cy={vy} r={w2R + 10} fill="url(#sw-vinyl-accent-halo)" />
            <circle cx={vx} cy={vy} r={w2R} fill="none" stroke={`rgba(${accentRgb}, 0.80)`} strokeWidth={1.5} filter="url(#sw-vinyl-ripple-brush-flt)" />
          </g>
        )}
      </g>
    </svg>
  );
};
