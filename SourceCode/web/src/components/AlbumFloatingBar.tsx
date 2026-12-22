import {
  BookOpenText,
  FastForward,
  MusicNotes,
  Pause,
  Play,
  Repeat,
  RepeatOnce,
  Rewind,
  SkipBack,
  SkipForward,
  Waveform,
  X,
} from '@phosphor-icons/react';
import { memo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MUSIC_LOOP_META, usePlayer, usePlayerTime } from '../context/PlayerContext';
import { useSpatialTransition } from '../context/SpatialTransitionContext';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import { formatPadNumber, formatTime, resolveEpisodeCoverUrl } from '../lib/media';
import { useIsMobileViewport } from '../lib/perfProfile';
import { VinylSleeveArt } from './VinylSleeveArt';

interface AlbumFloatingBarProps {
  tone?: 'light' | 'dark';
}

interface FloatingProgressScrubberProps {
  isDark: boolean;
  total: number;
  scrubTime: number | null;
  onScrubChange: (val: number | null) => void;
  onSeek: (val: number) => void;
}

const FloatingProgressScrubber = memo(function FloatingProgressScrubber({
  isDark,
  total,
  scrubTime,
  onScrubChange,
  onSeek,
}: FloatingProgressScrubberProps) {
  const currentTime = usePlayerTime();
  const isScrubbingRef = useRef(false);
  const displayTime = scrubTime !== null ? scrubTime : currentTime;
  const progressRatio = total > 0 ? Math.min(1, Math.max(0, displayTime / total)) : 0;

  const commitScrub = (explicitVal?: number) => {
    if (!isScrubbingRef.current && scrubTime === null) return;
    const target = explicitVal ?? scrubTime;
    isScrubbingRef.current = false;
    onScrubChange(null);
    if (typeof target === 'number' && Number.isFinite(target)) {
      onSeek(target);
    }
  };

  return (
    <div className={`group relative h-[2px] w-full ${isDark ? 'bg-white/10' : 'bg-[#EFEFEC]'}`}>
      <div
        className={`h-full w-full origin-left will-change-transform ${
          isDark ? 'bg-[#F5F2EB]' : 'bg-[#141414]'
        }`}
        style={{ transform: `scaleX(${progressRatio})` }}
      />
      <input
        type="range"
        min={0}
        max={total || 1}
        step={0.1}
        value={Math.min(displayTime, total || 1)}
        onPointerDown={() => {
          isScrubbingRef.current = true;
        }}
        onTouchStart={() => {
          isScrubbingRef.current = true;
        }}
        onChange={(e) => {
          const val = Number(e.target.value);
          if (isScrubbingRef.current) onScrubChange(val);
          else onSeek(val);
        }}
        onPointerUp={(e) => commitScrub(Number(e.currentTarget.value))}
        onTouchEnd={(e) => commitScrub(Number(e.currentTarget.value))}
        onPointerCancel={() => commitScrub()}
        onBlur={() => commitScrub()}
        aria-label="拖动全辑播放进度"
        className="absolute -top-2 inset-x-0 h-5 w-full cursor-pointer opacity-0"
      />
    </div>
  );
});

const FloatingTimeDisplay = memo(function FloatingTimeDisplay({
  isDark,
  total,
  scrubTime,
}: {
  isDark: boolean;
  total: number;
  scrubTime: number | null;
}) {
  const currentTime = usePlayerTime();
  const displayTime = scrubTime !== null ? scrubTime : currentTime;
  return (
    <span
      className={`hidden font-num-tabular text-[11px] md:inline ${
        isDark ? 'text-[#F5F2EB]/45' : 'text-[#9B9B96]'
      }`}
    >
      {formatTime(displayTime)} / {formatTime(total)}
    </span>
  );
});

/**
 * 底部按需浮起的全辑极简唱机条：
 * 仅在触发「连播整张 EP」或试听歌曲后升起，支持深色暗房毛玻璃（dark）与浅色画廊（light）双态。
 */
export const AlbumFloatingBar = memo(function AlbumFloatingBar({
  tone = 'dark',
}: AlbumFloatingBarProps) {
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    musicLoopMode,
    duration,
    playbackRate,
    albumQueue,
    isAlbumSession,
    isFloatingSession,
    hasPrevAlbumTrack,
    hasNextAlbumTrack,
    togglePlay,
    cycleMusicLoopMode,
    playPrevAlbumTrack,
    playNextAlbumTrack,
    switchTrackMode,
    seek,
    seekDelta,
    cyclePlaybackRate,
    dismissAlbumSession,
  } = usePlayer();

  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const miniArtWrapRef = useRef<HTMLDivElement | null>(null);
  const isMobileViewport = useIsMobileViewport();
  const { launchArtworkFlight, getElementRect } = useSpatialTransition();

  if (!currentEpisode || (!isFloatingSession && !isAlbumSession && !isPlaying)) {
    return null;
  }

  const isDark = tone === 'dark';
  const isMusic = trackMode === 'music';
  const loopMeta = MUSIC_LOOP_META[musicLoopMode];
  const trackTitle = isMusic
    ? `《${currentEpisode.themeSong?.title || currentEpisode.title}》`
    : currentEpisode.title;
  const total =
    duration > 0
      ? duration
      : isMusic
        ? currentEpisode.themeSong?.durationSec || 0
        : currentEpisode.durationSec || 0;

  const trackIdx = albumQueue.findIndex((item) => item.slug === currentEpisode.slug);
  const hasNarrationTrack = Boolean(currentEpisode.audioUrl);
  const hasMusicTrack = Boolean(currentEpisode.themeSong?.audioUrl);
  const canSwitchTrack = hasNarrationTrack && hasMusicTrack;
  const coverUrl = resolveEpisodeCoverUrl(currentEpisode, isMobileViewport);
  const trackSubtitle = isMusic
    ? trackIdx >= 0 && albumQueue.length > 0
      ? `${formatPadNumber(trackIdx + 1)} / ${formatPadNumber(albumQueue.length)} · 原声 EP`
      : '原声 EP'
    : `${formatPadNumber(currentEpisode.episodeNumber)} · ${isPlaying ? '朗读中' : '朗读已暂停'}`;

  return (
    <aside
      aria-label="全辑唱机条"
      data-testid="album-floating-bar"
      data-floating-track={trackMode}
      data-no-canvas-dblclick="true"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-4"
    >
      <div
        className={`relative mx-auto max-w-4xl overflow-hidden rounded-2xl border lg:backdrop-blur-xl ${
          isDark
            ? 'border-white/14 bg-[#12141A]/96 text-[#F5F2EB] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.9)] lg:bg-[#12141A]/92'
            : 'border-[#E4E4E0] bg-white/96 text-[#141414] shadow-[0_18px_48px_-24px_rgba(20,20,20,0.22)]'
        }`}
      >
        {/* 顶部 2px 可拖动进度细线 */}
        <FloatingProgressScrubber
          isDark={isDark}
          total={total}
          scrubTime={scrubTime}
          onScrubChange={setScrubTime}
          onSeek={seek}
        />

        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-5 sm:py-2.5">
          {/* 左侧：音乐态微缩旋转黑胶 / 朗读态静谧方框水彩封面 + 曲名 */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <div ref={miniArtWrapRef} className="shrink-0">
              {isMusic ? (
                <VinylSleeveArt
                  coverUrl={coverUrl}
                  alt={trackTitle}
                  isPlayingMusic={isPlaying}
                  variant="mini"
                  tone={tone}
                />
              ) : (
                <div
                  data-testid="floating-narration-thumb"
                  className={`relative h-9 w-9 overflow-hidden rounded-[4px] border ${
                    isDark ? 'border-white/20 bg-[#14161C]' : 'border-[#141414]/15 bg-white'
                  }`}
                >
                  {coverUrl ? (
                    <img
                      src={coverUrl}
                      alt={trackTitle}
                      width={36}
                      height={36}
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#9B9B96]">
                      <Waveform size={13} />
                    </div>
                  )}
                  {isPlaying && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1 bottom-1 h-1.5 w-1.5 rounded-full bg-[#F5F2EB] shadow-[0_0_8px_rgba(245,242,235,0.95)]"
                    />
                  )}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p
                className={`truncate font-editorial text-[14px] font-medium sm:text-[14.5px] ${
                  isDark ? 'text-[#F6F4EE]' : 'text-[#141414]'
                }`}
              >
                {trackTitle}
              </p>
              <p
                className={`hidden truncate font-num-tabular text-[11px] tracking-[0.08em] sm:block ${
                  isDark ? 'text-[#F5F2EB]/45' : 'text-[#9B9B96]'
                }`}
              >
                {trackSubtitle}
              </p>
            </div>
          </div>

          {/* 中央：双轨自适应播放控制组（音乐：上下曲+循环 / 朗读：±15s+倍速 + 快捷声道切换） */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {isMusic ? (
              albumQueue.length > 1 && (
                <button
                  type="button"
                  disabled={!hasPrevAlbumTrack}
                  onClick={playPrevAlbumTrack}
                  aria-label="上一首原声曲"
                  className={`hidden h-8 w-8 items-center justify-center rounded-[3px] transition-colors disabled:cursor-not-allowed disabled:opacity-30 sm:flex ${
                    isDark
                      ? 'text-[#F5F2EB]/65 hover:bg-white/10 hover:text-[#F5F2EB]'
                      : 'text-[#6E6E6A] hover:bg-[#F7F7F5] hover:text-[#141414]'
                  }`}
                >
                  <SkipBack size={14} weight="fill" />
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => seekDelta(-15)}
                aria-label="朗读后退 15 秒"
                title="后退 15 秒"
                className={`hidden h-8 w-8 items-center justify-center rounded-full transition-colors sm:flex ${
                  isDark
                    ? 'text-[#F5F2EB]/65 hover:bg-white/10 hover:text-[#F5F2EB]'
                    : 'text-[#6E6E6A] hover:bg-[#F7F7F5] hover:text-[#141414]'
                }`}
              >
                <Rewind size={14} weight="bold" />
              </button>
            )}

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? '暂停播放' : '继续播放'}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors active:scale-95 sm:h-9 sm:w-9 ${
                isDark
                  ? 'bg-[#F5F2EB] text-[#0E0F12] hover:bg-white'
                  : 'bg-[#141414] text-white hover:bg-[#2E2E2C]'
              }`}
            >
              {isPlaying ? (
                <Pause size={13} weight="fill" />
              ) : (
                <Play size={13} weight="fill" className="translate-x-[0.5px]" />
              )}
            </button>

            {isMusic ? (
              albumQueue.length > 1 && (
                <button
                  type="button"
                  disabled={!hasNextAlbumTrack}
                  onClick={playNextAlbumTrack}
                  aria-label="下一首原声曲"
                  className={`flex h-8 w-8 items-center justify-center rounded-[3px] transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                    isDark
                      ? 'text-[#F5F2EB]/65 hover:bg-white/10 hover:text-[#F5F2EB]'
                      : 'text-[#6E6E6A] hover:bg-[#F7F7F5] hover:text-[#141414]'
                  }`}
                >
                  <SkipForward size={14} weight="fill" />
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => seekDelta(15)}
                aria-label="朗读快进 15 秒"
                title="快进 15 秒"
                className={`hidden h-8 w-8 items-center justify-center rounded-full transition-colors sm:flex ${
                  isDark
                    ? 'text-[#F5F2EB]/65 hover:bg-white/10 hover:text-[#F5F2EB]'
                    : 'text-[#6E6E6A] hover:bg-[#F7F7F5] hover:text-[#141414]'
                }`}
              >
                <FastForward size={14} weight="bold" />
              </button>
            )}

            {isMusic ? (
              <button
                type="button"
                onClick={cycleMusicLoopMode}
                data-testid="floating-loop-btn"
                data-loop-mode={musicLoopMode}
                aria-pressed={musicLoopMode !== 'off'}
                aria-label={loopMeta.ariaLabel}
                title={loopMeta.title}
                className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors sm:h-8 sm:w-8 ${
                  musicLoopMode === 'one'
                    ? isDark
                      ? 'border-[#F5F2EB] bg-[#F5F2EB] text-[#0E0F12]'
                      : 'border-[#141414] bg-[#141414] text-white'
                    : musicLoopMode === 'list'
                      ? isDark
                        ? 'border-[#D4AF6A]/45 bg-[#D4AF6A]/12 text-[#F3D89E] hover:border-[#D4AF6A]/75 hover:bg-[#D4AF6A]/20'
                        : 'border-[#141414]/25 bg-[#141414]/[0.07] text-[#141414]'
                      : isDark
                        ? 'border-transparent text-[#F5F2EB]/45 hover:bg-white/10 hover:text-[#F5F2EB]'
                        : 'border-transparent text-[#9B9B96] hover:bg-[#F7F7F5] hover:text-[#141414]'
                }`}
              >
                {musicLoopMode === 'one' ? (
                  <RepeatOnce size={14} weight="bold" />
                ) : (
                  <Repeat size={14} weight={musicLoopMode === 'list' ? 'bold' : 'regular'} />
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={cyclePlaybackRate}
                data-testid="floating-rate-btn"
                aria-label={`朗读倍速 ${playbackRate}x，点击切换`}
                title="点击循环切换朗读倍速"
                className={`hidden h-7 min-w-[2.4rem] items-center justify-center rounded-full border px-2 font-num-tabular text-[11px] font-medium transition-colors sm:inline-flex ${
                  isDark
                    ? 'border-white/16 bg-white/[0.04] text-[#F5F2EB]/80 hover:border-white/40 hover:text-[#F5F2EB]'
                    : 'border-[#E4E4E0] bg-white text-[#141414] hover:border-[#141414]'
                }`}
              >
                {playbackRate}x
              </button>
            )}

            {canSwitchTrack && (
              <button
                type="button"
                onClick={() =>
                  switchTrackMode(isMusic ? 'narration' : 'music', {
                    episode: currentEpisode,
                    autoplay: isPlaying,
                    albumSession: !isMusic,
                  })
                }
                data-testid="floating-switch-track-btn"
                aria-label={isMusic ? '切换为文稿朗读' : '切换为同情绪原声曲'}
                title={isMusic ? '切换为 Being 声音朗读' : '切换为同情绪原声曲'}
                className={`hidden h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors md:inline-flex ${
                  isDark
                    ? 'border-white/14 bg-white/[0.04] text-[#F5F2EB]/72 hover:border-[#D4AF6A]/55 hover:bg-white/[0.1] hover:text-[#F5F2EB]'
                    : 'border-[#E4E4E0] bg-white text-[#6E6E6A] hover:border-[#141414] hover:text-[#141414]'
                }`}
              >
                {isMusic ? <Waveform size={12} weight="bold" /> : <MusicNotes size={12} weight="bold" />}
                <span>{isMusic ? '听我读' : '原声'}</span>
              </button>
            )}
          </div>

          {/* 右侧：时间 + 翻开对应篇章 + 收起 */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <FloatingTimeDisplay isDark={isDark} total={total} scrubTime={scrubTime} />

            <Link
              to={`/episode/${currentEpisode.slug}`}
              onClick={() => {
                if (!coverUrl) return;
                launchArtworkFlight({
                  slug: currentEpisode.slug,
                  coverUrl,
                  palette: currentEpisode.coverPalette || DEFAULT_STUDY_PALETTE,
                  fromRect: getElementRect(miniArtWrapRef.current),
                  kind: 'dive-into-painting',
                });
              }}
              aria-label="翻开此篇"
              className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors sm:gap-1.5 sm:px-3.5 ${
                isDark
                  ? 'border-white/18 bg-white/[0.06] text-[#F5F2EB] hover:border-white/50 hover:bg-white/[0.12]'
                  : 'border-[#E4E4E0] bg-white text-[#141414] hover:border-[#141414]'
              }`}
            >
              <BookOpenText size={13} weight="bold" />
              <span className="hidden min-[370px]:inline sm:hidden">读文</span>
              <span className="hidden sm:inline">翻开此篇</span>
            </Link>

            <button
              type="button"
              onClick={dismissAlbumSession}
              aria-label="收起全辑唱机条"
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors sm:h-8 sm:w-8 ${
                isDark
                  ? 'text-[#F5F2EB]/50 hover:bg-white/10 hover:text-[#F5F2EB]'
                  : 'text-[#9B9B96] hover:bg-[#F7F7F5] hover:text-[#141414]'
              }`}
            >
              <X size={13} weight="bold" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
});
