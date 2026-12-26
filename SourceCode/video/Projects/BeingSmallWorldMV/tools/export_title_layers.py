"""
Reusable 2K Calligraphy Title Layer Extractor & Zero-Cost ($0) Recoloring Exporter
---------------------------------------------------------------------------------
Workflow (EP01《乐观那一步》P1 Proven Standard):
  1. Generate ONE 2K slender brush calligraphy line on pure #000000 backdrop via `gemini-nano-banana-3`
     (~$0.05; lock brush texture once, never pay repeatedly for layout or colorway experiments).
  2. Segment each character cleanly via horizontal ink valleys -> strip all commercial gold chroma
     into pure moon-white luminance alpha preserving authentic brush-bristle tooth.
  3. Sample pigment hues directly from the locked 16:9 MV master oil painting (avoiding vulgar gold
     and muddy grey) and export 2x-supersampled (1800x900 -> 900x450 in 1080p) zero-offset RGBA PNGs
     for directional brush-flow reveal in Remotion.

Usage:
  python SourceCode/video/Projects/BeingSmallWorldMV/tools/export_title_layers.py \
    --input .tmp/ep01-paint-genesis-full/title-art-api/title-B-horizontal-literary-xxx.jpg \
    --out-dir SourceCode/video/public/being-small-world-ep01/mv
"""
import argparse
import os
import cv2
import numpy as np

BW, BH = 1800, 900  # 2x supersampled sculpture box -> 900x450 in 1080p Remotion


def extract_pure_moonwhite_ink(raw_bgr: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Extracts lossless studio alpha from #000000 backdrop and strips yellow/gold chroma."""
    max_c = np.max(raw_bgr, axis=2)
    lum = cv2.cvtColor(np.clip(raw_bgr, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)

    alpha = np.clip((max_c - 10.0) / 232.0, 0.0, 1.0)
    alpha = np.where(max_c <= 10.0, 0.0, np.power(alpha, 0.85))

    safe_a = np.maximum(alpha, 0.06)
    ink_val = np.clip(lum / safe_a, 145.0, 255.0)
    ink_norm = np.clip((ink_val - 145.0) / 110.0, 0.0, 1.0)

    c_hi = np.array([242.0, 244.0, 246.0], dtype=np.float32)
    c_lo = np.array([208.0, 206.0, 202.0], dtype=np.float32)
    ink_bgr = c_lo[None, None, :] * (1.0 - ink_norm[:, :, None]) + c_hi[None, None, :] * ink_norm[:, :, None]
    return ink_bgr, alpha


def segment_horizontal_chars(raw_bgr: np.ndarray, names: list[str], merge_gap_px: int = 24):
    """Locates horizontal ink valleys separating each character with zero clipping."""
    H0, W0 = raw_bgr.shape[:2]
    col_ink = np.max(np.max(raw_bgr, axis=2), axis=0)
    has_ink = col_ink > 18.0

    spans = []
    in_seg, x0 = False, 0
    for x in range(W0):
        if has_ink[x] and not in_seg:
            in_seg, x0 = True, x
        elif not has_ink[x] and in_seg:
            in_seg = False
            if x - x0 > 12:
                spans.append((x0, x))
    if in_seg:
        spans.append((x0, W0))

    merged = []
    for s0, s1 in spans:
        if merged and (s0 - merged[-1][1]) < merge_gap_px:
            merged[-1] = (merged[-1][0], s1)
        else:
            merged.append((s0, s1))

    if len(merged) != len(names):
        raise RuntimeError(f"Expected {len(names)} characters, found {len(merged)}: {merged}")

    ink_bgr, alpha = extract_pure_moonwhite_ink(raw_bgr)
    chars = {}
    for name, (sx0, sx1) in zip(names, merged):
        pad = 16
        cx0, cx1 = max(0, sx0 - pad), min(W0, sx1 + pad)
        ys = np.where(np.max(alpha[:, cx0:cx1], axis=1) > 0.02)[0]
        cy0, cy1 = max(0, int(ys[0]) - pad), min(H0, int(ys[-1]) + pad)
        chars[name] = (ink_bgr[cy0:cy1, cx0:cx1].copy(), alpha[cy0:cy1, cx0:cx1].copy())
    return chars


def tint_char_alpha(char_tuple, c_lo_bgr, c_hi_bgr):
    """Re-tints an extracted character using its native brush-bristle luminance while keeping exact alpha."""
    c_bgr, c_a = char_tuple
    lum = cv2.cvtColor(np.clip(c_bgr, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    t = np.clip((lum - 202.0) / 42.0, 0.0, 1.0)
    lo = np.array(c_lo_bgr, dtype=np.float32)[None, None, :]
    hi = np.array(c_hi_bgr, dtype=np.float32)[None, None, :]
    return np.clip(lo * (1.0 - t[:, :, None]) + hi * t[:, :, None], 0, 255), c_a


def render_single_layer_2x(char_tuple, cx_1x, cy_1x, sx_1x, sy_1x, angle_deg, op):
    """Places one tinted character at 2x supersampled coordinates into a transparent (BH, BW, 4) BGRA canvas."""
    c_bgr, c_a = char_tuple
    nw = max(4, int(round(c_bgr.shape[1] * sx_1x * 2.0)))
    nh = max(4, int(round(c_bgr.shape[0] * sy_1x * 2.0)))
    interp = cv2.INTER_AREA if (sx_1x * 2.0) < 1.0 else cv2.INTER_CUBIC
    rb = cv2.resize(c_bgr, (nw, nh), interpolation=interp)
    ra = np.clip(cv2.resize(c_a, (nw, nh), interpolation=interp) * op, 0.0, 1.0)

    if abs(angle_deg) > 0.05:
        pad = int(max(nw, nh) * 0.25)
        rb = cv2.copyMakeBorder(rb, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0))
        ra = cv2.copyMakeBorder(ra, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0.0)
        h2, w2 = ra.shape
        M = cv2.getRotationMatrix2D((w2 * 0.5, h2 * 0.5), angle_deg, 1.0)
        rb = cv2.warpAffine(rb, M, (w2, h2), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0))
        ra = cv2.warpAffine(ra, M, (w2, h2), flags=cv2.INTER_LINEAR, borderValue=0.0)
        nw, nh = w2, h2

    cx, cy = cx_1x * 2.0, cy_1x * 2.0
    x0, y0 = int(round(cx - nw * 0.5)), int(round(cy - nh * 0.5))
    dx0, dy0 = max(0, x0), max(0, y0)
    dx1, dy1 = min(BW, x0 + nw), min(BH, y0 + nh)
    sx0, sy0 = dx0 - x0, dy0 - y0
    sx1, sy1 = sx0 + (dx1 - dx0), sy0 + (dy1 - dy0)

    out = np.zeros((BH, BW, 4), dtype=np.float32)
    out[dy0:dy1, dx0:dx1, :3] = np.clip(rb[sy0:sy1, sx0:sx1], 0.0, 255.0)
    out[dy0:dy1, dx0:dx1, 3] = np.clip(ra[sy0:sy1, sx0:sx1] * 255.0, 0.0, 255.0)
    return out.astype(np.uint8)


def main():
    parser = argparse.ArgumentParser(description="Export 2x-supersampled tinted calligraphy title layers")
    parser.add_argument("--input", required=True, help="2K pure-black-backdrop calligraphy master image")
    parser.add_argument("--out-dir", required=True, help="Target public/ directory for title-b2c1-*.png")
    args = parser.parse_args()

    raw = cv2.imread(args.input, cv2.IMREAD_COLOR)
    if raw is None:
        raise FileNotFoundError(args.input)
    chars = segment_horizontal_chars(raw.astype(np.float32), ["le", "guan", "na", "yi", "bu"])

    # EP01 B2 Cloud-Steps P1 Palette (BGR): Seafoam Mist -> Moon Porcelain -> Soft Peach -> Dawn Peach-Rose
    pal_le_guan = ((208, 194, 146), (234, 224, 186))
    pal_na      = ((226, 232, 238), (244, 248, 250))
    pal_yi      = ((210, 222, 242), (234, 242, 252))
    pal_bu      = ((188, 202, 238), (218, 228, 250))

    specs = [
        ("le",   tint_char_alpha(chars["le"],   *pal_le_guan), 150, 141, 0.38, 0.42, -1.2, 0.91),
        ("guan", tint_char_alpha(chars["guan"], *pal_le_guan), 154, 315, 0.40, 0.44,  0.8, 0.93),
        ("na",   tint_char_alpha(chars["na"],   *pal_na),      346, 253, 0.49, 0.55, -1.8, 0.98),
        ("yi",   tint_char_alpha(chars["yi"],   *pal_yi),      528, 235, 0.58, 0.42,  2.2, 0.96),
        ("bu",   tint_char_alpha(chars["bu"],   *pal_bu),      714, 229, 0.60, 0.66,  1.0, 1.00),
    ]

    os.makedirs(args.out_dir, exist_ok=True)
    for name, tinted, cx, cy, sx, sy, ang, op in specs:
        bgra = render_single_layer_2x(tinted, cx, cy, sx, sy, ang, op)
        out_path = os.path.join(args.out_dir, f"title-b2c1-{name}.png")
        cv2.imwrite(out_path, bgra)
        ys, xs = np.where(bgra[:, :, 3] > 12)
        print(
            f"[title] {name:4s} -> {out_path} | 1x bbox "
            f"x=[{xs.min()/2:.1f}..{xs.max()/2:.1f}] ({xs.min()/BW*100:.1f}%..{xs.max()/BW*100:.1f}%), "
            f"y=[{ys.min()/2:.1f}..{ys.max()/2:.1f}] ({ys.min()/BH*100:.1f}%..{ys.max()/BH*100:.1f}%)"
        )


if __name__ == "__main__":
    main()
