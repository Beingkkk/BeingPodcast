import { useReducedMotion } from 'motion/react';
import { memo, useEffect, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { createBokehDotSprite, createRadialGlowSprite } from '../lib/blurBackdrop';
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

interface PigmentWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  startR: number;
  endR: number;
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
 * 按画框周长参数 t ∈ [0, 1)（顺时针：顶→右→底→左）返回平滑插值后的边缘真色与锚点几何。
 */
function samplePerimeterPigment(
  edges: CoverEdgeColors,
  tNormalized: number
): RgbTuple {
  const ring: RgbTuple[] = [
    edges.top[0],
    edges.top[1],
    edges.top[2],
    edges.right[0],
    edges.right[1],
    edges.right[2],
    edges.bottom[2],
    edges.bottom[1],
    edges.bottom[0],
    edges.left[2],
    edges.left[1],
    edges.left[0],
  ];
  const n = ring.length;
  const wrapped = ((tNormalized % 1) + 1) % 1;
  const pos = wrapped * n;
  const i0 = Math.floor(pos) % n;
  const i1 = (i0 + 1) % n;
  return mixRgb(ring[i0], ring[i1], pos - Math.floor(pos));
}

/**
 * 暗房双主角声画舞台画布：
 * - 音乐态（music）：黑胶碟片的「光与星尘」-- 柔焦椭圆光束、重拍香槟涟漪与切线微光金尘；
 * - 朗读态（narration）：手绘水彩画作的「水与颜料」-- 12 锚点四边真色水彩漫洇、湿边水痕潮汐与有机水雾（零金光、零亮框）；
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
    let dpr = getTargetCanvasDpr(1.25, 2);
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
      const nextDpr = getTargetCanvasDpr(1.25, 2);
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

    // 预烘焙光斑与水彩漫洇离屏图章缓存（仅当 palette / edgeColors 变化时重建，消除帧内 createRadialGradient 风暴）
    let cachedMusicPalKey = '';
    let goldRaySprite: HTMLCanvasElement | null = null;
    let warmRaySprite: HTMLCanvasElement | null = null;
    let goldMoteSprite: HTMLCanvasElement | null = null;
    let warmMoteSprite: HTMLCanvasElement | null = null;
    let primaryMoteSprite: HTMLCanvasElement | null = null;

    const ensureMusicSprites = (pal: CoverPalette) => {
      const key = `${pal.primary.join(',')}|${pal.secondary.join(',')}`;
      if (key === cachedMusicPalKey) return;
      cachedMusicPalKey = key;
      const primaryWarm = mixRgb(pal.primary, CHAMPAGNE_RGB, 0.34);
      const brightGold = mixRgb(CHAMPAGNE_RGB, IVORY_RGB, 0.44);
      goldRaySprite = createRadialGlowSprite(brightGold, 64, [
        [0, 1],
        [0.45, 0.48],
        [1, 0],
      ]);
      warmRaySprite = createRadialGlowSprite(primaryWarm, 64, [
        [0, 1],
        [0.45, 0.48],
        [1, 0],
      ]);
      goldMoteSprite = createBokehDotSprite(brightGold, IVORY_RGB, 40);
      warmMoteSprite = createBokehDotSprite(primaryWarm, IVORY_RGB, 40);
      primaryMoteSprite = createBokehDotSprite(pal.primary, IVORY_RGB, 40);
    };

    let cachedEdgeKey = '';
    let pigmentSprites: Array<HTMLCanvasElement | null> = [];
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
          [0.5, 0.46],
          [0.82, 0.14],
          [1, 0],
        ])
      );
    };

    const ripples: BeatRipple[] = [];
    const motes: LightMote[] = [];
    const wisps: PigmentWisp[] = [];

    let rafId = 0;
    let lastNowMs = 0;
    let lastDrawMs = 0;
    let phase = 0;
    let musicBlend = mode === 'music' && active ? 1 : 0;
    let narrationBlend = mode === 'narration' && active ? 1 : 0;
    let lastMoteEmitMs = 0;
    let lastWispEmitMs = 0;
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

    // 生成 12 个贴合画作上／右／下／左四边的真实颜料锚点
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
        color: RgbTuple;
        phaseOff: number;
      }> = [];

      for (let i = 0; i < 3; i += 1) {
        const f = fractions[i];
        anchors.push({
          x: cover.x + cover.w * f,
          y: cover.y,
          nx: (f - 0.5) * 0.25,
          ny: -1,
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
          ny: (f - 0.5) * 0.25,
          color: edges.right[i],
          phaseOff: 3.4 + i * 1.12,
        });
      }
      for (let i = 0; i < 3; i += 1) {
        const f = fractions[i];
        anchors.push({
          x: cover.x + cover.w * f,
          y: cover.y + cover.h,
          nx: (f - 0.5) * 0.25,
          ny: 1,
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
          ny: (f - 0.5) * 0.25,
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
        // 朗读无障碍静态单帧：柔和四边真实水彩漫洇底晕，零金光
        const anchors = buildEdgeAnchors(cover, edges);
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        for (const anc of anchors) {
          const bx = anc.x + anc.nx * cover.w * 0.08;
          const by = anc.y + anc.ny * cover.h * 0.08;
          const r = cover.w * 0.34;
          const g = ctx.createRadialGradient(bx, by, 0, bx, by, r);
          g.addColorStop(0, rgba(anc.color, 0.24));
          g.addColorStop(0.55, rgba(anc.color, 0.09));
          g.addColorStop(1, rgba(anc.color, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          ctx.fill();
        }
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

      // 1. 宽幅柔焦主光海：从黑胶外露圆盘向周围暗房自然漫溢
      const washR = vinyl.r * (1.72 + energy * 0.36 + beatPulse * 0.34);
      const washCx = vinyl.cx + vinyl.r * (0.24 + beatPulse * 0.08);
      const washGrad = ctx.createRadialGradient(
        washCx,
        vinyl.cy,
        vinyl.r * 0.22,
        washCx,
        vinyl.cy,
        washR
      );
      washGrad.addColorStop(
        0,
        rgba(primaryWarm, (0.28 + mid * 0.22 + beatPulse * 0.26) * blend * intensityScale)
      );
      washGrad.addColorStop(
        0.42,
        rgba(pal.primary, (0.16 + bass * 0.18 + beatPulse * 0.16) * blend * intensityScale)
      );
      washGrad.addColorStop(
        0.74,
        rgba(pal.secondary, (0.07 + energy * 0.08) * blend * intensityScale)
      );
      washGrad.addColorStop(1, rgba(pal.secondary, 0));
      ctx.fillStyle = washGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. 纯柔焦椭圆光学洒光束（复用离屏柔光贴图，四面柔化零硬边）
      const rayAngles = [-1.18, -0.78, -0.38, 0.0, 0.38, 0.78, 1.18];
      for (let i = 0; i < rayAngles.length; i += 1) {
        const drift = Math.sin(phase * (0.52 + (i % 3) * 0.16) + i * 1.65) * 0.12;
        const angle = rayAngles[i] + drift;
        const band = i % 3 === 0 ? bass : i % 3 === 1 ? mid : high;
        const rayReach = vinyl.r * (0.68 + band * 0.42 + beatPulse * 0.42);
        const rayHalfWidth = vinyl.r * (0.22 + (i % 2 === 0 ? 0.07 : 0.02) + mid * 0.06);
        const anchorR = vinyl.r * 0.88;
        const centerDist = anchorR + rayReach * 0.42;
        const rx = Math.max(12, rayReach * 0.78);
        const ry = Math.max(10, rayHalfWidth);

        const rayAlpha = Math.min(1, (0.09 + band * 0.14 + beatPulse * 0.16) * blend * intensityScale);
        const raySprite = i % 2 === 0 ? goldRaySprite : warmRaySprite;
        if (!raySprite || rayAlpha <= 0.003) continue;

        ctx.save();
        ctx.translate(
          vinyl.cx + Math.cos(angle) * centerDist,
          vinyl.cy + Math.sin(angle) * centerDist
        );
        ctx.rotate(angle);
        ctx.globalAlpha = rayAlpha;
        ctx.drawImage(raySprite, -rx, -ry, rx * 2, ry * 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // 3. 外露黑胶香槟银缘的实时节拍光环
      const rimGlowAlpha = (0.18 + bass * 0.2 + beatPulse * 0.38) * blend * intensityScale;
      const rimOuter = vinyl.r * (1.22 + beatPulse * 0.16);
      const rimGrad = ctx.createRadialGradient(
        vinyl.cx,
        vinyl.cy,
        vinyl.r * 0.88,
        vinyl.cx,
        vinyl.cy,
        rimOuter
      );
      rimGrad.addColorStop(0, rgba(brightGold, 0));
      rimGrad.addColorStop(0.44, rgba(brightGold, rimGlowAlpha));
      rimGrad.addColorStop(0.72, rgba(pal.primary, rimGlowAlpha * 0.48));
      rimGrad.addColorStop(1, rgba(pal.primary, 0));
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.arc(vinyl.cx, vinyl.cy, rimOuter, 0, Math.PI * 2);
      ctx.fill();

      // 4. 重拍触发扩散光学涟漪与切线微光金尘
      if (beatTrigger && blend > 0.4) {
        if (ripples.length < 5) {
          ripples.push({
            x: vinyl.cx,
            y: vinyl.cy,
            startR: vinyl.r * 0.99,
            maxR: vinyl.r * (1.58 + beatPulse * 0.26),
            age: 0,
            life: 0.96 + nextRand() * 0.22,
            strength: 0.56 + beatPulse * 0.44,
            warm: nextRand() > 0.35,
          });
        }

        const emitCount = isCinema ? 3 : 4;
        const maxMotes = compactMode ? 24 : 36;
        for (let k = 0; k < emitCount && motes.length < maxMotes; k += 1) {
          const a = -Math.PI * 0.56 + nextRand() * (Math.PI * 1.12);
          const spawnR = vinyl.r * (0.99 + nextRand() * 0.04);
          const rx = Math.cos(a);
          const ry = Math.sin(a);
          const tx = -ry;
          const ty = rx;
          const speed = 22 + nextRand() * 32 + beatPulse * 24;
          motes.push({
            x: vinyl.cx + rx * spawnR,
            y: vinyl.cy + ry * spawnR,
            vx: rx * speed * 0.78 + tx * speed * 0.36,
            vy: ry * speed * 0.78 + ty * speed * 0.36 - 4,
            radius: 1.2 + nextRand() * 2.0,
            age: 0,
            life: 1.3 + nextRand() * 1.1,
            alpha: (0.48 + nextRand() * 0.38) * intensityScale,
            kind: nextRand() > 0.38 ? 'gold' : 'warm',
          });
        }
        lastMoteEmitMs = nowMs;
      } else if (
        blend > 0.55 &&
        high > 0.28 &&
        nowMs - lastMoteEmitMs > 180 &&
        motes.length < (compactMode ? 20 : 30)
      ) {
        lastMoteEmitMs = nowMs;
        const a = -Math.PI * 0.5 + nextRand() * Math.PI;
        const rx = Math.cos(a);
        const ry = Math.sin(a);
        const speed = 14 + nextRand() * 20;
        motes.push({
          x: vinyl.cx + rx * vinyl.r * 1.01,
          y: vinyl.cy + ry * vinyl.r * 1.01,
          vx: rx * speed - ry * speed * 0.26,
          vy: ry * speed + rx * speed * 0.26 - 3,
          radius: 1.0 + nextRand() * 1.4,
          age: 0,
          life: 1.15 + nextRand() * 0.9,
          alpha: (0.3 + high * 0.36) * intensityScale,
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
        const fade = Math.pow(1 - p, 1.8) * rp.strength * blend * intensityScale;
        const col = rp.warm ? brightGold : primaryWarm;

        ctx.beginPath();
        ctx.arc(rp.x, rp.y, curR, -Math.PI * 0.66, Math.PI * 0.66);
        ctx.strokeStyle = rgba(col, fade * 0.36);
        ctx.lineWidth = 5 * (1 - p * 0.4);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(rp.x, rp.y, curR, -Math.PI * 0.66, Math.PI * 0.66);
        ctx.strokeStyle = rgba(IVORY_RGB, fade * 0.32);
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // 渲染音乐切线金尘（复用离屏光斑图章）
      for (let i = motes.length - 1; i >= 0; i -= 1) {
        const m = motes[i];
        m.age += dtSec;
        if (m.age >= m.life) {
          motes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dtSec;
        m.y += m.vy * dtSec;
        m.vx *= Math.pow(0.56, dtSec);
        m.vy *= Math.pow(0.68, dtSec);

        const p = m.age / m.life;
        const env = Math.sin(Math.min(1, p / 0.18) * Math.PI * 0.5) * Math.pow(1 - p, 1.45);
        const alpha = Math.min(1, m.alpha * env * Math.max(0.25, blend));
        if (alpha <= 0.004) continue;

        const haloR = m.radius * 4.6;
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
     * 朗读态：「四边真色水彩漫洇 × 湿边水痕潮汐」
     * 彻底告别金色光晕与亮框，以每幅画作四条真实边缘色彩演绎纸本水彩在暗房中的呼吸渗透。
     */
    const drawWatercolorPigmentBleed = (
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
      const tide = voiceCadence * 0.62 + voiceLevel * 0.38;
      ensurePigmentSprites(edges);

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';

      // 1. 12 锚点真实边缘水彩云团漫洇（复用 12 枚预烘焙颜料贴图，零每帧 createRadialGradient）
      for (let i = 0; i < anchors.length; i += 1) {
        const anc = anchors[i];
        const sprite = pigmentSprites[i];
        if (!sprite) continue;
        const slowWave = Math.sin(phase * 0.48 + anc.phaseOff);
        const crossWave = Math.cos(phase * 0.36 + anc.phaseOff * 1.3);

        // 主水洗底云（较宽阔、温润柔和，随语流潮汐向外浸润）
        const bleedDist = cover.w * (0.045 + voiceCadence * 0.14 + voiceLevel * 0.075 + slowWave * 0.022);
        const tangentShift = cover.w * crossWave * 0.045;
        const bx = anc.x + anc.nx * bleedDist + (anc.ny !== 0 ? tangentShift : 0);
        const by = anc.y + anc.ny * bleedDist + (anc.nx !== 0 ? tangentShift : 0);

        const isHorizontalEdge = Math.abs(anc.ny) > Math.abs(anc.nx);
        const majorR = cover.w * (0.31 + voiceCadence * 0.16 + voiceLevel * 0.09);
        const minorR = cover.w * (0.2 + voiceCadence * 0.14 + voiceLevel * 0.09 + Math.max(0, slowWave) * 0.03);
        const rx = isHorizontalEdge ? majorR : minorR;
        const ry = isHorizontalEdge ? minorR : majorR;

        const washAlpha = Math.min(1, (0.14 + tide * 0.21 + speechPeak * 0.07) * blend);
        ctx.globalAlpha = washAlpha;
        ctx.drawImage(sprite, bx - rx, by - ry, rx * 2, ry * 2);

        // 次层浓彩水晕（更贴近画框湿润边缘，带来真实水彩叠色层次）
        const innerDist = cover.w * (0.015 + voiceLevel * 0.065);
        const ix = anc.x + anc.nx * innerDist - (anc.ny !== 0 ? tangentShift * 0.6 : 0);
        const iy = anc.y + anc.ny * innerDist - (anc.nx !== 0 ? tangentShift * 0.6 : 0);
        const innerR = cover.w * (0.16 + voiceLevel * 0.085);
        const innerAlpha = Math.min(1, (0.11 + voiceLevel * 0.16) * blend);

        ctx.globalAlpha = innerAlpha;
        ctx.drawImage(sprite, ix - innerR, iy - innerR, innerR * 2, innerR * 2);
      }
      ctx.globalAlpha = 1;

      // 2. 细腻纸面湿边水痕轮廓（按 12 锚点合批连线描边，保留 72 点有机形态同时将 stroke 次数压至 1/6）
      const contourLayers = [
        {
          baseOffset: cover.w * (0.045 + voiceCadence * 0.095 + voiceLevel * 0.045),
          amp: cover.w * (0.016 + voiceLevel * 0.018),
          speed: 0.44,
          phaseShift: 0,
          lineWidth: 2.2,
          alpha: (0.12 + tide * 0.17) * blend,
        },
        {
          baseOffset: cover.w * (0.095 + voiceCadence * 0.15 + speechPeak * 0.055),
          amp: cover.w * (0.024 + voiceCadence * 0.02),
          speed: 0.31,
          phaseShift: 2.1,
          lineWidth: 1.25,
          alpha: (0.065 + voiceCadence * 0.11 + speechPeak * 0.05) * blend,
        },
      ];

      const halfW = cover.w * 0.5;
      const halfH = cover.h * 0.5;
      const centerX = cover.x + halfW;
      const centerY = cover.y + halfH;
      const segCount = 72;
      const batchGroups = 12;
      const ptsPerGroup = segCount / batchGroups;

      for (const layer of contourLayers) {
        if (layer.alpha <= 0.006) continue;
        const pts: Array<{ x: number; y: number }> = [];

        for (let i = 0; i < segCount; i += 1) {
          const t = i / segCount;
          const theta = -Math.PI * 0.75 + t * Math.PI * 2;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          const exp = 0.58;
          const sx = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp);
          const sy = Math.sign(sinT) * Math.pow(Math.abs(sinT), exp);

          const organic =
            Math.sin(t * Math.PI * 6 + phase * layer.speed + layer.phaseShift) * 0.55 +
            Math.cos(t * Math.PI * 10 - phase * (layer.speed * 0.72) + layer.phaseShift) * 0.3 +
            Math.sin(t * Math.PI * 14 + phase * 0.25) * 0.15;

          const radialExpand = layer.baseOffset + organic * layer.amp;
          pts.push({
            x: centerX + sx * (halfW + radialExpand),
            y: centerY + sy * (halfH + radialExpand),
          });
        }

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = layer.lineWidth;

        for (let g = 0; g < batchGroups; g += 1) {
          const startIdx = g * ptsPerGroup;
          const midT = (startIdx + ptsPerGroup * 0.5) / segCount;
          const col = samplePerimeterPigment(edges, midT);
          ctx.beginPath();
          ctx.moveTo(pts[startIdx].x, pts[startIdx].y);
          for (let k = 1; k <= ptsPerGroup; k += 1) {
            const p = pts[(startIdx + k) % segCount];
            ctx.lineTo(p.x, p.y);
          }
          ctx.strokeStyle = rgba(col, layer.alpha);
          ctx.stroke();
        }
      }

      // 3. 随语流微峰自对应画边逸出的低饱和水彩水雾团（复用离屏颜料贴图）
      const maxWisps = compactMode ? 10 : 14;
      if (
        blend > 0.45 &&
        (speechPeak > 0.11 || voiceLevel > 0.28) &&
        nowMs - lastWispEmitMs > 340 &&
        wisps.length < maxWisps
      ) {
        lastWispEmitMs = nowMs;
        const anchorIdx = Math.floor(nextRand() * anchors.length);
        const pick = anchors[anchorIdx];
        const speed = 10 + nextRand() * 14 + voiceLevel * 10;
        wisps.push({
          x: pick.x + pick.nx * 4 + (nextRand() - 0.5) * 26,
          y: pick.y + pick.ny * 4 + (nextRand() - 0.5) * 26,
          vx: pick.nx * speed + (nextRand() - 0.5) * 7,
          vy: pick.ny * speed + (nextRand() - 0.5) * 7,
          startR: 12 + nextRand() * 10,
          endR: 34 + nextRand() * 24,
          age: 0,
          life: 2.1 + nextRand() * 1.4,
          alpha: 0.12 + voiceLevel * 0.14,
          anchorIdx,
        });
      }

      for (let i = wisps.length - 1; i >= 0; i -= 1) {
        const w = wisps[i];
        w.age += dtSec;
        if (w.age >= w.life) {
          wisps.splice(i, 1);
          continue;
        }
        w.x += w.vx * dtSec;
        w.y += w.vy * dtSec;
        w.vx *= Math.pow(0.42, dtSec);
        w.vy *= Math.pow(0.42, dtSec);

        const p = w.age / w.life;
        const r = w.startR + (w.endR - w.startR) * (1 - Math.pow(1 - p, 2));
        const env = Math.sin(Math.min(1, p / 0.24) * Math.PI * 0.5) * Math.pow(1 - p, 1.55);
        const alpha = Math.min(1, w.alpha * env * Math.max(0.25, blend));
        if (alpha <= 0.003) continue;

        const sprite = pigmentSprites[w.anchorIdx];
        if (sprite) {
          ctx.globalAlpha = alpha;
          ctx.drawImage(sprite, w.x - r, w.y - r, r * 2, r * 2);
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

      // 移动端温和限频至 ~30fps，保持 dtSec 连续物理速度一致，大幅减轻 GPU 填充负担
      if (compactMode && lastDrawMs > 0 && nowMs - lastDrawMs < 31) {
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
        wisps.length === 0 &&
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

        if (narrationBlend > 0.004 || wisps.length > 0) {
          drawWatercolorPigmentBleed(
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
        data-narration-style={mode === 'narration' ? 'watercolor-bleed' : undefined}
        className="block h-full w-full"
      />
    </div>
  );
});
