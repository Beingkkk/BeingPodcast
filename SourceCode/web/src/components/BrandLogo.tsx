import { useId } from 'react';

interface BrandLogoProps {
  title?: string;
  subtitle?: string;
  size?: 'md' | 'lg';
  compact?: boolean;
}

export function BrandLogo({
  title = 'Being 声场',
  subtitle = 'BEING SOUNDFIELD',
  size = 'lg',
  compact = false,
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const maskId = `brand-orbit-mask-${uid}`;
  const waveGradId = `brand-wave-grad-${uid}`;

  const iconClass = size === 'lg' ? 'h-12 w-12 shrink-0' : 'h-8 w-8 shrink-0 sm:h-10 sm:w-10';
  const titleClass =
    size === 'lg'
      ? 'text-[21px] font-medium tracking-[0.025em] text-[#F5F6F8]'
      : 'text-[17px] font-medium tracking-[0.02em] text-[#F5F6F8]';
  const subClass =
    size === 'lg'
      ? 'mt-1.5 font-mono-tabular text-[10.5px] font-normal uppercase tracking-[0.24em] text-[#9AA3B5]'
      : 'mt-1 hidden font-mono-tabular text-[9.5px] font-normal uppercase tracking-[0.2em] text-[#9AA3B5] min-[390px]:block';

  return (
    <div className="flex items-center gap-1.5 select-none sm:gap-3.5">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 800 800"
        className={iconClass}
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="800">
            <rect width="800" height="800" fill="#FFFFFF" />
            <circle cx="400" cy="310" r="136" fill="#000000" />
          </mask>
          <linearGradient id={waveGradId} x1="96" y1="635" x2="704" y2="635" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9AA3B5" stopOpacity="0.22" />
            <stop offset="28%" stopColor="#E4E8F0" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="72%" stopColor="#E4E8F0" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#9AA3B5" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        {/* 主站同源星轨猫星球主体：去金化改为银白纯白暗房色调 */}
        <g transform="translate(0,48)">
          <g fill="#C4CBD8">
            <path
              transform="translate(180,170)"
              d="M0 -12 C1.4 -3.6 3.6 -1.4 12 0 C3.6 1.4 1.4 3.6 0 12 C-1.4 3.6 -3.6 1.4 -12 0 C-3.6 -1.4 -1.4 -3.6 0 -12 Z"
            />
            <path
              transform="translate(628,188) scale(0.75)"
              d="M0 -12 C1.4 -3.6 3.6 -1.4 12 0 C3.6 1.4 1.4 3.6 0 12 C-1.4 3.6 -3.6 1.4 -12 0 C-3.6 -1.4 -1.4 -3.6 0 -12 Z"
            />
            <path
              transform="translate(602,430) scale(0.6)"
              d="M0 -12 C1.4 -3.6 3.6 -1.4 12 0 C3.6 1.4 1.4 3.6 0 12 C-1.4 3.6 -3.6 1.4 -12 0 C-3.6 -1.4 -1.4 -3.6 0 -12 Z"
            />
            <circle cx="216" cy="428" r="5" />
          </g>

          <g mask={`url(#${maskId})`}>
            <ellipse
              cx="400"
              cy="310"
              rx="235"
              ry="72"
              transform="rotate(-18 400 310)"
              fill="none"
              stroke="#C4CBD8"
              strokeWidth="12"
            />
          </g>

          <path
            d="M322.9 218.1 L315 162.8 L359 197.2 A120 120 0 0 1 441 197.2 L485 162.8 L477.1 218.1 A120 120 0 1 1 322.9 218.1 Z"
            fill="none"
            stroke="#F5F6F8"
            strokeWidth="15"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </g>

        {/* 方向 B：底部冰白电磁波脉冲基线 */}
        <path
          d="M96 635 H238 L272 588 L314 686 L356 560 L402 698 L446 574 L488 668 L526 608 L560 635 H704"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.22"
          strokeWidth="30"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M96 635 H238 L272 588 L314 686 L356 560 L402 698 L446 574 L488 668 L526 608 L560 635 H704"
          fill="none"
          stroke={`url(#${waveGradId})`}
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {!compact && (
        <div className="flex flex-col whitespace-nowrap leading-none">
          <span className={titleClass}>{title}</span>
          <span className={subClass}>{subtitle}</span>
        </div>
      )}
    </div>
  );
}
