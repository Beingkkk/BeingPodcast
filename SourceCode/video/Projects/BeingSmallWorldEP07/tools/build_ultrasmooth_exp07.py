# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP07 · exp07 清晨石堤与翡翠早潮活画终极稳骨去沸腾与无缝闭环管线（石堤远城 0.00px 稳骨 · 朝霞轻息 · 早潮碎金无缝微漾）
针对 frames-stab30/exp07（234 帧 1920x1080，静态机位，原 adjMAE=3.427, seam=19.717）定制：
  1) 玄武岩老石堤（左下斜伸多边形）、远景水城建筑与天际线 bone：逐像素时域中值锁死，彻底消灭 VAE 静态噪点沸腾；
  2) 全幅低频晨光呼吸 light_flow[t]：1/16 空间低通 + 周期循环高斯平滑（sigma_t=10f），保留海天破晓温润光感呼吸，f234 -> f001 零跳变；
  3) 上半幅朝霞云卷无缝柔动 sky_flow[t]（y < 305 柔和羽化，严格避开远城建筑 y=305..445）：2x2 去噪 + 周期平滑 + 半周期双相余弦无缝循环；
  4) 海面与堤脚早潮浪花无缝涌动 water_flow[t]（y > 445 且严格扣空左下玄武岩石堤多边形）：2x2 下采样消高频沸腾 + 周期平滑（sigma_t=2.4f）+ 半周期双相余弦无缝循环，既留住潮汐浪花与翡翠珊瑚碎波，又让首尾接缝 -> 0；
  5) 水面高置信碎金/白沫波光 glint[t]：提取局部高置信亮峰（> 14 luma）经 3 帧平滑 + 半周期无缝叠化。
输出：SourceCode/video/public/being-small-world-ep07/oil-ultrasmooth/exp07/f001..f234.jpg
"""

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BILINEAR = getattr(getattr(Image, "Resampling", Image), "BILINEAR")
BICUBIC = getattr(getattr(Image, "Resampling", Image), "BICUBIC")

VIDEO_ROOT = Path(__file__).resolve().parents[3]
SRC_DIR = VIDEO_ROOT / "public" / "being-small-world" / "v8-oil" / "frames-stab30" / "exp07"
OUT_DIR = VIDEO_ROOT / "public" / "being-small-world-ep07" / "oil-ultrasmooth" / "exp07"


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


def build_pier_mask(h: int = 1080, w: int = 1920) -> np.ndarray:
    """精确覆盖左下斜伸玄武岩石堤主体（含 22px 软羽化边界），保护岩石雕塑笔触 0.00px 稳骨。"""
    img = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(img)
    # 基于 exp07/f001.jpg 实测石堤轮廓坐标（1920x1080）
    poly = [
        (0, 785),
        (765, 515),
        (985, 520),
        (1005, 625),
        (915, 725),
        (745, 865),
        (605, 1080),
        (0, 1080),
    ]
    draw.polygon(poly, fill=255)
    blurred = img.filter(ImageFilter.GaussianBlur(radius=22))
    return np.asarray(blurred, dtype=np.float32) / 255.0


def main():
    files = sorted(SRC_DIR.glob("*.jpg"))
    n = len(files)
    assert n == 234, f"Expected 234 frames, got {n}"
    print(f"[1/5] Loading {n} frames from {SRC_DIR} ...")
    frames = np.empty((n, 1080, 1920, 3), dtype=np.uint8)
    for i, p in enumerate(files):
        frames[i] = np.asarray(Image.open(p).convert("RGB"), dtype=np.uint8)

    # 1) 静态油画骨架 bone（78 帧均匀采样中值，石堤与远景水城绝对稳骨 0.00px）
    print("[2/5] Computing rock-solid temporal median oil painting bone ...")
    bone = np.median(frames[::3], axis=0).astype(np.float32)

    # 2) 全幅低频海天晨光呼吸（68x120 空间低通 + 周期循环高斯平滑）
    print("[3/5] Computing circular low-frequency coastal dawn breathing ...")
    low_h, low_w = 68, 120
    low_res = np.empty((n, low_h, low_w, 3), dtype=np.float32)
    for i in range(n):
        diff = frames[i].astype(np.float32) - bone
        for c in range(3):
            u8 = np.clip((diff[:, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            sm = Image.fromarray(u8).resize((low_w, low_h), BILINEAR)
            low_res[i, :, :, c] = np.asarray(sm, dtype=np.float32) * (128.0 / 255.0) - 64.0
    low_res_smooth = gaussian_1d_circular(low_res, sigma=10.0)

    # 3) 空间掩码：上方朝霞(y < 305) / 远城绝对稳骨(y=305..445) / 海面浪花(y > 445 且排除石堤)
    print("[4/5] Building seamless dawn sky drift, tidal wave flow & pearl-gold glint ...")
    yy, _ = np.mgrid[0:1080, 0:1920].astype(np.float32)
    pier_mask = build_pier_mask(1080, 1920)
    sky_mask = 1.0 - smoothstep(235.0, 315.0, yy)
    water_mask = smoothstep(435.0, 495.0, yy) * (1.0 - pier_mask * 0.96)
    glint_zone = smoothstep(455.0, 535.0, yy) * (1.0 - pier_mask * 0.85) * 0.72

    # 朝霞缓漂（y=0..330，2x2 去噪）
    sky_h, sky_w = 330, 1920
    sky_seq = np.empty((n, sky_h // 2, sky_w // 2, 3), dtype=np.float32)
    bone_sky = bone[:sky_h, :]
    for i in range(n):
        crop = frames[i, :sky_h, :].astype(np.float32) - bone_sky
        sky_seq[i] = crop.reshape(sky_h // 2, 2, sky_w // 2, 2, 3).mean(axis=(1, 3))
    sky_loop = make_loop_seamless_dual_phase(gaussian_1d_circular(sky_seq, sigma=4.0))
    sky_mask_crop = sky_mask[:sky_h, :, None]

    # 海面早潮与浪花无缝涌动（y=420..1080，2x2 去噪）
    wat_y0 = 420
    wat_h, wat_w = 1080 - wat_y0, 1920
    wat_seq = np.empty((n, wat_h // 2, wat_w // 2, 3), dtype=np.float32)
    bone_wat = bone[wat_y0:, :]
    for i in range(n):
        crop = frames[i, wat_y0:, :].astype(np.float32) - bone_wat
        wat_seq[i] = crop.reshape(wat_h // 2, 2, wat_w // 2, 2, 3).mean(axis=(1, 3))
    wat_loop = make_loop_seamless_dual_phase(gaussian_1d_circular(wat_seq, sigma=2.5))
    wat_mask_crop = water_mask[wat_y0:, :, None]

    # 高置信碎金波光与浪沫（剔除 14 以下静态噪底）
    glint_layers = np.zeros((n, 1080, 1920, 3), dtype=np.float16)
    for i in range(n):
        pos = np.maximum(0.0, frames[i].astype(np.float32) - bone)
        luma_pos = 0.299 * pos[:, :, 0] + 0.587 * pos[:, :, 1] + 0.114 * pos[:, :, 2]
        m = np.clip((luma_pos - 14.0) / 24.0, 0.0, 1.0)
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
    pier_bone_maes = []
    city_bone_maes = []

    for i in range(n):
        glow = np.empty((1080, 1920, 3), dtype=np.float32)
        for c in range(3):
            u8 = np.clip((low_res_smooth[i, :, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            up = Image.fromarray(u8).resize((1920, 1080), BICUBIC)
            glow[:, :, c] = np.asarray(up, dtype=np.float32) * (128.0 / 255.0) - 64.0

        comp = bone + glow * 0.92

        sky_up = np.empty((sky_h, sky_w, 3), dtype=np.float32)
        for c in range(3):
            u8 = np.clip((sky_loop[i, :, :, c] + 64.0) * (255.0 / 128.0), 0, 255).astype(np.uint8)
            up = Image.fromarray(u8).resize((sky_w, sky_h), BICUBIC)
            sky_up[:, :, c] = np.asarray(up, dtype=np.float32) * (128.0 / 255.0) - 64.0
        comp[:sky_h, :] = comp[:sky_h, :] * (1.0 - sky_mask_crop) + (bone_sky + sky_up * 0.62) * sky_mask_crop

        wat_up = np.empty((wat_h, wat_w, 3), dtype=np.float32)
        for c in range(3):
            u8 = np.clip((wat_loop[i, :, :, c] + 96.0) * (255.0 / 192.0), 0, 255).astype(np.uint8)
            up = Image.fromarray(u8).resize((wat_w, wat_h), BICUBIC)
            wat_up[:, :, c] = np.asarray(up, dtype=np.float32) * (192.0 / 255.0) - 96.0
        comp[wat_y0:, :] = comp[wat_y0:, :] * (1.0 - wat_mask_crop) + (bone_wat + wat_up * 0.72) * wat_mask_crop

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
        comp += (g0 * w0 + g1 * w1) * 0.68

        out_u8 = np.clip(np.round(comp), 0, 255).astype(np.uint8)
        Image.fromarray(out_u8).save(OUT_DIR / f"f{i + 1:03d}.jpg", format="JPEG", quality=93, subsampling=0)

        out_f = out_u8[::4, ::4].astype(np.float32)
        if prev_out is not None:
            adj_maes.append(float(np.mean(np.abs(out_f - prev_out))))
            # 远景水城带 (y=320..420 -> idx 80..105)
            city_bone_maes.append(float(np.mean(np.abs(out_f[80:105] - prev_out[80:105]))))
            # 左下玄武岩石堤骨架带 (y=720..1000, x=0..560 -> idx 180..250, 0..140)
            pier_bone_maes.append(float(np.mean(np.abs(out_f[180:250, :140] - prev_out[180:250, :140]))))
        else:
            first_out = out_f
        prev_out = out_f

    seam_mae = float(np.mean(np.abs(prev_out - first_out)))
    print(
        f"[ok] Done! adjMAE_mean={np.mean(adj_maes):.3f}, adjMAE_max={np.max(adj_maes):.3f}, "
        f"cityBoneMAE={np.mean(city_bone_maes):.3f}, pierBoneMAE={np.mean(pier_bone_maes):.3f}, loopSeam={seam_mae:.3f}"
    )


if __name__ == "__main__":
    main()
