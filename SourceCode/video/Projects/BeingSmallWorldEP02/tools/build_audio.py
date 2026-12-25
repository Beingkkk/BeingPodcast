# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP02（9:16 视频号主版 · 72.5s 温润丝滑终混版）· 单轨 48kHz 离线预混与平滑能量/声波时间轴生成器
针对《静默热浪》原曲更偏宏大交响流行的声学特质专项调校：
  - 温和暗房母带 EQ（轻驯 2.2--4.8kHz 刺耳热烈感）+ 慢速光学稳平（消除尾奏 207--215s 铜管爆峰），彻底告别吵闹；
  - 零冷切、零硬跳：
    * ACT 1 + 2A (0.00..16.42s): 原生前奏完整放完至 -35dB 自然呼吸谷底（0.095 RMS 温润克制）
    * ACT 2B 静读底乐 (18.25..28.90s): 尾奏纯弦乐前段经光学稳平 + 2.8kHz 丝绒低通（0.062 RMS），1.45s 淡入 / 1.65s 淡出
    * ACT 3A 黑胶落针 + 熄灯听画 (29.05..39.73s): 取全曲真正第一句清唱 Verse 1a (16.42..27.18s)，从 -35dB 静音单音拨弦自然起针，零前句残音、零鼓点！
    * ACT 3B + 3C 破框入画 → 自然骤静 (39.73..61.60s): 「松开」唱净留气口 + 原曲低通暖弦渐强呼吸 + 1.10s 绽放滤镜丝滑推入 Chorus 1 (66.12..88.40s，22.28s 一刀不剪！)：
      「长夜的边缘 浮起一片琥珀色的光 / 把眼前的旷野 悄悄照出了模样」→「风穿过衣袖 带着未曾走过的远方」→ 原曲自然骤静「我的鞋尖 已经落向新岸的霜」
    * ACT 4 固定品牌终章 (60.26..72.50s): 1.75s 超长丝绒交叉淡化接入光学稳平纯弦乐尾奏 (204.25..219.45s，0.078 RMS)，温柔自然落定收幕！
"""

import json
import math
import wave
from pathlib import Path

import numpy as np

SR = 48000
FPS = 30
TOTAL_SEC = 72.50
TOTAL_SAMPLES = int(round(TOTAL_SEC * SR))
TOTAL_FRAMES = int(round(TOTAL_SEC * FPS))  # 2175f

ROOT = Path(__file__).resolve().parents[3]
EP02_PODCAST_DIR = ROOT.parent / "episodes" / "ep-02-excitement-and-solitude"
EP01_RES = ROOT / "Projects" / "BeingSmallWorldEP01" / "resource"
EP02_DIR = ROOT / "Projects" / "BeingSmallWorldEP02"
EP02_RES = EP02_DIR / "resource"

SONG_WAV = EP02_RES / "audio" / "theme-song-48k.wav"
DRY_S02_WAV = EP02_PODCAST_DIR / "tts" / "S02.wav"
DRY_S04_WAV = EP02_PODCAST_DIR / "tts" / "S04.wav"
WELCOME_WAV = EP01_RES / "vo_welcome" / "S01.wav"
WELCOME_META = EP01_RES / "vo_welcome" / "S01.meta.json"
OUTRO_WAV = EP01_RES / "vo" / "S01.wav"
OUTRO_META = EP01_RES / "vo" / "S01.meta.json"
OUTRO_WORDS = EP01_RES / "vo" / "S01.json"

OUT_WAV = ROOT / "public" / "being-small-world-ep02" / "audio" / "master-mix-ep02.wav"
OUT_CUES = EP02_DIR / "src" / "audio-cues.ts"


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
        return float(np.sqrt(np.mean(mono**2) + 1e-12))
    blocks = mono[: n_win * win].reshape(n_win, win)
    rms_per = np.sqrt(np.mean(blocks**2, axis=1))
    mask = rms_per > thresh
    if not np.any(mask):
        return float(np.sqrt(np.mean(mono**2) + 1e-12))
    return float(np.sqrt(np.mean(blocks[mask] ** 2)))


def warm_eq(stereo: np.ndarray, presence_cut_db: float = -3.0, lp_hz: float | None = None, hp_hz: float = 45.0) -> np.ndarray:
    """温和暗房母带 EQ：轻驯 2.2--4.8kHz 刺耳热烈感与次低频轰鸣，保留空气感与温润度。"""
    n = len(stereo)
    if n < 64:
        return stereo.copy()
    fr = np.fft.rfftfreq(n, 1.0 / SR)
    eq = 1.0 / np.sqrt(1.0 + (hp_hz / np.maximum(fr, 1.0)) ** 4)
    if presence_cut_db != 0.0:
        eq *= 10.0 ** ((presence_cut_db * np.exp(-0.5 * ((np.log2(np.maximum(fr, 20.0) / 3200.0)) / 0.85) ** 2)) / 20.0)
    if lp_hz is not None:
        eq *= 1.0 / np.sqrt(1.0 + (fr / lp_hz) ** 2)
    out = np.empty_like(stereo)
    for c in range(2):
        out[:, c] = np.fft.irfft(np.fft.rfft(stereo[:, c].astype(np.float64)) * eq, n=n).astype(np.float32)
    return out


def slow_leveler(stereo: np.ndarray, target_rms: float = 0.088, max_gain: float = 1.10, min_gain: float = 0.40) -> np.ndarray:
    """慢速双向光学稳平：平滑压住交响尾奏铜管峰值，绝不猛拉尾音噪底。"""
    m = 0.5 * (stereo[:, 0] + stereo[:, 1]).astype(np.float64)
    hop = int(SR * 0.05)
    win = int(SR * 0.45)
    n_hops = len(m) // hop + 1
    env = np.zeros(n_hops, dtype=np.float64)
    for k in range(n_hops):
        c = k * hop
        s = m[max(0, c - win // 2) : min(len(m), c + win // 2)]
        env[k] = math.sqrt(float(np.mean(s**2)) + 1e-12)
    for _ in range(3):
        for k in range(1, n_hops):
            env[k] = 0.84 * env[k - 1] + 0.16 * env[k]
        for k in range(n_hops - 2, -1, -1):
            env[k] = 0.84 * env[k + 1] + 0.16 * env[k]
    gains = np.clip(target_rms / np.maximum(env, 0.015), min_gain, max_gain)
    gains = np.minimum(gains, 1.05)
    g_full = np.interp(np.arange(len(m)), np.linspace(0, len(m) - 1, n_hops), gains).astype(np.float32)
    return stereo * g_full[:, None]


def bloom_open(stereo: np.ndarray, bloom_sec: float = 1.10, lp_start_hz: float = 1500.0) -> np.ndarray:
    """副歌破框前 1.10s 丝滑绽放滤镜（低通由 1.5kHz 柔滑打开 + 0.64->1.0 增益渐升），彻底消灭切入突兀感。"""
    out = stereo.copy()
    n_b = min(int(round(bloom_sec * SR)), len(out))
    soft = warm_eq(out[:n_b], presence_cut_db=-2.5, lp_hz=lp_start_hz, hp_hz=45.0)
    t = np.linspace(0.0, 1.0, n_b, dtype=np.float32)
    s = t * t * (3.0 - 2.0 * t)
    gain_ramp = (0.64 + 0.36 * s)[:, None]
    out[:n_b] = (soft * (1.0 - s)[:, None] + out[:n_b] * s[:, None]) * gain_ramp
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


def add_felt_piano_note(sfx: np.ndarray, start_sec: float, freq_hz: float, gain: float, pan: float = 0.0, dur_sec: float = 1.65):
    """温暖的印象派毡面钢琴单音（严格匹配 C 小调 / Eb 大调，轻若露珠绝不突兀）。"""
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
        (1.0, 1.00, 2.2),
        (2.0007, 0.36, 4.0),
        (3.002, 0.11, 6.6),
        (4.006, 0.03, 10.0),
    ]
    sig = np.zeros(n, dtype=np.float32)
    for mult, amp, dec in partials:
        sig += amp * np.sin(2.0 * math.pi * freq_hz * mult * t) * np.exp(-t * dec)
    sig += 0.14 * np.sin(2.0 * math.pi * (freq_hz * 0.5) * t) * np.exp(-t * 28.0)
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
        return float(np.sqrt(np.mean(filtered**2) + 1e-12))
    blocks = filtered[: n_win * win].reshape(n_win, win)
    rms_per = np.sqrt(np.mean(blocks**2, axis=1))
    active = rms_per > (float(np.max(rms_per)) * 0.12)
    if not np.any(active):
        return float(np.sqrt(np.mean(filtered**2) + 1e-12))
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
    dry_s02 = read_wav_stereo(DRY_S02_WAV, SR)
    dry_s04 = read_wav_stereo(DRY_S04_WAV, SR)
    welcome_raw = read_wav_stereo(WELCOME_WAV, SR)
    welcome_meta = json.loads(WELCOME_META.read_text(encoding="utf-8"))
    outro_raw = read_wav_stereo(OUTRO_WAV, SR)
    outro_meta = json.loads(OUTRO_META.read_text(encoding="utf-8"))
    outro_words = json.loads(OUTRO_WORDS.read_text(encoding="utf-8")) if OUTRO_WORDS.exists() else []

    # ------------------------------------------------------------------
    # 1) 温润丝滑配乐主轨（100% C 小调同源《静默热浪》，零吵闹、零冷切）
    # ------------------------------------------------------------------
    bgm = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)

    # ACT 1 + ACT 2A (0.00..16.42s): 原生管弦前奏温润定标 0.095 RMS，自然呼吸收于 -35dB 静音谷底
    intro_bed = warm_eq(slice_sec(song, 0.05, 16.42), presence_cut_db=-2.2, lp_hz=8200.0)
    rms_intro = active_rms(intro_bed)
    if rms_intro > 1e-4:
        intro_bed = intro_bed * (0.095 / rms_intro)
    place_add(bgm, intro_bed, dst_sec=0.0, fade_in_s=0.50, fade_out_s=0.70, gain=1.00)

    # ACT 2B-静读底乐 (18.25..28.85s): 纯弦乐尾奏前段经光学稳平 + 2.8kHz 丝绒暗房低通（零铜管爆峰、零哼唱）
    interlude_bed = warm_eq(
        slow_leveler(slice_sec(song, 204.25, 214.05), target_rms=0.075, max_gain=1.10, min_gain=0.45),
        presence_cut_db=-2.5,
        lp_hz=2800.0,
    )
    rms_interlude = active_rms(interlude_bed)
    if rms_interlude > 1e-4:
        interlude_bed = interlude_bed * (0.062 / rms_interlude)
    place_add(bgm, interlude_bed, dst_sec=18.25, fade_in_s=1.45, fade_out_s=1.65, gain=1.00)

    # ACT 3 + ACT 4 (29.05..72.50s):
    #   - Part A (ACT 3A): Verse 1a 真正第一句 (16.42..27.18s) — 从 -35dB 静音拨弦起针，零鼓点零吵闹，
    #     末尾留 0.28s 呼吸气口并铺一层原曲自身低通暖弦渐强，自然吸入推开画框！
    #   - Part B (ACT 3B + 3C): Chorus 1 后半至自然骤静收尾 (66.12..88.40s, 22.28s 一刀不剪！)
    #     经 1.10s bloom_open 绽放滤镜 + -3.6dB 去刺耳温润处理 + 0.104 RMS 克制响度，
    #     自然流淌完「长夜的边缘 浮起一片琥珀色的光」->「风穿过衣袖」-> 原曲自然骤静「我的鞋尖 已经落向新岸的霜」
    #   - Part C (ACT 4): 1.75s 超长丝绒交叉淡化接入光学稳平纯弦乐尾奏 (204.25..219.45s，0.078 RMS)，自然落定收幕
    SONG_START_SEC = 29.05
    p_v1a_raw = warm_eq(slice_sec(song, 16.42, 27.18), presence_cut_db=-1.8, lp_hz=10500.0)
    p_v1a = np.concatenate([p_v1a_raw, np.zeros((int(round(0.28 * SR)), 2), dtype=np.float32)], axis=0)
    tail_k = int(round(0.32 * SR))
    p_v1a[len(p_v1a_raw) - tail_k : len(p_v1a_raw)] *= np.cos(np.linspace(0.0, math.pi / 2.0, tail_k, dtype=np.float32))[:, None]
    p_v1a *= 0.096 / max(1e-4, active_rms(p_v1a_raw))

    swell = warm_eq(slice_sec(song, 10.10, 11.55), presence_cut_db=-4.0, lp_hz=1350.0)
    swell *= 0.068 / max(1e-4, active_rms(swell))
    place_add(p_v1a, swell, dst_sec=(len(p_v1a) / SR) - 1.40, fade_in_s=0.95, fade_out_s=0.18, gain=0.88)

    p_ch1 = bloom_open(
        warm_eq(slice_sec(song, 66.12, 88.40), presence_cut_db=-3.6, lp_hz=8200.0),
        bloom_sec=1.10,
        lp_start_hz=1500.0,
    )
    p_ch1 *= 0.104 / max(1e-4, active_rms(p_ch1[: int(round(14.0 * SR))]))

    p_out = warm_eq(
        slow_leveler(slice_sec(song, 204.25, 219.45), target_rms=0.088, max_gain=1.10, min_gain=0.40),
        presence_cut_db=-2.8,
        lp_hz=5800.0,
    )
    p_out *= 0.078 / max(1e-4, active_rms(p_out[: int(round(11.0 * SR))]))

    song_3 = xfade_equal_power(p_v1a, p_ch1, 0.36)
    song_34 = xfade_equal_power(song_3, p_out, 1.75)
    place_add(bgm, song_34, dst_sec=SONG_START_SEC, fade_in_s=0.08, fade_out_s=1.35, gain=1.00)

    breakout_sec = SONG_START_SEC + (len(p_v1a) / SR) - 0.36  # 39.73s
    wind_sec = breakout_sec + (78.36 - 66.12)                 # 51.97s
    quiet_sec = breakout_sec + (83.24 - 66.12)                # 56.85s

    # ------------------------------------------------------------------
    # 2) 人声干声独白轨（按 300--4500Hz 核心人声频段齐平主理人真实响度）
    # ------------------------------------------------------------------
    vo = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    voice_windows = []

    ref_reading = slice_sec(dry_s04, 31.88, 40.10)
    ref_reading_norm = ref_reading * (0.168 / max(0.01, active_rms(ref_reading)))
    target_speech_rms = speech_band_rms(ref_reading_norm, SR) * (10.0 ** (1.6 / 20.0))

    welcome_src_start = max(0.0, float(welcome_meta[0]["start"]) - 0.10)
    welcome_src_end = float(welcome_meta[-1]["end"]) + 0.18
    WELCOME_DST_START = 16.45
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
    OUTRO_DST_START = 63.00  # 莫奈光环合拢(62.80s)后从容开声，69.16s 落净，留 ~3.3s 烫金扫光与弦乐余韵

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
            "id": "act1_heatwave_hook",
            "arr": dry_s02,
            "src_start": 75.56,
            "src_end": 84.35,
            "dst_start": 0.50,
            "text": "你心里正为一种新的可能性发热，周围却安静得像什么都没有发生，久了，话到嘴边也就咽回去了。",
            "gain_rms": 0.165,
        },
        {
            "id": "act2_reading",
            "arr": dry_s04,
            "src_start": 31.88,
            "src_end": 40.10,
            "dst_start": 20.10,
            "text": "只是当一扇门已经在我眼前打开，而我又刚好对门后的变化感到兴奋，我就想先走进去看看。",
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
    # 3) 平滑不对称 BGM 闪避（口播期闪避至 0.36，ACT 3 演唱期保持 1.00 满能量）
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
    rel_c = math.exp(-1.0 / (1.15 * SR))
    rel_door_c = math.exp(-1.0 / (0.30 * SR))
    door_s_idx = int(round(18.30 * SR))
    door_e_idx = int(round(19.70 * SR))
    for i in range(TOTAL_SAMPLES):
        tgt = 0.36 if speech_flag[i] else 1.0
        if tgt < cur:
            c = atk_c
        elif door_s_idx <= i <= door_e_idx:
            c = rel_door_c
        else:
            c = rel_c
        cur = c * cur + (1.0 - c) * tgt
        duck[i] = cur

    # ------------------------------------------------------------------
    # 4) 极克制同调（C 小调）毡面钢琴轻点音效 + 尾声星盘余韵
    #    注：29.05s 黑胶落针直接交由原曲 16.42s 真实拨弦大提琴与钢琴自然起音，零多余人工叠音！
    # ------------------------------------------------------------------
    sfx = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    add_felt_piano_note(sfx, 10.80, 523.25, 0.032, pan=-0.26, dur_sec=1.35)  # C5
    add_felt_piano_note(sfx, 12.00, 622.25, 0.030, pan=0.00, dur_sec=1.35)   # Eb5
    add_felt_piano_note(sfx, 13.20, 783.99, 0.034, pan=0.26, dur_sec=1.55)   # G5

    # 33.40s 点「熄灯听画」极轻低暖收光提示音（落在「缓缓吹来」后的天然呼吸空隙，绝不抢唱）
    add_felt_piano_note(sfx, 33.36, 392.00, 0.018, pan=0.18, dur_sec=1.15)   # G4

    # 尾声极轻 C 小调九和弦星盘余韵
    chime_start = int(round((outro_end_sec + 0.14) * SR))
    chime_dur = int(round(2.4 * SR))
    chime_freqs = [523.25, 587.33, 622.25, 783.99, 932.33]
    t_ch = np.arange(chime_dur, dtype=np.float32) / SR
    ch_env = np.minimum(1.0, t_ch / 0.025) * np.exp(-t_ch * 1.9)
    ch_sig = np.zeros(chime_dur, dtype=np.float32)
    for k, f in enumerate(chime_freqs):
        ch_sig += np.sin(2.0 * math.pi * f * t_ch) / (k + 1.25)
    ch_val = ch_sig * ch_env * 0.014
    end_idx = min(TOTAL_SAMPLES, chime_start + chime_dur)
    if chime_start < TOTAL_SAMPLES:
        cl = end_idx - chime_start
        sfx[chime_start:end_idx, 0] += ch_val[:cl]
        sfx[chime_start:end_idx, 1] += ch_val[:cl]

    # ------------------------------------------------------------------
    # 5) 总线合成 + 软膝限幅保护 + 导出 48kHz 16-bit WAV
    # ------------------------------------------------------------------
    mix_arr = bgm * duck[:, None] + vo + sfx

    tail_s = TOTAL_SEC - 1.35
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

    breakout_frame = int(round(breakout_sec * FPS))                # 1192
    climax_l2_frame = int(round((breakout_sec + (70.90 - 66.12)) * FPS))  # 1335
    wind_frame = int(round(wind_sec * FPS))                        # 1559
    closure_frame = int(round(quiet_sec * FPS))                    # 1706

    lyric_cues = [
        {
            "id": "l1_v1a_top",
            "line1": "风从更高的地方",
            "line2": "缓缓吹来",
            "startSec": 29.75,
            "endSec": 33.43,
            "startFrame": int(round(29.75 * FPS)),
            "endFrame": int(round(33.43 * FPS)),
            "mode": "darkroom",
        },
        {
            "id": "l2_lightsout",
            "line1": "纠缠许久的线",
            "line2": "忽然自己松开",
            "startSec": 33.43,
            "endSec": 39.29,
            "startFrame": int(round(33.43 * FPS)),
            "endFrame": int(round(39.29 * FPS)),
            "mode": "lightsout",
        },
        {
            "id": "l3_amber_climax",
            "line1": "长夜的边缘，浮起一片琥珀色的光",
            "line2": "把眼前的旷野，悄悄照出了模样",
            "startSec": round(breakout_sec, 2),
            "endSec": round(wind_sec - 0.35, 2),
            "startFrame": breakout_frame,
            "endFrame": wind_frame - 10,
            "mode": "climax",
        },
        {
            "id": "l4_wind_ease",
            "line1": "风穿过衣袖，带着未曾走过的远方",
            "line2": "",
            "startSec": round(wind_sec, 2),
            "endSec": round(quiet_sec - 0.10, 2),
            "startFrame": wind_frame,
            "endFrame": closure_frame - 3,
            "mode": "climax_ease",
        },
        {
            "id": "l5_frost_closure",
            "line1": "我的鞋尖，已经落向新岸的霜",
            "line2": "",
            "startSec": round(quiet_sec, 2),
            "endSec": round(quiet_sec + 4.90, 2),
            "startFrame": closure_frame,
            "endFrame": int(round((quiet_sec + 4.90) * FPS)),
            "mode": "closure",
        },
    ]

    max_step = float(np.max(np.abs(np.diff(audio_energy))))
    print(f"[ok] master-mix-ep02.wav written ({TOTAL_SEC}s, peak={peak:.3f}, maxEnergyStep={max_step:.4f})")
    print(f"     breakout={breakout_sec:.2f}s (f{breakout_frame}) | wind={wind_sec:.2f}s (f{wind_frame}) | closure={quiet_sec:.2f}s (f{closure_frame})")
    print(f"     blinkBeatFrame={blink_beat_frame} ({blink_sec:.2f}s) | catMorphFrame={cat_morph_frame} ({pause_center_sec:.2f}s) | outroEndFrame={outro_end_frame} ({outro_end_sec:.2f}s)")
    for w in voice_windows:
        print(f"     [VO] {w['id']:18s} {w['startSec']:5.2f}s - {w['endSec']:5.2f}s (f{w['startFrame']}..f{w['endFrame']}) | {w['text']}")

    cues_ts = f"""// 自动生成 — BeingSmallWorldEP02（{TOTAL_SEC}s 9:16 竖屏温润丝滑版）音画同步时间轴（{TOTAL_SEC}s / {TOTAL_FRAMES}f @ {FPS}fps）
export const EP02_FPS = {FPS};
export const EP02_TOTAL_SEC = {TOTAL_SEC};
export const EP02_TOTAL_FRAMES = {TOTAL_FRAMES};

export const EP02_TIMELINE = {{
  act1Start: 0,           // 0.00s: ACT 1 · 暮城热浪 + 干声钩子 + 刮刀点燃左暖右冷露台活画 + 书封主标题
  brushStart: 104,        // 3.47s: 念到「发热」，三层刮刀油画起笔点燃露台活画
  brushEnd: 204,          // 6.80s: 露台油画完全铺满并旁路遮罩
  act2Start: 318,         // 10.60s: ACT 2A · 暗房「三句留白」舒展三道熔琥珀 × 暮蓝短笔刷（10.60--14.90s）
  doorwayStart: 444,      // 14.80s: ACT 2B-入口 · 放完 16.42s 前奏气口 -> 纯声「欢迎收听 Being 的声场」-> 推门显影
  welcomeVoiceFrame: {int(round(welcome_spoken_start * FPS))},  // {welcome_spoken_start:.2f}s: 欢迎收听 Being 的声场
  doorRevealFrame: 558,   // 18.60s: 欢迎语彻底归零后，暗房门缝左右优雅推开
  darkroomStart: 594,     // 19.80s: ACT 2B-静读 · Clip 1 手机暗房起播（20.10s / f603 开口同步笔刷扫亮「当一扇门已经在我眼前打开」）
  vinylClickFrame: 870,   // 29.00s: 读完「走进去看看」，金丝吻上黑胶落针 + 熔琥珀×暮蓝双色涟漪 + 原曲 16.42s 拨弦自然起针
  lightsOutFrame: 1002,   // 33.40s: 光标轻点真实「熄灯听画」进入纯黑剧场（精准衔接「纠缠许久的线 忽然自己松开」）
  breakoutFrame: {breakout_frame},    // {breakout_sec:.2f}s: 柔浪弦乐吸入后绽放破框，唱出「长夜的边缘，浮起一片琥珀色的光」
  climaxLine2Frame: {climax_l2_frame}, // {breakout_sec + (70.90 - 66.12):.2f}s: 唱至「把眼前的旷野，悄悄照出了模样」，暖琥珀细线划过到位
  windEaseFrame: {wind_frame},    // {wind_sec:.2f}s: 一刀不剪自然舒缓至「风穿过衣袖，带着未曾走过的远方」
  closureFrame: {closure_frame},     // {quiet_sec:.2f}s: 原曲自然骤静独唱「我的鞋尖，已经落向新岸的霜」+ 双温标尺收束至中央孤灯
  catWakeFrame: 1812,     // 60.40s: 左上角 TIASAILE 小猫星芒轻眨唤醒
  arcLaunchFrame: 1822,   // 60.73s: 金星轨弧线甩出
  act4Start: 1848,        // 61.60s: ACT 4 · 固定品牌终章（莫奈夜水光环 × 顶叶真猫变身徽章 + 样式 1 通栏大网址）
  wreathStartFrame: 1854, // 61.80s: 精确切中莫奈光环 155° 起笔逆时针环绘成圆
  wreathEndFrame: 1888,   // 62.93s: 莫奈光环闭环、顶叶真猫破窗探头
  blinkBeatFrame: {blink_beat_frame},   // {blink_sec:.2f}s: 精准踩中「感谢收听」正拍的真猫慢眨眼峰 (f051)
  catMorphFrame: {cat_morph_frame},    // {pause_center_sec:.2f}s: 精准踩中「我是 Being。」后天然呼吸气口变身 TIASAILE 徽章
  outroEndFrame: {outro_end_frame},    // {outro_end_sec:.2f}s: 片尾话音落净，触发网址烫金暖扫光 + 古铜金三星轻眨
  totalFrames: {TOTAL_FRAMES},
}} as const;

export const EP02_VOICE_CUES = {json.dumps(voice_windows, ensure_ascii=False, indent=2)} as const;

export const EP02_LYRIC_CUES = {json.dumps(lyric_cues, ensure_ascii=False, indent=2)} as const;

export const EP02_AUDIO_ENERGY: number[] = {json.dumps(audio_energy)};
export const EP02_VOICE_ENERGY: number[] = {json.dumps(voice_energy)};
export const EP02_BAND_SPECTRUM: number[][] = {json.dumps(band_list)};
"""
    OUT_CUES.parent.mkdir(parents=True, exist_ok=True)
    OUT_CUES.write_text(cues_ts, encoding="utf-8")
    print(f"[ok] wrote {OUT_CUES}")


if __name__ == "__main__":
    main()
