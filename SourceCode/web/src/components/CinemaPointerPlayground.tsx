import { useReducedMotion } from 'motion/react';
import { memo, useEffect, useRef } from 'react';
import { DEFAULT_STUDY_PALETTE, type CoverPalette, type RgbTuple } from '../lib/coverPalette';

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
  warm: boolean;
}

interface OpticalRipple {
  x: number;
  y: number;
  startR: number;
  maxR: number;
  age: number;
  life: number;
  color: RgbTuple;
  isPulse: boolean;
}

interface TrailNode {
  x: number;
  y: number;
  age: number;
  life: number;
}

interface TrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  life: number;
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
const IVORY_RGB: RgbTuple = [245, 242, 235];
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
 * 首页专属暗房光学交互彩蛋画布（仅挂载于 /）：
 * 1. 移动：极轻暗房光学检视微光 + 邻近漂浮微尘引力与 0.5px 星图游丝连线；
 * 2. 快速划动：暗房慢门长曝光香槟金光丝与切线微尘；
 * 3. 单击空白区：双层显影水波涟漪 + 微尘推波，连续轻点 5 次触发全屏测绘脉冲与隐秘手记签；
 * 4. 长按空白区（>=380ms）：精密光学对焦刻度环 + 实时慢门读数 + 微尘螺旋汇聚，松手绽放并闪现 EXP LOCKED。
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

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const motes: AmbientMote[] = Array.from({ length: 18 }, (_, i) => {
      const bvx = (i % 2 === 0 ? 1 : -1) * (3.5 + (i % 4) * 1.4);
      const bvy = -2.4 - (i % 5) * 1.1;
      return {
        x: (((i * 0.6180339887 + 0.07) % 1) * 0.92 + 0.04) * width,
        y: (((i * 0.3819660113 + 0.19) % 1) * 0.88 + 0.06) * height,
        vx: bvx,
        vy: bvy,
        baseVx: bvx,
        baseVy: bvy,
        radius: 1.0 + (i % 3) * 0.45,
        phase: i * 1.37,
        warm: i % 3 === 0,
      };
    });

    const ripples: OpticalRipple[] = [];
    const trail: TrailNode[] = [];
    const sparks: TrailSpark[] = [];
    const badges: ExposureBadge[] = [];

    const pointer = {
      inside: false,
      x: width * 0.5,
      y: height * 0.5,
      smoothX: width * 0.5,
      smoothY: height * 0.5,
      lastX: width * 0.5,
      lastY: height * 0.5,
      lastMoveMs: 0,
      lastSparkMs: 0,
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
      rippleCounter += 1;
      canvas.setAttribute('data-ripple-count', String(rippleCounter));

      if (propsRef.current.reduced) return;

      ripples.push({
        x,
        y,
        startR: isPulse ? 16 : 6,
        maxR: isPulse ? Math.min(360, Math.max(width, height) * 0.28) : 84,
        age: 0,
        life: isPulse ? 1.25 : 0.88,
        color: isPulse ? CHAMPAGNE_RGB : pal.primary,
        isPulse,
      });

      const pushRadius = isPulse ? 240 : 148;
      const pushForce = isPulse ? 135 : 74;
      for (const m of motes) {
        const dx = m.x - x;
        const dy = m.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < pushRadius) {
          const factor = (1 - dist / pushRadius) * pushForce;
          m.vx += (dx / dist) * factor;
          m.vy += (dy / dist) * factor;
        }
      }

      if (ripples.length > 14) {
        ripples.splice(0, ripples.length - 14);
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
        pointer.lastMoveMs = now;
        wake();
        return;
      }

      const dtSec = Math.max(0.008, (now - pointer.lastMoveMs) / 1000);
      const dx = e.clientX - pointer.lastX;
      const dy = e.clientY - pointer.lastY;
      const dist = Math.hypot(dx, dy);
      const speed = dist / dtSec;

      pointer.lastX = e.clientX;
      pointer.lastY = e.clientY;
      pointer.lastMoveMs = now;

      // 快速划动暗房空白或舞台：拖曳克制慢门长曝光香槟金光丝
      if (speed > 1150 && dist > 10) {
        trail.push({ x: e.clientX, y: e.clientY, age: 0, life: 0.66 });
        if (trail.length > 28) trail.shift();

        if (now - pointer.lastSparkMs > 70 && sparks.length < 24) {
          pointer.lastSparkMs = now;
          const pal = propsRef.current.palette;
          const nx = dx / dist;
          const ny = dy / dist;
          for (let k = 0; k < 2; k += 1) {
            const tangent = (nextRand() - 0.5) * 44;
            sparks.push({
              x: e.clientX + (nextRand() - 0.5) * 6,
              y: e.clientY + (nextRand() - 0.5) * 6,
              vx: nx * (22 + nextRand() * 28) - ny * tangent,
              vy: ny * (22 + nextRand() * 28) + nx * tangent,
              radius: 0.9 + nextRand() * 1.1,
              age: 0,
              life: 0.65 + nextRand() * 0.45,
              color: k === 0 ? CHAMPAGNE_RGB : pal.primary,
            });
          }
        }
      }

      wake();
    };

    const onPointerLeave = () => {
      pointer.inside = false;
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
        // 长按慢门曝光结束：微尘切线绽放 + 香槟金快门收光环 + 短暂 EXP LOCKED 水印
        const expSec = Math.min(9.9, Math.max(0.4, (heldMs + HOLD_THRESHOLD_MS) / 1000));
        const label = `EXP LOCKED · ${expSec.toFixed(1)}s`;
        canvas.setAttribute('data-last-exposure', `${expSec.toFixed(1)}s`);

        if (!propsRef.current.reduced) {
          const pal = propsRef.current.palette;
          ripples.push({
            x: releaseX,
            y: releaseY,
            startR: 26,
            maxR: 132,
            age: 0,
            life: 0.85,
            color: CHAMPAGNE_RGB,
            isPulse: false,
          });
          badges.push({
            x: releaseX,
            y: releaseY,
            label,
            age: 0,
            life: 0.92,
          });
          for (const m of motes) {
            const dx = m.x - releaseX;
            const dy = m.y - releaseY;
            const dist = Math.hypot(dx, dy);
            if (dist > 1 && dist < 240) {
              const nx = dx / dist;
              const ny = dy / dist;
              const burst = (1 - dist / 240) * 140 + 28;
              m.vx += nx * burst - ny * burst * 0.45;
              m.vy += ny * burst + nx * burst * 0.45;
            }
          }
          for (let k = 0; k < 8 && sparks.length < 32; k += 1) {
            const angle = (k / 8) * Math.PI * 2 + nextRand() * 0.35;
            const spd = 48 + nextRand() * 64;
            sparks.push({
              x: releaseX + Math.cos(angle) * 18,
              y: releaseY + Math.sin(angle) * 18,
              vx: Math.cos(angle) * spd,
              vy: Math.sin(angle) * spd,
              radius: 1.1 + nextRand() * 1.1,
              age: 0,
              life: 0.72 + nextRand() * 0.36,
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
      const lerp = 1 - Math.exp(-dtSec * 14);
      pointer.smoothX += (pointer.x - pointer.smoothX) * lerp;
      pointer.smoothY += (pointer.y - pointer.smoothY) * lerp;

      ctx.clearRect(0, 0, width, height);

      // 1. 桌面指针暗房光学检视微光（极克制软焦探照）
      if (pointer.inside) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const loupeR = 152;
        const loupeGrad = ctx.createRadialGradient(
          pointer.smoothX,
          pointer.smoothY,
          0,
          pointer.smoothX,
          pointer.smoothY,
          loupeR
        );
        loupeGrad.addColorStop(0, rgba(IVORY_RGB, 0.055));
        loupeGrad.addColorStop(0.42, rgba(pal.primary, 0.032));
        loupeGrad.addColorStop(1, rgba(pal.primary, 0));
        ctx.fillStyle = loupeGrad;
        ctx.beginPath();
        ctx.arc(pointer.smoothX, pointer.smoothY, loupeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. 漂浮暗房响应微尘物理更新 + 指针邻近星图游丝连线
      const nearMotes: Array<{ m: AmbientMote; dist: number }> = [];
      let excessMotion = 0;

      for (const m of motes) {
        // 缓回归自然漂移速度
        m.vx += (m.baseVx - m.vx) * Math.min(1, dtSec * 2.4);
        m.vy += (m.baseVy - m.vy) * Math.min(1, dtSec * 2.4);

        if (hold.active) {
          const dx = hold.x - m.x;
          const dy = hold.y - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 14 && dist < 260) {
            const nx = dx / dist;
            const ny = dy / dist;
            const pull = (1 - dist / 260) * 185;
            // 向心 + 切向旋聚成微缩星盘涡流
            m.vx += (nx * pull - ny * pull * 0.65) * dtSec;
            m.vy += (ny * pull + nx * pull * 0.65) * dtSec;
          }
        } else if (pointer.inside) {
          const dx = pointer.smoothX - m.x;
          const dy = pointer.smoothY - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 134) {
            nearMotes.push({ m, dist });
            if (dist > 26) {
              const pull = (1 - dist / 134) * 32;
              m.vx += (dx / dist) * pull * dtSec;
              m.vy += (dy / dist) * pull * dtSec;
            }
          }
        }

        m.x += m.vx * dtSec;
        m.y += (m.vy + Math.sin(tickPhase * 1.1 + m.phase) * 2.2) * dtSec;
        if (m.x > width + 16) m.x = -16;
        if (m.x < -16) m.x = width + 16;
        if (m.y < -16) m.y = height + 16;
        if (m.y > height + 16) m.y = -16;

        excessMotion += Math.abs(m.vx - m.baseVx) + Math.abs(m.vy - m.baseVy);
      }

      // 指针与附近最多 3 颗微尘间勾连 0.6px 星图游丝连线
      if (pointer.inside && !hold.active && nearMotes.length > 0) {
        nearMotes.sort((a, b) => a.dist - b.dist);
        const linked = nearMotes.slice(0, 3);
        ctx.save();
        ctx.lineWidth = 0.65;
        for (const item of linked) {
          const strength = Math.pow(1 - item.dist / 134, 1.35);
          const lineGrad = ctx.createLinearGradient(
            pointer.smoothX,
            pointer.smoothY,
            item.m.x,
            item.m.y
          );
          lineGrad.addColorStop(0, rgba(CHAMPAGNE_RGB, strength * 0.28));
          lineGrad.addColorStop(1, rgba(pal.primary, strength * 0.34));
          ctx.strokeStyle = lineGrad;
          ctx.beginPath();
          ctx.moveTo(pointer.smoothX, pointer.smoothY);
          ctx.lineTo(item.m.x, item.m.y);
          ctx.stroke();

          // 被唤醒的星尘微亮
          const glowR = item.m.radius * 4.4;
          const dotGrad = ctx.createRadialGradient(item.m.x, item.m.y, 0, item.m.x, item.m.y, glowR);
          dotGrad.addColorStop(0, rgba(IVORY_RGB, 0.32 + strength * 0.45));
          dotGrad.addColorStop(0.45, rgba(item.m.warm ? CHAMPAGNE_RGB : pal.primary, strength * 0.28));
          dotGrad.addColorStop(1, rgba(pal.primary, 0));
          ctx.fillStyle = dotGrad;
          ctx.beginPath();
          ctx.arc(item.m.x, item.m.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (hold.active) {
        // 长按旋聚期间微尘整体温和显影
        ctx.save();
        for (const m of motes) {
          const dist = Math.hypot(m.x - hold.x, m.y - hold.y);
          if (dist >= 250) continue;
          const strength = 1 - dist / 250;
          const glowR = m.radius * 3.8;
          const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, glowR);
          g.addColorStop(0, rgba(IVORY_RGB, 0.22 + strength * 0.48));
          g.addColorStop(0.5, rgba(CHAMPAGNE_RGB, strength * 0.26));
          g.addColorStop(1, rgba(CHAMPAGNE_RGB, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(m.x, m.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. 快速划动慢门长曝光光丝
      for (let i = trail.length - 1; i >= 0; i -= 1) {
        trail[i].age += dtSec;
        if (trail[i].age >= trail[i].life) {
          trail.splice(i, 1);
        }
      }
      if (trail.length >= 2) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i += 1) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          const segDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          if (segDist > 220) continue;
          const lifeRatio = 1 - p1.age / p1.life;
          const headRatio = i / trail.length;
          const alpha = lifeRatio * headRatio * 0.44;
          if (alpha <= 0.008) continue;
          ctx.strokeStyle = rgba(i % 2 === 0 ? CHAMPAGNE_RGB : pal.primary, alpha);
          ctx.lineWidth = 0.5 + headRatio * 1.4;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. 切线微光星尘
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.age += dtSec;
        if (s.age >= s.life) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dtSec;
        s.y += s.vy * dtSec;
        s.vx *= Math.pow(0.28, dtSec);
        s.vy *= Math.pow(0.28, dtSec);

        const p = s.age / s.life;
        const alpha = Math.pow(1 - p, 1.5) * 0.72;
        const r = s.radius * 3.4;
        const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
        grad.addColorStop(0, rgba(IVORY_RGB, alpha));
        grad.addColorStop(0.4, rgba(s.color, alpha * 0.55));
        grad.addColorStop(1, rgba(s.color, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. 单击显影双层涟漪 & 5 连击测绘脉冲环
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
        const fade = Math.pow(1 - p, 1.65);

        ctx.save();
        // 外柔光主色波纹
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, curR, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(rp.color, fade * (rp.isPulse ? 0.56 : 0.44));
        ctx.lineWidth = rp.isPulse ? 1.5 : 1.2;
        ctx.stroke();

        // 内极细象牙白显影环
        const innerR = curR * 0.68;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, innerR, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(IVORY_RGB, fade * (rp.isPulse ? 0.34 : 0.28));
        ctx.lineWidth = 0.75;
        ctx.stroke();

        if (rp.isPulse) {
          // 5 连击测绘 4 方向精密短刻度
          ctx.strokeStyle = rgba(CHAMPAGNE_RGB, fade * 0.62);
          ctx.lineWidth = 0.9;
          for (let d = 0; d < 4; d += 1) {
            const ang = (d * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(rp.x + Math.cos(ang) * (curR - 7), rp.y + Math.sin(ang) * (curR - 7));
            ctx.lineTo(rp.x + Math.cos(ang) * (curR + 7), rp.y + Math.sin(ang) * (curR + 7));
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 6. 长按暗房慢门曝光对焦刻度环
      if (hold.active) {
        const elapsedSec = Math.max(0.4, (nowMs - hold.activeStartMs + HOLD_THRESHOLD_MS) / 1000);
        const expand = Math.min(1, (nowMs - hold.activeStartMs) / 900);
        const outerR = 36 + expand * 20;
        const innerR = 22 + expand * 10;

        ctx.save();
        // 柔和曝光底晕
        const holdGlow = ctx.createRadialGradient(hold.x, hold.y, 2, hold.x, hold.y, outerR * 1.65);
        holdGlow.addColorStop(0, rgba(CHAMPAGNE_RGB, 0.16));
        holdGlow.addColorStop(0.55, rgba(pal.primary, 0.08));
        holdGlow.addColorStop(1, rgba(pal.primary, 0));
        ctx.fillStyle = holdGlow;
        ctx.beginPath();
        ctx.arc(hold.x, hold.y, outerR * 1.65, 0, Math.PI * 2);
        ctx.fill();

        // 外虚线慢旋光圈环
        ctx.save();
        ctx.translate(hold.x, hold.y);
        ctx.rotate(tickPhase * 0.55);
        ctx.setLineDash([3, 7]);
        ctx.strokeStyle = rgba(CHAMPAGNE_RGB, 0.62);
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 内 12 刻度逆向慢旋对焦环
        ctx.save();
        ctx.translate(hold.x, hold.y);
        ctx.rotate(-tickPhase * 0.38);
        ctx.strokeStyle = rgba(IVORY_RGB, 0.45);
        ctx.lineWidth = 0.85;
        for (let t = 0; t < 12; t += 1) {
          const a = (t / 12) * Math.PI * 2;
          const r0 = innerR - (t % 3 === 0 ? 4 : 2);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
          ctx.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
          ctx.stroke();
        }
        ctx.restore();

        // 中心极微准星
        ctx.strokeStyle = rgba(CHAMPAGNE_RGB, 0.78);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(hold.x - 5, hold.y);
        ctx.lineTo(hold.x + 5, hold.y);
        ctx.moveTo(hold.x, hold.y - 5);
        ctx.lineTo(hold.x, hold.y + 5);
        ctx.stroke();

        // 实时慢门读数
        const readoutX = Math.min(width - 118, hold.x + outerR + 10);
        const readoutY = Math.max(24, hold.y + 4);
        ctx.font = '500 10px "Noto Sans SC", system-ui, sans-serif';
        ctx.fillStyle = rgba(CHAMPAGNE_RGB, 0.86);
        ctx.fillText(`f/1.4 · ${elapsedSec.toFixed(1)}s`, readoutX, readoutY);
        ctx.restore();
      }

      // 7. 松手短暂闪灭的 EXP LOCKED 微标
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
        ctx.fillStyle = rgba(IVORY_RGB, alpha * 0.82);
        ctx.fillText(b.label, bx, by);
        ctx.restore();
      }

      const stillActive =
        pointer.inside ||
        hold.active ||
        ripples.length > 0 ||
        trail.length > 0 ||
        sparks.length > 0 ||
        badges.length > 0 ||
        excessMotion > 6;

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
      data-hold-active="false"
      data-ripple-count="0"
      className="pointer-events-none fixed inset-0 z-[15] h-full w-full select-none"
    />
  );
});
