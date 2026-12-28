import {
  CaretDown,
  FastForward,
  MusicNotes,
  Pause,
  Play,
  Repeat,
  RepeatOnce,
  Rewind,
  SkipBack,
  SkipForward,
  SpeakerHigh,
  SpeakerSlash,
  Waveform,
} from '@phosphor-icons/react';
import { memo, useRef, useState } from 'react';
import {
  MUSIC_LOOP_META,
  PLAYBACK_RATES,
  usePlayer,
  usePlayerTime,
  type TrackMode,
} from '../context/PlayerContext';
import { formatPadNumber, formatTime } from '../lib/media';
import type { EpisodeItem } from '../types/podcast';

interface UnifiedTrackConsoleProps {
  episode: EpisodeItem;
  albumQueue: EpisodeItem[];
  selectedTrack: TrackMode;
  onSelectTrack: (mode: TrackMode) => void;
  onStartMusic?: () => void;
  onStartNarration?: () => void;
  onStepMusicTrack?: (step: -1 | 1) => void;
  compact?: boolean;
}

interface ConsoleProgressTrackProps {
  isSelectedTrackLoaded: boolean;
  fallbackTime?: number;
  total: number;
  isMusicTab: boolean;
  onSeek: (val: number) => void;
}

const ConsoleProgressTrack = memo(function ConsoleProgressTrack({
  isSelectedTrackLoaded,
  fallbackTime = 0,
  total,
  isMusicTab,
  onSeek,
}: ConsoleProgressTrackProps) {
  const currentTime = usePlayerTime();
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const isScrubbingRef = useRef(false);

  const baseTime = isSelectedTrackLoaded ? currentTime : fallbackTime;
  const displayTime = scrubTime !== null ? scrubTime : baseTime;
  const progressRatio = total > 0 ? Math.min(1, Math.max(0, displayTime / total)) : 0;
  const progressPct = progressRatio * 100;

  const commitScrub = (explicitVal?: number) => {
    if (!isScrubbingRef.current && scrubTime === null) return;
    const target = explicitVal ?? scrubTime;
    isScrubbingRef.current = false;
    setScrubTime(null);
    if (typeof target === 'number' && Number.isFinite(target)) {
      onSeek(target);
    }
  };

  return (
    <div className="mt-3">
      <div className="group relative flex h-5 w-full items-center">
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/14">
          <div
            className="h-full w-full origin-left rounded-full bg-[#F5F2EB] will-change-transform"
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-full will-change-transform"
          style={{ transform: `translate3d(${progressPct}%, 0, 0)` }}
        >
          <span className="absolute top-1/2 left-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F5F2EB] shadow-[0_0_8px_rgba(245,242,235,0.65)] transition-transform group-hover:scale-125" />
        </span>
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
            else onSeek(val);
          }}
          onPointerUp={(e) => commitScrub(Number(e.currentTarget.value))}
          onTouchEnd={(e) => commitScrub(Number(e.currentTarget.value))}
          onPointerCancel={() => commitScrub()}
          onBlur={() => commitScrub()}
          aria-label={isMusicTab ? '拖动原声曲进度' : '拖动朗读进度'}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
      <div className="mt-0.5 flex items-center justify-between font-num-tabular text-[10.5px] text-[#F5F2EB]/48">
        <span>{formatTime(displayTime)}</span>
        <span>{formatTime(total)}</span>
      </div>
    </div>
  );
});

/**
 * 单篇统一暗房双轨控台（桌面左驻留舞台与窄屏通用）：
 * 将「听我读」与「同情绪原声曲」收束至同一套精工暗房控台，
 * 共享主控微胶囊、2px 象牙白精密进度丝线与音量控制，消除左右割裂感。
 */
export const UnifiedTrackConsole = memo(function UnifiedTrackConsole({
  episode,
  albumQueue,
  selectedTrack,
  onSelectTrack,
  onStartMusic,
  onStartNarration,
  onStepMusicTrack,
  compact = false,
}: UnifiedTrackConsoleProps) {
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    musicLoopMode,
    isLoadingAudio,
    audioError,
    hasPlaybackProgress,
    duration,
    playbackRate,
    volume,
    isMuted,
    hasPrevAlbumTrack,
    hasNextAlbumTrack,
    savedNarrationMap,
    playEpisode,
    restartEpisodeNarration,
    playAlbumTrack,
    playPrevAlbumTrack,
    playNextAlbumTrack,
    switchTrackMode,
    cycleMusicLoopMode,
    togglePlay,
    seek,
    seekDelta,
    setPlaybackRate,
    setVolume,
    toggleMute,
  } = usePlayer();

  const song = episode.themeSong;
  const hasPlayableSong = Boolean(song?.audioUrl);
  const isThisEpisode = currentEpisode?.slug === episode.slug;
  const isMusicActive = isThisEpisode && trackMode === 'music';
  const isMusicPlaying = isMusicActive && isPlaying;
  const isNarrationActive = isThisEpisode && trackMode === 'narration';
  const isNarrationPlaying = isNarrationActive && isPlaying;

  const isMusicTab = selectedTrack === 'music';
  const isSelectedTrackLoaded = isMusicTab ? isMusicActive : isNarrationActive;
  const isSelectedTrackPlaying = isMusicTab ? isMusicPlaying : isNarrationPlaying;
  const savedNarration = savedNarrationMap[episode.slug];
  const savedNarrationTime = savedNarration?.time || 0;
  const hasResumableNarration =
    savedNarrationTime > 0 || (isNarrationActive && hasPlaybackProgress);

  const total = isMusicTab
    ? hasPlayableSong
      ? isMusicActive && duration > 0
        ? duration
        : song?.durationSec || 0
      : 0
    : isNarrationActive && duration > 0
      ? duration
      : episode.durationSec || 0;

  const effectiveVolume = isMuted ? 0 : volume;
  const volumePct = Math.min(100, Math.max(0, effectiveVolume * 100));
  const queueIndex = albumQueue.findIndex((item) => item.slug === episode.slug);
  const canWrapQueue = musicLoopMode !== 'off' && albumQueue.length > 1;
  const canStepPrev = onStepMusicTrack
    ? canWrapQueue
      ? queueIndex >= 0
      : queueIndex > 0
    : hasPrevAlbumTrack && isMusicActive;
  const canStepNext = onStepMusicTrack
    ? canWrapQueue
      ? queueIndex >= 0
      : queueIndex >= 0 && queueIndex < albumQueue.length - 1
    : hasNextAlbumTrack && isMusicActive;
  const loopMeta = MUSIC_LOOP_META[musicLoopMode];

  const playAriaLabel = isMusicTab
    ? isMusicPlaying
      ? '暂停原声曲'
      : '播放原声曲'
    : isNarrationPlaying
      ? '暂停朗读'
      : hasResumableNarration
        ? '继续朗读'
        : '播放朗读';

  const playButtonText = isMusicTab
    ? isMusicPlaying
      ? '暂停原声'
      : '播放原声'
    : isNarrationPlaying
      ? '暂停朗读'
      : hasResumableNarration
        ? '继续朗读'
        : '听我读';

  const resumeBadgeTime =
    !isMusicTab && !isNarrationPlaying && savedNarrationTime > 0
      ? formatTime(savedNarrationTime)
      : '';

  const handleSelectTab = (target: TrackMode) => {
    onSelectTrack(target);
    if (isThisEpisode && trackMode !== target && !isPlaying) {
      switchTrackMode(target, {
        episode,
        autoplay: false,
        albumQueue,
        albumSession: target === 'music',
      });
    }
  };

  const handleTogglePrimaryPlay = () => {
    if (isMusicTab) {
      if (!hasPlayableSong) return;
      if (!isMusicActive) {
        onStartMusic?.();
        playAlbumTrack(episode, { queue: albumQueue });
      } else {
        if (!isPlaying) onStartMusic?.();
        togglePlay();
      }
      return;
    }

    if (!isNarrationActive) {
      onStartNarration?.();
      playEpisode(episode);
    } else {
      if (!isPlaying) onStartNarration?.();
      togglePlay();
    }
  };

  const handleSeek = (val: number) => {
    if (isMusicTab) {
      if (!hasPlayableSong) return;
      if (!isMusicActive) {
        onStartMusic?.();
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
      return;
    }

    if (!isNarrationActive) {
      onStartNarration?.();
      playEpisode(episode, val);
    } else {
      seek(val);
    }
  };

  return (
    <section
      aria-label="统一双轨播放控台"
      data-testid="unified-track-console"
      data-console-track={selectedTrack}
      className={`rounded-2xl border bg-[#101218]/92 transition-colors duration-300 shadow-[0_24px_58px_-24px_rgba(0,0,0,0.88)] lg:bg-[#101218]/68 lg:backdrop-blur-xl ${
        isSelectedTrackPlaying ? 'border-[#D4AF6A]/38' : 'border-white/[0.11]'
      } ${compact ? 'p-3.5' : 'p-4 sm:p-[18px]'}`}
    >
      {/* 1. 顶部平等双轨切换胶囊：听我读 / 同情绪原声曲 */}
      <div
        role="tablist"
        aria-label="播放声道切换"
        className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.07] bg-white/[0.03] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isMusicTab}
          data-testid="console-tab-narration"
          onClick={() => handleSelectTab('narration')}
          className={`flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-all ${
            !isMusicTab
              ? 'bg-white/[0.11] text-[#F8F6F0] shadow-[inset_0_0_0_1px_rgba(245,242,235,0.16)]'
              : 'text-[#F5F2EB]/56 hover:bg-white/[0.04] hover:text-[#F5F2EB]/85'
          }`}
        >
          <span
            className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
              isNarrationPlaying
                ? 'bg-[#F5F2EB] text-[#0E0F12]'
                : !isMusicTab
                  ? 'bg-white/[0.12] text-[#D4AF6A]'
                  : 'bg-white/[0.06] text-[#F5F2EB]/60'
            }`}
          >
            <Waveform size={12} weight="bold" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium leading-tight">听我读</p>
            <p className="mt-0.5 truncate font-num-tabular text-[10px] leading-none text-[#F5F2EB]/46">
              {formatTime(episode.durationSec)}
            </p>
          </div>
          {isNarrationPlaying && (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF6A] shadow-[0_0_8px_rgba(212,175,106,0.9)]"
            />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={isMusicTab}
          data-testid="console-tab-music"
          onClick={() => handleSelectTab('music')}
          className={`flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-all ${
            isMusicTab
              ? 'bg-white/[0.11] text-[#F8F6F0] shadow-[inset_0_0_0_1px_rgba(245,242,235,0.16)]'
              : 'text-[#F5F2EB]/56 hover:bg-white/[0.04] hover:text-[#F5F2EB]/85'
          }`}
        >
          <span
            className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
              isMusicPlaying
                ? 'bg-[#F5F2EB] text-[#0E0F12]'
                : isMusicTab
                  ? 'bg-white/[0.12] text-[#D4AF6A]'
                  : 'bg-white/[0.06] text-[#F5F2EB]/60'
            }`}
          >
            <MusicNotes size={12} weight="bold" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-editorial text-xs font-medium leading-tight">
              {song?.title ? `《${song.title}》` : '原声曲'}
            </p>
            <p className="mt-0.5 truncate font-num-tabular text-[10px] leading-none text-[#F5F2EB]/46">
              {hasPlayableSong && song?.durationSec ? formatTime(song.durationSec) : '暂无原声'}
            </p>
          </div>
          {isMusicPlaying && (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF6A] shadow-[0_0_8px_rgba(212,175,106,0.9)]"
            />
          )}
        </button>
      </div>

      {/* 2. 当前声道题眉 + 共享静音／音量调节 */}
      <div className="mt-3.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-num-tabular text-[10px] uppercase tracking-[0.2em] text-[#D4AF6A]/82">
            {isMusicTab
              ? `TRACK ${formatPadNumber(episode.episodeNumber)} · ORIGINAL`
              : `VOICE ${formatPadNumber(episode.episodeNumber)} · NARRATION`}
          </p>
          <p className="mt-0.5 truncate font-editorial text-[14.5px] font-medium text-[#F6F4EE]">
            {isMusicTab
              ? song?.title
                ? `《${song.title}》`
                : '同情绪原声曲'
              : 'Being 声音朗读'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? '取消静音' : '静音'}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/14 bg-white/[0.04] text-[#F5F2EB]/68 transition-colors hover:border-white/38 hover:text-[#F5F2EB]"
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

      {/* 3. 2px 象牙白精密进度丝线 */}
      {isMusicTab && !hasPlayableSong ? (
        <p className="mt-3 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-[#F5F2EB]/50">
          这一篇暂时没有配套原声曲音频
        </p>
      ) : (
        <ConsoleProgressTrack
          isSelectedTrackLoaded={isSelectedTrackLoaded}
          fallbackTime={!isMusicTab ? savedNarrationTime : 0}
          total={total}
          isMusicTab={isMusicTab}
          onSeek={handleSeek}
        />
      )}

      {/* 4. 主控操作行 + 声道专属上下文小工具 */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {!isMusicTab ? (
            <button
              type="button"
              onClick={() => (isNarrationActive ? seekDelta(-15) : handleSeek(0))}
              aria-label="朗读后退 15 秒"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/14 bg-white/[0.04] text-[#F5F2EB]/72 transition-colors hover:border-white/40 hover:text-[#F5F2EB]"
            >
              <Rewind size={13} weight="bold" />
            </button>
          ) : (
            albumQueue.length > 1 && (
              <button
                type="button"
                disabled={!canStepPrev}
                onClick={() => (onStepMusicTrack ? onStepMusicTrack(-1) : playPrevAlbumTrack())}
                aria-label="上一首原声曲"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/14 bg-white/[0.04] text-[#F5F2EB]/72 transition-colors hover:border-white/40 hover:text-[#F5F2EB] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <SkipBack size={13} weight="fill" />
              </button>
            )
          )}

          <button
            type="button"
            disabled={isMusicTab && !hasPlayableSong}
            onClick={handleTogglePrimaryPlay}
            aria-label={playAriaLabel}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-full bg-[#F5F2EB] pl-2 pr-4 text-xs font-medium text-[#0E0F12] shadow-[0_8px_22px_-8px_rgba(245,242,235,0.48)] transition-all hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0E0F13] text-[#F5F2EB]">
              {isSelectedTrackPlaying ? (
                <Pause size={10} weight="fill" />
              ) : (
                <Play size={10} weight="fill" className="translate-x-[0.5px]" />
              )}
            </span>
            <span>{playButtonText}</span>
            {resumeBadgeTime && (
              <span
                data-testid="console-resume-time"
                className="font-num-tabular text-[10.5px] opacity-68"
              >
                · {resumeBadgeTime}
              </span>
            )}
          </button>

          {!isMusicTab ? (
            <button
              type="button"
              onClick={() => (isNarrationActive ? seekDelta(15) : handleSeek(15))}
              aria-label="朗读快进 15 秒"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/14 bg-white/[0.04] text-[#F5F2EB]/72 transition-colors hover:border-white/40 hover:text-[#F5F2EB]"
            >
              <FastForward size={13} weight="bold" />
            </button>
          ) : (
            albumQueue.length > 1 && (
              <button
                type="button"
                disabled={!canStepNext}
                onClick={() => (onStepMusicTrack ? onStepMusicTrack(1) : playNextAlbumTrack())}
                aria-label="下一首原声曲"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/14 bg-white/[0.04] text-[#F5F2EB]/72 transition-colors hover:border-white/40 hover:text-[#F5F2EB] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <SkipForward size={13} weight="fill" />
              </button>
            )
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isMusicTab && hasResumableNarration && (
            <button
              type="button"
              onClick={() => {
                onStartNarration?.();
                restartEpisodeNarration(episode);
              }}
              data-testid="restart-narration-btn"
              aria-label="从头播放朗读"
              title="清除断点并从 00:00 重头朗读"
              className="inline-flex h-8 shrink-0 items-center rounded-full border border-white/12 bg-white/[0.03] px-2.5 text-[11px] font-medium text-[#F5F2EB]/66 transition-colors hover:border-[#D4AF6A]/48 hover:text-[#F5F2EB]"
            >
              重头
            </button>
          )}
          {!isMusicTab ? (
            <div className="relative inline-flex items-center">
              <select
                value={playbackRate}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                aria-label="朗读倍速"
                className="h-8 cursor-pointer appearance-none rounded-full border border-white/14 bg-white/[0.04] pl-3 pr-6 font-num-tabular text-[11px] font-medium text-[#F5F2EB] transition-colors hover:border-white/38 focus:border-white/50 focus:outline-none"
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
          ) : (
            <button
              type="button"
              disabled={!hasPlayableSong}
              onClick={cycleMusicLoopMode}
              data-testid="console-loop-btn"
              data-loop-mode={musicLoopMode}
              aria-pressed={musicLoopMode !== 'off'}
              aria-label={loopMeta.ariaLabel}
              title={loopMeta.title}
              className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                hasPlayableSong && musicLoopMode === 'one'
                  ? 'border-[#F5F2EB] bg-[#F5F2EB] text-[#0E0F12]'
                  : hasPlayableSong && musicLoopMode === 'list'
                    ? 'border-[#D4AF6A]/48 bg-[#D4AF6A]/12 text-[#F3D89E] hover:border-[#D4AF6A]/80 hover:bg-[#D4AF6A]/20'
                    : 'border-white/14 bg-white/[0.04] text-[#F5F2EB]/45 hover:border-white/40 hover:text-[#F5F2EB]'
              }`}
            >
              {musicLoopMode === 'one' ? (
                <RepeatOnce size={13} weight="bold" />
              ) : (
                <Repeat size={13} weight={musicLoopMode === 'list' ? 'bold' : 'regular'} />
              )}
            </button>
          )}
        </div>
      </div>

      {isSelectedTrackLoaded && isLoadingAudio && (
        <p className="mt-2.5 text-[11px] text-[#F5F2EB]/50">
          {isMusicTab ? '正在缓冲原声曲音频...' : '正在缓冲朗读音频...'}
        </p>
      )}
      {isSelectedTrackLoaded && audioError && (
        <p className="mt-2.5 text-[11px] text-[#E68A8A]">{audioError}</p>
      )}
    </section>
  );
});
