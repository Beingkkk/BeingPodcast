import { memo, useId } from 'react';
import type { RgbTuple } from '../lib/coverPalette';

interface BrushStrokeRuleProps {
  color?: RgbTuple;
  secondaryColor?: RgbTuple;
  opacity?: number;
  className?: string;
}

interface BrushStrokeBarProps {
  color?: RgbTuple;
  secondaryColor?: RgbTuple;
  opacity?: number;
  className?: string;
}

function rgbStr(c: RgbTuple, a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

const DEFAULT_GOLD: RgbTuple = [212, 175, 106];
const DEFAULT_IVORY: RgbTuple = [245, 242, 235];

/**
 * 极克制油画刮刀水平笔锋细线：
 * 两端自然飞白收尖、中段微带猪鬃干刷丝痕，替代生硬的纯几何矩形下划线与分割线。
 */
export const BrushStrokeRule = memo(function BrushStrokeRule({
  color = DEFAULT_GOLD,
  secondaryColor = DEFAULT_IVORY,
  opacity = 0.9,
  className = '',
}: BrushStrokeRuleProps) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 10"
      preserveAspectRatio="none"
      className={`pointer-events-none block overflow-visible ${className}`}
      style={{ opacity }}
    >
      <defs>
        <linearGradient id={`br-main-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={rgbStr(color, 0.12)} />
          <stop offset="16%" stopColor={rgbStr(color, 0.92)} />
          <stop offset="68%" stopColor={rgbStr(secondaryColor, 0.85)} />
          <stop offset="92%" stopColor={rgbStr(color, 0.72)} />
          <stop offset="100%" stopColor={rgbStr(color, 0.04)} />
        </linearGradient>
        <linearGradient id={`br-wisps-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={rgbStr(secondaryColor, 0)} />
          <stop offset="28%" stopColor={rgbStr(secondaryColor, 0.5)} />
          <stop offset="82%" stopColor={rgbStr(color, 0.36)} />
          <stop offset="100%" stopColor={rgbStr(color, 0)} />
        </linearGradient>
      </defs>
      {/* 主刮刀收尖笔锋 */}
      <path
        d="M 1 5.6 C 28 3.2, 68 3.4, 118 4.4 C 166 5.4, 206 3.5, 239 5.0 C 212 6.8, 168 7.6, 118 6.8 C 68 6.0, 26 7.3, 1 5.6 Z"
        fill={`url(#br-main-${uid})`}
      />
      {/* 上沿极轻干刷飞白丝 */}
      <path
        d="M 18 3.1 C 74 1.6, 152 2.2, 224 3.4"
        fill="none"
        stroke={`url(#br-wisps-${uid})`}
        strokeWidth="0.95"
        strokeLinecap="round"
      />
    </svg>
  );
});

/**
 * 极克制油画刮刀垂直短抹：
 * 用于单篇导语与歌词当前唱词左侧，呈现收尖笔锋与微弱油彩厚度感。
 */
export const BrushStrokeBar = memo(function BrushStrokeBar({
  color = DEFAULT_GOLD,
  secondaryColor = DEFAULT_IVORY,
  opacity = 0.88,
  className = '',
}: BrushStrokeBarProps) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 8 80"
      preserveAspectRatio="none"
      className={`pointer-events-none block overflow-visible ${className}`}
      style={{ opacity }}
    >
      <defs>
        <linearGradient id={`bb-main-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={rgbStr(color, 0.08)} />
          <stop offset="14%" stopColor={rgbStr(color, 0.94)} />
          <stop offset="56%" stopColor={rgbStr(secondaryColor, 0.72)} />
          <stop offset="88%" stopColor={rgbStr(color, 0.84)} />
          <stop offset="100%" stopColor={rgbStr(color, 0.05)} />
        </linearGradient>
      </defs>
      <path
        d="M 3.4 1 C 5.5 14, 5.8 34, 4.9 52 C 4.3 64, 5.1 73, 3.3 79 C 1.6 70, 1.8 54, 2.3 36 C 2.7 20, 1.8 9, 3.4 1 Z"
        fill={`url(#bb-main-${uid})`}
      />
      <path
        d="M 5.9 10 C 6.6 28, 6.2 50, 5.7 68"
        fill="none"
        stroke={rgbStr(secondaryColor, 0.34)}
        strokeWidth="0.7"
        strokeLinecap="round"
      />
    </svg>
  );
});
