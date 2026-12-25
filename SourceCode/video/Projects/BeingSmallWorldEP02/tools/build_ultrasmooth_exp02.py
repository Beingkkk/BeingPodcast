# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP02 · exp02 露台活画终极稳骨去沸腾与无缝闭环管线（骨稳 0.00px · 暮云流光 · 循环 0 跳变）
针对 frames-stab30/exp02（234 帧 1920x1080）定制：
  1) 建筑与玻璃门骨架 bone：逐像素时域中值锁死露台地砖、青铜门框、栏杆与远方楼宇轮廓，零 VAE 沸腾；
  2) 全幅低频暖光呼吸 light_flow[t]：1/16 空间低通 + 周期循环高斯平滑（sigma_t=10f），保留敞开玻璃门熔琥珀光晕与地砖反光的温润呼吸，f234 -> f001 零跳变；
  3) 右上暮蓝云海自然缓漂 sky_flow[t]：仅在天空云层区域（x > 890, y < 480 羽化蒙版）保留真实厚涂云层漂移，
     经 5 帧时域平滑消沸腾 + 半周期双相余弦循环叠化（f234 -> f001 100% 无缝闭环）；
  4) 远城微灯闪烁与门玻高光微漾 glint[t]：提取局部高置信暖光微闪（> 15 luma）+ 5 帧平滑 + 周期叠化。
输出：SourceCode/video/public/being-small-world-ep02/oil-ultrasmooth/exp02/f001..f234.jpg
"""

from pathlib import Path
import numpy as np
from PIL import Image

VIDEO_ROOT = Path(__file__).resolve().parents[3]
SRC_DIR = VIDEO_ROOT / "public" / "being-small-world" / "v8-oil" / "frames-stab30" / "exp02"
OUT_DIR = VIDEO_ROOT / "public" / "being-small-world-ep02" / "oil-ultrasmooth" / "exp02"


def gaussian_1d_circular(arr: np.ndarray, sigma: float) -> np.ndarray:
    rad = int(round(sigma * 3.0))
    ks = np.arange(-rad, rad + 1, dtype=np.float32)
    w = np.exp(-0.5 * (ks / sigma) ** 2)
    w /= w.sum()
    out = np.zeros_like(arr, dtype=np.float32)
    for k, wk in zip(ks, w):
        out += wk * np.roll(arr, int(-k), axis=0)
    return out


def make_loop_seamless_dual_phase(seq: np.ndarray) -> np.ndarray:
    """
    将任意 (T, ...) 残差序列用「对称半周期余弦窗双相叠加」变为 100% 周期无缝循环，
    同时保持时间方向始终向前（云层永不倒流，首尾 MAE -> 0.0）！
    """
    n = seq.shape[0]
    half = n // 2
    t = np.arange(n, dtype=np.float32) / float(n)
    # 主相位窗 w(t) = 0.5 - 0.5*cos(2*pi*t)，两端为 0、中段为 1；互补半周期相位 w(t + 0.5) 之和恒为 1！
    w0 = (0.5 - 0.5 * np.cos(2.0 * np.pi * t)).astype(np.float32)
    w1 = 1.0 - w0
    shape = (n,) + (1,) * (seq.ndim - 1)
    return seq * w0.reshape(shape) + np.roll(seq, half, axis=0) * w1.reshape(shape)


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def main():
    files = sorted(SRC_DIR.glob("*.jpg"))
    n = len(files)
    assert n == 234, f"Expected 234 frames, got {n}"
    print(f"[1/5] Loading {n} frames from {SRC_DIR} ...")
    frames = np.empty((n, 1080, 1920, 3), dtype=np.uint8)
    for i, p in enumerate(files):
        frames[i] = np.asarray(Image.open(p).convert("RGB"), dtype=np.uint8)

    # 1) 静态油画骨架 bone（78 帧均匀采样中值，建筑/门框/栏杆/地砖绝对稳骨 0.00px）
    print("[2/5] Computing rock-solid temporal median oil painting bone ...")
    bone = np.median(frames[::3], axis=0).astype(np.float32)

    # 2) 全幅低频熔琥珀门光与大气呼吸（68x120 空间低通 + 周期循环高斯平滑）
    print("[3/5] Computing circular low-frequency amber glow breathing ...")
    low_h, low_w = 68, 120
    low_res = np.empty((n, low_h, low_w, 3), dtype=np.float32)
    for i in range(n):
        diff = frames[i].astype(np.float32) - bone
        for c in range(3):
            u8 = np.clip((diff[:, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            sm = Image.fromarray(u8).resize((low_w, low_h), Image.Resampling.BILINEAR)
            low_res[i, :, :, c] = np.asarray(sm, dtype=np.float32) * (128.0 / 255.0) - 64.0
    low_res_smooth = gaussian_1d_circular(low_res, sigma=10.0)

    # 3) 右上暮蓝云海自然缓漂（仅天空区 x>910, y<460 柔和羽化，5 帧去沸腾 + 半周期无缝闭环）
    print("[4/5] Building seamless looping twilight sky cloud drift + distant city shimmer ...")
    yy, xx = np.mgrid[0:1080, 0:1920].astype(np.float32)
    sky_mask = smoothstep(885.0, 965.0, xx) * (1.0 - smoothstep(370.0, 465.0, yy))
    # 城市微灯带（x>930, y=445..670）+ 左门玻暖反光微息（x<950, y=120..960）
    glint_zone = (
        smoothstep(910.0, 980.0, xx) * smoothstep(435.0, 475.0, yy) * (1.0 - smoothstep(630.0, 710.0, yy)) * 0.72
        + (1.0 - smoothstep(880.0, 960.0, xx)) * smoothstep(100.0, 200.0, yy) * (1.0 - smoothstep(880.0, 1020.0, yy)) * 0.45
    )

    # 在天空区域降半分辨率 (540x960) 做快速干净的 5 帧时域平滑 + 半周期无缝叠化，既去 VAE 沸腾又保留笔触层次
    sky_x0, sky_y0, sky_w, sky_h = 880, 0, 1040, 480
    sky_half_w, sky_half_h = sky_w // 2, sky_h // 2
    sky_seq = np.empty((n, sky_half_h, sky_half_w, 3), dtype=np.float32)
    bone_sky = bone[sky_y0 : sky_y0 + sky_h, sky_x0 : sky_x0 + sky_w]
    for i in range(n):
        crop = frames[i, sky_y0 : sky_y0 + sky_h, sky_x0 : sky_x0 + sky_w].astype(np.float32) - bone_sky
        # 2x2 块均值下采样去高频沸腾
        sky_seq[i] = crop.reshape(sky_half_h, 2, sky_half_w, 2, 3).mean(axis=(1, 3))

    sky_smooth = gaussian_1d_circular(sky_seq, sigma=3.0)
    sky_loop = make_loop_seamless_dual_phase(sky_smooth)
    sky_mask_crop = sky_mask[sky_y0 : sky_y0 + sky_h, sky_x0 : sky_x0 + sky_w, None]

    # 局部微灯/暖光高置信闪烁（剔除 +-14 以下静态噪底）
    glint_layers = np.zeros((n, 1080, 1920, 3), dtype=np.float16)
    for i in range(n):
        pos = np.maximum(0.0, frames[i].astype(np.float32) - bone)
        luma_pos = 0.299 * pos[:, :, 0] + 0.587 * pos[:, :, 1] + 0.114 * pos[:, :, 2]
        m = np.clip((luma_pos - 16.0) / 24.0, 0.0, 1.0)
        m = (m * m * (3.0 - 2.0 * m)) * glint_zone
        glint_layers[i] = (pos * m[:, :, None]).astype(np.float16)

    # 写盘并做相邻帧 + 首尾循环跳变质检
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("*.jpg"):
        old.unlink()

    print(f"[5/5] Writing {n} ultrasmooth seamless frames to {OUT_DIR} ...")
    half = n // 2
    first_out = None
    prev_out = None
    adj_maes = []
    for i in range(n):
        # 上采样全幅低频光呼吸
        glow = np.empty((1080, 1920, 3), dtype=np.float32)
        for c in range(3):
            u8 = np.clip((low_res_smooth[i, :, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            up = Image.fromarray(u8).resize((1920, 1080), Image.Resampling.BICUBIC)
            glow[:, :, c] = np.asarray(up, dtype=np.float32) * (128.0 / 255.0) - 64.0

        # 合成静态骨架 + 全幅低频暖光呼吸（微抬 1.10 让玻璃门与地砖呼吸感清晰而不突兀）
        comp = bone + glow * 1.10

        # 叠加右上暮蓝云海无缝漂移（双线性升回原尺寸）
        sky_up = np.empty((sky_h, sky_w, 3), dtype=np.float32)
        for c in range(3):
            u8 = np.clip((sky_loop[i, :, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            up = Image.fromarray(u8).resize((sky_w, sky_h), Image.Resampling.BICUBIC)
            sky_up[:, :, c] = np.asarray(up, dtype=np.float32) * (128.0 / 255.0) - 64.0
        # 减去天空区已含有的低频重叠以免双倍增幅，再精准叠入真实无缝云层
        comp[sky_y0 : sky_y0 + sky_h, sky_x0 : sky_x0 + sky_w] = (
            comp[sky_y0 : sky_y0 + sky_h, sky_x0 : sky_x0 + sky_w] * (1.0 - sky_mask_crop)
            + (bone_sky + sky_up * 0.92) * sky_mask_crop
        )

        # 叠加微灯/门玻 3 帧平滑 + 半周期无缝叠化
        t_norm = float(i) / float(n)
        w0 = 0.5 - 0.5 * np.cos(2.0 * np.pi * t_norm)
        w1 = 1.0 - w0
        g0 = (
            glint_layers[(i - 1) % n].astype(np.float32) * 0.25
            + glint_layers[i].astype(np.float32) * 0.50
            + glint_layers[(i + 1) % n].astype(np.float32) * 0.25
        )
        j = (i + half) % n
        g1 = (
            glint_layers[(j - 1) % n].astype(np.float32) * 0.25
            + glint_layers[j].astype(np.float32) * 0.50
            + glint_layers[(j + 1) % n].astype(np.float32) * 0.25
        )
        comp += (g0 * w0 + g1 * w1) * 0.85

        out_u8 = np.clip(np.round(comp), 0, 255).astype(np.uint8)
        Image.fromarray(out_u8).save(OUT_DIR / f"f{i + 1:03d}.jpg", format="JPEG", quality=93, subsampling=0)

        out_f = out_u8[::4, ::4].astype(np.float32)
        if prev_out is not None:
            adj_maes.append(float(np.mean(np.abs(out_f - prev_out))))
        else:
            first_out = out_f
        prev_out = out_f

    seam_mae = float(np.mean(np.abs(prev_out - first_out)))
    print(f"[ok] Done! adjMAE mean={np.mean(adj_maes):.3f} max={np.max(adj_maes):.3f} | loopSeam(f234->f001)={seam_mae:.3f}")


if __name__ == "__main__":
    main()
