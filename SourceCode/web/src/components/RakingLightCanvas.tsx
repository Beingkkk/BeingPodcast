import { useReducedMotion } from 'motion/react';
import { memo, useEffect, useRef } from 'react';
import type React from 'react';

interface RakingLightCanvasProps {
  imageUrl?: string;
  containerRef: React.RefObject<HTMLElement | null>;
  active?: boolean;
  className?: string;
}

interface NormalField {
  size: number;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
  ridge: Float32Array;
}

const FIELD_SIZE = 192;
const normalFieldCache = new Map<string, NormalField>();
const normalFieldInflight = new Map<string, Promise<NormalField | null>>();

function loadImageForNormals(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    try {
      const resolved = new URL(url, window.location.href);
      if (resolved.origin !== window.location.origin) {
        img.crossOrigin = 'anonymous';
      }
    } catch {
      // 同源相对路径免跨源缓存分离
    }
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function buildNormalField(url: string): Promise<NormalField | null> {
  const cached = normalFieldCache.get(url);
  if (cached) return cached;
  const inflight = normalFieldInflight.get(url);
  if (inflight) return inflight;

  const task = (async (): Promise<NormalField | null> => {
    if (typeof document === 'undefined') return null;
    const img = await loadImageForNormals(url);
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;

    const size = FIELD_SIZE;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const ctx = off.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    let data: Uint8ClampedArray;
    try {
      ctx.drawImage(img, 0, 0, size, size);
      data = ctx.getImageData(0, 0, size, size).data;
    } catch {
      return null;
    }

    const total = size * size;
    const luma = new Float32Array(total);
    for (let i = 0; i < total; i += 1) {
      const p = i * 4;
      // 油画厚涂颜料亮度 + 微量饱和起伏共同近似物理笔触堆叠高度
      const r = data[p] / 255;
      const g = data[p + 1] / 255;
      const b = data[p + 2] / 255;
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      luma[i] = y * 0.86 + chroma * 0.14;
    }

    const nx = new Float32Array(total);
    const ny = new Float32Array(total);
    const nz = new Float32Array(total);
    const ridge = new Float32Array(total);

    const bumpGain = 5.6;
    for (let y = 0; y < size; y += 1) {
      const ym = y > 0 ? y - 1 : 0;
      const yp = y < size - 1 ? y + 1 : size - 1;
      for (let x = 0; x < size; x += 1) {
        const xm = x > 0 ? x - 1 : 0;
        const xp = x < size - 1 ? x + 1 : size - 1;

        const tl = luma[ym * size + xm];
        const tc = luma[ym * size + x];
        const tr = luma[ym * size + xp];
        const ml = luma[y * size + xm];
        const mr = luma[y * size + xp];
        const bl = luma[yp * size + xm];
        const bc = luma[yp * size + x];
        const br = luma[yp * size + xp];

        // 3×3 Sobel 梯度提取真实厚涂油画笔触脊线与刮刀边缘
        const gx = tr + 2 * mr + br - (tl + 2 * ml + bl);
        const gy = bl + 2 * bc + br - (tl + 2 * tc + tr);
        const idx = y * size + x;
        const sx = -gx * bumpGain;
        const sy = -gy * bumpGain;
        const invLen = 1 / Math.hypot(sx, sy, 1);

        nx[idx] = sx * invLen;
        ny[idx] = sy * invLen;
        nz[idx] = invLen;
        ridge[idx] = Math.min(1, Math.hypot(gx, gy) * 2.35);
      }
    }

    const field: NormalField = { size, nx, ny, nz, ridge };
    if (normalFieldCache.size >= 16) {
      const firstKey = normalFieldCache.keys().next().value;
      if (firstKey) normalFieldCache.delete(firstKey);
    }
    normalFieldCache.set(url, field);
    return field;
  })().finally(() => {
    normalFieldInflight.delete(url);
  });

  normalFieldInflight.set(url, task);
  return task;
}

/**
 * 美术馆「掠射侧光」（Raking Light）厚涂油画法线显影层：
 * - 仅用于高清原画灯箱与「熄灯听画」大画幅赏画场景，不动时不绘制、零常驻干扰；
 * - 指针在画幅上缓慢移过时，基于真实油画像素 Sobel 笔触法线实时打出一束低角度暖色展厅侧光，
 *   让厚涂油画笔触的迎光脊线泛出温润高光、背光面落出极细微影，呈现触手可及的颜料厚度。
 */
export const RakingLightCanvas = memo(function RakingLightCanvas({
  imageUrl,
  containerRef,
  active = true,
  className = '',
}: RakingLightCanvasProps) {
  const reduced = Boolean(useReducedMotion());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fieldRef = useRef<NormalField | null>(null);

  useEffect(() => {
    if (!active || reduced || !imageUrl) {
      fieldRef.current = null;
      return;
    }
    let cancelled = false;
    void buildNormalField(imageUrl).then((field) => {
      if (!cancelled) {
        fieldRef.current = field;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [active, reduced, imageUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    if (reduced || !active) {
      canvas.setAttribute('data-raking-state', reduced ? 'reduced' : 'idle');
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    canvas.width = FIELD_SIZE;
    canvas.height = FIELD_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgData = ctx.createImageData(FIELD_SIZE, FIELD_SIZE);
    const out = imgData.data;
    const out32 = new Uint32Array(out.buffer);

    let inside = false;
    let presence = 0;
    let targetU = 0.5;
    let targetV = 0.5;
    let smoothU = 0.5;
    let smoothV = 0.5;
    let rafId = 0;
    let lastNowMs = 0;
    let lastDrawMs = 0;
    let lastState: 'idle' | 'active' = 'idle';

    const setState = (state: 'idle' | 'active') => {
      if (lastState === state) return;
      lastState = state;
      canvas.setAttribute('data-raking-state', state);
    };
    canvas.setAttribute('data-raking-state', 'idle');

    const wake = () => {
      if (rafId !== 0) return;
      lastNowMs = 0;
      lastDrawMs = 0;
      setState('active');
      rafId = window.requestAnimationFrame(tick);
    };

    const updatePointerFromEvent = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      if (!inside) {
        smoothU = u;
        smoothV = v;
      }
      inside = true;
      targetU = u;
      targetV = v;
      wake();
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointerFromEvent(e);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        updatePointerFromEvent(e);
      }
    };

    const onPointerLeave = () => {
      inside = false;
      wake();
    };

    const tick = (nowMs: number) => {
      if (document.hidden) {
        rafId = 0;
        lastNowMs = 0;
        return;
      }
      // 封顶 ~45fps，避免 120Hz/144Hz 屏幕高频重算像素法线光照
      if (lastDrawMs > 0 && nowMs - lastDrawMs < 21) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      lastDrawMs = nowMs;

      const dtSec =
        lastNowMs > 0 ? Math.min(0.05, Math.max(0.004, (nowMs - lastNowMs) / 1000)) : 0.0167;
      lastNowMs = nowMs;

      const lerpPos = 1 - Math.exp(-dtSec * 12);
      smoothU += (targetU - smoothU) * lerpPos;
      smoothV += (targetV - smoothV) * lerpPos;

      const targetPres = inside ? 1 : 0;
      presence += (targetPres - presence) * (1 - Math.exp(-dtSec * (inside ? 9 : 6)));
      if (presence < 0.006 && !inside) {
        presence = 0;
        ctx.clearRect(0, 0, FIELD_SIZE, FIELD_SIZE);
        rafId = 0;
        setState('idle');
        return;
      }

      const settledInside =
        inside &&
        Boolean(fieldRef.current) &&
        Math.abs(targetU - smoothU) < 0.0006 &&
        Math.abs(targetV - smoothV) < 0.0006 &&
        Math.abs(1 - presence) < 0.005;

      const field = fieldRef.current;
      out32.fill(0);

      const radiusNorm = 0.44;
      const radiusPx = Math.ceil(radiusNorm * FIELD_SIZE);
      const cxPx = smoothU * FIELD_SIZE;
      const cyPx = smoothV * FIELD_SIZE;
      const x0 = Math.max(0, Math.floor(cxPx - radiusPx));
      const x1 = Math.min(FIELD_SIZE - 1, Math.ceil(cxPx + radiusPx));
      const y0 = Math.max(0, Math.floor(cyPx - radiusPx));
      const y1 = Math.min(FIELD_SIZE - 1, Math.ceil(cyPx + radiusPx));

      // 低角度美术馆卤素侧光（略偏向指针左上方 0.04 偏移，营造真实掠射立影）
      const lightU = smoothU - 0.032;
      const lightV = smoothV - 0.032;
      const lightZ = 0.25;

      for (let y = y0; y <= y1; y += 1) {
        const v = (y + 0.5) / FIELD_SIZE;
        const dy = v - smoothV;
        const dy2 = dy * dy;
        const rowOff = y * FIELD_SIZE;

        for (let x = x0; x <= x1; x += 1) {
          const u = (x + 0.5) / FIELD_SIZE;
          const dx = u - smoothU;
          const distNorm = Math.sqrt(dx * dx + dy2) / radiusNorm;
          if (distNorm >= 1) continue;

          const atten = Math.pow(1 - distNorm, 1.75) * presence;
          const idx = rowOff + x;
          const p = idx * 4;

          if (!field) {
            // 法线尚在 2ms 解码期时，退回温和展厅柔光束
            const a = Math.min(255, Math.round(atten * 34));
            out[p] = 255;
            out[p + 1] = 244;
            out[p + 2] = 216;
            out[p + 3] = a;
            continue;
          }

          // 指向光源的单位方向向量 L
          const lx = lightU - u;
          const ly = lightV - v;
          const invL = 1 / Math.hypot(lx, ly, lightZ);
          const lxn = lx * invL;
          const lyn = ly * invL;
          const lzn = lightZ * invL;

          const ndotl = field.nx[idx] * lxn + field.ny[idx] * lyn + field.nz[idx] * lzn;
          const relief = ndotl - lzn;
          const ridge = field.ridge[idx];

          // 镜面掠射脊光（快速连乘替代 Math.pow(ndoth, 16)）
          const hx = lxn;
          const hy = lyn;
          const hz = lzn + 1;
          const invH = 1 / Math.hypot(hx, hy, hz);
          const ndoth = Math.max(
            0,
            (field.nx[idx] * hx + field.ny[idx] * hy + field.nz[idx] * hz) * invH
          );
          const s2 = ndoth * ndoth;
          const s4 = s2 * s2;
          const s8 = s4 * s4;
          const spec = s8 * s8 * ridge * 0.78;

          const ambientBeam = atten * 0.16;
          const highlight = Math.max(0, relief) * (0.74 + ridge * 1.38) * atten + spec * atten + ambientBeam;
          const shadow = Math.max(0, -relief) * (0.58 + ridge * 1.05) * atten;

          if (highlight >= shadow) {
            const strength = Math.min(0.74, highlight - shadow * 0.32);
            out[p] = 255;
            out[p + 1] = 246;
            out[p + 2] = 220;
            out[p + 3] = Math.round(strength * 255);
          } else {
            const strength = Math.min(0.48, (shadow - highlight * 0.28) * 0.92);
            out[p] = 12;
            out[p + 1] = 10;
            out[p + 2] = 14;
            out[p + 3] = Math.round(strength * 255);
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      // 指针停在画幅静止且插值完全收敛后自动休眠停转 rAF（保留画面与 active 态，CPU 降为 0）
      if (settledInside) {
        rafId = 0;
        lastNowMs = 0;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    container.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerdown', onPointerDown, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave, { passive: true });
    container.addEventListener('pointercancel', onPointerLeave, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointerleave', onPointerLeave);
      container.removeEventListener('pointercancel', onPointerLeave);
    };
  }, [active, reduced, containerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="raking-light-canvas"
      data-raking-state={reduced ? 'reduced' : 'idle'}
      className={`pointer-events-none absolute inset-0 z-[12] h-full w-full select-none ${className}`}
    />
  );
});
