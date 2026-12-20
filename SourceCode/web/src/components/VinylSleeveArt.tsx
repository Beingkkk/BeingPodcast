import { MusicNotes } from '@phosphor-icons/react';
import { motion, useReducedMotion, useTransform, type MotionValue } from 'motion/react';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSpatialTransition, type RectBox } from '../context/SpatialTransitionContext';
import {
  buildFallbackEdgeColors,
  DEFAULT_STUDY_PALETTE,
  extractCoverEdgeColors,
  type CoverEdgeColors,
  type CoverPalette,
} from '../lib/coverPalette';
import { CraftVinylDisc } from './CraftVinylDisc';
import { RhythmLightStage, type RhythmLightMode } from './RhythmLightStage';

interface VinylSleeveArtProps {
  coverUrl?: string;
  alt: string;
  palette?: CoverPalette;
  episodeNumber?: number;
  isPlayingMusic?: boolean;
  isPlayingNarration?: boolean;
  isActiveAudio?: boolean;
  enableRhythmLight?: boolean;
  /** 单篇静默默读时的阅读进度（0..1），驱动左侧油画极轻台灯掠射赏光 */
  thoughtProgress?: MotionValue<number>;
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
 * 单篇静默默读时的「画室台灯掠射微光」：
 * 仅在既不播歌也不播朗读时出现，随阅读进度自左上向右下极轻漫移，
 * 零额外滚动监听与零 React 重渲染，起播音频瞬间平滑退场让位给声画舞台。
 */
const SilentReadingSheen = memo(function SilentReadingSheen({
  thoughtProgress,
  palette,
  reduced,
}: {
  thoughtProgress: MotionValue<number>;
  palette: CoverPalette;
  reduced: boolean;
}) {
  const sheenX = useTransform(thoughtProgress, [0, 0.5, 1], ['-18%', '4%', '22%']);
  const sheenY = useTransform(thoughtProgress, [0, 0.5, 1], ['-14%', '2%', '16%']);
  const warmOpacity = useTransform(thoughtProgress, [0, 0.48, 1], [0.22, 0.34, 0.28]);
  const duskOpacity = useTransform(thoughtProgress, [0, 0.55, 1], [0.02, 0.14, 0.26]);

  return (
    <div
      aria-hidden="true"
      data-testid="silent-reading-sheen"
      data-sheen-mode={reduced ? 'static' : 'scroll-linked'}
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <motion.span
        className="absolute -inset-[28%] mix-blend-soft-light will-change-transform"
        style={{
          x: reduced ? '0%' : sheenX,
          y: reduced ? '0%' : sheenY,
          opacity: reduced ? 0.24 : warmOpacity,
          background: `linear-gradient(124deg, transparent 22%, rgba(252, 240, 214, 0.62) 44%, ${rgbStr(
            palette.primary,
            0.42
          )} 58%, transparent 78%)`,
        }}
      />
      <motion.span
        className="absolute inset-0 mix-blend-screen"
        style={{
          opacity: reduced ? 0.08 : duskOpacity,
          background: `radial-gradient(68% 68% at 80% 78%, rgba(228, 192, 132, 0.26) 0%, ${rgbStr(
            palette.secondary,
            0.12
          )} 46%, transparent 76%)`,
        }}
      />
    </div>
  );
});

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
  isPlayingNarration = false,
  isActiveAudio = false,
  enableRhythmLight = false,
  thoughtProgress,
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
  const reduced = Boolean(useReducedMotion());
  const { activeTargetKey, registerArtworkTarget, getElementRect } = useSpatialTransition();
  const primary = palette.primary;
  const secondary = palette.secondary;
  const isDark = tone === 'dark';
  const coverClickTimerRef = useRef<number | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const coverFrameRef = useRef<HTMLElement | null>(null);
  const vinylNodeRef = useRef<HTMLElement | null>(null);
  const [edgeColors, setEdgeColors] = useState<CoverEdgeColors>(() =>
    buildFallbackEdgeColors(palette)
  );

  useEffect(() => {
    if (!enableRhythmLight) return;
    let cancelled = false;
    setEdgeColors(buildFallbackEdgeColors(palette));
    extractCoverEdgeColors(coverUrl, palette).then((sampled) => {
      if (!cancelled) setEdgeColors(sampled);
    });
    return () => {
      cancelled = true;
    };
  }, [enableRhythmLight, coverUrl, palette]);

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
  const rhythmActive = enableRhythmLight && (isPlayingMusic || isPlayingNarration);
  const rhythmMode: RhythmLightMode = isPlayingMusic
    ? 'music'
    : isPlayingNarration
      ? 'narration'
      : 'idle';
  const showStaticAura = !enableRhythmLight && (isPlayingMusic || isActiveAudio);
  const coverInteractive = Boolean(onCoverClick || onCoverDoubleClick);
  const vinylInteractive = Boolean(hasSong && onVinylClick);

  const coverContent = coverUrl ? (
    <div className="relative h-full w-full">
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
      {isPlayingNarration && enableRhythmLight && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundColor: 'rgba(255, 250, 240, 0.085)',
            opacity: 'var(--rhythm-voice, 0)',
          }}
        />
      )}
      {isSpread && isDark && thoughtProgress && !isPlayingMusic && !isPlayingNarration && (
        <SilentReadingSheen
          thoughtProgress={thoughtProgress}
          palette={palette}
          reduced={reduced}
        />
      )}
    </div>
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
      ref={stageWrapRef}
      data-stage-mode={rhythmMode}
      className={`relative select-none ${
        isSpread ? 'w-full pr-[18%]' : 'w-full pr-[18%]'
      }`}
    >
      {/* 实时音频声画舞台（播歌：黑胶香槟节拍洒光；朗读：画作四边真色水彩漫洇） */}
      {enableRhythmLight && (
        <RhythmLightStage
          mode={rhythmMode}
          active={rhythmActive}
          palette={palette}
          edgeColors={edgeColors}
          scope="spread"
          coverElRef={coverFrameRef}
          vinylElRef={vinylNodeRef}
          cssTargetRef={stageWrapRef}
          className="-inset-x-[42%] -inset-y-[36%]"
        />
      )}

      {/* 静默与画墙卡片的克制水彩微光 */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-4 rounded-2xl blur-2xl transition-opacity duration-700 ${
          showStaticAura
            ? 'watercolor-aura-breathing'
            : rhythmActive
              ? 'opacity-0'
              : isDark
                ? 'opacity-18 group-hover:opacity-42'
                : 'opacity-0'
        }`}
        style={{
          background: `radial-gradient(62% 62% at 46% 52%, ${rgbStr(
            primary,
            isDark ? 0.36 : 0.2
          )} 0%, ${rgbStr(secondary, isDark ? 0.16 : 0.09)} 55%, transparent 100%)`,
        }}
      />

      {/* 半抽暗房精工黑胶唱片：播歌滑出演奏并随节奏律动，朗读静默收拢将主角交还画作 */}
      {hasSong &&
        (vinylInteractive ? (
          <button
            ref={(node) => {
              vinylNodeRef.current = node;
            }}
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
                ? isSpread
                  ? 'translate-x-[13%] hover:translate-x-[18%]'
                  : 'translate-x-[7%] hover:translate-x-[12%]'
                : isPlayingNarration && isSpread
                  ? 'translate-x-[-7%] group-hover:translate-x-[1%] hover:!translate-x-[8%]'
                  : 'translate-x-[-2%] group-hover:translate-x-[6%] hover:!translate-x-[13%]'
            }`}
          >
            <CraftVinylDisc
              palette={palette}
              episodeNumber={episodeNumber}
              isSpinning={isPlayingMusic}
              reactive={enableRhythmLight}
            />
          </button>
        ) : (
          <div
            ref={(node) => {
              vinylNodeRef.current = node;
            }}
            aria-hidden="true"
            data-vinyl-state={isPlayingMusic ? 'spinning' : 'resting'}
            className={`pointer-events-none absolute top-[4%] bottom-[4%] right-[1%] z-0 aspect-square transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isPlayingMusic
                ? isSpread
                  ? 'translate-x-[12%]'
                  : 'translate-x-[6%]'
                : isPlayingNarration && isSpread
                  ? 'translate-x-[-7%]'
                  : 'translate-x-[-2%] group-hover:translate-x-[6%]'
            }`}
          >
            <CraftVinylDisc
              palette={palette}
              episodeNumber={episodeNumber}
              isSpinning={isPlayingMusic}
              reactive={enableRhythmLight}
            />
          </div>
        ))}

      {/* 单篇四角沉静暗房测绘取景角标（朗读态保持中性象牙细线，零金色发光干扰水彩漫洇） */}
      {isSpread && isDark && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-0 right-[18%] z-20"
        >
          <span className="absolute -top-2.5 -left-2.5 h-3 w-3 border-t border-l border-[#F5F2EB]/22" />
          <span className="absolute -top-2.5 -right-2.5 h-3 w-3 border-t border-r border-[#F5F2EB]/18" />
          <span className="absolute -bottom-2.5 -left-2.5 h-3 w-3 border-b border-l border-[#F5F2EB]/22" />
          <span className="absolute -bottom-2.5 -right-2.5 h-3 w-3 border-b border-r border-[#F5F2EB]/18" />
        </div>
      )}

      {/* 1:1 满幅水彩真迹画框（支持跨页空间画幅拉入无缝交接；朗读态零亮白灯带框，仅画作本体微幅显影呼吸） */}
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
