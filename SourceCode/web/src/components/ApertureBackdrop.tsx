import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { memo, useEffect, useRef, useState } from 'react';
import {
  createRadialGlowSprite,
  getBlurredBackdrop,
  getCachedBlurredBackdrop,
} from '../lib/blurBackdrop';
import type { CoverPalette } from '../lib/coverPalette';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import { getOrbitCoord } from '../lib/orbitMeta';
import {
  getTargetCanvasDpr,
  isCompactViewportOrTouch,
  isIgnorableMobileAddressBarResize,
} from '../lib/perfProfile';

interface ApertureBackdropProps {
  coverUrl?: string;
  episodeNumber?: number;
  totalEpisodes?: number;
  palette?: CoverPalette;
  isPlaying?: boolean;
  mode?: 'cinema' | 'gallery' | 'reader';
  recalibrateKey?: number;
}

interface OpticalMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  speed: number;
  warm: boolean;
}

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * 暗房光学 × 建筑几何美学引擎（全站三页统一视觉底盘）：
 * 1. 大光圈光学虚化油画光场（真迹交叉溶图）；
 * 2. 严谨 × 跳脱的瑞士建筑测绘几何线条系统（基础测绘骨架 + 随 01--06 动态落笔的抽象几何构图）；
 * 3. 暗房放映机极微尘埃 Canvas（零卡通贴纸，阅读页自动降噪护眼）。
 */
export const ApertureBackdrop = memo(function ApertureBackdrop({
  coverUrl,
  episodeNumber = 1,
  totalEpisodes = 6,
  palette = DEFAULT_STUDY_PALETTE,
  isPlaying = false,
  mode = 'cinema',
  recalibrateKey = 0,
}: ApertureBackdropProps) {
  const reduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const variant = ((Math.max(1, Math.floor(episodeNumber || 1)) - 1) % 6) + 1;
  const isCinema = mode === 'cinema';
  const isReader = mode === 'reader';

  const [blurredEntry, setBlurredEntry] = useState<{
    source: string;
    baked: string | null;
    failed: boolean;
  }>(() => ({
    source: coverUrl || '',
    baked: getCachedBlurredBackdrop(coverUrl),
    failed: false,
  }));

  useEffect(() => {
    if (!coverUrl) {
      setBlurredEntry({ source: '', baked: null, failed: false });
      return;
    }
    const cached = getCachedBlurredBackdrop(coverUrl);
    if (cached) {
      setBlurredEntry({ source: coverUrl, baked: cached, failed: false });
      return;
    }
    let cancelled = false;
    getBlurredBackdrop(coverUrl).then((baked) => {
      if (cancelled) return;
      setBlurredEntry({ source: coverUrl, baked, failed: !baked });
    });
    return () => {
      cancelled = true;
    };
  }, [coverUrl]);

  const activeBakedUrl =
    coverUrl && blurredEntry.source === coverUrl ? blurredEntry.baked : getCachedBlurredBackdrop(coverUrl);
  const useFallbackCssBlur = Boolean(
    coverUrl && blurredEntry.source === coverUrl && blurredEntry.failed && !activeBakedUrl
  );

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 45, damping: 24, mass: 0.9 });
  const smoothY = useSpring(mouseY, { stiffness: 45, damping: 24, mass: 0.9 });
  const reticleX = useTransform(smoothX, [-0.5, 0.5], [10, -10]);
  const reticleY = useTransform(smoothY, [-0.5, 0.5], [7, -7]);

  const stateRef = useRef({
    palette,
    isPlaying,
    isReader,
    reduced: Boolean(reduced),
  });
  stateRef.current = {
    palette,
    isPlaying,
    isReader,
    reduced: Boolean(reduced),
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = getTargetCanvasDpr(1, 2);
    let compactMode = isCompactViewportOrTouch();

    const resize = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      if (isIgnorableMobileAddressBarResize(width, height, nextW, nextH)) {
        return;
      }
      width = nextW;
      height = nextH;
      compactMode = isCompactViewportOrTouch();
      dpr = getTargetCanvasDpr(1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const moteCount = stateRef.current.isReader ? (compactMode ? 10 : 14) : compactMode ? 16 : 24;
    const motes: OpticalMote[] = Array.from({ length: moteCount }, (_, i) => ({
      x: (((i * 0.6180339887) % 1) * 0.94 + 0.03) * width,
      y: (((i * 0.3819660113 + 0.17) % 1) * 0.92 + 0.04) * height,
      vx: (i % 2 === 0 ? 1 : -1) * (0.04 + (i % 4) * 0.025),
      vy: -0.045 - (i % 5) * 0.018,
      radius: 0.9 + (i % 4) * 0.42,
      phase: i * 1.13,
      speed: 0.45 + (i % 4) * 0.22,
      warm: i % 3 === 0,
    }));

    const warmSprite = createRadialGlowSprite([246, 232, 204], 32, [
      [0, 1],
      [1, 0],
    ]);
    let cachedPrimaryKey = '';
    let primarySprite: HTMLCanvasElement | null = null;

    const getPrimarySprite = (rgb: [number, number, number]) => {
      const key = `${rgb[0]},${rgb[1]},${rgb[2]}`;
      if (key !== cachedPrimaryKey) {
        cachedPrimaryKey = key;
        primarySprite = createRadialGlowSprite(rgb, 32, [
          [0, 1],
          [1, 0],
        ]);
      }
      return primarySprite;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || width <= 0 || height <= 0) return;
      mouseX.set(e.clientX / width - 0.5);
      mouseY.set(e.clientY / height - 0.5);
    };

    const onPointerLeave = () => {
      mouseX.set(0);
      mouseY.set(0);
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    let rafId = 0;
    let tick = 0;
    let lastDrawMs = 0;

    const renderFrame = (advance: boolean, dtScale: number) => {
      const { palette: pal, isPlaying: playing, isReader: reader } = stateRef.current;
      ctx.clearRect(0, 0, width, height);
      const speedMul = (playing ? 1.4 : 1) * dtScale;
      const alphaMul = reader ? 0.45 : 1;
      if (advance) tick += 0.014 * speedMul;

      const pSprite = getPrimarySprite(pal.primary);

      for (const m of motes) {
        if (advance) {
          m.x += m.vx * speedMul;
          m.y += (m.vy + Math.sin(tick * m.speed + m.phase) * 0.05) * speedMul;
          if (m.x > width + 12) m.x = -12;
          if (m.x < -12) m.x = width + 12;
          if (m.y < -12) m.y = height + 12;
          if (m.y > height + 12) m.y = -12;
        }

        const pulse = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(tick * 1.3 * m.speed + m.phase));
        const baseAlpha = (playing ? 0.32 : 0.18) * pulse * alphaMul;
        const glowRadius = m.radius * (playing ? 4.2 : 3.2);
        const sprite = m.warm ? warmSprite : pSprite;

        if (sprite) {
          ctx.globalAlpha = baseAlpha;
          ctx.drawImage(
            sprite,
            m.x - glowRadius,
            m.y - glowRadius,
            glowRadius * 2,
            glowRadius * 2
          );
        }
      }
      ctx.globalAlpha = 1;
    };

    if (stateRef.current.reduced) {
      renderFrame(false, 1);
    } else {
      const loop = (nowMs: number) => {
        if (!document.hidden) {
          const minInterval = compactMode ? 32 : 0;
          if (lastDrawMs === 0 || nowMs - lastDrawMs >= minInterval) {
            const dtMs = lastDrawMs > 0 ? Math.min(80, Math.max(8, nowMs - lastDrawMs)) : 16.67;
            lastDrawMs = nowMs;
            renderFrame(true, dtMs / 16.67);
          }
        }
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [mouseX, mouseY]);

  const primary = palette.primary;
  const secondary = palette.secondary;
  const coordText = getOrbitCoord(episodeNumber);
  const accentLine = rgbStr(primary, isReader ? 0.22 : 0.42);
  const goldLine = `rgba(218, 194, 148, ${isReader ? 0.14 : 0.28})`;
  const crispLine = `rgba(245, 242, 235, ${isReader ? 0.09 : 0.19})`;
  const softLine = `rgba(245, 242, 235, ${isReader ? 0.05 : 0.11})`;

  const drawTransition = reduced
    ? { duration: 0.01 }
    : { duration: 0.85, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div
      aria-hidden="true"
      data-testid="aperture-backdrop"
      data-atmosphere-orbit={variant}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0A0B0E] select-none"
    >
      {/* Layer 0：大光圈光学虚化油画光场（离屏一次性预模糊 + 交叉溶图，零实时 80px GPU 模糊） */}
      <AnimatePresence mode="sync">
        {coverUrl && (activeBakedUrl || useFallbackCssBlur) && (
          <motion.div
            key={coverUrl}
            initial={
              reduced
                ? { opacity: activeBakedUrl ? (isReader ? 0.16 : 0.44) : isReader ? 0.46 : 0.84 }
                : { opacity: 0 }
            }
            animate={{
              opacity: activeBakedUrl
                ? isReader
                  ? isPlaying
                    ? 0.22
                    : 0.17
                  : isPlaying
                    ? 0.5
                    : 0.44
                : isReader
                  ? isPlaying
                    ? 0.56
                    : 0.44
                  : isPlaying
                    ? 0.94
                    : 0.84,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.01 : 0.95, ease: [0.22, 1, 0.36, 1] }}
            className="absolute -inset-[14%]"
          >
            {activeBakedUrl ? (
              <img
                src={activeBakedUrl}
                alt=""
                aria-hidden="true"
                decoding="async"
                className="h-full w-full scale-110 object-cover"
              />
            ) : (
              <img
                src={coverUrl}
                alt=""
                aria-hidden="true"
                decoding="async"
                className={`h-full w-full scale-110 object-cover blur-[28px] saturate-[1.36] contrast-[1.05] ${
                  isReader ? 'brightness-[0.34]' : 'brightness-[0.52]'
                }`}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 暗房光学聚光与呼吸色晕 */}
      <motion.div
        animate={{
          opacity: isReader ? 0.46 : isPlaying ? [0.74, 0.96, 0.74] : 0.68,
        }}
        transition={
          reduced || !isPlaying || isReader
            ? { duration: 0.8 }
            : { duration: 6.4, repeat: Infinity, ease: 'easeInOut' }
        }
        className="absolute inset-0"
        style={{
          background: `radial-gradient(50% 56% at 30% 48%, rgba(${primary[0]}, ${primary[1]}, ${primary[2]}, ${
            isReader ? 0.22 : 0.35
          }) 0%, rgba(${secondary[0]}, ${secondary[1]}, ${secondary[2]}, ${
            isReader ? 0.09 : 0.16
          }) 54%, transparent 100%)`,
        }}
      />

      {/* 深沉胶片暗角压光罩：保障全屏文字高对比与夜读护眼 */}
      <div
        className="absolute inset-0"
        style={{
          background: isReader
            ? 'radial-gradient(80% 75% at 24% 38%, rgba(10, 11, 14, 0.32) 0%, rgba(10, 11, 14, 0.78) 65%, rgba(8, 9, 12, 0.94) 100%)'
            : 'radial-gradient(76% 70% at 32% 48%, rgba(10, 11, 14, 0.06) 0%, rgba(10, 11, 14, 0.52) 64%, rgba(8, 9, 12, 0.82) 100%), linear-gradient(90deg, rgba(8, 9, 12, 0.12) 0%, rgba(8, 9, 12, 0.34) 52%, rgba(8, 9, 12, 0.64) 100%)',
        }}
      />

      {/* Layer 1：严谨 × 跳脱的瑞士建筑几何线条美学层（随指针极轻视差） */}
      <motion.svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        style={reduced ? undefined : { x: reticleX, y: reticleY }}
        className="absolute -inset-4 h-[calc(100%+2rem)] w-[calc(100%+2rem)]"
      >
        {/* A. 严谨建筑测绘常驻骨架 */}
        <g fill="none">
          {/* 外框建筑边界线与黄金竖轴 */}
          <line x1="56" y1="0" x2="56" y2="900" stroke={softLine} strokeWidth="0.7" />
          <line x1="1384" y1="0" x2="1384" y2="900" stroke={softLine} strokeWidth="0.7" />
          <line x1="0" y1="74" x2="1440" y2="74" stroke={softLine} strokeWidth="0.7" />
          <line x1="0" y1="784" x2="1440" y2="784" stroke={softLine} strokeWidth="0.7" />
          <line x1="760" y1="74" x2="760" y2="784" stroke={softLine} strokeWidth="0.6" strokeDasharray="2 10" />

          {/* 围绕主画区的精密天文仪几何双轨 + 斜向切线 */}
          <circle cx="448" cy="442" r="376" stroke={crispLine} strokeWidth="0.8" strokeDasharray="3 10" />
          <circle cx="448" cy="442" r="296" stroke={softLine} strokeWidth="0.75" />
          <line x1="110" y1="780" x2="786" y2="104" stroke={softLine} strokeWidth="0.65" />
          {/* 切点精密建筑空心节点圆 */}
          <circle cx="714" cy="176" r="4" stroke={goldLine} strokeWidth="1" />
          <circle cx="182" cy="708" r="3.5" stroke={crispLine} strokeWidth="0.9" />
          <circle cx="448" cy="66" r="3" fill={goldLine} />

          {/* 右下区域反衬斜向微几何三角标尺 */}
          <path d="M 1244 784 L 1384 644" stroke={softLine} strokeWidth="0.7" />
          <circle cx="1314" cy="714" r="3" stroke={goldLine} strokeWidth="0.9" />

          {/* 四角精密 L 形取景标 */}
          <path d="M 74 108 L 74 92 L 90 92" stroke={crispLine} strokeWidth="1.05" />
          <path d="M 1366 108 L 1366 92 L 1350 92" stroke={crispLine} strokeWidth="1.05" />
          <path d="M 74 750 L 74 766 L 90 766" stroke={crispLine} strokeWidth="1.05" />
          <path d="M 1366 750 L 1366 766 L 1350 766" stroke={crispLine} strokeWidth="1.05" />

          {/* 右缘精密刻度标尺与十字准星 */}
          <line x1="1334" y1="450" x2="1352" y2="450" stroke={goldLine} strokeWidth="0.9" />
          <line x1="1343" y1="441" x2="1343" y2="459" stroke={goldLine} strokeWidth="0.9" />
          <line x1="1374" y1="390" x2="1384" y2="390" stroke={crispLine} strokeWidth="0.8" />
          <line x1="1374" y1="450" x2="1384" y2="450" stroke={goldLine} strokeWidth="0.9" />
          <line x1="1374" y1="510" x2="1384" y2="510" stroke={crispLine} strokeWidth="0.8" />
        </g>

        {/* B. 跳脱灵动抽象几何构图（按 01--06 动态切换落笔，零卡通具象，纯数学×诗意张力） */}
        {isCinema && (
          <AnimatePresence mode="wait">
            <motion.g
              key={`geo-${variant}-${recalibrateKey}`}
              initial={reduced ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0 }}
              transition={{ duration: reduced ? 0.01 : 0.45 }}
              fill="none"
            >
              {variant === 1 && (
                /* 01 落脚点：黄金螺旋弧 + 右上悬空精密旋转菱框 + 长切线 */
                <g>
                  <motion.path
                    d="M 118 228 A 340 340 0 0 1 656 128"
                    stroke={goldLine}
                    strokeWidth="1"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <motion.path
                    d="M 1148 164 L 1222 238 L 1148 312 L 1074 238 Z"
                    stroke={accentLine}
                    strokeWidth="0.95"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <line x1="1044" y1="238" x2="1252" y2="238" stroke={softLine} strokeWidth="0.7" />
                  <circle cx="1148" cy="164" r="3" fill={goldLine} />
                  <circle cx="1222" cy="238" r="3" stroke={crispLine} strokeWidth="0.9" />
                </g>
              )}

              {variant === 2 && (
                /* 02 兴奋与孤独：双偏心正圆韦恩交集（门缝结构）+ 垂直基准轴 */
                <g>
                  <motion.circle
                    cx="1118"
                    cy="252"
                    r="86"
                    stroke={accentLine}
                    strokeWidth="0.95"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <motion.circle
                    cx="1192"
                    cy="252"
                    r="86"
                    stroke={goldLine}
                    strokeWidth="0.95"
                    strokeDasharray="3 6"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <line x1="1155" y1="132" x2="1155" y2="372" stroke={crispLine} strokeWidth="0.75" />
                  <circle cx="1155" cy="174" r="3" fill={goldLine} />
                  <circle cx="1155" cy="330" r="3" fill={goldLine} />
                </g>
              )}

              {variant === 3 && (
                /* 03 无负担晴空：轻盈 30° 平行透视几何射线 + 开放三角切角 */
                <g>
                  <motion.path
                    d="M 960 326 L 1272 146"
                    stroke={accentLine}
                    strokeWidth="1"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <motion.path
                    d="M 1010 344 L 1288 184"
                    stroke={goldLine}
                    strokeWidth="0.85"
                    strokeDasharray="4 7"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <motion.path
                    d="M 1110 156 L 1244 236 L 1148 308"
                    stroke={crispLine}
                    strokeWidth="0.9"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <circle cx="1244" cy="236" r="3.5" fill={goldLine} />
                  <circle cx="1110" cy="156" r="3" stroke={accentLine} strokeWidth="0.95" />
                </g>
              )}

              {variant === 4 && (
                /* 04 前路开阔：大半径地平线巨弧 + 发散测角扇面 */
                <g>
                  <motion.path
                    d="M 880 318 Q 1130 226 1356 266"
                    stroke={goldLine}
                    strokeWidth="1"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <motion.path
                    d="M 1146 254 L 1068 142 M 1146 254 L 1178 134 M 1146 254 L 1276 168"
                    stroke={accentLine}
                    strokeWidth="0.85"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <circle cx="1146" cy="254" r="5" stroke={goldLine} strokeWidth="1" />
                  <circle cx="1178" cy="134" r="2.8" fill={crispLine} />
                </g>
              )}

              {variant === 5 && (
                /* 05 剥掉旧壳：冲破圆环边界的利落折线轨 + 游离几何节点 */
                <g>
                  <motion.path
                    d="M 1054 274 A 84 84 0 1 1 1196 196"
                    stroke={crispLine}
                    strokeWidth="0.9"
                    strokeDasharray="3 5"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <motion.path
                    d="M 1034 316 L 1152 246 L 1264 152"
                    stroke={accentLine}
                    strokeWidth="1.05"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <rect
                    x="1258"
                    y="146"
                    width="11"
                    height="11"
                    transform="rotate(45 1263.5 151.5)"
                    stroke={goldLine}
                    strokeWidth="1"
                  />
                  <circle cx="1152" cy="246" r="3.5" fill={goldLine} />
                </g>
              )}

              {variant === 6 && (
                /* 06 温柔期待：优雅双倾角椭圆星轨 + 平衡水平轴 */
                <g>
                  <motion.ellipse
                    cx="1160"
                    cy="238"
                    rx="116"
                    ry="42"
                    transform="rotate(-18 1160 238)"
                    stroke={accentLine}
                    strokeWidth="0.95"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <motion.ellipse
                    cx="1160"
                    cy="238"
                    rx="116"
                    ry="42"
                    transform="rotate(14 1160 238)"
                    stroke={goldLine}
                    strokeWidth="0.85"
                    strokeDasharray="3 6"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={drawTransition}
                  />
                  <line x1="1014" y1="238" x2="1306" y2="238" stroke={softLine} strokeWidth="0.7" />
                  <circle cx="1050" cy="274" r="3" fill={goldLine} />
                  <circle cx="1270" cy="202" r="3.2" stroke={crispLine} strokeWidth="0.9" />
                </g>
              )}
            </motion.g>
          </AnimatePresence>
        )}
      </motion.svg>

      {/* Layer 2：暗房放映机微尘 Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* 右上角内侧极克制光学经纬坐标水印（仅首页宽屏可见） */}
      {isCinema && (
        <div className="fixed top-[92px] right-[72px] hidden font-num-tabular text-[10px] tracking-[0.24em] text-[#F5F2EB]/36 xl:block">
          {String(episodeNumber).padStart(2, '0')} / {String(Math.max(1, totalEpisodes)).padStart(2, '0')} · {coordText}
        </div>
      )}
    </div>
  );
});
