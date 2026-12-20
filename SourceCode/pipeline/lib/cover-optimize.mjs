import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { resolveTtsPython } from './paths.mjs';

const RASTER_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

const PYTHON_COVER_OPTIMIZE = `
import json
import sys
from PIL import Image

SAMPLE_SIZE = 24
HUE_BUCKETS = 12
DEFAULT_PALETTE = {
    "primary": [188, 180, 168],
    "secondary": [140, 146, 158],
}


def clamp(val, lo, hi):
    return max(lo, min(hi, val))


def rgb_to_hsl(r, g, b):
    rn = r / 255.0
    gn = g / 255.0
    bn = b / 255.0
    mx = max(rn, gn, bn)
    mn = min(rn, gn, bn)
    l = (mx + mn) / 2.0
    if mx == mn:
        return 0.0, 0.0, l
    d = mx - mn
    s = d / (2.0 - mx - mn) if l > 0.5 else d / (mx + mn)
    if mx == rn:
        h = (gn - bn) / d + (6.0 if gn < bn else 0.0)
    elif mx == gn:
        h = (bn - rn) / d + 2.0
    else:
        h = (rn - gn) / d + 4.0
    return h * 60.0, s, l


def hue_to_rgb(p, q, t):
    tn = t
    if tn < 0.0:
        tn += 1.0
    if tn > 1.0:
        tn -= 1.0
    if tn < 1.0 / 6.0:
        return p + (q - p) * 6.0 * tn
    if tn < 0.5:
        return q
    if tn < 2.0 / 3.0:
        return p + (q - p) * (2.0 / 3.0 - tn) * 6.0
    return p


def hsl_to_rgb(h_deg, s, l):
    h = (((h_deg % 360.0) + 360.0) % 360.0) / 360.0
    if s <= 0.0:
        v = int(round(clamp(l, 0.0, 1.0) * 255.0))
        return [v, v, v]
    q = l * (1.0 + s) if l < 0.5 else l + s - l * s
    p = 2.0 * l - q
    return [
        int(round(clamp(hue_to_rgb(p, q, h + 1.0 / 3.0), 0.0, 1.0) * 255.0)),
        int(round(clamp(hue_to_rgb(p, q, h), 0.0, 1.0) * 255.0)),
        int(round(clamp(hue_to_rgb(p, q, h - 1.0 / 3.0), 0.0, 1.0) * 255.0)),
    ]


def clamp_study_tone(rgb, sat_range, light_range):
    h, s, l = rgb_to_hsl(rgb[0], rgb[1], rgb[2])
    return hsl_to_rgb(
        h,
        clamp(s, sat_range[0], sat_range[1]),
        clamp(l, light_range[0], light_range[1]),
    )


def compute_palette(img):
    sample = img.convert("RGBA").resize((SAMPLE_SIZE, SAMPLE_SIZE), Image.LANCZOS)
    buckets = [{"r": 0.0, "g": 0.0, "b": 0.0, "weight": 0.0} for _ in range(HUE_BUCKETS)]
    valid_count = 0
    sat_sum = 0.0

    for r, g, b, a in sample.getdata():
        if a < 128:
            continue
        h, s, l = rgb_to_hsl(r, g, b)
        if l < 0.1 or max(r, g, b) < 26 or l > 0.94:
            continue
        valid_count += 1
        sat_sum += s
        bucket_idx = int((((h % 360.0) + 360.0) % 360.0) // 30.0) % HUE_BUCKETS
        weight = (0.35 + s * 1.45) * (1.0 - abs(l - 0.48) * 0.65)
        bucket = buckets[bucket_idx]
        bucket["r"] += r * weight
        bucket["g"] += g * weight
        bucket["b"] += b * weight
        bucket["weight"] += weight

    if valid_count < 6 or (sat_sum / valid_count) < 0.04:
        return DEFAULT_PALETTE

    primary_idx = -1
    max_weight = 0.0
    for idx, bucket in enumerate(buckets):
        if bucket["weight"] > max_weight:
            max_weight = bucket["weight"]
            primary_idx = idx

    if primary_idx == -1 or max_weight <= 0.0:
        return DEFAULT_PALETTE

    pb = buckets[primary_idx]
    raw_primary = [pb["r"] / pb["weight"], pb["g"] / pb["weight"], pb["b"] / pb["weight"]]

    secondary_idx = -1
    second_weight = 0.0
    for idx, bucket in enumerate(buckets):
        raw_dist = abs(idx - primary_idx)
        circ_dist = min(raw_dist, HUE_BUCKETS - raw_dist)
        if circ_dist >= 2 and bucket["weight"] > second_weight:
            second_weight = bucket["weight"]
            secondary_idx = idx

    if secondary_idx != -1 and second_weight > max_weight * 0.12:
        sb = buckets[secondary_idx]
        raw_secondary = [sb["r"] / sb["weight"], sb["g"] / sb["weight"], sb["b"] / sb["weight"]]
    else:
        ph, ps, pl = rgb_to_hsl(raw_primary[0], raw_primary[1], raw_primary[2])
        shifted = hsl_to_rgb(ph + 28.0, ps, pl)
        cool_slate = [142.0, 150.0, 164.0]
        raw_secondary = [
            shifted[0] * 0.45 + cool_slate[0] * 0.55,
            shifted[1] * 0.45 + cool_slate[1] * 0.55,
            shifted[2] * 0.45 + cool_slate[2] * 0.55,
        ]

    return {
        "primary": clamp_study_tone(raw_primary, (0.14, 0.34), (0.46, 0.62)),
        "secondary": clamp_study_tone(raw_secondary, (0.10, 0.28), (0.40, 0.56)),
    }


def main():
    src_path = sys.argv[1]
    out_path = sys.argv[2]
    max_size = int(sys.argv[3])
    quality = int(sys.argv[4])
    hd_out_path = sys.argv[5] if len(sys.argv) > 5 else ""
    hd_max_size = int(sys.argv[6]) if len(sys.argv) > 6 else 0
    hd_quality = int(sys.argv[7]) if len(sys.argv) > 7 else quality
    sm_out_path = sys.argv[8] if len(sys.argv) > 8 else ""
    sm_max_size = int(sys.argv[9]) if len(sys.argv) > 9 else 0
    sm_quality = int(sys.argv[10]) if len(sys.argv) > 10 else 78

    with Image.open(src_path) as img:
        palette = compute_palette(img)
        has_alpha = False
        if "A" in img.getbands():
            alpha_extrema = img.getchannel("A").getextrema()
            has_alpha = alpha_extrema[0] < 255
        base = img.convert("RGBA" if has_alpha else "RGB")

        thumb = base.copy()
        thumb.thumbnail((max_size, max_size), Image.LANCZOS)
        thumb.save(out_path, format="WEBP", quality=quality, method=6)

        sm_created = False
        if sm_out_path and sm_max_size > 0 and sm_max_size < max_size:
            sm = base.copy()
            sm.thumbnail((sm_max_size, sm_max_size), Image.LANCZOS)
            sm.save(sm_out_path, format="WEBP", quality=sm_quality, method=6)
            sm_created = True

        hd_created = False
        if hd_out_path and hd_max_size > max_size and max(base.width, base.height) > max_size:
            hd = base.copy()
            hd.thumbnail((hd_max_size, hd_max_size), Image.LANCZOS)
            hd.save(hd_out_path, format="WEBP", quality=hd_quality, method=6)
            hd_created = True

    print(json.dumps({"coverPalette": palette, "smCreated": sm_created, "hdCreated": hd_created}))


if __name__ == "__main__":
    main()
`;

/**
 * Resize a raster episode cover image to <=512px mobile WebP (`cover-sm.webp`),
 * <=768px desktop WebP (`cover.webp`), and optional <=1024px HD lightbox WebP (`cover-hd.webp`),
 * while precomputing coverPalette.
 */
export function optimizeCoverImage(srcCoverPath, destDir, options = {}) {
  const {
    maxSize = 768,
    quality = 86,
    outputName = 'cover.webp',
    smMaxSize = 512,
    smQuality = 78,
    smOutputName = 'cover-sm.webp',
    hdMaxSize = 1024,
    hdQuality = 84,
    hdOutputName = 'cover-hd.webp',
    pythonPath = resolveTtsPython().python,
  } = options;

  if (!srcCoverPath || !fs.existsSync(srcCoverPath)) return null;
  const ext = path.extname(srcCoverPath).toLowerCase();
  if (!RASTER_EXTS.has(ext)) return null;

  const outWebpPath = path.join(destDir, outputName);
  const outSmWebpPath = smOutputName && smMaxSize > 0 && smMaxSize < maxSize ? path.join(destDir, smOutputName) : '';
  const outHdWebpPath = hdOutputName && hdMaxSize > maxSize ? path.join(destDir, hdOutputName) : '';

  const pyCandidates = Array.from(new Set(['python', pythonPath].filter(Boolean)));

  fs.mkdirSync(destDir, { recursive: true });
  for (const py of pyCandidates) {
    try {
      const stdout = execFileSync(
        py,
        [
          '-c',
          PYTHON_COVER_OPTIMIZE,
          srcCoverPath,
          outWebpPath,
          String(maxSize),
          String(quality),
          outHdWebpPath,
          String(hdMaxSize || 0),
          String(hdQuality),
          outSmWebpPath,
          String(smMaxSize || 0),
          String(smQuality),
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
      );
      const parsed = JSON.parse(stdout.trim());
      if (!fs.existsSync(outWebpPath) || fs.statSync(outWebpPath).size === 0) {
        continue;
      }
      const hasSm =
        Boolean(parsed.smCreated) &&
        Boolean(outSmWebpPath) &&
        fs.existsSync(outSmWebpPath) &&
        fs.statSync(outSmWebpPath).size > 0;
      if (!hasSm && outSmWebpPath) {
        fs.rmSync(outSmWebpPath, { force: true });
      }
      const hasHd =
        Boolean(parsed.hdCreated) &&
        Boolean(outHdWebpPath) &&
        fs.existsSync(outHdWebpPath) &&
        fs.statSync(outHdWebpPath).size > 0;
      if (!hasHd && outHdWebpPath) {
        fs.rmSync(outHdWebpPath, { force: true });
      }
      return {
        coverFile: outputName,
        coverSmFile: hasSm ? smOutputName : null,
        coverHdFile: hasHd ? hdOutputName : null,
        coverPalette: parsed.coverPalette,
      };
    } catch {
      // Try next Python candidate
    }
  }

  fs.rmSync(outWebpPath, { force: true });
  if (outSmWebpPath) fs.rmSync(outSmWebpPath, { force: true });
  if (outHdWebpPath) fs.rmSync(outHdWebpPath, { force: true });
  return null;
}
