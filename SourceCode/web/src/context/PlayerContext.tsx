import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { resolveMediaUrl } from '../lib/media';
import type { EpisodeItem } from '../types/podcast';

export const PLAYBACK_RATES = [0.8, 1, 1.25, 1.5, 2] as const;

interface PlayerContextValue {
  currentEpisode: EpisodeItem | null;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  audioError: string | null;
  currentTime: number;
  duration: number;
  playbackRate: number;
  volume: number;
  isMuted: boolean;
  analyserRef: React.RefObject<AnalyserNode | null>;
  playEpisode: (episode: EpisodeItem, seekTo?: number) => void;
  selectEpisode: (episode: EpisodeItem) => void;
  loadEpisodeOnly: (episode: EpisodeItem) => void;
  togglePlay: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  seekDelta: (delta: number) => void;
  setPlaybackRate: (rate: number) => void;
  cyclePlaybackRate: () => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const [currentEpisode, setCurrentEpisode] = useState<EpisodeItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [volume, setVolumeState] = useState(0.95);
  const [isMuted, setIsMuted] = useState(false);

  // Initialize hidden <audio> element once with CORS support for Web Audio analyser
  useEffect(() => {
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'metadata';
    audio.volume = volume;
    audioRef.current = audio;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(audio.duration || 0);
    };
    const onWaiting = () => setIsLoadingAudio(true);
    const onCanPlay = () => {
      setIsLoadingAudio(false);
      setAudioError(null);
      if (pendingSeekRef.current !== null) {
        audio.currentTime = pendingSeekRef.current;
        setCurrentTime(pendingSeekRef.current);
        pendingSeekRef.current = null;
      }
    };
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };
    const onError = () => {
      setIsLoadingAudio(false);
      setIsPlaying(false);
      setAudioError('音频加载失败，请检查网络或文件是否存在。');
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.src = '';
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('error', onError);

      sourceNodeRef.current = null;
      analyserRef.current = null;
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  // High-frequency rAF loop while playing for smooth word-level transcript tracking
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      if (audioRef.current) {
        setCurrentTime(audioRef.current.currentTime);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const ensureAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.82;
        const source = ctx.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(ctx.destination);
        audioCtxRef.current = ctx;
        sourceNodeRef.current = source;
        analyserRef.current = analyser;
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // Fall back gracefully to native <audio> playback without Web Audio telemetry
    }
  }, []);

  const syncMediaSession = useCallback((ep: EpisodeItem) => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: ep.title,
      artist: 'Being',
      album: 'Being 声场',
      artwork: ep.coverUrl ? [{ src: resolveMediaUrl(ep.coverUrl) }] : [],
    });
  }, []);

  const loadSource = useCallback(
    (episode: EpisodeItem, autoplay: boolean, seekTo?: number) => {
      const audio = audioRef.current;
      if (!audio) return;

      const isSame = currentEpisode?.slug === episode.slug;
      setAudioError(null);

      if (!isSame) {
        setCurrentEpisode(episode);
        setDuration(episode.durationSec || 0);
        setCurrentTime(seekTo ?? 0);
        setIsLoadingAudio(autoplay);
        pendingSeekRef.current = seekTo ?? null;
        audio.src = resolveMediaUrl(episode.audioUrl);
        audio.playbackRate = playbackRate;
        audio.load();
        syncMediaSession(episode);
      } else if (typeof seekTo === 'number') {
        const clamped = Math.max(0, Math.min(seekTo, audio.duration || episode.durationSec || seekTo));
        audio.currentTime = clamped;
        setCurrentTime(clamped);
      }

      if (autoplay) {
        ensureAudioGraph();
        audio.play().catch(() => {
          setIsPlaying(false);
        });
      }
    },
    [currentEpisode?.slug, playbackRate, syncMediaSession, ensureAudioGraph]
  );

  const playEpisode = useCallback(
    (episode: EpisodeItem, seekTo?: number) => {
      loadSource(episode, true, seekTo);
    },
    [loadSource]
  );

  // 静默切换单集：暂停原有播放、加载目标元数据并归零进度，绝不自动调用 play()
  const selectEpisode = useCallback(
    (episode: EpisodeItem) => {
      if (currentEpisode?.slug === episode.slug) return;
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
      }
      setIsPlaying(false);
      loadSource(episode, false, 0);
    },
    [currentEpisode?.slug, loadSource]
  );

  const loadEpisodeOnly = useCallback(
    (episode: EpisodeItem) => {
      if (currentEpisode?.slug === episode.slug) return;
      loadSource(episode, false);
    },
    [currentEpisode?.slug, loadSource]
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentEpisode) return;
    if (audio.paused) {
      ensureAudioGraph();
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [currentEpisode, ensureAudioGraph]);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const seek = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio || !currentEpisode) return;
      const limit = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      const clamped = Math.max(0, Math.min(seconds, limit || seconds));
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [currentEpisode, duration]
  );

  const seekDelta = useCallback(
    (delta: number) => {
      const audio = audioRef.current;
      if (!audio || !currentEpisode) return;
      seek(audio.currentTime + delta);
    },
    [currentEpisode, seek]
  );

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  const cyclePlaybackRate = useCallback(() => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate as (typeof PLAYBACK_RATES)[number]);
    const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(next);
  }, [playbackRate, setPlaybackRate]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
  }, []);

  const toggleMute = useCallback(() => {
    if (!audioRef.current) return;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audioRef.current.muted = nextMuted;
  }, [isMuted]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.setActionHandler('play', () => {
      ensureAudioGraph();
      audioRef.current?.play();
    });
    navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
    navigator.mediaSession.setActionHandler('seekbackward', () => seekDelta(-15));
    navigator.mediaSession.setActionHandler('seekforward', () => seekDelta(15));
  }, [seekDelta, ensureAudioGraph]);

  return (
    <PlayerContext.Provider
      value={{
        currentEpisode,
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
        selectEpisode,
        loadEpisodeOnly,
        togglePlay,
        pause,
        seek,
        seekDelta,
        setPlaybackRate,
        cyclePlaybackRate,
        setVolume,
        toggleMute,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer 必须在 PlayerProvider 内使用');
  }
  return ctx;
}
