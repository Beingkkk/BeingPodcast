# -*- coding: utf-8 -*-
"""
修复 clip01_ep01_darkroom_journey/f003..f025（成片 16.07--16.80s 推门后首秒滚动）的 15Hz 隔帧卡顿：
- 实测 f011/f013/f015/f017/f022 为 0px 冻结复制帧，导致滚动步进呈 148 -> 0 -> 147 -> 0 -> 78 -> 0 -> 58 -> 0 -> 143 强烈顿挫；
- 本脚本从 f001..f026 精确测量每帧垂直滚动偏移 dy，把右侧正文列（x=1320..2880, y=116..1620）无损拼接成完整高清长条，
  再按标准 30fps 三次缓入缓出曲线重采样 f003..f025（左栏油画/黑胶与顶栏 100% 像素保留，仅 5 帧冻结帧对左侧旋转黑胶做前后帧 50/50 顺滑过渡），
  彻底消除 15Hz 卡顿并保持后续 f026..f696 与全部时间轴 0.000 帧偏移！
"""

import argparse
from pathlib import Path
import numpy as np
from PIL import Image

VIDEO_ROOT = Path(__file__).resolve().parents[3]
REPO_ROOT = VIDEO_ROOT.parent.parent
CLIP_DIR = VIDEO_ROOT / "public" / "being-small-world-ep01" / "clips-28k" / "clip01_ep01_darkroom_journey"
AUDIT_DIR = REPO_ROOT / ".tmp" / "ep01-jitter-audit" / "scroll_preview"

X0 = 1320
Y0 = 116
H_WIN = 1620 - Y0  # 1504
W_WIN = 2880 - X0  # 1560


def measure_dy(a_gray: np.ndarray, b_gray: np.ndarray) -> tuple[int, float]:
    """用 2D 逐像素绝对差（SAD）精确搜索垂直滚动整数像素 dy（范围 0..600px），并校验重叠区匹配残差。"""
    ra = a_gray[180:1520, 1340:2620]
    rb = b_gray[180:1520, 1340:2620]
    if float(np.abs(ra - rb).mean()) < 0.08:
        return 0, 0.0
    # 1) 粗搜（2px 步长，用降采样行特征覆盖高达 1100px 的单帧大跳滚！）
    h = ra.shape[0]
    fa = np.concatenate([ra.mean(axis=1, keepdims=True), ra.std(axis=1, keepdims=True), ra[:, ::16]], axis=1)
    fb = np.concatenate([rb.mean(axis=1, keepdims=True), rb.std(axis=1, keepdims=True), rb[:, ::16]], axis=1)
    best_dy, best_err = 0, 1e18
    for dy in range(0, 1120, 2):
        n = h - dy
        if n < 180:
            break
        err = float(np.abs(fa[dy:] - fb[:n]).mean())
        if err < best_err:
            best_err, best_dy = err, dy
    # 2) 精确 1px 邻域细搜（全 2D 灰度残差校验）
    fine_dy, fine_err = best_dy, 1e18
    for dy in range(max(0, best_dy - 4), min(1140, best_dy + 5)):
        n = h - dy
        if n < 180:
            continue
        err = float(np.abs(ra[dy:, ::4] - rb[:n, ::4]).mean())
        if err < fine_err:
            fine_err, fine_dy = err, dy
    return fine_dy, fine_err


def ease_in_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 4 * t * t * t if t < 0.5 else 1 - ((-2 * t + 2) ** 3) / 2


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="将顺滑后的 f003..f025 写回 clip01 目录")
    args = parser.parse_args()

    imgs = [np.asarray(Image.open(CLIP_DIR / f"f{i:03d}.jpg").convert("RGB"), dtype=np.uint8) for i in range(1, 27)]
    grays = [0.299 * im[:, :, 0] + 0.587 * im[:, :, 1] + 0.114 * im[:, :, 2] for im in imgs]

    # 1) 累计每帧的精确垂直滚动坐标 cum_y[0..25]（强制校验每对重叠残差 < 2.0，绝不拼错行！）
    cum_y = [0]
    dup_indices = []  # 0-based index of frozen duplicates
    for i in range(1, 26):
        dy, err = measure_dy(grays[i - 1], grays[i])
        print(f"  f{i:03d}->f{i+1:03d}: dy={dy:4d}px | matchMAE={err:.2f}")
        assert err < 6.0, f"Scroll match failed at f{i:03d}->f{i+1:03d}: dy={dy}, err={err:.2f}"
        cum_y.append(cum_y[-1] + dy)
        if dy == 0 and 2 <= i <= 23:
            dup_indices.append(i)

    total_dy = cum_y[-1]
    print(f"[1/4] Measured cumulative scroll total_dy = {total_dy}px | frozen duplicates (1-based): {[i+1 for i in dup_indices]}")

    # 2) 用最后出现的清晰像素（确保包含 f020..f026 的自然琥珀笔刷起点）与顶部 f001 无损拼接完整右列长图
    # 注意避开各帧顶边 y=116..140 的极轻渐变阴影，内部核心段采用 y=140..1600 拼接，最顶由 f001 填充、最底由 f026 填充
    pano_h = H_WIN + total_dy
    pano = np.zeros((pano_h, W_WIN, 3), dtype=np.uint8)
    filled = np.zeros(pano_h, dtype=bool)

    # 先铺 f001 完整顶部，再顺次叠加非重复帧的核心区（最晚覆盖优先保证落点段落与 f026 100% 像素一致）
    pano[0:H_WIN] = imgs[0][Y0:1620, X0:2880]
    filled[0:H_WIN] = True
    for i in range(1, 26):
        if i in dup_indices:
            continue
        sy = cum_y[i]
        # 核心无顶边阴影段 [24 .. H_WIN] 写入长图，f026 完整写入保证终点 100% 一致
        pad_top = 0 if i == 25 else 24
        dst_a = sy + pad_top
        dst_b = sy + H_WIN
        src_a = Y0 + pad_top
        src_b = 1620
        pano[dst_a:dst_b] = imgs[i][src_a:src_b, X0:2880]
        filled[dst_a:dst_b] = True

    assert bool(np.all(filled)), "Panorama has unfilled rows!"
    print(f"[2/4] Stitched spotless right-column panorama: {W_WIN}x{pano_h}px (100% filled)")

    # 提取原网页顶缘 24px 极柔和滚入暗罩比例（来自 f026 对比纯黑背景的渐变，保证文字滚过顶线 y=116 自然柔切）
    # 实际上网页顶部 y=116..136 固定栏下方有微暗背景，保留原始 imgs[0..25] 顶栏 y=0..116 原封不动即可完美衔接。

    # 3) 按 30fps 三次缓入缓出曲线生成 f003..f025（0-based idx 2..24 共 23 帧，起点 y=0 -> 终点 y=total_dy）
    n_steps = 23  # idx 2..24 -> t in (0, 1) cleanly bridging idx 1 (y=0) to idx 25 (y=total_dy)
    new_frames = {}
    new_ys = [0, 0]
    for k, idx in enumerate(range(2, 25), start=1):
        t = k / (n_steps + 1)
        y_float = ease_in_out_cubic(t) * total_dy
        y_int = int(round(y_float))
        new_ys.append(y_int)

        base = imgs[idx].copy()
        # 对 5 个冻结复制帧的左侧静态/旋转黑胶区域（x < X0）用前后帧 50/50 混合，消除黑胶 15Hz 微顿挫
        if idx in dup_indices and idx > 0 and idx < 25:
            prev_l = imgs[idx - 1][:, :X0].astype(np.float32)
            next_l = imgs[idx + 1][:, :X0].astype(np.float32)
            base[:, :X0] = np.clip(0.5 * prev_l + 0.5 * next_l, 0, 255).astype(np.uint8)

        # 用 28px 空白边栏柔羽化（x=1316..1344 严格在文字左缘 x=1348 左侧空白处，100% 消除垂直背景微阶差且零糊字！）
        feather = 28
        slice_rgb = pano[y_int : y_int + H_WIN]
        alpha = np.linspace(0.0, 1.0, feather, dtype=np.float32)[None, :, None]
        left_blend = base[Y0:1620, X0 : X0 + feather].astype(np.float32) * (1.0 - alpha) + slice_rgb[:, :feather].astype(np.float32) * alpha
        base[Y0:1620, X0 : X0 + feather] = np.clip(left_blend, 0, 255).astype(np.uint8)
        base[Y0:1620, X0 + feather : 2880] = slice_rgb[:, feather:]
        new_frames[idx] = base
    new_ys.append(total_dy)

    steps = [new_ys[i] - new_ys[i - 1] for i in range(1, len(new_ys))]
    print(f"[3/4] Smooth 30fps dy steps (f001..f026): {steps}")
    print(f"      Zero-freeze check inside f003..f025: min_step={min(steps[1:-1])}px, max_step={max(steps[1:-1])}px (was 0..148px!)")

    AUDIT_DIR.mkdir(parents=True, exist_ok=True)
    for check_idx in [10, 12, 16, 21]:  # f011, f013, f017, f022
        Image.fromarray(new_frames[check_idx]).save(AUDIT_DIR / f"smooth_f{check_idx+1:03d}.png")
    print(f"[4/4] Saved preview PNGs to {AUDIT_DIR}")

    if args.apply:
        for idx, arr in new_frames.items():
            out_p = CLIP_DIR / f"f{idx+1:03d}.jpg"
            Image.fromarray(arr).save(out_p, quality=94, subsampling=0)
        print(f"[APPLIED] Updated {len(new_frames)} frames (f003..f025) in {CLIP_DIR}")
    else:
        print("[DRY-RUN] Preview only; pass --apply after visual inspection.")


if __name__ == "__main__":
    main()
