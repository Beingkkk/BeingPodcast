import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import type React from 'react';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import { formatPadNumber } from '../lib/media';
import type { EpisodeItem } from '../types/podcast';

interface ApertureDialRailProps {
  episodes: EpisodeItem[];
  focusedSlug: string;
  playingMusicSlug?: string | null;
  playingNarrationSlug?: string | null;
  onSelect: (slug: string) => void;
  onStep: (delta: -1 | 1) => void;
}

const SUB_TICKS_PER_SLOT = 8;

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * 徕卡对焦环 / 电影光学游标滑尺：
 * - 篇数较少时舒展铺满，支持 Hover 游标卡尺光学波峰抬升与按住拖拽划选；
 * - 篇数增多超出视口宽度时，自动进入连续可滑动对焦环模式：
 *   细密毫米刻度绑定在连续滑动轨道带上随章节一同弹簧平滑位移，始终将当前章节居中锁定并配柔和暗房边缘渐隐遮罩。
 */
export const ApertureDialRail = memo(function ApertureDialRail({
  episodes,
  focusedSlug,
  playingMusicSlug,
  playingNarrationSlug,
  onSelect,
  onStep,
}: ApertureDialRailProps) {
  const reduced = useReducedMotion();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(0);
  const [hoverTrackX, setHoverTrackX] = useState<number | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startClientX: number;
    startTrackX: number;
    startIdx: number;
    moved: boolean;
    lastScrubbedSlug: string | null;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const next = el.clientWidth;
      if (next > 0) setViewportWidth(next);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => window.removeEventListener('resize', measure);
  }, []);

  const count = episodes.length;
  const safeCount = Math.max(1, count);
  const focusedIdx =
    count > 0
      ? Math.max(
          0,
          episodes.findIndex((ep) => ep.slug === focusedSlug)
        )
      : 0;
  const focusedEpisode = episodes[focusedIdx] || episodes[0] || null;
  const focusedPalette = focusedEpisode?.coverPalette || DEFAULT_STUDY_PALETTE;

  // 响应式最小槽宽：确保桌面端长曲名舒展，移动端不挤叠；超出视口即平滑启用滑动对焦环
  const minSlotWidth = viewportWidth >= 768 ? 156 : viewportWidth >= 460 ? 64 : 44;
  const neededWidth = count * minSlotWidth;
  const isScrollable = count > 0 && viewportWidth > 0 && neededWidth > viewportWidth + 2;
  const slotWidth =
    viewportWidth > 0
      ? isScrollable
        ? minSlotWidth
        : viewportWidth / safeCount
      : minSlotWidth;
  const trackWidth = slotWidth * safeCount;
  const minTranslateX = isScrollable ? Math.min(0, viewportWidth - trackWidth) : 0;

  const targetX = useMemo(() => {
    if (!isScrollable || viewportWidth <= 0 || count === 0) return 0;
    const idealCenter = viewportWidth / 2 - (focusedIdx + 0.5) * slotWidth;
    return Math.max(minTranslateX, Math.min(0, idealCenter));
  }, [isScrollable, viewportWidth, count, focusedIdx, slotWidth, minTranslateX]);

  const currentX = dragOffsetX !== null ? dragOffsetX : targetX;
  const canFadeLeft = isScrollable && currentX < -6;
  const canFadeRight = isScrollable && currentX > minTranslateX + 6;

  // 绑定在连续轨道带上的毫米级光学刻度（随轨道一起滑动）
  const totalTicks = count > 0 ? count * SUB_TICKS_PER_SLOT + 1 : 0;
  const tickIndices = useMemo(
    () => Array.from({ length: totalTicks }, (_, i) => i),
    [totalTicks]
  );

  const resetDragState = useCallback((shouldSuppressClick: boolean) => {
    if (shouldSuppressClick) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 80);
    }
    dragStateRef.current = null;
    setIsDragging(false);
    setDragOffsetX(null);
  }, []);

  // 全局兜底清理：即使未达 6px 拖拽阈值就在轨外松手，也不会残留鼠标粘连状态
  useEffect(() => {
    const onGlobalPointerEnd = (e: PointerEvent) => {
      const state = dragStateRef.current;
      if (!state || state.pointerId !== e.pointerId) return;
      resetDragState(state.moved);
    };
    window.addEventListener('pointerup', onGlobalPointerEnd, { passive: true });
    window.addEventListener('pointercancel', onGlobalPointerEnd, { passive: true });
    return () => {
      window.removeEventListener('pointerup', onGlobalPointerEnd);
      window.removeEventListener('pointercancel', onGlobalPointerEnd);
    };
  }, [resetDragState]);

  const handleTrackPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (viewportWidth <= 0 || count === 0) return;
      dragStateRef.current = {
        active: true,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startTrackX: targetX,
        startIdx: focusedIdx,
        moved: false,
        lastScrubbedSlug: focusedSlug,
      };
    },
    [viewportWidth, count, targetX, focusedIdx, focusedSlug]
  );

  const handleTrackPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const vp = viewportRef.current;
      if (vp && e.pointerType !== 'touch') {
        const rect = vp.getBoundingClientRect();
        setHoverTrackX(e.clientX - rect.left - currentX);
      }

      const state = dragStateRef.current;
      if (!state || !state.active || state.pointerId !== e.pointerId) return;

      // 鼠标左键已松开却遗漏 pointerup（如在轨外释放）时立即重置，杜绝悬空误拖拽
      if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
        resetDragState(state.moved);
        return;
      }

      const dx = e.clientX - state.startClientX;
      if (!state.moved && Math.abs(dx) > 6) {
        state.moved = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // 忽略无指针捕获权限的场景
        }
      }

      if (!state.moved) return;

      if (isScrollable) {
        let nextX = state.startTrackX + dx;
        if (nextX > 0) {
          nextX = nextX * 0.25;
        } else if (nextX < minTranslateX) {
          nextX = minTranslateX + (nextX - minTranslateX) * 0.25;
        }
        setDragOffsetX(nextX);

        // 以按下时的起始章节为基准做线性步进映射，消除边缘夹紧导致的 7px 跨篇瞬移与首尾不可达
        const dragSpanPerStep = Math.max(
          48,
          Math.min(slotWidth, -minTranslateX / Math.max(1, count - 1))
        );
        const deltaSlots = Math.round(-dx / dragSpanPerStep);
        const nearestIdx = Math.max(0, Math.min(count - 1, state.startIdx + deltaSlots));
        const nearestEp = episodes[nearestIdx];
        if (nearestEp && nearestEp.slug !== state.lastScrubbedSlug) {
          state.lastScrubbedSlug = nearestEp.slug;
          onSelect(nearestEp.slug);
        }
      } else if (vp) {
        // 未溢出时，横向拖拽滑尺像调音推子一样直接划选篇章
        const rect = vp.getBoundingClientRect();
        const localX = Math.max(0, Math.min(rect.width - 1, e.clientX - rect.left));
        const idx = Math.max(0, Math.min(count - 1, Math.floor(localX / slotWidth)));
        const ep = episodes[idx];
        if (ep && ep.slug !== state.lastScrubbedSlug) {
          state.lastScrubbedSlug = ep.slug;
          onSelect(ep.slug);
        }
      }
    },
    [
      currentX,
      isScrollable,
      minTranslateX,
      count,
      episodes,
      slotWidth,
      onSelect,
      resetDragState,
    ]
  );

  const finishDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const state = dragStateRef.current;
      if (!state || state.pointerId !== e.pointerId) return;
      resetDragState(state.moved);
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // 忽略释放失败
      }
    },
    [resetDragState]
  );

  const handleTrackPointerLeave = useCallback(() => {
    setHoverTrackX(null);
  }, []);

  const maskGradient = useMemo(() => {
    if (!canFadeLeft && !canFadeRight) return undefined;
    if (canFadeLeft && canFadeRight) {
      return 'linear-gradient(90deg, transparent 0%, #000 7%, #000 93%, transparent 100%)';
    }
    if (canFadeLeft) {
      return 'linear-gradient(90deg, transparent 0%, #000 8%, #000 100%)';
    }
    return 'linear-gradient(90deg, #000 0%, #000 92%, transparent 100%)';
  }, [canFadeLeft, canFadeRight]);

  if (count === 0) return null;

  const activeNeedleX = (focusedIdx + 0.5) * slotWidth;

  return (
    <div
      aria-label="小世界精密光学游标"
      data-testid="aperture-dial-rail"
      data-dial-scrollable={isScrollable ? 'true' : 'false'}
      data-dial-offset={Math.round(currentX)}
      data-no-canvas-dblclick="true"
      className="relative w-full select-none"
    >
      <div className="flex items-center gap-2.5 sm:gap-4">
        {/* 精密圆形步进钮（左） */}
        <button
          type="button"
          onClick={() => onStep(-1)}
          aria-label="切换到上一篇小世界"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/16 bg-white/[0.04] text-[#F5F2EB]/70 backdrop-blur-sm transition-all hover:border-[#F5F2EB]/50 hover:bg-white/[0.1] hover:text-[#F5F2EB] active:scale-95 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/50"
        >
          <CaretLeft size={14} weight="bold" />
        </button>

        {/* 中央可滑动精密对焦环视窗 */}
        <div
          ref={viewportRef}
          onPointerDown={handleTrackPointerDown}
          onPointerMove={handleTrackPointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onPointerLeave={handleTrackPointerLeave}
          onScroll={(e) => {
            if (e.currentTarget.scrollLeft !== 0) {
              e.currentTarget.scrollLeft = 0;
            }
          }}
          className={`relative flex-1 overflow-hidden py-1 touch-pan-y ${
            isDragging ? 'cursor-grabbing' : isScrollable ? 'cursor-grab' : 'cursor-ew-resize'
          }`}
          style={
            maskGradient
              ? { WebkitMaskImage: maskGradient, maskImage: maskGradient }
              : undefined
          }
        >
          <motion.div
            animate={{ x: currentX }}
            transition={
              reduced || isDragging
                ? { duration: 0.01 }
                : { type: 'spring', stiffness: 280, damping: 32, mass: 0.78 }
            }
            style={{
              width: viewportWidth > 0 ? `${trackWidth}px` : '100%',
            }}
            className="relative pb-3"
          >
            {/* 绑定在滑动轨道上的毫米光学刻度带（随章节一起滑动 + Hover 游标波峰抬升） */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-[10px] flex items-end justify-between border-b border-white/16 pb-[1px]"
            >
              {tickIndices.map((tick) => {
                const isMajor = tick % SUB_TICKS_PER_SLOT === 0;
                const isHalf = tick % (SUB_TICKS_PER_SLOT / 2) === 0;
                const tickPos =
                  totalTicks > 1 ? (tick / (totalTicks - 1)) * trackWidth : 0;

                let boost = 0;
                if (hoverTrackX !== null && !reduced) {
                  const dist = Math.abs(tickPos - hoverTrackX);
                  if (dist < 76) {
                    boost = Math.cos((dist / 76) * (Math.PI / 2));
                  }
                }

                const baseH = isMajor ? 8 : isHalf ? 5.5 : 3.5;
                const heightPx = baseH + boost * (isMajor ? 5.5 : 5);
                const alpha = (isMajor ? 0.3 : 0.12) + boost * 0.44;

                return (
                  <span
                    key={tick}
                    className="w-[1px] shrink-0 transition-[height,background-color] duration-75"
                    style={{
                      height: `${heightPx.toFixed(1)}px`,
                      backgroundColor:
                        boost > 0.42
                          ? rgbStr(focusedPalette.primary, Math.min(0.95, alpha + 0.15))
                          : `rgba(245, 242, 235, ${alpha.toFixed(2)})`,
                    }}
                  />
                );
              })}
            </div>

            {/* 连续章节刻度按钮带 */}
            <div
              role="tablist"
              aria-label="小世界章节游标"
              className="relative z-10 flex pb-2"
            >
              {episodes.map((ep) => {
                const active = ep.slug === focusedSlug;
                const isSongPlayingHere = playingMusicSlug === ep.slug;
                const isNarrationPlayingHere = playingNarrationSlug === ep.slug;
                const pal = ep.coverPalette || DEFAULT_STUDY_PALETTE;
                const shortLabel = ep.themeSong?.title || ep.title;

                return (
                  <button
                    key={ep.slug}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-dial-playing-mode={
                      isSongPlayingHere
                        ? 'music'
                        : isNarrationPlayingHere
                          ? 'narration'
                          : undefined
                    }
                    aria-label={`切换到 ${formatPadNumber(ep.episodeNumber)} ${ep.title}`}
                    onClick={() => {
                      if (suppressNextClickRef.current) return;
                      onSelect(ep.slug);
                    }}
                    style={
                      viewportWidth > 0
                        ? { width: `${slotWidth}px`, flex: `0 0 ${slotWidth}px` }
                        : { flex: '1 1 0%' }
                    }
                    className="group relative flex flex-col items-center px-1.5 pt-1 pb-2 text-center focus:outline-none focus-visible:ring-1 focus-visible:ring-white/45"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {isSongPlayingHere && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: rgbStr(pal.primary, 0.96),
                            boxShadow: `0 0 10px ${rgbStr(pal.primary, 0.85)}`,
                          }}
                        />
                      )}
                      {!isSongPlayingHere && isNarrationPlayingHere && (
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full border border-[#F5F2EB]/85"
                          style={{
                            backgroundColor: rgbStr(pal.primary, 0.72),
                            boxShadow: `0 0 8px ${rgbStr(pal.primary, 0.75)}`,
                          }}
                        />
                      )}
                      <span
                        className={`font-num-tabular text-[11px] tracking-[0.18em] transition-all duration-200 sm:text-[11.5px] ${
                          active
                            ? 'scale-105 font-semibold text-[#F6F4EE]'
                            : 'text-[#F5F2EB]/44 group-hover:text-[#F5F2EB]/82'
                        }`}
                      >
                        {formatPadNumber(ep.episodeNumber)}
                      </span>
                    </span>

                    <span
                      className={`mt-1 hidden max-w-full truncate font-editorial text-[11.5px] tracking-[0.04em] transition-colors md:block ${
                        active
                          ? 'text-[#F6F4EE]/94'
                          : 'text-[#F5F2EB]/36 group-hover:text-[#F5F2EB]/72'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 弹簧准星游标针尖（沿连续轨道精准平移，不受滚动测量抖动干扰） */}
            {viewportWidth > 0 && (
              <motion.span
                aria-hidden="true"
                initial={false}
                animate={{ x: activeNeedleX }}
                transition={
                  reduced
                    ? { duration: 0.01 }
                    : { type: 'spring', stiffness: 360, damping: 30, mass: 0.7 }
                }
                className="pointer-events-none absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center"
              >
                <span
                  className="h-[11px] w-[1.5px] rounded-full"
                  style={{
                    backgroundColor: '#F6F4EE',
                    boxShadow: `0 0 10px ${rgbStr(focusedPalette.primary, 0.9)}`,
                  }}
                />
                <span
                  className="mt-[2px] h-[4px] w-[4px] rounded-full"
                  style={{
                    backgroundColor: rgbStr(focusedPalette.primary, 0.98),
                    boxShadow: `0 0 8px ${rgbStr(focusedPalette.primary, 0.9)}`,
                  }}
                />
              </motion.span>
            )}
          </motion.div>
        </div>

        {/* 精密圆形步进钮（右） */}
        <button
          type="button"
          onClick={() => onStep(1)}
          aria-label="切换到下一篇小世界"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/16 bg-white/[0.04] text-[#F5F2EB]/70 backdrop-blur-sm transition-all hover:border-[#F5F2EB]/50 hover:bg-white/[0.1] hover:text-[#F5F2EB] active:scale-95 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/50"
        >
          <CaretRight size={14} weight="bold" />
        </button>
      </div>

      <div className="mt-2.5 hidden items-center justify-between px-12 font-num-tabular text-[10px] tracking-[0.2em] text-[#F5F2EB]/30 sm:flex">
        <span>
          CHAPTER {formatPadNumber(focusedIdx + 1)} / {formatPadNumber(episodes.length)}
        </span>
        <span>{isScrollable ? 'DRAG DIAL · SCROLL · ← →' : 'DRAG · SCROLL · ← →'}</span>
      </div>
    </div>
  );
});
