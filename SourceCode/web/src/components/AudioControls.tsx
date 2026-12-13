import {
  FastForward,
  MusicNotes,
  Pause,
  Play,
  Repeat,
  Rewind,
  SpeakerHigh,
  SpeakerSlash,
  Waveform,
} from '@phosphor-icons/react';
import type React from 'react';
import { useRef, useState } from 'react';
import { ENABLE_COMPANION_MUSIC, PLAYBACK_RATES, usePlayer } from '../context/PlayerContext';
import { formatTime } from '../lib/media';
import type { Chapter, EpisodeItem } from '../types/podcast';
import { AcousticParticleField } from './AcousticParticleField';
import type { BeamFocusState } from './InteractiveSpotlight';

interface AudioControlsProps {
  episode: EpisodeItem;
  chapters?: Chapter[];
  beamFocusRef?: React.RefObject<BeamFocusState>;
  lampOn?: boolean;
}

export function AudioControls({
  episode,
  beamFocusRef,
  lampOn = true,
}: AudioControlsProps) {
  const {
    currentEpisode,
    trackMode,
    isMusicLoop,
    isPlaying,
    isLoadingAudio,
    audioError,
    currentTime,
    duration,
    playbackRate,
    volume,
    isMuted,
    analyserRef,
    playEpisode,
    switchTrackMode,
    toggleMusicLoop,
    togglePlay,
    seek,
    seekDelta,
    setPlaybackRate,
    setVolume,
    toggleMute,
  } = usePlayer();

  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const isScrubbingRef = useRef(false);

  const isThisEpisode = currentEpisode?.slug === episode.slug;
  const isMusicMode = ENABLE_COMPANION_MUSIC && isThisEpisode && trackMode === 'music';
  const hasPlayableMusic = Boolean(episode.themeSong?.audioUrl);
  const musicUnavailable = isMusicMode && !hasPlayableMusic;

  const baseTime = isThisEpisode && !musicUnavailable ? currentTime : 0;
  const displayTime = scrubTime !== null && !musicUnavailable ? scrubTime : baseTime;
  const primaryPlayLabel = isThisEpisode && isPlaying && !musicUnavailable
    ? '暂停'
    : isThisEpisode && displayTime > 0
      ? '继续'
      : '播放';
  const total = musicUnavailable
    ? 0
    : (isThisEpisode && duration > 0
        ? duration
        : isMusicMode
          ? episode.themeSong?.durationSec || 0
          : episode.durationSec) || 0;
  const progressPct = total > 0 ? Math.min(100, (displayTime / total) * 100) : 0;

  const handlePrimaryPlay = () => {
    if (musicUnavailable) return;
    if (!isThisEpisode) {
      playEpisode(episode, 0);
    } else {
      togglePlay();
    }
  };

  const handleSeek = (val: number) => {
    if (musicUnavailable) return;
    if (!isThisEpisode) {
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
    <>
      {/* 动效随朗读 / 音乐声道切换，盲听态保持完整亮度 */}
      <div className="mx-auto mt-5 w-full max-w-4xl shrink-0 px-4 sm:px-9 lg:px-12">
        <AcousticParticleField
          isPlaying={isThisEpisode && isPlaying && !musicUnavailable}
          progressPct={progressPct}
          analyserRef={analyserRef}
          beamFocusRef={beamFocusRef}
          lampOn={lampOn}
          mode={isMusicMode ? 'music' : 'narration'}
        />
      </div>

      {/* 盲听态下控件柔和退暗，悬停或聚焦立即恢复 */}
      <section
        aria-label="播放器控件"
        className="sticky bottom-0 z-[25] order-last -mr-9 shrink-0 border-t border-white/10 bg-[#141313]/95 sm:-mr-6 lg:static lg:order-none lg:mr-0 lg:border-0 lg:bg-transparent"
      >
        <div
          className={`mx-auto w-full max-w-4xl space-y-1.5 px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] transition-opacity duration-500 sm:px-9 lg:space-y-3 lg:px-12 lg:pt-3 lg:pb-4 ${
            lampOn ? 'opacity-100' : 'opacity-30 hover:opacity-100 focus-within:opacity-100'
          }`}
        >
          <div className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 lg:block lg:space-y-1.5 ${musicUnavailable ? 'opacity-35' : ''}`}>
            <div className="group relative col-start-2 row-start-1 flex h-7 items-center lg:h-5">
              <div className="relative h-[2px] w-full overflow-hidden rounded-full bg-white/[0.12]">
                <div
                  className="h-full rounded-full bg-white/90 transition-[width] duration-75"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {!musicUnavailable && isThisEpisode && isPlaying && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 h-1.5 w-1.5 rounded-full bg-[#FFFDF8] shadow-[0_0_8px_rgba(255,253,248,0.85)] transition-opacity group-hover:opacity-0 progress-pinpoint-breath"
                  style={{ left: `${progressPct}%` }}
                />
              )}

              {!musicUnavailable && (
                <span
                  className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-0 shadow-[0_0_10px_rgba(255,255,255,0.85)] transition-opacity group-hover:opacity-100"
                  style={{ left: `${progressPct}%` }}
                />
              )}

              <input
                type="range"
                min={0}
                max={total || 1}
                step={0.1}
                disabled={musicUnavailable}
                value={Math.min(displayTime, total || 1)}
                onPointerDown={() => {
                  isScrubbingRef.current = true;
                }}
                onTouchStart={() => {
                  isScrubbingRef.current = true;
                }}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (isScrubbingRef.current) {
                    setScrubTime(val);
                  } else {
                    handleSeek(val);
                  }
                }}
                onPointerUp={(e) => commitScrub(Number((e.currentTarget as HTMLInputElement).value))}
                onTouchEnd={(e) => commitScrub(Number((e.currentTarget as HTMLInputElement).value))}
                onPointerCancel={() => commitScrub()}
                onBlur={() => commitScrub()}
                aria-label="拖动音频进度"
                className={`absolute inset-0 h-full w-full opacity-0 ${
                  musicUnavailable ? 'cursor-not-allowed' : 'cursor-pointer'
                }`}
              />
            </div>

            <div className="contents lg:flex lg:items-center lg:justify-between">
              <span className="col-start-1 row-start-1 font-mono-tabular text-[11px] text-[#DCE3EE]">
                {formatTime(displayTime)}
              </span>
              <span className="col-start-3 row-start-1 font-mono-tabular text-[11px] text-[#7B818E]">
                {formatTime(total)}
              </span>
            </div>
          </div>

          <div data-testid="playback-actions" className="flex flex-nowrap items-center justify-between gap-1 sm:gap-2">
            <div className="flex flex-nowrap items-center gap-1 sm:gap-2">
              <button
                type="button"
                disabled={musicUnavailable}
                onClick={() => (isThisEpisode ? seekDelta(-15) : handleSeek(0))}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[#C9CDD6] transition-colors hover:border-white/30 hover:bg-white/[0.08] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:bg-white/[0.03] disabled:hover:text-[#C9CDD6]"
                aria-label="后退 15 秒"
              >
                <Rewind size={15} weight="bold" />
              </button>

              <button
                type="button"
                disabled={musicUnavailable}
                onClick={handlePrimaryPlay}
                aria-label={primaryPlayLabel}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-full bg-[#F5F3EF] text-sm font-semibold text-[#111010] shadow-[0_8px_28px_-8px_rgba(255,255,255,0.45)] transition-all hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none disabled:hover:bg-[#F5F3EF] sm:h-10 sm:w-auto sm:px-5"
              >
                {isThisEpisode && isPlaying && !musicUnavailable ? (
                  <Pause size={15} weight="fill" />
                ) : (
                  <Play size={15} weight="fill" />
                )}
                <span className="hidden sm:inline">{primaryPlayLabel}</span>
              </button>

              <button
                type="button"
                disabled={musicUnavailable}
                onClick={() => (isThisEpisode ? seekDelta(15) : handleSeek(15))}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[#C9CDD6] transition-colors hover:border-white/30 hover:bg-white/[0.08] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:bg-white/[0.03] disabled:hover:text-[#C9CDD6]"
                aria-label="快进 15 秒"
              >
                <FastForward size={15} weight="bold" />
              </button>

              {/* 方案 1A：主控条内双态声道切换钮 */}
              {ENABLE_COMPANION_MUSIC &&
                (!isMusicMode ? (
                  <button
                    type="button"
                    onClick={() =>
                      switchTrackMode('music', { episode, autoplay: hasPlayableMusic })
                    }
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.03] text-xs font-medium text-[#DCE3EE] transition-colors hover:border-white/35 hover:bg-white/[0.08] hover:text-white active:scale-[0.98] min-[360px]:w-auto min-[360px]:px-2.5 sm:px-3.5"
                    aria-label="切换至同情绪音乐"
                  >
                    <MusicNotes size={14} weight="bold" />
                    <span className="hidden min-[360px]:inline lg:hidden">音乐</span>
                    <span className="hidden lg:inline">同情绪音乐</span>
                    {episode.themeSong?.title && (
                      <span className="hidden max-w-[140px] truncate text-[#9AA3B5] lg:inline">
                        · {episode.themeSong.title}
                      </span>
                    )}
                  </button>
                ) : (
                  <div
                    role="group"
                    aria-label="声道切换"
                    className="inline-flex h-9 shrink-0 items-center rounded-full border border-white/15 bg-white/[0.03] p-0.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => switchTrackMode('narration', { episode })}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full px-1.5 font-medium text-[#9AA3B5] transition-colors hover:text-white min-[360px]:px-2"
                    >
                      <Waveform size={13} weight="bold" className="hidden min-[360px]:block" />
                      <span>朗读</span>
                    </button>
                    <span
                      aria-current="true"
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.14] px-1.5 font-medium text-white min-[360px]:px-2"
                    >
                      <MusicNotes size={13} weight="fill" className="hidden min-[360px]:block" />
                      <span>音乐</span>
                    </span>
                  </div>
                ))}
            </div>

            <div className="flex flex-nowrap items-center gap-1 sm:gap-2">
              {isMusicMode ? (
                <button
                  type="button"
                  disabled={musicUnavailable}
                  onClick={toggleMusicLoop}
                  aria-pressed={isMusicLoop}
                  aria-label={isMusicLoop ? '关闭单曲循环' : '开启单曲循环'}
                  title={isMusicLoop ? '单曲循环已开启' : '单曲循环'}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                    isMusicLoop && !musicUnavailable
                      ? 'border-white/35 bg-white/[0.12] text-white'
                      : 'border-white/10 bg-white/[0.03] text-[#C9CDD6] hover:border-white/30 hover:text-white'
                  }`}
                >
                  <Repeat size={15} weight={isMusicLoop ? 'bold' : 'regular'} />
                </button>
              ) : (
                <select
                  value={playbackRate}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                  aria-label="播放倍速"
                  className="h-9 w-12 shrink-0 cursor-pointer rounded-full border border-white/10 bg-white/[0.03] px-1.5 font-mono-tabular text-[11px] font-medium text-[#F5F6F8] transition-colors hover:border-white/25 focus:border-white/50 focus:outline-none sm:w-auto sm:px-3 sm:text-xs"
                >
                  {PLAYBACK_RATES.map((r) => (
                    <option key={r} value={r} className="bg-[#161514] text-[#F5F3EF]">
                      {r}x
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={toggleMute}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[#C9CDD6] transition-colors hover:border-white/30 hover:text-white"
                aria-label={isMuted ? '取消静音' : '静音'}
              >
                {isMuted || volume === 0 ? <SpeakerSlash size={15} /> : <SpeakerHigh size={15} />}
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="音量"
                className="hidden h-1 w-16 cursor-pointer accent-white sm:block"
              />
            </div>
          </div>

          {musicUnavailable ? (
            <p className="text-xs tracking-[0.02em] text-[#9AA3B5]">这个节目暂没有音乐表达</p>
          ) : (
            <>
              {isThisEpisode && isLoadingAudio && (
                <p className="text-xs text-[#9AA3B5]">正在缓冲音频流...</p>
              )}
              {isThisEpisode && audioError && (
                <p className="text-xs text-rose-400">{audioError}</p>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
