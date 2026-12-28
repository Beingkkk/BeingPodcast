import { MusicNotes, Pause, Play, SunDim, Waveform, X } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { usePlayer, usePlayerTime, usePlayerTimeSelector } from '../context/PlayerContext';
import { getLinenCanvasTexture } from '../lib/blurBackdrop';
import {
  buildFallbackEdgeColors,
  DEFAULT_STUDY_PALETTE,
  extractCoverEdgeColors,
  type CoverEdgeColors,
  type CoverPalette,
} from '../lib/coverPalette';
import {
  findActivePosition,
  flattenSentences,
  formatEpisodeDate,
  formatPadNumber,
  formatTime,
  getSignatureLyricLine,
  resolveActiveLyricState,
  resolveEpisodeCoverUrl,
  resolveMediaUrl,
} from '../lib/media';
import { useIsDesktopLg, useIsMobileViewport } from '../lib/perfProfile';
import type { EpisodeItem, EpisodeLyricsData, TranscriptData } from '../types/podcast';
import { ArtworkCornerSignature } from './ArtistSignature';
import { BrushStrokeRule } from './BrushStrokeAccent';
import { CraftVinylDisc } from './CraftVinylDisc';
import { LyricBreathIndicator } from './LyricBreathIndicator';
import { RakingLightCanvas } from './RakingLightCanvas';
import { RhythmLightStage, type RhythmLightMode } from './RhythmLightStage';

interface DarkroomImmersionOverlayProps {
  open: boolean;
  episode: EpisodeItem | null;
  totalEpisodes?: number;
  palette?: CoverPalette;
  transcript?: TranscriptData | null;
  lyricsData?: EpisodeLyricsData | null;
  onPlaySong?: () => void;
  onPlayNarration?: () => void;
  onClose: () => void;
}

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

interface ImmersionCaptionProps {
  episode: EpisodeItem;
  transcript?: TranscriptData | null;
  lyricsData?: EpisodeLyricsData | null;
  palettePrimary?: [number, number, number];
  isMusicActive: boolean;
  isMusicPlaying: boolean;
  isNarrationActive: boolean;
}

const ImmersionCaption = memo(function ImmersionCaption({
  episode,
  transcript,
  lyricsData,
  palettePrimary,
  isMusicActive,
  isMusicPlaying,
  isNarrationActive,
}: ImmersionCaptionProps) {
  const reduced = useReducedMotion();
  const captionKey = usePlayerTimeSelector((t) => {
    if (isNarrationActive && transcript) {
      const pos = findActivePosition(transcript, t);
      if (pos.sentenceId) {
        const hit = flattenSentences(transcript).find(
          (item) => item.sentence.id === pos.sentenceId
        );
        if (hit?.sentence.text) return `singing\u0000${hit.sentence.text}`;
      }
    }
    if (isMusicActive) {
      const lyricState = resolveActiveLyricState(episode, t, lyricsData);
      if (lyricState) {
        return lyricState.text
          ? `${lyricState.phase}\u0000${lyricState.text}`
          : `${lyricState.phase}\u0000`;
      }
    }
    const fallback = getSignatureLyricLine(episode) || episode.summary || episode.title;
    return `static\u0000${fallback}`;
  });

  const sepIdx = captionKey.indexOf('\u0000');
  const phase = sepIdx >= 0 ? captionKey.slice(0, sepIdx) : 'static';
  const line = sepIdx >= 0 ? captionKey.slice(sepIdx + 1) : captionKey;
  const isBreath = phase === 'intro' || phase === 'interlude' || phase === 'outro';
  const motionKey = isBreath ? '__lyric_breath__' : line;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {isBreath ? (
        <motion.div
          key={motionKey}
          data-testid="immersion-live-caption"
          data-lyric-phase={phase}
          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 1 } : { opacity: 0, y: -3 }}
          transition={{ duration: reduced ? 0.01 : 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="flex min-h-[1.9em] items-center justify-center px-2 text-[16px] leading-[1.9] sm:text-[18px]"
        >
          <LyricBreathIndicator
            playing={isMusicPlaying}
            accentRgb={palettePrimary}
            align="center"
            size="md"
          />
        </motion.div>
      ) : (
        <motion.p
          key={motionKey}
          data-testid="immersion-live-caption"
          data-lyric-phase={phase}
          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
          transition={{ duration: reduced ? 0.01 : 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="line-clamp-2 min-h-[1.9em] max-w-[54ch] px-2 text-center font-editorial text-[16px] leading-[1.9] tracking-[0.03em] text-[#F5F2EB]/88 sm:text-[18px]"
        >
          {line}
        </motion.p>
      )}
    </AnimatePresence>
  );
});

interface ImmersionScrubberProps {
  isThisEpisode: boolean;
  total: number;
  onSeek: (val: number) => void;
}

const ImmersionScrubber = memo(function ImmersionScrubber({
  isThisEpisode,
  total,
  onSeek,
}: ImmersionScrubberProps) {
  const currentTime = usePlayerTime();
  const display = isThisEpisode ? currentTime : 0;
  const ratio = total > 0 ? Math.min(1, Math.max(0, display / total)) : 0;

  return (
    <div className="flex w-full max-w-[360px] items-center gap-2.5">
      <span className="font-num-tabular text-[10px] text-[#F5F2EB]/44">
        {formatTime(display)}
      </span>
      <div className="relative flex h-5 flex-1 items-center">
        <div className="h-[1.5px] w-full overflow-hidden rounded-full bg-white/14">
          <div
            className="h-full w-full origin-left bg-[#F5F2EB]/86 will-change-transform"
            style={{ transform: `scaleX(${ratio})` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={total || 1}
          step={0.2}
          value={Math.min(display, total || 1)}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="拖动沉浸播放进度"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
      <span className="font-num-tabular text-[10px] text-[#F5F2EB]/44">
        {formatTime(total)}
      </span>
    </div>
  );
});

/**
 * 一键「熄灯听画」沉浸态（Darkroom Immersion Mode）：
 * 隐去导航、正文与常规控台，只留中央 1024px 厚涂油画、四边实时厚涂笔触／印象派破碎光斑、
 * 画下一行实时同步的思绪文字与极克制幽灵控条，打造深夜纯画听绪剧场。
 */
export const DarkroomImmersionOverlay = memo(function DarkroomImmersionOverlay({
  open,
  episode,
  totalEpisodes = 7,
  palette = DEFAULT_STUDY_PALETTE,
  transcript = null,
  lyricsData = null,
  onPlaySong,
  onPlayNarration,
  onClose,
}: DarkroomImmersionOverlayProps) {
  const reduced = useReducedMotion();
  const { currentEpisode, trackMode, isPlaying, duration, togglePlay, seek } = usePlayer();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const coverRef = useRef<HTMLDivElement | null>(null);
  const vinylRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isDesktopLg = useIsDesktopLg();
  const isMobileViewport = useIsMobileViewport();
  const coverUrl = resolveEpisodeCoverUrl(episode, isMobileViewport);
  const coverHdUrl = episode?.coverHdUrl ? resolveMediaUrl(episode.coverHdUrl) : undefined;
  const linenTextureUrl = useMemo(
    () => (isDesktopLg ? getLinenCanvasTexture() : null),
    [isDesktopLg]
  );

  const [hdLoadedUrl, setHdLoadedUrl] = useState<string | null>(null);
  const [edgeColors, setEdgeColors] = useState<CoverEdgeColors>(() =>
    buildFallbackEdgeColors(palette)
  );

  const isThisEpisode = Boolean(episode && currentEpisode?.slug === episode.slug);
  const isMusicActive = isThisEpisode && trackMode === 'music';
  const isMusicPlaying = isMusicActive && isPlaying;
  const isNarrationActive = isThisEpisode && trackMode === 'narration';
  const isNarrationPlaying = isNarrationActive && isPlaying;
  const hasPlayableSong = Boolean(episode?.themeSong?.audioUrl);
  const hasPlayableNarration = Boolean(episode?.audioUrl);

  const rhythmMode: RhythmLightMode = isMusicPlaying
    ? 'music'
    : isNarrationPlaying
      ? 'narration'
      : 'idle';
  const rhythmActive = open && (isMusicPlaying || isNarrationPlaying);

  useEffect(() => {
    setHdLoadedUrl(null);
  }, [coverHdUrl]);

  useEffect(() => {
    if (!open || !coverUrl) return;
    let cancelled = false;
    setEdgeColors(buildFallbackEdgeColors(palette));
    extractCoverEdgeColors(coverUrl, palette).then((sampled) => {
      if (!cancelled) setEdgeColors(sampled);
    });
    return () => {
      cancelled = true;
    };
  }, [open, coverUrl, palette]);

  useEffect(() => {
    if (!open) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === 'Escape' || e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      } else if (e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        if (isThisEpisode) {
          togglePlay();
        } else if (hasPlayableNarration && onPlayNarration) {
          onPlayNarration();
        } else if (hasPlayableSong && onPlaySong) {
          onPlaySong();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      const prev = prevFocusRef.current;
      if (prev && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [open, isThisEpisode, togglePlay, hasPlayableNarration, hasPlayableSong, onPlayNarration, onPlaySong]);

  const totalSec =
    isThisEpisode && duration > 0
      ? duration
      : isMusicActive
        ? episode?.themeSong?.durationSec || 0
        : episode?.durationSec || 0;
  const writtenDate = formatEpisodeDate(episode);

  const handleTogglePrimary = () => {
    if (isThisEpisode) {
      togglePlay();
      return;
    }
    if (hasPlayableNarration && onPlayNarration) {
      onPlayNarration();
    } else if (hasPlayableSong && onPlaySong) {
      onPlaySong();
    }
  };

  return (
    <AnimatePresence>
      {open && episode && (
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={`熄灯听画：${episode.title}`}
          data-testid="darkroom-immersion-overlay"
          data-immersion-mode={rhythmMode}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-x-clip overflow-y-auto bg-[#050608] px-5 py-6 text-[#F5F2EB] focus:outline-none sm:px-8 sm:py-8"
        >
          {/* 深邃暗房低光呼吸与细亚麻画布底纹 */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0"
            style={{
              background: `radial-gradient(52% 48% at 50% 44%, ${rgbStr(
                palette.primary,
                rhythmActive ? 0.2 : 0.14
              )} 0%, ${rgbStr(palette.secondary, 0.06)} 52%, transparent 100%)`,
            }}
          />
          {linenTextureUrl && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0"
              style={{
                backgroundImage: `url(${linenTextureUrl})`,
                backgroundRepeat: 'repeat',
                backgroundSize: '96px 96px',
                mixBlendMode: 'soft-light',
                opacity: 0.075,
              }}
            />
          )}

          {/* 极轻顶栏：篇号微标 + 亮灯返回钮 */}
          <div className="relative z-20 flex w-full max-w-[920px] items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-num-tabular text-[10.5px] tracking-[0.2em] text-[#F5F2EB]/42">
              <span className="text-[#D4AF6A]/80">
                {formatPadNumber(episode.episodeNumber)} / {formatPadNumber(totalEpisodes)}
              </span>
              {writtenDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{writtenDate}</span>
                </>
              )}
              <span className="hidden font-editorial tracking-[0.04em] text-[#F5F2EB]/56 sm:inline">
                · {episode.title}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              data-testid="immersion-close-btn"
              aria-label="亮灯返回"
              title="亮灯返回（Esc 或 L）"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-white/14 bg-white/[0.04] px-3.5 text-xs font-medium text-[#F5F2EB]/72 backdrop-blur-md transition-all hover:border-[#D4AF6A]/55 hover:bg-white/[0.1] hover:text-[#F5F2EB]"
            >
              <SunDim size={14} weight="regular" className="text-[#D4AF6A]" />
              <span>亮灯</span>
              <X size={11} weight="bold" className="opacity-60" />
            </button>
          </div>

          {/* 中央绝对主角：1024px 厚涂油画 + 实时厚涂笔触／印象派破碎光斑 + 思绪浮句 */}
          <div className="relative z-10 my-auto flex w-full max-w-[780px] flex-col items-center py-6">
            <div
              ref={stageWrapRef}
              className={`relative flex items-center justify-center transition-[padding] duration-500 ${
                isMusicPlaying
                  ? 'w-[min(78vw,46dvh,420px)] pr-[16%]'
                  : 'w-[min(80vw,48dvh,420px)]'
              }`}
            >
              <RhythmLightStage
                mode={rhythmMode}
                active={rhythmActive}
                palette={palette}
                edgeColors={edgeColors}
                scope="spread"
                coverElRef={coverRef}
                vinylElRef={vinylRef}
                cssTargetRef={stageWrapRef}
                className="-inset-x-[46%] -inset-y-[42%]"
              />

              {/* 播歌态优雅半露精工黑胶，朗读／静默态完全静隐将舞台交给油画 */}
              {hasPlayableSong && (
                <button
                  ref={vinylRef}
                  type="button"
                  onClick={() => onPlaySong?.()}
                  aria-label={isMusicPlaying ? '点击黑胶暂停原声曲' : '点击黑胶试听原声曲'}
                  className={`absolute top-[4%] bottom-[4%] right-[1%] z-0 aspect-square cursor-pointer rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isMusicPlaying
                      ? 'translate-x-[13%] opacity-100'
                      : 'pointer-events-none translate-x-[-18%] opacity-0'
                  }`}
                >
                  <CraftVinylDisc
                    palette={palette}
                    episodeNumber={episode.episodeNumber}
                    isSpinning={isMusicPlaying}
                    reactive
                  />
                </button>
              )}

              {/* 1024px 高清厚涂油画真迹 */}
              <div
                ref={coverRef}
                className="group/artwork relative z-10 aspect-square w-full overflow-hidden rounded-[2px] border border-white/16 bg-[#111318] shadow-[0_42px_120px_-28px_rgba(0,0,0,0.96)]"
              >
                {coverUrl && (
                  <img
                    src={coverUrl}
                    alt={episode.title}
                    width={768}
                    height={768}
                    className="h-full w-full object-cover select-none"
                  />
                )}
                {coverHdUrl && coverHdUrl !== coverUrl && (
                  <img
                    src={coverHdUrl}
                    alt=""
                    aria-hidden="true"
                    width={1024}
                    height={1024}
                    decoding="async"
                    onLoad={() => setHdLoadedUrl(coverHdUrl)}
                    className={`pointer-events-none absolute inset-0 h-full w-full object-cover select-none transition-opacity duration-300 ${
                      hdLoadedUrl === coverHdUrl ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}
                {coverUrl && (
                  <RakingLightCanvas
                    imageUrl={hdLoadedUrl || coverUrl}
                    containerRef={coverRef}
                    active={open}
                  />
                )}
                {coverUrl && <ArtworkCornerSignature episode={episode} coverUrl={coverUrl} />}
                {isNarrationPlaying && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundColor: 'rgba(255, 250, 240, 0.08)',
                      opacity: 'var(--rhythm-voice, 0)',
                    }}
                  />
                )}
              </div>
            </div>

            {/* 画下一道纤细油画刮刀笔锋线 + 实时同步思绪浮句 */}
            <div className="mt-9 flex w-full flex-col items-center">
              <BrushStrokeRule
                color={isMusicPlaying ? [212, 175, 106] : palette.primary}
                secondaryColor={[245, 242, 235]}
                opacity={0.62}
                className="mb-4 h-[5px] w-16"
              />
              <ImmersionCaption
                episode={episode}
                transcript={transcript}
                lyricsData={lyricsData}
                palettePrimary={palette.primary}
                isMusicActive={isMusicActive}
                isMusicPlaying={isMusicPlaying}
                isNarrationActive={isNarrationActive}
              />
            </div>
          </div>

          {/* 底部极轻幽灵控条：低存在感静伏，悬停自然浮清 */}
          <div className="relative z-20 flex w-full max-w-[460px] flex-col items-center gap-3 opacity-70 transition-opacity duration-300 hover:opacity-100 focus-within:opacity-100">
            <ImmersionScrubber
              isThisEpisode={isThisEpisode}
              total={totalSec}
              onSeek={(val) => {
                if (isThisEpisode) {
                  seek(val);
                } else if (hasPlayableNarration && onPlayNarration) {
                  onPlayNarration();
                }
              }}
            />

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {hasPlayableNarration && onPlayNarration && (
                <button
                  type="button"
                  onClick={onPlayNarration}
                  data-testid="immersion-narration-btn"
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-all ${
                    isNarrationPlaying
                      ? 'border-[#F5F2EB]/65 bg-[#F5F2EB]/14 text-[#F8F6F0]'
                      : 'border-white/14 bg-white/[0.03] text-[#F5F2EB]/68 hover:border-white/38 hover:text-[#F5F2EB]'
                  }`}
                >
                  <Waveform size={12} weight="bold" className="text-[#D4AF6A]" />
                  <span>{isNarrationPlaying ? '朗读中' : '听我读'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleTogglePrimary}
                data-testid="immersion-toggle-play-btn"
                aria-label={isThisEpisode && isPlaying ? '暂停播放' : '开始播放'}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F2EB] text-[#0E0F12] shadow-[0_10px_28px_-8px_rgba(245,242,235,0.45)] transition-transform hover:bg-white active:scale-95"
              >
                {isThisEpisode && isPlaying ? (
                  <Pause size={14} weight="fill" />
                ) : (
                  <Play size={14} weight="fill" className="translate-x-[0.5px]" />
                )}
              </button>

              {hasPlayableSong && onPlaySong && (
                <button
                  type="button"
                  onClick={onPlaySong}
                  data-testid="immersion-music-btn"
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-all ${
                    isMusicPlaying
                      ? 'border-[#D4AF6A]/70 bg-[#D4AF6A]/14 text-[#F8F6F0]'
                      : 'border-white/14 bg-white/[0.03] text-[#F5F2EB]/68 hover:border-white/38 hover:text-[#F5F2EB]'
                  }`}
                >
                  <MusicNotes size={12} weight="bold" className="text-[#D4AF6A]" />
                  <span>
                    {episode.themeSong?.title ? `《${episode.themeSong.title}》` : '原声曲'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
