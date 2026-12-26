import React, { useEffect } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import { FONT_MONO, clamp01, mix, prog } from "../../../shared/remotion/small-world";
import {
  SCULPTED_SVG_GLYPHS,
  ZHUQUE_ASCENT,
  ZHUQUE_UPM,
} from "./svgTitleArt";
import type { PoeticLyricCue } from "./ep01Lyrics";

export const FONT_ZHUQUE = '"Zhuque Fangsong", "Noto Serif SC VF", "Songti SC", serif';
export const FONT_CORMORANT = '"Cormorant Editorial", "Baskerville Editorial", Georgia, serif';

let mvFontsLoaded = false;

/** Loads SIL OFL Zhuque Fangsong + Cormorant Garamond alongside shared podcast fonts */
export function useMvEditorialFonts() {
  useEffect(() => {
    if (mvFontsLoaded || typeof document === "undefined") return;
    const handle = delayRender("BeingSmallWorldMV:load-editorial-fonts");
    const faces = [
      new FontFace(
        "Zhuque Fangsong",
        `url(${staticFile("being-small-world/fonts/zhuque-fangsong.ttf")}) format("truetype")`,
        { weight: "400", style: "normal" },
      ),
      new FontFace(
        "Cormorant Editorial",
        `url(${staticFile("being-small-world/fonts/cormorant-garamond-500.woff2")}) format("woff2")`,
        { weight: "500", style: "normal" },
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
        mvFontsLoaded = true;
        continueRender(handle);
      })
      .catch((err) => {
        console.warn("[mv-fonts] fallback", err);
        continueRender(handle);
      });
  }, []);
}

/** Renders a single sculpted vector glyph from extracted Zhuque Fangsong Bézier paths */
const VectorGlyph: React.FC<{
  char: string;
  x: number;
  y: number;
  size: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
}> = ({ char, x, y, size, fill, stroke, strokeWidth = 0, opacity = 1 }) => {
  const g = SCULPTED_SVG_GLYPHS[char];
  if (!g || !g.d) return null;
  const s = size / ZHUQUE_UPM;
  // Font coordinates have +Y upward; flip Y around baseline
  const baselineY = y + ZHUQUE_ASCENT * s;
  return (
    <g
      transform={`translate(${x.toFixed(2)} ${baselineY.toFixed(2)}) scale(${s.toFixed(5)} ${(-s).toFixed(5)})`}
      opacity={opacity}
    >
      <path
        d={g.d}
        fill={fill}
        stroke={stroke}
        strokeWidth={stroke ? strokeWidth / s : 0}
        strokeLinejoin="round"
      />
    </g>
  );
};

/**
 * Pure-SVG sculpted monograph Hero Title lockup for Act I ("乐观那一步")
 * Crafted directly from Bézier vector paths with directional warm-ivory skylight gradient,
 * micro-engraved gold rim contour, asymmetric 2-tier layout, and clean architectural index.
 */
export const SvgHeroTitleArtwork: React.FC<{
  opacity: number;
  revealProgress: number;
  lightEnv: number;
}> = ({ opacity, revealProgress, lightEnv }) => {
  if (opacity <= 0.004) return null;
  const p1 = clamp01(revealProgress * 1.25);
  const p2 = clamp01((revealProgress - 0.14) * 1.25);
  const p3 = clamp01((revealProgress - 0.30) * 1.35);

  const yShift1 = mix(10, 0, p1);
  const yShift2 = mix(12, 0, p2);

  return (
    <svg
      viewBox="0 0 1080 540"
      style={{
        position: "absolute",
        left: 162,
        top: 238,
        width: 1080,
        height: 540,
        opacity,
        overflow: "visible",
        pointerEvents: "none",
      }}
    >
      <defs>
        {/* Directional skylight mineral-ivory ink gradient (warmer & brighter on upper-left) */}
        <linearGradient id="svg-title-ivory" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF8EB" />
          <stop offset="52%" stopColor="#F5EAD6" />
          <stop offset="100%" stopColor="#DCC59D" />
        </linearGradient>
        <linearGradient id="svg-title-gold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(246, 214, 152, 0.88)" />
          <stop offset="68%" stopColor="rgba(232, 194, 128, 0.44)" />
          <stop offset="100%" stopColor="rgba(232, 194, 128, 0)" />
        </linearGradient>
        {/* Subtle mineral-ink letterpress halation */}
        <filter id="svg-title-glow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow
            dx="0"
            dy="3"
            stdDeviation="9"
            floodColor="#060B14"
            floodOpacity="0.68"
          />
          <feDropShadow
            dx="-1"
            dy="-1"
            stdDeviation={1.8 + lightEnv * 1.4}
            floodColor="#F8DAA0"
            floodOpacity={0.16 + lightEnv * 0.14}
          />
        </filter>
      </defs>

      {/* Top modern architectural index (clean brass diamond + fine hairline, zero antique chop seal) */}
      <g opacity={p1}>
        <polygon points="22,34 26.5,38.5 22,43 17.5,38.5" fill="#E9C682" fillOpacity={0.86} />
        <line x1={35} y1={38.5} x2={56} y2={38.5} stroke="rgba(238, 208, 154, 0.48)" strokeWidth={0.85} />
        <text
          x={68}
          y={43}
          fill="rgba(244, 218, 170, 0.78)"
          fontFamily={FONT_MONO}
          fontSize={12.5}
          letterSpacing="0.28em"
        >
          NO. 01 · 2026.11.26 · EPISODE MONOGRAPH
        </text>
      </g>

      {/* Tier 1: "乐 观" elevated asymmetric sculpted SVG vector letterforms */}
      <g
        transform={`translate(0 ${yShift1.toFixed(2)})`}
        opacity={p1}
        filter="url(#svg-title-glow)"
      >
        <VectorGlyph
          char="乐"
          x={14}
          y={94}
          size={86}
          fill="url(#svg-title-ivory)"
          stroke="rgba(246, 218, 162, 0.34)"
          strokeWidth={0.55}
        />
        <VectorGlyph
          char="观"
          x={124}
          y={94}
          size={86}
          fill="url(#svg-title-ivory)"
          stroke="rgba(246, 218, 162, 0.34)"
          strokeWidth={0.55}
        />
        {/* Delicate architectural tapered brush-knife hairline extending right from "乐观" */}
        <path
          d="M 244 152 L 548 152 L 540 153.6 L 244 153.1 Z"
          fill="url(#svg-title-gold)"
          opacity={0.78}
        />
        <text
          x={248}
          y={136}
          fill="rgba(236, 218, 186, 0.50)"
          fontFamily={FONT_CORMORANT}
          fontSize={22}
          fontStyle="italic"
          letterSpacing="0.14em"
        >
          One Quiet Step
        </text>
      </g>

      {/* Tier 2: "那 一 步" monumental staggered lower vector title sculpture */}
      <g
        transform={`translate(0 ${yShift2.toFixed(2)})`}
        opacity={p2}
        filter="url(#svg-title-glow)"
      >
        {/* Tiny architectural registration crosshair tying Tier 1 & Tier 2 */}
        <g stroke="rgba(238, 206, 146, 0.45)" strokeWidth={0.85}>
          <line x1={82} y1={246} x2={96} y2={246} />
          <line x1={89} y1={239} x2={89} y2={253} />
        </g>
        <VectorGlyph
          char="那"
          x={122}
          y={198}
          size={110}
          fill="url(#svg-title-ivory)"
          stroke="rgba(248, 222, 170, 0.38)"
          strokeWidth={0.62}
        />
        <VectorGlyph
          char="一"
          x={262}
          y={190}
          size={104}
          fill="#EBC788"
          stroke="rgba(255, 238, 198, 0.42)"
          strokeWidth={0.5}
        />
        <VectorGlyph
          char="步"
          x={396}
          y={198}
          size={110}
          fill="url(#svg-title-ivory)"
          stroke="rgba(248, 222, 170, 0.38)"
          strokeWidth={0.62}
        />
      </g>

      {/* Quiet Chinese essay subtitle anchored cleanly below */}
      <g opacity={p3}>
        <line
          x1={18}
          y1={362}
          x2={56}
          y2={362}
          stroke="rgba(236, 204, 148, 0.54)"
          strokeWidth={1}
        />
        <text
          x={74}
          y={369}
          fill="rgba(234, 226, 212, 0.68)"
          fontFamily={FONT_ZHUQUE}
          fontSize={22}
          letterSpacing="0.18em"
        >
          AI 很快，我所能确认的落脚点很小
        </text>
      </g>
    </svg>
  );
};

/**
 * Horizontal sculpted monograph lyric plate (Acts II, III, V):
 * Strong intentional typographic hierarchy (delicate quiet tracked line1 -> sculptural larger line2)
 * framed with bespoke SVG hairline brackets & soft letterpress halation.
 */
export const SculptedHorizontalLyric: React.FC<{
  cue: PoeticLyricCue;
  sec: number;
  align: "left" | "center";
  scale?: number;
  isAfterimage?: boolean;
  afterimageOpacity?: number;
}> = ({ cue, sec, align, scale = 1, isAfterimage = false, afterimageOpacity = 0 }) => {
  const dur = Math.max(1.2, cue.endSec - cue.startSec);
  const splitDelay = cue.line2
    ? Math.min(2.05, Math.max(0.45, dur * (cue.splitRatio ?? 0.42) * 0.72))
    : 0;

  const ease = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
  const in1 = ease(prog(sec, cue.startSec - 0.14, cue.startSec + 0.62));
  const in2 = cue.line2
    ? ease(prog(sec, cue.startSec + splitDelay - 0.1, cue.startSec + splitDelay + 0.68))
    : 0;
  const out = 1 - clamp01((sec - (cue.endSec - 0.42)) / 0.68);

  const op1 = isAfterimage ? afterimageOpacity : in1 * out;
  const op2 = isAfterimage ? afterimageOpacity * 0.85 : in2 * out;
  if (op1 <= 0.004 && op2 <= 0.004) return null;

  const y1 = isAfterimage ? -10 : mix(8, 0, in1);
  const y2 = isAfterimage ? -10 : mix(10, 0, in2);

  // Single-line outro phrases (e.g. "此刻，我确实站在这里") get hero sculpted scale
  const singleHero = !cue.line2;
  const size1 = Math.round((singleHero ? 50 : 28) * scale);
  const size2 = Math.round((cue.emphasis ? 50 : 45) * scale);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: align === "center" ? "center" : "flex-start",
        gap: Math.round(16 * scale),
        textAlign: align,
      }}
    >
      {/* Opening breath line: slender, tracked, delicately set with a bespoke SVG ink tick */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          opacity: op1,
          translate: `0px ${y1.toFixed(2)}px`,
        }}
      >
        {!isAfterimage && align === "left" && !singleHero && (
          <svg width={24} height={8} viewBox="0 0 24 8" style={{ flexShrink: 0 }}>
            <line x1={0} y1={4} x2={18} y2={4} stroke="#E4BD7C" strokeWidth={0.9} strokeOpacity={0.72} />
            <circle cx={21} cy={4} r={1.6} fill="#E4BD7C" fillOpacity={0.85} />
          </svg>
        )}
        <span
          style={{
            fontFamily: FONT_ZHUQUE,
            fontSize: size1,
            fontWeight: 400,
            letterSpacing: singleHero ? "0.20em" : "0.22em",
            lineHeight: 1.4,
            color: isAfterimage
              ? "rgba(220, 212, 198, 0.85)"
              : singleHero
                ? "rgba(252, 245, 232, 0.98)"
                : "rgba(232, 224, 210, 0.78)",
            textShadow: singleHero
              ? "0 3px 26px rgba(6, 9, 16, 0.78), 0 0 18px rgba(244, 214, 158, 0.16)"
              : "0 2px 18px rgba(6, 9, 16, 0.65)",
          }}
        >
          {cue.line1}
        </span>
      </div>

      {/* Grounded sculptural landing clause: dramatic scale contrast & luminous mineral-ivory finish */}
      {cue.line2 && (
        <div
          style={{
            fontFamily: FONT_ZHUQUE,
            fontSize: size2,
            fontWeight: 400,
            letterSpacing: "0.15em",
            lineHeight: 1.36,
            color: isAfterimage
              ? "rgba(218, 210, 196, 0.82)"
              : cue.emphasis
                ? "rgba(253, 244, 226, 0.98)"
                : "rgba(246, 239, 226, 0.94)",
            opacity: op2,
            translate: `0px ${y2.toFixed(2)}px`,
            paddingLeft: align === "left" ? 40 : 0,
            textShadow: cue.emphasis
              ? "0 4px 28px rgba(6, 9, 16, 0.80), -1px -1px 16px rgba(246, 212, 152, 0.18)"
              : "0 3px 24px rgba(6, 9, 16, 0.74)",
          }}
        >
          {cue.line2}
        </div>
      )}
    </div>
  );
};

/**
 * Oriental Vertical Monograph Poetry (Act IV · 暗房门缝):
 * Right-to-left vertical Zhuque Fangsong columns standing quietly beside the tall 1:4 amber doorway slit,
 * kissed by warm amber light spilling from the unlatched door, framed with bespoke SVG hairline brackets.
 */
export const SculptedVerticalBridgeLyric: React.FC<{
  cue: PoeticLyricCue;
  sec: number;
  isAfterimage?: boolean;
  afterimageOpacity?: number;
}> = ({ cue, sec, isAfterimage = false, afterimageOpacity = 0 }) => {
  const dur = Math.max(1.2, cue.endSec - cue.startSec);
  const splitDelay = cue.line2
    ? Math.min(2.1, Math.max(0.45, dur * (cue.splitRatio ?? 0.38) * 0.72))
    : 0;

  const ease = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
  const in1 = ease(prog(sec, cue.startSec - 0.14, cue.startSec + 0.65));
  const in2 = cue.line2
    ? ease(prog(sec, cue.startSec + splitDelay - 0.1, cue.startSec + splitDelay + 0.72))
    : 0;
  const out = 1 - clamp01((sec - (cue.endSec - 0.45)) / 0.70);

  const op1 = isAfterimage ? afterimageOpacity : in1 * out;
  const op2 = isAfterimage ? afterimageOpacity * 0.85 : in2 * out;
  if (op1 <= 0.004 && op2 <= 0.004) return null;

  const y1 = isAfterimage ? 0 : mix(10, 0, in1);
  const y2 = isAfterimage ? 0 : mix(12, 0, in2);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row-reverse", // Right column (line1) first, left column (line2) second
        alignItems: "flex-start",
        gap: 34,
      }}
    >
      {/* Column 1 (Right, closer to doorway light): lighter wide-tracked whisper */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 14,
          opacity: op1,
          translate: `0px ${y1.toFixed(2)}px`,
        }}
      >
        {!isAfterimage && (
          <svg width={10} height={24} viewBox="0 0 10 24">
            <line x1={5} y1={0} x2={5} y2={17} stroke="#E8C280" strokeWidth={0.9} strokeOpacity={0.75} />
            <circle cx={5} cy={21} r={1.6} fill="#E8C280" fillOpacity={0.85} />
          </svg>
        )}
        <div
          style={{
            writingMode: "vertical-rl",
            textOrientation: "upright",
            fontFamily: FONT_ZHUQUE,
            fontSize: 30,
            fontWeight: 400,
            letterSpacing: "0.26em",
            lineHeight: 1.3,
            color: isAfterimage ? "rgba(218, 210, 198, 0.78)" : "rgba(238, 228, 212, 0.82)",
            textShadow: "0 2px 18px rgba(8, 10, 16, 0.72)",
          }}
        >
          {cue.line1}
        </div>
      </div>

      {/* Column 2 (Left): monumental sculpted landing phrase staggered downward */}
      {cue.line2 && (
        <div
          style={{
            marginTop: 58,
            writingMode: "vertical-rl",
            textOrientation: "upright",
            fontFamily: FONT_ZHUQUE,
            fontSize: cue.emphasis ? 46 : 42,
            fontWeight: 400,
            letterSpacing: "0.22em",
            lineHeight: 1.3,
            color: isAfterimage
              ? "rgba(212, 204, 192, 0.74)"
              : cue.emphasis
                ? "rgba(255, 245, 226, 0.99)"
                : "rgba(246, 238, 224, 0.94)",
            opacity: op2,
            translate: `0px ${y2.toFixed(2)}px`,
            textShadow: cue.emphasis
              ? "0 4px 28px rgba(8, 10, 16, 0.80), 4px 0 22px rgba(244, 198, 122, 0.22)"
              : "0 3px 22px rgba(8, 10, 16, 0.74)",
          }}
        >
          {cue.line2}
        </div>
      )}
    </div>
  );
};
