import { ArrowSquareOut, Crosshair, Info, MusicNotes, Waveform } from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AboutModal } from '../components/AboutModal';
import { AudioControls } from '../components/AudioControls';
import { BrandLogo } from '../components/BrandLogo';
import { EpisodeDrawer } from '../components/EpisodeDrawer';
import { EpisodeListPanel } from '../components/EpisodeListPanel';
import { Header } from '../components/Header';
import { InteractiveSpotlight, type BeamFocusState } from '../components/InteractiveSpotlight';
import { LyricsView } from '../components/LyricsView';
import { TranscriptView } from '../components/TranscriptView';
import { ENABLE_COMPANION_MUSIC, usePlayer } from '../context/PlayerContext';
import { useCatalog } from '../hooks/useCatalog';
import {
  DEFAULT_STUDY_PALETTE,
  extractCoverPalette,
  type CoverPalette,
} from '../lib/coverPalette';
import {
  findActivePosition,
  flattenSentences,
  formatEpisodeNumber,
  formatTime,
  resolveMediaUrl,
} from '../lib/media';
import type { ActiveTranscriptPosition, EpisodeItem, TranscriptData } from '../types/podcast';

const EMPTY_ACTIVE_POS: ActiveTranscriptPosition = {
  chapterId: null,
  paragraphId: null,
  sentenceId: null,
  wordIndex: -1,
};

interface RadioWorkspacePageProps {
  openAboutOnMount?: boolean;
}

export function RadioWorkspacePage({ openAboutOnMount = false }: RadioWorkspacePageProps) {
  const { columnId: paramColumnId, slug: paramSlug } = useParams<{
    columnId?: string;
    slug?: string;
  }>();
  const navigate = useNavigate();

  const { catalog, loading: catalogLoading, error: catalogError } = useCatalog();
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    currentTime,
    analyserRef,
    playEpisode,
    selectEpisode,
    loadEpisodeOnly,
    warmUpCurrentTrack,
    switchTrackMode,
    togglePlay,
    seekDelta,
  } = usePlayer();

  const [selectedColumnId, setSelectedColumnId] = useState<string | null>(paramColumnId || null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(openAboutOnMount);
  const [lampOn, setLampOn] = useState(true);
  const [musicContentView, setMusicContentView] = useState<'lyrics' | 'transcript'>('lyrics');
  const [followLyrics, setFollowLyrics] = useState(true);
  const [coverPalette, setCoverPalette] = useState<CoverPalette>(DEFAULT_STUDY_PALETTE);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1024px)').matches
      : true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    setIsDesktop(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const stageRef = useRef<HTMLElement | null>(null);
  const beamFocusRef = useRef<BeamFocusState>({ xNorm: 0.45, yNorm: 0.35, pinned: false });

  const [transcript, setTranscript] = useState<TranscriptData | null>(null);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);

  const transcriptScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openAboutOnMount) {
      setAboutOpen(true);
    }
  }, [openAboutOnMount]);

  useEffect(() => {
    if (paramColumnId) {
      setSelectedColumnId(paramColumnId);
    } else if (!paramSlug) {
      setSelectedColumnId(null);
    }
  }, [paramColumnId, paramSlug]);

  const episodeCountsByColumn = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!catalog) return counts;
    for (const ep of catalog.episodes) {
      counts[ep.column] = (counts[ep.column] || 0) + 1;
    }
    return counts;
  }, [catalog]);

  const hasMultipleColumns = Boolean(catalog && catalog.columns.length > 1);

  const filteredEpisodes = useMemo(() => {
    if (!catalog) return [];
    if (!hasMultipleColumns || !selectedColumnId) return catalog.episodes;
    return catalog.episodes.filter((ep) => ep.column === selectedColumnId);
  }, [catalog, hasMultipleColumns, selectedColumnId]);

  const activeEpisode = useMemo(() => {
    if (!catalog || catalog.episodes.length === 0) return null;
    if (paramSlug) {
      return catalog.episodes.find((ep) => ep.slug === paramSlug) || filteredEpisodes[0] || catalog.episodes[0];
    }
    return filteredEpisodes[0] || catalog.episodes[0];
  }, [catalog, paramSlug, filteredEpisodes]);

  const activeColumnMeta = useMemo(() => {
    if (!catalog || !activeEpisode || catalog.columns.length <= 1) return null;
    return catalog.columns.find((c) => c.id === activeEpisode.column) || null;
  }, [catalog, activeEpisode]);

  // 初次进入或直链打开时仅预加载元数据，不自动触发播放
  useEffect(() => {
    if (!activeEpisode) return;
    if (!currentEpisode) {
      loadEpisodeOnly(activeEpisode);
    } else if (paramSlug && currentEpisode.slug !== activeEpisode.slug) {
      selectEpisode(activeEpisode);
    }
  }, [activeEpisode, currentEpisode, paramSlug, loadEpisodeOnly, selectEpisode]);

  // 加载当前展示单集的连续对齐文字稿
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
        if (!res.ok) throw new Error(`加载对齐文字稿失败 (${res.status})`);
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
          setTranscriptError(err.message || '文字稿加载失败');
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
      if (!cancelled) {
        setCoverPalette(palette);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeEpisode?.coverUrl, activeEpisode?.coverPalette]);

  const isThisEpisodePlayingObj = Boolean(
    activeEpisode && currentEpisode?.slug === activeEpisode.slug
  );
  const isMusicMode = ENABLE_COMPANION_MUSIC && isThisEpisodePlayingObj && trackMode === 'music';
  const hasPlayableMusic = Boolean(activeEpisode?.themeSong?.audioUrl);
  const hasTimedLyrics = hasPlayableMusic && Boolean(activeEpisode?.themeSong?.lyricTimings?.length);

  useEffect(() => {
    if (isMusicMode) {
      setMusicContentView('lyrics');
      setFollowLyrics(true);
    }
  }, [isMusicMode, activeEpisode?.slug]);

  const activePosRef = useRef<ActiveTranscriptPosition>(EMPTY_ACTIVE_POS);
  const activePos = useMemo(() => {
    const next = findActivePosition(
      transcript,
      isThisEpisodePlayingObj && !isMusicMode ? currentTime : 0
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
  }, [transcript, isThisEpisodePlayingObj, isMusicMode, currentTime]);

  // 首屏及文稿稳定 2 秒后静默预热当前音轨元数据与连接，兼顾首屏 0 阻塞与点播秒出声
  useEffect(() => {
    if (!activeEpisode || !transcript || transcriptLoading || isPlaying) return;
    if (currentEpisode?.slug !== activeEpisode.slug) return;
    const timer = window.setTimeout(() => {
      warmUpCurrentTrack();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [
    activeEpisode?.slug,
    currentEpisode?.slug,
    transcript,
    transcriptLoading,
    isPlaying,
    warmUpCurrentTrack,
  ]);

  // 电台快捷键：仅主动按空格或方向键切句时才触发播放
  useEffect(() => {
    if (!activeEpisode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (drawerOpen || aboutOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (isMusicMode && !hasPlayableMusic) return;
        if (isThisEpisodePlayingObj) togglePlay();
        else playEpisode(activeEpisode, 0);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (isMusicMode && !hasPlayableMusic) return;
        if (isThisEpisodePlayingObj) seekDelta(-10);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (isMusicMode && !hasPlayableMusic) return;
        if (isThisEpisodePlayingObj) seekDelta(10);
      } else if (
        (e.code === 'ArrowUp' || e.code === 'ArrowDown') &&
        transcript &&
        (!isMusicMode || musicContentView === 'transcript')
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
    drawerOpen,
    aboutOpen,
    isThisEpisodePlayingObj,
    isMusicMode,
    hasPlayableMusic,
    musicContentView,
    togglePlay,
    playEpisode,
    seekDelta,
    transcript,
    activePos.sentenceId,
  ]);

  const handleSelectColumn = useCallback(
    (colId: string | null) => {
      setSelectedColumnId(colId);
      navigate(colId ? `/column/${colId}` : '/');
    },
    [navigate]
  );

  // 点击列表或抽屉切集时静默切换、暂停原声，绝不自动播放
  const handleSelectEpisode = useCallback(
    (ep: EpisodeItem) => {
      setDrawerOpen(false);
      if (currentEpisode?.slug !== ep.slug) {
        selectEpisode(ep);
      }
      if (paramSlug !== ep.slug) {
        navigate(`/episode/${ep.slug}`);
      }
    },
    [currentEpisode?.slug, paramSlug, selectEpisode, navigate]
  );

  const handleSeekSentence = useCallback(
    (time: number) => {
      if (activeEpisode) {
        playEpisode(activeEpisode, time);
      }
    },
    [activeEpisode, playEpisode]
  );

  const handleBackToNarration = useCallback(() => {
    if (activeEpisode) {
      switchTrackMode('narration', { episode: activeEpisode });
    }
  }, [activeEpisode, switchTrackMode]);

  const handleToggleLamp = useCallback(() => {
    setLampOn((prev) => !prev);
  }, []);

  const handleOpenDrawer = useCallback(() => {
    setDrawerOpen(true);
  }, []);

  const handleOpenAbout = useCallback(() => {
    setAboutOpen(true);
  }, []);

  const activeCoverUrl = useMemo(
    () => (activeEpisode?.coverUrl ? resolveMediaUrl(activeEpisode.coverUrl) : undefined),
    [activeEpisode?.coverUrl]
  );

  const listPanel = catalog ? (
    <EpisodeListPanel
      columns={catalog.columns}
      episodes={filteredEpisodes}
      allEpisodeCount={catalog.episodes.length}
      episodeCountsByColumn={episodeCountsByColumn}
      activeColumnId={hasMultipleColumns ? selectedColumnId : null}
      selectedSlug={activeEpisode?.slug || null}
      playingSlug={currentEpisode?.slug || null}
      isPlaying={isPlaying}
      onSelectColumn={handleSelectColumn}
      onSelectEpisode={handleSelectEpisode}
    />
  ) : null;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#0E0D0D] text-[#F5F3EF] lg:h-[100dvh] lg:flex-row lg:overflow-hidden">
      {/* 仅手机竖屏显示的轻量透明顶栏 */}
      <Header
        site={catalog?.site}
        columns={catalog?.columns}
        episodeCount={catalog?.episodes.length || 0}
        isPlaying={isPlaying}
        onOpenDrawer={handleOpenDrawer}
        onOpenAbout={handleOpenAbout}
      />

      {catalogLoading ? (
        <div className="flex flex-1 items-center justify-center px-6 py-16">
          <div className="space-y-3 text-center">
            <div className="mx-auto h-7 w-7 animate-pulse rounded-full bg-white/25" />
            <p className="text-sm text-[#7B818E]">正在载入声场档案...</p>
          </div>
        </div>
      ) : catalogError || !catalog ? (
        <div className="mx-auto flex w-full max-w-2xl flex-1 items-center px-5 py-16">
          <div className="w-full py-6">
            <h1 className="text-lg font-semibold text-[#F5F6F8]">无法读取播客目录</h1>
            <p className="mt-2 text-sm text-[#9AA3B5]">
              {catalogError || '请先运行 node SourceCode/pipeline/sync-site.mjs 生成节目目录。'}
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* 桌面端左侧通栏：仅在 >=1024px 视口挂载，避免移动端首屏拉取隐藏列表封面 */}
          {isDesktop && (
            <aside
              className={`relative hidden lg:flex lg:w-[324px] xl:w-[356px] shrink-0 flex-col border-r border-[#FFF8EE]/[0.07] bg-[#141313]/90 transition-opacity duration-500 ${
                lampOn ? 'opacity-100' : 'opacity-30 hover:opacity-100 focus-within:opacity-100'
              }`}
            >
              <div
                aria-hidden="true"
                className="study-grain pointer-events-none absolute inset-0 z-0 opacity-[0.025]"
              />

              <div className="relative z-10 shrink-0 border-b border-[#FFF8EE]/[0.07] px-6 pt-7 pb-6">
                <Link
                  to="/"
                  className="inline-block transition-opacity hover:opacity-90"
                  aria-label={catalog.site.title || 'Being 声场'}
                >
                  <BrandLogo
                    size="lg"
                    title={catalog.site.title || 'Being 声场'}
                    subtitle="BEING SOUNDFIELD"
                  />
                </Link>
              </div>

              <div className="relative z-10 min-h-0 flex-1">{listPanel}</div>

              <div className="relative z-10 flex shrink-0 items-center justify-between border-t border-[#FFF8EE]/[0.07] px-6 py-4">
                <span
                  className={`inline-flex items-center gap-2 font-mono-tabular text-[11px] font-medium tracking-[0.18em] ${
                    isPlaying ? 'text-white' : 'text-[#7B818E]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isPlaying
                        ? 'animate-pulse bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]'
                        : 'bg-[#4C525F]'
                    }`}
                  />
                  <span>
                    {isPlaying
                      ? ENABLE_COMPANION_MUSIC && trackMode === 'music'
                        ? 'ON AIR · MUSIC'
                        : 'ON AIR'
                      : 'STANDBY'}
                  </span>
                </span>

                <div className="flex items-center gap-3 text-xs text-[#9AA3B5]">
                  <button
                    type="button"
                    onClick={() => setAboutOpen(true)}
                    className="inline-flex items-center gap-1 transition-colors hover:text-white"
                  >
                    <Info size={13} weight="bold" />
                    <span>关于</span>
                  </button>
                </div>
              </div>
            </aside>
          )}

          {/* 右侧无框通透深夜书房主空间：纵深底色 + 哑光微粒 + 封面环境光晕 + 声学微结构 + 丁达尔光柱 + 物理弹簧拉绳 */}
          <main
            ref={stageRef}
            data-lamp-on={lampOn ? 'true' : 'false'}
            className="relative flex min-w-0 flex-1 flex-col bg-[#050506] lg:overflow-hidden"
          >
            <div
              aria-hidden="true"
              className={`study-stage-lit pointer-events-none absolute inset-0 z-0 transition-opacity duration-700 ${
                lampOn ? 'opacity-100' : 'opacity-0'
              }`}
            />
            <div
              aria-hidden="true"
              className={`study-grain pointer-events-none absolute inset-0 z-[1] transition-opacity duration-700 ${
                lampOn ? 'opacity-[0.032]' : 'opacity-[0.014]'
              }`}
            />

            <InteractiveSpotlight
              lampOn={lampOn}
              isPlaying={isPlaying}
              stageRef={stageRef}
              beamFocusRef={beamFocusRef}
              coverUrl={activeCoverUrl}
              coverPalette={coverPalette}
              analyserRef={analyserRef}
              onToggleLamp={handleToggleLamp}
            />

            {!activeEpisode ? (
              <div className="relative z-10 flex flex-1 items-center justify-center px-6 py-16">
                <p className="text-sm text-[#9AA3B5]">当前还没有可播放的单集内容。</p>
              </div>
            ) : (
              <div className="relative z-10 flex min-h-0 flex-1 flex-col pr-9 sm:pr-6 lg:pr-2">
                {/* 单集封面与介绍 */}
                <section className="mx-auto w-full max-w-4xl shrink-0 px-4 pt-5 sm:px-9 sm:pt-6 lg:px-12 lg:pt-8">
                  <div
                    className={`flex items-start gap-3 transition-opacity duration-500 sm:items-center sm:gap-5 ${
                      lampOn ? 'opacity-100' : 'opacity-20 hover:opacity-85'
                    }`}
                  >
                    <div className="relative h-14 w-14 shrink-0 sm:h-24 sm:w-24">
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute -inset-2 rounded-2xl blur-xl transition-opacity duration-500 ${
                          isThisEpisodePlayingObj && isPlaying
                            ? 'cover-aura-breathing'
                            : 'opacity-25'
                        }`}
                        style={{
                          background: `radial-gradient(circle, rgba(${coverPalette.primary[0]}, ${coverPalette.primary[1]}, ${coverPalette.primary[2]}, 0.42) 0%, rgba(${coverPalette.secondary[0]}, ${coverPalette.secondary[1]}, ${coverPalette.secondary[2]}, 0.12) 60%, transparent 100%)`,
                        }}
                      />
                      <div
                        className={`relative h-full w-full overflow-hidden rounded-lg border bg-[#161514] shadow-[0_20px_50px_-15px_rgba(255,255,255,0.1)] transition-all duration-500 sm:rounded-xl ${
                          isThisEpisodePlayingObj && isPlaying
                            ? 'border-white/20 ring-1 ring-inset ring-white/10'
                            : 'border-white/10'
                        }`}
                      >
                        {activeCoverUrl ? (
                          <img
                            src={activeCoverUrl}
                            alt={activeEpisode.title}
                            width={96}
                            height={96}
                            decoding="async"
                            fetchPriority="high"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#9AA3B5]">
                            <Waveform size={32} />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 font-mono-tabular text-[10.5px] leading-4 text-[#7B818E] sm:gap-2 sm:text-[11px]">
                        <span className="font-semibold text-[#F5F6F8]">
                          {formatEpisodeNumber(activeEpisode.episodeNumber)}
                        </span>
                        {activeColumnMeta && (
                          <span className="inline-flex items-center gap-1 sm:gap-2">
                            <span>·</span>
                            <span className="font-sans text-[#C9CDD6]">{activeColumnMeta.name}</span>
                          </span>
                        )}
                        <span>·</span>
                        <span>{activeEpisode.publishedAt}</span>
                        <span>·</span>
                        <span>{formatTime(activeEpisode.durationSec)}</span>
                        {activeEpisode.feishuUrl && (
                          <span className="inline-flex items-center gap-1 sm:gap-2">
                            <span>·</span>
                            <a
                              href={activeEpisode.feishuUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 font-sans text-[#C9CDD6] transition-colors hover:text-white sm:gap-1"
                            >
                              <span>飞书原文</span>
                              <ArrowSquareOut size={12} />
                            </a>
                          </span>
                        )}
                      </div>

                      <h1 className="break-words text-xl font-medium leading-[1.35] tracking-[0.015em] text-[#F5F6F8] sm:text-[26px] lg:text-[28px]">
                        {activeEpisode.title}
                      </h1>

                      <p className="line-clamp-2 text-[13.5px] leading-[1.7] tracking-[0.015em] text-[#9AA3B5]">
                        {activeEpisode.summary}
                      </p>
                    </div>
                  </div>
                </section>

                <AudioControls
                  episode={activeEpisode}
                  beamFocusRef={beamFocusRef}
                  lampOn={lampOn}
                />

                {/* 细微渐隐分割线 */}
                <div
                  className={`mx-auto mt-3 w-full max-w-4xl shrink-0 px-4 transition-opacity duration-500 sm:px-9 lg:mt-0 lg:px-12 ${
                    lampOn ? 'opacity-100' : 'opacity-20'
                  }`}
                  aria-hidden="true"
                >
                  <div className="h-px w-full bg-gradient-to-r from-white/15 via-white/[0.06] to-transparent" />
                </div>

                {/* 通透连续文稿区 / 同情绪歌词舞台 */}
                <section className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col px-4 pt-2 pb-6 sm:px-9 lg:px-12">
                  {isMusicMode ? (
                    <div className="relative flex min-h-0 flex-1 flex-col">
                      <div
                        className={`sticky top-16 z-20 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#FFF8EE]/[0.07] py-3 backdrop-blur-sm transition-opacity duration-500 lg:static lg:backdrop-blur-none ${
                          lampOn ? 'opacity-100' : 'opacity-20 hover:opacity-95 focus-within:opacity-95'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2 text-xs text-[#DCE3EE]">
                          <MusicNotes size={14} weight="bold" className="shrink-0 text-[#9AA3B5]" />
                          <span className="truncate font-medium">
                            {activeEpisode.themeSong?.title || '同情绪音乐'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <div
                            role="group"
                            aria-label="音乐舞台视图切换"
                            className="inline-flex items-center rounded-full border border-white/[0.08] bg-white/[0.03] p-0.5 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => setMusicContentView('lyrics')}
                              className={`rounded-full px-3 py-1 font-medium transition-colors ${
                                musicContentView === 'lyrics'
                                  ? 'bg-white/[0.12] text-white'
                                  : 'text-[#7B818E] hover:text-[#C9CDD6]'
                              }`}
                            >
                              歌词
                            </button>
                            <button
                              type="button"
                              onClick={() => setMusicContentView('transcript')}
                              className={`rounded-full px-3 py-1 font-medium transition-colors ${
                                musicContentView === 'transcript'
                                  ? 'bg-white/[0.12] text-white'
                                  : 'text-[#7B818E] hover:text-[#C9CDD6]'
                              }`}
                            >
                              原文
                            </button>
                          </div>
                          {musicContentView === 'lyrics' && hasTimedLyrics && (
                            <button
                              type="button"
                              onClick={() => setFollowLyrics((previous) => !previous)}
                              aria-label={followLyrics ? '暂停歌词跟随' : '回到当前歌词'}
                              title={followLyrics ? '暂停歌词跟随' : '回到当前歌词'}
                              className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-full border px-2 text-xs transition-colors ${
                                followLyrics
                                  ? 'border-white/15 text-[#9AA3B5] hover:text-white'
                                  : 'border-white/30 bg-white/[0.1] text-white hover:bg-white/20'
                              }`}
                            >
                              <Crosshair size={14} weight="bold" />
                              {!followLyrics && <span>回到当前歌词</span>}
                            </button>
                          )}
                        </div>
                      </div>

                      {musicContentView === 'lyrics' ? (
                        <LyricsView
                          title={activeEpisode.themeSong?.title}
                          lyrics={activeEpisode.themeSong?.lyrics}
                          lyricTimings={activeEpisode.themeSong?.lyricTimings}
                          currentTime={currentTime}
                          following={followLyrics}
                          hasAudio={hasPlayableMusic}
                          lampOn={lampOn}
                          onFollowingChange={setFollowLyrics}
                          onBackToNarration={handleBackToNarration}
                        />
                      ) : (
                        <TranscriptView
                          transcript={transcript}
                          loading={transcriptLoading}
                          error={transcriptError}
                          activePos={EMPTY_ACTIVE_POS}
                          isPlayingThisEpisode={false}
                          lampOn={lampOn}
                          scrollContainerRef={transcriptScrollRef}
                          onSeekSentence={handleSeekSentence}
                        />
                      )}
                    </div>
                  ) : (
                    <TranscriptView
                      transcript={transcript}
                      loading={transcriptLoading}
                      error={transcriptError}
                      activePos={activePos}
                      isPlayingThisEpisode={isThisEpisodePlayingObj && isPlaying}
                      lampOn={lampOn}
                      scrollContainerRef={transcriptScrollRef}
                      onSeekSentence={handleSeekSentence}
                    />
                  )}
                </section>
              </div>
            )}
          </main>
        </>
      )}

      {/* 手机竖屏左侧抽屉节目单 */}
      <EpisodeDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        {listPanel}
      </EpisodeDrawer>

      {/* 「关于」精简弹层 */}
      <AboutModal
        open={aboutOpen}
        onClose={() => {
          setAboutOpen(false);
          if (openAboutOnMount) {
            navigate('/');
          }
        }}
        site={catalog?.site}
      />
    </div>
  );
}
