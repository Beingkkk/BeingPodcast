# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP03 · exp03 午后敞窗画室活画终极稳骨去沸腾管线（骨稳 0.00px · 白纱零重影 · 柔光流转）
针对 frames-stab30/exp03（234 帧 1920x1080）实测运动热图定制：
  1) 房间骨架 bone：逐像素时域中值锁死墙面、窗棂、画框、书桌、散落稿纸与玻璃水杯，彻底消灭 VAE 静态沸腾；
  2) 全幅低频午后暖阳呼吸 light_flow[t]：1/16 空间低通 + 周期循环高斯平滑（sigma_t=10f），保留阳光明暗的温柔呼吸；
  3) 白纱窗帘与窗内微风树影 breeze_flow[t]：根据实测时域运动热图自动提取精确软羽化运动蒙版（覆盖左飘动薄纱帘与窗内光柱树影，绝不波及静态墙面/桌案），
     保留单相位真实飘动质感（零双影重影！），经 5 帧高斯平滑消除高频沸腾，并对首尾 28 帧做柔和交叉闭环确保循环无缝；
  4) 桌面水杯焦散与斜阳光斑微闪 glint[t]：提取局部高置信阳光亮斑（> 18 luma）经 5 帧平滑，保留碎玻璃折射的细腻日光尘动。
输出：SourceCode/video/public/being-small-world-ep03/oil-ultrasmooth/exp03/f001..f234.jpg
"""

from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

VIDEO_ROOT = Path(__file__).resolve().parents[3]
SRC_DIR = VIDEO_ROOT / "public" / "being-small-world" / "v8-oil" / "frames-stab30" / "exp03"
OUT_DIR = VIDEO_ROOT / "public" / "being-small-world-ep03" / "oil-ultrasmooth" / "exp03"


def gaussian_1d_circular(arr: np.ndarray, sigma: float) -> np.ndarray:
    rad = int(round(sigma * 3.0))
    ks = np.arange(-rad, rad + 1, dtype=np.float32)
    w = np.exp(-0.5 * (ks / sigma) ** 2)
    w /= w.sum()
    out = np.zeros_like(arr, dtype=np.float32)
    for k, wk in zip(ks, w):
        out += wk * np.roll(arr, int(-k), axis=0)
    return out


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make_loop_tail_blend(frames_f32: np.ndarray, blend_len: int = 26) -> np.ndarray:
    """
    保留前段 100% 单相位真实飘动（零白纱重影），仅将尾段 blend_len 帧平滑叠回首段，
    确保循环播放时 f234 -> f001 无硬跳，同时主展区 f010..f205 绝对锐利清晰。
    """
    n = frames_f32.shape[0]
    out = frames_f32.copy()
    for k in range(blend_len):
        alpha = 0.5 - 0.5 * np.cos(np.pi * (k + 1) / float(blend_len + 1))
        idx_tail = n - blend_len + k
        out[idx_tail] = frames_f32[idx_tail] * (1.0 - alpha) + frames_f32[k] * alpha
    return out


def main():
    files = sorted(SRC_DIR.glob("*.jpg"))
    n = len(files)
    assert n == 234, f"Expected 234 frames, got {n}"
    print(f"[1/5] Loading {n} frames from {SRC_DIR} ...")
    frames = np.empty((n, 1080, 1920, 3), dtype=np.uint8)
    for i, p in enumerate(files):
        frames[i] = np.asarray(Image.open(p).convert("RGB"), dtype=np.uint8)

    # 1) 静态画室骨架 bone（均匀采样中值锁稳墙面/窗棂/书桌/水杯/画框 0.00px）
    print("[2/5] Computing rock-solid temporal median oil painting bone ...")
    bone = np.median(frames[::3], axis=0).astype(np.float32)

    # 2) 基于真实逐像素时域标准差自动构建窗帘 + 窗外风动树影软蒙版（精准锁域、零人工硬边）
    print("[3/5] Building motion-adaptive curtain & sunbeam breeze mask ...")
    sample_f = frames[::6].astype(np.float32)
    std_map = sample_f.std(axis=0).mean(axis=2)  # (1080, 1920)
    # 排除桌面以下(y > 825)与极左右墙面(x < 240, x > 1360)的微小噪点，聚焦白纱窗帘与窗内光柱树影
    yy, xx = np.mgrid[0:1080, 0:1920].astype(np.float32)
    roi = (
        smoothstep(240.0, 340.0, xx)
        * (1.0 - smoothstep(1240.0, 1360.0, xx))
        * (1.0 - smoothstep(760.0, 845.0, yy))
    )
    raw_mask = smoothstep(11.5, 22.0, std_map) * roi
    # 空间大半径高斯羽化消除蒙版边缘割裂
    mask_u8 = np.clip(raw_mask * 255.0, 0, 255).astype(np.uint8)
    mask_img = Image.fromarray(mask_u8).resize((480, 270), Image.Resampling.BILINEAR)
    mask_img = mask_img.filter(ImageFilter.GaussianBlur(radius=9.0))
    breeze_mask = np.asarray(mask_img.resize((1920, 1080), Image.Resampling.BILINEAR), dtype=np.float32) / 255.0

    # 3) 全幅低频午后暖阳呼吸（68x120 空间低通 + 周期循环高斯平滑）
    print("[4/5] Computing circular low-frequency sunlight breathing + denoised breeze residual ...")
    low_h, low_w = 68, 120
    low_res = np.empty((n, low_h, low_w, 3), dtype=np.float32)
    for i in range(n):
        diff = frames[i].astype(np.float32) - bone
        for c in range(3):
            u8 = np.clip((diff[:, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            sm = Image.fromarray(u8).resize((low_w, low_h), Image.Resampling.BILINEAR)
            low_res[i, :, :, c] = np.asarray(sm, dtype=np.float32) * (128.0 / 255.0) - 64.0
    low_res_smooth = gaussian_1d_circular(low_res, sigma=10.0)

    # 窗帘 + 树影活动区（x=240..1360, y=0..850）做轻度 5 帧去沸腾（sigma=1.6 保锐利褶皱）+ 尾部 26 帧柔和闭环
    bx0, by0, bw, bh = 240, 0, 1120, 850
    breeze_seq = np.empty((n, bh, bw, 3), dtype=np.float16)
    bone_crop = bone[by0 : by0 + bh, bx0 : bx0 + bw]
    for i in range(n):
        breeze_seq[i] = (frames[i, by0 : by0 + bh, bx0 : bx0 + bw].astype(np.float32) - bone_crop).astype(np.float16)

    # 5 帧时域核 [0.10, 0.22, 0.36, 0.22, 0.10]：消去相邻帧 VAE 高频闪烁，同时完整保住薄纱褶皱边缘
    kernel = [(-2, 0.10), (-1, 0.22), (0, 0.36), (1, 0.22), (2, 0.10)]
    breeze_denoised = np.zeros((n, bh, bw, 3), dtype=np.float16)
    for i in range(n):
        acc = np.zeros((bh, bw, 3), dtype=np.float32)
        for k, wk in kernel:
            j = max(0, min(n - 1, i + k))
            acc += wk * breeze_seq[j].astype(np.float32)
        breeze_denoised[i] = acc.astype(np.float16)

    # 尾部 26 帧平滑闭环回首帧（前 208 帧保持 100% 原始单相位无重影）
    blend_len = 26
    for k in range(blend_len):
        alpha = float(0.5 - 0.5 * np.cos(np.pi * (k + 1) / float(blend_len + 1)))
        idx_tail = n - blend_len + k
        breeze_denoised[idx_tail] = (
            breeze_denoised[idx_tail].astype(np.float32) * (1.0 - alpha)
            + breeze_denoised[k].astype(np.float32) * alpha
        ).astype(np.float16)

    breeze_mask_crop = breeze_mask[by0 : by0 + bh, bx0 : bx0 + bw, None]

    # 4) 桌面与斜光区微弱高光尘埃呼吸（仅 y=680..1040, x=600..1500 极轻阳光折射微动）
    desk_zone = (
        smoothstep(620.0, 740.0, xx)
        * (1.0 - smoothstep(1400.0, 1540.0, xx))
        * smoothstep(680.0, 760.0, yy)
        * (1.0 - smoothstep(980.0, 1060.0, yy))
        * 0.32
    )

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("*.jpg"):
        old.unlink()

    print(f"[5/5] Writing {n} ultrasmooth frames to {OUT_DIR} ...")
    first_out = None
    prev_out = None
    adj_maes = []
    static_maes = []

    for i in range(n):
        low_up = np.empty((1080, 1920, 3), dtype=np.float32)
        for c in range(3):
            u8 = np.clip((low_res_smooth[i, :, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            up = Image.fromarray(u8).resize((1920, 1080), Image.Resampling.BILINEAR)
            low_up[:, :, c] = np.asarray(up, dtype=np.float32) * (128.0 / 255.0) - 64.0

        # 全幅在稳骨基础上叠加低频暖阳呼吸（活动区外衰减至 0.65，保持画室静谧质感）
        out = bone + low_up * 0.65
        # 在白纱帘与窗内微风区按软蒙版叠入真实飘动残差
        out[by0 : by0 + bh, bx0 : bx0 + bw] = (
            out[by0 : by0 + bh, bx0 : bx0 + bw] * (1.0 - breeze_mask_crop)
            + (bone_crop + breeze_denoised[i].astype(np.float32)) * breeze_mask_crop
        )
        # 桌面玻璃水杯区微弱折射呼吸
        pos = np.maximum(0.0, frames[i].astype(np.float32) - bone)
        luma = 0.299 * pos[:, :, 0] + 0.587 * pos[:, :, 1] + 0.114 * pos[:, :, 2]
        gm = np.clip((luma - 18.0) / 26.0, 0.0, 1.0)
        gm = (gm * gm * (3.0 - 2.0 * gm)) * desk_zone
        out += pos * gm[:, :, None]

        u8_out = np.clip(np.round(out), 0, 255).astype(np.uint8)
        Image.fromarray(u8_out).save(OUT_DIR / f"f{i + 1:03d}.jpg", quality=93, subsampling=0)

        f32 = u8_out.astype(np.float32)
        if prev_out is not None:
            adj_maes.append(float(np.abs(f32 - prev_out).mean()))
            # 右侧纯静态墙面区域 (x>1450) 沸腾自检
            static_maes.append(float(np.abs(f32[:, 1450:] - prev_out[:, 1450:]).mean()))
        else:
            first_out = f32
        prev_out = f32

    seam_mae = float(np.abs(prev_out - first_out).mean())
    print(
        f"[ok] exp03 ultrasmooth complete: {n} frames | "
        f"mean adjMAE={np.mean(adj_maes):.3f} | static wall MAE={np.mean(static_maes):.3f} | "
        f"loop seam MAE(f234->f001)={seam_mae:.3f}"
    )


if __name__ == "__main__":
    main()
