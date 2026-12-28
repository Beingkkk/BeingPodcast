import { MusicNotes, Pause, Play } from '@phosphor-icons/react';
import { memo, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useSpatialTransition, type RectBox } from '../context/SpatialTransitionContext';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import {
  formatEpisodeDate,
  formatEpisodeDateTimeTooltip,
  formatEpisodeNumber,
  formatPadNumber,
  formatTime,
  resolveEpisodeCoverUrl,
} from '../lib/media';
import { useIsMobileViewport } from '../lib/perfProfile';
import { preloadSpreadReaderPage } from '../lib/routePreload';
import type { EpisodeItem } from '../types/podcast';
import { VinylSleeveArt } from './VinylSleeveArt';

interface AlbumSleeveCardProps {
  episode: EpisodeItem;
  isPlayingMusic: boolean;
  isActiveMusicTrack: boolean;
  narrationProgressTime?: number;
  narrationProgressRatio?: number;
  priority?: boolean;
  tone?: 'light' | 'dark';
  onPlaySong: (episode: EpisodeItem) => void;
}

/**
 * 极简美术馆封套卡：保留满幅画作、篇号与写作日期、篇名及同情绪原声曲试听。
 */
export const AlbumSleeveCard = memo(function AlbumSleeveCard({
  episode,
  isPlayingMusic,
  isActiveMusicTrack,
  narrationProgressTime = 0,
  narrationProgressRatio = 0,
  priority = false,
  tone = 'dark',
  onPlaySong,
}: AlbumSleeveCardProps) {
  const song = episode.themeSong;
  const hasPlayableSong = Boolean(song?.audioUrl);
  const palette = episode.coverPalette || DEFAULT_STUDY_PALETTE;
  const isMobileViewport = useIsMobileViewport();
  const coverUrl = resolveEpisodeCoverUrl(episode, isMobileViewport);
  const writtenDate = formatEpisodeDate(episode);
  const writtenDateTooltip = formatEpisodeDateTimeTooltip(episode);
  const isDark = tone === 'dark';
  const { launchArtworkFlight, getElementRect } = useSpatialTransition();
  const cardWrapRef = useRef<HTMLElement | null>(null);

  const launchToEpisode = useCallback(
    (explicitRect?: RectBox | null) => {
      void preloadSpreadReaderPage();
      if (!coverUrl) return;
      const fromRect =
        explicitRect ||
        getElementRect(cardWrapRef.current?.querySelector('a') as HTMLElement | null);
      if (!fromRect) return;
      const sourceImage =
        (cardWrapRef.current?.querySelector('img') as HTMLImageElement | null) || null;
      launchArtworkFlight({
        slug: episode.slug,
        coverUrl,
        sourceImage,
        palette,
        fromRect,
        kind: 'dive-into-painting',
      });
    },
    [coverUrl, episode.slug, palette, launchArtworkFlight, getElementRect]
  );

  const handleWarmSpreadRoute = useCallback(() => {
    void preloadSpreadReaderPage();
  }, []);

  return (
    <article
      ref={cardWrapRef}
      data-testid={`album-card-${episode.slug}`}
      onPointerEnter={handleWarmSpreadRoute}
      className="group flex flex-col"
    >
      <VinylSleeveArt
        coverUrl={coverUrl}
        alt={episode.title}
        palette={palette}
        episodeNumber={episode.episodeNumber}
        isPlayingMusic={isPlayingMusic}
        isActiveAudio={isActiveMusicTrack}
        hasSong={Boolean(song)}
        variant="card"
        tone={tone}
        priority={priority}
        songTitle={song?.title}
        coverHref={`/episode/${episode.slug}`}
        coverAriaLabel={`翻开 ${formatEpisodeNumber(episode.episodeNumber)}：${episode.title}`}
        artworkTargetKey={`worlds:${episode.slug}`}
        onCoverNavigate={launchToEpisode}
        onVinylClick={hasPlayableSong ? () => onPlaySong(episode) : undefined}
      />

      <div className="mt-5 flex flex-1 flex-col pr-1 sm:pr-4">
        <div
          className={`flex items-center justify-between gap-2 font-num-tabular text-[11px] tracking-[0.18em] ${
            isDark ? 'text-[#F5F2EB]/44' : 'text-[#9B9B96]'
          }`}
        >
          <span>{formatPadNumber(episode.episodeNumber)}</span>
          {writtenDate && (
            <time
              dateTime={episode.createdAt || episode.publishedAt}
              title={writtenDateTooltip}
              data-testid="sleeve-date"
              className="tracking-[0.14em]"
            >
              {writtenDate}
            </time>
          )}
        </div>

        <Link
          to={`/episode/${episode.slug}`}
          onClick={() => launchToEpisode()}
          className="mt-1.5 block focus:outline-none focus-visible:underline"
        >
          <h2
            className={`font-editorial-title text-[18px] leading-[1.52] tracking-[0.025em] transition-opacity group-hover:opacity-78 sm:text-[18.5px] ${
              isDark ? 'text-[#F2EDE2]' : 'text-[#141414]'
            }`}
          >
            {episode.title}
          </h2>
        </Link>

        <div className="mt-auto pt-4">
          <div
            className={`flex items-center justify-between gap-3 border-t pt-3 ${
              isDark ? 'border-white/10' : 'border-[#EFEFEC]'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <MusicNotes
                size={13}
                weight={isPlayingMusic ? 'fill' : 'regular'}
                className={
                  isActiveMusicTrack
                    ? isDark
                      ? 'shrink-0 text-[#F6F4EE]'
                      : 'shrink-0 text-[#141414]'
                    : isDark
                      ? 'shrink-0 text-[#F5F2EB]/40'
                      : 'shrink-0 text-[#9B9B96]'
                }
              />
              {song?.title ? (
                <span
                  className={`truncate font-editorial text-[14px] leading-snug ${
                    isActiveMusicTrack
                      ? isDark
                        ? 'font-medium text-[#F6F4EE]'
                        : 'font-medium text-[#141414]'
                      : isDark
                        ? 'text-[#F5F2EB]/66'
                        : 'text-[#5C5C57]'
                  }`}
                >
                  《{song.title}》
                </span>
              ) : (
                <span className={`text-xs ${isDark ? 'text-[#F5F2EB]/38' : 'text-[#9B9B96]'}`}>
                  暂无原声曲
                </span>
              )}
            </div>

            {hasPlayableSong && (
              <button
                type="button"
                onClick={() => onPlaySong(episode)}
                aria-label={
                  isPlayingMusic
                    ? `暂停原声曲《${song?.title || episode.title}》`
                    : `试听原声曲《${song?.title || episode.title}》`
                }
                title={isPlayingMusic ? '暂停试听' : '原地试听这首歌'}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all active:scale-95 ${
                  isDark
                    ? isPlayingMusic
                      ? 'border-[#F5F2EB] bg-[#F5F2EB] text-[#0E0F12]'
                      : 'border-white/18 bg-white/[0.04] text-[#F5F2EB] hover:border-[#F5F2EB] hover:bg-[#F5F2EB] hover:text-[#0E0F12]'
                    : isPlayingMusic
                      ? 'border-[#141414] bg-[#141414] text-white'
                      : 'border-[#E2E2DE] bg-white text-[#141414] hover:border-[#141414] hover:bg-[#141414] hover:text-white'
                }`}
              >
                {isPlayingMusic ? (
                  <Pause size={12} weight="fill" />
                ) : (
                  <Play size={12} weight="fill" className="translate-x-[0.5px]" />
                )}
              </button>
            )}
          </div>

          {narrationProgressRatio > 0 && (
            <div
              data-testid={`card-resume-progress-${episode.slug}`}
              className="mt-2.5 flex items-center gap-2.5"
              title={`上次朗读听至 ${formatTime(narrationProgressTime)}`}
            >
              <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/[0.09]">
                <div
                  className="h-full w-full origin-left rounded-full bg-[#D4AF6A]/85 will-change-transform"
                  style={{ transform: `scaleX(${Math.min(1, Math.max(0.03, narrationProgressRatio))})` }}
                />
              </div>
              <span className="shrink-0 font-num-tabular text-[10px] tracking-[0.08em] text-[#D4AF6A]/78">
                已听 {formatTime(narrationProgressTime)}
              </span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
});
