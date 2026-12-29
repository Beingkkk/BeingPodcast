# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP05（9:16 视频号主版 · 82.6s 雨后暮光晚风温润终混版）· 单轨 48kHz 离线预混与平滑能量/声波时间轴生成器
100% 声学同源《风穿过肩膀》（F 大调 · 80 BPM 纯三角钢琴 + 轻原声木吉他 + 清亮人声）与 EP.05 原声干声 S01/S05：
  - 实听排雷并自然绕开三处雷区（Verse 2 轻微嘴瓢、Bridge 轻微漏字、209.5s 内嵌口播落款），全程零冷切、零哼唱泄露：
    * ACT 1 + 2A (0.00..10.72s): 100% 完整纯钢琴前奏（0.00..10.72s）零剪辑自然落入 -49.7 dB 真空谷底
    * ACT 2B-欢迎语 (11.55..13.60s): 复用 300--4500Hz 人声核心频段对齐的「欢迎收听 Being 的声场。」
    * ACT 2B-静读底乐 (13.75..30.25s): 取全曲最纯净的 16.5s 无声纯钢琴木吉他 Interlude 2（135.10..151.60s）经 3.2kHz 丝绒低通托底
    * ACT 3 + ACT 4 前半 48.7s 零剪辑直通 (30.40..79.10s): 取 Verse 1b + 完整 Chorus 1 + 自然续接 Interlude 1（27.10..75.80s 一刀不剪！）：
      - 30.40s 黑胶落针 -> 「呼出一口气，心里多了余地 / 晚风吹过来，带着雨后气息」
      - 37.80s（原曲 34.50s -35.3dB 极净气口）点开真实「熄灯听画」-> 「每一段路口，都藏着点新意 / 顺着光往前，新一程刚开启」
      - 46.66s（原曲 43.36s -34.2dB 呼吸谷底）破框绽放第二境《晚风林荫街角》-> 「风穿过肩膀...把想法放风里，听真实回响」
      - 62.40s（原曲 59.10s）顺晚风刮刀溶入第三境《暮光开阔路口》-> 「往前多走几步，看火花点亮 / 前路这么长，边走边看晴朗」
      - 71.64s（原曲 68.34s）尾字「朗」落净，零剪辑直入纯钢琴木吉他 Interlude 1 承接 ACT 4 品牌终章！
    * ACT 4 真实钢琴尾韵 (76.35..82.60s): 在片尾独白闪避期以 2.75s 丝绒交叉淡化接入原曲真实纯钢琴尾和弦（215.20..221.45s），纯净收于 F 大调主和弦！
"""

import json
import math
import wave
from pathlib import Path

import numpy as np

SR = 48000
FPS = 30
TOTAL_SEC = 82.60
TOTAL_SAMPLES = int(round(TOTAL_SEC * SR))
TOTAL_FRAMES = int(round(TOTAL_SEC * FPS))  # 2478f

ROOT = Path(__file__).resolve().parents[3]
EP05_PODCAST_DIR = ROOT.parent / "episodes" / "ep-05-shedding-the-old-shell"
EP01_RES = ROOT / "Projects" / "BeingSmallWorldEP01" / "resource"
EP05_DIR = ROOT / "Projects" / "BeingSmallWorldEP05"
EP05_RES = EP05_DIR / "resource"

SONG_WAV = EP05_RES / "audio" / "theme-song-48k.wav"
DRY_S01_WAV = EP05_PODCAST_DIR / "tts" / "S01.wav"
DRY_S05_WAV = EP05_PODCAST_DIR / "tts" / "S05.wav"
WELCOME_WAV = EP01_RES / "vo_welcome" / "S01.wav"
WELCOME_META = EP01_RES / "vo_welcome" / "S01.meta.json"
OUTRO_WAV = EP01_RES / "vo" / "S01.wav"
OUTRO_META = EP01_RES / "vo" / "S01.meta.json"
OUTRO_WORDS = EP01_RES / "vo" / "S01.json"

OUT_WAV = ROOT / "public" / "being-small-world-ep05" / "audio" / "master-mix-ep05.wav"
OUT_CUES = EP05_DIR / "src" / "audio-cues.ts"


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
    """轻柔暗房母带 EQ：保留三角钢琴与清亮女声通透度，轻驯高音区微刺与次低频。"""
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
    """温暖清透的 F 大调毡面钢琴轻点单音（与原曲纯三角钢琴自然融为一体）。"""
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
    # 1) 雨后晚风配乐主轨（100% F 大调同源《风穿过肩膀》，零冷切、零口误、零口播残留）
    # ------------------------------------------------------------------
    bgm = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)

    # ACT 1 + ACT 2A (0.00..10.72s): 完整纯钢琴前奏（0.00..10.72s），自然落入 -49.7dB 真空谷底
    intro_bed = warm_eq(slice_sec(song, 0.00, 10.72), presence_cut_db=-0.8, lp_hz=12000.0)
    rms_intro = active_rms(intro_bed)
    if rms_intro > 1e-4:
        intro_bed = intro_bed * (0.086 / rms_intro)
    place_add(bgm, intro_bed, dst_sec=0.0, fade_in_s=0.10, fade_out_s=0.30, gain=1.00)

    # ACT 2B-静读底乐 (13.75..30.25s): 纯器乐 Interlude 2（135.10..151.60s，100% 零人声零哼唱）经 3.2kHz 丝绒低通托底
    interlude_bed = warm_eq(slice_sec(song, 135.10, 151.60), presence_cut_db=-1.8, lp_hz=3200.0)
    rms_interlude = active_rms(interlude_bed)
    if rms_interlude > 1e-4:
        interlude_bed = interlude_bed * (0.056 / rms_interlude)
    place_add(bgm, interlude_bed, dst_sec=13.75, fade_in_s=1.15, fade_out_s=1.25, gain=1.00)

    # ACT 3 + ACT 4 (30.40..82.60s):
    #   - Part A (30.40..79.10s): Verse 1b + 完整 Chorus 1 + 自然续接 Interlude 1（27.10..75.80s，48.70s 一刀不剪！）
    #     在进入 ACT 4 (72.00s) 后温柔平缓收低响度至 0.72×，并经丝绒 2.75s 交叉淡化接入真实纯钢琴尾和弦（215.20..221.45s）
    SONG_START_SEC = 30.40
    SONG_SRC_START = 27.10
    SONG_SRC_END = 75.80

    p_main = warm_eq(slice_sec(song, SONG_SRC_START, SONG_SRC_END), presence_cut_db=-1.4, lp_hz=11200.0)
    p_main *= 0.102 / max(1e-4, active_rms(p_main))

    # 进入 ACT 4 (comp 71.7..73.5s -> p_main 41.3..43.1s) 平滑收敛到 0.74 温润片尾响度
    env_main = np.ones(len(p_main), dtype=np.float32)
    dip0 = int(round((71.70 - SONG_START_SEC) * SR))
    dip1 = int(round((73.80 - SONG_START_SEC) * SR))
    if dip1 > dip0 and dip0 < len(p_main):
        n_dip = min(dip1, len(p_main)) - dip0
        t_dip = np.linspace(0.0, 1.0, n_dip, dtype=np.float32)
        s_dip = t_dip * t_dip * (3.0 - 2.0 * t_dip)
        env_main[dip0 : dip0 + n_dip] = 1.0 - 0.28 * s_dip
        if dip0 + n_dip < len(p_main):
            env_main[dip0 + n_dip :] = 0.72
    p_main *= env_main[:, None]

    # 真实纯钢琴尾和弦（215.20..221.45s，完整避开 209.5--214.8s 内嵌口播，收于清澈 F 大调主和弦）
    p_out = warm_eq(slice_sec(song, 215.20, 221.45), presence_cut_db=-1.2, lp_hz=7200.0)
    rms_out_head = active_rms(p_out[: int(round(3.5 * SR))], thresh=0.004)
    p_out *= 0.068 / max(1e-4, rms_out_head)

    # 48.70 + 6.25 - 2.75 = 52.20s -> 30.40 + 52.20 = 82.60s 精确贴合总长！
    song_34 = xfade_equal_power(p_main, p_out, 2.75)
    place_add(bgm, song_34, dst_sec=SONG_START_SEC, fade_in_s=0.06, fade_out_s=0.45, gain=1.00)

    # 精确映射所有音乐里程碑（绝对秒数 = SONG_START_SEC + (src_sec - SONG_SRC_START) = src_sec + 3.30）
    map_song = lambda src_s: SONG_START_SEC + (src_s - SONG_SRC_START)
    lightsout_sec = map_song(34.50)      # 37.80s（精准踩在 -35.3dB 极净气口，紧接「每一段路口 都藏着点新意」）
    breakout_sec = map_song(43.36)       # 46.66s（-34.2dB 呼吸谷底，破框绽放第二境《晚风林荫街角》）
    notes_sec = map_song(51.18)          # 54.48s（「手边有分寸，脚步踩得稳当 / 把想法放风里，听真实回响」）
    crossroad_sec = map_song(59.10)      # 62.40s（顺晚风刮刀溶入第三境《暮光开阔路口》：「往前多走几步，看火花点亮」）
    closure_sec = map_song(64.12)        # 67.42s（「前路这么长，边走边看晴朗」-> 晚风星火开阔闭环！）
    chorus_end_sec = map_song(68.34)     # 71.64s（尾字「朗」落净，零剪辑直入纯钢琴 Interlude 1 接 ACT 4 品牌终章）

    # ------------------------------------------------------------------
    # 2) 人声干声独白轨（按 300--4500Hz 核心人声频段齐平主理人真实响度）
    # ------------------------------------------------------------------
    vo = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    voice_windows = []

    ref_reading = slice_sec(dry_s05, 0.20, 15.55)
    ref_reading_norm = ref_reading * (0.168 / max(0.01, active_rms(ref_reading)))
    target_speech_rms = speech_band_rms(ref_reading_norm, SR) * (10.0 ** (1.6 / 20.0))

    welcome_src_start = max(0.0, float(welcome_meta[0]["start"]) - 0.10)
    welcome_src_end = float(welcome_meta[-1]["end"]) + 0.18
    WELCOME_DST_START = 11.55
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
    OUTRO_DST_START = 73.55  # 莫奈光环合拢(73.33s)后从容开声，~79.71s 落净，留 2.89s 烫金扫光与 F 大调真实钢琴尾和弦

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
            "id": "act1_shell_hook",
            "arr": dry_s01,
            "src_start": 3.64,
            "src_end": 11.34,
            "dst_start": 0.25,
            "text": "累是真的，不适感也非常真切。如果要我诚实说一句，我并不想再经历第二个今年。",
            "gain_rms": 0.165,
        },
        {
            "id": "act2_reading",
            "arr": dry_s05,
            "src_start": 0.20,
            "src_end": 15.55,
            "dst_start": 14.85,
            "text": "接下来大概不必再像今年这样紧绷着硬闯了。带着手头攒下来的工程判断，往技术与市场的缝隙里再多走几步，至于后面会碰出什么火花，不设限，边走边看就好。",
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
    door_s_idx = int(round(13.70 * SR))
    door_e_idx = int(round(14.90 * SR))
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
    # 4) 极克制同调（F 大调）毡面钢琴轻点音效 + Fmaj9 星盘尾韵
    # ------------------------------------------------------------------
    sfx = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    # ACT 2A 三句留白轻点：明朗舒朗 F 大调上行三音（A4 -> C5 -> F5）
    add_felt_piano_note(sfx, 8.00, 440.00, 0.027, pan=-0.26, dur_sec=1.35)   # A4
    add_felt_piano_note(sfx, 9.12, 523.25, 0.026, pan=0.00, dur_sec=1.35)    # C5
    add_felt_piano_note(sfx, 10.24, 698.46, 0.029, pan=0.26, dur_sec=1.55)   # F5

    # 点「熄灯听画」极轻低暖收光提示音（精准落在 37.80s 极净气口上，绝不抢唱）
    add_felt_piano_note(sfx, lightsout_sec - 0.04, 349.23, 0.015, pan=0.18, dur_sec=1.10)  # F4

    # 尾声极轻 Fmaj9 温暖星盘余韵（F4, G4, A4, C5, E5）
    chime_start = int(round((outro_end_sec + 0.14) * SR))
    chime_dur = int(round(2.4 * SR))
    chime_freqs = [349.23, 392.00, 440.00, 523.25, 659.25]
    t_ch = np.arange(chime_dur, dtype=np.float32) / SR
    ch_env = np.minimum(1.0, t_ch / 0.025) * np.exp(-t_ch * 1.95)
    ch_sig = np.zeros(chime_dur, dtype=np.float32)
    for k, f in enumerate(chime_freqs):
        ch_sig += np.sin(2.0 * math.pi * f * t_ch) / (k + 1.25)
    ch_val = ch_sig * ch_env * 0.012
    end_idx = min(TOTAL_SAMPLES, chime_start + chime_dur)
    if chime_start < TOTAL_SAMPLES:
        cl = end_idx - chime_start
        sfx[chime_start:end_idx, 0] += ch_val[:cl]
        sfx[chime_start:end_idx, 1] += ch_val[:cl]

    # ------------------------------------------------------------------
    # 5) 总线合成 + 软膝限幅保护 + 导出 48kHz 16-bit WAV
    # ------------------------------------------------------------------
    mix_arr = bgm * duck[:, None] + vo + sfx

    tail_s = TOTAL_SEC - 0.80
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

    lightsout_frame = int(round(lightsout_sec * FPS))      # 1134
    breakout_frame = int(round(breakout_sec * FPS))        # 1400
    notes_frame = int(round(notes_sec * FPS))              # 1634
    crossroad_frame = int(round(crossroad_sec * FPS))      # 1872
    closure_frame = int(round(closure_sec * FPS))          # 2023
    act4_start_frame = 2160                                # 72.00s
    wreath_start_frame = 2166                              # 72.20s
    wreath_end_frame = 2200                                # 73.33s
    cat_wake_frame = 2124                                  # 70.80s
    arc_launch_frame = 2134                                # 71.13s

    lyric_cues = [
        {
            "id": "l1_v1b_top",
            "line1": "呼出一口气，心里多了余地",
            "line2": "晚风吹过来，带着雨后气息",
            "startSec": round(map_song(27.36), 2),
            "endSec": round(lightsout_sec, 2),
            "startFrame": int(round(map_song(27.36) * FPS)),
            "endFrame": lightsout_frame,
            "mode": "darkroom",
        },
        {
            "id": "l2_lightsout",
            "line1": "每一段路口，都藏着点新意",
            "line2": "顺着光往前，新一程刚开启",
            "startSec": round(lightsout_sec, 2),
            "endSec": round(breakout_sec, 2),
            "startFrame": lightsout_frame,
            "endFrame": breakout_frame,
            "mode": "lightsout",
        },
        {
            "id": "l3_c1_breeze",
            "line1": "风穿过肩膀，呼吸这么舒畅",
            "line2": "心里腾出空，装满傍晚的光",
            "startSec": round(breakout_sec, 2),
            "endSec": round(notes_sec - 0.10, 2),
            "startFrame": breakout_frame,
            "endFrame": notes_frame - 3,
            "mode": "climax_boulevard_breeze",
        },
        {
            "id": "l4_c1_echo",
            "line1": "手边有分寸，脚步踩得稳当",
            "line2": "把想法放风里，听真实回响",
            "startSec": round(notes_sec, 2),
            "endSec": round(crossroad_sec - 0.08, 2),
            "startFrame": notes_frame,
            "endFrame": crossroad_frame - 2,
            "mode": "climax_boulevard_echo",
        },
        {
            "id": "l5_c1_sparks",
            "line1": "往前多走几步，看火花点亮",
            "line2": "",
            "startSec": round(crossroad_sec, 2),
            "endSec": round(closure_sec - 0.10, 2),
            "startFrame": crossroad_frame,
            "endFrame": closure_frame - 3,
            "mode": "climax_crossroad",
        },
        {
            "id": "l6_c1_closure",
            "line1": "前路这么长，边走边看晴朗",
            "line2": "",
            "startSec": round(closure_sec, 2),
            "endSec": round(chorus_end_sec + 0.35, 2),
            "startFrame": closure_frame,
            "endFrame": int(round((chorus_end_sec + 0.35) * FPS)),
            "mode": "closure",
        },
    ]

    max_step = float(np.max(np.abs(np.diff(audio_energy))))
    print(f"[ok] master-mix-ep05.wav written ({TOTAL_SEC}s, peak={peak:.3f}, maxEnergyStep={max_step:.4f})")
    print(f"     lightsOut={lightsout_sec:.2f}s (f{lightsout_frame}) | breakout={breakout_sec:.2f}s (f{breakout_frame}) | notes={notes_sec:.2f}s (f{notes_frame})")
    print(f"     crossroad={crossroad_sec:.2f}s (f{crossroad_frame}) | closure={closure_sec:.2f}s (f{closure_frame}) | chorusEnd={chorus_end_sec:.2f}s")
    print(f"     blinkBeatFrame={blink_beat_frame} ({blink_sec:.2f}s) | catMorphFrame={cat_morph_frame} ({pause_center_sec:.2f}s) | outroEndFrame={outro_end_frame} ({outro_end_sec:.2f}s)")
    for w in voice_windows:
        print(f"     [VO] {w['id']:20s} {w['startSec']:5.2f}s - {w['endSec']:5.2f}s (f{w['startFrame']}..f{w['endFrame']}) | {w['text']}")

    cues_ts = f"""// 自动生成 — BeingSmallWorldEP05（{TOTAL_SEC}s 9:16 竖屏雨后暮光版）音画同步时间轴（{TOTAL_SEC}s / {TOTAL_FRAMES}f @ {FPS}fps）
export const EP05_FPS = {FPS};
export const EP05_TOTAL_SEC = {TOTAL_SEC};
export const EP05_TOTAL_FRAMES = {TOTAL_FRAMES};

export const EP05_TIMELINE = {{
  act1Start: 0,           // 0.00s: ACT 1 · 雨后石板广场 + 干声钩子 + 刮刀点燃稳骨破云活画 + 书封主标题
  brushStart: 80,         // 2.67s: 念完「非常真切。」，三层刮刀油画起笔点燃破云暮光石板广场活画
  brushEnd: 172,          // 5.73s: 雨后石板广场油画完全铺满并旁路遮罩
  act2Start: 236,         // 7.87s: ACT 2A · 暗房「三句留白」熔金 × 暴风靛蓝短笔刷（7.87--11.45s）
  doorwayStart: 344,      // 11.47s: ACT 2B-入口 · 放完 10.72s 纯钢琴前奏真空谷底 -> 纯声「欢迎收听 Being 的声场」-> 推门显影
  welcomeVoiceFrame: {int(round(welcome_spoken_start * FPS))},  // {welcome_spoken_start:.2f}s: 欢迎收听 Being 的声场
  doorRevealFrame: 414,   // 13.80s: 欢迎语彻底归零后，暗房门缝左右优雅推开
  darkroomStart: 440,     // 14.67s: ACT 2B-静读 · Clip 1 手机暗房起播（14.85s / f446 开口同步笔刷扫亮压轴段 S05）
  vinylClickFrame: 912,   // 30.40s: 读完「边走边看就好。」，晚风金丝吻上黑胶落针 + 熔金×靛蓝双色涟漪 + 原曲 27.10s 自然起针
  lightsOutFrame: {lightsout_frame},    // {lightsout_sec:.2f}s: 精准踩在 34.50s (-35.3dB) 极净气口点开真实「熄灯听画」
  breakoutFrame: {breakout_frame},     // {breakout_sec:.2f}s: 0 剪辑自然呼吸谷底破框绽放第二境《晚风林荫街角》
  notesFrame: {notes_frame},        // {notes_sec:.2f}s: 唱至「手边有分寸，脚步踩得稳当 / 把想法放风里，听真实回响」
  crossroadFrame: {crossroad_frame},    // {crossroad_sec:.2f}s: 唱至「往前多走几步，看火花点亮」，顺晚风刮刀溶入第三境《暮光开阔路口》
  closureFrame: {closure_frame},      // {closure_sec:.2f}s: 唱至「前路这么长，边走边看晴朗」+ 晚风星火开阔光弧闭环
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

export const EP05_VOICE_CUES = {json.dumps(voice_windows, ensure_ascii=False, indent=2)} as const;

export const EP05_LYRIC_CUES = {json.dumps(lyric_cues, ensure_ascii=False, indent=2)} as const;

export const EP05_AUDIO_ENERGY: number[] = {json.dumps(audio_energy)};
export const EP05_VOICE_ENERGY: number[] = {json.dumps(voice_energy)};
export const EP05_BAND_SPECTRUM: number[][] = {json.dumps(band_list)};
"""
    OUT_CUES.parent.mkdir(parents=True, exist_ok=True)
    OUT_CUES.write_text(cues_ts, encoding="utf-8")
    print(f"[ok] wrote {OUT_CUES}")


if __name__ == "__main__":
    main()
