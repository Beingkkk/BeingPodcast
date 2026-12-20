import { X } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { memo } from 'react';
import { DEFAULT_STUDY_PALETTE, rgbToHex, type RgbTuple } from '../lib/coverPalette';
import { formatPadNumber } from '../lib/media';
import type { EpisodeItem } from '../types/podcast';

interface GallerySpectrumBarProps {
  episodes: EpisodeItem[];
  activeSlug: string | null;
  pinnedSlug: string | null;
  onHoverSlug: (slug: string | null) => void;
  onTogglePinSlug: (slug: string) => void;
  onClearPin: () => void;
}

function rgbStr(c: RgbTuple, a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * 封面背景色盘 `coverPalette` 为护眼压低了饱和度；在色谱条上适度提纯油画颜料色相，
 * 让每篇作品的主次色块如真实油画颜料管般一眼可辨（同时严格保留原始冷暖色相）。
 */
function boostOilSwatchRgb(rgb: RgbTuple): RgbTuple {
  const rn = rgb[0] / 255;
  const gn = rgb[1] / 255;
  const bn = rgb[2] / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return rgb;
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h /= 6;

  const nextS = Math.max(0.36, Math.min(0.84, s * 2.15));
  const nextL = Math.max(0.38, Math.min(0.64, l * 1.03));

  const hue2rgb = (p: number, q: number, tIn: number) => {
    let t = tIn;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = nextL < 0.5 ? nextL * (1 + nextS) : nextL + nextS - nextL * nextS;
  const p = 2 * nextL - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

/**
 * `/worlds` 第二页「画色光谱索引（Oil Pigment Spectrum Bar）」：
 * 以每篇厚涂油画实采的主次色构筑极简油画色谱带，让访客凭色彩氛围与当下心绪选画听歌。
 * 悬停/聚焦色块即实时提亮下方对应作品卡片并浮出篇名与歌名；点击可锁定并平滑定位。
 */
export const GallerySpectrumBar = memo(function GallerySpectrumBar({
  episodes,
  activeSlug,
  pinnedSlug,
  onHoverSlug,
  onTogglePinSlug,
  onClearPin,
}: GallerySpectrumBarProps) {
  const reduced = Boolean(useReducedMotion());
  if (episodes.length === 0) return null;

  const activeEpisode = activeSlug
    ? episodes.find((ep) => ep.slug === activeSlug) || null
    : null;

  return (
    <div
      data-testid="gallery-spectrum-bar"
      aria-label="按画色逛展光谱索引"
      className="mt-6 flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="shrink-0 font-num-tabular text-[10px] uppercase tracking-[0.22em] text-[#F5F2EB]/42">
          PIGMENT INDEX · 按画色逛展
        </span>

        {/* 油画主次色笔触块序列 */}
        <div
          role="group"
          aria-label="油画色谱色块"
          className="flex flex-wrap items-center gap-2"
        >
          {episodes.map((ep) => {
            const pal = ep.coverPalette || DEFAULT_STUDY_PALETTE;
            const vividPrimary = boostOilSwatchRgb(pal.primary);
            const vividSecondary = boostOilSwatchRgb(pal.secondary);
            const isHighlighted = activeSlug === ep.slug;
            const isPinned = pinnedSlug === ep.slug;
            const hex = rgbToHex(vividPrimary);

            return (
              <button
                key={ep.slug}
                type="button"
                aria-pressed={isPinned}
                aria-label={`按画色聚焦 ${formatPadNumber(ep.episodeNumber)} ${ep.title}（${hex}）`}
                title={`${formatPadNumber(ep.episodeNumber)} · ${ep.title}${
                  ep.themeSong?.title ? ` · 《${ep.themeSong.title}》` : ''
                }`}
                data-testid={`spectrum-swatch-${ep.slug}`}
                data-swatch-active={isHighlighted ? 'true' : 'false'}
                onMouseEnter={() => onHoverSlug(ep.slug)}
                onMouseLeave={() => onHoverSlug(null)}
                onFocus={() => onHoverSlug(ep.slug)}
                onBlur={() => onHoverSlug(null)}
                onClick={() => onTogglePinSlug(ep.slug)}
                className={`group/sw relative h-5 w-8 cursor-pointer overflow-hidden rounded-[6px] border transition-all duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A] ${
                  isHighlighted
                    ? '-translate-y-0.5 scale-[1.14] border-[#F5F2EB]/85'
                    : activeSlug
                      ? 'border-white/14 opacity-45 hover:opacity-95'
                      : 'border-white/20 opacity-92 hover:-translate-y-0.5 hover:border-white/60 hover:opacity-100'
                }`}
                style={{
                  background: `linear-gradient(128deg, ${rgbStr(vividPrimary, 0.98)} 0%, ${rgbStr(
                    vividSecondary,
                    0.94
                  )} 100%)`,
                  boxShadow: isHighlighted
                    ? `0 6px 20px -3px ${rgbStr(vividPrimary, 0.78)}`
                    : 'inset 0 1px 0 rgba(255, 250, 238, 0.28)',
                }}
              >
                {/* 极轻厚涂颜料上缘迎光微脊 */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-1 top-[2px] h-[1.5px] rounded-full bg-white/30"
                />
                {isPinned && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-1 bottom-1 h-1 w-1 rounded-full bg-[#F5F2EB]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 右侧画廊策展联动签：悬停或锁定时实时浮现对应篇目与歌名 */}
      <div className="flex min-h-[22px] min-w-0 items-center justify-between gap-2.5 sm:justify-end">
        <AnimatePresence mode="wait" initial={false}>
          {activeEpisode ? (
            <motion.div
              key={activeEpisode.slug}
              data-testid="spectrum-active-label"
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
              transition={{ duration: reduced ? 0.01 : 0.18 }}
              className="flex min-w-0 items-center gap-2 text-xs text-[#F5F2EB]/82"
            >
              <span className="shrink-0 font-num-tabular text-[10.5px] tracking-[0.14em] text-[#D4AF6A]">
                {formatPadNumber(activeEpisode.episodeNumber)}
              </span>
              <span className="truncate font-editorial">{activeEpisode.title}</span>
              {activeEpisode.themeSong?.title && (
                <span className="hidden shrink-0 font-editorial text-[11.5px] text-[#F5F2EB]/54 lg:inline">
                  · 《{activeEpisode.themeSong.title}》
                </span>
              )}
            </motion.div>
          ) : (
            <motion.span
              key="spectrum-hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.01 : 0.16 }}
              className="font-editorial text-[11.5px] text-[#F5F2EB]/56"
            >
              滑过或轻点一抹颜色，按当下心绪挑一篇
            </motion.span>
          )}
        </AnimatePresence>

        {pinnedSlug && (
          <button
            type="button"
            onClick={onClearPin}
            data-testid="spectrum-clear-btn"
            className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-white/16 bg-white/[0.04] px-2.5 text-[10.5px] text-[#F5F2EB]/72 transition-colors hover:border-white/40 hover:text-white"
          >
            <span>全部色域</span>
            <X size={10} weight="bold" />
          </button>
        )}
      </div>
    </div>
  );
});
