import { ArrowLeft, ArrowSquareOut, Pause, Play } from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlbumFloatingBar } from '../components/AlbumFloatingBar';
import { AlbumSleeveCard } from '../components/AlbumSleeveCard';
import { ApertureBackdrop } from '../components/ApertureBackdrop';
import { BrandLogo } from '../components/BrandLogo';
import { GallerySpectrumBar } from '../components/GallerySpectrumBar';

const AboutModal = lazy(() =>
  import('../components/AboutModal').then((m) => ({ default: m.AboutModal }))
);
import { usePlayer } from '../context/PlayerContext';
import { isRectVisibleInViewport, useSpatialTransition } from '../context/SpatialTransitionContext';
import { useCatalog } from '../hooks/useCatalog';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import { formatPadNumber, resolveEpisodeCoverUrl, sortEpisodesChronological } from '../lib/media';
import { useIsMobileViewport } from '../lib/perfProfile';
import type { EpisodeItem } from '../types/podcast';

/**
 * 第二页（/worlds）：全部小世界暗房展厅陈列馆
 * 延续首页的高级美术馆暗房气质，让全部满幅水彩真迹在深邃画墙上获得独立的射灯聚焦，
 * 未来扩容至更多篇章与分辑依然优雅从容。
 */
export function WorldsGalleryPage() {
  const { columnId: paramColumnId } = useParams<{ columnId?: string }>();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const isMobileViewport = useIsMobileViewport();

  const { catalog, loading: catalogLoading, error: catalogError } = useCatalog();
  const { launchArtworkFlight, getElementRect } = useSpatialTransition();
  const {
    currentEpisode,
    trackMode,
    isPlaying,
    isAlbumSession,
    isFloatingSession,
    savedNarrationMap,
    setAlbumQueue,
    playAlbumFromStart,
    playAlbumTrack,
  } = usePlayer();

  const [selectedColumnId, setSelectedColumnId] = useState<string | null>(paramColumnId || null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [hoveredSpectrumSlug, setHoveredSpectrumSlug] = useState<string | null>(null);
  const [pinnedSpectrumSlug, setPinnedSpectrumSlug] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    setSelectedColumnId(paramColumnId || null);
  }, [paramColumnId]);

  const orderedAllEpisodes = useMemo(
    () => (catalog ? sortEpisodesChronological(catalog.episodes) : []),
    [catalog]
  );

  const hasMultipleColumns = Boolean(catalog && catalog.columns.length > 1);

  const displayedEpisodes = useMemo(() => {
    if (!hasMultipleColumns || !selectedColumnId) return orderedAllEpisodes;
    return orderedAllEpisodes.filter((ep) => ep.column === selectedColumnId);
  }, [orderedAllEpisodes, hasMultipleColumns, selectedColumnId]);

  const playableSongs = useMemo(
    () => displayedEpisodes.filter((ep) => Boolean(ep.themeSong?.audioUrl)),
    [displayedEpisodes]
  );

  useEffect(() => {
    if (playableSongs.length > 0) {
      setAlbumQueue(playableSongs);
    }
  }, [playableSongs, setAlbumQueue]);

  useEffect(() => {
    const siteTitle = catalog?.site?.title || 'Being 的世界';
    document.title = `全部小世界 · ${siteTitle}`;
  }, [catalog?.site?.title]);

  const isPlayingAnyAlbumSong = Boolean(
    isPlaying &&
      trackMode === 'music' &&
      currentEpisode &&
      playableSongs.some((ep) => ep.slug === currentEpisode.slug)
  );

  const handleSelectColumn = useCallback(
    (colId: string | null) => {
      setSelectedColumnId(colId);
      navigate(colId ? `/column/${colId}` : '/worlds');
    },
    [navigate]
  );

  const handlePlaySongFromCard = useCallback(
    (episode: EpisodeItem) => {
      playAlbumTrack(episode, { queue: playableSongs });
    },
    [playAlbumTrack, playableSongs]
  );

  const handlePlayFullEp = useCallback(() => {
    playAlbumFromStart(playableSongs);
  }, [playAlbumFromStart, playableSongs]);

  const handleToggleSpectrumPin = useCallback(
    (slug: string) => {
      setPinnedSpectrumSlug((prev) => {
        const next = prev === slug ? null : slug;
        if (next && typeof document !== 'undefined') {
          const cardEl = document.querySelector(`[data-testid="album-card-${next}"]`);
          cardEl?.scrollIntoView({
            behavior: reduced ? 'auto' : 'smooth',
            block: 'center',
          });
        }
        return next;
      });
    },
    [reduced]
  );

  const activeSpectrumSlug = hoveredSpectrumSlug || pinnedSpectrumSlug;

  const showFloatingBarPadding = Boolean(
    currentEpisode && (isFloatingSession || isAlbumSession || isPlaying)
  );
  const activeAmbientEpisode = currentEpisode || displayedEpisodes[0] || null;
  const ambientCoverUrl = resolveEpisodeCoverUrl(activeAmbientEpisode, isMobileViewport);

  const handleReturnToCinema = useCallback(() => {
    const anchorEp = activeAmbientEpisode;
    const anchorCoverUrl = resolveEpisodeCoverUrl(anchorEp, isMobileViewport);
    if (!anchorEp || !anchorCoverUrl) return;
    const cardEl = document.querySelector(
      `[data-testid="album-card-${anchorEp.slug}"] a`
    ) as HTMLElement | null;
    const fromRect = getElementRect(cardEl);
    if (!fromRect || !isRectVisibleInViewport(fromRect)) return;
    launchArtworkFlight({
      slug: anchorEp.slug,
      targetKey: `cinema:${anchorEp.slug}`,
      coverUrl: anchorCoverUrl,
      palette: anchorEp.coverPalette || DEFAULT_STUDY_PALETTE,
      fromRect,
      kind: 'pull-in-cinema',
    });
  }, [activeAmbientEpisode, isMobileViewport, getElementRect, launchArtworkFlight]);

  return (
    <div
      data-testid="worlds-gallery-page"
      className="relative min-h-[100dvh] overflow-x-clip bg-[#0B0A0C] text-[#F2EDE2]"
    >
      <ApertureBackdrop
        coverUrl={ambientCoverUrl}
        episodeNumber={activeAmbientEpisode?.episodeNumber || 1}
        totalEpisodes={displayedEpisodes.length || 6}
        palette={activeAmbientEpisode?.coverPalette}
        isPlaying={isPlaying}
        paused={aboutOpen}
        mode="gallery"
      />

      {/* 暗房陈列顶栏 */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0B0A0C]/94 lg:bg-[#0B0A0C]/82 lg:backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8 lg:px-10">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link
              to="/"
              state={
                activeAmbientEpisode ? { preserveFocusSlug: activeAmbientEpisode.slug } : undefined
              }
              onClick={handleReturnToCinema}
              data-testid="back-to-cinema-link"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/16 bg-white/[0.04] px-3.5 text-xs font-medium text-[#F5F2EB] transition-all hover:border-white/45 hover:bg-white/[0.1]"
            >
              <ArrowLeft size={13} weight="bold" />
              <span>聚焦入口</span>
            </Link>

            <Link
              to="/"
              state={
                activeAmbientEpisode ? { preserveFocusSlug: activeAmbientEpisode.slug } : undefined
              }
              onClick={handleReturnToCinema}
              className="hidden sm:inline-flex"
            >
              <BrandLogo
                size="sm"
                tone="dark"
                title={catalog?.site?.title || 'Being 的世界'}
                subtitle=""
              />
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {playableSongs.length > 0 && (
              <button
                type="button"
                onClick={handlePlayFullEp}
                data-testid="worlds-play-full-ep-btn"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#F5F2EB] pl-1.5 pr-3.5 text-xs font-medium text-[#0E0F12] shadow-[0_8px_24px_-8px_rgba(245,242,235,0.34)] transition-all hover:bg-white active:scale-[0.98]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0E0F13] text-[#F5F2EB]">
                  {isPlayingAnyAlbumSong ? (
                    <Pause size={10} weight="fill" />
                  ) : (
                    <Play size={10} weight="fill" className="translate-x-[0.5px]" />
                  )}
                </span>
                <span>{isPlayingAnyAlbumSong ? '暂停连播' : '连播全辑'}</span>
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
      </header>

      <main
        className={`relative z-10 mx-auto max-w-6xl px-5 pt-10 sm:px-8 sm:pt-14 lg:px-10 ${
          showFloatingBarPadding ? 'pb-32' : 'pb-24'
        }`}
      >
        {catalogLoading ? (
          <div className="flex min-h-[55dvh] flex-col items-center justify-center gap-3 text-center">
            <div className="h-5 w-5 animate-pulse rounded-full bg-white/20" />
            <p className="text-xs tracking-[0.14em] text-[#F5F2EB]/55">正在展开全部小世界...</p>
          </div>
        ) : catalogError || !catalog ? (
          <div className="mx-auto max-w-xl py-20 text-center">
            <h1 className="font-editorial text-2xl font-medium text-[#F6F4EE]">暂无法读取世界目录</h1>
            <p className="mt-3 text-sm text-[#F5F2EB]/60">
              {catalogError || '请先运行 node SourceCode/pipeline/sync-site.mjs 生成目录。'}
            </p>
          </div>
        ) : (
          <>
            {/* 极克制展厅标题区 */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-7">
              <div>
                <p className="font-num-tabular text-[10.5px] uppercase tracking-[0.26em] text-[#F2EDE2]/40">
                  COMPLETE ARCHIVE
                </p>
                <h1 className="mt-2 font-editorial-title text-[28px] tracking-[0.04em] text-[#F2EDE2] sm:text-[34px]">
                  全部小世界
                </h1>
                <p className="mt-2 font-editorial font-light text-[14px] leading-relaxed tracking-[0.05em] text-[#DDD6C8]/60">
                  {catalog.site.tagline || '一些没写进架构图里的念头与心绪。'}
                </p>
              </div>

              <span className="font-num-tabular text-[11px] tracking-[0.2em] text-[#F5F2EB]/44">
                01 → {formatPadNumber(displayedEpisodes.length)}
              </span>
            </div>

            {/* 画色光谱索引：按油画主次色逛展 */}
            <GallerySpectrumBar
              episodes={displayedEpisodes}
              activeSlug={activeSpectrumSlug}
              pinnedSlug={pinnedSpectrumSlug}
              onHoverSlug={setHoveredSpectrumSlug}
              onTogglePinSlug={handleToggleSpectrumPin}
              onClearPin={() => {
                setPinnedSpectrumSlug(null);
                setHoveredSpectrumSlug(null);
              }}
            />

            {/* 多分辑扩展书签：仅 columns.json 配置 2 个及以上分辑时显示 */}
            {hasMultipleColumns && (
              <div
                role="tablist"
                aria-label="分辑筛选"
                className="mt-6 flex items-center gap-6 overflow-x-auto border-b border-white/[0.08] pb-3"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!selectedColumnId}
                  onClick={() => handleSelectColumn(null)}
                  className={`whitespace-nowrap border-b-2 pb-1.5 text-xs font-medium transition-colors ${
                    !selectedColumnId
                      ? 'border-[#F5F2EB] text-[#F5F2EB]'
                      : 'border-transparent text-[#F5F2EB]/50 hover:text-[#F5F2EB]'
                  }`}
                >
                  全部 ({orderedAllEpisodes.length})
                </button>
                {catalog.columns.map((col) => {
                  const count = orderedAllEpisodes.filter((ep) => ep.column === col.id).length;
                  const active = selectedColumnId === col.id;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleSelectColumn(col.id)}
                      className={`whitespace-nowrap border-b-2 pb-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#F5F2EB] text-[#F5F2EB]'
                          : 'border-transparent text-[#F5F2EB]/50 hover:text-[#F5F2EB]'
                      }`}
                    >
                      {col.name} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {/* 错落暗房画墙：3 列微错落，满幅水彩在深邃展墙上纯粹发光 */}
            <section aria-label="画册与曲目陈列墙" className="pt-11 sm:pt-14">
              {displayedEpisodes.length === 0 ? (
                <div className="py-20 text-center text-sm text-[#F5F2EB]/55">
                  这一辑暂时还没有已发布的篇章。
                </div>
              ) : (
                <div
                  data-testid="album-gallery-grid"
                  className="grid grid-cols-1 gap-x-10 gap-y-14 sm:grid-cols-2 lg:gap-x-12 lg:gap-y-16 xl:grid-cols-3"
                >
                  {displayedEpisodes.map((ep, idx) => {
                    const isActiveMusicTrack =
                      currentEpisode?.slug === ep.slug && trackMode === 'music';
                    const staggerClass = idx % 3 === 1 ? 'xl:mt-9' : '';
                    const spectrumMatch: 'neutral' | 'highlighted' | 'dimmed' = activeSpectrumSlug
                      ? activeSpectrumSlug === ep.slug
                        ? 'highlighted'
                        : 'dimmed'
                      : 'neutral';
                    const epPal = ep.coverPalette || DEFAULT_STUDY_PALETTE;
                    const savedNarration = savedNarrationMap[ep.slug];
                    const savedDuration = savedNarration?.duration || ep.durationSec || 0;
                    const savedRatio =
                      savedNarration && savedDuration > 0
                        ? Math.min(1, Math.max(0, savedNarration.time / savedDuration))
                        : 0;
                    return (
                      <motion.div
                        key={ep.slug}
                        data-spectrum-match={spectrumMatch}
                        initial={reduced ? false : { opacity: 0, y: 12 }}
                        animate={{
                          opacity: spectrumMatch === 'dimmed' ? 0.28 : 1,
                          y: spectrumMatch === 'highlighted' ? -6 : 0,
                        }}
                        transition={{
                          duration: reduced ? 0.01 : 0.28,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        style={
                          spectrumMatch === 'highlighted'
                            ? {
                                boxShadow: `0 0 42px -12px rgba(${epPal.primary[0]}, ${epPal.primary[1]}, ${epPal.primary[2]}, 0.42)`,
                                borderRadius: '6px',
                              }
                            : undefined
                        }
                        className={`${staggerClass} transition-shadow duration-300`}
                      >
                        <AlbumSleeveCard
                          episode={ep}
                          isPlayingMusic={isActiveMusicTrack && isPlaying}
                          isActiveMusicTrack={isActiveMusicTrack}
                          narrationProgressTime={savedNarration?.time || 0}
                          narrationProgressRatio={savedRatio}
                          priority={idx < 3}
                          tone="dark"
                          onPlaySong={handlePlaySongFromCard}
                        />
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 极轻落款页脚 */}
            <footer className="mt-24 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6 text-xs text-[#F5F2EB]/44">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-editorial text-sm font-medium text-[#F5F2EB]/88">
                  {catalog.site.title || 'Being 的世界'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{catalog.site.imprint || 'Being 声场出品'}</span>
              </div>
              <a
                href={catalog.site.mainSiteUrl || 'https://www.being.net.ai'}
                target="_blank"
                rel="noreferrer"
                data-testid="worlds-main-site-link"
                className="inline-flex items-center gap-1 transition-colors hover:text-[#F5F2EB]"
              >
                <span>
                  {(catalog.site.mainSiteUrl || 'https://www.being.net.ai')
                    .replace(/^https?:\/\//i, '')
                    .replace(/\/+$/, '')}
                </span>
                <ArrowSquareOut size={12} />
              </a>
            </footer>
          </>
        )}
      </main>

      <AlbumFloatingBar tone="dark" />

      <Suspense fallback={null}>
        {aboutOpen && (
          <AboutModal
            open={aboutOpen}
            onClose={() => setAboutOpen(false)}
            site={catalog?.site}
            palette={activeAmbientEpisode?.coverPalette}
          />
        )}
      </Suspense>
    </div>
  );
}
