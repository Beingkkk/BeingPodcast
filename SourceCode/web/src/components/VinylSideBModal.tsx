import { ArrowsClockwise, Check, Pause, Play, VinylRecord, X } from '@phosphor-icons/react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import type React from 'react';
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { BEING_SIGNATURE_STROKES, BEING_SIGNATURE_VIEWBOX } from '../lib/artistSignaturePaths';
import { copyTextToClipboard } from '../lib/clipboard';
import {
  buildFallbackPigmentSwatches,
  DEFAULT_STUDY_PALETTE,
  extractCoverPigmentSwatches,
  type CoverPalette,
  type PigmentSwatch,
} from '../lib/coverPalette';
import {
  formatEpisodeDate,
  formatPadNumber,
  formatTime,
  getSignatureLyricLine,
  resolveMediaUrl,
} from '../lib/media';
import { getOrbitCoord } from '../lib/orbitMeta';
import type { EpisodeItem } from '../types/podcast';
import { CraftVinylDisc } from './CraftVinylDisc';

interface VinylSideBModalProps {
  episode: EpisodeItem | null;
  isPlayingMusic?: boolean;
  onPlaySong?: (episode: EpisodeItem) => void;
  onClose: () => void;
}

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

function extractTempoBadge(tempoLabel?: string, styleTags?: string): string {
  const precomputed = tempoLabel?.trim();
  if (precomputed) return precomputed;
  if (!styleTags) return '33⅓ RPM';
  const bpm = styleTags.match(/(\d{2,3})\s*BPM/i);
  if (bpm) return `${bpm[1]} BPM`;
  if (/rubato/i.test(styleTags)) return 'RUBATO';
  return '33⅓ RPM';
}

function formatPressingTimestamp(episode: EpisodeItem): string {
  const created = String(episode.createdAt || '').trim();
  const dtMatch = created.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2})/);
  if (dtMatch) {
    return `${dtMatch[1]}.${dtMatch[2]}.${dtMatch[3]} · ${dtMatch[4]}`;
  }
  return formatEpisodeDate(episode) || 'ARCHIVE';
}

function extractPressingYear(episode: EpisodeItem): string {
  const raw = String(episode.createdAt || episode.publishedAt || '').trim();
  const m = raw.match(/^(\d{4})/);
  return m ? m[1] : '2026';
}

interface EtchedSideBDiscProps {
  episode: EpisodeItem;
  palette: CoverPalette;
  swatches: PigmentSwatch[];
  activeSwatchIdx: number | null;
  copiedHex: string | null;
  onHoverSwatch: (idx: number | null) => void;
  onCopySwatch: (hex: string) => void;
}

/**
 * 收藏级激光蚀刻黑曜石黑胶 B 面：
 * 围绕中央金属拉丝主轴孔采用上下分庭与左右对称中轴排布，零元素遮挡主轴孔，
 * 搭配上下对称弧形压片铭文、精确落稿时间戳、双轨时长、乐曲节奏刻度、
 * 当篇代表歌词、5 枚实采油画颜料微珠及 Being 矢量压印签名。
 */
const EtchedSideBDisc = memo(function EtchedSideBDisc({
  episode,
  palette,
  swatches,
  activeSwatchIdx,
  copiedHex,
  onHoverSwatch,
  onCopySwatch,
}: EtchedSideBDiscProps) {
  const uid = useId().replace(/:/g, '');
  const p = palette.primary;
  const s = palette.secondary;
  const epNum = formatPadNumber(episode.episodeNumber);
  const year = extractPressingYear(episode);
  const timestamp = formatPressingTimestamp(episode);
  const tempo = extractTempoBadge(episode.themeSong?.tempoLabel, episode.themeSong?.styleTags);
  const coord = getOrbitCoord(episode.episodeNumber);
  const signatureLine = getSignatureLyricLine(episode);
  const songTitle = episode.themeSong?.title;
  const songDuration = episode.themeSong?.durationSec || 0;

  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-full select-none"
      style={{
        boxShadow: `0 0 0 1px rgba(245, 236, 214, 0.32), 0 0 38px -10px ${rgbStr(
          p,
          0.42
        )}, 0 28px 72px -18px rgba(0, 0, 0, 0.96)`,
      }}
    >
      {/* 底层：深雾面黑曜石漆盘 + 微音槽静音带 + 上下弧形激光压片铭文 + 中央金属拉丝主轴孔 */}
      <svg
        viewBox="0 0 400 400"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`sb-base-${uid}`} cx="42%" cy="34%" r="68%">
            <stop offset="0%" stopColor="#1E2027" />
            <stop offset="46%" stopColor="#13141A" />
            <stop offset="86%" stopColor="#0D0E12" />
            <stop offset="100%" stopColor="#1D1E25" />
          </radialGradient>

          <linearGradient id={`sb-rim-${uid}`} x1="14%" y1="8%" x2="86%" y2="92%">
            <stop offset="0%" stopColor="rgba(248, 236, 206, 0.78)" />
            <stop offset="30%" stopColor={`rgba(${p[0]}, ${p[1]}, ${p[2]}, 0.56)`} />
            <stop offset="66%" stopColor="rgba(255, 255, 255, 0.14)" />
            <stop offset="100%" stopColor="rgba(212, 175, 106, 0.68)" />
          </linearGradient>

          <linearGradient id={`sb-spindle-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5EFE2" />
            <stop offset="50%" stopColor="#A99F8C" />
            <stop offset="100%" stopColor="#E8DFCD" />
          </linearGradient>

          {/* 顶部外缘顺时针弧（200° → 340°），文字正向居中 */}
          <path id={`sb-top-arc-${uid}`} d="M 29.92 138.09 A 181 181 0 0 1 370.08 138.09" fill="none" />

          {/* 底部外缘逆时针弧（160° → 20°），文字从左到右正向立读 */}
          <path id={`sb-bot-arc-${uid}`} d="M 29.92 261.91 A 181 181 0 0 0 370.08 261.91" fill="none" />
        </defs>

        {/* 黑曜石雾面盘体 */}
        <circle cx="200" cy="200" r="198" fill={`url(#sb-base-${uid})`} />

        {/* 外缘香槟金倒角与极细静音防滑槽 */}
        <circle cx="200" cy="200" r="197.5" fill="none" stroke={`url(#sb-rim-${uid})`} strokeWidth="2.2" />
        <circle cx="200" cy="200" r="193.5" fill="none" stroke="rgba(255, 255, 255, 0.16)" strokeWidth="0.65" />
        <circle cx="200" cy="200" r="190" fill="none" stroke="rgba(245, 236, 214, 0.09)" strokeWidth="0.55" />

        {/* 蚀刻内框双金丝环与极微四向刻度点 */}
        <circle cx="200" cy="200" r="168.5" fill="none" stroke="rgba(212, 175, 106, 0.34)" strokeWidth="0.85" />
        <circle
          cx="200"
          cy="200"
          r="164"
          fill="none"
          stroke="rgba(245, 240, 228, 0.14)"
          strokeWidth="0.55"
          strokeDasharray="1.8 4.2"
        />

        {/* 左右赤道定位微刻线（衔接主轴孔左右双轨数据） */}
        <line x1="36" y1="200" x2="45" y2="200" stroke="rgba(212, 175, 106, 0.48)" strokeWidth="0.8" />
        <line x1="355" y1="200" x2="364" y2="200" stroke="rgba(212, 175, 106, 0.48)" strokeWidth="0.8" />

        {/* 极淡背景微音槽暗示（保留黑胶身份，绝不抢蚀刻文字对比度） */}
        <g fill="none" opacity="0.55">
          {[152, 138, 124, 92, 74].map((r) => (
            <circle key={r} cx="200" cy="200" r={r} stroke="rgba(255, 255, 255, 0.032)" strokeWidth="0.6" />
          ))}
        </g>

        {/* 顶部弧形激光压片铭文 */}
        <text
          fill="rgba(222, 192, 132, 0.84)"
          fontSize="7.4"
          letterSpacing="3.4"
          fontFamily="system-ui, -apple-system, sans-serif"
          dominantBaseline="central"
        >
          <textPath href={`#sb-top-arc-${uid}`} startOffset="50%" textAnchor="middle">
            {`SIDE B · ARCHIVE PRESSING · NO.${epNum}`}
          </textPath>
        </text>

        {/* 底部弧形激光压片铭文 */}
        <text
          fill="rgba(235, 226, 208, 0.56)"
          fontSize="6.9"
          letterSpacing="3.1"
          fontFamily="system-ui, -apple-system, sans-serif"
          dominantBaseline="central"
        >
          <textPath href={`#sb-bot-arc-${uid}`} startOffset="50%" textAnchor="middle">
            {`PRESSED IN BEING'S SMALL WORLD · ${year}`}
          </textPath>
        </text>

        {/* 中心 dead-wax 静音环与精密金属拉丝主轴孔 */}
        <circle
          cx="200"
          cy="200"
          r="30"
          fill="none"
          stroke={`rgba(${p[0]}, ${p[1]}, ${p[2]}, 0.34)`}
          strokeWidth="0.75"
        />
        <circle
          cx="200"
          cy="200"
          r="23.5"
          fill="rgba(11, 12, 16, 0.72)"
          stroke="rgba(212, 175, 106, 0.42)"
          strokeWidth="0.75"
          strokeDasharray="1.5 2.5"
        />
        <circle
          cx="200"
          cy="200"
          r="11.5"
          fill="#07080B"
          stroke={`url(#sb-spindle-${uid})`}
          strokeWidth="2.2"
        />
        <circle cx="200" cy="200" r="6.5" fill="#050608" />
      </svg>

      {/* 美术馆微斜丝绒顶光（极克制，保留黑胶实体反光呼吸） */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background: `conic-gradient(
            from 28deg,
            rgba(255, 248, 232, 0.09) 0deg,
            rgba(${p[0]}, ${p[1]}, ${p[2]}, 0.08) 22deg,
            transparent 58deg,
            transparent 164deg,
            rgba(248, 236, 206, 0.075) 196deg,
            rgba(${s[0]}, ${s[1]}, ${s[2]}, 0.065) 220deg,
            transparent 254deg,
            transparent 338deg,
            rgba(255, 248, 232, 0.09) 360deg
          )`,
        }}
      />

      {/* 内层容器查询排版面（严格避开中央主轴孔，按盘径比例自适应桌面至 320px 移动端） */}
      <div
        className="relative h-full w-full"
        style={{ containerType: 'inline-size' }}
      >
        {/* 上半盘：压片编号 / 精确落稿时间 + 蚀刻原声歌名与篇名 */}
        <div className="pointer-events-none absolute inset-x-0 top-[14.5%] bottom-[58%] flex flex-col items-center justify-center px-[16%] text-center">
          <p className="font-num-tabular text-[2.15cqw] uppercase tracking-[0.16em] text-[#D4AF6A]/82">
            {`BSW-${epNum} · ${timestamp}`}
          </p>

          <h2 className="mt-[1.6cqw] max-w-full truncate font-editorial-title text-[4.55cqw] leading-[1.28] tracking-[0.04em] text-[#F4EFE3]">
            {songTitle ? `《${songTitle}》` : episode.title}
          </h2>

          {songTitle && (
            <p className="mt-[1cqw] max-w-[92%] line-clamp-1 font-editorial text-[2.45cqw] leading-[1.45] tracking-[0.03em] text-[#E6DFD2]/64">
              {episode.title}
            </p>
          )}

          <div className="mt-[2.1cqw] flex items-center gap-[1.8cqw]">
            <span className="h-[1px] w-[7cqw] bg-gradient-to-r from-transparent to-[#D4AF6A]/48" />
            <span className="h-[1.1cqw] w-[1.1cqw] rotate-45 border border-[#D4AF6A]/65" />
            <span className="h-[1px] w-[7cqw] bg-gradient-to-l from-transparent to-[#D4AF6A]/48" />
          </div>
        </div>

        {/* 中轴左翼：VOICE 朗读时长与章节 */}
        <div className="pointer-events-none absolute top-1/2 left-[12.5%] flex w-[26.5%] -translate-y-1/2 flex-col items-end pr-[1.5cqw] text-right">
          <span className="font-num-tabular text-[1.85cqw] uppercase tracking-[0.2em] text-[#D4AF6A]/68">
            VOICE
          </span>
          <span className="mt-[0.5cqw] font-num-tabular text-[3cqw] font-medium tracking-[0.08em] text-[#F2EDE2]/88">
            {formatTime(episode.durationSec)}
          </span>
          <span className="mt-[0.4cqw] font-num-tabular text-[1.85cqw] tracking-[0.08em] text-[#E5DEC9]/46">
            {episode.chapterCount > 0 ? `朗读 · ${episode.chapterCount} 节` : '朗读原声'}
          </span>
        </div>

        {/* 中轴右翼：TRACK 原声时长与 BPM 节奏 */}
        <div className="pointer-events-none absolute top-1/2 right-[12.5%] flex w-[26.5%] -translate-y-1/2 flex-col items-start pl-[1.5cqw] text-left">
          <span className="font-num-tabular text-[1.85cqw] uppercase tracking-[0.2em] text-[#D4AF6A]/68">
            {songDuration > 0 ? 'TRACK' : 'ORBIT'}
          </span>
          <span className="mt-[0.5cqw] font-num-tabular text-[3cqw] font-medium tracking-[0.08em] text-[#F2EDE2]/88">
            {songDuration > 0 ? formatTime(songDuration) : `NO.${epNum}`}
          </span>
          <span className="mt-[0.4cqw] font-num-tabular text-[1.85cqw] tracking-[0.1em] text-[#E5DEC9]/46">
            {songDuration > 0 ? tempo : coord}
          </span>
        </div>

        {/* 下半盘：代表诗句 + 5 枚实采油画颜料微珠 + 手写矢量 Being 压印 */}
        <div className="absolute inset-x-0 top-[58.5%] bottom-[13.5%] flex flex-col items-center justify-center px-[17%] text-center">
          {signatureLine && (
            <p
              data-testid="vinyl-side-b-epigraph"
              className="pointer-events-none line-clamp-2 max-w-full font-editorial text-[2.55cqw] leading-[1.6] tracking-[0.04em] text-[#EBE4D5]/80"
            >
              「{signatureLine}」
            </p>
          )}

          {/* 5 枚当集油画实采颜料微珠（独立拦截点击用于复制 HEX，不误翻黑胶） */}
          <div
            role="group"
            aria-label="当集封面五色油画颜料样本"
            className="relative z-10 mt-[2.6cqw] flex items-center justify-center gap-[2.2cqw]"
          >
            {swatches.map((sw, idx) => {
              const isActive = activeSwatchIdx === idx;
              const isCopied = copiedHex === sw.hex;
              return (
                <button
                  key={`${sw.hex}-${idx}`}
                  type="button"
                  data-testid={`vinyl-side-b-swatch-${idx}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopySwatch(sw.hex);
                  }}
                  onMouseEnter={() => onHoverSwatch(idx)}
                  onMouseLeave={() => onHoverSwatch(null)}
                  onFocus={() => onHoverSwatch(idx)}
                  onBlur={() => onHoverSwatch(null)}
                  aria-label={`${sw.role} ${sw.hex}，点击复制色值`}
                  title={`${sw.role} · ${sw.hex}（点击复制）`}
                  className="group/pearl relative flex h-[4.8cqw] w-[4.8cqw] cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]"
                >
                  <span
                    className={`relative block h-[3.2cqw] w-[3.2cqw] rounded-full border transition-transform duration-200 ${
                      isActive || isCopied
                        ? 'scale-125 border-[#F5E6C4]'
                        : 'border-white/35 group-hover/pearl:scale-120'
                    }`}
                    style={{
                      backgroundColor: sw.hex,
                      boxShadow:
                        isActive || isCopied
                          ? `0 0 12px ${rgbStr(sw.rgb, 0.85)}, inset 0 1px 1px rgba(255,255,255,0.45)`
                          : `0 2px 6px rgba(0,0,0,0.65), inset 0 1px 1px rgba(255,255,255,0.35)`,
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* 压印矢量 Being 手写落款 */}
          <svg
            viewBox={`0 0 ${BEING_SIGNATURE_VIEWBOX.width} ${BEING_SIGNATURE_VIEWBOX.height}`}
            aria-hidden="true"
            className="pointer-events-none mt-[2.1cqw] h-[5.2cqw] w-auto overflow-visible opacity-72"
            style={{ filter: 'drop-shadow(0 0 6px rgba(212, 175, 106, 0.25))' }}
          >
            {BEING_SIGNATURE_STROKES.map((stroke, idx) => (
              <path
                key={idx}
                d={stroke.d}
                fill="none"
                stroke="#DFC186"
                strokeWidth={2.5 * (stroke.weightScale ?? 1)}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
});

/**
 * 黑胶唱片「翻面看 SIDE B」暗房收藏压片档案弹层：
 * 保持首页与单篇主舞台零常驻噪声；按需懒加载唤起，呈现真实 3D 双面黑胶立体翻面动效，
 * 正面为同源 CraftVinylDisc（播歌态继续保持物理旋转），背面为激光蚀刻黑曜石压片档案，
 * 全程绝不打断正在播放的音频。
 */
export const VinylSideBModal = memo(function VinylSideBModal({
  episode,
  isPlayingMusic = false,
  onPlaySong,
  onClose,
}: VinylSideBModalProps) {
  const reduced = Boolean(useReducedMotion());
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isOpen = Boolean(episode);
  const [face, setFace] = useState<'A' | 'B'>('B');
  const [swatches, setSwatches] = useState<PigmentSwatch[]>([]);
  const [activeSwatchIdx, setActiveSwatchIdx] = useState<number | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const palette = episode?.coverPalette || DEFAULT_STUDY_PALETTE;
  const coverUrl = episode?.coverUrl ? resolveMediaUrl(episode.coverUrl) : undefined;
  const hasPlayableSong = Boolean(episode?.themeSong?.audioUrl);
  const songTitle = episode?.themeSong?.title;

  // 每次打开或切换篇章时重置为 SIDE B（不因 palette 引用更新误翻回 B 面）
  useEffect(() => {
    if (!isOpen || !episode?.slug) return;
    setFace('B');
    setActiveSwatchIdx(null);
    setCopiedHex(null);
  }, [isOpen, episode?.slug]);

  // 惰性采样当集封面 5 色油画颜料样本
  useEffect(() => {
    if (!isOpen || !episode) return;
    let cancelled = false;
    setSwatches(buildFallbackPigmentSwatches(palette));
    void extractCoverPigmentSwatches(coverUrl, palette).then((sampled) => {
      if (!cancelled) setSwatches(sampled);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, episode, coverUrl, palette]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      } else if (e.key === 'f' || e.key === 'F') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          setFace((prev) => (prev === 'B' ? 'A' : 'B'));
        }
      } else if (e.code === 'Space') {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag !== 'button' && tag !== 'a' && tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      const prev = prevFocusRef.current;
      if (prev && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  // 桌面端手握黑胶微幅 3D 倾角（与翻面 rotateY 独立分层）
  const tiltPointerX = useMotionValue(0);
  const tiltPointerY = useMotionValue(0);
  const smoothTiltX = useSpring(tiltPointerX, { stiffness: 150, damping: 22, mass: 0.55 });
  const smoothTiltY = useSpring(tiltPointerY, { stiffness: 150, damping: 22, mass: 0.55 });
  const stageRotateY = useTransform(smoothTiltX, [-0.5, 0.5], [-6.5, 6.5]);
  const stageRotateX = useTransform(smoothTiltY, [-0.5, 0.5], [6.5, -6.5]);

  const handleStageMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (reduced || e.pointerType === 'touch') return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      tiltPointerX.set((e.clientX - rect.left) / rect.width - 0.5);
      tiltPointerY.set((e.clientY - rect.top) / rect.height - 0.5);
    },
    [reduced, tiltPointerX, tiltPointerY]
  );

  const handleStageLeave = useCallback(() => {
    tiltPointerX.set(0);
    tiltPointerY.set(0);
  }, [tiltPointerX, tiltPointerY]);

  const handleFlipToggle = useCallback(() => {
    setFace((prev) => (prev === 'B' ? 'A' : 'B'));
  }, []);

  const handleCopySwatch = useCallback((hex: string) => {
    void copyTextToClipboard(hex).then((ok) => {
      if (!ok) return;
      setCopiedHex(hex);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedHex((prev) => (prev === hex ? null : prev));
      }, 1800);
    });
  }, []);

  const hoveredSwatch = activeSwatchIdx !== null ? swatches[activeSwatchIdx] : null;
  const microReadout = useMemo(() => {
    if (copiedHex) return `已复制颜料色值 ${copiedHex}`;
    if (hoveredSwatch) return `${hoveredSwatch.role} · ${hoveredSwatch.hex} · 点击复制`;
    return face === 'B'
      ? '点击黑胶可随时翻面 · 轻点颜料微珠复制色值'
      : 'SIDE A · 正在查看压片正面，点击翻回 SIDE B';
  }, [copiedHex, hoveredSwatch, face]);

  return (
    <AnimatePresence>
      {episode && (
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={`黑胶压片档案：${songTitle || episode.title}`}
          data-testid="vinyl-side-b-modal"
          data-vinyl-face={face}
          data-no-canvas-dblclick="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.26 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#06070A]/92 px-4 py-8 backdrop-blur-xl focus:outline-none sm:px-8"
        >
          {/* 暗房克制单集色温氛围晕染 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(46% 46% at 50% 45%, ${rgbStr(
                palette.primary,
                0.22
              )} 0%, ${rgbStr(palette.secondary, 0.08)} 55%, transparent 100%)`,
            }}
          />

          {/* 右上角统一圆形关闭钮 */}
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭黑胶压片档案"
            data-testid="vinyl-side-b-close"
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
            className="relative z-10 flex w-full max-w-[540px] flex-col items-center"
          >
            {/* 顶部极轻暗房唱片面徽标 */}
            <div className="mb-4 flex items-center gap-2 font-num-tabular text-[10px] uppercase tracking-[0.24em] text-[#F5F2EB]/48">
              <VinylRecord size={12} weight="regular" className="text-[#D4AF6A]" />
              <span className="text-[#D4AF6A]/90">{face === 'B' ? 'SIDE B' : 'SIDE A'}</span>
              <span aria-hidden="true">·</span>
              <span>ARCHIVE VINYL · NO.{formatPadNumber(episode.episodeNumber)}</span>
            </div>

            {/* 3D 双面黑胶翻面舞台 */}
            <div
              onPointerMove={handleStageMove}
              onPointerLeave={handleStageLeave}
              onClick={handleFlipToggle}
              data-testid="vinyl-side-b-disc-stage"
              title={face === 'B' ? '点击翻回 SIDE A' : '点击翻至 SIDE B'}
              className="relative aspect-square w-[min(86vw,56dvh,430px)] cursor-pointer"
              style={reduced ? undefined : { perspective: '1400px' }}
            >
              {reduced ? (
                <div className="relative h-full w-full">
                  {face === 'A' ? (
                    <div data-testid="vinyl-face-a" className="h-full w-full">
                      <CraftVinylDisc
                        palette={palette}
                        episodeNumber={episode.episodeNumber}
                        isSpinning={isPlayingMusic}
                        hoverRotate={false}
                      />
                    </div>
                  ) : (
                    <div data-testid="vinyl-face-b" className="h-full w-full">
                      <EtchedSideBDisc
                        episode={episode}
                        palette={palette}
                        swatches={swatches}
                        activeSwatchIdx={activeSwatchIdx}
                        copiedHex={copiedHex}
                        onHoverSwatch={setActiveSwatchIdx}
                        onCopySwatch={handleCopySwatch}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <motion.div
                  style={{
                    rotateX: stageRotateX,
                    rotateY: stageRotateY,
                    transformStyle: 'preserve-3d',
                  }}
                  className="relative h-full w-full"
                >
                  <motion.div
                    initial={{ rotateY: 0, scale: 0.94 }}
                    animate={{
                      rotateY: face === 'B' ? 180 : 0,
                      scale: 1,
                    }}
                    transition={{
                      rotateY: { type: 'spring', stiffness: 105, damping: 18, mass: 1.05 },
                      scale: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
                    }}
                    style={{ transformStyle: 'preserve-3d' }}
                    className="relative h-full w-full will-change-transform"
                  >
                    {/* 正面：SIDE A（复用 CraftVinylDisc，播歌态持续惯性旋转） */}
                    <div
                      data-testid="vinyl-face-a"
                      aria-hidden={face !== 'A'}
                      style={{
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        isolation: 'isolate',
                      }}
                      className={`absolute inset-0 h-full w-full ${
                        face === 'A' ? 'pointer-events-auto' : 'pointer-events-none'
                      }`}
                    >
                      <CraftVinylDisc
                        palette={palette}
                        episodeNumber={episode.episodeNumber}
                        isSpinning={isPlayingMusic}
                        hoverRotate={false}
                      />
                    </div>

                    {/* 背面：SIDE B（激光蚀刻黑曜石收藏压片档案） */}
                    <div
                      data-testid="vinyl-face-b"
                      aria-hidden={face !== 'B'}
                      style={{
                        transform: 'rotateY(180deg)',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        isolation: 'isolate',
                      }}
                      className={`absolute inset-0 h-full w-full ${
                        face === 'B' ? 'pointer-events-auto' : 'pointer-events-none'
                      }`}
                    >
                      <EtchedSideBDisc
                        episode={episode}
                        palette={palette}
                        swatches={swatches}
                        activeSwatchIdx={activeSwatchIdx}
                        copiedHex={copiedHex}
                        onHoverSwatch={setActiveSwatchIdx}
                        onCopySwatch={handleCopySwatch}
                      />
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </div>

            {/* 极轻互动状态读数（颜料色值 / 复制回执 / 翻面轻提示） */}
            <p
              aria-live="polite"
              data-testid="vinyl-side-b-readout"
              className="mt-5 flex min-h-[20px] items-center justify-center gap-1.5 text-center font-num-tabular text-[11px] tracking-[0.12em] text-[#E6DFD2]/62"
            >
              {copiedHex && <Check size={12} weight="bold" className="text-[#D4AF6A]" />}
              {hoveredSwatch && !copiedHex && (
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full border border-white/30"
                  style={{ backgroundColor: hoveredSwatch.hex }}
                />
              )}
              <span>{microReadout}</span>
            </p>

            {/* 底部克制双行动微胶囊：翻面切换 + 原声试听不断流 */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleFlipToggle}
                data-testid="vinyl-flip-toggle-btn"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#D4AF6A]/48 bg-[#D4AF6A]/[0.09] px-4 text-xs font-medium text-[#F5E6C4] transition-all hover:border-[#F0D69A] hover:bg-[#D4AF6A]/[0.18] active:scale-[0.98]"
              >
                <ArrowsClockwise size={13} weight="bold" />
                <span>{face === 'B' ? '翻回 SIDE A' : '翻至 SIDE B'}</span>
              </button>

              {hasPlayableSong && onPlaySong && (
                <button
                  type="button"
                  onClick={() => onPlaySong(episode)}
                  data-testid="vinyl-side-b-play-btn"
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-[#F5F2EB] pl-1.5 pr-4 text-xs font-medium text-[#0E0F12] transition-all hover:bg-white active:scale-[0.98]"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0E0F13] text-[#F5F2EB]">
                    {isPlayingMusic ? (
                      <Pause size={10} weight="fill" />
                    ) : (
                      <Play size={10} weight="fill" className="translate-x-[0.5px]" />
                    )}
                  </span>
                  <span>
                    {isPlayingMusic ? `暂停《${songTitle}》` : `试听《${songTitle}》`}
                  </span>
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
