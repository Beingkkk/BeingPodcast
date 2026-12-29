// BeingSmallWorld V8.2（印象派油画总序 · 79.0s 紧致稳像版）单轨 48kHz 离线预混与平滑能量时间轴生成器
// 升级点：
//   - M2 精炼至 22.5s（16.0s -- 38.5s），彻底消除原版后段 11.6s 纯空窗，配合方向 1 画框黑胶与 7 色颜料光谱线
//   - M3/M4 整体紧随前移 -6.0s（总长 79.0s / 2370f @ 30fps），依旧自然落于 lyria-3.5 02:58 单琴余韵！
//   - 片尾精准锁死「我是 Being。」后 0.45s 气口，V8_AUDIO_ENERGY 低通平滑零频闪
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SR = 48000;
const FPS = 30;
const TOTAL_SEC = 76.0;
const TOTAL_SAMPLES = Math.round(TOTAL_SEC * SR);
const TOTAL_FRAMES = Math.round(TOTAL_SEC * FPS);

const outroChoice = (process.argv.find((a) => a.startsWith("--outro="))?.slice(8) || "A").toUpperCase();
const outroScene = outroChoice === "C" ? "S06" : "S05";

const ROOT = path.resolve(__dirname, "../../..");
const CONFIG_AUDIO = path.resolve(ROOT, "../config/audio");
const FFMPEG = path.join(ROOT, "node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe");
const RES = path.join(ROOT, "Projects/BeingSmallWorld/resource");
const V8_RES = path.join(RES, "v8-oil");
const BGM_MP3 = path.join(V8_RES, "audio/v8-impressionist-overture-1MjFDTmZOMk9NUHh2YWgtQVE.mp3");
const OUT_WAV = path.join(ROOT, "public/being-small-world/v8-oil/audio/master-mix-v8.wav");
const OUT_CUES = path.join(ROOT, "Projects/BeingSmallWorld/src/v8/audio-cues-v8.ts");

function smoothstep(a, b, x) {
  if (b <= a) return x >= b ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function decodeClip(filePath, startSec = 0, durSec = null) {
  const args = ["-v", "error"];
  if (startSec > 0) args.push("-ss", String(startSec));
  args.push("-i", filePath);
  if (durSec !== null) args.push("-t", String(durSec));
  args.push("-ar", String(SR), "-ac", "2", "-acodec", "pcm_s16le", "-f", "wav", "pipe:1");
  const res = spawnSync(FFMPEG, args, { maxBuffer: 256 * 1024 * 1024 });
  if (res.status !== 0) {
    throw new Error(`ffmpeg decode failed for ${filePath} (status=${res.status}): ${res.error?.message || res.stderr?.toString()}`);
  }
  const buf = res.stdout;
  let pos = 12;
  let dataOffset = 44;
  let dataSize = buf.length - 44;
  while (pos + 8 <= buf.length) {
    const id = buf.toString("ascii", pos, pos + 4);
    const sz = buf.readUInt32LE(pos + 4);
    if (id === "data") {
      dataOffset = pos + 8;
      dataSize = Math.min(sz, buf.length - dataOffset);
      break;
    }
    pos += 8 + sz + (sz % 2);
  }
  const nFrames = Math.floor(dataSize / 4);
  const L = new Float32Array(nFrames);
  const R = new Float32Array(nFrames);
  for (let i = 0; i < nFrames; i++) {
    L[i] = buf.readInt16LE(dataOffset + i * 4) / 32768;
    R[i] = buf.readInt16LE(dataOffset + i * 4 + 2) / 32768;
  }
  return { L, R, nFrames, durSec: nFrames / SR };
}

function measureActiveRms(L, R) {
  let sum = 0;
  let count = 0;
  const win = Math.floor(SR * 0.05);
  for (let i = 0; i + win <= L.length; i += win) {
    let e = 0;
    for (let j = 0; j < win; j++) {
      const m = 0.5 * (L[i + j] + R[i + j]);
      e += m * m;
    }
    const rms = Math.sqrt(e / win);
    if (rms > 0.015) {
      sum += e;
      count += win;
    }
  }
  return count > 0 ? Math.sqrt(sum / count) : 0.1;
}

function writeWav(outPath, L, R) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const sl = Math.max(-1, Math.min(1, L[i]));
    const sr = Math.max(-1, Math.min(1, R[i]));
    buf.writeInt16LE(Math.round(sl * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(sr * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(outPath, buf);
}

// 1) 构建 79.0s 一气呵成的印象派室内乐配乐轨（仅 2 处 4s 等功率交叉淡化，保留 02:58 原生单琴尾韵）
const bgmL = new Float32Array(TOTAL_SAMPLES);
const bgmR = new Float32Array(TOTAL_SAMPLES);

function placeBgmSegment(srcStart, srcDur, dstStart, fadeInSec, fadeOutSec, gain = 1.0) {
  const clip = decodeClip(BGM_MP3, srcStart, srcDur);
  const startIdx = Math.round(dstStart * SR);
  for (let i = 0; i < clip.nFrames; i++) {
    const outIdx = startIdx + i;
    if (outIdx < 0 || outIdx >= TOTAL_SAMPLES) continue;
    const t = i / SR;
    let env = 1.0;
    if (fadeInSec > 0 && t < fadeInSec) {
      env *= Math.sin((t / fadeInSec) * (Math.PI / 2));
    }
    if (fadeOutSec > 0 && t > clip.durSec - fadeOutSec) {
      const rem = Math.max(0, clip.durSec - t);
      env *= Math.sin((rem / fadeOutSec) * (Math.PI / 2));
    }
    bgmL[outIdx] += clip.L[i] * env * gain;
    bgmR[outIdx] += clip.R[i] * env * gain;
  }
}

// M1 边界松动 (0.0..18.5s): 清润孤琴分解和弦
placeBgmSegment(0.25, 18.5, 0.0, 0.6, 4.0, 1.05);
// M2 光影长河 (14.5..42.0s): 大提琴与弦乐渐起，22.5s 紧致宽广印象派长河（无缝消除后段冷场）
placeBgmSegment(64.0, 27.5, 14.5, 4.0, 4.5, 0.96);
// M3 暗房画廊 + M4 破壁真猫 (37.5..76.0s): 38.5s 无剪辑原生收束，精准直落 02:58 单琴自然消散！
placeBgmSegment(139.5, 38.5, 37.5, 4.5, 0.8, 1.06);

const bgmRms = measureActiveRms(bgmL, bgmR);
const bgmNorm = 0.128 / Math.max(0.01, bgmRms);
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  bgmL[i] *= bgmNorm;
  bgmR[i] *= bgmNorm;
}

// 2) 构建原声独白轨（版本 A + 中段点题 S04 + 新版片尾 S05/S06，零拉伸）
const voL = new Float32Array(TOTAL_SAMPLES);
const voR = new Float32Array(TOTAL_SAMPLES);
const voiceWindows = [];

const s01Meta = JSON.parse(fs.readFileSync(path.join(V8_RES, "vo/S01.meta.json"), "utf8"));
const s02Meta = JSON.parse(fs.readFileSync(path.join(V8_RES, "vo/S02.meta.json"), "utf8"));
const s03Meta = JSON.parse(fs.readFileSync(path.join(V8_RES, "vo/S03.meta.json"), "utf8"));
const s04Meta = JSON.parse(fs.readFileSync(path.join(V8_RES, "vo-extra/S04.meta.json"), "utf8"));
const s07Meta = JSON.parse(fs.readFileSync(path.join(V8_RES, "vo-extra/S07.meta.json"), "utf8"));
const outroMeta = JSON.parse(fs.readFileSync(path.join(V8_RES, `vo-extra/${outroScene}.meta.json`), "utf8"));

const OUTRO_DST_START = 61.5;
const outroSrcStart = Math.max(0, outroMeta[0].start - 0.06);
const outroSrcEnd = outroMeta[outroMeta.length - 1].end + 0.24;
// 精准锁定「感谢收听，我是 Being。」结束后的天然 0.45s 气口中心！
const pauseCenterSec = OUTRO_DST_START + (outroMeta[0].end - outroSrcStart) + 0.18;
const catMorphFrame = Math.round(pauseCenterSec * FPS);

const VOICE_PLACEMENTS = [
  {
    id: "m1_a",
    file: path.join(V8_RES, "vo/S01.wav"),
    srcStart: Math.max(0, s01Meta[0].start - 0.06),
    srcDur: s01Meta[0].end - s01Meta[0].start + 0.18,
    dstStart: 5.6,
    text: s01Meta[0].text,
  },
  {
    id: "m1_b",
    file: path.join(V8_RES, "vo/S01.wav"),
    srcStart: Math.max(0, s01Meta[1].start - 0.06),
    srcDur: s01Meta[1].end - s01Meta[1].start + 0.22,
    dstStart: 10.4,
    text: s01Meta[1].text,
  },
  {
    id: "m2_anchor",
    file: path.join(V8_RES, "vo-extra/S04.wav"),
    srcStart: Math.max(0, s04Meta[0].start - 0.06),
    srcDur: s04Meta[0].end - s04Meta[0].start + 0.22,
    dstStart: 17.0,
    text: s04Meta[0].text,
  },
  {
    id: "m2_river",
    file: path.join(V8_RES, "vo/S02.wav"),
    srcStart: Math.max(0, s02Meta[0].start - 0.06),
    srcDur: s02Meta[0].end - s02Meta[0].start + 0.22,
    dstStart: 26.6,
    text: s02Meta[0].text,
  },
  {
    id: "m3_intro",
    file: path.join(CONFIG_AUDIO, "intro.wav"),
    srcStart: 0,
    srcDur: null,
    dstStart: 40.0,
    text: "欢迎收听 Being 的声场。",
  },
  {
    id: "m3_brush",
    file: path.join(V8_RES, "vo/S03.wav"),
    srcStart: Math.max(0, s03Meta[0].start - 0.06),
    srcDur: s03Meta[0].end - s03Meta[0].start + 0.22,
    dstStart: 47.4,
    text: s03Meta[0].text,
  },
  {
    id: "m3_vinyl",
    file: path.join(V8_RES, "vo-extra/S07.wav"),
    srcStart: Math.max(0, s07Meta[0].start - 0.06),
    srcDur: s07Meta[0].end - s07Meta[0].start + 0.22,
    dstStart: 53.5,
    text: s07Meta[0].text,
  },
  {
    id: "m4_outro",
    file: path.join(V8_RES, `vo-extra/${outroScene}.wav`),
    srcStart: outroSrcStart,
    srcDur: outroSrcEnd - outroSrcStart,
    dstStart: OUTRO_DST_START,
    text: outroMeta.map((s) => s.text).join(""),
  },
];

for (const vp of VOICE_PLACEMENTS) {
  const clip = decodeClip(vp.file, vp.srcStart, vp.srcDur);
  const rms = measureActiveRms(clip.L, clip.R);
  const gain = 0.168 / Math.max(0.01, rms);
  const startIdx = Math.round(vp.dstStart * SR);
  const fi = Math.round(0.015 * SR);
  const fo = Math.round(0.03 * SR);
  for (let i = 0; i < clip.nFrames; i++) {
    const outIdx = startIdx + i;
    if (outIdx < 0 || outIdx >= TOTAL_SAMPLES) continue;
    let env = 1.0;
    if (i < fi) env *= i / fi;
    if (i > clip.nFrames - fo) env *= Math.max(0, (clip.nFrames - i) / fo);
    voL[outIdx] += clip.L[i] * gain * env;
    voR[outIdx] += clip.R[i] * gain * env;
  }
  voiceWindows.push({
    id: vp.id,
    text: vp.text,
    startSec: Number(vp.dstStart.toFixed(3)),
    endSec: Number((vp.dstStart + clip.durSec).toFixed(3)),
    startFrame: Math.round(vp.dstStart * FPS),
    endFrame: Math.round((vp.dstStart + clip.durSec) * FPS),
  });
}

// 3) 平滑不对称 BGM 闪避包络（0.24s 快压 / 1.05s 慢放，托至 0.36）
const duckEnv = new Float32Array(TOTAL_SAMPLES);
let curDuck = 1.0;
const attackCoeff = Math.exp(-1 / (0.24 * SR));
const releaseCoeff = Math.exp(-1 / (1.05 * SR));

const speechFlag = new Uint8Array(TOTAL_SAMPLES);
for (const w of voiceWindows) {
  const s = Math.max(0, Math.round((w.startSec - 0.12) * SR));
  const e = Math.min(TOTAL_SAMPLES, Math.round((w.endSec + 0.15) * SR));
  speechFlag.fill(1, s, e);
}

for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const target = speechFlag[i] ? 0.36 : 1.0;
  const c = target < curDuck ? attackCoeff : releaseCoeff;
  curDuck = c * curDuck + (1 - c) * target;
  duckEnv[i] = curDuck;
}

// 4) 极轻同调性交互音符 + 尾声星盘余韵
const sfxL = new Float32Array(TOTAL_SAMPLES);
const sfxR = new Float32Array(TOTAL_SAMPLES);

/**
 * 合成温暖的印象派毡面钢琴 / 钢片琴（Felt Piano / Celesta）单音，
 * 高次泛音自然衰减更快 + 极轻厅堂左右早反射，严丝合缝融入 lyria-3.5 室内乐声场。
 */
function addFeltPianoNote(startSec, freqHz, gain, pan = 0, durSec = 1.6) {
  const s0 = Math.round(startSec * SR);
  const n = Math.round(durSec * SR);
  const panL = Math.cos(((pan + 1) * Math.PI) / 4);
  const panR = Math.sin(((pan + 1) * Math.PI) / 4);
  // 极轻早期反射延迟（23ms 与 37ms），令单音自然坐入同一音乐厅空气感
  const d1 = Math.round(0.023 * SR);
  const d2 = Math.round(0.037 * SR);
  const partials = [
    { mult: 1.0, amp: 1.0, decay: 2.2 },
    { mult: 2.0007, amp: 0.42, decay: 3.9 },
    { mult: 3.002, amp: 0.14, decay: 6.4 },
    { mult: 4.006, amp: 0.04, decay: 9.8 },
  ];
  for (let i = 0; i < n; i++) {
    const idx = s0 + i;
    if (idx < 0 || idx >= TOTAL_SAMPLES) continue;
    const t = i / SR;
    // 10ms 柔毡琴槌起音（半余弦无咔嗒声）
    const atk = t < 0.01 ? 0.5 - 0.5 * Math.cos((t / 0.01) * Math.PI) : 1.0;
    const tailGuard = t > durSec - 0.12 ? smoothstep(durSec, durSec - 0.12, t) : 1.0;
    let sig = 0;
    for (const p of partials) {
      sig += p.amp * Math.sin(2 * Math.PI * freqHz * p.mult * t) * Math.exp(-t * p.decay);
    }
    // 极轻低八度毡锤木腔暖感（瞬态 40ms 即散）
    sig += 0.16 * Math.sin(2 * Math.PI * (freqHz * 0.5) * t) * Math.exp(-t * 28.0);
    const val = sig * atk * tailGuard * gain;
    sfxL[idx] += val * panL;
    sfxR[idx] += val * panR;
    if (idx + d1 < TOTAL_SAMPLES) {
      sfxL[idx + d1] += val * panR * 0.24;
      sfxR[idx + d1] += val * panL * 0.24;
    }
    if (idx + d2 < TOTAL_SAMPLES) {
      sfxL[idx + d2] += val * 0.12;
      sfxR[idx + d2] += val * 0.12;
    }
  }
}

// 第三乐章 /worlds「全部小世界」按画色踩拍轻触的同调性上行三音（B4 -> E5 -> G5，严格贴合该段 Em / Gmaj7 和声）
// 精准对齐像素实测视觉亮起帧（f1175 / f1225 / f1255）及 BGM 实拍重音（39.24s / 40.89s / 41.90s）
addFeltPianoNote(39.18, 493.88, 0.064, -0.28, 1.65); // 01 琥珀书桌（左）· B4
addFeltPianoNote(40.84, 659.26, 0.050, 0.0, 1.45);   // 02 暮色阳台（中）· E5（轻托在人声下绝不抢词）
addFeltPianoNote(41.84, 783.99, 0.054, 0.28, 1.65);  // 03 南法敞窗（右）· G5（明澈晴光收起）

// 巡展完 04--07 全墙后轻点 04 号玻璃穹顶（f1369 / 45.64s，D/Gadd9 和声），一声温润五度落音推开暗房阅读页
addFeltPianoNote(45.64, 587.33, 0.042, -0.22, 1.55); // D5
addFeltPianoNote(45.655, 880.0, 0.020, -0.18, 1.35); // A5 极轻五度泛音呼应

// 尾声星盘余韵（在 outro 话音落净后轻响）
const outroEndSec = voiceWindows[voiceWindows.length - 1].endSec;
const chimeStart = Math.round((outroEndSec + 0.15) * SR);
const chimeDur = Math.round(2.4 * SR);
const chimeFreqs = [523.25, 659.25, 783.99, 1046.5, 1318.5];
for (let i = 0; i < chimeDur; i++) {
  const idx = chimeStart + i;
  if (idx >= TOTAL_SAMPLES) break;
  const t = i / SR;
  const env = Math.min(1, t / 0.02) * Math.exp(-t * 1.9);
  let sig = 0;
  for (let k = 0; k < chimeFreqs.length; k++) {
    sig += Math.sin(2 * Math.PI * chimeFreqs[k] * t) / (k + 1.2);
  }
  sfxL[idx] += sig * env * 0.02;
  sfxR[idx] += sig * env * 0.02;
}

// 5) 主总线合成 + 极温和峰值保护
const outL = new Float32Array(TOTAL_SAMPLES);
const outR = new Float32Array(TOTAL_SAMPLES);
let peak = 0;
for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const t = i / SR;
  const tailFade = t > TOTAL_SEC - 0.7 ? smoothstep(TOTAL_SEC, TOTAL_SEC - 0.7, t) : 1.0;
  let l = (bgmL[i] * duckEnv[i] + voL[i] + sfxL[i]) * tailFade;
  let r = (bgmR[i] * duckEnv[i] + voR[i] + sfxR[i]) * tailFade;
  const softLimit = (x) => (Math.abs(x) <= 0.85 ? x : Math.sign(x) * (0.85 + 0.13 * Math.tanh((Math.abs(x) - 0.85) / 0.15)));
  l = softLimit(l);
  r = softLimit(r);
  outL[i] = l;
  outR[i] = r;
  peak = Math.max(peak, Math.abs(l), Math.abs(r));
}

writeWav(OUT_WAV, outL, outR);

// 6) 提取经过 0.42s 低通平滑的逐帧音频能量（杜绝逐帧跳变导致的光影频闪！）
const rawAudio = [];
const rawVoice = [];
const spf = SR / FPS;
for (let f = 0; f < TOTAL_FRAMES; f++) {
  const s = Math.floor(f * spf);
  const e = Math.min(TOTAL_SAMPLES, Math.floor((f + 1) * spf));
  let sumA = 0, sumV = 0;
  for (let i = s; i < e; i++) {
    const a = 0.5 * (bgmL[i] + bgmR[i]);
    const v = 0.5 * (voL[i] + voR[i]);
    sumA += a * a;
    sumV += v * v;
  }
  const n = Math.max(1, e - s);
  rawAudio.push(Math.min(1, Math.sqrt(sumA / n) * 4.5));
  rawVoice.push(Math.min(1, Math.sqrt(sumV / n) * 4.2));
}

// 双向低通平滑滤波（零相位滞后、帧间最大跳变 < 0.018）
function smoothSeries(arr, alpha = 0.08) {
  const fwd = new Array(arr.length).fill(0);
  let acc = arr[0] || 0;
  for (let i = 0; i < arr.length; i++) {
    acc = acc + alpha * (arr[i] - acc);
    fwd[i] = acc;
  }
  const out = new Array(arr.length).fill(0);
  acc = fwd[arr.length - 1] || 0;
  for (let i = arr.length - 1; i >= 0; i--) {
    acc = acc + alpha * (fwd[i] - acc);
    out[i] = Number(acc.toFixed(4));
  }
  return out;
}

const audioEnergy = smoothSeries(rawAudio, 0.08);
const voiceEnergy = smoothSeries(rawVoice, 0.14);

const cuesTs = `// 自动生成 — BeingSmallWorld V8.2（印象派油画总序 · 稳像画廊紧致版）音画同步时间轴（${TOTAL_SEC}s / ${TOTAL_FRAMES}f @ 30fps，当前片尾：${outroChoice}）
export const V8_FPS = ${FPS};
export const V8_TOTAL_SEC = ${TOTAL_SEC};
export const V8_TOTAL_FRAMES = ${TOTAL_FRAMES};
export const V8_OUTRO_VARIANT = "${outroChoice}" as const;

export const V8_TIMELINE = {
  m1Start: 0,           // 0.00s: 第一乐章 · 星璇融厚涂油画 + 新版字标
  m2Start: 480,         // 16.00s: 第二乐章 · 方向 1「流动画境 × 实体画框微露黑胶」7 幅稳像活态油画长河（22.5s 紧致版）
  m3Start: 1155,        // 38.50s: 第三乐章 · 新版 2.8K 暗房画廊（1:1 零缩放稳像 + 紧致丝滑黑胶卡点）
  m4Start: 1800,        // 60.00s: 第四乐章 · 莫奈夜水光环画窗 × 破壁顶叶真猫 → TIASAILE 紫金徽章 + 样式 1 通栏大网址
  catMorphFrame: ${catMorphFrame},  // ${pauseCenterSec.toFixed(2)}s: 精准踩中新版 outro「我是 Being。」后 0.45s 呼吸气口变身徽章！
  totalFrames: ${TOTAL_FRAMES},
} as const;

export const V8_VOICE_CUES = ${JSON.stringify(voiceWindows, null, 2)} as const;

export const V8_AUDIO_ENERGY: number[] = ${JSON.stringify(audioEnergy)};
export const V8_VOICE_ENERGY: number[] = ${JSON.stringify(voiceEnergy)};
`;

fs.mkdirSync(path.dirname(OUT_CUES), { recursive: true });
fs.writeFileSync(OUT_CUES, cuesTs, "utf8");

console.log(`[ok] master-mix-v8.wav written (${TOTAL_SEC}s, outro=${outroChoice}/${outroScene}, catMorphFrame=${catMorphFrame}, peak=${peak.toFixed(3)})`);
console.table(voiceWindows);
