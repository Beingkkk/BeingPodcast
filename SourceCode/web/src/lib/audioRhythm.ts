import type { TrackMode } from '../context/PlayerContext';

export interface AudioRhythmFrame {
  /** 归一化低频鼓点／贝斯能量（40--180 Hz），0..1 */
  bass: number;
  /** 归一化中频旋律温厚感（240--2200 Hz），0..1 */
  mid: number;
  /** 归一化高频空气与细节光泽（2400--8500 Hz），0..1 */
  high: number;
  /** 瞬态重拍脉冲（快起慢落带物理余韵），0..1 */
  beatPulse: number;
  /** 当前帧是否触发了新的节拍瞬态（用于派发单圈涟漪与少量切线光尘） */
  beatTrigger: boolean;
  /** 音乐整体平滑能量，0..1 */
  energy: number;
  /** 朗读人声主频段（160--3400 Hz）实时起伏，0..1 */
  voiceLevel: number;
  /** 长窗口人声语流包络（说话舒展、停顿回落），0..1 */
  voiceCadence: number;
  /** 人声重音微峰，0..1 */
  speechPeak: number;
  /** 当前是否由真实 Web Audio AnalyserNode 驱动（而非优雅降级包络） */
  isRealSignal: boolean;
}

export const IDLE_AUDIO_RHYTHM_FRAME: AudioRhythmFrame = {
  bass: 0,
  mid: 0,
  high: 0,
  beatPulse: 0,
  beatTrigger: false,
  energy: 0,
  voiceLevel: 0,
  voiceCadence: 0,
  speechPeak: 0,
  isRealSignal: false,
};

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function approach(current: number, target: number, attack: number, release: number, dtScale: number): number {
  const rate = target > current ? attack : release;
  const alpha = 1 - Math.pow(1 - Math.min(0.95, rate), Math.max(0.25, dtScale));
  return current + (target - current) * alpha;
}

function averageRange(data: Uint8Array, startBin: number, endBin: number): number {
  const lo = Math.max(0, Math.min(data.length - 1, startBin));
  const hi = Math.max(lo, Math.min(data.length - 1, endBin));
  let sum = 0;
  for (let i = lo; i <= hi; i += 1) {
    sum += data[i];
  }
  return sum / ((hi - lo + 1) * 255);
}

/**
 * 轻量级双声道音频节奏与语流分析器：
 * - 音乐态分离低／中／高频与自适应鼓点瞬态检测，输出丝滑无频闪的节拍光强；
 * - 朗读态聚焦人声主频段与双时间常数包络，开口点亮、气口停顿自然回落；
 * - 当浏览器未开放真实 Web Audio 采样或静音测试环境下，优雅回退至时间轴节奏包络，绝不卡死或静默。
 */
export class AudioRhythmAnalyzer {
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private timeData: Uint8Array<ArrayBuffer> | null = null;

  private lastFrameMs = 0;
  private lastSampledNowMs = -1;
  private playStartMs = 0;
  private wasPlaying = false;
  private hasHeardRealSignal = false;

  private prevRawBass = 0;
  private rollingBass = 0.22;
  private rollingMid = 0.2;
  private rollingVoice = 0.16;
  private lastBeatMs = 0;
  private lastFallbackBeatIdx = -1;

  private frame: AudioRhythmFrame = { ...IDLE_AUDIO_RHYTHM_FRAME };

  resetSession(): void {
    this.hasHeardRealSignal = false;
    this.playStartMs = 0;
    this.prevRawBass = 0;
    this.rollingBass = 0.22;
    this.rollingMid = 0.2;
    this.rollingVoice = 0.16;
    this.lastBeatMs = 0;
    this.lastFallbackBeatIdx = -1;
  }

  sample(
    analyser: AnalyserNode | null,
    options: {
      isPlaying: boolean;
      trackMode: TrackMode;
      currentTimeSec: number;
      nowMs: number;
    }
  ): AudioRhythmFrame {
    const { isPlaying, trackMode, currentTimeSec, nowMs } = options;

    // 同一动画帧内多消费者复用一次采样结果
    if (this.lastSampledNowMs >= 0 && Math.abs(nowMs - this.lastSampledNowMs) < 4) {
      return this.frame;
    }
    this.lastSampledNowMs = nowMs;

    const dtMs = this.lastFrameMs > 0 ? Math.min(80, Math.max(4, nowMs - this.lastFrameMs)) : 16.67;
    const dtScale = dtMs / 16.67;
    this.lastFrameMs = nowMs;

    if (!isPlaying) {
      this.wasPlaying = false;
      this.frame.beatTrigger = false;
      this.frame.bass = approach(this.frame.bass, 0, 0.2, 0.08, dtScale);
      this.frame.mid = approach(this.frame.mid, 0, 0.2, 0.075, dtScale);
      this.frame.high = approach(this.frame.high, 0, 0.2, 0.09, dtScale);
      this.frame.beatPulse = approach(this.frame.beatPulse, 0, 0.2, 0.12, dtScale);
      this.frame.energy = approach(this.frame.energy, 0, 0.2, 0.075, dtScale);
      this.frame.voiceLevel = approach(this.frame.voiceLevel, 0, 0.15, 0.065, dtScale);
      this.frame.voiceCadence = approach(this.frame.voiceCadence, 0, 0.1, 0.045, dtScale);
      this.frame.speechPeak = approach(this.frame.speechPeak, 0, 0.15, 0.09, dtScale);
      this.frame.isRealSignal = false;
      return this.frame;
    }

    if (!this.wasPlaying) {
      this.wasPlaying = true;
      this.playStartMs = nowMs;
      this.lastFallbackBeatIdx = -1;
    }

    let rawBass = 0;
    let rawMid = 0;
    let rawHigh = 0;
    let rawVoice = 0;
    let rawRms = 0;
    let realDataAvailable = false;

    if (analyser && analyser.frequencyBinCount > 0) {
      const binCount = analyser.frequencyBinCount;
      if (!this.freqData || this.freqData.length !== binCount) {
        this.freqData = new Uint8Array(new ArrayBuffer(binCount));
      }
      if (!this.timeData || this.timeData.length !== analyser.fftSize) {
        this.timeData = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      }

      analyser.getByteFrequencyData(this.freqData);
      analyser.getByteTimeDomainData(this.timeData);

      const sampleRate = analyser.context?.sampleRate || 48000;
      const binHz = sampleRate / analyser.fftSize;
      const hzToBin = (hz: number) =>
        Math.max(0, Math.min(binCount - 1, Math.round(hz / Math.max(1, binHz))));

      rawBass = averageRange(this.freqData, hzToBin(42), hzToBin(185));
      rawMid = averageRange(this.freqData, hzToBin(240), hzToBin(2200));
      rawHigh = averageRange(this.freqData, hzToBin(2400), hzToBin(8200));
      rawVoice = averageRange(this.freqData, hzToBin(160), hzToBin(3400));

      let sumSq = 0;
      for (let i = 0; i < this.timeData.length; i += 1) {
        const centered = (this.timeData[i] - 128) / 128;
        sumSq += centered * centered;
      }
      rawRms = Math.sqrt(sumSq / this.timeData.length);

      const instantSum = rawBass + rawMid + rawHigh + rawRms;
      if (instantSum > 0.015) {
        this.hasHeardRealSignal = true;
      }
      realDataAvailable = this.hasHeardRealSignal;
    }

    const elapsedSincePlay = nowMs - this.playStartMs;
    const useFallback = !realDataAvailable && (!analyser || elapsedSincePlay > 420);

    if (useFallback) {
      return this.sampleProceduralFallback(trackMode, currentTimeSec, nowMs, dtScale);
    }

    this.frame.isRealSignal = realDataAvailable;

    // 自适应动态基准（兼容柔和民谣与饱满副歌、不同录制响度）
    this.rollingBass = approach(this.rollingBass, Math.max(0.1, rawBass), 0.025, 0.012, dtScale);
    this.rollingMid = approach(this.rollingMid, Math.max(0.1, rawMid), 0.025, 0.012, dtScale);
    this.rollingVoice = approach(this.rollingVoice, Math.max(0.08, rawVoice), 0.02, 0.01, dtScale);

    const normBass = clamp01(Math.pow(rawBass / Math.max(0.28, this.rollingBass * 1.48), 0.92));
    const normMid = clamp01(Math.pow(rawMid / Math.max(0.22, this.rollingMid * 1.45), 0.9));
    const normHigh = clamp01(Math.pow(rawHigh * 2.1, 0.88));
    const normEnergy = clamp01(normBass * 0.44 + normMid * 0.42 + normHigh * 0.14);

    // 鼓点／重拍瞬态检测（快起慢落 + 260ms 冷却防连击抽搐）
    const bassFlux = Math.max(0, rawBass - this.prevRawBass);
    this.prevRawBass = rawBass;

    const beatCooldownPassed = nowMs - this.lastBeatMs > 260;
    const isStrongBeat =
      trackMode === 'music' &&
      beatCooldownPassed &&
      rawBass > Math.max(0.14, this.rollingBass * 1.16) &&
      (bassFlux > 0.036 || rawBass > this.rollingBass * 1.32);

    let beatTrigger = false;
    let targetBeatPulse = this.frame.beatPulse * Math.pow(0.86, dtScale);
    if (isStrongBeat) {
      this.lastBeatMs = nowMs;
      beatTrigger = true;
      const strength = clamp01(0.58 + bassFlux * 4.5 + (normBass - 0.4) * 0.55);
      targetBeatPulse = Math.max(targetBeatPulse, strength);
    } else if (trackMode === 'music') {
      targetBeatPulse = Math.max(targetBeatPulse, normBass * 0.32);
    }

    // 朗读人声主频段与语流双包络（柔和护眼不频闪）
    const speechRaw = clamp01(
      Math.pow(Math.min(1, rawVoice * 1.95) * 0.62 + Math.min(1, rawRms * 3.8) * 0.38, 0.82)
    );
    const adaptiveSpeech = clamp01(
      speechRaw * 0.68 + clamp01(rawVoice / Math.max(0.16, this.rollingVoice * 1.65)) * 0.32
    );

    this.frame.bass = approach(this.frame.bass, normBass, 0.34, 0.11, dtScale);
    this.frame.mid = approach(this.frame.mid, normMid, 0.22, 0.08, dtScale);
    this.frame.high = approach(this.frame.high, normHigh, 0.28, 0.12, dtScale);
    this.frame.beatPulse = approach(this.frame.beatPulse, clamp01(targetBeatPulse), 0.62, 0.09, dtScale);
    this.frame.beatTrigger = beatTrigger;
    this.frame.energy = approach(this.frame.energy, normEnergy, 0.2, 0.075, dtScale);

    this.frame.voiceLevel = approach(this.frame.voiceLevel, adaptiveSpeech, 0.2, 0.07, dtScale);
    this.frame.voiceCadence = approach(this.frame.voiceCadence, adaptiveSpeech, 0.085, 0.03, dtScale);
    const peakTarget = clamp01((this.frame.voiceLevel - this.frame.voiceCadence * 0.72) * 1.7);
    this.frame.speechPeak = approach(this.frame.speechPeak, peakTarget, 0.22, 0.08, dtScale);

    return this.frame;
  }

  private sampleProceduralFallback(
    trackMode: TrackMode,
    currentTimeSec: number,
    nowMs: number,
    dtScale: number
  ): AudioRhythmFrame {
    const t = currentTimeSec > 0 ? currentTimeSec : nowMs * 0.001;
    this.frame.isRealSignal = false;

    if (trackMode === 'music') {
      // 约 92 BPM 温和律动包络（仅在真实 AnalyserNode 不可用时优雅兜底）
      const beatRate = 92 / 60;
      const beatFloat = t * beatRate;
      const beatIdx = Math.floor(beatFloat);
      const frac = beatFloat - beatIdx;
      const beatEnv = Math.exp(-frac * 5.2);
      const phrase = 0.55 + 0.45 * Math.sin(t * 0.55);

      const trigger = beatIdx !== this.lastFallbackBeatIdx;
      this.lastFallbackBeatIdx = beatIdx;

      const targetBass = clamp01(0.28 + beatEnv * 0.58 * (0.75 + phrase * 0.25));
      const targetMid = clamp01(0.32 + 0.34 * (0.5 + 0.5 * Math.sin(t * 1.45 + 0.6)) + beatEnv * 0.18);
      const targetHigh = clamp01(0.2 + 0.28 * (0.5 + 0.5 * Math.sin(t * 3.1 + 1.2)));

      this.frame.bass = approach(this.frame.bass, targetBass, 0.36, 0.12, dtScale);
      this.frame.mid = approach(this.frame.mid, targetMid, 0.24, 0.09, dtScale);
      this.frame.high = approach(this.frame.high, targetHigh, 0.24, 0.11, dtScale);
      this.frame.beatPulse = approach(this.frame.beatPulse, beatEnv * 0.85, 0.6, 0.1, dtScale);
      this.frame.beatTrigger = trigger;
      this.frame.energy = clamp01(this.frame.bass * 0.45 + this.frame.mid * 0.4 + this.frame.high * 0.15);
      this.frame.voiceLevel = approach(this.frame.voiceLevel, 0, 0.15, 0.08, dtScale);
      this.frame.voiceCadence = approach(this.frame.voiceCadence, 0, 0.1, 0.05, dtScale);
      this.frame.speechPeak = approach(this.frame.speechPeak, 0, 0.15, 0.08, dtScale);
      return this.frame;
    }

    // 朗读自然语流包络（含句间气口起伏）
    const pauseGate = Math.pow(0.5 + 0.5 * Math.sin(t * 0.82 + 0.4), 0.7);
    const syllable = 0.5 + 0.5 * Math.sin(t * 4.3) * Math.cos(t * 2.1 + 0.7);
    const voiceTarget = clamp01((0.18 + syllable * 0.64) * (0.35 + pauseGate * 0.65));

    this.frame.beatTrigger = false;
    this.frame.bass = approach(this.frame.bass, 0, 0.15, 0.08, dtScale);
    this.frame.mid = approach(this.frame.mid, voiceTarget * 0.55, 0.16, 0.07, dtScale);
    this.frame.high = approach(this.frame.high, voiceTarget * 0.25, 0.16, 0.08, dtScale);
    this.frame.beatPulse = approach(this.frame.beatPulse, 0, 0.15, 0.1, dtScale);
    this.frame.energy = approach(this.frame.energy, voiceTarget * 0.65, 0.16, 0.07, dtScale);
    this.frame.voiceLevel = approach(this.frame.voiceLevel, voiceTarget, 0.2, 0.07, dtScale);
    this.frame.voiceCadence = approach(this.frame.voiceCadence, voiceTarget, 0.085, 0.032, dtScale);
    const peakTarget = clamp01((this.frame.voiceLevel - this.frame.voiceCadence * 0.72) * 1.65);
    this.frame.speechPeak = approach(this.frame.speechPeak, peakTarget, 0.2, 0.08, dtScale);
    return this.frame;
  }
}

export function isSameOriginAudioUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  if (typeof window === 'undefined') return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.origin === window.location.origin;
  } catch {
    return false;
  }
}
