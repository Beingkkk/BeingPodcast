import { useReducedMotion } from 'motion/react';
import { memo, useEffect, useRef } from 'react';
import {
  createBokehDotSprite,
  createImpastoStrokeSprite,
  createRadialGlowSprite,
} from '../lib/blurBackdrop';
import {
  DEFAULT_STUDY_PALETTE,
  rgbToHex,
  type CoverPalette,
  type RgbTuple,
} from '../lib/coverPalette';
import {
  getTargetCanvasDpr,
  isCompactViewportOrTouch,
  isIgnorableMobileAddressBarResize,
} from '../lib/perfProfile';

export interface CanvasStreakNoteEvent {
  id: number;
  x: number;
  y: number;
  streakCount: number;
}

interface CinemaPointerPlaygroundProps {
  palette?: CoverPalette;
  disabled?: boolean;
  onStreakTrigger?: (event: CanvasStreakNoteEvent) => void;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  radius: number;
  phase: number;
  glow: number;
  tone: 'warm' | 'primary' | 'secondary';
}

interface OilGlazeWave {
  x: number;
  y: number;
  startR: number;
  maxR: number;
  bandWidth: number;
  age: number;
  life: number;
  color: RgbTuple;
  secondaryColor: RgbTuple;
  isPulse: boolean;
}

interface WetOilDab {
  x: number;
  y: number;
  angle: number;
  width: number;
  height: number;
  age: number;
  life: number;
  maxAlpha: number;
  tone: 'primary' | 'secondary' | 'champagne';
}

interface BokehMote {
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

interface PigmentBadge {
  x: number;
  y: number;
  label: string;
  age: number;
  life: number;
}

const CHAMPAGNE_RGB: RgbTuple = [228, 200, 142];
const IVORY_RGB: RgbTuple = [248, 242, 228];
const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, [role="tab"], [role="button"], [data-no-canvas-dblclick="true"]';
const HOLD_THRESHOLD_MS = 380;
const STREAK_WINDOW_MS = 1800;
const STREAK_TARGET = 5;

function rgba(c: RgbTuple, a: number): string {
  const clamped = Math.max(0, Math.min(1, a));
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${clamped.toFixed(4)})`;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest(INTERACTIVE_SELECTOR));
}

/**
 * 首页专属暗房「湿光油画笔触」交互彩蛋画布（零硬线条、零尾迹，统一全站厚涂印象派油画语境）：
 * 1. 移动：无边界暗房柔焦显影光池（取当集油画主次色 + 极淡暖白），所过之处空气微尘无声让路并微微亮起柔焦散景；
 * 2. 单击空白区：温润的油画罩染光波 + 2--3 抹定向厚涂颜料微笔点并轻荡微尘；连续轻点 5 次绽开宽幅显影光潮并浮现暗房手记签；
 * 3. 长按空白区（>=380ms）：蘸取当集油画真色在暗房亚麻布上按出一抹随按压舒展的湿光厚涂笔触与颜料 `#HEX` 读数，
 *    松手后笔触停留并经约 6.5s 缓慢风干融回暗房墨底（上限 5 抹防杂乱）。
 * 严格隔离所有交互热区与弹层，空闲自动休眠停止 rAF，prefers-reduced-motion 静态降级。
 */
export const CinemaPointerPlayground = memo(function CinemaPointerPlayground({
  palette = DEFAULT_STUDY_PALETTE,
  disabled = false,
  onStreakTrigger,
}: CinemaPointerPlaygroundProps) {
  const reduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cancelHoldRef = useRef<() => void>(() => {});
  const propsRef = useRef({
    palette,
    disabled,
    reduced: Boolean(reduced),
    onStreakTrigger,
  });
  propsRef.current = {
    palette,
    disabled,
    reduced: Boolean(reduced),
    onStreakTrigger,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    // 柔焦光池、空气微尘与油画笔触 1x DPR 视觉完全一致，降低 75% 高分屏填充开销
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

    const champagneBokeh = createBokehDotSprite(CHAMPAGNE_RGB, IVORY_RGB, 40);
    const champagneStroke = createImpastoStrokeSprite(CHAMPAGNE_RGB, {
      width: 128,
      height: 74,
      seed: 901,
      variant: 'dab',
    });
    const innerPoolSprite = createRadialGlowSprite(IVORY_RGB, 128, [
      [0, 1],
      [0.55, 0.34],
      [1, 0],
    ]);

    let cachedPalKey = '';
    let primaryBokeh: HTMLCanvasElement | null = null;
    let secondaryBokeh: HTMLCanvasElement | null = null;
    let primaryStroke: HTMLCanvasElement | null = null;
    let secondaryStroke: HTMLCanvasElement | null = null;
    let outerPoolPrimarySprite: HTMLCanvasElement | null = null;
    let outerPoolSecondarySprite: HTMLCanvasElement | null = null;

    const ensurePaletteSprites = (pal: CoverPalette) => {
      const key = `${pal.primary.join(',')}|${pal.secondary.join(',')}`;
      if (key !== cachedPalKey) {
        cachedPalKey = key;
        primaryBokeh = createBokehDotSprite(pal.primary, IVORY_RGB, 40);
        secondaryBokeh = createBokehDotSprite(pal.secondary, IVORY_RGB, 40);
        outerPoolPrimarySprite = createRadialGlowSprite(pal.primary, 128, [
          [0, 1],
          [0.44, 0.45],
          [0.78, 0.13],
          [1, 0],
        ]);
        outerPoolSecondarySprite = createRadialGlowSprite(pal.secondary, 128, [
          [0, 0.72],
          [0.54, 0.28],
          [1, 0],
        ]);
        primaryStroke = createImpastoStrokeSprite(pal.primary, {
          width: 148,
          height: 86,
          seed: pal.primary[0] * 17 + pal.primary[1] * 31 + 7,
          variant: 'broad',
        });
        secondaryStroke = createImpastoStrokeSprite(pal.secondary, {
          width: 128,
          height: 76,
          seed: pal.secondary[0] * 19 + pal.secondary[2] * 29 + 13,
          variant: 'dab',
        });
      }
    };

    const motes: AmbientMote[] = Array.from({ length: 22 }, (_, i) => {
      const bvx = (i % 2 === 0 ? 1 : -1) * (2.6 + (i % 4) * 1.1);
      const bvy = -1.8 - (i % 5) * 0.9;
      return {
        x: (((i * 0.6180339887 + 0.05) % 1) * 0.94 + 0.03) * width,
        y: (((i * 0.3819660113 + 0.14) % 1) * 0.9 + 0.05) * height,
        vx: bvx,
        vy: bvy,
        baseVx: bvx,
        baseVy: bvy,
        radius: 1.15 + (i % 4) * 0.42,
        phase: i * 1.41,
        glow: 0,
        tone: i % 3 === 0 ? 'warm' : i % 3 === 1 ? 'primary' : 'secondary',
      };
    });

    const waves: OilGlazeWave[] = [];
    const wetDabs: WetOilDab[] = [];
    const bokehMotes: BokehMote[] = [];
    const badges: PigmentBadge[] = [];

    const pointer = {
      inside: false,
      presence: 0,
      x: width * 0.5,
      y: height * 0.5,
      smoothX: width * 0.5,
      smoothY: height * 0.5,
      vx: 0,
      vy: 0,
      lastX: width * 0.5,
      lastY: height * 0.5,
      lastMoveMs: 0,
    };

    const hold = {
      pointerId: -1,
      pending: false,
      active: false,
      x: 0,
      y: 0,
      startX: 0,
      startY: 0,
      angle: -0.34,
      activeStartMs: 0,
      timerId: 0 as number,
    };

    let streakCount = 0;
    let lastClickMs = 0;
    let rippleCounter = 0;
    let rafId = 0;
    let lastNowMs = 0;
    let lastDrawMs = 0;
    let tickPhase = 0;
    let seed = 4271;

    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const updateStateAttr = (state: 'idle' | 'live' | 'reduced') => {
      canvas.setAttribute('data-playground-state', state);
    };
    updateStateAttr(propsRef.current.reduced ? 'reduced' : 'idle');

    const clearHoldTimer = () => {
      if (hold.timerId) {
        window.clearTimeout(hold.timerId);
        hold.timerId = 0;
      }
    };

    const cancelHold = () => {
      clearHoldTimer();
      hold.pending = false;
      hold.active = false;
      hold.pointerId = -1;
      canvas.setAttribute('data-hold-active', 'false');
    };
    cancelHoldRef.current = cancelHold;

    const wake = () => {
      if (propsRef.current.reduced || propsRef.current.disabled) return;
      if (rafId !== 0) return;
      lastNowMs = 0;
      lastDrawMs = 0;
      updateStateAttr('live');
      rafId = window.requestAnimationFrame(tick);
    };

    const spawnClickGlaze = (x: number, y: number, isPulse: boolean) => {
      const pal = propsRef.current.palette;
      ensurePaletteSprites(pal);
      rippleCounter += 1;
      canvas.setAttribute('data-ripple-count', String(rippleCounter));

      if (propsRef.current.reduced) return;

      waves.push({
        x,
        y,
        startR: isPulse ? 18 : 10,
        maxR: isPulse ? Math.min(340, Math.max(width, height) * 0.27) : 104,
        bandWidth: isPulse ? 56 : 26,
        age: 0,
        life: isPulse ? 1.45 : 1.05,
        color: isPulse ? CHAMPAGNE_RGB : pal.primary,
        secondaryColor: isPulse ? pal.primary : pal.secondary,
        isPulse,
      });

      // 单击额外轻点 2 抹定向印象派厚涂微笔点（约 1.8s 柔和溶入暗房）
      const dabCount = isPulse ? 3 : 2;
      for (let d = 0; d < dabCount; d += 1) {
        const ang = -0.52 + nextRand() * 0.78 + d * 0.35;
        const offsetDist = (isPulse ? 16 : 6) + nextRand() * (isPulse ? 24 : 14);
        wetDabs.push({
          x: x + Math.cos(ang) * offsetDist,
          y: y + Math.sin(ang) * offsetDist,
          angle: ang,
          width: (isPulse ? 78 : 54) + nextRand() * 26,
          height: (isPulse ? 44 : 30) + nextRand() * 14,
          age: 0,
          life: isPulse ? 2.4 : 1.75,
          maxAlpha: isPulse ? 0.34 : 0.26,
          tone: d === 0 ? 'primary' : d === 1 ? 'secondary' : 'champagne',
        });
      }
      if (wetDabs.length > 9) {
        wetDabs.splice(0, wetDabs.length - 9);
      }

      const pushRadius = isPulse ? 245 : 158;
      const pushForce = isPulse ? 115 : 64;
      for (const m of motes) {
        const dx = m.x - x;
        const dy = m.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < pushRadius) {
          const factor = (1 - dist / pushRadius) * pushForce;
          m.vx += (dx / dist) * factor;
          m.vy += (dy / dist) * factor;
          m.glow = Math.max(m.glow, (1 - dist / pushRadius) * 0.85);
        }
      }

      const emitCount = isPulse ? 7 : 3;
      for (let k = 0; k < emitCount && bokehMotes.length < 28; k += 1) {
        const angle = (k / emitCount) * Math.PI * 2 + nextRand() * 0.8;
        const spd = (isPulse ? 26 : 14) + nextRand() * (isPulse ? 36 : 18);
        bokehMotes.push({
          x: x + Math.cos(angle) * (6 + nextRand() * 10),
          y: y + Math.sin(angle) * (6 + nextRand() * 10),
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 6,
          radius: (isPulse ? 2.4 : 1.8) + nextRand() * 2.2,
          age: 0,
          life: 1.05 + nextRand() * 0.75,
          alpha: isPulse ? 0.42 : 0.3,
          color: k % 2 === 0 ? pal.primary : CHAMPAGNE_RGB,
        });
      }

      if (waves.length > 10) {
        waves.splice(0, waves.length - 10);
      }
      wake();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (propsRef.current.disabled || propsRef.current.reduced) return;

      if (hold.pending && e.pointerId === hold.pointerId) {
        const moved = Math.hypot(e.clientX - hold.startX, e.clientY - hold.startY);
        if (moved > 10) {
          cancelHold();
        }
      } else if (hold.active && e.pointerId === hold.pointerId) {
        const dx = e.clientX - hold.x;
        const dy = e.clientY - hold.y;
        if (Math.hypot(dx, dy) > 2) {
          hold.angle = Math.atan2(dy, dx);
        }
        hold.x = e.clientX;
        hold.y = e.clientY;
      }

      if (e.pointerType === 'touch') return;

      const now = performance.now();
      const firstEnter = !pointer.inside;
      pointer.inside = true;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (firstEnter) {
        pointer.smoothX = e.clientX;
        pointer.smoothY = e.clientY;
        pointer.lastX = e.clientX;
        pointer.lastY = e.clientY;
        pointer.vx = 0;
        pointer.vy = 0;
        pointer.lastMoveMs = now;
        wake();
        return;
      }

      const dtSec = Math.max(0.012, (now - pointer.lastMoveMs) / 1000);
      const rawVx = (e.clientX - pointer.lastX) / dtSec;
      const rawVy = (e.clientY - pointer.lastY) / dtSec;
      pointer.vx = Math.max(-720, Math.min(720, rawVx));
      pointer.vy = Math.max(-720, Math.min(720, rawVy));
      pointer.lastX = e.clientX;
      pointer.lastY = e.clientY;
      pointer.lastMoveMs = now;

      wake();
    };

    const onPointerLeave = () => {
      pointer.inside = false;
      pointer.vx = 0;
      pointer.vy = 0;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (propsRef.current.disabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (isInteractiveTarget(e.target)) return;

      cancelHold();
      hold.pointerId = e.pointerId;
      hold.pending = true;
      hold.x = e.clientX;
      hold.y = e.clientY;
      hold.startX = e.clientX;
      hold.startY = e.clientY;
      hold.angle = -0.44 + (nextRand() - 0.5) * 0.42;

      if (!propsRef.current.reduced) {
        hold.timerId = window.setTimeout(() => {
          if (!hold.pending || propsRef.current.disabled) return;
          hold.pending = false;
          hold.active = true;
          hold.activeStartMs = performance.now();
          canvas.setAttribute('data-hold-active', 'true');
          wake();
        }, HOLD_THRESHOLD_MS);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (hold.pointerId !== e.pointerId) return;

      const wasActive = hold.active;
      const wasPending = hold.pending;
      const releaseX = e.clientX;
      const releaseY = e.clientY;
      const releaseAngle = hold.angle;
      const moved = Math.hypot(releaseX - hold.startX, releaseY - hold.startY);
      const heldMs = wasActive ? Math.max(0, performance.now() - hold.activeStartMs) : 0;

      cancelHold();

      if (propsRef.current.disabled) return;

      if (wasActive) {
        // 长按湿光厚涂笔触落笔：留下一抹随 6.5s 缓慢风干融回暗房亚麻布的真色油彩笔触
        const holdSec = Math.min(9.9, Math.max(0.4, (heldMs + HOLD_THRESHOLD_MS) / 1000));
        const pal = propsRef.current.palette;
        const hex = rgbToHex(pal.primary);
        const label = `OIL DAB · ${hex} · ${holdSec.toFixed(1)}s`;
        canvas.setAttribute('data-last-exposure', `${holdSec.toFixed(1)}s`);
        canvas.setAttribute('data-last-dab', hex);

        if (!propsRef.current.reduced) {
          ensurePaletteSprites(pal);
          const growth = Math.min(1, heldMs / 950);
          // 主笔触 + 微微错位冷暖副笔触，呈现真实刮刀厚涂叠色感，停留 6.5s 缓慢风干
          wetDabs.push({
            x: releaseX,
            y: releaseY,
            angle: releaseAngle,
            width: 112 + growth * 58,
            height: 62 + growth * 30,
            age: 0,
            life: 6.5,
            maxAlpha: 0.48,
            tone: 'primary',
          });
          wetDabs.push({
            x: releaseX + Math.cos(releaseAngle + 1.2) * 14,
            y: releaseY + Math.sin(releaseAngle + 1.2) * 14,
            angle: releaseAngle + 0.14,
            width: 82 + growth * 34,
            height: 44 + growth * 18,
            age: 0,
            life: 5.6,
            maxAlpha: 0.32,
            tone: 'secondary',
          });
          if (wetDabs.length > 10) {
            wetDabs.splice(0, wetDabs.length - 10);
          }

          waves.push({
            x: releaseX,
            y: releaseY,
            startR: 22,
            maxR: 138,
            bandWidth: 32,
            age: 0,
            life: 1.05,
            color: pal.primary,
            secondaryColor: CHAMPAGNE_RGB,
            isPulse: false,
          });
          badges.push({
            x: releaseX,
            y: releaseY,
            label,
            age: 0,
            life: 1.35,
          });
          for (const m of motes) {
            const dx = m.x - releaseX;
            const dy = m.y - releaseY;
            const dist = Math.hypot(dx, dy);
            if (dist > 1 && dist < 245) {
              const nx = dx / dist;
              const ny = dy / dist;
              const burst = (1 - dist / 245) * 116 + 18;
              m.vx += nx * burst - ny * burst * 0.38;
              m.vy += ny * burst + nx * burst * 0.38;
              m.glow = Math.max(m.glow, 0.88);
            }
          }
          for (let k = 0; k < 6 && bokehMotes.length < 30; k += 1) {
            const angle = (k / 6) * Math.PI * 2 + nextRand() * 0.45;
            const spd = 28 + nextRand() * 44;
            bokehMotes.push({
              x: releaseX + Math.cos(angle) * 16,
              y: releaseY + Math.sin(angle) * 16,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd,
              radius: 2.0 + nextRand() * 2.0,
              age: 0,
              life: 0.95 + nextRand() * 0.45,
              alpha: 0.4,
              color: k % 2 === 0 ? pal.primary : CHAMPAGNE_RGB,
            });
          }
          wake();
        }
        return;
      }

      if (wasPending && moved <= 10 && !isInteractiveTarget(e.target)) {
        const now = performance.now();
        if (now - lastClickMs <= STREAK_WINDOW_MS) {
          streakCount += 1;
        } else {
          streakCount = 1;
        }
        lastClickMs = now;

        if (streakCount >= STREAK_TARGET) {
          streakCount = 0;
          spawnClickGlaze(releaseX, releaseY, true);
          propsRef.current.onStreakTrigger?.({
            id: Date.now(),
            x: releaseX,
            y: releaseY,
            streakCount: STREAK_TARGET,
          });
        } else {
          spawnClickGlaze(releaseX, releaseY, false);
        }
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (hold.pointerId === e.pointerId) {
        cancelHold();
      }
    };

    const tick = (nowMs: number) => {
      if (propsRef.current.reduced || propsRef.current.disabled) {
        ctx.clearRect(0, 0, width, height);
        rafId = 0;
        updateStateAttr(propsRef.current.reduced ? 'reduced' : 'idle');
        return;
      }

      if (document.hidden) {
        lastNowMs = nowMs;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const minFrameMs = compactMode ? 31 : 15;
      if (lastDrawMs > 0 && nowMs - lastDrawMs < minFrameMs) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      lastDrawMs = nowMs;

      const dtSec =
        lastNowMs > 0 ? Math.min(0.05, Math.max(0.004, (nowMs - lastNowMs) / 1000)) : 0.0167;
      lastNowMs = nowMs;
      tickPhase += dtSec;

      const pal = propsRef.current.palette;
      ensurePaletteSprites(pal);
      const posLerp = 1 - Math.exp(-dtSec * 8.5);
      pointer.smoothX += (pointer.x - pointer.smoothX) * posLerp;
      pointer.smoothY += (pointer.y - pointer.smoothY) * posLerp;
      pointer.vx *= Math.pow(0.08, dtSec);
      pointer.vy *= Math.pow(0.08, dtSec);
      const targetPresence = pointer.inside ? 1 : 0;
      pointer.presence += (targetPresence - pointer.presence) * (1 - Math.exp(-dtSec * 4.8));
      if (pointer.presence < 0.004) pointer.presence = 0;

      ctx.clearRect(0, 0, width, height);

      // 1. 无边界暗房柔焦显影光池（复用预烘焙径向光斑图章，零每帧渐变分配）
      if (pointer.presence > 0.004) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        const outerR = 236;
        if (outerPoolPrimarySprite) {
          ctx.globalAlpha = 0.068 * pointer.presence;
          ctx.drawImage(
            outerPoolPrimarySprite,
            pointer.smoothX - outerR,
            pointer.smoothY - outerR,
            outerR * 2,
            outerR * 2
          );
        }
        if (outerPoolSecondarySprite) {
          const secR = 196;
          ctx.globalAlpha = 0.032 * pointer.presence;
          ctx.drawImage(
            outerPoolSecondarySprite,
            pointer.smoothX - secR,
            pointer.smoothY - secR,
            secR * 2,
            secR * 2
          );
        }
        if (innerPoolSprite) {
          const innerR = 114;
          ctx.globalAlpha = 0.048 * pointer.presence;
          ctx.drawImage(
            innerPoolSprite,
            pointer.smoothX - innerR,
            pointer.smoothY - innerR,
            innerR * 2,
            innerR * 2
          );
        }
        ctx.restore();
      }

      // 2. 缓慢风干中的湿光厚涂油画笔触（长按与单击留痕，优雅消散于暗房亚麻底）
      if (wetDabs.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = wetDabs.length - 1; i >= 0; i -= 1) {
          const dab = wetDabs[i];
          dab.age += dtSec;
          if (dab.age >= dab.life) {
            wetDabs.splice(i, 1);
            continue;
          }
          const p = dab.age / dab.life;
          const fadeIn = Math.min(1, p / 0.08);
          const dryFade = Math.pow(1 - p, 1.35);
          const alpha = dab.maxAlpha * fadeIn * dryFade;
          if (alpha <= 0.004) continue;

          const sprite =
            dab.tone === 'primary'
              ? primaryStroke
              : dab.tone === 'secondary'
                ? secondaryStroke
                : champagneStroke;
          if (!sprite) continue;

          const scaleGrow = 0.94 + Math.min(0.14, p * 0.22);
          ctx.save();
          ctx.translate(dab.x, dab.y);
          ctx.rotate(dab.angle);
          ctx.globalAlpha = Math.min(0.68, alpha);
          ctx.drawImage(
            sprite,
            (-dab.width * scaleGrow) * 0.5,
            (-dab.height * scaleGrow) * 0.5,
            dab.width * scaleGrow,
            dab.height * scaleGrow
          );
          ctx.restore();
        }
        ctx.restore();
      }

      // 3. 空气微尘无声让路 × 柔焦散景微亮
      let excessMotion = 0;
      let maxGlow = 0;

      for (const m of motes) {
        m.vx += (m.baseVx - m.vx) * Math.min(1, dtSec * 2.1);
        m.vy += (m.baseVy - m.vy) * Math.min(1, dtSec * 2.1);
        let targetGlow = 0;

        if (hold.active) {
          const dx = hold.x - m.x;
          const dy = hold.y - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 16 && dist < 255) {
            const nx = dx / dist;
            const ny = dy / dist;
            const pull = (1 - dist / 255) * 166;
            m.vx += (nx * pull - ny * pull * 0.58) * dtSec;
            m.vy += (ny * pull + nx * pull * 0.58) * dtSec;
            targetGlow = (1 - dist / 255) * 0.9;
          }
        } else if (pointer.presence > 0.01) {
          const dx = m.x - pointer.smoothX;
          const dy = m.y - pointer.smoothY;
          const dist = Math.hypot(dx, dy);
          const wakeRadius = 156;
          if (dist > 0.5 && dist < wakeRadius) {
            const prox = 1 - dist / wakeRadius;
            targetGlow = Math.pow(prox, 1.2) * pointer.presence;

            if (dist < 108) {
              const nx = dx / dist;
              const ny = dy / dist;
              const repel = Math.pow(1 - dist / 108, 1.45) * 58 * pointer.presence;
              m.vx += (nx * repel + pointer.vx * 0.045 * prox) * dtSec;
              m.vy += (ny * repel + pointer.vy * 0.045 * prox) * dtSec;
            }
          }
        }

        const glowLerp = 1 - Math.exp(-dtSec * (targetGlow > m.glow ? 6.5 : 2.6));
        m.glow += (targetGlow - m.glow) * glowLerp;
        if (m.glow < 0.004) m.glow = 0;

        m.x += m.vx * dtSec;
        m.y += (m.vy + Math.sin(tickPhase * 0.95 + m.phase) * 1.8) * dtSec;
        if (m.x > width + 18) m.x = -18;
        if (m.x < -18) m.x = width + 18;
        if (m.y < -18) m.y = height + 18;
        if (m.y > height + 18) m.y = -18;

        excessMotion += Math.abs(m.vx - m.baseVx) + Math.abs(m.vy - m.baseVy);
        if (m.glow > maxGlow) maxGlow = m.glow;

        if (m.glow > 0.015) {
          const bokehR = m.radius * (3.2 + m.glow * 3.6);
          const sprite =
            m.tone === 'warm'
              ? champagneBokeh
              : m.tone === 'primary'
                ? primaryBokeh
                : secondaryBokeh;
          if (sprite) {
            ctx.globalAlpha = Math.min(1, 0.16 + m.glow * 0.46);
            ctx.drawImage(sprite, m.x - bokehR, m.y - bokehR, bokehR * 2, bokehR * 2);
          }
        }
      }
      ctx.globalAlpha = 1;

      // 4. 点击与落笔绽放的柔焦散景微尘
      for (let i = bokehMotes.length - 1; i >= 0; i -= 1) {
        const b = bokehMotes[i];
        b.age += dtSec;
        if (b.age >= b.life) {
          bokehMotes.splice(i, 1);
          continue;
        }
        b.x += b.vx * dtSec;
        b.y += b.vy * dtSec;
        b.vx *= Math.pow(0.24, dtSec);
        b.vy *= Math.pow(0.24, dtSec);

        const p = b.age / b.life;
        const env = Math.sin(Math.min(1, p / 0.22) * Math.PI * 0.5) * Math.pow(1 - p, 1.45);
        const alpha = b.alpha * env;
        if (alpha <= 0.004) continue;
        const r = b.radius * (2.6 + p * 2.2);
        const sprite = b.color === CHAMPAGNE_RGB ? champagneBokeh : primaryBokeh;
        if (sprite) {
          ctx.globalAlpha = Math.min(1, alpha);
          ctx.drawImage(sprite, b.x - r, b.y - r, r * 2, r * 2);
        }
      }
      ctx.globalAlpha = 1;

      // 5. 温润油画罩染光波 & 5 连击显影光潮
      for (let i = waves.length - 1; i >= 0; i -= 1) {
        const rp = waves[i];
        rp.age += dtSec;
        if (rp.age >= rp.life) {
          waves.splice(i, 1);
          continue;
        }
        const p = rp.age / rp.life;
        const ease = 1 - Math.pow(1 - p, 3);
        const curR = rp.startR + (rp.maxR - rp.startR) * ease;
        const fade = Math.sin(Math.min(1, p / 0.14) * Math.PI * 0.5) * Math.pow(1 - p, 1.55);
        const halfBand = rp.bandWidth * (0.75 + p * 0.55);
        const innerR = Math.max(0, curR - halfBand);
        const outerR = curR + halfBand;
        const peakStop = outerR > innerR ? (curR - innerR) / (outerR - innerR) : 0.5;
        const peakAlpha = fade * (rp.isPulse ? 0.24 : 0.2);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const bandGrad = ctx.createRadialGradient(rp.x, rp.y, innerR, rp.x, rp.y, outerR);
        bandGrad.addColorStop(0, rgba(rp.color, 0));
        bandGrad.addColorStop(
          Math.max(0.05, peakStop - 0.18),
          rgba(rp.secondaryColor, peakAlpha * 0.42)
        );
        bandGrad.addColorStop(peakStop, rgba(rp.color, peakAlpha));
        bandGrad.addColorStop(
          Math.min(0.95, peakStop + 0.18),
          rgba(IVORY_RGB, peakAlpha * 0.34)
        );
        bandGrad.addColorStop(1, rgba(rp.color, 0));

        ctx.fillStyle = bandGrad;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, outerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. 长按暗房湿光厚涂笔触蓄色（替代旧版 f/1.4 相机镜头环）
      if (hold.active) {
        const elapsedSec = Math.max(0.4, (nowMs - hold.activeStartMs + HOLD_THRESHOLD_MS) / 1000);
        const expand = Math.min(1, (nowMs - hold.activeStartMs) / 950);
        const haloR = 48 + expand * 36;
        const dabW = 92 + expand * 66;
        const dabH = 52 + expand * 34;

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const holdGlow = ctx.createRadialGradient(hold.x, hold.y, 4, hold.x, hold.y, haloR * 1.55);
        holdGlow.addColorStop(0, rgba(pal.primary, 0.22));
        holdGlow.addColorStop(0.52, rgba(pal.secondary, 0.11));
        holdGlow.addColorStop(1, rgba(pal.primary, 0));
        ctx.fillStyle = holdGlow;
        ctx.beginPath();
        ctx.arc(hold.x, hold.y, haloR * 1.55, 0, Math.PI * 2);
        ctx.fill();

        if (primaryStroke) {
          ctx.save();
          ctx.translate(hold.x, hold.y);
          ctx.rotate(hold.angle + Math.sin(tickPhase * 1.6) * 0.04);
          ctx.globalAlpha = 0.36 + expand * 0.22;
          ctx.drawImage(primaryStroke, -dabW * 0.5, -dabH * 0.5, dabW, dabH);
          ctx.restore();
        }
        if (secondaryStroke) {
          ctx.save();
          ctx.translate(hold.x + 10, hold.y + 7);
          ctx.rotate(hold.angle + 0.18);
          ctx.globalAlpha = 0.2 + expand * 0.16;
          ctx.drawImage(secondaryStroke, -dabW * 0.38, -dabH * 0.38, dabW * 0.76, dabH * 0.76);
          ctx.restore();
        }
        ctx.restore();

        // 极轻颜料色号与浸色时长读数
        const readoutX = Math.min(width - 134, hold.x + haloR * 0.8 + 10);
        const readoutY = Math.max(24, hold.y + 4);
        ctx.save();
        ctx.font = '500 10px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillStyle = rgba(CHAMPAGNE_RGB, 0.82);
        ctx.fillText(`${rgbToHex(pal.primary)} · ${elapsedSec.toFixed(1)}s`, readoutX, readoutY);
        ctx.restore();
      }

      // 7. 松手短暂闪灭的 OIL DAB 颜料落笔微标
      for (let i = badges.length - 1; i >= 0; i -= 1) {
        const b = badges[i];
        b.age += dtSec;
        if (b.age >= b.life) {
          badges.splice(i, 1);
          continue;
        }
        const p = b.age / b.life;
        const alpha = Math.sin(Math.min(1, p / 0.16) * Math.PI * 0.5) * Math.pow(1 - p, 1.45);
        const bx = Math.min(width - 156, Math.max(16, b.x + 14));
        const by = Math.max(28, b.y - 12 - p * 12);
        ctx.save();
        ctx.font = '500 10px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillStyle = rgba(IVORY_RGB, alpha * 0.78);
        ctx.fillText(b.label, bx, by);
        ctx.restore();
      }

      const stillActive =
        pointer.presence > 0.004 ||
        hold.active ||
        waves.length > 0 ||
        wetDabs.length > 0 ||
        bokehMotes.length > 0 ||
        badges.length > 0 ||
        maxGlow > 0.015 ||
        excessMotion > 5;

      if (!stillActive) {
        ctx.clearRect(0, 0, width, height);
        rafId = 0;
        lastNowMs = 0;
        updateStateAttr('idle');
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerCancel, { passive: true });

    return () => {
      cancelHold();
      cancelHoldRef.current = () => {};
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (reduced) {
      cancelHoldRef.current();
      canvas.setAttribute('data-playground-state', 'reduced');
    } else if (disabled) {
      cancelHoldRef.current();
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      canvas.setAttribute('data-playground-state', 'idle');
      canvas.setAttribute('data-hold-active', 'false');
    }
  }, [disabled, reduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="cinema-pointer-canvas"
      data-playground-state={reduced ? 'reduced' : 'idle'}
      data-playground-style="impasto-oil"
      data-hold-active="false"
      data-ripple-count="0"
      className="pointer-events-none fixed inset-0 z-[15] h-full w-full select-none"
    />
  );
});
