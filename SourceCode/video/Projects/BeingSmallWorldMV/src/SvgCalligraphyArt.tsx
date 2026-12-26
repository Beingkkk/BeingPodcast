import React from "react";
import { Easing } from "remotion";
import { FONT_MONO, clamp01, mix, prog } from "../../../shared/remotion/small-world";
import { CALLIG_GLYPHS, CALLIG_UPM } from "./calligraphyGlyphData";
import { FONT_CORMORANT } from "./SvgEditorialArt";

const EASE_OUT_SOFT = Easing.bezier(0.18, 0.9, 0.28, 1);
const EASE_CINEMA = Easing.bezier(0.36, 0, 0.22, 1);

/**
 * Computes exact SVG transform to place a calligraphic glyph's TRUE ink center at (cx, cy),
 * scaled cleanly by `size / CALLIG_UPM` with optional expressive brush rotation.
 */
function glyphTransform(ch: string, cx: number, cy: number, size: number, rotateDeg = 0): string {
  const g = CALLIG_GLYPHS[ch];
  if (!g) return "";
  const s = size / CALLIG_UPM;
  const [bx0, by0, bx1, by1] = g.bbox;
  const midX = (bx0 + bx1) * 0.5;
  const midY = (by0 + by1) * 0.5;
  const tx = cx - midX * s;
  const ty = cy + midY * s;
  if (Math.abs(rotateDeg) > 0.01) {
    return `rotate(${rotateDeg.toFixed(2)} ${cx.toFixed(1)} ${cy.toFixed(1)}) translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(5)} ${(-s).toFixed(5)})`;
  }
  return `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(5)} ${(-s).toFixed(5)})`;
}

/**
 * Bespoke hand-crafted flying-white impasto brush-knife "一" stroke (replaces plain font bar).
 * Drawn in a local 200x48 coordinate box centered at (100, 24).
 */
const CustomFlyingWhiteYi: React.FC<{
  x: number;
  y: number;
  width: number;
  height?: number;
  rotateDeg?: number;
  fill: string;
  underFill: string;
  ridgeStroke: string;
  showTicks?: boolean;
}> = ({
  x,
  y,
  width,
  height = 46,
  rotateDeg = -2.8,
  fill,
  underFill,
  ridgeStroke,
  showTicks = false,
}) => {
  const sx = width / 200;
  const sy = height / 48;
  const cx = x + width * 0.5;
  const cy = y + height * 0.5;
  const mainD =
    "M 6 27 C 18 17, 46 21, 88 18 C 128 15, 162 11, 188 16 C 176 24, 146 27, 102 29 C 58 31, 24 37, 6 27 Z";
  const wisp1 = "M 92 14 C 134 10, 170 8, 198 11";
  const wisp2 = "M 118 29 C 152 26, 178 24, 196 22";
  const ridge = "M 16 23 C 54 19, 114 17, 176 15";

  return (
    <g transform={`rotate(${rotateDeg.toFixed(2)} ${cx.toFixed(1)} ${cy.toFixed(1)}) translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)})`}>
      {/* Mist-blue impasto under-shadow */}
      <g transform="translate(3.5, 4.5)" opacity={0.52}>
        <path d={mainD} fill={underFill} />
      </g>
      {/* Main calligraphic brush-knife stroke */}
      <path d={mainD} fill={fill} />
      {/* Authentic dry-brush flying-white filaments */}
      <path d={wisp1} fill="none" stroke={fill} strokeWidth="2.1" strokeLinecap="round" opacity={0.78} />
      <path d={wisp2} fill="none" stroke={fill} strokeWidth="1.35" strokeLinecap="round" opacity={0.62} />
      {/* 40-deg sunlit champagne ridge highlight */}
      <path d={ridge} fill="none" stroke={ridgeStroke} strokeWidth="1.25" strokeLinecap="round" opacity={0.76} />
      {/* Subtle architectural vernier micro-ticks tucked beneath left shoulder */}
      {showTicks && (
        <g stroke="rgba(234, 204, 148, 0.54)" strokeWidth="1.05" strokeLinecap="round">
          <line x1="18" y1="36" x2="18" y2="43" />
          <line x1="34" y1="35" x2="34" y2="40" />
          <line x1="50" y1="34" x2="50" y2="42" />
          <line x1="66" y1="33" x2="66" y2="38" />
          <line x1="82" y1="32" x2="82" y2="40" />
        </g>
      )}
    </g>
  );
};

/**
 * Direction A · Bespoke Calligraphic Oil-Knife SVG Song Title Artwork ("乐观那一步")
 * - Pure SVG sculpted running-script calligraphy with monumental asymmetric sizing ("步" 1.64x "乐")
 * - Custom hand-crafted flying-white impasto brush-knife "一" + dry-brush bristle texture filter (userSpaceOnUse)
 * - Four-layer oil-painting material stack: mist-blue impasto under-shadow, painterly bristle fill,
 *   40-deg sunlit gold ridge highlight, and internal travelling dawn sheen
 * - Directional brush-sweep reveal masks + subtle palette-knife smear behind the focal step
 */
export const SongTitleCalligraphyArt: React.FC<{
  tSec: number;
  exitEased: number;
}> = ({ tSec, exitEased }) => {
  // Staggered organic brush-sweep reveals synchronized with intro piano/guitar cadence
  const pSmear = EASE_OUT_SOFT(prog(tSec, 1.55, 3.6));
  const pLe = EASE_OUT_SOFT(prog(tSec, 1.85, 3.15));
  const pGuan = EASE_OUT_SOFT(prog(tSec, 2.35, 3.65));
  const pEn = EASE_OUT_SOFT(prog(tSec, 3.05, 4.55));
  const pRay = EASE_OUT_SOFT(prog(tSec, 2.75, 4.2));
  const pNa = EASE_OUT_SOFT(prog(tSec, 3.05, 4.25));
  const pYi = EASE_OUT_SOFT(prog(tSec, 3.55, 4.6));
  const pBu = EASE_OUT_SOFT(prog(tSec, 4.0, 5.35));
  const pCredit = EASE_OUT_SOFT(prog(tSec, 4.9, 6.2));

  // Single soft travelling 40-deg golden dawn sheen gliding inside the painted strokes (5.2s -- 8.0s)
  const sheenT = prog(tSec, 5.1, 8.1);
  const sheenOp = sheenT > 0.01 && sheenT < 0.99 ? Math.sin(sheenT * Math.PI) * 0.42 : 0;
  const sheenX = mix(-180, 1280, EASE_CINEMA(sheenT));

  const glyphs = [
    {
      id: "le",
      ch: "乐",
      cx: 238,
      cy: 112,
      size: 132,
      rot: -4.2,
      p: pLe,
      fillId: "ep01-art-moon",
      underFill: "rgba(74, 108, 134, 0.44)",
      ridge: "rgba(244, 240, 228, 0.56)",
      mx0: 140,
      mx1: 340,
    },
    {
      id: "guan",
      ch: "观",
      cx: 372,
      cy: 102,
      size: 144,
      rot: 1.6,
      p: pGuan,
      fillId: "ep01-art-moon",
      underFill: "rgba(74, 108, 134, 0.44)",
      ridge: "rgba(246, 238, 220, 0.58)",
      mx0: 270,
      mx1: 480,
    },
    {
      id: "na",
      ch: "那",
      cx: 454,
      cy: 294,
      size: 162,
      rot: -2.4,
      p: pNa,
      fillId: "ep01-art-warm",
      underFill: "rgba(68, 98, 124, 0.48)",
      ridge: "rgba(255, 240, 206, 0.64)",
      mx0: 340,
      mx1: 565,
    },
    {
      id: "bu",
      ch: "步",
      cx: 874,
      cy: 288,
      size: 218,
      rot: 1.4,
      p: pBu,
      fillId: "ep01-art-dawn",
      underFill: "rgba(56, 82, 112, 0.52)",
      ridge: "rgba(255, 244, 212, 0.78)",
      mx0: 740,
      mx1: 1030,
    },
  ];

  // Trailing 40-deg flying-white golden flourish extending the bottom stroke of Hero "步"
  const buTailP = EASE_OUT_SOFT(prog(tSec, 4.65, 5.8));

  return (
    <svg
      viewBox="0 0 1160 448"
      width={1060}
      height={410}
      style={{
        display: "block",
        overflow: "visible",
      }}
    >
      <defs>
        {/* Moonlit silver-ivory mineral gradient for upper-left "乐观" (glyph Y is flipped, so y1=100% is visual top!) */}
        <linearGradient id="ep01-art-moon" gradientUnits="objectBoundingBox" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FAF8F2" />
          <stop offset="56%" stopColor="#ECE7DC" />
          <stop offset="100%" stopColor="#CDD0D8" />
        </linearGradient>

        {/* Warm champagne-ivory gradient for stepping "那" */}
        <linearGradient id="ep01-art-warm" gradientUnits="objectBoundingBox" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFDF5" />
          <stop offset="52%" stopColor="#F6E6C4" />
          <stop offset="100%" stopColor="#DCB878" />
        </linearGradient>

        {/* Warm champagne-ivory gradient for custom non-flipped flying-white "一" */}
        <linearGradient id="ep01-art-yi" gradientUnits="objectBoundingBox" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBF0" />
          <stop offset="52%" stopColor="#F5E2B8" />
          <stop offset="100%" stopColor="#D8AF68" />
        </linearGradient>

        {/* Monumental 40-deg dawn-gold gradient for Hero "步" (y1=100% is visual top-left sunlit crown!) */}
        <linearGradient id="ep01-art-dawn" gradientUnits="objectBoundingBox" x1="12%" y1="100%" x2="88%" y2="0%">
          <stop offset="0%" stopColor="#FFFDF4" />
          <stop offset="38%" stopColor="#F8E2B0" />
          <stop offset="76%" stopColor="#DFAF60" />
          <stop offset="100%" stopColor="#C48F3F" />
        </linearGradient>

        {/* Restrained oil palette-knife under-smear gradient behind focal stride */}
        <linearGradient id="ep01-knife-bed" gradientUnits="userSpaceOnUse" x1="250" y1="245" x2="990" y2="330">
          <stop offset="0%" stopColor="rgba(74, 108, 134, 0)" />
          <stop offset="22%" stopColor="rgba(82, 118, 144, 0.42)" />
          <stop offset="58%" stopColor="rgba(212, 175, 106, 0.34)" />
          <stop offset="84%" stopColor="rgba(224, 186, 114, 0.24)" />
          <stop offset="100%" stopColor="rgba(212, 175, 106, 0)" />
        </linearGradient>

        {/* 40-deg connecting skylight hairline gradient */}
        <linearGradient id="ep01-diag-ray" gradientUnits="userSpaceOnUse" x1="395" y1="145" x2="560" y2="275">
          <stop offset="0%" stopColor="rgba(232, 200, 142, 0)" />
          <stop offset="38%" stopColor="rgba(244, 214, 156, 0.62)" />
          <stop offset="100%" stopColor="rgba(232, 200, 142, 0)" />
        </linearGradient>

        {/* Travelling 40-deg golden sheen gradient */}
        <linearGradient id="ep01-sheen-band" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="220" y2="90">
          <stop offset="0%" stopColor="rgba(255, 244, 210, 0)" />
          <stop offset="50%" stopColor="rgba(255, 246, 216, 0.95)" />
          <stop offset="100%" stopColor="rgba(255, 244, 210, 0)" />
        </linearGradient>

        {/* Locked userSpaceOnUse fine dry-brush bristle texture (zero frame-to-frame shimmer!) */}
        <filter id="ep01-dry-brush-flt" filterUnits="userSpaceOnUse" x="0" y="0" width="1160" height="448">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.042 0.085"
            numOctaves="3"
            seed="17"
            result="bristle"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="bristle"
            scale="3.2"
            xChannelSelector="R"
            yChannelSelector="G"
            result="textured"
          />
          <feDropShadow dx="0" dy="4" stdDeviation="9" floodColor="#04070F" floodOpacity="0.72" />
        </filter>

        {/* Palette-knife smear filter (locked userSpaceOnUse) */}
        <filter id="ep01-knife-bed-flt" filterUnits="userSpaceOnUse" x="180" y="190" width="880" height="220">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.014 0.095"
            numOctaves="3"
            seed="31"
            result="streak"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="streak"
            scale="18"
            xChannelSelector="R"
            yChannelSelector="G"
            result="smeared"
          />
          <feGaussianBlur in="smeared" stdDeviation="1.4" />
        </filter>

        {/* Directional soft brush-reveal masks for each glyph + custom "一" */}
        {glyphs.map((item) => {
          const edgeX = mix(item.mx0 - 50, item.mx1 + 50, item.p);
          return (
            <mask key={`m-${item.id}`} id={`ep01-mask-${item.id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="1160" height="448">
              <rect width="1160" height="448" fill="black" />
              <g filter="url(#ep01-knife-bed-flt)">
                <polygon
                  points={`0,0 ${(edgeX + 26).toFixed(1)},0 ${(edgeX - 38).toFixed(1)},448 0,448`}
                  fill="white"
                />
              </g>
            </mask>
          );
        })}

        <mask id="ep01-mask-yi" maskUnits="userSpaceOnUse" x="0" y="0" width="1160" height="448">
          <rect width="1160" height="448" fill="black" />
          <rect x="530" y="210" width={(270 * pYi).toFixed(1)} height="145" fill="white" />
        </mask>

        {/* Union clipPath of all 5 calligraphic paths for internal travelling dawn sheen */}
        <clipPath id="ep01-title-union-clip" clipPathUnits="userSpaceOnUse">
          {glyphs.map((item) => (
            <path
              key={`c-${item.id}`}
              d={CALLIG_GLYPHS[item.ch]?.d ?? ""}
              transform={glyphTransform(item.ch, item.cx, item.cy, item.size, item.rot)}
            />
          ))}
        </clipPath>
      </defs>

      {/* Layer 0: Restrained oil palette-knife bed smeared across the dark Prussian canvas */}
      {pSmear > 0.01 && (
        <g opacity={pSmear * 0.62} filter="url(#ep01-knife-bed-flt)">
          <path
            d={`M 300 302 C 440 278, 660 272, ${(300 + 680 * pSmear).toFixed(1)} 288 C ${(300 + 640 * pSmear).toFixed(1)} 320, 620 332, 330 324 Z`}
            fill="url(#ep01-knife-bed)"
          />
          <path
            d={`M 370 272 C 520 264, 710 262, ${(370 + 540 * pSmear).toFixed(1)} 270`}
            fill="none"
            stroke="rgba(248, 224, 174, 0.24)"
            strokeWidth="2.0"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Subtle 40-deg skylight connecting hairline from "乐观" down to "那一步" */}
      {pRay > 0.01 && (
        <line
          x1="396"
          y1="146"
          x2={mix(396, 558, pRay).toFixed(1)}
          y2={mix(146, 274, pRay).toFixed(1)}
          stroke="url(#ep01-diag-ray)"
          strokeWidth="0.9"
          strokeDasharray="3 5"
          opacity={pRay * 0.85}
        />
      )}

      {/* Whisper italic English companion beside "乐观" */}
      {pEn > 0.01 && (
        <g opacity={pEn * 0.85} transform={`translate(${mix(-10, 0, pEn).toFixed(1)}, 0)`}>
          <text
            x="484"
            y="124"
            fill="rgba(228, 202, 152, 0.58)"
            fontFamily={FONT_CORMORANT}
            fontSize="24"
            fontStyle="italic"
            fontWeight="500"
            letterSpacing="0.14em"
          >
            One Quiet Step
          </text>
          <path
            transform="translate(690, 115)"
            d="M 0 -5 Q 0.7 -0.7 5 0 Q 0.7 0.7 0 5 Q -0.7 0.7 -5 0 Q -0.7 -0.7 0 -5 Z"
            fill="#EED096"
            opacity={0.72}
          />
        </g>
      )}

      {/* Layer 1: Sculpted Calligraphic Glyphs ("乐 观", "那", Hero "步") with 4-layer impasto finish */}
      {glyphs.map((item) => {
        if (item.p <= 0.005) return null;
        const g = CALLIG_GLYPHS[item.ch];
        if (!g) return null;
        const dy = mix(8, 0, item.p) + exitEased * 4;
        const xf = glyphTransform(item.ch, item.cx, item.cy + dy, item.size, item.rot);
        const underXf = glyphTransform(item.ch, item.cx + 3.8, item.cy + dy + 4.6, item.size, item.rot);
        const ridgeXf = glyphTransform(item.ch, item.cx - 1.3, item.cy + dy - 1.2, item.size, item.rot);

        return (
          <g
            key={item.id}
            mask={item.p < 0.995 ? `url(#ep01-mask-${item.id})` : undefined}
            opacity={clamp01(item.p * 1.35)}
          >
            {/* Sub-layer 1: Prussian mist-blue impasto under-shadow */}
            <path d={g.d} transform={underXf} fill={item.underFill} />

            {/* Sub-layer 2: Dry-brush bristle-textured mineral-ivory / dawn-gold main body */}
            <g filter="url(#ep01-dry-brush-flt)">
              <path d={g.d} transform={xf} fill={`url(#${item.fillId})`} />
            </g>

            {/* Sub-layer 3: 40-deg sunlit champagne-gold rim catchlight */}
            <path
              d={g.d}
              transform={ridgeXf}
              fill="none"
              stroke={item.ridge}
              strokeWidth={item.id === "bu" ? "1.1" : "0.85"}
              vectorEffect="non-scaling-stroke"
              opacity={0.72}
            />
          </g>
        );
      })}

      {/* Custom Hand-Crafted Flying-White Oil-Knife "一" bridging "那" and Hero "步" */}
      {pYi > 0.005 && (
        <g
          mask={pYi < 0.995 ? "url(#ep01-mask-yi)" : undefined}
          filter="url(#ep01-dry-brush-flt)"
          opacity={clamp01(pYi * 1.4)}
        >
          <CustomFlyingWhiteYi
            x={556}
            y={266 + exitEased * 3}
            width={198}
            height={48}
            rotateDeg={-3.4}
            fill="url(#ep01-art-yi)"
            underFill="rgba(68, 98, 124, 0.48)"
            ridgeStroke="rgba(255, 242, 206, 0.78)"
            showTicks
          />
        </g>
      )}

      {/* Subtle 40-deg flying-white dawn flourish trailing off Hero "步"'s sweeping lower-left stroke */}
      {buTailP > 0.01 && (
        <g opacity={buTailP * 0.56}>
          <path
            d="M 880 356 C 852 378, 818 394, 774 405"
            fill="none"
            stroke="rgba(244, 214, 156, 0.65)"
            strokeWidth="1.25"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - buTailP}
          />
          <path
            transform="translate(972, 204)"
            d="M 0 -5.5 Q 0.8 -0.8 5.5 0 Q 0.8 0.8 0 5.5 Q -0.8 0.8 -5.5 0 Q -0.8 -0.8 0 -5.5 Z"
            fill="#F6DC9E"
            opacity={buTailP * 0.85}
          />
        </g>
      )}

      {/* Sub-layer 4: Internal travelling 40-deg morning sheen strictly clipped inside the letterforms */}
      {sheenOp > 0.005 && (
        <g clipPath="url(#ep01-title-union-clip)" opacity={sheenOp} style={{ mixBlendMode: "screen" }}>
          <rect
            x={sheenX.toFixed(1)}
            y="-40"
            width="220"
            height="540"
            transform={`rotate(-26 ${(sheenX + 110).toFixed(1)} 220)`}
            fill="url(#ep01-sheen-band)"
          />
        </g>
      )}

      {/* Minimal artist credit tucked cleanly beneath Hero "步" */}
      {pCredit > 0.01 && (
        <text
          x="874"
          y="428"
          textAnchor="middle"
          fill="rgba(226, 206, 170, 0.58)"
          fontFamily={FONT_MONO}
          fontSize="11.5"
          letterSpacing="0.40em"
          opacity={pCredit}
        >
          A SONG BY BEING
        </text>
      )}
    </svg>
  );
};

// ============================================================================
// INLINE SOUL-KEYWORD SVG CALLIGRAPHY ART FOR MV LYRICS (5 CURATED MOTIFS)
// ============================================================================

export type KeywordArtVariant = "scale" | "anchor" | "doorway" | "optimism" | "here";

/**
 * Renders a bespoke inline painterly SVG calligraphic word right inside an LXGW WenKai lyric line:
 *   - "scale"    ("刻度")       : silver-champagne brush + micro vernier hairline underneath
 *   - "anchor"   ("稳稳站住"/"这一步") : warm dawn-ivory impasto + champagne knife under-swipe
 *   - "doorway"  ("门缝")       : monumental dawn-gold + luminous 40-deg light ray piercing inside "门"
 *   - "optimism" ("乐观")       : opening song-title sibling + warm palette-knife glow + 4-point star
 *   - "here"     ("站在这里")   : sunlit ivory-gold ridge sculpture harmonizing with Being signature
 */
export const InlineCalligraphyWord: React.FC<{
  word: string;
  baseSize: number;
  variant: KeywordArtVariant;
  uid: string;
  emphasisScale?: number;
}> = ({ word, baseSize, variant, uid, emphasisScale = 1.44 }) => {
  const chars = Array.from(word);
  const glyphSize = Math.round(baseSize * emphasisScale);
  const charStep = glyphSize * 0.88;
  const padX = Math.round(glyphSize * 0.34);
  const svgW = Math.round(padX * 2 + chars.length * charStep);
  const svgH = Math.round(glyphSize * 1.24);
  const cy = svgH * 0.50;

  const isDoor = variant === "doorway";
  const isOpt = variant === "optimism";
  const isScale = variant === "scale";
  const isAnchor = variant === "anchor";

  const gradTop = isScale ? "#FAF8F2" : "#FFFDF4";
  const gradMid = isScale ? "#EAE3D4" : isDoor || isOpt ? "#FAE5B8" : "#F6E7C8";
  const gradBot = isScale ? "#CEBDA0" : isDoor || isOpt ? "#D8A95A" : "#DFBC7E";

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        verticalAlign: "middle",
        margin: "0 4px",
        transform: `translateY(${isDoor || isOpt ? "-3px" : "-2px"})`,
      }}
    >
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        width={svgW}
        height={svgH}
        style={{ display: "block", overflow: "visible" }}
      >
        <defs>
          <linearGradient id={`kw-g-${uid}`} gradientUnits="objectBoundingBox" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={gradTop} />
            <stop offset="52%" stopColor={gradMid} />
            <stop offset="100%" stopColor={gradBot} />
          </linearGradient>
          <linearGradient id={`kw-gyi-${uid}`} gradientUnits="objectBoundingBox" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={gradTop} />
            <stop offset="52%" stopColor={gradMid} />
            <stop offset="100%" stopColor={gradBot} />
          </linearGradient>
          <linearGradient id={`kw-swipe-${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={svgW} y2="0">
            <stop offset="0%" stopColor="rgba(218, 184, 120, 0)" />
            <stop offset="22%" stopColor="rgba(226, 192, 128, 0.42)" />
            <stop offset="78%" stopColor="rgba(244, 212, 152, 0.48)" />
            <stop offset="100%" stopColor="rgba(218, 184, 120, 0)" />
          </linearGradient>
          {isDoor && (
            <linearGradient id={`kw-door-ray-${uid}`} gradientUnits="userSpaceOnUse" x1={padX + charStep * 0.4} y1="0" x2={padX + charStep * 1.1} y2={svgH}>
              <stop offset="0%" stopColor="rgba(255, 240, 198, 0.0)" />
              <stop offset="35%" stopColor="rgba(255, 236, 184, 0.72)" />
              <stop offset="100%" stopColor="rgba(255, 214, 140, 0.0)" />
            </linearGradient>
          )}
          <filter id={`kw-flt-${uid}`} filterUnits="userSpaceOnUse" x="-24" y="-24" width={svgW + 48} height={svgH + 48}>
            <feTurbulence type="fractalNoise" baseFrequency="0.065 0.11" numOctaves="2" seed="11" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="1.65" xChannelSelector="R" yChannelSelector="G" />
            <feDropShadow dx="0" dy="2.5" stdDeviation="6" floodColor="#04070F" floodOpacity="0.88" />
          </filter>
        </defs>

        {/* Variant-specific bespoke visual signature behind/beneath the calligraphic word */}
        {(isAnchor || isOpt || variant === "here") && (
          <path
            d={`M ${(padX * 0.4).toFixed(1)} ${(svgH * 0.84).toFixed(1)} C ${(svgW * 0.34).toFixed(1)} ${(svgH * 0.77).toFixed(1)}, ${(svgW * 0.68).toFixed(1)} ${(svgH * 0.80).toFixed(1)}, ${(svgW - padX * 0.25).toFixed(1)} ${(svgH * 0.82).toFixed(1)} C ${(svgW * 0.72).toFixed(1)} ${(svgH * 0.89).toFixed(1)}, ${(svgW * 0.32).toFixed(1)} ${(svgH * 0.90).toFixed(1)}, ${(padX * 0.4).toFixed(1)} ${(svgH * 0.84).toFixed(1)} Z`}
            fill={`url(#kw-swipe-${uid})`}
            opacity={isOpt ? 0.85 : 0.72}
          />
        )}

        {isScale && (
          <g stroke="rgba(234, 204, 148, 0.64)" strokeLinecap="round">
            <line x1={(padX * 0.55).toFixed(1)} y1={(svgH * 0.89).toFixed(1)} x2={(svgW - padX * 0.45).toFixed(1)} y2={(svgH * 0.89).toFixed(1)} strokeWidth="0.9" />
            {[0, 0.25, 0.5, 0.75, 1].map((u, i) => {
              const tx = mix(padX * 0.55, svgW - padX * 0.45, u);
              const th = i % 2 === 0 ? 5.5 : 3;
              return (
                <line
                  key={i}
                  x1={tx.toFixed(1)}
                  y1={(svgH * 0.89 - th).toFixed(1)}
                  x2={tx.toFixed(1)}
                  y2={(svgH * 0.89).toFixed(1)}
                  strokeWidth="0.75"
                />
              );
            })}
          </g>
        )}

        {/* Luminous 40-deg morning light slit shining gently right through the opening of "门" */}
        {isDoor && (
          <polygon
            points={`${(padX + charStep * 0.36).toFixed(1)},${(svgH * 0.14).toFixed(1)} ${(padX + charStep * 0.58).toFixed(1)},${(svgH * 0.14).toFixed(1)} ${(padX + charStep * 1.18).toFixed(1)},${(svgH * 0.96).toFixed(1)} ${(padX + charStep * 0.72).toFixed(1)},${(svgH * 0.96).toFixed(1)}`}
            fill={`url(#kw-door-ray-${uid})`}
            opacity={0.78}
            style={{ mixBlendMode: "screen" }}
          />
        )}

        {/* Calligraphic vector glyphs (or custom flying-white "一" inside "这一步") */}
        {chars.map((ch, idx) => {
          const cx = padX + (idx + 0.5) * charStep;
          const rot = idx % 2 === 0 ? -2.2 : 1.4;
          const localScale = ch === "步" || ch === "门" ? 1.09 : 1.0;

          if (ch === "一") {
            return (
              <g key={idx} filter={`url(#kw-flt-${uid})`}>
                <CustomFlyingWhiteYi
                  x={cx - charStep * 0.54}
                  y={cy - glyphSize * 0.16}
                  width={charStep * 1.08}
                  height={glyphSize * 0.30}
                  rotateDeg={-3.0}
                  fill={`url(#kw-gyi-${uid})`}
                  underFill="rgba(64, 96, 124, 0.46)"
                  ridgeStroke="rgba(255, 244, 212, 0.75)"
                />
              </g>
            );
          }

          const g = CALLIG_GLYPHS[ch];
          if (!g) return null;
          const sz = glyphSize * localScale;
          const xf = glyphTransform(ch, cx, cy, sz, rot);
          const underXf = glyphTransform(ch, cx + 1.8, cy + 2.3, sz, rot);
          const ridgeXf = glyphTransform(ch, cx - 0.7, cy - 0.6, sz, rot);
          return (
            <g key={idx}>
              <path d={g.d} transform={underXf} fill="rgba(64, 98, 126, 0.46)" />
              <g filter={`url(#kw-flt-${uid})`}>
                <path d={g.d} transform={xf} fill={`url(#kw-g-${uid})`} />
              </g>
              <path
                d={g.d}
                transform={ridgeXf}
                fill="none"
                stroke="rgba(255, 244, 214, 0.58)"
                strokeWidth="0.65"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}

        {/* Quiet 4-point champagne star accent on "乐观" callback */}
        {isOpt && (
          <path
            transform={`translate(${(svgW - padX * 0.35).toFixed(1)}, ${(svgH * 0.22).toFixed(1)})`}
            d="M 0 -4.8 Q 0.65 -0.65 4.8 0 Q 0.65 0.65 0 4.8 Q -0.65 0.65 -4.8 0 Q -0.65 -0.65 0 -4.8 Z"
            fill="#F6DC9E"
            opacity={0.88}
          />
        )}
      </svg>
    </span>
  );
};
