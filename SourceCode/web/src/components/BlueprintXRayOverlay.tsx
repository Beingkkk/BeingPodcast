import { X } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext';
import { useCatalog } from '../hooks/useCatalog';
import {
  buildFallbackPigmentSwatches,
  DEFAULT_STUDY_PALETTE,
  extractCoverPigmentSwatches,
  type PigmentSwatch,
} from '../lib/coverPalette';
import { formatPadNumber, resolveMediaUrl, sortEpisodesChronological } from '../lib/media';

interface BlueprintXRayOverlayProps {
  open: boolean;
  onClose: () => void;
}

interface MeasuredBlock {
  id: string;
  label: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface AudioMeters {
  bass: number;
  mid: number;
  high: number;
  voice: number;
  peakHz: number;
  isRealSignal: boolean;
}

const INSPECT_TARGETS: { selector: string; id: string; label: string }[] = [
  { selector: '[data-testid="cinema-stage"]', id: 'cinema-stage', label: 'STAGE_FRAME' },
  { selector: '[data-testid="aperture-dial-rail"]', id: 'dial-rail', label: 'LEICA_DIAL_RAIL' },
  { selector: '[data-testid="spread-left-page"]', id: 'spread-left', label: 'SPREAD_L · 42%' },
  { selector: '[data-testid="spread-right-page"]', id: 'spread-right', label: 'SPREAD_R · 58%' },
  { selector: '[data-testid="album-gallery-grid"]', id: 'gallery-grid', label: 'GALLERY_WALL' },
];

const IDLE_METERS: AudioMeters = {
  bass: 0,
  mid: 0,
  high: 0,
  voice: 0,
  peakHz: 0,
  isRealSignal: false,
};

/**
 * 专属灵魂彩蛋「架构底稿透视（Blueprint X-Ray）」：
 * - 呼应「左手搭严肃结构，右手留一点颜色」与副语「一些没写进架构图里的念头与心绪」；
 * - 敲击暗号 `arch` 或三击首页顶栏 `BEING'S SMALL WORLD` 开关；
 * - 呈现针管笔工程蓝图网格、真实页面结构框注、当集封面 5 色颜料 RGB/HEX 配方、实时声频读数
 *   以及右下角建筑图纸落款「架构图在外面，这里是留白」。
 */
export const BlueprintXRayOverlay = memo(function BlueprintXRayOverlay({
  open,
  onClose,
}: BlueprintXRayOverlayProps) {
  const reduced = Boolean(useReducedMotion());
  const location = useLocation();
  const { catalog } = useCatalog();
  const { currentEpisode, trackMode, isPlaying, sampleAudioRhythm } = usePlayer();

  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
    dpr: typeof window !== 'undefined' ? Math.round((window.devicePixelRatio || 1) * 10) / 10 : 1,
  }));
  const [blocks, setBlocks] = useState<MeasuredBlock[]>([]);
  const [swatches, setSwatches] = useState<PigmentSwatch[]>(() =>
    buildFallbackPigmentSwatches(DEFAULT_STUDY_PALETTE)
  );
  const [meters, setMeters] = useState<AudioMeters>(IDLE_METERS);
  const sampleRef = useRef(sampleAudioRhythm);
  sampleRef.current = sampleAudioRhythm;

  const orderedEpisodes = useMemo(
    () => (catalog ? sortEpisodesChronological(catalog.episodes) : []),
    [catalog]
  );

  // 定位当前正在观看或播放的核心篇章（优先路由单篇 → 首页当前聚焦篇 → 正在播 → 最新一篇）
  const activeEpisode = useMemo(() => {
    const match = location.pathname.match(/^\/episode\/([^/]+)/);
    if (match) {
      const found = orderedEpisodes.find((ep) => ep.slug === match[1]);
      if (found) return found;
    }
    if (open && typeof document !== 'undefined') {
      const focusedSlug = document
        .querySelector('[data-testid="cinema-entrance"]')
        ?.getAttribute('data-focused-slug');
      if (focusedSlug) {
        const focused = orderedEpisodes.find((ep) => ep.slug === focusedSlug);
        if (focused) return focused;
      }
    }
    if (currentEpisode) return currentEpisode;
    return orderedEpisodes[orderedEpisodes.length - 1] || null;
  }, [open, location.pathname, orderedEpisodes, currentEpisode]);

  const activeCoverUrl = activeEpisode?.coverUrl ? resolveMediaUrl(activeEpisode.coverUrl) : undefined;
  const activePalette = activeEpisode?.coverPalette || DEFAULT_STUDY_PALETTE;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setSwatches(buildFallbackPigmentSwatches(activePalette));
    void extractCoverPigmentSwatches(activeCoverUrl, activePalette).then((next) => {
      if (!cancelled) setSwatches(next);
    });
    return () => {
      cancelled = true;
    };
  }, [open, activeCoverUrl, activePalette]);

  useEffect(() => {
    if (!open) return;
    const measure = () => {
      setViewport({
        w: window.innerWidth,
        h: window.innerHeight,
        dpr: Math.round((window.devicePixelRatio || 1) * 10) / 10,
      });
      const next: MeasuredBlock[] = [];
      for (const t of INSPECT_TARGETS) {
        const el = document.querySelector(t.selector) as HTMLElement | null;
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 12 || r.height < 12) continue;
        if (r.bottom < 0 || r.top > window.innerHeight) continue;
        next.push({
          id: t.id,
          label: t.label,
          left: Math.round(r.left),
          top: Math.round(r.top),
          width: Math.round(r.width),
          height: Math.round(r.height),
        });
      }
      setBlocks(next);
    };

    measure();
    const timer = window.setTimeout(measure, 180);
    window.addEventListener('resize', measure, { passive: true });
    window.addEventListener('scroll', measure, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure);
    };
  }, [open, location.pathname]);

  // 仅在透视开启且音频正在播放时以 ~15fps 刷新实时声频读数，静默时零空转
  useEffect(() => {
    if (!open || !isPlaying || reduced) {
      setMeters(IDLE_METERS);
      return;
    }
    let rafId = 0;
    let lastEmit = 0;
    const loop = (now: number) => {
      if (now - lastEmit >= 66) {
        lastEmit = now;
        const f = sampleRef.current(now);
        // 由三频段权重估算视觉主频读数（Hz）
        const total = f.bass + f.mid + f.high + 0.001;
        const estHz = Math.round(
          (f.bass * 110 + f.mid * 920 + f.high * 4200) / total
        );
        setMeters({
          bass: f.bass,
          mid: f.mid,
          high: f.high,
          voice: f.voiceLevel,
          peakHz: estHz,
          isRealSignal: f.isRealSignal,
        });
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [open, isPlaying, reduced]);

  const xTicks = useMemo(() => {
    const step = viewport.w >= 1024 ? 120 : 80;
    const list: number[] = [];
    for (let x = step; x < viewport.w; x += step) list.push(x);
    return list;
  }, [viewport.w]);

  const yTicks = useMemo(() => {
    const step = viewport.h >= 720 ? 120 : 80;
    const list: number[] = [];
    for (let y = step; y < viewport.h; y += step) list.push(y);
    return list;
  }, [viewport.h]);

  const phiX = Math.round(viewport.w * 0.382);
  const phiX2 = Math.round(viewport.w * 0.618);
  const phiY = Math.round(viewport.h * 0.382);
  const phiY2 = Math.round(viewport.h * 0.618);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="region"
          aria-label="架构底稿透视层"
          data-testid="blueprint-xray-overlay"
          data-no-canvas-dblclick="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-0 z-[55] overflow-hidden select-none"
        >
          {/* 轻透建筑蓝图底纱（保留暗房原画透见感） */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#070B14]/42"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(139, 196, 255, 0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(139, 196, 255, 0.055) 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />

          {/* 针管笔工程测绘 SVG：黄金分割线、坐标刻度与真实 DOM 模块框注 */}
          <svg
            aria-hidden="true"
            width={viewport.w}
            height={viewport.h}
            viewBox={`0 0 ${viewport.w} ${viewport.h}`}
            className="absolute inset-0 h-full w-full"
          >
            {/* 黄金分割辅助线（φ = 1.618） */}
            <g stroke="rgba(212, 175, 106, 0.26)" strokeWidth="0.8" strokeDasharray="4 6">
              <line x1={phiX} y1={0} x2={phiX} y2={viewport.h} />
              <line x1={phiX2} y1={0} x2={phiX2} y2={viewport.h} />
              <line x1={0} y1={phiY} x2={viewport.w} y2={phiY} />
              <line x1={0} y1={phiY2} x2={viewport.w} y2={phiY2} />
            </g>

            {/* 中心准星、精密天文测绘双轨与外框工程边线（常态退隐，仅在 arch 透视显影） */}
            <rect
              x={14.5}
              y={14.5}
              width={Math.max(0, viewport.w - 29)}
              height={Math.max(0, viewport.h - 29)}
              fill="none"
              stroke="rgba(139, 196, 255, 0.26)"
              strokeWidth="0.85"
            />
            <g fill="none" stroke="rgba(139, 196, 255, 0.18)" strokeWidth="0.8">
              <circle
                cx={Math.round(viewport.w * 0.31)}
                cy={Math.round(viewport.h * 0.5)}
                r={Math.round(Math.min(viewport.w, viewport.h) * 0.39)}
                strokeDasharray="3 10"
              />
              <circle
                cx={Math.round(viewport.w * 0.31)}
                cy={Math.round(viewport.h * 0.5)}
                r={Math.round(Math.min(viewport.w, viewport.h) * 0.3)}
              />
              <line
                x1={Math.round(viewport.w * 0.08)}
                y1={Math.round(viewport.h * 0.86)}
                x2={Math.round(viewport.w * 0.54)}
                y2={Math.round(viewport.h * 0.12)}
              />
            </g>
            <g stroke="rgba(212, 175, 106, 0.42)" strokeWidth="0.85">
              <line x1={viewport.w / 2 - 14} y1={viewport.h / 2} x2={viewport.w / 2 + 14} y2={viewport.h / 2} />
              <line x1={viewport.w / 2} y1={viewport.h / 2 - 14} x2={viewport.w / 2} y2={viewport.h / 2 + 14} />
              <circle cx={viewport.w / 2} cy={viewport.h / 2} r={22} fill="none" strokeDasharray="2 5" />
            </g>

            {/* 顶边 & 左边像素标尺刻度 */}
            <g fill="rgba(164, 208, 255, 0.56)" fontSize="9" fontFamily="monospace">
              {xTicks.map((x) => (
                <g key={`xt-${x}`}>
                  <line x1={x} y1={14} x2={x} y2={22} stroke="rgba(139, 196, 255, 0.4)" strokeWidth="0.8" />
                  <text x={x + 3} y={24}>
                    {x}
                  </text>
                </g>
              ))}
              {yTicks.map((y) => (
                <g key={`yt-${y}`}>
                  <line x1={14} y1={y} x2={22} y2={y} stroke="rgba(139, 196, 255, 0.4)" strokeWidth="0.8" />
                  <text x={25} y={y + 3}>
                    {y}
                  </text>
                </g>
              ))}
            </g>

            {/* 真实页面结构模块测绘框 */}
            {blocks.map((b) => (
              <g key={b.id}>
                <rect
                  x={b.left + 0.5}
                  y={b.top + 0.5}
                  width={Math.max(0, b.width - 1)}
                  height={Math.max(0, b.height - 1)}
                  fill="rgba(139, 196, 255, 0.025)"
                  stroke="rgba(139, 196, 255, 0.44)"
                  strokeWidth="0.9"
                  strokeDasharray="6 4"
                />
                <rect
                  x={b.left}
                  y={Math.max(18, b.top - 17)}
                  width={Math.min(b.width, 196)}
                  height={16}
                  fill="rgba(8, 13, 24, 0.86)"
                  stroke="rgba(139, 196, 255, 0.45)"
                  strokeWidth="0.7"
                />
                <text
                  x={b.left + 6}
                  y={Math.max(18, b.top - 17) + 11}
                  fill="rgba(196, 224, 255, 0.92)"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {`${b.label} · ${b.width}×${b.height}`}
                </text>
              </g>
            ))}
          </svg>

          {/* 顶部工程标头与退出钮 */}
          <div className="pointer-events-auto fixed top-5 right-5 z-20 flex items-center gap-2 sm:top-6 sm:right-7">
            <span className="hidden rounded-full border border-[#8BC4FF]/30 bg-[#080D18]/86 px-3 py-1.5 font-mono text-[10px] tracking-[0.16em] text-[#B8D9FF]/86 backdrop-blur-md sm:inline-flex">
              BLUEPRINT X-RAY · φ 1.618 · {viewport.w}×{viewport.h}@{viewport.dpr}x
            </span>
            <button
              type="button"
              onClick={onClose}
              data-testid="blueprint-xray-close"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#D4AF6A]/55 bg-[#080D18]/90 px-3.5 font-mono text-[10.5px] tracking-[0.14em] text-[#F5F2EB] backdrop-blur-md transition-colors hover:border-[#F5F2EB] hover:bg-[#10192D]"
            >
              <span>退出透视 · ESC</span>
              <X size={12} weight="bold" />
            </button>
          </div>

          {/* 左下角：当集真实颜料 RGB 配方 + 实时音频总线遥测卡 */}
          <div
            data-testid="blueprint-spec-panel"
            className="pointer-events-auto fixed bottom-5 left-5 z-20 w-[min(calc(100vw-2.5rem),344px)] rounded-[6px] border border-[#8BC4FF]/35 bg-[#070C16]/90 p-3.5 font-mono text-[10.5px] text-[#DCEBFF] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.92)] backdrop-blur-xl sm:bottom-6 sm:left-7"
          >
            <div className="flex items-center justify-between border-b border-[#8BC4FF]/20 pb-2 text-[9.5px] tracking-[0.18em] text-[#8BC4FF]/86">
              <span>STRUCTURAL TELEMETRY</span>
              <span>
                {activeEpisode ? `EP ${formatPadNumber(activeEpisode.episodeNumber)}` : 'ROUTE'} ·{' '}
                {location.pathname}
              </span>
            </div>

            {/* 封面真实 5 色油画颜料配方 */}
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[9.5px] tracking-[0.14em] text-[#D4AF6A]/85">
                <span>OIL PIGMENT FORMULA</span>
                <span>5 SAMPLES</span>
              </div>
              <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                {swatches.map((sw, idx) => (
                  <div
                    key={`${sw.hex}-${idx}`}
                    title={`${sw.role} · ${sw.hex} · rgb(${sw.rgb.join(', ')})`}
                    className="flex flex-col items-center rounded-[4px] border border-white/10 bg-white/[0.03] px-1 py-1.5"
                  >
                    <span
                      className="h-3.5 w-full rounded-[2px] border border-white/18"
                      style={{ backgroundColor: sw.hex }}
                    />
                    <span className="mt-1 text-[8.5px] tracking-tight text-[#DCEBFF]/82">
                      {sw.hex}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 实时音频总线状态 */}
            <div className="mt-3 border-t border-[#8BC4FF]/16 pt-2.5">
              <div className="flex items-center justify-between text-[9.5px] tracking-[0.14em]">
                <span className="text-[#8BC4FF]/80">AUDIO_BUS</span>
                <span className={isPlaying ? 'text-[#D4AF6A]' : 'text-[#DCEBFF]/50'}>
                  {isPlaying
                    ? `${trackMode.toUpperCase()} · ${meters.peakHz > 0 ? `${meters.peakHz} Hz` : 'ACTIVE'}${
                        meters.isRealSignal ? ' · FFT' : ' · ENV'
                      }`
                    : 'IDLE · ZERO PREFETCH'}
                </span>
              </div>

              <div className="mt-1.5 grid grid-cols-4 gap-2 text-[9px] text-[#DCEBFF]/65">
                {(
                  [
                    ['BASS', meters.bass],
                    ['MID', meters.mid],
                    ['HIGH', meters.high],
                    ['VOICE', meters.voice],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label} className="space-y-1">
                    <div className="flex justify-between">
                      <span>{label}</span>
                      <span>{Math.round(val * 100)}</span>
                    </div>
                    <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-[#8BC4FF]"
                        style={{ width: `${Math.max(4, Math.round(val * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 右下角：建筑图纸落款框（Being 个人灵魂印记） */}
          <div
            data-testid="blueprint-stamp"
            className="fixed right-5 bottom-5 z-20 hidden rounded-[6px] border border-[#D4AF6A]/45 bg-[#070C16]/90 px-4 py-3 text-right shadow-[0_24px_60px_-16px_rgba(0,0,0,0.92)] backdrop-blur-xl sm:right-7 sm:bottom-6 sm:block"
          >
            <p className="font-editorial text-[14.5px] tracking-[0.06em] text-[#F6F4EE]">
              架构图在外面，这里是留白。
            </p>
            <p className="mt-1 font-mono text-[9.5px] tracking-[0.2em] text-[#D4AF6A]/82">
              BEING · DRAWING NO. {activeEpisode ? formatPadNumber(activeEpisode.episodeNumber) : '00'} // TYPE ARCH TO EXIT
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
