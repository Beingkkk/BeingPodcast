# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP03（9:16 视频号主版 · 77.6s 午后明媚温润终混版）· 单轨 48kHz 离线预混与平滑能量/声波时间轴生成器
100% 声学同源《摊开的小晴天》（C 大调 · 72 BPM 钢弦指弹木吉他 + 轻盈女声念唱）与 EP.03 原声干声 S01/S05：
  - 零冷切、零隐蔽哼唱泄露（彻底避开原曲 170.0--181.7s 哼唱段）、双真空谷底无缝接轨：
    * ACT 1 + 2A (0.00..14.40s): 完整原生钢弦指弹前奏（0.02..14.42s）自然落入 14.40s 泛音呼吸极静谷底（-48 dB）
    * ACT 2B-欢迎语 (14.25..16.50s): 复用 300--4500Hz 人声核心频段对齐的「欢迎收听 Being 的声场。」
    * ACT 2B-静读底乐 (16.45..27.15s): 取前奏最温柔的纯钢弦指弹段（0.65..11.45s）经 3.2kHz 丝绒暗房低通（0.056 RMS，零哼唱），随暖光门缝推开温柔浮起
    * ACT 3A 黑胶落针 + 真实熄灯听画 (27.30..40.96s): 取全曲完整 Verse 1（14.42..28.08s，13.66s 一刀不剪！），
      从 -46 dB 真空谷底清脆起针，经 33.15s（原曲 20.25s 0.65s 极净呼吸气口）点开熄灯听画，完整唱完「还没想好叫什么模样」落入 28.08s 真空谷底
    * ACT 3B + 3C 破框双境长卷 (40.92..67.40s): 双真空谷底无缝切入完整 Final Chorus（141.25..167.45s + 0.9s 纯吉他滑落，26.2s 一刀不剪！），
      经温和暗房 EQ（轻驯 3.2kHz -1.4dB 保持钢弦清亮而不刺耳）与 0.106 RMS 舒适响度，自然走完
      「独处时撒着欢往外跑 → 看纸上的风吹醒指尖的岛 → 走回人群撞见笑声 → 一个人发着光 两个人也在笑 → 这两件小小快乐够我一路哼到老」
    * ACT 4 固定品牌终章 (66.55..77.60s): 1.35s 丝绒交叉淡化接入同源纯钢弦指弹（前奏 1.25..9.80s 温和低通 + 1.15s 交叉淡化接入原曲真实尾奏落音和弦 195.25..198.27s），零哼唱、自然收在 C 大调终点主和弦！
"""

import json
import math
import wave
from pathlib import Path

import numpy as np

SR = 48000
FPS = 30
TOTAL_SEC = 77.60
TOTAL_SAMPLES = int(round(TOTAL_SEC * SR))
TOTAL_FRAMES = int(round(TOTAL_SEC * FPS))  # 2328f

ROOT = Path(__file__).resolve().parents[3]
EP03_PODCAST_DIR = ROOT.parent / "episodes" / "ep-03-unburdened-ai-talk"
EP01_RES = ROOT / "Projects" / "BeingSmallWorldEP01" / "resource"
EP03_DIR = ROOT / "Projects" / "BeingSmallWorldEP03"
EP03_RES = EP03_DIR / "resource"

SONG_WAV = EP03_RES / "audio" / "theme-song-48k.wav"
DRY_S01_WAV = EP03_PODCAST_DIR / "tts" / "S01.wav"
DRY_S05_WAV = EP03_PODCAST_DIR / "tts" / "S05.wav"
WELCOME_WAV = EP01_RES / "vo_welcome" / "S01.wav"
WELCOME_META = EP01_RES / "vo_welcome" / "S01.meta.json"
OUTRO_WAV = EP01_RES / "vo" / "S01.wav"
OUTRO_META = EP01_RES / "vo" / "S01.meta.json"
OUTRO_WORDS = EP01_RES / "vo" / "S01.json"

OUT_WAV = ROOT / "public" / "being-small-world-ep03" / "audio" / "master-mix-ep03.wav"
OUT_CUES = EP03_DIR / "src" / "audio-cues.ts"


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


def warm_eq(stereo: np.ndarray, presence_cut_db: float = -1.4, lp_hz: float | None = None, hp_hz: float = 42.0) -> np.ndarray:
    """轻柔暗房母带 EQ：保留原声钢弦清透泛音，仅微驯尖锐毛刺与次低频。"""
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


def add_felt_piano_note(sfx: np.ndarray, start_sec: float, freq_hz: float, gain: float, pan: float = 0.0, dur_sec: float = 1.55):
    """温暖清透的 C 大调毡面钢琴轻点单音（与钢弦木吉他自然相融，轻若日光露珠）。"""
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
    dry_s01 = read_wav_stereo(DRY_S01_WAV, SR)
    dry_s05 = read_wav_stereo(DRY_S05_WAV, SR)
    welcome_raw = read_wav_stereo(WELCOME_WAV, SR)
    welcome_meta = json.loads(WELCOME_META.read_text(encoding="utf-8"))
    outro_raw = read_wav_stereo(OUTRO_WAV, SR)
    outro_meta = json.loads(OUTRO_META.read_text(encoding="utf-8"))
    outro_words = json.loads(OUTRO_WORDS.read_text(encoding="utf-8")) if OUTRO_WORDS.exists() else []

    # ------------------------------------------------------------------
    # 1) 明媚温润配乐主轨（100% C 大调同源《摊开的小晴天》，零冷切、零哼唱泄露）
    # ------------------------------------------------------------------
    bgm = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)

    # ACT 1 + ACT 2A (0.00..14.40s): 完整钢弦指弹前奏（0.02..14.42s），最后泛音自然衰减至 -48dB 极静气口
    intro_bed = warm_eq(slice_sec(song, 0.02, 14.42), presence_cut_db=-0.8, lp_hz=12000.0)
    rms_intro = active_rms(intro_bed)
    if rms_intro > 1e-4:
        intro_bed = intro_bed * (0.086 / rms_intro)
    place_add(bgm, intro_bed, dst_sec=0.0, fade_in_s=0.18, fade_out_s=0.35, gain=1.00)

    # ACT 2B-静读底乐 (16.45..27.15s): 同源前奏纯指弹（0.65..11.45s）经 3.2kHz 丝绒暗房低通，贴耳温柔托底
    interlude_bed = warm_eq(slice_sec(song, 0.65, 11.45), presence_cut_db=-1.8, lp_hz=3200.0)
    rms_interlude = active_rms(interlude_bed)
    if rms_interlude > 1e-4:
        interlude_bed = interlude_bed * (0.056 / rms_interlude)
    place_add(bgm, interlude_bed, dst_sec=16.45, fade_in_s=1.20, fade_out_s=1.35, gain=1.00)

    # ACT 3 + ACT 4 (27.30..77.60s):
    #   - Part A (ACT 3A): 完整 Verse 1（14.42..28.08s，13.66s 一刀不剪，起止皆在 -46 dB 真空谷底！）
    #     27.30s 黑胶落针 -> 27.73s 清脆唱起「风撞开半扇窗 / 碎玻璃把日光拆成七八道亮」
    #     -> 33.15s (原曲 20.27s 0.65s 干净气口) 点开熄灯听画 -> 唱完「念头在桌上踩着光斑乱逛 / 东一块西一块 / 还没想好叫什么模样」
    #   - Part B (ACT 3B + 3C): 完整 Final Chorus（141.25..168.40s，起于 0.000 绝对真空谷底，止于纯吉他滑落、远早于 170.05s 哼唱！）
    #     27.15s 一刀不剪，完整铺展「独处撒着欢往外跑 → 吹醒指尖的岛 → 走回人群撞见笑声 → 一个人发着光 两个人也在笑 → 这两件小小快乐够我一路哼到老」
    #   - Part C (ACT 4): 1.35s 丝绒交叉淡化接入同源纯钢弦指弹（前奏 1.25..9.95s 温和低通 + 1.15s 交叉淡化接原曲真实尾奏和弦 195.25..198.27s）
    SONG_START_SEC = 27.30
    p_v1 = warm_eq(slice_sec(song, 14.42, 28.08), presence_cut_db=-1.2, lp_hz=11800.0)
    p_v1 *= 0.098 / max(1e-4, active_rms(p_v1))

    p_fc = warm_eq(slice_sec(song, 141.25, 168.40), presence_cut_db=-1.6, lp_hz=10600.0)
    p_fc *= 0.106 / max(1e-4, active_rms(p_fc[: int(round(25.0 * SR))]))

    # ACT 4 零哼唱纯钢弦尾韵：温柔前奏段 -> 真实尾奏 C 大调落音主和弦
    out_body = warm_eq(slice_sec(song, 1.25, 9.95), presence_cut_db=-1.8, lp_hz=5200.0)
    out_tail = warm_eq(slice_sec(song, 195.25, 198.27), presence_cut_db=-1.4, lp_hz=6400.0)
    p_out = xfade_equal_power(out_body, out_tail, 1.15)
    p_out *= 0.072 / max(1e-4, active_rms(p_out[: int(round(7.5 * SR))]))

    # 28.08s (0.004) -> 141.25s (0.000) 双真空谷底 0.16s 微衔接，保留天然呼吸又零拖沓！
    song_3 = xfade_equal_power(p_v1, p_fc, 0.16)
    song_34 = xfade_equal_power(song_3, p_out, 1.35)
    place_add(bgm, song_34, dst_sec=SONG_START_SEC, fade_in_s=0.06, fade_out_s=0.65, gain=1.00)

    # 精确计算所有音乐里程碑（绝对秒数）
    # p_v1 长度 = 13.66s，xfade = 0.16s -> Final Chorus 141.25s 落位在 27.30 + 13.66 - 0.16 = 40.80s
    lightsout_sec = SONG_START_SEC + (20.27 - 14.42)       # 33.15s（精准落在「拆成七八道亮」后的 0.65s 干净气口）
    breakout_sec = SONG_START_SEC + (len(p_v1) / SR) - 0.16  # 40.80s（双真空接轨，「摊开这一片小晴天」前 0.45s 呼吸气口）
    fc_offset = breakout_sec - 141.25                      # Final Chorus 映射偏移
    fc_island_sec = fc_offset + 147.98                     # 47.53s（「看纸上的风 吹醒指尖的岛」）
    fc_crowd_sec = fc_offset + 151.26                      # 50.81s（「走回人群 撞见笑声」-> 第三境《晚风街角》刮刀溶入！）
    fc_both_sec = fc_offset + 157.42                       # 56.97s（「一个人发着光 两个人也在笑」）
    fc_closure_sec = fc_offset + 162.21                    # 61.76s（「这两件小小快乐 够我一路哼到老」-> 双光斑交汇闭环！）
    fc_end_sec = fc_offset + 167.02                        # 66.57s（「老」字唱净，进入纯吉他滑落与 ACT 4 品牌终章）

    # ------------------------------------------------------------------
    # 2) 人声干声独白轨（按 300--4500Hz 核心人声频段齐平主理人真实响度）
    # ------------------------------------------------------------------
    vo = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    voice_windows = []

    ref_reading = slice_sec(dry_s05, 18.48, 27.32)
    ref_reading_norm = ref_reading * (0.168 / max(0.01, active_rms(ref_reading)))
    target_speech_rms = speech_band_rms(ref_reading_norm, SR) * (10.0 ** (1.6 / 20.0))

    welcome_src_start = max(0.0, float(welcome_meta[0]["start"]) - 0.10)
    welcome_src_end = float(welcome_meta[-1]["end"]) + 0.18
    WELCOME_DST_START = 14.30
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
    OUTRO_DST_START = 68.40  # 莫奈光环合拢(68.20s)后从容开声，74.56s 落净，留 3.04s 烫金扫光与 C 大调吉他尾和弦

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
            "id": "act1_unburdened_hook",
            "arr": dry_s01,
            "src_start": 70.20,
            "src_end": 77.82,
            "dst_start": 0.48,
            "text": "顾虑一多，很多刚刚冒头的半成品念头，还没来得及说出口，就已经被自己先掐掉了。",
            "gain_rms": 0.165,
        },
        {
            "id": "act2_reading",
            "arr": dry_s05,
            "src_start": 18.48,
            "src_end": 27.32,
            "dst_start": 17.95,
            "text": "独处的时候有地方可以尽兴地折腾，等抬起头回到人群里，依然满怀期待地等着下一次和真实灵魂的碰撞。",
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
    door_s_idx = int(round(16.45 * SR))
    door_e_idx = int(round(17.75 * SR))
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
    # 4) 极克制同调（C 大调）毡面钢琴轻点音效 + Cmaj9 星盘尾韵
    # ------------------------------------------------------------------
    sfx = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    # ACT 2A 三句留白轻点：明媚温暖 C 大调上行三音（C5 -> E5 -> G5）
    add_felt_piano_note(sfx, 9.50, 523.25, 0.028, pan=-0.26, dur_sec=1.35)   # C5
    add_felt_piano_note(sfx, 10.70, 659.25, 0.026, pan=0.00, dur_sec=1.35)   # E5
    add_felt_piano_note(sfx, 11.90, 783.99, 0.030, pan=0.26, dur_sec=1.55)   # G5

    # 点「熄灯听画」极轻低暖收光提示音（精准落在 33.15s 干净气口上，绝不抢唱）
    add_felt_piano_note(sfx, lightsout_sec - 0.04, 392.00, 0.016, pan=0.18, dur_sec=1.10)  # G4

    # 尾声极轻 Cmaj9 温暖星盘余韵
    chime_start = int(round((outro_end_sec + 0.14) * SR))
    chime_dur = int(round(2.4 * SR))
    chime_freqs = [523.25, 587.33, 659.25, 783.99, 987.77]
    t_ch = np.arange(chime_dur, dtype=np.float32) / SR
    ch_env = np.minimum(1.0, t_ch / 0.025) * np.exp(-t_ch * 1.95)
    ch_sig = np.zeros(chime_dur, dtype=np.float32)
    for k, f in enumerate(chime_freqs):
        ch_sig += np.sin(2.0 * math.pi * f * t_ch) / (k + 1.25)
    ch_val = ch_sig * ch_env * 0.013
    end_idx = min(TOTAL_SAMPLES, chime_start + chime_dur)
    if chime_start < TOTAL_SAMPLES:
        cl = end_idx - chime_start
        sfx[chime_start:end_idx, 0] += ch_val[:cl]
        sfx[chime_start:end_idx, 1] += ch_val[:cl]

    # ------------------------------------------------------------------
    # 5) 总线合成 + 软膝限幅保护 + 导出 48kHz 16-bit WAV
    # ------------------------------------------------------------------
    mix_arr = bgm * duck[:, None] + vo + sfx

    tail_s = TOTAL_SEC - 0.90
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

    lightsout_frame = int(round(lightsout_sec * FPS))      # 995
    breakout_frame = int(round(breakout_sec * FPS))        # 1224
    island_frame = int(round(fc_island_sec * FPS))         # 1426
    crowd_frame = int(round(fc_crowd_sec * FPS))           # 1524
    both_frame = int(round(fc_both_sec * FPS))             # 1709
    closure_frame = int(round(fc_closure_sec * FPS))       # 1853
    act4_start_frame = 2008                                # 66.93s
    wreath_start_frame = 2014                              # 67.13s
    wreath_end_frame = 2048                                # 68.27s
    cat_wake_frame = 1972                                  # 65.73s
    arc_launch_frame = 1982                                # 66.07s

    lyric_cues = [
        {
            "id": "l1_v1_top",
            "line1": "风撞开半扇窗",
            "line2": "碎玻璃把日光 拆成七八道亮",
            "startSec": round(SONG_START_SEC + (14.54 - 14.42), 2),
            "endSec": round(lightsout_sec, 2),
            "startFrame": int(round((SONG_START_SEC + (14.54 - 14.42)) * FPS)),
            "endFrame": lightsout_frame,
            "mode": "darkroom",
        },
        {
            "id": "l2_lightsout",
            "line1": "念头在桌上 踩着光斑乱逛",
            "line2": "还没想好 叫什么模样",
            "startSec": round(lightsout_sec, 2),
            "endSec": round(breakout_sec, 2),
            "startFrame": lightsout_frame,
            "endFrame": breakout_frame,
            "mode": "lightsout",
        },
        {
            "id": "l3_fc_solitude",
            "line1": "摊开这一片 小晴天",
            "line2": "独处时，撒着欢往外跑",
            "startSec": round(breakout_sec, 2),
            "endSec": round(fc_island_sec - 0.10, 2),
            "startFrame": breakout_frame,
            "endFrame": island_frame - 3,
            "mode": "climax_sun",
        },
        {
            "id": "l4_fc_island",
            "line1": "看纸上的风",
            "line2": "吹醒指尖的岛",
            "startSec": round(fc_island_sec, 2),
            "endSec": round(fc_crowd_sec - 0.08, 2),
            "startFrame": island_frame,
            "endFrame": crowd_frame - 2,
            "mode": "climax_island",
        },
        {
            "id": "l5_fc_crowd",
            "line1": "走回人群，撞见笑声",
            "line2": "接住新的热闹",
            "startSec": round(fc_crowd_sec, 2),
            "endSec": round(fc_both_sec - 0.30, 2),
            "startFrame": crowd_frame,
            "endFrame": both_frame - 9,
            "mode": "climax_crowd",
        },
        {
            "id": "l6_fc_both",
            "line1": "一个人发着光",
            "line2": "两个人也在笑",
            "startSec": round(fc_both_sec - 0.20, 2),
            "endSec": round(fc_closure_sec - 0.15, 2),
            "startFrame": both_frame - 6,
            "endFrame": closure_frame - 4,
            "mode": "climax_both",
        },
        {
            "id": "l7_fc_closure",
            "line1": "这两件小小快乐，够我一路哼到老",
            "line2": "",
            "startSec": round(fc_closure_sec, 2),
            "endSec": round(fc_end_sec + 0.60, 2),
            "startFrame": closure_frame,
            "endFrame": int(round((fc_end_sec + 0.60) * FPS)),
            "mode": "closure",
        },
    ]

    max_step = float(np.max(np.abs(np.diff(audio_energy))))
    print(f"[ok] master-mix-ep03.wav written ({TOTAL_SEC}s, peak={peak:.3f}, maxEnergyStep={max_step:.4f})")
    print(f"     lightsOut={lightsout_sec:.2f}s (f{lightsout_frame}) | breakout={breakout_sec:.2f}s (f{breakout_frame}) | island={fc_island_sec:.2f}s (f{island_frame})")
    print(f"     crowd={fc_crowd_sec:.2f}s (f{crowd_frame}) | both={fc_both_sec:.2f}s (f{both_frame}) | closure={fc_closure_sec:.2f}s (f{closure_frame})")
    print(f"     blinkBeatFrame={blink_beat_frame} ({blink_sec:.2f}s) | catMorphFrame={cat_morph_frame} ({pause_center_sec:.2f}s) | outroEndFrame={outro_end_frame} ({outro_end_sec:.2f}s)")
    for w in voice_windows:
        print(f"     [VO] {w['id']:20s} {w['startSec']:5.2f}s - {w['endSec']:5.2f}s (f{w['startFrame']}..f{w['endFrame']}) | {w['text']}")

    cues_ts = f"""// 自动生成 — BeingSmallWorldEP03（{TOTAL_SEC}s 9:16 竖屏午后晴天版）音画同步时间轴（{TOTAL_SEC}s / {TOTAL_FRAMES}f @ {FPS}fps）
export const EP03_FPS = {FPS};
export const EP03_TOTAL_SEC = {TOTAL_SEC};
export const EP03_TOTAL_FRAMES = {TOTAL_FRAMES};

export const EP03_TIMELINE = {{
  act1Start: 0,           // 0.00s: ACT 1 · 午后敞窗画室 + 干声钩子 + 刮刀点燃南法敞窗活画 + 书封主标题
  brushStart: 92,         // 3.07s: 念到「半成品念头」，三层刮刀油画起笔点燃敞窗活画
  brushEnd: 186,          // 6.20s: 敞窗油画完全铺满并旁路遮罩
  act2Start: 278,         // 9.27s: ACT 2A · 暗房「三句留白」日光暖金 × 青碧短笔刷（9.27--13.70s）
  doorwayStart: 406,      // 13.53s: ACT 2B-入口 · 放完 14.40s 前奏泛音气口 -> 纯声「欢迎收听 Being 的声场」-> 推门显影
  welcomeVoiceFrame: {int(round(welcome_spoken_start * FPS))},  // {welcome_spoken_start:.2f}s: 欢迎收听 Being 的声场
  doorRevealFrame: 498,   // 16.60s: 欢迎语彻底归零后，暗房门缝左右优雅推开
  darkroomStart: 530,     // 17.67s: ACT 2B-静读 · Clip 1 手机暗房起播（17.95s / f539 开口同步笔刷扫亮「独处的时候有地方可以尽兴地折腾」）
  vinylClickFrame: 819,   // 27.30s: 读完「碰撞。」，午后金丝吻上黑胶落针 + 暖金×晴空青碧双色涟漪 + 原曲 14.42s 自然起针
  lightsOutFrame: {lightsout_frame},    // {lightsout_sec:.2f}s: 精准踩在「拆成七八道亮」后 0.65s 极净气口点开真实「熄灯听画」
  breakoutFrame: {breakout_frame},     // {breakout_sec:.2f}s: 双真空谷底无缝接轨 Final Chorus，破框绽放第二境《晴空纸岛》
  islandFrame: {island_frame},       // {fc_island_sec:.2f}s: 唱至「看纸上的风，吹醒指尖的岛」
  crowdFrame: {crowd_frame},        // {fc_crowd_sec:.2f}s: 唱至「走回人群，撞见笑声」，顺晚风刮刀溶入第三境《晚风街角》
  bothGlowFrame: {both_frame},     // {fc_both_sec:.2f}s: 唱至「一个人发着光，两个人也在笑」
  closureFrame: {closure_frame},      // {fc_closure_sec:.2f}s: 唱至「这两件小小快乐，够我一路哼到老」+ 双光斑交汇闭环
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

export const EP03_VOICE_CUES = {json.dumps(voice_windows, ensure_ascii=False, indent=2)} as const;

export const EP03_LYRIC_CUES = {json.dumps(lyric_cues, ensure_ascii=False, indent=2)} as const;

export const EP03_AUDIO_ENERGY: number[] = {json.dumps(audio_energy)};
export const EP03_VOICE_ENERGY: number[] = {json.dumps(voice_energy)};
export const EP03_BAND_SPECTRUM: number[][] = {json.dumps(band_list)};
"""
    OUT_CUES.parent.mkdir(parents=True, exist_ok=True)
    OUT_CUES.write_text(cues_ts, encoding="utf-8")
    print(f"[ok] wrote {OUT_CUES}")


if __name__ == "__main__":
    main()
