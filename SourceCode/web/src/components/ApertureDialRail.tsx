import { CaretLeft, CaretRight, SpeakerSimpleHigh, SpeakerSimpleSlash } from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import type React from 'react';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_STUDY_PALETTE, type RgbTuple } from '../lib/coverPalette';
import { playDialDetentTick } from '../lib/dialDetentAudio';
import { formatChineseChapter, formatPadNumber } from '../lib/media';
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

/** 提纯刻度尺上的油画颜料微珠色相，使其与画作及 /worlds 光谱带遥相呼应 */
function boostDialPigment(rgb: RgbTuple): RgbTuple {
  const rn = rgb[0] / 255;
  const gn = rgb[1] / 255;
  const bn = rgb[2] / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return rgb;
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h /= 6;

  const nextS = Math.max(0.38, Math.min(0.84, s * 2.05));
  const nextL = Math.max(0.46, Math.min(0.68, l * 1.06));
  const hue2rgb = (p: number, q: number, tIn: number) => {
    let t = tIn;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = nextL < 0.5 ? nextL * (1 + nextS) : nextL + nextS - nextL * nextS;
  const p = 2 * nextL - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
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
  const [dragOffsetX, setDragOffsetX] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [detentSoundOn, setDetentSoundOn] = useState(false);
  const prevFocusedIdxRef = useRef<number | null>(null);
  const tickElsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const hoverTrackXRef = useRef<number | null>(null);
  const hoverRafRef = useRef<number>(0);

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

  // 当用户主动开启「机械棘轮微响」后，任一方式切换刻度（点击/拖拽/滚轮/方向键/步进钮）皆轻触机械落槽声
  useEffect(() => {
    const prevIdx = prevFocusedIdxRef.current;
    prevFocusedIdxRef.current = focusedIdx;
    if (!detentSoundOn || prevIdx === null || prevIdx === focusedIdx) return;
    playDialDetentTick(focusedIdx > prevIdx ? 1 : -1);
  }, [focusedIdx, detentSoundOn]);

  const handleToggleDetentSound = useCallback(() => {
    setDetentSoundOn((prev) => {
      const next = !prev;
      if (next) {
        playDialDetentTick(0);
      }
      return next;
    });
  }, []);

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

  const activePigment = useMemo(
    () => boostDialPigment(focusedPalette.primary),
    [focusedPalette.primary]
  );

  // 通过 rAF + DOM ref 直接更新刻度波峰 transform: scaleY 与背景色（悬停划过刻度尺 0 次 React 重渲染、0 次布局重排）
  const applyHoverWaveDom = useCallback(() => {
    hoverRafRef.current = 0;
    const hx = hoverTrackXRef.current;
    const total = totalTicks;
    const els = tickElsRef.current;
    for (let tick = 0; tick < total; tick += 1) {
      const el = els[tick];
      if (!el) continue;
      const isMajor = tick % SUB_TICKS_PER_SLOT === 0;
      const isHalf = tick % (SUB_TICKS_PER_SLOT / 2) === 0;
      const baseH = isMajor ? 7.5 : isHalf ? 5 : 3;
      let boost = 0;
      if (hx !== null && !reduced && total > 1) {
        const tickPos = (tick / (total - 1)) * trackWidth;
        const dist = Math.abs(tickPos - hx);
        if (dist < 76) {
          boost = Math.cos((dist / 76) * (Math.PI / 2));
        }
      }
      const scaleY = (baseH + boost * (isMajor ? 5.5 : 4.8)) / baseH;
      const alpha = (isMajor ? 0.34 : isHalf ? 0.18 : 0.1) + boost * 0.48;
      el.style.transform = boost > 0.001 ? `scaleY(${scaleY.toFixed(3)})` : '';
      el.style.backgroundColor =
        boost > 0.38
          ? rgbStr(activePigment, Math.min(0.95, alpha + 0.14))
          : isMajor
            ? `rgba(224, 198, 148, ${alpha.toFixed(2)})`
            : `rgba(242, 237, 226, ${alpha.toFixed(2)})`;
    }
  }, [totalTicks, trackWidth, reduced, activePigment]);

  const scheduleHoverWave = useCallback(() => {
    if (hoverRafRef.current !== 0) return;
    hoverRafRef.current = window.requestAnimationFrame(applyHoverWaveDom);
  }, [applyHoverWaveDom]);

  useEffect(() => {
    if (hoverTrackXRef.current !== null) {
      scheduleHoverWave();
    }
    return () => {
      if (hoverRafRef.current) {
        window.cancelAnimationFrame(hoverRafRef.current);
        hoverRafRef.current = 0;
      }
    };
  }, [scheduleHoverWave]);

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
        hoverTrackXRef.current = e.clientX - rect.left - currentX;
        scheduleHoverWave();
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
      scheduleHoverWave,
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
    hoverTrackXRef.current = null;
    scheduleHoverWave();
  }, [scheduleHoverWave]);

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
      <div className="flex items-center gap-2 sm:gap-3.5">
        {/* 画廊微光步进钮（左）：去硬灰框，融入暗房暖光 */}
        <button
          type="button"
          onClick={() => onStep(-1)}
          aria-label="切换到上一篇小世界"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-transparent text-[#F2EDE2]/52 transition-all duration-200 hover:border-[#D4AF6A]/48 hover:bg-[#D4AF6A]/[0.07] hover:text-[#F6F0E4] active:scale-95 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/60"
        >
          <CaretLeft size={14} weight="regular" />
        </button>

        {/* 中央可滑动精密对焦环视窗（画廊黄铜游标 × 油画微色点刻度尺） */}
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
            className="relative pb-3.5"
          >
            {/* 随当前篇章游标滑动的暗房暖色焦平面光晕 */}
            {viewportWidth > 0 && (
              <motion.span
                aria-hidden="true"
                initial={false}
                animate={{ x: activeNeedleX }}
                transition={
                  reduced
                    ? { duration: 0.01 }
                    : { type: 'spring', stiffness: 300, damping: 30, mass: 0.75 }
                }
                className="pointer-events-none absolute bottom-1 left-0 h-11 w-36 -translate-x-1/2 rounded-full blur-xl"
                style={{
                  background: `radial-gradient(ellipse at center, ${rgbStr(
                    activePigment,
                    0.26
                  )} 0%, rgba(212, 175, 106, 0.1) 52%, transparent 80%)`,
                }}
              />
            )}

            {/* 暖黄铜渐隐光学底轨（取代生硬白灰边框线） */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-[11px] h-[1px]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(242,237,226,0.03) 0%, rgba(212,175,106,0.26) 14%, rgba(242,237,226,0.18) 50%, rgba(212,175,106,0.26) 86%, rgba(242,237,226,0.03) 100%)',
              }}
            />

            {/* 绑定在滑动轨道上的暖黄铜毫米光学刻度带（Hover 纯 GPU scaleY 波峰抬升，零布局重排与零 React 重渲染） */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-[12px] flex items-end justify-between"
            >
              {tickIndices.map((tick) => {
                const isMajor = tick % SUB_TICKS_PER_SLOT === 0;
                const isHalf = tick % (SUB_TICKS_PER_SLOT / 2) === 0;
                const baseH = isMajor ? 7.5 : isHalf ? 5 : 3;
                const baseAlpha = isMajor ? 0.34 : isHalf ? 0.18 : 0.1;

                return (
                  <span
                    key={tick}
                    ref={(node) => {
                      tickElsRef.current[tick] = node;
                    }}
                    className="w-[1px] shrink-0 origin-bottom rounded-full transition-[transform,background-color] duration-75 will-change-transform"
                    style={{
                      height: `${baseH}px`,
                      backgroundColor: isMajor
                        ? `rgba(224, 198, 148, ${baseAlpha.toFixed(2)})`
                        : `rgba(242, 237, 226, ${baseAlpha.toFixed(2)})`,
                    }}
                  />
                );
              })}
            </div>

            {/* 连续章节刻度按钮带：每篇自带当集提纯油画颜料微珠 + 宣纸白纤雅思源宋体 */}
            <div
              role="tablist"
              aria-label="小世界章节游标"
              className="relative z-10 flex pb-2.5"
            >
              {episodes.map((ep) => {
                const active = ep.slug === focusedSlug;
                const isSongPlayingHere = playingMusicSlug === ep.slug;
                const isNarrationPlayingHere = playingNarrationSlug === ep.slug;
                const pal = ep.coverPalette || DEFAULT_STUDY_PALETTE;
                const beadRgb = boostDialPigment(pal.primary);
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
                    className="group relative flex flex-col items-center px-1.5 pt-0.5 pb-2 text-center focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/55"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {/* 油画颜料微珠（常态微透点明该篇色温，当前篇/播放篇柔和点亮） */}
                      <span
                        aria-hidden="true"
                        className={`rounded-full transition-all duration-300 ${
                          isSongPlayingHere
                            ? 'h-2 w-2 ring-2 ring-[#E7CB8C]/45'
                            : isNarrationPlayingHere
                              ? 'h-2 w-2 border border-[#F2EDE2]/85'
                              : active
                                ? 'h-1.5 w-1.5'
                                : 'h-1.5 w-1.5 opacity-48 group-hover:opacity-90'
                        }`}
                        style={{
                          backgroundColor: rgbStr(beadRgb, active || isSongPlayingHere || isNarrationPlayingHere ? 0.96 : 0.78),
                          boxShadow:
                            active || isSongPlayingHere || isNarrationPlayingHere
                              ? `0 0 10px ${rgbStr(beadRgb, 0.85)}`
                              : undefined,
                        }}
                      />
                      <span
                        className={`font-num-tabular text-[11px] tracking-[0.2em] transition-all duration-200 sm:text-[11.5px] ${
                          active
                            ? 'font-medium text-[#E9CFA0]'
                            : 'text-[#F2EDE2]/42 group-hover:text-[#F2EDE2]/80'
                        }`}
                      >
                        {formatPadNumber(ep.episodeNumber)}
                      </span>
                    </span>

                    <span
                      className={`mt-1 hidden max-w-full truncate font-editorial text-[11.5px] font-light tracking-[0.06em] transition-colors md:block ${
                        active
                          ? 'text-[#F3EEE3]/94'
                          : 'text-[#E8E2D4]/34 group-hover:text-[#E8E2D4]/72'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 收尖香槟金笔锋游标针（沿连续轨道弹簧平移，呼应手写与油画刮刀语言） */}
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
                <svg viewBox="0 0 10 15" className="h-[15px] w-[10px] overflow-visible">
                  <path
                    d="M 5 0.5 C 5.8 4.2, 6.2 7.2, 5.4 10.6 L 5 11.4 L 4.6 10.6 C 3.8 7.2, 4.2 4.2, 5 0.5 Z"
                    fill="#F3E2BA"
                    style={{
                      filter: `drop-shadow(0 0 6px ${rgbStr(activePigment, 0.9)})`,
                    }}
                  />
                  <rect
                    x="3.3"
                    y="11.6"
                    width="3.4"
                    height="3.4"
                    rx="0.6"
                    transform="rotate(45 5 13.3)"
                    fill={rgbStr(activePigment, 0.98)}
                  />
                </svg>
              </motion.span>
            )}
          </motion.div>
        </div>

        {/* 画廊微光步进钮（右） */}
        <button
          type="button"
          onClick={() => onStep(1)}
          aria-label="切换到下一篇小世界"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-transparent text-[#F2EDE2]/52 transition-all duration-200 hover:border-[#D4AF6A]/48 hover:bg-[#D4AF6A]/[0.07] hover:text-[#F6F0E4] active:scale-95 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/60"
        >
          <CaretRight size={14} weight="regular" />
        </button>
      </div>

      {/* 极静画册注脚底栏：去除生硬全大写工具感，收拢成柔和章回与轻触棘轮声 */}
      <div className="mt-2 flex items-center justify-between px-3 text-[10.5px] text-[#E8E2D4]/34 sm:px-11">
        <span className="hidden items-center gap-2 sm:inline-flex">
          <span className="font-num-tabular tracking-[0.18em] text-[#E7CB8C]/62">
            {formatPadNumber(focusedIdx + 1)} / {formatPadNumber(episodes.length)}
          </span>
          <span aria-hidden="true" className="text-white/20">
            ·
          </span>
          <span className="font-editorial font-light tracking-[0.12em] text-[#E8E2D4]/46">
            {focusedEpisode ? formatChineseChapter(focusedEpisode.episodeNumber) : ''}
          </span>
        </span>
        <div className="ml-auto flex items-center gap-3.5">
          <span className="hidden font-editorial font-light tracking-[0.1em] text-[#E8E2D4]/32 sm:inline">
            {isScrollable ? '拖拽对焦环 · 滚轮 · ← →' : '滑动刻度 · 滚轮 · ← →'}
          </span>
          <button
            type="button"
            onClick={handleToggleDetentSound}
            aria-pressed={detentSoundOn}
            aria-label={detentSoundOn ? '关闭刻度棘轮微响' : '开启刻度棘轮微响'}
            title={detentSoundOn ? '机械棘轮微响已开（点击静音）' : '机械棘轮微响（默认静音，点击开启）'}
            data-testid="dial-detent-toggle"
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] tracking-[0.08em] transition-colors ${
              detentSoundOn
                ? 'bg-[#D4AF6A]/14 text-[#E9CFA0]'
                : 'text-[#E8E2D4]/40 hover:bg-white/[0.04] hover:text-[#F2EDE2]/78'
            }`}
          >
            {detentSoundOn ? (
              <SpeakerSimpleHigh size={11} weight="fill" />
            ) : (
              <SpeakerSimpleSlash size={11} weight="regular" />
            )}
            <span>棘轮声</span>
          </button>
        </div>
      </div>
    </div>
  );
});
