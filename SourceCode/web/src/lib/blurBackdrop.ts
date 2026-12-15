import type { RgbTuple } from './coverPalette';

const BLUR_SIZE = 64;
const BLUR_RADIUS = 4;
const BLUR_PASSES = 3;

const blurredBackdropCache = new Map<string, string>();
const blurredBackdropInflight = new Map<string, Promise<string | null>>();

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function boxBlurHorizontal(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  size: number,
  radius: number
): void {
  const diam = radius * 2 + 1;
  const inv = 1 / diam;
  for (let y = 0; y < size; y += 1) {
    const rowOff = y * size;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;

    for (let k = -radius; k <= radius; k += 1) {
      const x = k < 0 ? 0 : k >= size ? size - 1 : k;
      const i = (rowOff + x) * 4;
      rSum += src[i];
      gSum += src[i + 1];
      bSum += src[i + 2];
    }

    for (let x = 0; x < size; x += 1) {
      const out = (rowOff + x) * 4;
      dst[out] = rSum * inv;
      dst[out + 1] = gSum * inv;
      dst[out + 2] = bSum * inv;
      dst[out + 3] = 255;

      const xOut = x - radius < 0 ? 0 : x - radius;
      const xIn = x + radius + 1 >= size ? size - 1 : x + radius + 1;
      const iOut = (rowOff + xOut) * 4;
      const iIn = (rowOff + xIn) * 4;
      rSum += src[iIn] - src[iOut];
      gSum += src[iIn + 1] - src[iOut + 1];
      bSum += src[iIn + 2] - src[iOut + 2];
    }
  }
}

function boxBlurVertical(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  size: number,
  radius: number
): void {
  const diam = radius * 2 + 1;
  const inv = 1 / diam;
  for (let x = 0; x < size; x += 1) {
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;

    for (let k = -radius; k <= radius; k += 1) {
      const y = k < 0 ? 0 : k >= size ? size - 1 : k;
      const i = (y * size + x) * 4;
      rSum += src[i];
      gSum += src[i + 1];
      bSum += src[i + 2];
    }

    for (let y = 0; y < size; y += 1) {
      const out = (y * size + x) * 4;
      dst[out] = rSum * inv;
      dst[out + 1] = gSum * inv;
      dst[out + 2] = bSum * inv;
      dst[out + 3] = 255;

      const yOut = y - radius < 0 ? 0 : y - radius;
      const yIn = y + radius + 1 >= size ? size - 1 : y + radius + 1;
      const iOut = (yOut * size + x) * 4;
      const iIn = (yIn * size + x) * 4;
      rSum += src[iIn] - src[iOut];
      gSum += src[iIn + 1] - src[iOut + 1];
      bSum += src[iIn + 2] - src[iOut + 2];
    }
  }
}

function loadCoverForBlur(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function bakeBlurredBackdrop(url: string): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  const img = await loadCoverForBlur(url);
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;

  const canvas = document.createElement('canvas');
  canvas.width = BLUR_SIZE;
  canvas.height = BLUR_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  let imageData: ImageData;
  try {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, BLUR_SIZE, BLUR_SIZE);
    imageData = ctx.getImageData(0, 0, BLUR_SIZE, BLUR_SIZE);
  } catch {
    return null;
  }

  const data = imageData.data;
  const scratch = new Uint8ClampedArray(data.length);

  // 3 轮可分离盒式滤波近似标准大半径高斯模糊（无依赖 ctx.filter，100% 兼容 iOS Safari）
  for (let pass = 0; pass < BLUR_PASSES; pass += 1) {
    boxBlurHorizontal(data, scratch, BLUR_SIZE, BLUR_RADIUS);
    boxBlurVertical(scratch, data, BLUR_SIZE, BLUR_RADIUS);
  }

  // 等价烘焙 saturate(1.36) + contrast(1.05)，彻底消除全屏实时 CSS filter 开销
  const sat = 1.36;
  const contrast = 1.05;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const sr = luma + (r - luma) * sat;
    const sg = luma + (g - luma) * sat;
    const sb = luma + (b - luma) * sat;
    data[i] = clampByte((sr - 127.5) * contrast + 127.5);
    data[i + 1] = clampByte((sg - 127.5) * contrast + 127.5);
    data[i + 2] = clampByte((sb - 127.5) * contrast + 127.5);
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
  try {
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    if (blurredBackdropCache.size > 24) {
      blurredBackdropCache.clear();
    }
    blurredBackdropCache.set(url, dataUrl);
    return dataUrl;
  } catch {
    return null;
  }
}

export function getCachedBlurredBackdrop(url?: string): string | null {
  if (!url) return null;
  return blurredBackdropCache.get(url) || null;
}

export function getBlurredBackdrop(url?: string): Promise<string | null> {
  if (!url) return Promise.resolve(null);
  const cached = blurredBackdropCache.get(url);
  if (cached) return Promise.resolve(cached);
  const inflight = blurredBackdropInflight.get(url);
  if (inflight) return inflight;
  const task = bakeBlurredBackdrop(url).finally(() => {
    blurredBackdropInflight.delete(url);
  });
  blurredBackdropInflight.set(url, task);
  return task;
}

/**
 * 预烘焙纯色柔焦径向光斑离屏 Canvas，供微尘／水彩漫洇／光尘通过 drawImage 高速复用，
 * 避免 60fps 帧循环内反复创建 createRadialGradient 对象。
 */
export function createRadialGlowSprite(
  rgb: RgbTuple,
  size = 64,
  stops: Array<[number, number]> = [
    [0, 1],
    [0.5, 0.45],
    [1, 0],
  ]
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, alpha] of stops) {
    grad.addColorStop(offset, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

/**
 * 预烘焙带暖白光心的柔焦散景粒子图章。
 */
export function createBokehDotSprite(
  outerRgb: RgbTuple,
  coreRgb: RgbTuple = [252, 247, 234],
  size = 48
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]}, 0.94)`);
  grad.addColorStop(0.36, `rgba(${outerRgb[0]}, ${outerRgb[1]}, ${outerRgb[2]}, 0.56)`);
  grad.addColorStop(1, `rgba(${outerRgb[0]}, ${outerRgb[1]}, ${outerRgb[2]}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}
