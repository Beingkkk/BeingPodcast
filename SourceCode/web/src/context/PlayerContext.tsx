import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { resolveMediaUrl } from '../lib/media';
import type { EpisodeItem } from '../types/podcast';

export const PLAYBACK_RATES = [0.8, 1, 1.25, 1.5, 2] as const;
export const ENABLE_COMPANION_MUSIC: boolean = true;
export type TrackMode = 'narration' | 'music';

interface SavedTrackPositions {
  narration: number;
  music: number;
}

interface SwitchTrackOptions {
  episode?: EpisodeItem;
  autoplay?: boolean;
}

interface PlayerContextValue {
  currentEpisode: EpisodeItem | null;
  trackMode: TrackMode;
  isMusicLoop: boolean;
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
  warmUpCurrentTrack: () => void;
  switchTrackMode: (mode: TrackMode, options?: SwitchTrackOptions) => void;
  toggleMusicLoop: () => void;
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
  const [trackMode, setTrackModeState] = useState<TrackMode>('narration');
  const [isMusicLoop, setIsMusicLoop] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [volume, setVolumeState] = useState(0.95);
  const [isMuted, setIsMuted] = useState(false);

  const currentEpisodeRef = useRef<EpisodeItem | null>(null);
  const trackModeRef = useRef<TrackMode>('narration');
  const playbackRateRef = useRef(1);
  const isMusicLoopRef = useRef(false);
  const savedPositionsRef = useRef<Record<string, SavedTrackPositions>>({});
  const lastCommittedTimeMsRef = useRef(0);

  const getSavedPos = (slug: string, mode: TrackMode): number =>
    savedPositionsRef.current[slug]?.[mode] ?? 0;

  const saveTrackPos = (slug: string | undefined, mode: TrackMode, pos: number) => {
    if (!slug) return;
    const prev = savedPositionsRef.current[slug] || { narration: 0, music: 0 };
    savedPositionsRef.current[slug] = {
      ...prev,
      [mode]: Number.isFinite(pos) && pos >= 0 ? pos : 0,
    };
  };

  // Initialize hidden <audio> element once with CORS support for Web Audio analyser
  useEffect(() => {
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'none';
    audio.volume = volume;
    audioRef.current = audio;

    const applyAudioModeSettings = () => {
      const isMusic = trackModeRef.current === 'music';
      audio.playbackRate = isMusic ? 1 : playbackRateRef.current;
      audio.loop = isMusic ? isMusicLoopRef.current : false;
    };

    const flushPendingSeek = () => {
      if (pendingSeekRef.current === null || audio.readyState < 1) return;
      const target = pendingSeekRef.current;
      const limit = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : target;
      const clamped = Math.max(0, Math.min(target, limit || target));
      pendingSeekRef.current = null;
      audio.currentTime = clamped;
      setCurrentTime(clamped);
      if (currentEpisodeRef.current) {
        saveTrackPos(currentEpisodeRef.current.slug, trackModeRef.current, clamped);
      }
    };

    const onPlay = () => {
      setIsPlaying(true);
      if (audio.readyState >= 3) {
        setIsLoadingAudio(false);
      }
    };
    const onPlaying = () => {
      setIsLoadingAudio(false);
      setAudioError(null);
    };
    const onPause = () => {
      setIsPlaying(false);
      setIsLoadingAudio(false);
      if (audio.getAttribute('src') && currentEpisodeRef.current) {
        saveTrackPos(currentEpisodeRef.current.slug, trackModeRef.current, audio.currentTime);
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      setIsLoadingAudio(false);
      setCurrentTime(audio.duration || 0);
      if (currentEpisodeRef.current) {
        saveTrackPos(currentEpisodeRef.current.slug, trackModeRef.current, 0);
      }
    };
    const onWaiting = () => {
      if (!audio.paused && Boolean(audio.getAttribute('src'))) {
        setIsLoadingAudio(true);
      }
    };
    const onStalled = () => {
      if (!audio.paused && Boolean(audio.getAttribute('src'))) {
        setIsLoadingAudio(true);
      }
    };
    const onCanPlay = () => {
      setIsLoadingAudio(false);
      setAudioError(null);
      applyAudioModeSettings();
      flushPendingSeek();
    };
    const onCanPlayThrough = () => {
      setIsLoadingAudio(false);
      setAudioError(null);
    };
    const onSeeked = () => {
      setIsLoadingAudio(false);
    };
    const onLoadedMetadata = () => {
      applyAudioModeSettings();
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
      flushPendingSeek();
    };
    const onTimeUpdate = () => {
      if (pendingSeekRef.current !== null) return;
      const now = performance.now();
      if (now - lastCommittedTimeMsRef.current >= 80 || audio.paused) {
        lastCommittedTimeMsRef.current = now;
        setCurrentTime(audio.currentTime);
      }
      if (audio.getAttribute('src') && currentEpisodeRef.current) {
        saveTrackPos(currentEpisodeRef.current.slug, trackModeRef.current, audio.currentTime);
      }
    };
    const onError = () => {
      if (!audio.getAttribute('src')) return;
      setIsLoadingAudio(false);
      setIsPlaying(false);
      setAudioError('音频加载失败，请检查网络或文件是否存在。');
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('stalled', onStalled);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('canplaythrough', onCanPlayThrough);
    audio.addEventListener('seeked', onSeeked);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('stalled', onStalled);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('canplaythrough', onCanPlayThrough);
      audio.removeEventListener('seeked', onSeeked);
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

  // 播放态按 ~12Hz 节流提交 currentTime，避免整棵 React 树 60fps 全量 diff
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = (now: number) => {
      if (audioRef.current && pendingSeekRef.current === null && now - lastCommittedTimeMsRef.current >= 80) {
        lastCommittedTimeMsRef.current = now;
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

  const syncMediaSession = useCallback((ep: EpisodeItem, mode: TrackMode = 'narration') => {
    if (!('mediaSession' in navigator)) return;
    const isMusic = mode === 'music';
    navigator.mediaSession.metadata = new MediaMetadata({
      title: isMusic ? ep.themeSong?.title || ep.title : ep.title,
      artist: 'Being',
      album: isMusic ? 'Being 声场 · 同情绪音乐' : 'Being 声场',
      artwork: ep.coverUrl ? [{ src: resolveMediaUrl(ep.coverUrl) }] : [],
    });
  }, []);

  const loadTrackSource = useCallback(
    (episode: EpisodeItem, mode: TrackMode, autoplay: boolean, seekTo?: number) => {
      const audio = audioRef.current;
      if (!audio) return;

      const prevSlug = currentEpisodeRef.current?.slug;
      const prevMode = trackModeRef.current;
      const hasLoadedSrc = Boolean(audio.getAttribute('src'));
      const isSameSource = prevSlug === episode.slug && prevMode === mode && hasLoadedSrc;

      currentEpisodeRef.current = episode;
      trackModeRef.current = mode;
      setCurrentEpisode(episode);
      setTrackModeState(mode);
      setAudioError(null);

      const rawUrl = mode === 'music' ? episode.themeSong?.audioUrl || '' : episode.audioUrl;
      const fallbackDuration =
        mode === 'music' ? episode.themeSong?.durationSec || 0 : episode.durationSec || 0;

      if (!rawUrl) {
        audio.pause();
        audio.loop = false;
        audio.removeAttribute('src');
        pendingSeekRef.current = null;
        setIsPlaying(false);
        setIsLoadingAudio(false);
        setDuration(0);
        setCurrentTime(0);
        syncMediaSession(episode, mode);
        return;
      }

      if (!isSameSource) {
        const targetSeek = seekTo ?? getSavedPos(episode.slug, mode);
        setDuration(fallbackDuration);
        setCurrentTime(targetSeek);
        pendingSeekRef.current = targetSeek > 0 ? targetSeek : null;

        if (autoplay) {
          setIsLoadingAudio(audio.readyState < 3);
          audio.preload = 'auto';
          audio.src = resolveMediaUrl(rawUrl);
          audio.playbackRate = mode === 'music' ? 1 : playbackRateRef.current;
          audio.loop = mode === 'music' ? isMusicLoopRef.current : false;
          audio.load();
        } else {
          // 仅选中/静默切集时不发起音频网络请求，释放可能存在的前一条音轨连接
          setIsLoadingAudio(false);
          if (hasLoadedSrc) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
          }
          audio.preload = 'none';
          audio.playbackRate = mode === 'music' ? 1 : playbackRateRef.current;
          audio.loop = mode === 'music' ? isMusicLoopRef.current : false;
        }
        syncMediaSession(episode, mode);
      } else {
        audio.playbackRate = mode === 'music' ? 1 : playbackRateRef.current;
        audio.loop = mode === 'music' ? isMusicLoopRef.current : false;
        if (typeof seekTo === 'number') {
          const limit =
            Number.isFinite(audio.duration) && audio.duration > 0
              ? audio.duration
              : fallbackDuration;
          const clamped = Math.max(0, Math.min(seekTo, limit || seekTo));
          if (audio.readyState >= 1) {
            pendingSeekRef.current = null;
            audio.currentTime = clamped;
          } else {
            pendingSeekRef.current = clamped;
          }
          setCurrentTime(clamped);
          saveTrackPos(episode.slug, mode, clamped);
        }
      }

      if (autoplay) {
        audio.preload = 'auto';
        ensureAudioGraph();
        audio.play().catch(() => {
          setIsPlaying(false);
        });
      }
    },
    [syncMediaSession, ensureAudioGraph]
  );

  const playEpisode = useCallback(
    (episode: EpisodeItem, seekTo?: number) => {
      const audio = audioRef.current;
      const prevEp = currentEpisodeRef.current;
      if (
        prevEp &&
        audio?.getAttribute('src') &&
        (prevEp.slug !== episode.slug || trackModeRef.current !== 'narration')
      ) {
        saveTrackPos(prevEp.slug, trackModeRef.current, audio.currentTime);
      }
      loadTrackSource(episode, 'narration', true, seekTo);
    },
    [loadTrackSource]
  );

  // 静默切换单集：保存原进度、暂停原声、切回默认朗读态并归零，绝不自动调用 play()
  const selectEpisode = useCallback(
    (episode: EpisodeItem) => {
      if (currentEpisodeRef.current?.slug === episode.slug && trackModeRef.current === 'narration') {
        return;
      }
      const audio = audioRef.current;
      if (currentEpisodeRef.current && audio?.getAttribute('src')) {
        saveTrackPos(currentEpisodeRef.current.slug, trackModeRef.current, audio.currentTime);
      }
      if (audio) {
        audio.pause();
        audio.loop = false;
      }
      isMusicLoopRef.current = false;
      setIsMusicLoop(false);
      setIsPlaying(false);
      saveTrackPos(episode.slug, 'narration', 0);
      loadTrackSource(episode, 'narration', false, 0);
    },
    [loadTrackSource]
  );

  const loadEpisodeOnly = useCallback(
    (episode: EpisodeItem) => {
      if (currentEpisodeRef.current?.slug === episode.slug) return;
      loadTrackSource(episode, 'narration', false, 0);
    },
    [loadTrackSource]
  );

  // 首屏稳定后静默预热当前音轨元数据与连接，兼顾首屏 0 阻塞与点播快速出声
  const warmUpCurrentTrack = useCallback(() => {
    const audio = audioRef.current;
    const ep = currentEpisodeRef.current;
    if (!audio || !ep || !audio.paused || audio.getAttribute('src')) return;
    const rawUrl = trackModeRef.current === 'music' ? ep.themeSong?.audioUrl || '' : ep.audioUrl;
    if (!rawUrl) return;
    audio.preload = 'metadata';
    audio.playbackRate = trackModeRef.current === 'music' ? 1 : playbackRateRef.current;
    audio.loop = trackModeRef.current === 'music' ? isMusicLoopRef.current : false;
    audio.src = resolveMediaUrl(rawUrl);
  }, []);

  const switchTrackMode = useCallback(
    (targetMode: TrackMode, options?: SwitchTrackOptions) => {
      if (!ENABLE_COMPANION_MUSIC && targetMode === 'music') return;
      const targetEpisode = options?.episode || currentEpisodeRef.current;
      if (!targetEpisode) return;

      const audio = audioRef.current;
      const prevEp = currentEpisodeRef.current;
      const prevMode = trackModeRef.current;
      const hasPrevSrc = Boolean(audio?.getAttribute('src'));
      const wasPlaying = Boolean(audio && !audio.paused && hasPrevSrc);

      if (prevEp && audio && hasPrevSrc) {
        saveTrackPos(prevEp.slug, prevMode, audio.currentTime);
      }

      if (prevEp?.slug === targetEpisode.slug && prevMode === targetMode) {
        if (options?.autoplay) {
          if (hasPrevSrc && audio?.paused) {
            ensureAudioGraph();
            audio.play().catch(() => setIsPlaying(false));
          } else if (!hasPrevSrc) {
            const restoredPos = getSavedPos(targetEpisode.slug, targetMode);
            loadTrackSource(targetEpisode, targetMode, true, restoredPos);
          }
        }
        return;
      }

      if (audio) {
        audio.pause();
      }
      setIsPlaying(false);

      const targetHasUrl =
        targetMode === 'music'
          ? Boolean(targetEpisode.themeSong?.audioUrl)
          : Boolean(targetEpisode.audioUrl);
      const shouldPlay =
        options?.autoplay !== undefined
          ? Boolean(options.autoplay && targetHasUrl)
          : Boolean(wasPlaying && targetHasUrl);
      const restoredPos = getSavedPos(targetEpisode.slug, targetMode);

      loadTrackSource(targetEpisode, targetMode, shouldPlay, restoredPos);
    },
    [loadTrackSource, ensureAudioGraph]
  );

  const toggleMusicLoop = useCallback(() => {
    const next = !isMusicLoopRef.current;
    isMusicLoopRef.current = next;
    setIsMusicLoop(next);
    if (audioRef.current && trackModeRef.current === 'music') {
      audioRef.current.loop = next;
    }
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    const ep = currentEpisodeRef.current;
    if (!audio || !ep) return;
    if (trackModeRef.current === 'music' && !ep.themeSong?.audioUrl) return;
    if (!audio.getAttribute('src')) {
      const mode = trackModeRef.current;
      loadTrackSource(ep, mode, true, getSavedPos(ep.slug, mode));
      return;
    }
    if (audio.paused) {
      audio.preload = 'auto';
      ensureAudioGraph();
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [ensureAudioGraph, loadTrackSource]);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const seek = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      const ep = currentEpisodeRef.current;
      if (!audio || !ep) return;
      const hasSrc = Boolean(audio.getAttribute('src'));
      const fallbackDur =
        trackModeRef.current === 'music' ? ep.themeSong?.durationSec || 0 : ep.durationSec || 0;
      const limit =
        Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration || fallbackDur;
      const clamped = Math.max(0, Math.min(seconds, limit || seconds));
      if (hasSrc && audio.readyState >= 1) {
        pendingSeekRef.current = null;
        audio.currentTime = clamped;
      } else {
        pendingSeekRef.current = clamped;
      }
      setCurrentTime(clamped);
      saveTrackPos(ep.slug, trackModeRef.current, clamped);
    },
    [duration]
  );

  const seekDelta = useCallback(
    (delta: number) => {
      const audio = audioRef.current;
      const ep = currentEpisodeRef.current;
      if (!audio || !ep) return;
      const baseTime = audio.getAttribute('src')
        ? audio.currentTime
        : getSavedPos(ep.slug, trackModeRef.current);
      seek(baseTime + delta);
    },
    [seek]
  );

  const setPlaybackRate = useCallback((rate: number) => {
    playbackRateRef.current = rate;
    setPlaybackRateState(rate);
    if (audioRef.current && trackModeRef.current === 'narration') {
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
      const ep = currentEpisodeRef.current;
      if (!ep) return;
      if (trackModeRef.current === 'music' && !ep.themeSong?.audioUrl) return;
      if (!audioRef.current?.getAttribute('src')) {
        const mode = trackModeRef.current;
        loadTrackSource(ep, mode, true, getSavedPos(ep.slug, mode));
        return;
      }
      audioRef.current.preload = 'auto';
      ensureAudioGraph();
      audioRef.current.play().catch(() => setIsPlaying(false));
    });
    navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
    navigator.mediaSession.setActionHandler('seekbackward', () => seekDelta(-15));
    navigator.mediaSession.setActionHandler('seekforward', () => seekDelta(15));
  }, [seekDelta, ensureAudioGraph, loadTrackSource]);

  const contextValue = useMemo<PlayerContextValue>(
    () => ({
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
      selectEpisode,
      loadEpisodeOnly,
      warmUpCurrentTrack,
      switchTrackMode,
      toggleMusicLoop,
      togglePlay,
      pause,
      seek,
      seekDelta,
      setPlaybackRate,
      cyclePlaybackRate,
      setVolume,
      toggleMute,
    }),
    [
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
      playEpisode,
      selectEpisode,
      loadEpisodeOnly,
      warmUpCurrentTrack,
      switchTrackMode,
      toggleMusicLoop,
      togglePlay,
      pause,
      seek,
      seekDelta,
      setPlaybackRate,
      cyclePlaybackRate,
      setVolume,
      toggleMute,
    ]
  );

  return (
    <PlayerContext.Provider value={contextValue}>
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
