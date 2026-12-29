# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP06 · exp06 暮色暖灯石墙庭院活画终极稳骨去沸腾与无缝闭环管线（骨稳 0.00px · 暮云垂枝柔动 · 暖灯石板光呼吸）
针对 frames-stab30/exp06（234 帧 1920x1080，实测 100% 静态机位 dx=0, dy=0）定制：
  1) 两侧老城石墙、木门窗框、粗木桌与三把曲木椅骨架 bone：逐像素时域中值锁死，彻底消灭 VAE 静态噪点沸腾；
  2) 全幅低频暮色与壁灯暖光呼吸 light_flow[t]：1/16 空间低通 + 周期循环高斯平滑（sigma_t=10f），保留石墙暖灯与蜜金石板温润光感呼吸，f234 -> f001 零跳变；
  3) 上半幅垂枝绿叶与破云杏金暮霞无缝柔动 canopy_flow[t]（y < 430 柔和羽化）：2x2 下采样消高频沸腾 + 周期平滑 + 半周期双相余弦无缝循环，枝叶微风轻拂、首尾接缝 -> 0；
  4) 中下幅暖黄壁灯、远楼琥珀窗火与石板蜜金反光 glint[t]：提取局部高置信暖光微闪（> 15 luma）经 3 帧平滑 + 半周期无缝叠化，保留老城庭院人间灯火呼吸。
输出：SourceCode/video/public/being-small-world-ep06/oil-ultrasmooth/exp06/f001..f234.jpg
"""

from pathlib import Path
import numpy as np
from PIL import Image

BILINEAR = getattr(getattr(Image, "Resampling", Image), "BILINEAR")
BICUBIC = getattr(getattr(Image, "Resampling", Image), "BICUBIC")

VIDEO_ROOT = Path(__file__).resolve().parents[3]
SRC_DIR = VIDEO_ROOT / "public" / "being-small-world" / "v8-oil" / "frames-stab30" / "exp06"
OUT_DIR = VIDEO_ROOT / "public" / "being-small-world-ep06" / "oil-ultrasmooth" / "exp06"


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
    """对称半周期余弦窗双相叠加：时间方向恒向前，首尾无缝闭环。"""
    n = seq.shape[0]
    half = n // 2
    t = np.arange(n, dtype=np.float32) / float(n)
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

    # 1) 静态油画骨架 bone（78 帧均匀采样中值，石墙/木门/粗木桌/曲木椅边缘绝对稳骨 0.00px）
    print("[2/5] Computing rock-solid temporal median oil painting bone ...")
    bone = np.median(frames[::3], axis=0).astype(np.float32)

    # 2) 全幅低频暮色与暖灯呼吸（68x120 空间低通 + 周期循环高斯平滑）
    print("[3/5] Computing circular low-frequency twilight & lantern breathing ...")
    low_h, low_w = 68, 120
    low_res = np.empty((n, low_h, low_w, 3), dtype=np.float32)
    for i in range(n):
        diff = frames[i].astype(np.float32) - bone
        for c in range(3):
            u8 = np.clip((diff[:, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            sm = Image.fromarray(u8).resize((low_w, low_h), BILINEAR)
            low_res[i, :, :, c] = np.asarray(sm, dtype=np.float32) * (128.0 / 255.0) - 64.0
    low_res_smooth = gaussian_1d_circular(low_res, sigma=10.0)

    # 3) 上半幅暮云与垂枝绿叶无缝柔动（y < 430 柔和羽化，严格避开下方石墙木桌骨架）
    print("[4/5] Building seamless twilight canopy & lantern warm glint ...")
    yy, _ = np.mgrid[0:1080, 0:1920].astype(np.float32)
    canopy_mask = 1.0 - smoothstep(320.0, 440.0, yy)
    # 暖灯、远楼窗火与石板蜜金反光区（y = 300..1040）
    glint_zone = smoothstep(280.0, 360.0, yy) * (1.0 - smoothstep(990.0, 1065.0, yy)) * 0.70

    canopy_h, canopy_w = 460, 1920
    canopy_half_h, canopy_half_w = canopy_h // 2, canopy_w // 2
    canopy_seq = np.empty((n, canopy_half_h, canopy_half_w, 3), dtype=np.float32)
    bone_canopy = bone[:canopy_h, :]
    for i in range(n):
        crop = frames[i, :canopy_h, :].astype(np.float32) - bone_canopy
        canopy_seq[i] = crop.reshape(canopy_half_h, 2, canopy_half_w, 2, 3).mean(axis=(1, 3))

    canopy_smooth = gaussian_1d_circular(canopy_seq, sigma=3.5)
    canopy_loop = make_loop_seamless_dual_phase(canopy_smooth)
    canopy_mask_crop = canopy_mask[:canopy_h, :, None]

    # 高置信暖光微闪（剔除 +-15 以下静态噪底）
    glint_layers = np.zeros((n, 1080, 1920, 3), dtype=np.float16)
    for i in range(n):
        pos = np.maximum(0.0, frames[i].astype(np.float32) - bone)
        luma_pos = 0.299 * pos[:, :, 0] + 0.587 * pos[:, :, 1] + 0.114 * pos[:, :, 2]
        m = np.clip((luma_pos - 15.0) / 24.0, 0.0, 1.0)
        m = (m * m * (3.0 - 2.0 * m)) * glint_zone
        glint_layers[i] = (pos * m[:, :, None]).astype(np.float16)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("*.jpg"):
        old.unlink()

    print(f"[5/5] Writing {n} ultrasmooth seamless frames to {OUT_DIR} ...")
    half = n // 2
    first_out = None
    prev_out = None
    adj_maes = []
    wall_bone_maes = []

    for i in range(n):
        glow = np.empty((1080, 1920, 3), dtype=np.float32)
        for c in range(3):
            u8 = np.clip((low_res_smooth[i, :, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            up = Image.fromarray(u8).resize((1920, 1080), BICUBIC)
            glow[:, :, c] = np.asarray(up, dtype=np.float32) * (128.0 / 255.0) - 64.0

        comp = bone + glow * 1.02

        canopy_up = np.empty((canopy_h, canopy_w, 3), dtype=np.float32)
        for c in range(3):
            u8 = np.clip((canopy_loop[i, :, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            up = Image.fromarray(u8).resize((canopy_w, canopy_h), BICUBIC)
            canopy_up[:, :, c] = np.asarray(up, dtype=np.float32) * (128.0 / 255.0) - 64.0
        comp[:canopy_h, :] = comp[:canopy_h, :] * (1.0 - canopy_mask_crop) + (bone_canopy + canopy_up * 0.78) * canopy_mask_crop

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
        comp += (g0 * w0 + g1 * w1) * 0.78

        out_u8 = np.clip(np.round(comp), 0, 255).astype(np.uint8)
        Image.fromarray(out_u8).save(OUT_DIR / f"f{i + 1:03d}.jpg", format="JPEG", quality=93, subsampling=0)

        out_f = out_u8[::4, ::4].astype(np.float32)
        if prev_out is not None:
            adj_maes.append(float(np.mean(np.abs(out_f - prev_out))))
            # 中下老城石墙与木桌骨架带 (y=560..840 -> idx 140..210) 静态稳骨自检
            wall_bone_maes.append(float(np.mean(np.abs(out_f[140:210] - prev_out[140:210]))))
        else:
            first_out = out_f
        prev_out = out_f

    seam_mae = float(np.mean(np.abs(prev_out - first_out)))
    print(
        f"[ok] exp06 ultrasmooth complete: {n} frames | "
        f"adjMAE mean={np.mean(adj_maes):.3f} max={np.max(adj_maes):.3f} | "
        f"wallBone MAE={np.mean(wall_bone_maes):.3f} | loopSeam(f234->f001)={seam_mae:.3f}"
    )


if __name__ == "__main__":
    main()
