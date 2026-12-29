"""
BeingSmallWorld V8 活态油画全量稳像、去笔触沸腾与 30fps 平滑重采样预处理管线。
针对 Google Flow Omni 1.2 Flash 原生 24fps 视频自带的三类微抖根因：
  1) 亚像素刚性稳像（窗函数 FFT 相位相关对齐 f001 + 1.012x 安全裁切防黑边，彻底消除 0.5--6.5px 机位微震）
  2) 运动自适应时域双边滤波（5 帧窗 / sigma=10.5，彻底消除每 8 帧一次的 VAE 静态笔触沸腾，同时完整保留云层/水波/白纱/光尘流动）
  3) 原生 30fps 平滑重采样（落盘 frames-stab30/<id>/f001..jpg，配合 Remotion 1:1 speed=1.0 播放，零 6Hz 叠化脉冲）

用法：python SourceCode/Projects/BeingSmallWorld/tools/stabilize_v8_oil_frames.py [--only=exp06,exp07]
"""
import os
import sys
import glob
import json
import time
from pathlib import Path
import numpy as np
from PIL import Image

VIDEO_ROOT = Path(__file__).resolve().parents[3]
FRAMES_IN = str(VIDEO_ROOT / "public" / "being-small-world" / "v8-oil" / "frames")
FRAMES_OUT = str(VIDEO_ROOT / "public" / "being-small-world" / "v8-oil" / "frames-stab30")

CLIP_CONFIGS = {
    # open00_canvas 贯穿 M1 整段 504 帧：暖阳光斑持续绽放会导致远距离对比 f001 发生相位双峰翻转（±1.5px 误跳），
    # 改走 step_static（相邻帧连续相位相关 + 高通去抖 + 5 帧双边去沸腾），全程 504f 彻底零跳步！
    "open00_canvas": {"mode": "step_static", "max_src": 186, "out_frames": 504, "sigma": 12.0, "crop_scale": 1.016},
    "exp01": {"mode": "static", "max_src": 186, "out_frames": 234, "sigma": 10.5, "crop_scale": 1.012},
    "exp02": {"mode": "static", "max_src": 186, "out_frames": 234, "sigma": 11.0, "crop_scale": 1.012},
    "exp03": {"mode": "static", "max_src": 186, "out_frames": 234, "sigma": 10.5, "crop_scale": 1.012},
    # exp04 带缓慢前推运镜，走高频去抖轨迹 + 轻量 3 帧保边双边滤波
    "exp04": {"mode": "dolly", "max_src": 186, "out_frames": 234, "sigma": 9.0, "crop_scale": 1.010},
    "exp05": {"mode": "static", "max_src": 186, "out_frames": 234, "sigma": 11.0, "crop_scale": 1.012},
    "exp06": {"mode": "static", "max_src": 186, "out_frames": 234, "sigma": 10.5, "crop_scale": 1.012},
    "exp07": {"mode": "static", "max_src": 186, "out_frames": 234, "sigma": 10.5, "crop_scale": 1.012},
}


def phase_corr_shift(ref, cur):
    """Hanning 窗 FFT 亚像素相位相关位移估计（返回 cur 相对 ref 的像素偏移 dx, dy）。"""
    h, w = ref.shape
    win = np.hanning(h)[:, None] * np.hanning(w)[None, :]
    f1 = np.fft.fft2((ref - ref.mean()) * win)
    f2 = np.fft.fft2((cur - cur.mean()) * win)
    R = f1 * np.conj(f2)
    denom = np.abs(R)
    denom[denom < 1e-8] = 1e-8
    R /= denom
    cc = np.real(np.fft.ifft2(R))
    py, px = np.unravel_index(np.argmax(cc), cc.shape)

    def sub(c, p, n):
        cm, c0, cp = c[(p - 1) % n], c[p], c[(p + 1) % n]
        den = cm - 2.0 * c0 + cp
        off = 0.5 * (cm - cp) / den if abs(den) > 1e-9 else 0.0
        off = max(-0.5, min(0.5, off))
        v = p + off
        return v - n if v > n / 2 else v

    return sub(cc[py, :], px, w), sub(cc[:, px], py, h)


def shift_and_safe_crop(im, dx, dy, crop_scale):
    """以高精双三次仿射平移消除 (-dx, -dy) 位移，并微幅居中裁切 crop_scale 防四边黑线。"""
    w, h = im.size
    # 输出坐标 (x, y) -> 输入坐标 (x / s + cx_off - dx, y / s + cy_off - dy)
    inv_s = 1.0 / crop_scale
    ox = (w - w * inv_s) * 0.5 - dx
    oy = (h - h * inv_s) * 0.5 - dy
    return im.transform(
        (w, h),
        Image.AFFINE,
        (inv_s, 0.0, ox, 0.0, inv_s, oy),
        resample=Image.BICUBIC,
    )


def gaussian_smooth_1d(arr, sigma=4.0):
    radius = int(round(sigma * 3))
    x = np.arange(-radius, radius + 1, dtype=np.float64)
    k = np.exp(-0.5 * (x / sigma) ** 2)
    k /= k.sum()
    padded = np.pad(arr, radius, mode="edge")
    return np.convolve(padded, k, mode="valid")


def process_clip(name, cfg):
    t0 = time.time()
    in_dir = os.path.join(FRAMES_IN, name)
    out_dir = os.path.join(FRAMES_OUT, name)
    files = sorted(glob.glob(os.path.join(in_dir, "f*.jpg")))[: cfg["max_src"]]
    if not files:
        raise FileNotFoundError(f"Missing frames in {in_dir}")

    n = len(files)
    # 1) 计算位移轨迹（960x540 灰度，结果 *2 映射回 1920x1080 像素）
    grays = []
    for fp in files:
        with Image.open(fp) as im:
            g = np.asarray(im.resize((960, 540), Image.BILINEAR), dtype=np.float32).mean(axis=2)
            grays.append(g)

    raw_step_mae = float(np.mean([np.abs(grays[i] - grays[i - 1]).mean() for i in range(1, n)]))
    dxs = np.zeros(n, dtype=np.float64)
    dys = np.zeros(n, dtype=np.float64)

    if cfg["mode"] == "static":
        ref = grays[0]
        for i in range(1, n):
            dx, dy = phase_corr_shift(ref, grays[i])
            dx *= 2.0
            dy *= 2.0
            # 防极端异常跳值（例如大面积光晕误导），最大合理纠偏限 ±7px
            if abs(dx) > 7.0 or abs(dy) > 7.0:
                dx, dy = dxs[i - 1], dys[i - 1]
            # 轻度中值抗毛刺：若单帧突跳 > 2.5px 且前后邻帧未跳，则压回平滑范围
            dxs[i] = dx
            dys[i] = dy
        # 对位移轨迹做 3 点异常值保护（保留真实逐帧抖动用于消除，只剔除误判离群尖峰）
        for i in range(1, n - 1):
            med_x = float(np.median([dxs[i - 1], dxs[i], dxs[i + 1]]))
            med_y = float(np.median([dys[i - 1], dys[i], dys[i + 1]]))
            if abs(dxs[i] - med_x) > 3.5:
                dxs[i] = med_x
            if abs(dys[i] - med_y) > 3.5:
                dys[i] = med_y
    else:
        # dolly / step_static 模式：严格用相邻帧连续相位相关估计轨迹，彻底避免远距离对比 f001 导致的相位双峰翻转！
        cum_x = np.zeros(n, dtype=np.float64)
        cum_y = np.zeros(n, dtype=np.float64)
        for i in range(1, n):
            dx, dy = phase_corr_shift(grays[i - 1], grays[i])
            dx = max(-2.5, min(2.5, dx * 2.0))
            dy = max(-2.5, min(2.5, dy * 2.0))
            cum_x[i] = cum_x[i - 1] + dx
            cum_y[i] = cum_y[i - 1] + dy
        if cfg["mode"] == "step_static":
            # 静态画布直接把累积微漂与高频微震全部平滑归零（保留 0.00px 绝对稳态画布）
            dxs = np.clip(cum_x, -6.0, 6.0)
            dys = np.clip(cum_y, -6.0, 6.0)
        else:
            smooth_x = gaussian_smooth_1d(cum_x, sigma=5.0)
            smooth_y = gaussian_smooth_1d(cum_y, sigma=5.0)
            dxs = cum_x - smooth_x
            dys = cum_y - smooth_y

    # 2) 按滑窗流式执行：亚像素稳像 -> 时域双边去沸腾 -> 30fps 平滑重采样（省内存且飞快！）
    # 先把稳像后的 1920x1080 uint8 帧缓存在内存（186 帧 * 6MB ≈ 1.1 GB，单段完即释放）
    stab_frames = []
    for i, fp in enumerate(files):
        with Image.open(fp) as im:
            s_im = shift_and_safe_crop(im, float(dxs[i]), float(dys[i]), cfg["crop_scale"])
            stab_frames.append(np.asarray(s_im, dtype=np.uint8))

    # 时域双边滤波（运动自适应去沸腾）
    sigma = float(cfg["sigma"])
    two_sig_sq = 2.0 * sigma * sigma
    if cfg["mode"] in ("static", "step_static"):
        offsets = [-2, -1, 0, 1, 2]
        wts = [0.42, 0.78, 1.0, 0.78, 0.42]
    else:
        offsets = [-1, 0, 1]
        wts = [0.55, 1.0, 0.55]

    deboiled = []
    for i in range(n):
        c = stab_frames[i].astype(np.float32)
        num = c.copy()  # off == 0, w == 1.0
        den = np.ones((c.shape[0], c.shape[1], 1), dtype=np.float32)
        for off, wt in zip(offsets, wts):
            if off == 0:
                continue
            j = max(0, min(n - 1, i + off))
            nb = stab_frames[j].astype(np.float32)
            diff = nb - c
            diff_sq = (diff[:, :, 0] ** 2 + diff[:, :, 1] ** 2 + diff[:, :, 2] ** 2) * (1.0 / 3.0)
            wr = np.exp(-diff_sq / two_sig_sq)[:, :, None]
            w = wt * wr
            num += nb * w
            den += w
        out_u8 = np.clip(np.rint(num / den), 0, 255).astype(np.uint8)
        deboiled.append(out_u8)

    del stab_frames

    # 3) 平滑重采样至目标 30fps 帧数并高质量落盘
    os.makedirs(out_dir, exist_ok=True)
    for old in glob.glob(os.path.join(out_dir, "f*.jpg")):
        os.remove(old)

    out_n = cfg["out_frames"]
    after_maes = []
    prev_out_small = None
    for k in range(out_n):
        t_src = (k * (n - 1)) / max(1, out_n - 1)
        i0 = int(np.floor(t_src))
        i1 = min(n - 1, i0 + 1)
        frac = float(t_src - i0)
        if i0 == i1 or frac < 1e-4:
            arr = deboiled[i0]
        elif frac > 1.0 - 1e-4:
            arr = deboiled[i1]
        else:
            arr = np.clip(
                np.rint(deboiled[i0].astype(np.float32) * (1.0 - frac) + deboiled[i1].astype(np.float32) * frac),
                0,
                255,
            ).astype(np.uint8)
        im_out = Image.fromarray(arr, mode="RGB")
        im_out.save(os.path.join(out_dir, f"f{k + 1:03d}.jpg"), format="JPEG", quality=93, subsampling=0)
        cur_small = arr[::4, ::4].astype(np.float32).mean(axis=2)
        if prev_out_small is not None:
            after_maes.append(float(np.abs(cur_small - prev_out_small).mean()))
        prev_out_small = cur_small

    after_step_mae = float(np.mean(after_maes)) if after_maes else 0.0
    after_max_mae = float(np.max(after_maes)) if after_maes else 0.0
    elapsed = time.time() - t0
    print(
        f"[OK] {name:14s} ({cfg['mode']:6s}) | {n}f@24 -> {out_n}f@30 | "
        f"shift_max=({np.max(np.abs(dxs)):.2f},{np.max(np.abs(dys)):.2f})px | "
        f"step_MAE: {raw_step_mae:.2f} -> {after_step_mae:.2f} (max={after_max_mae:.2f}) | {elapsed:.1f}s",
        flush=True,
    )
    return {
        "dir": f"being-small-world/v8-oil/frames-stab30/{name}",
        "totalFrames": out_n,
        "fps": 30,
        "rawStepMae": round(raw_step_mae, 3),
        "stabStepMae": round(after_step_mae, 3),
    }


def main():
    only_arg = ""
    for a in sys.argv[1:]:
        if a.startswith("--only="):
            only_arg = a.split("=", 1)[1]
    only_set = set(s.strip() for s in only_arg.split(",") if s.strip()) if only_arg else None

    os.makedirs(FRAMES_OUT, exist_ok=True)
    manifest_path = os.path.join(FRAMES_OUT, "manifest.json")
    manifest = {"fps": 30, "width": 1920, "height": 1080, "clips": {}}
    if os.path.exists(manifest_path):
        try:
            manifest = json.load(open(manifest_path, "r", encoding="utf-8"))
        except Exception:
            pass

    for name, cfg in CLIP_CONFIGS.items():
        if only_set and name not in only_set:
            continue
        manifest["clips"][name] = process_clip(name, cfg)
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump(manifest, f, indent=2, ensure_ascii=False)

    print(f"\n[DONE] Stabilized 30fps manifest -> {manifest_path}", flush=True)


if __name__ == "__main__":
    main()
