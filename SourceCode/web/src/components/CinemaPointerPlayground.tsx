import { useReducedMotion } from 'motion/react';
import { memo, useEffect, useRef } from 'react';
import { createBokehDotSprite } from '../lib/blurBackdrop';
import { DEFAULT_STUDY_PALETTE, type CoverPalette, type RgbTuple } from '../lib/coverPalette';
import {
  getTargetCanvasDpr,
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

interface SoftWashRipple {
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

interface ExposureBadge {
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
 * 首页专属暗房光学交互彩蛋画布（方案 A · 零硬线条、零尾迹）：
 * 1. 移动：无边界暗房柔焦显影光池（取当前篇章水彩主次色 + 极淡暖白），所过之处空气微尘无声让路并微微亮起柔焦散景；
 * 2. 单击空白区：温润的水彩散焦径向光波涟漪 + 微尘轻荡，连续轻点 5 次绽开宽幅显影光潮并浮现隐秘暗房手记签；
 * 3. 长按空白区（>=380ms）：克制柔和的慢门曝光对焦环 + 实时曝光读数 + 微尘旋聚，松手柔焦绽放并闪现 EXP LOCKED。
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
    let dpr = getTargetCanvasDpr(1, 2);

    const resize = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      if (isIgnorableMobileAddressBarResize(width, height, nextW, nextH)) {
        return;
      }
      width = nextW;
      height = nextH;
      dpr = getTargetCanvasDpr(1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const champagneSprite = createBokehDotSprite(CHAMPAGNE_RGB, IVORY_RGB, 40);
    let cachedPalKey = '';
    let primarySprite: HTMLCanvasElement | null = null;
    let secondarySprite: HTMLCanvasElement | null = null;
    const ensurePaletteSprites = (pal: CoverPalette) => {
      const key = `${pal.primary.join(',')}|${pal.secondary.join(',')}`;
      if (key !== cachedPalKey) {
        cachedPalKey = key;
        primarySprite = createBokehDotSprite(pal.primary, IVORY_RGB, 40);
        secondarySprite = createBokehDotSprite(pal.secondary, IVORY_RGB, 40);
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

    const ripples: SoftWashRipple[] = [];
    const bokehMotes: BokehMote[] = [];
    const badges: ExposureBadge[] = [];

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
      activeStartMs: 0,
      timerId: 0 as number,
    };

    let streakCount = 0;
    let lastClickMs = 0;
    let rippleCounter = 0;
    let rafId = 0;
    let lastNowMs = 0;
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
      updateStateAttr('live');
      rafId = window.requestAnimationFrame(tick);
    };

    const spawnClickRipple = (x: number, y: number, isPulse: boolean) => {
      const pal = propsRef.current.palette;
      ensurePaletteSprites(pal);
      rippleCounter += 1;
      canvas.setAttribute('data-ripple-count', String(rippleCounter));

      if (propsRef.current.reduced) return;

      ripples.push({
        x,
        y,
        startR: isPulse ? 18 : 10,
        maxR: isPulse ? Math.min(340, Math.max(width, height) * 0.27) : 102,
        bandWidth: isPulse ? 56 : 26,
        age: 0,
        life: isPulse ? 1.45 : 1.05,
        color: isPulse ? CHAMPAGNE_RGB : pal.primary,
        secondaryColor: isPulse ? pal.primary : pal.secondary,
        isPulse,
      });

      // 落点水波轻柔荡开周围微尘，并唤起几粒极轻柔焦水光散景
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

      if (ripples.length > 10) {
        ripples.splice(0, ripples.length - 10);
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
      const moved = Math.hypot(releaseX - hold.startX, releaseY - hold.startY);
      const heldMs = wasActive ? Math.max(0, performance.now() - hold.activeStartMs) : 0;

      cancelHold();

      if (propsRef.current.disabled) return;

      if (wasActive) {
        // 长按慢门曝光结束：柔焦水光波环 + 散景微尘切线绽放 + 短暂 EXP LOCKED 微标
        const expSec = Math.min(9.9, Math.max(0.4, (heldMs + HOLD_THRESHOLD_MS) / 1000));
        const label = `EXP LOCKED · ${expSec.toFixed(1)}s`;
        canvas.setAttribute('data-last-exposure', `${expSec.toFixed(1)}s`);

        if (!propsRef.current.reduced) {
          const pal = propsRef.current.palette;
      ensurePaletteSprites(pal);
          ripples.push({
            x: releaseX,
            y: releaseY,
            startR: 26,
            maxR: 152,
            bandWidth: 34,
            age: 0,
            life: 1.05,
            color: CHAMPAGNE_RGB,
            secondaryColor: pal.primary,
            isPulse: false,
          });
          badges.push({
            x: releaseX,
            y: releaseY,
            label,
            age: 0,
            life: 0.96,
          });
          for (const m of motes) {
            const dx = m.x - releaseX;
            const dy = m.y - releaseY;
            const dist = Math.hypot(dx, dy);
            if (dist > 1 && dist < 245) {
              const nx = dx / dist;
              const ny = dy / dist;
              const burst = (1 - dist / 245) * 128 + 22;
              m.vx += nx * burst - ny * burst * 0.42;
              m.vy += ny * burst + nx * burst * 0.42;
              m.glow = Math.max(m.glow, 0.9);
            }
          }
          for (let k = 0; k < 8 && bokehMotes.length < 32; k += 1) {
            const angle = (k / 8) * Math.PI * 2 + nextRand() * 0.4;
            const spd = 34 + nextRand() * 52;
            bokehMotes.push({
              x: releaseX + Math.cos(angle) * 18,
              y: releaseY + Math.sin(angle) * 18,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd,
              radius: 2.0 + nextRand() * 2.2,
              age: 0,
              life: 0.95 + nextRand() * 0.45,
              alpha: 0.44,
              color: k % 2 === 0 ? CHAMPAGNE_RGB : pal.primary,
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
          spawnClickRipple(releaseX, releaseY, true);
          propsRef.current.onStreakTrigger?.({
            id: Date.now(),
            x: releaseX,
            y: releaseY,
            streakCount: STREAK_TARGET,
          });
        } else {
          spawnClickRipple(releaseX, releaseY, false);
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

      const dtSec =
        lastNowMs > 0 ? Math.min(0.05, Math.max(0.004, (nowMs - lastNowMs) / 1000)) : 0.0167;
      lastNowMs = nowMs;
      tickPhase += dtSec;

      const pal = propsRef.current.palette;
      ensurePaletteSprites(pal);
      // 柔和阻尼追随指针与淡入淡出存在感，零生硬跳变
      const posLerp = 1 - Math.exp(-dtSec * 8.5);
      pointer.smoothX += (pointer.x - pointer.smoothX) * posLerp;
      pointer.smoothY += (pointer.y - pointer.smoothY) * posLerp;
      pointer.vx *= Math.pow(0.08, dtSec);
      pointer.vy *= Math.pow(0.08, dtSec);
      const targetPresence = pointer.inside ? 1 : 0;
      pointer.presence += (targetPresence - pointer.presence) * (1 - Math.exp(-dtSec * 4.8));
      if (pointer.presence < 0.004) pointer.presence = 0;

      ctx.clearRect(0, 0, width, height);

      // 1. 方案 A 核心：无边界暗房柔焦显影光池（零硬边、零直线）
      if (pointer.presence > 0.004) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        const outerR = 236;
        const outerGrad = ctx.createRadialGradient(
          pointer.smoothX,
          pointer.smoothY,
          0,
          pointer.smoothX,
          pointer.smoothY,
          outerR
        );
        outerGrad.addColorStop(0, rgba(pal.primary, 0.068 * pointer.presence));
        outerGrad.addColorStop(0.42, rgba(pal.secondary, 0.032 * pointer.presence));
        outerGrad.addColorStop(0.76, rgba(pal.primary, 0.009 * pointer.presence));
        outerGrad.addColorStop(1, rgba(pal.primary, 0));
        ctx.fillStyle = outerGrad;
        ctx.beginPath();
        ctx.arc(pointer.smoothX, pointer.smoothY, outerR, 0, Math.PI * 2);
        ctx.fill();

        const innerR = 114;
        const innerGrad = ctx.createRadialGradient(
          pointer.smoothX,
          pointer.smoothY,
          0,
          pointer.smoothX,
          pointer.smoothY,
          innerR
        );
        innerGrad.addColorStop(0, rgba(IVORY_RGB, 0.048 * pointer.presence));
        innerGrad.addColorStop(0.55, rgba(CHAMPAGNE_RGB, 0.016 * pointer.presence));
        innerGrad.addColorStop(1, rgba(IVORY_RGB, 0));
        ctx.fillStyle = innerGrad;
        ctx.beginPath();
        ctx.arc(pointer.smoothX, pointer.smoothY, innerR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. 方案 A 核心：空气微尘无声让路 × 柔焦散景微亮（彻底告别直线连线）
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
            const pull = (1 - dist / 255) * 172;
            m.vx += (nx * pull - ny * pull * 0.62) * dtSec;
            m.vy += (ny * pull + nx * pull * 0.62) * dtSec;
            targetGlow = (1 - dist / 255) * 0.92;
          }
        } else if (pointer.presence > 0.01) {
          const dx = m.x - pointer.smoothX;
          const dy = m.y - pointer.smoothY;
          const dist = Math.hypot(dx, dy);
          const wakeRadius = 156;
          if (dist > 0.5 && dist < wakeRadius) {
            const prox = 1 - dist / wakeRadius;
            targetGlow = Math.pow(prox, 1.2) * pointer.presence;

            // 指尖轻拂微尘：近处柔和侧滑让路 + 顺气流轻微荡漾，如水面上静静退让的花粉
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
              ? champagneSprite
              : m.tone === 'primary'
                ? primarySprite
                : secondarySprite;
          if (sprite) {
            ctx.globalAlpha = Math.min(1, 0.16 + m.glow * 0.46);
            ctx.drawImage(sprite, m.x - bokehR, m.y - bokehR, bokehR * 2, bokehR * 2);
          }
        }
      }
      ctx.globalAlpha = 1;

      // 3. 点击与长按绽放的柔焦水光散景粒子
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
        const sprite = b.color === CHAMPAGNE_RGB ? champagneSprite : primarySprite;
        if (sprite) {
          ctx.globalAlpha = Math.min(1, alpha);
          ctx.drawImage(sprite, b.x - r, b.y - r, r * 2, r * 2);
        }
      }
      ctx.globalAlpha = 1;

      // 4. 温润水彩散焦光波涟漪 & 5 连击柔焦显影光潮（零硬边实线环）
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

      // 5. 长按暗房慢门曝光对焦环（克制柔化）
      if (hold.active) {
        const elapsedSec = Math.max(0.4, (nowMs - hold.activeStartMs + HOLD_THRESHOLD_MS) / 1000);
        const expand = Math.min(1, (nowMs - hold.activeStartMs) / 900);
        const outerR = 36 + expand * 20;
        const innerR = 22 + expand * 10;

        ctx.save();
        const holdGlow = ctx.createRadialGradient(hold.x, hold.y, 2, hold.x, hold.y, outerR * 1.9);
        holdGlow.addColorStop(0, rgba(CHAMPAGNE_RGB, 0.14));
        holdGlow.addColorStop(0.5, rgba(pal.primary, 0.08));
        holdGlow.addColorStop(1, rgba(pal.primary, 0));
        ctx.fillStyle = holdGlow;
        ctx.beginPath();
        ctx.arc(hold.x, hold.y, outerR * 1.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(hold.x, hold.y);
        ctx.rotate(tickPhase * 0.5);
        ctx.setLineDash([2, 8]);
        ctx.strokeStyle = rgba(CHAMPAGNE_RGB, 0.46);
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(hold.x, hold.y);
        ctx.rotate(-tickPhase * 0.32);
        ctx.strokeStyle = rgba(IVORY_RGB, 0.34);
        ctx.lineWidth = 0.75;
        for (let t = 0; t < 12; t += 1) {
          const a = (t / 12) * Math.PI * 2;
          const r0 = innerR - (t % 3 === 0 ? 3.5 : 1.8);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
          ctx.stroke();
        }
        ctx.restore();

        const readoutX = Math.min(width - 118, hold.x + outerR + 10);
        const readoutY = Math.max(24, hold.y + 4);
        ctx.font = '500 10px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillStyle = rgba(CHAMPAGNE_RGB, 0.78);
        ctx.fillText(`f/1.4 · ${elapsedSec.toFixed(1)}s`, readoutX, readoutY);
        ctx.restore();
      }

      // 6. 松手短暂闪灭的 EXP LOCKED 微标
      for (let i = badges.length - 1; i >= 0; i -= 1) {
        const b = badges[i];
        b.age += dtSec;
        if (b.age >= b.life) {
          badges.splice(i, 1);
          continue;
        }
        const p = b.age / b.life;
        const alpha = Math.sin(Math.min(1, p / 0.16) * Math.PI * 0.5) * Math.pow(1 - p, 1.45);
        const bx = Math.min(width - 132, Math.max(16, b.x + 14));
        const by = Math.max(28, b.y - 12 - p * 12);
        ctx.save();
        ctx.font = '500 10px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillStyle = rgba(IVORY_RGB, alpha * 0.76);
        ctx.fillText(b.label, bx, by);
        ctx.restore();
      }

      const stillActive =
        pointer.presence > 0.004 ||
        hold.active ||
        ripples.length > 0 ||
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
      data-playground-style="soft-bokeh"
      data-hold-active="false"
      data-ripple-count="0"
      className="pointer-events-none fixed inset-0 z-[15] h-full w-full select-none"
    />
  );
});
