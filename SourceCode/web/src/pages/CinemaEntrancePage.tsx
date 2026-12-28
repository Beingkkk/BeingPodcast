import { ArrowRight, MusicNotes, Pause, Play, SquaresFour, Waveform, X } from '@phosphor-icons/react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import type React from 'react';
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlbumFloatingBar } from '../components/AlbumFloatingBar';
import { ApertureBackdrop } from '../components/ApertureBackdrop';
import { ApertureDialRail } from '../components/ApertureDialRail';
import { BeingWorldWordmark } from '../components/BeingWorldWordmark';
import { BrandLogoButton } from '../components/BrandLogoButton';
import { BrushStrokeRule } from '../components/BrushStrokeAccent';
import type { CanvasStreakNoteEvent } from '../components/CinemaPointerPlayground';
import type { CoinOriginRect } from '../components/CoinOracleOverlay';
import { CraftVinylDisc } from '../components/CraftVinylDisc';
import { LyricBreathIndicator } from '../components/LyricBreathIndicator';
import { MagneticSurface } from '../components/MagneticSurface';
import { RhythmLightStage, type RhythmLightMode } from '../components/RhythmLightStage';
import { usePlayer, usePlayerTimeSelector } from '../context/PlayerContext';

const CinemaPointerPlayground = lazy(() =>
  import('../components/CinemaPointerPlayground').then((m) => ({
    default: m.CinemaPointerPlayground,
  }))
);

const AboutModal = lazy(() =>
  import('../components/AboutModal').then((m) => ({ default: m.AboutModal }))
);
const ArtworkLightbox = lazy(() =>
  import('../components/ArtworkLightbox').then((m) => ({ default: m.ArtworkLightbox }))
);
const CoinOracleOverlay = lazy(() =>
  import('../components/CoinOracleOverlay').then((m) => ({ default: m.CoinOracleOverlay }))
);
const VinylSideBModal = lazy(() =>
  import('../components/VinylSideBModal').then((m) => ({ default: m.VinylSideBModal }))
);
import { useSpatialTransition } from '../context/SpatialTransitionContext';
import { useCatalog } from '../hooks/useCatalog';
import { useEpisodeLyrics } from '../hooks/useEpisodeLyrics';
import { useEpisodeTranscript } from '../hooks/useEpisodeTranscript';
import { dispatchBlueprintToggle } from '../lib/blueprintTrigger';
import { getImpastoSheenTexture } from '../lib/blurBackdrop';
import { getCircadianMood } from '../lib/circadianMood';
import {
  buildFallbackEdgeColors,
  DEFAULT_STUDY_PALETTE,
  extractCoverEdgeColors,
  type CoverEdgeColors,
} from '../lib/coverPalette';
import {
  findActivePosition,
  flattenSentences,
  formatChineseChapter,
  formatEpisodeDate,
  formatEpisodeDateTimeTooltip,
  formatPadNumber,
  formatTime,
  getSignatureLyricLine,
  hasEpisodeTimedLyrics,
  resolveActiveLyricState,
  resolveEpisodeCoverUrl,
  sortEpisodesChronological,
} from '../lib/media';
import { getOrbitCoord } from '../lib/orbitMeta';
import { useIsDesktopLg, useIsMobileViewport } from '../lib/perfProfile';
import { preloadSpreadReaderPage, preloadWorldsGalleryPage } from '../lib/routePreload';
import type { EpisodeItem, EpisodeLyricsData, TranscriptData } from '../types/podcast';

interface CinemaEntrancePageProps {
  openAboutOnMount?: boolean;
}

interface CanvasWhisperEcho {
  id: number;
  x: number;
  y: number;
  coord: string;
  quote: string;
  color: [number, number, number];
}

interface CanvasStreakNote {
  id: number;
  x: number;
  y: number;
  coord: string;
  note: string;
  color: [number, number, number];
}

const DARKROOM_STREAK_NOTES = [
  '连续五次轻敲暗房，留下一枚未归档的显影时间戳。',
  '不必把每个念头都做成系统，有些只需要被听见。',
  '当一切都在加速，慢半拍反而是最稳的刻度。',
  '画框外是工程秩序，画框里是留给自己的一小块留白。',
  '声音落进暗房时，油画笔触会替文字慢慢呼吸。',
] as const;

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

interface CinemaLiveCaptionProps {
  episode: EpisodeItem;
  transcript: TranscriptData | null;
  lyricsData: EpisodeLyricsData | null;
  palettePrimary: [number, number, number];
  isNarrationActive: boolean;
  isNarrationPlaying: boolean;
  isMusicActive: boolean;
  isMusicPlaying: boolean;
}

const CinemaLiveCaption = memo(function CinemaLiveCaption({
  episode,
  transcript,
  lyricsData,
  palettePrimary,
  isNarrationActive,
  isNarrationPlaying,
  isMusicActive,
  isMusicPlaying,
}: CinemaLiveCaptionProps) {
  const reduced = useReducedMotion();
  const captionMode: 'narration' | 'music' | 'idle' = isNarrationActive
    ? 'narration'
    : isMusicActive
      ? 'music'
      : 'idle';

  const captionKey = usePlayerTimeSelector((t) => {
    if (isNarrationActive) {
      if (transcript) {
        const pos = findActivePosition(transcript, t);
        if (pos.sentenceId) {
          const hit = flattenSentences(transcript).find(
            (item) => item.sentence.id === pos.sentenceId
          );
          if (hit?.sentence.text) return `singing\u0000${hit.sentence.text}`;
        }
      }
      return `static\u0000${episode.summary || getSignatureLyricLine(episode)}`;
    }
    if (isMusicActive) {
      const lyricState = resolveActiveLyricState(episode, t, lyricsData);
      if (lyricState) {
        return lyricState.text
          ? `${lyricState.phase}\u0000${lyricState.text}`
          : `${lyricState.phase}\u0000`;
      }
      return `static\u0000${getSignatureLyricLine(episode)}`;
    }
    return `static\u0000${getSignatureLyricLine(episode)}`;
  });

  const sepIdx = captionKey.indexOf('\u0000');
  const phase = sepIdx >= 0 ? captionKey.slice(0, sepIdx) : 'static';
  const captionLine = sepIdx >= 0 ? captionKey.slice(sepIdx + 1) : captionKey;
  const isBreath = phase === 'intro' || phase === 'interlude' || phase === 'outro';

  if (!isBreath && !captionLine) return null;

  const motionKey = isBreath ? '__lyric_breath__' : captionLine;

  return (
    <div className="mt-4 flex min-h-[28px] items-start gap-3">
      <span
        aria-hidden="true"
        className="mt-3 h-[1px] w-4 shrink-0 transition-colors duration-500"
        style={{
          backgroundColor:
            isMusicPlaying || isNarrationPlaying
              ? rgbStr(palettePrimary, 0.95)
              : 'rgba(212, 175, 106, 0.5)',
        }}
      />
      <div className="min-w-0 flex-1">
        {isNarrationActive && (
          <span
            data-testid="cinema-narration-badge"
            className="mb-1 inline-flex items-center gap-1.5 font-num-tabular text-[10px] tracking-[0.18em] text-[#F5F2EB]/54"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: rgbStr(palettePrimary, isNarrationPlaying ? 0.96 : 0.45),
              }}
            />
            <span>{isNarrationPlaying ? 'BEING 朗读中' : '朗读已暂停'}</span>
          </span>
        )}
        <AnimatePresence mode="wait" initial={false}>
          {isBreath ? (
            <motion.div
              key={motionKey}
              data-testid="cinema-caption-line"
              data-caption-mode={captionMode}
              data-lyric-phase={phase}
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 1 } : { opacity: 0, y: -3 }}
              transition={{ duration: reduced ? 0.01 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="flex min-h-[26px] items-center sm:min-h-[28px]"
            >
              <LyricBreathIndicator
                playing={isMusicPlaying}
                accentRgb={palettePrimary}
                align="left"
                size="sm"
              />
            </motion.div>
          ) : (
            <motion.p
              key={motionKey}
              data-testid="cinema-caption-line"
              data-caption-mode={captionMode}
              data-lyric-phase={phase}
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 1 } : { opacity: 0, y: -3 }}
              transition={{ duration: reduced ? 0.01 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="line-clamp-2 font-editorial font-light text-[14.5px] leading-[1.82] tracking-[0.03em] text-[#E6DFD2]/76 sm:text-[15.5px]"
            >
              {captionLine}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});

/**
 * 第一页（/）：暗房光学巨幕 × 建筑几何线条 × 徕卡滑动游标 × 命运星盘彩蛋
 * 100dvh 零滚动聚焦入口；「全部小世界」陈列拆至第二页 /worlds。
 */
export function CinemaEntrancePage({ openAboutOnMount = false }: CinemaEntrancePageProps) {
  const reduced = useReducedMotion();
  const isDesktopLg = useIsDesktopLg();
  const isMobileViewport = useIsMobileViewport();
  const location = useLocation();
  const navigate = useNavigate();
  const { activeTargetKey, launchArtworkFlight, registerArtworkTarget, getElementRect } =
    useSpatialTransition();
  const { catalog, loading: catalogLoading, error: catalogError } = useCatalog();
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    hasPlaybackProgress,
    isAlbumSession,
    isFloatingSession,
    savedNarrationMap,
    lastResumableNarration,
    setAlbumQueue,
    playEpisode,
    playAlbumFromStart,
    playAlbumTrack,
    togglePlay,
  } = usePlayer();

  const initialPreserveSlug =
    (location.state as { preserveFocusSlug?: string } | null)?.preserveFocusSlug || '';
  const [aboutOpen, setAboutOpen] = useState(openAboutOnMount);
  const [focusedSlug, setFocusedSlug] = useState<string>(initialPreserveSlug);
  const [dismissedResumeSlug, setDismissedResumeSlug] = useState<string | null>(null);
  const [recalibrateKey, setRecalibrateKey] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [sideBOpen, setSideBOpen] = useState(false);
  const [shutterFlashKey, setShutterFlashKey] = useState(0);
  const [coinOpen, setCoinOpen] = useState(false);
  const [coinOriginRect, setCoinOriginRect] = useState<CoinOriginRect | null>(null);
  const [coinTossId, setCoinTossId] = useState(0);
  const [canvasEcho, setCanvasEcho] = useState<CanvasWhisperEcho | null>(null);
  const [streakNote, setStreakNote] = useState<CanvasStreakNote | null>(null);
  const [wordmarkSweepKey, setWordmarkSweepKey] = useState(0);
  const [whisperTagline, setWhisperTagline] = useState<string | null>(null);
  const [compassSpinCount, setCompassSpinCount] = useState(0);
  const [edgeColors, setEdgeColors] = useState<CoverEdgeColors>(() =>
    buildFallbackEdgeColors(DEFAULT_STUDY_PALETTE)
  );

  const wheelLockRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const coverClickTimerRef = useRef<number | null>(null);
  const echoTimerRef = useRef<number | null>(null);
  const streakTimerRef = useRef<number | null>(null);
  const whisperTimerRef = useRef<number | null>(null);
  const whisperCursorRef = useRef<number>(0);
  const streakCursorRef = useRef<number>(0);
  const cinemaStageWrapRef = useRef<HTMLDivElement | null>(null);
  const cinemaArtRef = useRef<HTMLButtonElement | null>(null);
  const cinemaVinylRef = useRef<HTMLButtonElement | null>(null);
  const lastSyncedTrackKeyRef = useRef<string | null>(
    currentEpisode && (isAlbumSession || isFloatingSession || isPlaying)
      ? `${currentEpisode.slug}:${trackMode}`
      : null
  );
  const consumedLocationKeyRef = useRef<string | null>(
    initialPreserveSlug ? location.key : null
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    if (openAboutOnMount) setAboutOpen(true);
  }, [openAboutOnMount]);

  useEffect(() => {
    return () => {
      if (coverClickTimerRef.current) window.clearTimeout(coverClickTimerRef.current);
      if (echoTimerRef.current) window.clearTimeout(echoTimerRef.current);
      if (streakTimerRef.current) window.clearTimeout(streakTimerRef.current);
      if (whisperTimerRef.current) window.clearTimeout(whisperTimerRef.current);
    };
  }, []);

  const episodes = useMemo(
    () => (catalog ? sortEpisodesChronological(catalog.episodes) : []),
    [catalog]
  );

  const playableSongs = useMemo(
    () => episodes.filter((ep) => Boolean(ep.themeSong?.audioUrl)),
    [episodes]
  );

  useEffect(() => {
    if (playableSongs.length > 0) {
      setAlbumQueue(playableSongs);
    }
  }, [playableSongs, setAlbumQueue]);

  useEffect(() => {
    const siteTitle = catalog?.site?.title || 'Being 的世界';
    const enTitle = catalog?.site?.enTitle || "BEING'S SMALL WORLD";
    document.title = `${siteTitle} · ${enTitle}`;
  }, [catalog?.site?.title, catalog?.site?.enTitle]);

  // 从单篇或展墙带着当前画幅拉回首页时，精准落在对应小世界槽位（按 location.key 去重消费，零多余路由重绘）
  useEffect(() => {
    if (consumedLocationKeyRef.current === location.key) return;
    const state = location.state as { preserveFocusSlug?: string } | null;
    if (!state?.preserveFocusSlug || episodes.length === 0) return;
    if (episodes.some((ep) => ep.slug === state.preserveFocusSlug)) {
      consumedLocationKeyRef.current = location.key;
      setFocusedSlug(state.preserveFocusSlug);
    }
  }, [location.key, location.state, episodes]);

  useEffect(() => {
    if (episodes.length === 0) return;
    if (!episodes.some((ep) => ep.slug === focusedSlug)) {
      setFocusedSlug(episodes[episodes.length - 1].slug);
    }
  }, [episodes, focusedSlug]);

  // 带音跨页回到首页、连播自动切曲或浮窗切换声道时，暗房画境与游标轻柔同步；
  // 同一篇章同一声道暂停后再继续播，绝不强行把用户正在浏览的其他篇章拉回
  useEffect(() => {
    if (!currentEpisode || (!isAlbumSession && !isFloatingSession && !isPlaying)) {
      lastSyncedTrackKeyRef.current = null;
      return;
    }
    const trackKey = `${currentEpisode.slug}:${trackMode}`;
    if (
      lastSyncedTrackKeyRef.current !== trackKey &&
      episodes.some((ep) => ep.slug === currentEpisode.slug)
    ) {
      lastSyncedTrackKeyRef.current = trackKey;
      setFocusedSlug(currentEpisode.slug);
    }
  }, [isAlbumSession, isFloatingSession, isPlaying, trackMode, currentEpisode, episodes]);

  // 切换聚焦篇章时清理挂起的封面单击定时器，避免误开新篇章灯箱
  useEffect(() => {
    if (coverClickTimerRef.current) {
      window.clearTimeout(coverClickTimerRef.current);
      coverClickTimerRef.current = null;
    }
  }, [focusedSlug]);

  const focusedIndex = useMemo(() => {
    if (episodes.length === 0) return 0;
    const idx = episodes.findIndex((ep) => ep.slug === focusedSlug);
    return idx >= 0 ? idx : episodes.length - 1;
  }, [episodes, focusedSlug]);

  const focusedEpisode: EpisodeItem | null =
    episodes[focusedIndex] || episodes[episodes.length - 1] || null;

  const handleStep = useCallback(
    (delta: -1 | 1) => {
      if (episodes.length <= 1) return;
      setFocusedSlug((prev) => {
        const idx = episodes.findIndex((ep) => ep.slug === prev);
        const base = idx >= 0 ? idx : episodes.length - 1;
        const nextIdx = (base + delta + episodes.length) % episodes.length;
        return episodes[nextIdx].slug;
      });
    },
    [episodes]
  );

  useEffect(() => {
    if (episodes.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (aboutOpen || lightboxOpen || coinOpen || sideBOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleStep(1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleStep(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [aboutOpen, lightboxOpen, coinOpen, sideBOpen, episodes.length, handleStep]);

  useEffect(() => {
    if (episodes.length <= 1) return;
    const onWheel = (e: WheelEvent) => {
      if (aboutOpen || lightboxOpen || coinOpen || sideBOpen) return;
      if (window.innerWidth < 1024) return;
      const magnitude = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(magnitude) < 18) return;
      const now = performance.now();
      if (now - wheelLockRef.current < 480) return;
      wheelLockRef.current = now;
      handleStep(magnitude > 0 ? 1 : -1);
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => window.removeEventListener('wheel', onWheel);
  }, [aboutOpen, lightboxOpen, coinOpen, sideBOpen, episodes.length, handleStep]);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 155, damping: 24, mass: 0.6 });
  const smoothY = useSpring(pointerY, { stiffness: 155, damping: 24, mass: 0.6 });
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-4.5, 4.5]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [4.5, -4.5]);
  const sheenX = useTransform(smoothX, [-0.5, 0.5], ['12%', '88%']);
  const sheenY = useTransform(smoothY, [-0.5, 0.5], ['12%', '88%']);
  const sheenBackground = useTransform(
    [sheenX, sheenY],
    ([x, y]) =>
      `radial-gradient(280px circle at ${x} ${y}, rgba(255, 250, 240, 0.14), transparent 68%)`
  );
  const impastoMaskImage = useTransform(
    [sheenX, sheenY],
    ([x, y]) => `radial-gradient(220px circle at ${x} ${y}, rgba(0, 0, 0, 0.92), transparent 72%)`
  );
  // 鼠标掠射笔触高光纹理仅桌面悬停可见，移动端跳过 256×256 同步纹理烘焙
  const impastoSheenUrl = useMemo(
    () => (isDesktopLg ? getImpastoSheenTexture() : null),
    [isDesktopLg]
  );

  const handleFrameMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (reduced || e.pointerType === 'touch') return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
      pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
    },
    [pointerX, pointerY, reduced]
  );

  const handleFrameLeave = useCallback(() => {
    pointerX.set(0);
    pointerY.set(0);
  }, [pointerX, pointerY]);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      if (aboutOpen || lightboxOpen || coinOpen || sideBOpen) {
        touchStartRef.current = null;
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('[data-testid="aperture-dial-rail"], [data-no-canvas-dblclick="true"]')
      ) {
        touchStartRef.current = null;
        return;
      }
      const t = e.touches[0];
      if (!t) return;
      touchStartRef.current = { x: t.clientX, y: t.clientY };
    },
    [aboutOpen, lightboxOpen, coinOpen, sideBOpen]
  );

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (aboutOpen || lightboxOpen || coinOpen || sideBOpen) return;
      const t = e.changedTouches[0];
      if (!start || !t) return;
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        handleStep(dx < 0 ? 1 : -1);
      }
    },
    [aboutOpen, lightboxOpen, coinOpen, sideBOpen, handleStep]
  );

  const handlePlayFullEp = useCallback(() => {
    playAlbumFromStart(playableSongs);
  }, [playAlbumFromStart, playableSongs]);

  const handlePlayFocusedSong = useCallback(
    (ep: EpisodeItem) => {
      playAlbumTrack(ep, { queue: playableSongs });
    },
    [playAlbumTrack, playableSongs]
  );

  const handlePlayFocusedNarration = useCallback(
    (ep: EpisodeItem) => {
      if (!ep.audioUrl) return;
      if (currentEpisode?.slug === ep.slug && trackMode === 'narration') {
        togglePlay();
        return;
      }
      playEpisode(ep);
    },
    [currentEpisode?.slug, trackMode, togglePlay, playEpisode]
  );

  // 方案 A：单击封面打开高清原画灯箱；双击封面快门闪烁并直接播放/暂停原声曲
  const handleCoverClick = useCallback(() => {
    if (!focusedEpisode) return;
    if (coverClickTimerRef.current) {
      window.clearTimeout(coverClickTimerRef.current);
      coverClickTimerRef.current = null;
      setShutterFlashKey((k) => k + 1);
      if (focusedEpisode.themeSong?.audioUrl) {
        handlePlayFocusedSong(focusedEpisode);
      }
      return;
    }

    coverClickTimerRef.current = window.setTimeout(() => {
      coverClickTimerRef.current = null;
      setLightboxOpen(true);
    }, 260);
  }, [focusedEpisode, handlePlayFocusedSong]);

  // Logo 单击：暗房星轨几何校准重绘；双击：原位弹出硬币翻转回正纯炫技（绝不切篇、绝不打断音乐）
  const handleLogoSingleClick = useCallback(() => {
    setRecalibrateKey((k) => k + 1);
  }, []);

  const handleLogoDoubleClick = useCallback(
    (originRect: CoinOriginRect | null) => {
      if (coinOpen) return;
      setLightboxOpen(false);
      setSideBOpen(false);
      setAboutOpen(false);
      setCoinOriginRect(originRect);
      setCoinTossId((id) => id + 1);
      setCoinOpen(true);
    },
    [coinOpen]
  );

  const handleCoinOracleComplete = useCallback(() => {
    setCoinOpen(false);
    setRecalibrateKey((k) => k + 1);
  }, []);

  const palette = focusedEpisode?.coverPalette || DEFAULT_STUDY_PALETTE;
  const coverUrl = resolveEpisodeCoverUrl(focusedEpisode, isMobileViewport);
  const cinemaTargetKey = focusedEpisode ? `cinema:${focusedEpisode.slug}` : '';
  const isArtworkLandingHere = Boolean(cinemaTargetKey && activeTargetKey === cinemaTargetKey);

  useEffect(() => {
    if (!cinemaTargetKey) return;
    registerArtworkTarget(cinemaTargetKey, cinemaArtRef.current);
    return () => registerArtworkTarget(cinemaTargetKey, null);
  }, [cinemaTargetKey, registerArtworkTarget]);

  const handlePullIntoEpisode = useCallback(() => {
    void preloadSpreadReaderPage();
    if (!focusedEpisode || !coverUrl) return;
    const fromRect = getElementRect(cinemaArtRef.current);
    if (!fromRect) return;
    const sourceImage =
      (cinemaArtRef.current?.querySelector('img') as HTMLImageElement | null) || null;
    launchArtworkFlight({
      slug: focusedEpisode.slug,
      coverUrl,
      sourceImage,
      palette: focusedEpisode.coverPalette || DEFAULT_STUDY_PALETTE,
      fromRect,
      kind: 'dive-into-painting',
    });
  }, [focusedEpisode, coverUrl, getElementRect, launchArtworkFlight]);

  const handleWarmSpreadRoute = useCallback(() => {
    void preloadSpreadReaderPage();
  }, []);

  const handleWarmWorldsRoute = useCallback(() => {
    void preloadWorldsGalleryPage();
  }, []);

  const handlePullOutToWorlds = useCallback(() => {
    if (!focusedEpisode || !coverUrl) return;
    const fromRect = getElementRect(cinemaArtRef.current);
    if (!fromRect) return;
    launchArtworkFlight({
      slug: focusedEpisode.slug,
      targetKey: `worlds:${focusedEpisode.slug}`,
      coverUrl,
      palette: focusedEpisode.coverPalette || DEFAULT_STUDY_PALETTE,
      fromRect,
      kind: 'pull-out-worlds',
    });
  }, [focusedEpisode, coverUrl, getElementRect, launchArtworkFlight]);

  // 双击暗房空白画布：测绘准星 + 主色光纹涟漪 + 当前小世界隐藏诗意注脚
  const handleCanvasDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!focusedEpisode || lightboxOpen || aboutOpen || coinOpen || sideBOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'button, a, input, textarea, [role="tab"], [data-no-canvas-dblclick="true"]'
        )
      ) {
        return;
      }

      const pal = focusedEpisode.coverPalette || DEFAULT_STUDY_PALETTE;
      const quote =
        getSignatureLyricLine(focusedEpisode) ||
        catalog?.site?.tagline ||
        '一些没写进架构图里的念头与心绪。';
      const coord = getOrbitCoord(focusedEpisode.episodeNumber);
      const id = Date.now();

      setStreakNote(null);
      setCanvasEcho({
        id,
        x: e.clientX,
        y: e.clientY,
        coord,
        quote,
        color: pal.primary,
      });

      if (echoTimerRef.current) window.clearTimeout(echoTimerRef.current);
      echoTimerRef.current = window.setTimeout(() => {
        setCanvasEcho((prev) => (prev?.id === id ? null : prev));
      }, 2550);
    },
    [focusedEpisode, lightboxOpen, aboutOpen, coinOpen, sideBOpen, catalog?.site?.tagline]
  );

  const circadianMood = useMemo(() => getCircadianMood(), []);
  const blueprintClicksRef = useRef<number[]>([]);

  // 点击白墨手写艺术字：墨迹香槟金流光重镀 + 副语位轮换闪现含时辰限定的 Being 暗房私语
  const handleWordmarkClick = useCallback(() => {
    setWordmarkSweepKey((k) => k + 1);
    const pool = circadianMood.whispers;
    const nextWhisper = pool[whisperCursorRef.current % pool.length];
    whisperCursorRef.current += 1;
    setWhisperTagline(nextWhisper);
    if (whisperTimerRef.current) window.clearTimeout(whisperTimerRef.current);
    whisperTimerRef.current = window.setTimeout(() => {
      setWhisperTagline(null);
    }, 3400);
  }, [circadianMood.whispers]);

  // 桌面端（>= 1024px）三击顶栏 BEING'S SMALL WORLD 文字标：开关「架构底稿透视」（小窗口 / 手机端静默忽略）
  const handleBlueprintTitleClick = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) return;
    const now = performance.now();
    const recent = blueprintClicksRef.current.filter((t) => now - t < 680);
    recent.push(now);
    if (recent.length >= 3) {
      blueprintClicksRef.current = [];
      dispatchBlueprintToggle();
    } else {
      blueprintClicksRef.current = recent;
    }
  }, []);

  // 点击分割丝线香槟金小菱形：随机跃迁至另一个小世界并重绘测绘几何线（切篇不自动播放、不打断音频）
  const handleCompassShuffle = useCallback(() => {
    setCompassSpinCount((c) => c + 1);
    setRecalibrateKey((k) => k + 1);
    if (episodes.length <= 1 || !focusedEpisode) return;
    const candidates = episodes.filter((ep) => ep.slug !== focusedEpisode.slug);
    if (candidates.length === 0) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setFocusedSlug(pick.slug);
  }, [episodes, focusedEpisode]);

  // 空白区 5 连击显影脉冲回调：在落点旁轻柔浮现暗房手记签
  const handleStreakTrigger = useCallback(
    (event: CanvasStreakNoteEvent) => {
      if (!focusedEpisode || lightboxOpen || aboutOpen || coinOpen || sideBOpen) return;
      const pal = focusedEpisode.coverPalette || DEFAULT_STUDY_PALETTE;
      const note =
        DARKROOM_STREAK_NOTES[streakCursorRef.current % DARKROOM_STREAK_NOTES.length];
      streakCursorRef.current += 1;
      const coord = getOrbitCoord(focusedEpisode.episodeNumber);
      setCanvasEcho(null);
      setStreakNote({
        id: event.id,
        x: event.x,
        y: event.y,
        coord,
        note,
        color: pal.primary,
      });
      if (streakTimerRef.current) window.clearTimeout(streakTimerRef.current);
      streakTimerRef.current = window.setTimeout(() => {
        setStreakNote((prev) => (prev?.id === event.id ? null : prev));
      }, 2650);
    },
    [focusedEpisode, lightboxOpen, aboutOpen, coinOpen, sideBOpen]
  );

  const song = focusedEpisode?.themeSong;
  const focusedDate = formatEpisodeDate(focusedEpisode);
  const focusedDateTooltip = formatEpisodeDateTimeTooltip(focusedEpisode);
  const hasPlayableSong = Boolean(song?.audioUrl);
  const hasPlayableNarration = Boolean(focusedEpisode?.audioUrl);
  const isFocusedMusicActive = Boolean(
    focusedEpisode && currentEpisode?.slug === focusedEpisode.slug && trackMode === 'music'
  );
  const isFocusedMusicPlaying = isFocusedMusicActive && isPlaying;
  const isFocusedNarrationActive = Boolean(
    focusedEpisode && currentEpisode?.slug === focusedEpisode.slug && trackMode === 'narration'
  );
  const isFocusedNarrationPlaying = isFocusedNarrationActive && isPlaying;
  const { lyricsData: focusedLyrics } = useEpisodeLyrics(
    focusedEpisode,
    Boolean(focusedEpisode && isFocusedMusicActive && hasEpisodeTimedLyrics(focusedEpisode))
  );
  // 仅在聚焦篇处于文稿朗读态时惰性加载并共享 24 期 LRU 缓存（严格守住静默首屏零预拉取基线）
  const { transcript: focusedTranscript } = useEpisodeTranscript(
    focusedEpisode,
    Boolean(focusedEpisode && isFocusedNarrationActive)
  );
  const stageRhythmMode: RhythmLightMode = isFocusedMusicPlaying
    ? 'music'
    : isFocusedNarrationPlaying
      ? 'narration'
      : 'idle';
  const stageRhythmActive = isFocusedMusicPlaying || isFocusedNarrationPlaying;
  const isPlayingAnyAlbumSong = Boolean(
    isPlaying &&
      trackMode === 'music' &&
      currentEpisode &&
      playableSongs.some((ep) => ep.slug === currentEpisode.slug)
  );
  const showFloatingBar = Boolean(
    currentEpisode && (isFloatingSession || isAlbumSession || isPlaying)
  );

  // 仅在首页朗读态激活时惰性采样 12 锚点真实四边水彩颜料色（与单篇页 100% 同源）
  useEffect(() => {
    setEdgeColors(buildFallbackEdgeColors(palette));
    if (!isFocusedNarrationPlaying || !coverUrl) return;
    let cancelled = false;
    extractCoverEdgeColors(coverUrl, palette).then((sampled) => {
      if (!cancelled) setEdgeColors(sampled);
    });
    return () => {
      cancelled = true;
    };
  }, [isFocusedNarrationPlaying, coverUrl, palette]);

  const displayedTagline =
    whisperTagline || catalog?.site?.tagline || '一些没写进架构图里的念头与心绪。';
  const focusedSavedNarration = focusedEpisode ? savedNarrationMap[focusedEpisode.slug] : undefined;
  const narrationButtonPrimary = isFocusedNarrationPlaying || !hasPlayableSong;
  const narrationButtonText = isFocusedNarrationPlaying
    ? '暂停朗读'
    : (isFocusedNarrationActive && hasPlaybackProgress) || Boolean(focusedSavedNarration)
      ? '继续朗读'
      : '听我读';

  const resumePromptEpisode = useMemo(() => {
    if (!lastResumableNarration) return null;
    if (dismissedResumeSlug === lastResumableNarration.slug) return null;
    if (isPlaying || isFloatingSession || isAlbumSession) return null;
    return episodes.find((ep) => ep.slug === lastResumableNarration.slug) || null;
  }, [
    lastResumableNarration,
    dismissedResumeSlug,
    isPlaying,
    isFloatingSession,
    isAlbumSession,
    episodes,
  ]);

  const handleOpenResumeEpisode = useCallback(() => {
    if (!resumePromptEpisode) return;
    void preloadSpreadReaderPage();
    navigate(`/episode/${resumePromptEpisode.slug}`, {
      state: { autoResumeNarration: true },
    });
  }, [navigate, resumePromptEpisode]);

  return (
    <div
      data-testid="cinema-entrance"
      data-circadian-phase={circadianMood.phase}
      data-focused-slug={focusedEpisode?.slug || ''}
      className="cinema-desktop-lock relative flex min-h-[100dvh] flex-col overflow-x-clip bg-[#0B0A0C] text-[#F2EDE2]"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onDoubleClick={handleCanvasDoubleClick}
    >
      <ApertureBackdrop
        coverUrl={coverUrl}
        episodeNumber={focusedEpisode?.episodeNumber || 1}
        totalEpisodes={episodes.length || 6}
        palette={palette}
        isPlaying={isPlaying}
        paused={aboutOpen || lightboxOpen || coinOpen || sideBOpen}
        mode="cinema"
        recalibrateKey={recalibrateKey}
      />

      {/* 极克制暗房本地时辰边缘微色温（深夜/清早柔和暖意，不干扰油画原色） */}
      {circadianMood.edgeTintRgba && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[2]"
          style={{
            background: `radial-gradient(62% 48% at 92% 6%, ${circadianMood.edgeTintRgba} 0%, transparent 66%)`,
          }}
        />
      )}

      {/* 首页专属暗房点击 × 移动光学彩蛋画布（仅桌面端懒挂载，移动端零画布与监听开销） */}
      {isDesktopLg && (
        <Suspense fallback={null}>
          <CinemaPointerPlayground
            palette={palette}
            disabled={aboutOpen || lightboxOpen || coinOpen || sideBOpen}
            onStreakTrigger={handleStreakTrigger}
          />
        </Suspense>
      )}

      {/* 空白区 5 连击隐秘暗房手记签 */}
      <AnimatePresence>
        {streakNote && (
          <motion.div
            key={streakNote.id}
            aria-live="polite"
            data-testid="canvas-streak-note"
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: reduced ? 0.01 : 0.34, ease: [0.22, 1, 0.36, 1] }}
            style={{
              left: `clamp(16px, ${streakNote.x + 18}px, calc(100vw - 318px))`,
              top: `clamp(84px, ${streakNote.y - 26}px, calc(100dvh - 118px))`,
            }}
            className="pointer-events-none fixed z-30 max-w-[302px] rounded-[12px] border border-[#D4AF6A]/35 bg-[#0D0F14]/88 px-3.5 py-2.5 backdrop-blur-md shadow-[0_20px_46px_-14px_rgba(0,0,0,0.88)]"
          >
            <div className="flex items-center gap-1.5 whitespace-nowrap font-num-tabular text-[9.5px] tracking-[0.16em] text-[#D4AF6A]/92">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: rgbStr(streakNote.color, 0.95) }}
              />
              <span>DARKROOM NOTE · {streakNote.coord}</span>
            </div>
            <p className="mt-1.5 font-editorial text-xs leading-relaxed text-[#F5F2EB]/88">
              {streakNote.note}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 暗房空白处双击：建筑测绘光学准星 + 声波涟漪 + 诗意浮句彩蛋 */}
      <AnimatePresence>
        {canvasEcho && (
          <motion.div
            key={canvasEcho.id}
            aria-hidden="true"
            data-testid="canvas-whisper-echo"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.01 : 0.3 }}
            className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
          >
            {/* 扩散声波光环 */}
            <motion.span
              initial={reduced ? { scale: 1, opacity: 0.45 } : { scale: 0.25, opacity: 0.85 }}
              animate={{ scale: 2.3, opacity: 0 }}
              transition={{ duration: reduced ? 0.01 : 1.15, ease: [0.16, 1, 0.3, 1] }}
              style={{
                left: canvasEcho.x,
                top: canvasEcho.y,
                borderColor: rgbStr(canvasEcho.color, 0.78),
                boxShadow: `0 0 24px ${rgbStr(canvasEcho.color, 0.42)}`,
              }}
              className="absolute -ml-7 -mt-7 h-14 w-14 rounded-full border"
            />

            {/* 精密测绘十字准星 */}
            <motion.span
              initial={reduced ? { scale: 1, opacity: 0.9 } : { scale: 0.4, opacity: 0, rotate: -45 }}
              animate={{ scale: 1, opacity: 0.92, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: reduced ? 0.01 : 0.34, ease: [0.22, 1, 0.36, 1] }}
              style={{ left: canvasEcho.x, top: canvasEcho.y }}
              className="absolute -ml-3 -mt-3 h-6 w-6"
            >
              <span className="absolute top-1/2 left-0 h-[1px] w-full -translate-y-1/2 bg-[#D4AF6A]/80" />
              <span className="absolute top-0 left-1/2 h-full w-[1px] -translate-x-1/2 bg-[#D4AF6A]/80" />
              <span
                className="absolute top-1/2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ backgroundColor: rgbStr(canvasEcho.color, 0.98) }}
              />
            </motion.span>

            {/* 坐标与隐藏短句微注脚（防视口裁切） */}
            <motion.div
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: reduced ? 0.01 : 0.35 }}
              style={{
                left: `clamp(16px, ${canvasEcho.x + 18}px, calc(100vw - 290px))`,
                top: `clamp(84px, ${canvasEcho.y - 24}px, calc(100dvh - 110px))`,
              }}
              className="absolute max-w-[268px] rounded-[12px] border border-white/14 bg-[#0D0F14]/82 px-3.5 py-2.5 backdrop-blur-md shadow-[0_18px_40px_-14px_rgba(0,0,0,0.85)]"
            >
              <p className="font-num-tabular text-[9.5px] tracking-[0.22em] text-[#D4AF6A]/88">
                {canvasEcho.coord}
              </p>
              <p className="mt-1 font-editorial text-xs leading-relaxed text-[#F5F2EB]/86">
                {canvasEcho.quote}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 极净暗房顶栏：月光星盘圆徽（单击校准 / 双击抛硬币） + 英文题标（三击进入架构底稿透视） + 优雅微胶囊导航 */}
      <header className="relative z-20 mx-auto flex h-16 w-full max-w-[1360px] shrink-0 items-center justify-between gap-3 px-5 sm:px-8 lg:h-[74px] lg:px-12">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandLogoButton
            size="sm"
            tone="dark"
            title=""
            subtitle=""
            ariaLabel={catalog?.site?.title || 'Being 的世界'}
            tooltip="单击校准星轨 · 双击弹出星盘硬币"
            onSingleClick={handleLogoSingleClick}
            onDoubleClick={handleLogoDoubleClick}
          />
          <button
            type="button"
            onClick={handleBlueprintTitleClick}
            data-testid="blueprint-wordmark-trigger"
            data-no-canvas-dblclick="true"
            title="BEING'S SMALL WORLD"
            className="hidden cursor-default truncate font-num-tabular text-[10px] uppercase tracking-[0.26em] text-[#F5F2EB]/44 transition-colors hover:text-[#F5F2EB]/66 focus:outline-none min-[380px]:inline-block"
          >
            {catalog?.site?.enTitle || "BEING'S SMALL WORLD"}
          </button>
        </div>

        <nav aria-label="主导航" className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <Link
            to="/worlds"
            onClick={handlePullOutToWorlds}
            onPointerEnter={handleWarmWorldsRoute}
            onFocus={handleWarmWorldsRoute}
            data-testid="open-all-worlds-link"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/18 bg-[#14161D]/88 px-3.5 text-xs font-medium tracking-[0.04em] text-[#F5F2EB] transition-all hover:border-[#F5F2EB]/55 hover:bg-white/[0.12] sm:px-4 lg:bg-white/[0.06] lg:backdrop-blur-md"
          >
            <SquaresFour size={13} weight="regular" className="shrink-0 text-[#D4AF6A]" />
            <span>全部小世界</span>
            {episodes.length > 0 && (
              <span className="font-num-tabular text-[10.5px] tracking-[0.1em] text-[#F5F2EB]/55">
                {formatPadNumber(episodes.length)}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-white/14 bg-[#12141B]/84 px-3.5 text-xs font-medium text-[#F5F2EB]/76 transition-all hover:border-white/40 hover:bg-white/[0.08] hover:text-[#F5F2EB] lg:bg-white/[0.03] lg:backdrop-blur-sm"
          >
            关于
          </button>
        </nav>
      </header>

      {/* 中央暗房巨幕聚焦舞台 */}
      <main
        className={`relative z-10 mx-auto flex w-full max-w-[1360px] flex-1 flex-col justify-between px-5 sm:px-8 lg:px-12 ${
          showFloatingBar ? 'pb-24 sm:pb-24 lg:pb-[88px]' : 'pb-6 sm:pb-8 lg:pb-7'
        }`}
      >
        {catalogLoading ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <div className="h-5 w-5 animate-pulse rounded-full bg-white/25" />
            <p className="text-xs tracking-[0.16em] text-[#F5F2EB]/55">正在点亮暗房...</p>
          </div>
        ) : catalogError || !focusedEpisode ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <h1 className="font-editorial text-2xl font-medium text-[#F6F4EE]">暂无法读取世界目录</h1>
            <p className="mt-3 text-sm text-[#F5F2EB]/60">
              {catalogError || '请先运行 node SourceCode/pipeline/sync-site.mjs 生成目录。'}
            </p>
          </div>
        ) : (
          <>
            <section
              aria-label="暗房光学巨幕舞台"
              data-testid="cinema-stage"
              className="flex flex-1 items-center py-4 sm:py-6 lg:py-2"
            >
              <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-12 xl:gap-16">
                {/* 左侧：满幅水彩真迹（单击赏画灯箱 / 双击快门播歌）+ 可点击精工暗房黑胶 + 音乐节奏洒光 */}
                <div className="flex items-center justify-center">
                  <div
                    ref={cinemaStageWrapRef}
                    className="sleeve-perspective group/art relative w-[78vw] max-w-[330px] pr-[17%] sm:max-w-[400px] lg:w-[min(47vw,52vh,504px)] lg:max-w-none"
                    onPointerMove={handleFrameMove}
                    onPointerLeave={handleFrameLeave}
                  >
                    <RhythmLightStage
                      mode={stageRhythmMode}
                      active={stageRhythmActive && !aboutOpen && !lightboxOpen && !coinOpen && !sideBOpen}
                      palette={palette}
                      edgeColors={edgeColors}
                      scope="cinema"
                      coverElRef={cinemaArtRef}
                      vinylElRef={cinemaVinylRef}
                      cssTargetRef={cinemaStageWrapRef}
                      className="-inset-x-[34%] -inset-y-[30%]"
                    />
                    <motion.div
                      style={reduced ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
                      className="relative z-10 w-full"
                    >
                      {/* 画框四角极细建筑测绘 L 取景角标：朗读态保持中性沉静细线，非朗读态 Hover 外扩 4px 锁焦 */}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute -top-3 -left-3 z-20 h-3.5 w-3.5 border-t border-l transition-all duration-300 ease-out ${
                          isFocusedNarrationPlaying
                            ? 'border-[#F5F2EB]/24'
                            : 'border-[#F5F2EB]/34 group-hover/art:-translate-x-1 group-hover/art:-translate-y-1 group-hover/art:border-[#D4AF6A]/78'
                        }`}
                      />
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute -top-3 -right-3 z-20 h-3.5 w-3.5 border-t border-r transition-all duration-300 ease-out ${
                          isFocusedNarrationPlaying
                            ? 'border-[#F5F2EB]/18'
                            : 'border-[#F5F2EB]/24 group-hover/art:translate-x-1 group-hover/art:-translate-y-1 group-hover/art:border-[#D4AF6A]/68'
                        }`}
                      />
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute -bottom-3 -left-3 z-20 h-3.5 w-3.5 border-b border-l transition-all duration-300 ease-out ${
                          isFocusedNarrationPlaying
                            ? 'border-[#F5F2EB]/24'
                            : 'border-[#F5F2EB]/34 group-hover/art:-translate-x-1 group-hover/art:translate-y-1 group-hover/art:border-[#D4AF6A]/78'
                        }`}
                      />
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute -bottom-3 -right-3 z-20 h-3.5 w-3.5 border-b border-r transition-all duration-300 ease-out ${
                          isFocusedNarrationPlaying
                            ? 'border-[#F5F2EB]/18'
                            : 'border-[#F5F2EB]/24 group-hover/art:translate-x-1 group-hover/art:translate-y-1 group-hover/art:border-[#D4AF6A]/68'
                        }`}
                      />

                      {/* 静默态极克制侧光晕染（播歌／朗读时交由 RhythmLightStage 实时声画舞台接管） */}
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute -inset-6 rounded-2xl blur-3xl transition-opacity duration-700 ${
                          stageRhythmActive ? 'opacity-0' : 'opacity-26'
                        }`}
                        style={{
                          background: `radial-gradient(60% 60% at 50% 50%, ${rgbStr(
                            palette.primary,
                            0.4
                          )} 0%, ${rgbStr(palette.secondary, 0.16)} 56%, transparent 100%)`,
                        }}
                      />

                      {/* 可直接点击落针的暗房精工黑胶唱片（播歌滑出洒光，朗读静默收拢将主角交还画作） */}
                      {Boolean(song) && (
                        <button
                          ref={cinemaVinylRef}
                          type="button"
                          onClick={() => hasPlayableSong && handlePlayFocusedSong(focusedEpisode)}
                          disabled={!hasPlayableSong}
                          data-stage-vinyl-state={isFocusedMusicPlaying ? 'spinning' : 'resting'}
                          data-testid="cinema-vinyl-trigger"
                          data-no-canvas-dblclick="true"
                          aria-label={
                            isFocusedMusicPlaying
                              ? `点击黑胶暂停《${song?.title}》`
                              : `点击黑胶直接试听《${song?.title}》`
                          }
                          title={isFocusedMusicPlaying ? '点击黑胶暂停原声曲' : '点击黑胶落针试听原声曲'}
                          className={`absolute top-[3.5%] bottom-[3.5%] right-[-17%] z-0 aspect-square cursor-pointer rounded-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/75 ${
                            isFocusedMusicPlaying
                              ? 'translate-x-[11%] hover:translate-x-[17%]'
                              : isFocusedNarrationPlaying
                                ? 'translate-x-[-7%] group-hover/art:translate-x-[1%] hover:!translate-x-[8%]'
                                : 'translate-x-[-1%] group-hover/art:translate-x-[6%] hover:!translate-x-[14%]'
                          }`}
                        >
                          <CraftVinylDisc
                            palette={palette}
                            episodeNumber={focusedEpisode.episodeNumber}
                            isSpinning={isFocusedMusicPlaying}
                            reactive
                          />
                        </button>
                      )}

                      {/* 1:1 绝对纯粹的满幅水彩原作（方案 A：单击开高清原画灯箱，双击快门播歌；支持跨页空间拉入锚点） */}
                      <button
                        ref={(node) => {
                          cinemaArtRef.current = node;
                          if (cinemaTargetKey) {
                            registerArtworkTarget(cinemaTargetKey, node);
                          }
                        }}
                        type="button"
                        onClick={handleCoverClick}
                        data-testid="cinema-cover-trigger"
                        data-no-canvas-dblclick="true"
                        aria-label={`放大鉴赏 ${formatPadNumber(focusedEpisode.episodeNumber)}：${focusedEpisode.title}（双击直接试听原声）`}
                        title="单击打开暗房原画灯箱 · 双击落针试听原声"
                        className={`relative z-10 block aspect-square w-full cursor-zoom-in overflow-hidden rounded-[2px] border border-white/18 bg-[#121419] p-0 text-left shadow-[0_34px_86px_-22px_rgba(0,0,0,0.88)] transition-transform duration-300 active:scale-[0.992] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0A0B0E] ${
                          isArtworkLandingHere ? 'opacity-0' : 'opacity-100'
                        }`}
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.div
                            key={focusedEpisode.slug}
                            initial={
                              reduced
                                ? { opacity: 1 }
                                : { opacity: 0.16, scale: 1.04 }
                            }
                            animate={{ opacity: 1, scale: 1 }}
                            exit={
                              reduced
                                ? { opacity: 1 }
                                : { opacity: 0.12, scale: 0.985 }
                            }
                            transition={{
                              duration: reduced ? 0.01 : 0.45,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="h-full w-full will-change-transform"
                          >
                            {coverUrl ? (
                              <div className="relative h-full w-full">
                                <img
                                  src={coverUrl}
                                  alt={focusedEpisode.title}
                                  width={768}
                                  height={768}
                                  fetchPriority="high"
                                  decoding="async"
                                  className="h-full w-full object-cover"
                                />
                                {isFocusedNarrationPlaying && (
                                  <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0"
                                    style={{
                                      backgroundColor: 'rgba(255, 250, 240, 0.085)',
                                      opacity: 'var(--rhythm-voice, 0)',
                                    }}
                                  />
                                )}
                              </div>
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-white/30">
                                <MusicNotes size={36} />
                              </div>
                            )}
                          </motion.div>
                        </AnimatePresence>

                        {/* 双击封面时的暗房快门光学脉冲 */}
                        {shutterFlashKey > 0 && !reduced && (
                          <motion.div
                            key={`shutter-${shutterFlashKey}`}
                            aria-hidden="true"
                            initial={{ opacity: 0.65, scale: 0.94 }}
                            animate={{ opacity: 0, scale: 1.03 }}
                            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                            className="pointer-events-none absolute inset-0 z-30 border-2 border-[#D4AF6A]/85 bg-white/15"
                          />
                        )}

                        {!reduced && (
                          <>
                            <motion.div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-300 group-hover/art:opacity-100"
                              style={{ background: sheenBackground }}
                            />
                            {impastoSheenUrl && (
                              <motion.div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 z-20 opacity-0 mix-blend-overlay transition-opacity duration-300 group-hover/art:opacity-90"
                                style={{
                                  backgroundImage: `url(${impastoSheenUrl})`,
                                  backgroundSize: '240px 240px',
                                  backgroundRepeat: 'repeat',
                                  WebkitMaskImage: impastoMaskImage,
                                  maskImage: impastoMaskImage,
                                }}
                              />
                            )}
                          </>
                        )}
                      </button>
                    </motion.div>
                  </div>
                </div>

                {/* 右侧：左题字（Hover 与点击重镀香槟金扫光 + 暗房私语）× 右对齐注脚的不对称平衡排印 + 双主角磁吸高定胶囊 */}
                <div className="flex w-full flex-col items-start lg:max-w-[528px]">
                  <div className="w-full">
                    <h1 className="m-0">
                      <button
                        type="button"
                        onClick={handleWordmarkClick}
                        data-testid="cinema-wordmark-trigger"
                        data-no-canvas-dblclick="true"
                        aria-label={catalog?.site?.title || 'Being 的世界'}
                        title="点击重落暖金笔锋并浮现暗房私语"
                        className="group/wordmark relative -ml-0.5 inline-block max-w-full cursor-pointer select-none border-0 bg-transparent p-0 text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/65"
                      >
                        <BeingWorldWordmark
                          palette={palette}
                          sweepKey={wordmarkSweepKey}
                          size="hero"
                        />
                      </button>
                    </h1>
                    <div className="mt-2.5 flex min-h-[24px] w-full items-center justify-end gap-3">
                      <span
                        aria-hidden="true"
                        className={`h-[1px] w-10 transition-colors duration-500 sm:w-16 ${
                          whisperTagline
                            ? 'bg-gradient-to-r from-transparent to-[#D4AF6A]/65'
                            : 'bg-gradient-to-r from-transparent to-white/24'
                        }`}
                      />
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.p
                          key={displayedTagline}
                          data-testid="cinema-tagline"
                          data-tagline-whisper={whisperTagline ? 'true' : 'false'}
                          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                          transition={{ duration: reduced ? 0.01 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                          className={`text-right font-editorial font-light text-[13.5px] leading-[1.75] tracking-[0.06em] sm:text-[14px] ${
                            whisperTagline ? 'text-[#E9CFA0]/92' : 'text-[#E8E2D4]/64'
                          }`}
                        >
                          {displayedTagline}
                        </motion.p>
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* 油画刮刀笔锋分割线（右侧香槟金小菱形为隐秘「小世界随机罗盘」彩蛋） */}
                  <div className="my-5 flex w-full items-center gap-2.5 sm:my-6">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-500"
                      style={{
                        backgroundColor: rgbStr(palette.primary, 0.96),
                        boxShadow: `0 0 10px ${rgbStr(palette.primary, 0.78)}`,
                      }}
                    />
                    <BrushStrokeRule
                      color={palette.primary}
                      secondaryColor={[245, 242, 235]}
                      opacity={0.44}
                      className="h-[6px] flex-1"
                    />
                    <button
                      type="button"
                      onClick={handleCompassShuffle}
                      data-testid="cinema-compass-trigger"
                      data-no-canvas-dblclick="true"
                      aria-label="随机漫游另一个小世界"
                      title="暗房罗盘 · 随机漫游另一个小世界"
                      className="group/compass -m-2 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/70"
                    >
                      <motion.span
                        aria-hidden="true"
                        animate={{ rotate: 45 + compassSpinCount * 180 }}
                        transition={
                          reduced
                            ? { duration: 0.01 }
                            : { type: 'spring', stiffness: 220, damping: 18 }
                        }
                        className="block h-1.5 w-1.5 border border-[#D4AF6A]/70 transition-all duration-300 group-hover/compass:scale-125 group-hover/compass:border-[#F0D69A] group-hover/compass:shadow-[0_0_10px_rgba(212,175,106,0.75)]"
                      />
                    </button>
                  </div>

                  {/* 当前聚焦篇章 */}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={focusedEpisode.slug}
                      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? { opacity: 1 } : { opacity: 0, y: -8 }}
                      transition={{ duration: reduced ? 0.01 : 0.36, ease: [0.22, 1, 0.36, 1] }}
                      className="w-full"
                    >
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-num-tabular text-[11px] tracking-[0.11em] text-[#F5F2EB]/54 sm:gap-x-2 sm:tracking-[0.2em]">
                        <span className="inline-flex items-center gap-1.5 sm:gap-2">
                          <span className="font-semibold text-[#F6F4EE]">
                            {formatPadNumber(focusedEpisode.episodeNumber)}
                          </span>
                          <span aria-hidden="true">/</span>
                          <span>{formatPadNumber(episodes.length)}</span>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="font-editorial tracking-[0.1em] text-[#F5F2EB]/74 sm:tracking-[0.14em]">
                            {formatChineseChapter(focusedEpisode.episodeNumber)}
                          </span>
                          {focusedDate && (
                            <>
                              <span aria-hidden="true" className="text-white/25">
                                ·
                              </span>
                              <time
                                dateTime={focusedEpisode.createdAt || focusedEpisode.publishedAt}
                                title={focusedDateTooltip}
                                data-testid="cinema-episode-date"
                                className="tracking-[0.1em] text-[#F5F2EB]/60 sm:tracking-[0.14em]"
                              >
                                {focusedDate}
                              </time>
                            </>
                          )}
                        </span>
                        {song?.title && (
                          <span className="inline-flex items-center gap-1.5 sm:gap-2">
                            <span aria-hidden="true" className="hidden text-white/25 min-[380px]:inline">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() => setSideBOpen(true)}
                              data-testid="cinema-side-b-trigger"
                              data-no-canvas-dblclick="true"
                              title="点击翻看黑胶 SIDE B 压片档案"
                              className="cursor-pointer border-b border-transparent font-editorial tracking-[0.04em] text-[#D4AF6A]/92 transition-colors hover:border-[#D4AF6A]/70 hover:text-[#F3D89E] focus:outline-none focus-visible:border-[#D4AF6A] sm:tracking-[0.06em]"
                            >
                              原声《{song.title}》
                            </button>
                          </span>
                        )}
                      </div>

                      <h2 className="mt-3 font-editorial-title text-[26px] leading-[1.42] tracking-[0.03em] text-[#F2EDE2] sm:text-[31px] lg:text-[34px]">
                        <Link
                          to={`/episode/${focusedEpisode.slug}`}
                          onClick={handlePullIntoEpisode}
                          onPointerEnter={handleWarmSpreadRoute}
                          onFocus={handleWarmSpreadRoute}
                          className="transition-opacity hover:opacity-82 focus:outline-none focus-visible:underline"
                        >
                          {focusedEpisode.title}
                        </Link>
                      </h2>

                      <CinemaLiveCaption
                        episode={focusedEpisode}
                        transcript={focusedTranscript}
                        lyricsData={focusedLyrics}
                        palettePrimary={palette.primary}
                        isNarrationActive={isFocusedNarrationActive}
                        isNarrationPlaying={isFocusedNarrationPlaying}
                        isMusicActive={isFocusedMusicActive}
                        isMusicPlaying={isFocusedMusicPlaying}
                      />

                      {/* 高定音响实体键质感双主角按钮组：拉开主次节奏（唯一实心主行动 × 通透次级轻胶囊） */}
                      <div className="mt-7 flex flex-wrap items-center gap-2.5 sm:gap-3">
                        {hasPlayableSong && (
                          <MagneticSurface>
                            <button
                              type="button"
                              onClick={() => handlePlayFocusedSong(focusedEpisode)}
                              data-testid="stage-play-focused-btn"
                              className={`group/play inline-flex items-center gap-2 rounded-full pl-1.5 text-[13px] font-medium transition-all active:scale-[0.98] ${
                                narrationButtonPrimary
                                  ? 'h-10 border border-white/16 bg-[#13151C]/86 pr-4 text-[#F5F2EB]/84 hover:border-[#F5F2EB]/48 hover:bg-white/[0.09] hover:text-[#F5F2EB] lg:bg-white/[0.03] lg:backdrop-blur-md'
                                  : 'h-11 bg-[#F5F2EB] pr-4.5 text-[#0E0F12] shadow-[0_12px_32px_-10px_rgba(245,242,235,0.34)] hover:bg-white hover:shadow-[0_14px_36px_-10px_rgba(245,242,235,0.48)]'
                              }`}
                            >
                              <span
                                className={`flex items-center justify-center rounded-full transition-transform duration-300 group-hover/play:scale-105 ${
                                  narrationButtonPrimary
                                    ? 'h-7 w-7 border border-white/14 bg-white/[0.05] text-[#F5F2EB]'
                                    : 'h-8 w-8 bg-[#0E0F13] text-[#F5F2EB]'
                                }`}
                              >
                                {isFocusedMusicPlaying ? (
                                  <Pause size={12} weight="fill" />
                                ) : (
                                  <Play size={12} weight="fill" className="translate-x-[0.5px]" />
                                )}
                              </span>
                              <span>
                                {isFocusedMusicPlaying
                                  ? `暂停《${song?.title}》`
                                  : `试听《${song?.title}》`}
                              </span>
                            </button>
                          </MagneticSurface>
                        )}

                        {hasPlayableNarration && (
                          <MagneticSurface>
                            <button
                              type="button"
                              onClick={() => handlePlayFocusedNarration(focusedEpisode)}
                              data-testid="stage-play-narration-btn"
                              data-narration-active={isFocusedNarrationPlaying ? 'true' : 'false'}
                              className={`group/voice inline-flex items-center gap-2 rounded-full pl-1.5 text-[13px] font-medium transition-all active:scale-[0.98] ${
                                narrationButtonPrimary
                                  ? 'h-11 bg-[#F5F2EB] pr-4.5 text-[#0E0F12] shadow-[0_12px_32px_-10px_rgba(245,242,235,0.34)] hover:bg-white hover:shadow-[0_14px_36px_-10px_rgba(245,242,235,0.48)]'
                                  : 'h-10 border border-white/16 bg-[#13151C]/86 pr-4 text-[#F5F2EB]/84 hover:border-[#F5F2EB]/48 hover:bg-white/[0.09] hover:text-[#F5F2EB] lg:bg-white/[0.03] lg:backdrop-blur-md'
                              }`}
                            >
                              <span
                                className={`flex items-center justify-center rounded-full transition-transform duration-300 group-hover/voice:scale-105 ${
                                  narrationButtonPrimary
                                    ? 'h-8 w-8 bg-[#0E0F13] text-[#F5F2EB]'
                                    : 'h-7 w-7 border border-white/14 bg-white/[0.05] text-[#D4AF6A]'
                                }`}
                              >
                                {isFocusedNarrationPlaying ? (
                                  <Pause size={12} weight="fill" />
                                ) : (
                                  <Waveform size={12} weight="bold" />
                                )}
                              </span>
                              <span>{narrationButtonText}</span>
                            </button>
                          </MagneticSurface>
                        )}

                        <MagneticSurface>
                          <Link
                            to={`/episode/${focusedEpisode.slug}`}
                            onClick={handlePullIntoEpisode}
                            onPointerEnter={handleWarmSpreadRoute}
                            onFocus={handleWarmSpreadRoute}
                            data-testid="open-focused-chapter-link"
                            className="group/read inline-flex h-10 items-center gap-2 rounded-full border border-white/16 bg-[#13151C]/86 pl-4 pr-1.5 text-[13px] font-medium text-[#F5F2EB]/86 transition-all hover:border-[#D4AF6A]/60 hover:bg-white/[0.09] hover:text-[#F5F2EB] active:scale-[0.98] lg:bg-white/[0.03] lg:backdrop-blur-md"
                          >
                            <span>翻开这一篇</span>
                            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/14 bg-white/[0.05] text-[#F5F2EB] transition-all duration-300 group-hover/read:border-[#D4AF6A]/60 group-hover/read:bg-white/[0.12]">
                              <ArrowRight
                                size={12}
                                weight="bold"
                                className="transition-transform duration-300 group-hover/read:translate-x-0.5"
                              />
                            </span>
                          </Link>
                        </MagneticSurface>
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  {/* 极克制底部轻行动条（连播全辑 + 本地未听完续听微胶囊） */}
                  {(playableSongs.length > 0 || (resumePromptEpisode && lastResumableNarration)) && (
                    <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2.5 text-xs text-[#F5F2EB]/54">
                      {playableSongs.length > 0 && (
                        <button
                          type="button"
                          onClick={handlePlayFullEp}
                          data-testid="play-full-ep-btn"
                          className="inline-flex items-center gap-1.5 border-b border-transparent pb-0.5 transition-colors hover:border-[#D4AF6A]/60 hover:text-[#F5F2EB]"
                        >
                          {isPlayingAnyAlbumSong ? (
                            <Pause size={11} weight="fill" />
                          ) : (
                            <Play size={11} weight="fill" />
                          )}
                          <span>{isPlayingAnyAlbumSong ? '暂停连播全辑' : '连播全部原声'}</span>
                        </button>
                      )}

                      {resumePromptEpisode && lastResumableNarration && (
                        <div
                          data-testid="home-resume-pill"
                          data-resume-slug={resumePromptEpisode.slug}
                          className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#D4AF6A]/30 bg-[#14161D]/86 py-0.5 pl-2.5 pr-1 text-[11px] text-[#E6DFD2]/82 transition-colors hover:border-[#D4AF6A]/55 lg:bg-white/[0.04] lg:backdrop-blur-md"
                        >
                          <button
                            type="button"
                            onClick={handleOpenResumeEpisode}
                            onPointerEnter={handleWarmSpreadRoute}
                            title={`续听 ${resumePromptEpisode.title}`}
                            className="inline-flex min-w-0 items-center gap-1.5 py-0.5 text-left transition-colors hover:text-[#F8F6F0]"
                          >
                            <Waveform size={11} weight="bold" className="shrink-0 text-[#D4AF6A]" />
                            <span className="truncate font-num-tabular tracking-[0.06em]">
                              续听 NO.{formatPadNumber(resumePromptEpisode.episodeNumber)} ·{' '}
                              {formatTime(lastResumableNarration.time)}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDismissedResumeSlug(resumePromptEpisode.slug)}
                            aria-label="忽略续听提示"
                            title="本次不再提示"
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#F5F2EB]/44 transition-colors hover:bg-white/10 hover:text-[#F5F2EB]"
                          >
                            <X size={10} weight="bold" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* 底部徕卡对焦环精密游标轨道 */}
            <footer className="mt-4 shrink-0 pt-2 lg:mt-0">
              <ApertureDialRail
                episodes={episodes}
                focusedSlug={focusedEpisode.slug}
                playingMusicSlug={
                  isPlaying && trackMode === 'music' ? currentEpisode?.slug : null
                }
                playingNarrationSlug={
                  isPlaying && trackMode === 'narration' ? currentEpisode?.slug : null
                }
                onSelect={setFocusedSlug}
                onStep={handleStep}
              />
            </footer>
          </>
        )}
      </main>

      <AlbumFloatingBar tone="dark" />

      <Suspense fallback={null}>
        {lightboxOpen && (
          <ArtworkLightbox
            episode={focusedEpisode}
            totalEpisodes={episodes.length || 6}
            isPlayingMusic={isFocusedMusicPlaying}
            isPlayingNarration={isFocusedNarrationPlaying}
            showOpenChapterLink
            onPlaySong={handlePlayFocusedSong}
            onPlayNarration={handlePlayFocusedNarration}
            onInspectSideB={
              focusedEpisode?.themeSong
                ? () => {
                    setLightboxOpen(false);
                    setSideBOpen(true);
                  }
                : undefined
            }
            onClose={() => setLightboxOpen(false)}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {sideBOpen && (
          <VinylSideBModal
            episode={focusedEpisode}
            isPlayingMusic={isFocusedMusicPlaying}
            onPlaySong={hasPlayableSong ? handlePlayFocusedSong : undefined}
            onClose={() => setSideBOpen(false)}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {coinOpen && (
          <CoinOracleOverlay
            open={coinOpen}
            tossId={coinTossId}
            originRect={coinOriginRect}
            slogan={catalog?.site?.enTitle || "BEING'S SMALL WORLD"}
            palette={palette}
            onComplete={handleCoinOracleComplete}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {aboutOpen && (
          <AboutModal
            open={aboutOpen}
            onClose={() => setAboutOpen(false)}
            site={catalog?.site}
            palette={palette}
          />
        )}
      </Suspense>
    </div>
  );
}
