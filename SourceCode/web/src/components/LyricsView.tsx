import { MusicNotes } from '@phosphor-icons/react';
import type React from 'react';
import { memo, useEffect, useMemo, useRef } from 'react';
import { usePlayerTimeSelector } from '../context/PlayerContext';
import type { RgbTuple } from '../lib/coverPalette';
import { resolveLyricTimingState } from '../lib/media';
import type { ThemeSongInfo } from '../types/podcast';
import { BrushStrokeBar } from './BrushStrokeAccent';

interface LyricsViewProps {
  title?: string;
  lyrics?: string;
  lyricTimings?: ThemeSongInfo['lyricTimings'];
  loading?: boolean;
  isMusicActive: boolean;
  following: boolean;
  hasAudio: boolean;
  accentRgb?: RgbTuple;
  variant?: 'compact' | 'stage';
  onFollowingChange: (following: boolean) => void;
  onSeekLyric?: (startSec: number) => void;
  className?: string;
}

interface LyricSection {
  id: string;
  tag?: string;
  lines: { index: number; text: string }[];
}

function readLyricScroll(viewport: HTMLDivElement) {
  return {
    lyricTop: viewport.scrollTop,
    lyricHeight: viewport.clientHeight,
    lyricContentHeight: viewport.scrollHeight,
  };
}

function getOffsetTopWithin(el: HTMLElement, ancestor: HTMLElement): number {
  let top = 0;
  let cur: HTMLElement | null = el;
  while (cur && cur !== ancestor) {
    top += cur.offsetTop;
    cur = cur.offsetParent as HTMLElement | null;
  }
  return cur === ancestor ? top : el.offsetTop;
}

function parseLyricSections(rawLyrics: string): LyricSection[] {
  const normalized = rawLyrics.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const sections: LyricSection[] = [];
  let current: LyricSection = { id: 'sec-0', lines: [] };
  let idx = 0;
  let lineIndex = 0;

  const pushCurrent = () => {
    if (current.tag || current.lines.length > 0) {
      sections.push(current);
    }
  };

  for (const rawLine of normalized.split('\n')) {
    const line = rawLine.trim();
    const tagMatch = line.match(/^\[([^\]]+)\]$/);
    if (tagMatch) {
      pushCurrent();
      idx += 1;
      current = { id: `sec-${idx}`, tag: tagMatch[1].trim(), lines: [] };
      continue;
    }

    if (!line) {
      if (!current.tag && current.lines.length > 0) {
        pushCurrent();
        idx += 1;
        current = { id: `sec-${idx}`, lines: [] };
      }
      continue;
    }

    current.lines.push({ index: lineIndex++, text: line });
  }

  pushCurrent();
  return sections;
}

export const LyricsView = memo(function LyricsView({
  title,
  lyrics,
  lyricTimings,
  loading = false,
  isMusicActive,
  following,
  hasAudio,
  accentRgb,
  variant = 'stage',
  onFollowingChange,
  onSeekLyric,
  className = '',
}: LyricsViewProps) {
  const sections = useMemo(() => parseLyricSections(lyrics ?? ''), [lyrics]);
  const totalLines = useMemo(
    () => sections.reduce((count, section) => count + section.lines.length, 0),
    [sections]
  );
  const hasTimeline =
    hasAudio && Boolean(lyricTimings?.length) && lyricTimings?.length === totalLines;
  const lyricStateKey = usePlayerTimeSelector((t) => {
    if (!hasTimeline || !isMusicActive || !lyricTimings) return '-1:0';
    const state = resolveLyricTimingState(lyricTimings, t);
    if (!state) return '-1:0';
    const idx = state.lineIndex;
    const before = state.phase === 'intro' ? 1 : 0;
    return `${idx}:${before}`;
  });
  const [activeLineStr, beforeStr] = lyricStateKey.split(':');
  const activeLine = Number(activeLineStr);
  const isBeforeFirstLine = beforeStr === '1';

  const scrollRef = useRef<HTMLDivElement>(null);
  const followedPosition = useRef<ReturnType<typeof readLyricScroll> | null>(null);
  const programmaticScrollRef = useRef<{
    active: boolean;
    targetTop: number;
    settleTimer: number | null;
    fallbackTimer: number | null;
  }>({ active: false, targetTop: 0, settleTimer: null, fallbackTimer: null });

  const clearProgrammaticScroll = () => {
    const state = programmaticScrollRef.current;
    if (state.settleTimer !== null) {
      window.clearTimeout(state.settleTimer);
      state.settleTimer = null;
    }
    if (state.fallbackTimer !== null) {
      window.clearTimeout(state.fallbackTimer);
      state.fallbackTimer = null;
    }
    state.active = false;
  };

  useEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport || !hasTimeline || !following || !isMusicActive) return;
    followedPosition.current = readLyricScroll(viewport);

    const detachFromUserIntent = () => {
      if (viewport.clientHeight === 0 || viewport.scrollHeight <= viewport.clientHeight) return;
      clearProgrammaticScroll();
      followedPosition.current = readLyricScroll(viewport);
      onFollowingChange(false);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (viewport.clientHeight === 0) return;
      if (e.target === viewport && e.offsetX > viewport.clientWidth) {
        clearProgrammaticScroll();
        followedPosition.current = readLyricScroll(viewport);
      }
    };

    const handleScrollEnd = () => {
      const state = programmaticScrollRef.current;
      if (!state.active) return;
      // Ignore a stale scrollend emitted by a previously superseded smooth scroll
      if (Math.abs(viewport.scrollTop - state.targetTop) > 2) return;
      clearProgrammaticScroll();
      followedPosition.current = readLyricScroll(viewport);
    };

    const handleScroll = () => {
      if (viewport.clientHeight === 0) return;
      const previous = followedPosition.current;
      const next = readLyricScroll(viewport);
      followedPosition.current = next;

      if (programmaticScrollRef.current.active) {
        if (programmaticScrollRef.current.settleTimer !== null) {
          window.clearTimeout(programmaticScrollRef.current.settleTimer);
        }
        programmaticScrollRef.current.settleTimer = window.setTimeout(() => {
          clearProgrammaticScroll();
          if (scrollRef.current) {
            followedPosition.current = readLyricScroll(scrollRef.current);
          }
        }, 220);
        return;
      }

      const layoutChanged =
        previous &&
        (previous.lyricHeight !== next.lyricHeight ||
          previous.lyricContentHeight !== next.lyricContentHeight);
      if (previous && !layoutChanged && Math.abs(previous.lyricTop - next.lyricTop) > 1) {
        onFollowingChange(false);
      }
    };

    viewport.addEventListener('wheel', detachFromUserIntent, { passive: true });
    viewport.addEventListener('touchmove', detachFromUserIntent, { passive: true });
    viewport.addEventListener('pointerdown', handlePointerDown, { passive: true });
    viewport.addEventListener('scrollend', handleScrollEnd, { passive: true });
    viewport.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      clearProgrammaticScroll();
      viewport.removeEventListener('wheel', detachFromUserIntent);
      viewport.removeEventListener('touchmove', detachFromUserIntent);
      viewport.removeEventListener('pointerdown', handlePointerDown);
      viewport.removeEventListener('scrollend', handleScrollEnd);
      viewport.removeEventListener('scroll', handleScroll);
    };
  }, [hasTimeline, following, isMusicActive, onFollowingChange]);

  useEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport || !hasTimeline || !following || !isMusicActive || viewport.clientHeight === 0) {
      return;
    }

    let targetTop: number | null = null;
    if (activeLine >= 0) {
      const activeEl = viewport.querySelector('[aria-current="true"]') as HTMLElement | null;
      if (!activeEl) return;
      const maxScrollTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
      const rawTop =
        getOffsetTopWithin(activeEl, viewport) -
        viewport.clientHeight / 2 +
        activeEl.offsetHeight / 2;
      targetTop = Math.max(0, Math.min(maxScrollTop, rawTop));
    } else if (isBeforeFirstLine) {
      targetTop = 0;
    }

    if (targetTop === null) return;
    if (Math.abs(viewport.scrollTop - targetTop) <= 1) {
      followedPosition.current = readLyricScroll(viewport);
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

    clearProgrammaticScroll();
    programmaticScrollRef.current.active = true;
    programmaticScrollRef.current.targetTop = targetTop;
    programmaticScrollRef.current.fallbackTimer = window.setTimeout(
      () => {
        clearProgrammaticScroll();
        if (scrollRef.current) {
          followedPosition.current = readLyricScroll(scrollRef.current);
        }
      },
      behavior === 'smooth' ? 1400 : 120
    );

    viewport.scrollTo({ top: targetTop, behavior });
    followedPosition.current = readLyricScroll(viewport);
  }, [activeLine, isBeforeFirstLine, hasTimeline, following, isMusicActive]);

  if (sections.length === 0) {
    if (loading) {
      return (
        <div className={`flex flex-col items-center justify-center gap-3 py-8 text-center ${className}`}>
          <div className="h-4 w-4 animate-pulse rounded-full bg-[#D4AF6A]/45" />
          <p className="text-xs tracking-[0.12em] text-[#F5F2EB]/52">正在展开歌词...</p>
        </div>
      );
    }
    return (
      <div className={`flex flex-col items-center justify-center gap-3 py-8 text-center ${className}`}>
        <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/14 bg-white/[0.04] text-[#F5F2EB]/45">
          <MusicNotes size={16} />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#F5F2EB]/60">这一篇暂时没有配套原声曲</p>
          {title && <p className="text-[11px] text-[#F5F2EB]/40">{title}</p>}
        </div>
      </div>
    );
  }

  const isStage = variant === 'stage';

  return (
    <div
      ref={scrollRef}
      role="region"
      aria-label="歌词正文"
      style={
        accentRgb
          ? ({ '--brush-accent-rgb': `${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}` } as React.CSSProperties)
          : undefined
      }
      className={`gallery-scroll relative overflow-y-auto pr-2 ${className}`}
    >
      {!hasAudio && (
        <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 text-[11px] text-[#F5F2EB]/60">
          <MusicNotes size={12} />
          <span>这一篇暂时没有配套原声曲音频</span>
        </div>
      )}

      <div className={isStage ? 'space-y-8 pt-2 pb-16' : 'space-y-5 pb-6'}>
        {sections.map((section) => (
          <div key={section.id} className={isStage ? 'space-y-2' : 'space-y-1.5'}>
            {section.tag && (
              <div
                className={`font-num-tabular uppercase text-[#D4AF6A]/46 ${
                  isStage
                    ? 'pl-4 text-[9.5px] font-normal tracking-[0.28em]'
                    : 'text-[9.5px] font-normal tracking-[0.24em]'
                }`}
              >
                {section.tag}
              </div>
            )}
            <div
              className={`font-editorial font-light ${
                isStage
                  ? 'space-y-1.5 text-[16.5px] leading-[2.15] tracking-[0.035em] sm:text-[18px]'
                  : 'space-y-1 text-[14.5px] leading-[1.96] tracking-[0.03em]'
              }`}
            >
              {section.lines.map(({ index, text }) => {
                const isCurrent = index === activeLine;
                const startSec = hasTimeline ? lyricTimings?.[index]?.[0] : undefined;
                const clickable = typeof startSec === 'number' && Boolean(onSeekLyric);
                const hasActiveDepth = isMusicActive && activeLine >= 0;
                const dist = hasActiveDepth ? Math.abs(index - activeLine) : -1;
                const depthToneClass = isCurrent
                  ? 'lyrics-brush-active font-normal text-[#FAF6EC]'
                  : hasActiveDepth
                    ? dist === 1
                      ? 'text-[#EFE9DC]/72'
                      : dist === 2
                        ? 'text-[#E8E2D4]/46'
                        : 'text-[#E4DDD0]/26'
                    : isStage
                      ? 'text-[#EAE4D7]/58'
                      : 'text-[#EAE4D7]/62';

                return (
                  <p
                    key={index}
                    aria-current={isCurrent ? 'true' : undefined}
                    onClick={
                      clickable
                        ? () => {
                            onFollowingChange(true);
                            onSeekLyric?.(startSec);
                          }
                        : undefined
                    }
                    className={`relative rounded-[6px] transition-[color,background-color,opacity] duration-300 ${
                      isStage ? 'pl-4 pr-3.5 py-1.5' : 'pl-3 pr-2.5 py-0.5'
                    } ${depthToneClass} ${
                      clickable ? 'cursor-pointer hover:bg-white/[0.045] hover:text-[#F6F1E6]' : ''
                    }`}
                  >
                    {isCurrent && (
                      <BrushStrokeBar
                        color={accentRgb || [212, 175, 106]}
                        secondaryColor={[245, 224, 178]}
                        className="absolute top-1 bottom-1 left-0.5 h-[calc(100%-0.5rem)] w-[5px]"
                      />
                    )}
                    {text}
                  </p>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});
