import { memo } from 'react';
import type { RgbTuple } from '../lib/coverPalette';

interface LyricBreathIndicatorProps {
  playing: boolean;
  accentRgb?: RgbTuple;
  align?: 'center' | 'left';
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * 器乐前奏／长间奏／尾奏期间的暗房静谧呼吸符：
 * 以三颗极克制的柔焦微光尘点承接音乐留白，纯 GPU opacity/transform 呼吸，
 * 暂停或 prefers-reduced-motion 时自然静默定格，替代突兀回退到歌名／副歌首句。
 */
export const LyricBreathIndicator = memo(function LyricBreathIndicator({
  playing,
  accentRgb,
  align = 'center',
  size = 'md',
  className = '',
}: LyricBreathIndicatorProps) {
  const centerColor = accentRgb
    ? `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.92)`
    : 'rgba(212, 175, 106, 0.88)';
  const centerGlow = accentRgb
    ? `0 0 12px rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.55)`
    : '0 0 12px rgba(212, 175, 106, 0.45)';

  const outerSize = size === 'sm' ? 'h-[3.5px] w-[3.5px]' : 'h-[4px] w-[4px]';
  const centerSize = size === 'sm' ? 'h-[4.5px] w-[4.5px]' : 'h-[5px] w-[5px]';
  const gapClass = size === 'sm' ? 'gap-2.5' : 'gap-3';
  const alignClass = align === 'left' ? 'justify-start' : 'justify-center';

  return (
    <span
      data-testid="lyric-breath-indicator"
      data-breath-playing={playing ? 'true' : 'false'}
      aria-label="器乐间奏"
      className={`inline-flex items-center ${alignClass} ${gapClass} select-none ${className}`}
    >
      <span
        aria-hidden="true"
        className={`rounded-full bg-[#F5F2EB]/72 ${outerSize} ${
          playing ? 'lyric-breath-dot' : 'opacity-40'
        }`}
        style={playing ? { animationDelay: '0s' } : undefined}
      />
      <span
        aria-hidden="true"
        className={`rounded-full ${centerSize} ${playing ? 'lyric-breath-dot' : 'opacity-55'}`}
        style={{
          backgroundColor: centerColor,
          boxShadow: centerGlow,
          ...(playing ? { animationDelay: '0.45s' } : undefined),
        }}
      />
      <span
        aria-hidden="true"
        className={`rounded-full bg-[#F5F2EB]/72 ${outerSize} ${
          playing ? 'lyric-breath-dot' : 'opacity-40'
        }`}
        style={playing ? { animationDelay: '0.9s' } : undefined}
      />
    </span>
  );
});
