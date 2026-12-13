import type React from 'react';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_STUDY_PALETTE,
  extractCoverPalette,
  type CoverPalette,
  type RgbTuple,
} from '../lib/coverPalette';

export interface BeamFocusState {
  xNorm: number;
  yNorm: number;
  pinned: boolean;
}

interface InteractiveSpotlightProps {
  lampOn: boolean;
  isPlaying: boolean;
  stageRef: React.RefObject<HTMLElement | null>;
  beamFocusRef: React.MutableRefObject<BeamFocusState>;
  coverUrl?: string;
  coverPalette?: CoverPalette;
  analyserRef?: React.RefObject<AnalyserNode | null>;
  onToggleLamp: () => void;
}

interface DustMote {
  u: number;
  v: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  twinkleSpeed: number;
  glintStartMs: number;
  glintDurationMs: number;
  glintSlideX: number;
  glintSlideY: number;
}

interface BlindMote {
  u: number;
  v: number;
  size: number;
  phase: number;
  speed: number;
  tintMix: number;
  useSecondary: boolean;
}

interface PulseRing {
  bornAt: number;
  durationMs: number;
  startR: number;
  endR: number;
  strength: number;
}

interface Ripple {
  x: number;
  y: number;
  bornAt: number;
}

const DUST_COUNT = 54;
const BLIND_MOTE_COUNT = 42;
const MAX_PULSE_RINGS = 3;
const PULL_TRIGGER_PX = 30;
const MAX_STRETCH_PX = 58;
const MAX_SWAY_PX = 26;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function mixRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function rgbaStr(rgb: RgbTuple, alpha: number): string {
  return `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${clamp(alpha, 0, 1).toFixed(4)})`;
}

function createDustMotes(): DustMote[] {
  const list: DustMote[] = [];
  for (let i = 0; i < DUST_COUNT; i += 1) {
    // 确定性分布的初态微尘，避免闪烁跳变
    const seed1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const seed2 = Math.sin(i * 78.233 + 1.7182) * 24634.6345;
    const r1 = seed1 - Math.floor(seed1);
    const r2 = seed2 - Math.floor(seed2);
    list.push({
      u: r1,
      v: r2,
      vx: (r1 - 0.5) * 0.00018,
      vy: -0.00006 - r2 * 0.00014,
      size: 0.7 + (i % 5) * 0.24,
      phase: r1 * Math.PI * 2,
      twinkleSpeed: 0.9 + r2 * 1.4,
      glintStartMs: 0,
      glintDurationMs: 0,
      glintSlideX: 0,
      glintSlideY: 0,
    });
  }
  return list;
}

function createBlindMotes(): BlindMote[] {
  const list: BlindMote[] = [];
  for (let i = 0; i < BLIND_MOTE_COUNT; i += 1) {
    const s1 = Math.sin(i * 19.313 + 2.7183) * 38421.1234;
    const s2 = Math.sin(i * 53.719 + 8.3145) * 19573.9876;
    const s3 = Math.sin(i * 91.173 + 5.1415) * 29183.4567;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);
    list.push({
      u: r1,
      v: r2,
      size: 0.7 + (i % 4) * 0.22,
      phase: r3 * Math.PI * 2,
      speed: 0.0045 + r3 * 0.0055,
      tintMix: 0.3 + r1 * 0.15,
      useSecondary: i % 3 === 0,
    });
  }
  return list;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, label, [role="button"], [role="switch"], [role="slider"], [data-no-light-pin]'
    )
  );
}

export const InteractiveSpotlight = memo(function InteractiveSpotlight({
  lampOn,
  isPlaying,
  stageRef,
  beamFocusRef,
  coverUrl,
  coverPalette,
  analyserRef,
  onToggleLamp,
}: InteractiveSpotlightProps) {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ width: 0, height: 0 });
  const lampOnRef = useRef(lampOn);
  const isPlayingRef = useRef(isPlaying);
  const analyserPropRef = useRef(analyserRef);
  lampOnRef.current = lampOn;
  isPlayingRef.current = isPlaying;
  analyserPropRef.current = analyserRef;

  const paletteRef = useRef<{
    curPrimary: RgbTuple;
    curSecondary: RgbTuple;
    targetPrimary: RgbTuple;
    targetSecondary: RgbTuple;
  }>({
    curPrimary: [...DEFAULT_STUDY_PALETTE.primary],
    curSecondary: [...DEFAULT_STUDY_PALETTE.secondary],
    targetPrimary: [...DEFAULT_STUDY_PALETTE.primary],
    targetSecondary: [...DEFAULT_STUDY_PALETTE.secondary],
  });

  const audioBreathRef = useRef<{
    level: number;
    fastEnergy: number;
    slowEnergy: number;
    nextPulseAllowedAt: number;
    silentFrames: number;
    freqData: Uint8Array<ArrayBuffer> | null;
    timeData: Uint8Array<ArrayBuffer> | null;
  }>({
    level: 0,
    fastEnergy: 0,
    slowEnergy: 0,
    nextPulseAllowedAt: 0,
    silentFrames: 0,
    freqData: null,
    timeData: null,
  });

  const lastFrameMsRef = useRef<number>(0);
  const pulseRingsRef = useRef<PulseRing[]>([]);
  const breezeRef = useRef({
    nextAtMs: 0,
    activeStartMs: -1,
    durationMs: 0,
    dirX: 0.8,
    dirY: -0.4,
    strength: 0,
  });
  const nextGlintAtRef = useRef<number>(0);
  const blindMotesRef = useRef<BlindMote[]>(createBlindMotes());

  const drawStaticFrameRef = useRef<(() => void) | null>(null);

  // 光柱控制与物理状态全部存放在 ref，保持 60fps 零组件重渲染
  const lightStateRef = useRef({
    fx: 0,
    fy: 0,
    initialized: false,
    lampAlpha: lampOn ? 1 : 0,
    pointerActive: false,
    pointerX: 0,
    pointerY: 0,
    dragging: false,
    downTracking: false,
    downX: 0,
    downY: 0,
    pinned: false,
    pinXNorm: 0.44,
    pinYNorm: 0.34,
  });
  const dustRef = useRef<DustMote[]>(createDustMotes());
  const ripplesRef = useRef<Ripple[]>([]);
  const lightRafRef = useRef<number | null>(null);

  // 右上角弹簧拉绳响应式基长与物理 refs
  const [isDesktopWidth, setIsDesktopWidth] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 640px)').matches : true
  );
  const baseCordLen = isDesktopWidth ? 88 : 64;

  const cordPathRef = useRef<SVGPathElement | null>(null);
  const cordWeightRef = useRef<SVGGElement | null>(null);
  const cordPhysicsRef = useRef({
    stretch: 0,
    sway: 0,
    velY: 0,
    velX: 0,
    dragging: false,
    triggered: false,
    startX: 0,
    startY: 0,
    moved: false,
  });
  const cordRafRef = useRef<number | null>(null);
  const sfxCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 640px)');
    const onChange = () => setIsDesktopWidth(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    return () => {
      if (lightRafRef.current !== null) cancelAnimationFrame(lightRafRef.current);
      if (cordRafRef.current !== null) cancelAnimationFrame(cordRafRef.current);
      if (sfxCtxRef.current) {
        sfxCtxRef.current.close().catch(() => {});
        sfxCtxRef.current = null;
      }
    };
  }, []);

  // 随当前单集封面提取并更新深夜书房氛围色（优先使用构建期预计算色板，避免重复拉图）
  useEffect(() => {
    let cancelled = false;
    const applyPalette = (palette: CoverPalette) => {
      if (cancelled) return;
      paletteRef.current.targetPrimary = [...palette.primary];
      paletteRef.current.targetSecondary = [...palette.secondary];
      if (prefersReducedMotion) {
        paletteRef.current.curPrimary = [...palette.primary];
        paletteRef.current.curSecondary = [...palette.secondary];
        drawStaticFrameRef.current?.();
      }
    };

    if (coverPalette) {
      applyPalette(coverPalette);
    } else {
      extractCoverPalette(coverUrl).then(applyPalette);
    }

    return () => {
      cancelled = true;
    };
  }, [coverUrl, coverPalette, prefersReducedMotion]);

  // 主舞台封面环境光晕 + 声学几何微结构 + 丁达尔空气光柱 + 穿光显影浮尘渲染循环
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 1024;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.25 : 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { width: rect.width, height: rect.height };
      if (!lightStateRef.current.initialized) {
        lightStateRef.current.fx = rect.width * 0.44;
        lightStateRef.current.fy = rect.height * 0.34;
        lightStateRef.current.initialized = true;
      }
    };

    const drawStretchedEllipseGlow = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      stops: Array<[number, string]>
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      for (const [offset, color] of stops) {
        grad.addColorStop(offset, color);
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    let lastDrawMs = 0;
    let isLoopActive = false;
    const renderFrame = (nowMs: number, force = false) => {
      if (!force && typeof document !== 'undefined' && document.hidden) {
        lightRafRef.current = null;
        return;
      }
      const { width, height } = sizeRef.current;
      if (width <= 0 || height <= 0) {
        if (!prefersReducedMotion && isLoopActive) {
          lightRafRef.current = requestAnimationFrame(renderFrame);
        }
        return;
      }

      if (!force && !prefersReducedMotion && isMobileViewport && lastDrawMs > 0 && nowMs - lastDrawMs < 32) {
        lightRafRef.current = requestAnimationFrame(renderFrame);
        return;
      }
      lastDrawMs = nowMs;

      const st = lightStateRef.current;
      const t = nowMs * 0.001;
      const dt =
        lastFrameMsRef.current > 0
          ? clamp((nowMs - lastFrameMsRef.current) / 1000, 0.008, 0.05)
          : 0.016;
      lastFrameMsRef.current = nowMs;

      const targetLampAlpha = lampOnRef.current ? 1 : 0;
      if (prefersReducedMotion) {
        st.lampAlpha = targetLampAlpha;
      } else {
        st.lampAlpha += (targetLampAlpha - st.lampAlpha) * 0.12;
      }

      // 封面环境色平滑插值过渡（切集约 1.2s 缓步转换）
      const pal = paletteRef.current;
      const rgbLerp = prefersReducedMotion ? 1 : 0.035;
      for (let i = 0; i < 3; i += 1) {
        pal.curPrimary[i] += (pal.targetPrimary[i] - pal.curPrimary[i]) * rgbLerp;
        pal.curSecondary[i] += (pal.targetSecondary[i] - pal.curSecondary[i]) * rgbLerp;
      }

      // 声场微呼吸能量采样与强阻尼平滑 + 瞬态峰值检测
      const ab = audioBreathRef.current;
      let targetBreath = 0;
      let rawEnergy = 0;
      let hasLiveAnalyser = false;
      if (isPlayingRef.current && !prefersReducedMotion) {
        const analyser = analyserPropRef.current?.current ?? null;
        if (analyser) {
          if (!ab.freqData || ab.freqData.length !== analyser.frequencyBinCount) {
            ab.freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
          }
          if (!ab.timeData || ab.timeData.length !== analyser.fftSize) {
            ab.timeData = new Uint8Array(new ArrayBuffer(analyser.fftSize));
          }
          analyser.getByteFrequencyData(ab.freqData);
          analyser.getByteTimeDomainData(ab.timeData);

          const lowCount = Math.max(1, Math.floor(ab.freqData.length * 0.18));
          let lowSum = 0;
          for (let i = 0; i < lowCount; i += 1) {
            lowSum += ab.freqData[i];
          }
          const lowBand = lowSum / (lowCount * 255);

          let sumSq = 0;
          const td = ab.timeData;
          for (let i = 0; i < td.length; i += 1) {
            const norm = (td[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / td.length);
          rawEnergy = clamp(lowBand * 0.72 + rms * 1.65, 0, 1);
          hasLiveAnalyser = true;
        }

        if (!analyser || rawEnergy < 0.004) {
          ab.silentFrames += 1;
        } else {
          ab.silentFrames = 0;
        }

        targetBreath =
          !analyser || ab.silentFrames > 25
            ? 0.26 + 0.16 * Math.sin(t * 1.15)
            : rawEnergy;
      } else {
        ab.silentFrames = 0;
        targetBreath = 0;
      }

      if (prefersReducedMotion) {
        ab.level = 0;
        ab.fastEnergy = 0;
        ab.slowEnergy = 0;
      } else {
        ab.level += (targetBreath - ab.level) * (isPlayingRef.current ? 0.045 : 0.035);
        if (isPlayingRef.current && hasLiveAnalyser && ab.silentFrames <= 10) {
          ab.fastEnergy += (rawEnergy - ab.fastEnergy) * 0.32;
          ab.slowEnergy += (rawEnergy - ab.slowEnergy) * 0.045;
          if (
            nowMs >= ab.nextPulseAllowedAt &&
            rawEnergy > 0.14 &&
            ab.fastEnergy - ab.slowEnergy > 0.065
          ) {
            const baseScale = Math.max(width, height);
            if (pulseRingsRef.current.length >= MAX_PULSE_RINGS) {
              pulseRingsRef.current.shift();
            }
            pulseRingsRef.current.push({
              bornAt: nowMs,
              durationMs: 2400 + Math.random() * 900,
              startR: 0.11 * baseScale,
              endR: 0.68 * baseScale,
              strength: clamp((ab.fastEnergy - ab.slowEnergy) * 1.4, 0.55, 1),
            });
            ab.nextPulseAllowedAt = nowMs + 3200 + Math.random() * 2300;
          }
        } else {
          ab.fastEnergy *= 0.9;
          ab.slowEnergy *= 0.95;
        }
      }
      const breath = clamp(ab.level, 0, 1);

      // 确定目标焦点：定格 > 鼠标跟手/拖曳 > 默认温柔巡游
      let tx: number;
      let ty: number;
      if (st.pinned) {
        tx = st.pinXNorm * width;
        ty = st.pinYNorm * height;
      } else if (st.pointerActive) {
        tx = st.pointerX;
        ty = st.pointerY;
      } else if (prefersReducedMotion) {
        tx = width * 0.44;
        ty = height * 0.34;
      } else {
        tx = (0.48 + 0.23 * Math.sin(t * 0.22)) * width;
        ty = (0.36 + 0.18 * Math.sin(t * 0.17 + 1.1)) * height;
      }

      const lerpRate = prefersReducedMotion ? 1 : st.dragging ? 0.18 : st.pinned ? 0.09 : 0.048;
      st.fx += (tx - st.fx) * lerpRate;
      st.fy += (ty - st.fy) * lerpRate;

      beamFocusRef.current = {
        xNorm: clamp(st.fx / width, 0, 1),
        yNorm: clamp(st.fy / height, 0, 1),
        pinned: st.pinned,
      };

      ctx.clearRect(0, 0, width, height);

      const alpha = st.lampAlpha;
      if (alpha > 0.006) {
        // Layer A：随每期封面联动的双团环境色漫射光晕
        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        const aura1X = width * (0.7 + (prefersReducedMotion ? 0 : 0.032 * Math.sin(t * 0.11)));
        const aura1Y = height * (0.22 + (prefersReducedMotion ? 0 : 0.028 * Math.cos(t * 0.09)));
        const aura1R = Math.max(width * 0.46, height * 0.48) * (1 + breath * 0.07);
        const aura1Grad = ctx.createRadialGradient(aura1X, aura1Y, 0, aura1X, aura1Y, aura1R);
        aura1Grad.addColorStop(0, rgbaStr(pal.curPrimary, (0.145 + breath * 0.032) * alpha));
        aura1Grad.addColorStop(0.38, rgbaStr(pal.curPrimary, (0.072 + breath * 0.016) * alpha));
        aura1Grad.addColorStop(0.72, rgbaStr(pal.curPrimary, (0.022 + breath * 0.006) * alpha));
        aura1Grad.addColorStop(1, rgbaStr(pal.curPrimary, 0));
        ctx.fillStyle = aura1Grad;
        ctx.beginPath();
        ctx.arc(aura1X, aura1Y, aura1R, 0, Math.PI * 2);
        ctx.fill();

        const aura2X = width * (0.8 + (prefersReducedMotion ? 0 : 0.028 * Math.cos(t * 0.08 + 1.4)));
        const aura2Y = height * (0.72 + (prefersReducedMotion ? 0 : 0.028 * Math.sin(t * 0.1)));
        const aura2R = Math.max(width * 0.36, height * 0.4) * (1 + breath * 0.055);
        const aura2Grad = ctx.createRadialGradient(aura2X, aura2Y, 0, aura2X, aura2Y, aura2R);
        aura2Grad.addColorStop(0, rgbaStr(pal.curSecondary, (0.082 + breath * 0.02) * alpha));
        aura2Grad.addColorStop(0.42, rgbaStr(pal.curSecondary, (0.036 + breath * 0.01) * alpha));
        aura2Grad.addColorStop(0.76, rgbaStr(pal.curSecondary, 0.01 * alpha));
        aura2Grad.addColorStop(1, rgbaStr(pal.curSecondary, 0));
        ctx.fillStyle = aura2Grad;
        ctx.beginPath();
        ctx.arc(aura2X, aura2Y, aura2R, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Layer B：极淡声学几何微结构（右侧留白为主，左侧阅读区渐隐保护）
        const geoX = width * 0.74;
        const geoY = height * 0.25;
        const baseScale = Math.max(width, height);
        const ringRatios = [0.13, 0.22, 0.33, 0.46, 0.61, 0.78];
        const geoRgb = mixRgb([242, 238, 232], pal.curPrimary, 0.28);
        const focusDist = Math.hypot(st.fx - geoX, st.fy - geoY);
        const focusAng = Math.atan2(st.fy - geoY, st.fx - geoX);

        ctx.save();
        const baseRingAlpha = (0.048 + breath * 0.016) * alpha;
        const ringMaskGrad = ctx.createLinearGradient(width * 0.18, 0, width * 0.96, 0);
        ringMaskGrad.addColorStop(0, rgbaStr(geoRgb, 0.002 * alpha));
        ringMaskGrad.addColorStop(0.22, rgbaStr(geoRgb, 0.004 * alpha));
        ringMaskGrad.addColorStop(0.55, rgbaStr(geoRgb, baseRingAlpha * 0.58));
        ringMaskGrad.addColorStop(0.85, rgbaStr(geoRgb, baseRingAlpha));
        ringMaskGrad.addColorStop(1, rgbaStr(geoRgb, baseRingAlpha * 0.42));
        const highlightRgb = mixRgb([255, 252, 246], pal.curPrimary, 0.18);

        for (let i = 0; i < ringRatios.length; i += 1) {
          const ringR = ringRatios[i] * baseScale + breath * (1.8 + i * 0.55);
          const ringFade = 1 - i * 0.095;

          ctx.globalAlpha = ringFade;
          ctx.strokeStyle = ringMaskGrad;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.arc(geoX, geoY, ringR, 0, Math.PI * 2);
          ctx.stroke();

          // 丁达尔光束落点掠过声学弧线时，受光局部微雕浮现
          const distDelta = Math.abs(ringR - focusDist);
          if (distDelta < baseScale * 0.11) {
            const closeness = 1 - distDelta / (baseScale * 0.11);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = rgbaStr(highlightRgb, 0.028 * closeness * alpha);
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.arc(geoX, geoY, ringR, focusAng - 0.38, focusAng + 0.38);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;

        const radialAngles = [-0.35, 0.42, 1.18];
        const rStart = 0.13 * baseScale + breath * 1.8;
        const rEnd = 0.46 * baseScale + breath * 3.45;
        ctx.strokeStyle = rgbaStr(geoRgb, 0.028 * alpha);
        ctx.lineWidth = 0.6;
        for (const ang of radialAngles) {
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const sx = geoX + cosA * rStart;
          const sy = geoY + sinA * rStart;
          const ex = geoX + cosA * rEnd;
          const ey = geoY + sinA * rEnd;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          ctx.fillStyle = rgbaStr(geoRgb, 0.045 * alpha);
          ctx.beginPath();
          ctx.arc(sx, sy, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }

        // 瞬态声波扩散环（与同心弧线保持一致的左侧文稿渐隐保护）
        const activePulseRings: PulseRing[] = [];
        for (const ring of pulseRingsRef.current) {
          const age = (nowMs - ring.bornAt) / ring.durationMs;
          if (age >= 0 && age < 1) {
            const easeR = 1 - Math.pow(1 - age, 2.4);
            const curR = ring.startR + (ring.endR - ring.startR) * easeR;
            const ringAlpha = Math.min(0.09, (0.055 + 0.035 * ring.strength) * Math.pow(1 - age, 2)) * alpha;
            if (ringAlpha > 0.001) {
              const pulseGrad = ctx.createLinearGradient(width * 0.18, 0, width * 0.96, 0);
              pulseGrad.addColorStop(0, rgbaStr(geoRgb, 0.001 * alpha));
              pulseGrad.addColorStop(0.24, rgbaStr(geoRgb, 0.003 * alpha));
              pulseGrad.addColorStop(0.58, rgbaStr(geoRgb, ringAlpha * 0.62));
              pulseGrad.addColorStop(0.86, rgbaStr(geoRgb, ringAlpha));
              pulseGrad.addColorStop(1, rgbaStr(geoRgb, ringAlpha * 0.4));

              ctx.strokeStyle = pulseGrad;
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.arc(geoX, geoY, curR, 0, Math.PI * 2);
              ctx.stroke();
            }
            activePulseRings.push(ring);
          }
        }
        pulseRingsRef.current = activePulseRings;
        ctx.restore();

        // Layer C：书房天窗丁达尔斜光 + 54 颗穿光显影浮尘
        const warmWhite: RgbTuple = [255, 252, 246];
        const beamRgb = mixRgb(warmWhite, pal.curPrimary, 0.12);
        const beamTailRgb = mixRgb([244, 240, 234], pal.curPrimary, 0.16);

        // 隐形画外天窗光源（位于右栏左上方之外）
        const srcX = -width * 0.06;
        const srcY = -height * 0.14;
        const dx = st.fx - srcX;
        const dy = st.fy - srcY;
        const theta = Math.atan2(dy, dx);
        const dist = Math.hypot(dx, dy);
        const totalLen = Math.max(dist * 1.48, Math.hypot(width, height) * 0.94);

        const playGain = isPlayingRef.current ? 1.1 : 0.92;
        const dragFocus = st.dragging ? 1.12 : 1;
        const masterAlpha = alpha * playGain * dragFocus * (1 + breath * 0.08);
        const widthFactor = st.dragging ? 0.84 : 1;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.translate(srcX, srcY);
        ctx.rotate(theta);

        // 1. 宽幅空气漫射光羽（零几何硬边）
        drawStretchedEllipseGlow(totalLen * 0.48, 0, totalLen * 0.56, Math.max(190, width * 0.34) * widthFactor, [
          [0, rgbaStr(warmWhite, 0.092 * masterAlpha)],
          [0.34, rgbaStr(beamRgb, 0.044 * masterAlpha)],
          [0.68, rgbaStr(beamTailRgb, 0.012 * masterAlpha)],
          [1, rgbaStr(beamTailRgb, 0)],
        ]);

        // 2. 柔焦主光柱
        drawStretchedEllipseGlow(totalLen * 0.44, 0, totalLen * 0.5, Math.max(96, width * 0.15) * widthFactor, [
          [0, rgbaStr(warmWhite, 0.128 * masterAlpha)],
          [0.42, rgbaStr(beamRgb, 0.052 * masterAlpha)],
          [0.76, rgbaStr(beamTailRgb, 0.011 * masterAlpha)],
          [1, rgbaStr(beamTailRgb, 0)],
        ]);

        // 3. 3 缕细微呼吸的丁达尔空气透射光丝
        const shafts = [
          { angle: -0.055, ry: 34, strength: 0.068, phase: 0.2 },
          { angle: 0.015, ry: 26, strength: 0.084, phase: 1.9 },
          { angle: 0.07, ry: 38, strength: 0.058, phase: 3.4 },
        ];
        for (const s of shafts) {
          const shaftBreath = prefersReducedMotion ? 1 : 0.78 + 0.22 * Math.sin(t * 0.55 + s.phase);
          ctx.save();
          ctx.rotate(s.angle);
          drawStretchedEllipseGlow(totalLen * 0.46, 0, totalLen * 0.52, s.ry * widthFactor, [
            [0, rgbaStr(warmWhite, s.strength * shaftBreath * masterAlpha)],
            [0.52, rgbaStr(beamRgb, s.strength * 0.34 * shaftBreath * masterAlpha)],
            [1, rgbaStr(beamRgb, 0)],
          ]);
          ctx.restore();
        }

        ctx.restore();

        // 4. 光束落点漫反射柔光池
        const poolRadius = Math.max(170, width * 0.23) * (st.dragging ? 0.88 : 1);
        const poolGrad = ctx.createRadialGradient(st.fx, st.fy, 0, st.fx, st.fy, poolRadius);
        poolGrad.addColorStop(0, rgbaStr(warmWhite, 0.105 * masterAlpha));
        poolGrad.addColorStop(0.45, rgbaStr(beamRgb, 0.036 * masterAlpha));
        poolGrad.addColorStop(1, rgbaStr(beamRgb, 0));
        ctx.fillStyle = poolGrad;
        ctx.beginPath();
        ctx.arc(st.fx, st.fy, poolRadius, 0, Math.PI * 2);
        ctx.fill();

        // 5. 54 颗「穿光显影」空气浮尘 + 偶发深夜微风扰动 + 穿光偶发折光微芒
        const bz = breezeRef.current;
        let breezeUx = 0;
        let breezeVy = 0;
        if (!prefersReducedMotion) {
          if (bz.nextAtMs === 0) {
            bz.nextAtMs = nowMs + 8000 + Math.random() * 14000;
          }
          if (bz.activeStartMs < 0 && nowMs >= bz.nextAtMs) {
            bz.activeStartMs = nowMs;
            bz.durationMs = 2400 + Math.random() * 1800;
            const angle = -0.55 + (Math.random() - 0.5) * 0.9;
            bz.dirX = Math.cos(angle);
            bz.dirY = Math.sin(angle);
            bz.strength = 0.00042 + Math.random() * 0.00028;
          }
          if (bz.activeStartMs >= 0) {
            const bProg = (nowMs - bz.activeStartMs) / bz.durationMs;
            if (bProg >= 1) {
              bz.activeStartMs = -1;
              bz.nextAtMs = nowMs + 20000 + Math.random() * 20000;
            } else {
              const env = Math.sin(Math.PI * bProg);
              breezeUx = bz.dirX * bz.strength * env;
              breezeVy = bz.dirY * bz.strength * env;
            }
          }
          if (nextGlintAtRef.current === 0) {
            nextGlintAtRef.current = nowMs + 5000 + Math.random() * 8000;
          }
        }

        const ux = Math.cos(theta);
        const uy = Math.sin(theta);
        const motes = dustRef.current;
        const dtScale = dt / 0.016;
        const litMoteIndices: number[] = [];

        for (let i = 0; i < motes.length; i += 1) {
          const m = motes[i];
          if (!prefersReducedMotion) {
            m.u += (m.vx + breezeUx + Math.sin(t * 0.25 + m.phase) * 0.000045) * dtScale;
            m.v += (m.vy + breezeVy + Math.cos(t * 0.2 + m.phase) * 0.000035) * dtScale;
            if (m.u < 0) m.u += 1;
            else if (m.u > 1) m.u -= 1;
            if (m.v < 0) m.v += 1;
            else if (m.v > 1) m.v -= 1;
          }

          let px = m.u * width;
          let py = m.v * height;
          const relX = px - srcX;
          const relY = py - srcY;
          const along = relX * ux + relY * uy;
          const perp = Math.abs(-relX * uy + relY * ux);
          const coneRadius = 58 + Math.max(0, along) * (st.dragging ? 0.21 : 0.28);

          const inShaft =
            along > 20 && along < totalLen
              ? Math.pow(Math.max(0, 1 - perp / coneRadius), 1.85)
              : 0;
          const inPool = Math.pow(Math.max(0, 1 - Math.hypot(px - st.fx, py - st.fy) / 220), 1.6) * 0.85;
          const visibility = Math.min(1, (inShaft + inPool) * alpha);

          if (visibility > 0.35 && m.glintStartMs === 0) {
            litMoteIndices.push(i);
          }

          let glintEnv = 0;
          if (!prefersReducedMotion && m.glintStartMs > 0) {
            const gAge = (nowMs - m.glintStartMs) / m.glintDurationMs;
            if (gAge >= 1) {
              m.glintStartMs = 0;
            } else if (gAge >= 0) {
              glintEnv = Math.sin(Math.PI * gAge);
              px += m.glintSlideX * gAge * width;
              py += m.glintSlideY * gAge * height;
            }
          }

          if (visibility > 0.025) {
            const twinkle = prefersReducedMotion
              ? 0.8
              : 0.62 + 0.38 * Math.sin(t * m.twinkleSpeed + m.phase);
            const dustAlpha = visibility * twinkle * 0.78;
            if (visibility > 0.45) {
              ctx.beginPath();
              ctx.fillStyle = `rgba(255, 252, 246, ${(dustAlpha * 0.22).toFixed(4)})`;
              ctx.arc(px, py, m.size * 2.6, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.beginPath();
            ctx.fillStyle = `rgba(255, 252, 246, ${dustAlpha.toFixed(4)})`;
            ctx.arc(px, py, m.size, 0, Math.PI * 2);
            ctx.fill();

            if (glintEnv > 0.02) {
              const arm = 4 + glintEnv * 4;
              const glintAlpha = 0.38 * glintEnv * visibility * alpha;
              ctx.save();
              ctx.strokeStyle = `rgba(255, 253, 248, ${glintAlpha.toFixed(4)})`;
              ctx.lineWidth = 0.65;
              ctx.beginPath();
              ctx.moveTo(px - arm, py);
              ctx.lineTo(px + arm, py);
              ctx.moveTo(px, py - arm);
              ctx.lineTo(px, py + arm);
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        if (!prefersReducedMotion && nowMs >= nextGlintAtRef.current) {
          if (litMoteIndices.length > 0 && alpha > 0.25) {
            const count = litMoteIndices.length > 1 && Math.random() < 0.45 ? 2 : 1;
            for (let k = 0; k < count; k += 1) {
              const chosenIdx =
                litMoteIndices[Math.floor(Math.random() * litMoteIndices.length)];
              const targetMote = motes[chosenIdx];
              targetMote.glintStartMs = nowMs;
              targetMote.glintDurationMs = 550 + Math.random() * 250;
              targetMote.glintSlideX = (Math.random() - 0.5) * 0.008;
              targetMote.glintSlideY = -(0.003 + Math.random() * 0.005);
            }
          }
          nextGlintAtRef.current = nowMs + 12000 + Math.random() * 13000;
        }
      }

      // Layer D：熄灯盲听专属星尘慢流（融合当集封面低饱和主 / 次色，绝不令纯黑暗房发灰）
      const blindAlpha = 1 - alpha;
      if (blindAlpha > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        const mistR = Math.max(width * 0.44, height * 0.46) * (1 + breath * 0.05);
        const mistX = width * 0.56;
        const mistY = height * 0.48;
        const mistGrad = ctx.createRadialGradient(mistX, mistY, 0, mistX, mistY, mistR);
        mistGrad.addColorStop(0, rgbaStr(pal.curPrimary, (0.042 + breath * 0.013) * blindAlpha));
        mistGrad.addColorStop(0.5, rgbaStr(pal.curSecondary, (0.02 + breath * 0.006) * blindAlpha));
        mistGrad.addColorStop(1, rgbaStr(pal.curSecondary, 0));
        ctx.fillStyle = mistGrad;
        ctx.beginPath();
        ctx.arc(mistX, mistY, mistR, 0, Math.PI * 2);
        ctx.fill();

        const blindMotes = blindMotesRef.current;
        const baseSilver: RgbTuple = [232, 236, 244];
        for (let i = 0; i < blindMotes.length; i += 1) {
          const bm = blindMotes[i];
          const fieldPhase = t * 0.18 + bm.phase;
          const flowVx =
            Math.cos(bm.v * Math.PI * 2.4 + fieldPhase) * bm.speed * 1.1 + bm.speed * 0.35;
          const flowVy =
            Math.sin(bm.u * Math.PI * 2.2 - fieldPhase * 0.85) * bm.speed * 0.75 - bm.speed * 0.25;

          if (!prefersReducedMotion) {
            bm.u += flowVx * dt;
            bm.v += flowVy * dt;
            if (bm.u < 0) bm.u += 1;
            else if (bm.u > 1) bm.u -= 1;
            if (bm.v < 0) bm.v += 1;
            else if (bm.v > 1) bm.v -= 1;
          }

          const edgeFade =
            Math.min(1, Math.min(bm.u, 1 - bm.u) * 8) *
            Math.min(1, Math.min(bm.v, 1 - bm.v) * 8);
          if (edgeFade <= 0.02) continue;

          const px = bm.u * width;
          const py = bm.v * height;
          const tintTarget = bm.useSecondary ? pal.curSecondary : pal.curPrimary;
          const starRgb = mixRgb(baseSilver, tintTarget, bm.tintMix);
          const twinkle = prefersReducedMotion
            ? 0.85
            : 0.68 + 0.32 * Math.sin(t * 0.9 + bm.phase);
          const starVisibility = edgeFade * twinkle * blindAlpha * (1 + breath * 0.22);

          // 极淡流动流丝拖尾
          const tailLen = 14 + breath * 10;
          const normLen = Math.hypot(flowVx, flowVy) || 1;
          const tx = px - (flowVx / normLen) * tailLen;
          const ty = py - (flowVy / normLen) * tailLen;
          const tailGrad = ctx.createLinearGradient(tx, ty, px, py);
          tailGrad.addColorStop(0, rgbaStr(starRgb, 0));
          tailGrad.addColorStop(1, rgbaStr(starRgb, Math.min(0.18, 0.14 * starVisibility)));
          ctx.strokeStyle = tailGrad;
          ctx.lineWidth = bm.size * 0.85;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(px, py);
          ctx.stroke();

          ctx.fillStyle = rgbaStr(starRgb, Math.min(0.42, 0.34 * starVisibility));
          ctx.beginPath();
          ctx.arc(px, py, bm.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 6. 点击定格/解冻瞬间微光涟漪（克制优雅，无弹窗文字）
      const activeRipples: Ripple[] = [];
      for (const rp of ripplesRef.current) {
        const age = (nowMs - rp.bornAt) / 650;
        if (age < 1) {
          const ease = 1 - Math.pow(1 - age, 3);
          const radius = 6 + ease * 38;
          const rAlpha = (1 - age) * 0.42;
          ctx.beginPath();
          ctx.strokeStyle = `rgba(255, 252, 246, ${rAlpha.toFixed(4)})`;
          ctx.lineWidth = 1;
          ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          activeRipples.push(rp);
        }
      }
      ripplesRef.current = activeRipples;

      if (!prefersReducedMotion && isLoopActive) {
        lightRafRef.current = requestAnimationFrame(renderFrame);
      } else {
        lightRafRef.current = null;
      }
    };

    drawStaticFrameRef.current = () => renderFrame(performance.now(), true);
    resize();
    renderFrame(performance.now(), true);

    let startLoopTimer: number | null = null;
    const ensureLoopRunning = () => {
      if (prefersReducedMotion || (typeof document !== 'undefined' && document.hidden)) return;
      isLoopActive = true;
      if (lightRafRef.current === null) {
        lastFrameMsRef.current = 0;
        lightRafRef.current = requestAnimationFrame(renderFrame);
      }
    };

    if (!prefersReducedMotion) {
      // 首屏先画单帧静态光场，待挂载与排版稳定后再启动连续动画循环，避免首屏抢占主线程
      startLoopTimer = window.setTimeout(ensureLoopRunning, 350);
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (lightRafRef.current !== null) {
          cancelAnimationFrame(lightRafRef.current);
          lightRafRef.current = null;
        }
      } else if (isLoopActive) {
        ensureLoopRunning();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const ro = new ResizeObserver(() => {
      resize();
      if (prefersReducedMotion || !isLoopActive) {
        renderFrame(performance.now(), true);
      }
    });
    ro.observe(canvas);
    window.addEventListener('resize', resize, { passive: true });

    return () => {
      isLoopActive = false;
      if (startLoopTimer !== null) window.clearTimeout(startLoopTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      drawStaticFrameRef.current = null;
      ro.disconnect();
      window.removeEventListener('resize', resize);
      if (lightRafRef.current !== null) {
        cancelAnimationFrame(lightRafRef.current);
        lightRafRef.current = null;
      }
      lastFrameMsRef.current = 0;
    };
  }, [beamFocusRef, prefersReducedMotion]);

  // 触发减少动态效果时的单帧静态同步刷新
  useEffect(() => {
    if (!prefersReducedMotion) return;
    const id = requestAnimationFrame(() => {
      drawStaticFrameRef.current?.();
    });
    return () => cancelAnimationFrame(id);
  }, [lampOn, prefersReducedMotion]);

  // 主舞台无冲突三态指针控制：巡游 -> 鼠标随行 / 拖曳牵引 -> 点击空白处定格
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const toLocal = (clientX: number, clientY: number) => {
      const rect = stage.getBoundingClientRect();
      return {
        x: clamp(clientX - rect.left, 0, rect.width),
        y: clamp(clientY - rect.top, 0, rect.height),
        width: rect.width,
        height: rect.height,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || isInteractiveTarget(e.target)) return;
      const st = lightStateRef.current;
      st.downTracking = true;
      st.dragging = false;
      st.downX = e.clientX;
      st.downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const st = lightStateRef.current;
      const pos = toLocal(e.clientX, e.clientY);
      st.pointerActive = true;
      st.pointerX = pos.x;
      st.pointerY = pos.y;

      if (st.downTracking && Math.hypot(e.clientX - st.downX, e.clientY - st.downY) > 7) {
        st.dragging = true;
        st.pinned = false;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const st = lightStateRef.current;
      const wasDown = st.downTracking;
      const wasDrag = st.dragging;
      st.downTracking = false;
      st.dragging = false;

      if (!wasDown || wasDrag || isInteractiveTarget(e.target)) return;
      const selected = window.getSelection()?.toString().trim();
      if (selected) return;

      const pos = toLocal(e.clientX, e.clientY);
      if (pos.width <= 0 || pos.height <= 0) return;

      if (!st.pinned) {
        st.pinned = true;
        st.pinXNorm = pos.x / pos.width;
        st.pinYNorm = pos.y / pos.height;
        ripplesRef.current.push({ x: pos.x, y: pos.y, bornAt: performance.now() });
      } else {
        st.pinned = false;
        ripplesRef.current.push({ x: pos.x, y: pos.y, bornAt: performance.now() });
      }
    };

    const onPointerLeave = () => {
      const st = lightStateRef.current;
      st.pointerActive = false;
      st.dragging = false;
      st.downTracking = false;
    };

    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerup', onPointerUp);
    stage.addEventListener('pointerleave', onPointerLeave);
    return () => {
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', onPointerUp);
      stage.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [stageRef]);

  // 合成老式台灯「咔哒」机械声
  const playLampClick = useCallback((turningOn: boolean) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!sfxCtxRef.current) {
        sfxCtxRef.current = new AudioCtx();
      }
      const ctx = sfxCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      const dur = 0.018;
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i += 1) {
        const env = Math.exp((-i / bufSize) * 6.5);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = turningOn ? 2450 : 1750;
      filter.Q.value = 3.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(turningOn ? 3200 : 2200, now + 0.011);
      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.setValueAtTime(0.032, now + 0.011);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now + 0.011);
      osc.stop(now + 0.026);
    } catch {
      // 忽略浏览器音频权限限制
    }
  }, []);

  const paintCord = useCallback(
    (stretch: number, sway: number) => {
      const tipX = 32 + sway;
      const tipY = baseCordLen + stretch;
      const ctrlX = 32 + sway * 0.42;
      const ctrlY = tipY * 0.52;

      if (cordPathRef.current) {
        cordPathRef.current.setAttribute(
          'd',
          `M 32 0 Q ${ctrlX.toFixed(2)} ${ctrlY.toFixed(2)} ${tipX.toFixed(2)} ${tipY.toFixed(2)}`
        );
      }
      if (cordWeightRef.current) {
        const tiltDeg = clamp(-sway * 0.65, -18, 18);
        cordWeightRef.current.setAttribute(
          'transform',
          `translate(${tipX.toFixed(2)}, ${tipY.toFixed(2)}) rotate(${tiltDeg.toFixed(2)})`
        );
      }
    },
    [baseCordLen]
  );

  useEffect(() => {
    paintCord(cordPhysicsRef.current.stretch, cordPhysicsRef.current.sway);
  }, [paintCord]);

  const startCordSpringLoop = useCallback(() => {
    if (prefersReducedMotion) {
      cordPhysicsRef.current.stretch = 0;
      cordPhysicsRef.current.sway = 0;
      cordPhysicsRef.current.velY = 0;
      cordPhysicsRef.current.velX = 0;
      paintCord(0, 0);
      return;
    }

    if (cordRafRef.current !== null) return;

    const tick = () => {
      const p = cordPhysicsRef.current;
      if (p.dragging) {
        paintCord(p.stretch, p.sway);
        cordRafRef.current = requestAnimationFrame(tick);
        return;
      }

      const accY = -0.22 * p.stretch;
      p.velY = (p.velY + accY) * 0.78;
      p.stretch += p.velY;

      const accX = -0.09 * p.sway;
      p.velX = (p.velX + accX) * 0.91;
      p.sway += p.velX;

      paintCord(p.stretch, p.sway);

      if (
        Math.abs(p.stretch) < 0.08 &&
        Math.abs(p.velY) < 0.08 &&
        Math.abs(p.sway) < 0.08 &&
        Math.abs(p.velX) < 0.08
      ) {
        p.stretch = 0;
        p.sway = 0;
        p.velY = 0;
        p.velX = 0;
        paintCord(0, 0);
        cordRafRef.current = null;
        return;
      }

      cordRafRef.current = requestAnimationFrame(tick);
    };

    cordRafRef.current = requestAnimationFrame(tick);
  }, [paintCord, prefersReducedMotion]);

  const triggerSwitch = useCallback(() => {
    playLampClick(!lampOn);
    onToggleLamp();
  }, [lampOn, onToggleLamp, playLampClick]);

  const handleCordPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const p = cordPhysicsRef.current;
    p.dragging = true;
    p.triggered = false;
    p.moved = false;
    p.startX = e.clientX;
    p.startY = e.clientY;
    p.velY = 0;
    p.velX = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
    startCordSpringLoop();
  };

  const handleCordPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = cordPhysicsRef.current;
    if (!p.dragging) return;
    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    if (Math.hypot(dx, dy) > 5) p.moved = true;

    p.stretch = clamp(dy, 0, MAX_STRETCH_PX);
    p.sway = clamp(dx * 0.45, -MAX_SWAY_PX, MAX_SWAY_PX);

    if (!p.triggered && p.stretch >= PULL_TRIGGER_PX) {
      p.triggered = true;
      triggerSwitch();
    }
  };

  const handleCordPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = cordPhysicsRef.current;
    if (!p.dragging) return;
    p.dragging = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (!p.moved && !p.triggered) {
      p.velY = 12;
      p.velX = 1.8;
      triggerSwitch();
    }
    startCordSpringLoop();
  };

  const handleCordKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const p = cordPhysicsRef.current;
      p.velY = 11.5;
      p.velX = 1.6;
      triggerSwitch();
      startCordSpringLoop();
    }
  };

  return (
    <>
      {/* 1. 全舞台封面光晕 + 声学几何微结构 + 丁达尔空气光柱 Canvas（移动端固定单屏视口，桌面端贴合主舞台） */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-[2] h-[100dvh] w-full lg:absolute lg:h-full"
        aria-hidden="true"
      />

      {/* 2. 右上角保留物理弹簧拉绳「拉灯」（带 data-no-light-pin 防止触发光束定格） */}
      <div
        data-no-light-pin="true"
        role="switch"
        tabIndex={0}
        aria-checked={lampOn}
        aria-label={lampOn ? '拉绳关闭光线进入盲听模式' : '拉绳唤醒丁达尔光柱'}
        title={lampOn ? '下拉或点击熄灯盲听' : '下拉或点击开灯'}
        onPointerDown={handleCordPointerDown}
        onPointerMove={handleCordPointerMove}
        onPointerUp={handleCordPointerEnd}
        onPointerCancel={handleCordPointerEnd}
        onKeyDown={handleCordKeyDown}
        className="group fixed right-1 top-16 z-30 w-11 cursor-grab touch-none select-none focus-visible:outline focus-visible:outline-white/60 active:cursor-grabbing lg:right-2 lg:top-0"
      >
        <svg
          width="44"
          height="168"
          viewBox="10 0 44 168"
          className="pointer-events-none block overflow-visible"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="2"
            r="2"
            fill={lampOn ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.22)'}
          />

          <path
            ref={cordPathRef}
            d={`M 32 0 Q 32 ${baseCordLen * 0.52} 32 ${baseCordLen}`}
            fill="none"
            stroke={lampOn ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.24)'}
            strokeWidth="1"
            strokeLinecap="round"
          />

          <g ref={cordWeightRef} transform={`translate(32, ${baseCordLen})`}>
            <circle cx="0" cy="8" r="22" fill="transparent" />
            <circle
              cx="0"
              cy="1"
              r="2.1"
              fill="none"
              stroke={lampOn ? 'rgba(255,255,255,0.58)' : 'rgba(255,255,255,0.34)'}
              strokeWidth="1"
            />
            <rect
              x="-3"
              y="3.5"
              width="6"
              height="12.5"
              rx="3"
              fill={lampOn ? '#E4E8F0' : '#4C525F'}
              stroke={lampOn ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.32)'}
              strokeWidth="0.9"
              className="transition-colors duration-300 group-hover:fill-white group-focus-visible:stroke-white"
            />
          </g>
        </svg>
      </div>
    </>
  );
});
