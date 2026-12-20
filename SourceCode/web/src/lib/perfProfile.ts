import { useEffect, useState } from 'react';

const DESKTOP_LG_QUERY = '(min-width: 1024px)';
const MOBILE_MAX_QUERY = '(max-width: 767px)';

/**
 * 判断当前是否处于窄屏或粗指针触控设备，用于启用移动端无损降采样策略
 * （桌面端保持全分辨率 60fps，移动端平滑降载 GPU 填充率与弱网开销）。
 */
export function isCompactViewportOrTouch(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth < 1024) return true;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(pointer: coarse)').matches;
  }
  return false;
}

/**
 * 判断用户是否开启系统省流模式或处于极弱蜂窝网络（2g / slow-2g），
 * 用于抑制非关键空闲预拉取，优先保证首屏封面与音频缓冲带宽。
 */
export function shouldSaveData(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
}

export function getTargetCanvasDpr(maxCompactDpr = 1, maxDesktopDpr = 2): number {
  if (typeof window === 'undefined') return 1;
  const raw = window.devicePixelRatio || 1;
  const cap = isCompactViewportOrTouch() ? maxCompactDpr : maxDesktopDpr;
  return Math.min(raw, cap);
}

/**
 * 手机浏览器上下滑动时地址栏显隐会触发宽度不变、高度微变（约 50--120px）的 resize，
 * 忽略该抖动可避免滚动途中反复销毁并重建满屏 Canvas 显存。
 */
export function isIgnorableMobileAddressBarResize(
  prevWidth: number,
  prevHeight: number,
  nextWidth: number,
  nextHeight: number
): boolean {
  if (prevWidth <= 0 || prevHeight <= 0) return false;
  if (nextWidth !== prevWidth) return false;
  if (!isCompactViewportOrTouch()) return false;
  const dh = Math.abs(nextHeight - prevHeight);
  return dh > 0 && dh < 140;
}

function useMediaQuery(query: string, ssrDefault: boolean): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return ssrDefault;
    }
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, [query]);

  return matches;
}

/**
 * 响应式桌面宽屏断点（与 Tailwind `lg:` 1024px 对齐），
 * 用于单篇阅读页按视口单实例挂载声光舞台与控台，杜绝隐藏实例空转。
 */
export function useIsDesktopLg(): boolean {
  return useMediaQuery(DESKTOP_LG_QUERY, true);
}

/**
 * 响应式手机端断点（与 index.html 封面 preload `media="(max-width: 767px)"` 精准对齐），
 * 确保手机端统一加载 512px `cover-sm.webp` 且零重复下载。
 */
export function useIsMobileViewport(): boolean {
  return useMediaQuery(MOBILE_MAX_QUERY, false);
}
