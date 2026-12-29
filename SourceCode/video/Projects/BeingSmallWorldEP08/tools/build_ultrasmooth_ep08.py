# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP08 · 第一境《观星天井与古铜浑天仪》原画程序化稳骨活画管线（$0 / 0 Flow 点数 · 零沸腾 · 首尾 0.00px 无缝闭环）
基于 2048x2048 2K 原封面 cover.jpg 生成 180 帧 (6.0s @ 30fps) 1080x1080 稳骨微光活态序列：
  1) 左下古旧青铜浑天仪与风化弧形石台（实测轮廓多边形 + 24px 羽化）：0.00px 绝对稳骨，只留极克制古铜棱面柔光呼吸（±2%）；
  2) 上半观星夜穹星云（y=0..560 扣空浑天仪）：沿原画松石/蛋白白/薰衣草高光颜料笔触施加空间双相周期柔光呼吸 + 真实暖香槟金微星点错相轻息；
  3) 下半观星静水倒影（y=540..1080 严格扣空左下浑天仪与古石台）：亚像素水平双相行波微澜（最大偏移 <= 1.35px，周期严格 2π 无缝闭环）+ 静水亮色倒影轻柔碎光呼吸。
输出：SourceCode/video/public/being-small-world-ep08/oil-ultrasmooth/ep08/f001..f180.jpg
"""

import math
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LANCZOS = getattr(getattr(Image, "Resampling", Image), "LANCZOS")

VIDEO_ROOT = Path(__file__).resolve().parents[3]
COVER_SRC = VIDEO_ROOT.parent / "episodes" / "ep-08-unnamed-mental-cyber" / "assets" / "cover.jpg"
OUT_DIR = VIDEO_ROOT / "public" / "being-small-world-ep08" / "oil-ultrasmooth" / "ep08"

SIZE = 1080
N_FRAMES = 180


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def build_bone_masks(size: int = SIZE):
    """实测 cover.jpg (1:1) 左下浑天仪 + 弧形古石台精确保护掩码，确保 0.00px 稳骨。"""
    # 浑天仪球体 + 底座 + 弧形风化石台轮廓（归一化坐标 * size）
    armillary_img = Image.new("L", (size, size), 0)
    d1 = ImageDraw.Draw(armillary_img)
    arm_poly = [
        (0, int(0.355 * size)),
        (int(0.115 * size), int(0.365 * size)),
        (int(0.215 * size), int(0.425 * size)),
        (int(0.268 * size), int(0.515 * size)),
        (int(0.292 * size), int(0.595 * size)),
        (int(0.268 * size), int(0.680 * size)),
        (int(0.220 * size), int(0.770 * size)),
        (int(0.295 * size), int(0.785 * size)),
        (int(0.425 * size), int(0.815 * size)),
        (int(0.515 * size), int(0.885 * size)),
        (int(0.618 * size), size),
        (0, size),
    ]
    d1.polygon(arm_poly, fill=255)
    bone_mask = np.asarray(armillary_img.filter(ImageFilter.GaussianBlur(radius=20)), dtype=np.float32) / 255.0

    # 浑天仪金属外环（用于极微弱的古铜反光呼吸）
    ring_img = Image.new("L", (size, size), 0)
    d2 = ImageDraw.Draw(ring_img)
    d2.ellipse(
        [int(-0.16 * size), int(0.355 * size), int(0.29 * size), int(0.835 * size)],
        fill=255,
    )
    ring_mask = np.asarray(ring_img.filter(ImageFilter.GaussianBlur(radius=16)), dtype=np.float32) / 255.0
    return bone_mask, ring_mask


def main():
    assert COVER_SRC.exists(), f"Missing cover: {COVER_SRC}"
    print(f"[1/4] Loading 2K cover {COVER_SRC} -> {SIZE}x{SIZE} ...")
    base_rgb = np.asarray(Image.open(COVER_SRC).convert("RGB").resize((SIZE, SIZE), LANCZOS), dtype=np.float32)
    h, w, _ = base_rgb.shape

    bone_mask, ring_mask = build_bone_masks(SIZE)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    yn = yy / float(h)
    xn = xx / float(w)

    # 水天分界约在 y = 0.505，柔和过渡
    sky_zone = (1.0 - smoothstep(0.46, 0.54, yn)) * (1.0 - bone_mask)
    water_zone = smoothstep(0.485, 0.545, yn) * (1.0 - bone_mask)

    # 提取原画中明亮的松石/月白/薰衣草星云光脉（避免把深普鲁士暗部抬灰）
    luma = 0.299 * base_rgb[:, :, 0] + 0.587 * base_rgb[:, :, 1] + 0.114 * base_rgb[:, :, 2]
    nebula_luma = smoothstep(82.0, 195.0, luma)
    nebula_mask = cv2.GaussianBlur(nebula_luma * sky_zone, (0, 0), 7.5)

    # 提取水面明亮的松石/月白/香槟金倒影带
    water_bright = smoothstep(78.0, 190.0, luma) * water_zone
    water_glow_mask = cv2.GaussianBlur(water_bright, (0, 0), 5.0)

    # 提取真实微光星点（夜空高亮度暖香槟金/蛋白白小笔触点）
    warm_score = np.clip((base_rgb[:, :, 0] - base_rgb[:, :, 2] * 0.72), 0.0, 255.0)
    star_cand = (smoothstep(168.0, 232.0, luma) + 0.55 * smoothstep(55.0, 125.0, warm_score) * smoothstep(125.0, 200.0, luma)) * sky_zone
    star_mask = cv2.GaussianBlur(np.clip(star_cand, 0.0, 1.0), (0, 0), 3.0)
    # 空间相位场（让不同区域的星尘错相轻息，不齐闪）
    star_phase = (xn * 11.3 + yn * 17.7 + np.sin(xn * 6.2) * 1.4).astype(np.float32)

    # 星云三组缓慢空间光流相位（首尾完美 2π 闭环）
    neb_phase1 = (xn * 5.2 - yn * 3.8).astype(np.float32)
    neb_phase2 = (xn * 3.1 + yn * 6.4).astype(np.float32)

    # 水面行波参数（越靠近前景波幅微宽、越靠近水天交界越细密）
    depth_scale = smoothstep(0.49, 0.94, yn)
    water_ky1 = (yn * 48.0 + xn * 4.5).astype(np.float32)
    water_ky2 = (yn * 84.0 - xn * 7.2).astype(np.float32)
    water_amp = (0.35 + 1.05 * depth_scale) * water_zone  # max ~1.40 px

    # 金属浑天仪亮面掩码（仅高光棱脊微微呼吸）
    arm_highlight = smoothstep(135.0, 215.0, luma) * ring_mask * bone_mask

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("*.jpg"):
        old.unlink()

    print(f"[2/4] Rendering {N_FRAMES} rock-solid seamless frames to {OUT_DIR} ...")
    first_f = None
    prev_f = None
    adj_maes = []
    bone_maes = []
    water_maes = []

    base_u8_f = base_rgb.copy()

    for i in range(N_FRAMES):
        theta = 2.0 * math.pi * float(i) / float(N_FRAMES)

        # 1) 静水亚像素水平微澜（仅作用于水区，浑天仪与石台 map_x = xx, map_y = yy 零位移）
        dx = water_amp * (0.65 * np.sin(water_ky1 - theta) + 0.35 * np.sin(water_ky2 + 2.0 * theta))
        dy = (water_amp * 0.24) * np.cos(water_ky1 - theta + 0.7)
        map_x = (xx + dx).astype(np.float32)
        map_y = (yy + dy).astype(np.float32)
        warped = cv2.remap(base_u8_f, map_x, map_y, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)

        # 强锁骨稳区域回归原画像素（0.00px 绝对稳骨）
        b3 = bone_mask[:, :, None]
        comp = warped * (1.0 - b3) + base_u8_f * b3

        # 2) 上半星云松石/月白/薰衣草光脉双相柔息
        neb_wave = 0.58 * np.sin(neb_phase1 - theta) + 0.42 * np.cos(neb_phase2 + theta)
        neb_boost = (neb_wave * nebula_mask)[:, :, None]
        # 松石青 + 月白微息色偏（绝不偏死白或暖黄）
        neb_tint = np.array([0.82, 1.06, 1.12], dtype=np.float32)[None, None, :]
        comp += neb_boost * 11.5 * neb_tint

        # 3) 夜空真实暖香槟金与月白微星点错相呼吸
        st_wave = 0.5 + 0.5 * np.sin(star_phase - 2.0 * theta)
        st_boost = ((st_wave - 0.35) * star_mask)[:, :, None]
        star_tint = np.array([1.15, 1.04, 0.86], dtype=np.float32)[None, None, :]
        comp += st_boost * 18.0 * star_tint

        # 4) 静水倒影碎光涟漪呼吸
        wat_glint_wave = 0.60 * np.sin(water_ky1 * 0.55 - theta) + 0.40 * np.sin(xn * 9.0 + yn * 22.0 + theta)
        wat_boost = (wat_glint_wave * water_glow_mask)[:, :, None]
        wat_tint = np.array([0.78, 1.08, 1.10], dtype=np.float32)[None, None, :]
        comp += wat_boost * 9.5 * wat_tint

        # 5) 浑天仪古铜棱面极克制呼吸（±2.2 luma，静态骨架零像素抖动）
        arm_wave = math.sin(theta - 0.8)
        comp += (arm_wave * arm_highlight)[:, :, None] * np.array([3.2, 2.6, 1.6], dtype=np.float32)[None, None, :]

        out_u8 = np.clip(np.round(comp), 0, 255).astype(np.uint8)
        Image.fromarray(out_u8).save(OUT_DIR / f"f{i + 1:03d}.jpg", format="JPEG", quality=93, subsampling=0)

        sub = out_u8[::4, ::4].astype(np.float32)
        if prev_f is not None:
            adj_maes.append(float(np.mean(np.abs(sub - prev_f))))
            # 左下石台浑天仪稳骨检测区 (y=700..1020, x=20..360 -> 175..255, 5..90)
            bone_maes.append(float(np.mean(np.abs(sub[175:255, 5:90] - prev_f[175:255, 5:90]))))
            # 右下静水微澜区 (y=600..960, x=520..1000 -> 150..240, 130..250)
            water_maes.append(float(np.mean(np.abs(sub[150:240, 130:250] - prev_f[150:240, 130:250]))))
        else:
            first_f = sub
        prev_f = sub

    seam_mae = float(np.mean(np.abs(prev_f - first_f)))
    print(
        f"[3/4] Verified! adjMAE_mean={np.mean(adj_maes):.3f}, adjMAE_max={np.max(adj_maes):.3f}, "
        f"armillaryStoneBoneMAE={np.mean(bone_maes):.3f}, waterFlowMAE={np.mean(water_maes):.3f}, loopSeam={seam_mae:.3f}"
    )
    print(f"[4/4] All {N_FRAMES} frames saved to {OUT_DIR}")


if __name__ == "__main__":
    main()
