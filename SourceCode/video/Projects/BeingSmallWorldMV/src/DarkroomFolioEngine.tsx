import React from "react";
import { AbsoluteFill, Easing, Img, staticFile } from "remotion";
import {
  FONT_MONO,
  LinenAtmosphereOverlay,
  clamp01,
  mix,
  prog,
} from "../../../shared/remotion/small-world";
import { EP01_MV_FPS, sampleEp01Audio } from "./ep01AudioData";
import { EP01_ACT_BOUNDARIES, EP01_LYRIC_CUES, type PoeticLyricCue } from "./ep01Lyrics";
import { LIVING_SLICES_META, type LivingSliceKey } from "./livingSlicesMeta";
import {
  FONT_CORMORANT,
  FONT_ZHUQUE,
  SculptedHorizontalLyric,
  SculptedVerticalBridgeLyric,
  SvgHeroTitleArtwork,
} from "./SvgEditorialArt";

const W = 1920;
const H = 1080;

const EASE_SLOW_ARCHITECT = Easing.bezier(0.22, 1, 0.36, 1);
const EASE_IN_OUT_SILK = Easing.bezier(0.42, 0, 0.2, 1);

function smoothStep(t: number): number {
  return EASE_IN_OUT_SILK(clamp01(t));
}

function easeOutSlow(t: number): number {
  return EASE_SLOW_ARCHITECT(clamp01(t));
}

/** Verbatim Being hand-drawn round-pen signature paths (synced with website ArtistSignature) */
const BEING_SIG_PATHS: readonly { d: string; weightScale?: number }[] = [
  { d: "M 21 19 C 18.5 32, 16 46, 14 57" },
  {
    d: "M 16 26 C 24 14, 42 13, 44 22.5 C 45 30.5, 33 35.5, 24 37.5 C 36 37, 48 41.5, 46 50.5 C 44 58.5, 32 60.5, 24 56",
  },
  {
    d: "M 52 48.5 C 60 46.5, 67 42.5, 65.5 38.5 C 64 35.5, 58 38, 56.5 44 C 55 51.5, 61.5 55.5, 68.5 53.5 C 74.5 51.8, 78.5 46.5, 81 41.5 C 79.8 47.5, 80 53.5, 85.5 53.8 C 90.5 54, 94.5 47.2, 97.5 41.8 C 96.5 47.2, 95.8 51.8, 96.5 53 C 99.8 46.8, 105.5 41.5, 110.8 42.5 C 115 43.4, 113 51.8, 118.8 53 C 123.8 54, 129.5 49, 133.5 43.8",
  },
  { d: "M 83 31.8 C 83.6 31.6, 84.1 31.6, 84.5 31.8", weightScale: 1.18 },
  {
    d: "M 145 42.5 C 141 38.5, 134 40.5, 132 46.5 C 130.2 51.8, 134 55, 139 52.8 C 143.8 50.5, 146.8 45, 148 41.5 C 145 51.8, 141 63.5, 135 69.5 C 130.2 74, 125 72, 127 66.8 C 129.8 59.8, 143.5 54.8, 160 51.5",
  },
];

interface ApertureSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  spillStrength: number;
  spillSide: number;
  anchorTicks: number;
}

function mixAperture(a: ApertureSpec, b: ApertureSpec, t: number): ApertureSpec {
  const k = smoothStep(t);
  return {
    x: mix(a.x, b.x, k),
    y: mix(a.y, b.y, k),
    w: mix(a.w, b.w, k),
    h: mix(a.h, b.h, k),
    spillStrength: mix(a.spillStrength, b.spillStrength, k),
    spillSide: mix(a.spillSide, b.spillSide, k),
    anchorTicks: mix(a.anchorTicks, b.anchorTicks, k),
  };
}

/** Computes continuous 5-Act architectural aperture geometry & per-slice crossfade weights */
function resolveActs(sec: number, lightEnv: number) {
  const B = EP01_ACT_BOUNDARIES;

  const doorSlitBreath =
    easeOutSlow(prog(sec, 153.2, 159.5)) * (1 - smoothStep(prog(sec, 165.4, 167.8)));

  // Act I: Slender right-side vertical morning light slit (6.5% area)
  const act1: ApertureSpec = {
    x: 1352,
    y: 152,
    w: 176,
    h: 774,
    spillStrength: 0.62,
    spillSide: -1,
    anchorTicks: 0.55,
  };

  // Act II: Asymmetric left vertical gallery slit (13.4% area, matches 9:16 slice01-tide)
  const act2: ApertureSpec = {
    x: 196,
    y: 174,
    w: 382,
    h: 730,
    spillStrength: 0.52,
    spillSide: 1,
    anchorTicks: 0.72,
  };

  // Act III: Grounded 1:1 square foothold window (14.4% area, matches 1:1 slice02-foothold)
  const act3: ApertureSpec = {
    x: 204,
    y: 266,
    w: 546,
    h: 546,
    spillStrength: 0.60,
    spillSide: 0,
    anchorTicks: 1.0,
  };

  // Act IV (Bridge): Tall 1:4 luminous amber doorway slit (10.5% -> 11.7% area, matches 1:4 slice03-seam)
  const slitW = 248 + doorSlitBreath * 28 + lightEnv * 9;
  const act4: ApertureSpec = {
    x: 1360 - doorSlitBreath * 14,
    y: 108,
    w: slitW,
    h: 862,
    spillStrength: 1.0 + doorSlitBreath * 0.25,
    spillSide: -1,
    anchorTicks: 0.65,
  };

  // Act V (Final Chorus + Outro): Panoramic 4:1 horizon band (22.6% area, matches 4:1 slice04-horizon)
  const act5: ApertureSpec = {
    x: 236,
    y: 204,
    w: 1448,
    h: 326,
    spillStrength: 0.68,
    spillSide: 0,
    anchorTicks: 0.85,
  };

  const p12 = prog(sec, B.t12Start, B.t12End);
  const p23 = prog(sec, B.t23Start, B.t23End);
  const p34 = prog(sec, B.t34Start, B.t34End);
  const p45 = prog(sec, B.t45Start, B.t45End);

  let rect = act1;
  let actRoman = "I";
  let actLabel = "PRELUDE";

  if (sec < B.t12Start) {
    rect = act1;
  } else if (sec < B.t12End) {
    rect = mixAperture(act1, act2, p12);
    if (p12 >= 0.5) {
      actRoman = "II";
      actLabel = "DRIFTING SCALE";
    }
  } else if (sec < B.t23Start) {
    rect = act2;
    actRoman = "II";
    actLabel = "DRIFTING SCALE";
  } else if (sec < B.t23End) {
    rect = mixAperture(act2, act3, p23);
    actRoman = p23 < 0.5 ? "II" : "III";
    actLabel = p23 < 0.5 ? "DRIFTING SCALE" : "SMALL FOOTHOLD";
  } else if (sec < B.t34Start) {
    rect = act3;
    actRoman = "III";
    actLabel = "SMALL FOOTHOLD";
  } else if (sec < B.t34End) {
    rect = mixAperture(act3, act4, p34);
    actRoman = p34 < 0.5 ? "III" : "IV";
    actLabel = p34 < 0.5 ? "SMALL FOOTHOLD" : "UNLATCHED DOOR";
  } else if (sec < B.t45Start) {
    rect = act4;
    actRoman = "IV";
    actLabel = "UNLATCHED DOOR";
  } else if (sec < B.t45End) {
    rect = mixAperture(act4, act5, p45);
    actRoman = p45 < 0.5 ? "IV" : "V";
    actLabel = p45 < 0.5 ? "UNLATCHED DOOR" : "STANDING HERE";
  } else {
    rect = act5;
    actRoman = "V";
    actLabel = "STANDING HERE";
  }

  // Per-slice crossfade weights (smooth 2.4s-3.0s optical dissolve inside the reshaping aperture)
  const s23 = smoothStep(p23);
  const s34 = smoothStep(p34);
  const s45 = smoothStep(p45);
  const sliceWeights = {
    s1: 1 - s23,
    s2: s23 * (1 - s34),
    s3: s34 * (1 - s45),
    s4: s45,
  };

  // Gentle closing of Act V horizon band during final 14s acoustic tail
  const outroClose = smoothStep(prog(sec, B.outroDimStart, B.outroCloseEnd));
  if (outroClose > 0.001) {
    const newH = mix(rect.h, 2, outroClose);
    const cy = rect.y + rect.h * 0.5;
    rect = {
      ...rect,
      y: cy - newH * 0.5,
      h: newH,
      spillStrength: mix(rect.spillStrength, 0.08, outroClose),
      anchorTicks: mix(rect.anchorTicks, 0, outroClose * 1.4),
    };
  }

  return { rect, actRoman, actLabel, doorSlitBreath, outroClose, sliceWeights };
}

/** Renders one stabilized zero-jump looping living impasto oil slice, strictly cover-filling the aperture */
const LivingOilSliceLayer: React.FC<{
  stem: LivingSliceKey;
  songFrame: number;
  weight: number;
  rectW: number;
  rectH: number;
  panX: number;
  panY: number;
  zoom: number;
  brightness: number;
}> = ({ stem, songFrame, weight, rectW, rectH, panX, panY, zoom, brightness }) => {
  if (weight <= 0.004) return null;
  const meta = LIVING_SLICES_META[stem];
  const natW = meta.w;
  const natH = meta.h;
  const loopIdx = ((Math.floor(songFrame) % meta.frameCount) + meta.frameCount) % meta.frameCount;
  const frameName = `f${String(loopIdx + 1).padStart(3, "0")}.jpg`;

  // Cover-fit with subtle extra margin for whisper-slow micro-pan, strictly clamped edge-to-edge
  const coverScale = Math.max(rectW / natW, rectH / natH) * Math.max(1.03, zoom);
  const dispW = natW * coverScale;
  const dispH = natH * coverScale;
  const maxShiftX = Math.max(0, dispW - rectW);
  const maxShiftY = Math.max(0, dispH - rectH);

  const left = -clamp01(0.5 + panX) * maxShiftX;
  const top = -clamp01(0.5 + panY) * maxShiftY;

  return (
    <div style={{ position: "absolute", inset: 0, opacity: weight }}>
      <Img
        src={staticFile(`being-small-world-ep01/mv/living/${stem}/${frameName}`)}
        style={{
          position: "absolute",
          left: Number(left.toFixed(2)),
          top: Number(top.toFixed(2)),
          width: Number(dispW.toFixed(2)),
          height: Number(dispH.toFixed(2)),
          maxWidth: "none",
          filter: `brightness(${brightness.toFixed(3)}) contrast(1.04)`,
        }}
      />
    </div>
  );
};

/** Deterministic skylight dust motes illuminated inside the sunlit architectural window panes */
const DUST_SEEDS = [
  { x0: 260, y0: 200, vx: 5.4, vy: 2.8, r: 1.8, phase: 0.2 },
  { x0: 510, y0: 350, vx: 4.5, vy: 2.1, r: 1.45, phase: 1.4 },
  { x0: 760, y0: 460, vx: 5.1, vy: 2.5, r: 2.0, phase: 2.7 },
  { x0: 1010, y0: 590, vx: 4.1, vy: 1.8, r: 1.5, phase: 4.1 },
  { x0: 640, y0: 270, vx: 4.8, vy: 2.4, r: 1.35, phase: 5.2 },
  { x0: 1180, y0: 420, vx: 4.3, vy: 2.2, r: 1.7, phase: 3.5 },
  { x0: 400, y0: 520, vx: 5.2, vy: 2.3, r: 1.4, phase: 0.9 },
  { x0: 890, y0: 310, vx: 4.6, vy: 2.0, r: 1.55, phase: 2.1 },
] as const;

/** Physical damped plucked architectural wire (1 px warm brass hairline) */
const PluckedWire: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stringDisp: number;
  stringEnergy: number;
  opacity: number;
  sec: number;
}> = ({ x1, y1, x2, y2, stringDisp, stringEnergy, opacity, sec }) => {
  if (opacity <= 0.004) return null;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const amp = stringDisp * 4.8;
  const harmonicAmp = -stringDisp * Math.cos(sec * 22.0) * 2.0 * stringEnergy;
  const mx = (x1 + x2) * 0.5 + nx * amp;
  const my = (y1 + y2) * 0.5 + ny * amp;

  const q1x = x1 + dx * 0.28 + nx * (amp * 0.72 + harmonicAmp);
  const q1y = y1 + dy * 0.28 + ny * (amp * 0.72 + harmonicAmp);
  const q2x = x1 + dx * 0.72 + nx * (amp * 0.72 - harmonicAmp);
  const q2y = y1 + dy * 0.72 + ny * (amp * 0.72 - harmonicAmp);

  const mainPath = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${q1x.toFixed(1)} ${q1y.toFixed(1)}, ${q2x.toFixed(1)} ${q2y.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  const ghostPath = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${(mx - nx * amp * 1.45).toFixed(1)} ${(my - ny * amp * 1.45).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;

  return (
    <g opacity={opacity}>
      {stringEnergy > 0.04 && (
        <path
          d={ghostPath}
          fill="none"
          stroke="rgba(244, 212, 152, 0.36)"
          strokeWidth={0.95}
          opacity={clamp01(stringEnergy * 0.85)}
        />
      )}
      <path
        d={mainPath}
        fill="none"
        stroke={`rgba(238, 206, 148, ${(0.28 + stringEnergy * 0.42).toFixed(3)})`}
        strokeWidth={1.05}
      />
      <circle cx={x1} cy={y1} r={2.0} fill="rgba(238, 206, 148, 0.62)" />
      <circle cx={x2} cy={y2} r={2.0} fill="rgba(238, 206, 148, 0.62)" />
    </g>
  );
};

function formatTimecode(sec: number): string {
  const clamped = Math.max(0, sec);
  const m = Math.floor(clamped / 60);
  const s = Math.floor(clamped % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const DarkroomFolioEngine: React.FC<{
  /** Absolute song frame at 30 fps (0..6596) */
  songFrame: number;
}> = ({ songFrame }) => {
  const sec = songFrame / EP01_MV_FPS;
  const audio = sampleEp01Audio(songFrame);
  const { rect, actRoman, actLabel, doorSlitBreath, outroClose, sliceWeights } =
    resolveActs(sec, audio.light);
  const B = EP01_ACT_BOUNDARIES;

  const globalFadeIn = easeOutSlow(prog(sec, 0.0, 1.8));
  const globalFadeOut = 1 - smoothStep(prog(sec, B.fadeOutStart, B.fadeOutEnd));
  const masterOp = globalFadeIn * globalFadeOut;

  // Act IV doorway amber fan weight (dims general window gobo slightly so the unlatched door leads the room light)
  const doorSeepOp =
    smoothStep(prog(sec, B.t34Start + 0.5, B.t34End + 0.2)) *
    (1 - smoothStep(prog(sec, B.t45Start - 0.1, B.t45Start + 1.6)));

  // Impressionist dappled chromatic light currents (Bonnard honey-gold + Monet turquoise/violet optical shimmer)
  const goboScale = 1 - doorSeepOp * 0.28;
  const sunDappleOp = (0.19 + audio.light * 0.11) * goboScale;
  const tealCurrentOp = 0.13 + audio.warmth * 0.07;
  const roseApricotOp = (0.09 + audio.light * 0.065) * goboScale;
  const driftA = Math.sin(sec * 0.072) * 34 + audio.light * 22;
  const driftB = Math.cos(sec * 0.055) * 26;
  const driftC = Math.sin(sec * 0.048 + 1.4) * 30;

  // Subtle unhurried internal pan per slice (<= 0.22 px/frame)
  const pan1Y = mix(-0.34, 0.32, clamp01(sec / 52));
  const pan2X = Math.sin(clamp01((sec - 52) / 88) * Math.PI) * 0.14;
  const pan2Y = mix(0.12, -0.14, clamp01((sec - 52) / 88));
  const pan3Y = mix(0.24, -0.24, clamp01((sec - 141) / 26));
  const pan4X = mix(-0.28, 0.28, clamp01((sec - 167) / 42));

  const paintingBrightness = 0.98 + audio.light * 0.09 + doorSlitBreath * 0.04;

  const anchorX = Math.max(180, Math.min(W - 180, rect.x + rect.w * 0.5));

  // Find active lyric cue and gently lingering previous cue
  let activeCue: PoeticLyricCue | null = null;
  let prevCue: PoeticLyricCue | null = null;
  for (let i = 0; i < EP01_LYRIC_CUES.length; i++) {
    const c = EP01_LYRIC_CUES[i];
    if (sec >= c.startSec - 0.14 && sec <= c.endSec + 0.25) {
      activeCue = c;
      if (i > 0) prevCue = EP01_LYRIC_CUES[i - 1];
      break;
    }
    if (sec > c.endSec + 0.25 && sec <= c.endSec + 1.55) {
      prevCue = c;
    }
  }
  const prevAfterimageOp =
    prevCue && sec >= prevCue.endSec - 0.1 && sec <= prevCue.endSec + 1.45
      ? 0.18 * (1 - smoothStep(prog(sec, prevCue.endSec + 0.05, prevCue.endSec + 1.45)))
      : 0;

  // Act zone weights
  const wTitle = 1 - smoothStep(prog(sec, 10.6, 12.6));
  const titleReveal = easeOutSlow(prog(sec, 0.8, 3.6));
  const wZoneRight =
    smoothStep(prog(sec, B.t12Start + 0.6, B.t12End + 0.3)) *
    (1 - smoothStep(prog(sec, B.t34Start, B.t34Start + 1.2)));
  const wZoneLeftBridge =
    smoothStep(prog(sec, B.t34End - 1.0, B.t34End + 0.3)) *
    (1 - smoothStep(prog(sec, B.t45Start - 0.2, B.t45Start + 0.9)));
  const wZoneBottomWide =
    smoothStep(prog(sec, B.t45End - 0.8, B.t45End + 0.4)) *
    (1 - smoothStep(prog(sec, B.colophonInStart - 0.8, B.colophonInStart + 1.2)));

  const t23 = smoothStep(prog(sec, B.t23Start, B.t23End));
  const rightZoneLeft = mix(728, 896, t23);
  const rightZoneWidth = mix(1020, 864, t23);

  const colophonOp =
    easeOutSlow(prog(sec, B.colophonInStart, B.colophonInStart + 2.4)) *
    (1 - smoothStep(prog(sec, B.fadeOutStart + 0.8, B.fadeOutEnd)));

  // Smoothly crossfaded wire weights per spatial plate (zero snap)
  const wWireAct1 = (1 - smoothStep(prog(sec, B.t12Start - 0.2, B.t12Start + 1.1))) * 0.82;
  const wWireRight =
    smoothStep(prog(sec, B.t12End - 0.6, B.t12End + 0.6)) *
    (1 - smoothStep(prog(sec, B.t34Start - 0.2, B.t34Start + 1.1))) *
    0.88;
  const wWireVertBridge =
    smoothStep(prog(sec, B.t34End - 0.6, B.t34End + 0.6)) *
    (1 - smoothStep(prog(sec, B.t45Start - 0.3, B.t45Start + 1.0))) *
    0.88;
  const wWireWideBottom =
    smoothStep(prog(sec, B.t45End - 0.7, B.t45End + 0.6)) *
    0.88 *
    (1 - outroClose * 0.7);
  const wxRight1 = mix(728, 896, t23);
  const wxRight2 = mix(1640, 1690, t23);
  const plumbFullOp = (1 - outroClose) * (1 - smoothStep(prog(sec, B.t45Start, B.t45End)));

  const rulerDriftPx = (sec * 20) % 16;

  // Ambient pigment bounce center on the plaster wall around the oil aperture
  const spillCx =
    rect.spillSide < -0.2
      ? rect.x - 110
      : rect.spillSide > 0.2
        ? rect.x + rect.w + 110
        : rect.x + rect.w * 0.5;
  const spillCy = rect.y + rect.h * 0.5;

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B1320", overflow: "hidden" }}>
      <AbsoluteFill style={{ opacity: masterOp }}>
        {/* ================================================================ */}
        {/* LAYER 1: Deep Nocturnal Prussian-Indigo Chromatic Shadow Bed     */}
        {/* (Impressionist rule: shadows hold deep blue/teal/plum, NEVER grey) */}
        {/* ================================================================ */}
        <AbsoluteFill
          style={{
            background: `
              radial-gradient(ellipse 80% 80% at 18% 20%, #162B42 0%, #0E1B2E 52%, #09111E 100%)
            `,
          }}
        />

        {/* ================================================================ */}
        {/* LAYER 2: 4-Act Cross-Dissolving Impressionist Oil-Wash Darkroom  */}
        {/* (Derived directly from each Act's Banana-3 painting pigments)    */}
        {/* ================================================================ */}
        {[
          { stem: "wall01-tide", w: sliceWeights.s1 },
          { stem: "wall02-foothold", w: sliceWeights.s2 },
          { stem: "wall03-seam", w: sliceWeights.s3 },
          { stem: "wall04-horizon", w: sliceWeights.s4 },
        ].map(({ stem, w }) =>
          w > 0.004 ? (
            <Img
              key={stem}
              src={staticFile(`being-small-world-ep01/mv/slices/${stem}.jpg`)}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                opacity: Number((w * (0.86 + audio.light * 0.08)).toFixed(3)),
                filter: `saturate(1.16) brightness(${(0.94 + audio.light * 0.08).toFixed(3)})`,
                pointerEvents: "none",
              }}
            />
          ) : null,
        )}

        {/* ================================================================ */}
        {/* LAYER 3: Impressionist Broken-Color Light Currents & Dappled Sun */}
        {/* (Bonnard honey-gold + Monet peacock-turquoise & twilight plum)   */}
        {/* ================================================================ */}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
        >
          <defs>
            {/* Warm Impressionist dappled sunlight (butter-gold -> honey-amber -> apricot) */}
            <radialGradient id="df3-sun-dapple" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={`rgba(255, 224, 152, ${(sunDappleOp * 1.18).toFixed(4)})`} />
              <stop offset="44%" stopColor={`rgba(242, 182, 102, ${(sunDappleOp * 0.62).toFixed(4)})`} />
              <stop offset="78%" stopColor={`rgba(218, 138, 86, ${(sunDappleOp * 0.18).toFixed(4)})`} />
              <stop offset="100%" stopColor="rgba(180, 104, 66, 0)" />
            </radialGradient>
            {/* Peacock-turquoise chromatic reflection (late Monet water-light echo) */}
            <radialGradient id="df3-teal-current" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={`rgba(66, 178, 186, ${(tealCurrentOp * 1.05).toFixed(4)})`} />
              <stop offset="52%" stopColor={`rgba(38, 126, 156, ${(tealCurrentOp * 0.45).toFixed(4)})`} />
              <stop offset="100%" stopColor="rgba(18, 66, 102, 0)" />
            </radialGradient>
            {/* Soft twilight lavender-rose inflection (Pierre Bonnard optical warmth) */}
            <radialGradient id="df3-apricot-rose" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={`rgba(224, 152, 142, ${(roseApricotOp * 0.92).toFixed(4)})`} />
              <stop offset="56%" stopColor={`rgba(146, 118, 184, ${(roseApricotOp * 0.42).toFixed(4)})`} />
              <stop offset="100%" stopColor="rgba(72, 62, 124, 0)" />
            </radialGradient>
            {/* Act IV Doorway warm molten-amber + turquoise-edge optical spill */}
            <linearGradient id="df3-door-fan" x1="100%" y1="50%" x2="0%" y2="50%">
              <stop
                offset="0%"
                stopColor={`rgba(255, 206, 122, ${(0.38 + audio.warmth * 0.12 + doorSlitBreath * 0.08).toFixed(3)})`}
              />
              <stop
                offset="26%"
                stopColor={`rgba(240, 168, 88, ${(0.20 + audio.warmth * 0.07).toFixed(3)})`}
              />
              <stop offset="58%" stopColor="rgba(76, 166, 174, 0.09)" />
              <stop offset="100%" stopColor="rgba(20, 40, 74, 0)" />
            </linearGradient>
            <filter id="df3-blur-soft" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="54" />
            </filter>
            <filter id="df3-door-blur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="34" />
            </filter>
          </defs>

          {/* Impressionist chromatic light currents (broken color harmony across the wall) */}
          <g filter="url(#df3-blur-soft)" style={{ mixBlendMode: "screen" }}>
            {/* 40-deg dappled honey-gold morning light pools (organic broken patches, not rigid blinds) */}
            <ellipse
              cx={340 + driftA}
              cy={240 + driftB * 0.6}
              rx={460}
              ry={230}
              transform={`rotate(36 ${340 + driftA} ${240 + driftB * 0.6})`}
              fill="url(#df3-sun-dapple)"
            />
            <ellipse
              cx={760 + driftA * 0.8}
              cy={560 + driftB * 0.5}
              rx={520}
              ry={240}
              transform={`rotate(38 ${760 + driftA * 0.8} ${560 + driftB * 0.5})`}
              fill="url(#df3-sun-dapple)"
              opacity="0.72"
            />
            <ellipse
              cx={1180 + driftA * 0.5}
              cy={820 + driftB * 0.4}
              rx={380}
              ry={190}
              transform={`rotate(34 ${1180 + driftA * 0.5} ${820 + driftB * 0.4})`}
              fill="url(#df3-sun-dapple)"
              opacity="0.48"
            />

            {/* Peacock-turquoise optical reflection drifting through upper-right & lower-left shadow */}
            <ellipse
              cx={1460 - driftC}
              cy={230 + driftB}
              rx={540}
              ry={310}
              transform={`rotate(-22 ${1460 - driftC} ${230 + driftB})`}
              fill="url(#df3-teal-current)"
            />
            <ellipse
              cx={260 + driftC * 0.7}
              cy={830 - driftB * 0.6}
              rx={480}
              ry={260}
              transform={`rotate(-28 ${260 + driftC * 0.7} ${830 - driftB * 0.6})`}
              fill="url(#df3-teal-current)"
              opacity="0.75"
            />

            {/* Delicate Bonnard coral-lavender chromatic accent bridging warm sun and cool shadow */}
            <ellipse
              cx={1020 + driftC * 0.5}
              cy={340 - driftB * 0.5}
              rx={390}
              ry={220}
              transform={`rotate(-18 ${1020 + driftC * 0.5} ${340 - driftB * 0.5})`}
              fill="url(#df3-apricot-rose)"
            />
          </g>

          {/* Act IV Architectural Trapezoidal Amber + Turquoise Doorway Light Fan */}
          {doorSeepOp > 0.005 && (
            <g
              opacity={doorSeepOp}
              filter="url(#df3-door-blur)"
              style={{ mixBlendMode: "screen" }}
            >
              <polygon
                points={`
                  ${(rect.x + 12).toFixed(1)},${(rect.y + 18).toFixed(1)}
                  ${(rect.x - 720).toFixed(1)},${(rect.y - 130).toFixed(1)}
                  ${(rect.x - 780).toFixed(1)},${(rect.y + rect.h + 160).toFixed(1)}
                  ${(rect.x + 12).toFixed(1)},${(rect.y + rect.h - 18).toFixed(1)}
                `}
                fill="url(#df3-door-fan)"
              />
            </g>
          )}

          {/* 8 warm Impressionist golden motes glowing gently inside dappled morning light */}
          <g>
            {DUST_SEEDS.map((d, i) => {
              const px = ((d.x0 + sec * d.vx) % (W - 200)) + 100;
              const py = ((d.y0 + sec * d.vy + Math.sin(sec * 0.4 + d.phase) * 9) % (H - 200)) + 100;
              const expectedY = 0.78 * (px - 120);
              const dist = Math.abs(py - expectedY);
              const inBeam = Math.exp(-(dist * dist) / (2 * 290 * 290));
              const twinkle = 0.6 + 0.4 * Math.sin(sec * 0.85 + d.phase * 2.1);
              const op = inBeam * twinkle * (0.30 + audio.light * 0.20);
              if (op < 0.015) return null;
              return <circle key={i} cx={px} cy={py} r={d.r} fill="#FCE8BF" opacity={op} />;
            })}
          </g>
        </svg>

        {/* ================================================================ */}
        {/* LAYER 3B: Aperture Warm Pigment Wall Bounce (Grounded Depth)     */}
        {/* ================================================================ */}
        {rect.spillStrength > 0.01 && (
          <AbsoluteFill
            style={{
              background: `
                radial-gradient(
                  ellipse ${rect.spillSide !== 0 ? "38% 52%" : "48% 42%"} at ${((spillCx / W) * 100).toFixed(1)}% ${((spillCy / H) * 100).toFixed(1)}%,
                  rgba(238, 178, 98, ${(0.12 * rect.spillStrength * (0.75 + audio.warmth * 0.42)).toFixed(3)}) 0%,
                  rgba(86, 152, 162, ${(0.045 * rect.spillStrength).toFixed(3)}) 48%,
                  rgba(0, 0, 0, 0) 78%
                )
              `,
              mixBlendMode: "screen",
              pointerEvents: "none",
            }}
          />
        )}

        {/* ================================================================ */}
        {/* LAYER 4: 20% Bespoke Per-Act Impasto Oil Painting Aperture       */}
        {/* (4 native Banana-3 paintings cross-dissolving inside one window) */}
        {/* ================================================================ */}
        {rect.h > 2.5 && (
          <div
            style={{
              position: "absolute",
              left: Number(rect.x.toFixed(2)),
              top: Number(rect.y.toFixed(2)),
              width: Number(rect.w.toFixed(2)),
              height: Number(rect.h.toFixed(2)),
              overflow: "hidden",
              boxShadow: `
                0 32px 86px rgba(4, 6, 11, 0.78),
                0 0 ${Math.round(52 + audio.warmth * 30)}px rgba(236, 176, 102, ${(0.09 + rect.spillStrength * 0.07).toFixed(3)})
              `,
              border: "1px solid rgba(242, 214, 166, 0.30)",
              backgroundColor: "#141A24",
            }}
          >
            <LivingOilSliceLayer
              stem="slice01-tide"
              songFrame={songFrame}
              weight={sliceWeights.s1}
              rectW={rect.w}
              rectH={rect.h}
              panX={0}
              panY={pan1Y}
              zoom={1.06}
              brightness={paintingBrightness}
            />
            <LivingOilSliceLayer
              stem="slice02-foothold"
              songFrame={songFrame}
              weight={sliceWeights.s2}
              rectW={rect.w}
              rectH={rect.h}
              panX={pan2X}
              panY={pan2Y}
              zoom={1.06}
              brightness={paintingBrightness}
            />
            <LivingOilSliceLayer
              stem="slice03-seam"
              songFrame={songFrame}
              weight={sliceWeights.s3}
              rectW={rect.w}
              rectH={rect.h}
              panX={0}
              panY={pan3Y}
              zoom={1.04}
              brightness={paintingBrightness + 0.03}
            />
            <LivingOilSliceLayer
              stem="slice04-horizon"
              songFrame={songFrame}
              weight={sliceWeights.s4}
              rectW={rect.w}
              rectH={rect.h}
              panX={pan4X}
              panY={0}
              zoom={1.05}
              brightness={paintingBrightness}
            />

            {/* Subtle studio glazing bevel & directional light catch */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: `
                  linear-gradient(132deg, rgba(255, 238, 202, ${(0.07 + audio.light * 0.06).toFixed(3)}) 0%, rgba(255, 238, 202, 0) 36%, rgba(6, 9, 16, 0.22) 100%)
                `,
                boxShadow:
                  "inset 0 0 0 1px rgba(255, 246, 226, 0.11), inset 0 0 26px rgba(5, 8, 15, 0.30)",
                pointerEvents: "none",
              }}
            />
          </div>
        )}

        {/* ================================================================ */}
        {/* LAYER 5: Architectural Drafting Hairlines, Chapter Seal & Wire   */}
        {/* ================================================================ */}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
        >
          {/* Folio top & bottom rails */}
          <line x1={120} y1={78} x2={W - 120} y2={78} stroke="rgba(238, 216, 180, 0.16)" strokeWidth={0.8} />
          <line x1={120} y1={1002} x2={W - 120} y2={1002} stroke="rgba(238, 216, 180, 0.16)" strokeWidth={0.8} />

          {/* Four restrained corner drafting crosshairs pinning the 20% oil aperture */}
          {rect.anchorTicks > 0.02 && rect.h > 20 && (
            <g stroke="rgba(240, 212, 160, 0.50)" strokeWidth={0.9} opacity={rect.anchorTicks}>
              {[
                { cx: rect.x - 13, cy: rect.y - 13 },
                { cx: rect.x + rect.w + 13, cy: rect.y - 13 },
                { cx: rect.x - 13, cy: rect.y + rect.h + 13 },
                { cx: rect.x + rect.w + 13, cy: rect.y + rect.h + 13 },
              ].map((pt, idx) => (
                <g key={idx}>
                  <line x1={pt.cx - 5.5} y1={pt.cy} x2={pt.cx + 5.5} y2={pt.cy} />
                  <line x1={pt.cx} y1={pt.cy - 5.5} x2={pt.cx} y2={pt.cy + 5.5} />
                </g>
              ))}
            </g>
          )}

          {/* Quiet modern brass diamond pin (zero antique chop seals, zero redundant header text) */}
          {wZoneLeftBridge > 0.02 && (
            <g opacity={wZoneLeftBridge * 0.78}>
              <polygon
                points={`${rect.x - 131},194 ${rect.x - 127.5},197.5 ${rect.x - 131},201 ${rect.x - 134.5},197.5`}
                fill="#ECC784"
              />
            </g>
          )}

          {/* Subtle vertical plumb line (broken cleanly in Act V so zero line crosses centered text) */}
          {plumbFullOp > 0.01 && (
            <line
              x1={anchorX}
              y1={rect.y + rect.h + 16}
              x2={anchorX}
              y2={992}
              stroke="rgba(238, 208, 154, 0.16)"
              strokeWidth={0.8}
              strokeDasharray="2 7"
              opacity={plumbFullOp}
            />
          )}

          {/* Single physical plucked brass architectural wire (smoothly crossfaded across spatial plates) */}
          <PluckedWire
            x1={180}
            y1={666}
            x2={960}
            y2={666}
            stringDisp={audio.stringDisp}
            stringEnergy={audio.stringEnergy}
            opacity={wWireAct1}
            sec={sec}
          />
          <PluckedWire
            x1={wxRight1}
            y1={418}
            x2={wxRight2}
            y2={418}
            stringDisp={audio.stringDisp}
            stringEnergy={audio.stringEnergy}
            opacity={wWireRight}
            sec={sec}
          />
          <PluckedWire
            x1={rect.x - 56}
            y1={184}
            x2={rect.x - 56}
            y2={896}
            stringDisp={audio.stringDisp}
            stringEnergy={audio.stringEnergy}
            opacity={wWireVertBridge}
            sec={sec}
          />
          <PluckedWire
            x1={236}
            y1={576}
            x2={1684}
            y2={576}
            stringDisp={audio.stringDisp}
            stringEnergy={audio.stringEnergy}
            opacity={wWireWideBottom}
            sec={sec}
          />

          {/* EP01 Signature Motif: Drifting bottom millimeter scale ("刚量好的刻度，一抬头又往后退") */}
          <g clipPath="url(#df2-ruler-clip)">
            <defs>
              <clipPath id="df2-ruler-clip">
                <rect x={120} y={992} width={W - 240} height={24} />
              </clipPath>
            </defs>
            {Array.from({ length: 108 }).map((_, idx) => {
              const x = 112 + idx * 16 + rulerDriftPx;
              const isMajor = idx % 5 === 0;
              return (
                <line
                  key={idx}
                  x1={x}
                  y1={1002}
                  x2={x}
                  y2={isMajor ? 1013 : 1008}
                  stroke={isMajor ? "rgba(238, 216, 180, 0.34)" : "rgba(238, 216, 180, 0.17)"}
                  strokeWidth={0.8}
                />
              );
            })}
          </g>

          {/* Immovable warm-gold foothold anchor needle on the drifting ruler */}
          <g opacity={1 - outroClose * 0.85}>
            <line
              x1={anchorX}
              y1={993}
              x2={anchorX}
              y2={1016}
              stroke="rgba(244, 210, 146, 0.85)"
              strokeWidth={1.3}
            />
            <polygon
              points={`${anchorX},998 ${anchorX + 3.8},1002 ${anchorX},1006 ${anchorX - 3.8},1002`}
              fill="#EECA86"
            />
          </g>
        </svg>

        {/* ================================================================ */}
        {/* LAYER 6: Top & Bottom Monograph Marginalia                       */}
        {/* ================================================================ */}
        <div
          style={{
            position: "absolute",
            top: 44,
            left: 120,
            right: 120,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            pointerEvents: "none",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 11.5,
                letterSpacing: "0.24em",
                color: "rgba(238, 214, 172, 0.64)",
              }}
            >
              EP.01
            </span>
            <span style={{ color: "rgba(238, 214, 172, 0.28)", fontSize: 11 }}>/</span>
            <span
              style={{
                fontFamily: FONT_ZHUQUE,
                fontSize: 14.5,
                letterSpacing: "0.22em",
                color: "rgba(244, 238, 226, 0.68)",
              }}
            >
              乐观那一步
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <span
              style={{
                fontFamily: FONT_CORMORANT,
                fontSize: 14,
                fontStyle: "italic",
                letterSpacing: "0.20em",
                color: "rgba(232, 216, 188, 0.50)",
              }}
            >
              {actRoman} · {actLabel}
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 11.5,
                letterSpacing: "0.18em",
                fontVariantNumeric: "tabular-nums",
                color: "rgba(238, 214, 172, 0.56)",
              }}
            >
              {formatTimecode(sec)}
            </span>
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 34,
            left: 120,
            right: 120,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            pointerEvents: "none",
          }}
        >
          <span
            style={{
              fontFamily: FONT_CORMORANT,
              fontSize: 14,
              letterSpacing: "0.24em",
              color: "rgba(232, 222, 204, 0.42)",
            }}
          >
            BEING&apos;S SMALL WORLD
          </span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 10.5,
              letterSpacing: "0.22em",
              color: "rgba(232, 222, 204, 0.36)",
            }}
          >
            PODCAST.BEING.NET.AI
          </span>
        </div>

        {/* ================================================================ */}
        {/* LAYER 7: Bespoke Pure-SVG Hero Title & Sculpted Monograph Lyrics */}
        {/* ================================================================ */}

        {/* Act I: Hand-sculpted pure-SVG vector title lockup */}
        <SvgHeroTitleArtwork
          opacity={wTitle}
          revealProgress={titleReveal}
          lightEnv={audio.light}
        />

        {/* Act II & III: Horizontal asymmetric sculpted Zhuque Fangsong poetry */}
        {wZoneRight > 0.004 && (
          <div
            style={{
              position: "absolute",
              left: Number(rightZoneLeft.toFixed(1)),
              top: 472,
              width: Number(rightZoneWidth.toFixed(1)),
              opacity: wZoneRight,
              pointerEvents: "none",
            }}
          >
            {prevCue && prevAfterimageOp > 0.004 && (
              <div style={{ position: "absolute", left: 0, right: 0, top: -124 }}>
                <SculptedHorizontalLyric
                  cue={prevCue}
                  sec={sec}
                  align="left"
                  scale={0.82}
                  isAfterimage
                  afterimageOpacity={prevAfterimageOp}
                />
              </div>
            )}
            {activeCue && (
              <SculptedHorizontalLyric
                cue={activeCue}
                sec={sec}
                align="left"
                scale={mix(0.96, 1.04, t23)}
              />
            )}
          </div>
        )}

        {/* Act IV (Bridge): Oriental Vertical Monograph Poetry standing inside the amber doorway fan */}
        {wZoneLeftBridge > 0.004 && (
          <div
            style={{
              position: "absolute",
              right: W - (rect.x - 116),
              top: 230,
              opacity: wZoneLeftBridge,
              pointerEvents: "none",
            }}
          >
            {prevCue && prevAfterimageOp > 0.004 && (
              <div style={{ position: "absolute", right: 204, top: 24 }}>
                <SculptedVerticalBridgeLyric
                  cue={prevCue}
                  sec={sec}
                  isAfterimage
                  afterimageOpacity={prevAfterimageOp * 0.85}
                />
              </div>
            )}
            {activeCue && <SculptedVerticalBridgeLyric cue={activeCue} sec={sec} />}
          </div>
        )}

        {/* Act V (Final Chorus + Outro): Spacious centered sculpted poetry below panoramic dawn horizon */}
        {wZoneBottomWide > 0.004 && (
          <div
            style={{
              position: "absolute",
              left: 220,
              right: 220,
              top: 660,
              opacity: wZoneBottomWide,
              pointerEvents: "none",
            }}
          >
            {prevCue && prevAfterimageOp > 0.004 && (
              <div style={{ position: "absolute", left: 0, right: 0, top: -72 }}>
                <SculptedHorizontalLyric
                  cue={prevCue}
                  sec={sec}
                  align="center"
                  scale={0.72}
                  isAfterimage
                  afterimageOpacity={prevAfterimageOp * 0.68}
                />
              </div>
            )}
            {activeCue && (
              <SculptedHorizontalLyric
                cue={activeCue}
                sec={sec}
                align="center"
                scale={activeCue.section === "outro" ? 1.06 : 0.98}
              />
            )}
          </div>
        )}

        {/* Quiet End Colophon with Genuine Hand-Drawn Being Signature */}
        {colophonOp > 0.004 && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 20,
              opacity: colophonOp,
              pointerEvents: "none",
            }}
          >
            <svg width={136} height={66} viewBox="0 0 164 80" fill="none">
              <g stroke="#F4ECDC" strokeLinecap="round" strokeLinejoin="round">
                {BEING_SIG_PATHS.map((st, idx) => (
                  <path
                    key={idx}
                    d={st.d}
                    strokeWidth={Number((3.1 * (st.weightScale ?? 1)).toFixed(2))}
                  />
                ))}
              </g>
            </svg>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 11.5,
                letterSpacing: "0.32em",
                color: "rgba(236, 214, 174, 0.62)",
              }}
            >
              EP.01 &nbsp;·&nbsp; 乐观那一步 &nbsp;·&nbsp; 2026
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* LAYER 8: Fine Static Linen Weave + Deep Nocturnal Blue Vignette  */}
        {/* ================================================================ */}
        <LinenAtmosphereOverlay opacity={0.032} />
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse 88% 88% at 50% 50%, rgba(0,0,0,0) 58%, rgba(6, 11, 22, 0.42) 100%)",
            pointerEvents: "none",
          }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
