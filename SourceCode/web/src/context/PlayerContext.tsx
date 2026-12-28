import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  AudioRhythmAnalyzer,
  isSameOriginAudioUrl,
  type AudioRhythmFrame,
} from '../lib/audioRhythm';
import { resolveMediaUrl } from '../lib/media';
import { isCompactViewportOrTouch } from '../lib/perfProfile';
import {
  clearNarrationProgressInState,
  computeResumeSeekTime,
  getLatestResumableNarration,
  isMeaningfulResumePosition,
  loadPlaybackState,
  savePlaybackState,
  updatePlaybackPrefsInState,
  upsertNarrationProgressInState,
  type ResumableNarrationItem,
  type StoredNarrationProgress,
  type StoredPlaybackPrefs,
  type StoredPlaybackState,
} from '../lib/playbackStorage';
import type { EpisodeItem, TrackMode } from '../types/podcast';

export const PLAYBACK_RATES = [0.8, 1, 1.25, 1.5, 2] as const;
export const ENABLE_COMPANION_MUSIC: boolean = true;
export type { TrackMode };
export type MusicLoopMode = 'list' | 'one' | 'off';

const MUSIC_LOOP_CYCLE: readonly MusicLoopMode[] = ['list', 'one', 'off'];

export const MUSIC_LOOP_META: Record<
  MusicLoopMode,
  { label: string; title: string; ariaLabel: string }
> = {
  list: {
    label: '列表循环',
    title: '列表循环（播完自动回到 01，点击切换单曲循环）',
    ariaLabel: '当前：列表循环，点击切换为单曲循环',
  },
  one: {
    label: '单曲循环',
    title: '单曲循环（点击切换顺序播放）',
    ariaLabel: '当前：单曲循环，点击切换为顺序播放',
  },
  off: {
    label: '顺序播放',
    title: '顺序播放（播完最后一首停止，点击切换列表循环）',
    ariaLabel: '当前：顺序播放，点击切换为列表循环',
  },
};

interface SavedTrackPositions {
  narration: number;
  music: number;
}

interface SwitchTrackOptions {
  episode?: EpisodeItem;
  autoplay?: boolean;
  albumQueue?: EpisodeItem[];
  albumSession?: boolean;
}

interface PlayAlbumOptions {
  queue?: EpisodeItem[];
  resetPosition?: boolean;
  seekTo?: number;
}

interface PlayerContextValue {
  currentEpisode: EpisodeItem | null;
  trackMode: TrackMode;
  musicLoopMode: MusicLoopMode;
  isMusicLoop: boolean;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  audioError: string | null;
  hasPlaybackProgress: boolean;
  duration: number;
  getCurrentTime: () => number;
  playbackRate: number;
  volume: number;
  isMuted: boolean;
  albumQueue: EpisodeItem[];
  isAlbumSession: boolean;
  isFloatingSession: boolean;
  hasPrevAlbumTrack: boolean;
  hasNextAlbumTrack: boolean;
  savedNarrationMap: Record<string, StoredNarrationProgress>;
  lastResumableNarration: ResumableNarrationItem | null;
  playEpisode: (episode: EpisodeItem, seekTo?: number) => void;
  restartEpisodeNarration: (episode: EpisodeItem) => void;
  clearNarrationProgress: (slug: string) => void;
  selectEpisode: (episode: EpisodeItem) => void;
  loadEpisodeOnly: (episode: EpisodeItem) => void;
  warmUpCurrentTrack: () => void;
  switchTrackMode: (mode: TrackMode, options?: SwitchTrackOptions) => void;
  playAlbumTrack: (episode: EpisodeItem, options?: PlayAlbumOptions) => void;
  playAlbumFromStart: (queue: EpisodeItem[]) => void;
  playNextAlbumTrack: () => void;
  playPrevAlbumTrack: () => void;
  setAlbumQueue: (queue: EpisodeItem[]) => void;
  dismissAlbumSession: () => void;
  setMusicLoopMode: (mode: MusicLoopMode) => void;
  cycleMusicLoopMode: () => void;
  toggleMusicLoop: () => void;
  togglePlay: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  seekDelta: (delta: number) => void;
  setPlaybackRate: (rate: number) => void;
  cyclePlaybackRate: () => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  sampleAudioRhythm: (nowMs?: number) => AudioRhythmFrame;
}

interface PlayerTimeStore {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => number;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);
const PlayerTimeStoreContext = createContext<PlayerTimeStore | null>(null);

function filterPlayableSongs(episodes: EpisodeItem[]): EpisodeItem[] {
  return episodes.filter((ep) => Boolean(ep.themeSong?.audioUrl));
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rhythmAnalyzerRef = useRef<AudioRhythmAnalyzer | null>(null);
  if (!rhythmAnalyzerRef.current) {
    rhythmAnalyzerRef.current = new AudioRhythmAnalyzer();
  }

  const initialPersistedRef = useRef<StoredPlaybackState | null>(null);
  if (!initialPersistedRef.current) {
    initialPersistedRef.current = loadPlaybackState();
  }
  const initialPersisted = initialPersistedRef.current;
  const initialRate =
    typeof initialPersisted.prefs.playbackRate === 'number' &&
    PLAYBACK_RATES.includes(initialPersisted.prefs.playbackRate as (typeof PLAYBACK_RATES)[number])
      ? initialPersisted.prefs.playbackRate
      : 1;
  const initialLoopMode: MusicLoopMode = initialPersisted.prefs.musicLoopMode || 'list';
  const initialVolume =
    typeof initialPersisted.prefs.volume === 'number' ? initialPersisted.prefs.volume : 0.95;

  const [currentEpisode, setCurrentEpisode] = useState<EpisodeItem | null>(null);
  const [trackMode, setTrackModeState] = useState<TrackMode>('narration');
  const [musicLoopMode, setMusicLoopModeState] = useState<MusicLoopMode>(initialLoopMode);
  const isMusicLoop = musicLoopMode === 'one';
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [hasPlaybackProgress, setHasPlaybackProgress] = useState(false);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(initialRate);
  const [volume, setVolumeState] = useState(initialVolume);
  const [isMuted, setIsMuted] = useState(initialVolume === 0);
  const [albumQueue, setAlbumQueueState] = useState<EpisodeItem[]>([]);
  const [isAlbumSession, setIsAlbumSession] = useState(false);
  const [isFloatingSession, setIsFloatingSession] = useState(false);
  const [savedNarrationMap, setSavedNarrationMap] = useState<Record<string, StoredNarrationProgress>>(
    () => initialPersisted.narration
  );
  const [lastResumableNarration, setLastResumableNarration] =
    useState<ResumableNarrationItem | null>(() => getLatestResumableNarration(initialPersisted));

  const currentEpisodeRef = useRef<EpisodeItem | null>(null);
  const trackModeRef = useRef<TrackMode>('narration');
  const isPlayingRef = useRef(false);
  const playbackRateRef = useRef(initialRate);
  const musicLoopModeRef = useRef<MusicLoopMode>(initialLoopMode);
  const albumQueueRef = useRef<EpisodeItem[]>([]);
  const isAlbumSessionRef = useRef(false);
  const isFloatingSessionRef = useRef(false);
  const persistedStateRef = useRef<StoredPlaybackState>(initialPersisted);
  const lastPersistedAtRef = useRef<number>(0);
  const savedPositionsRef = useRef<Record<string, SavedTrackPositions>>(
    Object.fromEntries(
      Object.entries(initialPersisted.narration).map(([slug, item]) => [
        slug,
        { narration: item.time, music: 0 },
      ])
    )
  );
  const lastCommittedTimeMsRef = useRef(0);
  const currentTimeRef = useRef(0);
  const hasProgressRef = useRef(false);
  const timeListenersRef = useRef<Set<() => void>>(new Set());

  const commitPersistedNarrationState = useCallback((nextState: StoredPlaybackState) => {
    persistedStateRef.current = nextState;
    savePlaybackState(nextState);
    setSavedNarrationMap(nextState.narration);
    setLastResumableNarration(getLatestResumableNarration(nextState));
  }, []);

  const persistNarrationProgress = useCallback(
    (slug: string | undefined, time: number, durationSec?: number, immediate = false) => {
      if (!slug) return;
      const now = Date.now();
      if (!immediate && now - lastPersistedAtRef.current < 4000) return;
      const { state: nextState, changed } = upsertNarrationProgressInState(
        persistedStateRef.current,
        slug,
        time,
        durationSec,
        now
      );
      if (changed) {
        lastPersistedAtRef.current = now;
        commitPersistedNarrationState(nextState);
      } else if (immediate) {
        lastPersistedAtRef.current = now;
      }
    },
    [commitPersistedNarrationState]
  );

  const persistPrefs = useCallback((patch: Partial<StoredPlaybackPrefs>) => {
    const { state: nextState, changed } = updatePlaybackPrefsInState(persistedStateRef.current, patch);
    if (changed) {
      persistedStateRef.current = nextState;
      savePlaybackState(nextState);
    }
  }, []);

  const commitCurrentTime = useCallback((nextTime: number) => {
    const safe = Number.isFinite(nextTime) && nextTime >= 0 ? nextTime : 0;
    const prev = currentTimeRef.current;
    const nextHasProgress = safe > 0;
    if (nextHasProgress !== hasProgressRef.current) {
      hasProgressRef.current = nextHasProgress;
      setHasPlaybackProgress(nextHasProgress);
    }
    if (prev === safe) return;
    currentTimeRef.current = safe;
    timeListenersRef.current.forEach((listener) => listener());
  }, []);

  const getCurrentTime = useCallback(() => currentTimeRef.current, []);

  const timeStore = useMemo<PlayerTimeStore>(
    () => ({
      subscribe: (listener: () => void) => {
        timeListenersRef.current.add(listener);
        return () => {
          timeListenersRef.current.delete(listener);
        };
      },
      getSnapshot: () => currentTimeRef.current,
    }),
    []
  );
  const loadTrackSourceRef = useRef<
    (episode: EpisodeItem, mode: TrackMode, autoplay: boolean, seekTo?: number) => void
  >(() => {});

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

  const syncMediaSession = useCallback((ep: EpisodeItem, mode: TrackMode = 'narration') => {
    if (!('mediaSession' in navigator)) return;
    const isMusic = mode === 'music';
    navigator.mediaSession.metadata = new MediaMetadata({
      title: isMusic ? ep.themeSong?.title || ep.title : ep.title,
      artist: 'Being',
      album: isMusic ? 'Being 的世界 · 原声' : 'Being 的世界',
      artwork: ep.coverUrl ? [{ src: resolveMediaUrl(ep.coverUrl) }] : [],
    });
  }, []);

  const ensureAudioAnalyser = useCallback((resolvedUrl?: string) => {
    const audio = audioRef.current;
    if (!audio || typeof window === 'undefined') return;

    // 移动端（iOS Safari / 微信 WebView / 触控窄屏）不挂载 Web Audio 管线接管 <audio>，
    // 保留系统原生硬件流媒体解码与锁屏续播稳定性，声画律动自动走时间轴包络。
    if (isCompactViewportOrTouch()) return;

    if (audioCtxRef.current) {
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return;
    }

    const candidateUrl = resolvedUrl || audio.getAttribute('src') || '';
    if (!isSameOriginAudioUrl(candidateUrl)) return;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.72;
      const source = ctx.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      analyserRef.current = analyser;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {
      // 浏览器受限时保持原生 <audio> 正常出声，分析器自动回退至节奏包络
    }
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
        commitCurrentTime(0);
        syncMediaSession(episode, mode);
        return;
      }

      if (!isSameSource) {
        rhythmAnalyzerRef.current?.resetSession();
        const targetSeek = seekTo ?? getSavedPos(episode.slug, mode);
        setDuration(fallbackDuration);
        commitCurrentTime(targetSeek);
        pendingSeekRef.current = targetSeek > 0 ? targetSeek : null;

        if (autoplay) {
          const resolved = resolveMediaUrl(rawUrl);
          setIsLoadingAudio(audio.readyState < 3);
          audio.preload = 'auto';
          audio.src = resolved;
          audio.playbackRate = mode === 'music' ? 1 : playbackRateRef.current;
          audio.loop = mode === 'music' ? musicLoopModeRef.current === 'one' : false;
          ensureAudioAnalyser(resolved);
        } else {
          setIsLoadingAudio(false);
          if (hasLoadedSrc) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
          }
          audio.preload = 'none';
          audio.playbackRate = mode === 'music' ? 1 : playbackRateRef.current;
          audio.loop = mode === 'music' ? musicLoopModeRef.current === 'one' : false;
        }
        syncMediaSession(episode, mode);
      } else {
        audio.playbackRate = mode === 'music' ? 1 : playbackRateRef.current;
        audio.loop = mode === 'music' ? musicLoopModeRef.current === 'one' : false;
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
          commitCurrentTime(clamped);
          saveTrackPos(episode.slug, mode, clamped);
        }
      }

      if (autoplay) {
        ensureAudioAnalyser(resolveMediaUrl(rawUrl));
        audio.preload = 'auto';
        audio.play().catch(() => {
          isPlayingRef.current = false;
          setIsPlaying(false);
        });
      }
    },
    [commitCurrentTime, ensureAudioAnalyser, syncMediaSession]
  );

  useEffect(() => {
    loadTrackSourceRef.current = loadTrackSource;
  }, [loadTrackSource]);

  // Initialize hidden <audio> element once
  useEffect(() => {
    const audio = new Audio();
    // 仅在桌面且跨域托管时按需附加 CORS；同源或移动端免设 crossOrigin 以保持原生流式缓存与弱网稳定性
    audio.preload = 'none';
    audio.volume = initialVolume;
    audio.muted = initialVolume === 0;
    audioRef.current = audio;

    const applyAudioModeSettings = () => {
      const isMusic = trackModeRef.current === 'music';
      audio.playbackRate = isMusic ? 1 : playbackRateRef.current;
      audio.loop = isMusic ? musicLoopModeRef.current === 'one' : false;
    };

    const flushPendingSeek = () => {
      if (pendingSeekRef.current === null || audio.readyState < 1) return;
      const target = pendingSeekRef.current;
      const limit = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : target;
      const clamped = Math.max(0, Math.min(target, limit || target));
      pendingSeekRef.current = null;
      audio.currentTime = clamped;
      commitCurrentTime(clamped);
      if (currentEpisodeRef.current) {
        saveTrackPos(currentEpisodeRef.current.slug, trackModeRef.current, clamped);
      }
    };

    const onPlay = () => {
      isPlayingRef.current = true;
      setIsPlaying(true);
      if (!isFloatingSessionRef.current) {
        isFloatingSessionRef.current = true;
        setIsFloatingSession(true);
      }
      if (audio.readyState >= 3) {
        setIsLoadingAudio(false);
      }
    };
    const onPlaying = () => {
      isPlayingRef.current = true;
      setIsLoadingAudio(false);
      setAudioError(null);
    };
    const onPause = () => {
      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsLoadingAudio(false);
      if (audio.getAttribute('src') && currentEpisodeRef.current) {
        saveTrackPos(currentEpisodeRef.current.slug, trackModeRef.current, audio.currentTime);
        if (trackModeRef.current === 'narration') {
          const dur =
            Number.isFinite(audio.duration) && audio.duration > 0
              ? audio.duration
              : currentEpisodeRef.current.durationSec;
          persistNarrationProgress(currentEpisodeRef.current.slug, audio.currentTime, dur, true);
        }
      }
    };
    const onEnded = () => {
      const finishedEp = currentEpisodeRef.current;
      if (finishedEp) {
        saveTrackPos(finishedEp.slug, trackModeRef.current, 0);
        if (trackModeRef.current === 'narration') {
          const { state: nextState, changed } = clearNarrationProgressInState(
            persistedStateRef.current,
            finishedEp.slug
          );
          if (changed) {
            commitPersistedNarrationState(nextState);
          }
        }
      }

      // 全辑 EP 原声播放结束：单曲循环由原生 audio.loop 兜底；列表循环在末尾自动回绕至 01；顺序播放播完末尾停止
      const loopMode = musicLoopModeRef.current;
      if (
        trackModeRef.current === 'music' &&
        loopMode !== 'one' &&
        isAlbumSessionRef.current &&
        finishedEp
      ) {
        const playable = filterPlayableSongs(albumQueueRef.current);
        const curIdx = playable.findIndex((item) => item.slug === finishedEp.slug);
        if (curIdx >= 0 && playable.length > 0) {
          const hasSequentialNext = curIdx < playable.length - 1;
          const nextEp = hasSequentialNext
            ? playable[curIdx + 1]
            : loopMode === 'list'
              ? playable[0]
              : null;
          if (nextEp) {
            saveTrackPos(nextEp.slug, 'music', 0);
            isPlayingRef.current = true;
            setIsPlaying(true);
            loadTrackSourceRef.current(nextEp, 'music', true, 0);
            return;
          }
        }
      }

      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsLoadingAudio(false);
      commitCurrentTime(audio.duration || 0);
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
        commitCurrentTime(audio.currentTime);
      }
      if (audio.getAttribute('src') && currentEpisodeRef.current) {
        saveTrackPos(currentEpisodeRef.current.slug, trackModeRef.current, audio.currentTime);
        if (trackModeRef.current === 'narration') {
          const dur =
            Number.isFinite(audio.duration) && audio.duration > 0
              ? audio.duration
              : currentEpisodeRef.current.durationSec;
          persistNarrationProgress(currentEpisodeRef.current.slug, audio.currentTime, dur, false);
        }
      }
    };
    const onError = () => {
      if (!audio.getAttribute('src')) return;
      isPlayingRef.current = false;
      setIsLoadingAudio(false);
      setIsPlaying(false);
      setAudioError('音频加载失败，请检查网络或文件是否存在。');
    };

    const flushNarrationOnHide = () => {
      const ep = currentEpisodeRef.current;
      if (!ep || trackModeRef.current !== 'narration' || !audio.getAttribute('src')) return;
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : ep.durationSec;
      saveTrackPos(ep.slug, 'narration', audio.currentTime);
      persistNarrationProgress(ep.slug, audio.currentTime, dur, true);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushNarrationOnHide();
      }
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
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flushNarrationOnHide);

    return () => {
      flushNarrationOnHide();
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
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flushNarrationOnHide);
      sourceNodeRef.current = null;
      analyserRef.current = null;
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [commitCurrentTime, commitPersistedNarrationState, persistNarrationProgress]);

  // 播放态按 ~12Hz 节流推送至独立时间订阅源，绝不触发 PlayerProvider 或整页重渲染
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = (now: number) => {
      if (audioRef.current && pendingSeekRef.current === null && now - lastCommittedTimeMsRef.current >= 80) {
        lastCommittedTimeMsRef.current = now;
        commitCurrentTime(audioRef.current.currentTime);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, commitCurrentTime]);

  const setAlbumQueue = useCallback((queue: EpisodeItem[]) => {
    const playable = filterPlayableSongs(queue);
    albumQueueRef.current = playable;
    setAlbumQueueState(playable);
  }, []);

  const playEpisode = useCallback(
    (episode: EpisodeItem, seekTo?: number) => {
      const audio = audioRef.current;
      const prevEp = currentEpisodeRef.current;
      const hasLoadedSrc = Boolean(audio?.getAttribute('src'));
      const isSameLoadedNarration =
        prevEp?.slug === episode.slug && trackModeRef.current === 'narration' && hasLoadedSrc;

      if (
        prevEp &&
        hasLoadedSrc &&
        audio &&
        (prevEp.slug !== episode.slug || trackModeRef.current !== 'narration')
      ) {
        saveTrackPos(prevEp.slug, trackModeRef.current, audio.currentTime);
        if (trackModeRef.current === 'narration') {
          const dur =
            Number.isFinite(audio.duration) && audio.duration > 0
              ? audio.duration
              : prevEp.durationSec;
          persistNarrationProgress(prevEp.slug, audio.currentTime, dur, true);
        }
      }

      let resolvedSeek = seekTo;
      if (typeof resolvedSeek !== 'number' && !isSameLoadedNarration) {
        const saved = getSavedPos(episode.slug, 'narration');
        if (isMeaningfulResumePosition(saved, episode.durationSec)) {
          resolvedSeek = computeResumeSeekTime(saved);
        }
      }

      isAlbumSessionRef.current = false;
      setIsAlbumSession(false);
      isFloatingSessionRef.current = true;
      setIsFloatingSession(true);
      loadTrackSource(episode, 'narration', true, resolvedSeek);
    },
    [loadTrackSource, persistNarrationProgress]
  );

  const clearNarrationProgress = useCallback(
    (slug: string) => {
      if (!slug) return;
      saveTrackPos(slug, 'narration', 0);
      const { state: nextState, changed } = clearNarrationProgressInState(
        persistedStateRef.current,
        slug
      );
      if (changed) {
        commitPersistedNarrationState(nextState);
      }
      if (
        currentEpisodeRef.current?.slug === slug &&
        trackModeRef.current === 'narration' &&
        !isPlayingRef.current
      ) {
        pendingSeekRef.current = null;
        if (audioRef.current?.getAttribute('src') && audioRef.current.readyState >= 1) {
          audioRef.current.currentTime = 0;
        }
        commitCurrentTime(0);
      }
    },
    [commitCurrentTime, commitPersistedNarrationState]
  );

  const restartEpisodeNarration = useCallback(
    (episode: EpisodeItem) => {
      saveTrackPos(episode.slug, 'narration', 0);
      const { state: nextState, changed } = clearNarrationProgressInState(
        persistedStateRef.current,
        episode.slug
      );
      if (changed) {
        commitPersistedNarrationState(nextState);
      }
      playEpisode(episode, 0);
    },
    [commitPersistedNarrationState, playEpisode]
  );

  // 静默切换篇章：保存原进度、暂停原声、切回默认朗读态并保留目标篇断点刻度，绝不自动调用 play() 或预加载音频
  const selectEpisode = useCallback(
    (episode: EpisodeItem) => {
      if (currentEpisodeRef.current?.slug === episode.slug && trackModeRef.current === 'narration') {
        return;
      }
      const audio = audioRef.current;
      if (currentEpisodeRef.current && audio?.getAttribute('src')) {
        saveTrackPos(currentEpisodeRef.current.slug, trackModeRef.current, audio.currentTime);
        if (trackModeRef.current === 'narration') {
          const dur =
            Number.isFinite(audio.duration) && audio.duration > 0
              ? audio.duration
              : currentEpisodeRef.current.durationSec;
          persistNarrationProgress(currentEpisodeRef.current.slug, audio.currentTime, dur, true);
        }
      }
      if (audio) {
        audio.pause();
        audio.loop = false;
      }
      isAlbumSessionRef.current = false;
      setIsAlbumSession(false);
      isFloatingSessionRef.current = false;
      setIsFloatingSession(false);
      setIsPlaying(false);
      const targetSaved = getSavedPos(episode.slug, 'narration');
      const restored = isMeaningfulResumePosition(targetSaved, episode.durationSec) ? targetSaved : 0;
      loadTrackSource(episode, 'narration', false, restored);
    },
    [loadTrackSource, persistNarrationProgress]
  );

  const loadEpisodeOnly = useCallback(
    (episode: EpisodeItem) => {
      if (currentEpisodeRef.current?.slug === episode.slug) return;
      const targetSaved = getSavedPos(episode.slug, 'narration');
      const restored = isMeaningfulResumePosition(targetSaved, episode.durationSec) ? targetSaved : 0;
      loadTrackSource(episode, 'narration', false, restored);
    },
    [loadTrackSource]
  );

  const warmUpCurrentTrack = useCallback(() => {
    const audio = audioRef.current;
    const ep = currentEpisodeRef.current;
    if (!audio || !ep || !audio.paused || audio.getAttribute('src')) return;
    const rawUrl = trackModeRef.current === 'music' ? ep.themeSong?.audioUrl || '' : ep.audioUrl;
    if (!rawUrl) return;
    audio.preload = 'metadata';
    audio.playbackRate = trackModeRef.current === 'music' ? 1 : playbackRateRef.current;
    audio.loop = trackModeRef.current === 'music' ? musicLoopModeRef.current === 'one' : false;
    audio.src = resolveMediaUrl(rawUrl);
  }, []);

  const switchTrackMode = useCallback(
    (targetMode: TrackMode, options?: SwitchTrackOptions) => {
      if (!ENABLE_COMPANION_MUSIC && targetMode === 'music') return;
      const targetEpisode = options?.episode || currentEpisodeRef.current;
      if (!targetEpisode) return;

      if (options?.albumQueue) {
        setAlbumQueue(options.albumQueue);
      }
      if (typeof options?.albumSession === 'boolean') {
        isAlbumSessionRef.current = options.albumSession;
        setIsAlbumSession(options.albumSession);
      } else if (targetMode === 'narration') {
        isAlbumSessionRef.current = false;
        setIsAlbumSession(false);
      }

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
            ensureAudioAnalyser();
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
      if (shouldPlay) {
        isFloatingSessionRef.current = true;
        setIsFloatingSession(true);
      }
      const restoredPos = getSavedPos(targetEpisode.slug, targetMode);

      loadTrackSource(targetEpisode, targetMode, shouldPlay, restoredPos);
    },
    [ensureAudioAnalyser, loadTrackSource, setAlbumQueue]
  );

  const playAlbumTrack = useCallback(
    (episode: EpisodeItem, options?: PlayAlbumOptions) => {
      if (!episode.themeSong?.audioUrl) return;
      if (options?.queue) {
        setAlbumQueue(options.queue);
      }
      isAlbumSessionRef.current = true;
      setIsAlbumSession(true);
      isFloatingSessionRef.current = true;
      setIsFloatingSession(true);

      const audio = audioRef.current;
      const prevEp = currentEpisodeRef.current;
      const hasPrevSrc = Boolean(audio?.getAttribute('src'));
      if (prevEp && audio && hasPrevSrc) {
        saveTrackPos(prevEp.slug, trackModeRef.current, audio.currentTime);
      }

      if (
        prevEp?.slug === episode.slug &&
        trackModeRef.current === 'music' &&
        !options?.resetPosition &&
        typeof options?.seekTo !== 'number'
      ) {
        if (hasPrevSrc && audio && !audio.paused) {
          audio.pause();
          return;
        }
        if (hasPrevSrc && audio?.paused) {
          ensureAudioAnalyser();
          audio.play().catch(() => setIsPlaying(false));
          return;
        }
      }

      const targetPos =
        typeof options?.seekTo === 'number'
          ? options.seekTo
          : options?.resetPosition
            ? 0
            : getSavedPos(episode.slug, 'music');
      if (options?.resetPosition || typeof options?.seekTo === 'number') {
        saveTrackPos(episode.slug, 'music', targetPos);
      }
      loadTrackSource(episode, 'music', true, targetPos);
    },
    [ensureAudioAnalyser, loadTrackSource, setAlbumQueue]
  );

  const playAlbumFromStart = useCallback(
    (queue: EpisodeItem[]) => {
      const playable = filterPlayableSongs(queue);
      if (playable.length === 0) return;
      setAlbumQueue(playable);
      isAlbumSessionRef.current = true;
      setIsAlbumSession(true);
      isFloatingSessionRef.current = true;
      setIsFloatingSession(true);

      const current = currentEpisodeRef.current;
      if (
        current &&
        trackModeRef.current === 'music' &&
        playable.some((item) => item.slug === current.slug)
      ) {
        const audio = audioRef.current;
        if (audio?.getAttribute('src')) {
          if (audio.paused) {
            ensureAudioAnalyser();
            audio.play().catch(() => setIsPlaying(false));
          } else {
            audio.pause();
          }
          return;
        }
      }

      const first = playable[0];
      saveTrackPos(first.slug, 'music', 0);
      loadTrackSource(first, 'music', true, 0);
    },
    [ensureAudioAnalyser, loadTrackSource, setAlbumQueue]
  );

  const playStepAlbumTrack = useCallback(
    (step: 1 | -1) => {
      const playable = filterPlayableSongs(albumQueueRef.current);
      if (playable.length === 0) return;
      const current = currentEpisodeRef.current;
      const curIdx = current ? playable.findIndex((item) => item.slug === current.slug) : -1;
      const shouldWrap = musicLoopModeRef.current !== 'off' && playable.length > 1;
      const nextIdx =
        curIdx === -1
          ? 0
          : shouldWrap
            ? (curIdx + step + playable.length) % playable.length
            : Math.max(0, Math.min(playable.length - 1, curIdx + step));
      const target = playable[nextIdx];
      if (!target || (current?.slug === target.slug && trackModeRef.current === 'music')) return;
      if (current && audioRef.current?.getAttribute('src')) {
        saveTrackPos(current.slug, trackModeRef.current, audioRef.current.currentTime);
      }
      isAlbumSessionRef.current = true;
      setIsAlbumSession(true);
      isFloatingSessionRef.current = true;
      setIsFloatingSession(true);
      saveTrackPos(target.slug, 'music', 0);
      loadTrackSource(target, 'music', true, 0);
    },
    [loadTrackSource]
  );

  const playNextAlbumTrack = useCallback(() => playStepAlbumTrack(1), [playStepAlbumTrack]);
  const playPrevAlbumTrack = useCallback(() => playStepAlbumTrack(-1), [playStepAlbumTrack]);

  const dismissAlbumSession = useCallback(() => {
    audioRef.current?.pause();
    isAlbumSessionRef.current = false;
    setIsAlbumSession(false);
    isFloatingSessionRef.current = false;
    setIsFloatingSession(false);
    setIsPlaying(false);
  }, []);

  const setMusicLoopMode = useCallback((mode: MusicLoopMode) => {
    musicLoopModeRef.current = mode;
    setMusicLoopModeState(mode);
    persistPrefs({ musicLoopMode: mode });
    if (audioRef.current && trackModeRef.current === 'music') {
      audioRef.current.loop = mode === 'one';
    }
  }, [persistPrefs]);

  const cycleMusicLoopMode = useCallback(() => {
    const curIdx = MUSIC_LOOP_CYCLE.indexOf(musicLoopModeRef.current);
    const next = MUSIC_LOOP_CYCLE[(curIdx + 1) % MUSIC_LOOP_CYCLE.length];
    setMusicLoopMode(next);
  }, [setMusicLoopMode]);

  const toggleMusicLoop = cycleMusicLoopMode;

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    const ep = currentEpisodeRef.current;
    if (!audio || !ep) return;
    if (trackModeRef.current === 'music' && !ep.themeSong?.audioUrl) return;
    if (!audio.getAttribute('src')) {
      const mode = trackModeRef.current;
      isFloatingSessionRef.current = true;
      setIsFloatingSession(true);
      const saved = getSavedPos(ep.slug, mode);
      const targetPos =
        mode === 'narration' && isMeaningfulResumePosition(saved, ep.durationSec)
          ? computeResumeSeekTime(saved)
          : saved;
      loadTrackSource(ep, mode, true, targetPos);
      return;
    }
    if (audio.paused) {
      isFloatingSessionRef.current = true;
      setIsFloatingSession(true);
      ensureAudioAnalyser();
      audio.preload = 'auto';
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [ensureAudioAnalyser, loadTrackSource]);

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
      commitCurrentTime(clamped);
      saveTrackPos(ep.slug, trackModeRef.current, clamped);
      if (trackModeRef.current === 'narration') {
        persistNarrationProgress(ep.slug, clamped, limit || ep.durationSec, true);
      }
    },
    [commitCurrentTime, duration, persistNarrationProgress]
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
    persistPrefs({ playbackRate: rate });
    if (audioRef.current && trackModeRef.current === 'narration') {
      audioRef.current.playbackRate = rate;
    }
  }, [persistPrefs]);

  const cyclePlaybackRate = useCallback(() => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate as (typeof PLAYBACK_RATES)[number]);
    const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(next);
  }, [playbackRate, setPlaybackRate]);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    persistPrefs({ volume: clamped });
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
  }, [persistPrefs]);

  const toggleMute = useCallback(() => {
    if (!audioRef.current) return;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    audioRef.current.muted = nextMuted;
  }, [isMuted]);

  const sampleAudioRhythm = useCallback((nowMs?: number): AudioRhythmFrame => {
    const audio = audioRef.current;
    const now = typeof nowMs === 'number' ? nowMs : performance.now();
    const playing = Boolean(isPlayingRef.current && audio && !audio.paused);
    return rhythmAnalyzerRef.current!.sample(analyserRef.current, {
      isPlaying: playing,
      trackMode: trackModeRef.current,
      currentTimeSec: audio?.currentTime || 0,
      nowMs: now,
    });
  }, []);

  const albumTrackIndex = useMemo(() => {
    if (!currentEpisode || albumQueue.length === 0) return -1;
    return albumQueue.findIndex((item) => item.slug === currentEpisode.slug);
  }, [albumQueue, currentEpisode]);

  const canWrapAlbumQueue = musicLoopMode !== 'off' && albumQueue.length > 1;
  const hasPrevAlbumTrack = canWrapAlbumQueue ? albumTrackIndex >= 0 : albumTrackIndex > 0;
  const hasNextAlbumTrack = canWrapAlbumQueue
    ? albumTrackIndex >= 0
    : albumTrackIndex >= 0 && albumTrackIndex < albumQueue.length - 1;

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
      ensureAudioAnalyser();
      audioRef.current.preload = 'auto';
      audioRef.current.play().catch(() => setIsPlaying(false));
    });
    navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
    navigator.mediaSession.setActionHandler('seekbackward', () => seekDelta(-15));
    navigator.mediaSession.setActionHandler('seekforward', () => seekDelta(15));
    navigator.mediaSession.setActionHandler('previoustrack', () => playPrevAlbumTrack());
    navigator.mediaSession.setActionHandler('nexttrack', () => playNextAlbumTrack());
  }, [ensureAudioAnalyser, seekDelta, loadTrackSource, playPrevAlbumTrack, playNextAlbumTrack]);

  const contextValue = useMemo<PlayerContextValue>(
    () => ({
      currentEpisode,
      trackMode,
      musicLoopMode,
      isMusicLoop,
      isPlaying,
      isLoadingAudio,
      audioError,
      hasPlaybackProgress,
      duration,
      getCurrentTime,
      playbackRate,
      volume,
      isMuted,
      albumQueue,
      isAlbumSession,
      isFloatingSession,
      hasPrevAlbumTrack,
      hasNextAlbumTrack,
      savedNarrationMap,
      lastResumableNarration,
      playEpisode,
      restartEpisodeNarration,
      clearNarrationProgress,
      selectEpisode,
      loadEpisodeOnly,
      warmUpCurrentTrack,
      switchTrackMode,
      playAlbumTrack,
      playAlbumFromStart,
      playNextAlbumTrack,
      playPrevAlbumTrack,
      setAlbumQueue,
      dismissAlbumSession,
      setMusicLoopMode,
      cycleMusicLoopMode,
      toggleMusicLoop,
      togglePlay,
      pause,
      seek,
      seekDelta,
      setPlaybackRate,
      cyclePlaybackRate,
      setVolume,
      toggleMute,
      sampleAudioRhythm,
    }),
    [
      currentEpisode,
      trackMode,
      musicLoopMode,
      isMusicLoop,
      isPlaying,
      isLoadingAudio,
      audioError,
      hasPlaybackProgress,
      duration,
      getCurrentTime,
      playbackRate,
      volume,
      isMuted,
      albumQueue,
      isAlbumSession,
      isFloatingSession,
      hasPrevAlbumTrack,
      hasNextAlbumTrack,
      savedNarrationMap,
      lastResumableNarration,
      playEpisode,
      restartEpisodeNarration,
      clearNarrationProgress,
      selectEpisode,
      loadEpisodeOnly,
      warmUpCurrentTrack,
      switchTrackMode,
      playAlbumTrack,
      playAlbumFromStart,
      playNextAlbumTrack,
      playPrevAlbumTrack,
      setAlbumQueue,
      dismissAlbumSession,
      setMusicLoopMode,
      cycleMusicLoopMode,
      toggleMusicLoop,
      togglePlay,
      pause,
      seek,
      seekDelta,
      setPlaybackRate,
      cyclePlaybackRate,
      setVolume,
      toggleMute,
      sampleAudioRhythm,
    ]
  );

  return (
    <PlayerContext.Provider value={contextValue}>
      <PlayerTimeStoreContext.Provider value={timeStore}>
        {children}
      </PlayerTimeStoreContext.Provider>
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

export function usePlayerTime(): number {
  const store = useContext(PlayerTimeStoreContext);
  if (!store) {
    throw new Error('usePlayerTime 必须在 PlayerProvider 内使用');
  }
  return useSyncExternalStore(store.subscribe, store.getSnapshot, () => 0);
}

export function usePlayerTimeSelector<T>(selector: (currentTime: number) => T): T {
  const store = useContext(PlayerTimeStoreContext);
  if (!store) {
    throw new Error('usePlayerTimeSelector 必须在 PlayerProvider 内使用');
  }
  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const getSelected = useCallback(() => selectorRef.current(store.getSnapshot()), [store]);
  const getServerSelected = useCallback(() => selectorRef.current(0), []);
  return useSyncExternalStore(store.subscribe, getSelected, getServerSelected);
}
