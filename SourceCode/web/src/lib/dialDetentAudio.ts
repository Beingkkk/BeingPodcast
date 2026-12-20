/**
 * 徕卡镜头对焦环 / 机械光圈棘轮微响（纯 Web Audio 程序化合成）：
 * - 零外部音频文件、零网络预拉取，严格守住首屏零音频请求基线；
 * - 默认静音，仅在用户主动点亮开关后，切换刻度、拖拽或步进时发出约 12ms 极克制的机械阻尼微响。
 */
let sharedTickCtx: AudioContext | null = null;
let sharedNoiseBuf: AudioBuffer | null = null;
let lastTickMs = 0;

function ensureTickContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    if (!sharedTickCtx || sharedTickCtx.state === 'closed') {
      sharedTickCtx = new AudioCtx();
      sharedNoiseBuf = null;
    }
    if (sharedTickCtx.state === 'suspended') {
      void sharedTickCtx.resume().catch(() => {});
    }
    return sharedTickCtx;
  } catch {
    return null;
  }
}

function ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuf;
  }
  const len = Math.max(128, Math.floor(ctx.sampleRate * 0.016));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  // 确定性微颗粒白噪 + 快速指数包络，模拟精密滚珠落入光圈棘轮槽的干脆阻尼感
  let seed = 9187;
  for (let i = 0; i < len; i += 1) {
    seed = (seed * 16807) % 2147483647;
    const white = ((seed - 1) / 2147483646) * 2 - 1;
    const env = Math.exp((-i / len) * 6.5);
    ch[i] = white * env;
  }
  sharedNoiseBuf = buf;
  return buf;
}

export function playDialDetentTick(direction: -1 | 0 | 1 = 1): boolean {
  const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
  // 最小 38ms 节流，防止快速滑动时微响叠爆
  if (nowPerf - lastTickMs < 38) return false;
  lastTickMs = nowPerf;

  const ctx = ensureTickContext();
  if (!ctx) return false;

  try {
    const now = ctx.currentTime;

    // 1. 精密滚珠落槽瞬间（高通 + 带通短促阻尼冲击，约 11ms）
    const noise = ctx.createBufferSource();
    noise.buffer = ensureNoiseBuffer(ctx);

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(direction >= 0 ? 2850 : 2450, now);
    bandpass.Q.setValueAtTime(4.2, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(0.055, now + 0.0012);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);

    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.016);

    // 2. 极轻黄铜镜筒微共振（仅 16ms，音高随方向微差 120Hz，干净温润不刺耳）
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = direction > 0 ? 1960 : direction < 0 ? 1820 : 1890;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + 0.016);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.0001, now);
    oscGain.gain.linearRampToValueAtTime(0.022, now + 0.001);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.017);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.018);
    return true;
  } catch {
    return false;
  }
}
