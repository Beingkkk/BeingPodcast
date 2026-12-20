import type { RgbTuple } from './coverPalette';

const BLUR_SIZE = 192;
const PRE_BLUR_RADIUS = 2;
const PRE_BLUR_PASSES = 1;
const POST_BLUR_RADIUS = 1;
const MAX_BACKDROP_CACHE = 16;

const blurredBackdropCache = new Map<string, string>();
const blurredBackdropObjectUrls = new Set<string>();
const blurredBackdropInflight = new Map<string, Promise<string | null>>();
let cachedLinenTextureUrl: string | null = null;
let cachedImpastoSheenUrl: string | null = null;

function isCrossOriginUrl(url: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}

function storeBackdropCacheEntry(sourceUrl: string, bakedUrl: string, isObjectUrl: boolean): void {
  if (blurredBackdropCache.has(sourceUrl)) {
    const prev = blurredBackdropCache.get(sourceUrl);
    if (prev && prev !== bakedUrl && blurredBackdropObjectUrls.has(prev)) {
      URL.revokeObjectURL(prev);
      blurredBackdropObjectUrls.delete(prev);
    }
    blurredBackdropCache.delete(sourceUrl);
  }
  while (blurredBackdropCache.size >= MAX_BACKDROP_CACHE) {
    const oldestKey = blurredBackdropCache.keys().next().value;
    if (!oldestKey) break;
    const oldestVal = blurredBackdropCache.get(oldestKey);
    blurredBackdropCache.delete(oldestKey);
    if (oldestVal && blurredBackdropObjectUrls.has(oldestVal)) {
      URL.revokeObjectURL(oldestVal);
      blurredBackdropObjectUrls.delete(oldestVal);
    }
  }
  blurredBackdropCache.set(sourceUrl, bakedUrl);
  if (isObjectUrl) {
    blurredBackdropObjectUrls.add(bakedUrl);
  }
}

function yieldBeforeHeavyBake(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve();
      return;
    }
    window.setTimeout(resolve, 0);
  });
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function createSeededRand(seedInit: number): () => number {
  let s = (Math.abs(Math.floor(seedInit)) % 2147483646) + 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashStringSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) + 17;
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
    // 仅在跨域 CDN 时附加 anonymous，确保同源封面 100% 命中浏览器常规缓存（零重复网络请求）
    if (isCrossOriginUrl(url)) {
      img.crossOrigin = 'anonymous';
    }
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
  // 让出高优先级切篇首帧渲染后再执行离屏烘焙，避免切篇瞬间掉帧
  await yieldBeforeHeavyBake();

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

  // 1. 仅做一轮克制柔化，保留封面油画鲜明的冷暖色域分区，避免糊成无性格灰雾
  for (let pass = 0; pass < PRE_BLUR_PASSES; pass += 1) {
    boxBlurHorizontal(data, scratch, BLUR_SIZE, PRE_BLUR_RADIUS);
    boxBlurVertical(scratch, data, BLUR_SIZE, PRE_BLUR_RADIUS);
  }
  ctx.putImageData(imageData, 0, 0);

  // 2. 第一层：大尺度抽象印象派厚涂宽刮刀色块（呼应斜窗天光 ~-30° 走向，一眼可见真实油画笔触肌理）
  const rand = createSeededRand(hashStringSeed(url));
  const broadGrid = 8;
  const broadCell = BLUR_SIZE / broadGrid;
  ctx.save();
  for (let gy = 0; gy < broadGrid; gy += 1) {
    for (let gx = 0; gx < broadGrid; gx += 1) {
      const cx = (gx + 0.18 + rand() * 0.64) * broadCell;
      const cy = (gy + 0.18 + rand() * 0.64) * broadCell;
      const sx = Math.max(0, Math.min(BLUR_SIZE - 1, Math.round(cx)));
      const sy = Math.max(0, Math.min(BLUR_SIZE - 1, Math.round(cy)));
      const pIdx = (sy * BLUR_SIZE + sx) * 4;
      const r = data[pIdx];
      const g = data[pIdx + 1];
      const b = data[pIdx + 2];

      const primaryDir = (gx + gy) % 4 === 0 ? 0.24 : -0.48;
      const angle = primaryDir + (rand() - 0.5) * 0.24;
      const strokeLen = broadCell * (2.2 + rand() * 1.45);
      const strokeW = broadCell * (0.72 + rand() * 0.46);
      const alpha = 0.44 + rand() * 0.22;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      const warmShift = (rand() - 0.45) * 26;
      const sr = clampByte(r + warmShift);
      const sg = clampByte(g + warmShift * 0.72);
      const sb = clampByte(b - warmShift * 0.42);

      const grad = ctx.createLinearGradient(-strokeLen * 0.5, 0, strokeLen * 0.5, 0);
      grad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0)`);
      grad.addColorStop(0.14, `rgba(${sr}, ${sg}, ${sb}, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.84, `rgba(${sr}, ${sg}, ${sb}, ${(alpha * 0.92).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
      ctx.fillStyle = grad;
      const hw = strokeLen * 0.5;
      const hh = strokeW * 0.5;
      const rad = Math.min(hw, hh, strokeW * 0.3);
      ctx.beginPath();
      ctx.moveTo(-hw + rad, -hh);
      ctx.lineTo(hw - rad, -hh);
      ctx.quadraticCurveTo(hw, -hh, hw, -hh + rad);
      ctx.lineTo(hw, hh - rad);
      ctx.quadraticCurveTo(hw, hh, hw - rad, hh);
      ctx.lineTo(-hw + rad, hh);
      ctx.quadraticCurveTo(-hw, hh, -hw, hh - rad);
      ctx.lineTo(-hw, -hh + rad);
      ctx.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
      ctx.closePath();
      ctx.fill();

      // 刮刀厚涂迎光亮脊 + 猪鬃干刷丝纹，赋予暗房背景画布般的真实立体笔势
      const hr = clampByte(sr + 32);
      const hg = clampByte(sg + 28);
      const hb = clampByte(sb + 20);
      ctx.fillStyle = `rgba(${hr}, ${hg}, ${hb}, ${(alpha * 0.34).toFixed(3)})`;
      ctx.fillRect(-strokeLen * 0.36, -strokeW * 0.4, strokeLen * 0.72, Math.max(1.2, strokeW * 0.14));

      ctx.strokeStyle = `rgba(${clampByte(sr - 22)}, ${clampByte(sg - 20)}, ${clampByte(sb - 18)}, ${(alpha * 0.24).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, strokeW * 0.09);
      ctx.beginPath();
      ctx.moveTo(-strokeLen * 0.34, strokeW * 0.26);
      ctx.quadraticCurveTo(0, strokeW * 0.34, strokeLen * 0.34, strokeW * 0.22);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3. 第二层：中尺度斜向印象派点彩亮色笔触（增强画室油画墙的丰富冷暖层次）
  const accentCount = 32;
  for (let i = 0; i < accentCount; i += 1) {
    const cx = (0.06 + rand() * 0.88) * BLUR_SIZE;
    const cy = (0.06 + rand() * 0.88) * BLUR_SIZE;
    const sx = Math.max(0, Math.min(BLUR_SIZE - 1, Math.round(cx)));
    const sy = Math.max(0, Math.min(BLUR_SIZE - 1, Math.round(cy)));
    const pIdx = (sy * BLUR_SIZE + sx) * 4;
    const r = clampByte(data[pIdx] + 24);
    const g = clampByte(data[pIdx + 1] + 20);
    const b = clampByte(data[pIdx + 2] + 12);
    const angle = -0.46 + (rand() - 0.5) * 0.44;
    const len = 26 + rand() * 34;
    const w = 7 + rand() * 10;
    const a = 0.22 + rand() * 0.18;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const g2 = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
    g2.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
    g2.addColorStop(0.24, `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`);
    g2.addColorStop(0.76, `rgba(${r}, ${g}, ${b}, ${(a * 0.85).toFixed(3)})`);
    g2.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.strokeStyle = g2;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.quadraticCurveTo(0, (rand() - 0.5) * 4, len * 0.5, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 4. 仅做极轻微 1px 收柔，保留鲜明可见的印象派笔触边缘而非糊平
  const brushed = ctx.getImageData(0, 0, BLUR_SIZE, BLUR_SIZE);
  const bData = brushed.data;
  boxBlurHorizontal(bData, scratch, BLUR_SIZE, POST_BLUR_RADIUS);
  boxBlurVertical(scratch, bData, BLUR_SIZE, POST_BLUR_RADIUS);

  // 等价烘焙 saturate(1.42) + contrast(1.09)，让油画暗墙色域饱满深邃
  const sat = 1.42;
  const contrast = 1.09;
  for (let i = 0; i < bData.length; i += 4) {
    const r = bData[i];
    const g = bData[i + 1];
    const b = bData[i + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const sr = luma + (r - luma) * sat;
    const sg = luma + (g - luma) * sat;
    const sb = luma + (b - luma) * sat;
    bData[i] = clampByte((sr - 127.5) * contrast + 127.5);
    bData[i + 1] = clampByte((sg - 127.5) * contrast + 127.5);
    bData[i + 2] = clampByte((sb - 127.5) * contrast + 127.5);
    bData[i + 3] = 255;
  }

  ctx.putImageData(brushed, 0, 0);
  try {
    if (typeof canvas.toBlob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.86);
      });
      if (blob) {
        const objectUrl = URL.createObjectURL(blob);
        storeBackdropCacheEntry(url, objectUrl, true);
        return objectUrl;
      }
    }
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    storeBackdropCacheEntry(url, dataUrl, false);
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

/**
 * 一次性离屏烘焙无缝深色亚麻油画布织纹贴图（96x96 中性灰基底，供 soft-light / overlay 平铺）。
 * 零实时 SVG Filter GPU 重算，为暗房 #0A0B0E 基底提供极克制的画布经纬手感。
 */
export function getLinenCanvasTexture(): string | null {
  if (cachedLinenTextureUrl) return cachedLinenTextureUrl;
  if (typeof document === 'undefined') return null;

  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(size, size);
  const d = imgData.data;
  const rand = createSeededRand(90211);

  // 为每条经线/纬线预生成细微的粗细与亮度起伏，避开机械像素网格感
  const pitch = 4;
  const threadCount = size / pitch;
  const warpBias = Array.from({ length: threadCount }, () => (rand() - 0.5) * 14);
  const weftBias = Array.from({ length: threadCount }, () => (rand() - 0.5) * 14);

  for (let y = 0; y < size; y += 1) {
    const ty = Math.floor(y / pitch);
    const fy = (y % pitch) / pitch;
    const weftProfile = Math.sin(fy * Math.PI); // 0 -> 1 -> 0 纱线圆润隆起

    for (let x = 0; x < size; x += 1) {
      const tx = Math.floor(x / pitch);
      const fx = (x % pitch) / pitch;
      const warpProfile = Math.sin(fx * Math.PI);

      // 平纹亚麻交错压茬（奇偶经纬起伏）
      const overWarp = (tx + ty) % 2 === 0;
      const weaveHeight = overWarp
        ? warpProfile * 0.72 + weftProfile * 0.28
        : weftProfile * 0.72 + warpProfile * 0.28;

      const threadTone = overWarp ? warpBias[tx] : weftBias[ty];
      const grain = (rand() - 0.5) * 16;
      const v = clampByte(128 + (weaveHeight - 0.52) * 34 + threadTone + grain);
      const idx = (y * size + x) * 4;
      d[idx] = v;
      d[idx + 1] = clampByte(v - 1);
      d[idx + 2] = clampByte(v - 3);
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  try {
    cachedLinenTextureUrl = canvas.toDataURL('image/png');
    return cachedLinenTextureUrl;
  } catch {
    return null;
  }
}

/**
 * 一次性离屏烘焙封面 3D 悬停时的厚涂油画侧光笔触高光纹理（透明底白色斜向猪鬃脊线）。
 * 配合径向光标光斑蒙版使用，模拟美术馆顶侧射灯掠过凸起油彩时的肌理反光。
 */
export function getImpastoSheenTexture(): string | null {
  if (cachedImpastoSheenUrl) return cachedImpastoSheenUrl;
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rand = createSeededRand(54107);
  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 84; i += 1) {
    const cx = rand() * size;
    const cy = rand() * size;
    const len = 26 + rand() * 54;
    const w = 4 + rand() * 11;
    const angle = -0.52 + (rand() - 0.5) * 0.42;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // 4--6 根细密猪鬃高光丝，带起落笔羽化
    const bristles = 4 + Math.floor(rand() * 3);
    for (let b = 0; b < bristles; b += 1) {
      const frac = bristles > 1 ? b / (bristles - 1) - 0.5 : 0;
      const by = frac * w;
      const bLen = len * (0.72 + rand() * 0.3);
      const xOff = (rand() - 0.5) * len * 0.14;
      const peakA = b === 0 ? 0.34 + rand() * 0.18 : 0.1 + rand() * 0.14;

      const grad = ctx.createLinearGradient(xOff - bLen * 0.5, by, xOff + bLen * 0.5, by);
      grad.addColorStop(0, 'rgba(255, 250, 240, 0)');
      grad.addColorStop(0.2, `rgba(255, 250, 240, ${peakA.toFixed(3)})`);
      grad.addColorStop(0.76, `rgba(255, 248, 234, ${(peakA * 0.85).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 250, 240, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = b === 0 ? 1.35 : 0.85 + rand() * 0.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xOff - bLen * 0.5, by);
      ctx.quadraticCurveTo(xOff, by + (rand() - 0.5) * 1.6, xOff + bLen * 0.5, by);
      ctx.stroke();
    }
    ctx.restore();
  }

  try {
    cachedImpastoSheenUrl = canvas.toDataURL('image/png');
    return cachedImpastoSheenUrl;
  } catch {
    return null;
  }
}

/**
 * 预烘焙印象派厚涂油画笔触离屏图章（有机厚涂色块 + 密集弧形猪鬃丝纹 + 局部颜料脊线微高光）。
 * 彻底避开规整矩形/长条轮廓，供朗读态「四边真色厚涂油画笔触呼吸」以 60fps drawImage 高速复用。
 */
export function createImpastoStrokeSprite(
  rgb: RgbTuple,
  options: {
    width?: number;
    height?: number;
    seed?: number;
    variant?: 'broad' | 'dab';
  } = {}
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const width = options.width ?? 120;
  const height = options.height ?? 72;
  const variant = options.variant ?? 'broad';
  const rand = createSeededRand(options.seed ?? rgb[0] * 131 + rgb[1] * 37 + rgb[2] * 17 + 11);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = width * 0.5;
  const cy = height * 0.5;
  const rx = width * (variant === 'broad' ? 0.4 : 0.36);
  const ry = height * (variant === 'broad' ? 0.34 : 0.3);
  const bend = (rand() - 0.5) * height * 0.16;

  ctx.save();

  // 1. 有机柔边油彩厚底团（柔和椭圆形过渡底，消除任何硬矩形条感）
  const baseGrad = ctx.createRadialGradient(cx, cy, ry * 0.14, cx, cy, rx * 1.08);
  baseGrad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.56)`);
  baseGrad.addColorStop(0.55, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.32)`);
  baseGrad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. 密集弧形猪鬃短笔丝：两端长短参差形成自然干刷飞白，内部含印象派细微冷暖色差
  const bristleCount = variant === 'broad' ? 16 : 10;
  for (let i = 0; i < bristleCount; i += 1) {
    const t = bristleCount > 1 ? i / (bristleCount - 1) : 0.5;
    const bell = Math.sin(t * Math.PI); // 中央丰满、上下边缘轻薄收窄
    const yOff = (t - 0.5) * ry * 1.9;
    const halfSpan = rx * (0.48 + bell * 0.5) * (0.76 + rand() * 0.34);
    const xShift = (rand() - 0.5) * rx * 0.24;
    const xStart = cx + xShift - halfSpan;
    const xEnd = cx + xShift + halfSpan;

    const toneShift = (rand() - 0.46) * 34;
    const warmBias = (rand() - 0.5) * 14;
    const br = clampByte(rgb[0] + toneShift + warmBias);
    const bg = clampByte(rgb[1] + toneShift * 0.94);
    const bb = clampByte(rgb[2] + toneShift * 0.86 - warmBias * 0.6);
    const peakA = (0.22 + rand() * 0.38) * (0.35 + bell * 0.65);

    const bGrad = ctx.createLinearGradient(xStart, cy + yOff, xEnd, cy + yOff);
    bGrad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0)`);
    bGrad.addColorStop(0.22, `rgba(${br}, ${bg}, ${bb}, ${peakA.toFixed(3)})`);
    bGrad.addColorStop(0.72, `rgba(${br}, ${bg}, ${bb}, ${(peakA * 0.86).toFixed(3)})`);
    bGrad.addColorStop(1, `rgba(${br}, ${bg}, ${bb}, 0)`);

    ctx.strokeStyle = bGrad;
    ctx.lineWidth = (ry * 1.9 / bristleCount) * (0.95 + rand() * 0.9);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xStart, cy + yOff + (rand() - 0.5) * 2.5);
    ctx.quadraticCurveTo(
      (xStart + xEnd) * 0.5,
      cy + yOff + bend * (0.7 + rand() * 0.45),
      xEnd,
      cy + yOff + (rand() - 0.5) * 3.0
    );
    ctx.stroke();
  }

  // 3. 局部错落的厚涂颜料微脊高光（2--3 处短促起伏亮棱，非生硬长直线）
  const hiR = clampByte(rgb[0] + 46);
  const hiG = clampByte(rgb[1] + 42);
  const hiB = clampByte(rgb[2] + 34);
  const ridgeCount = variant === 'broad' ? 3 : 2;
  for (let r = 0; r < ridgeCount; r += 1) {
    const rcx = cx + (rand() - 0.5) * rx * 0.55;
    const rcy = cy - ry * (0.18 + rand() * 0.36);
    const rLen = rx * (0.34 + rand() * 0.28);
    const rGrad = ctx.createLinearGradient(rcx - rLen * 0.5, rcy, rcx + rLen * 0.5, rcy);
    rGrad.addColorStop(0, `rgba(${hiR}, ${hiG}, ${hiB}, 0)`);
    rGrad.addColorStop(0.35, `rgba(${hiR}, ${hiG}, ${hiB}, 0.26)`);
    rGrad.addColorStop(0.75, `rgba(${hiR}, ${hiG}, ${hiB}, 0.18)`);
    rGrad.addColorStop(1, `rgba(${hiR}, ${hiG}, ${hiB}, 0)`);
    ctx.strokeStyle = rGrad;
    ctx.lineWidth = 1.6 + rand() * 0.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rcx - rLen * 0.5, rcy);
    ctx.quadraticCurveTo(rcx, rcy + bend * 0.5, rcx + rLen * 0.5, rcy + (rand() - 0.5) * 1.6);
    ctx.stroke();
  }

  // 4. 柔和径向羽化收边，确保旋转叠压时自然融合如真实油彩笔触
  ctx.globalCompositeOperation = 'destination-in';
  const softMask = ctx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.28, cx, cy, width * 0.5);
  softMask.addColorStop(0, 'rgba(0, 0, 0, 1)');
  softMask.addColorStop(0.64, 'rgba(0, 0, 0, 0.88)');
  softMask.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = softMask;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  return canvas;
}
