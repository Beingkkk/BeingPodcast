import {
  BookOpenText,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  X,
} from '@phosphor-icons/react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext';
import { useSpatialTransition } from '../context/SpatialTransitionContext';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import { formatPadNumber, formatTime, resolveMediaUrl } from '../lib/media';
import { VinylSleeveArt } from './VinylSleeveArt';

interface AlbumFloatingBarProps {
  tone?: 'light' | 'dark';
}

/**
 * 底部按需浮起的全辑极简唱机条：
 * 仅在触发「连播整张 EP」或试听歌曲后升起，支持深色暗房毛玻璃（dark）与浅色画廊（light）双态。
 */
export function AlbumFloatingBar({ tone = 'dark' }: AlbumFloatingBarProps) {
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    isMusicLoop,
    currentTime,
    duration,
    albumQueue,
    isAlbumSession,
    hasPrevAlbumTrack,
    hasNextAlbumTrack,
    togglePlay,
    toggleMusicLoop,
    playPrevAlbumTrack,
    playNextAlbumTrack,
    seek,
    dismissAlbumSession,
  } = usePlayer();

  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const isScrubbingRef = useRef(false);
  const miniArtWrapRef = useRef<HTMLDivElement | null>(null);
  const { launchArtworkFlight, getElementRect } = useSpatialTransition();

  if (!currentEpisode || (!isAlbumSession && !isPlaying)) {
    return null;
  }

  const isDark = tone === 'dark';
  const isMusic = trackMode === 'music';
  const trackTitle = isMusic
    ? `《${currentEpisode.themeSong?.title || currentEpisode.title}》`
    : currentEpisode.title;
  const total =
    duration > 0
      ? duration
      : isMusic
        ? currentEpisode.themeSong?.durationSec || 0
        : currentEpisode.durationSec || 0;
  const displayTime = scrubTime !== null ? scrubTime : currentTime;
  const progressPct = total > 0 ? Math.min(100, (displayTime / total) * 100) : 0;

  const trackIdx = albumQueue.findIndex((item) => item.slug === currentEpisode.slug);
  const trackSubtitle = isMusic
    ? trackIdx >= 0 && albumQueue.length > 0
      ? `${formatPadNumber(trackIdx + 1)} / ${formatPadNumber(albumQueue.length)} · 原声 EP`
      : '原声 EP'
    : `${formatPadNumber(currentEpisode.episodeNumber)} · 朗读中`;

  const commitScrub = (explicitVal?: number) => {
    if (!isScrubbingRef.current && scrubTime === null) return;
    const target = explicitVal ?? scrubTime;
    isScrubbingRef.current = false;
    setScrubTime(null);
    if (typeof target === 'number' && Number.isFinite(target)) {
      seek(target);
    }
  };

  return (
    <aside
      aria-label="全辑唱机条"
      data-testid="album-floating-bar"
      data-no-canvas-dblclick="true"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pb-4"
    >
      <div
        className={`relative mx-auto max-w-4xl overflow-hidden rounded-2xl border backdrop-blur-xl ${
          isDark
            ? 'border-white/14 bg-[#12141A]/92 text-[#F5F2EB] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.9)]'
            : 'border-[#E4E4E0] bg-white/96 text-[#141414] shadow-[0_18px_48px_-24px_rgba(20,20,20,0.22)]'
        }`}
      >
        {/* 顶部 2px 可拖动进度细线 */}
        <div
          className={`group relative h-[2px] w-full ${isDark ? 'bg-white/10' : 'bg-[#EFEFEC]'}`}
        >
          <div
            className={`h-full transition-[width] duration-75 ${
              isDark ? 'bg-[#F5F2EB]' : 'bg-[#141414]'
            }`}
            style={{ width: `${progressPct}%` }}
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
              if (isScrubbingRef.current) setScrubTime(val);
              else seek(val);
            }}
            onPointerUp={(e) => commitScrub(Number(e.currentTarget.value))}
            onTouchEnd={(e) => commitScrub(Number(e.currentTarget.value))}
            onPointerCancel={() => commitScrub()}
            onBlur={() => commitScrub()}
            aria-label="拖动全辑播放进度"
            className="absolute -top-2 inset-x-0 h-5 w-full cursor-pointer opacity-0"
          />
        </div>

        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-5 sm:py-2.5">
          {/* 左侧：微缩旋转黑胶 + 曲名 */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <div ref={miniArtWrapRef} className="shrink-0">
              <VinylSleeveArt
                coverUrl={
                  currentEpisode.coverUrl ? resolveMediaUrl(currentEpisode.coverUrl) : undefined
                }
                alt={trackTitle}
                isPlayingMusic={isPlaying}
                variant="mini"
                tone={tone}
              />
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

          {/* 中央：播放控制组 */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {isMusic && albumQueue.length > 1 && (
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

            {isMusic && albumQueue.length > 1 && (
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
            )}

            {isMusic && (
              <button
                type="button"
                onClick={toggleMusicLoop}
                aria-pressed={isMusicLoop}
                aria-label={isMusicLoop ? '关闭单曲循环' : '开启单曲循环'}
                title={isMusicLoop ? '单曲循环已开启' : '单曲循环'}
                className={`hidden h-8 w-8 items-center justify-center rounded-[3px] transition-colors sm:flex ${
                  isMusicLoop
                    ? isDark
                      ? 'bg-[#F5F2EB] text-[#0E0F12]'
                      : 'bg-[#141414] text-white'
                    : isDark
                      ? 'text-[#F5F2EB]/65 hover:bg-white/10 hover:text-[#F5F2EB]'
                      : 'text-[#6E6E6A] hover:bg-[#F7F7F5] hover:text-[#141414]'
                }`}
              >
                <Repeat size={14} weight={isMusicLoop ? 'bold' : 'regular'} />
              </button>
            )}
          </div>

          {/* 右侧：时间 + 翻开对应篇章 + 收起 */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <span
              className={`hidden font-num-tabular text-[11px] md:inline ${
                isDark ? 'text-[#F5F2EB]/45' : 'text-[#9B9B96]'
              }`}
            >
              {formatTime(displayTime)} / {formatTime(total)}
            </span>

            <Link
              to={`/episode/${currentEpisode.slug}`}
              onClick={() => {
                if (!currentEpisode.coverUrl) return;
                launchArtworkFlight({
                  slug: currentEpisode.slug,
                  coverUrl: resolveMediaUrl(currentEpisode.coverUrl),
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
}
