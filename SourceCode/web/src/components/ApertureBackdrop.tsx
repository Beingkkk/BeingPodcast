import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  createRadialGlowSprite,
  getBlurredBackdrop,
  getCachedBlurredBackdrop,
  getLinenCanvasTexture,
} from '../lib/blurBackdrop';
import type { CoverPalette } from '../lib/coverPalette';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import { getOrbitCoord } from '../lib/orbitMeta';
import {
  getTargetCanvasDpr,
  isCompactViewportOrTouch,
  isIgnorableMobileAddressBarResize,
  useIsDesktopLg,
} from '../lib/perfProfile';

interface ApertureBackdropProps {
  coverUrl?: string;
  episodeNumber?: number;
  totalEpisodes?: number;
  palette?: CoverPalette;
  isPlaying?: boolean;
  paused?: boolean;
  mode?: 'cinema' | 'gallery' | 'reader';
  recalibrateKey?: number;
  thoughtProgress?: MotionValue<number>;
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

interface DappledLightPatch {
  nx: number;
  ny: number;
  rx: number;
  ry: number;
  angle: number;
  phase: number;
  speed: number;
  warm: boolean;
}

interface ImpressionistCurrent {
  nx: number;
  ny: number;
  rx: number;
  ry: number;
  angle: number;
  driftX: number;
  driftY: number;
  phase: number;
  speed: number;
  tone: 'primary' | 'secondary' | 'sunlight';
}

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * 暗房画室光影 × 印象派色光暗流引擎（全站三页统一视觉底盘，方向 1 为主 + 方向 3 配合）：
 * 1. 大尺度可见笔触的印象派油画暗墙（256×256 离屏一次性宽刷烘焙 + 交叉溶图 + 深暖亚麻织纹）；
 * 2. 戏剧性「画室斜窗天光柱」与「穿光显影暖金浮尘」（微尘飘入斜光柱瞬间被暖金点亮、离光即隐）；
 * 3. 极缓慢流转的「印象派冷暖色光暗流」与画框外围「一道手绘笔锋弧线」（呼应 Being 的世界手写笔意，绝不穿插右侧文字区）；
 * 4. 精密架构测绘网格全数收归桌面端 `arch` 透视彩蛋，常态守住高对比戏剧留白与夜读护眼。
 */
export const ApertureBackdrop = memo(function ApertureBackdrop({
  coverUrl,
  episodeNumber = 1,
  totalEpisodes = 6,
  palette = DEFAULT_STUDY_PALETTE,
  isPlaying = false,
  paused = false,
  mode = 'cinema',
  recalibrateKey = 0,
  thoughtProgress,
}: ApertureBackdropProps) {
  const reduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const backdropRootRef = useRef<HTMLDivElement | null>(null);
  const isDesktopLg = useIsDesktopLg();
  const compactViewport = !isDesktopLg || isCompactViewportOrTouch();
  const variant = ((Math.max(1, Math.floor(episodeNumber || 1)) - 1) % 6) + 1;
  const isCinema = mode === 'cinema';
  const isGallery = mode === 'gallery';
  const isReader = mode === 'reader';
  const linenTextureUrl = useMemo(
    () => (compactViewport ? null : getLinenCanvasTexture()),
    [compactViewport]
  );
  const fallbackProgress = useMotionValue(0);
  const activeThoughtProgress = thoughtProgress || fallbackProgress;
  const smoothThought = useSpring(activeThoughtProgress, { stiffness: 65, damping: 24, mass: 0.8 });

  // 单篇思绪光影气候：随阅读推进（0 -> 1）让隐形主光源如一日天光缓慢推移
  const coolDawnOpacity = useTransform(smoothThought, [0, 0.45, 0.85, 1], [0.56, 0.24, 0.14, 0.1]);
  const warmNoonOpacity = useTransform(smoothThought, [0, 0.22, 0.58, 1], [0.18, 0.46, 0.62, 0.34]);
  const duskAmberOpacity = useTransform(smoothThought, [0, 0.55, 0.85, 1], [0.06, 0.16, 0.44, 0.58]);
  const windowBeamX = useTransform(smoothThought, [0, 1], ['-6%', '8%']);
  const windowBeamY = useTransform(smoothThought, [0, 1], ['-5%', '9%']);
  const windowBeamRotate = useTransform(smoothThought, [0, 1], [-18, -7]);
  const thoughtValueRef = useRef(0);

  useEffect(() => {
    if (!isReader) {
      thoughtValueRef.current = 0;
      return;
    }
    const updateAttr = (v: number) => {
      const clamped = Math.max(0, Math.min(1, v));
      thoughtValueRef.current = clamped;
      const root = backdropRootRef.current;
      if (root) {
        const phaseName = clamped < 0.32 ? 'dawn' : clamped < 0.72 ? 'noon' : 'dusk';
        root.setAttribute('data-light-climate', phaseName);
        root.style.setProperty('--thought-progress', clamped.toFixed(3));
      }
    };
    updateAttr(smoothThought.get());
    return smoothThought.on('change', updateAttr);
  }, [isReader, smoothThought]);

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
    paused,
    isReader,
    isGallery,
    isCinema,
    reduced: Boolean(reduced),
  });
  stateRef.current = {
    palette,
    isPlaying,
    paused,
    isReader,
    isGallery,
    isCinema,
    reduced: Boolean(reduced),
  };

  const wakeBackdropLoopRef = useRef<() => void>(() => {});
  const redrawStaticBackdropRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    // 背景为大尺度柔焦色光暗流与微尘，1x DPR 视觉完全无损并可压降 75% 高分屏填充率
    let dpr = getTargetCanvasDpr(1, 1);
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
      dpr = getTargetCanvasDpr(1, 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // 穿光显影暖金微尘（首页较多以凸显斜窗光柱空气感，单篇克制护眼）
    const moteCount = stateRef.current.isReader
      ? compactMode
        ? 12
        : 18
      : compactMode
        ? 22
        : 40;
    const motes: OpticalMote[] = Array.from({ length: moteCount }, (_, i) => ({
      x: (((i * 0.6180339887) % 1) * 0.96 + 0.02) * width,
      y: (((i * 0.3819660113 + 0.13) % 1) * 0.94 + 0.03) * height,
      vx: (i % 3 === 0 ? 0.11 : i % 2 === 0 ? 0.07 : -0.05) + (i % 4) * 0.022,
      vy: -0.055 - (i % 5) * 0.02,
      radius: 0.95 + (i % 4) * 0.44,
      phase: i * 1.19,
      speed: 0.45 + (i % 4) * 0.2,
      warm: i % 3 !== 1,
    }));

    // 方向 3 配合：极缓慢流转的印象派冷暖色光暗流（如画室暗墙上的天光云影与水波反光）
    const currents: ImpressionistCurrent[] = [
      { nx: 0.24, ny: 0.32, rx: 0.36, ry: 0.15, angle: -0.44, driftX: 46, driftY: 24, phase: 0.3, speed: 0.13, tone: 'primary' },
      { nx: 0.36, ny: 0.62, rx: 0.32, ry: 0.13, angle: -0.34, driftX: -38, driftY: 28, phase: 2.1, speed: 0.11, tone: 'sunlight' },
      { nx: 0.14, ny: 0.72, rx: 0.3, ry: 0.14, angle: -0.52, driftX: 34, driftY: -22, phase: 3.9, speed: 0.1, tone: 'secondary' },
      { nx: 0.56, ny: 0.16, rx: 0.26, ry: 0.11, angle: -0.38, driftX: -30, driftY: 18, phase: 5.2, speed: 0.09, tone: 'primary' },
    ];

    // 单篇阅读态专属：避开右侧正文阅读核心区，落在左侧画境周边与极右上暗房负空间的斑驳碎光影
    const dappledPatches: DappledLightPatch[] = [
      { nx: 0.12, ny: 0.18, rx: 145, ry: 52, angle: -0.46, phase: 0.4, speed: 0.24, warm: true },
      { nx: 0.28, ny: 0.24, rx: 120, ry: 44, angle: -0.34, phase: 2.1, speed: 0.21, warm: false },
      { nx: 0.09, ny: 0.56, rx: 156, ry: 58, angle: -0.52, phase: 3.7, speed: 0.18, warm: true },
      { nx: 0.34, ny: 0.72, rx: 132, ry: 48, angle: -0.28, phase: 5.0, speed: 0.26, warm: false },
      { nx: 0.18, ny: 0.86, rx: 148, ry: 54, angle: -0.42, phase: 1.5, speed: 0.2, warm: true },
      { nx: 0.92, ny: 0.22, rx: 128, ry: 46, angle: -0.38, phase: 4.3, speed: 0.22, warm: true },
      { nx: 0.94, ny: 0.76, rx: 136, ry: 48, angle: -0.3, phase: 0.9, speed: 0.19, warm: false },
    ];

    const sunDustSprite = createRadialGlowSprite([255, 244, 214], 32, [
      [0, 1],
      [0.35, 0.55],
      [1, 0],
    ]);
    const warmCurrentSprite = createRadialGlowSprite([242, 208, 148], 96, [
      [0, 0.95],
      [0.42, 0.42],
      [1, 0],
    ]);
    const dappledWarmSprite = createRadialGlowSprite([238, 206, 152], 64, [
      [0, 1],
      [0.45, 0.44],
      [1, 0],
    ]);

    let cachedPalKey = '';
    let primaryDustSprite: HTMLCanvasElement | null = null;
    let primaryCurrentSprite: HTMLCanvasElement | null = null;
    let secondaryCurrentSprite: HTMLCanvasElement | null = null;
    let dappledPrimarySprite: HTMLCanvasElement | null = null;

    const ensurePaletteSprites = (pal: CoverPalette) => {
      const key = `${pal.primary.join(',')}|${pal.secondary.join(',')}`;
      if (key !== cachedPalKey) {
        cachedPalKey = key;
        primaryDustSprite = createRadialGlowSprite(pal.primary, 32, [
          [0, 1],
          [0.4, 0.48],
          [1, 0],
        ]);
        primaryCurrentSprite = createRadialGlowSprite(pal.primary, 96, [
          [0, 0.92],
          [0.44, 0.4],
          [1, 0],
        ]);
        secondaryCurrentSprite = createRadialGlowSprite(pal.secondary, 96, [
          [0, 0.88],
          [0.46, 0.38],
          [1, 0],
        ]);
        dappledPrimarySprite = createRadialGlowSprite(pal.primary, 64, [
          [0, 1],
          [0.45, 0.44],
          [1, 0],
        ]);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (compactMode || stateRef.current.paused || e.pointerType === 'touch' || width <= 0 || height <= 0) {
        return;
      }
      mouseX.set(e.clientX / width - 0.5);
      mouseY.set(e.clientY / height - 0.5);
    };

    const onPointerLeave = () => {
      if (compactMode) return;
      mouseX.set(0);
      mouseY.set(0);
    };

    window.addEventListener('resize', resize, { passive: true });
    if (!compactMode) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    }

    let rafId = 0;
    let tick = 0;
    let lastDrawMs = 0;

    const renderFrame = (advance: boolean, dtScale: number) => {
      const { palette: pal, isPlaying: playing, isReader: reader, isGallery: gallery } =
        stateRef.current;
      ctx.clearRect(0, 0, width, height);
      const speedMul = (playing ? 1.35 : 1) * dtScale;
      if (advance) tick += 0.014 * speedMul;

      ensurePaletteSprites(pal);

      // A. 方向 3 配合：极缓慢流动的印象派冷暖色光暗流（赋予画室暗墙真实的活水光呼吸）
      if (!reader) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const flowAlphaScale = gallery ? 0.62 : playing ? 1.18 : 1;
        for (const cur of currents) {
          const cx = cur.nx * width + Math.sin(tick * cur.speed + cur.phase) * cur.driftX;
          const cy = cur.ny * height + Math.cos(tick * cur.speed * 0.85 + cur.phase) * cur.driftY;
          const rx = cur.rx * Math.max(width, 640);
          const ry = cur.ry * Math.max(height, 560);
          const pulse = 0.72 + 0.28 * Math.sin(tick * cur.speed * 1.4 + cur.phase * 1.2);
          const sp =
            cur.tone === 'sunlight'
              ? warmCurrentSprite
              : cur.tone === 'primary'
                ? primaryCurrentSprite
                : secondaryCurrentSprite;
          if (!sp) continue;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(cur.angle + Math.sin(tick * 0.09 + cur.phase) * 0.07);
          ctx.globalAlpha = (cur.tone === 'sunlight' ? 0.075 : 0.095) * pulse * flowAlphaScale;
          ctx.drawImage(sp, -rx, -ry, rx * 2, ry * 2);
          ctx.restore();
        }
        ctx.restore();
      }

      // B. 单篇阅读态：左侧画境与暗房极边缘的斑驳碎光影（避开正文主轴护眼）
      if (reader && !compactMode) {
        const tp = thoughtValueRef.current;
        const warmBias = Math.sin(tp * Math.PI);
        const angleShift = (tp - 0.5) * 0.22;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (const dp of dappledPatches) {
          const swayX = Math.sin(tick * dp.speed + dp.phase) * 26 + (tp - 0.5) * 34;
          const swayY = Math.cos(tick * dp.speed * 0.8 + dp.phase) * 18 + (tp - 0.5) * 28;
          const shimmer = 0.62 + 0.38 * Math.sin(tick * dp.speed * 1.5 + dp.phase * 1.3);
          const alpha =
            (dp.warm ? 0.036 + warmBias * 0.026 : 0.03 + (1 - warmBias) * 0.018) *
            shimmer *
            (playing ? 1.18 : 1);
          const sp = dp.warm ? dappledWarmSprite : dappledPrimarySprite;
          if (!sp) continue;
          ctx.save();
          ctx.translate(dp.nx * width + swayX, dp.ny * height + swayY);
          ctx.rotate(dp.angle + angleShift + Math.sin(tick * 0.14 + dp.phase) * 0.06);
          ctx.globalAlpha = alpha;
          ctx.drawImage(sp, -dp.rx, -dp.ry, dp.rx * 2, dp.ry * 2);
          ctx.restore();
        }
        ctx.restore();
      }

      // C. 方向 1 核心：穿光显影暖金浮尘（微尘飘入左上方 28° 斜窗光柱瞬间被阳光点燃，出光即隐）
      // 定义斜窗光柱中心轴：从左上 (0.14W, -0.06H) 斜切穿画指向 (0.44W, 0.96H)
      const bx0 = width * (gallery ? 0.5 : 0.14);
      const by0 = -height * 0.06;
      const bx1 = width * (gallery ? 0.5 : 0.44);
      const by1 = height * 0.98;
      const bdx = bx1 - bx0;
      const bdy = by1 - by0;
      const bLenSq = Math.max(1, bdx * bdx + bdy * bdy);
      const bLen = Math.sqrt(bLenSq);
      const halfBeamW = Math.max(120, width * (gallery ? 0.34 : 0.18));

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const m of motes) {
        if (advance) {
          m.x += m.vx * speedMul;
          m.y += (m.vy + Math.sin(tick * m.speed + m.phase) * 0.06) * speedMul;
          if (m.x > width + 14) m.x = -14;
          if (m.x < -14) m.x = width + 14;
          if (m.y < -14) m.y = height + 14;
          if (m.y > height + 14) m.y = -14;
        }

        // 计算微尘相对斜窗天光柱轴线的垂直距离（越近光柱核心越亮）
        const px = m.x - bx0;
        const py = m.y - by0;
        const proj = Math.max(0, Math.min(1, (px * bdx + py * bdy) / bLenSq));
        const perpDist = Math.abs(px * bdy - py * bdx) / bLen;
        const coneWidth = halfBeamW * (0.68 + proj * 0.72);
        const inBeam = Math.exp(-Math.pow(perpDist / coneWidth, 2) * 1.85) * (1 - proj * 0.28);

        const twinkle = 0.52 + 0.48 * Math.sin(tick * 1.45 * m.speed + m.phase);
        const readerScale = reader ? 0.48 : 1;
        const baseAlpha =
          (0.06 + inBeam * (playing ? 0.64 : 0.5)) * twinkle * readerScale;
        const glowRadius = m.radius * (2.2 + inBeam * (playing ? 4.4 : 3.6));
        const sprite = inBeam > 0.28 || m.warm ? sunDustSprite : primaryDustSprite;

        if (sprite && baseAlpha > 0.015) {
          ctx.globalAlpha = Math.min(0.86, baseAlpha);
          ctx.drawImage(
            sprite,
            m.x - glowRadius,
            m.y - glowRadius,
            glowRadius * 2,
            glowRadius * 2
          );
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    };

    if (stateRef.current.reduced || compactMode) {
      // 减弱动效与移动端：首帧绘制完整印象派色光暗流与斜光浮尘后停止连续 rAF，
      // 彻底避免全屏 Canvas 持续刷新引发上层合成重算与手机发烫掉帧。
      renderFrame(false, 1);
      wakeBackdropLoopRef.current = () => {};
      redrawStaticBackdropRef.current = () => {
        if (width > 0 && height > 0) {
          renderFrame(false, 1);
        }
      };
      const onStaticResize = () => {
        resize();
        if (width > 0 && height > 0) {
          renderFrame(false, 1);
        }
      };
      window.removeEventListener('resize', resize);
      window.addEventListener('resize', onStaticResize, { passive: true });
      return () => {
        wakeBackdropLoopRef.current = () => {};
        redrawStaticBackdropRef.current = () => {};
        window.removeEventListener('resize', onStaticResize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerleave', onPointerLeave);
      };
    } else {
      // 桌面端：首帧静态绘制确保进入即有光影层次，随后按 30fps 低功耗平稳推进；
      // 页面隐藏或被全屏弹层完全遮盖时立即停转 rAF，零后台空转。
      renderFrame(false, 1);
      redrawStaticBackdropRef.current = () => {};

      const loop = (nowMs: number) => {
        if (document.hidden || stateRef.current.paused) {
          rafId = 0;
          lastDrawMs = 0;
          return;
        }
        const minInterval = 32;
        if (lastDrawMs === 0 || nowMs - lastDrawMs >= minInterval) {
          const dtMs = lastDrawMs > 0 ? Math.min(96, Math.max(16, nowMs - lastDrawMs)) : 33.33;
          lastDrawMs = nowMs;
          renderFrame(true, dtMs / 16.67);
        }
        rafId = window.requestAnimationFrame(loop);
      };

      const wakeLoop = () => {
        if (rafId !== 0 || document.hidden || stateRef.current.paused || stateRef.current.reduced) {
          return;
        }
        lastDrawMs = 0;
        rafId = window.requestAnimationFrame(loop);
      };

      wakeBackdropLoopRef.current = wakeLoop;
      const onVisibilityChange = () => {
        if (document.hidden) {
          if (rafId) {
            window.cancelAnimationFrame(rafId);
            rafId = 0;
          }
          lastDrawMs = 0;
        } else {
          wakeLoop();
        }
      };

      document.addEventListener('visibilitychange', onVisibilityChange);
      wakeLoop();

      return () => {
        wakeBackdropLoopRef.current = () => {};
        redrawStaticBackdropRef.current = () => {};
        document.removeEventListener('visibilitychange', onVisibilityChange);
        if (rafId) window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerleave', onPointerLeave);
      };
    }
  }, [mouseX, mouseY, compactViewport]);

  useEffect(() => {
    if (!paused && !reduced) {
      wakeBackdropLoopRef.current();
    }
  }, [paused, reduced]);

  useEffect(() => {
    redrawStaticBackdropRef.current();
  }, [palette, isPlaying, isReader, isGallery]);

  const primary = palette.primary;
  const secondary = palette.secondary;
  const coordText = getOrbitCoord(episodeNumber);
  const cornerTickLine = `rgba(242, 237, 226, ${isReader ? 0.08 : 0.14})`;
  const cornerGoldTick = `rgba(212, 175, 106, ${isReader ? 0.14 : 0.26})`;

  return (
    <div
      ref={backdropRootRef}
      aria-hidden="true"
      data-testid="aperture-backdrop"
      data-atmosphere-orbit={variant}
      data-light-climate={isReader ? 'dawn' : undefined}
      data-backdrop-signature="atelier-shaft-impasto"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0B0A0C] select-none"
    >
      {/* Layer 0：大尺度可见笔触的抽象印象派油画暗墙（256×256 宽刷烘焙 + 交叉溶图） */}
      <AnimatePresence mode="sync">
        {coverUrl && (activeBakedUrl || useFallbackCssBlur) && (
          <motion.div
            key={coverUrl}
            initial={
              reduced
                ? { opacity: activeBakedUrl ? (isReader ? 0.2 : 0.62) : isReader ? 0.46 : 0.84 }
                : { opacity: 0 }
            }
            animate={{
              opacity: activeBakedUrl
                ? isReader
                  ? isPlaying
                    ? 0.28
                    : 0.22
                  : isGallery
                    ? isPlaying
                      ? 0.48
                      : 0.42
                    : isPlaying
                      ? 0.68
                      : 0.6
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
            className="absolute -inset-[10%]"
          >
            {activeBakedUrl ? (
              <img
                src={activeBakedUrl}
                alt=""
                aria-hidden="true"
                decoding="async"
                className="h-full w-full scale-105 object-cover"
              />
            ) : (
              <img
                src={coverUrl}
                alt=""
                aria-hidden="true"
                decoding="async"
                className={`h-full w-full scale-110 object-cover blur-[24px] saturate-[1.4] contrast-[1.08] ${
                  isReader ? 'brightness-[0.36]' : 'brightness-[0.58]'
                }`}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 深暖墨炭非对称压光罩：左侧敞亮留出可见厚涂油画笔触墙，右侧温柔沉入高对比暗部护航文字阅读 */}
      <div
        className="absolute inset-0"
        style={{
          background: isReader
            ? 'radial-gradient(84% 76% at 22% 40%, rgba(11, 10, 12, 0.22) 0%, rgba(11, 10, 12, 0.78) 62%, rgba(9, 8, 10, 0.94) 100%)'
            : isGallery
              ? 'radial-gradient(84% 74% at 50% 18%, rgba(11, 10, 12, 0.16) 0%, rgba(11, 10, 12, 0.7) 64%, rgba(9, 8, 10, 0.91) 100%)'
              : 'radial-gradient(66% 74% at 26% 48%, rgba(11, 10, 12, 0.02) 0%, rgba(11, 10, 12, 0.42) 56%, rgba(9, 8, 10, 0.82) 100%), linear-gradient(96deg, rgba(11, 10, 12, 0.06) 0%, rgba(11, 10, 12, 0.36) 46%, rgba(10, 9, 11, 0.74) 76%, rgba(9, 8, 10, 0.84) 100%)',
        }}
      />

      {/* Layer 1：方向 1 核心 -- 戏剧性「画室斜窗天光柱」（伦勃朗 / 维米尔暗房斜射光架构） */}
      {isReader ? (
        <div className="absolute inset-0 overflow-hidden">
          {/* 1. 开篇清思晨光 */}
          <motion.div
            style={{
              opacity: reduced ? 0.36 : coolDawnOpacity,
              background: `radial-gradient(52% 54% at 20% 24%, rgba(${secondary[0]}, ${secondary[1]}, ${secondary[2]}, 0.36) 0%, rgba(${primary[0]}, ${primary[1]}, ${primary[2]}, 0.14) 56%, transparent 100%)`,
            }}
            className="absolute inset-0"
          />
          {/* 2. 中段暖思斜窗天光柱：随阅读推进缓慢扫过画境 */}
          <motion.div
            style={{
              opacity: reduced ? 0.38 : warmNoonOpacity,
              x: reduced ? 0 : windowBeamX,
              y: reduced ? 0 : windowBeamY,
              rotate: reduced ? -14 : windowBeamRotate,
              background: `linear-gradient(112deg, transparent 10%, rgba(252, 238, 206, 0.11) 24%, rgba(${primary[0]}, ${primary[1]}, ${primary[2]}, 0.24) 36%, transparent 56%)`,
            }}
            className="absolute -inset-[16%] mix-blend-screen"
          />
          {/* 3. 尾声暮色沉降光 */}
          <motion.div
            style={{
              opacity: reduced ? 0.22 : duskAmberOpacity,
              background: `radial-gradient(50% 48% at 26% 74%, rgba(218, 174, 114, 0.3) 0%, rgba(${primary[0]}, ${primary[1]}, ${primary[2]}, 0.16) 52%, transparent 100%)`,
            }}
            className="absolute inset-0"
          />
        </div>
      ) : isGallery ? (
        /* 展厅 /worlds：夜间美术馆顶部双束轨道洗墙光（Gallery Skylight Wash） */
        <div className="absolute inset-0 overflow-hidden mix-blend-screen">
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(64% 38% at 50% -4%, rgba(252, 240, 214, 0.15) 0%, rgba(${primary[0]}, ${primary[1]}, ${primary[2]}, 0.2) 44%, transparent 78%)`,
            }}
          />
          <div
            className="absolute -inset-x-[10%] -top-[8%] bottom-0"
            style={{
              background: `conic-gradient(from 156deg at 32% -6%, transparent 0deg, rgba(252, 238, 208, 0.1) 18deg, rgba(${primary[0]}, ${primary[1]}, ${primary[2]}, 0.08) 32deg, transparent 52deg, transparent 360deg)`,
              WebkitMaskImage: 'linear-gradient(180deg, #000 0%, #000 42%, transparent 86%)',
              maskImage: 'linear-gradient(180deg, #000 0%, #000 42%, transparent 86%)',
            }}
          />
        </div>
      ) : (
        /* 首页 /：极具戏剧张力的画室左上方 28° 斜窗天光柱（移动端与全屏遮罩态静态保帧，避免超视口 mix-blend-screen 过载） */
        <div
          data-testid="atelier-light-shaft"
          className="absolute inset-0 overflow-hidden mix-blend-screen"
        >
          {/* 宽幅主天光锥：从左上方高窗斜切洒向油画主舞台 */}
          <motion.div
            animate={
              reduced || compactViewport || paused
                ? { opacity: isPlaying ? 0.94 : 0.86, rotate: 0 }
                : {
                    opacity: isPlaying ? [0.84, 1, 0.84] : [0.76, 0.92, 0.76],
                    rotate: [-1.2, 1.1, -1.2],
                  }
            }
            transition={
              reduced || compactViewport || paused
                ? { duration: 0.01 }
                : { duration: 11.5, repeat: Infinity, ease: 'easeInOut' }
            }
            style={{
              transformOrigin: '14% -6%',
              background: `conic-gradient(from 141deg at 14% -8%, transparent 0deg, rgba(255, 244, 218, 0.04) 8deg, rgba(255, 242, 210, 0.17) 18deg, rgba(${primary[0]}, ${primary[1]}, ${primary[2]}, 0.2) 27deg, rgba(255, 242, 210, 0.08) 36deg, transparent 48deg, transparent 360deg)`,
            }}
            className="absolute -inset-[14%] will-change-transform"
          />

          {/* 细微副窗格透光肋：赋予光柱真实的百叶/高窗立体空气层次，绝不刺眼 */}
          <motion.div
            animate={
              reduced || compactViewport || paused
                ? { opacity: isPlaying ? 0.72 : 0.58, x: '0%' }
                : {
                    opacity: isPlaying ? [0.58, 0.82, 0.58] : [0.46, 0.68, 0.46],
                    x: ['-0.8%', '1%', '-0.8%'],
                  }
            }
            transition={
              reduced || compactViewport || paused
                ? { duration: 0.01 }
                : { duration: 9.2, repeat: Infinity, ease: 'easeInOut' }
            }
            style={{
              transformOrigin: '16% -6%',
              background: `conic-gradient(from 147deg at 17% -8%, transparent 0deg, rgba(255, 248, 230, 0.14) 5deg, transparent 11deg, rgba(${secondary[0]}, ${secondary[1]}, ${secondary[2]}, 0.11) 16deg, transparent 24deg, transparent 360deg)`,
            }}
            className="absolute -inset-[12%] will-change-transform"
          />

          {/* 画作核心暖光托池（呼应油画本身的主次色温） */}
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(46% 52% at 28% 48%, rgba(${primary[0]}, ${primary[1]}, ${primary[2]}, 0.26) 0%, rgba(244, 214, 158, 0.08) 46%, transparent 74%)`,
            }}
          />
        </div>
      )}

      {/* 单击左上角 Logo 校准时的暗房柔光呼吸脉动 */}
      {isCinema && recalibrateKey > 0 && !reduced && (
        <motion.div
          key={`recal-glow-${recalibrateKey}`}
          initial={{ opacity: 0.46, scale: 0.96 }}
          animate={{ opacity: 0, scale: 1.06 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 mix-blend-screen"
          style={{
            background: `radial-gradient(56% 52% at 32% 48%, ${rgbStr(primary, 0.34)} 0%, rgba(232, 198, 138, 0.18) 48%, transparent 76%)`,
          }}
        />
      )}

      {/* 暗房细亚麻油画布微织纹：一次性离屏平铺，赋予暗房背景真实的画布肌理手感 */}
      {linenTextureUrl && (
        <div
          data-testid="linen-canvas-weave"
          className="absolute inset-0"
          style={{
            backgroundImage: `url(${linenTextureUrl})`,
            backgroundRepeat: 'repeat',
            backgroundSize: '96px 96px',
            mixBlendMode: 'soft-light',
            opacity: isReader ? 0.095 : 0.145,
          }}
        />
      )}

      {/* Layer 2：方向 3 配合 -- 慢流印象派色光暗流 + 穿光显影暖金浮尘 Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Layer 3：极远四角暗房取景微折角（彻底避让画作与文字区；精密架构网格收归 arch 透视） */}
      <motion.svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        style={reduced ? undefined : { x: reticleX, y: reticleY }}
        className="absolute -inset-4 h-[calc(100%+2rem)] w-[calc(100%+2rem)]"
      >
        <g fill="none">
          <path d="M 64 104 L 64 90 L 78 90" stroke={cornerGoldTick} strokeWidth="0.9" />
          <path d="M 1376 104 L 1376 90 L 1362 90" stroke={cornerTickLine} strokeWidth="0.9" />
          <path d="M 64 762 L 64 776 L 78 776" stroke={cornerTickLine} strokeWidth="0.9" />
          <path d="M 1376 762 L 1376 776 L 1362 776" stroke={cornerGoldTick} strokeWidth="0.9" />
        </g>
      </motion.svg>

      {/* 右上角内侧极克制光学经纬坐标水印（仅首页宽屏可见） */}
      {isCinema && (
        <div className="fixed top-[92px] right-[72px] hidden font-num-tabular text-[10px] tracking-[0.24em] text-[#F2EDE2]/28 xl:block">
          {String(episodeNumber).padStart(2, '0')} / {String(Math.max(1, totalEpisodes)).padStart(2, '0')} · {coordText}
        </div>
      )}
    </div>
  );
});
