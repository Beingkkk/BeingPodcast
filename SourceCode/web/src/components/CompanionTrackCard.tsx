import { Crosshair, Pause, Play, Repeat } from '@phosphor-icons/react';
import { useRef, useState } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { formatPadNumber, formatTime } from '../lib/media';
import type { EpisodeItem } from '../types/podcast';

interface CompanionTrackCardProps {
  episode: EpisodeItem;
  albumQueue: EpisodeItem[];
  hasTimedLyrics: boolean;
  followLyrics: boolean;
  onToggleFollowLyrics: () => void;
}

/**
 * 单篇左页「原声曲」暗房磨砂唱盘控制卡：微胶囊按键 + 2px 象牙白精密进度丝线
 */
export function CompanionTrackCard({
  episode,
  albumQueue,
  hasTimedLyrics,
  followLyrics,
  onToggleFollowLyrics,
}: CompanionTrackCardProps) {
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    isMusicLoop,
    isLoadingAudio,
    audioError,
    currentTime,
    duration,
    playAlbumTrack,
    switchTrackMode,
    toggleMusicLoop,
    togglePlay,
    seek,
  } = usePlayer();

  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const isScrubbingRef = useRef(false);

  const song = episode.themeSong;
  const hasPlayableSong = Boolean(song?.audioUrl);
  const isMusicActive =
    currentEpisode?.slug === episode.slug && trackMode === 'music';
  const isMusicPlaying = isMusicActive && isPlaying;

  const baseTime = isMusicActive && hasPlayableSong ? currentTime : 0;
  const displayTime = scrubTime !== null && hasPlayableSong ? scrubTime : baseTime;
  const total = !hasPlayableSong
    ? 0
    : isMusicActive && duration > 0
      ? duration
      : song?.durationSec || 0;
  const progressPct = total > 0 ? Math.min(100, (displayTime / total) * 100) : 0;

  const handleToggleSong = () => {
    if (!hasPlayableSong) return;
    if (!isMusicActive) {
      playAlbumTrack(episode, { queue: albumQueue });
    } else {
      togglePlay();
    }
  };

  const handleSeek = (val: number) => {
    if (!hasPlayableSong) return;
    if (!isMusicActive) {
      switchTrackMode('music', {
        episode,
        autoplay: true,
        albumQueue,
        albumSession: true,
      });
      seek(val);
    } else {
      seek(val);
    }
  };

  const commitScrub = (explicitVal?: number) => {
    if (!isScrubbingRef.current && scrubTime === null) return;
    const target = explicitVal ?? scrubTime;
    isScrubbingRef.current = false;
    setScrubTime(null);
    if (typeof target === 'number' && Number.isFinite(target)) {
      handleSeek(target);
    }
  };

  return (
    <section
      aria-label="原声歌曲唱盘"
      data-testid="companion-track-card"
      className="rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3.5 backdrop-blur-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-num-tabular text-[10px] uppercase tracking-[0.22em] text-[#D4AF6A]/80">
            TRACK {formatPadNumber(episode.episodeNumber)}
          </p>
          <h2 className="mt-0.5 truncate font-editorial text-[19px] font-medium leading-snug text-[#F6F4EE]">
            {song?.title ? `《${song.title}》` : '同情绪原声曲'}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
          {hasTimedLyrics && (
            <button
              type="button"
              onClick={onToggleFollowLyrics}
              aria-label={followLyrics ? '暂停歌词跟随' : '回到当前歌词'}
              title={followLyrics ? '歌词跟随中，点击暂停' : '回到当前歌词'}
              className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                followLyrics
                  ? 'border-white/16 bg-white/[0.04] text-[#F5F2EB]/66 hover:border-white/40 hover:text-[#F5F2EB]'
                  : 'border-[#F5F2EB] bg-[#F5F2EB] text-[#0E0F12]'
              }`}
            >
              <Crosshair size={12} weight="bold" />
              {!followLyrics && <span>回正</span>}
            </button>
          )}

          <button
            type="button"
            disabled={!hasPlayableSong}
            onClick={toggleMusicLoop}
            aria-pressed={isMusicLoop}
            aria-label={isMusicLoop ? '关闭单曲循环' : '开启单曲循环'}
            title={isMusicLoop ? '单曲循环已开启' : '单曲循环'}
            className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
              isMusicLoop && hasPlayableSong
                ? 'border-[#F5F2EB] bg-[#F5F2EB] text-[#0E0F12]'
                : 'border-white/16 bg-white/[0.04] text-[#F5F2EB]/66 hover:border-white/40 hover:text-[#F5F2EB]'
            }`}
          >
            <Repeat size={13} weight={isMusicLoop ? 'bold' : 'regular'} />
          </button>
        </div>
      </div>

      {hasPlayableSong ? (
        <div className="mt-3 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleSong}
            aria-label={isMusicPlaying ? '暂停原声曲' : '播放原声曲'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F2EB] text-[#0E0F12] shadow-[0_6px_18px_-6px_rgba(245,242,235,0.45)] transition-all hover:bg-white active:scale-95"
          >
            {isMusicPlaying ? (
              <Pause size={13} weight="fill" />
            ) : (
              <Play size={13} weight="fill" className="translate-x-[0.5px]" />
            )}
          </button>

          <span className="shrink-0 font-num-tabular text-[11px] text-[#F5F2EB]/64">
            {formatTime(displayTime)}
          </span>

          <div className="group relative flex h-6 min-w-0 flex-1 items-center">
            <div className="h-[2px] w-full rounded-full bg-white/14">
              <div
                className="h-full rounded-full bg-[#F5F2EB] transition-[width] duration-75"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F5F2EB] shadow-[0_0_8px_rgba(245,242,235,0.65)] transition-transform group-hover:scale-125"
              style={{ left: `${progressPct}%` }}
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
                else handleSeek(val);
              }}
              onPointerUp={(e) => commitScrub(Number(e.currentTarget.value))}
              onTouchEnd={(e) => commitScrub(Number(e.currentTarget.value))}
              onPointerCancel={() => commitScrub()}
              onBlur={() => commitScrub()}
              aria-label="拖动原声曲进度"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>

          <span className="shrink-0 font-num-tabular text-[11px] text-[#F5F2EB]/44">
            {formatTime(total)}
          </span>
        </div>
      ) : (
        <p className="mt-2.5 text-xs text-[#F5F2EB]/48">这一篇暂时没有配套原声曲</p>
      )}

      {isMusicActive && isLoadingAudio && (
        <p className="mt-2 text-[11px] text-[#F5F2EB]/50">正在缓冲原声曲音频...</p>
      )}
      {isMusicActive && audioError && (
        <p className="mt-2 text-[11px] text-[#E68A8A]">{audioError}</p>
      )}
    </section>
  );
}
