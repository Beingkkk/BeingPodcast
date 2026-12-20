import { motion, useReducedMotion } from 'motion/react';
import { memo, useEffect, useMemo, useState } from 'react';
import {
  BEING_SIGNATURE_STROKES,
  BEING_SIGNATURE_VIEWBOX,
  YEAR_GLYPH_ADVANCE,
  YEAR_GLYPH_START_X,
  YEAR_GLYPH_STROKES,
} from '../lib/artistSignaturePaths';
import {
  DEFAULT_CORNER_TONE,
  sampleCoverCornerTone,
  type CoverCornerPosition,
  type CoverCornerTone,
} from '../lib/coverPalette';
import { formatEpisodeShortYear } from '../lib/media';
import type { EpisodeItem } from '../types/podcast';

interface PositionedGlyph {
  key: string;
  x: number;
  paths: readonly string[];
}

function layoutYearGlyphs(shortYear: string): { glyphs: PositionedGlyph[]; endX: number } {
  let cursor = YEAR_GLYPH_START_X;
  const glyphs: PositionedGlyph[] = [];
  for (let i = 0; i < shortYear.length; i += 1) {
    const ch = shortYear[i];
    const paths = YEAR_GLYPH_STROKES[ch];
    if (!paths) continue;
    glyphs.push({ key: `${i}-${ch}`, x: cursor, paths });
    cursor += YEAR_GLYPH_ADVANCE[ch] ?? 19.5;
  }
  return { glyphs, endX: cursor };
}

interface SignatureSvgProps {
  shortYear?: string;
  color: string;
  strokeWidth?: number;
  yearStrokeWidth?: number;
  className?: string;
  style?: React.CSSProperties;
}

const SignatureSvg = memo(function SignatureSvg({
  shortYear = '',
  color,
  strokeWidth = 3.2,
  yearStrokeWidth = 2.85,
  className = '',
  style,
}: SignatureSvgProps) {
  const { glyphs, totalWidth } = useMemo(() => {
    if (!shortYear) {
      return { glyphs: [] as PositionedGlyph[], totalWidth: BEING_SIGNATURE_VIEWBOX.width };
    }
    const laidOut = layoutYearGlyphs(shortYear);
    return {
      glyphs: laidOut.glyphs,
      totalWidth: Math.max(BEING_SIGNATURE_VIEWBOX.width, Math.ceil(laidOut.endX + 4)),
    };
  }, [shortYear]);

  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${BEING_SIGNATURE_VIEWBOX.height}`}
      fill="none"
      aria-hidden="true"
      className={className}
      style={style}
    >
      <g stroke={color} strokeLinecap="round" strokeLinejoin="round">
        {BEING_SIGNATURE_STROKES.map((st, idx) => (
          <path
            key={`b-${idx}`}
            d={st.d}
            strokeWidth={Number((strokeWidth * (st.weightScale ?? 1)).toFixed(2))}
          />
        ))}
        {glyphs.map((glyph) => (
          <g key={glyph.key} transform={`translate(${glyph.x} 0)`}>
            {glyph.paths.map((d, idx) => (
              <path key={idx} d={d} strokeWidth={yearStrokeWidth} />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
});

export interface ArtworkCornerSignatureProps {
  episode: Pick<EpisodeItem, 'createdAt' | 'publishedAt' | 'coverSignatureCorner'> | null | undefined;
  coverUrl?: string;
  className?: string;
}

/**
 * 油画画角隐秘手写落款（前端独立矢量层，绝不改动原画像素）：
 * 仅用于「原画高清灯箱」与「熄灯听画」大画幅赏画时刻；默认右下角、支持按单集切至左下角，
 * 以小巧圆滑的不经意随笔手写线条自动匹配画角颜料明暗，常态静静融于厚涂笔触、悬停画幅微亮。
 */
export const ArtworkCornerSignature = memo(function ArtworkCornerSignature({
  episode,
  coverUrl,
  className = '',
}: ArtworkCornerSignatureProps) {
  const corner: CoverCornerPosition =
    episode?.coverSignatureCorner === 'bottom-left' ? 'bottom-left' : 'bottom-right';
  const shortYear = formatEpisodeShortYear(episode);
  const [cornerTone, setCornerTone] = useState<CoverCornerTone>(DEFAULT_CORNER_TONE);

  useEffect(() => {
    if (!coverUrl) {
      setCornerTone(DEFAULT_CORNER_TONE);
      return;
    }
    let cancelled = false;
    sampleCoverCornerTone(coverUrl, corner).then((tone) => {
      if (!cancelled) setCornerTone(tone);
    });
    return () => {
      cancelled = true;
    };
  }, [coverUrl, corner]);

  const cornerPosClass =
    corner === 'bottom-left'
      ? 'bottom-[3%] left-[3.6%]'
      : 'bottom-[3%] right-[3.8%]';

  return (
    <span
      aria-hidden="true"
      data-testid="artwork-artist-signature"
      data-signature-corner={corner}
      data-signature-tone={cornerTone.tone}
      data-signature-year={shortYear}
      className={`pointer-events-none absolute z-20 select-none ${cornerPosClass} w-[11%] min-w-[50px] max-w-[64px] -rotate-[2deg] opacity-[0.44] transition-opacity duration-500 ease-out group-hover/artwork:opacity-[0.78] motion-reduce:transition-none ${className}`}
    >
      {/* 底层柔光笔意层：让油画画布与厚涂肌理自然透出 */}
      <SignatureSvg
        shortYear={shortYear}
        color={cornerTone.inkColor}
        strokeWidth={3.5}
        yearStrokeWidth={3.1}
        className="block h-auto w-full mix-blend-soft-light opacity-50"
      />
      {/* 主圆滑随笔层：克制细腻，仅带极轻颜料分离 */}
      <SignatureSvg
        shortYear={shortYear}
        color={cornerTone.inkColor}
        strokeWidth={3.3}
        yearStrokeWidth={2.95}
        className="absolute inset-0 block h-auto w-full opacity-92"
        style={{
          filter: `drop-shadow(0 0.5px 1px ${cornerTone.haloColor})`,
        }}
      />
    </span>
  );
});

export interface ColophonSignatureProps {
  className?: string;
  reDrawKey?: number;
  expanded?: boolean;
  onClick?: () => void;
}

/**
 * 单篇正文末尾手稿落款：与油画角落款同源的圆滑不经意随笔 Being 矢量签名，
 * 与既有的刮刀笔锋引线和「写于 YYYY.MM.DD」优雅并置；
 * 点击可触发暖金笔锋逐笔重绘，并展开当集封面 5 色油画颜料样本档案。
 */
export const ColophonSignature = memo(function ColophonSignature({
  className = '',
  reDrawKey = 0,
  expanded = false,
  onClick,
}: ColophonSignatureProps) {
  const reduced = Boolean(useReducedMotion());

  const svgContent =
    reDrawKey > 0 && !reduced ? (
      <svg
        key={`redraw-${reDrawKey}`}
        viewBox={`0 0 ${BEING_SIGNATURE_VIEWBOX.width} ${BEING_SIGNATURE_VIEWBOX.height}`}
        fill="none"
        aria-hidden="true"
        className="block h-[20px] w-auto translate-y-[1.5px] sm:h-[21px]"
      >
        <g strokeLinecap="round" strokeLinejoin="round">
          {BEING_SIGNATURE_STROKES.map((st, idx) => (
            <motion.path
              key={`b-${idx}`}
              d={st.d}
              strokeWidth={Number((3.4 * (st.weightScale ?? 1)).toFixed(2))}
              initial={{ pathLength: 0, stroke: '#E7CB8C', opacity: 0.96 }}
              animate={{
                pathLength: 1,
                stroke: ['#E7CB8C', '#F2DC9F', 'currentColor'],
                opacity: 1,
              }}
              transition={{
                pathLength: {
                  duration: 0.24,
                  delay: idx * 0.065,
                  ease: [0.22, 1, 0.36, 1],
                },
                stroke: {
                  duration: 1.05,
                  delay: idx * 0.065,
                  times: [0, 0.55, 1],
                },
              }}
            />
          ))}
        </g>
      </svg>
    ) : (
      <SignatureSvg
        color="currentColor"
        strokeWidth={3.4}
        className="block h-[20px] w-auto translate-y-[1.5px] sm:h-[21px]"
      />
    );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="Being · 轻触展开本篇油画颜料样本"
        aria-expanded={expanded}
        title="轻触重落笔锋并展开本篇油画颜料样本"
        data-testid="colophon-artist-signature"
        data-signature-expanded={expanded ? 'true' : 'false'}
        className={`inline-flex shrink-0 cursor-pointer items-center rounded-sm px-0.5 select-none text-[#F5F2EB]/78 transition-colors hover:text-[#E7CB8C] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/65 ${className}`}
      >
        {svgContent}
      </button>
    );
  }

  return (
    <span
      aria-label="Being"
      data-testid="colophon-artist-signature"
      className={`inline-flex shrink-0 items-center select-none text-[#F5F2EB]/78 ${className}`}
    >
      {svgContent}
    </span>
  );
});
