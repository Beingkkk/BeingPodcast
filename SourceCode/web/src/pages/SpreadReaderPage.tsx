import {
  Aperture,
  ArrowLeft,
  ArrowRight,
  ArrowSquareOut,
  BookOpenText,
  Check,
  Crosshair,
  FrameCorners,
  LinkSimple,
  MagnifyingGlass,
  MusicNotes,
  Pause,
  Play,
  SquaresFour,
  Waveform,
} from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlbumFloatingBar } from '../components/AlbumFloatingBar';
import { ApertureBackdrop } from '../components/ApertureBackdrop';
import { ColophonSignature } from '../components/ArtistSignature';
import { BrandLogo } from '../components/BrandLogo';
import { BrushStrokeBar, BrushStrokeRule } from '../components/BrushStrokeAccent';
import { LyricsView } from '../components/LyricsView';
import { TranscriptView } from '../components/TranscriptView';
import { UnifiedTrackConsole } from '../components/UnifiedTrackConsole';
import { VinylSleeveArt } from '../components/VinylSleeveArt';
import { usePlayer, usePlayerTime, type TrackMode } from '../context/PlayerContext';
import { useSpatialTransition } from '../context/SpatialTransitionContext';
import { useCatalog } from '../hooks/useCatalog';
import { useEpisodeLyrics } from '../hooks/useEpisodeLyrics';
import { useEpisodeTranscript } from '../hooks/useEpisodeTranscript';
import { copyTextToClipboard } from '../lib/clipboard';
import {
  buildFallbackPigmentSwatches,
  DEFAULT_STUDY_PALETTE,
  extractCoverPalette,
  extractCoverPigmentSwatches,
  type CoverPalette,
  type PigmentSwatch,
} from '../lib/coverPalette';
import {
  findActivePosition,
  flattenSentences,
  formatEpisodeDate,
  formatEpisodeDateTimeTooltip,
  formatPadNumber,
  formatTime,
  hasEpisodeLyrics,
  hasEpisodeTimedLyrics,
  resolveEpisodeCoverUrl,
  resolveMediaUrl,
  sortEpisodesChronological,
} from '../lib/media';
import { useIsDesktopLg, useIsMobileViewport } from '../lib/perfProfile';
import type { EpisodeItem } from '../types/podcast';

const AboutModal = lazy(() =>
  import('../components/AboutModal').then((m) => ({ default: m.AboutModal }))
);
const ArtworkLightbox = lazy(() =>
  import('../components/ArtworkLightbox').then((m) => ({ default: m.ArtworkLightbox }))
);
const DarkroomImmersionOverlay = lazy(() =>
  import('../components/DarkroomImmersionOverlay').then((m) => ({
    default: m.DarkroomImmersionOverlay,
  }))
);
const QuotePostcardModal = lazy(() =>
  import('../components/QuotePostcardModal').then((m) => ({
    default: m.QuotePostcardModal,
  }))
);
const VinylSideBModal = lazy(() =>
  import('../components/VinylSideBModal').then((m) => ({
    default: m.VinylSideBModal,
  }))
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
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/12 bg-[#101218]/96 px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-12px_32px_-16px_rgba(0,0,0,0.85)] lg:hidden"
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
  const location = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const isDesktopLg = useIsDesktopLg();
  const isMobileViewport = useIsMobileViewport();
  const { launchArtworkFlight } = useSpatialTransition();

  const { catalog, loading: catalogLoading, error: catalogError } = useCatalog();
  const {
    currentEpisode,
    trackMode,
    musicLoopMode,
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
  const [sideBOpen, setSideBOpen] = useState(false);
  const [immersionOpen, setImmersionOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const smoothReadProgress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 });
  const [quoteToast, setQuoteToast] = useState<{ message: string; quote: string } | null>(null);
  const [postcardQuote, setPostcardQuote] = useState<string | null>(null);
  const [sigRedrawKey, setSigRedrawKey] = useState(0);
  const [colophonPaletteOpen, setColophonPaletteOpen] = useState(false);
  const [colophonSwatches, setColophonSwatches] = useState<PigmentSwatch[]>([]);
  const [copiedSwatchHex, setCopiedSwatchHex] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [followLyrics, setFollowLyrics] = useState(true);
  const [followNarration, setFollowNarration] = useState(true);
  const [transcriptSearchOpen, setTranscriptSearchOpen] = useState(false);
  const [transcriptQuery, setTranscriptQuery] = useState('');
  const [transcriptCanRecenter, setTranscriptCanRecenter] = useState(false);
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [selectedTrack, setSelectedTrack] = useState<TrackMode>('narration');
  const [contentTab, setContentTab] = useState<ReaderContentTab>('article');
  const [showMobileMiniBar, setShowMobileMiniBar] = useState(false);
  const [coverPalette, setCoverPalette] = useState<CoverPalette>(DEFAULT_STUDY_PALETTE);

  const transcriptScrollRef = useRef<HTMLDivElement | null>(null);
  const searchToggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobileDeckRef = useRef<HTMLDivElement | null>(null);
  const quoteToastTimerRef = useRef<number | null>(null);
  const swatchCopyTimerRef = useRef<number | null>(null);
  const linkCopyTimerRef = useRef<number | null>(null);
  const syncedRouteSlugRef = useRef<string | null>(null);
  const wasAlignedToActiveSlugRef = useRef<boolean>(false);
  const prevMusicPlayingKeyRef = useRef<string>('');
  const consumedAutoResumeKeyRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (quoteToastTimerRef.current) window.clearTimeout(quoteToastTimerRef.current);
      if (swatchCopyTimerRef.current) window.clearTimeout(swatchCopyTimerRef.current);
      if (linkCopyTimerRef.current) window.clearTimeout(linkCopyTimerRef.current);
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
  const hasLyrics = hasEpisodeLyrics(activeEpisode);
  const hasTimedLyrics = hasEpisodeTimedLyrics(activeEpisode);
  const { lyricsData: activeLyrics, loading: lyricsLoading } = useEpisodeLyrics(
    activeEpisode,
    Boolean(activeEpisode && hasLyrics)
  );
  const {
    transcript,
    loading: transcriptLoading,
    error: transcriptError,
  } = useEpisodeTranscript(activeEpisode, Boolean(activeEpisode));

  // 路由进入新篇章时同步视图：未点击播放时不默认切换全局音频；
  // 若此前已有正在播放或未关闭的会话，无论是否同一篇都让其继续，绝不掐停。
  useEffect(() => {
    if (!activeEpisode) return;
    if (syncedRouteSlugRef.current === activeEpisode.slug) return;
    syncedRouteSlugRef.current = activeEpisode.slug;
    wasAlignedToActiveSlugRef.current = currentEpisode?.slug === activeEpisode.slug;

    const autoResume = Boolean(
      (location.state as { autoResumeNarration?: boolean } | null)?.autoResumeNarration
    );
    if (autoResume && consumedAutoResumeKeyRef.current !== location.key) {
      consumedAutoResumeKeyRef.current = location.key;
      setSelectedTrack('narration');
      setContentTab('article');
      playEpisode(activeEpisode);
      return;
    }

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
      setContentTab(hasEpisodeLyrics(activeEpisode) ? 'lyrics' : 'article');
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
    location.key,
    location.state,
    loadEpisodeOnly,
    playEpisode,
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
      setContentTab(hasEpisodeLyrics(currentEpisode) ? 'lyrics' : 'article');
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
    setFollowNarration(true);
    setTranscriptSearchOpen(false);
    setTranscriptQuery('');
    setTranscriptCanRecenter(false);
    setColophonPaletteOpen(false);
    setPostcardQuote(null);
    setSideBOpen(false);
    setCopiedSwatchHex(null);
    setLinkCopied(false);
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
      if (aboutOpen || lightboxOpen || immersionOpen || sideBOpen || Boolean(postcardQuote)) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setImmersionOpen(true);
        return;
      }

      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        contentTab === 'article' &&
        Boolean(transcript)
      ) {
        e.preventDefault();
        setTranscriptSearchOpen(true);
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
    immersionOpen,
    sideBOpen,
    postcardQuote,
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
        setContentTab(hasEpisodeLyrics(target) ? 'lyrics' : 'article');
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
      const shouldWrap = musicLoopMode !== 'off' && playableSongs.length > 1;
      const nextIdx =
        curIdx === -1
          ? 0
          : shouldWrap
            ? (curIdx + step + playableSongs.length) % playableSongs.length
            : Math.max(0, Math.min(playableSongs.length - 1, curIdx + step));
      const target = playableSongs[nextIdx];
      if (!target || target.slug === activeEpisode.slug) return;
      syncedRouteSlugRef.current = target.slug;
      setSelectedTrack('music');
      setContentTab(hasEpisodeLyrics(target) ? 'lyrics' : 'article');
      playAlbumTrack(target, { queue: playableSongs, resetPosition: true });
      navigate(`/episode/${target.slug}`);
    },
    [activeEpisode, playableSongs, musicLoopMode, playAlbumTrack, navigate]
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
      const trimmed = sentenceText.trim();
      const siteTitle = catalog?.site?.title || 'Being 的世界';
      const formatted = `「${trimmed}」\n-- ${activeEpisode.title} · ${siteTitle}`;
      void copyTextToClipboard(formatted).then((ok) => {
        setQuoteToast({
          message: ok ? '已抄录这一句' : '剪贴板受限，仍可存为画签',
          quote: trimmed,
        });
        if (quoteToastTimerRef.current) window.clearTimeout(quoteToastTimerRef.current);
        quoteToastTimerRef.current = window.setTimeout(() => {
          setQuoteToast(null);
        }, 4200);
      });
    },
    [activeEpisode, catalog?.site?.title]
  );

  const handleOpenQuotePostcard = useCallback((quote: string) => {
    if (quoteToastTimerRef.current) {
      window.clearTimeout(quoteToastTimerRef.current);
      quoteToastTimerRef.current = null;
    }
    setQuoteToast(null);
    setPostcardQuote(quote);
  }, []);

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

  const coverUrl = resolveEpisodeCoverUrl(activeEpisode, isMobileViewport);
  const coverHdUrl = activeEpisode?.coverHdUrl ? resolveMediaUrl(activeEpisode.coverHdUrl) : undefined;
  const writtenDate = formatEpisodeDate(activeEpisode);
  const writtenDateTooltip = formatEpisodeDateTimeTooltip(activeEpisode);

  const handleToggleColophonSignature = useCallback(() => {
    setSigRedrawKey((k) => k + 1);
    setColophonPaletteOpen((prev) => !prev);
  }, []);

  useEffect(() => {
    if (!colophonPaletteOpen) return;
    let cancelled = false;
    setColophonSwatches(buildFallbackPigmentSwatches(coverPalette));
    void extractCoverPigmentSwatches(coverUrl, coverPalette).then((sw) => {
      if (!cancelled) setColophonSwatches(sw);
    });
    return () => {
      cancelled = true;
    };
  }, [colophonPaletteOpen, coverUrl, coverPalette]);

  const handleCopySwatchHex = useCallback((hex: string) => {
    void copyTextToClipboard(hex).then((ok) => {
      if (!ok) return;
      setCopiedSwatchHex(hex);
      if (swatchCopyTimerRef.current) window.clearTimeout(swatchCopyTimerRef.current);
      swatchCopyTimerRef.current = window.setTimeout(() => {
        setCopiedSwatchHex((prev) => (prev === hex ? null : prev));
      }, 1600);
    });
  }, []);

  const getSpreadCoverImage = useCallback((): HTMLImageElement | null => {
    return (
      (document.querySelector(
        '[data-testid="spread-left-page"] [data-testid="sleeve-cover-trigger"] img'
      ) as HTMLImageElement | null) ||
      (document.querySelector(
        '[data-testid="spread-right-page"] [data-testid="sleeve-cover-trigger"] img'
      ) as HTMLImageElement | null) ||
      null
    );
  }, []);

  const launchBackToCinema = useCallback(() => {
    if (!activeEpisode || !coverUrl) return;
    launchArtworkFlight({
      slug: activeEpisode.slug,
      targetKey: `cinema:${activeEpisode.slug}`,
      coverUrl,
      sourceImage: getSpreadCoverImage(),
      palette: coverPalette,
      kind: 'emerge-from-painting',
    });
  }, [activeEpisode, coverUrl, coverPalette, getSpreadCoverImage, launchArtworkFlight]);

  const launchOutToWorlds = useCallback(() => {
    if (!activeEpisode || !coverUrl) return;
    launchArtworkFlight({
      slug: activeEpisode.slug,
      targetKey: `worlds:${activeEpisode.slug}`,
      coverUrl,
      sourceImage: getSpreadCoverImage(),
      palette: coverPalette,
      kind: 'emerge-from-painting',
    });
  }, [activeEpisode, coverUrl, coverPalette, getSpreadCoverImage, launchArtworkFlight]);

  const activeAudioTotal =
    duration > 0
      ? duration
      : isMusicActive
        ? activeEpisode?.themeSong?.durationSec || 0
        : activeEpisode?.durationSec || 0;

  return (
    <div className="relative min-h-[100dvh] overflow-x-clip bg-[#0B0A0C] text-[#F2EDE2]">
      <ApertureBackdrop
        coverUrl={coverUrl}
        episodeNumber={activeEpisode?.episodeNumber || 1}
        totalEpisodes={orderedEpisodes.length || 6}
        palette={coverPalette}
        isPlaying={isThisEpisode && isPlaying}
        paused={aboutOpen || lightboxOpen || immersionOpen || sideBOpen || Boolean(postcardQuote)}
        mode="reader"
        thoughtProgress={scrollYProgress}
      />

      {/* 暗房通透书眉顶栏 */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0B0A0C]/94 lg:bg-[#0B0A0C]/82 lg:backdrop-blur-xl">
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
              <span className="hidden whitespace-nowrap font-num-tabular text-[11px] tracking-[0.18em] text-[#F5F2EB]/46 min-[440px]:inline">
                {formatPadNumber(activeEpisode.episodeNumber)} / {formatPadNumber(orderedEpisodes.length)}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activeEpisode && (
              <button
                type="button"
                onClick={() => {
                  const base = (catalog?.site?.siteUrl || 'https://podcast.being.net.ai').replace(/\/+$/, '');
                  const shareUrl = `${base}/episode/${activeEpisode.slug}`;
                  void copyTextToClipboard(shareUrl).then((ok) => {
                    if (!ok) return;
                    setLinkCopied(true);
                    if (linkCopyTimerRef.current) window.clearTimeout(linkCopyTimerRef.current);
                    linkCopyTimerRef.current = window.setTimeout(() => {
                      setLinkCopied(false);
                      linkCopyTimerRef.current = null;
                    }, 2200);
                  });
                }}
                data-testid="copy-episode-link-btn"
                data-copied={linkCopied ? 'true' : 'false'}
                aria-label={linkCopied ? '已复制本篇分享链接' : '复制本篇分享链接'}
                title={linkCopied ? '已复制分享链接' : '复制本篇分享链接'}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium transition-all ${
                  linkCopied
                    ? 'border-[#D4AF6A]/65 bg-[#D4AF6A]/16 text-[#F6E2B3]'
                    : 'border-white/14 bg-white/[0.03] text-[#F5F2EB]/72 hover:border-[#D4AF6A]/55 hover:bg-white/[0.09] hover:text-[#F5F2EB]'
                }`}
              >
                {linkCopied ? (
                  <Check size={13} weight="bold" className="text-[#D4AF6A]" />
                ) : (
                  <LinkSimple size={13} weight="regular" className="text-[#D4AF6A]" />
                )}
                {linkCopied && <span className="hidden min-[460px]:inline">已复制</span>}
              </button>
            )}
            {activeEpisode && (
              <button
                type="button"
                onClick={() => setImmersionOpen(true)}
                data-testid="enter-immersion-btn"
                aria-label="熄灯听画"
                title="熄灯听画 · 纯画听绪沉浸态（快捷键 L）"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/14 bg-white/[0.03] px-2.5 text-xs font-medium text-[#F5F2EB]/74 transition-all hover:border-[#D4AF6A]/55 hover:bg-white/[0.09] hover:text-[#F5F2EB] min-[420px]:px-3.5"
              >
                <Aperture size={13} weight="regular" className="text-[#D4AF6A]" />
                <span className="hidden min-[420px]:inline">熄灯听画</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-white/14 bg-white/[0.03] px-3.5 text-xs font-medium text-[#F5F2EB]/74 transition-colors hover:border-white/40 hover:bg-white/[0.08] hover:text-[#F5F2EB]"
            >
              关于
            </button>
          </div>
        </div>
        {/* 随单篇思绪推进的 1.5px 油画主色阅读光丝 */}
        <div
          aria-hidden="true"
          data-testid="reader-thought-progress"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] overflow-hidden bg-white/[0.03]"
        >
          <motion.div
            style={{
              scaleX: reduced ? scrollYProgress : smoothReadProgress,
              backgroundImage: `linear-gradient(90deg, rgba(${coverPalette.primary[0]}, ${coverPalette.primary[1]}, ${coverPalette.primary[2]}, 0.82), rgba(212, 175, 106, 0.92))`,
            }}
            className="h-full w-full origin-left"
          />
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
                className="relative flex sticky top-14 h-[calc(100dvh-3.5rem)] flex-col justify-center px-8 py-8 after:pointer-events-none after:absolute after:inset-y-12 after:right-0 after:w-[1px] after:bg-gradient-to-b after:from-transparent after:via-white/[0.08] after:to-transparent xl:px-12"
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
                    enableRhythmLight={!immersionOpen}
                    thoughtProgress={reduced ? scrollYProgress : smoothReadProgress}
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
                    enableRhythmLight={!immersionOpen}
                    thoughtProgress={reduced ? scrollYProgress : smoothReadProgress}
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
                        <button
                          type="button"
                          onClick={() => setSideBOpen(true)}
                          data-testid="spread-vinyl-side-b-btn"
                          title="点击翻看黑胶 SIDE B 压片档案"
                          className="cursor-pointer border-b border-transparent font-editorial tracking-[0.04em] text-[#E5DEC9]/72 transition-colors hover:border-[#D4AF6A]/70 hover:text-[#F3D89E] focus:outline-none focus-visible:border-[#D4AF6A]"
                        >
                          原声《{activeEpisode.themeSong.title}》
                        </button>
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

                <h1 className="mt-3 break-words font-editorial-title text-[26px] leading-[1.42] tracking-[0.03em] text-[#F3EEE3] sm:text-[30px] lg:text-[32px]">
                  {activeEpisode.title}
                </h1>

                {activeEpisode.summary && (
                  <p className="relative mt-4 pl-4 font-editorial font-light text-[15px] leading-[1.96] tracking-[0.03em] text-[#DCD5C7]/76 sm:text-[15.5px]">
                    <BrushStrokeBar
                      color={coverPalette.primary}
                      secondaryColor={[212, 175, 106]}
                      opacity={0.82}
                      className="absolute top-0.5 bottom-0.5 left-0 h-[calc(100%-0.25rem)] w-[5px]"
                    />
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
                      <BrushStrokeRule
                        color={[245, 242, 235]}
                        secondaryColor={coverPalette.primary}
                        opacity={0.94}
                        className="absolute inset-x-0 -bottom-[2px] h-[4.5px] w-full"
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
                        <BrushStrokeRule
                          color={[212, 175, 106]}
                          secondaryColor={coverPalette.primary}
                          opacity={0.96}
                          className="absolute inset-x-0 -bottom-[2px] h-[4.5px] w-full"
                        />
                      )}
                    </button>
                  )}
                </div>

                {/* 页签右侧上下文轻操作：歌词态提供跟随回正，正文态收折检索与朗读跟随图标 */}
                <div className="flex items-center gap-1.5 pb-2.5">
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

                  {contentTab === 'article' && transcript && !transcriptLoading && !transcriptError && (
                    <>
                      {transcriptCanRecenter && (
                        <button
                          type="button"
                          onClick={() => {
                            setFollowNarration(true);
                            setRecenterNonce((n) => n + 1);
                          }}
                          data-testid="transcript-recenter-btn"
                          className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#F5F2EB] px-2.5 text-[11px] font-medium text-[#0E0F12] transition-colors hover:bg-white"
                        >
                          <Crosshair size={11} weight="bold" />
                          <span>回到当前句</span>
                        </button>
                      )}

                      <button
                        ref={searchToggleBtnRef}
                        type="button"
                        onClick={() => {
                          setTranscriptSearchOpen((prev) => {
                            if (prev) setTranscriptQuery('');
                            return !prev;
                          });
                        }}
                        aria-expanded={transcriptSearchOpen}
                        aria-label={transcriptSearchOpen ? '收起正文检索' : '展开正文检索'}
                        title="在正文中检索关键词（快捷键 /）"
                        data-testid="transcript-search-toggle"
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border transition-all focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/65 ${
                          transcriptSearchOpen || transcriptQuery.trim().length > 0
                            ? 'border-[#D4AF6A]/48 bg-[#D4AF6A]/[0.12] text-[#EBD29B]'
                            : 'border-transparent bg-transparent text-[#F5F2EB]/44 hover:border-white/14 hover:bg-white/[0.05] hover:text-[#F5F2EB]/88'
                        }`}
                      >
                        <MagnifyingGlass size={14} weight={transcriptSearchOpen ? 'bold' : 'regular'} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setFollowNarration((prev) => !prev)}
                        aria-pressed={followNarration}
                        aria-label={followNarration ? '关闭朗读跟随' : '开启朗读跟随'}
                        title={
                          followNarration
                            ? '朗读跟随已开启（点击暂停自动滚动）'
                            : '朗读跟随已关闭（点击开启自动滚动）'
                        }
                        data-testid="transcript-follow-toggle"
                        className={`relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border transition-all focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/65 ${
                          followNarration
                            ? 'border-white/14 bg-white/[0.05] text-[#F5F2EB]/76 hover:border-white/30 hover:text-[#F5F2EB]'
                            : 'border-transparent bg-transparent text-[#F5F2EB]/34 hover:border-white/14 hover:bg-white/[0.05] hover:text-[#F5F2EB]/75'
                        }`}
                      >
                        <Crosshair size={14} weight={followNarration ? 'bold' : 'regular'} />
                        {followNarration && isNarrationPlaying && (
                          <span
                            aria-hidden="true"
                            className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#D4AF6A]"
                          />
                        )}
                      </button>
                    </>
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
                      lyrics={activeLyrics?.lyrics ?? activeEpisode.themeSong?.lyrics}
                      lyricTimings={activeLyrics?.lyricTimings ?? activeEpisode.themeSong?.lyricTimings}
                      loading={lyricsLoading}
                      isMusicActive={isMusicActive}
                      following={followLyrics}
                      hasAudio={hasPlayableMusic}
                      accentRgb={coverPalette.primary}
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
                      accentRgb={coverPalette.primary}
                      scrollContainerRef={transcriptScrollRef}
                      searchOpen={transcriptSearchOpen}
                      onSearchOpenChange={setTranscriptSearchOpen}
                      query={transcriptQuery}
                      onQueryChange={setTranscriptQuery}
                      autoFollow={followNarration}
                      onAutoFollowChange={setFollowNarration}
                      recenterNonce={recenterNonce}
                      onCanRecenterChange={setTranscriptCanRecenter}
                      searchTriggerRef={searchToggleBtnRef}
                      onSeekSentence={handleSeekSentence}
                      onDoubleClickQuote={handleDoubleClickQuote}
                    />
                    {writtenDate && transcript && !transcriptLoading && !transcriptError && (
                      <div className="mt-7 flex flex-col items-end">
                        <div
                          data-testid="episode-colophon-date"
                          className="flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1 text-right"
                        >
                          <BrushStrokeRule
                            color={coverPalette.primary}
                            secondaryColor={[212, 175, 106]}
                            opacity={0.72}
                            className="h-[5px] w-11 shrink-0"
                          />
                          <ColophonSignature
                            reDrawKey={sigRedrawKey}
                            expanded={colophonPaletteOpen}
                            onClick={handleToggleColophonSignature}
                          />
                          <span
                            aria-hidden="true"
                            className="h-[2.5px] w-[2.5px] shrink-0 rounded-full bg-[#F5F2EB]/34"
                          />
                          <time
                            dateTime={activeEpisode.createdAt || activeEpisode.publishedAt}
                            title={writtenDateTooltip}
                            className="font-num-tabular text-[11.5px] tracking-[0.16em] text-[#F5F2EB]/56"
                          >
                            写于 {writtenDate}
                          </time>
                        </div>

                        {/* 点击文末 Being 签名展开的极轻油画颜料样本档案 */}
                        <AnimatePresence>
                          {colophonPaletteOpen && (
                            <motion.div
                              data-testid="colophon-pigment-drawer"
                              initial={reduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                              transition={{ duration: reduced ? 0.01 : 0.26, ease: [0.22, 1, 0.36, 1] }}
                              className="mt-3 flex flex-wrap items-center justify-end gap-2.5 rounded-xl border border-white/10 bg-white/[0.025] px-3.5 py-2.5 backdrop-blur-md"
                            >
                              <span className="font-num-tabular text-[9.5px] uppercase tracking-[0.18em] text-[#D4AF6A]/78">
                                OIL PALETTE · NO.{formatPadNumber(activeEpisode.episodeNumber)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {colophonSwatches.map((sw, idx) => {
                                  const isCopied = copiedSwatchHex === sw.hex;
                                  return (
                                    <button
                                      key={`${sw.hex}-${idx}`}
                                      type="button"
                                      onClick={() => handleCopySwatchHex(sw.hex)}
                                      title={`${sw.role} · ${sw.hex}（点击复制色值）`}
                                      data-testid={`colophon-swatch-${idx}`}
                                      className="group/sw relative inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-2 py-1 text-[10px] font-mono text-[#F5F2EB]/72 transition-all hover:border-[#D4AF6A]/60 hover:text-[#F5F2EB]"
                                    >
                                      <span
                                        className="h-2.5 w-2.5 rounded-full border border-white/25"
                                        style={{ backgroundColor: sw.hex }}
                                      />
                                      <span>{isCopied ? '已复制' : sw.hex}</span>
                                      {isCopied && (
                                        <Check size={10} weight="bold" className="text-[#D4AF6A]" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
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

      {/* 双击正文抄录金句时的暗房极轻提示 + 顺手「存为画签」入口 */}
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
            className="fixed right-5 bottom-7 z-40 inline-flex items-center gap-2.5 rounded-full border border-[#D4AF6A]/45 bg-[#101218]/94 py-1.5 pl-4 pr-2 text-xs font-medium tracking-[0.04em] text-[#F5F2EB] shadow-[0_16px_38px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:right-6"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF6A]" />
            <span>{quoteToast.message}</span>
            <button
              type="button"
              onClick={() => handleOpenQuotePostcard(quoteToast.quote)}
              data-testid="save-quote-postcard-btn"
              className="inline-flex h-7 items-center gap-1 rounded-full border border-[#D4AF6A]/55 bg-[#D4AF6A]/14 px-2.5 text-[11px] font-medium text-[#F5E6C4] transition-colors hover:border-[#F5E6C4] hover:bg-[#D4AF6A]/26"
            >
              <FrameCorners size={12} weight="regular" />
              <span>存为画签</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <Suspense fallback={null}>
        {postcardQuote && (
          <QuotePostcardModal
            open={Boolean(postcardQuote)}
            quote={postcardQuote}
            episode={activeEpisode}
            coverUrl={coverHdUrl || coverUrl}
            palette={coverPalette}
            siteTitle={catalog?.site?.title}
            onClose={() => setPostcardQuote(null)}
          />
        )}
      </Suspense>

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
            onEnterImmersion={() => {
              setLightboxOpen(false);
              setImmersionOpen(true);
            }}
            onInspectSideB={
              activeEpisode?.themeSong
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
            episode={activeEpisode}
            isPlayingMusic={isMusicPlaying}
            onPlaySong={hasPlayableMusic ? () => handleToggleCurrentMusic() : undefined}
            onClose={() => setSideBOpen(false)}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {immersionOpen && (
          <DarkroomImmersionOverlay
            open={immersionOpen}
            episode={activeEpisode}
            totalEpisodes={orderedEpisodes.length || 7}
            palette={coverPalette}
            transcript={transcript}
            lyricsData={activeLyrics}
            onPlaySong={hasPlayableMusic ? () => handleToggleCurrentMusic() : undefined}
            onPlayNarration={activeEpisode?.audioUrl ? () => handleToggleCurrentNarration() : undefined}
            onClose={() => setImmersionOpen(false)}
          />
        )}
      </Suspense>

      <Suspense fallback={null}>
        {aboutOpen && (
          <AboutModal
            open={aboutOpen}
            onClose={() => setAboutOpen(false)}
            site={catalog?.site}
            palette={coverPalette}
          />
        )}
      </Suspense>
    </div>
  );
}
