export type RgbTuple = [number, number, number];

export interface CoverPalette {
  primary: RgbTuple;
  secondary: RgbTuple;
}

export interface CoverEdgeColors {
  top: [RgbTuple, RgbTuple, RgbTuple];
  right: [RgbTuple, RgbTuple, RgbTuple];
  bottom: [RgbTuple, RgbTuple, RgbTuple];
  left: [RgbTuple, RgbTuple, RgbTuple];
}

export type CoverCornerPosition = 'bottom-right' | 'bottom-left';

export interface CoverCornerTone {
  tone: 'dark' | 'light';
  luminance: number;
  inkColor: string;
  haloColor: string;
}

export const DEFAULT_CORNER_TONE: CoverCornerTone = {
  tone: 'dark',
  luminance: 0.22,
  inkColor: '#F4EFE3',
  haloColor: 'rgba(10, 12, 16, 0.34)',
};

export const DEFAULT_STUDY_PALETTE: CoverPalette = {
  primary: [188, 180, 168],
  secondary: [140, 146, 158],
};

const MAX_PALETTE_CACHE = 32;
const paletteCache = new Map<string, CoverPalette>();
const inflightCache = new Map<string, Promise<CoverPalette>>();
const edgeCache = new Map<string, CoverEdgeColors>();
const edgeInflightCache = new Map<string, Promise<CoverEdgeColors>>();
const cornerToneCache = new Map<string, CoverCornerTone>();
const cornerToneInflightCache = new Map<string, Promise<CoverCornerTone>>();
const swatchesCache = new Map<string, PigmentSwatch[]>();
const swatchesInflightCache = new Map<string, Promise<PigmentSwatch[]>>();

function setBoundedMap<V>(map: Map<string, V>, key: string, value: V, limit = MAX_PALETTE_CACHE): void {
  if (map.has(key)) {
    map.delete(key);
  }
  while (map.size >= limit) {
    const oldest = map.keys().next().value;
    if (!oldest) break;
    map.delete(oldest);
  }
  map.set(key, value);
}
const SAMPLE_SIZE = 24;
const EDGE_SAMPLE_SIZE = 32;
const CORNER_SAMPLE_SIZE = 64;
const HUE_BUCKETS = 12;

export interface PigmentSwatch {
  rgb: RgbTuple;
  hex: string;
  role: '主色' | '冷暖衬色' | '亮部颜料' | '中间调' | '暗部沉色';
}

export function rgbToHex(rgb: RgbTuple): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return [0, 0, l];
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;

  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }

  return [h * 60, s, l];
}

function hueToRgb(p: number, q: number, t: number): number {
  let tn = t;
  if (tn < 0) tn += 1;
  if (tn > 1) tn -= 1;
  if (tn < 1 / 6) return p + (q - p) * 6 * tn;
  if (tn < 1 / 2) return q;
  if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
  return p;
}

function hslToRgb(hDeg: number, s: number, l: number): RgbTuple {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  if (s <= 0) {
    const v = Math.round(clamp(l, 0, 1) * 255);
    return [v, v, v];
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(clamp(hueToRgb(p, q, h + 1 / 3), 0, 1) * 255),
    Math.round(clamp(hueToRgb(p, q, h), 0, 1) * 255),
    Math.round(clamp(hueToRgb(p, q, h - 1 / 3), 0, 1) * 255),
  ];
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    try {
      if (typeof window !== 'undefined') {
        const resolved = new URL(url, window.location.href);
        if (resolved.origin !== window.location.origin) {
          img.crossOrigin = 'anonymous';
        }
      }
    } catch {
      // 同源相对路径免跨源缓存分离
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function clampStudyTone(
  rgb: RgbTuple,
  satRange: [number, number],
  lightRange: [number, number]
): RgbTuple {
  const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  return hslToRgb(
    h,
    clamp(s, satRange[0], satRange[1]),
    clamp(l, lightRange[0], lightRange[1])
  );
}

/** 从单集封面提取克制的深夜书房氛围主/次色，失败或灰度图回落默认中性色 */
export function extractCoverPalette(coverUrl?: string): Promise<CoverPalette> {
  if (!coverUrl) return Promise.resolve(DEFAULT_STUDY_PALETTE);
  const cached = paletteCache.get(coverUrl);
  if (cached) return Promise.resolve(cached);
  const inflight = inflightCache.get(coverUrl);
  if (inflight) return inflight;

  const task = computeCoverPalette(coverUrl).finally(() => {
    inflightCache.delete(coverUrl);
  });
  inflightCache.set(coverUrl, task);
  return task;
}

async function computeCoverPalette(coverUrl: string): Promise<CoverPalette> {
  const img = await loadImage(coverUrl);
  if (!img || typeof document === 'undefined') {
    return DEFAULT_STUDY_PALETTE;
  }

  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return DEFAULT_STUDY_PALETTE;

  let pixels: Uint8ClampedArray;
  try {
    ctx.drawImage(img, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
    pixels = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
  } catch {
    return DEFAULT_STUDY_PALETTE;
  }

  const buckets = Array.from({ length: HUE_BUCKETS }, () => ({
    r: 0,
    g: 0,
    b: 0,
    weight: 0,
  }));

  let validCount = 0;
  let satSum = 0;

  for (let i = 0; i < pixels.length; i += 4) {
    const a = pixels[i + 3];
    if (a < 128) continue;

    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);

    if (l < 0.1 || Math.max(r, g, b) < 26 || l > 0.94) continue;

    validCount += 1;
    satSum += s;

    const bucketIdx = Math.floor((((h % 360) + 360) % 360) / 30) % HUE_BUCKETS;
    const weight = (0.35 + s * 1.45) * (1 - Math.abs(l - 0.48) * 0.65);
    const bucket = buckets[bucketIdx];
    bucket.r += r * weight;
    bucket.g += g * weight;
    bucket.b += b * weight;
    bucket.weight += weight;
  }

  if (validCount < 6 || satSum / validCount < 0.04) {
    paletteCache.set(coverUrl, DEFAULT_STUDY_PALETTE);
    return DEFAULT_STUDY_PALETTE;
  }

  let primaryIdx = -1;
  let maxWeight = 0;
  for (let i = 0; i < buckets.length; i += 1) {
    if (buckets[i].weight > maxWeight) {
      maxWeight = buckets[i].weight;
      primaryIdx = i;
    }
  }

  if (primaryIdx === -1 || maxWeight <= 0) {
    paletteCache.set(coverUrl, DEFAULT_STUDY_PALETTE);
    return DEFAULT_STUDY_PALETTE;
  }

  const pb = buckets[primaryIdx];
  const rawPrimary: RgbTuple = [
    pb.r / pb.weight,
    pb.g / pb.weight,
    pb.b / pb.weight,
  ];

  let secondaryIdx = -1;
  let secondWeight = 0;
  for (let i = 0; i < buckets.length; i += 1) {
    const rawDist = Math.abs(i - primaryIdx);
    const circDist = Math.min(rawDist, HUE_BUCKETS - rawDist);
    if (circDist >= 2 && buckets[i].weight > secondWeight) {
      secondWeight = buckets[i].weight;
      secondaryIdx = i;
    }
  }

  let rawSecondary: RgbTuple;
  if (secondaryIdx !== -1 && secondWeight > maxWeight * 0.12) {
    const sb = buckets[secondaryIdx];
    rawSecondary = [
      sb.r / sb.weight,
      sb.g / sb.weight,
      sb.b / sb.weight,
    ];
  } else {
    const [ph, ps, pl] = rgbToHsl(rawPrimary[0], rawPrimary[1], rawPrimary[2]);
    const shifted = hslToRgb(ph + 28, ps, pl);
    const coolSlate: RgbTuple = [142, 150, 164];
    rawSecondary = [
      shifted[0] * 0.45 + coolSlate[0] * 0.55,
      shifted[1] * 0.45 + coolSlate[1] * 0.55,
      shifted[2] * 0.45 + coolSlate[2] * 0.55,
    ];
  }

  const palette: CoverPalette = {
    primary: clampStudyTone(rawPrimary, [0.14, 0.34], [0.46, 0.62]),
    secondary: clampStudyTone(rawSecondary, [0.1, 0.28], [0.4, 0.56]),
  };

  setBoundedMap(paletteCache, coverUrl, palette);
  return palette;
}

function conditionPigmentTone(rgb: RgbTuple): RgbTuple {
  const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  const boostedSat = s < 0.05 ? s : clamp(s * 1.16, 0.18, 0.64);
  const darkroomLight = clamp(l < 0.34 ? 0.34 + (l / 0.34) * 0.12 : l, 0.36, 0.66);
  return hslToRgb(h, boostedSat, darkroomLight);
}

export function buildFallbackEdgeColors(palette: CoverPalette = DEFAULT_STUDY_PALETTE): CoverEdgeColors {
  const p = conditionPigmentTone(palette.primary);
  const s = conditionPigmentTone(palette.secondary);
  const mid: RgbTuple = [
    Math.round((p[0] + s[0]) * 0.5),
    Math.round((p[1] + s[1]) * 0.5),
    Math.round((p[2] + s[2]) * 0.5),
  ];
  return {
    top: [p, mid, s],
    right: [s, p, mid],
    bottom: [mid, p, s],
    left: [p, s, mid],
  };
}

function sampleEdgePatch(
  pixels: Uint8ClampedArray,
  size: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  fallback: RgbTuple
): RgbTuple {
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let wSum = 0;

  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const idx = (y * size + x) * 4;
      const a = pixels[idx + 3];
      if (a < 128) continue;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      const [, s, l] = rgbToHsl(r, g, b);
      if ((l < 0.06 && Math.max(r, g, b) < 22) || l > 0.97) continue;

      const weight = 0.25 + s * 1.75 + (1 - Math.abs(l - 0.5) * 0.7) * 0.35;
      rSum += r * weight;
      gSum += g * weight;
      bSum += b * weight;
      wSum += weight;
    }
  }

  if (wSum <= 0) return conditionPigmentTone(fallback);
  return conditionPigmentTone([rSum / wSum, gSum / wSum, bSum / wSum]);
}

/**
 * 采样单集封面图上、右、下、左四条边缘带的 12 个真实颜料锚点色：
 * 用于朗读态「四边真色水彩漫洇」，完整保留每幅画作上下左右各自独特的真实色温。
 */
export function extractCoverEdgeColors(
  coverUrl?: string,
  fallbackPalette: CoverPalette = DEFAULT_STUDY_PALETTE
): Promise<CoverEdgeColors> {
  if (!coverUrl) return Promise.resolve(buildFallbackEdgeColors(fallbackPalette));
  const cached = edgeCache.get(coverUrl);
  if (cached) return Promise.resolve(cached);
  const inflight = edgeInflightCache.get(coverUrl);
  if (inflight) return inflight;

  const task = computeCoverEdgeColors(coverUrl, fallbackPalette).finally(() => {
    edgeInflightCache.delete(coverUrl);
  });
  edgeInflightCache.set(coverUrl, task);
  return task;
}

async function computeCoverEdgeColors(
  coverUrl: string,
  fallbackPalette: CoverPalette
): Promise<CoverEdgeColors> {
  const fallback = buildFallbackEdgeColors(fallbackPalette);
  const img = await loadImage(coverUrl);
  if (!img || typeof document === 'undefined') {
    return fallback;
  }

  const canvas = document.createElement('canvas');
  canvas.width = EDGE_SAMPLE_SIZE;
  canvas.height = EDGE_SAMPLE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return fallback;

  let pixels: Uint8ClampedArray;
  try {
    ctx.drawImage(img, 0, 0, EDGE_SAMPLE_SIZE, EDGE_SAMPLE_SIZE);
    pixels = ctx.getImageData(0, 0, EDGE_SAMPLE_SIZE, EDGE_SAMPLE_SIZE).data;
  } catch {
    return fallback;
  }

  // 每条边切分 3 段局部采样区间（避开最外 1px 抗锯齿黑边），精确还原构图各方位真实颜料色
  const segs: [number, number][] = [
    [2, 11],
    [11, 20],
    [20, 29],
  ];
  const s = EDGE_SAMPLE_SIZE;

  const result: CoverEdgeColors = {
    top: [
      sampleEdgePatch(pixels, s, segs[0][0], segs[0][1], 1, 5, fallback.top[0]),
      sampleEdgePatch(pixels, s, segs[1][0], segs[1][1], 1, 5, fallback.top[1]),
      sampleEdgePatch(pixels, s, segs[2][0], segs[2][1], 1, 5, fallback.top[2]),
    ],
    right: [
      sampleEdgePatch(pixels, s, s - 6, s - 2, segs[0][0], segs[0][1], fallback.right[0]),
      sampleEdgePatch(pixels, s, s - 6, s - 2, segs[1][0], segs[1][1], fallback.right[1]),
      sampleEdgePatch(pixels, s, s - 6, s - 2, segs[2][0], segs[2][1], fallback.right[2]),
    ],
    bottom: [
      sampleEdgePatch(pixels, s, segs[0][0], segs[0][1], s - 6, s - 2, fallback.bottom[0]),
      sampleEdgePatch(pixels, s, segs[1][0], segs[1][1], s - 6, s - 2, fallback.bottom[1]),
      sampleEdgePatch(pixels, s, segs[2][0], segs[2][1], s - 6, s - 2, fallback.bottom[2]),
    ],
    left: [
      sampleEdgePatch(pixels, s, 1, 5, segs[0][0], segs[0][1], fallback.left[0]),
      sampleEdgePatch(pixels, s, 1, 5, segs[1][0], segs[1][1], fallback.left[1]),
      sampleEdgePatch(pixels, s, 1, 5, segs[2][0], segs[2][1], fallback.left[2]),
    ],
  };

  setBoundedMap(edgeCache, coverUrl, result);
  return result;
}

/**
 * 采样单集封面目标画角（右下或左下）局部亮度与色调，为灯箱 / 熄灯听画隐秘手写落款自动匹配颜料深浅。
 * 暗底自动使用带微弱画温的浅暖象牙颜料，亮底自动使用深普鲁士蓝／焦棕暗部颜料，绝不产生生硬数码白字感。
 */
export function sampleCoverCornerTone(
  coverUrl?: string,
  corner: CoverCornerPosition = 'bottom-right'
): Promise<CoverCornerTone> {
  if (!coverUrl) return Promise.resolve(DEFAULT_CORNER_TONE);
  const cacheKey = `${coverUrl}::${corner}`;
  const cached = cornerToneCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  const inflight = cornerToneInflightCache.get(cacheKey);
  if (inflight) return inflight;

  const task = computeCoverCornerTone(coverUrl, corner).finally(() => {
    cornerToneInflightCache.delete(cacheKey);
  });
  cornerToneInflightCache.set(cacheKey, task);
  return task;
}

async function computeCoverCornerTone(
  coverUrl: string,
  corner: CoverCornerPosition
): Promise<CoverCornerTone> {
  const img = await loadImage(coverUrl);
  if (!img || typeof document === 'undefined') {
    return DEFAULT_CORNER_TONE;
  }

  const canvas = document.createElement('canvas');
  canvas.width = CORNER_SAMPLE_SIZE;
  canvas.height = CORNER_SAMPLE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return DEFAULT_CORNER_TONE;

  let pixels: Uint8ClampedArray;
  try {
    ctx.drawImage(img, 0, 0, CORNER_SAMPLE_SIZE, CORNER_SAMPLE_SIZE);
    pixels = ctx.getImageData(0, 0, CORNER_SAMPLE_SIZE, CORNER_SAMPLE_SIZE).data;
  } catch {
    return DEFAULT_CORNER_TONE;
  }

  // 采样与画角落款重合的局部区域（宽约 28%，高约 15%，避开最外缘 3% 边界）
  const s = CORNER_SAMPLE_SIZE;
  const x0 = corner === 'bottom-left' ? Math.floor(s * 0.04) : Math.floor(s * 0.68);
  const x1 = corner === 'bottom-left' ? Math.floor(s * 0.32) : Math.floor(s * 0.96);
  const y0 = Math.floor(s * 0.81);
  const y1 = Math.floor(s * 0.96);

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let lumSum = 0;
  let count = 0;

  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const idx = (y * s + x) * 4;
      if (pixels[idx + 3] < 128) continue;
      const r = pixels[idx];
      const g = pixels[idx + 1];
      const b = pixels[idx + 2];
      rSum += r;
      gSum += g;
      bSum += b;
      lumSum += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      count += 1;
    }
  }

  if (count === 0) return DEFAULT_CORNER_TONE;

  const avgR = rSum / count;
  const avgG = gSum / count;
  const avgB = bSum / count;
  const luminance = lumSum / count;
  const [h] = rgbToHsl(avgR, avgG, avgB);

  const result: CoverCornerTone =
    luminance >= 0.56
      ? (() => {
          // 亮底：取同色系深暗部颜料（普鲁士蓝／深焦棕），避免死黑
          const deepTint = hslToRgb(h, 0.28, 0.14);
          const inkR = Math.round(deepTint[0] * 0.45 + 22 * 0.55);
          const inkG = Math.round(deepTint[1] * 0.45 + 25 * 0.55);
          const inkB = Math.round(deepTint[2] * 0.45 + 36 * 0.55);
          return {
            tone: 'light',
            luminance,
            inkColor: `rgb(${inkR}, ${inkG}, ${inkB})`,
            haloColor: 'rgba(248, 244, 234, 0.34)',
          };
        })()
      : (() => {
          // 暗底：取温润画布暖象牙白并极轻混入画角色温，像画家调色板上蘸出的浅色颜料
          const warmTint = hslToRgb(h, 0.22, 0.88);
          const inkR = Math.round(244 * 0.86 + warmTint[0] * 0.14);
          const inkG = Math.round(239 * 0.86 + warmTint[1] * 0.14);
          const inkB = Math.round(227 * 0.86 + warmTint[2] * 0.14);
          return {
            tone: 'dark',
            luminance,
            inkColor: `rgb(${inkR}, ${inkG}, ${inkB})`,
            haloColor: 'rgba(10, 12, 16, 0.36)',
          };
        })();

  setBoundedMap(cornerToneCache, `${coverUrl}::${corner}`, result);
  return result;
}

export function buildFallbackPigmentSwatches(
  palette: CoverPalette = DEFAULT_STUDY_PALETTE
): PigmentSwatch[] {
  const [h1, s1, l1] = rgbToHsl(palette.primary[0], palette.primary[1], palette.primary[2]);
  const [h2, s2, l2] = rgbToHsl(palette.secondary[0], palette.secondary[1], palette.secondary[2]);

  const highlight = hslToRgb(h1 + 10, clamp(s1 * 0.72, 0.14, 0.42), clamp(l1 + 0.22, 0.68, 0.84));
  const midtone = hslToRgb((h1 + h2) * 0.5, clamp((s1 + s2) * 0.55, 0.16, 0.48), clamp((l1 + l2) * 0.5, 0.42, 0.58));
  const shadow = hslToRgb(h2 - 12, clamp(s2 * 0.82, 0.12, 0.36), clamp(l2 - 0.24, 0.16, 0.28));

  const roles: [RgbTuple, PigmentSwatch['role']][] = [
    [palette.primary, '主色'],
    [palette.secondary, '冷暖衬色'],
    [highlight, '亮部颜料'],
    [midtone, '中间调'],
    [shadow, '暗部沉色'],
  ];

  return roles.map(([rgb, role]) => ({
    rgb,
    hex: rgbToHex(rgb),
    role,
  }));
}

/**
 * 从单集厚涂油画封面提取 5 抹最具代表性的真实颜料样本（主色、冷暖衬色、亮部、中间调、暗部沉色），
 * 供「架构底稿透视」、文末签名「颜料档案签」及「暗房油画画签」共用，按 URL 缓存。
 */
export function extractCoverPigmentSwatches(
  coverUrl?: string,
  fallbackPalette: CoverPalette = DEFAULT_STUDY_PALETTE
): Promise<PigmentSwatch[]> {
  if (!coverUrl) return Promise.resolve(buildFallbackPigmentSwatches(fallbackPalette));
  const cached = swatchesCache.get(coverUrl);
  if (cached) return Promise.resolve(cached);
  const inflight = swatchesInflightCache.get(coverUrl);
  if (inflight) return inflight;

  const task = computeCoverPigmentSwatches(coverUrl, fallbackPalette).finally(() => {
    swatchesInflightCache.delete(coverUrl);
  });
  swatchesInflightCache.set(coverUrl, task);
  return task;
}

function colorDistSq(a: RgbTuple, b: RgbTuple): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

async function computeCoverPigmentSwatches(
  coverUrl: string,
  fallbackPalette: CoverPalette
): Promise<PigmentSwatch[]> {
  const fallback = buildFallbackPigmentSwatches(fallbackPalette);
  const img = await loadImage(coverUrl);
  if (!img || typeof document === 'undefined') {
    return fallback;
  }

  const canvas = document.createElement('canvas');
  canvas.width = EDGE_SAMPLE_SIZE;
  canvas.height = EDGE_SAMPLE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return fallback;

  let pixels: Uint8ClampedArray;
  try {
    ctx.drawImage(img, 0, 0, EDGE_SAMPLE_SIZE, EDGE_SAMPLE_SIZE);
    pixels = ctx.getImageData(0, 0, EDGE_SAMPLE_SIZE, EDGE_SAMPLE_SIZE).data;
  } catch {
    return fallback;
  }

  // 量化为 12 色相桶 × 3 明度带（暗/中/亮），收集每桶的真实平均油画颜料
  const bins = Array.from({ length: HUE_BUCKETS * 3 }, () => ({
    r: 0,
    g: 0,
    b: 0,
    w: 0,
    lSum: 0,
  }));

  let brightR = 0;
  let brightG = 0;
  let brightB = 0;
  let brightW = 0;
  let darkR = 0;
  let darkG = 0;
  let darkB = 0;
  let darkW = 0;

  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);

    if (l >= 0.64 && l <= 0.94) {
      const w = 0.4 + s * 1.4;
      brightR += r * w;
      brightG += g * w;
      brightB += b * w;
      brightW += w;
    } else if (l >= 0.08 && l <= 0.3) {
      const w = 0.5 + s * 1.1;
      darkR += r * w;
      darkG += g * w;
      darkB += b * w;
      darkW += w;
    }

    if (l < 0.09 || l > 0.95) continue;
    const hueIdx = Math.floor((((h % 360) + 360) % 360) / 30) % HUE_BUCKETS;
    const lumBand = l < 0.34 ? 0 : l < 0.66 ? 1 : 2;
    const bIdx = hueIdx * 3 + lumBand;
    const w = (0.3 + s * 1.65) * (1 - Math.abs(l - 0.5) * 0.45);
    const bin = bins[bIdx];
    bin.r += r * w;
    bin.g += g * w;
    bin.b += b * w;
    bin.lSum += l * w;
    bin.w += w;
  }

  const ranked = bins
    .filter((b) => b.w > 0.6)
    .map((b) => ({
      rgb: [Math.round(b.r / b.w), Math.round(b.g / b.w), Math.round(b.b / b.w)] as RgbTuple,
      weight: b.w,
    }))
    .sort((a, b) => b.weight - a.weight);

  const chosen: RgbTuple[] = [];
  const tryPush = (candidate: RgbTuple, minDistSq = 2100) => {
    if (chosen.every((c) => colorDistSq(c, candidate) >= minDistSq)) {
      chosen.push(candidate);
      return true;
    }
    return false;
  };

  for (const item of ranked) {
    if (chosen.length >= 3) break;
    tryPush(item.rgb, 2600);
  }
  if (chosen.length === 0) chosen.push(fallback[0].rgb);
  if (chosen.length === 1) chosen.push(fallback[1].rgb);

  const highlightRgb: RgbTuple =
    brightW > 1
      ? [Math.round(brightR / brightW), Math.round(brightG / brightW), Math.round(brightB / brightW)]
      : fallback[2].rgb;
  const shadowRgb: RgbTuple =
    darkW > 1
      ? [Math.round(darkR / darkW), Math.round(darkG / darkW), Math.round(darkB / darkW)]
      : fallback[4].rgb;

  // 组装 5 色：主色、冷暖衬色、亮部颜料、中间调、暗部沉色
  const orderedRgbs: RgbTuple[] = [
    chosen[0] || fallback[0].rgb,
    chosen[1] || fallback[1].rgb,
    highlightRgb,
    chosen[2] || fallback[3].rgb,
    shadowRgb,
  ];

  // 去重补位，确保 5 抹油画颜料视觉可辨
  const deduped: RgbTuple[] = [];
  for (let i = 0; i < orderedRgbs.length; i += 1) {
    const c = orderedRgbs[i];
    if (deduped.every((prev) => colorDistSq(prev, c) >= 900)) {
      deduped.push(c);
    } else {
      const alt = ranked.find((r) => deduped.every((prev) => colorDistSq(prev, r.rgb) >= 1200));
      deduped.push(alt ? alt.rgb : fallback[i].rgb);
    }
  }

  const roles: PigmentSwatch['role'][] = ['主色', '冷暖衬色', '亮部颜料', '中间调', '暗部沉色'];
  const result: PigmentSwatch[] = deduped.slice(0, 5).map((rgb, idx) => ({
    rgb,
    hex: rgbToHex(rgb),
    role: roles[idx],
  }));

  setBoundedMap(swatchesCache, coverUrl, result, 24);
  return result;
}
