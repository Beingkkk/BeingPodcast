import {
  ArrowLeft,
  ArrowRight,
  ArrowSquareOut,
  CaretDown,
  CaretUp,
  MusicNotes,
  Pause,
  Play,
  SquaresFour,
  Waveform,
} from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AboutModal } from '../components/AboutModal';
import { ApertureBackdrop } from '../components/ApertureBackdrop';
import { ArtworkLightbox } from '../components/ArtworkLightbox';
import { BrandLogo } from '../components/BrandLogo';
import { CompanionTrackCard } from '../components/CompanionTrackCard';
import { LyricsView } from '../components/LyricsView';
import { NarrationBookmarkBar } from '../components/NarrationBookmarkBar';
import { TranscriptView } from '../components/TranscriptView';
import { VinylSleeveArt } from '../components/VinylSleeveArt';
import { usePlayer } from '../context/PlayerContext';
import { useSpatialTransition } from '../context/SpatialTransitionContext';
import { useCatalog } from '../hooks/useCatalog';
import {
  DEFAULT_STUDY_PALETTE,
  extractCoverPalette,
  type CoverPalette,
} from '../lib/coverPalette';
import {
  findActivePosition,
  flattenSentences,
  formatPadNumber,
  formatTime,
  resolveMediaUrl,
  sortEpisodesChronological,
} from '../lib/media';
import type { ActiveTranscriptPosition, EpisodeItem, TranscriptData } from '../types/podcast';

const EMPTY_ACTIVE_POS: ActiveTranscriptPosition = {
  chapterId: null,
  paragraphId: null,
  sentenceId: null,
  wordIndex: -1,
};

/**
 * 单篇双主角阅读与聆听页（/episode/:slug）：
 * 全面延续暗房光学 × 建筑几何美学 -- 左页驻留纯净满幅真迹、精工黑胶与同情绪原声歌词，
 * 右页采用温润护眼的暖象牙白暗墨夜读长文流，音频严格互斥、视觉自由共存。
 */
export function SpreadReaderPage() {
  const { slug: paramSlug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { launchArtworkFlight } = useSpatialTransition();

  const { catalog, loading: catalogLoading, error: catalogError } = useCatalog();
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    currentTime,
    duration,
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
  const [mobilePanel, setMobilePanel] = useState<'narration' | 'music'>('narration');
  const [mobileLyricsOpen, setMobileLyricsOpen] = useState(true);
  const [showMobileMiniBar, setShowMobileMiniBar] = useState(false);
  const [coverPalette, setCoverPalette] = useState<CoverPalette>(DEFAULT_STUDY_PALETTE);
  const [transcript, setTranscript] = useState<TranscriptData | null>(null);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);

  const transcriptScrollRef = useRef<HTMLDivElement | null>(null);
  const activePosRef = useRef<ActiveTranscriptPosition>(EMPTY_ACTIVE_POS);
  const quoteToastTimerRef = useRef<number | null>(null);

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

  useEffect(() => {
    if (!activeEpisode) return;
    if (!currentEpisode) {
      loadEpisodeOnly(activeEpisode);
    } else if (currentEpisode.slug !== activeEpisode.slug) {
      selectEpisode(activeEpisode);
    }
  }, [activeEpisode, currentEpisode, loadEpisodeOnly, selectEpisode]);

  useEffect(() => {
    if (!activeEpisode) return;
    setFollowLyrics(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
    const siteTitle = catalog?.site?.title || 'Being 的世界';
    document.title = `${activeEpisode.title} · ${siteTitle}`;
  }, [activeEpisode?.slug, activeEpisode?.title, catalog?.site?.title]);

  useEffect(() => {
    if (activeEpisode && currentEpisode?.slug === activeEpisode.slug && trackMode === 'music') {
      setMobilePanel('music');
    }
  }, [activeEpisode?.slug, currentEpisode?.slug, trackMode]);

  useEffect(() => {
    const onScroll = () => {
      setShowMobileMiniBar(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  const isThisEpisode = Boolean(
    activeEpisode && currentEpisode?.slug === activeEpisode.slug
  );
  const isMusicActive = isThisEpisode && trackMode === 'music';
  const isMusicPlaying = isMusicActive && isPlaying;
  const isNarrationActive = isThisEpisode && trackMode === 'narration';
  const isNarrationPlaying = isNarrationActive && isPlaying;
  const hasPlayableMusic = Boolean(activeEpisode?.themeSong?.audioUrl);
  const hasTimedLyrics =
    hasPlayableMusic && Boolean(activeEpisode?.themeSong?.lyricTimings?.length);

  const activePos = useMemo(() => {
    const next = findActivePosition(
      transcript,
      isNarrationActive ? currentTime : 0
    );
    const prev = activePosRef.current;
    if (
      prev.chapterId === next.chapterId &&
      prev.paragraphId === next.paragraphId &&
      prev.sentenceId === next.sentenceId &&
      prev.wordIndex === next.wordIndex
    ) {
      return prev;
    }
    activePosRef.current = next;
    return next;
  }, [transcript, isNarrationActive, currentTime]);

  useEffect(() => {
    if (!activeEpisode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (aboutOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (isMusicActive && !hasPlayableMusic) return;
        if (isThisEpisode) togglePlay();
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
        !isMusicActive
      ) {
        e.preventDefault();
        const flat = flattenSentences(transcript);
        if (flat.length === 0) return;
        const curIdx = flat.findIndex((item) => item.sentence.id === activePos.sentenceId);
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
    isThisEpisode,
    isMusicActive,
    hasPlayableMusic,
    togglePlay,
    playEpisode,
    seekDelta,
    transcript,
    activePos.sentenceId,
  ]);

  const handleSeekSentence = useCallback(
    (startTime: number) => {
      if (!activeEpisode) return;
      setMobilePanel('narration');
      playEpisode(activeEpisode, startTime);
    },
    [activeEpisode, playEpisode]
  );

  const handleNavigateChapter = useCallback(
    (target: EpisodeItem) => {
      selectEpisode(target);
      navigate(`/episode/${target.slug}`);
    },
    [selectEpisode, navigate]
  );

  const handlePlaySongFromFooter = useCallback(() => {
    if (!activeEpisode || !hasPlayableMusic) return;
    setMobilePanel('music');
    setMobileLyricsOpen(true);
    playAlbumTrack(activeEpisode, { queue: playableSongs });
  }, [activeEpisode, hasPlayableMusic, playAlbumTrack, playableSongs]);

  const handleToggleCurrentMusic = useCallback(() => {
    if (!activeEpisode || !hasPlayableMusic) return;
    setMobilePanel('music');
    playAlbumTrack(activeEpisode, { queue: playableSongs });
  }, [activeEpisode, hasPlayableMusic, playAlbumTrack, playableSongs]);

  const handleDoubleClickQuote = useCallback(
    (sentenceText: string) => {
      if (!activeEpisode) return;
      const siteTitle = catalog?.site?.title || 'Being 的世界';
      const formatted = `「${sentenceText.trim()}」\n-- ${activeEpisode.title} · ${siteTitle}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(formatted).catch(() => {
          // 剪贴板权限受限时静默保留视觉反馈
        });
      }
      setQuoteToast('已抄录这一句');
      if (quoteToastTimerRef.current) window.clearTimeout(quoteToastTimerRef.current);
      quoteToastTimerRef.current = window.setTimeout(() => {
        setQuoteToast(null);
      }, 2200);
    },
    [activeEpisode, catalog?.site?.title]
  );

  const handleSeekLyric = useCallback(
    (startSec: number) => {
      if (!activeEpisode || !hasPlayableMusic) return;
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
  const mobileBarProgressPct =
    activeAudioTotal > 0 ? Math.min(100, (currentTime / activeAudioTotal) * 100) : 0;

  return (
    <div className="relative min-h-[100dvh] bg-[#0A0B0E] text-[#F5F2EB]">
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
          {/* 桌面端（>=1024px）暗房对开双栏，1px 极细垂线分隔 */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(360px,42%)_minmax(0,58%)]">
            {/* 桌面端左页：固定驻留，承载满幅真迹 + 精工黑胶 + 暗房唱盘卡 + 同步歌词 */}
            <aside
              aria-label="插画与原声歌曲舞台"
              data-testid="spread-left-page"
              className="hidden border-r border-white/[0.08] lg:sticky lg:top-14 lg:flex lg:h-[calc(100dvh-3.5rem)] lg:flex-col lg:overflow-hidden lg:px-8 lg:pt-7 lg:pb-6 xl:px-11"
            >
              <div className="group relative mx-auto w-full max-w-[316px] shrink-0 py-1 xl:max-w-[344px]">
                <VinylSleeveArt
                  coverUrl={coverUrl}
                  alt={activeEpisode.title}
                  palette={coverPalette}
                  episodeNumber={activeEpisode.episodeNumber}
                  isPlayingMusic={isMusicPlaying}
                  isActiveAudio={isThisEpisode && isPlaying}
                  hasSong={Boolean(activeEpisode.themeSong)}
                  songTitle={activeEpisode.themeSong?.title}
                  artworkTargetKey={`episode:${activeEpisode.slug}`}
                  variant="spread"
                  tone="dark"
                  priority
                  onCoverClick={() => setLightboxOpen(true)}
                  onCoverDoubleClick={hasPlayableMusic ? handleToggleCurrentMusic : undefined}
                  onVinylClick={hasPlayableMusic ? handleToggleCurrentMusic : undefined}
                />
              </div>

              <div className="mt-5 shrink-0">
                <CompanionTrackCard
                  episode={activeEpisode}
                  albumQueue={playableSongs}
                  hasTimedLyrics={hasTimedLyrics}
                  followLyrics={followLyrics}
                  onToggleFollowLyrics={() => setFollowLyrics((prev) => !prev)}
                />
              </div>

              <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-white/[0.08] pt-3.5">
                <LyricsView
                  title={activeEpisode.themeSong?.title}
                  lyrics={activeEpisode.themeSong?.lyrics}
                  lyricTimings={activeEpisode.themeSong?.lyricTimings}
                  currentTime={currentTime}
                  isMusicActive={isMusicActive}
                  following={followLyrics}
                  hasAudio={hasPlayableMusic}
                  onFollowingChange={setFollowLyrics}
                  onSeekLyric={hasTimedLyrics ? handleSeekLyric : undefined}
                  className="min-h-0 flex-1"
                />
              </div>
            </aside>

            {/* 右页（移动端单列顺流）：温润护眼的暗墨夜读长文流，翻入时伴右侧书页柔和滑入 */}
            <motion.div
              initial={reduced ? false : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: reduced ? 0.01 : 0.44, delay: reduced ? 0 : 0.04, ease: [0.22, 1, 0.36, 1] }}
              data-testid="spread-right-page"
              className={`min-w-0 bg-[#0D0F14]/64 px-4 pt-6 backdrop-blur-[6px] sm:px-8 lg:bg-[#0D0F14]/70 lg:px-12 lg:pt-10 lg:pb-20 xl:px-16 ${
                isThisEpisode && isPlaying ? 'pb-24 lg:pb-20' : 'pb-16'
              }`}
            >
              {/* 手机端专属顶部满幅插画 + 精工黑胶 */}
              <div className="group mx-auto mb-6 max-w-[276px] sm:max-w-[318px] lg:hidden">
                <VinylSleeveArt
                  coverUrl={coverUrl}
                  alt={activeEpisode.title}
                  palette={coverPalette}
                  episodeNumber={activeEpisode.episodeNumber}
                  isPlayingMusic={isMusicPlaying}
                  isActiveAudio={isThisEpisode && isPlaying}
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

              {/* 章节页眉 + 思源宋体大标题 + 导语 */}
              <div className="max-w-[66ch]">
                <div className="flex flex-wrap items-center gap-2 font-num-tabular text-[11px] tracking-[0.14em] text-[#F5F2EB]/46">
                  <span className="font-semibold text-[#D4AF6A]">
                    {formatPadNumber(activeEpisode.episodeNumber)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeEpisode.publishedAt}</span>
                  <span aria-hidden="true">·</span>
                  <span>朗读 {formatTime(activeEpisode.durationSec)}</span>
                  {activeEpisode.feishuUrl && (
                    <>
                      <span aria-hidden="true">·</span>
                      <a
                        href={activeEpisode.feishuUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#F5F2EB]/62 transition-colors hover:text-[#F5F2EB]"
                      >
                        <span>飞书原文</span>
                        <ArrowSquareOut size={12} />
                      </a>
                    </>
                  )}
                </div>

                <h1 className="mt-3 break-words font-editorial text-[26px] font-medium leading-[1.35] tracking-[0.01em] text-[#F8F6F0] sm:text-[30px] lg:text-[32px]">
                  {activeEpisode.title}
                </h1>

                {activeEpisode.summary && (
                  <p className="mt-4 border-l-2 border-[#D4AF6A]/45 pl-4 text-[14.5px] leading-[1.88] text-[#F5F2EB]/64 sm:text-[15px]">
                    {activeEpisode.summary}
                  </p>
                )}
              </div>

              {/* 手机端专属平等并排双轨主控区 */}
              <div
                data-testid="mobile-dual-track-deck"
                className="mt-6 space-y-3 lg:hidden"
              >
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMobilePanel('narration')}
                    aria-pressed={mobilePanel === 'narration'}
                    className={`flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all ${
                      mobilePanel === 'narration'
                        ? 'border-[#F5F2EB]/45 bg-white/[0.09]'
                        : 'border-white/10 bg-white/[0.03] text-[#F5F2EB]/62'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        isNarrationPlaying
                          ? 'bg-[#F5F2EB] text-[#0E0F12]'
                          : 'bg-white/[0.1] text-[#F5F2EB]'
                      }`}
                    >
                      <Waveform size={13} weight="bold" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[#F5F2EB]">听我读</p>
                      <p className="truncate font-num-tabular text-[10.5px] text-[#F5F2EB]/48">
                        {formatTime(activeEpisode.durationSec)}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobilePanel('music')}
                    aria-pressed={mobilePanel === 'music'}
                    className={`flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all ${
                      mobilePanel === 'music'
                        ? 'border-[#F5F2EB]/45 bg-white/[0.09]'
                        : 'border-white/10 bg-white/[0.03] text-[#F5F2EB]/62'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        isMusicPlaying
                          ? 'bg-[#F5F2EB] text-[#0E0F12]'
                          : 'bg-white/[0.1] text-[#F5F2EB]'
                      }`}
                    >
                      <MusicNotes size={13} weight="bold" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-editorial text-xs font-medium text-[#F5F2EB]">
                        {activeEpisode.themeSong?.title
                          ? `《${activeEpisode.themeSong.title}》`
                          : '原声曲'}
                      </p>
                      <p className="truncate font-num-tabular text-[10.5px] text-[#F5F2EB]/48">
                        {activeEpisode.themeSong?.durationSec
                          ? formatTime(activeEpisode.themeSong.durationSec)
                          : '同情绪曲'}
                      </p>
                    </div>
                  </button>
                </div>

                {mobilePanel === 'narration' ? (
                  <NarrationBookmarkBar episode={activeEpisode} compact />
                ) : (
                  <div className="space-y-2.5">
                    <CompanionTrackCard
                      episode={activeEpisode}
                      albumQueue={playableSongs}
                      hasTimedLyrics={hasTimedLyrics}
                      followLyrics={followLyrics}
                      onToggleFollowLyrics={() => setFollowLyrics((prev) => !prev)}
                    />
                    {activeEpisode.themeSong?.lyrics && (
                      <div className="overflow-hidden rounded-xl border border-white/12 bg-white/[0.04]">
                        <button
                          type="button"
                          onClick={() => setMobileLyricsOpen((prev) => !prev)}
                          className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-[#F5F2EB]/72"
                        >
                          <span>同情绪歌词</span>
                          {mobileLyricsOpen ? <CaretUp size={14} /> : <CaretDown size={14} />}
                        </button>
                        {mobileLyricsOpen && (
                          <div className="border-t border-white/[0.08] px-4 py-3">
                            <LyricsView
                              title={activeEpisode.themeSong?.title}
                              lyrics={activeEpisode.themeSong?.lyrics}
                              lyricTimings={activeEpisode.themeSong?.lyricTimings}
                              currentTime={currentTime}
                              isMusicActive={isMusicActive}
                              following={followLyrics}
                              hasAudio={hasPlayableMusic}
                              onFollowingChange={setFollowLyrics}
                              onSeekLyric={hasTimedLyrics ? handleSeekLyric : undefined}
                              className="max-h-60"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 桌面端专属线性朗读控条 */}
              <div className="mt-6 hidden max-w-[66ch] lg:block">
                <NarrationBookmarkBar episode={activeEpisode} />
              </div>

              {/* 连续思源宋体夜读长文区 */}
              <div className="mt-7 max-w-[66ch]">
                <TranscriptView
                  transcript={transcript}
                  loading={transcriptLoading}
                  error={transcriptError}
                  activePos={activePos}
                  isPlayingNarration={isNarrationPlaying}
                  scrollContainerRef={transcriptScrollRef}
                  onSeekSentence={handleSeekSentence}
                  onDoubleClickQuote={handleDoubleClickQuote}
                />
              </div>

              {/* 文末收尾：读完听歌引导 + 正序上一篇 / 下一篇翻页 */}
              <footer className="mt-14 max-w-[66ch] space-y-6 border-t border-white/10 pt-8">
                {hasPlayableMusic && !isMusicPlaying && (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/12 bg-white/[0.04] px-5 py-4 backdrop-blur-md">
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
          {isThisEpisode && isPlaying && showMobileMiniBar && (
            <div
              data-testid="mobile-mini-player"
              className="fixed inset-x-0 bottom-0 z-30 border-t border-white/12 bg-[#101218]/94 px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-12px_32px_-16px_rgba(0,0,0,0.85)] backdrop-blur-xl lg:hidden"
            >
              <div className="mb-1.5 h-[2px] w-full bg-white/12">
                <div
                  className="h-full bg-[#F5F2EB] transition-[width] duration-100"
                  style={{ width: `${mobileBarProgressPct}%` }}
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
                    {isMusicActive
                      ? `《${activeEpisode.themeSong?.title || activeEpisode.title}》`
                      : activeEpisode.title}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-num-tabular text-[11px] text-[#F5F2EB]/50">
                    {formatTime(currentTime)}
                  </span>
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label="暂停当前播放"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F2EB] text-[#0E0F12]"
                  >
                    <Pause size={12} weight="fill" />
                  </button>
                </div>
              </div>
            </div>
          )}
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

      <ArtworkLightbox
        episode={lightboxOpen ? activeEpisode : null}
        totalEpisodes={orderedEpisodes.length || 6}
        isPlayingMusic={isMusicPlaying}
        showOpenChapterLink={false}
        onPlaySong={hasPlayableMusic ? () => handleToggleCurrentMusic() : undefined}
        onClose={() => setLightboxOpen(false)}
      />

      <AboutModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        site={catalog?.site}
        tone="dark"
      />
    </div>
  );
}
