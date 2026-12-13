import { MusicNotes, Waveform } from '@phosphor-icons/react';
import { memo, useEffect, useMemo, useRef } from 'react';
import type { ThemeSongInfo } from '../types/podcast';

interface LyricsViewProps {
  title?: string;
  lyrics?: string;
  lyricTimings?: ThemeSongInfo['lyricTimings'];
  currentTime: number;
  following: boolean;
  hasAudio: boolean;
  lampOn?: boolean;
  onFollowingChange: (following: boolean) => void;
  onBackToNarration: () => void;
}

interface LyricSection {
  id: string;
  tag?: string;
  lines: { index: number; text: string }[];
}

function readLyricScroll(viewport: HTMLDivElement) {
  return {
    pageTop: window.scrollY,
    pageHeight: document.documentElement.scrollHeight,
    viewportHeight: window.innerHeight,
    lyricTop: viewport.scrollTop,
    lyricHeight: viewport.clientHeight,
    lyricContentHeight: viewport.scrollHeight,
  };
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
  currentTime,
  following,
  hasAudio,
  lampOn = true,
  onFollowingChange,
  onBackToNarration,
}: LyricsViewProps) {
  const sections = useMemo(() => parseLyricSections(lyrics ?? ''), [lyrics]);
  const hasTimeline = hasAudio && Boolean(lyricTimings?.length) &&
    lyricTimings?.length === sections.reduce((count, section) => count + section.lines.length, 0);
  const activeLine = hasTimeline
    ? lyricTimings?.findIndex(([start, end]) => currentTime >= start && currentTime < end) ?? -1
    : -1;
  const scrollRef = useRef<HTMLDivElement>(null);
  const followedPosition = useRef<ReturnType<typeof readLyricScroll> | null>(null);

  useEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport || !hasTimeline || !following) return;
    followedPosition.current = readLyricScroll(viewport);
    const handleScroll = () => {
      const previous = followedPosition.current;
      const next = readLyricScroll(viewport);
      followedPosition.current = next;
      // A buffering message can resize the player and clamp the browser's scroll offset.
      const layoutChanged = previous && (
        previous.pageHeight !== next.pageHeight ||
        previous.viewportHeight !== next.viewportHeight ||
        previous.lyricHeight !== next.lyricHeight ||
        previous.lyricContentHeight !== next.lyricContentHeight
      );
      if (previous && !layoutChanged &&
          (previous.pageTop !== next.pageTop || previous.lyricTop !== next.lyricTop)) {
        onFollowingChange(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    viewport.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      viewport.removeEventListener('scroll', handleScroll);
    };
  }, [hasTimeline, following, onFollowingChange]);

  useEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport || !following || activeLine < 0) return;
    // Save the resulting offset before the scroll event arrives so wheel, touch and
    // scrollbar movement can detach without treating an automatic scroll as manual.
    viewport.querySelector('[aria-current="true"]')?.scrollIntoView({
      behavior: 'instant',
      block: 'center',
      inline: 'nearest',
    });
    followedPosition.current = readLyricScroll(viewport);
  }, [activeLine, following]);

  if (sections.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[#9AA3B5]">
          <MusicNotes size={20} />
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#DCE3EE]">这个节目暂没有音乐表达</p>
          {title && <p className="text-xs text-[#7B818E]">{title}</p>}
        </div>
        <button
          type="button"
          onClick={onBackToNarration}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-1.5 text-xs font-medium text-[#F5F6F8] transition-colors hover:border-white/35 hover:bg-white/[0.1]"
        >
          <Waveform size={14} weight="bold" />
          <span>切回朗读</span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        role="region"
        aria-label="歌词正文"
        className="relative flex-1 overflow-y-auto pt-5 pb-10 pr-1 studio-scroll"
      >
        {!hasAudio && (
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-1.5 text-xs text-[#9AA3B5]">
            <MusicNotes size={13} />
            <span>这个节目暂没有音乐表达</span>
          </div>
        )}

        <div
          className={`max-w-[66ch] space-y-7 transition-opacity duration-500 ${
            lampOn ? 'opacity-100' : 'opacity-45 hover:opacity-95'
          }`}
        >
          {sections.map((section) => (
            <div key={section.id} className="space-y-2">
              {section.tag && (
                <div className="font-mono-tabular text-[10.5px] uppercase tracking-[0.22em] text-[#6B7280]">
                  {section.tag}
                </div>
              )}
              <div className="space-y-1.5 font-editorial text-[17px] leading-[2.08] tracking-[0.035em] text-[#C9CDD6] sm:text-[17.5px]">
                {section.lines.map(({ index, text }) => (
                  <p
                    key={index}
                    aria-current={index === activeLine ? 'true' : undefined}
                    className={hasTimeline
                      ? `rounded-sm border-l-2 px-2 transition-colors duration-200 ${
                          index === activeLine
                            ? 'border-white/70 bg-white/[0.08] text-[#F5F3EF]'
                            : 'border-transparent'
                        }`
                      : undefined}
                  >
                    {text}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
