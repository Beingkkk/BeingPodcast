import { useReducedMotion } from 'motion/react';
import { memo, useEffect, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext';
import {
  createBokehDotSprite,
  createImpastoStrokeSprite,
  createRadialGlowSprite,
} from '../lib/blurBackdrop';
import {
  buildFallbackEdgeColors,
  DEFAULT_STUDY_PALETTE,
  type CoverEdgeColors,
  type CoverPalette,
  type RgbTuple,
} from '../lib/coverPalette';
import {
  getTargetCanvasDpr,
  isCompactViewportOrTouch,
} from '../lib/perfProfile';

export type RhythmLightMode = 'idle' | 'music' | 'narration';

interface RhythmLightStageProps {
  mode: RhythmLightMode;
  active: boolean;
  palette?: CoverPalette;
  edgeColors?: CoverEdgeColors;
  scope?: 'spread' | 'cinema';
  coverElRef: React.RefObject<HTMLElement | null>;
  vinylElRef?: React.RefObject<HTMLElement | null>;
  cssTargetRef?: React.RefObject<HTMLElement | null>;
  className?: string;
}

interface BeatRipple {
  x: number;
  y: number;
  startR: number;
  maxR: number;
  age: number;
  life: number;
  strength: number;
  warm: boolean;
}

interface LightMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  life: number;
  alpha: number;
  kind: 'gold' | 'warm' | 'primary';
}

interface ImpastoDab {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  baseW: number;
  baseH: number;
  age: number;
  life: number;
  alpha: number;
  anchorIdx: number;
}

const CHAMPAGNE_RGB: RgbTuple = [246, 224, 178];
const IVORY_RGB: RgbTuple = [252, 247, 234];

function mixRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function rgba(c: RgbTuple, a: number): string {
  const clamped = Math.max(0, Math.min(1, a));
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${clamped.toFixed(4)})`;
}

/**
 * 暗房双主角声画舞台画布：
 * - 音乐态（music）：黑胶碟片的「光与星尘」-- 柔焦椭圆光束、重拍香槟涟漪与切线微光金尘；
 * - 朗读态（narration）：印象派厚涂油画的「笔触与呼吸」-- 12 锚点四边真色厚涂短笔触群、微光颜料脊线与语流点彩逸散（零金光、零亮框）；
 * - 60fps 仅更新 Canvas 与 CSS 变量，绝不触发 React 重渲染；边缘柔焦渐隐防裁切；暂停平滑收拢停转。
 */
export const RhythmLightStage = memo(function RhythmLightStage({
  mode,
  active,
  palette = DEFAULT_STUDY_PALETTE,
  edgeColors,
  scope = 'spread',
  coverElRef,
  vinylElRef,
  cssTargetRef,
  className = '',
}: RhythmLightStageProps) {
  const reduced = useReducedMotion();
  const { sampleAudioRhythm } = usePlayer();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const resolvedEdges = edgeColors || buildFallbackEdgeColors(palette);

  const propsRef = useRef({
    mode,
    active,
    palette,
    edgeColors: resolvedEdges,
    scope,
    reduced: Boolean(reduced),
  });
  propsRef.current = {
    mode,
    active,
    palette,
    edgeColors: resolvedEdges,
    scope,
    reduced: Boolean(reduced),
  };

  const wakeLoopRef = useRef<() => void>(() => {});
  const drawReducedRef = useRef<() => void>(() => {});
  const scheduleGeoRefreshRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    // 柔焦光弧与厚涂油画笔触在移动 1x / 桌面 1.5x 下肉眼无损且大幅减轻高分屏 GPU 填充负担
    let dpr = getTargetCanvasDpr(1, 1.5);
    let compactMode = isCompactViewportOrTouch();
    let featherMaskGrad: CanvasGradient | null = null;
    let featherScaleY = 1;
    let featherRx = 1;
    let cachedGeo: {
      cover: { x: number; y: number; w: number; h: number };
      vinyl: { cx: number; cy: number; r: number };
    } | null = null;
    const geoTimers: number[] = [];

    const measureGeometryNow = () => {
      const canvasRect = canvas.getBoundingClientRect();
      const fallbackW = width || canvasRect.width || 560;
      const fallbackH = height || canvasRect.height || 520;

      const coverEl = coverElRef.current;
      const coverRect = coverEl?.getBoundingClientRect();
      const cover =
        coverRect && coverRect.width > 10 && coverRect.height > 10
          ? {
              x: coverRect.left - canvasRect.left,
              y: coverRect.top - canvasRect.top,
              w: coverRect.width,
              h: coverRect.height,
            }
          : {
              x: fallbackW * 0.24,
              y: fallbackH * 0.22,
              w: fallbackW * 0.44,
              h: fallbackW * 0.44,
            };

      const vinylEl = vinylElRef?.current;
      const vinylRect = vinylEl?.getBoundingClientRect();
      const vinyl =
        vinylRect && vinylRect.width > 10 && vinylRect.height > 10
          ? {
              cx: vinylRect.left - canvasRect.left + vinylRect.width * 0.5,
              cy: vinylRect.top - canvasRect.top + vinylRect.height * 0.5,
              r: Math.min(vinylRect.width, vinylRect.height) * 0.5,
            }
          : {
              cx: cover.x + cover.w * 0.88,
              cy: cover.y + cover.h * 0.5,
              r: cover.h * 0.46,
            };

      cachedGeo = { cover, vinyl };
      return cachedGeo;
    };

    const scheduleGeometryRefresh = () => {
      while (geoTimers.length > 0) {
        const id = geoTimers.pop();
        if (id) window.clearTimeout(id);
      }
      if (width > 0 && height > 0) {
        measureGeometryNow();
      }
      // 跟随黑胶 500ms 滑出/收拢过渡仅在 3 个采样点刷新几何，稳态 60fps 期间 0 次回流
      for (const delay of [180, 360, 560]) {
        geoTimers.push(
          window.setTimeout(() => {
            if (width > 0 && height > 0) {
              measureGeometryNow();
            }
          }, delay)
        );
      }
    };
    scheduleGeoRefreshRef.current = scheduleGeometryRefresh;

    const rebuildFeatherMask = () => {
      if (!width || !height) {
        featherMaskGrad = null;
        return;
      }
      featherRx = Math.max(1, width * 0.5);
      featherScaleY = (height * 0.5) / featherRx;
      const mask = ctx.createRadialGradient(0, 0, featherRx * 0.62, 0, 0, featherRx * 0.99);
      mask.addColorStop(0, 'rgba(0, 0, 0, 1)');
      mask.addColorStop(0.74, 'rgba(0, 0, 0, 0.92)');
      mask.addColorStop(1, 'rgba(0, 0, 0, 0)');
      featherMaskGrad = mask;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        width = 0;
        height = 0;
        cachedGeo = null;
        return;
      }
      const nextCompact = isCompactViewportOrTouch();
      const nextDpr = getTargetCanvasDpr(1, 1.5);
      const sizeChanged =
        Math.abs(rect.width - width) > 0.5 ||
        Math.abs(rect.height - height) > 0.5 ||
        nextDpr !== dpr;
      compactMode = nextCompact;
      if (sizeChanged) {
        width = rect.width;
        height = rect.height;
        dpr = nextDpr;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        rebuildFeatherMask();
      }
      measureGeometryNow();
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    window.addEventListener('resize', resize, { passive: true });

    // 预烘焙柔焦微光尘、主光海与厚涂笔触离屏图章缓存（仅当 palette / edgeColors 变化时重建，零每帧渐变分配）
    let cachedMusicPalKey = '';
    let goldMoteSprite: HTMLCanvasElement | null = null;
    let warmMoteSprite: HTMLCanvasElement | null = null;
    let primaryMoteSprite: HTMLCanvasElement | null = null;
    let musicWashPrimarySprite: HTMLCanvasElement | null = null;
    let musicWashSecondarySprite: HTMLCanvasElement | null = null;
    let musicRimSprite: HTMLCanvasElement | null = null;

    const ensureMusicSprites = (pal: CoverPalette) => {
      const key = `${pal.primary.join(',')}|${pal.secondary.join(',')}`;
      if (key === cachedMusicPalKey) return;
      cachedMusicPalKey = key;
      const primaryWarm = mixRgb(pal.primary, CHAMPAGNE_RGB, 0.34);
      const brightGold = mixRgb(CHAMPAGNE_RGB, IVORY_RGB, 0.44);
      goldMoteSprite = createBokehDotSprite(brightGold, IVORY_RGB, 40);
      warmMoteSprite = createBokehDotSprite(primaryWarm, IVORY_RGB, 40);
      primaryMoteSprite = createBokehDotSprite(pal.primary, IVORY_RGB, 40);
      musicWashPrimarySprite = createRadialGlowSprite(primaryWarm, 128, [
        [0, 1],
        [0.42, 0.52],
        [0.74, 0.18],
        [1, 0],
      ]);
      musicWashSecondarySprite = createRadialGlowSprite(pal.secondary, 96, [
        [0, 0.72],
        [0.56, 0.28],
        [1, 0],
      ]);
      musicRimSprite = createRadialGlowSprite(brightGold, 128, [
        [0, 0],
        [0.68, 0],
        [0.82, 0.92],
        [0.92, 0.42],
        [1, 0],
      ]);
    };

    let cachedEdgeKey = '';
    let pigmentSprites: Array<HTMLCanvasElement | null> = [];
    let broadStrokeSprites: Array<HTMLCanvasElement | null> = [];
    let dabStrokeSprites: Array<HTMLCanvasElement | null> = [];
    const ensurePigmentSprites = (edges: CoverEdgeColors) => {
      const ring: RgbTuple[] = [
        edges.top[0],
        edges.top[1],
        edges.top[2],
        edges.right[0],
        edges.right[1],
        edges.right[2],
        edges.bottom[0],
        edges.bottom[1],
        edges.bottom[2],
        edges.left[0],
        edges.left[1],
        edges.left[2],
      ];
      const key = ring.map((c) => `${c[0]},${c[1]},${c[2]}`).join('|');
      if (key === cachedEdgeKey) return;
      cachedEdgeKey = key;
      pigmentSprites = ring.map((col) =>
        createRadialGlowSprite(col, 64, [
          [0, 1],
          [0.52, 0.42],
          [0.84, 0.1],
          [1, 0],
        ])
      );
      broadStrokeSprites = ring.map((col, idx) =>
        createImpastoStrokeSprite(col, {
          width: 120,
          height: 74,
          seed: 3109 + idx * 197,
          variant: 'broad',
        })
      );
      dabStrokeSprites = ring.map((col, idx) =>
        createImpastoStrokeSprite(col, {
          width: 96,
          height: 58,
          seed: 7321 + idx * 251,
          variant: 'dab',
        })
      );
    };

    const ripples: BeatRipple[] = [];
    const motes: LightMote[] = [];
    const dabs: ImpastoDab[] = [];

    let rafId = 0;
    let lastNowMs = 0;
    let lastDrawMs = 0;
    let phase = 0;
    let musicBlend = mode === 'music' && active ? 1 : 0;
    let narrationBlend = mode === 'narration' && active ? 1 : 0;
    let lastMoteEmitMs = 0;
    let lastDabEmitMs = 0;
    let seed = 1337;

    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const setCssVars = (energy: number, beat: number, sheenDeg: number, voice: number) => {
      const target = cssTargetRef?.current;
      if (!target) return;
      target.style.setProperty('--rhythm-energy', energy.toFixed(3));
      target.style.setProperty('--rhythm-beat', beat.toFixed(3));
      target.style.setProperty('--rhythm-sheen-deg', `${sheenDeg.toFixed(2)}deg`);
      target.style.setProperty('--rhythm-voice', voice.toFixed(3));
    };

    // 在扩展画布最外沿做柔和椭圆渐隐兜底（复用 resize 阶段缓存的渐变，零每帧分配）
    const applyEdgeSafetyFeather = () => {
      if (!width || !height || !featherMaskGrad) return;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      ctx.translate(width * 0.5, height * 0.5);
      ctx.scale(1, featherScaleY);
      ctx.fillStyle = featherMaskGrad;
      ctx.fillRect(-featherRx, -featherRx, featherRx * 2, featherRx * 2);
      ctx.restore();
    };

    // 生成 12 个贴合画作上／右／下／左四边的真实颜料锚点（含切向方向供厚涂笔触斜扫排列）
    const buildEdgeAnchors = (
      cover: { x: number; y: number; w: number; h: number },
      edges: CoverEdgeColors
    ) => {
      const fractions = [0.16, 0.5, 0.84];
      const anchors: Array<{
        x: number;
        y: number;
        nx: number;
        ny: number;
        tx: number;
        ty: number;
        baseAngle: number;
        color: RgbTuple;
        phaseOff: number;
      }> = [];

      for (let i = 0; i < 3; i += 1) {
        const f = fractions[i];
        anchors.push({
          x: cover.x + cover.w * f,
          y: cover.y,
          nx: (f - 0.5) * 0.22,
          ny: -1,
          tx: 1,
          ty: 0,
          baseAngle: (i % 2 === 0 ? -0.26 : 0.22) + (f - 0.5) * 0.16,
          color: edges.top[i],
          phaseOff: i * 1.15,
        });
      }
      for (let i = 0; i < 3; i += 1) {
        const f = fractions[i];
        anchors.push({
          x: cover.x + cover.w,
          y: cover.y + cover.h * f,
          nx: 1,
          ny: (f - 0.5) * 0.22,
          tx: 0,
          ty: 1,
          baseAngle: Math.PI * 0.5 + (i % 2 === 0 ? -0.28 : 0.24) + (f - 0.5) * 0.16,
          color: edges.right[i],
          phaseOff: 3.4 + i * 1.12,
        });
      }
      for (let i = 0; i < 3; i += 1) {
        const f = fractions[i];
        anchors.push({
          x: cover.x + cover.w * f,
          y: cover.y + cover.h,
          nx: (f - 0.5) * 0.22,
          ny: 1,
          tx: 1,
          ty: 0,
          baseAngle: (i % 2 === 0 ? 0.24 : -0.25) - (f - 0.5) * 0.16,
          color: edges.bottom[i],
          phaseOff: 6.7 + i * 1.18,
        });
      }
      for (let i = 0; i < 3; i += 1) {
        const f = fractions[i];
        anchors.push({
          x: cover.x,
          y: cover.y + cover.h * f,
          nx: -1,
          ny: (f - 0.5) * 0.22,
          tx: 0,
          ty: 1,
          baseAngle: Math.PI * 0.5 + (i % 2 === 0 ? 0.25 : -0.26) - (f - 0.5) * 0.16,
          color: edges.left[i],
          phaseOff: 10.1 + i * 1.09,
        });
      }
      return anchors;
    };

    const drawStaticReducedFrame = () => {
      resize();
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);
      const { mode: curMode, active: isAct, palette: pal, edgeColors: edges } = propsRef.current;
      if (!isAct || curMode === 'idle') {
        setCssVars(0, 0, 0, 0);
        return;
      }

      const { cover, vinyl } = cachedGeo || measureGeometryNow();
      if (curMode === 'music') {
        const primaryWarm = mixRgb(pal.primary, CHAMPAGNE_RGB, 0.32);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const grad = ctx.createRadialGradient(
          vinyl.cx + vinyl.r * 0.24,
          vinyl.cy,
          vinyl.r * 0.25,
          vinyl.cx + vinyl.r * 0.2,
          vinyl.cy,
          vinyl.r * 1.75
        );
        grad.addColorStop(0, rgba(primaryWarm, 0.36));
        grad.addColorStop(0.52, rgba(pal.secondary, 0.14));
        grad.addColorStop(1, rgba(pal.primary, 0));
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
        setCssVars(0.35, 0.22, 0, 0);
      } else {
        // 朗读无障碍静态单帧：贴边油彩底晕 + 连绵紧咬画框的静态厚涂短笔触，零黑缝、零金光
        const anchors = buildEdgeAnchors(cover, edges);
        ensurePigmentSprites(edges);
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < anchors.length; i += 1) {
          const anc = anchors[i];
          const wash = pigmentSprites[i];
          if (wash) {
            const bx = anc.x + anc.nx * cover.w * 0.03;
            const by = anc.y + anc.ny * cover.h * 0.03;
            const r = cover.w * 0.3;
            ctx.globalAlpha = 0.2;
            ctx.drawImage(wash, bx - r, by - r, r * 2, r * 2);
          }
          const stroke = broadStrokeSprites[i];
          if (stroke) {
            for (let s = 0; s < 2; s += 1) {
              const offsetT = (s === 0 ? -0.1 : 0.1) * cover.w;
              const sx = anc.x + anc.nx * cover.w * 0.018 + anc.tx * offsetT;
              const sy = anc.y + anc.ny * cover.h * 0.018 + anc.ty * offsetT;
              const sw = cover.w * (s === 0 ? 0.34 : 0.27);
              const sh = cover.w * (s === 0 ? 0.21 : 0.17);
              ctx.save();
              ctx.translate(sx, sy);
              ctx.rotate(anc.baseAngle + (s === 0 ? -0.14 : 0.22));
              ctx.globalAlpha = s === 0 ? 0.42 : 0.32;
              ctx.drawImage(stroke, -sw * 0.5, -sh * 0.5, sw, sh);
              ctx.restore();
            }
          }
        }
        ctx.globalAlpha = 1;
        ctx.restore();
        setCssVars(0, 0, 0, 0.32);
      }

      applyEdgeSafetyFeather();
    };

    const drawMusicSpill = (
      vinyl: { cx: number; cy: number; r: number },
      blend: number,
      bass: number,
      mid: number,
      high: number,
      beatPulse: number,
      beatTrigger: boolean,
      energy: number,
      pal: CoverPalette,
      dtSec: number,
      nowMs: number,
      isCinema: boolean
    ) => {
      const intensityScale = isCinema ? 0.96 : 1.08;
      const primaryWarm = mixRgb(pal.primary, CHAMPAGNE_RGB, 0.34);
      const brightGold = mixRgb(CHAMPAGNE_RGB, IVORY_RGB, 0.44);
      ensureMusicSprites(pal);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // 1. 宽幅柔焦主光海：直接复用预烘焙离屏光斑图章（零每帧 createRadialGradient 与全画布 fillRect）
      const washR = vinyl.r * (1.72 + energy * 0.36 + beatPulse * 0.34);
      const washCx = vinyl.cx + vinyl.r * (0.24 + beatPulse * 0.08);
      if (musicWashPrimarySprite) {
        ctx.globalAlpha = Math.min(
          1,
          (0.28 + mid * 0.22 + beatPulse * 0.26) * blend * intensityScale
        );
        ctx.drawImage(musicWashPrimarySprite, washCx - washR, vinyl.cy - washR, washR * 2, washR * 2);
      }
      if (musicWashSecondarySprite) {
        const secR = washR * 1.06;
        ctx.globalAlpha = Math.min(
          1,
          (0.11 + bass * 0.14 + energy * 0.09) * blend * intensityScale
        );
        ctx.drawImage(
          musicWashSecondarySprite,
          washCx - secR,
          vinyl.cy - secR,
          secR * 2,
          secR * 2
        );
      }
      ctx.globalAlpha = 1;

      // 2. 方向 A 核心：紧贴黑胶外缘曲率流转的 3 道无硬边「印象派冷暖融光弧」
      // 彻底去除离散划痕线条，用三层柔和叠色宽弧演绎莫奈水面霞光般的温润流动
      const luminousArcs: Array<{
        rMul: number;
        span: number;
        centerAngle: number;
        driftAmp: number;
        speed: number;
        band: number;
        colorA: RgbTuple;
        colorB: RgbTuple;
        widthMul: number;
        baseAlpha: number;
      }> = [
        {
          rMul: 1.07 + bass * 0.045 + beatPulse * 0.03,
          span: 1.48,
          centerAngle: -0.22,
          driftAmp: 0.24,
          speed: 0.32,
          band: bass * 0.65 + mid * 0.35,
          colorA: primaryWarm,
          colorB: brightGold,
          widthMul: 0.24,
          baseAlpha: 0.14,
        },
        {
          rMul: 1.18 + mid * 0.055 + beatPulse * 0.025,
          span: 1.32,
          centerAngle: 0.34,
          driftAmp: 0.28,
          speed: -0.24,
          band: mid * 0.7 + high * 0.3,
          colorA: pal.secondary,
          colorB: pal.primary,
          widthMul: 0.22,
          baseAlpha: 0.12,
        },
        {
          rMul: 1.29 + high * 0.05 + energy * 0.03,
          span: 1.06,
          centerAngle: -0.06,
          driftAmp: 0.32,
          speed: 0.2,
          band: high * 0.6 + energy * 0.4,
          colorA: brightGold,
          colorB: pal.secondary,
          widthMul: 0.16,
          baseAlpha: 0.095,
        },
      ];

      ctx.lineCap = 'round';
      for (let i = 0; i < luminousArcs.length; i += 1) {
        const arc = luminousArcs[i];
        const centerA = arc.centerAngle + Math.sin(phase * arc.speed + i * 2.1) * arc.driftAmp;
        const startA = centerA - arc.span * 0.5;
        const endA = centerA + arc.span * 0.5;
        const arcR = vinyl.r * arc.rMul;
        const x0 = vinyl.cx + Math.cos(startA) * arcR;
        const y0 = vinyl.cy + Math.sin(startA) * arcR;
        const x1 = vinyl.cx + Math.cos(endA) * arcR;
        const y1 = vinyl.cy + Math.sin(endA) * arcR;
        const peakAlpha = Math.min(
          1,
          (arc.baseAlpha + arc.band * 0.14 + beatPulse * 0.08) * blend * intensityScale
        );
        if (peakAlpha <= 0.004) continue;

        // 叠画 2 层由宽至细的无硬边柔焦色光弧（保持同等柔和漫散并减少 33% 粗弧光栅化开销）
        const bloomPasses: Array<[number, number]> = [
          [arc.widthMul * 1.28, 0.44],
          [arc.widthMul * 0.44, 0.78],
        ];
        for (const [wRatio, aMul] of bloomPasses) {
          const grad = ctx.createLinearGradient(x0, y0, x1, y1);
          const a = peakAlpha * aMul;
          grad.addColorStop(0, rgba(arc.colorA, 0));
          grad.addColorStop(0.26, rgba(arc.colorA, a * 0.82));
          grad.addColorStop(0.54, rgba(arc.colorB, a));
          grad.addColorStop(0.8, rgba(arc.colorA, a * 0.72));
          grad.addColorStop(1, rgba(arc.colorB, 0));

          ctx.beginPath();
          ctx.arc(vinyl.cx, vinyl.cy, arcR, startA, endA);
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(4, vinyl.r * wRatio);
          ctx.stroke();
        }
      }

      // 3. 外露黑胶香槟银缘的实时节拍光环（复用预烘焙光环图章）
      const rimGlowAlpha = Math.min(
        1,
        (0.18 + bass * 0.2 + beatPulse * 0.38) * blend * intensityScale
      );
      const rimOuter = vinyl.r * (1.22 + beatPulse * 0.16);
      if (musicRimSprite && rimGlowAlpha > 0.004) {
        ctx.globalAlpha = rimGlowAlpha;
        ctx.drawImage(
          musicRimSprite,
          vinyl.cx - rimOuter,
          vinyl.cy - rimOuter,
          rimOuter * 2,
          rimOuter * 2
        );
        ctx.globalAlpha = 1;
      }

      // 4. 重拍触发克制扩散光学细涟漪与极少量柔焦微光尘（上限 <= 12 颗，纯净不杂乱）
      if (beatTrigger && blend > 0.4) {
        if (ripples.length < 3) {
          ripples.push({
            x: vinyl.cx,
            y: vinyl.cy,
            startR: vinyl.r * 1.0,
            maxR: vinyl.r * (1.5 + beatPulse * 0.2),
            age: 0,
            life: 1.08 + nextRand() * 0.24,
            strength: 0.44 + beatPulse * 0.34,
            warm: nextRand() > 0.35,
          });
        }

        const emitCount = isCinema ? 1 : 2;
        const maxMotes = compactMode ? 8 : 12;
        for (let k = 0; k < emitCount && motes.length < maxMotes; k += 1) {
          const a = -Math.PI * 0.48 + nextRand() * (Math.PI * 0.96);
          const spawnR = vinyl.r * (1.02 + nextRand() * 0.06);
          const rx = Math.cos(a);
          const ry = Math.sin(a);
          const tx = -ry;
          const ty = rx;
          const speed = 13 + nextRand() * 18 + beatPulse * 14;
          motes.push({
            x: vinyl.cx + rx * spawnR,
            y: vinyl.cy + ry * spawnR,
            vx: rx * speed * 0.65 + tx * speed * 0.4,
            vy: ry * speed * 0.65 + ty * speed * 0.4 - 3,
            radius: 1.2 + nextRand() * 1.5,
            age: 0,
            life: 1.65 + nextRand() * 1.15,
            alpha: (0.34 + nextRand() * 0.26) * intensityScale,
            kind: k % 2 === 0 ? 'gold' : 'warm',
          });
        }
        lastMoteEmitMs = nowMs;
      } else if (
        blend > 0.55 &&
        high > 0.32 &&
        nowMs - lastMoteEmitMs > 320 &&
        motes.length < (compactMode ? 7 : 10)
      ) {
        lastMoteEmitMs = nowMs;
        const a = -Math.PI * 0.46 + nextRand() * (Math.PI * 0.92);
        const rx = Math.cos(a);
        const ry = Math.sin(a);
        const speed = 10 + nextRand() * 14;
        motes.push({
          x: vinyl.cx + rx * vinyl.r * 1.03,
          y: vinyl.cy + ry * vinyl.r * 1.03,
          vx: rx * speed - ry * speed * 0.25,
          vy: ry * speed + rx * speed * 0.25 - 2,
          radius: 1.0 + nextRand() * 1.2,
          age: 0,
          life: 1.5 + nextRand() * 0.95,
          alpha: (0.24 + high * 0.26) * intensityScale,
          kind: nextRand() > 0.45 ? 'gold' : 'primary',
        });
      }

      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        rp.age += dtSec;
        if (rp.age >= rp.life) {
          ripples.splice(i, 1);
          continue;
        }
        const p = rp.age / rp.life;
        const ease = 1 - Math.pow(1 - p, 3);
        const curR = rp.startR + (rp.maxR - rp.startR) * ease;
        const fade = Math.pow(1 - p, 1.85) * rp.strength * blend * intensityScale;
        const col = rp.warm ? brightGold : primaryWarm;

        ctx.beginPath();
        ctx.arc(rp.x, rp.y, curR, -Math.PI * 0.62, Math.PI * 0.62);
        ctx.strokeStyle = rgba(col, fade * 0.28);
        ctx.lineWidth = 4.2 * (1 - p * 0.4);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(rp.x, rp.y, curR, -Math.PI * 0.62, Math.PI * 0.62);
        ctx.strokeStyle = rgba(IVORY_RGB, fade * 0.22);
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // 渲染极少量温润柔焦微光尘（纯柔圆散景，零尖锐线条）
      for (let i = motes.length - 1; i >= 0; i -= 1) {
        const m = motes[i];
        m.age += dtSec;
        if (m.age >= m.life) {
          motes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dtSec;
        m.y += m.vy * dtSec;
        m.vx *= Math.pow(0.58, dtSec);
        m.vy *= Math.pow(0.68, dtSec);

        const p = m.age / m.life;
        const env = Math.sin(Math.min(1, p / 0.22) * Math.PI * 0.5) * Math.pow(1 - p, 1.45);
        const alpha = Math.min(1, m.alpha * env * Math.max(0.25, blend));
        if (alpha <= 0.004) continue;

        const haloR = m.radius * 4.8;
        const sprite =
          m.kind === 'gold'
            ? goldMoteSprite
            : m.kind === 'warm'
              ? warmMoteSprite
              : primaryMoteSprite;
        if (sprite) {
          ctx.globalAlpha = alpha;
          ctx.drawImage(sprite, m.x - haloR, m.y - haloR, haloR * 2, haloR * 2);
        }
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    };

    /**
     * 朗读态：「四边真色厚涂短笔触呼吸（Impasto Brush Spill）」
     * 彻底告别水彩圆雾与金色亮框，以每幅油画四条真实边缘采样色刷出定向猪鬃/刮刀短笔触，
     * 随人声语流缓慢推展显影、停顿温柔回落，与音乐黑胶香槟顶光形成「一笔一光」材质对照。
     */
    const drawImpastoBrushSpill = (
      cover: { x: number; y: number; w: number; h: number },
      blend: number,
      voiceLevel: number,
      voiceCadence: number,
      speechPeak: number,
      edges: CoverEdgeColors,
      dtSec: number,
      nowMs: number
    ) => {
      const anchors = buildEdgeAnchors(cover, edges);
      const tide = voiceCadence * 0.6 + voiceLevel * 0.4;
      ensurePigmentSprites(edges);

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';

      // 1. 贴边油彩柔润底托：紧贴画作四边自然浸润暗房，彻底消除画框与笔触间的漂浮黑缝
      for (let i = 0; i < anchors.length; i += 1) {
        const anc = anchors[i];
        const wash = pigmentSprites[i];
        if (!wash) continue;
        const slowWave = Math.sin(phase * 0.42 + anc.phaseOff);
        const bleedDist = cover.w * (0.012 + voiceCadence * 0.065 + slowWave * 0.012);
        const bx = anc.x + anc.nx * bleedDist;
        const by = anc.y + anc.ny * bleedDist;
        const r = cover.w * (0.28 + voiceCadence * 0.1 + voiceLevel * 0.055);

        ctx.globalAlpha = Math.min(1, (0.14 + tide * 0.18) * blend);
        ctx.drawImage(wash, bx - r, by - r, r * 2, r * 2);
      }

      // 2. 核心层：紧咬画框四边连绵叠压的 36 笔印象派厚涂笔触（每锚点 2 笔贴边密接主笔触 + 1 笔外沿柔和叠色短触）
      for (let i = 0; i < anchors.length; i += 1) {
        const anc = anchors[i];
        const broad = broadStrokeSprites[i];
        const dab = dabStrokeSprites[i];
        if (!broad) continue;

        const waveA = Math.sin(phase * 0.56 + anc.phaseOff);
        const waveB = Math.cos(phase * 0.44 + anc.phaseOff * 1.45);
        const breathe = 0.5 + 0.5 * waveA;

        // 紧贴画框四边交错铺满的两笔密接主笔触（中心略贴边线，颜料毛边直接从画框内生长溢出）
        for (let pair = 0; pair < 2; pair += 1) {
          const sideSign = pair === 0 ? -1 : 1;
          const pairPhase = pair === 0 ? breathe : 1 - breathe;
          const reach =
            cover.w *
            (-0.004 + pair * 0.012 + voiceCadence * 0.048 + voiceLevel * 0.028 + pairPhase * 0.018);
          const slide = cover.w * (sideSign * 0.095 + waveB * 0.022);
          const mx = anc.x + anc.nx * reach + anc.tx * slide;
          const my = anc.y + anc.ny * reach + anc.ty * slide;
          const mainW = cover.w * ((pair === 0 ? 0.34 : 0.29) + voiceCadence * 0.08 + voiceLevel * 0.05);
          const mainH = cover.w * ((pair === 0 ? 0.21 : 0.185) + voiceLevel * 0.04);
          const mainAngle =
            anc.baseAngle + sideSign * (0.18 + (i % 3) * 0.06) + waveB * 0.065;
          const mainAlpha = Math.min(1, (0.28 + tide * 0.3 + speechPeak * 0.08) * blend);

          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(mainAngle);
          ctx.globalAlpha = mainAlpha;
          ctx.drawImage(broad, -mainW * 0.5, -mainH * 0.5, mainW, mainH);
          ctx.restore();
        }

        // 外沿柔收叠色短笔触：与主笔触半叠交融，随语流轻推形成毛糙起伏的厚涂画边
        if (dab) {
          const reachSub =
            cover.w * (0.026 + voiceCadence * 0.072 + voiceLevel * 0.042 + (1 - breathe) * 0.02);
          const slideSub = cover.w * (i % 2 === 0 ? 0.032 : -0.032) - cover.w * waveB * 0.025;
          const sx = anc.x + anc.nx * reachSub + anc.tx * slideSub;
          const sy = anc.y + anc.ny * reachSub + anc.ty * slideSub;
          const subW = cover.w * (0.24 + voiceLevel * 0.065 + speechPeak * 0.035);
          const subH = cover.w * (0.145 + voiceCadence * 0.032);
          const subAngle = anc.baseAngle + (i % 2 === 0 ? 0.32 : -0.3) + waveA * 0.06;
          const subAlpha = Math.min(1, (0.18 + tide * 0.24 + speechPeak * 0.1) * blend);

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(subAngle);
          ctx.globalAlpha = subAlpha;
          ctx.drawImage(dab, -subW * 0.5, -subH * 0.5, subW, subH);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;

      // 3. 点睛层：随说话气口从贴边笔触外缘轻轻绽出的小巧点彩短触（紧贴不离群）
      const maxDabs = compactMode ? 6 : 9;
      if (
        blend > 0.45 &&
        (speechPeak > 0.11 || voiceLevel > 0.28) &&
        nowMs - lastDabEmitMs > 380 &&
        dabs.length < maxDabs
      ) {
        lastDabEmitMs = nowMs;
        const anchorIdx = Math.floor(nextRand() * anchors.length);
        const pick = anchors[anchorIdx];
        const speed = 7 + nextRand() * 11 + voiceLevel * 8;
        const tangentDrift = (nextRand() - 0.5) * 10;
        const dabLen = cover.w * (0.12 + nextRand() * 0.07 + voiceLevel * 0.03);
        dabs.push({
          x: pick.x + pick.nx * (cover.w * 0.024) + pick.tx * (nextRand() - 0.5) * cover.w * 0.22,
          y: pick.y + pick.ny * (cover.h * 0.024) + pick.ty * (nextRand() - 0.5) * cover.h * 0.22,
          vx: pick.nx * speed + pick.tx * tangentDrift,
          vy: pick.ny * speed + pick.ty * tangentDrift,
          angle: pick.baseAngle + (nextRand() - 0.5) * 0.56,
          baseW: dabLen,
          baseH: dabLen * (0.56 + nextRand() * 0.16),
          age: 0,
          life: 1.7 + nextRand() * 1.0,
          alpha: 0.18 + voiceLevel * 0.18,
          anchorIdx,
        });
      }

      for (let i = dabs.length - 1; i >= 0; i -= 1) {
        const d = dabs[i];
        d.age += dtSec;
        if (d.age >= d.life) {
          dabs.splice(i, 1);
          continue;
        }
        d.x += d.vx * dtSec;
        d.y += d.vy * dtSec;
        d.vx *= Math.pow(0.32, dtSec);
        d.vy *= Math.pow(0.32, dtSec);

        const p = d.age / d.life;
        const stretch = 0.82 + 0.34 * (1 - Math.pow(1 - p, 2.2));
        const env = Math.sin(Math.min(1, p / 0.18) * Math.PI * 0.5) * Math.pow(1 - p, 1.5);
        const alpha = Math.min(1, d.alpha * env * Math.max(0.25, blend));
        if (alpha <= 0.004) continue;

        const sprite = dabStrokeSprites[d.anchorIdx] || broadStrokeSprites[d.anchorIdx];
        if (sprite) {
          const w = d.baseW * stretch;
          const h = d.baseH * (0.94 + p * 0.14);
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.angle);
          ctx.globalAlpha = alpha;
          ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    };

    drawReducedRef.current = drawStaticReducedFrame;

    if (propsRef.current.reduced) {
      drawStaticReducedFrame();
      wakeLoopRef.current = drawStaticReducedFrame;
      return () => {
        while (geoTimers.length > 0) {
          const id = geoTimers.pop();
          if (id) window.clearTimeout(id);
        }
        ro?.disconnect();
        window.removeEventListener('resize', resize);
      };
    }

    const tick = (nowMs: number) => {
      if (document.hidden) {
        lastNowMs = nowMs;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      // 桌面端封顶 ~60fps（防 120Hz/144Hz 屏幕翻倍空烧），移动端限频至 ~30fps
      const minFrameMs = compactMode ? 31 : 15;
      if (lastDrawMs > 0 && nowMs - lastDrawMs < minFrameMs) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      lastDrawMs = nowMs;

      const dtSec =
        lastNowMs > 0 ? Math.min(0.06, Math.max(0.004, (nowMs - lastNowMs) / 1000)) : 0.0167;
      lastNowMs = nowMs;

      const {
        mode: curMode,
        active: isAct,
        palette: pal,
        edgeColors: edges,
        scope: curScope,
      } = propsRef.current;
      const targetMusic = isAct && curMode === 'music' ? 1 : 0;
      const targetNarration = isAct && curMode === 'narration' ? 1 : 0;

      const blendStep = 1 - Math.exp(-dtSec * (isAct ? 5.8 : 4.2));
      musicBlend += (targetMusic - musicBlend) * blendStep;
      narrationBlend += (targetNarration - narrationBlend) * blendStep;
      if (musicBlend < 0.004) musicBlend = 0;
      if (narrationBlend < 0.004) narrationBlend = 0;

      const totalBlend = Math.max(musicBlend, narrationBlend);
      if (
        totalBlend <= 0 &&
        ripples.length === 0 &&
        motes.length === 0 &&
        dabs.length === 0 &&
        !isAct
      ) {
        if (width && height) {
          ctx.clearRect(0, 0, width, height);
        }
        setCssVars(0, 0, 0, 0);
        rafId = 0;
        lastNowMs = 0;
        lastDrawMs = 0;
        return;
      }

      // 画布宽高由 ResizeObserver 维护，不在 rAF 内调用 getBoundingClientRect() 强同步回流
      if (width && height) {
        const frame = sampleAudioRhythm(nowMs);
        phase += dtSec * (1.1 + frame.energy * 1.4 + frame.voiceLevel * 0.78);

        ctx.clearRect(0, 0, width, height);
        const { cover, vinyl } = cachedGeo || measureGeometryNow();

        if (narrationBlend > 0.004 || dabs.length > 0) {
          drawImpastoBrushSpill(
            cover,
            narrationBlend,
            frame.voiceLevel,
            frame.voiceCadence,
            frame.speechPeak,
            edges,
            dtSec,
            nowMs
          );
        }

        if (musicBlend > 0.004 || ripples.length > 0 || motes.length > 0) {
          drawMusicSpill(
            vinyl,
            musicBlend,
            frame.bass,
            frame.mid,
            frame.high,
            frame.beatPulse,
            frame.beatTrigger,
            frame.energy,
            pal,
            dtSec,
            nowMs,
            curScope === 'cinema'
          );
        }

        applyEdgeSafetyFeather();

        const sheenDeg =
          musicBlend > 0.01
            ? Math.sin(phase * 1.15) * (6 + frame.mid * 8) + frame.beatPulse * 7
            : 0;
        setCssVars(
          frame.energy * musicBlend,
          frame.beatPulse * musicBlend,
          sheenDeg,
          (frame.voiceCadence * 0.58 + frame.voiceLevel * 0.42) * narrationBlend
        );
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const wake = () => {
      if (rafId !== 0) return;
      if (propsRef.current.active || musicBlend > 0 || narrationBlend > 0) {
        lastNowMs = 0;
        lastDrawMs = 0;
        rafId = window.requestAnimationFrame(tick);
      } else {
        if (width && height) {
          ctx.clearRect(0, 0, width, height);
        }
        setCssVars(0, 0, 0, 0);
      }
    };

    wakeLoopRef.current = wake;
    wake();

    return () => {
      while (geoTimers.length > 0) {
        const id = geoTimers.pop();
        if (id) window.clearTimeout(id);
      }
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
      ro?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [reduced, sampleAudioRhythm, coverElRef, vinylElRef, cssTargetRef]);

  useEffect(() => {
    if (reduced) {
      drawReducedRef.current();
    } else {
      scheduleGeoRefreshRef.current();
      wakeLoopRef.current();
    }
  }, [active, mode, palette, resolvedEdges, scope, reduced]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute z-0 select-none ${className}`}
    >
      <canvas
        ref={canvasRef}
        data-testid="rhythm-light-canvas"
        data-rhythm-mode={mode}
        data-rhythm-active={active ? 'true' : 'false'}
        data-rhythm-state={reduced ? 'reduced' : active ? 'live' : 'idle'}
        data-narration-style={mode === 'narration' ? 'impasto-brush' : undefined}
        data-music-style={mode === 'music' ? 'luminous-arc' : undefined}
        className="block h-full w-full"
      />
    </div>
  );
});
