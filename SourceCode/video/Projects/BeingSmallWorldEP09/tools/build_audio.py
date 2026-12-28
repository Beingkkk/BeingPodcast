# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP09（9:16 视频号主版 · 96.5s 穹顶绿茵与长风破晓温润终混版）· 单轨 48kHz 离线预混与平滑能量/声波时间轴生成器
100% 声学同调《只要还在场》（90 BPM，D 小调 → F 大调，钢琴 + 独奏大提琴 + 宏大后摇弦乐）与 EP.09 原生配乐《Vast Open Field》（80 BPM，D 小调 → F 大调）及原声干声 S03 / S05：
  - 亲耳听检排雷并全谷底精准衔接，全程零冷切、零哼唱泄露、零前句残响：
    * ACT 1 + 2A (0.00..18.80s): 100% 完整原生钢琴与独奏大提琴前奏（0.00..18.80s，5.0s 大提琴入场，18.80s 自然落入 -30.7 dB 深谷底，严避 18.94s 人声起唱）
    * ACT 2B-欢迎语 (18.92..20.85s): 复用 300--4500Hz 人声核心频段对齐的「欢迎收听 Being 的声场。」
    * ACT 2B-静读底乐 (20.85..41.30s，20.45s): 取原曲最纯洁的原生钢琴与独奏大提琴前奏 (0.00..18.50s 丝绒拼接 0.40..5.60s，100% 零人声零鼓点) 经 3.2kHz 丝绒低通托底，稳托压轴终段 S05-P03 完整两句静读
    * ACT 3 44.58s 一刀不剪直通 (41.40..85.98s): 原曲 Pre-Chorus 1 → 完整 Chorus 1 → 空灵后摇余韵 (84.32..128.90s)：
      - 41.40s 黑胶落针（原曲 84.32s -23.3dB 谷底，以 0.25s 高通柔化滤净上段低频尾震）->「我也曾把那盏灯关掉 / 却看见远处微光在闪耀」
      - 48.44s（原曲 91.36s -24.6dB 呼吸谷底）紧接「把那盏灯关掉」点开真实「熄灯听画」->「风起时，天色将破晓」-> 96.24s (-33.3dB) 屏息与定音鼓抬升
      - 54.80s（原曲 97.72s Chorus 1 爆发重拍）破框绽放第二境《雨夜绿茵 · 孤光守望》->「只要还在场，心跳依然滚烫 / 任凭夜色漫长，眼里有光」
      - 66.22s（原曲 109.14s）顺长风刮刀溶入第三境《长风破晓 · 晨光旷野》->「所有沉默的守望，终会照亮 / 就算世界说不行，心仍坦荡 / 长风万里，我们还站在场上」
      - 81.28s（原曲 124.20s）标尺收束闭环启动 -> 83.03..85.98s（最后 2.95s 后摇余韵）施加渐深丝绒低通落潮 (11.2kHz -> 880Hz)
    * ACT 4 品牌终章真实纯器乐尾奏 (83.20..96.50s，13.30s): 以 2.65s 丝绒交叉淡化无痕溶入同调 (D 小调 / F 大调) EP.09 原生配乐《Vast Open Field》纯钢琴 + 清亮延音吉他尾奏 (185.00..198.70s)，自然归静收幕！
"""

import json
import math
import wave
from pathlib import Path
from typing import Optional

import numpy as np

SR = 48000
FPS = 30
TOTAL_SEC = 96.50
TOTAL_SAMPLES = int(round(TOTAL_SEC * SR))
TOTAL_FRAMES = int(round(TOTAL_SEC * FPS))  # 2895f

ROOT = Path(__file__).resolve().parents[3]
EP09_PODCAST_DIR = ROOT.parent / "episodes" / "ep-09-still-on-the-pitch"
EP01_RES = ROOT / "Projects" / "BeingSmallWorldEP01" / "resource"
EP09_DIR = ROOT / "Projects" / "BeingSmallWorldEP09"
EP09_RES = EP09_DIR / "resource"

SONG_WAV = EP09_RES / "audio" / "theme-song-48k.wav"
BGM_WAV = EP09_RES / "audio" / "bgm-48k.wav"
DRY_S03_WAV = EP09_PODCAST_DIR / "tts" / "S03.wav"
DRY_S05_WAV = EP09_PODCAST_DIR / "tts" / "S05.wav"
WELCOME_WAV = EP01_RES / "vo_welcome" / "S01.wav"
WELCOME_META = EP01_RES / "vo_welcome" / "S01.meta.json"
OUTRO_WAV = EP01_RES / "vo" / "S01.wav"
OUTRO_META = EP01_RES / "vo" / "S01.meta.json"
OUTRO_WORDS = EP01_RES / "vo" / "S01.json"

OUT_WAV = ROOT / "public" / "being-small-world-ep09" / "audio" / "master-mix-ep09.wav"
OUT_CUES = EP09_DIR / "src" / "audio-cues.ts"


def read_wav_stereo(path: Path, target_sr: int = SR) -> np.ndarray:
    with wave.open(str(path), "rb") as w:
        sr = w.getframerate()
        ch = w.getnchannels()
        sw = w.getsampwidth()
        n = w.getnframes()
        raw = w.readframes(n)
    if sw != 2:
        raise ValueError(f"Unsupported sample width {sw} in {path}")
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    stereo = arr.reshape(-1, 2) if ch == 2 else np.stack([arr, arr], axis=1)
    if sr == target_sr:
        return stereo.copy()
    n_in = stereo.shape[0]
    n_out = int(round(n_in * float(target_sr) / float(sr)))
    out = np.empty((n_out, 2), dtype=np.float32)
    for c in range(2):
        spec = np.fft.rfft(stereo[:, c].astype(np.float64))
        n_fft_out = n_out // 2 + 1
        spec_out = np.zeros(n_fft_out, dtype=np.complex128)
        copy_bins = min(len(spec), n_fft_out)
        spec_out[:copy_bins] = spec[:copy_bins]
        out[:, c] = (np.fft.irfft(spec_out, n=n_out) * (float(n_out) / float(n_in))).astype(np.float32)
    return out


def write_wav_pcm16(path: Path, stereo: np.ndarray, sr: int = SR) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(stereo, -1.0, 1.0)
    pcm = np.round(clipped * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def slice_sec(arr: np.ndarray, start_s: float, end_s: float, sr: int = SR) -> np.ndarray:
    s0 = max(0, int(round(start_s * sr)))
    s1 = min(len(arr), int(round(end_s * sr)))
    return arr[s0:s1].copy()


def xfade_equal_power(a: np.ndarray, b: np.ndarray, fade_s: float, sr: int = SR) -> np.ndarray:
    n = min(int(round(fade_s * sr)), len(a), len(b))
    if n <= 0:
        return np.concatenate([a, b], axis=0)
    t = np.linspace(0.0, math.pi / 2.0, n, dtype=np.float32)[:, None]
    mid = a[-n:] * np.cos(t) + b[:n] * np.sin(t)
    return np.concatenate([a[:-n], mid, b[n:]], axis=0)


def active_rms(stereo: np.ndarray, thresh: float = 0.012) -> float:
    mono = 0.5 * (stereo[:, 0] + stereo[:, 1])
    win = int(SR * 0.05)
    n_win = len(mono) // win
    if n_win == 0:
        return float(np.sqrt(np.mean(mono ** 2) + 1e-12))
    blocks = mono[: n_win * win].reshape(n_win, win)
    rms_per = np.sqrt(np.mean(blocks ** 2, axis=1))
    mask = rms_per > thresh
    if not np.any(mask):
        return float(np.sqrt(np.mean(mono ** 2) + 1e-12))
    return float(np.sqrt(np.mean(blocks[mask] ** 2)))


def warm_eq(stereo: np.ndarray, presence_cut_db: float = -1.8, lp_hz: Optional[float] = None, hp_hz: float = 42.0) -> np.ndarray:
    """轻柔暗房母带 EQ：保留钢琴、大提琴、清透男女声与后摇吉他光泽，轻驯交响高频峰刺。"""
    n = len(stereo)
    if n < 64:
        return stereo.copy()
    fr = np.fft.rfftfreq(n, 1.0 / SR)
    eq = 1.0 / np.sqrt(1.0 + (hp_hz / np.maximum(fr, 1.0)) ** 4)
    if presence_cut_db != 0.0:
        eq *= 10.0 ** ((presence_cut_db * np.exp(-0.5 * ((np.log2(np.maximum(fr, 20.0) / 3400.0)) / 0.85) ** 2)) / 20.0)
    if lp_hz is not None:
        eq *= 1.0 / np.sqrt(1.0 + (fr / lp_hz) ** 2)
    out = np.empty_like(stereo)
    for c in range(2):
        out[:, c] = np.fft.irfft(np.fft.rfft(stereo[:, c].astype(np.float64)) * eq, n=n).astype(np.float32)
    return out


def smoothstep(a: float, b: float, x: float) -> float:
    if b <= a:
        return 1.0 if x >= b else 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def place_add(dst: np.ndarray, clip: np.ndarray, dst_sec: float, fade_in_s: float = 0.0, fade_out_s: float = 0.0, gain: float = 1.0):
    s0 = int(round(dst_sec * SR))
    n = len(clip)
    env = np.ones(n, dtype=np.float32)
    fi = int(round(fade_in_s * SR))
    fo = int(round(fade_out_s * SR))
    if fi > 1:
        fi = min(fi, n)
        env[:fi] *= np.sin(np.linspace(0.0, math.pi / 2.0, fi, dtype=np.float32))
    if fo > 1:
        fo = min(fo, n)
        env[-fo:] *= np.sin(np.linspace(math.pi / 2.0, 0.0, fo, dtype=np.float32))
    scaled = clip * (env[:, None] * float(gain))

    dst_s = max(0, s0)
    src_s = max(0, -s0)
    copy_len = min(n - src_s, len(dst) - dst_s)
    if copy_len > 0:
        dst[dst_s : dst_s + copy_len] += scaled[src_s : src_s + copy_len]


def add_felt_piano_note(sfx: np.ndarray, start_sec: float, freq_hz: float, gain: float, pan: float = 0.0, dur_sec: float = 1.45):
    """温暖清透的 D 小调 / F 大调毡面钢琴轻点单音（与原曲钢琴分解和弦及大提琴自然融合）。"""
    s0 = int(round(start_sec * SR))
    n = int(round(dur_sec * SR))
    t = np.arange(n, dtype=np.float32) / SR
    pan_l = math.cos(((pan + 1.0) * math.pi) / 4.0)
    pan_r = math.sin(((pan + 1.0) * math.pi) / 4.0)
    d1 = int(round(0.023 * SR))
    d2 = int(round(0.037 * SR))

    atk_n = int(round(0.012 * SR))
    atk = np.ones(n, dtype=np.float32)
    atk[:atk_n] = 0.5 - 0.5 * np.cos(np.linspace(0.0, math.pi, atk_n, dtype=np.float32))

    tail_n = int(round(0.16 * SR))
    tail = np.ones(n, dtype=np.float32)
    tail[-tail_n:] = np.linspace(1.0, 0.0, tail_n, dtype=np.float32)

    partials = [
        (1.0, 1.00, 2.3),
        (2.0006, 0.34, 4.2),
        (3.0018, 0.10, 6.8),
        (4.005, 0.025, 10.5),
    ]
    sig = np.zeros(n, dtype=np.float32)
    for mult, amp, dec in partials:
        sig += amp * np.sin(2.0 * math.pi * freq_hz * mult * t) * np.exp(-t * dec)
    sig += 0.12 * np.sin(2.0 * math.pi * (freq_hz * 0.5) * t) * np.exp(-t * 28.0)
    val = sig * atk * tail * float(gain)

    def _add(offset: int, arr_l: np.ndarray, arr_r: np.ndarray):
        ds = max(0, s0 + offset)
        ss = max(0, -(s0 + offset))
        cl = min(n - ss, len(sfx) - ds)
        if cl > 0:
            sfx[ds : ds + cl, 0] += arr_l[ss : ss + cl]
            sfx[ds : ds + cl, 1] += arr_r[ss : ss + cl]

    _add(0, val * pan_l, val * pan_r)
    _add(d1, val * pan_r * 0.24, val * pan_l * 0.24)
    _add(d2, val * 0.12, val * 0.12)


def speech_band_rms(stereo: np.ndarray, sr: int = SR, lo: float = 300.0, hi: float = 4500.0) -> float:
    mono = 0.5 * (stereo[:, 0] + stereo[:, 1]).astype(np.float64)
    if len(mono) < 64:
        return 1e-6
    freqs = np.fft.rfftfreq(len(mono), 1.0 / sr)
    spec = np.fft.rfft(mono)
    mask = (freqs >= lo) & (freqs <= hi)
    filtered = np.fft.irfft(spec * mask, n=len(mono))
    win = int(sr * 0.05)
    n_win = len(filtered) // win
    if n_win == 0:
        return float(np.sqrt(np.mean(filtered ** 2) + 1e-12))
    blocks = filtered[: n_win * win].reshape(n_win, win)
    rms_per = np.sqrt(np.mean(blocks ** 2, axis=1))
    active = rms_per > (float(np.max(rms_per)) * 0.12)
    if not np.any(active):
        return float(np.sqrt(np.mean(filtered ** 2) + 1e-12))
    return float(np.sqrt(np.mean(blocks[active] ** 2)))


def enhance_host_welcome(stereo: np.ndarray, sr: int = SR) -> np.ndarray:
    n = len(stereo)
    if n < 64:
        return stereo.copy()
    freqs = np.fft.rfftfreq(n, 1.0 / sr)
    hp = 1.0 / np.sqrt(1.0 + (95.0 / np.maximum(freqs, 1.0)) ** 4)
    low_trim = 10.0 ** ((-3.2 * np.exp(-0.5 * ((np.log2(np.maximum(freqs, 20.0) / 145.0)) / 0.72) ** 2)) / 20.0)
    mid_fill = 10.0 ** ((6.5 * np.exp(-0.5 * ((np.log2(np.maximum(freqs, 20.0) / 620.0)) / 0.82) ** 2)) / 20.0)
    pres_lift = 10.0 ** ((5.5 * np.exp(-0.5 * ((np.log2(np.maximum(freqs, 20.0) / 3100.0)) / 0.78) ** 2)) / 20.0)
    eq = hp * low_trim * mid_fill * pres_lift

    out = np.zeros_like(stereo, dtype=np.float32)
    for ch in range(2):
        spec = np.fft.rfft(stereo[:, ch].astype(np.float64))
        out[:, ch] = np.fft.irfft(spec * eq, n=n).astype(np.float32)

    lp_mask = 1.0 / np.sqrt(1.0 + (freqs / 2600.0) ** 4)
    warm_ref = np.zeros_like(out)
    for ch in range(2):
        spec = np.fft.rfft(out[:, ch].astype(np.float64))
        warm_ref[:, ch] = np.fft.irfft(spec * lp_mask, n=n).astype(np.float32)
    d1 = int(round(0.019 * sr))
    d2 = int(round(0.031 * sr))
    if d2 < n:
        out[d1:, 0] += warm_ref[:-d1, 1] * 0.045
        out[d1:, 1] += warm_ref[:-d1, 0] * 0.045
        out[d2:, 0] += warm_ref[:-d2, 0] * 0.028
        out[d2:, 1] += warm_ref[:-d2, 1] * 0.028
    return out


def smooth_bidirectional(arr: np.ndarray, alpha: float = 0.08) -> np.ndarray:
    fwd = np.empty_like(arr, dtype=np.float64)
    acc = float(arr[0]) if len(arr) else 0.0
    for i, x in enumerate(arr):
        acc = acc + alpha * (float(x) - acc)
        fwd[i] = acc
    out = np.empty_like(arr, dtype=np.float64)
    acc = float(fwd[-1]) if len(fwd) else 0.0
    for i in range(len(fwd) - 1, -1, -1):
        acc = acc + alpha * (fwd[i] - acc)
        out[i] = acc
    return out


def main():
    print("[1/5] Loading 48kHz / 24kHz WAV stems...")
    song = read_wav_stereo(SONG_WAV, SR)
    pod_bgm = read_wav_stereo(BGM_WAV, SR)
    dry_s03 = read_wav_stereo(DRY_S03_WAV, SR)
    dry_s05 = read_wav_stereo(DRY_S05_WAV, SR)
    welcome_raw = read_wav_stereo(WELCOME_WAV, SR)
    welcome_meta = json.loads(WELCOME_META.read_text(encoding="utf-8"))
    outro_raw = read_wav_stereo(OUTRO_WAV, SR)
    outro_meta = json.loads(OUTRO_META.read_text(encoding="utf-8"))
    outro_words = json.loads(OUTRO_WORDS.read_text(encoding="utf-8")) if OUTRO_WORDS.exists() else []

    # ------------------------------------------------------------------
    # 1) 穹顶绿茵与长风破晓配乐主轨（100% 同调 D 小调 / F 大调，零冷切、零哼唱）
    # ------------------------------------------------------------------
    bgm = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)

    # ACT 1 + ACT 2A (0.00..18.80s): 100% 完整放完原生钢琴与独奏大提琴/小提琴前奏，自然落入 18.80s (-30.7dB) 谷底
    intro_bed = warm_eq(slice_sec(song, 0.00, 18.80), presence_cut_db=-1.0, lp_hz=12000.0)
    rms_intro = active_rms(intro_bed, thresh=0.005)
    if rms_intro > 1e-4:
        intro_bed = intro_bed * (0.088 / rms_intro)
    place_add(bgm, intro_bed, dst_sec=0.0, fade_in_s=0.06, fade_out_s=0.38, gain=1.00)

    # ACT 2B-静读底乐 (20.85..41.30s，20.45s): 同源纯钢琴与独奏大提琴前奏 (0.00..18.50s 丝绒拼接 0.40..5.80s)
    # 100% 零人声零鼓点，经 3.2kHz 丝绒低通托底，温润稳托 S05-P03 压轴终段朗读
    read_part_a = slice_sec(song, 0.00, 18.50)
    read_part_b = slice_sec(song, 0.40, 5.80)
    read_combined = xfade_equal_power(read_part_a, read_part_b, 2.40)
    read_bed = warm_eq(read_combined[: int(round(20.45 * SR))], presence_cut_db=-2.0, lp_hz=3200.0)
    rms_read = active_rms(read_bed, thresh=0.004)
    if rms_read > 1e-4:
        read_bed = read_bed * (0.054 / rms_read)
    place_add(bgm, read_bed, dst_sec=20.85, fade_in_s=1.00, fade_out_s=1.05, gain=1.00)

    # ACT 3 (41.52..85.98s): 44.46s 一刀不剪直通原曲 Pre-Chorus 1 → 完整 Chorus 1 → 空灵后摇余韵 (84.44..128.90s)
    # 84.44s 精准避开 Verse 1 尾音「开」残响，前 0.20s 轻高通滤除残余低频同时 100% 保留「我也曾把那盏灯关掉」清透字头；
    # 125.95..128.90s（最后 2.95s 空灵后摇余韵）施以渐深丝绒低通落潮 (11.2kHz -> 880Hz)，无痕融入同调 F 大调原生配乐尾奏！
    SONG_START_SEC = 41.52
    SONG_SRC_START = 84.44
    SONG_SRC_END = 128.90

    p_main_raw = slice_sec(song, SONG_SRC_START, SONG_SRC_END)
    n_deboom = min(len(p_main_raw), int(round(0.28 * SR)))
    p_head_hp = warm_eq(p_main_raw[:n_deboom], presence_cut_db=0.0, lp_hz=None, hp_hz=220.0)
    t_db = np.arange(n_deboom, dtype=np.float32) / float(SR)
    w_hp = np.clip((0.20 - t_db) / 0.14, 0.0, 1.0)
    w_hp = w_hp * w_hp * (3.0 - 2.0 * w_hp)
    p_main_raw[:n_deboom] = p_head_hp * w_hp[:, None] + p_main_raw[:n_deboom] * (1.0 - w_hp)[:, None]

    p_main = warm_eq(p_main_raw, presence_cut_db=-2.2, lp_hz=11200.0)
    # 暗房影院慢速动态均衡：让温柔克制的 Pre-Chorus 1 (0..13.4s) 轻提 +2.2dB 贴耳清晰，
    # 在 97.72s Chorus 1 爆发重拍处平滑回归 0dB 并温和稳控副歌响度在 0.094 RMS（宏大滚烫绝不吵耳）
    ch_offset_s = 97.72 - SONG_SRC_START  # 13.40s
    ch_rms = active_rms(p_main[int(round(ch_offset_s * SR)) : int(round((124.20 - SONG_SRC_START) * SR))], thresh=0.008)
    base_scale = 0.094 / max(1e-4, ch_rms)
    t_main = np.arange(len(p_main), dtype=np.float32) / float(SR)
    u_tr = np.clip((t_main - (ch_offset_s - 1.30)) / 1.45, 0.0, 1.0)
    s_tr = u_tr * u_tr * (3.0 - 2.0 * u_tr)
    pre_boost = 1.28 * (1.0 - s_tr) + 1.0 * s_tr
    p_main = p_main * (base_scale * pre_boost)[:, None]

    # 尾段 125.95..128.90s（最后 2.95s 空灵余韵）：渐深丝绒低通落潮，平滑沉进温暖暗房尾奏
    velvet_tail_s = 2.95
    n_vt = min(len(p_main), int(round(velvet_tail_s * SR)))
    p_tail_lp = warm_eq(p_main[-n_vt:], presence_cut_db=-4.2, lp_hz=860.0, hp_hz=45.0)
    u_vt = np.linspace(0.0, 1.0, n_vt, dtype=np.float32)
    s_vt = u_vt * u_vt * (3.0 - 2.0 * u_vt)
    p_main[-n_vt:] = p_main[-n_vt:] * (1.0 - s_vt)[:, None] + p_tail_lp * s_vt[:, None]
    place_add(bgm, p_main, dst_sec=SONG_START_SEC, fade_in_s=0.045, fade_out_s=2.55, gain=1.00)

    # ACT 4 品牌终章真钢琴+清亮后摇吉他尾奏 (83.20..96.50s，13.30s):
    # 在后摇余韵渐深低通落潮时，以 2.65s 丝绒淡入无痕溶入同调 (D 小调 / F 大调) EP.09 原生配乐《Vast Open Field》尾奏 (185.00..198.70s)：
    # 温暖毡面钢琴与清透延音吉他自然消散至开放 F 大调静谧尾韵，100% 零重播突兀感！
    p_out = warm_eq(slice_sec(pod_bgm, 185.00, 198.70), presence_cut_db=-1.0, lp_hz=9400.0)
    rms_out_mid = active_rms(p_out[int(1.6 * SR) : int(8.8 * SR)], thresh=0.004)
    if rms_out_mid > 1e-4:
        p_out *= 0.070 / rms_out_mid
    place_add(bgm, p_out, dst_sec=83.20, fade_in_s=2.65, fade_out_s=0.70, gain=1.00)

    # 精确映射所有音乐里程碑（绝对秒数 = SONG_START_SEC + (src_sec - SONG_SRC_START) = src_sec - 42.92）
    map_song = lambda src_s: SONG_START_SEC + (src_s - SONG_SRC_START)
    lightsout_sec = map_song(91.36)       # 48.44s（-24.6dB 呼吸谷底，紧接「把那盏灯关掉」点开「熄灯听画」->「风起时，天色将破晓」）
    breakout_sec = map_song(97.72)        # 54.80s（Chorus 1 爆发重拍，破框绽放第二境《雨夜绿茵 · 孤光守望》->「只要还在场，心跳依然滚烫」）
    night_light_sec = map_song(102.98)    # 60.06s（第二境后半句 ->「任凭夜色漫长，眼里有光」）
    dawn_field_sec = map_song(109.14)     # 66.22s（顺长风刮刀溶入第三境《长风破晓 · 晨光旷野》->「所有沉默的守望，终会照亮」）
    steadfast_sec = map_song(115.68)      # 72.76s（第三境中句 ->「就算世界说不行，心仍坦荡」）
    pitch_climax_sec = map_song(120.60)   # 77.68s（压轴终句 ->「长风万里，我们还站在场上」）
    closure_sec = map_song(124.20)        # 81.28s（尾音溶入空灵后摇余韵 -> 标尺收束闭环启动）
    chorus_end_sec = map_song(128.60)     # 85.68s（丝绒落潮融入纯钢琴与清亮吉他尾奏，无缝切入 ACT 4 品牌终章）

    # ------------------------------------------------------------------
    # 2) 人声干声独白轨（按 300--4500Hz 核心人声频段齐平主理人真实响度）
    # ------------------------------------------------------------------
    vo = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    voice_windows = []

    ref_reading = slice_sec(dry_s05, 40.98, 59.70)
    ref_reading_norm = ref_reading * (0.168 / max(0.01, active_rms(ref_reading)))
    target_speech_rms = speech_band_rms(ref_reading_norm, SR) * (10.0 ** (1.6 / 20.0))

    welcome_src_start = max(0.0, float(welcome_meta[0]["start"]) - 0.10)
    welcome_src_end = float(welcome_meta[-1]["end"]) + 0.18
    WELCOME_DST_START = 18.92
    welcome_clip = enhance_host_welcome(slice_sec(welcome_raw, welcome_src_start, welcome_src_end), SR)
    welcome_gain = target_speech_rms / max(0.005, speech_band_rms(welcome_clip, SR))
    place_add(vo, welcome_clip, dst_sec=WELCOME_DST_START, fade_in_s=0.020, fade_out_s=0.045, gain=welcome_gain)
    welcome_spoken_start = WELCOME_DST_START + (float(welcome_meta[0]["start"]) - welcome_src_start)
    welcome_spoken_end = WELCOME_DST_START + (float(welcome_meta[-1]["end"]) - welcome_src_start)
    voice_windows.append(
        {
            "id": "act2_welcome",
            "text": "欢迎收听 Being 的声场。",
            "startSec": round(welcome_spoken_start, 3),
            "endSec": round(welcome_spoken_end, 3),
            "startFrame": int(round(welcome_spoken_start * FPS)),
            "endFrame": int(round(welcome_spoken_end * FPS)),
        }
    )

    outro_src_start = max(0.0, float(outro_meta[0]["start"]) - 0.05)
    outro_src_end = float(outro_meta[-1]["end"]) + 0.22
    OUTRO_DST_START = 87.20  # 莫奈光环合拢(87.00s)后从容开声，~93.36s 落净，留 3.14s 烫金扫光与原曲尾和弦余韵

    blink_sec = OUTRO_DST_START + 0.48
    if outro_words:
        gs_words = [w for w in outro_words if w["start"] < outro_meta[0]["end"] and any(ch in w["word"] for ch in "感谢收听")]
        if gs_words:
            mid_src = 0.5 * (gs_words[0]["start"] + gs_words[-1]["end"])
            blink_sec = OUTRO_DST_START + (mid_src - outro_src_start)

    pause_center_sec = OUTRO_DST_START + (float(outro_meta[0]["end"]) - outro_src_start) + 0.22
    blink_beat_frame = int(round(blink_sec * FPS))
    cat_morph_frame = int(round(pause_center_sec * FPS))

    placements = [
        {
            "id": "act1_resonance_hook",
            "arr": dry_s03,
            "src_start": 42.95,
            "src_end": 50.32,
            "dst_start": 0.28,
            "text": "当越来越多事情都能被算出来、被顺滑地生成出来，人身上到底还有什么是不可替代的？",
            "gain_rms": 0.165,
        },
        {
            "id": "act2_reading",
            "arr": dry_s05,
            "src_start": 40.98,
            "src_end": 59.70,
            "dst_start": 22.00,
            "text": "那些让我说不上来、却忍不住反复回味的瞬间，以后依然会一次次撞进生活里。我很庆幸，我们依然保有被真实世界击中的能力；而现在，也比从前多了一个温柔的出口，可以把这份感动，慢慢留下来，再慢慢讲出来。",
            "gain_rms": 0.168,
        },
        {
            "id": "act4_outro",
            "arr": outro_raw,
            "src_start": outro_src_start,
            "src_end": outro_src_end,
            "dst_start": OUTRO_DST_START,
            "text": "".join(s["text"] for s in outro_meta),
            "gain_rms": 0.168,
        },
    ]

    for vp in placements:
        clip = slice_sec(vp["arr"], vp["src_start"], vp["src_end"])
        rms = active_rms(clip)
        gain = vp["gain_rms"] / max(0.01, rms)
        place_add(vo, clip, dst_sec=vp["dst_start"], fade_in_s=0.015, fade_out_s=0.030, gain=gain)
        dur = len(clip) / SR
        voice_windows.append(
            {
                "id": vp["id"],
                "text": vp["text"],
                "startSec": round(vp["dst_start"], 3),
                "endSec": round(vp["dst_start"] + dur, 3),
                "startFrame": int(round(vp["dst_start"] * FPS)),
                "endFrame": int(round((vp["dst_start"] + dur) * FPS)),
            }
        )

    voice_windows.sort(key=lambda w: w["startSec"])
    outro_end_sec = voice_windows[-1]["endSec"]
    outro_end_frame = voice_windows[-1]["endFrame"]

    # ------------------------------------------------------------------
    # 3) 平滑不对称 BGM 闪避（口播期温柔闪避至 0.38，ACT 3 演唱期保持 1.00 满能量）
    # ------------------------------------------------------------------
    speech_flag = np.zeros(TOTAL_SAMPLES, dtype=np.uint8)
    for w in voice_windows:
        tail_pad = 0.02 if w["id"] == "act2_welcome" else 0.14
        s = max(0, int(round((w["startSec"] - 0.12) * SR)))
        e = min(TOTAL_SAMPLES, int(round((w["endSec"] + tail_pad) * SR)))
        speech_flag[s:e] = 1

    duck = np.ones(TOTAL_SAMPLES, dtype=np.float32)
    cur = 1.0
    atk_c = math.exp(-1.0 / (0.24 * SR))
    rel_c = math.exp(-1.0 / (1.05 * SR))
    rel_door_c = math.exp(-1.0 / (0.28 * SR))
    door_s_idx = int(round(20.90 * SR))
    door_e_idx = int(round(22.05 * SR))
    for i in range(TOTAL_SAMPLES):
        tgt = 0.38 if speech_flag[i] else 1.0
        if tgt < cur:
            c = atk_c
        elif door_s_idx <= i <= door_e_idx:
            c = rel_door_c
        else:
            c = rel_c
        cur = c * cur + (1.0 - c) * tgt
        duck[i] = cur

    # ------------------------------------------------------------------
    # 4) 极克制同调（D 小调 / F 大调）毡面钢琴轻点音效 + Fmaj9 星盘尾韵
    # ------------------------------------------------------------------
    sfx = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    # ACT 2A 三句留白轻点：温润上行三音（A4 -> D5 -> F5），第 3 音伴大提琴自然回落进 18.80s 深谷底
    add_felt_piano_note(sfx, 13.70, 440.00, 0.024, pan=-0.26, dur_sec=1.40)   # A4
    add_felt_piano_note(sfx, 15.40, 587.33, 0.025, pan=0.00, dur_sec=1.40)    # D5
    add_felt_piano_note(sfx, 17.10, 698.46, 0.026, pan=0.26, dur_sec=1.60)    # F5

    # 点「熄灯听画」极轻温暖收光提示音（落在 48.40s 呼吸气口，绝不抢唱）
    add_felt_piano_note(sfx, lightsout_sec - 0.04, 523.25, 0.015, pan=0.18, dur_sec=1.05)  # C5

    # 尾声极轻 Fmaj9 温暖星盘泛音（与《Vast Open Field》F 大调开放尾和弦自然同调共振）
    chime_start = int(round((outro_end_sec + 0.14) * SR))
    chime_dur = int(round(2.4 * SR))
    chime_freqs = [349.23, 440.00, 523.25, 659.25, 783.99]  # F4, A4, C5, E5, G5 (Fmaj9)
    t_ch = np.arange(chime_dur, dtype=np.float32) / SR
    ch_env = np.minimum(1.0, t_ch / 0.025) * np.exp(-t_ch * 1.95)
    ch_sig = np.zeros(chime_dur, dtype=np.float32)
    for k, f in enumerate(chime_freqs):
        ch_sig += np.sin(2.0 * math.pi * f * t_ch) / (k + 1.25)
    ch_val = ch_sig * ch_env * 0.007
    end_idx = min(TOTAL_SAMPLES, chime_start + chime_dur)
    if chime_start < TOTAL_SAMPLES:
        cl = end_idx - chime_start
        sfx[chime_start:end_idx, 0] += ch_val[:cl]
        sfx[chime_start:end_idx, 1] += ch_val[:cl]

    # ------------------------------------------------------------------
    # 5) 总线合成 + 软膝限幅保护 + 导出 48kHz 16-bit WAV
    # ------------------------------------------------------------------
    mix_arr = bgm * duck[:, None] + vo + sfx

    tail_s = TOTAL_SEC - 0.70
    tail_i0 = int(round(tail_s * SR))
    for i in range(tail_i0, TOTAL_SAMPLES):
        t = i / SR
        mix_arr[i] *= smoothstep(TOTAL_SEC, tail_s, t)

    abs_m = np.abs(mix_arr)
    over = abs_m > 0.85
    if np.any(over):
        mix_arr[over] = np.sign(mix_arr[over]) * (0.85 + 0.13 * np.tanh((abs_m[over] - 0.85) / 0.15))

    peak = float(np.max(np.abs(mix_arr)))
    write_wav_pcm16(OUT_WAV, mix_arr, SR)

    # ------------------------------------------------------------------
    # 6) 逐帧平滑能量轴与 5 频带声波（双向低通零频闪，帧间跳变 < 0.018）
    # ------------------------------------------------------------------
    spf = SR / FPS
    raw_audio = np.zeros(TOTAL_FRAMES, dtype=np.float64)
    raw_voice = np.zeros(TOTAL_FRAMES, dtype=np.float64)
    raw_bands = np.zeros((TOTAL_FRAMES, 5), dtype=np.float64)
    band_edges = [(80, 220), (220, 520), (520, 1200), (1200, 2800), (2800, 6800)]

    fft_win = 2048
    hann = np.hanning(fft_win)
    freqs_fft = np.fft.rfftfreq(fft_win, 1.0 / SR)
    band_masks = [(freqs_fft >= lo) & (freqs_fft < hi) for lo, hi in band_edges]

    mono_bgm = 0.5 * (bgm[:, 0] + bgm[:, 1])
    mono_vo = 0.5 * (vo[:, 0] + vo[:, 1])

    for f in range(TOTAL_FRAMES):
        s = int(f * spf)
        e = min(TOTAL_SAMPLES, int((f + 1) * spf))
        raw_audio[f] = min(1.0, math.sqrt(float(np.mean(mono_bgm[s:e] ** 2)) + 1e-12) * 4.8)
        raw_voice[f] = min(1.0, math.sqrt(float(np.mean(mono_vo[s:e] ** 2)) + 1e-12) * 4.2)
        c0 = max(0, min(TOTAL_SAMPLES - fft_win, s))
        spec = np.abs(np.fft.rfft(mono_bgm[c0 : c0 + fft_win] * hann)) / (fft_win * 0.25)
        for bi, bm in enumerate(band_masks):
            raw_bands[f, bi] = min(1.0, float(np.sqrt(np.mean(spec[bm] ** 2) + 1e-12)) * 4.4)

    audio_energy = [round(float(x), 4) for x in smooth_bidirectional(raw_audio, 0.045)]
    voice_energy = [round(float(x), 4) for x in smooth_bidirectional(raw_voice, 0.12)]
    bands_smooth = np.zeros_like(raw_bands)
    for bi in range(5):
        bands_smooth[:, bi] = smooth_bidirectional(raw_bands[:, bi], 0.14)
    band_list = [[round(float(v), 3) for v in row] for row in bands_smooth]

    lightsout_frame = int(round(lightsout_sec * FPS))
    breakout_frame = int(round(breakout_sec * FPS))
    night_light_frame = int(round(night_light_sec * FPS))
    dawn_field_frame = int(round(dawn_field_sec * FPS))
    steadfast_frame = int(round(steadfast_sec * FPS))
    pitch_climax_frame = int(round(pitch_climax_sec * FPS))
    closure_frame = int(round(closure_sec * FPS))
    act4_start_frame = int(round(chorus_end_sec * FPS))
    wreath_start_frame = act4_start_frame + 6
    wreath_end_frame = act4_start_frame + 40
    cat_wake_frame = act4_start_frame - 36
    arc_launch_frame = act4_start_frame - 26

    lyric_cues = [
        {
            "id": "l1_prechorus_top",
            "line1": "我也曾把那盏灯关掉",
            "line2": "却看见远处微光在闪耀",
            "startSec": round(map_song(84.50), 2),
            "endSec": round(lightsout_sec - 0.12, 2),
            "startFrame": int(round(map_song(84.50) * FPS)),
            "endFrame": lightsout_frame - 4,
            "mode": "darkroom",
        },
        {
            "id": "l2_prechorus_lightsout",
            "line1": "风起时",
            "line2": "天色将破晓",
            "startSec": round(lightsout_sec, 2),
            "endSec": round(breakout_sec, 2),
            "startFrame": lightsout_frame,
            "endFrame": breakout_frame,
            "mode": "lightsout",
        },
        {
            "id": "l3_c1_heartbeat",
            "line1": "只要还在场",
            "line2": "心跳依然滚烫",
            "startSec": round(breakout_sec, 2),
            "endSec": round(night_light_sec - 0.10, 2),
            "startFrame": breakout_frame,
            "endFrame": night_light_frame - 3,
            "mode": "climax_rain_pitch",
        },
        {
            "id": "l4_c1_night_light",
            "line1": "任凭夜色漫长",
            "line2": "眼里有光",
            "startSec": round(night_light_sec, 2),
            "endSec": round(dawn_field_sec - 0.10, 2),
            "startFrame": night_light_frame,
            "endFrame": dawn_field_frame - 3,
            "mode": "climax_rain_pitch",
        },
        {
            "id": "l5_c1_vigil_dawn",
            "line1": "所有沉默的守望",
            "line2": "终会照亮",
            "startSec": round(dawn_field_sec, 2),
            "endSec": round(steadfast_sec - 0.10, 2),
            "startFrame": dawn_field_frame,
            "endFrame": steadfast_frame - 3,
            "mode": "climax_dawn_field",
        },
        {
            "id": "l6_c1_steadfast",
            "line1": "就算世界说不行",
            "line2": "心仍坦荡",
            "startSec": round(steadfast_sec, 2),
            "endSec": round(pitch_climax_sec - 0.10, 2),
            "startFrame": steadfast_frame,
            "endFrame": pitch_climax_frame - 3,
            "mode": "climax_dawn_field",
        },
        {
            "id": "l7_c1_still_on_pitch",
            "line1": "长风万里",
            "line2": "我们还站在场上",
            "startSec": round(pitch_climax_sec, 2),
            "endSec": round(closure_sec + 0.18, 2),
            "startFrame": pitch_climax_frame,
            "endFrame": closure_frame + 5,
            "mode": "climax_dawn_field",
        },
    ]

    max_step = float(np.max(np.abs(np.diff(audio_energy))))
    print(f"[ok] master-mix-ep09.wav written ({TOTAL_SEC}s, peak={peak:.3f}, maxEnergyStep={max_step:.4f})")
    print(f"     lightsOut={lightsout_sec:.2f}s (f{lightsout_frame}) | breakout={breakout_sec:.2f}s (f{breakout_frame}) | nightLight={night_light_sec:.2f}s (f{night_light_frame})")
    print(f"     dawnField={dawn_field_sec:.2f}s (f{dawn_field_frame}) | steadfast={steadfast_sec:.2f}s (f{steadfast_frame}) | climax={pitch_climax_sec:.2f}s (f{pitch_climax_frame})")
    print(f"     closure={closure_sec:.2f}s (f{closure_frame}) | chorusEnd={chorus_end_sec:.2f}s (f{act4_start_frame})")
    print(f"     blinkBeatFrame={blink_beat_frame} ({blink_sec:.2f}s) | catMorphFrame={cat_morph_frame} ({pause_center_sec:.2f}s) | outroEndFrame={outro_end_frame} ({outro_end_sec:.2f}s)")
    for w in voice_windows:
        print(f"     [VO] {w['id']:20s} {w['startSec']:5.2f}s - {w['endSec']:5.2f}s (f{w['startFrame']}..f{w['endFrame']}) | {w['text']}")

    cues_ts = f"""// 自动生成 -- BeingSmallWorldEP09（{TOTAL_SEC}s 9:16 竖屏穹顶绿茵与长风破晓版）音画同步时间轴（{TOTAL_SEC}s / {TOTAL_FRAMES}f @ {FPS}fps）
export const EP09_FPS = {FPS};
export const EP09_TOTAL_SEC = {TOTAL_SEC};
export const EP09_TOTAL_FRAMES = {TOTAL_FRAMES};

export const EP09_TIMELINE = {{
  act1Start: 0,           // 0.00s: ACT 1 · 穹顶绿茵冷靛薄涂 + 干声钩子首句「当越来越多事情都能被算出来、被顺滑地生成出来，」
  brushStart: 134,        // 4.47s: 恰踩 5.0s 独奏大提琴入场，三层刮刀油画点燃稳骨第一境《穹顶绿茵 · 炙热共振》，下承追问句
  brushEnd: 218,          // 7.27s: 穹顶绿茵活画完全铺满并旁路遮罩
  titleStart: 234,        // 7.80s: 钩子落净，油画下方浮现无框书封主标题 + 彩蛋 1 穹顶六灯声波共振光环
  act2Start: 402,         // 13.40s: ACT 2A · 暗房「三句留白」天水蓝 × 熔金琥珀短笔刷（13.40--18.80s）
  doorwayStart: 564,      // 18.80s: ACT 2B-入口 · 放完 18.80s 原生前奏谷底 -> 纯声「欢迎收听 Being 的声场」-> 推门显影
  welcomeVoiceFrame: {int(round(welcome_spoken_start * FPS))},  // {welcome_spoken_start:.2f}s: 欢迎收听 Being 的声场
  doorRevealFrame: 630,   // 21.00s: 欢迎语彻底归零后，暗房门缝左右优雅推开
  darkroomStart: 651,     // 21.70s: ACT 2B-静读 · Clip 1 手机暗房起播（22.00s / f660 开口同步笔刷扫亮压轴终段 S05-P03）
  vinylClickFrame: 1246,  // 41.52s: 读完「再慢慢讲出来。」，天蓝金丝吻上黑胶落针 + 双色涟漪 + 原曲 84.44s Pre-Chorus 1 起针
  lightsOutFrame: {lightsout_frame},    // {lightsout_sec:.2f}s: 紧接「把那盏灯关掉」踩 91.36s 谷底点开真实「熄灯听画」->「风起时，天色将破晓」
  breakoutFrame: {breakout_frame},     // {breakout_sec:.2f}s: 踩 97.72s Chorus 1 爆发重拍破框绽放第二境《雨夜绿茵 · 孤光守望》
  nightLightFrame: {night_light_frame},  // {night_light_sec:.2f}s: 唱至「任凭夜色漫长，眼里有光」
  dawnFieldFrame: {dawn_field_frame},   // {dawn_field_sec:.2f}s: 顺长风刮刀溶入第三境《长风破晓 · 晨光旷野》->「所有沉默的守望，终会照亮」
  steadfastFrame: {steadfast_frame},    // {steadfast_sec:.2f}s: 唱至「就算世界说不行，心仍坦荡」
  pitchClimaxFrame: {pitch_climax_frame}, // {pitch_climax_sec:.2f}s: 压轴终句「长风万里，我们还站在场上」
  closureFrame: {closure_frame},      // {closure_sec:.2f}s: 共鸣标尺收束闭环启动（沉默守望 ↔ 心跳同频 -> 只要人还在场 · 天就会亮）
  catWakeFrame: {cat_wake_frame},      // {cat_wake_frame / FPS:.2f}s: 左上角 TIASAILE 小猫星芒轻眨唤醒
  arcLaunchFrame: {arc_launch_frame},    // {arc_launch_frame / FPS:.2f}s: 金星轨弧线甩出
  act4Start: {act4_start_frame},         // {act4_start_frame / FPS:.2f}s: ACT 4 · 固定品牌终章（莫奈夜水光环 × 顶叶真猫变身徽章 + 样式 1 通栏大网址）
  wreathStartFrame: {wreath_start_frame},  // {wreath_start_frame / FPS:.2f}s: 精确切中莫奈光环 155° 起笔逆时针环绘成圆
  wreathEndFrame: {wreath_end_frame},    // {wreath_end_frame / FPS:.2f}s: 莫奈光环闭环、顶叶真猫破窗探头
  blinkBeatFrame: {blink_beat_frame},    // {blink_sec:.2f}s: 精准踩中「感谢收听」正拍的真猫慢眨眼峰 (f051)
  catMorphFrame: {cat_morph_frame},     // {pause_center_sec:.2f}s: 精准踩中「我是 Being。」后天然呼吸气口变身 TIASAILE 徽章
  outroEndFrame: {outro_end_frame},     // {outro_end_sec:.2f}s: 片尾话音落净，触发网址烫金暖扫光 + 古铜金三星轻眨
  totalFrames: {TOTAL_FRAMES},
}} as const;

export const EP09_VOICE_CUES = {json.dumps(voice_windows, ensure_ascii=False, indent=2)} as const;

export const EP09_LYRIC_CUES = {json.dumps(lyric_cues, ensure_ascii=False, indent=2)} as const;

export const EP09_AUDIO_ENERGY: number[] = {json.dumps(audio_energy)};
export const EP09_VOICE_ENERGY: number[] = {json.dumps(voice_energy)};
export const EP09_BAND_SPECTRUM: number[][] = {json.dumps(band_list)};
"""
    OUT_CUES.parent.mkdir(parents=True, exist_ok=True)
    OUT_CUES.write_text(cues_ts, encoding="utf-8")
    print(f"[ok] wrote {OUT_CUES}")


if __name__ == "__main__":
    main()
