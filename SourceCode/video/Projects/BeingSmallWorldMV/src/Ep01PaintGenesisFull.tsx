import React from "react";
import { Audio, Video } from "@remotion/media";
import { AbsoluteFill, Easing, Img, staticFile, useCurrentFrame } from "remotion";
import {
  CelestialSpiralLayer,
  FONT_MONO,
  FONT_SERIF_VF,
  V8Wordmark,
  clamp01,
  mix,
  prog,
  usePodcastFonts,
} from "../../../shared/remotion/small-world";
import { EP01_MV_FPS, EP01_MV_TOTAL_FRAMES, sampleEp01Audio } from "./ep01AudioData";
import { projectCanvasToScreen } from "./ep01CameraTrack";
import { EP01_LYRIC_CUES, type PoeticLyricCue } from "./ep01Lyrics";
import { FONT_CORMORANT, useMvEditorialFonts } from "./SvgEditorialArt";

const EASE_CINEMA = Easing.bezier(0.36, 0, 0.22, 1);
const EASE_OUT_SOFT = Easing.bezier(0.18, 0.9, 0.28, 1);

// Full lyric timeline including Being's authentic podcast spoken echo at 208.3s (theme-song.json)
const FULL_MV_CUES: readonly (PoeticLyricCue & { isSpokenEcho?: boolean })[] = [
  ...EP01_LYRIC_CUES,
  {
    id: 32,
    startSec: 208.15,
    endSec: 212.9,
    line1: "只是此刻，我确实站在这里。",
    section: "outro",
    emphasis: true,
    isSpokenEcho: true,
  },
];

// Genuine 5-stroke hand-drawn "Being" signature paths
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

// Design C (B2 Cloud-Steps): 12 curated dawn motes drifting gently from the blooming peach-rose cloud rift
// toward the cantilevered moon-porcelain steps during Bridge ("就留一道没关死的门缝 / 那一点乐观")
const DAWN_RIFT_MOTES: readonly {
  nx0: number;
  ny0: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  radius: number;
  delaySec: number;
  brightness: number;
  tone: "pearl" | "peach" | "seafoam";
}[] = [
  { nx0: 0.34, ny0: 0.44, vx: 0.0085, vy: 0.0038, swayAmp: 0.012, swayFreq: 0.52, phase: 0.4, radius: 2.6, delaySec: 0.3, brightness: 0.90, tone: "pearl" },
  { nx0: 0.40, ny0: 0.53, vx: 0.0075, vy: 0.0022, swayAmp: 0.010, swayFreq: 0.46, phase: 1.8, radius: 2.1, delaySec: 0.9, brightness: 0.80, tone: "peach" },
  { nx0: 0.45, ny0: 0.46, vx: 0.0092, vy: 0.0046, swayAmp: 0.013, swayFreq: 0.58, phase: 3.1, radius: 3.1, delaySec: 1.5, brightness: 0.95, tone: "peach" },
  { nx0: 0.38, ny0: 0.58, vx: 0.0068, vy: 0.0018, swayAmp: 0.009, swayFreq: 0.44, phase: 4.3, radius: 2.0, delaySec: 2.2, brightness: 0.76, tone: "seafoam" },
  { nx0: 0.50, ny0: 0.42, vx: 0.0082, vy: 0.0052, swayAmp: 0.011, swayFreq: 0.54, phase: 5.5, radius: 2.5, delaySec: 2.9, brightness: 0.86, tone: "pearl" },
  { nx0: 0.43, ny0: 0.50, vx: 0.0080, vy: 0.0040, swayAmp: 0.012, swayFreq: 0.50, phase: 0.9, radius: 2.9, delaySec: 3.6, brightness: 0.92, tone: "peach" },
  { nx0: 0.53, ny0: 0.51, vx: 0.0072, vy: 0.0042, swayAmp: 0.010, swayFreq: 0.48, phase: 2.4, radius: 2.2, delaySec: 4.3, brightness: 0.82, tone: "seafoam" },
  { nx0: 0.36, ny0: 0.48, vx: 0.0090, vy: 0.0032, swayAmp: 0.011, swayFreq: 0.56, phase: 3.7, radius: 2.6, delaySec: 5.1, brightness: 0.88, tone: "pearl" },
  { nx0: 0.48, ny0: 0.56, vx: 0.0074, vy: 0.0036, swayAmp: 0.012, swayFreq: 0.45, phase: 5.0, radius: 2.4, delaySec: 5.9, brightness: 0.84, tone: "peach" },
  { nx0: 0.56, ny0: 0.46, vx: 0.0065, vy: 0.0054, swayAmp: 0.009, swayFreq: 0.53, phase: 1.2, radius: 2.8, delaySec: 6.7, brightness: 0.90, tone: "pearl" },
  { nx0: 0.41, ny0: 0.41, vx: 0.0088, vy: 0.0044, swayAmp: 0.011, swayFreq: 0.49, phase: 2.9, radius: 2.2, delaySec: 7.4, brightness: 0.78, tone: "seafoam" },
  { nx0: 0.51, ny0: 0.54, vx: 0.0076, vy: 0.0038, swayAmp: 0.010, swayFreq: 0.51, phase: 4.1, radius: 2.5, delaySec: 8.1, brightness: 0.86, tone: "peach" },
];

const TIASAILE_CAT_PATH =
  "M322.9 218.1 L315 162.8 L359 197.2 A120 120 0 0 1 441 197.2 L485 162.8 L477.1 218.1 A120 120 0 1 1 322.9 218.1 Z";

/** Soft darkroom photo-paper wipe mask (left->right or right->left feathered develop, zero KTV jump). */
function darkroomWipeStyle(p: number, reverse = false): React.CSSProperties {
  const k = clamp01(p);
  if (k >= 0.998) return {};
  const edge = mix(-24, 124, k);
  const lo = Math.max(0, edge - 22).toFixed(1);
  const hi = Math.min(100, edge + 22).toFixed(1);
  const dir = reverse ? "to left" : "to right";
  const grad = `linear-gradient(${dir}, rgba(0,0,0,1) 0%, rgba(0,0,0,1) ${lo}%, rgba(0,0,0,0) ${hi}%, rgba(0,0,0,0) 100%)`;
  return {
    WebkitMaskImage: grad,
    maskImage: grad,
  };
}

/**
 * Official darkroom TIASAILE moonlight astrolabe medallion (100% original geometry & purple-gold
 * palette from tiasaile-logo-icon.svg / V8CatToTiasaileHalo, video-calibrated stroke weight for
 * crisp H.264 yuv420p clarity inside the darkroom moonlight disc).
 */
const TiasaileDarkroomMedallion: React.FC<{
  size: number;
  idPrefix: string;
  opacity?: number;
  rotateDeg?: number;
  scale?: number;
}> = ({ size, idPrefix, opacity = 1, rotateDeg = 0, scale = 1 }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: "50%",
      overflow: "hidden",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      border: "1.5px solid rgba(212, 175, 106, 0.62)",
      background:
        "radial-gradient(circle at 44% 38%, rgba(247, 242, 232, 0.94) 0%, rgba(226, 219, 236, 0.82) 64%, rgba(62, 48, 104, 0.42) 100%)",
      boxShadow:
        "0 0 28px -4px rgba(212, 175, 106, 0.42), inset 0 1px 3px rgba(255, 250, 240, 0.50)",
      opacity,
      transform: `scale(${scale.toFixed(4)}) rotate(${rotateDeg.toFixed(2)}deg)`,
      flexShrink: 0,
    }}
  >
    <svg
      viewBox="0 0 800 800"
      width={size}
      height={size}
      style={{
        display: "block",
        transform: "translateY(-1.8%) scale(1.24)",
      }}
    >
      <defs>
        <mask id={`${idPrefix}-behind`} maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="800">
          <rect width="800" height="800" fill="#FFFFFF" />
          <circle cx="400" cy="310" r="136" fill="#000000" />
        </mask>
      </defs>
      <g transform="translate(0, 105)">
        <g fill="#C49642" style={{ filter: "drop-shadow(0 2px 3px rgba(74, 52, 16, 0.25))" }}>
          <path transform="translate(180,170) scale(1.25)" d="M0 -12 C1.4 -3.6 3.6 -1.4 12 0 C3.6 1.4 1.4 3.6 0 12 C-1.4 3.6 -3.6 1.4 -12 0 C-3.6 -1.4 -1.4 -3.6 0 -12 Z" />
          <path transform="translate(628,188) scale(0.95)" d="M0 -12 C1.4 -3.6 3.6 -1.4 12 0 C3.6 1.4 1.4 3.6 0 12 C-1.4 3.6 -3.6 1.4 -12 0 C-3.6 -1.4 -1.4 -3.6 0 -12 Z" />
          <path transform="translate(602,430) scale(0.80)" d="M0 -12 C1.4 -3.6 3.6 -1.4 12 0 C3.6 1.4 1.4 3.6 0 12 C-1.4 3.6 -3.6 1.4 -12 0 C-3.6 -1.4 -1.4 -3.6 0 -12 Z" />
          <circle cx="216" cy="428" r="6" />
        </g>
        <g mask={`url(#${idPrefix}-behind)`}>
          <ellipse
            cx="400"
            cy="310"
            rx="235"
            ry="72"
            transform="rotate(-18 400 310)"
            fill="none"
            stroke="#C49642"
            strokeWidth="13"
          />
        </g>
        <path
          d={TIASAILE_CAT_PATH}
          fill="none"
          stroke="#3B2E6E"
          strokeWidth="15"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </g>
    </svg>
  </div>
);

/** Smooth calligraphic brush-flow directional reveal mask (horizontal 90deg or vertical 180deg). */
function brushFlowWipeStyle(
  p: number,
  startPct: number,
  endPct: number,
  angleDeg: 90 | 180,
  featherPct = 6.5,
): React.CSSProperties {
  const k = clamp01(p);
  if (k >= 0.998) return {};
  const edge = mix(startPct - featherPct, endPct + featherPct, k);
  const lo = Math.max(0, edge - featherPct).toFixed(2);
  const hi = Math.min(100, edge + featherPct).toFixed(2);
  const grad = `linear-gradient(${angleDeg}deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) ${lo}%, rgba(0,0,0,0) ${hi}%, rgba(0,0,0,0) 100%)`;
  return {
    WebkitMaskImage: grad,
    maskImage: grad,
  };
}

/**
 * Locked Art-House Film Title Lockup · Layout B2 + Colorway C1 ("乐观那一步"):
 * - Oriental vertical-horizontal composition: slender vertical glacier mist-blue "乐 / 观" left,
 *   tapered 1px mist-silver breath hairline center, sweeping porcelain-ivory "那 一 步" right.
 * - 5 zero-offset 2x-supersampled (1800x900 -> 900x450) lossless RGBA calligraphy layers derived
 *   from bespoke 2K slender literary cinema hand-lettering, written sequentially along natural brush flow.
 */
const SongTitleB2C1Calligraphy: React.FC<{ tSec: number }> = ({ tSec }) => {
  const pLe = EASE_OUT_SOFT(prog(tSec, 1.70, 2.75));
  const pGuan = EASE_OUT_SOFT(prog(tSec, 2.25, 3.30));
  const pLine = EASE_OUT_SOFT(prog(tSec, 2.55, 3.65));
  const pNa = EASE_OUT_SOFT(prog(tSec, 2.95, 4.05));
  const pYi = EASE_OUT_SOFT(prog(tSec, 3.55, 4.45));
  const pBu = EASE_OUT_SOFT(prog(tSec, 3.95, 5.25));
  const pSub = EASE_OUT_SOFT(prog(tSec, 4.70, 5.95));
  const pCredit = EASE_OUT_SOFT(prog(tSec, 5.15, 6.35));

  // Subtle moonlight breath glow on settled "那一步" (no yellow gold, pure cool porcelain luminescence)
  const breathT = prog(tSec, 5.4, 8.6);
  const buBright = breathT > 0.01 && breathT < 0.99 ? 1.0 + Math.sin(breathT * Math.PI) * 0.045 : 1.0;

  const layers: readonly {
    file: string;
    p: number;
    angle: 90 | 180;
    s0: number;
    s1: number;
    feather: number;
    dx: number;
    dy: number;
    extraBright?: number;
  }[] = [
    { file: "title-b2c1-le.png", p: pLe, angle: 180, s0: 10, s1: 53, feather: 7.0, dx: 0, dy: -6 },
    { file: "title-b2c1-guan.png", p: pGuan, angle: 180, s0: 50, s1: 90, feather: 7.0, dx: 0, dy: -6 },
    { file: "title-b2c1-na.png", p: pNa, angle: 90, s0: 27, s1: 50, feather: 6.0, dx: -7, dy: 0 },
    { file: "title-b2c1-yi.png", p: pYi, angle: 90, s0: 47, s1: 71, feather: 4.5, dx: -9, dy: 0 },
    { file: "title-b2c1-bu.png", p: pBu, angle: 180, s0: 14, s1: 89, feather: 8.0, dx: 0, dy: -6, extraBright: buBright },
  ];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        flexShrink: 0,
      }}
    >
      {/* 900x450 Optical-Centered B2-C1 Calligraphic Sculpture Box */}
      <div
        style={{
          position: "relative",
          width: 900,
          height: 450,
          flexShrink: 0,
        }}
      >
        {/* 5 Lossless Brushwork Character Layers */}
        {layers.map((layer) =>
          layer.p > 0.004 ? (
            <Img
              key={layer.file}
              src={staticFile(`being-small-world-ep01/mv/${layer.file}`)}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                display: "block",
                opacity: clamp01(layer.p * 1.9),
                transform: `translate3d(${mix(layer.dx, 0, layer.p).toFixed(2)}px, ${mix(layer.dy, 0, layer.p).toFixed(2)}px, 0)`,
                filter:
                  layer.extraBright && layer.extraBright > 1.002
                    ? `drop-shadow(0 4px 12px rgba(4, 7, 15, 0.72)) brightness(${layer.extraBright.toFixed(3)})`
                    : "drop-shadow(0 4px 12px rgba(4, 7, 15, 0.72))",
                ...brushFlowWipeStyle(layer.p, layer.s0, layer.s1, layer.angle, layer.feather),
              }}
            />
          ) : null,
        )}

        {/* Tapered 1px Seafoam-to-DawnPeach Breath Hairline echoing B2 Cloud-Steps palette */}
        {pLine > 0.004 && (
          <div
            style={{
              position: "absolute",
              left: 249,
              top: 66,
              width: 1,
              height: 332,
              background:
                "linear-gradient(to bottom, rgba(166, 213, 224, 0) 0%, rgba(166, 213, 224, 0.56) 20%, rgba(214, 206, 224, 0.50) 54%, rgba(242, 198, 178, 0.54) 82%, rgba(242, 198, 178, 0) 100%)",
              transform: `scaleY(${pLine.toFixed(4)})`,
              transformOrigin: "top center",
              opacity: clamp01(pLine * 1.5),
            }}
          />
        )}
      </div>

      {/* Quiet Seafoam-to-Peach Editorial Echo + Song Credit anchored cleanly inside the lower dark basin */}
      <div
        style={{
          marginTop: -26,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 9,
        }}
      >
        {pSub > 0.004 && (
          <span
            style={{
              fontFamily: FONT_CORMORANT,
              fontStyle: "italic",
              fontSize: 21,
              fontWeight: 500,
              letterSpacing: "0.18em",
              paddingLeft: "0.18em",
              color: "rgba(210, 226, 236, 0.72)",
              opacity: pSub,
              transform: `translate3d(0, ${mix(6, 0, pSub).toFixed(2)}px, 0)`,
              textShadow: "0 2px 14px rgba(4, 7, 15, 0.88)",
            }}
          >
            One Quiet Step
          </span>
        )}

        {pCredit > 0.004 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 15,
              opacity: pCredit * 0.58,
              transform: `translate3d(0, ${mix(5, 0, pCredit).toFixed(2)}px, 0)`,
            }}
          >
            <div
              style={{
                width: mix(0, 26, pCredit),
                height: 1,
                background: "linear-gradient(to right, rgba(166, 213, 224, 0), rgba(166, 213, 224, 0.56))",
              }}
            />
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 10.5,
                letterSpacing: "0.42em",
                paddingLeft: "0.42em",
                color: "#E8E6E8",
                textShadow: "0 1px 10px rgba(4, 7, 15, 0.90)",
              }}
            >
              A SONG BY BEING
            </span>
            <div
              style={{
                width: mix(0, 26, pCredit),
                height: 1,
                background: "linear-gradient(to left, rgba(242, 198, 178, 0), rgba(242, 198, 178, 0.56))",
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Locked Art-House Song Title Lockup ("乐观那一步" · B2-C1):
 * Compact TIASAILE moonlight medallion + handwritten V8Wordmark imprint above,
 * cradling the mist-blue & porcelain-white vertical-horizontal calligraphy sculpture below.
 */
const SteppedSongTitleLockup: React.FC<{ tSec: number }> = ({ tSec }) => {
  if (tSec > 12.6) return null;

  const brandIn = EASE_OUT_SOFT(prog(tSec, 0.55, 2.1));
  const wordmarkReveal = prog(tSec, 0.9, 3.4);

  const exitRaw = prog(tSec, 9.2, 12.15);
  const exitEased = EASE_CINEMA(exitRaw);
  const masterOp = 1.0 - exitEased;
  if (masterOp <= 0.004) return null;

  const exitX = mix(0, 14, exitEased);
  const exitY = mix(0, 8, exitEased);
  const exitBlur = exitEased > 0.01 ? exitEased * 3.8 : 0;

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        paddingBottom: 44,
        opacity: masterOp,
        transform: `translate3d(${exitX.toFixed(2)}px, ${exitY.toFixed(2)}px, 0)`,
        filter: exitBlur > 0.05 ? `blur(${exitBlur.toFixed(2)}px)` : undefined,
        pointerEvents: "none",
      }}
    >
      {/* Compact Brand Imprint above the B2-C1 calligraphy lockup */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 15,
          marginBottom: -12,
          opacity: brandIn * 0.92,
          transform: `translate3d(0, ${mix(6, 0, brandIn).toFixed(2)}px, 0)`,
        }}
      >
        <TiasaileDarkroomMedallion
          size={52}
          idPrefix="ep01-open-cat"
          opacity={brandIn}
          scale={mix(0.92, 1.0, brandIn)}
          rotateDeg={mix(-10, 0, brandIn)}
        />
        <V8Wordmark
          width={190}
          idPrefix="ep01-open-wm"
          revealProgress={wordmarkReveal}
          style={{ marginTop: 3 }}
        />
      </div>

      {/* B2-C1 Art-House Hand-Lettered Title Sculpture */}
      <SongTitleB2C1Calligraphy tSec={tSec} />
    </AbsoluteFill>
  );
};

/**
 * MV Three-State Poetic Lyric Choreography System:
 * - Splits every cue into natural two-beat vocal cadence (line1 -> breath -> line2, zero comma!)
 * - Soft darkroom wipe + micro-focus develop + harmonic line1 dimming (0.94 -> 0.56) as line2 lands
 * - Three restrained cinematic layout modes mapped to actual camera negative space:
 *     1) Side-margin poetic stanza (Verse 1 / Pre 1 / Verse 2 / Pre 2 / early Bridge)
 *     2) Widescreen centered two-tier anchoring (Chorus 1 / Chorus 2 / Final Chorus)
 *     3) Dawn-sea right-side monologue (Bridge doorway break) & serene centered epilogue (Outro)
 * - Color temperature evolves subtly with the painting from Moonlit Silver -> Canvas Ivory -> Dawn Amber
 */
type LyricPlacement =
  | "side-left-upper"
  | "side-right-upper"
  | "side-left-lower"
  | "side-right-lower"
  | "chorus-center"
  | "bridge-dawn-right"
  | "outro-center";

function resolveLyricPlacement(cue: PoeticLyricCue & { isSpokenEcho?: boolean }): LyricPlacement {
  if (cue.isSpokenEcho || cue.section === "outro") return "outro-center";
  if (cue.section === "chorus") return "chorus-center";
  // Bridge on B2 Cloud-Steps:
  // - id 21-22: upper sky mist -> rest in deep twilight lower-left corner
  // - id 23-24 ("门缝" / "那一点乐观"): central peach dawn rift opens -> sit serenely in deep twilight lower-left / upper-right
  if (cue.section === "bridge") {
    return cue.id >= 23 ? "bridge-dawn-right" : "side-left-lower";
  }
  // Verse 1: id 0,1 stone steps on lower-right -> open upper-left night sky
  //          id 2,3 mist horizon & lower-left orbital arc -> open upper-right twilight sky
  if (cue.id === 0 || cue.id === 1) return "side-left-upper";
  if (cue.id === 2 || cue.id === 3) return "side-right-upper";
  // Pre-Chorus 1: tracing upper orbital arcs -> open lower-left deep twilight basin
  if (cue.id >= 4 && cue.id <= 6) return "side-left-lower";
  // Verse 2: upper swirling twilight clouds -> deep lower-left plum-indigo cloud zone
  if (cue.id >= 11 && cue.id <= 14) return "side-left-lower";
  // Pre-Chorus 2: lower-left deep indigo clouds -> open upper-left twilight corner
  if (cue.id === 15 || cue.id === 16) return "side-left-upper";
  return "chorus-center";
}

const MvPoeticLyricsLayer: React.FC<{
  tSec: number;
  lightEnv: number;
}> = ({ tSec, lightEnv }) => {
  let activeCue: (PoeticLyricCue & { isSpokenEcho?: boolean }) | null = null;
  for (const cue of FULL_MV_CUES) {
    const pre = cue.isSpokenEcho ? 0.25 : 0.14;
    const post = cue.isSpokenEcho ? 0.7 : 0.28;
    if (tSec >= cue.startSec - pre && tSec <= cue.endSec + post) {
      activeCue = cue;
      break;
    }
  }
  if (!activeCue) return null;
  // Scheme 2 Gallery Plaque renders Being's authentic spoken echo cleanly below the framed canvas!
  if (activeCue.isSpokenEcho) return null;

  const isEcho = Boolean(activeCue.isSpokenEcho);
  const pre = isEcho ? 0.25 : 0.14;
  const post = isEcho ? 0.7 : 0.28;
  const dur = Math.max(0.5, activeCue.endSec - activeCue.startSec);

  // Two-beat natural vocal timing
  const tIn1 = isEcho ? 1.15 : activeCue.section === "outro" ? 0.95 : 0.72;
  const line1Wipe = EASE_OUT_SOFT(prog(tSec, activeCue.startSec - pre, activeCue.startSec - pre + tIn1));

  const splitSec = activeCue.line2
    ? activeCue.startSec + dur * (activeCue.splitRatio ?? 0.44) - 0.08
    : activeCue.endSec + 10;
  const tIn2 = activeCue.section === "bridge" ? 0.88 : 0.70;
  const line2Wipe = activeCue.line2
    ? EASE_OUT_SOFT(prog(tSec, splitSec, splitSec + tIn2))
    : 0;

  // Smooth whole-stanza whisper exit
  const exitDur = isEcho ? 1.25 : 0.58;
  const exitP = EASE_CINEMA(prog(tSec, activeCue.endSec + post - exitDur, activeCue.endSec + post));
  const stanzaOp = 1.0 - exitP;
  if (stanzaOp <= 0.004) return null;

  const exitDriftY = mix(0, -6, exitP);

  // Harmonic dimming of line1 once line2 lands (keeps eye naturally on the sung phrase)
  const line1HarmonicDim = activeCue.line2 ? mix(1.0, 0.56, EASE_CINEMA(line2Wipe)) : 1.0;

  // Color temperature evolves organically with B2: Seafoam Moonlit Chalk -> Porcelain Ivory -> Tender Dawn Peach-Pearl
  const dawnWarmth = EASE_CINEMA(prog(tSec, 152.0, 178.0));
  const oilDepth = EASE_CINEMA(prog(tSec, 52.0, 68.0));

  const primaryColor =
    dawnWarmth > 0.15
      ? `rgba(255, ${Math.round(mix(248, 244, dawnWarmth))}, ${Math.round(mix(244, 238, dawnWarmth))}, 0.98)`
      : oilDepth > 0.1
        ? "rgba(247, 246, 248, 0.97)"
        : "rgba(234, 242, 246, 0.96)";

  const dawnHalo =
    dawnWarmth > 0.05
      ? `, 0 0 22px rgba(242, 198, 180, ${(dawnWarmth * (0.20 + lightEnv * 0.14)).toFixed(3)})`
      : "";
  const shadowStd = `0 2px 20px rgba(7, 10, 22, 0.95), 0 0 12px rgba(7, 10, 22, 0.82)${dawnHalo}`;

  const placement = resolveLyricPlacement(activeCue);

  // --- MODE 2 & 3B: Widescreen Centered Two-Tier (Chorus & Outro) ---
  if (placement === "chorus-center" || placement === "outro-center") {
    const isOutro = placement === "outro-center";
    const line1Size = isEcho ? 30 : isOutro ? (activeCue.line2 ? 26 : 33) : 25.5;
    const line2Size = activeCue.emphasis ? 35 : 32.5;
    const barOp = isOutro ? 0.64 : 0.68;

    return (
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 225,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-end",
          paddingBottom: isOutro ? 48 : 42,
          opacity: stanzaOp,
          background: `linear-gradient(to top, rgba(9, 12, 24, ${barOp}) 0%, rgba(9, 12, 24, ${(barOp * 0.46).toFixed(2)}) 54%, rgba(9, 12, 24, 0) 100%)`,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
            transform: `translate3d(0, ${exitDriftY.toFixed(2)}px, 0)`,
          }}
        >
          {/* Line 1 (softens into harmonic echo once line2 arrives) */}
          <div
            style={{
              fontFamily: FONT_SERIF_VF,
              fontSize: line1Size,
              fontWeight: isEcho ? 400 : 300,
              letterSpacing: isEcho
                ? `${mix(0.18, 0.24, line1Wipe).toFixed(3)}em`
                : `${mix(0.16, 0.21, line1Wipe).toFixed(3)}em`,
              paddingLeft: "0.21em",
              color: primaryColor,
              opacity: line1Wipe * line1HarmonicDim,
              transform: `translate3d(0, ${mix(6, 0, line1Wipe).toFixed(2)}px, 0)`,
              filter: line1Wipe < 0.96 ? `blur(${mix(1.8, 0, line1Wipe).toFixed(2)}px)` : undefined,
              textShadow: shadowStd,
              ...darkroomWipeStyle(line1Wipe),
            }}
          >
            {activeCue.line1}
          </div>

          {/* Line 2 (grounded architectural chorus landing phrase — unified Noto Serif SC VF) */}
          {activeCue.line2 && line2Wipe > 0.004 && (
            <div
              style={{
                fontFamily: FONT_SERIF_VF,
                fontSize: line2Size,
                fontWeight: activeCue.emphasis ? 500 : 400,
                letterSpacing: `${mix(0.18, 0.24, line2Wipe).toFixed(3)}em`,
                paddingLeft: "0.24em",
                color: primaryColor,
                opacity: line2Wipe,
                transform: `translate3d(0, ${mix(7, 0, line2Wipe).toFixed(2)}px, 0)`,
                filter: line2Wipe < 0.96 ? `blur(${mix(1.8, 0, line2Wipe).toFixed(2)}px)` : undefined,
                textShadow: shadowStd,
                ...darkroomWipeStyle(line2Wipe),
              }}
            >
              {activeCue.line2}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- MODE 3A: Bridge Dawn Monologue tucked cleanly over deep twilight upper-right cloud canopy ---
  if (placement === "bridge-dawn-right") {
    return (
      <div
        style={{
          position: "absolute",
          right: 98,
          top: 142,
          maxWidth: 740,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          opacity: stanzaOp,
          transform: `translate3d(0, ${exitDriftY.toFixed(2)}px, 0)`,
          pointerEvents: "none",
        }}
      >
        {/* Ultra-soft zero-edge twilight cushion (reaches 0 alpha well before box bounds!) */}
        <div
          style={{
            position: "absolute",
            inset: "-110px -130px",
            background:
              "radial-gradient(ellipse 58% 54% at 54% 50%, rgba(12, 16, 34, 0.54) 0%, rgba(12, 16, 34, 0.22) 42%, rgba(12, 16, 34, 0) 70%)",
            zIndex: 0,
          }}
        />
        <div
          style={{
            position: "relative",
            zIndex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 16,
          }}
        >
          {/* Thin seafoam-to-peach dawn accent hairline */}
          <div
            style={{
              width: mix(0, 48, line1Wipe),
              height: 1,
              background: "linear-gradient(to left, rgba(242, 198, 178, 0.82), rgba(166, 213, 224, 0.45) 55%, rgba(166, 213, 224, 0))",
              opacity: 0.88,
            }}
          />
          <div
            style={{
              fontFamily: FONT_SERIF_VF,
              fontSize: 27,
              fontWeight: 300,
              letterSpacing: `${mix(0.17, 0.22, line1Wipe).toFixed(3)}em`,
              color: "#F6F0EC",
              opacity: line1Wipe * line1HarmonicDim,
              transform: `translate3d(0, ${mix(6, 0, line1Wipe).toFixed(2)}px, 0)`,
              filter: line1Wipe < 0.96 ? `blur(${mix(1.8, 0, line1Wipe).toFixed(2)}px)` : undefined,
              textShadow: shadowStd,
              ...darkroomWipeStyle(line1Wipe, true),
            }}
          >
            {activeCue.line1}
          </div>

          {activeCue.line2 && line2Wipe > 0.004 && (
            <div
              style={{
                fontFamily: FONT_SERIF_VF,
                fontSize: 35,
                fontWeight: 500,
                letterSpacing: `${mix(0.19, 0.25, line2Wipe).toFixed(3)}em`,
                color: "#FFF4EE",
                opacity: line2Wipe,
                transform: `translate3d(0, ${mix(8, 0, line2Wipe).toFixed(2)}px, 0)`,
                filter: line2Wipe < 0.96 ? `blur(${mix(2.0, 0, line2Wipe).toFixed(2)}px)` : undefined,
                textShadow:
                  "0 3px 22px rgba(8, 11, 24, 0.95), 0 0 24px rgba(242, 198, 178, 0.32)",
                ...darkroomWipeStyle(line2Wipe, true),
              }}
            >
              {activeCue.line2}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- MODE 1: Side-Margin Poetic Stanza (Verse 1 / Pre 1 / Verse 2 / Pre 2 / Bridge 1-2) ---
  const isRight = placement === "side-right-upper" || placement === "side-right-lower";
  const isLower = placement === "side-left-lower" || placement === "side-right-lower";
  const needsCushion = oilDepth > 0.08;

  const posStyle: React.CSSProperties = {
    position: "absolute",
    left: isRight ? undefined : 108,
    right: isRight ? 108 : undefined,
    top: isLower ? undefined : 176,
    bottom: isLower ? 86 : undefined,
    display: "flex",
    flexDirection: isRight ? "row-reverse" : "row",
    alignItems: "flex-start",
    gap: 18,
    opacity: stanzaOp,
    transform: `translate3d(0, ${exitDriftY.toFixed(2)}px, 0)`,
    pointerEvents: "none",
  };

  return (
    <div style={posStyle}>
      {needsCushion && (
        <div
          style={{
            position: "absolute",
            inset: "-96px -120px",
            background:
              "radial-gradient(ellipse 56% 52% at 50% 50%, rgba(6, 10, 18, 0.44) 0%, rgba(6, 10, 18, 0.14) 40%, rgba(6, 10, 18, 0) 68%)",
            zIndex: 0,
          }}
        />
      )}

      {/* Whisper-fine vertical seafoam-to-peach breath stem echoing P1/B2 */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: 1,
          height: mix(0, activeCue.line2 ? 56 : 24, line1Wipe),
          marginTop: 7,
          background:
            "linear-gradient(to bottom, rgba(166, 213, 224, 0.72) 0%, rgba(242, 198, 178, 0.22) 100%)",
          flexShrink: 0,
        }}
      />

      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: isRight ? "flex-end" : "flex-start",
          gap: 11,
        }}
      >
        <div
          style={{
            fontFamily: FONT_SERIF_VF,
            fontSize: 26,
            fontWeight: 300,
            letterSpacing: `${mix(0.15, 0.19, line1Wipe).toFixed(3)}em`,
            color: primaryColor,
            opacity: line1Wipe * line1HarmonicDim,
            transform: `translate3d(0, ${mix(5, 0, line1Wipe).toFixed(2)}px, 0)`,
            filter: line1Wipe < 0.96 ? `blur(${mix(1.6, 0, line1Wipe).toFixed(2)}px)` : undefined,
            textShadow: shadowStd,
            ...darkroomWipeStyle(line1Wipe, isRight),
          }}
        >
          {activeCue.line1}
        </div>

        {activeCue.line2 && line2Wipe > 0.004 && (
          <div
            style={{
              fontFamily: FONT_SERIF_VF,
              fontSize: activeCue.emphasis ? 30 : 28,
              fontWeight: activeCue.emphasis ? 500 : 400,
              letterSpacing: `${mix(0.16, 0.21, line2Wipe).toFixed(3)}em`,
              paddingLeft: isRight ? 0 : 28,
              paddingRight: isRight ? 28 : 0,
              color: primaryColor,
              opacity: line2Wipe,
              transform: `translate3d(0, ${mix(6, 0, line2Wipe).toFixed(2)}px, 0)`,
              filter: line2Wipe < 0.96 ? `blur(${mix(1.6, 0, line2Wipe).toFixed(2)}px)` : undefined,
              textShadow: shadowStd,
              ...darkroomWipeStyle(line2Wipe, isRight),
            }}
          >
            {activeCue.line2}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Design A (One-Shot, 0:13.2 -- 0:23.2 · B2 Cloud-Steps Edition):
 * Drifting 0.85px seafoam-silver architectural vernier ticks locked 0.00px to the freshly chalked
 * cantilevered top stone landing rim ("刚量好的刻度"), slipping gently toward the open cloud sky
 * on "一抬头又往后退", followed by a faint mist horizon datum softly tilting on "脚下的地一直在动".
 */
const DriftingVernierScaleOverlay: React.FC<{ tSec: number }> = ({ tSec }) => {
  if (tSec < 13.0 || tSec > 23.4) return null;

  const a1Visible = tSec >= 13.1 && tSec <= 18.9;
  const a1Draw = EASE_OUT_SOFT(prog(tSec, 13.2, 15.5));
  const a1Drift = EASE_CINEMA(prog(tSec, 15.65, 18.75));
  const a1FadeIn = clamp01(prog(tSec, 13.15, 13.85));
  const a1FadeOut = 1.0 - EASE_CINEMA(prog(tSec, 16.5, 18.8));
  const a1Op = a1Visible ? Math.min(a1FadeIn, a1FadeOut) * 0.84 : 0;

  // Exact 0.00px measured B2 cantilevered top stone landing rim coordinates (2720x1530)
  const pLeft = projectCanvasToScreen(0.511, 0.625, tSec);
  const pApex = projectCanvasToScreen(0.642, 0.598, tSec);
  const pRight = projectCanvasToScreen(0.806, 0.650, tSec);

  const slipX = -44 * a1Drift;
  const slipY = -36 * a1Drift;

  const parapetTicks: { x1: number; y1: number; x2: number; y2: number; major: boolean; tPos: number }[] = [];
  if (a1Op > 0.004) {
    const segs: readonly [{ x: number; y: number }, { x: number; y: number }, number, number][] = [
      [pLeft, pApex, 10, 0.0],
      [pApex, pRight, 11, 0.48],
    ];
    for (const [s0, s1, count, tOffset] of segs) {
      const dx = s1.x - s0.x;
      const dy = s1.y - s0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = dy / len;
      const ny = -dx / len;
      for (let i = 0; i <= count; i++) {
        const u = i / count;
        const tPos = tOffset + u * (tOffset === 0 ? 0.48 : 0.52);
        if (tPos > a1Draw + 0.01) continue;
        const driftStretch = 1.0 + a1Drift * 0.075 * (u - 0.5);
        const bx = mix(s0.x, s1.x, u * driftStretch) + slipX;
        const by = mix(s0.y, s1.y, u * driftStretch) + slipY;
        const major = i % 5 === 0;
        const tickLen = major ? 10.5 : 5.0;
        parapetTicks.push({
          x1: bx,
          y1: by,
          x2: bx + nx * tickLen,
          y2: by + ny * tickLen,
          major,
          tPos,
        });
      }
    }
  }

  const a2Visible = tSec >= 18.9 && tSec <= 23.3;
  const a2Draw = EASE_OUT_SOFT(prog(tSec, 19.0, 20.9));
  const a2Slip = EASE_CINEMA(prog(tSec, 20.6, 23.2));
  const a2FadeIn = clamp01(prog(tSec, 19.0, 19.7));
  const a2FadeOut = 1.0 - EASE_CINEMA(prog(tSec, 21.3, 23.25));
  const a2Op = a2Visible ? Math.min(a2FadeIn, a2FadeOut) * 0.70 : 0;

  // B2 central cloud-mist horizon datum line
  const hL = projectCanvasToScreen(0.20, 0.485, tSec);
  const hR = projectCanvasToScreen(0.74, 0.485, tSec);
  const hMidX = (hL.x + hR.x) * 0.5;
  const hMidY = (hL.y + hR.y) * 0.5;
  const hSlipX = -34 * a2Slip;
  const hSlipY = -12 * a2Slip;
  const hTiltDeg = 1.15 * a2Slip;

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        mixBlendMode: "screen",
      }}
    >
      {a1Op > 0.004 && (
        <g opacity={a1Op} stroke="#C6E2EC" strokeLinecap="round" fill="none">
          <path
            d={`M ${(pLeft.x + slipX).toFixed(1)} ${(pLeft.y + slipY).toFixed(1)} L ${(pApex.x + slipX).toFixed(1)} ${(pApex.y + slipY).toFixed(1)} L ${(pRight.x + slipX).toFixed(1)} ${(pRight.y + slipY).toFixed(1)}`}
            strokeWidth="0.9"
            strokeOpacity="0.64"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - a1Draw}
          />
          {parapetTicks.map((tk, idx) => (
            <line
              key={idx}
              x1={tk.x1.toFixed(1)}
              y1={tk.y1.toFixed(1)}
              x2={tk.x2.toFixed(1)}
              y2={tk.y2.toFixed(1)}
              strokeWidth={tk.major ? "1.1" : "0.75"}
              strokeOpacity={tk.major ? 0.94 : 0.62}
            />
          ))}
          {a1Draw > 0.45 && (
            <path
              transform={`translate(${(pApex.x + slipX).toFixed(1)} ${(pApex.y + slipY - 16).toFixed(1)})`}
              d="M 0 -4.5 L 4.5 0 L 0 4.5 L -4.5 0 Z"
              fill="#F2D0C0"
              stroke="none"
              opacity={clamp01((a1Draw - 0.45) / 0.25) * 0.86}
            />
          )}
        </g>
      )}

      {a2Op > 0.004 && (
        <g
          opacity={a2Op}
          transform={`translate(${hSlipX.toFixed(2)} ${hSlipY.toFixed(2)}) rotate(${hTiltDeg.toFixed(2)} ${hMidX.toFixed(1)} ${hMidY.toFixed(1)})`}
          stroke="#C2DCE8"
          strokeLinecap="round"
          fill="none"
        >
          <line
            x1={hL.x.toFixed(1)}
            y1={hL.y.toFixed(1)}
            x2={mix(hL.x, hR.x, a2Draw).toFixed(1)}
            y2={mix(hL.y, hR.y, a2Draw).toFixed(1)}
            strokeWidth="0.8"
            strokeOpacity="0.58"
            strokeDasharray="6 6"
          />
          {Array.from({ length: 13 }).map((_, idx) => {
            const u = idx / 12;
            if (u > a2Draw) return null;
            const tx = mix(hL.x, hR.x, u);
            const ty = mix(hL.y, hR.y, u);
            const major = idx % 4 === 0;
            const len = major ? 9.5 : 4.5;
            return (
              <line
                key={idx}
                x1={tx.toFixed(1)}
                y1={(ty - len).toFixed(1)}
                x2={tx.toFixed(1)}
                y2={(ty + (major ? 3.5 : 1.5)).toFixed(1)}
                strokeWidth={major ? "1.0" : "0.7"}
                strokeOpacity={major ? 0.88 : 0.56}
              />
            );
          })}
        </g>
      )}
    </svg>
  );
};

/**
 * Design C (One-Shot, 2:33.3 -- 2:55.8 · B2 Cloud-Steps Edition):
 * 0.00px camera-projected soft peach-rose dawn cloud-rift atmospheric breath + 12 slow-drifting
 * pearl, blush-peach, and seafoam dawn motes gliding from the opening cloud horizon toward the steps.
 */
const DawnRiftMotesOverlay: React.FC<{
  tSec: number;
  lightEnv: number;
  warmthEnv: number;
}> = ({ tSec, lightEnv, warmthEnv }) => {
  if (tSec < 153.2 || tSec > 176.2) return null;

  const masterIn = EASE_CINEMA(prog(tSec, 153.35, 158.0));
  const masterOut = 1.0 - EASE_CINEMA(prog(tSec, 171.8, 175.8));
  const masterOp = Math.min(masterIn, masterOut);
  if (masterOp <= 0.004) return null;

  const center = projectCanvasToScreen(0.46, 0.50, tSec);
  const mistOp = masterOp * (0.14 + 0.07 * lightEnv + 0.05 * warmthEnv);
  const dt = Math.max(0, tSec - 153.35);

  const toneFill = (tone: "pearl" | "peach" | "seafoam") =>
    tone === "peach" ? "#FBE2D6" : tone === "seafoam" ? "#D6F0F6" : "#FFF8F4";
  const toneGradId = (tone: "pearl" | "peach" | "seafoam") =>
    tone === "peach" ? "url(#ep01-mote-peach)" : tone === "seafoam" ? "url(#ep01-mote-seafoam)" : "url(#ep01-mote-pearl)";

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        mixBlendMode: "screen",
      }}
    >
      <defs>
        <radialGradient id="ep01-dawn-rift-veil" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(252, 224, 210, 0.88)" />
          <stop offset="48%" stopColor="rgba(218, 226, 240, 0.36)" />
          <stop offset="100%" stopColor="rgba(166, 213, 224, 0.0)" />
        </radialGradient>
        <radialGradient id="ep01-mote-pearl" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 246, 1.0)" />
          <stop offset="38%" stopColor="rgba(246, 232, 226, 0.68)" />
          <stop offset="100%" stopColor="rgba(246, 232, 226, 0.0)" />
        </radialGradient>
        <radialGradient id="ep01-mote-peach" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 234, 222, 1.0)" />
          <stop offset="38%" stopColor="rgba(244, 198, 180, 0.72)" />
          <stop offset="100%" stopColor="rgba(244, 198, 180, 0.0)" />
        </radialGradient>
        <radialGradient id="ep01-mote-seafoam" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(232, 250, 255, 1.0)" />
          <stop offset="38%" stopColor="rgba(166, 213, 224, 0.66)" />
          <stop offset="100%" stopColor="rgba(166, 213, 224, 0.0)" />
        </radialGradient>
      </defs>

      <ellipse
        cx={center.x.toFixed(1)}
        cy={center.y.toFixed(1)}
        rx={(540 * center.scale).toFixed(1)}
        ry={(250 * center.scale).toFixed(1)}
        fill="url(#ep01-dawn-rift-veil)"
        opacity={mistOp}
      />

      {DAWN_RIFT_MOTES.map((m, idx) => {
        const localT = dt - m.delaySec;
        if (localT <= 0) return null;
        const nx = m.nx0 + localT * m.vx;
        const ny = m.ny0 + localT * m.vy + Math.sin(localT * m.swayFreq + m.phase) * m.swayAmp;
        if (nx > 0.84 || ny > 0.80) return null;
        const pt = projectCanvasToScreen(nx, ny, tSec);
        const fadeIn = clamp01(localT / 2.2);
        const fadeDist = clamp01((0.82 - nx) / 0.14);
        const breath = 0.70 + 0.30 * Math.sin(localT * 1.1 + m.phase);
        const moteOp = masterOp * fadeIn * fadeDist * m.brightness * breath * 0.86;
        if (moteOp <= 0.01) return null;
        const r = m.radius * (0.9 + 0.14 * lightEnv);
        return (
          <g key={idx} opacity={moteOp}>
            <circle cx={pt.x.toFixed(1)} cy={pt.y.toFixed(1)} r={(r * 3.5).toFixed(1)} fill={toneGradId(m.tone)} />
            <circle cx={pt.x.toFixed(1)} cy={pt.y.toFixed(1)} r={r.toFixed(1)} fill={toneFill(m.tone)} />
          </g>
        );
      })}
    </svg>
  );
};

/**
 * Full 3:40 EP01《乐观那一步》Painting-Genesis Music Video (v3.2 MV Typography Edition)
 * - Scheme 1 Stepped Song Title Sculpture ("乐观" -> Golden Measure Rule -> "那一步")
 * - Three-State MV Poetic Lyric Choreography (two-beat vocal cadence, darkroom wipe, side/center/dawn dialogue)
 * - Full-circle Midnight Prussian Star Spiral -> Golden Dawn Masterwork -> Return to Starry Night
 */
export const Ep01PaintGenesisFull: React.FC = () => {
  usePodcastFonts();
  useMvEditorialFonts();

  const frame = useCurrentFrame();
  const tSec = frame / EP01_MV_FPS;
  const audio = sampleEp01Audio(frame);

  const openFade = EASE_CINEMA(prog(tSec, 0.0, 1.2));
  const closeFade = 1.0 - EASE_CINEMA(prog(tSec, 217.9, 219.65));
  const masterOp = Math.min(openFade, closeFade);

  // Opening Celestial Spiral (0:00.2 -- 1:18.0): organically absorbed into canvas as chalk & washes grow
  const openSpiralTrace = EASE_OUT_SOFT(prog(tSec, 0.2, 4.4));
  const openSpiralIn = EASE_CINEMA(prog(tSec, 0.2, 2.4));
  const openSpiralChalkDim = mix(0.80, 0.34, EASE_CINEMA(prog(tSec, 11.4, 52.0)));
  const openSpiralWashAbsorb = 1.0 - EASE_CINEMA(prog(tSec, 52.4, 78.0));
  const openSpiralOp = tSec < 79.0 ? openSpiralIn * openSpiralChalkDim * openSpiralWashAbsorb : 0;

  // Scheme 2 · Darkroom Gallery Matting & Exhibition Plaque (3:25.2 -- 3:36.8):
  // Pulls the completed 16:9 B2 canvas gracefully into a museum darkroom frame with 0 text on the oil paint,
  // opening a 140px velvet exhibition strip below for Being's spoken echo, signature & "One Quiet Step".
  const galleryMat = EASE_CINEMA(prog(tSec, 205.2, 208.2));
  const matScale = mix(1.0, 0.818, galleryMat);
  const matShiftY = mix(0, -42, galleryMat);

  const plaqueEchoWipe = EASE_OUT_SOFT(prog(tSec, 207.85, 209.15));
  const plaqueTagIn = EASE_OUT_SOFT(prog(tSec, 207.45, 208.65));
  const sigDraw = EASE_CINEMA(prog(tSec, 207.35, 210.55));
  const plaqueSubIn = EASE_OUT_SOFT(prog(tSec, 208.35, 209.65));

  const nightSink = EASE_CINEMA(prog(tSec, 212.6, 216.8));
  const plaqueMasterOp = clamp01(prog(tSec, 207.2, 208.2)) * (1.0 - EASE_CINEMA(prog(tSec, 212.6, 216.0)));

  const closingIn = EASE_OUT_SOFT(prog(tSec, 213.8, 215.6));
  const closingOp = tSec >= 213.6 ? closingIn : 0;
  const closingSpiralOp = closingOp * 0.42;
  const closingLiftY = mix(8, 0, closingIn);

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(ellipse 78% 74% at 50% 44%, #141C31 0%, #0A0F1C 58%, #070A12 100%)",
        overflow: "hidden",
      }}
    >
      <Audio
        src={staticFile("being-small-world-ep01/mv/theme-song.mp3")}
        volume={(f) => {
          const fin = clamp01(f / 6);
          const fout = clamp01((EP01_MV_TOTAL_FRAMES - 1 - f) / 20);
          return Math.min(fin, fout);
        }}
      />

      <AbsoluteFill style={{ opacity: masterOp }}>
        {/* 2.7K-Supersampled B2 Oil Painting Canvas -> smoothly glides into Darkroom Gallery Frame at 3:25.2 */}
        <AbsoluteFill
          style={{
            transform: `translate3d(0, ${matShiftY.toFixed(2)}px, 0) scale(${matScale.toFixed(5)})`,
            transformOrigin: "center center",
            borderRadius: galleryMat > 0.01 ? 2 : 0,
            boxShadow:
              galleryMat > 0.01
                ? `0 ${(34 * galleryMat).toFixed(1)}px ${(90 * galleryMat).toFixed(1)}px rgba(2, 4, 12, ${(0.86 * galleryMat).toFixed(3)}), 0 0 ${(52 * galleryMat).toFixed(1)}px rgba(166, 213, 224, ${(0.08 * galleryMat).toFixed(3)})`
                : undefined,
            overflow: "hidden",
          }}
        >
          <Video
            src={staticFile("being-small-world-ep01/mv/ep01-genesis-canvas-full.mp4")}
            muted
            style={{
              width: "100%",
              height: "100%",
              display: "block",
            }}
          />

          {/* Delicate museum darkroom vignette (softly lifts away as painting hangs on gallery wall) */}
          {galleryMat < 0.995 && (
            <AbsoluteFill
              style={{
                background:
                  "radial-gradient(ellipse 92% 90% at 48% 46%, rgba(0,0,0,0) 60%, rgba(7, 10, 18, 0.36) 100%)",
                opacity: 1 - galleryMat,
                pointerEvents: "none",
              }}
            />
          )}

          {/* Crisp 1px Seafoam-to-DawnPeach Gallery Frame Hairline */}
          {galleryMat > 0.01 && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                pointerEvents: "none",
                opacity: galleryMat * 0.85,
                boxSizing: "border-box",
                border: "1.25px solid transparent",
                background:
                  "linear-gradient(135deg, rgba(166, 213, 224, 0.56) 0%, rgba(214, 206, 228, 0.24) 48%, rgba(242, 198, 178, 0.58) 100%) border-box",
                WebkitMask: "linear-gradient(#000 0 0) padding-box, linear-gradient(#000 0 0)",
                WebkitMaskComposite: "xor",
                maskComposite: "exclude",
              }}
            />
          )}
        </AbsoluteFill>

        {/* Opening Champagne-Gold Celestial Spiral — organically absorbed as chalk & wet turpentine paint over it */}
        {openSpiralOp > 0.004 && (
          <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen", pointerEvents: "none" }}>
            <CelestialSpiralLayer
              frame={frame}
              traceProgress={openSpiralTrace}
              opacity={openSpiralOp}
              cx={960}
              cy={505}
              scale={0.96}
            />
          </div>
        )}

        {/* Design A (0:13.2 -- 0:23.2): 0px locked drifting vernier ticks along B2 stone rim & horizon */}
        <DriftingVernierScaleOverlay tSec={tSec} />

        {/* Design C (2:33.3 -- 2:55.8): 0px locked B2 central peach-rose dawn cloud rift & pearl motes */}
        <DawnRiftMotesOverlay tSec={tSec} lightEnv={audio.light} warmthEnv={audio.warmth} />

        {/* Scheme 1 · Stepped MV Song Title Sculpture (0:00.5 -- 0:12.2) */}
        <SteppedSongTitleLockup tSec={tSec} />

        {/* Three-State MV Poetic Lyric Choreography System */}
        <MvPoeticLyricsLayer tSec={tSec} lightEnv={audio.light} />

        {/* Scheme 2 · Darkroom Gallery Exhibition Plaque strictly below the framed B2 oil canvas (y = 942..1074) */}
        {plaqueMasterOp > 0.004 && (
          <div
            style={{
              position: "absolute",
              left: 175,
              right: 175,
              top: 942,
              height: 130,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              opacity: plaqueMasterOp,
              pointerEvents: "none",
            }}
          >
            {/* Left Exhibition Label (Locked L2): Miniature P1 Handwritten Title Stamp + Hairline + Two-Beat Spoken Echo */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 24,
              }}
            >
              {/* Miniature jewel-like P1 Handwritten Title Stamp (exact 2x-supersampled layers from Opening!) */}
              <div
                style={{
                  position: "relative",
                  width: 118,
                  height: 59,
                  opacity: plaqueTagIn * 0.90,
                  transform: `translate3d(0, ${mix(3, 0, plaqueTagIn).toFixed(2)}px, 0)`,
                  flexShrink: 0,
                }}
              >
                {(["le", "guan", "na", "yi", "bu"] as const).map((k) => (
                  <Img
                    key={k}
                    src={staticFile(`being-small-world-ep01/mv/title-b2c1-${k}.png`)}
                    style={{
                      position: "absolute",
                      inset: 0,
                      width: "100%",
                      height: "100%",
                      display: "block",
                    }}
                  />
                ))}
                <div
                  style={{
                    position: "absolute",
                    left: "27.67%",
                    top: "14.6%",
                    width: 1,
                    height: "73.8%",
                    background:
                      "linear-gradient(to bottom, rgba(166,213,224,0), rgba(166,213,224,0.52) 22%, rgba(242,198,178,0.52) 78%, rgba(242,198,178,0))",
                  }}
                />
              </div>

              {/* Whisper-thin tapered seafoam-to-peach monograph separator */}
              <div
                style={{
                  width: 1,
                  height: mix(0, 50, plaqueTagIn),
                  background:
                    "linear-gradient(to bottom, rgba(166, 213, 224, 0) 0%, rgba(166, 213, 224, 0.48) 25%, rgba(242, 198, 178, 0.48) 75%, rgba(242, 198, 178, 0) 100%)",
                  flexShrink: 0,
                }}
              />

              {/* Two-beat staggered poetic spoken echo */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: 4,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_SERIF_VF,
                    fontSize: 18,
                    fontWeight: 300,
                    letterSpacing: "0.24em",
                    color: "rgba(182, 214, 226, 0.80)",
                    opacity: plaqueTagIn,
                    transform: `translate3d(0, ${mix(4, 0, plaqueTagIn).toFixed(2)}px, 0)`,
                    ...darkroomWipeStyle(plaqueTagIn),
                  }}
                >
                  只是此刻
                </span>
                <div
                  style={{
                    fontFamily: FONT_SERIF_VF,
                    fontSize: 27,
                    fontWeight: 400,
                    letterSpacing: `${mix(0.17, 0.22, plaqueEchoWipe).toFixed(3)}em`,
                    paddingLeft: 18,
                    color: "#FAF2EC",
                    opacity: plaqueEchoWipe,
                    transform: `translate3d(0, ${mix(5, 0, plaqueEchoWipe).toFixed(2)}px, 0)`,
                    filter:
                      plaqueEchoWipe < 0.96
                        ? `blur(${mix(1.6, 0, plaqueEchoWipe).toFixed(2)}px)`
                        : undefined,
                    textShadow: "0 2px 16px rgba(4, 7, 16, 0.90), 0 0 18px rgba(242, 198, 178, 0.16)",
                    ...darkroomWipeStyle(plaqueEchoWipe),
                  }}
                >
                  我确实站在这里。
                </div>
              </div>
            </div>

            {/* Right Artist Colophon: Genuine 5-stroke hand-drawn Being signature + italic One Quiet Step */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: 2,
              }}
            >
              <svg
                viewBox="0 0 164 80"
                width={104}
                height={50}
                fill="none"
                style={{
                  opacity: clamp01(sigDraw * 2.2) * 0.92,
                  filter: "drop-shadow(0 2px 8px rgba(4, 7, 16, 0.85))",
                }}
              >
                <g stroke="#F7F1EC" strokeLinecap="round" strokeLinejoin="round">
                  {BEING_SIG_PATHS.map((st, idx) => {
                    const sp = clamp01(sigDraw * BEING_SIG_PATHS.length - idx);
                    if (sp <= 0.002) return null;
                    return (
                      <path
                        key={idx}
                        d={st.d}
                        strokeWidth={Number((3.1 * (st.weightScale ?? 1)).toFixed(2))}
                        pathLength={1}
                        strokeDasharray={1}
                        strokeDashoffset={1 - sp}
                      />
                    );
                  })}
                </g>
              </svg>
              <span
                style={{
                  fontFamily: FONT_CORMORANT,
                  fontStyle: "italic",
                  fontSize: 18,
                  fontWeight: 500,
                  letterSpacing: "0.17em",
                  color: "rgba(242, 198, 178, 0.78)",
                  opacity: plaqueSubIn,
                  transform: `translate3d(0, ${mix(4, 0, plaqueSubIn).toFixed(2)}px, 0)`,
                  marginTop: -4,
                }}
              >
                One Quiet Step
              </span>
            </div>
          </div>
        )}

        {/* Design E (3:32.6 -- 3:40): Full-Circle Return to Deep Prussian Starry Night */}
        {nightSink > 0.004 && (
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(ellipse 76% 74% at 50% 46%, #111A2C 0%, #0A0F1A 56%, #070A12 100%)",
              opacity: nightSink * 0.94,
              pointerEvents: "none",
            }}
          />
        )}

        {closingSpiralOp > 0.004 && (
          <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen", pointerEvents: "none" }}>
            <CelestialSpiralLayer
              frame={frame}
              traceProgress={1}
              opacity={closingSpiralOp}
              cx={960}
              cy={492}
              scale={0.92}
            />
          </div>
        )}

        {closingOp > 0.004 && (
          <AbsoluteFill
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              opacity: closingOp,
              transform: `translate3d(0, ${closingLiftY.toFixed(2)}px, 0)`,
              pointerEvents: "none",
            }}
          >
            <TiasaileDarkroomMedallion size={88} idPrefix="ep01-close-cat" opacity={0.96} />

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 20,
                marginTop: 28,
              }}
            >
              <div
                style={{
                  width: mix(0, 64, closingIn),
                  height: 1,
                  background: "linear-gradient(to right, rgba(212,175,106,0), rgba(212,175,106,0.56))",
                }}
              />
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 23,
                  fontWeight: 400,
                  letterSpacing: "0.20em",
                  color: "#EED4A2",
                  textShadow: "0 2px 18px rgba(4, 7, 14, 0.90), 0 0 18px rgba(212, 175, 106, 0.24)",
                }}
              >
                podcast.being.net.ai
              </span>
              <div
                style={{
                  width: mix(0, 64, closingIn),
                  height: 1,
                  background: "linear-gradient(to left, rgba(212,175,106,0), rgba(212,175,106,0.56))",
                }}
              />
            </div>

            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 11.5,
                letterSpacing: "0.42em",
                paddingLeft: "0.42em",
                color: "rgba(232, 224, 208, 0.56)",
                marginTop: 18,
              }}
            >
              BEING
            </div>
          </AbsoluteFill>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
