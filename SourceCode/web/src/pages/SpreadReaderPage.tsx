import {
  ArrowLeft,
  ArrowRight,
  ArrowSquareOut,
  BookOpenText,
  Crosshair,
  MusicNotes,
  Pause,
  Play,
  SquaresFour,
  Waveform,
} from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlbumFloatingBar } from '../components/AlbumFloatingBar';
import { ApertureBackdrop } from '../components/ApertureBackdrop';
import { BrandLogo } from '../components/BrandLogo';
import { LyricsView } from '../components/LyricsView';
import { TranscriptView } from '../components/TranscriptView';
import { UnifiedTrackConsole } from '../components/UnifiedTrackConsole';
import { VinylSleeveArt } from '../components/VinylSleeveArt';
import { usePlayer, usePlayerTime, type TrackMode } from '../context/PlayerContext';
import { useSpatialTransition } from '../context/SpatialTransitionContext';
import { useCatalog } from '../hooks/useCatalog';
import { copyTextToClipboard } from '../lib/clipboard';
import {
  DEFAULT_STUDY_PALETTE,
  extractCoverPalette,
  type CoverPalette,
} from '../lib/coverPalette';
import {
  findActivePosition,
  flattenSentences,
  formatEpisodeDate,
  formatEpisodeDateTimeTooltip,
  formatPadNumber,
  formatTime,
  resolveMediaUrl,
  sortEpisodesChronological,
} from '../lib/media';
import { useIsDesktopLg } from '../lib/perfProfile';
import type { EpisodeItem, TranscriptData } from '../types/podcast';

const AboutModal = lazy(() =>
  import('../components/AboutModal').then((m) => ({ default: m.AboutModal }))
);
const ArtworkLightbox = lazy(() =>
  import('../components/ArtworkLightbox').then((m) => ({ default: m.ArtworkLightbox }))
);

type ReaderContentTab = 'article' | 'lyrics';

interface MobileMiniPlayerProps {
  title: string;
  isMusicActive: boolean;
  total: number;
  onTogglePlay: () => void;
}

const MobileMiniPlayer = memo(function MobileMiniPlayer({
  title,
  isMusicActive,
  total,
  onTogglePlay,
}: MobileMiniPlayerProps) {
  const currentTime = usePlayerTime();
  const progressRatio = total > 0 ? Math.min(1, Math.max(0, currentTime / total)) : 0;

  return (
    <div
      data-testid="mobile-mini-player"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/12 bg-[#101218]/94 px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-12px_32px_-16px_rgba(0,0,0,0.85)] backdrop-blur-xl lg:hidden"
    >
      <div className="mb-1.5 h-[2px] w-full overflow-hidden bg-white/12">
        <div
          className="h-full w-full origin-left bg-[#F5F2EB] will-change-transform"
          style={{ transform: `scaleX(${progressRatio})` }}
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.1] text-[#D4AF6A]">
            {isMusicActive ? (
              <MusicNotes size={13} weight="fill" />
            ) : (
              <Waveform size={13} weight="bold" />
            )}
          </span>
          <span className="truncate font-editorial text-xs font-medium text-[#F6F4EE]">
            {title}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-num-tabular text-[11px] text-[#F5F2EB]/50">
            {formatTime(currentTime)}
          </span>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label="暂停当前播放"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F2EB] text-[#0E0F12]"
          >
            <Pause size={12} weight="fill" />
          </button>
        </div>
      </div>
    </div>
  );
});

/**
 * 单篇播放与阅读页（/episode/:slug）：
 * 桌面端采用「左驻留声光画境与统一双轨控台 × 右舒展正文／歌词舞台」一体化暗房架构；
 * 播歌时黑胶滑出旋转并沿外缘洒出节拍光亮、右侧自动切至舒展歌词（可一键切回正文不断流），
 * 播文章时黑胶静默收拢、满幅水彩画作四边随朗读语调洒出温润光亮。
 */
export function SpreadReaderPage() {
  const { slug: paramSlug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const isDesktopLg = useIsDesktopLg();
  const { launchArtworkFlight } = useSpatialTransition();

  const { catalog, loading: catalogLoading, error: catalogError } = useCatalog();
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    isAlbumSession,
    isFloatingSession,
    duration,
    getCurrentTime,
    playEpisode,
    selectEpisode,
    loadEpisodeOnly,
    playAlbumTrack,
    setAlbumQueue,
    togglePlay,
    seek,
    seekDelta,
  } = usePlayer();

  const [aboutOpen, setAboutOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [quoteToast, setQuoteToast] = useState<string | null>(null);
  const [followLyrics, setFollowLyrics] = useState(true);
  const [selectedTrack, setSelectedTrack] = useState<TrackMode>('narration');
  const [contentTab, setContentTab] = useState<ReaderContentTab>('article');
  const [showMobileMiniBar, setShowMobileMiniBar] = useState(false);
  const [coverPalette, setCoverPalette] = useState<CoverPalette>(DEFAULT_STUDY_PALETTE);
  const [transcript, setTranscript] = useState<TranscriptData | null>(null);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);

  const transcriptScrollRef = useRef<HTMLDivElement | null>(null);
  const mobileDeckRef = useRef<HTMLDivElement | null>(null);
  const quoteToastTimerRef = useRef<number | null>(null);
  const syncedRouteSlugRef = useRef<string | null>(null);
  const wasAlignedToActiveSlugRef = useRef<boolean>(false);
  const prevMusicPlayingKeyRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (quoteToastTimerRef.current) window.clearTimeout(quoteToastTimerRef.current);
    };
  }, []);

  const orderedEpisodes = useMemo(
    () => (catalog ? sortEpisodesChronological(catalog.episodes) : []),
    [catalog]
  );

  const playableSongs = useMemo(
    () => orderedEpisodes.filter((ep) => Boolean(ep.themeSong?.audioUrl)),
    [orderedEpisodes]
  );

  useEffect(() => {
    if (playableSongs.length > 0) {
      setAlbumQueue(playableSongs);
    }
  }, [playableSongs, setAlbumQueue]);

  const activeIndex = useMemo(() => {
    if (orderedEpisodes.length === 0) return -1;
    if (!paramSlug) return 0;
    const found = orderedEpisodes.findIndex((ep) => ep.slug === paramSlug);
    return found >= 0 ? found : 0;
  }, [orderedEpisodes, paramSlug]);

  const activeEpisode = activeIndex >= 0 ? orderedEpisodes[activeIndex] : null;
  const prevEpisode = activeIndex > 0 ? orderedEpisodes[activeIndex - 1] : null;
  const nextEpisode =
    activeIndex >= 0 && activeIndex < orderedEpisodes.length - 1
      ? orderedEpisodes[activeIndex + 1]
      : null;

  const isThisEpisode = Boolean(
    activeEpisode && currentEpisode?.slug === activeEpisode.slug
  );
  const hasOtherEpisodeAudio = Boolean(
    activeEpisode &&
      currentEpisode &&
      currentEpisode.slug !== activeEpisode.slug &&
      (isPlaying || isFloatingSession || isAlbumSession)
  );
  const isMusicActive = isThisEpisode && trackMode === 'music';
  const isMusicPlaying = isMusicActive && isPlaying;
  const isNarrationActive = isThisEpisode && trackMode === 'narration';
  const isNarrationPlaying = isNarrationActive && isPlaying;
  const hasPlayableMusic = Boolean(activeEpisode?.themeSong?.audioUrl);
  const hasLyrics = Boolean(activeEpisode?.themeSong?.lyrics?.trim());
  const hasTimedLyrics =
    hasPlayableMusic && Boolean(activeEpisode?.themeSong?.lyricTimings?.length);

  // 路由进入新篇章时同步视图：未点击播放时不默认切换全局音频；
  // 若此前已有正在播放或未关闭的会话，无论是否同一篇都让其继续，绝不掐停。
  useEffect(() => {
    if (!activeEpisode) return;
    if (syncedRouteSlugRef.current === activeEpisode.slug) return;
    syncedRouteSlugRef.current = activeEpisode.slug;
    wasAlignedToActiveSlugRef.current = currentEpisode?.slug === activeEpisode.slug;

    if (!currentEpisode) {
      loadEpisodeOnly(activeEpisode);
      setSelectedTrack('narration');
      setContentTab('article');
    } else if (currentEpisode.slug !== activeEpisode.slug) {
      if (!isPlaying && !isFloatingSession && !isAlbumSession) {
        selectEpisode(activeEpisode);
      }
      setSelectedTrack('narration');
      setContentTab('article');
    } else if (trackMode === 'music') {
      setSelectedTrack('music');
      setContentTab(activeEpisode.themeSong?.lyrics?.trim() ? 'lyrics' : 'article');
    } else {
      setSelectedTrack('narration');
      setContentTab('article');
    }
  }, [
    activeEpisode,
    currentEpisode,
    trackMode,
    isPlaying,
    isFloatingSession,
    isAlbumSession,
    loadEpisodeOnly,
    selectEpisode,
  ]);

  // 仅当用户当前正停留于正在播的那一篇且全辑连播自然顺延至下一首时，才跟随跳转；
  // 若用户原本就在边听 A 篇边读 B 篇，绝不抢跳离开 B 篇。
  useEffect(() => {
    if (!activeEpisode || !currentEpisode) {
      wasAlignedToActiveSlugRef.current = false;
      return;
    }
    if (syncedRouteSlugRef.current !== activeEpisode.slug) {
      wasAlignedToActiveSlugRef.current = currentEpisode.slug === activeEpisode.slug;
      return;
    }
    if (currentEpisode.slug === activeEpisode.slug) {
      wasAlignedToActiveSlugRef.current = true;
      return;
    }
    if (
      wasAlignedToActiveSlugRef.current &&
      isAlbumSession &&
      trackMode === 'music' &&
      isPlaying &&
      orderedEpisodes.some((ep) => ep.slug === currentEpisode.slug)
    ) {
      syncedRouteSlugRef.current = currentEpisode.slug;
      setSelectedTrack('music');
      setContentTab(currentEpisode.themeSong?.lyrics?.trim() ? 'lyrics' : 'article');
      navigate(`/episode/${currentEpisode.slug}`, { replace: true });
    } else {
      wasAlignedToActiveSlugRef.current = false;
    }
  }, [activeEpisode, currentEpisode, isAlbumSession, trackMode, isPlaying, orderedEpisodes, navigate]);

  // 触发音乐播放瞬间（含跨页带歌入场、黑胶点击、控台开播）：控台对齐音乐轨，右侧自动切至「同情绪歌词」
  // 听歌期间若用户主动切回「文章正文」，绝不强行拉回歌词
  useEffect(() => {
    if (!activeEpisode) return;
    const key = isMusicPlaying ? activeEpisode.slug : '';
    if (key && prevMusicPlayingKeyRef.current !== key) {
      setSelectedTrack('music');
      if (hasLyrics) {
        setContentTab('lyrics');
      }
    }
    prevMusicPlayingKeyRef.current = key;
  }, [activeEpisode?.slug, isMusicPlaying, hasLyrics]);

  useEffect(() => {
    if (!activeEpisode) return;
    setFollowLyrics(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
    const siteTitle = catalog?.site?.title || 'Being 的世界';
    document.title = `${activeEpisode.title} · ${siteTitle}`;
  }, [activeEpisode?.slug, activeEpisode?.title, catalog?.site?.title]);

  useEffect(() => {
    if (isDesktopLg) {
      setShowMobileMiniBar(false);
      return;
    }
    const deckEl = mobileDeckRef.current;
    if (!deckEl) {
      setShowMobileMiniBar(false);
      return;
    }
    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        ([entry]) => {
          setShowMobileMiniBar(!entry.isIntersecting && entry.boundingClientRect.bottom < 64);
        },
        { rootMargin: '-64px 0px 0px 0px', threshold: 0 }
      );
      io.observe(deckEl);
      return () => io.disconnect();
    }
    const onScroll = () => {
      setShowMobileMiniBar(deckEl.getBoundingClientRect().bottom < 64);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isDesktopLg, activeEpisode?.slug, catalogLoading]);

  useEffect(() => {
    if (!activeEpisode) {
      setTranscript(null);
      return;
    }
    let active = true;
    setTranscriptLoading(true);
    setTranscriptError(null);

    fetch(resolveMediaUrl(activeEpisode.transcriptUrl))
      .then((res) => {
        if (!res.ok) throw new Error(`加载正文失败 (${res.status})`);
        return res.json() as Promise<TranscriptData>;
      })
      .then((data) => {
        if (active) {
          setTranscript(data);
          setTranscriptLoading(false);
        }
      })
      .catch((err: Error) => {
        if (active) {
          setTranscript(null);
          setTranscriptError(err.message || '正文加载失败');
          setTranscriptLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [activeEpisode?.slug, activeEpisode?.transcriptUrl]);

  useEffect(() => {
    if (activeEpisode?.coverPalette) {
      setCoverPalette(activeEpisode.coverPalette);
      return;
    }
    let cancelled = false;
    const url = activeEpisode?.coverUrl ? resolveMediaUrl(activeEpisode.coverUrl) : undefined;
    extractCoverPalette(url).then((palette) => {
      if (!cancelled) setCoverPalette(palette);
    });
    return () => {
      cancelled = true;
    };
  }, [activeEpisode?.coverUrl, activeEpisode?.coverPalette]);

  useEffect(() => {
    if (!activeEpisode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (aboutOpen || lightboxOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (selectedTrack === 'music') {
          if (!hasPlayableMusic) return;
          if (isMusicActive) {
            if (!isPlaying && hasLyrics) setContentTab('lyrics');
            togglePlay();
          } else {
            if (hasLyrics) setContentTab('lyrics');
            playAlbumTrack(activeEpisode, { queue: playableSongs });
          }
          return;
        }
        if (isNarrationActive) togglePlay();
        else playEpisode(activeEpisode, 0);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (isThisEpisode) seekDelta(-10);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (isThisEpisode) seekDelta(10);
      } else if (
        (e.code === 'ArrowUp' || e.code === 'ArrowDown') &&
        transcript &&
        !isMusicActive &&
        contentTab === 'article'
      ) {
        e.preventDefault();
        const flat = flattenSentences(transcript);
        if (flat.length === 0) return;
        const pos = findActivePosition(transcript, isNarrationActive ? getCurrentTime() : 0);
        const curIdx = flat.findIndex((item) => item.sentence.id === pos.sentenceId);
        const nextIdx =
          e.code === 'ArrowUp'
            ? Math.max(0, (curIdx === -1 ? 0 : curIdx) - 1)
            : Math.min(flat.length - 1, (curIdx === -1 ? -1 : curIdx) + 1);
        playEpisode(activeEpisode, flat[nextIdx].sentence.start);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeEpisode,
    aboutOpen,
    lightboxOpen,
    selectedTrack,
    contentTab,
    isThisEpisode,
    isMusicActive,
    isNarrationActive,
    isPlaying,
    hasPlayableMusic,
    hasLyrics,
    togglePlay,
    playEpisode,
    playAlbumTrack,
    playableSongs,
    seekDelta,
    transcript,
    getCurrentTime,
  ]);

  const handleStartMusicUI = useCallback(() => {
    setSelectedTrack('music');
    if (hasLyrics) {
      setContentTab('lyrics');
    }
  }, [hasLyrics]);

  const handleStartNarrationUI = useCallback(() => {
    setSelectedTrack('narration');
    setContentTab('article');
  }, []);

  const handleSeekSentence = useCallback(
    (startTime: number) => {
      if (!activeEpisode) return;
      setSelectedTrack('narration');
      setContentTab('article');
      playEpisode(activeEpisode, startTime);
    },
    [activeEpisode, playEpisode]
  );

  const handleNavigateChapter = useCallback(
    (target: EpisodeItem) => {
      syncedRouteSlugRef.current = target.slug;
      const sameAsCurrent = currentEpisode?.slug === target.slug;
      wasAlignedToActiveSlugRef.current = sameAsCurrent;
      if (!sameAsCurrent && !isPlaying && !isFloatingSession && !isAlbumSession) {
        selectEpisode(target);
      }
      if (sameAsCurrent && trackMode === 'music') {
        setSelectedTrack('music');
        setContentTab(target.themeSong?.lyrics?.trim() ? 'lyrics' : 'article');
      } else {
        setSelectedTrack('narration');
        setContentTab('article');
      }
      navigate(`/episode/${target.slug}`);
    },
    [
      currentEpisode?.slug,
      trackMode,
      isPlaying,
      isFloatingSession,
      isAlbumSession,
      selectEpisode,
      navigate,
    ]
  );

  const handleStepMusicTrack = useCallback(
    (step: -1 | 1) => {
      if (!activeEpisode || playableSongs.length === 0) return;
      const curIdx = playableSongs.findIndex((item) => item.slug === activeEpisode.slug);
      const nextIdx =
        curIdx === -1
          ? 0
          : Math.max(0, Math.min(playableSongs.length - 1, curIdx + step));
      const target = playableSongs[nextIdx];
      if (!target || target.slug === activeEpisode.slug) return;
      syncedRouteSlugRef.current = target.slug;
      setSelectedTrack('music');
      setContentTab(target.themeSong?.lyrics?.trim() ? 'lyrics' : 'article');
      playAlbumTrack(target, { queue: playableSongs, resetPosition: true });
      navigate(`/episode/${target.slug}`);
    },
    [activeEpisode, playableSongs, playAlbumTrack, navigate]
  );

  const handlePlaySongFromFooter = useCallback(() => {
    if (!activeEpisode || !hasPlayableMusic) return;
    handleStartMusicUI();
    playAlbumTrack(activeEpisode, { queue: playableSongs });
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  }, [activeEpisode, hasPlayableMusic, handleStartMusicUI, playAlbumTrack, playableSongs, reduced]);

  const handleToggleCurrentMusic = useCallback(() => {
    if (!activeEpisode || !hasPlayableMusic) return;
    if (!isMusicPlaying) {
      handleStartMusicUI();
    } else {
      setSelectedTrack('music');
    }
    playAlbumTrack(activeEpisode, { queue: playableSongs });
  }, [activeEpisode, hasPlayableMusic, isMusicPlaying, handleStartMusicUI, playAlbumTrack, playableSongs]);

  const handleToggleCurrentNarration = useCallback(() => {
    if (!activeEpisode || !activeEpisode.audioUrl) return;
    if (!isNarrationPlaying) {
      handleStartNarrationUI();
    } else {
      setSelectedTrack('narration');
    }
    if (isNarrationActive) {
      togglePlay();
    } else {
      playEpisode(activeEpisode);
    }
  }, [
    activeEpisode,
    isNarrationPlaying,
    isNarrationActive,
    handleStartNarrationUI,
    togglePlay,
    playEpisode,
  ]);

  const handleDoubleClickQuote = useCallback(
    (sentenceText: string) => {
      if (!activeEpisode) return;
      const siteTitle = catalog?.site?.title || 'Being 的世界';
      const formatted = `「${sentenceText.trim()}」\n-- ${activeEpisode.title} · ${siteTitle}`;
      void copyTextToClipboard(formatted).then((ok) => {
        setQuoteToast(ok ? '已抄录这一句' : '剪贴板受限，请手动选中复制');
        if (quoteToastTimerRef.current) window.clearTimeout(quoteToastTimerRef.current);
        quoteToastTimerRef.current = window.setTimeout(() => {
          setQuoteToast(null);
        }, 2200);
      });
    },
    [activeEpisode, catalog?.site?.title]
  );

  const handleSeekLyric = useCallback(
    (startSec: number) => {
      if (!activeEpisode || !hasPlayableMusic) return;
      setSelectedTrack('music');
      if (isMusicActive) {
        seek(startSec);
        if (!isPlaying) togglePlay();
      } else {
        playAlbumTrack(activeEpisode, { queue: playableSongs, seekTo: startSec });
      }
    },
    [
      activeEpisode,
      hasPlayableMusic,
      isMusicActive,
      isPlaying,
      seek,
      togglePlay,
      playAlbumTrack,
      playableSongs,
    ]
  );

  const coverUrl = activeEpisode?.coverUrl ? resolveMediaUrl(activeEpisode.coverUrl) : undefined;
  const writtenDate = formatEpisodeDate(activeEpisode);
  const writtenDateTooltip = formatEpisodeDateTimeTooltip(activeEpisode);

  const launchBackToCinema = useCallback(() => {
    if (!activeEpisode || !coverUrl) return;
    launchArtworkFlight({
      slug: activeEpisode.slug,
      targetKey: `cinema:${activeEpisode.slug}`,
      coverUrl,
      palette: coverPalette,
      kind: 'emerge-from-painting',
    });
  }, [activeEpisode, coverUrl, coverPalette, launchArtworkFlight]);

  const launchOutToWorlds = useCallback(() => {
    if (!activeEpisode || !coverUrl) return;
    launchArtworkFlight({
      slug: activeEpisode.slug,
      targetKey: `worlds:${activeEpisode.slug}`,
      coverUrl,
      palette: coverPalette,
      kind: 'emerge-from-painting',
    });
  }, [activeEpisode, coverUrl, coverPalette, launchArtworkFlight]);

  const activeAudioTotal =
    duration > 0
      ? duration
      : isMusicActive
        ? activeEpisode?.themeSong?.durationSec || 0
        : activeEpisode?.durationSec || 0;

  return (
    <div className="relative min-h-[100dvh] overflow-x-clip bg-[#0A0B0E] text-[#F5F2EB]">
      <ApertureBackdrop
        coverUrl={coverUrl}
        episodeNumber={activeEpisode?.episodeNumber || 1}
        totalEpisodes={orderedEpisodes.length || 6}
        palette={coverPalette}
        isPlaying={isThisEpisode && isPlaying}
        mode="reader"
      />

      {/* 暗房通透书眉顶栏 */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0A0B0E]/82 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-10">
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              state={activeEpisode ? { preserveFocusSlug: activeEpisode.slug } : undefined}
              onClick={launchBackToCinema}
              data-testid="back-to-gallery-link"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/16 bg-white/[0.04] px-3 text-xs font-medium text-[#F5F2EB] transition-all hover:border-white/45 hover:bg-white/[0.1]"
            >
              <ArrowLeft size={13} weight="bold" />
              <span>首页</span>
            </Link>
            <Link
              to="/worlds"
              onClick={launchOutToWorlds}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/12 bg-white/[0.03] px-3 text-xs font-medium text-[#F5F2EB]/72 transition-all hover:border-white/40 hover:bg-white/[0.09] hover:text-[#F5F2EB]"
            >
              <SquaresFour size={13} weight="regular" className="text-[#D4AF6A]" />
              <span className="hidden min-[380px]:inline">全部小世界</span>
            </Link>
          </div>

          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to="/"
              state={activeEpisode ? { preserveFocusSlug: activeEpisode.slug } : undefined}
              onClick={launchBackToCinema}
              className="hidden sm:inline-flex"
            >
              <BrandLogo
                size="sm"
                tone="dark"
                title={catalog?.site?.title || 'Being 的世界'}
                subtitle=""
              />
            </Link>
            {activeEpisode && orderedEpisodes.length > 0 && (
              <span className="font-num-tabular text-[11px] tracking-[0.18em] text-[#F5F2EB]/46">
                {formatPadNumber(activeEpisode.episodeNumber)} / {formatPadNumber(orderedEpisodes.length)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-white/14 bg-white/[0.03] px-3.5 text-xs font-medium text-[#F5F2EB]/74 transition-colors hover:border-white/40 hover:bg-white/[0.08] hover:text-[#F5F2EB]"
          >
            关于
          </button>
        </div>
      </header>

      {catalogLoading ? (
        <div className="relative z-10 flex min-h-[70dvh] flex-col items-center justify-center gap-3">
          <div className="h-5 w-5 animate-pulse rounded-full bg-white/25" />
          <p className="text-xs tracking-[0.16em] text-[#F5F2EB]/55">正在展开暗房书页...</p>
        </div>
      ) : catalogError || !activeEpisode ? (
        <div className="relative z-10 mx-auto max-w-xl px-6 py-24 text-center">
          <h1 className="font-editorial text-2xl font-medium text-[#F6F4EE]">未找到这一篇章</h1>
          <p className="mt-3 text-sm text-[#F5F2EB]/58">
            {catalogError || '你可以返回全部小世界重新挑选一篇阅读。'}
          </p>
          <Link
            to="/worlds"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-full bg-[#F5F2EB] px-5 text-xs font-medium text-[#0E0F12]"
          >
            <ArrowLeft size={13} weight="bold" />
            <span>返回全部小世界</span>
          </Link>
        </div>
      ) : (
        <main className="relative z-10 mx-auto max-w-[1380px]">
          {/* 桌面端（>=1024px）：左驻留声光画境与统一双轨控台 × 右舒展正文／歌词舞台（按断点单实例挂载，彻底杜绝手机端隐藏舞台空转） */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(360px,42%)_minmax(0,58%)]">
            {isDesktopLg && (
              <aside
                aria-label="声光画境与统一播放控台"
                data-testid="spread-left-page"
                className="flex border-r border-white/[0.06] sticky top-14 h-[calc(100dvh-3.5rem)] flex-col justify-center px-8 py-8 xl:px-12"
              >
                <div className="group relative mx-auto w-full max-w-[348px] shrink-0 xl:max-w-[388px]">
                  <VinylSleeveArt
                    coverUrl={coverUrl}
                    alt={activeEpisode.title}
                    palette={coverPalette}
                    episodeNumber={activeEpisode.episodeNumber}
                    isPlayingMusic={isMusicPlaying}
                    isPlayingNarration={isNarrationPlaying}
                    isActiveAudio={isThisEpisode && isPlaying}
                    enableRhythmLight
                    hasSong={Boolean(activeEpisode.themeSong)}
                    songTitle={activeEpisode.themeSong?.title}
                    variant="spread"
                    tone="dark"
                    priority
                    onCoverClick={() => setLightboxOpen(true)}
                    onCoverDoubleClick={hasPlayableMusic ? handleToggleCurrentMusic : undefined}
                    onVinylClick={hasPlayableMusic ? handleToggleCurrentMusic : undefined}
                  />
                </div>

                <div className="relative z-10 mx-auto mt-8 w-full max-w-[368px] shrink-0 xl:max-w-[396px]">
                  <UnifiedTrackConsole
                    episode={activeEpisode}
                    albumQueue={playableSongs}
                    selectedTrack={selectedTrack}
                    onSelectTrack={setSelectedTrack}
                    onStartMusic={handleStartMusicUI}
                    onStartNarration={handleStartNarrationUI}
                    onStepMusicTrack={handleStepMusicTrack}
                  />
                </div>
              </aside>
            )}

            {/* 右页（移动端单列顺流）：共享暗房通透画布，统一标题导语 + 正文／歌词双舞台 */}
            <motion.div
              initial={reduced ? false : { opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                duration: reduced ? 0.01 : 0.42,
                delay: reduced ? 0 : 0.04,
                ease: [0.22, 1, 0.36, 1],
              }}
              data-testid="spread-right-page"
              className={`min-w-0 px-4 pt-6 sm:px-8 lg:px-12 lg:pt-11 xl:px-16 ${
                hasOtherEpisodeAudio
                  ? 'pb-28 lg:pb-28'
                  : isThisEpisode && isPlaying
                    ? 'pb-24 lg:pb-24'
                    : 'pb-16 lg:pb-24'
              }`}
            >
              {/* 窄屏顶部声光画境（仅在 <1024px 挂载，与桌面端严格单实例互斥） */}
              {!isDesktopLg && (
                <div className="group relative mx-auto mt-2 mb-8 max-w-[268px] sm:max-w-[318px]">
                  <VinylSleeveArt
                    coverUrl={coverUrl}
                    alt={activeEpisode.title}
                    palette={coverPalette}
                    episodeNumber={activeEpisode.episodeNumber}
                    isPlayingMusic={isMusicPlaying}
                    isPlayingNarration={isNarrationPlaying}
                    isActiveAudio={isThisEpisode && isPlaying}
                    enableRhythmLight
                    hasSong={Boolean(activeEpisode.themeSong)}
                    songTitle={activeEpisode.themeSong?.title}
                    variant="spread"
                    tone="dark"
                    priority
                    onCoverClick={() => setLightboxOpen(true)}
                    onCoverDoubleClick={hasPlayableMusic ? handleToggleCurrentMusic : undefined}
                    onVinylClick={hasPlayableMusic ? handleToggleCurrentMusic : undefined}
                  />
                </div>
              )}

              {/* 统一篇章眉区 + 思源宋体大标题 + 导语 */}
              <div className="max-w-[66ch]">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-num-tabular text-[11px] tracking-[0.12em] text-[#F5F2EB]/46 sm:tracking-[0.14em]">
                  <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-[#D4AF6A]">
                      {formatPadNumber(activeEpisode.episodeNumber)}
                    </span>
                    {writtenDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <time
                          dateTime={activeEpisode.createdAt || activeEpisode.publishedAt}
                          title={writtenDateTooltip}
                          data-testid="episode-header-date"
                          className="text-[#F5F2EB]/66"
                        >
                          写于 {writtenDate}
                        </time>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>朗读 {formatTime(activeEpisode.durationSec)}</span>
                  </span>
                  {(activeEpisode.themeSong?.title || activeEpisode.feishuUrl) && (
                    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span aria-hidden="true" className="hidden sm:inline">
                        ·
                      </span>
                      {activeEpisode.themeSong?.title && (
                        <span className="text-[#F5F2EB]/60">
                          原声《{activeEpisode.themeSong.title}》
                        </span>
                      )}
                      {activeEpisode.themeSong?.title && activeEpisode.feishuUrl && (
                        <span aria-hidden="true">·</span>
                      )}
                      {activeEpisode.feishuUrl && (
                        <a
                          href={activeEpisode.feishuUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#F5F2EB]/62 transition-colors hover:text-[#F5F2EB]"
                        >
                          <span>飞书原文</span>
                          <ArrowSquareOut size={12} />
                        </a>
                      )}
                    </span>
                  )}
                </div>

                <h1 className="mt-3 break-words font-editorial text-[26px] font-medium leading-[1.35] tracking-[0.01em] text-[#F8F6F0] sm:text-[30px] lg:text-[32px]">
                  {activeEpisode.title}
                </h1>

                {activeEpisode.summary && (
                  <p className="mt-4 border-l-2 border-[#D4AF6A]/45 pl-4 text-[14.5px] leading-[1.88] text-[#F5F2EB]/66 sm:text-[15px]">
                    {activeEpisode.summary}
                  </p>
                )}
              </div>

              {/* 窄屏统一双轨控台（仅在 <1024px 挂载，与桌面端左页严格单实例互斥） */}
              {!isDesktopLg && (
                <div
                  ref={mobileDeckRef}
                  data-testid="mobile-dual-track-deck"
                  className="relative z-10 mt-6"
                >
                  <UnifiedTrackConsole
                    episode={activeEpisode}
                    albumQueue={playableSongs}
                    selectedTrack={selectedTrack}
                    onSelectTrack={setSelectedTrack}
                    onStartMusic={handleStartMusicUI}
                    onStartNarration={handleStartNarrationUI}
                    onStepMusicTrack={handleStepMusicTrack}
                    compact
                  />
                </div>
              )}

              {/* 统一内容视图页签栏：文章正文 | 同情绪歌词（切换不断流，边听歌边读文自由共存） */}
              <div className="mt-8 flex max-w-[66ch] flex-wrap items-center justify-between gap-3 border-b border-white/[0.1]">
                <div
                  role="tablist"
                  aria-label="内容视图"
                  className="flex items-center gap-6"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={contentTab === 'article'}
                    data-testid="content-tab-article"
                    onClick={() => setContentTab('article')}
                    className={`relative inline-flex items-center gap-1.5 pb-3 text-[13.5px] font-medium tracking-[0.04em] transition-colors ${
                      contentTab === 'article'
                        ? 'text-[#F8F6F0]'
                        : 'text-[#F5F2EB]/48 hover:text-[#F5F2EB]/82'
                    }`}
                  >
                    <BookOpenText size={14} weight={contentTab === 'article' ? 'bold' : 'regular'} />
                    <span>文章正文</span>
                    {isNarrationPlaying && (
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-[#D4AF6A] shadow-[0_0_8px_rgba(212,175,106,0.9)]"
                      />
                    )}
                    {contentTab === 'article' && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[1px] h-[1.5px] bg-[#F5F2EB]"
                      />
                    )}
                  </button>

                  {hasLyrics && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={contentTab === 'lyrics'}
                      data-testid="content-tab-lyrics"
                      onClick={() => setContentTab('lyrics')}
                      className={`relative inline-flex items-center gap-1.5 pb-3 text-[13.5px] font-medium tracking-[0.04em] transition-colors ${
                        contentTab === 'lyrics'
                          ? 'text-[#F8F6F0]'
                          : 'text-[#F5F2EB]/48 hover:text-[#F5F2EB]/82'
                      }`}
                    >
                      <MusicNotes size={14} weight={contentTab === 'lyrics' ? 'bold' : 'regular'} />
                      <span>同情绪歌词</span>
                      {activeEpisode.themeSong?.title && (
                        <span className="hidden font-editorial text-xs font-normal text-[#F5F2EB]/46 sm:inline">
                          《{activeEpisode.themeSong.title}》
                        </span>
                      )}
                      {isMusicPlaying && (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-[#D4AF6A] shadow-[0_0_8px_rgba(212,175,106,0.9)]"
                        />
                      )}
                      {contentTab === 'lyrics' && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 -bottom-[1px] h-[1.5px] bg-[#D4AF6A]"
                        />
                      )}
                    </button>
                  )}
                </div>

                {/* 页签右侧上下文轻操作：歌词态提供跟随回正，正文态播歌时提供一键直达歌词 */}
                <div className="flex items-center gap-2 pb-2.5">
                  {contentTab === 'lyrics' && hasTimedLyrics && (
                    <button
                      type="button"
                      onClick={() => setFollowLyrics((prev) => !prev)}
                      aria-label={followLyrics ? '暂停歌词跟随' : '回到当前歌词'}
                      title={followLyrics ? '歌词跟随中，点击暂停' : '回到当前歌词'}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                        followLyrics
                          ? 'border-white/18 bg-white/[0.06] text-[#F5F2EB]/76 hover:border-white/40 hover:text-[#F5F2EB]'
                          : 'border-[#F5F2EB] bg-[#F5F2EB] text-[#0E0F12]'
                      }`}
                    >
                      <Crosshair size={12} weight="bold" />
                      <span>{followLyrics ? '歌词跟随' : '回到当前歌词'}</span>
                    </button>
                  )}

                  {contentTab === 'article' && isMusicPlaying && hasLyrics && (
                    <button
                      type="button"
                      onClick={() => setContentTab('lyrics')}
                      className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#D4AF6A]/35 bg-[#D4AF6A]/[0.08] px-3 text-[11px] font-medium text-[#EBD29B] transition-colors hover:border-[#D4AF6A]/65 hover:bg-[#D4AF6A]/[0.14]"
                    >
                      <MusicNotes size={11} weight="fill" />
                      <span>查看同步歌词</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 舒展内容主舞台：文章正文 / 同情绪歌词 */}
              <div className="mt-6 max-w-[66ch]">
                {contentTab === 'lyrics' && hasLyrics ? (
                  <section
                    aria-label="同情绪歌词舞台"
                    data-testid="lyrics-stage-panel"
                    className="pt-1"
                  >
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-num-tabular text-[10px] uppercase tracking-[0.22em] text-[#D4AF6A]/78">
                          ORIGINAL LYRICS · TRACK {formatPadNumber(activeEpisode.episodeNumber)}
                        </p>
                        <h2 className="mt-1 font-editorial text-xl font-medium text-[#F6F4EE]">
                          {activeEpisode.themeSong?.title
                            ? `《${activeEpisode.themeSong.title}》`
                            : '同情绪原声曲'}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setContentTab('article')}
                        className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/14 bg-white/[0.03] px-3 text-[11px] font-medium text-[#F5F2EB]/68 transition-colors hover:border-white/38 hover:text-[#F5F2EB]"
                      >
                        <BookOpenText size={12} />
                        <span>边听边读正文</span>
                      </button>
                    </div>

                    <LyricsView
                      title={activeEpisode.themeSong?.title}
                      lyrics={activeEpisode.themeSong?.lyrics}
                      lyricTimings={activeEpisode.themeSong?.lyricTimings}
                      isMusicActive={isMusicActive}
                      following={followLyrics}
                      hasAudio={hasPlayableMusic}
                      variant="stage"
                      onFollowingChange={setFollowLyrics}
                      onSeekLyric={hasTimedLyrics ? handleSeekLyric : undefined}
                      className="lyrics-stage-mask h-[min(56dvh,480px)] lg:h-[min(60dvh,540px)]"
                    />
                  </section>
                ) : (
                  <>
                    <TranscriptView
                      transcript={transcript}
                      loading={transcriptLoading}
                      error={transcriptError}
                      isNarrationActive={isNarrationActive}
                      isPlayingNarration={isNarrationPlaying}
                      scrollContainerRef={transcriptScrollRef}
                      onSeekSentence={handleSeekSentence}
                      onDoubleClickQuote={handleDoubleClickQuote}
                    />
                    {writtenDate && transcript && !transcriptLoading && !transcriptError && (
                      <div
                        data-testid="episode-colophon-date"
                        className="mt-7 flex items-center justify-end gap-3 text-right"
                      >
                        <span
                          aria-hidden="true"
                          className="h-[1px] w-8 bg-gradient-to-r from-transparent to-[#D4AF6A]/45"
                        />
                        <time
                          dateTime={activeEpisode.createdAt || activeEpisode.publishedAt}
                          title={writtenDateTooltip}
                          className="font-num-tabular text-[11.5px] tracking-[0.16em] text-[#F5F2EB]/56"
                        >
                          写于 {writtenDate}
                        </time>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* 文末收尾：读完听歌引导 + 正序上一篇 / 下一篇翻页 */}
              <footer className="mt-14 max-w-[66ch] space-y-6 border-t border-white/10 pt-8">
                {hasPlayableMusic && !isMusicPlaying && contentTab === 'article' && (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/12 bg-white/[0.035] px-5 py-4 backdrop-blur-md">
                    <div className="min-w-0">
                      <p className="font-num-tabular text-[10px] uppercase tracking-[0.22em] text-[#D4AF6A]/80">
                        AFTER READING
                      </p>
                      <p className="mt-1 font-editorial text-[15.5px] font-medium text-[#F6F4EE]">
                        读完这篇，听听它长出的那首歌：《{activeEpisode.themeSong?.title}》
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handlePlaySongFromFooter}
                      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-[#F5F2EB] pl-2 pr-4 text-xs font-medium text-[#0E0F12] transition-all hover:bg-white active:scale-[0.98]"
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0E0F13] text-[#F5F2EB]">
                        <Play size={11} weight="fill" className="translate-x-[0.5px]" />
                      </span>
                      <span>播放原声曲</span>
                    </button>
                  </div>
                )}

                <nav
                  aria-label="篇章翻页导航"
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  {prevEpisode ? (
                    <button
                      type="button"
                      onClick={() => handleNavigateChapter(prevEpisode)}
                      className="group flex flex-col items-start rounded-xl border border-white/12 bg-white/[0.03] px-4 py-3.5 text-left transition-all hover:border-white/35 hover:bg-white/[0.07]"
                    >
                      <span className="inline-flex items-center gap-1 font-num-tabular text-[11px] tracking-[0.14em] text-[#F5F2EB]/48">
                        <ArrowLeft size={12} weight="bold" />
                        <span>上一篇 · {formatPadNumber(prevEpisode.episodeNumber)}</span>
                      </span>
                      <span className="mt-1.5 line-clamp-1 font-editorial text-[15px] font-medium text-[#F6F4EE]">
                        {prevEpisode.title}
                      </span>
                    </button>
                  ) : (
                    <div className="hidden sm:block" />
                  )}

                  {nextEpisode ? (
                    <button
                      type="button"
                      onClick={() => handleNavigateChapter(nextEpisode)}
                      className="group flex flex-col items-end rounded-xl border border-white/12 bg-white/[0.03] px-4 py-3.5 text-right transition-all hover:border-white/35 hover:bg-white/[0.07]"
                    >
                      <span className="inline-flex items-center gap-1 font-num-tabular text-[11px] tracking-[0.14em] text-[#F5F2EB]/48">
                        <span>下一篇 · {formatPadNumber(nextEpisode.episodeNumber)}</span>
                        <ArrowRight size={12} weight="bold" />
                      </span>
                      <span className="mt-1.5 line-clamp-1 font-editorial text-[15px] font-medium text-[#F6F4EE]">
                        {nextEpisode.title}
                      </span>
                    </button>
                  ) : (
                    <Link
                      to="/worlds"
                      onClick={launchOutToWorlds}
                      className="group flex flex-col items-end rounded-xl border border-white/12 bg-white/[0.03] px-4 py-3.5 text-right transition-all hover:border-white/35 hover:bg-white/[0.07]"
                    >
                      <span className="font-num-tabular text-[11px] tracking-[0.14em] text-[#F5F2EB]/48">
                        已读至末篇
                      </span>
                      <span className="mt-1.5 font-editorial text-[15px] font-medium text-[#F6F4EE]">
                        回到全部小世界 →
                      </span>
                    </Link>
                  )}
                </nav>
              </footer>
            </motion.div>
          </div>

          {/* 手机端滚离顶部主控区且正在播放时的暗房单行迷你控制条 */}
          {!isDesktopLg && isThisEpisode && isPlaying && showMobileMiniBar && (
            <MobileMiniPlayer
              title={
                isMusicActive
                  ? `《${activeEpisode.themeSong?.title || activeEpisode.title}》`
                  : activeEpisode.title
              }
              isMusicActive={isMusicActive}
              total={activeAudioTotal}
              onTogglePlay={togglePlay}
            />
          )}
          {/* 异篇音频继续播放时的暗房底部浮条（与本篇手机迷你条互斥，点击本篇播放后自动收起） */}
          {hasOtherEpisodeAudio && <AlbumFloatingBar tone="dark" />}
        </main>
      )}

      {/* 双击正文抄录金句时的暗房极轻提示 */}
      <AnimatePresence>
        {quoteToast && (
          <motion.div
            role="status"
            aria-live="polite"
            data-testid="quote-copied-toast"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22 }}
            className="pointer-events-none fixed right-6 bottom-7 z-40 inline-flex items-center gap-2 rounded-full border border-[#D4AF6A]/45 bg-[#101218]/92 px-4 py-2 text-xs font-medium tracking-[0.04em] text-[#F5F2EB] shadow-[0_16px_38px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF6A]" />
            <span>{quoteToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <Suspense fallback={null}>
        {lightboxOpen && (
          <ArtworkLightbox
            episode={activeEpisode}
            totalEpisodes={orderedEpisodes.length || 6}
            isPlayingMusic={isMusicPlaying}
            isPlayingNarration={isNarrationPlaying}
            showOpenChapterLink={false}
            onPlaySong={hasPlayableMusic ? () => handleToggleCurrentMusic() : undefined}
            onPlayNarration={activeEpisode?.audioUrl ? () => handleToggleCurrentNarration() : undefined}
            onClose={() => setLightboxOpen(false)}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {aboutOpen && (
          <AboutModal
            open={aboutOpen}
            onClose={() => setAboutOpen(false)}
            site={catalog?.site}
          />
        )}
      </Suspense>
    </div>
  );
}
