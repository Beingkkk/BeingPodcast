import {
  CaretDown,
  FastForward,
  Pause,
  Play,
  Rewind,
  SpeakerHigh,
  SpeakerSlash,
  Waveform,
} from '@phosphor-icons/react';
import { useRef, useState } from 'react';
import { PLAYBACK_RATES, usePlayer } from '../context/PlayerContext';
import { formatTime } from '../lib/media';
import type { EpisodeItem } from '../types/podcast';

interface NarrationBookmarkBarProps {
  episode: EpisodeItem;
  compact?: boolean;
}

/**
 * 单篇右页嵌入式「听 Being 朗读」暗房精密控条：微胶囊高定按钮 + 2px 象牙白进度与音量丝线
 */
export function NarrationBookmarkBar({
  episode,
  compact = false,
}: NarrationBookmarkBarProps) {
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    isLoadingAudio,
    audioError,
    currentTime,
    duration,
    playbackRate,
    volume,
    isMuted,
    playEpisode,
    togglePlay,
    seek,
    seekDelta,
    setPlaybackRate,
    setVolume,
    toggleMute,
  } = usePlayer();

  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const isScrubbingRef = useRef(false);

  const isNarrationActive =
    currentEpisode?.slug === episode.slug && trackMode === 'narration';
  const isNarrationPlaying = isNarrationActive && isPlaying;
  const baseTime = isNarrationActive ? currentTime : 0;
  const displayTime = scrubTime !== null ? scrubTime : baseTime;
  const total =
    isNarrationActive && duration > 0 ? duration : episode.durationSec || 0;
  const progressPct = total > 0 ? Math.min(100, (displayTime / total) * 100) : 0;
  const effectiveVolume = isMuted ? 0 : volume;
  const volumePct = Math.min(100, Math.max(0, effectiveVolume * 100));

  const playLabel = isNarrationPlaying
    ? '暂停朗读'
    : isNarrationActive && displayTime > 0
      ? '继续朗读'
      : '播放朗读';

  const handleToggleNarration = () => {
    if (!isNarrationActive) {
      playEpisode(episode);
    } else {
      togglePlay();
    }
  };

  const handleSeek = (val: number) => {
    if (!isNarrationActive) {
      playEpisode(episode, val);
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
      aria-label="朗读控条"
      data-testid="narration-bookmark-bar"
      className={`rounded-xl border bg-white/[0.04] backdrop-blur-md transition-colors ${
        isNarrationPlaying ? 'border-[#D4AF6A]/40' : 'border-white/12'
      } ${compact ? 'px-3.5 py-3' : 'px-4 py-3.5 sm:px-5'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <Waveform
            size={14}
            weight="bold"
            className={isNarrationPlaying ? 'text-[#D4AF6A]' : 'text-[#F5F2EB]/65'}
          />
          <span className="font-medium text-[#F5F2EB]">听 Being 朗读</span>
          <span className="font-num-tabular text-[11px] text-[#F5F2EB]/48">
            {formatTime(displayTime)} / {formatTime(total)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative inline-flex items-center">
            <select
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              aria-label="朗读倍速"
              className="h-7 cursor-pointer appearance-none rounded-full border border-white/16 bg-white/[0.05] pl-3 pr-6 font-num-tabular text-[11px] font-medium text-[#F5F2EB] transition-colors hover:border-white/40 focus:border-white/50 focus:outline-none"
            >
              {PLAYBACK_RATES.map((r) => (
                <option key={r} value={r} className="bg-[#12141A] text-[#F5F2EB]">
                  {r}x
                </option>
              ))}
            </select>
            <CaretDown
              size={10}
              weight="bold"
              aria-hidden="true"
              className="pointer-events-none absolute right-2 text-[#F5F2EB]/60"
            />
          </div>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? '取消静音' : '静音'}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/16 bg-white/[0.04] text-[#F5F2EB]/68 transition-colors hover:border-white/40 hover:text-[#F5F2EB]"
          >
            {isMuted || volume === 0 ? <SpeakerSlash size={13} /> : <SpeakerHigh size={13} />}
          </button>

          {!compact && (
            <div className="group relative hidden h-6 w-14 items-center sm:flex">
              <div className="h-[2px] w-full rounded-full bg-white/16">
                <div
                  className="h-full rounded-full bg-[#F5F2EB]"
                  style={{ width: `${volumePct}%` }}
                />
              </div>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F5F2EB] transition-transform group-hover:scale-125"
                style={{ left: `${volumePct}%` }}
              />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={effectiveVolume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="音量"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
          )}
        </div>
      </div>

      {/* 主操作 + 2px 象牙白进度丝线 */}
      <div className="mt-3 flex items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={() => (isNarrationActive ? seekDelta(-15) : handleSeek(0))}
          aria-label="朗读后退 15 秒"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/16 bg-white/[0.04] text-[#F5F2EB]/72 transition-colors hover:border-white/42 hover:text-[#F5F2EB]"
        >
          <Rewind size={13} weight="bold" />
        </button>

        <button
          type="button"
          onClick={handleToggleNarration}
          aria-label={playLabel}
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#F5F2EB] pl-2 pr-3.5 text-xs font-medium text-[#0E0F12] shadow-[0_6px_18px_-6px_rgba(245,242,235,0.4)] transition-all hover:bg-white active:scale-[0.98]"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0E0F13] text-[#F5F2EB]">
            {isNarrationPlaying ? (
              <Pause size={10} weight="fill" />
            ) : (
              <Play size={10} weight="fill" className="translate-x-[0.5px]" />
            )}
          </span>
          <span>
            {isNarrationPlaying ? '暂停' : isNarrationActive && displayTime > 0 ? '继续' : '听我读'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => (isNarrationActive ? seekDelta(15) : handleSeek(15))}
          aria-label="朗读快进 15 秒"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/16 bg-white/[0.04] text-[#F5F2EB]/72 transition-colors hover:border-white/42 hover:text-[#F5F2EB]"
        >
          <FastForward size={13} weight="bold" />
        </button>

        <div className="group relative flex h-6 min-w-0 flex-1 items-center">
          <div className="h-[2px] w-full rounded-full bg-white/14">
            <div
              className="h-full rounded-full bg-[#F5F2EB] transition-[width] duration-75"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F5F2EB] shadow-[0_0_8px_rgba(245,242,235,0.6)] transition-transform group-hover:scale-125"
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
            aria-label="拖动朗读进度"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
      </div>

      {isNarrationActive && isLoadingAudio && (
        <p className="mt-2 text-[11px] text-[#F5F2EB]/50">正在缓冲朗读音频...</p>
      )}
      {isNarrationActive && audioError && (
        <p className="mt-2 text-[11px] text-[#E68A8A]">{audioError}</p>
      )}
    </section>
  );
}
