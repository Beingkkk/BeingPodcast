import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256File, validateLyricTimeline } from './align-theme-song.mjs';
import { ROOT, episodeDir, readJson, resolveFfmpeg, writeJson } from './lib/paths.mjs';

const TARGET_SR = 44100;
const STRIP_PUNCT_RE = /[\s\p{P}\p{S}]+/gu;

function round2(n) {
  return Math.round(n * 100) / 100;
}

function printHelp() {
  console.log(`用法：
  # 1. 试听对比模式（默认，不改正式素材；支持逗号分隔多落点一次出多组切片）
  node SourceCode/pipeline/add-spoken-echo.mjs \\
    --slug ep-05-shedding-the-old-shell \\
    --scene S05 \\
    --text "至于后面会碰出什么火花，不设限，边走边看就好。" \\
    --insert 209.5,211.0

  # 2. 定稿落地模式（写入 assets/ 与 dist/theme-song.mp3，更新 theme-song.json 与时间轴哈希）
  node SourceCode/pipeline/add-spoken-echo.mjs \\
    --slug ep-05-shedding-the-old-shell \\
    --scene S05 \\
    --text "至于后面会碰出什么火花，不设限，边走边看就好。" \\
    --insert 209.5 \\
    --apply

常用参数：
  --slug <slug>           单集目录名（必填）
  --scene <S05>           从 episodes/<slug>/tts/<scene>.wav 与 .json 取干声
  --speech-wav <file>     手动指定干声 WAV/MP3（替代 --scene）
  --text "<台词>"         从 tts/<scene>.json 自动匹配起止秒数并写入 spokenEcho.text
  --src-start <sec>       手动指定干声起点秒数（可与 --text 组合覆盖）
  --src-end <sec>         手动指定干声终点秒数
  --no-snap               关闭基于真实 PCM 静音谷的起止自动防切字吸附
  --insert <s1[,s2]>      原曲落点秒数（试听模式支持逗号多落点，--apply 仅允许单落点）
  --input <file>          指定干净原曲母带（重做已叠过 echo 的单集时必填）
  --db-above-bg <1.5>     人声相对尾奏器乐 RMS 的增益偏移 dB（默认 1.5）
  --duck-db <-2.5>        人声进入时尾奏器乐平滑闪避 dB（默认 -2.5）
  --reverb-wet <0.15>     温暖房间混响湿声比例（默认 0.15）
  --decay <1.1>           房间混响衰减时长秒数（默认 1.1）
  --fade-duck <0.38>      闪避包络余弦淡变时长秒数（默认 0.38）
  --out-dir <dir>         试听产物输出目录（默认 .tmp/spoken-echo-<slug>）
  --clip-lead <12>        速听切片在落点前预留的衔接秒数（默认 12）
  --allow-overlap-lyrics  允许落点早于最后一句歌词结束（默认拦截防盖唱）
  --apply                 确认定稿并写入正式目录，自动校验歌词时间轴绑定
  --dry-run               仅解析区间、吸附结果与门禁校验，不写文件`);
}

export function parseInsertList(raw) {
  return String(raw || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const val = Number(part);
      if (!Number.isFinite(val) || val < 0) {
        throw new Error(`无效的 --insert 秒数：${part}`);
      }
      return val;
    });
}

function parseArgs(argv) {
  const out = {
    slug: '',
    scene: '',
    speechWav: '',
    text: '',
    srcStart: null,
    srcEnd: null,
    autoSnap: true,
    inserts: [],
    input: '',
    dbAboveBg: 1.5,
    duckDb: -2.5,
    reverbWet: 0.15,
    decaySec: 1.1,
    fadeDuckSec: 0.38,
    bitrate: '192k',
    outDir: '',
    clipLeadSec: 12,
    allowOverlapLyrics: false,
    forceReapply: false,
    apply: false,
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') out.help = true;
    else if (arg === '--slug') out.slug = argv[++i] || '';
    else if (arg === '--scene') out.scene = argv[++i] || '';
    else if (arg === '--speech-wav') out.speechWav = argv[++i] || '';
    else if (arg === '--text') out.text = argv[++i] || '';
    else if (arg === '--src-start') out.srcStart = Number(argv[++i]);
    else if (arg === '--src-end') out.srcEnd = Number(argv[++i]);
    else if (arg === '--no-snap') out.autoSnap = false;
    else if (arg === '--insert') out.inserts = parseInsertList(argv[++i]);
    else if (arg === '--input') out.input = argv[++i] || '';
    else if (arg === '--db-above-bg') out.dbAboveBg = Number(argv[++i]);
    else if (arg === '--duck-db') out.duckDb = Number(argv[++i]);
    else if (arg === '--reverb-wet') out.reverbWet = Number(argv[++i]);
    else if (arg === '--decay') out.decaySec = Number(argv[++i]);
    else if (arg === '--fade-duck') out.fadeDuckSec = Number(argv[++i]);
    else if (arg === '--bitrate') out.bitrate = argv[++i] || '192k';
    else if (arg === '--out-dir') out.outDir = argv[++i] || '';
    else if (arg === '--clip-lead') out.clipLeadSec = Number(argv[++i]);
    else if (arg === '--allow-overlap-lyrics') out.allowOverlapLyrics = true;
    else if (arg === '--force-reapply') out.forceReapply = true;
    else if (arg === '--apply') out.apply = true;
    else if (arg === '--dry-run') out.dryRun = true;
  }
  return out;
}

/**
 * Read a 16-bit PCM RIFF/WAVE file into normalized Float32 channel arrays.
 */
export function readPcm16Wav(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`非标准 RIFF/WAVE 文件：${filePath}`);
  }
  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;

  let offset = 12;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;
    if (chunkId === 'fmt ' && chunkSize >= 16 && bodyStart + 16 <= buf.length) {
      audioFormat = buf.readUInt16LE(bodyStart);
      numChannels = buf.readUInt16LE(bodyStart + 2);
      sampleRate = buf.readUInt32LE(bodyStart + 4);
      bitsPerSample = buf.readUInt16LE(bodyStart + 14);
    } else if (chunkId === 'data') {
      dataOffset = bodyStart;
      dataSize = Math.min(chunkSize, buf.length - bodyStart);
      break;
    }
    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (audioFormat !== 1 || bitsPerSample !== 16 || numChannels < 1 || sampleRate <= 0 || dataOffset < 0) {
    throw new Error(`仅支持 16-bit PCM WAV（实际 format=${audioFormat}, bits=${bitsPerSample}, ch=${numChannels}）：${filePath}`);
  }

  const bytesPerFrame = numChannels * 2;
  const frameCount = Math.floor(dataSize / bytesPerFrame);
  const channels = Array.from({ length: numChannels }, () => new Float32Array(frameCount));
  for (let i = 0; i < frameCount; i += 1) {
    const base = dataOffset + i * bytesPerFrame;
    for (let ch = 0; ch < numChannels; ch += 1) {
      channels[ch][i] = buf.readInt16LE(base + ch * 2) / 32768;
    }
  }
  return { sampleRate, numChannels, frameCount, channels };
}

/**
 * Write 1- or 2-channel 16-bit PCM WAV from normalized Float32Arrays.
 */
export function writePcm16Wav(filePath, channels, sampleRate = TARGET_SR) {
  const numChannels = channels.length;
  const frameCount = channels[0]?.length || 0;
  const bitsPerSample = 16;
  const blockAlign = numChannels * 2;
  const byteRate = sampleRate * blockAlign;
  const dataSize = frameCount * blockAlign;
  const buf = Buffer.allocUnsafe(44 + dataSize);

  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(bitsPerSample, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < frameCount; i += 1) {
    const base = 44 + i * blockAlign;
    for (let ch = 0; ch < numChannels; ch += 1) {
      const clamped = Math.max(-1, Math.min(1, channels[ch][i] || 0));
      buf.writeInt16LE(Math.round(clamped * 32767), base + ch * 2);
    }
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buf);
}

/**
 * Locate a Chinese/English spoken phrase inside a tts/S*.json word-timing array.
 */
export function locateTextRangeInScene(words, queryText) {
  const cleanQuery = String(queryText || '')
    .normalize('NFKC')
    .replace(STRIP_PUNCT_RE, '')
    .toLowerCase();
  if (!cleanQuery) {
    throw new Error('台词 --text 清洗后为空，无法在场景词级时间轴中定位');
  }

  const charMap = [];
  let joined = '';
  for (const entry of Array.isArray(words) ? words : []) {
    const raw = String(entry?.word ?? entry?.text ?? '')
      .normalize('NFKC')
      .replace(STRIP_PUNCT_RE, '')
      .toLowerCase();
    const start = Number(entry?.start);
    const end = Number(entry?.end);
    if (!raw || !Number.isFinite(start) || !Number.isFinite(end) || end < start) continue;
    for (let k = 0; k < raw.length; k += 1) {
      charMap.push({ start, end });
    }
    joined += raw;
  }

  const matchIdx = joined.lastIndexOf(cleanQuery);
  if (matchIdx < 0) {
    throw new Error(`未在场景词级时间轴中找到台词：「${queryText}」`);
  }
  const first = charMap[matchIdx];
  const last = charMap[matchIdx + cleanQuery.length - 1];
  return {
    srcStart: round2(first.start),
    srcEnd: round2(last.end),
    matchedChars: cleanQuery.length,
  };
}

function windowRmsDb(samples, centerIdx, winLen) {
  const half = Math.floor(winLen / 2);
  const lo = Math.max(0, centerIdx - half);
  const hi = Math.min(samples.length, centerIdx + half);
  if (hi <= lo) return -120;
  let sumSq = 0;
  for (let i = lo; i < hi; i += 1) {
    const v = samples[i];
    sumSq += v * v;
  }
  return 20 * Math.log10(Math.sqrt(sumSq / (hi - lo) + 1e-12));
}

/**
 * Snap approximate Whisper word boundaries outward onto true PCM silence valleys
 * so leading consonants and trailing syllables (e.g. final breath tails) are never clipped.
 */
export function snapSpeechBoundaries(
  samples,
  sampleRate,
  startSec,
  endSec,
  {
    silenceDb = -42,
    maxLookbackSec = 0.45,
    maxLookaheadSec = 0.65,
    marginSec = 0.06,
  } = {}
) {
  const totalSec = samples.length / sampleRate;
  const winLen = Math.max(64, Math.round(sampleRate * 0.05));
  const hop = Math.max(32, Math.round(sampleRate * 0.01));

  let startIdx = Math.max(0, Math.min(samples.length - 1, Math.round(startSec * sampleRate)));
  const minStartIdx = Math.max(0, Math.round((startSec - maxLookbackSec) * sampleRate));
  while (startIdx > minStartIdx && windowRmsDb(samples, startIdx, winLen) > silenceDb) {
    startIdx = Math.max(minStartIdx, startIdx - hop);
  }
  const snappedStart = Math.max(0, startIdx / sampleRate - marginSec);

  let endIdx = Math.max(startIdx, Math.min(samples.length - 1, Math.round(endSec * sampleRate)));
  const maxEndIdx = Math.min(samples.length - 1, Math.round((endSec + maxLookaheadSec) * sampleRate));
  while (endIdx < maxEndIdx && windowRmsDb(samples, endIdx, winLen) > silenceDb) {
    endIdx = Math.min(maxEndIdx, endIdx + hop);
  }
  const snappedEnd = Math.min(totalSec, endIdx / sampleRate + marginSec);

  return {
    srcStart: round2(snappedStart),
    srcEnd: round2(Math.max(snappedStart + 0.1, snappedEnd)),
  };
}

/**
 * Build a deterministic stereo warm-room impulse response (18/23ms pre-delay, warm bandpass decay).
 */
export function makeWarmRoomIrStereo(sampleRate = TARGET_SR, decaySec = 1.1) {
  const n = Math.max(128, Math.round(sampleRate * Math.max(0.15, decaySec)));
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  // Deterministic Mulberry32 PRNG for reproducible builds
  let seed = 42069;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };

  const lpAlpha = Math.exp((-2 * Math.PI * 3800) / sampleRate);
  const hpAlpha = Math.exp((-2 * Math.PI * 190) / sampleRate);
  const decayRate = 6.9 / Math.max(0.1, decaySec);

  const fillChannel = (target, predelaySec) => {
    const predelay = Math.round(sampleRate * predelaySec);
    let lpState = 0;
    let hpPrevIn = 0;
    let hpPrevOut = 0;
    let energy = 0;
    for (let i = 0; i < n; i += 1) {
      const env = Math.exp(-(i / sampleRate) * decayRate);
      const raw = rand() * env;
      lpState = (1 - lpAlpha) * raw + lpAlpha * lpState;
      const hpOut = hpAlpha * (hpPrevOut + lpState - hpPrevIn);
      hpPrevIn = lpState;
      hpPrevOut = hpOut;
      const dest = i + predelay;
      if (dest < n) {
        target[dest] = hpOut;
        energy += hpOut * hpOut;
      }
    }
    const norm = Math.sqrt(energy + 1e-12);
    for (let i = 0; i < n; i += 1) target[i] /= norm;
  };

  fillChannel(left, 0.018);
  fillChannel(right, 0.023);
  return { left, right };
}

/**
 * Construct a smooth raised-cosine ducking envelope for the background track.
 */
export function buildSmoothDuckEnvelope(
  totalSamples,
  sampleRate,
  insertStartSample,
  speechLenSamples,
  duckDb = -2.5,
  fadeDuckSec = 0.38
) {
  const env = new Float32Array(totalSamples);
  env.fill(1);
  if (speechLenSamples <= 0 || duckDb >= 0) return env;

  const i0 = Math.max(0, Math.min(totalSamples, insertStartSample));
  const i1 = Math.max(i0, Math.min(totalSamples, insertStartSample + speechLenSamples));
  const fadeSamples = Math.max(1, Math.round(sampleRate * fadeDuckSec));
  const dStart = Math.max(0, i0 - fadeSamples);
  const dEnd = Math.min(totalSamples, i1 + fadeSamples);
  const duckGain = 10 ** (duckDb / 20);

  for (let i = i0; i < i1; i += 1) env[i] = duckGain;
  const inLen = i0 - dStart;
  for (let k = 0; k < inLen; k += 1) {
    const frac = 0.5 * (1 - Math.cos((Math.PI * k) / inLen));
    env[dStart + k] = 1 - (1 - duckGain) * frac;
  }
  const outLen = dEnd - i1;
  for (let k = 0; k < outLen; k += 1) {
    const frac = 0.5 * (1 - Math.cos((Math.PI * k) / outLen));
    env[i1 + k] = duckGain + (1 - duckGain) * frac;
  }
  return env;
}

/**
 * Mix ducked stereo song with RMS-matched dry speech and wet stereo room tail,
 * applying pure linear peak limiting at ceilingDb.
 */
export function mixDuckedSongWithEcho({
  songLeft,
  songRight,
  drySpeech,
  wetLeft,
  wetRight,
  sampleRate = TARGET_SR,
  insertSec,
  dbAboveBg = 1.5,
  duckDb = -2.5,
  reverbWet = 0.15,
  fadeDuckSec = 0.38,
  ceilingDb = -1.0,
}) {
  const n = Math.min(songLeft.length, songRight.length);
  const i0 = Math.max(0, Math.min(n, Math.round(insertSec * sampleRate)));
  const spLen = Math.min(drySpeech.length, n - i0);
  if (spLen <= 0) {
    throw new Error(`落点 ${insertSec}s 超出歌曲时长 ${round2(n / sampleRate)}s`);
  }

  let bgSumSq = 0;
  for (let k = 0; k < spLen; k += 1) {
    const l = songLeft[i0 + k];
    const r = songRight[i0 + k];
    bgSumSq += 0.5 * (l * l + r * r);
  }
  const bgRms = Math.sqrt(bgSumSq / spLen + 1e-12);

  let spSumSq = 0;
  for (let k = 0; k < spLen; k += 1) {
    const v = drySpeech[k];
    spSumSq += v * v;
  }
  const spRms = Math.sqrt(spSumSq / spLen + 1e-12);
  const refRms = Math.max(bgRms, 0.04);
  const scale = (refRms / Math.max(spRms, 1e-7)) * (10 ** (dbAboveBg / 20));

  const duck = buildSmoothDuckEnvelope(n, sampleRate, i0, spLen, duckDb, fadeDuckSec);
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const g = duck[i];
    outL[i] = songLeft[i] * g;
    outR[i] = songRight[i] * g;
  }

  for (let k = 0; k < spLen; k += 1) {
    const s = drySpeech[k] * scale;
    outL[i0 + k] += s;
    outR[i0 + k] += s;
  }

  if (reverbWet > 0 && wetLeft && wetRight) {
    const wetLen = Math.min(wetLeft.length, wetRight.length, n - i0);
    for (let k = 0; k < wetLen; k += 1) {
      outL[i0 + k] += wetLeft[k] * scale * reverbWet;
      outR[i0 + k] += wetRight[k] * scale * reverbWet;
    }
  }

  let peak = 1e-12;
  for (let i = 0; i < n; i += 1) {
    const al = Math.abs(outL[i]);
    const ar = Math.abs(outR[i]);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
  }
  const ceiling = 10 ** (ceilingDb / 20);
  if (peak > ceiling) {
    const lim = ceiling / peak;
    for (let i = 0; i < n; i += 1) {
      outL[i] *= lim;
      outR[i] *= lim;
    }
  }

  return {
    left: outL,
    right: outR,
    stats: {
      bgRmsDb: round2(20 * Math.log10(bgRms)),
      appliedSpeechGainDb: round2(20 * Math.log10(scale)),
      peakDb: round2(20 * Math.log10(Math.min(peak, ceiling))),
    },
  };
}

function runFfmpegChecked(ffmpeg, args, label) {
  const res = spawnSync(ffmpeg, args, { encoding: 'utf8' });
  if (res.status !== 0) {
    const detail = (res.stderr || res.stdout || res.error?.message || `exit ${res.status}`).trim();
    throw new Error(`${label} 失败（${ffmpeg}）：${detail}`);
  }
}

function renderMp3AndVerify(ffmpeg, left, right, outMp3, bitrate, workDir) {
  fs.mkdirSync(path.dirname(outMp3), { recursive: true });
  const tmpWav = path.join(workDir, `mix_${Date.now()}_${Math.random().toString(16).slice(2, 6)}.wav`);
  writePcm16Wav(tmpWav, [left, right], TARGET_SR);
  try {
    runFfmpegChecked(
      ffmpeg,
      ['-y', '-hide_banner', '-loglevel', 'error', '-i', tmpWav, '-c:a', 'libmp3lame', '-b:a', bitrate, outMp3],
      'FFmpeg MP3 编码'
    );
    const ver = spawnSync(ffmpeg, ['-v', 'error', '-i', outMp3, '-f', 'null', '-'], { encoding: 'utf8' });
    if (ver.status !== 0 || (ver.stderr || '').trim()) {
      throw new Error(`输出 MP3 解码完整性校验失败：${(ver.stderr || '').trim()}`);
    }
  } finally {
    fs.rmSync(tmpWav, { force: true });
  }
}

function convolveWarmRoom(ffmpeg, drySpeech, decaySec, workDir) {
  const padSamples = Math.round(TARGET_SR * (decaySec + 0.25));
  const padded = new Float32Array(drySpeech.length + padSamples);
  padded.set(drySpeech, 0);

  const dryWav = path.join(workDir, 'speech_dry_padded.wav');
  const irWav = path.join(workDir, 'warm_room_ir.wav');
  const wetWav = path.join(workDir, 'speech_wet.wav');

  writePcm16Wav(dryWav, [padded, padded], TARGET_SR);
  const ir = makeWarmRoomIrStereo(TARGET_SR, decaySec);
  writePcm16Wav(irWav, [ir.left, ir.right], TARGET_SR);

  runFfmpegChecked(
    ffmpeg,
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      dryWav,
      '-i',
      irWav,
      '-filter_complex',
      '[0:a]highpass=f=95[s];[s][1:a]afir=dry=0:wet=10[w]',
      '-map',
      '[w]',
      '-ar',
      String(TARGET_SR),
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      wetWav,
    ],
    'FFmpeg 房间混响卷积'
  );
  const wet = readPcm16Wav(wetWav);
  // Also high-pass dry speech consistently
  const dryHpWav = path.join(workDir, 'speech_dry_hp.wav');
  const dryMonoWav = path.join(workDir, 'speech_dry_mono.wav');
  writePcm16Wav(dryMonoWav, [drySpeech], TARGET_SR);
  runFfmpegChecked(
    ffmpeg,
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      dryMonoWav,
      '-af',
      'highpass=f=95',
      '-ar',
      String(TARGET_SR),
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
      dryHpWav,
    ],
    'FFmpeg 人声高通滤波'
  );
  const dryHp = readPcm16Wav(dryHpWav);
  return { dryHp: dryHp.channels[0], wetLeft: wet.channels[0], wetRight: wet.channels[1] };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args.slug) {
    printHelp();
    process.exit(args.help ? 0 : 1);
  }
  if (args.inserts.length === 0) {
    throw new Error('请通过 --insert <秒数> 指定尾奏落点（试听模式支持逗号分隔多落点）。');
  }
  if (args.apply && args.inserts.length !== 1) {
    throw new Error('--apply 定稿模式仅允许单个 --insert 落点，防止覆盖混淆。');
  }

  const epRoot = episodeDir(args.slug);
  const assetsDir = path.join(epRoot, 'assets');
  const distDir = path.join(epRoot, 'dist');
  const themeSongPath = path.join(assetsDir, 'theme-song.mp3');
  const themeMetaPath = path.join(assetsDir, 'theme-song.json');
  const timelinePath = path.join(assetsDir, 'theme-song-timeline.json');

  const inputSongPath = args.input ? path.resolve(args.input) : themeSongPath;
  if (!fs.existsSync(inputSongPath)) {
    throw new Error(`找不到源歌曲文件：${inputSongPath}`);
  }
  const themeMeta = fs.existsSync(themeMetaPath) ? readJson(themeMetaPath) : null;
  if (args.apply && !args.input && !args.forceReapply && themeMeta?.spokenEcho) {
    throw new Error(
      `检测到 ${themeMetaPath} 已叠加过 spokenEcho；为避免重复叠音，重做请通过 --input 指定干净原曲母带（或加 --force-reapply）。`
    );
  }

  const speechWavPath = args.speechWav
    ? path.resolve(args.speechWav)
    : args.scene
      ? path.join(epRoot, 'tts', `${args.scene}.wav`)
      : '';
  if (!speechWavPath || !fs.existsSync(speechWavPath)) {
    throw new Error(`找不到播客干声文件（请传 --scene S05 或 --speech-wav <路径>）：${speechWavPath}`);
  }

  let srcStart = args.srcStart;
  let srcEnd = args.srcEnd;
  if (args.text && (srcStart === null || srcEnd === null)) {
    const wordsJsonPath = args.scene
      ? path.join(epRoot, 'tts', `${args.scene}.json`)
      : speechWavPath.replace(/\.wav$/i, '.json');
    if (!fs.existsSync(wordsJsonPath)) {
      throw new Error(`找不到词级时间轴 JSON 用于定位 --text：${wordsJsonPath}`);
    }
    const located = locateTextRangeInScene(readJson(wordsJsonPath), args.text);
    if (srcStart === null) srcStart = located.srcStart;
    if (srcEnd === null) srcEnd = located.srcEnd;
  }
  if (!Number.isFinite(srcStart) || !Number.isFinite(srcEnd) || srcEnd <= srcStart) {
    throw new Error(`无效的干声起止区间：srcStart=${srcStart}, srcEnd=${srcEnd}（请传 --text 或 --src-start / --src-end）`);
  }

  // Guardrail: verify insert point sits cleanly after the last sung lyric unless explicitly allowed
  const timeline = fs.existsSync(timelinePath) ? readJson(timelinePath) : null;
  const lastLyricEnd = Array.isArray(timeline?.lyricTimings) && timeline.lyricTimings.length > 0
    ? Number(timeline.lyricTimings[timeline.lyricTimings.length - 1]?.[1] || 0)
    : 0;
  if (!args.allowOverlapLyrics && lastLyricEnd > 0) {
    for (const ins of args.inserts) {
      if (ins < lastLyricEnd) {
        throw new Error(
          `落点 ${ins}s 早于最后一句歌词结束时间 ${lastLyricEnd}s，会遮挡原唱或影响时间轴（若刻意用于前奏/间奏请加 --allow-overlap-lyrics）。`
        );
      }
    }
  }

  const ffmpeg = resolveFfmpeg();
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-spoken-echo-'));
  try {
    const songWav = path.join(workDir, 'song_44k.wav');
    const speech44kWav = path.join(workDir, 'speech_44k.wav');
    runFfmpegChecked(
      ffmpeg,
      ['-y', '-hide_banner', '-loglevel', 'error', '-i', inputSongPath, '-ar', String(TARGET_SR), '-ac', '2', '-c:a', 'pcm_s16le', songWav],
      '解码原曲'
    );
    runFfmpegChecked(
      ffmpeg,
      ['-y', '-hide_banner', '-loglevel', 'error', '-i', speechWavPath, '-ar', String(TARGET_SR), '-ac', '1', '-c:a', 'pcm_s16le', speech44kWav],
      '解码播客干声'
    );

    const song = readPcm16Wav(songWav);
    const speechFull = readPcm16Wav(speech44kWav).channels[0];
    const songDurSec = round2(song.frameCount / TARGET_SR);

    let finalStart = srcStart;
    let finalEnd = srcEnd;
    if (args.autoSnap) {
      const snapped = snapSpeechBoundaries(speechFull, TARGET_SR, srcStart, srcEnd);
      finalStart = snapped.srcStart;
      finalEnd = snapped.srcEnd;
    }

    const s0 = Math.max(0, Math.round(finalStart * TARGET_SR));
    const s1 = Math.min(speechFull.length, Math.round(finalEnd * TARGET_SR));
    const slice = speechFull.slice(s0, s1);
    const fadeN = Math.min(Math.round(TARGET_SR * 0.05), Math.floor(slice.length / 4));
    for (let k = 0; k < fadeN; k += 1) {
      const ramp = k / fadeN;
      slice[k] *= ramp;
      slice[slice.length - 1 - k] *= ramp;
    }

    const speechDurSec = round2(slice.length / TARGET_SR);
    if (args.dryRun) {
      console.log(
        JSON.stringify(
          {
            dryRun: true,
            slug: args.slug,
            songDurationSec: songDurSec,
            lastLyricEndSec: lastLyricEnd,
            rawRangeSec: [srcStart, srcEnd],
            snappedRangeSec: [finalStart, finalEnd],
            speechDurationSec: speechDurSec,
            inserts: args.inserts,
            apply: args.apply,
          },
          null,
          2
        )
      );
      return;
    }

    const { dryHp, wetLeft, wetRight } = convolveWarmRoom(ffmpeg, slice, args.decaySec, workDir);
    const outDir = args.outDir
      ? path.resolve(args.outDir)
      : path.join(ROOT, '.tmp', `spoken-echo-${args.slug}`);

    const outputs = [];
    for (let idx = 0; idx < args.inserts.length; idx += 1) {
      const insertSec = args.inserts[idx];
      const mixed = mixDuckedSongWithEcho({
        songLeft: song.channels[0],
        songRight: song.channels[1],
        drySpeech: dryHp,
        wetLeft,
        wetRight,
        sampleRate: TARGET_SR,
        insertSec,
        dbAboveBg: args.dbAboveBg,
        duckDb: args.duckDb,
        reverbWet: args.reverbWet,
        fadeDuckSec: args.fadeDuckSec,
      });

      if (args.apply) {
        renderMp3AndVerify(ffmpeg, mixed.left, mixed.right, themeSongPath, args.bitrate, workDir);
        fs.mkdirSync(distDir, { recursive: true });
        const distThemeSongPath = path.join(distDir, 'theme-song.mp3');
        fs.copyFileSync(themeSongPath, distThemeSongPath);
        const newSha = sha256File(distThemeSongPath);

        if (themeMeta) {
          const baseSource = String(themeMeta.exportSource || 'wasapi-loopback').replace(/\+being-spoken-outro-echo$/, '');
          themeMeta.exportedAt = new Date().toISOString();
          themeMeta.exportSource = `${baseSource}+being-spoken-outro-echo`;
          themeMeta.spokenEcho = {
            mode: 'outro-overlay',
            source: `${args.scene ? `tts/${args.scene}.wav` : path.basename(speechWavPath)} (${finalStart.toFixed(2)}s--${finalEnd.toFixed(2)}s)`,
            text: args.text || '',
            insertSec,
            duckDb: args.duckDb,
            reverbWet: args.reverbWet,
          };
          writeJson(themeMetaPath, themeMeta);
        }

        if (timeline) {
          timeline.audioSha256 = newSha;
          const check = validateLyricTimeline(timeline, { audioSha256: newSha, durationSec: songDurSec + 0.5 });
          if (!check.ok) {
            throw new Error(`歌词时间轴校验失败：\n${check.errors.join('\n')}`);
          }
          writeJson(timelinePath, timeline);
        }

        outputs.push({
          mode: 'applied',
          assetsMp3: themeSongPath,
          distMp3: distThemeSongPath,
          audioSha256: newSha,
          insertSec,
          snappedRangeSec: [finalStart, finalEnd],
          stats: mixed.stats,
        });
      } else {
        fs.mkdirSync(outDir, { recursive: true });
        const tag = `${idx + 1}-${Math.round(insertSec * 10) / 10}s`;
        const fullOut = path.join(outDir, `${args.slug}-echo-${tag}.mp3`);
        const clipOut = path.join(outDir, `clip-${tag}.mp3`);
        renderMp3AndVerify(ffmpeg, mixed.left, mixed.right, fullOut, args.bitrate, workDir);

        const clipStartIdx = Math.max(0, Math.round((insertSec - args.clipLeadSec) * TARGET_SR));
        renderMp3AndVerify(
          ffmpeg,
          mixed.left.subarray(clipStartIdx),
          mixed.right.subarray(clipStartIdx),
          clipOut,
          args.bitrate,
          workDir
        );
        outputs.push({
          mode: 'audition',
          insertSec,
          snappedRangeSec: [finalStart, finalEnd],
          fullMp3: fullOut,
          clipMp3: clipOut,
          stats: mixed.stats,
        });
      }
    }

    console.log(JSON.stringify({ ok: true, slug: args.slug, songDurationSec: songDurSec, speechDurationSec: speechDurSec, outputs }, null, 2));
    if (args.apply) {
      console.log('已落地尾奏原声点缀并更新歌词时间轴哈希，下一步：node SourceCode/pipeline/sync-site.mjs');
    }
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main();
}
