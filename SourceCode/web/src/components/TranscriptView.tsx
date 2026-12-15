import { ArrowDown, Crosshair, MagnifyingGlass, X } from '@phosphor-icons/react';
import type React from 'react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePlayerTimeSelector } from '../context/PlayerContext';
import { findActivePosition, formatTime } from '../lib/media';
import type { Paragraph, Sentence, TranscriptData } from '../types/podcast';

interface TranscriptViewProps {
  transcript: TranscriptData | null;
  loading: boolean;
  error: string | null;
  isNarrationActive: boolean;
  isPlayingNarration: boolean;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  onSeekSentence: (startTime: number) => void;
  onDoubleClickQuote?: (sentenceText: string) => void;
}

interface TranscriptSentenceItemProps {
  sentence: Sentence;
  isActive: boolean;
  activeWordIndex: number;
  isMatch: boolean;
  isFlashed: boolean;
  registerRef: (id: string, node: HTMLSpanElement | null) => void;
  onSentenceClick: (sent: Sentence) => void;
  onSentenceEnterKey: (sent: Sentence) => void;
}

const TranscriptSentenceItem = memo(function TranscriptSentenceItem({
  sentence,
  isActive,
  activeWordIndex,
  isMatch,
  isFlashed,
  registerRef,
  onSentenceClick,
  onSentenceEnterKey,
}: TranscriptSentenceItemProps) {
  const renderContent = () => {
    if (isActive && sentence.words && sentence.words.length > 0 && activeWordIndex >= 0) {
      const joinedWords = sentence.words.map((token) => token.w).join('');
      if (joinedWords === sentence.text) {
        return sentence.words.map((token, idx) => {
          const passed = idx <= activeWordIndex;
          return (
            <span
              key={`${sentence.id}-w-${idx}`}
              className={
                passed
                  ? 'text-[#F8F6F0] transition-colors duration-75'
                  : 'text-[#F5F2EB]/45 transition-colors duration-75'
              }
            >
              {token.w}
            </span>
          );
        });
      }

      const chars = Array.from(sentence.text);
      const ratio = Math.min(1, Math.max(0, (activeWordIndex + 1) / sentence.words.length));
      const splitIdx = Math.round(chars.length * ratio);
      return (
        <>
          <span className="text-[#F8F6F0] transition-colors duration-75">
            {chars.slice(0, splitIdx).join('')}
          </span>
          <span className="text-[#F5F2EB]/45 transition-colors duration-75">
            {chars.slice(splitIdx).join('')}
          </span>
        </>
      );
    }
    return sentence.text;
  };

  return (
    <span
      ref={(node) => registerRef(sentence.id, node)}
      role="button"
      tabIndex={0}
      onClick={() => onSentenceClick(sentence)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSentenceEnterKey(sentence);
        }
      }}
      title={`单击由 Being 朗读此句（${formatTime(sentence.start)}） · 双击抄录金句`}
      className={`inline cursor-pointer rounded-[3px] py-0.5 transition-colors duration-200 focus:outline-none focus:ring-1 focus:ring-[#D4AF6A]/60 ${
        isFlashed
          ? 'quote-flash-gold text-[#F8F6F0]'
          : isActive
            ? 'bg-white/[0.11] text-[#F8F6F0]'
            : isMatch
              ? 'bg-[#D4AF6A]/20 text-[#F8F6F0] underline decoration-[#D4AF6A]/70 underline-offset-4'
              : 'hover:bg-white/[0.05] hover:text-[#F5F2EB]'
      }`}
    >
      {renderContent()}
    </span>
  );
});

export const TranscriptView = memo(function TranscriptView({
  transcript,
  loading,
  error,
  isNarrationActive,
  isPlayingNarration,
  scrollContainerRef,
  onSeekSentence,
  onDoubleClickQuote,
}: TranscriptViewProps) {
  const [autoFollow, setAutoFollow] = useState(true);
  const [userDetached, setUserDetached] = useState(false);
  const [query, setQuery] = useState('');
  const [flashedSentenceId, setFlashedSentenceId] = useState<string | null>(null);

  const sentenceRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const programmaticScrollRef = useRef(false);
  const detachTimerRef = useRef<number | null>(null);
  const clickSeekTimerRef = useRef<number | null>(null);
  const clickSeekSentIdRef = useRef<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (detachTimerRef.current) window.clearTimeout(detachTimerRef.current);
      if (clickSeekTimerRef.current) window.clearTimeout(clickSeekTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const activePosKey = usePlayerTimeSelector((t) => {
    if (!isNarrationActive || !transcript) return '';
    const pos = findActivePosition(transcript, t);
    if (!pos.sentenceId) return '';
    return `${pos.sentenceId}|${pos.wordIndex}`;
  });

  const sepIdx = activePosKey.indexOf('|');
  const activeSentenceId = sepIdx > 0 ? activePosKey.slice(0, sepIdx) : null;
  const activeWordIndex = sepIdx > 0 ? Number(activePosKey.slice(sepIdx + 1)) : -1;

  const registerSentenceRef = useCallback((id: string, node: HTMLSpanElement | null) => {
    sentenceRefs.current[id] = node;
  }, []);

  const handleSentenceEnterKey = useCallback(
    (sent: Sentence) => {
      setUserDetached(false);
      onSeekSentence(sent.start);
    },
    [onSeekSentence]
  );

  const handleSentenceClick = useCallback(
    (sent: Sentence) => {
      if (!onDoubleClickQuote) {
        setUserDetached(false);
        onSeekSentence(sent.start);
        return;
      }

      if (clickSeekTimerRef.current && clickSeekSentIdRef.current === sent.id) {
        window.clearTimeout(clickSeekTimerRef.current);
        clickSeekTimerRef.current = null;
        clickSeekSentIdRef.current = null;
        setFlashedSentenceId(sent.id);
        if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = window.setTimeout(() => {
          setFlashedSentenceId((prev) => (prev === sent.id ? null : prev));
        }, 1200);
        onDoubleClickQuote(sent.text);
        return;
      }

      if (clickSeekTimerRef.current) {
        window.clearTimeout(clickSeekTimerRef.current);
      }
      clickSeekSentIdRef.current = sent.id;
      clickSeekTimerRef.current = window.setTimeout(() => {
        clickSeekTimerRef.current = null;
        clickSeekSentIdRef.current = null;
        setUserDetached(false);
        onSeekSentence(sent.start);
      }, 260);
    },
    [onDoubleClickQuote, onSeekSentence]
  );

  const normalizedQuery = query.trim().toLowerCase();
  const canRecenter = userDetached && isPlayingNarration && Boolean(activeSentenceId);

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

  useEffect(() => {
    const onManualScrollIntent = () => {
      if (programmaticScrollRef.current) return;
      if (isPlayingNarration && autoFollow) {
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
  }, [isPlayingNarration, autoFollow, scrollContainerRef]);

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
    if (!autoFollow || userDetached || !isPlayingNarration || !activeSentenceId) return;
    scrollToSentence(activeSentenceId, true);
  }, [activeSentenceId, autoFollow, userDetached, isPlayingNarration]);

  const handleRecenter = () => {
    setUserDetached(false);
    setAutoFollow(true);
    if (activeSentenceId) {
      scrollToSentence(activeSentenceId, true);
    }
  };

  if (loading) {
    return (
      <div key="transcript-loading" className="min-h-[360px] space-y-5 pt-2">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="h-7 w-44 animate-pulse rounded-full bg-white/[0.06]" />
          <div className="h-7 w-20 animate-pulse rounded-full bg-white/[0.06]" />
        </div>
        <div className="space-y-3.5 pt-2">
          <div className="h-4 w-full animate-pulse rounded bg-white/[0.06]" />
          <div className="h-4 w-11/12 animate-pulse rounded bg-white/[0.05]" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-white/[0.05]" />
          <div className="h-4 w-4/5 animate-pulse rounded bg-white/[0.04]" />
        </div>
      </div>
    );
  }

  if (error || !transcript) {
    return (
      <div key="transcript-error" className="min-h-[200px] py-8 text-sm text-[#F5F2EB]/58">
        {error || '暂未找到对齐正文。'}
      </div>
    );
  }

  return (
    <div key="transcript-ready" className="relative flex flex-col">
      {/* 极细暗房文稿工具行：下划线搜索栏 + 微胶囊跟随开关 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="relative flex min-w-[180px] flex-1 items-center border-b border-white/18 transition-colors focus-within:border-[#D4AF6A]/75 sm:max-w-[240px]">
          <MagnifyingGlass
            size={13}
            className="pointer-events-none shrink-0 text-[#F5F2EB]/44"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="在正文中检索关键词"
            aria-label="在正文中检索关键词"
            className="h-7 w-full bg-transparent pl-2 pr-6 text-xs text-[#F5F2EB] placeholder:text-[#F5F2EB]/40 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-0 text-[#F5F2EB]/45 hover:text-[#F5F2EB]"
              aria-label="清空检索"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs">
          {normalizedQuery && (
            <span className="font-num-tabular text-[#D4AF6A]/85">
              匹配 {matchIds.size} 句
            </span>
          )}

          {canRecenter && (
            <button
              type="button"
              onClick={handleRecenter}
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#F5F2EB] px-3 text-xs font-medium text-[#0E0F12] transition-colors hover:bg-white"
            >
              <Crosshair size={12} weight="bold" />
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
            className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
              autoFollow
                ? 'border-white/20 bg-white/[0.08] text-[#F5F2EB]'
                : 'border-white/10 bg-transparent text-[#F5F2EB]/46 hover:border-white/25 hover:text-[#F5F2EB]'
            }`}
          >
            <Crosshair size={12} weight="bold" />
            <span>朗读跟随</span>
          </button>
        </div>
      </div>

      {/* 温润暖象牙白思源宋体夜读正文：高护眼对比、点击任意句子跳播 */}
      <article
        aria-label="文章正文"
        className="pt-7 pb-4 font-editorial text-[17.5px] font-normal leading-[2.12] tracking-[0.02em] text-[#DDDAD1] sm:text-[18px]"
      >
        {continuousParagraphs.map((para) => (
          <p
            key={para.id}
            className={`indent-[2em] ${para.continuesPrevious ? 'mt-1.5' : '[&:not(:first-child)]:mt-6'}`}
          >
            {para.sentences.map((sent) => {
              const isActive = isPlayingNarration && activeSentenceId === sent.id;
              return (
                <TranscriptSentenceItem
                  key={sent.id}
                  sentence={sent}
                  isActive={isActive}
                  activeWordIndex={isActive ? activeWordIndex : -1}
                  isMatch={matchIds.has(sent.id)}
                  isFlashed={flashedSentenceId === sent.id}
                  registerRef={registerSentenceRef}
                  onSentenceClick={handleSentenceClick}
                  onSentenceEnterKey={handleSentenceEnterKey}
                />
              );
            })}
          </p>
        ))}
      </article>

      {canRecenter && (
        <div className="pointer-events-none sticky bottom-6 mt-2 hidden justify-end lg:flex">
          <button
            type="button"
            onClick={handleRecenter}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[#F5F2EB] px-4 py-2 text-xs font-medium text-[#0E0F12] shadow-[0_12px_30px_-8px_rgba(0,0,0,0.85)] transition-transform hover:bg-white active:scale-[0.98]"
          >
            <ArrowDown size={12} weight="bold" />
            <span>回到朗读位置</span>
          </button>
        </div>
      )}
    </div>
  );
});
