import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveEditorialFontSource } from './font-optimize.mjs';
import { CONFIG_DIR, WEB_DIR, WEB_PUBLIC_DIR, readJson, resolveTtsPython } from './paths.mjs';

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

const PYTHON_OG_RENDER = `
import json
import math
import os
import sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

W, H = 1200, 630
NO_BREAK_OPEN = set("「『（《【“‘(")
NO_BREAK_CLOSE = set("，。、？！：；」』）》】”’）.,!?;:…—")


def load_font(font_paths, size, weight=None):
    for fp in font_paths:
        if not fp or not os.path.exists(fp):
            continue
        try:
            f = ImageFont.truetype(fp, size)
            if weight is not None and hasattr(f, "set_variation_by_axes"):
                try:
                    f.set_variation_by_axes([weight])
                except Exception:
                    pass
            return f
        except Exception:
            continue
    return ImageFont.load_default()


def text_width(draw, text, font):
    if not text:
        return 0
    box = draw.textbbox((0, 0), text, font=font)
    return box[2] - box[0]


def wrap_lines(draw, text, font, max_width, max_lines):
    clean = " ".join(str(text or "").strip().split())
    if not clean:
        return []
    # Prefer balanced natural breaks at Chinese comma / colon when title fits in 2 lines
    if max_lines >= 2 and text_width(draw, clean, font) > max_width:
        for sep in ("，", "：", "——", "--"):
            if sep in clean:
                idx = clean.find(sep)
                if idx > 0:
                    first = clean[: idx + len(sep)].strip()
                    rest = clean[idx + len(sep) :].strip()
                    if (
                        rest
                        and text_width(draw, first, font) <= max_width
                        and text_width(draw, rest, font) <= max_width
                        and len(first) >= 4
                        and len(rest) >= 4
                    ):
                        return [first, rest]
    lines = []
    cur = ""
    chars = list(clean)
    idx = 0
    while idx < len(chars):
        ch = chars[idx]
        nxt = cur + ch
        if text_width(draw, nxt, font) > max_width and cur:
            if ch in NO_BREAK_CLOSE and len(cur) > 1:
                lines.append(nxt)
                cur = ""
                idx += 1
            elif cur[-1] in NO_BREAK_OPEN and len(cur) > 1:
                moved = cur[-1]
                lines.append(cur[:-1])
                cur = moved + ch
                idx += 1
            else:
                lines.append(cur)
                cur = ch
                idx += 1
            if len(lines) >= max_lines:
                break
        else:
            cur = nxt
            idx += 1

    if len(lines) < max_lines and cur:
        lines.append(cur)
    elif len(lines) == max_lines and (cur or idx < len(chars)):
        last = lines[-1].rstrip("，。、；： ")
        while len(last) > 1 and text_width(draw, last + "…", font) > max_width:
            last = last[:-1]
        lines[-1] = last + "…"
    # Prevent awkward 1-2 character orphan tail on second line by balancing split
    if len(lines) == 2 and len(lines[1]) <= 2 and len(lines[0]) >= 8:
        merged = lines[0] + lines[1]
        split_at = len(merged) - 4
        if split_at >= 5:
            a, b = merged[:split_at], merged[split_at:]
            if text_width(draw, a, font) <= max_width and text_width(draw, b, font) <= max_width:
                lines = [a, b]
    return lines


def make_radial_glow(width, height, cx, cy, radius, color, peak_alpha):
    layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    # Draw on downscaled grid for smooth, fast radial gradient
    sw, sh = max(1, width // 4), max(1, height // 4)
    scx, scy, sr = cx / 4.0, cy / 4.0, max(1.0, radius / 4.0)
    small = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    px = small.load()
    r, g, b = int(color[0]), int(color[1]), int(color[2])
    for y in range(sh):
        dy = (y - scy) / sr
        dy2 = dy * dy
        for x in range(sw):
            dx = (x - scx) / sr
            d2 = dx * dx + dy2
            if d2 < 1.0:
                falloff = (1.0 - math.sqrt(d2)) ** 2.2
                a = int(round(peak_alpha * falloff))
                if a > 0:
                    px[x, y] = (r, g, b, a)
    layer = small.resize((width, height), Image.BICUBIC)
    return layer


def make_vignette(width, height, strength=135):
    sw, sh = width // 4, height // 4
    small = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    px = small.load()
    cx, cy = sw * 0.5, sh * 0.5
    for y in range(sh):
        ny = (y - cy) / (sh * 0.56)
        for x in range(sw):
            nx = (x - cx) / (sw * 0.62)
            d = math.sqrt(nx * nx + ny * ny)
            if d > 0.55:
                t = min(1.0, (d - 0.55) / 0.72)
                a = int(round(strength * (t ** 1.8)))
                px[x, y] = (7, 6, 9, a)
    return small.resize((width, height), Image.BICUBIC)


def draw_tracked_text(draw, xy, text, font, fill, tracking=0):
    x, y = xy
    if tracking == 0:
        draw.text((x, y), text, font=font, fill=fill)
        return x + text_width(draw, text, font)
    cur_x = x
    for ch in text:
        draw.text((cur_x, y), ch, font=font, fill=fill)
        cur_x += text_width(draw, ch, font) + tracking
    return cur_x


def atomic_save(img, out_path, fmt, **kwargs):
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    tmp_path = f"{out_path}.tmp.{os.getpid()}"
    try:
        img.save(tmp_path, format=fmt, **kwargs)
        os.replace(tmp_path, out_path)
    finally:
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass


def render_episode_og(spec):
    out_path = spec["outPath"]
    cover_path = spec.get("coverPath", "")
    palette = spec.get("palette") or {}
    primary = palette.get("primary") or [166, 138, 102]
    secondary = palette.get("secondary") or [108, 128, 152]

    cn_fonts = spec.get("cnFonts") or []
    latin_fonts = spec.get("latinFonts") or cn_fonts
    mono_fonts = spec.get("monoFonts") or latin_fonts

    canvas = Image.new("RGBA", (W, H), (11, 10, 13, 255))

    cover_img = None
    if cover_path and os.path.exists(cover_path):
        try:
            with Image.open(cover_path) as raw:
                cover_img = raw.convert("RGB")
        except Exception:
            cover_img = None

    # 1. Atmospheric darkroom backdrop subtly tinted by blurred cover art
    if cover_img is not None:
        bg = cover_img.resize((W, H), Image.LANCZOS)
        bg = bg.filter(ImageFilter.GaussianBlur(radius=46))
        bg = ImageEnhance.Brightness(bg).enhance(0.24)
        bg = ImageEnhance.Color(bg).enhance(0.95)
        canvas.alpha_composite(bg.convert("RGBA"))

    # Ambient studio light pools
    canvas.alpha_composite(make_radial_glow(W, H, 290, 315, 470, primary, 58))
    canvas.alpha_composite(make_radial_glow(W, H, 1040, 120, 420, [212, 175, 106], 34))
    canvas.alpha_composite(make_radial_glow(W, H, 960, 560, 420, secondary, 38))
    canvas.alpha_composite(make_vignette(W, H, strength=148))

    # Draw translucent architectural lines & typography on a dedicated RGBA overlay so alpha blends properly
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay, "RGBA")

    # Subtle architectural darkroom hairline frame (true 9% ivory translucency)
    odraw.rectangle([28, 28, W - 29, H - 29], outline=(245, 242, 235, 24), width=1)

    # 2. Left square uncropped painting frame (464 x 464)
    art_size = 464
    art_x = 68
    art_y = (H - art_size) // 2  # 83

    # Soft diffused frame shadow
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow, "RGBA")
    sdraw.rectangle(
        [art_x - 4, art_y + 10, art_x + art_size + 4, art_y + art_size + 18],
        fill=(0, 0, 0, 155),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=22))
    canvas.alpha_composite(shadow)

    if cover_img is not None:
        # Preserve full square painting without cropping edges; fit to square
        cw, ch = cover_img.size
        if cw == ch:
            art = cover_img.resize((art_size, art_size), Image.LANCZOS)
        else:
            side = min(cw, ch)
            left = (cw - side) // 2
            top = (ch - side) // 2
            art = cover_img.crop((left, top, left + side, top + side)).resize(
                (art_size, art_size), Image.LANCZOS
            )
        canvas.paste(art, (art_x, art_y))
    else:
        odraw.rectangle(
            [art_x, art_y, art_x + art_size, art_y + art_size],
            fill=(24, 22, 28, 255),
        )

    # Crisp 1px ivory inner rim & Leica corner viewfinders
    odraw.rectangle(
        [art_x, art_y, art_x + art_size - 1, art_y + art_size - 1],
        outline=(245, 242, 235, 58),
        width=1,
    )
    c_off = 12
    c_len = 14
    gold_corner = (212, 175, 106, 175)
    # Top-left
    odraw.line([(art_x - c_off, art_y - c_off), (art_x - c_off + c_len, art_y - c_off)], fill=gold_corner, width=2)
    odraw.line([(art_x - c_off, art_y - c_off), (art_x - c_off, art_y - c_off + c_len)], fill=gold_corner, width=2)
    # Top-right
    odraw.line([(art_x + art_size + c_off - c_len, art_y - c_off), (art_x + art_size + c_off, art_y - c_off)], fill=gold_corner, width=2)
    odraw.line([(art_x + art_size + c_off, art_y - c_off), (art_x + art_size + c_off, art_y - c_off + c_len)], fill=gold_corner, width=2)
    # Bottom-left
    odraw.line([(art_x - c_off, art_y + art_size + c_off), (art_x - c_off + c_len, art_y + art_size + c_off)], fill=gold_corner, width=2)
    odraw.line([(art_x - c_off, art_y + art_size + c_off - c_len), (art_x - c_off, art_y + art_size + c_off)], fill=gold_corner, width=2)
    # Bottom-right
    odraw.line([(art_x + art_size + c_off - c_len, art_y + art_size + c_off), (art_x + art_size + c_off, art_y + art_size + c_off)], fill=gold_corner, width=2)
    odraw.line([(art_x + art_size + c_off, art_y + art_size + c_off - c_len), (art_x + art_size + c_off, art_y + art_size + c_off)], fill=gold_corner, width=2)

    # 3. Right editorial plaque column
    col_x = 588
    col_w = W - col_x - 68  # 544

    ep_num = int(spec.get("episodeNumber") or 1)
    en_title = str(spec.get("enTitle") or "BEING'S SMALL WORLD").strip().upper()
    site_title = str(spec.get("siteTitle") or "Being 的世界").strip()
    domain = str(spec.get("domain") or "podcast.being.net.ai").strip()
    title = str(spec.get("title") or "").strip()
    song_title = str(spec.get("songTitle") or "").strip()
    signature_line = str(spec.get("signatureLine") or "").strip()
    summary = str(spec.get("summary") or "").strip()
    date_label = str(spec.get("dateLabel") or "").strip()

    eyebrow_font = load_font(mono_fonts, 15, weight=500)
    title_size = 42 if len(title) <= 18 else (38 if len(title) <= 26 else 34)
    title_font = load_font(cn_fonts, title_size, weight=520)
    quote_font = load_font(cn_fonts, 22, weight=400)
    meta_font = load_font(cn_fonts, 17, weight=400)
    footer_cn_font = load_font(cn_fonts, 18, weight=450)
    footer_mono_font = load_font(mono_fonts, 15, weight=450)

    # Eyebrow: NO. 09 · BEING'S SMALL WORLD
    eyebrow = f"NO. {ep_num:02d}  ·  {en_title}"
    end_x = draw_tracked_text(odraw, (col_x, 94), eyebrow, eyebrow_font, (212, 175, 106, 224), tracking=2)
    if end_x + 24 < W - 68:
        odraw.line([(end_x + 18, 104), (W - 68, 104)], fill=(212, 175, 106, 72), width=1)

    # Episode Title (up to 3 crisp lines, vertically balanced within the plaque)
    title_lines = wrap_lines(odraw, title, title_font, col_w, 3)
    y = 158 if len(title_lines) <= 2 else 142
    line_gap = int(title_size * 1.44)
    for line in title_lines:
        odraw.text((col_x, y), line, font=title_font, fill=(246, 241, 230, 250))
        y += line_gap

    # Short champagne gold accent brush bar
    y += 18
    odraw.rectangle([col_x, y, col_x + 44, y + 2], fill=(212, 175, 106, 178))
    y += 28

    # Excerpt: prefer signature lyric + song tag when available, else summary
    if signature_line:
        quote_lines = wrap_lines(odraw, f"「{signature_line}」", quote_font, col_w, 2)
        for qline in quote_lines:
            odraw.text((col_x, y), qline, font=quote_font, fill=(232, 225, 212, 212))
            y += 36
        if song_title:
            y += 8
            odraw.text(
                (col_x, y),
                f"原声朗读  ·  同情绪原创《{song_title}》",
                font=meta_font,
                fill=(212, 175, 106, 186),
            )
            y += 30
    elif summary:
        sum_lines = wrap_lines(odraw, summary, quote_font, col_w, 3)
        for sline in sum_lines:
            odraw.text((col_x, y), sline, font=quote_font, fill=(232, 225, 212, 202))
            y += 34

    # Footer separator & colophon aligned with bottom of painting (y = 547)
    foot_line_y = art_y + art_size - 48
    odraw.line([(col_x, foot_line_y), (W - 68, foot_line_y)], fill=(245, 242, 235, 36), width=1)

    foot_y = foot_line_y + 18
    odraw.text((col_x, foot_y), site_title, font=footer_cn_font, fill=(245, 242, 235, 216))
    st_w = text_width(odraw, site_title, footer_cn_font)
    odraw.text((col_x + st_w + 14, foot_y + 3), f"·  {domain}", font=footer_mono_font, fill=(245, 242, 235, 134))

    if date_label:
        dw = text_width(odraw, date_label, footer_mono_font)
        odraw.text((W - 68 - dw, foot_y + 3), date_label, font=footer_mono_font, fill=(212, 175, 106, 172))

    canvas.alpha_composite(overlay)
    rgb = canvas.convert("RGB")
    atomic_save(rgb, out_path, "JPEG", quality=88, optimize=True, progressive=True)


def draw_cat_emblem(scale=2):
    # High-res antialiased cat-head + tilted orbital ring emblem matching favicon.svg
    size = 180 * scale
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")
    cx, cy = size * 0.5, size * 0.52

    # Tilted champagne gold orbital ellipse behind cat head
    orbit_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(orbit_layer, "RGBA")
    rx, ry = 66 * scale, 21 * scale
    odraw.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], outline=(212, 175, 106, 220), width=int(4.2 * scale))
    orbit_layer = orbit_layer.rotate(18, center=(cx, cy), resample=Image.BICUBIC)

    # Mask center behind cat head so ring passes cleanly behind ears/head
    head_r = 32 * scale
    mask_draw = ImageDraw.Draw(orbit_layer, "RGBA")
    mask_draw.ellipse([cx - head_r * 1.12, cy - head_r * 1.12, cx + head_r * 1.12, cy + head_r * 1.12], fill=(0, 0, 0, 0))
    img.alpha_composite(orbit_layer)

    # Cat head silhouette outline (ivory-white + subtle dark fill)
    draw = ImageDraw.Draw(img, "RGBA")
    pts = []
    # Build smooth cat head contour (round bottom + two pointed ears at top)
    start_deg = -40
    end_deg = 220
    steps = 90
    for i in range(steps + 1):
        deg = start_deg + (end_deg - start_deg) * (i / steps)
        rad = math.radians(deg)
        pts.append((cx + head_r * math.cos(rad), cy + head_r * math.sin(rad)))
    # Left ear peak -> top crown -> right ear peak
    pts.append((cx - head_r * 0.86, cy - head_r * 1.24))
    pts.append((cx - head_r * 0.34, cy - head_r * 0.94))
    for i in range(1, 12):
        deg = -110 + 40 * (i / 12.0)
        rad = math.radians(deg)
        pts.append((cx + head_r * math.cos(rad), cy + head_r * math.sin(rad)))
    pts.append((cx + head_r * 0.34, cy - head_r * 0.94))
    pts.append((cx + head_r * 0.86, cy - head_r * 1.24))
    pts.append(pts[0])

    draw.polygon(pts, fill=(13, 12, 16, 255))
    draw.line(pts, fill=(246, 241, 230, 240), width=int(4.5 * scale), joint="curve")

    # Two delicate four-point champagne gold stars
    for sx, sy, sr in [(cx - 58 * scale, cy - 34 * scale, 6.5 * scale), (cx + 62 * scale, cy - 28 * scale, 4.8 * scale)]:
        star = [
            (sx, sy - sr), (sx + sr * 0.28, sy - sr * 0.28),
            (sx + sr, sy), (sx + sr * 0.28, sy + sr * 0.28),
            (sx, sy + sr), (sx - sr * 0.28, sy + sr * 0.28),
            (sx - sr, sy), (sx - sr * 0.28, sy - sr * 0.28),
        ]
        draw.polygon(star, fill=(212, 175, 106, 235))

    return img.resize((180, 180), Image.LANCZOS)


def render_site_og(spec):
    out_path = spec["outPath"]
    site_title = str(spec.get("siteTitle") or "Being 的世界").strip()
    en_title = str(spec.get("enTitle") or "BEING'S SMALL WORLD").strip().upper()
    tagline = str(spec.get("tagline") or "文字 · Being 原声朗读 · 印象派油画 · 同情绪原创歌曲").strip()
    domain = str(spec.get("domain") or "podcast.being.net.ai").strip()
    cn_fonts = spec.get("cnFonts") or []
    mono_fonts = spec.get("monoFonts") or cn_fonts

    canvas = Image.new("RGBA", (W, H), (11, 10, 12, 255))
    # Subtle slanted skylight & warm pigment atmospheric glows
    canvas.alpha_composite(make_radial_glow(W, H, 260, 140, 560, [168, 138, 96], 42))
    canvas.alpha_composite(make_radial_glow(W, H, 940, 480, 520, [96, 118, 150], 46))
    canvas.alpha_composite(make_radial_glow(W, H, 600, 290, 420, [212, 175, 106], 24))
    canvas.alpha_composite(make_vignette(W, H, strength=138))

    # Dedicated translucent RGBA overlay so astrolabe rings and hairline border blend softly
    bg_overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    bdraw = ImageDraw.Draw(bg_overlay, "RGBA")
    cx, cy = 960, 305
    for rad, alpha in [(155, 24), (248, 16), (356, 10)]:
        bdraw.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], outline=(245, 242, 235, alpha), width=1)
    bdraw.rectangle([30, 30, W - 31, H - 31], outline=(245, 242, 235, 24), width=1)
    gold = (212, 175, 106, 155)
    for (x0, y0, dx, dy) in [(30, 30, 16, 16), (W - 31, 30, -16, 16), (30, H - 31, 16, -16), (W - 31, H - 31, -16, -16)]:
        bdraw.line([(x0, y0), (x0 + dx, y0)], fill=gold, width=2)
        bdraw.line([(x0, y0), (x0, y0 + dy)], fill=gold, width=2)
    canvas.alpha_composite(bg_overlay)

    # Center cat emblem
    emblem = draw_cat_emblem(scale=2)
    canvas.alpha_composite(emblem, ((W - emblem.width) // 2, 68))

    text_overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    tdraw = ImageDraw.Draw(text_overlay, "RGBA")

    en_font = load_font(mono_fonts, 16, weight=500)
    title_font = load_font(cn_fonts, 68, weight=500)
    sub_font = load_font(cn_fonts, 24, weight=380)
    domain_font = load_font(mono_fonts, 18, weight=450)

    # English subtitle tracked centered
    en_total_w = sum(text_width(tdraw, ch, en_font) + 4 for ch in en_title) - 4
    draw_tracked_text(tdraw, ((W - en_total_w) // 2, 248), en_title, en_font, (212, 175, 106, 218), tracking=4)

    # Main Chinese title centered
    tw = text_width(tdraw, site_title, title_font)
    tdraw.text(((W - tw) // 2, 288), site_title, font=title_font, fill=(246, 241, 230, 250))

    # Gold hairline rule with comfortable breathing room beneath 'g' descender
    tdraw.rectangle([(W - 64) // 2, 404, (W + 64) // 2, 406], fill=(212, 175, 106, 168))

    # Tagline centered
    sw = text_width(tdraw, tagline, sub_font)
    tdraw.text(((W - sw) // 2, 430), tagline, font=sub_font, fill=(230, 223, 210, 200))

    # Bottom domain centered
    dw = text_width(tdraw, domain, domain_font)
    tdraw.text(((W - dw) // 2, 520), domain, font=domain_font, fill=(245, 242, 235, 138))

    canvas.alpha_composite(text_overlay)
    rgb = canvas.convert("RGB")
    atomic_save(rgb, out_path, "PNG", optimize=True)


def main():
    spec = json.loads(sys.argv[1])
    mode = spec.get("mode", "episode")
    if mode == "site":
        render_site_og(spec)
    else:
        render_episode_og(spec)
    size = os.path.getsize(spec["outPath"])
    print(json.dumps({"ok": True, "bytes": size, "width": W, "height": H}))


if __name__ == "__main__":
    main()
`;

function resolveOgFontCandidates() {
  const editorial = resolveEditorialFontSource();
  const cnFonts = [
    editorial,
    'C:/Windows/Fonts/msyh.ttc',
    'C:/Windows/Fonts/simsun.ttc',
    '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc',
    '/usr/share/fonts/truetype/noto/NotoSerifSC-Regular.ttf',
  ].filter((p) => Boolean(p && fs.existsSync(p)));

  const monoFonts = [
    'C:/Windows/Fonts/consola.ttf',
    'C:/Windows/Fonts/segoeui.ttf',
    'C:/Windows/Fonts/georgia.ttf',
    ...cnFonts,
  ].filter((p) => Boolean(p && fs.existsSync(p)));

  return { cnFonts, monoFonts };
}

function formatOgDateLabel(episode) {
  const raw = String(episode?.createdAt || episode?.publishedAt || '').trim();
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : '';
}

function runOgPython(spec, pythonPath = resolveTtsPython().python) {
  const pyCandidates = Array.from(new Set(['python', pythonPath].filter(Boolean)));
  const payload = JSON.stringify(spec);
  let lastError = null;
  for (const py of pyCandidates) {
    try {
      const stdout = execFileSync(py, ['-c', PYTHON_OG_RENDER, payload], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const parsed = JSON.parse(stdout.trim());
      if (parsed?.ok && fs.existsSync(spec.outPath) && fs.statSync(spec.outPath).size > 0) {
        return parsed;
      }
    } catch (err) {
      lastError = err;
    }
  }
  if (lastError) {
    return null;
  }
  return null;
}

/**
 * Generate a 1200x630 darkroom oil-painting OG share card (`og.jpg`) for an episode.
 * Returns `{ fileName, bytes, width, height }` or null if Pillow is unavailable.
 */
export function generateEpisodeOgImage({
  episode,
  site,
  coverPath,
  coverPalette,
  signatureLine = '',
  songTitle = '',
  outPath,
  pythonPath = resolveTtsPython().python,
}) {
  if (!episode || !outPath) return null;
  const { cnFonts, monoFonts } = resolveOgFontCandidates();
  const domain = String(site?.cfDomain || site?.siteUrl || 'podcast.being.net.ai')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');

  const spec = {
    mode: 'episode',
    outPath,
    coverPath: coverPath && fs.existsSync(coverPath) ? coverPath : '',
    palette: coverPalette || episode.coverPalette || null,
    episodeNumber: episode.episodeNumber || 1,
    title: episode.title || '',
    summary: episode.summary || '',
    signatureLine: signatureLine || episode.themeSong?.signatureLine || '',
    songTitle: songTitle || episode.themeSong?.title || '',
    dateLabel: formatOgDateLabel(episode),
    siteTitle: site?.title || 'Being 的世界',
    enTitle: site?.enTitle || "BEING'S SMALL WORLD",
    domain,
    cnFonts,
    monoFonts,
  };

  const res = runOgPython(spec, pythonPath);
  if (!res) return null;
  return {
    fileName: path.basename(outPath),
    bytes: res.bytes,
    width: OG_WIDTH,
    height: OG_HEIGHT,
  };
}

function extractStrokePathsFromTs(tsText, constName) {
  const re = new RegExp(`export\\s+const\\s+${constName}[^=]*=\\s*\\[([\\s\\S]*?)\\];`);
  const match = tsText.match(re);
  if (!match) return [];
  const block = match[1];
  const strokes = [];
  const itemRe = /\{\s*d:\s*'([^']+)'(?:\s*,\s*weightScale:\s*([0-9.]+))?\s*,?\s*\}/g;
  let m;
  while ((m = itemRe.exec(block)) !== null) {
    strokes.push({
      d: m[1],
      weightScale: m[2] ? Number(m[2]) : undefined,
    });
  }
  return strokes;
}

function fileToDataUri(filePath, mime) {
  if (!filePath || !fs.existsSync(filePath)) return '';
  const b64 = fs.readFileSync(filePath).toString('base64');
  return `data:${mime};base64,${b64}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildSiteOgHtml({ site, publicDir }) {
  const strokesTsPath = path.join(WEB_DIR, 'src', 'lib', 'artistSignaturePaths.ts');
  const strokesTs = fs.existsSync(strokesTsPath) ? fs.readFileSync(strokesTsPath, 'utf8') : '';
  const enStrokes = extractStrokePathsFromTs(strokesTs, 'BEING_SIGNATURE_STROKES');
  const zhStrokes = extractStrokePathsFromTs(strokesTs, 'WORLD_ZH_STROKES');

  const brandLogoPath = path.join(WEB_DIR, 'src', 'assets', 'brand', 'tiasaile-logo-icon.svg');
  const brandLogoUri = fileToDataUri(brandLogoPath, 'image/svg+xml');

  const configFontsDir = path.join(CONFIG_DIR, 'fonts');
  const publicFontsDir = path.join(publicDir, 'fonts');
  const fontManifestPath = path.join(publicFontsDir, 'manifest.json');
  const latin500Path = path.join(configFontsDir, 'cormorant-garamond-latin-500-normal.woff2');
  const latin600Path = path.join(configFontsDir, 'cormorant-garamond-latin-600-normal.woff2');

  // Inline WOFF2 fonts as data URIs so headless Chrome always loads the exact site fonts under setContent()
  const fontFaces = [];
  if (fs.existsSync(latin500Path)) {
    const uri = fileToDataUri(latin500Path, 'font/woff2');
    fontFaces.push(
      `@font-face{font-family:"Being Editorial Latin";font-weight:400 500;font-style:normal;unicode-range:U+0020-007E,U+00C0-00FF;size-adjust:114%;ascent-override:90%;descent-override:22%;src:url("${uri}") format("woff2");}`
    );
  }
  if (fs.existsSync(latin600Path)) {
    const uri = fileToDataUri(latin600Path, 'font/woff2');
    fontFaces.push(
      `@font-face{font-family:"Being Editorial Latin";font-weight:600;font-style:normal;unicode-range:U+0020-007E,U+00C0-00FF;size-adjust:114%;ascent-override:90%;descent-override:22%;src:url("${uri}") format("woff2");}`
    );
  }
  if (fs.existsSync(fontManifestPath)) {
    try {
      const fm = readJson(fontManifestPath);
      const cnItems = [fm?.editorial, ...(Array.isArray(fm?.editorialChunks) ? fm.editorialChunks : [])].filter(
        (item) => item?.url
      );
      for (const item of cnItems) {
        const woffPath = path.join(publicDir, String(item.url).replace(/^\/+/, ''));
        if (!fs.existsSync(woffPath)) continue;
        const uri = fileToDataUri(woffPath, 'font/woff2');
        const range = item.unicodeRange ? `unicode-range:${item.unicodeRange};` : '';
        fontFaces.push(
          `@font-face{font-family:"Being Editorial CN";font-weight:200 900;font-style:normal;${range}src:url("${uri}") format("woff2");}`
        );
      }
    } catch {
      // Fall through to master TTF
    }
  }
  if (!fontFaces.some((f) => f.includes('Being Editorial CN'))) {
    const cnFontSource = resolveEditorialFontSource(configFontsDir);
    if (cnFontSource && fs.existsSync(cnFontSource)) {
      const ext = path.extname(cnFontSource).toLowerCase();
      const fmt = ext === '.woff2' ? 'woff2' : ext === '.otf' ? 'opentype' : 'truetype';
      const mime = ext === '.woff2' ? 'font/woff2' : ext === '.otf' ? 'font/otf' : 'font/ttf';
      const uri = fileToDataUri(cnFontSource, mime);
      fontFaces.push(
        `@font-face{font-family:"Being Editorial CN";font-weight:200 900;font-style:normal;src:url("${uri}") format("${fmt}");}`
      );
    }
  }

  const primary = [178, 138, 92];
  const secondary = [98, 126, 158];
  const rgba = (rgb, a) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;

  const enTitle = escapeHtml((site?.enTitle || "BEING'S SMALL WORLD").toUpperCase());
  const imprint = escapeHtml(site?.imprint || 'Being 声场出品');
  const domain = escapeHtml(
    String(site?.cfDomain || site?.siteUrl || 'podcast.being.net.ai')
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '')
  );

  const enGlowPaths = enStrokes
    .map(
      (st) =>
        `<path d="${st.d}" stroke-width="${(3.25 * 1.42 * (st.weightScale ?? 1)).toFixed(2)}" />`
    )
    .join('');
  const zhGlowPaths = zhStrokes
    .map(
      (st) =>
        `<path d="${st.d}" stroke-width="${(3.25 * 1.38 * (st.weightScale ?? 0.76)).toFixed(2)}" />`
    )
    .join('');
  const enMainPaths = enStrokes
    .map(
      (st) =>
        `<path d="${st.d}" stroke="url(#wm-en)" stroke-width="${(3.25 * (st.weightScale ?? 1)).toFixed(2)}" />`
    )
    .join('');
  const zhMainPaths = zhStrokes
    .map(
      (st) =>
        `<path d="${st.d}" stroke="url(#wm-zh)" stroke-width="${(3.25 * (st.weightScale ?? 0.76)).toFixed(2)}" />`
    )
    .join('');
  const colophonPaths = enStrokes
    .map(
      (st) =>
        `<path d="${st.d}" stroke="#DFC186" stroke-width="${(3.4 * (st.weightScale ?? 1)).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" />`
    )
    .join('');

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<style>
  ${fontFaces.join('\n  ')}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #100F13;
    color: #F2EDE2;
    font-family: "Being Editorial Latin", "Being Editorial CN", "Noto Serif SC", Georgia, serif;
    -webkit-font-smoothing: antialiased;
  }
  .stage {
    position: relative;
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #100F13;
  }
  #impressionist-canvas {
    position: absolute;
    inset: 0;
    width: 1200px;
    height: 630px;
    display: block;
  }
  /* Subtle woven linen texture matching AboutModal */
  .linen {
    position: absolute;
    inset: 0;
    opacity: 0.24;
    background-image:
      repeating-linear-gradient(0deg, rgba(246, 240, 228, 0.045) 0px, rgba(246, 240, 228, 0.045) 1px, transparent 1px, transparent 4px),
      repeating-linear-gradient(90deg, rgba(246, 240, 228, 0.035) 0px, rgba(246, 240, 228, 0.035) 1px, transparent 1px, transparent 5px);
    mix-blend-mode: soft-light;
    pointer-events: none;
  }
  /* Atelier skylight glaze + soft darkroom vignette protecting typography contrast */
  .glaze {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(124deg, rgba(248, 226, 180, 0.13) 0%, rgba(188, 146, 94, 0.09) 26%, transparent 56%),
      linear-gradient(90deg, rgba(13, 12, 16, 0.62) 0%, rgba(13, 12, 16, 0.34) 48%, rgba(13, 12, 16, 0.06) 100%),
      radial-gradient(92% 92% at 50% 50%, transparent 54%, rgba(6, 5, 9, 0.54) 100%);
    pointer-events: none;
  }
  .top-edge {
    position: absolute;
    left: 72px;
    right: 72px;
    top: 0;
    height: 1.5px;
    background: linear-gradient(90deg, transparent 0%, rgba(229, 201, 142, 0.56) 46%, transparent 100%);
    z-index: 3;
  }
  .layout {
    position: relative;
    z-index: 4;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    width: 100%;
    height: 100%;
    padding: 58px 88px 50px 88px;
  }
  .content {
    max-width: 720px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .emblem {
    width: 48px;
    height: 48px;
    border-radius: 999px;
    border: 1px solid rgba(212, 175, 106, 0.54);
    background: radial-gradient(circle at 42% 38%, rgba(244, 240, 232, 0.92) 0%, rgba(220, 214, 232, 0.74) 64%, rgba(59, 46, 110, 0.34) 100%);
    box-shadow: 0 0 26px -4px rgba(212, 175, 106, 0.42);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
  }
  .emblem img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    transform: scale(1.30);
    filter: contrast(1.14);
  }
  .brand-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 13.5px;
    letter-spacing: 0.22em;
    color: rgba(242, 237, 226, 0.62);
  }
  .brand-meta .dot {
    color: rgba(242, 237, 226, 0.28);
    letter-spacing: 0;
  }
  .brand-meta .imprint {
    letter-spacing: 0.1em;
    color: rgba(226, 198, 140, 0.90);
    font-weight: 400;
  }
  .wordmark-wrap {
    margin-top: 26px;
    margin-left: -6px;
  }
  .wordmark-svg {
    width: 468px;
    height: auto;
    display: block;
    overflow: visible;
    filter: drop-shadow(0 4px 24px rgba(196, 152, 98, 0.30));
  }
  .brush-divider {
    margin: 22px 0 28px;
    width: 560px;
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .brush-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: ${rgba(primary, 0.96)};
    box-shadow: 0 0 12px ${rgba(primary, 0.82)};
    flex-shrink: 0;
  }
  .quote-block {
    position: relative;
    padding-left: 20px;
    font-size: 25px;
    font-weight: 400;
    line-height: 1.66;
    letter-spacing: 0.025em;
    color: #F6F1E6;
    font-feature-settings: "palt" 1, "kern" 1, "lnum" 1;
    text-shadow: 0 2px 18px rgba(8, 7, 11, 0.55);
  }
  .quote-bar {
    position: absolute;
    left: 0;
    top: 5px;
    bottom: 5px;
    width: 6px;
    height: calc(100% - 10px);
  }
  .subtitle {
    margin-top: 18px;
    padding-left: 20px;
    font-size: 16.5px;
    font-weight: 380;
    letter-spacing: 0.06em;
    color: rgba(224, 218, 206, 0.78);
    font-feature-settings: "palt" 1, "kern" 1;
  }
  .colophon {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 16px;
    border-top: 1px solid rgba(242, 237, 226, 0.10);
  }
  .colophon-left {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .colophon-sig {
    height: 20px;
    width: auto;
    opacity: 0.82;
    overflow: visible;
  }
  .colophon-sep {
    color: rgba(242, 237, 226, 0.24);
    font-size: 13px;
  }
  .colophon-domain {
    font-family: Consolas, "SF Mono", Menlo, monospace;
    font-size: 14px;
    letter-spacing: 0.14em;
    color: rgba(242, 237, 226, 0.58);
  }
  .colophon-tag {
    font-size: 12px;
    letter-spacing: 0.24em;
    text-transform: uppercase;
    color: rgba(223, 193, 134, 0.56);
  }
</style>
</head>
<body>
  <div class="stage">
    <canvas id="impressionist-canvas" width="1200" height="630"></canvas>
    <div class="linen"></div>
    <div class="glaze"></div>
    <div class="top-edge"></div>

    <div class="layout">
      <div class="content">
        <div class="brand-row">
          <div class="emblem">${brandLogoUri ? `<img src="${brandLogoUri}" alt="" />` : ''}</div>
          <div class="brand-meta">
            <span>${enTitle}</span>
            <span class="dot">·</span>
            <span class="imprint">${imprint}</span>
          </div>
        </div>

        <div class="wordmark-wrap">
          <svg class="wordmark-svg" viewBox="0 0 288 92" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="wm-en" x1="0%" y1="0%" x2="100%" y2="18%">
                <stop offset="0%" stop-color="#FAF7F0" />
                <stop offset="68%" stop-color="#F5F0E4" />
                <stop offset="100%" stop-color="#ECE3CE" />
              </linearGradient>
              <linearGradient id="wm-zh" x1="0%" y1="0%" x2="100%" y2="12%">
                <stop offset="0%" stop-color="#F3EDE0" />
                <stop offset="72%" stop-color="#EDE6D7" />
                <stop offset="100%" stop-color="#E6D9BE" />
              </linearGradient>
              <linearGradient id="wm-knife" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="${rgba(primary, 0)}" />
                <stop offset="16%" stop-color="${rgba(primary, 0.90)}" />
                <stop offset="56%" stop-color="rgba(212, 175, 106, 0.90)" />
                <stop offset="88%" stop-color="${rgba(secondary, 0.58)}" />
                <stop offset="100%" stop-color="${rgba(secondary, 0)}" />
              </linearGradient>
            </defs>
            <g opacity="0.90">
              <path d="M 104 83.2 C 148 80.4, 204 81.2, 248 82.8 C 266 83.4, 276 82.2, 285 83.0 C 264 85.2, 212 86.0, 158 84.8 C 132 84.2, 116 84.8, 104 83.2 Z" fill="url(#wm-knife)" />
              <path d="M 128 80.3 C 176 78.8, 228 79.8, 270 81.2" fill="none" stroke="rgba(248, 244, 234, 0.24)" stroke-width="0.7" stroke-linecap="round" />
            </g>
            <g stroke="${rgba(primary, 0.36)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.54">
              <g transform="translate(0, -5)">${enGlowPaths}</g>
              ${zhGlowPaths}
            </g>
            <g transform="translate(0, -5)" stroke-linecap="round" stroke-linejoin="round">${enMainPaths}</g>
            <g stroke-linecap="round" stroke-linejoin="round">${zhMainPaths}</g>
          </svg>
        </div>

        <div class="brush-divider">
          <span class="brush-dot"></span>
          <svg viewBox="0 0 240 10" preserveAspectRatio="none" style="height:6px;flex:1;opacity:0.68;overflow:visible;">
            <defs>
              <linearGradient id="br-main" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="${rgba(primary, 0.14)}" />
                <stop offset="16%" stop-color="${rgba(primary, 0.94)}" />
                <stop offset="68%" stop-color="rgba(212, 175, 106, 0.88)" />
                <stop offset="92%" stop-color="${rgba(primary, 0.68)}" />
                <stop offset="100%" stop-color="${rgba(primary, 0.04)}" />
              </linearGradient>
            </defs>
            <path d="M 1 5.6 C 28 3.2, 68 3.4, 118 4.4 C 166 5.4, 206 3.5, 239 5.0 C 212 6.8, 168 7.6, 118 6.8 C 68 6.0, 26 7.3, 1 5.6 Z" fill="url(#br-main)" />
            <path d="M 18 3.1 C 74 1.6, 152 2.2, 224 3.4" fill="none" stroke="rgba(245, 242, 235, 0.34)" stroke-width="0.95" stroke-linecap="round" />
          </svg>
        </div>

        <p class="quote-block">
          <svg class="quote-bar" viewBox="0 0 8 80" preserveAspectRatio="none">
            <defs>
              <linearGradient id="bb-main" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="${rgba(primary, 0.08)}" />
                <stop offset="14%" stop-color="${rgba(primary, 0.94)}" />
                <stop offset="56%" stop-color="rgba(212, 175, 106, 0.80)" />
                <stop offset="88%" stop-color="${rgba(primary, 0.82)}" />
                <stop offset="100%" stop-color="${rgba(primary, 0.05)}" />
              </linearGradient>
            </defs>
            <path d="M 3.4 1 C 5.5 14, 5.8 34, 4.9 52 C 4.3 64, 5.1 73, 3.3 79 C 1.6 70, 1.8 54, 2.3 36 C 2.7 20, 1.8 9, 3.4 1 Z" fill="url(#bb-main)" />
          </svg>
          左手给 AI 搭严肃的工作环境，<br />右手在这里养着自己的小世界。
        </p>

        <p class="subtitle">文字 · Being 原声朗读 · 印象派油画 · 同情绪原创歌曲</p>
      </div>

      <div class="colophon">
        <div class="colophon-left">
          <svg class="colophon-sig" viewBox="0 0 164 80" fill="none">${colophonPaths}</svg>
          <span class="colophon-sep">·</span>
          <span class="colophon-domain">${domain}</span>
        </div>
        <span class="colophon-tag">ATELIER DARKROOM</span>
      </div>
    </div>
  </div>

  <script>
    (function paintImpressionistAtmosphere() {
      const canvas = document.getElementById('impressionist-canvas');
      const ctx = canvas.getContext('2d');
      const W = 1200, H = 630;

      // Deterministic PRNG for reproducible painterly brushwork
      let seed = 20261228;
      function rand() {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      }

      // 1. Deep twilight studio charcoal base
      const baseGrad = ctx.createLinearGradient(0, 0, W, H);
      baseGrad.addColorStop(0, '#131117');
      baseGrad.addColorStop(0.52, '#111015');
      baseGrad.addColorStop(1, '#0C0D14');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, W, H);

      // 2. Monet-style nocturnal light pools (warm amber dusk + twilight cobalt + violet mist + sage teal)
      const lightPools = [
        { x: 965, y: 235, r: 420, c: [198, 146, 86], a: 0.34 },
        { x: 840, y: 420, r: 410, c: [76, 114, 156], a: 0.32 },
        { x: 1090, y: 470, r: 340, c: [116, 88, 148], a: 0.24 },
        { x: 740, y: 155, r: 320, c: [224, 184, 114], a: 0.20 },
        { x: 1020, y: 120, r: 290, c: [196, 118, 92], a: 0.22 },
        { x: 240, y: 95, r: 390, c: [186, 148, 98], a: 0.14 },
        { x: 640, y: 540, r: 340, c: [78, 122, 132], a: 0.16 },
      ];
      for (const p of lightPools) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, \`rgba(\${p.c[0]},\${p.c[1]},\${p.c[2]},\${p.a})\`);
        g.addColorStop(0.55, \`rgba(\${p.c[0]},\${p.c[1]},\${p.c[2]},\${(p.a * 0.35).toFixed(3)})\`);
        g.addColorStop(1, \`rgba(\${p.c[0]},\${p.c[1]},\${p.c[2]},0)\`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      // 3. Soft impressionist impasto brushstrokes concentrated on the right & upper-right light swell
      const palette = [
        [214, 168, 102], // warm ochre gold
        [232, 198, 134], // champagne highlight
        [192, 126, 94],  // dusk terracotta
        [92, 132, 174],  // twilight cerulean
        [68, 98, 142],   // prussian shadow
        [124, 98, 152],  // atelier violet-slate
        [114, 146, 144], // muted verdigris
        [242, 224, 188], // sunlit ivory dab
      ];

      function drawBrushStroke(cx, cy, len, wid, angle, rgb, alpha) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);

        // Soft diffused pigment undercoat
        const grad = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
        grad.addColorStop(0, \`rgba(\${rgb[0]},\${rgb[1]},\${rgb[2]},0)\`);
        grad.addColorStop(0.18, \`rgba(\${rgb[0]},\${rgb[1]},\${rgb[2]},\${alpha})\`);
        grad.addColorStop(0.75, \`rgba(\${rgb[0]},\${rgb[1]},\${rgb[2]},\${(alpha * 0.88).toFixed(3)})\`);
        grad.addColorStop(1, \`rgba(\${rgb[0]},\${rgb[1]},\${rgb[2]},0)\`);
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.moveTo(-len * 0.52, -wid * 0.24);
        ctx.bezierCurveTo(-len * 0.18, -wid * 0.56, len * 0.22, -wid * 0.48, len * 0.52, -wid * 0.14);
        ctx.bezierCurveTo(len * 0.44, wid * 0.32, len * 0.12, wid * 0.56, -len * 0.48, wid * 0.34);
        ctx.closePath();
        ctx.fill();

        // Fine bristle ridge highlight along upper edge
        ctx.strokeStyle = \`rgba(250, 242, 224, \${(alpha * 0.26).toFixed(3)})\`;
        ctx.lineWidth = Math.max(0.8, wid * 0.08);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-len * 0.36, -wid * 0.22);
        ctx.quadraticCurveTo(0, -wid * 0.34, len * 0.38, -wid * 0.14);
        ctx.stroke();

        // Subtle dry-brush bristle striations
        for (let s = -1; s <= 1; s++) {
          ctx.strokeStyle = \`rgba(\${rgb[0]},\${rgb[1]},\${rgb[2]},\${(alpha * 0.35).toFixed(3)})\`;
          ctx.lineWidth = Math.max(0.7, wid * 0.07);
          ctx.beginPath();
          const yOff = s * wid * 0.22;
          ctx.moveTo(-len * 0.44, yOff);
          ctx.quadraticCurveTo(0, yOff + (rand() - 0.5) * wid * 0.14, len * 0.45, yOff);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Layer A: Broad blurred painterly under-strokes (dreamy impressionist atmosphere)
      ctx.save();
      ctx.filter = 'blur(14px)';
      for (let i = 0; i < 68; i++) {
        // Weight strokes gracefully toward the right atmospheric field (x ~ 580..1220)
        const t = Math.pow(rand(), 0.72);
        const x = 440 + t * 800;
        const y = -20 + rand() * (H + 40);
        const len = 95 + rand() * 190;
        const wid = 24 + rand() * 44;
        // Flowing diagonal Monet water/sky current
        const flowAngle = -0.34 + Math.sin(x * 0.004 + y * 0.005) * 0.26 + (rand() - 0.5) * 0.22;
        const col = palette[Math.floor(rand() * palette.length)];
        const distFade = Math.max(0.18, Math.min(1, (x - 420) / 480));
        drawBrushStroke(x, y, len, wid, flowAngle, col, (0.06 + rand() * 0.11) * distFade);
      }
      ctx.restore();

      // Layer B: Medium semi-soft impasto strokes revealing tangible oil texture without harshness
      ctx.save();
      ctx.filter = 'blur(3.2px)';
      for (let i = 0; i < 115; i++) {
        const t = Math.pow(rand(), 0.65);
        const x = 620 + t * 620;
        const y = 10 + rand() * (H - 20);
        const len = 46 + rand() * 112;
        const wid = 11 + rand() * 24;
        const flowAngle = -0.38 + Math.sin(x * 0.0055 - y * 0.004) * 0.30 + (rand() - 0.5) * 0.24;
        const col = palette[Math.floor(rand() * palette.length)];
        const distFade = Math.max(0.15, Math.min(1, (x - 600) / 340));
        drawBrushStroke(x, y, len, wid, flowAngle, col, (0.07 + rand() * 0.13) * distFade);
      }
      ctx.restore();

      // Layer C: Delicate sunlit bokeh dabs & warm floating dust motes catching studio skylight
      ctx.save();
      ctx.filter = 'blur(1.2px)';
      for (let i = 0; i < 52; i++) {
        const x = 690 + rand() * 490;
        const y = 36 + rand() * (H - 72);
        const r = 3 + rand() * 14;
        const col = i % 3 === 0 ? [246, 224, 174] : (i % 3 === 1 ? [216, 174, 108] : [132, 166, 204]);
        const alpha = 0.045 + rand() * 0.11;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, \`rgba(\${col[0]},\${col[1]},\${col[2]},\${alpha})\`);
        g.addColorStop(1, \`rgba(\${col[0]},\${col[1]},\${col[2]},0)\`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Layer D: Subtle golden air motes along upper-left skylight beam
      for (let i = 0; i < 36; i++) {
        const u = rand();
        const x = 90 + u * 1040;
        const y = 40 + u * 280 + (rand() - 0.5) * 260;
        const r = 0.8 + rand() * 1.9;
        const alpha = 0.14 + rand() * 0.36;
        ctx.fillStyle = \`rgba(248, 228, 182, \${alpha.toFixed(3)})\`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    })();
  </script>
</body>
</html>`;
}

async function renderSiteOgWithBrowser({ site, outPath, publicDir }) {
  try {
    const require = createRequire(path.join(WEB_DIR, 'package.json'));
    const { chromium } = require('@playwright/test');
    const html = buildSiteOgHtml({ site, publicDir });
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
      const page = await browser.newPage({
        viewport: { width: OG_WIDTH, height: OG_HEIGHT },
        deviceScaleFactor: 1,
      });
      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(async () => {
        if (document.fonts?.ready) {
          await document.fonts.ready;
        }
      });
      fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
      const tmpPath = `${outPath}.tmp.${process.pid}.png`;
      await page.screenshot({ path: tmpPath, type: 'png' });
      fs.renameSync(tmpPath, outPath);
      const bytes = fs.statSync(outPath).size;
      return { fileName: path.basename(outPath), bytes, width: OG_WIDTH, height: OG_HEIGHT, renderer: 'chrome' };
    } finally {
      await browser.close();
    }
  } catch {
    return null;
  }
}

/**
 * Generate the refreshed 1200x630 site-level darkroom OG cover (`public/og-cover.png`),
 * reusing the exact handwritten SVG `Being 的世界` wordmark, original TIASAILE cat-planet emblem,
 * AboutModal atelier linen skylight, and curated oil paintings via headless Chrome (with Pillow fallback).
 */
export async function generateSiteOgCover({
  site = readJson(path.join(CONFIG_DIR, 'site.json')),
  outPath = path.join(WEB_PUBLIC_DIR, 'og-cover.png'),
  publicDir = WEB_PUBLIC_DIR,
  pythonPath = resolveTtsPython().python,
} = {}) {
  const browserRes = await renderSiteOgWithBrowser({ site, outPath, publicDir });
  if (browserRes) return browserRes;

  const { cnFonts, monoFonts } = resolveOgFontCandidates();
  const domain = String(site?.cfDomain || site?.siteUrl || 'podcast.being.net.ai')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');

  const spec = {
    mode: 'site',
    outPath,
    siteTitle: site?.title || 'Being 的世界',
    enTitle: site?.enTitle || "BEING'S SMALL WORLD",
    tagline: '文字 · Being 原声朗读 · 印象派油画 · 同情绪原创歌曲',
    domain,
    cnFonts,
    monoFonts,
  };

  const res = runOgPython(spec, pythonPath);
  if (!res) return null;
  return {
    fileName: path.basename(outPath),
    bytes: res.bytes,
    width: OG_WIDTH,
    height: OG_HEIGHT,
    renderer: 'pillow',
  };
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli && process.argv.includes('--site')) {
  generateSiteOgCover().then((res) => {
    if (!res) {
      console.error('生成全站 og-cover.png 失败（请确认本机 Chrome 或 Python Pillow 可用）');
      process.exit(1);
    }
    console.log(
      `已生成全站 OG 封面（${res.renderer}）：public/${res.fileName}（${res.width}x${res.height}，${(res.bytes / 1024).toFixed(1)} KB）`
    );
  });
}
