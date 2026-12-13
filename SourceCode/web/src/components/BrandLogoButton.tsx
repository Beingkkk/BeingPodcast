import { useCallback, useRef, useState } from 'react';
import { BrandLogo } from './BrandLogo';
import type { CoinOriginRect } from './CoinOracleOverlay';

interface BrandLogoButtonProps {
  title?: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'light' | 'dark';
  ariaLabel: string;
  tooltip?: string;
  onSingleClick: () => void;
  onDoubleClick: (originRect: CoinOriginRect | null) => void;
  className?: string;
}

/**
 * 首页猫耳星球 Logo 交互容器：
 * - 单击：立即顺滑 360° 轻旋并校准背景几何线条；
 * - 双击（内置 420ms 时间戳防抖判定，不依赖脆弱的原生 dblclick）：
 *   读取圆徽真实像素位置，触发纯炫技「立体硬币原位弹出 → 画面正中 3D 掷币翻转回正展示 → 归位」彩蛋。
 */
export function BrandLogoButton({
  title = '',
  subtitle = '',
  size = 'sm',
  tone = 'dark',
  ariaLabel,
  tooltip = '单击校准星轨 · 双击弹出立体星盘硬币',
  onSingleClick,
  onDoubleClick,
  className = 'inline-flex',
}: BrandLogoButtonProps) {
  const [pulseCount, setPulseCount] = useState(0);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const lastClickTsRef = useRef<number>(0);

  const readBadgeRect = useCallback((): CoinOriginRect | null => {
    const iconEl = btnRef.current?.querySelector('span');
    const r = (iconEl || btnRef.current)?.getBoundingClientRect();
    return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
  }, []);

  const handleClick = useCallback(() => {
    const now = performance.now();
    const isDouble = now - lastClickTsRef.current < 420;
    if (isDouble) {
      lastClickTsRef.current = 0;
      onDoubleClick(readBadgeRect());
      return;
    }

    lastClickTsRef.current = now;
    setPulseCount((c) => c + 1);
    onSingleClick();
  }, [onSingleClick, onDoubleClick, readBadgeRect]);

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      title={tooltip}
      data-testid="brand-logo-trigger"
      data-no-canvas-dblclick="true"
      className={`cursor-pointer items-center text-left transition-opacity hover:opacity-95 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0A0B0E] ${className}`}
    >
      <BrandLogo
        size={size}
        tone={tone}
        title={title}
        subtitle={subtitle}
        interactive
        pulseCount={pulseCount}
      />
    </button>
  );
}
