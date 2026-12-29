import React, { useEffect } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  Easing,
  Img,
  staticFile,
  useCurrentFrame,
} from "remotion";
import {
  FONT_EDITORIAL_ITALIC,
  FONT_MONO,
  FONT_SERIF,
  LinenAtmosphereOverlay,
  MonetWreathBrushReveal,
  V8CatToTiasaileHalo,
  V8Wordmark,
  easeInOut,
  easeOut,
  mix,
  prog,
} from "../../../../shared/remotion/small-world";

export type PureEditionOutroProps = {
  epNumber: number;
  epTitle: string;
  /** Last captured frame from the recorded website (data:image/jpeg;base64,...) */
  lastFrameDataUrl?: string;
  /** Exact screen center & radius of the TIASAILE cat icon in the website header (1920x1080 space) */
  badgeX?: number;
  badgeY?: number;
  badgeR?: number;
  /** Start time (seconds) of the outro voice line relative to outro start */
  voiceStartSec?: number;
  /** Spoken duration (seconds) of the outro voice line */
  voiceDurationSec?: number;
  /** Total duration in frames (@ 30fps) */
  totalFrames?: number;
};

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

const FourPointStar: React.FC<{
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

let pureOutroFontsLoaded = false;

function usePureOutroFonts() {
  useEffect(() => {
    if (pureOutroFontsLoaded || typeof document === "undefined") return;
    const handle = delayRender("PureEditionOutro:load-fonts");
    const faces = [
      // Load full Noto Serif SC variable font so EVERY EP title (current & future) has 100% glyph coverage
      new FontFace(
        "Noto Serif SC",
        `url(${staticFile("being-small-world/fonts/noto-serif-sc-vf.ttf")}) format("truetype")`,
        { weight: "200 900", style: "normal" },
      ),
      new FontFace(
        "IBM Plex Mono",
        `url(${staticFile("being-small-world/fonts/ibm-plex-mono-400.7ced5342.woff2")}) format("woff2")`,
        { weight: "400", style: "normal" },
      ),
      new FontFace(
        "IBM Plex Mono",
        `url(${staticFile("being-small-world/fonts/ibm-plex-mono-500.6e618344.woff2")}) format("woff2")`,
        { weight: "500", style: "normal" },
      ),
      new FontFace(
        "Baskerville Old Face",
        `url(${staticFile("being-small-world/fonts/baskerville-editorial.ttf")}) format("truetype")`,
        { weight: "400", style: "normal" },
      ),
    ];

    Promise.all(
      faces.map(async (f) => {
        const loaded = await f.load();
        document.fonts.add(loaded);
      }),
    )
      .then(() => document.fonts.ready)
      .then(() => {
        pureOutroFontsLoaded = true;
        continueRender(handle);
      })
      .catch((err) => {
        console.warn("[pure-outro] font load warning", err);
        continueRender(handle);
      });
  }, []);
}

/**
 * Dynamic G¹-continuous golden comet arc from the actual measured website header cat icon
 * directly into the 155° tangent point of the Monet impasto wreath.
 */
const DynamicCatBadgeToWreathArc: React.FC<{
  frame: number;
  badgeX: number;
  badgeY: number;
  badgeR: number;
  wakeFrame: number;
  launchFrame: number;
  arriveFrame: number;
  wreathEndFrame: number;
  ringCx: number;
  ringCy: number;
}> = ({
  frame,
  badgeX,
  badgeY,
  badgeR,
  wakeFrame,
  launchFrame,
  arriveFrame,
  wreathEndFrame,
  ringCx,
  ringCy,
}) => {
  if (frame < wakeFrame - 2 || frame > wreathEndFrame + 14) return null;

  const rad0 = (WREATH_START_DEG * Math.PI) / 180;
  const touchPt: [number, number] = [
    ringCx + WREATH_R * Math.cos(rad0),
    ringCy + WREATH_R * Math.sin(rad0),
  ];
  // Exact unit tangent for CCW sweep at θ = 155°: (+sin θ, -cos θ) -> wait:
  // x(θ) = cx + R cos(θ), y(θ) = cy + R sin(θ); decreasing θ (CCW in screen coords? Wait:
  // in SVG y points down, so decreasing θ moves from 155° -> 90° (bottom)? No! 155° is bottom-left (cos=-0.906, sin=+0.423),
  // 90° is bottom (cos=0, sin=+1), so DECREASING θ moves 155° -> 90° -> 0° -> -90° -> -205°!
  // Derivative wrt (-θ): dx = +R sin(θ) = +0.4226 R, dy = -R cos(θ) = +0.9063 R!
  const tangentX = Math.sin(rad0); // +0.4226
  const tangentY = -Math.cos(rad0); // +0.9063

  const startPt: [number, number] = [badgeX, badgeY];
  const p2: [number, number] = [
    touchPt[0] - tangentX * 210,
    touchPt[1] - tangentY * 210,
  ];
  // Smooth sweeping departure control point whether badge is top-center or top-left
  const p1: [number, number] =
    badgeX > touchPt[0]
      ? [badgeX - Math.min(260, (badgeX - touchPt[0]) * 0.95 + 120), badgeY + 135]
      : [badgeX + 180, badgeY + 55];

  const bezierD = `M ${startPt[0].toFixed(2)} ${startPt[1].toFixed(2)} C ${p1[0].toFixed(2)} ${p1[1].toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}, ${touchPt[0].toFixed(2)} ${touchPt[1].toFixed(2)}`;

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
    [headX, headY] = cubicPoint(startPt, p1, p2, touchPt, arcHead);
    headOp = easeOut(prog(frame, launchFrame, launchFrame + 5));
  } else if (isOnWreath) {
    headX = ringCx + WREATH_R * Math.cos(curThetaRad);
    headY = ringCy + WREATH_R * Math.sin(curThetaRad);
    headOp = 1 - easeInOut(prog(frame, wreathEndFrame - 6, wreathEndFrame + 8));
  }

  const wreathTrailTail = Math.max(0, sweepP - 0.13);
  const wreathTrailSeg = Math.max(0, sweepP - wreathTrailTail);
  const wreathTrailOp = isOnWreath
    ? easeOut(prog(frame, arriveFrame, arriveFrame + 5)) *
      (1 - easeInOut(prog(frame, wreathEndFrame - 6, wreathEndFrame + 8)))
    : 0;
  const circleTrailD = buildCcwCirclePath(ringCx, ringCy, WREATH_R, WREATH_START_DEG);

  const motes: Array<{ x: number; y: number; r: number; op: number }> = [];
  if (headOp > 0.02) {
    for (let i = 1; i <= 4; i++) {
      if (isOnArc) {
        const mt = Math.max(0, arcHead - i * 0.045);
        if (mt > arcTail) {
          const [mx, my] = cubicPoint(startPt, p1, p2, touchPt, mt);
          motes.push({ x: mx, y: my, r: 3.2 - i * 0.45, op: headOp * (0.72 - i * 0.14) });
        }
      } else if (isOnWreath) {
        const mTheta = ((WREATH_START_DEG - 360 * Math.max(0, sweepP - i * 0.024)) * Math.PI) / 180;
        const rJitter = (i % 2 === 0 ? 1 : -1) * (8 + i * 3);
        motes.push({
          x: ringCx + (WREATH_R + rJitter) * Math.cos(mTheta),
          y: ringCy + (WREATH_R + rJitter) * Math.sin(mTheta),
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
        <radialGradient id="pe-cat-wake-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 244, 214, 0.92)" />
          <stop offset="38%" stopColor="rgba(218, 184, 118, 0.52)" />
          <stop offset="68%" stopColor="rgba(128, 102, 208, 0.34)" />
          <stop offset="100%" stopColor="rgba(128, 102, 208, 0)" />
        </radialGradient>
        <radialGradient id="pe-comet-head-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 232, 0.98)" />
          <stop offset="32%" stopColor="rgba(248, 218, 152, 0.56)" />
          <stop offset="68%" stopColor="rgba(148, 124, 216, 0.22)" />
          <stop offset="100%" stopColor="rgba(148, 124, 216, 0)" />
        </radialGradient>
        <linearGradient id="pe-arc-stroke-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(156, 132, 224, 0.65)" />
          <stop offset="36%" stopColor="rgba(232, 198, 136, 0.88)" />
          <stop offset="100%" stopColor="rgba(255, 242, 206, 0.96)" />
        </linearGradient>
      </defs>

      {wakeEnv > 0.005 && (
        <g>
          <circle cx={badgeX} cy={badgeY} r={badgeR * 2.2} fill="url(#pe-cat-wake-glow)" opacity={wakeEnv * 0.72} />
          <circle cx={badgeX} cy={badgeY} r={wakeRingR} fill="none" stroke="#EAD09A" strokeWidth={1.6} opacity={wakeEnv * 0.88} />
          <circle cx={badgeX} cy={badgeY} r={badgeR + 1.5} fill="none" stroke="#9B82E0" strokeWidth={2.2} opacity={blinkPulse * 0.8} />
          {blinkPulse > 0.01 && (
            <circle cx={badgeX} cy={badgeY} r={badgeR - 1} fill="rgba(255, 246, 226, 0.42)" opacity={blinkPulse} />
          )}
          <FourPointStar x={badgeX + 18} y={badgeY - 16} r={9.2 * wakeEnv} fill="#FCE8BA" opacity={wakeEnv * 0.96} />
          <FourPointStar x={badgeX - 17} y={badgeY + 14} r={6.6 * wakeEnv} fill="#C8B6F6" opacity={wakeEnv * 0.88} />
          <FourPointStar x={badgeX + 22} y={badgeY + 10} r={4.6 * blinkPulse} fill="#F4D596" opacity={blinkPulse * 0.84} />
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
            stroke="url(#pe-arc-stroke-grad)"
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
          <circle cx={headX} cy={headY} r={isOnWreath ? 44 : 34} fill="url(#pe-comet-head-glow)" />
          <FourPointStar x={headX} y={headY} r={isOnWreath ? 13 : 11} fill="#FFF6DE" opacity={0.96} />
        </g>
      )}

      {closeOp > 0.01 && (
        <g opacity={closeOp}>
          <circle cx={touchPt[0]} cy={touchPt[1]} r={56} fill="url(#pe-comet-head-glow)" />
          <FourPointStar x={touchPt[0]} y={touchPt[1]} r={14 * Math.sin(closeT * Math.PI)} fill="#FFF4D6" opacity={0.92} />
        </g>
      )}
    </svg>
  );
};

export const PureEditionOutro: React.FC<PureEditionOutroProps> = ({
  epNumber = 1,
  epTitle = "AI 很快，我所能确认的落脚点很小",
  lastFrameDataUrl,
  badgeX = 870,
  badgeY = 28,
  badgeR = 16,
  voiceStartSec = 3.05,
  voiceDurationSec = 2.35,
  totalFrames = 360,
}) => {
  usePureOutroFonts();
  const frame = useCurrentFrame();

  const haloShiftY = -112;
  const ringCx = 960;
  const ringCy = 528.1 + haloShiftY; // 416.1

  // Choreography anchored to the opening star arc & spoken line "欢迎来我的小世界逛逛。"
  const wakeFrame = 2;
  const launchFrame = 12;
  const arriveFrame = 34;
  const wreathEndFrame = 70;
  const catEnterFrame = 68;

  const voiceStartFrame = Math.round(voiceStartSec * 30);
  const voiceEndFrame = Math.round((voiceStartSec + voiceDurationSec) * 30);
  // Cat slow-blink peak right near opening of "欢迎来我的小世界"
  const blinkBeatFrame = Math.max(catEnterFrame + 28, voiceStartFrame + 14);
  // Cat morphs into TIASAILE badge right as "逛逛。" settles into breath
  const morphFrame = Math.max(blinkBeatFrame + 38, voiceEndFrame + 4);

  const bgReveal = easeInOut(prog(frame, 18, 42));
  const wreathGlowIn = easeOut(prog(frame, arriveFrame + 8, wreathEndFrame + 10));
  const haloGlowOp = (0.14 + 0.04 * Math.sin((frame - arriveFrame) * 0.04)) * wreathGlowIn;

  // Brand lockup enters cleanly as the cat badge settles into the Monet wreath
  const lockupBase = morphFrame + 28;
  const lockupWordmarkReveal = prog(frame, lockupBase, lockupBase + 54);
  const lockupWordmarkOp = easeOut(prog(frame, lockupBase - 2, lockupBase + 16));
  const lockupSubOp = easeOut(prog(frame, lockupBase + 26, lockupBase + 56));
  const lockupSubY = mix(8, 0, lockupSubOp);
  const lockupUrlOp = easeOut(prog(frame, lockupBase + 42, lockupBase + 74));
  const lockupUrlY = mix(8, 0, lockupUrlOp);
  const lockupUrlRuleW = mix(0, 72, lockupUrlOp);
  const lockupBeingOp = easeOut(prog(frame, lockupBase + 62, lockupBase + 90));

  // Gallery spotlight sheen sweeps across podcast.being.net.ai after lockup settles
  const sheenStart = Math.min(totalFrames - 84, lockupBase + 70);
  const closingSheenT = prog(frame, sheenStart, sheenStart + 58);
  const closingSheenEnv =
    closingSheenT > 0.002 && closingSheenT < 0.998 ? Math.sin(closingSheenT * Math.PI) : 0;
  const closingSheenPos = mix(-32, 132, easeInOut(closingSheenT));
  const closingTwinkleFrame = sheenStart + 6;

  // Gentle closing fade to deep darkroom silk
  const endFadeOut = easeInOut(prog(frame, totalFrames - 26, totalFrames));

  const epPad = String(epNumber).padStart(2, "0");
  const subtitleText = `EP.${epPad} · ${epTitle}`;

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910", overflow: "hidden" }}>
      {/* Seamless carry-over from the final website frame */}
      {lastFrameDataUrl && bgReveal < 0.999 && (
        <AbsoluteFill style={{ opacity: 1 - bgReveal }}>
          <img
            src={lastFrameDataUrl}
            style={{ width: 1920, height: 1080, objectFit: "cover", display: "block" }}
          />
        </AbsoluteFill>
      )}

      {/* Deep Prussian night linen canvas matching finale_halo.jpg edges */}
      <AbsoluteFill
        style={{
          opacity: bgReveal,
          background:
            "radial-gradient(ellipse 46% 52% at 50% 39%, #0E151F 0%, #101B28 24%, #1A2635 44%, #18202D 64%, #121721 100%)",
        }}
      />

      {/* Monet impasto night-water & gold wreath painted in one continuous CCW brush sweep */}
      <MonetWreathBrushReveal
        frame={frame}
        startFrame={arriveFrame}
        endFrame={wreathEndFrame}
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

      {/* Bottom darkroom vignette feathering into deep night */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 310,
          opacity: bgReveal,
          background:
            "linear-gradient(to top, #060910 0%, #060910 44%, rgba(6, 9, 16, 0.76) 72%, rgba(6, 9, 16, 0) 100%)",
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          opacity: bgReveal,
          background:
            "radial-gradient(ellipse 52% 56% at 50% 40%, rgba(7, 11, 18, 0) 36%, rgba(6, 9, 15, 0.58) 78%, rgba(5, 8, 13, 0.88) 100%)",
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          opacity: bgReveal,
          background:
            "linear-gradient(to top, rgba(6, 9, 15, 0.96) 0%, rgba(6, 9, 15, 0.56) 26%, rgba(6, 9, 15, 0) 48%)",
          pointerEvents: "none",
        }}
      />

      {haloGlowOp > 0.004 && (
        <div
          style={{
            position: "absolute",
            left: ringCx,
            top: ringCy,
            width: 720,
            height: 720,
            transform: "translate(-50%, -50%)",
            borderRadius: 999,
            background: `radial-gradient(circle, rgba(244, 212, 156, ${haloGlowOp.toFixed(3)}) 0%, rgba(126, 174, 212, ${(haloGlowOp * 0.55).toFixed(3)}) 46%, rgba(0, 0, 0, 0) 74%)`,
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Real leaf-crowned white cat peek -> blink on speech -> morph into TIASAILE badge */}
      <V8CatToTiasaileHalo
        frame={frame}
        catEnterFrame={catEnterFrame}
        blinkBeatFrame={blinkBeatFrame}
        morphFrame={morphFrame}
        closingTwinkleFrame={closingTwinkleFrame}
        ringCx={ringCx}
        ringCy={ringCy}
      />

      {/* Museum full-width colophon lockup with dynamic EP subtitle */}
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
            idPrefix="pe-m4wm"
            opacity={lockupWordmarkOp}
            revealProgress={lockupWordmarkReveal}
          />

          <div
            style={{
              fontFamily: FONT_SERIF,
              fontSize: 18,
              letterSpacing: "0.16em",
              color: "rgba(240, 232, 216, 0.84)",
              opacity: lockupSubOp,
              transform: `translate3d(0, ${lockupSubY.toFixed(3)}px, 0)`,
              maxWidth: 1480,
              textAlign: "center",
            }}
          >
            {subtitleText}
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

      {/* Golden comet arc connecting website cat badge seamlessly into Monet wreath */}
      <DynamicCatBadgeToWreathArc
        frame={frame}
        badgeX={badgeX}
        badgeY={badgeY}
        badgeR={badgeR}
        wakeFrame={wakeFrame}
        launchFrame={launchFrame}
        arriveFrame={arriveFrame}
        wreathEndFrame={wreathEndFrame}
        ringCx={ringCx}
        ringCy={ringCy}
      />

      {/* Subtle oil-canvas vignette & linen texture */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 94% 92% at 50% 50%, rgba(6,8,14,0) 64%, rgba(4,6,11,0.44) 100%)",
          pointerEvents: "none",
        }}
      />
      {bgReveal > 0.05 && <LinenAtmosphereOverlay opacity={0.036 * bgReveal} />}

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
