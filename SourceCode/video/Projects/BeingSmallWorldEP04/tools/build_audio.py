# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP04（9:16 视频号主版 · 80.4s 晨光穹顶温润终混版）· 单轨 48kHz 离线预混与平滑能量/声波时间轴生成器
100% 声学同源《管它坎坷》（Bb 大调 · 76 BPM 钢弦指弹木吉他 + 暖阳大提琴 + Being 真实换声版）与 EP.04 原声干声 S01/S03：
  - 零冷切、零隐蔽哼唱泄露、自然避开 190.66s Outro 尾唱微卡顿、ACT 3 整段 38.1s 一刀不剪直通：
    * ACT 1 + 2A (0.00..12.66s): 完整原生吉他大提琴前奏（0.02..12.68s）自然落入 12.68s 极静真空谷底（-58.9 dB）
    * ACT 2B-欢迎语 (12.75..14.95s): 复用 300--4500Hz 人声核心频段对齐的「欢迎收听 Being 的声场。」
    * ACT 2B-静读底乐 (14.95..31.70s): 取全曲最纯净温润的纯器乐尾奏前段（193.65..210.40s，亲耳核验 100% 零人声零哼唱）经 3.2kHz 丝绒低通托底
    * ACT 3A + 3B + 3C 零剪辑直通 (31.80..69.90s): 取 Pre-Chorus 1 + 完整 Chorus 1（37.75..75.85s，38.10s 一刀不剪！）：
      - 31.80s 黑胶落针 -> 「光落上手背 / 风吹过发梢」
      - 37.60s（原曲 43.55s 口哨后 1.5s 干净呼吸气口）点开真实「熄灯听画」-> 「天色这么亮 / 走出去 刚刚好」
      - 44.87s（原曲 50.82s -40dB 呼吸谷底）破框绽放第二境《拱廊画角》-> 「前路开阔 管它坎坷 / 走着走着 天就自己高起来 / 刚亮起的念头 顺手留下来 / 写几行字 哼半句调 先让自己自在」
      - 58.99s（原曲 64.94s）顺晨风刮刀溶入第三境《高坡晴径》-> 「前路开阔 管它坎坷 / 抬头望 远方正慢慢亮开 / 脚下的石子 也踩出清脆节拍」（落入 75.80s -46.8dB 真空谷底）
    * ACT 4 固定品牌终章 (69.67..80.40s): 1.35s 丝绒交叉淡化接入同源纯吉他大提琴真实尾奏（199.10..211.28s），自然收在 Bb 大调清脆泛音主和弦！
"""

import json
import math
import wave
from pathlib import Path

import numpy as np

SR = 48000
FPS = 30
TOTAL_SEC = 80.40
TOTAL_SAMPLES = int(round(TOTAL_SEC * SR))
TOTAL_FRAMES = int(round(TOTAL_SEC * FPS))  # 2412f

ROOT = Path(__file__).resolve().parents[3]
EP04_PODCAST_DIR = ROOT.parent / "episodes" / "ep-04-open-road-ahead"
EP01_RES = ROOT / "Projects" / "BeingSmallWorldEP01" / "resource"
EP04_DIR = ROOT / "Projects" / "BeingSmallWorldEP04"
EP04_RES = EP04_DIR / "resource"

SONG_WAV = EP04_RES / "audio" / "theme-song-48k.wav"
DRY_S01_WAV = EP04_PODCAST_DIR / "tts" / "S01.wav"
DRY_S03_WAV = EP04_PODCAST_DIR / "tts" / "S03.wav"
WELCOME_WAV = EP01_RES / "vo_welcome" / "S01.wav"
WELCOME_META = EP01_RES / "vo_welcome" / "S01.meta.json"
OUTRO_WAV = EP01_RES / "vo" / "S01.wav"
OUTRO_META = EP01_RES / "vo" / "S01.meta.json"
OUTRO_WORDS = EP01_RES / "vo" / "S01.json"

OUT_WAV = ROOT / "public" / "being-small-world-ep04" / "audio" / "master-mix-ep04.wav"
OUT_CUES = EP04_DIR / "src" / "audio-cues.ts"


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


def warm_eq(stereo: np.ndarray, presence_cut_db: float = -1.3, lp_hz: float | None = None, hp_hz: float = 42.0) -> np.ndarray:
    """轻柔暗房母带 EQ：保留原声钢弦与大提琴通透泛音，仅微驯尖锐毛刺与次低频。"""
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
    """温暖清透的 Bb 大调毡面钢琴轻点单音（与钢弦木吉他及大提琴自然相融）。"""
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
    dry_s03 = read_wav_stereo(DRY_S03_WAV, SR)
    welcome_raw = read_wav_stereo(WELCOME_WAV, SR)
    welcome_meta = json.loads(WELCOME_META.read_text(encoding="utf-8"))
    outro_raw = read_wav_stereo(OUTRO_WAV, SR)
    outro_meta = json.loads(OUTRO_META.read_text(encoding="utf-8"))
    outro_words = json.loads(OUTRO_WORDS.read_text(encoding="utf-8")) if OUTRO_WORDS.exists() else []

    # ------------------------------------------------------------------
    # 1) 晨光开阔配乐主轨（100% Bb 大调同源《管它坎坷》，零冷切、零哼唱泄露）
    # ------------------------------------------------------------------
    bgm = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)

    # ACT 1 + ACT 2A (0.00..12.66s): 完整钢弦指弹+大提琴前奏（0.02..12.68s），自然落入 -58.9dB 真空谷底
    intro_bed = warm_eq(slice_sec(song, 0.02, 12.68), presence_cut_db=-0.8, lp_hz=12000.0)
    rms_intro = active_rms(intro_bed)
    if rms_intro > 1e-4:
        intro_bed = intro_bed * (0.086 / rms_intro)
    place_add(bgm, intro_bed, dst_sec=0.0, fade_in_s=0.18, fade_out_s=0.32, gain=1.00)

    # ACT 2B-静读底乐 (14.95..31.70s): 纯器乐真实尾奏（193.65..210.40s，零人声零哼唱）经 3.2kHz 丝绒低通托底
    interlude_bed = warm_eq(slice_sec(song, 193.65, 210.40), presence_cut_db=-1.8, lp_hz=3200.0)
    rms_interlude = active_rms(interlude_bed)
    if rms_interlude > 1e-4:
        interlude_bed = interlude_bed * (0.056 / rms_interlude)
    place_add(bgm, interlude_bed, dst_sec=14.95, fade_in_s=1.20, fade_out_s=1.35, gain=1.00)

    # ACT 3 + ACT 4 (31.80..80.40s):
    #   - Part A+B+C (ACT 3A + 3B + 3C): Pre-Chorus 1 + 完整 Chorus 1（37.75..75.85s，38.10s 一刀不剪！）
    #   - Part D (ACT 4): 1.35s 丝绒交叉淡化接入真实纯器乐尾奏（199.10..211.28s），自然落回 Bb 大调尾奏和弦！
    SONG_START_SEC = 31.80
    SONG_SRC_START = 37.75
    SONG_SRC_END = 75.85

    p_main = warm_eq(slice_sec(song, SONG_SRC_START, SONG_SRC_END), presence_cut_db=-1.3, lp_hz=11200.0)
    p_main *= 0.104 / max(1e-4, active_rms(p_main))

    p_out = warm_eq(slice_sec(song, 199.10, 211.28), presence_cut_db=-1.5, lp_hz=6200.0)
    p_out *= 0.072 / max(1e-4, active_rms(p_out[: int(round(8.2 * SR))]))

    song_34 = xfade_equal_power(p_main, p_out, 1.35)
    place_add(bgm, song_34, dst_sec=SONG_START_SEC, fade_in_s=0.06, fade_out_s=0.65, gain=1.00)

    # 精确映射所有音乐里程碑（绝对秒数 = SONG_START_SEC + (src_sec - SONG_SRC_START)）
    map_song = lambda src_s: SONG_START_SEC + (src_s - SONG_SRC_START)
    lightsout_sec = map_song(43.55)      # 37.60s（精准踩在「风吹过发梢」口哨退净后的 1.5s 干净气口）
    breakout_sec = map_song(50.82)       # 44.87s（-40dB 呼吸谷底，破框绽放第二境《拱廊画角》）
    notes_sec = map_song(57.85)          # 51.90s（「刚亮起的念头 顺手留下来 / 写几行字 哼半句调 先让自己自在」）
    ridge_sec = map_song(64.94)          # 58.99s（顺晨风刮刀溶入第三境《高坡晴径》：「前路开阔 管它坎坷 / 抬头望 远方正慢慢亮开」）
    closure_sec = map_song(70.46)        # 64.51s（「脚下的石子 也踩出清脆节拍」-> 双轨穹拱开阔闭环！）
    chorus_end_sec = map_song(75.20)     # 69.25s（尾字「拍」落净，自然滑入 -46.8dB 真空谷底与 ACT 4 品牌终章）

    # ------------------------------------------------------------------
    # 2) 人声干声独白轨（按 300--4500Hz 核心人声频段齐平主理人真实响度）
    # ------------------------------------------------------------------
    vo = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    voice_windows = []

    ref_reading = slice_sec(dry_s03, 33.40, 48.55)
    ref_reading_norm = ref_reading * (0.168 / max(0.01, active_rms(ref_reading)))
    target_speech_rms = speech_band_rms(ref_reading_norm, SR) * (10.0 ** (1.6 / 20.0))

    welcome_src_start = max(0.0, float(welcome_meta[0]["start"]) - 0.10)
    welcome_src_end = float(welcome_meta[-1]["end"]) + 0.18
    WELCOME_DST_START = 12.75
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
    OUTRO_DST_START = 71.20  # 莫奈光环合拢(71.00s)后从容开声，~77.36s 落净，留 3.04s 烫金扫光与 Bb 大调真实吉他尾和弦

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
            "id": "act1_open_road_hook",
            "arr": dry_s01,
            "src_start": 0.15,
            "src_end": 7.35,
            "dst_start": 0.48,
            "text": "拉着 AI 和自己折腾的这一年，我发现自己好像真的在 AI 时代找到了一种很扎实的乐趣。",
            "gain_rms": 0.165,
        },
        {
            "id": "act2_reading",
            "arr": dry_s03,
            "src_start": 33.40,
            "src_end": 48.55,
            "dst_start": 16.05,
            "text": "手里有能把结构立稳的能力，日常的间隙里又在慢慢养着一个让自己满意的「世界」。很多事情不再只有一条窄路可走，视野和余地都在一点点打开。前路开阔，管它坎坷。",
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
    door_s_idx = int(round(14.90 * SR))
    door_e_idx = int(round(16.10 * SR))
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
    # 4) 极克制同调（Bb 大调）毡面钢琴轻点音效 + Bbmaj9 星盘尾韵
    # ------------------------------------------------------------------
    sfx = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    # ACT 2A 三句留白轻点：明朗开阔 Bb 大调上行三音（Bb4 -> D5 -> F5）
    add_felt_piano_note(sfx, 8.90, 466.16, 0.028, pan=-0.26, dur_sec=1.35)   # Bb4
    add_felt_piano_note(sfx, 10.05, 587.33, 0.026, pan=0.00, dur_sec=1.35)   # D5
    add_felt_piano_note(sfx, 11.20, 698.46, 0.030, pan=0.26, dur_sec=1.55)   # F5

    # 点「熄灯听画」极轻低暖收光提示音（精准落在 37.60s 干净气口上，绝不抢唱）
    add_felt_piano_note(sfx, lightsout_sec - 0.04, 349.23, 0.016, pan=0.18, dur_sec=1.10)  # F4

    # 尾声极轻 Bbmaj9 温暖星盘余韵（Bb4, C5, D5, F5, A5）
    chime_start = int(round((outro_end_sec + 0.14) * SR))
    chime_dur = int(round(2.4 * SR))
    chime_freqs = [466.16, 523.25, 587.33, 698.46, 880.00]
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

    lightsout_frame = int(round(lightsout_sec * FPS))      # 1128
    breakout_frame = int(round(breakout_sec * FPS))        # 1346
    notes_frame = int(round(notes_sec * FPS))              # 1557
    ridge_frame = int(round(ridge_sec * FPS))              # 1770
    closure_frame = int(round(closure_sec * FPS))          # 1935
    act4_start_frame = 2090                                # 69.67s
    wreath_start_frame = 2096                              # 69.87s
    wreath_end_frame = 2130                                # 71.00s
    cat_wake_frame = 2054                                  # 68.47s
    arc_launch_frame = 2064                                # 68.80s

    lyric_cues = [
        {
            "id": "l1_pc1_top",
            "line1": "光落上手背",
            "line2": "风吹过发梢",
            "startSec": round(map_song(37.96), 2),
            "endSec": round(lightsout_sec, 2),
            "startFrame": int(round(map_song(37.96) * FPS)),
            "endFrame": lightsout_frame,
            "mode": "darkroom",
        },
        {
            "id": "l2_lightsout",
            "line1": "天色这么亮",
            "line2": "走出去 刚刚好",
            "startSec": round(lightsout_sec, 2),
            "endSec": round(breakout_sec, 2),
            "startFrame": lightsout_frame,
            "endFrame": breakout_frame,
            "mode": "lightsout",
        },
        {
            "id": "l3_c1_open",
            "line1": "前路开阔，管它坎坷",
            "line2": "走着走着，天就自己高起来",
            "startSec": round(breakout_sec, 2),
            "endSec": round(notes_sec - 0.10, 2),
            "startFrame": breakout_frame,
            "endFrame": notes_frame - 3,
            "mode": "climax_alcove_open",
        },
        {
            "id": "l4_c1_world",
            "line1": "刚亮起的念头 顺手留下来",
            "line2": "写几行字 哼半句调，先让自己自在",
            "startSec": round(notes_sec, 2),
            "endSec": round(ridge_sec - 0.08, 2),
            "startFrame": notes_frame,
            "endFrame": ridge_frame - 2,
            "mode": "climax_alcove_world",
        },
        {
            "id": "l5_c1_horizon",
            "line1": "前路开阔，管它坎坷",
            "line2": "抬头望，远方正慢慢亮开",
            "startSec": round(ridge_sec, 2),
            "endSec": round(closure_sec - 0.10, 2),
            "startFrame": ridge_frame,
            "endFrame": closure_frame - 3,
            "mode": "climax_ridge",
        },
        {
            "id": "l6_c1_closure",
            "line1": "脚下的石子，也踩出清脆节拍",
            "line2": "",
            "startSec": round(closure_sec, 2),
            "endSec": round(chorus_end_sec + 0.50, 2),
            "startFrame": closure_frame,
            "endFrame": int(round((chorus_end_sec + 0.50) * FPS)),
            "mode": "closure",
        },
    ]

    max_step = float(np.max(np.abs(np.diff(audio_energy))))
    print(f"[ok] master-mix-ep04.wav written ({TOTAL_SEC}s, peak={peak:.3f}, maxEnergyStep={max_step:.4f})")
    print(f"     lightsOut={lightsout_sec:.2f}s (f{lightsout_frame}) | breakout={breakout_sec:.2f}s (f{breakout_frame}) | notes={notes_sec:.2f}s (f{notes_frame})")
    print(f"     ridge={ridge_sec:.2f}s (f{ridge_frame}) | closure={closure_sec:.2f}s (f{closure_frame}) | chorusEnd={chorus_end_sec:.2f}s")
    print(f"     blinkBeatFrame={blink_beat_frame} ({blink_sec:.2f}s) | catMorphFrame={cat_morph_frame} ({pause_center_sec:.2f}s) | outroEndFrame={outro_end_frame} ({outro_end_sec:.2f}s)")
    for w in voice_windows:
        print(f"     [VO] {w['id']:20s} {w['startSec']:5.2f}s - {w['endSec']:5.2f}s (f{w['startFrame']}..f{w['endFrame']}) | {w['text']}")

    cues_ts = f"""// 自动生成 — BeingSmallWorldEP04（{TOTAL_SEC}s 9:16 竖屏晨光穹顶版）音画同步时间轴（{TOTAL_SEC}s / {TOTAL_FRAMES}f @ {FPS}fps）
export const EP04_FPS = {FPS};
export const EP04_TOTAL_SEC = {TOTAL_SEC};
export const EP04_TOTAL_FRAMES = {TOTAL_FRAMES};

export const EP04_TIMELINE = {{
  act1Start: 0,           // 0.00s: ACT 1 · 铸铁玻璃穹顶 + 干声钩子 + 刮刀点燃前推穹顶活画 + 书封主标题
  brushStart: 86,         // 2.87s: 念到「这一年，」，三层刮刀油画起笔点燃前推中的玻璃穹顶活画
  brushEnd: 178,          // 5.93s: 玻璃穹顶油画完全铺满并旁路遮罩
  act2Start: 261,         // 8.70s: ACT 2A · 暗房「三句留白」暖金 × 天青短笔刷（8.70--12.67s）
  doorwayStart: 378,      // 12.60s: ACT 2B-入口 · 放完 12.68s 前奏真空谷底 -> 纯声「欢迎收听 Being 的声场」-> 推门显影
  welcomeVoiceFrame: {int(round(welcome_spoken_start * FPS))},  // {welcome_spoken_start:.2f}s: 欢迎收听 Being 的声场
  doorRevealFrame: 450,   // 15.00s: 欢迎语彻底归零后，暗房门缝左右优雅推开
  darkroomStart: 476,     // 15.87s: ACT 2B-静读 · Clip 1 手机暗房起播（16.17s / f485 开口同步笔刷扫亮压轴三句）
  vinylClickFrame: 954,   // 31.80s: 读完「管它坎坷。」，晨光金丝吻上黑胶落针 + 暖金×电光天青双色涟漪 + 原曲 37.75s 自然起针
  lightsOutFrame: {lightsout_frame},    // {lightsout_sec:.2f}s: 精准踩在「风吹过发梢」口哨退净气口点开真实「熄灯听画」
  breakoutFrame: {breakout_frame},     // {breakout_sec:.2f}s: 0 剪辑自然呼吸谷底破框绽放第二境《拱廊画角》
  notesFrame: {notes_frame},        // {notes_sec:.2f}s: 唱至「刚亮起的念头 顺手留下来 / 写几行字 哼半句调 先让自己自在」
  ridgeFrame: {ridge_frame},        // {ridge_sec:.2f}s: 唱至「前路开阔 管它坎坷 / 抬头望 远方正慢慢亮开」，顺晨风刮刀溶入第三境《高坡晴径》
  closureFrame: {closure_frame},      // {closure_sec:.2f}s: 唱至「脚下的石子，也踩出清脆节拍」+ 双轨开阔穹拱光弧闭环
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

export const EP04_VOICE_CUES = {json.dumps(voice_windows, ensure_ascii=False, indent=2)} as const;

export const EP04_LYRIC_CUES = {json.dumps(lyric_cues, ensure_ascii=False, indent=2)} as const;

export const EP04_AUDIO_ENERGY: number[] = {json.dumps(audio_energy)};
export const EP04_VOICE_ENERGY: number[] = {json.dumps(voice_energy)};
export const EP04_BAND_SPECTRUM: number[][] = {json.dumps(band_list)};
"""
    OUT_CUES.parent.mkdir(parents=True, exist_ok=True)
    OUT_CUES.write_text(cues_ts, encoding="utf-8")
    print(f"[ok] wrote {OUT_CUES}")


if __name__ == "__main__":
    main()
