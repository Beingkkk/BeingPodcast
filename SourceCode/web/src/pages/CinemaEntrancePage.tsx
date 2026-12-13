import { ArrowRight, MusicNotes, Pause, Play, SquaresFour } from '@phosphor-icons/react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import beingWorldWordmarkLight from '../assets/brand/being-world-wordmark-light.webp';
import { AboutModal } from '../components/AboutModal';
import { AlbumFloatingBar } from '../components/AlbumFloatingBar';
import { ApertureBackdrop } from '../components/ApertureBackdrop';
import { ApertureDialRail } from '../components/ApertureDialRail';
import { ArtworkLightbox } from '../components/ArtworkLightbox';
import { BrandLogoButton } from '../components/BrandLogoButton';
import { CoinOracleOverlay, type CoinOriginRect } from '../components/CoinOracleOverlay';
import { CraftVinylDisc } from '../components/CraftVinylDisc';
import { MagneticSurface } from '../components/MagneticSurface';
import { RhythmLightStage } from '../components/RhythmLightStage';
import { usePlayer } from '../context/PlayerContext';
import { useSpatialTransition } from '../context/SpatialTransitionContext';
import { useCatalog } from '../hooks/useCatalog';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import {
  formatChineseChapter,
  formatPadNumber,
  getActiveLyricLine,
  getSignatureLyricLine,
  resolveMediaUrl,
  sortEpisodesChronological,
} from '../lib/media';
import { getOrbitCoord } from '../lib/orbitMeta';
import type { EpisodeItem } from '../types/podcast';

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

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * 第一页（/）：暗房光学巨幕 × 建筑几何线条 × 徕卡滑动游标 × 命运星盘彩蛋
 * 100dvh 零滚动聚焦入口；「全部小世界」陈列拆至第二页 /worlds。
 */
export function CinemaEntrancePage({ openAboutOnMount = false }: CinemaEntrancePageProps) {
  const reduced = useReducedMotion();
  const location = useLocation();
  const { activeTargetKey, launchArtworkFlight, registerArtworkTarget, getElementRect } =
    useSpatialTransition();
  const { catalog, loading: catalogLoading, error: catalogError } = useCatalog();
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    currentTime,
    isAlbumSession,
    setAlbumQueue,
    playAlbumFromStart,
    playAlbumTrack,
  } = usePlayer();

  const initialPreserveSlug =
    (location.state as { preserveFocusSlug?: string } | null)?.preserveFocusSlug || '';
  const [aboutOpen, setAboutOpen] = useState(openAboutOnMount);
  const [focusedSlug, setFocusedSlug] = useState<string>(initialPreserveSlug);
  const [recalibrateKey, setRecalibrateKey] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [shutterFlashKey, setShutterFlashKey] = useState(0);
  const [coinOpen, setCoinOpen] = useState(false);
  const [coinOriginRect, setCoinOriginRect] = useState<CoinOriginRect | null>(null);
  const [coinTossId, setCoinTossId] = useState(0);
  const [canvasEcho, setCanvasEcho] = useState<CanvasWhisperEcho | null>(null);

  const wheelLockRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const coverClickTimerRef = useRef<number | null>(null);
  const echoTimerRef = useRef<number | null>(null);
  const cinemaStageWrapRef = useRef<HTMLDivElement | null>(null);
  const cinemaArtRef = useRef<HTMLButtonElement | null>(null);
  const cinemaVinylRef = useRef<HTMLButtonElement | null>(null);
  const lastSyncedMusicSlugRef = useRef<string | null>(null);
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
      setFocusedSlug(episodes[0].slug);
    }
  }, [episodes, focusedSlug]);

  // 连播原声切到新曲时，暗房画境与游标轻柔同步；异步 play 事件落地或暂停后继续播同一首不强行拉回用户正在浏览的篇章
  useEffect(() => {
    if (trackMode !== 'music' || !currentEpisode || (!isAlbumSession && !isPlaying)) {
      lastSyncedMusicSlugRef.current = null;
      return;
    }
    if (
      lastSyncedMusicSlugRef.current !== currentEpisode.slug &&
      episodes.some((ep) => ep.slug === currentEpisode.slug)
    ) {
      lastSyncedMusicSlugRef.current = currentEpisode.slug;
      setFocusedSlug(currentEpisode.slug);
    }
  }, [isAlbumSession, isPlaying, trackMode, currentEpisode, episodes]);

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
    return idx >= 0 ? idx : 0;
  }, [episodes, focusedSlug]);

  const focusedEpisode: EpisodeItem | null = episodes[focusedIndex] || episodes[0] || null;

  const handleStep = useCallback(
    (delta: -1 | 1) => {
      if (episodes.length <= 1) return;
      setFocusedSlug((prev) => {
        const idx = episodes.findIndex((ep) => ep.slug === prev);
        const base = idx >= 0 ? idx : 0;
        const nextIdx = (base + delta + episodes.length) % episodes.length;
        return episodes[nextIdx].slug;
      });
    },
    [episodes]
  );

  useEffect(() => {
    if (episodes.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (aboutOpen || lightboxOpen || coinOpen) return;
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
  }, [aboutOpen, lightboxOpen, coinOpen, episodes.length, handleStep]);

  useEffect(() => {
    if (episodes.length <= 1) return;
    const onWheel = (e: WheelEvent) => {
      if (aboutOpen || lightboxOpen || coinOpen) return;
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
  }, [aboutOpen, lightboxOpen, coinOpen, episodes.length, handleStep]);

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
      `radial-gradient(280px circle at ${x} ${y}, rgba(255, 250, 240, 0.16), transparent 68%)`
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
      if (aboutOpen || lightboxOpen || coinOpen) {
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
    [aboutOpen, lightboxOpen, coinOpen]
  );

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (aboutOpen || lightboxOpen || coinOpen) return;
      const t = e.changedTouches[0];
      if (!start || !t) return;
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        handleStep(dx < 0 ? 1 : -1);
      }
    },
    [aboutOpen, lightboxOpen, coinOpen, handleStep]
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
  const coverUrl = focusedEpisode?.coverUrl ? resolveMediaUrl(focusedEpisode.coverUrl) : undefined;
  const cinemaTargetKey = focusedEpisode ? `cinema:${focusedEpisode.slug}` : '';
  const isArtworkLandingHere = Boolean(cinemaTargetKey && activeTargetKey === cinemaTargetKey);

  useEffect(() => {
    if (!cinemaTargetKey) return;
    registerArtworkTarget(cinemaTargetKey, cinemaArtRef.current);
    return () => registerArtworkTarget(cinemaTargetKey, null);
  }, [cinemaTargetKey, registerArtworkTarget]);

  const handlePullIntoEpisode = useCallback(() => {
    if (!focusedEpisode || !coverUrl) return;
    const fromRect = getElementRect(cinemaArtRef.current);
    if (!fromRect) return;
    launchArtworkFlight({
      slug: focusedEpisode.slug,
      coverUrl,
      palette: focusedEpisode.coverPalette || DEFAULT_STUDY_PALETTE,
      fromRect,
      kind: 'dive-into-painting',
    });
  }, [focusedEpisode, coverUrl, getElementRect, launchArtworkFlight]);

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
      if (!focusedEpisode || lightboxOpen || aboutOpen || coinOpen) return;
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
    [focusedEpisode, lightboxOpen, aboutOpen, coinOpen, catalog?.site?.tagline]
  );

  const song = focusedEpisode?.themeSong;
  const hasPlayableSong = Boolean(song?.audioUrl);
  const isFocusedMusicActive = Boolean(
    focusedEpisode && currentEpisode?.slug === focusedEpisode.slug && trackMode === 'music'
  );
  const isFocusedMusicPlaying = isFocusedMusicActive && isPlaying;
  const isPlayingAnyAlbumSong = Boolean(
    isPlaying &&
      trackMode === 'music' &&
      currentEpisode &&
      playableSongs.some((ep) => ep.slug === currentEpisode.slug)
  );
  const showFloatingBar = Boolean(currentEpisode && (isAlbumSession || isPlaying));

  const liveLyric =
    focusedEpisode && isFocusedMusicActive ? getActiveLyricLine(focusedEpisode, currentTime) : null;
  const captionLine = focusedEpisode ? liveLyric || getSignatureLyricLine(focusedEpisode) : '';

  return (
    <div
      data-testid="cinema-entrance"
      className="cinema-desktop-lock relative flex min-h-[100dvh] flex-col overflow-x-clip bg-[#0A0B0E] text-[#F5F2EB]"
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
        mode="cinema"
        recalibrateKey={recalibrateKey}
      />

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

      {/* 极净暗房顶栏：月光星盘圆徽（单击校准 / 双击抛硬币） + 优雅微胶囊导航 */}
      <header className="relative z-20 mx-auto flex h-16 w-full max-w-[1360px] shrink-0 items-center justify-between gap-3 px-5 sm:px-8 lg:h-[74px] lg:px-12">
        <BrandLogoButton
          size="sm"
          tone="dark"
          title=""
          subtitle={catalog?.site?.enTitle || "BEING'S SMALL WORLD"}
          ariaLabel={catalog?.site?.title || 'Being 的世界'}
          tooltip="单击校准星轨 · 双击弹出星盘硬币"
          onSingleClick={handleLogoSingleClick}
          onDoubleClick={handleLogoDoubleClick}
        />

        <nav aria-label="主导航" className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <Link
            to="/worlds"
            onClick={handlePullOutToWorlds}
            data-testid="open-all-worlds-link"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/18 bg-white/[0.06] px-3.5 text-xs font-medium tracking-[0.04em] text-[#F5F2EB] backdrop-blur-md transition-all hover:border-[#F5F2EB]/55 hover:bg-white/[0.12] sm:px-4"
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
            className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-white/14 bg-white/[0.03] px-3.5 text-xs font-medium text-[#F5F2EB]/76 backdrop-blur-sm transition-all hover:border-white/40 hover:bg-white/[0.08] hover:text-[#F5F2EB]"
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
                      mode={isFocusedMusicPlaying ? 'music' : 'idle'}
                      active={isFocusedMusicPlaying}
                      palette={palette}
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
                      {/* 画框四角极细建筑测绘 L 取景角标：Hover 时向外轻扩 4px 模拟相机半按快门锁焦 */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-3 -left-3 z-20 h-3.5 w-3.5 border-t border-l border-[#F5F2EB]/34 transition-all duration-300 ease-out group-hover/art:-translate-x-1 group-hover/art:-translate-y-1 group-hover/art:border-[#D4AF6A]/78"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-3 -right-3 z-20 h-3.5 w-3.5 border-t border-r border-[#F5F2EB]/24 transition-all duration-300 ease-out group-hover/art:translate-x-1 group-hover/art:-translate-y-1 group-hover/art:border-[#D4AF6A]/68"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-3 -left-3 z-20 h-3.5 w-3.5 border-b border-l border-[#F5F2EB]/34 transition-all duration-300 ease-out group-hover/art:-translate-x-1 group-hover/art:translate-y-1 group-hover/art:border-[#D4AF6A]/78"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-3 -right-3 z-20 h-3.5 w-3.5 border-b border-r border-[#F5F2EB]/24 transition-all duration-300 ease-out group-hover/art:translate-x-1 group-hover/art:translate-y-1 group-hover/art:border-[#D4AF6A]/68"
                      />

                      {/* 静默态极克制侧光晕染（播歌时交由 RhythmLightStage 实时节拍洒光接管） */}
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute -inset-6 rounded-2xl blur-3xl transition-opacity duration-700 ${
                          isFocusedMusicPlaying ? 'opacity-0' : 'opacity-26'
                        }`}
                        style={{
                          background: `radial-gradient(60% 60% at 50% 50%, ${rgbStr(
                            palette.primary,
                            0.4
                          )} 0%, ${rgbStr(palette.secondary, 0.16)} 56%, transparent 100%)`,
                        }}
                      />

                      {/* 可直接点击落针的暗房精工黑胶唱片 */}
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
                                : { opacity: 0.18, scale: 1.045, filter: 'brightness(0.84)' }
                            }
                            animate={{ opacity: 1, scale: 1, filter: 'brightness(1)' }}
                            exit={
                              reduced
                                ? { opacity: 1 }
                                : { opacity: 0.12, scale: 0.98, filter: 'brightness(0.84)' }
                            }
                            transition={{
                              duration: reduced ? 0.01 : 0.48,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="h-full w-full"
                          >
                            {coverUrl ? (
                              <img
                                src={coverUrl}
                                alt={focusedEpisode.title}
                                width={768}
                                height={768}
                                fetchPriority="high"
                                decoding="async"
                                className="h-full w-full object-cover"
                              />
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
                          <motion.div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-300 group-hover/art:opacity-100"
                            style={{ background: sheenBackground }}
                          />
                        )}
                      </button>
                    </motion.div>
                  </div>
                </div>

                {/* 右侧：左题字（Hover 笔迹香槟金扫光）× 右对齐注脚的不对称平衡排印 + 磁吸高定胶囊按钮 */}
                <div className="flex w-full flex-col items-start lg:max-w-[500px]">
                  <div className="w-full">
                    <h1 className="m-0">
                      <span className="group/wordmark relative -ml-1 inline-block w-[198px] max-w-full select-none sm:w-[232px] lg:w-[248px]">
                        <img
                          src={beingWorldWordmarkLight}
                          alt={catalog?.site?.title || 'Being 的世界'}
                          width={960}
                          height={325}
                          fetchPriority="high"
                          decoding="async"
                          className="block h-auto w-full"
                        />
                        {/* 严格沿手写墨迹轮廓流动的香槟金光学扫光（零矩形边缘） */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 overflow-hidden opacity-0 transition-opacity duration-300 group-hover/wordmark:opacity-100"
                          style={{
                            WebkitMaskImage: `url(${beingWorldWordmarkLight})`,
                            maskImage: `url(${beingWorldWordmarkLight})`,
                            WebkitMaskSize: '100% 100%',
                            maskSize: '100% 100%',
                            WebkitMaskRepeat: 'no-repeat',
                            maskRepeat: 'no-repeat',
                          }}
                        >
                          <span className="block h-full w-[55%] -translate-x-full -skew-x-12 bg-gradient-to-r from-transparent via-[#F0D69A]/90 to-transparent transition-transform duration-700 ease-out group-hover/wordmark:translate-x-[260%]" />
                        </span>
                      </span>
                    </h1>
                    <div className="mt-2.5 flex w-full items-center justify-end gap-3">
                      <span
                        aria-hidden="true"
                        className="h-[1px] w-10 bg-gradient-to-r from-transparent to-white/24 sm:w-16"
                      />
                      <p className="text-right font-editorial text-[13.5px] leading-[1.7] tracking-[0.04em] text-[#F5F2EB]/66 sm:text-[14px]">
                        {catalog?.site?.tagline || '一些没写进架构图里的念头与心绪。'}
                      </p>
                    </div>
                  </div>

                  {/* 精密测绘几何分割丝线（带左右双微节点） */}
                  <div className="my-5 flex w-full items-center gap-2.5 sm:my-6">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-500"
                      style={{
                        backgroundColor: rgbStr(palette.primary, 0.96),
                        boxShadow: `0 0 10px ${rgbStr(palette.primary, 0.78)}`,
                      }}
                    />
                    <span className="h-[1px] flex-1 bg-gradient-to-r from-white/24 via-white/12 to-white/22" />
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rotate-45 border border-[#D4AF6A]/65"
                    />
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
                      <div className="flex flex-wrap items-center gap-2 font-num-tabular text-[11px] tracking-[0.2em] text-[#F5F2EB]/54">
                        <span className="font-semibold text-[#F6F4EE]">
                          {formatPadNumber(focusedEpisode.episodeNumber)}
                        </span>
                        <span aria-hidden="true">/</span>
                        <span>{formatPadNumber(episodes.length)}</span>
                        <span aria-hidden="true" className="text-white/25">
                          ·
                        </span>
                        <span className="font-editorial tracking-[0.14em] text-[#F5F2EB]/74">
                          {formatChineseChapter(focusedEpisode.episodeNumber)}
                        </span>
                        {song?.title && (
                          <>
                            <span aria-hidden="true" className="text-white/25">
                              ·
                            </span>
                            <span className="font-editorial tracking-[0.06em] text-[#D4AF6A]/92">
                              原声《{song.title}》
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="mt-3 font-editorial text-[26px] font-medium leading-[1.32] tracking-[0.01em] text-[#F8F6F0] sm:text-[31px] lg:text-[34px]">
                        <Link
                          to={`/episode/${focusedEpisode.slug}`}
                          onClick={handlePullIntoEpisode}
                          className="transition-opacity hover:opacity-82 focus:outline-none focus-visible:underline"
                        >
                          {focusedEpisode.title}
                        </Link>
                      </h2>

                      {captionLine && (
                        <div className="mt-4 flex min-h-[28px] items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="h-[1px] w-4 shrink-0 transition-colors duration-500"
                            style={{
                              backgroundColor: isFocusedMusicPlaying
                                ? rgbStr(palette.primary, 0.95)
                                : 'rgba(212, 175, 106, 0.5)',
                            }}
                          />
                          <p
                            data-testid="cinema-caption-line"
                            className="font-editorial text-[14.5px] leading-relaxed text-[#F5F2EB]/78 sm:text-[15.5px]"
                          >
                            {captionLine}
                          </p>
                        </div>
                      )}

                      {/* 高定音响实体键质感双主角按钮组：微胶囊廓形 + 独立圆形内核徽章 + 轻阻尼磁吸 */}
                      <div className="mt-7 flex flex-wrap items-center gap-3.5">
                        {hasPlayableSong && (
                          <MagneticSurface>
                            <button
                              type="button"
                              onClick={() => handlePlayFocusedSong(focusedEpisode)}
                              data-testid="stage-play-focused-btn"
                              className="group/play inline-flex h-11 items-center gap-2.5 rounded-full bg-[#F5F2EB] pl-1.5 pr-5 text-[13px] font-medium text-[#0E0F12] shadow-[0_12px_32px_-10px_rgba(245,242,235,0.34)] transition-all hover:bg-white hover:shadow-[0_14px_36px_-10px_rgba(245,242,235,0.48)] active:scale-[0.98]"
                            >
                              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0E0F13] text-[#F5F2EB] transition-transform duration-300 group-hover/play:scale-105">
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

                        <MagneticSurface>
                          <Link
                            to={`/episode/${focusedEpisode.slug}`}
                            onClick={handlePullIntoEpisode}
                            data-testid="open-focused-chapter-link"
                            className="group/read inline-flex h-11 items-center gap-2.5 rounded-full border border-white/22 bg-white/[0.04] pl-5 pr-1.5 text-[13px] font-medium text-[#F5F2EB] backdrop-blur-md transition-all hover:border-[#F5F2EB]/55 hover:bg-white/[0.1] active:scale-[0.98]"
                          >
                            <span>翻开这一篇</span>
                            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/16 bg-white/[0.05] text-[#F5F2EB] transition-all duration-300 group-hover/read:border-[#D4AF6A]/60 group-hover/read:bg-white/[0.12]">
                              <ArrowRight
                                size={13}
                                weight="bold"
                                className="transition-transform duration-300 group-hover/read:translate-x-0.5"
                              />
                            </span>
                          </Link>
                        </MagneticSurface>
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  {/* 极克制底部轻行动条 */}
                  <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#F5F2EB]/54">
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

                    <Link
                      to="/worlds"
                      onClick={handlePullOutToWorlds}
                      className="inline-flex items-center gap-1 border-b border-transparent pb-0.5 transition-colors hover:border-[#D4AF6A]/60 hover:text-[#F5F2EB]"
                    >
                      <span>浏览全部 {episodes.length} 个小世界</span>
                      <ArrowRight size={11} weight="bold" />
                    </Link>
                  </div>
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
                onSelect={setFocusedSlug}
                onStep={handleStep}
              />
            </footer>
          </>
        )}
      </main>

      <AlbumFloatingBar tone="dark" />

      <ArtworkLightbox
        episode={lightboxOpen ? focusedEpisode : null}
        totalEpisodes={episodes.length || 6}
        isPlayingMusic={isFocusedMusicPlaying}
        showOpenChapterLink
        onPlaySong={handlePlayFocusedSong}
        onClose={() => setLightboxOpen(false)}
      />

      <CoinOracleOverlay
        open={coinOpen}
        tossId={coinTossId}
        originRect={coinOriginRect}
        slogan={catalog?.site?.enTitle || "BEING'S SMALL WORLD"}
        palette={palette}
        onComplete={handleCoinOracleComplete}
      />

      <AboutModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        site={catalog?.site}
      />
    </div>
  );
}
