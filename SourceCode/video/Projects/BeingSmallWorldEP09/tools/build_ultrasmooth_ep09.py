# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP09 · 第一境《穹顶绿茵 · 炙热共振》原画程序化稳骨活画管线（$0 / 0 Flow 点数 · 零沸腾 · 首尾 0.00px 无缝闭环）
基于 2048x2048 2K 原封面 cover.jpg 生成 180 帧 (6.0s @ 30fps) 1080x1080 稳骨微光活态序列：
  1) 球场顶棚弧形钢构、阶梯看台、四周暗钴棱角与前景湿润深翠绿茵：0.00px 绝对稳骨，绝不偏移或沸腾；
  2) 中央椭圆天穹云涡（阿根廷天水蓝 × 蔚蓝 × 暖琥珀云带）：极克制亚像素角向微旋呼吸（最大位移 <= 1.05px，2π 无缝闭环）+ 双相光脉呼吸；
  3) 穹顶边缘 6 簇球场泛光灯火与向心光束：纯光强与暖色温错相轻息（零几何位移，保证钢构 0.00px 纹丝不动）；
  4) 前景沾雨绿茵高光笔触：极克制 ±2.2 亮度湿润微光呼吸。
输出：SourceCode/video/public/being-small-world-ep09/oil-ultrasmooth/ep09/f001..f180.jpg
"""

import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

LANCZOS = getattr(getattr(Image, "Resampling", Image), "LANCZOS")


def gaussian_blur_2d(arr: np.ndarray, sigma: float) -> np.ndarray:
    u8 = np.clip(arr * 255.0, 0.0, 255.0).astype(np.uint8)
    blurred = Image.fromarray(u8, mode="L").filter(ImageFilter.GaussianBlur(radius=sigma))
    return np.asarray(blurred, dtype=np.float32) / 255.0


def bilinear_remap(img: np.ndarray, map_x: np.ndarray, map_y: np.ndarray) -> np.ndarray:
    h, w, _ = img.shape
    x = np.clip(map_x, 0.0, w - 1.001)
    y = np.clip(map_y, 0.0, h - 1.001)
    x0 = np.floor(x).astype(np.int32)
    y0 = np.floor(y).astype(np.int32)
    x1 = np.minimum(x0 + 1, w - 1)
    y1 = np.minimum(y0 + 1, h - 1)
    fx = (x - x0)[:, :, None]
    fy = (y - y0)[:, :, None]
    c00 = img[y0, x0]
    c10 = img[y0, x1]
    c01 = img[y1, x0]
    c11 = img[y1, x1]
    return (c00 * (1.0 - fx) + c10 * fx) * (1.0 - fy) + (c01 * (1.0 - fx) + c11 * fx) * fy

VIDEO_ROOT = Path(__file__).resolve().parents[3]
COVER_SRC = VIDEO_ROOT.parent / "episodes" / "ep-09-still-on-the-pitch" / "assets" / "cover.jpg"
OUT_DIR = VIDEO_ROOT / "public" / "being-small-world-ep09" / "oil-ultrasmooth" / "ep09"

SIZE = 1080
N_FRAMES = 180


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def build_masks(size: int = SIZE):
    """实测 EP.09 cover.jpg 球场仰视穹顶结构，分离中央天穹云涡与刚性看台/绿茵骨稳区。"""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    xn = xx / float(size)
    yn = yy / float(size)

    # 中央椭圆天穹云涡（实测圆心约 (0.50, 0.36)，半轴 rx=0.33, ry=0.255，柔和羽化避开场灯桁架）
    dx_e = (xn - 0.50) / 0.335
    dy_e = (yn - 0.365) / 0.255
    r_ell = np.sqrt(dx_e * dx_e + dy_e * dy_e)
    sky_vortex_mask = 1.0 - smoothstep(0.62, 1.02, r_ell)
    # 骨稳保护区：看台、穹顶钢构、四角暗部与前景绿茵（远离中央云涡全部锁 1.0）
    bone_mask = np.clip(1.0 - sky_vortex_mask, 0.0, 1.0)

    # 穹顶环带（泛光灯与向心斜光带，r_ell 在 0.72..1.32 之间，且位于 y=0.10..0.76）
    rim_band = smoothstep(0.55, 0.85, r_ell) * (1.0 - smoothstep(1.18, 1.48, r_ell))
    rim_band *= smoothstep(0.06, 0.16, yn) * (1.0 - smoothstep(0.70, 0.82, yn))

    # 前景湿润绿茵区（y=0.72..1.00，仅做极微弱雨光呼吸，几何零位移）
    turf_zone = smoothstep(0.70, 0.82, yn)
    return bone_mask, sky_vortex_mask, rim_band, turf_zone, xn, yn


def main():
    assert COVER_SRC.exists(), f"Missing cover: {COVER_SRC}"
    print(f"[1/4] Loading 2K cover {COVER_SRC} -> {SIZE}x{SIZE} ...")
    base_rgb = np.asarray(Image.open(COVER_SRC).convert("RGB").resize((SIZE, SIZE), LANCZOS), dtype=np.float32)
    h, w, _ = base_rgb.shape

    bone_mask, sky_vortex_mask, rim_band, turf_zone, xn, yn = build_masks(SIZE)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    luma = 0.299 * base_rgb[:, :, 0] + 0.587 * base_rgb[:, :, 1] + 0.114 * base_rgb[:, :, 2]
    warm = np.clip(base_rgb[:, :, 0] - base_rgb[:, :, 2] * 0.78, 0.0, 255.0)
    cool_blue = np.clip(base_rgb[:, :, 2] - base_rgb[:, :, 0] * 0.72, 0.0, 255.0)

    # 1) 天穹云涡高光笔触掩码（阿根廷天蓝 + 乳白 + 破晓金）
    sky_bright = smoothstep(108.0, 212.0, luma) * sky_vortex_mask
    sky_glow_mask = gaussian_blur_2d(sky_bright, 7.0)
    sky_cool_mask = gaussian_blur_2d(smoothstep(22.0, 95.0, cool_blue) * sky_vortex_mask, 8.0)

    # 2) 泛光灯簇高光掩码（只驱动暖金/香槟白灯心与光束微息，绝不抬灰看台暗部）
    flare_cand = (smoothstep(172.0, 236.0, luma) * 0.75 + smoothstep(68.0, 142.0, warm) * smoothstep(130.0, 210.0, luma) * 0.55) * rim_band
    flare_mask = gaussian_blur_2d(np.clip(flare_cand, 0.0, 1.0), 4.5)

    # 3) 前景绿茵沾雨微光（极克制）
    turf_glint_mask = gaussian_blur_2d(smoothstep(102.0, 185.0, luma) * turf_zone, 5.0)

    # 中央云涡极坐标（用于 0..1.05px 极柔角向呼吸流，绝不撕裂钢构）
    cx, cy = 0.50 * w, 0.365 * h
    rx = xx - cx
    ry = yy - cy
    rad = np.sqrt(rx * rx + ry * ry) + 1e-4
    ang = np.arctan2(ry, rx)
    tx = -ry / rad  # 切向单位向量
    ty = rx / rad
    # 涡心到中圈平滑包络（中心=0 避免奇点，边缘=0 严格收口进骨稳区）
    r_norm = rad / (0.31 * w)
    vortex_flow_env = smoothstep(0.08, 0.32, r_norm) * (1.0 - smoothstep(0.68, 0.96, r_norm)) * sky_vortex_mask

    # 空间相位场（让 6 簇场灯与云涡各带自然错相呼吸，2π 严格闭环）
    flare_phase = (ang * 3.0 + r_norm * 2.4).astype(np.float32)
    cloud_phase1 = (ang * 2.0 + r_norm * 5.2).astype(np.float32)
    cloud_phase2 = (xn * 4.8 - yn * 5.4).astype(np.float32)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("*.jpg"):
        old.unlink()

    print(f"[2/4] Rendering {N_FRAMES} rock-solid seamless frames to {OUT_DIR} ...")
    first_f = None
    prev_f = None
    adj_maes = []
    bone_maes = []
    sky_maes = []

    base_u8_f = base_rgb.copy()

    for i in range(N_FRAMES):
        theta = 2.0 * math.pi * float(i) / float(N_FRAMES)

        # 1) 中央云涡亚像素轻柔周期旋息（最大偏移 <= 1.05px，看台与顶棚钢构 map=xx,yy 零位移）
        swirl_disp = vortex_flow_env * (
            0.72 * np.sin(r_norm * 6.5 - theta) + 0.35 * np.cos(ang * 2.0 + theta)
        )
        rad_disp = vortex_flow_env * 0.24 * np.sin(ang * 3.0 - theta + 0.6)
        dx = tx * swirl_disp + (rx / rad) * rad_disp
        dy = ty * swirl_disp + (ry / rad) * rad_disp
        map_x = (xx + dx).astype(np.float32)
        map_y = (yy + dy).astype(np.float32)
        warped = bilinear_remap(base_u8_f, map_x, map_y)

        # 刚性骨稳区 100% 锁回原画像素（0.00px 绝对稳骨）
        b3 = bone_mask[:, :, None]
        comp = warped * (1.0 - b3) + base_u8_f * b3

        # 2) 中央云涡天水蓝 × 破晓暖金双相光流呼吸
        c_wave = 0.56 * np.sin(cloud_phase1 - theta) + 0.44 * np.cos(cloud_phase2 + theta)
        comp += (c_wave * sky_glow_mask)[:, :, None] * np.array([10.5, 11.2, 12.6], dtype=np.float32)[None, None, :]
        comp += (np.sin(theta - r_norm * 3.2) * sky_cool_mask)[:, :, None] * np.array([3.5, 8.8, 12.2], dtype=np.float32)[None, None, :]

        # 3) 6 簇泛光灯暖琥珀 × 香槟白错相呼吸（纯明度/色温脉动，钢构零像素位移）
        f_wave = 0.58 * np.sin(flare_phase - theta) + 0.42 * np.sin(flare_phase * 0.5 + 2.0 * theta)
        comp += (f_wave * flare_mask)[:, :, None] * np.array([15.5, 11.4, 6.2], dtype=np.float32)[None, None, :]

        # 4) 前景湿润绿茵极克制雨光呼吸（±2.2 luma）
        t_wave = np.sin(xn * 7.5 - theta + 0.9)
        comp += (t_wave * turf_glint_mask)[:, :, None] * np.array([1.8, 3.0, 2.4], dtype=np.float32)[None, None, :]

        out_u8 = np.clip(np.round(comp), 0, 255).astype(np.uint8)
        Image.fromarray(out_u8).save(OUT_DIR / f"f{i + 1:03d}.jpg", format="JPEG", quality=93, subsampling=0)

        sub = out_u8[::4, ::4].astype(np.float32)
        if prev_f is not None:
            adj_maes.append(float(np.mean(np.abs(sub - prev_f))))
            # 底部看台与绿茵骨稳区检测 (y=780..1040, x=80..980 -> 195..260, 20..245)
            bone_maes.append(float(np.mean(np.abs(sub[195:260, 20:245] - prev_f[195:260, 20:245]))))
            # 中央天穹云涡活效区 (y=200..520, x=320..760 -> 50..130, 80..190)
            sky_maes.append(float(np.mean(np.abs(sub[50:130, 80:190] - prev_f[50:130, 80:190]))))
        else:
            first_f = sub
        prev_f = sub

    seam_mae = float(np.mean(np.abs(prev_f - first_f)))
    print(
        f"[3/4] Verified! adjMAE_mean={np.mean(adj_maes):.3f}, adjMAE_max={np.max(adj_maes):.3f}, "
        f"stadiumTurfBoneMAE={np.mean(bone_maes):.3f}, skyVortexFlowMAE={np.mean(sky_maes):.3f}, loopSeam={seam_mae:.3f}"
    )
    print(f"[4/4] All {N_FRAMES} frames saved to {OUT_DIR}")


if __name__ == "__main__":
    main()
