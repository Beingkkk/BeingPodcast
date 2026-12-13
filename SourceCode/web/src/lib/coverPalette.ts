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

export const DEFAULT_STUDY_PALETTE: CoverPalette = {
  primary: [188, 180, 168],
  secondary: [140, 146, 158],
};

const paletteCache = new Map<string, CoverPalette>();
const inflightCache = new Map<string, Promise<CoverPalette>>();
const edgeCache = new Map<string, CoverEdgeColors>();
const edgeInflightCache = new Map<string, Promise<CoverEdgeColors>>();
const SAMPLE_SIZE = 24;
const EDGE_SAMPLE_SIZE = 32;
const HUE_BUCKETS = 12;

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
    img.crossOrigin = 'anonymous';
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

  paletteCache.set(coverUrl, palette);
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

  edgeCache.set(coverUrl, result);
  return result;
}
