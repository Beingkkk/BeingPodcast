import { Aperture, ArrowRight, Pause, Play, VinylRecord, Waveform, X } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSpatialTransition } from '../context/SpatialTransitionContext';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import {
  formatEpisodeDate,
  formatEpisodeDateTimeTooltip,
  formatPadNumber,
  getSignatureLyricLine,
  resolveEpisodeCoverUrl,
  resolveMediaUrl,
} from '../lib/media';
import { getOrbitCoord } from '../lib/orbitMeta';
import { useIsMobileViewport } from '../lib/perfProfile';
import type { EpisodeItem } from '../types/podcast';
import { ArtworkCornerSignature } from './ArtistSignature';
import { RakingLightCanvas } from './RakingLightCanvas';

interface ArtworkLightboxProps {
  episode: EpisodeItem | null;
  totalEpisodes?: number;
  isPlayingMusic?: boolean;
  isPlayingNarration?: boolean;
  showOpenChapterLink?: boolean;
  onPlaySong?: (episode: EpisodeItem) => void;
  onPlayNarration?: (episode: EpisodeItem) => void;
  onEnterImmersion?: () => void;
  onInspectSideB?: () => void;
  onClose: () => void;
}

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * 暗房高清原画灯箱：
 * 单击满幅插画后放大赏画，保持画内无 UI 标题干扰，仅在画角以同源蘸水笔前端矢量层浅浅落笔短年份，
 * 画框外配极克制的画廊铭牌与双主角入口。
 */
export function ArtworkLightbox({
  episode,
  totalEpisodes = 6,
  isPlayingMusic = false,
  isPlayingNarration = false,
  showOpenChapterLink = true,
  onPlaySong,
  onPlayNarration,
  onEnterImmersion,
  onInspectSideB,
  onClose,
}: ArtworkLightboxProps) {
  const reduced = useReducedMotion();
  const { launchArtworkFlight, getElementRect } = useSpatialTransition();
  const lightboxArtRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isOpen = Boolean(episode);

  useEffect(() => {
    if (!isOpen) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      } else if (e.code === 'Space') {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag !== 'button' && tag !== 'a' && tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      const prev = prevFocusRef.current;
      if (prev && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  const palette = episode?.coverPalette || DEFAULT_STUDY_PALETTE;
  const isMobileViewport = useIsMobileViewport();
  const coverUrl = resolveEpisodeCoverUrl(episode, isMobileViewport);
  const coverHdUrl = episode?.coverHdUrl ? resolveMediaUrl(episode.coverHdUrl) : undefined;
  const [hdLoadedUrl, setHdLoadedUrl] = useState<string | null>(null);
  const caption = episode ? getSignatureLyricLine(episode) : '';
  const hasPlayableSong = Boolean(episode?.themeSong?.audioUrl);
  const hasPlayableNarration = Boolean(episode?.audioUrl);
  const coord = episode ? getOrbitCoord(episode.episodeNumber) : '';
  const writtenDate = formatEpisodeDate(episode);
  const writtenDateTooltip = formatEpisodeDateTimeTooltip(episode);

  useEffect(() => {
    setHdLoadedUrl(null);
  }, [coverHdUrl]);

  return (
    <AnimatePresence>
      {episode && (
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={`原画鉴赏：${episode.title}`}
          data-testid="artwork-lightbox"
          data-no-canvas-dblclick="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.28 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#06070A]/90 px-4 py-8 backdrop-blur-xl focus:outline-none sm:px-8"
        >
          {/* 柔和主题氛围晕染 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(48% 48% at 50% 44%, ${rgbStr(
                palette.primary,
                0.24
              )} 0%, ${rgbStr(palette.secondary, 0.08)} 56%, transparent 100%)`,
            }}
          />

          {/* 右上角精密圆形关闭钮 */}
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭原画灯箱"
            data-testid="artwork-lightbox-close"
            className="fixed top-5 right-5 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/18 bg-white/[0.06] text-[#F5F2EB]/80 backdrop-blur-md transition-all hover:border-[#F5F2EB]/60 hover:bg-white/[0.14] hover:text-white sm:top-7 sm:right-8"
          >
            <X size={16} weight="bold" />
          </button>

          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: reduced ? 0.01 : 0.34, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex w-full max-w-[680px] flex-col items-center"
          >
            {/* 纯粹满幅高清原画：画内零文字，画外极细四角测绘取景角标 */}
            <div className="relative w-[min(86vw,64dvh,560px)]">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-3 -left-3 h-4 w-4 border-t border-l border-[#D4AF6A]/60"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-3 -right-3 h-4 w-4 border-t border-r border-[#D4AF6A]/60"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-3 -left-3 h-4 w-4 border-b border-l border-[#D4AF6A]/60"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-3 -right-3 h-4 w-4 border-b border-r border-[#D4AF6A]/60"
              />

              <div
                ref={lightboxArtRef}
                className="group/artwork relative aspect-square w-full overflow-hidden rounded-[2px] border border-white/22 bg-[#121419] shadow-[0_40px_110px_-24px_rgba(0,0,0,0.95)]"
              >
                {coverUrl && (
                  <img
                    src={coverUrl}
                    alt={episode.title}
                    width={768}
                    height={768}
                    className="h-full w-full object-cover select-none"
                  />
                )}
                {coverHdUrl && coverHdUrl !== coverUrl && (
                  <img
                    src={coverHdUrl}
                    alt=""
                    aria-hidden="true"
                    data-testid="lightbox-hd-cover"
                    width={1024}
                    height={1024}
                    decoding="async"
                    onLoad={() => setHdLoadedUrl(coverHdUrl)}
                    className={`pointer-events-none absolute inset-0 h-full w-full object-cover select-none transition-opacity duration-300 ${
                      hdLoadedUrl === coverHdUrl ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                )}
                {coverUrl && (
                  <RakingLightCanvas
                    imageUrl={hdLoadedUrl || coverUrl}
                    containerRef={lightboxArtRef}
                    active={isOpen}
                  />
                )}
                {coverUrl && <ArtworkCornerSignature episode={episode} coverUrl={coverUrl} />}
              </div>
            </div>

            {/* 画外美术馆展签铭牌 */}
            <div className="mt-6 flex w-full max-w-[560px] flex-col items-center text-center">
              <div className="flex flex-wrap items-center justify-center gap-2 font-num-tabular text-[10.5px] tracking-[0.22em] text-[#F5F2EB]/48">
                <span className="text-[#F5F2EB]/88">
                  {formatPadNumber(episode.episodeNumber)} / {formatPadNumber(totalEpisodes)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{coord}</span>
                {writtenDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <time
                      dateTime={episode.createdAt || episode.publishedAt}
                      title={writtenDateTooltip}
                      className="tracking-[0.14em] text-[#F5F2EB]/60"
                    >
                      {writtenDate}
                    </time>
                  </>
                )}
              </div>

              <h2 className="mt-2 font-editorial text-xl font-medium tracking-[0.02em] text-[#F8F6F0] sm:text-2xl">
                {episode.title}
              </h2>

              {caption && (
                <p className="mt-2 max-w-[460px] font-editorial text-[13.5px] leading-relaxed text-[#F5F2EB]/66">
                  {caption}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {hasPlayableSong && onPlaySong && (
                  <button
                    type="button"
                    onClick={() => onPlaySong(episode)}
                    className={`inline-flex h-9 items-center gap-2 rounded-full pl-1.5 pr-4 text-xs font-medium transition-all active:scale-[0.98] ${
                      isPlayingNarration
                        ? 'border border-white/22 bg-white/[0.05] text-[#F5F2EB] hover:border-[#D4AF6A]/65 hover:bg-white/[0.11]'
                        : 'bg-[#F5F2EB] text-[#0E0F12] hover:bg-white'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full ${
                        isPlayingNarration
                          ? 'border border-white/16 bg-white/[0.06] text-[#F5F2EB]'
                          : 'bg-[#0E0F13] text-[#F5F2EB]'
                      }`}
                    >
                      {isPlayingMusic ? (
                        <Pause size={10} weight="fill" />
                      ) : (
                        <Play size={10} weight="fill" className="translate-x-[0.5px]" />
                      )}
                    </span>
                    <span>
                      {isPlayingMusic
                        ? `暂停《${episode.themeSong?.title}》`
                        : `试听《${episode.themeSong?.title}》`}
                    </span>
                  </button>
                )}

                {hasPlayableNarration && onPlayNarration && (
                  <button
                    type="button"
                    onClick={() => onPlayNarration(episode)}
                    data-testid="lightbox-play-narration-btn"
                    className={`inline-flex h-9 items-center gap-2 rounded-full pl-1.5 pr-4 text-xs font-medium transition-all active:scale-[0.98] ${
                      isPlayingNarration || !hasPlayableSong
                        ? 'bg-[#F5F2EB] text-[#0E0F12] hover:bg-white'
                        : 'border border-white/22 bg-white/[0.05] text-[#F5F2EB] hover:border-[#D4AF6A]/65 hover:bg-white/[0.11]'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full ${
                        isPlayingNarration || !hasPlayableSong
                          ? 'bg-[#0E0F13] text-[#F5F2EB]'
                          : 'border border-white/16 bg-white/[0.06] text-[#D4AF6A]'
                      }`}
                    >
                      {isPlayingNarration ? (
                        <Pause size={10} weight="fill" />
                      ) : (
                        <Waveform size={11} weight="bold" />
                      )}
                    </span>
                    <span>{isPlayingNarration ? '暂停朗读' : '听我读'}</span>
                  </button>
                )}

                {onEnterImmersion && (
                  <button
                    type="button"
                    onClick={onEnterImmersion}
                    data-testid="lightbox-enter-immersion-btn"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/18 bg-white/[0.04] px-4 text-xs font-medium text-[#F5F2EB]/82 transition-all hover:border-[#D4AF6A]/65 hover:bg-white/[0.11] hover:text-[#F5F2EB]"
                  >
                    <Aperture size={13} weight="regular" className="text-[#D4AF6A]" />
                    <span>熄灯听画</span>
                  </button>
                )}

                {Boolean(episode.themeSong) && onInspectSideB && (
                  <button
                    type="button"
                    onClick={onInspectSideB}
                    data-testid="open-vinyl-side-b-btn"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/18 bg-white/[0.04] px-4 text-xs font-medium text-[#F5F2EB]/82 transition-all hover:border-[#D4AF6A]/65 hover:bg-white/[0.11] hover:text-[#F5F2EB]"
                  >
                    <VinylRecord size={13} weight="regular" className="text-[#D4AF6A]" />
                    <span>翻看 SIDE B</span>
                  </button>
                )}

                {showOpenChapterLink && (
                  <Link
                    to={`/episode/${episode.slug}`}
                    onClick={() => {
                      const fromRect = getElementRect(lightboxArtRef.current);
                      if (fromRect && coverUrl) {
                        launchArtworkFlight({
                          slug: episode.slug,
                          coverUrl,
                          palette,
                          fromRect,
                          kind: 'dive-into-painting',
                        });
                      }
                      onClose();
                    }}
                    className="inline-flex h-9 items-center gap-2 rounded-full border border-white/22 bg-white/[0.05] pl-4 pr-1.5 text-xs font-medium text-[#F5F2EB] transition-all hover:border-[#D4AF6A]/65 hover:bg-white/[0.11]"
                  >
                    <span>翻开这一篇</span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/16 bg-white/[0.05]">
                      <ArrowRight size={11} weight="bold" />
                    </span>
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
