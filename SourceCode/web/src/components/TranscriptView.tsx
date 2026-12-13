import { ArrowDown, Crosshair, MagnifyingGlass, X } from '@phosphor-icons/react';
import type React from 'react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { formatTime } from '../lib/media';
import type { ActiveTranscriptPosition, Paragraph, Sentence, TranscriptData } from '../types/podcast';

interface TranscriptViewProps {
  transcript: TranscriptData | null;
  loading: boolean;
  error: string | null;
  activePos: ActiveTranscriptPosition;
  isPlayingThisEpisode: boolean;
  lampOn?: boolean;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  onSeekSentence: (startTime: number) => void;
}

export const TranscriptView = memo(function TranscriptView({
  transcript,
  loading,
  error,
  activePos,
  isPlayingThisEpisode,
  lampOn = true,
  scrollContainerRef,
  onSeekSentence,
}: TranscriptViewProps) {
  const [autoFollow, setAutoFollow] = useState(true);
  const [userDetached, setUserDetached] = useState(false);
  const [query, setQuery] = useState('');

  const sentenceRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const programmaticScrollRef = useRef(false);
  const detachTimerRef = useRef<number | null>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const canRecenter = userDetached && isPlayingThisEpisode && Boolean(activePos.sentenceId);

  // 将所有内部合成块扁平化为连续自然流段落，不显示章节分割标题
  const continuousParagraphs = useMemo<Paragraph[]>(() => {
    if (!transcript) return [];
    return transcript.chapters.flatMap((ch) => ch.paragraphs);
  }, [transcript]);

  const matchIds = useMemo(() => {
    if (!normalizedQuery || continuousParagraphs.length === 0) return new Set<string>();
    const hits = new Set<string>();
    for (const p of continuousParagraphs) {
      for (const s of p.sentences) {
        if (s.text.toLowerCase().includes(normalizedQuery)) {
          hits.add(s.id);
        }
      }
    }
    return hits;
  }, [continuousParagraphs, normalizedQuery]);

  // 监听桌面内部滚动区与移动端窗口手动滚动，避免自动跟随打断主动翻阅
  useEffect(() => {
    const onManualScrollIntent = () => {
      if (programmaticScrollRef.current) return;
      if (isPlayingThisEpisode && autoFollow) {
        setUserDetached(true);
      }
    };

    const container = scrollContainerRef?.current;
    container?.addEventListener('wheel', onManualScrollIntent, { passive: true });
    container?.addEventListener('touchmove', onManualScrollIntent, { passive: true });
    window.addEventListener('wheel', onManualScrollIntent, { passive: true });
    window.addEventListener('touchmove', onManualScrollIntent, { passive: true });
    return () => {
      container?.removeEventListener('wheel', onManualScrollIntent);
      container?.removeEventListener('touchmove', onManualScrollIntent);
      window.removeEventListener('wheel', onManualScrollIntent);
      window.removeEventListener('touchmove', onManualScrollIntent);
    };
  }, [isPlayingThisEpisode, autoFollow, scrollContainerRef]);

  const scrollToSentence = (sentenceId: string, smooth = true) => {
    const el = sentenceRefs.current[sentenceId];
    if (!el) return;
    programmaticScrollRef.current = true;
    el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
    if (detachTimerRef.current) window.clearTimeout(detachTimerRef.current);
    detachTimerRef.current = window.setTimeout(() => {
      programmaticScrollRef.current = false;
    }, 550);
  };

  useEffect(() => {
    if (!autoFollow || userDetached || !isPlayingThisEpisode || !activePos.sentenceId) return;
    scrollToSentence(activePos.sentenceId, true);
  }, [activePos.sentenceId, autoFollow, userDetached, isPlayingThisEpisode]);

  const handleRecenter = () => {
    setUserDetached(false);
    setAutoFollow(true);
    if (activePos.sentenceId) {
      scrollToSentence(activePos.sentenceId, true);
    }
  };

  const renderSentenceText = (sent: Sentence, isActiveSentence: boolean) => {
    if (isActiveSentence && sent.words && sent.words.length > 0 && activePos.wordIndex >= 0) {
      const joinedWords = sent.words.map((token) => token.w).join('');
      if (joinedWords === sent.text) {
        return sent.words.map((token, idx) => {
          const passed = idx <= activePos.wordIndex;
          return (
            <span
              key={`${sent.id}-w-${idx}`}
              className={
                passed
                  ? 'text-white transition-colors duration-75'
                  : 'text-[#8E95A4] transition-colors duration-75'
              }
            >
              {token.w}
            </span>
          );
        });
      }

      // Hard fallback: never render corrupted/hallucinated ASR tokens instead of canonical script text
      const chars = Array.from(sent.text);
      const ratio = Math.min(1, Math.max(0, (activePos.wordIndex + 1) / sent.words.length));
      const splitIdx = Math.round(chars.length * ratio);
      return (
        <>
          <span className="text-white transition-colors duration-75">
            {chars.slice(0, splitIdx).join('')}
          </span>
          <span className="text-[#8E95A4] transition-colors duration-75">
            {chars.slice(splitIdx).join('')}
          </span>
        </>
      );
    }
    return sent.text;
  };

  if (loading) {
    return (
      <div key="transcript-loading" className="relative flex min-h-[480px] flex-1 flex-col">
        <div className="flex h-[57px] shrink-0 items-center justify-between border-b border-[#FFF8EE]/[0.07] py-3">
          <div className="h-8 w-48 animate-pulse rounded-full bg-white/[0.05]" />
          <div className="h-7 w-20 animate-pulse rounded-full bg-white/[0.05]" />
        </div>
        <div className="flex-1 space-y-4 pt-5 pb-10">
          <div className="h-4 w-32 animate-pulse rounded bg-white/10" />
          <div className="h-4 w-full animate-pulse rounded bg-white/[0.06]" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-white/[0.06]" />
          <div className="h-4 w-4/5 animate-pulse rounded bg-white/[0.06]" />
        </div>
      </div>
    );
  }

  if (error || !transcript) {
    return (
      <div key="transcript-error" className="min-h-[240px] py-8 text-sm text-[#9AA3B5]">
        {error || '暂未找到对齐文字稿。'}
      </div>
    );
  }

  return (
    <div key="transcript-ready" className="relative flex min-h-0 flex-1 flex-col">
      {/* 极轻通透工具行：盲听态下柔和淡暗，悬停或输入时复明 */}
      <div
        className={`sticky top-16 z-20 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#FFF8EE]/[0.07] py-3 backdrop-blur-sm transition-opacity duration-500 lg:static lg:backdrop-blur-none ${
          lampOn ? 'opacity-100' : 'opacity-15 hover:opacity-95 focus-within:opacity-95'
        }`}
      >
        <div className="relative flex min-w-[190px] flex-1 items-center sm:max-w-xs">
          <MagnifyingGlass size={14} className="pointer-events-none absolute left-3 text-[#7B818E]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="在文稿中检索关键词"
            aria-label="在文稿中检索关键词"
            className="h-8 w-full rounded-full border border-white/[0.08] bg-white/[0.04] pl-8 pr-8 text-xs text-[#F5F6F8] placeholder:text-[#7B818E] transition-colors focus:border-white/30 focus:bg-white/[0.06] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 text-[#7B818E] hover:text-white"
              aria-label="清空检索"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs">
          {normalizedQuery && (
            <span className="font-mono-tabular text-[#C9CDD6]">
              匹配 {matchIds.size} 句
            </span>
          )}

          {canRecenter && (
            <button
              type="button"
              onClick={handleRecenter}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/[0.1] px-3 py-1 text-xs font-medium text-white lg:hidden"
            >
              <Crosshair size={13} weight="bold" />
              <span>回到当前句</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !autoFollow;
              setAutoFollow(next);
              if (next) setUserDetached(false);
            }}
            className={`items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${canRecenter ? 'hidden lg:inline-flex' : 'inline-flex'} ${
              autoFollow
                ? 'border-white/30 bg-white/[0.1] text-white'
                : 'border-white/10 bg-transparent text-[#7B818E] hover:border-white/20 hover:text-[#C9CDD6]'
            }`}
          >
            <Crosshair size={13} weight="bold" />
            <span>自动跟随</span>
          </button>
        </div>
      </div>

      {/* 通透连续文稿流阅读区：盲听态下非活跃句隐入暗夜，当前句微光浮现 */}
      <div
        ref={scrollContainerRef}
        className="relative flex-1 overflow-y-auto pt-5 pb-10 pr-1 studio-scroll"
      >
        <div
          className={`max-w-[66ch] font-editorial text-[17px] leading-[2.08] tracking-normal transition-colors duration-500 sm:text-[17.5px] ${
            lampOn ? 'text-[#CCCAC6]' : 'text-white/[0.15]'
          }`}
        >
          {continuousParagraphs.map((para) => (
            <p
              key={para.id}
              className={`indent-[2em] ${para.continuesPrevious ? 'mt-1' : '[&:not(:first-child)]:mt-6'}`}
            >
              {para.sentences.map((sent) => {
                const isActive = activePos.sentenceId === sent.id;
                const isMatch = matchIds.has(sent.id);

                return (
                  <span
                    key={sent.id}
                    ref={(node) => {
                      sentenceRefs.current[sent.id] = node;
                    }}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setUserDetached(false);
                      onSeekSentence(sent.start);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setUserDetached(false);
                        onSeekSentence(sent.start);
                      }
                    }}
                    title={`点击跳播至 ${formatTime(sent.start)}`}
                    className={`inline cursor-pointer rounded-sm py-0.5 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-white/40 ${
                      isActive
                        ? lampOn
                          ? 'bg-white/[0.07] text-white'
                          : 'bg-white/[0.045] text-white/95'
                        : isMatch
                          ? 'bg-white/20 text-white'
                          : lampOn
                            ? 'hover:bg-white/[0.05] hover:text-[#F5F6F8]'
                            : 'hover:bg-white/[0.04] hover:text-white/75'
                    }`}
                  >
                    {renderSentenceText(sent, isActive)}
                  </span>
                );
              })}
            </p>
          ))}
        </div>

        {canRecenter && (
          <div className="pointer-events-none sticky bottom-4 mt-4 hidden justify-center lg:flex">
            <button
              type="button"
              onClick={handleRecenter}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[#F5F3EF] px-4 py-2 text-xs font-semibold text-[#111010] shadow-xl transition-transform hover:bg-white active:scale-[0.98]"
            >
              <ArrowDown size={14} weight="bold" />
              <span>回到当前句</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
