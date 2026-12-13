import { useReducedMotion } from 'motion/react';
import { memo, useEffect, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext';
import {
  buildFallbackEdgeColors,
  DEFAULT_STUDY_PALETTE,
  type CoverEdgeColors,
  type CoverPalette,
  type RgbTuple,
} from '../lib/coverPalette';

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
  color: RgbTuple;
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
  color: RgbTuple;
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    window.addEventListener('resize', resize, { passive: true });

    const ripples: BeatRipple[] = [];
    const motes: LightMote[] = [];
    const wisps: PigmentWisp[] = [];

    let rafId = 0;
    let lastNowMs = 0;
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

    const measureGeometry = () => {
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

      return { cover, vinyl };
    };

    // 在扩展画布最外沿做柔和椭圆渐隐兜底，确保任何光晕或水彩漫洇绝不出现矩形裁切边缘
    const applyEdgeSafetyFeather = () => {
      if (!width || !height) return;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      const cx = width * 0.5;
      const cy = height * 0.5;
      const rx = width * 0.5;
      const ry = height * 0.5;
      ctx.translate(cx, cy);
      ctx.scale(1, ry / Math.max(1, rx));
      const mask = ctx.createRadialGradient(0, 0, rx * 0.62, 0, 0, rx * 0.99);
      mask.addColorStop(0, 'rgba(0, 0, 0, 1)');
      mask.addColorStop(0.74, 'rgba(0, 0, 0, 0.92)');
      mask.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mask;
      ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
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

      const { cover, vinyl } = measureGeometry();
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

      // 2. 纯柔焦椭圆光学洒光束（四面柔化零硬边，随节拍舒展）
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

        const rayAlpha = (0.09 + band * 0.14 + beatPulse * 0.16) * blend * intensityScale;
        const colCore = i % 2 === 0 ? brightGold : primaryWarm;

        ctx.save();
        ctx.translate(
          vinyl.cx + Math.cos(angle) * centerDist,
          vinyl.cy + Math.sin(angle) * centerDist
        );
        ctx.rotate(angle);
        ctx.scale(rx / ry, 1);
        const rayGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
        rayGrad.addColorStop(0, rgba(colCore, rayAlpha));
        rayGrad.addColorStop(0.45, rgba(pal.primary, rayAlpha * 0.48));
        rayGrad.addColorStop(1, rgba(pal.primary, 0));
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.arc(0, 0, ry, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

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
        for (let k = 0; k < emitCount && motes.length < 36; k += 1) {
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
            color: nextRand() > 0.38 ? brightGold : primaryWarm,
          });
        }
        lastMoteEmitMs = nowMs;
      } else if (blend > 0.55 && high > 0.28 && nowMs - lastMoteEmitMs > 180 && motes.length < 30) {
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
          color: nextRand() > 0.45 ? brightGold : pal.primary,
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

      // 渲染音乐切线金尘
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
        const alpha = m.alpha * env * Math.max(0.25, blend);
        if (alpha <= 0.004) continue;

        const haloR = m.radius * 4.6;
        const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, haloR);
        grad.addColorStop(0, rgba(IVORY_RGB, alpha * 0.94));
        grad.addColorStop(0.32, rgba(m.color, alpha * 0.6));
        grad.addColorStop(1, rgba(m.color, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, haloR, 0, Math.PI * 2);
        ctx.fill();
      }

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

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';

      // 1. 12 锚点真实边缘水彩云团漫洇：每条边各自向外渗出对应构图颜料，停顿温柔退潮
      for (let i = 0; i < anchors.length; i += 1) {
        const anc = anchors[i];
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

        const washAlpha = (0.14 + tide * 0.21 + speechPeak * 0.07) * blend;

        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(rx / Math.max(1, ry), 1);
        const washGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
        washGrad.addColorStop(0, rgba(anc.color, washAlpha));
        washGrad.addColorStop(0.5, rgba(anc.color, washAlpha * 0.46));
        washGrad.addColorStop(0.82, rgba(anc.color, washAlpha * 0.14));
        washGrad.addColorStop(1, rgba(anc.color, 0));
        ctx.fillStyle = washGrad;
        ctx.beginPath();
        ctx.arc(0, 0, ry, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 次层浓彩水晕（更贴近画框湿润边缘，带来真实水彩叠色层次）
        const innerDist = cover.w * (0.015 + voiceLevel * 0.065);
        const ix = anc.x + anc.nx * innerDist - (anc.ny !== 0 ? tangentShift * 0.6 : 0);
        const iy = anc.y + anc.ny * innerDist - (anc.nx !== 0 ? tangentShift * 0.6 : 0);
        const innerR = cover.w * (0.16 + voiceLevel * 0.085);
        const innerAlpha = (0.11 + voiceLevel * 0.16) * blend;

        const innerGrad = ctx.createRadialGradient(ix, iy, 0, ix, iy, innerR);
        innerGrad.addColorStop(0, rgba(anc.color, innerAlpha));
        innerGrad.addColorStop(0.58, rgba(anc.color, innerAlpha * 0.35));
        innerGrad.addColorStop(1, rgba(anc.color, 0));
        ctx.fillStyle = innerGrad;
        ctx.beginPath();
        ctx.arc(ix, iy, innerR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. 细腻纸面湿边水痕轮廓（2 层带手绘有机起伏的同色系水彩水痕潮汐，无发光感）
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

      for (const layer of contourLayers) {
        if (layer.alpha <= 0.006) continue;
        const pts: Array<{ x: number; y: number; color: RgbTuple }> = [];

        for (let i = 0; i < segCount; i += 1) {
          const t = i / segCount;
          const theta = -Math.PI * 0.75 + t * Math.PI * 2;
          // 以平滑超椭圆（p=3.4）自然贴合 1:1 画框并在四角柔润圆化，如湿纸漫水前沿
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
          const px = centerX + sx * (halfW + radialExpand);
          const py = centerY + sy * (halfH + radialExpand);
          pts.push({
            x: px,
            y: py,
            color: samplePerimeterPigment(edges, t),
          });
        }

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = layer.lineWidth;

        for (let i = 0; i < segCount; i += 1) {
          const p0 = pts[i];
          const p1 = pts[(i + 1) % segCount];
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = rgba(p0.color, layer.alpha);
          ctx.stroke();
        }
      }

      // 3. 随语流微峰自对应画边逸出的低饱和水彩水雾团（替代闪亮金点，呈水中散墨感）
      if (
        blend > 0.45 &&
        (speechPeak > 0.11 || voiceLevel > 0.28) &&
        nowMs - lastWispEmitMs > 340 &&
        wisps.length < 14
      ) {
        lastWispEmitMs = nowMs;
        const pick = anchors[Math.floor(nextRand() * anchors.length)];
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
          color: pick.color,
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
        const alpha = w.alpha * env * Math.max(0.25, blend);
        if (alpha <= 0.003) continue;

        const g = ctx.createRadialGradient(w.x, w.y, 0, w.x, w.y, r);
        g.addColorStop(0, rgba(w.color, alpha));
        g.addColorStop(0.55, rgba(w.color, alpha * 0.42));
        g.addColorStop(1, rgba(w.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    drawReducedRef.current = drawStaticReducedFrame;

    if (propsRef.current.reduced) {
      drawStaticReducedFrame();
      wakeLoopRef.current = drawStaticReducedFrame;
      return () => {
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

      const dtSec =
        lastNowMs > 0 ? Math.min(0.05, Math.max(0.004, (nowMs - lastNowMs) / 1000)) : 0.0167;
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
        ctx.clearRect(0, 0, width, height);
        setCssVars(0, 0, 0, 0);
        rafId = 0;
        lastNowMs = 0;
        return;
      }

      if (!width || !height) resize();
      if (width && height) {
        const frame = sampleAudioRhythm(nowMs);
        phase += dtSec * (1.1 + frame.energy * 1.4 + frame.voiceLevel * 0.78);

        ctx.clearRect(0, 0, width, height);
        const { cover, vinyl } = measureGeometry();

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
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        setCssVars(0, 0, 0, 0);
      }
    };

    wakeLoopRef.current = wake;
    wake();

    return () => {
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
