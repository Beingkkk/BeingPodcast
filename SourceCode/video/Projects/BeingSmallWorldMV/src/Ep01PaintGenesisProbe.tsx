import React from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, Easing, Img, staticFile, useCurrentFrame } from "remotion";
import {
  clamp01,
  mix,
  prog,
  usePodcastFonts,
} from "../../../shared/remotion/small-world";
import { EP01_MV_FPS } from "./ep01AudioData";
import { EP01_LYRIC_CUES } from "./ep01Lyrics";
import { FONT_ZHUQUE, useMvEditorialFonts } from "./SvgEditorialArt";

export const GENESIS_PROBE_START_SEC = 152.0; // 02:32.00 (right before "既然雾还没散，就留一道没关死的门缝")
export const GENESIS_PROBE_FRAMES = 750;      // 25.00s (02:32.00 -- 02:57.00)

const EASE_CINEMA = Easing.bezier(0.36, 0, 0.22, 1);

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

/**
 * Computes silky documentary-cinema camera transform (micro brushwork close-up -> full 16:9 easel reveal).
 * Strictly clamped so scaled 1920x1080 canvas NEVER exposes any black border edge!
 */
function resolveCamera(tSec: number): { scale: number; tx: number; ty: number } {
  // Smooth continuous path across the 25s painting progression:
  //   0s: close-in on left doorway & center rays (scale 1.24, slight shift right+down to see top-left)
  //   6s: gliding gently over surging blue wash (scale 1.20)
  //  12s: drifting toward lower-right sandstone steps (scale 1.14)
  //  22s: grand silky pull-back to full 1.00x widescreen masterwork!
  const p1 = EASE_CINEMA(prog(tSec, 0, 6.5));
  const p2 = EASE_CINEMA(prog(tSec, 6.5, 14.5));
  const p3 = EASE_CINEMA(prog(tSec, 14.5, 22.5));

  const s1 = mix(1.25, 1.19, p1);
  const s2 = mix(s1, 1.13, p2);
  const scale = mix(s2, 1.0, p3);

  // Normalized pan target in [-1, 1] (multiplied by safe max pan margin = (scale - 1) * dim * 0.5)
  const nx1 = mix(0.68, 0.25, p1);
  const nx2 = mix(nx1, -0.58, p2);
  const nx = mix(nx2, 0.0, p3);

  const ny1 = mix(0.45, -0.15, p1);
  const ny2 = mix(ny1, -0.52, p2);
  const ny = mix(ny2, 0.0, p3);

  const maxTx = Math.max(0, (scale - 1.0) * 1920 * 0.48);
  const maxTy = Math.max(0, (scale - 1.0) * 1080 * 0.48);
  return { scale, tx: nx * maxTx, ty: ny * maxTy };
}

export const Ep01PaintGenesisProbe: React.FC = () => {
  usePodcastFonts();
  useMvEditorialFonts();
  const localFrame = useCurrentFrame();
  const tSec = localFrame / EP01_MV_FPS;
  const songSec = GENESIS_PROBE_START_SEC + tSec;

  const frameIdx = Math.max(0, Math.min(GENESIS_PROBE_FRAMES - 1, localFrame));
  const frameFile = `f${String(frameIdx + 1).padStart(4, "0")}.jpg`;
  const cam = resolveCamera(tSec);

  const edgeFadeIn = clamp01(localFrame / 20);
  const edgeFadeOut = clamp01((GENESIS_PROBE_FRAMES - 1 - localFrame) / 28);
  const masterOp = Math.min(edgeFadeIn, edgeFadeOut);

  // Find active whisper-quiet cinema subtitle line
  let captionText = "";
  let captionOp = 0;
  for (const cue of EP01_LYRIC_CUES) {
    if (songSec >= cue.startSec - 0.15 && songSec <= cue.endSec + 0.25) {
      captionText = cue.line2 ? `${cue.line1}，${cue.line2}` : cue.line1;
      const fin = clamp01((songSec - (cue.startSec - 0.15)) / 0.62);
      const fout = clamp01((cue.endSec + 0.25 - songSec) / 0.55);
      captionOp = Math.min(fin, fout);
      break;
    }
  }

  // Hand-drawn Being signature softly signs lower-right corner once painting finishes (21.6s -> 23.6s)
  const sigProgress = EASE_CINEMA(prog(tSec, 21.4, 23.8));

  return (
    <AbsoluteFill style={{ backgroundColor: "#0B0D12", overflow: "hidden" }}>
      <Audio
        src={staticFile("being-small-world-ep01/mv/theme-song.mp3")}
        trimBefore={Math.round(GENESIS_PROBE_START_SEC * EP01_MV_FPS)}
        trimAfter={Math.round(GENESIS_PROBE_START_SEC * EP01_MV_FPS) + GENESIS_PROBE_FRAMES}
        volume={(f) => {
          const fin = clamp01(f / 20);
          const fout = clamp01((GENESIS_PROBE_FRAMES - 1 - f) / 28);
          return Math.min(fin, fout);
        }}
      />

      <AbsoluteFill style={{ opacity: masterOp }}>
        {/* 100% Full-Bleed Borderless Living Oil Canvas — ZERO PPT boxes, ZERO headers, ZERO footers */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `translate3d(${cam.tx.toFixed(2)}px, ${cam.ty.toFixed(2)}px, 0) scale(${cam.scale.toFixed(5)})`,
            transformOrigin: "50% 50%",
          }}
        >
          <Img
            src={staticFile(`being-small-world-ep01/mv/genesis-probe/${frameFile}`)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
        </div>

        {/* Gentle natural museum-easel studio light vignette (keeps canvas tactile, never darkroom-crushed) */}
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse 92% 90% at 48% 46%, rgba(0,0,0,0) 62%, rgba(9, 11, 16, 0.36) 100%)",
            pointerEvents: "none",
          }}
        />

        {/* Whisper-quiet cinema lyric line (floats softly at bottom margin only when vocals sing) */}
        {captionOp > 0.005 && (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 158,
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              paddingBottom: 38,
              opacity: captionOp,
              background:
                "linear-gradient(to top, rgba(7, 10, 16, 0.66) 0%, rgba(7, 10, 16, 0.28) 54%, rgba(7, 10, 16, 0) 100%)",
              pointerEvents: "none",
            }}
          >
            <span
              style={{
                fontFamily: FONT_ZHUQUE,
                fontSize: 31,
                letterSpacing: "0.18em",
                color: "rgba(251, 246, 236, 0.96)",
                textShadow: "0 2px 18px rgba(4, 7, 14, 0.92), 0 0 8px rgba(4, 7, 14, 0.72)",
              }}
            >
              {captionText}
            </span>
          </div>
        )}

        {/* Genuine hand-drawn Being signature softly written onto lower-right corner of the finished painting */}
        {sigProgress > 0.005 && (
          <svg
            viewBox="0 0 164 80"
            width={108}
            height={52}
            fill="none"
            style={{
              position: "absolute",
              right: 52,
              bottom: 34,
              opacity: sigProgress * 0.78,
              filter: "drop-shadow(0 1px 4px rgba(8, 10, 14, 0.65))",
              pointerEvents: "none",
            }}
          >
            <g stroke="#F7EFE0" strokeLinecap="round" strokeLinejoin="round">
              {BEING_SIG_PATHS.map((st, idx) => {
                const sp = clamp01((sigProgress * BEING_SIG_PATHS.length) - idx);
                if (sp <= 0.002) return null;
                return (
                  <path
                    key={idx}
                    d={st.d}
                    strokeWidth={Number((3.2 * (st.weightScale ?? 1)).toFixed(2))}
                    pathLength={1}
                    strokeDasharray={1}
                    strokeDashoffset={1 - sp}
                  />
                );
              })}
            </g>
          </svg>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
