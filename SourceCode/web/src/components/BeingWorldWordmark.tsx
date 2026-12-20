import { motion, useReducedMotion } from 'motion/react';
import { memo, useId } from 'react';
import {
  BEING_SIGNATURE_STROKES,
  BEING_WORLD_WORDMARK_VIEWBOX,
  WORLD_ZH_STROKES,
} from '../lib/artistSignaturePaths';
import type { CoverPalette, RgbTuple } from '../lib/coverPalette';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';

export interface BeingWorldWordmarkProps {
  /** 当集封面油画主次色，用于给主标题底沿不对称油画刮刀微笔锋与墨韵背光自然染色 */
  palette?: CoverPalette;
  /** 每次点击递增，驱动整句「Being 的世界」以暖金墨色一气呵成逐笔重写 */
  sweepKey?: number;
  /** 尺寸变体：hero 用于首页巨幕右侧主标题，modal 用于「关于」暗房扉页 */
  size?: 'hero' | 'modal';
  className?: string;
}

const CHAMPAGNE_GOLD: RgbTuple = [212, 175, 106];

function rgba(c: RgbTuple, a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * 方案 3 · 「同笔手写 × 不对称落势」个人专属矢量字标（零位图失真 · 全站签名同源）：
 * - 左上「Being」：沿用全站画角与文末落款的圆滑不经意随笔个人签名，舒展大气；
 * - 右下「的世界」：完全出自同一支圆滑随笔笔锋，顺着 `g` 字尾势略轻半阶、自然错落滑落，彻底消除手写与印刷体割裂；
 * - 底沿不对称油画刮刀微锋：从 `Being` 尾势斜托至「界」下，随当集厚涂油画封面主次色呼吸染色；
 * - 点击主标题：暖金墨锋从 `B` 一路一气呵成写至「界」的收笔。
 */
export const BeingWorldWordmark = memo(function BeingWorldWordmark({
  palette = DEFAULT_STUDY_PALETTE,
  sweepKey = 0,
  size = 'hero',
  className = '',
}: BeingWorldWordmarkProps) {
  const reduced = Boolean(useReducedMotion());
  const uid = useId().replace(/:/g, '');
  const isHero = size === 'hero';
  const primary = palette.primary;
  const secondary = palette.secondary;
  const baseStrokeWidth = isHero ? 3.25 : 3.45;
  const isRedrawing = sweepKey > 0 && !reduced;

  return (
    <span
      data-testid="being-world-wordmark"
      data-wordmark-variant="unified-script-asymmetric"
      className={`relative inline-block select-none ${className}`}
    >
      <svg
        key={isRedrawing ? `wm-script-${sweepKey}` : 'wm-script-static'}
        viewBox={`0 0 ${BEING_WORLD_WORDMARK_VIEWBOX.width} ${BEING_WORLD_WORDMARK_VIEWBOX.height}`}
        fill="none"
        aria-hidden="true"
        className={`block h-auto overflow-visible ${
          isHero
            ? 'w-[244px] max-w-full sm:w-[286px] lg:w-[310px]'
            : 'w-[164px] max-w-full sm:w-[184px]'
        }`}
        style={{
          filter: `drop-shadow(0 2px 16px ${rgba(primary, 0.22)})`,
        }}
      >
        <defs>
          <linearGradient id={`wm-en-${uid}`} x1="0%" y1="0%" x2="100%" y2="18%">
            <stop offset="0%" stopColor="#FAF7F0" />
            <stop offset="68%" stopColor="#F5F0E4" />
            <stop offset="100%" stopColor="#ECE3CE" />
          </linearGradient>
          <linearGradient id={`wm-zh-${uid}`} x1="0%" y1="0%" x2="100%" y2="12%">
            <stop offset="0%" stopColor="#F3EDE0" />
            <stop offset="72%" stopColor="#EDE6D7" />
            <stop offset="100%" stopColor="#E6D9BE" />
          </linearGradient>
          <linearGradient id={`wm-knife-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={rgba(primary, 0)} />
            <stop offset="16%" stopColor={rgba(primary, 0.85)} />
            <stop offset="56%" stopColor={rgba(CHAMPAGNE_GOLD, 0.84)} />
            <stop offset="88%" stopColor={rgba(secondary, 0.52)} />
            <stop offset="100%" stopColor={rgba(secondary, 0)} />
          </linearGradient>
        </defs>

        {/* 底沿不对称油画刮刀微锋：从 Being 尾势斜托至「界」下，打破工整对称招牌感 */}
        <g opacity={0.86}>
          <path
            d="M 104 83.2 C 148 80.4, 204 81.2, 248 82.8 C 266 83.4, 276 82.2, 285 83.0 C 264 85.2, 212 86.0, 158 84.8 C 132 84.2, 116 84.8, 104 83.2 Z"
            fill={`url(#wm-knife-${uid})`}
          />
          <path
            d="M 128 80.3 C 176 78.8, 228 79.8, 270 81.2"
            fill="none"
            stroke="rgba(248, 244, 234, 0.24)"
            strokeWidth="0.7"
            strokeLinecap="round"
          />
        </g>

        {/* 底层极轻油画色温墨晕托底（点击重绘时随落笔延迟柔显，避免笔尖未到前提前露出残影） */}
        {isRedrawing ? (
          <motion.g
            stroke={rgba(primary, 0.34)}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.48 }}
            transition={{ duration: 0.65, delay: 0.48, ease: 'easeOut' }}
          >
            <g transform="translate(0, -5)">
              {BEING_SIGNATURE_STROKES.map((st, idx) => (
                <path
                  key={`en-glow-${idx}`}
                  d={st.d}
                  strokeWidth={Number((baseStrokeWidth * 1.42 * (st.weightScale ?? 1)).toFixed(2))}
                />
              ))}
            </g>
            {WORLD_ZH_STROKES.map((st, idx) => (
              <path
                key={`zh-glow-${idx}`}
                d={st.d}
                strokeWidth={Number((baseStrokeWidth * 1.38 * (st.weightScale ?? 0.76)).toFixed(2))}
              />
            ))}
          </motion.g>
        ) : (
          <g stroke={rgba(primary, 0.34)} strokeLinecap="round" strokeLinejoin="round" opacity={0.48}>
            <g transform="translate(0, -5)">
              {BEING_SIGNATURE_STROKES.map((st, idx) => (
                <path
                  key={`en-glow-${idx}`}
                  d={st.d}
                  strokeWidth={Number((baseStrokeWidth * 1.42 * (st.weightScale ?? 1)).toFixed(2))}
                />
              ))}
            </g>
            {WORLD_ZH_STROKES.map((st, idx) => (
              <path
                key={`zh-glow-${idx}`}
                d={st.d}
                strokeWidth={Number((baseStrokeWidth * 1.38 * (st.weightScale ?? 0.76)).toFixed(2))}
              />
            ))}
          </g>
        )}

        {/* 主手写笔锋层 -- 左上舒展「Being」 */}
        <g transform="translate(0, -5)" strokeLinecap="round" strokeLinejoin="round">
          {BEING_SIGNATURE_STROKES.map((st, idx) =>
            isRedrawing ? (
              <motion.path
                key={`en-main-${idx}`}
                d={st.d}
                strokeWidth={Number((baseStrokeWidth * (st.weightScale ?? 1)).toFixed(2))}
                initial={{ pathLength: 0, stroke: '#E7CB8C', opacity: 0.96 }}
                animate={{
                  pathLength: 1,
                  stroke: ['#E7CB8C', '#F7E7BE', '#F6F2E8'],
                  opacity: 1,
                }}
                transition={{
                  pathLength: {
                    duration: 0.2,
                    delay: idx * 0.055,
                    ease: [0.22, 1, 0.36, 1],
                  },
                  stroke: {
                    duration: 0.95,
                    delay: idx * 0.055,
                    times: [0, 0.5, 1],
                  },
                }}
              />
            ) : (
              <path
                key={`en-main-${idx}`}
                d={st.d}
                stroke={`url(#wm-en-${uid})`}
                strokeWidth={Number((baseStrokeWidth * (st.weightScale ?? 1)).toFixed(2))}
                className="transition-colors duration-300 group-hover/wordmark:stroke-[#F3DFB0]"
              />
            )
          )}
        </g>

        {/* 主手写笔锋层 -- 右下顺势滑落的同笔随笔「的世界」 */}
        <g strokeLinecap="round" strokeLinejoin="round">
          {WORLD_ZH_STROKES.map((st, idx) => {
            const delay = 0.28 + idx * 0.024;
            const sw = Number((baseStrokeWidth * (st.weightScale ?? 0.76)).toFixed(2));
            return isRedrawing ? (
              <motion.path
                key={`zh-main-${idx}`}
                d={st.d}
                strokeWidth={sw}
                initial={{ pathLength: 0, stroke: '#E7CB8C', opacity: 0.94 }}
                animate={{
                  pathLength: 1,
                  stroke: ['#E7CB8C', '#F4E2B6', '#EFE9DC'],
                  opacity: 1,
                }}
                transition={{
                  pathLength: {
                    duration: 0.14,
                    delay,
                    ease: [0.22, 1, 0.36, 1],
                  },
                  stroke: {
                    duration: 0.86,
                    delay,
                    times: [0, 0.5, 1],
                  },
                }}
              />
            ) : (
              <path
                key={`zh-main-${idx}`}
                d={st.d}
                stroke={`url(#wm-zh-${uid})`}
                strokeWidth={sw}
                className="transition-colors duration-300 group-hover/wordmark:stroke-[#F0DAA6]"
              />
            );
          })}
        </g>
      </svg>
    </span>
  );
});
