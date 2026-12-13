import { MusicNotes } from '@phosphor-icons/react';
import { memo, useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useSpatialTransition, type RectBox } from '../context/SpatialTransitionContext';
import type { CoverPalette } from '../lib/coverPalette';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import { CraftVinylDisc } from './CraftVinylDisc';

interface VinylSleeveArtProps {
  coverUrl?: string;
  alt: string;
  palette?: CoverPalette;
  episodeNumber?: number;
  isPlayingMusic?: boolean;
  isActiveAudio?: boolean;
  hasSong?: boolean;
  variant?: 'card' | 'spread' | 'mini';
  tone?: 'light' | 'dark';
  priority?: boolean;
  songTitle?: string;
  coverHref?: string;
  coverAriaLabel?: string;
  artworkTargetKey?: string;
  onCoverNavigate?: (fromRect: RectBox | null) => void;
  onCoverClick?: () => void;
  onCoverDoubleClick?: () => void;
  onVinylClick?: () => void;
}

function rgbStr(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

/**
 * 美术馆画册封套 + 精工暗房黑胶唱片（CraftVinylDisc）：
 * 统一用于全部小世界陈列墙、单篇对开左页与微缩唱机条。
 * 支持封面点击开灯箱赏画、封面双击快门播歌、直接点击半露黑胶落针播/停。
 */
export const VinylSleeveArt = memo(function VinylSleeveArt({
  coverUrl,
  alt,
  palette = DEFAULT_STUDY_PALETTE,
  episodeNumber = 1,
  isPlayingMusic = false,
  isActiveAudio = false,
  hasSong = true,
  variant = 'card',
  tone = 'dark',
  priority = false,
  songTitle,
  coverHref,
  coverAriaLabel,
  artworkTargetKey,
  onCoverNavigate,
  onCoverClick,
  onCoverDoubleClick,
  onVinylClick,
}: VinylSleeveArtProps) {
  const { activeTargetKey, registerArtworkTarget, getElementRect } = useSpatialTransition();
  const primary = palette.primary;
  const secondary = palette.secondary;
  const isDark = tone === 'dark';
  const coverClickTimerRef = useRef<number | null>(null);
  const coverFrameRef = useRef<HTMLElement | null>(null);

  const isLandingHere = Boolean(artworkTargetKey && activeTargetKey === artworkTargetKey);

  useEffect(() => {
    if (!artworkTargetKey) return;
    registerArtworkTarget(artworkTargetKey, coverFrameRef.current);
    return () => registerArtworkTarget(artworkTargetKey, null);
  }, [artworkTargetKey, registerArtworkTarget]);

  const setCoverFrameNode = useCallback(
    (node: HTMLElement | null) => {
      coverFrameRef.current = node;
      if (artworkTargetKey) {
        registerArtworkTarget(artworkTargetKey, node);
      }
    },
    [artworkTargetKey, registerArtworkTarget]
  );

  useEffect(() => {
    return () => {
      if (coverClickTimerRef.current) window.clearTimeout(coverClickTimerRef.current);
    };
  }, []);

  const handleCoverInteractiveClick = useCallback(() => {
    if (!onCoverClick && !onCoverDoubleClick) return;
    if (onCoverDoubleClick) {
      if (coverClickTimerRef.current) {
        window.clearTimeout(coverClickTimerRef.current);
        coverClickTimerRef.current = null;
        onCoverDoubleClick();
        return;
      }
      coverClickTimerRef.current = window.setTimeout(() => {
        coverClickTimerRef.current = null;
        onCoverClick?.();
      }, 260);
      return;
    }
    onCoverClick?.();
  }, [onCoverClick, onCoverDoubleClick]);

  if (variant === 'mini') {
    return (
      <div className="relative h-9 w-9 shrink-0">
        <div
          className={`vinyl-disc-surface relative h-full w-full overflow-hidden rounded-full p-[3px] ring-1 ring-white/25 ${
            isPlayingMusic ? 'vinyl-spinning' : ''
          }`}
        >
          <div
            className={`relative h-full w-full overflow-hidden rounded-full ${
              isDark ? 'bg-[#14161C]' : 'bg-white'
            }`}
          >
            {coverUrl ? (
              <img
                src={coverUrl}
                alt={alt}
                width={36}
                height={36}
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#6E6E6A]">
                <MusicNotes size={13} />
              </div>
            )}
            <span
              aria-hidden="true"
              className={`absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border ${
                isDark ? 'border-white/40 bg-[#0D0E12]' : 'border-[#141414]/25 bg-white'
              }`}
            />
          </div>
        </div>
      </div>
    );
  }

  const isSpread = variant === 'spread';
  const showAura = isPlayingMusic || isActiveAudio;
  const coverInteractive = Boolean(onCoverClick || onCoverDoubleClick);
  const vinylInteractive = Boolean(hasSong && onVinylClick);

  const coverContent = coverUrl ? (
    <img
      src={coverUrl}
      alt={alt}
      width={640}
      height={640}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      className="h-full w-full object-cover"
    />
  ) : (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-2 ${
        isDark ? 'bg-[#121419] text-white/30' : 'bg-[#F7F7F5] text-[#9B9B96]'
      }`}
    >
      <MusicNotes size={26} />
    </div>
  );

  const coverFrameClass = `relative z-10 block aspect-square w-full overflow-hidden rounded-[2px] border transition-[transform,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
    isDark
      ? 'border-white/16 bg-[#121419] shadow-[0_24px_52px_-20px_rgba(0,0,0,0.84)] group-hover:-translate-y-0.5 group-hover:border-white/32 group-hover:shadow-[0_30px_64px_-20px_rgba(0,0,0,0.95)]'
      : isSpread
        ? 'border-[#141414]/[0.08] bg-white shadow-[0_14px_34px_-24px_rgba(20,20,20,0.22)]'
        : 'border-[#141414]/[0.08] bg-white shadow-[0_10px_26px_-20px_rgba(20,20,20,0.2)] group-hover:-translate-y-0.5 group-hover:shadow-[0_18px_36px_-22px_rgba(20,20,20,0.26)]'
  }`;

  return (
    <div
      className={`relative select-none ${
        isSpread ? 'w-full pr-[17%]' : 'w-full pr-[18%]'
      }`}
    >
      {/* 播放态极克制封面水彩呼吸微光 */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-4 rounded-2xl blur-2xl transition-opacity duration-700 ${
          showAura
            ? 'watercolor-aura-breathing'
            : isDark
              ? 'opacity-15 group-hover:opacity-42'
              : 'opacity-0'
        }`}
        style={{
          background: `radial-gradient(62% 62% at 46% 52%, ${rgbStr(
            primary,
            isDark ? 0.36 : 0.2
          )} 0%, ${rgbStr(secondary, isDark ? 0.16 : 0.09)} 55%, transparent 100%)`,
        }}
      />

      {/* 半抽暗房精工黑胶唱片：支持直接点击落针播/停，Hover 优雅多探出 */}
      {hasSong &&
        (vinylInteractive ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onVinylClick?.();
            }}
            data-vinyl-state={isPlayingMusic ? 'spinning' : 'resting'}
            data-testid="sleeve-vinyl-trigger"
            data-no-canvas-dblclick="true"
            aria-label={
              isPlayingMusic
                ? `点击黑胶停转${songTitle ? `《${songTitle}》` : ''}`
                : `点击黑胶落针${songTitle ? `《${songTitle}》` : ''}`
            }
            title={isPlayingMusic ? '点击黑胶暂停原声曲' : '点击黑胶直接落针试听'}
            className={`absolute top-[4%] bottom-[4%] right-[1%] z-0 aspect-square cursor-pointer rounded-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/70 ${
              isPlayingMusic
                ? 'translate-x-[7%] hover:translate-x-[12%]'
                : 'translate-x-[-2%] group-hover:translate-x-[6%] hover:!translate-x-[13%]'
            }`}
          >
            <CraftVinylDisc
              palette={palette}
              episodeNumber={episodeNumber}
              isSpinning={isPlayingMusic}
            />
          </button>
        ) : (
          <div
            aria-hidden="true"
            data-vinyl-state={isPlayingMusic ? 'spinning' : 'resting'}
            className={`pointer-events-none absolute top-[4%] bottom-[4%] right-[1%] z-0 aspect-square transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isPlayingMusic
                ? 'translate-x-[6%]'
                : 'translate-x-[-2%] group-hover:translate-x-[6%]'
            }`}
          >
            <CraftVinylDisc
              palette={palette}
              episodeNumber={episodeNumber}
              isSpinning={isPlayingMusic}
            />
          </div>
        ))}

      {/* 1:1 满幅水彩真迹画框（支持跨页空间画幅拉入无缝交接） */}
      {coverHref ? (
        <Link
          ref={setCoverFrameNode}
          to={coverHref}
          onClick={() => onCoverNavigate?.(getElementRect(coverFrameRef.current))}
          aria-label={coverAriaLabel || `翻开 ${alt}`}
          className={`${coverFrameClass} focus:outline-none focus-visible:ring-2 focus-visible:ring-white/55 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0A0B0E] ${
            isLandingHere ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {coverContent}
        </Link>
      ) : coverInteractive ? (
        <button
          ref={setCoverFrameNode}
          type="button"
          onClick={handleCoverInteractiveClick}
          data-testid="sleeve-cover-trigger"
          data-no-canvas-dblclick="true"
          aria-label={coverAriaLabel || `放大鉴赏插画：${alt}`}
          title="单击放大赏画 · 双击落针试听"
          className={`${coverFrameClass} cursor-zoom-in p-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]/65 ${
            isLandingHere ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {coverContent}
        </button>
      ) : (
        <div
          ref={setCoverFrameNode}
          className={`${coverFrameClass} ${isLandingHere ? 'opacity-0' : 'opacity-100'}`}
        >
          {coverContent}
        </div>
      )}
    </div>
  );
});
