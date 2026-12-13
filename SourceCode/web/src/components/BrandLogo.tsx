import { motion, useReducedMotion } from 'motion/react';
import tiasaileLogoIcon from '../assets/brand/tiasaile-logo-icon.svg';

interface BrandLogoProps {
  title?: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'light' | 'dark';
  compact?: boolean;
  interactive?: boolean;
  pulseCount?: number;
}

/**
 * 主站同源 TIASAILE 紫金猫耳星球 Logo：
 * 严禁改色或描摹原版 SVG；在深色暗房（tone="dark"）下使用温润的月光星盘圆徽托衬，
 * 绝不以 key 卸载重挂 DOM（确保真实鼠标双击事件 100% 稳定触发），
 * 支持 Hover 轻旋 12° 与单击顺滑 360° 校准旋转反馈。
 */
export function BrandLogo({
  title = 'Being 的世界',
  subtitle = "BEING'S SMALL WORLD",
  size = 'md',
  tone = 'light',
  compact = false,
  interactive = true,
  pulseCount = 0,
}: BrandLogoProps) {
  const reduced = useReducedMotion();
  const isDark = tone === 'dark';

  const iconBoxClass =
    size === 'lg'
      ? 'h-11 w-11 shrink-0 overflow-hidden'
      : size === 'sm'
        ? 'h-8 w-8 shrink-0 overflow-hidden'
        : 'h-9 w-9 shrink-0 overflow-hidden';

  const titleColor = isDark ? 'text-[#F5F2EB]' : 'text-[#141414]';
  const subColor = isDark ? 'text-[#F5F2EB]/54' : 'text-[#9B9B96]';

  const titleClass =
    size === 'lg'
      ? `font-editorial text-[20px] font-semibold tracking-[0.04em] ${titleColor}`
      : size === 'sm'
        ? `font-editorial text-[15px] font-semibold tracking-[0.03em] ${titleColor}`
        : `font-editorial text-[17px] font-semibold tracking-[0.04em] ${titleColor}`;

  const subClass =
    size === 'lg'
      ? `mt-1 text-[9.5px] font-normal uppercase tracking-[0.26em] ${subColor}`
      : `mt-0.5 hidden text-[9px] font-normal uppercase tracking-[0.24em] sm:block ${subColor}`;

  return (
    <div className="group/brand inline-flex items-center gap-2.5 select-none">
      <motion.span
        animate={reduced ? undefined : { rotate: pulseCount * 360 }}
        transition={
          reduced
            ? { duration: 0.01 }
            : { type: 'spring', stiffness: 190, damping: 18, mass: 0.75 }
        }
        className={`relative inline-flex items-center justify-center ${iconBoxClass} ${
          isDark
            ? `rounded-full border border-[#D4AF6A]/45 shadow-[0_0_18px_-4px_rgba(212,175,106,0.3)] transition-[border-color,box-shadow] duration-400 ${
                interactive
                  ? 'group-hover/brand:border-[#E5C98B]/85 group-hover/brand:shadow-[0_0_26px_-2px_rgba(212,175,106,0.62)]'
                  : ''
              }`
            : ''
        }`}
        style={
          isDark
            ? {
                background:
                  'radial-gradient(circle at 42% 38%, rgba(244, 240, 232, 0.90) 0%, rgba(220, 214, 232, 0.72) 64%, rgba(59, 46, 110, 0.32) 100%)',
              }
            : undefined
        }
      >
        <img
          src={tiasaileLogoIcon}
          alt=""
          aria-hidden="true"
          width={48}
          height={48}
          decoding="async"
          className={`h-full w-full object-contain transition-transform duration-500 ${
            isDark
              ? `scale-[1.46] contrast-[1.12] ${interactive ? 'group-hover/brand:rotate-12' : ''}`
              : 'scale-[1.32]'
          }`}
        />
      </motion.span>

      {!compact && (title || subtitle) && (
        <div className="flex flex-col whitespace-nowrap leading-none">
          {title && <span className={titleClass}>{title}</span>}
          {subtitle && (
            <span
              className={
                title
                  ? subClass
                  : `hidden font-num-tabular text-[10px] font-normal uppercase tracking-[0.26em] transition-colors duration-300 group-hover/brand:text-[#F5F2EB]/82 sm:block ${subColor}`
              }
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
