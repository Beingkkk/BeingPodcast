# -*- coding: utf-8 -*-
"""
BeingSmallWorldEP01（58.0s 短促版）· 单轨 48kHz 离线预混与平滑能量/声波时间轴生成器
- 全程 100% 声学同源：所有配乐与演唱均取自本篇原创曲《乐观那一步》（ep01.mp3）
- 干声独白零冲突：ACT 1 取自干声 ep01_S01.wav，ACT 2 取自官网无损干声 ep01-narration.mp4 (S04)，ACT 4 取自 being-tts 原生零拉伸 S01.wav
- 自动由 S01.meta.json / S01.json 派生 blinkBeatFrame / catMorphFrame / outroEndFrame
- 产出 48kHz 立体声 master-mix-ep01.wav 与 src/audio-cues.ts（含双向低通平滑能量 + 5 频带声波 + 逐句歌词时间表）
"""

import json
import math
from pathlib import Path

import av
import numpy as np
import soundfile as sf

SR = 48000
FPS = 30
SHIFT_SEC = 5.80
SHIFT_FRAMES = int(round(SHIFT_SEC * FPS))  # +174f: 完整放完 13s 前奏 + 静气纯声顺滑接入「欢迎收听 Being 的声场」
TOTAL_SEC = 58.0 + SHIFT_SEC                # 63.8s
TOTAL_SAMPLES = int(round(TOTAL_SEC * SR))
TOTAL_FRAMES = int(round(TOTAL_SEC * FPS))  # 1914f

ROOT = Path(__file__).resolve().parents[3]
EP01_PODCAST_DIR = ROOT.parent / "episodes" / "ep-01-small-foothold"
EP01_DIR = ROOT / "Projects" / "BeingSmallWorldEP01"
EP01_RES = EP01_DIR / "resource"

SONG_MP3 = EP01_PODCAST_DIR / "assets" / "theme-song.mp3"
DRY_S01_WAV = EP01_PODCAST_DIR / "tts" / "S01.wav"
NAR_MP4 = EP01_RES / "audio" / "ep01-narration.mp4"
WELCOME_WAV = EP01_RES / "vo_welcome" / "S01.wav"
WELCOME_META = EP01_RES / "vo_welcome" / "S01.meta.json"
OUTRO_WAV = EP01_RES / "vo" / "S01.wav"
OUTRO_META = EP01_RES / "vo" / "S01.meta.json"
OUTRO_WORDS = EP01_RES / "vo" / "S01.json"

OUT_WAV = ROOT / "public" / "being-small-world-ep01" / "audio" / "master-mix-ep01.wav"
OUT_CUES = EP01_DIR / "src" / "audio-cues.ts"


def decode_av_stereo(path: Path, target_sr: int = SR) -> np.ndarray:
    """用 PyAV 解码任意 mp3/mp4/wav 为 (N, 2) float32 48kHz 立体声。"""
    container = av.open(str(path))
    resampler = av.audio.resampler.AudioResampler(format="fltp", layout="stereo", rate=target_sr)
    chunks = []
    for frame in container.decode(audio=0):
        for rf in resampler.resample(frame):
            chunks.append(rf.to_ndarray())
    container.close()
    arr = np.concatenate(chunks, axis=1).T.astype(np.float32)
    return arr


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


def active_rms(stereo: np.ndarray, thresh: float = 0.015) -> float:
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
    """温暖的印象派毡面钢琴单音（严格匹配 Bb 大调，带早反射大厅空气感）。"""
    s0 = int(round(start_sec * SR))
    n = int(round(dur_sec * SR))
    t = np.arange(n, dtype=np.float32) / SR
    pan_l = math.cos(((pan + 1.0) * math.pi) / 4.0)
    pan_r = math.sin(((pan + 1.0) * math.pi) / 4.0)
    d1 = int(round(0.023 * SR))
    d2 = int(round(0.037 * SR))

    atk_n = int(round(0.010 * SR))
    atk = np.ones(n, dtype=np.float32)
    atk[:atk_n] = 0.5 - 0.5 * np.cos(np.linspace(0.0, math.pi, atk_n, dtype=np.float32))

    tail_n = int(round(0.14 * SR))
    tail = np.ones(n, dtype=np.float32)
    tail[-tail_n:] = np.linspace(1.0, 0.0, tail_n, dtype=np.float32)

    partials = [
        (1.0, 1.00, 2.2),
        (2.0007, 0.40, 3.9),
        (3.002, 0.13, 6.4),
        (4.006, 0.04, 9.8),
    ]
    sig = np.zeros(n, dtype=np.float32)
    for mult, amp, dec in partials:
        sig += amp * np.sin(2.0 * math.pi * freq_hz * mult * t) * np.exp(-t * dec)
    sig += 0.15 * np.sin(2.0 * math.pi * (freq_hz * 0.5) * t) * np.exp(-t * 28.0)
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
    """测量人耳最敏感的核心人声响度频段（300--4500Hz），避免低频轰鸣虚高 RMS 掩盖「听起来小声」。"""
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
    """将 TTS 干声按真实主理人频谱精准对齐：削减多余 80--240Hz 低频轰鸣，补齐 350--1100Hz 饱满度与 2--5kHz 贴麦清晰度。"""
    n = len(stereo)
    if n < 64:
        return stereo.copy()
    freqs = np.fft.rfftfreq(n, 1.0 / sr)
    # 干净高通 + 轻削多余次低频浑浊（原 TTS 80-300Hz 偏重导致核心中频偏弱 6-9dB）
    hp = 1.0 / np.sqrt(1.0 + (95.0 / np.maximum(freqs, 1.0)) ** 4)
    low_trim = 10.0 ** ((-3.2 * np.exp(-0.5 * ((np.log2(np.maximum(freqs, 20.0) / 145.0)) / 0.72) ** 2)) / 20.0)
    # 核心人声厚度（350--1100Hz +6.5dB，直接对齐真实 ACT1/ACT2 人声饱满度）
    mid_fill = 10.0 ** ((6.5 * np.exp(-0.5 * ((np.log2(np.maximum(freqs, 20.0) / 620.0)) / 0.82) ** 2)) / 20.0)
    # 贴麦口齿清晰与空气感（2000--5200Hz +5.5dB，消除「发闷、偏远、小声」感）
    pres_lift = 10.0 ** ((5.5 * np.exp(-0.5 * ((np.log2(np.maximum(freqs, 20.0) / 3100.0)) / 0.78) ** 2)) / 20.0)
    eq = hp * low_trim * mid_fill * pres_lift

    out = np.zeros_like(stereo, dtype=np.float32)
    for ch in range(2):
        spec = np.fft.rfft(stereo[:, ch].astype(np.float64))
        out[:, ch] = np.fft.irfft(spec * eq, n=n).astype(np.float32)

    # 极克制微暗房早反射（不糊字、仅添一丝自然空间融合度）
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
    print("[1/5] Decoding source stems via PyAV...")
    song = decode_av_stereo(SONG_MP3, SR)
    dry_s01 = decode_av_stereo(DRY_S01_WAV, SR)
    nar_full = decode_av_stereo(NAR_MP4, SR)
    welcome_raw = decode_av_stereo(WELCOME_WAV, SR)
    welcome_meta = json.loads(WELCOME_META.read_text(encoding="utf-8"))
    outro_raw = decode_av_stereo(OUTRO_WAV, SR)
    outro_meta = json.loads(OUTRO_META.read_text(encoding="utf-8"))
    outro_words = json.loads(OUTRO_WORDS.read_text(encoding="utf-8")) if OUTRO_WORDS.exists() else []

    # ------------------------------------------------------------------
    # 1) 铺底音乐与高潮歌曲主轨（全程 100% 降 B 大调同源、三段完整自然落音乐句、零异曲零掐断）
    # ------------------------------------------------------------------
    bgm = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)

    # ACT 1 + ACT 2A (0.00..13.10s): 一刀不剪完整放完原生大提琴 + 弦乐前奏，
    # 完整保留 10.2..12.6s 独奏提琴温柔下行解决与 12.6..13.10s 主和弦余韵气口（停在原唱 13.3s 开口前）
    intro_bed = slice_sec(song, 0.05, 13.15)
    place_add(bgm, intro_bed, dst_sec=0.0, fade_in_s=0.35, fade_out_s=0.50, gain=0.88)

    # ACT 2B-静读 (14.65..25.60s): 彻底弃用 79.25s 副歌后高昂弦乐间奏，改取本曲最温润安静的
    # 纯指弹木吉他 + 轻钢琴 + 低缓大提琴尾奏段（206.60..217.55s，10.95s 零人声零高昂提琴！），
    # 伴随暗房门缝推开温柔浮起，在点击黑胶落针瞬间柔和散尽，与片尾形成电影级音乐主题呼应！
    interlude_bed = slice_sec(song, 206.60, 217.55)
    rms_interlude = active_rms(interlude_bed)
    if rms_interlude > 1e-4:
        interlude_bed = interlude_bed * (0.118 / rms_interlude)
    SONG_START_SEC = 19.50 + SHIFT_SEC  # 25.30s（光标点击黑胶触发锚点）
    place_add(bgm, interlude_bed, dst_sec=14.65, fade_in_s=0.95, fade_out_s=0.95, gain=1.00)

    # ACT 3 + ACT 4 (26.30..63.80s): 亲耳精裁 167.52s 极静谷底起切（彻底剔除 166.52..167.48s 上一句「乐观——」尾音！），
    # 顺延 +1.00s 落位至 26.30s，确保「我能确认的地方很小」及后续全部鼓点/歌词/片尾与原时间轴 0.000 帧零偏移！
    VOCAL_CLEAN_OFFSET = 167.52 - 166.52  # +1.00s
    part_a = slice_sec(song, 167.52, 179.82)
    part_b = slice_sec(song, 185.30, 193.15)
    part_c = slice_sec(song, 199.15, 218.50)
    song_climax = xfade_equal_power(xfade_equal_power(part_a, part_b, 0.25), part_c, 0.40)
    rms_climax = active_rms(song_climax[: int(round(26.0 * SR))])
    if rms_climax > 1e-4:
        song_climax = song_climax * (0.165 / rms_climax)
    place_add(bgm, song_climax, dst_sec=SONG_START_SEC + VOCAL_CLEAN_OFFSET, fade_in_s=0.06, fade_out_s=0.90, gain=1.00)

    # 独立拉齐前奏电平，让前奏弦乐自然饱满（间奏与高潮已在合入前独立精准定标，互不串扰）
    act1_end_n = int(round(13.10 * SR))
    rms_1 = active_rms(bgm[:act1_end_n])
    if rms_1 > 1e-4:
        bgm[:act1_end_n] *= 0.138 / rms_1

    # ------------------------------------------------------------------
    # 2) 人声干声独白轨（按 300--4500Hz 人耳听感频段精准对齐真实主理人响度！）
    # ------------------------------------------------------------------
    vo = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    voice_windows = []

    # 以真实官网朗读 ACT 2（320.26..328.70s）归一后的人声核心频段响度为锚点，让「欢迎收听」与其听感完全齐平并略靠前 +1.8dB
    ref_reading = slice_sec(nar_full, 320.26, 328.70)
    ref_reading_norm = ref_reading * (0.174 / max(0.01, active_rms(ref_reading)))
    target_speech_rms = speech_band_rms(ref_reading_norm, SR) * (10.0 ** (1.8 / 20.0))

    welcome_src_start = max(0.0, float(welcome_meta[0]["start"]) - 0.10)  # 0.18s
    welcome_src_end = float(welcome_meta[-1]["end"]) + 0.18               # 2.30s
    WELCOME_DST_START = 13.08                                             # 实际开口 13.18s -> 15.02s
    welcome_clip = enhance_host_welcome(slice_sec(welcome_raw, welcome_src_start, welcome_src_end), SR)
    welcome_sp_rms = speech_band_rms(welcome_clip, SR)
    welcome_gain = target_speech_rms / max(0.005, welcome_sp_rms)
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
    OUTRO_DST_START = 47.65 + SHIFT_SEC

    # 精准查找「感谢收听」中点（锁死顶叶真猫慢眨眼峰 f051）与「我是 Being。」后气口（锁死变身 TIASAILE 徽章）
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
            "id": "act1_anxiety",
            "arr": dry_s01,
            "src_start": 0.14,
            "src_end": 1.66,
            "dst_start": 0.55,
            "text": "我偶尔会感到焦虑。",
            "gain_rms": 0.172,
        },
        {
            "id": "act1_foothold",
            "arr": dry_s01,
            "src_start": 65.18,
            "src_end": 68.56,
            "dst_start": 2.45,
            "text": "AI 进步得很快，而人找不到落脚点。",
            "gain_rms": 0.172,
        },
        {
            "id": "act2_reading",
            "arr": nar_full,
            "src_start": 320.26,
            "src_end": 328.70,
            "dst_start": 10.50 + SHIFT_SEC,
            "text": "手边还有一件愿意做的事，做的时候确实有乐趣，我就想先试试。我把这称为「乐观那一步」。",
            "gain_rms": 0.174,
        },
        {
            "id": "act4_outro",
            "arr": outro_raw,
            "src_start": outro_src_start,
            "src_end": outro_src_end,
            "dst_start": OUTRO_DST_START,
            "text": "".join(s["text"] for s in outro_meta),
            "gain_rms": 0.174,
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
    # 3) 平滑不对称 BGM 闪避（仅口播期闪避至 0.36，ACT 3 唱歌期保持 1.00 满能量）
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
    rel_door_c = math.exp(-1.0 / (0.26 * SR))  # 推门瞬间快速饱满释放，消除 15--16s 间奏塌陷
    door_s_idx = int(round(14.85 * SR))
    door_e_idx = int(round(16.18 * SR))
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
    # 4) 同调（Bb 大调）毡面钢琴轻点音效 + 暗房推门低暖共鸣和弦 + 尾声星盘余韵
    # ------------------------------------------------------------------
    sfx = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float32)
    # 暗房「三问留白」三道琥珀笔刷触发瞬间（7.56 / 8.76 / 9.96s，舒展错拍紧踩弦乐推升，Bb4 -> D5 -> F5）
    add_felt_piano_note(sfx, 7.56, 466.16, 0.044, pan=-0.26, dur_sec=1.35)  # Q1 · Bb4
    add_felt_piano_note(sfx, 8.76, 587.33, 0.042, pan=0.00, dur_sec=1.35)   # Q2 · D5
    add_felt_piano_note(sfx, 9.96, 698.46, 0.046, pan=0.26, dur_sec=1.55)   # Q3 · F5

    # 15.06s 暗房门缝推开瞬间不再叠加人工重和弦，让原曲 206.60s 真实的轻指弹木吉他与温润钢琴自然呼吸推门！

    # 25.25s 点击切换《乐观那一步》黑胶落针轻音：温润降 B 大调极轻毡面钢琴上行起气（Bb3 -> F4 -> Bb4），
    # 优雅衔接到 26.30s 零杂音零尾音清唱「我能确认的地方很小」
    add_felt_piano_note(sfx, 19.45 + SHIFT_SEC, 233.08, 0.036, pan=-0.16, dur_sec=1.65)  # Bb3 温润落针底音
    add_felt_piano_note(sfx, 19.58 + SHIFT_SEC, 349.23, 0.030, pan=0.00, dur_sec=1.50)   # F4 柔光过渡
    add_felt_piano_note(sfx, 19.72 + SHIFT_SEC, 466.16, 0.026, pan=0.14, dur_sec=1.35)   # Bb4 轻托清唱起音

    # 30.65s 点「熄灯听画」极轻低暖收光提示音（不抢人声）
    add_felt_piano_note(sfx, 24.85 + SHIFT_SEC, 349.23, 0.028, pan=0.20, dur_sec=1.20)  # F4

    # 尾声 Bb 大调星盘余韵（话音落净后轻响，与吉他大提琴尾奏天然融为一体）
    chime_start = int(round((outro_end_sec + 0.14) * SR))
    chime_dur = int(round(2.4 * SR))
    chime_freqs = [466.16, 587.33, 698.46, 932.33, 1174.66]
    t_ch = np.arange(chime_dur, dtype=np.float32) / SR
    ch_env = np.minimum(1.0, t_ch / 0.02) * np.exp(-t_ch * 1.9)
    ch_sig = np.zeros(chime_dur, dtype=np.float32)
    for k, f in enumerate(chime_freqs):
        ch_sig += np.sin(2.0 * math.pi * f * t_ch) / (k + 1.25)
    ch_val = ch_sig * ch_env * 0.018
    end_idx = min(TOTAL_SAMPLES, chime_start + chime_dur)
    if chime_start < TOTAL_SAMPLES:
        cl = end_idx - chime_start
        sfx[chime_start:end_idx, 0] += ch_val[:cl]
        sfx[chime_start:end_idx, 1] += ch_val[:cl]

    # ------------------------------------------------------------------
    # 5) 总线合成 + 软膝保护 + 导出 48kHz 16-bit WAV
    # ------------------------------------------------------------------
    mix_arr = bgm * duck[:, None] + vo + sfx

    # 最后 0.8s 柔和收幕淡出
    tail_s = TOTAL_SEC - 0.80
    tail_i0 = int(round(tail_s * SR))
    for i in range(tail_i0, TOTAL_SAMPLES):
        t = i / SR
        mix_arr[i] *= smoothstep(TOTAL_SEC, tail_s, t)

    # 温和软膝限幅（仅高于 0.85 的极少数瞬态平滑压限）
    abs_m = np.abs(mix_arr)
    over = abs_m > 0.85
    if np.any(over):
        mix_arr[over] = np.sign(mix_arr[over]) * (0.85 + 0.13 * np.tanh((abs_m[over] - 0.85) / 0.15))

    peak = float(np.max(np.abs(mix_arr)))
    OUT_WAV.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(OUT_WAV), mix_arr, SR, subtype="PCM_16")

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
        raw_audio[f] = min(1.0, math.sqrt(float(np.mean(mono_bgm[s:e] ** 2)) + 1e-12) * 4.2)
        raw_voice[f] = min(1.0, math.sqrt(float(np.mean(mono_vo[s:e] ** 2)) + 1e-12) * 4.2)
        c0 = max(0, min(TOTAL_SAMPLES - fft_win, s))
        spec = np.abs(np.fft.rfft(mono_bgm[c0 : c0 + fft_win] * hann)) / (fft_win * 0.25)
        for bi, bm in enumerate(band_masks):
            raw_bands[f, bi] = min(1.0, float(np.sqrt(np.mean(spec[bm] ** 2) + 1e-12)) * 3.8)

    audio_energy = [round(float(x), 4) for x in smooth_bidirectional(raw_audio, 0.045)]
    voice_energy = [round(float(x), 4) for x in smooth_bidirectional(raw_voice, 0.12)]
    bands_smooth = np.zeros_like(raw_bands)
    for bi in range(5):
        bands_smooth[:, bi] = smooth_bidirectional(raw_bands[:, bi], 0.14)
    band_list = [[round(float(v), 3) for v in row] for row in bands_smooth]

    # 精确推导 ACT 3 逐句歌词在 58.0s 成片中的帧区间
    #   Part A (src 166.52 -> dst 19.50):
    #     L1 [167.06..172.16] -> [20.04..25.14]
    #     L2 [172.16..179.74] -> [25.14..32.72] (鼓点爆发 @ src 177.0 -> dst 29.98s / f899)
    #   Part B (src 185.30 -> dst 19.50 + 13.05 = 32.55):
    #     L3 [185.38..192.86] -> [32.63..40.11]
    #   Part C (src 199.15 -> dst 19.50 + 20.50 = 40.00):
    #     L4 [199.28..205.62] -> [40.13..46.47]
    lyric_cues = [
        {
            "id": "l1_small",
            "line1": "我能确认的地方很小",
            "line2": "只够脚尖稳稳站住",
            "startSec": round(20.04 + SHIFT_SEC, 2),
            "endSec": round(25.14 + SHIFT_SEC, 2),
            "startFrame": int(round((20.04 + SHIFT_SEC) * FPS)),
            "endFrame": int(round((25.14 + SHIFT_SEC) * FPS)),
            "mode": "darkroom",
        },
        {
            "id": "l2_night",
            "line1": "不拿它赌一个明天",
            "line2": "也不和黑夜争胜负",
            "startSec": round(25.14 + SHIFT_SEC, 2),
            "endSec": round(32.60 + SHIFT_SEC, 2),
            "startFrame": int(round((25.14 + SHIFT_SEC) * FPS)),
            "endFrame": int(round((32.60 + SHIFT_SEC) * FPS)),
            "mode": "lightsout",
        },
        {
            "id": "l3_step",
            "line1": "趁手边这件事还有温度",
            "line2": "先往前走这一步",
            "startSec": round(32.63 + SHIFT_SEC, 2),
            "endSec": round(40.05 + SHIFT_SEC, 2),
            "startFrame": int(round((32.63 + SHIFT_SEC) * FPS)),
            "endFrame": int(round((40.05 + SHIFT_SEC) * FPS)),
            "mode": "climax",
        },
        {
            "id": "l4_here",
            "line1": "此刻，我确实站在这里",
            "line2": "",
            "startSec": round(40.13 + SHIFT_SEC, 2),
            "endSec": round(46.45 + SHIFT_SEC, 2),
            "startFrame": int(round((40.13 + SHIFT_SEC) * FPS)),
            "endFrame": int(round((46.45 + SHIFT_SEC) * FPS)),
            "mode": "foothold",
        },
    ]

    max_step = float(np.max(np.abs(np.diff(audio_energy))))
    print(f"[ok] master-mix-ep01.wav written ({TOTAL_SEC}s, peak={peak:.3f}, maxEnergyStep={max_step:.4f})")
    print(f"     blinkBeatFrame={blink_beat_frame} ({blink_sec:.2f}s) | catMorphFrame={cat_morph_frame} ({pause_center_sec:.2f}s) | outroEndFrame={outro_end_frame} ({outro_end_sec:.2f}s)")
    for w in voice_windows:
        print(f"     [VO] {w['id']:14s} {w['startSec']:5.2f}s - {w['endSec']:5.2f}s (f{w['startFrame']}..f{w['endFrame']}) | {w['text']}")

    cues_ts = f"""// 自动生成 — BeingSmallWorldEP01（{TOTAL_SEC}s 完整引导版）音画同步时间轴（{TOTAL_SEC}s / {TOTAL_FRAMES}f @ {FPS}fps）
export const EP01_FPS = {FPS};
export const EP01_TOTAL_SEC = {TOTAL_SEC};
export const EP01_TOTAL_FRAMES = {TOTAL_FRAMES};

export const EP01_TIMELINE = {{
  act1Start: 0,           // 0.00s: ACT 1 · 游移刻度 + 焦虑钩子 + 刮刀斜扫绘出琥珀书桌 + 主标题
  brushStart: 86,         // 2.87s: 刻度骤然制动，三层刮刀油画起笔
  brushEnd: 186,          // 6.20s: 油画完全铺满并旁路遮罩
  act2Start: 222,         // 7.40s: ACT 2A · 暗房「三问留白」舒展三道琥珀短笔刷（7.40--11.40s）+ 完整放完 13.1s 弦乐前奏落音
  doorwayStart: 340,      // 11.33s: ACT 2B-入口 · 提琴下行落音留白（11.33--13.18s）-> 纯干声「欢迎收听 Being 的声场」-> 同调大提琴揭幕
  darkroomEnter: 458,     // 15.27s: 引导语归零后暗房幕柔光揭开，完整清晰亮相 2.8K 官网
  darkroomStart: {306 + SHIFT_FRAMES},     // {10.20 + SHIFT_SEC:.2f}s: ACT 2B-静读 · 稳看片刻后真 2.8K 暗房随笔刷正式开读
  vinylClickFrame: {585 + SHIFT_FRAMES},   // {19.50 + SHIFT_SEC:.2f}s: 原声落完「乐观那一步」，点击黑胶落针 + 封面挖空油彩涟漪 + 0.54s 钢琴起气接清唱
  lightsOutFrame: {745 + SHIFT_FRAMES},    // {24.83 + SHIFT_SEC:.2f}s: 光标轻点真实「熄灯听画」进入暗房剧场
  breakoutFrame: {978 + SHIFT_FRAMES},     // {32.60 + SHIFT_SEC:.2f}s: 踩「争胜负」全乐队鼓点重拍破框入全屏 16:9 书桌活画高潮
  footholdFrame: {1204 + SHIFT_FRAMES},    // {40.13 + SHIFT_SEC:.2f}s: 骤然归静，唱出「此刻，我确实站在这里」+ 刻度单点坐标落定闭环
  catWakeFrame: {1362 + SHIFT_FRAMES},     // {45.40 + SHIFT_SEC:.2f}s: 左上角 TIASAILE 小猫星芒轻眨唤醒
  arcLaunchFrame: {1372 + SHIFT_FRAMES},   // {45.73 + SHIFT_SEC:.2f}s: 金星轨弧线甩出
  wreathStartFrame: {1392 + SHIFT_FRAMES}, // {46.40 + SHIFT_SEC:.2f}s: 精确切中莫奈光环 155° 起笔环绘成圆
  wreathEndFrame: {1426 + SHIFT_FRAMES},   // {47.53 + SHIFT_SEC:.2f}s: 莫奈光环闭环、顶叶真猫破窗探头
  act4Start: {1386 + SHIFT_FRAMES},        // {46.20 + SHIFT_SEC:.2f}s: ACT 4 · 固定品牌终章（莫奈光环 × 顶叶真猫变身徽章 + 样式 1 通栏大网址）
  blinkBeatFrame: {blink_beat_frame},   // {blink_sec:.2f}s: 精准踩中「感谢收听」正拍的真猫慢眨眼峰 (f051)
  catMorphFrame: {cat_morph_frame},    // {pause_center_sec:.2f}s: 精准踩中「我是 Being。」后天然呼吸气口变身 TIASAILE 徽章
  outroEndFrame: {outro_end_frame},    // {outro_end_sec:.2f}s: 片尾话音落净，触发网址烫金暖扫光 + 古铜金三星轻眨
  totalFrames: {TOTAL_FRAMES},
}} as const;

export const EP01_VOICE_CUES = {json.dumps(voice_windows, ensure_ascii=False, indent=2)} as const;

export const EP01_LYRIC_CUES = {json.dumps(lyric_cues, ensure_ascii=False, indent=2)} as const;

export const EP01_AUDIO_ENERGY: number[] = {json.dumps(audio_energy)};
export const EP01_VOICE_ENERGY: number[] = {json.dumps(voice_energy)};
export const EP01_BAND_SPECTRUM: number[][] = {json.dumps(band_list)};
"""
    OUT_CUES.parent.mkdir(parents=True, exist_ok=True)
    OUT_CUES.write_text(cues_ts, encoding="utf-8")
    print(f"[ok] wrote {OUT_CUES}")


if __name__ == "__main__":
    main()
