import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG_DIR, episodeDir, findSourceTextFile, readJson, resolveFfmpeg, writeJson } from './lib/paths.mjs';
import { applyTranscriptParagraphSpacing, parsePodcastScript } from './lib/script-parser.mjs';
import { buildEpisodeTranscript } from './lib/timeline.mjs';
import { DEFAULT_VOICE_MASTER_OPTIONS, masterSceneWavFile } from './lib/voice-master.mjs';
import { readWavDurationSec } from './lib/wav-utils.mjs';

export const VOICE_TARGET_LUFS_RANGE = Object.freeze([-30, -8]);
export const VOICE_CEILING_DBFS_RANGE = Object.freeze([-12, -0.1]);

export function parseArgs(argv) {
  const out = {
    slug: '',
    bgm: '',
    introPad: 2.5,
    introPadSet: false,
    sceneGap: 1.2,
    sceneGapSet: false,
    outroPad: 4.0,
    outroPadSet: false,
    sloganGap: 0.8,
    sloganGapSet: false,
    noSlogans: false,
    voiceMaster: DEFAULT_VOICE_MASTER_OPTIONS.enabled,
    voiceMasterSet: false,
    voiceLufs: DEFAULT_VOICE_MASTER_OPTIONS.targetLufs,
    voiceLufsSet: false,
    bgmVol: 0.17,
    bitrate: '128k',
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--slug') out.slug = argv[++i] || '';
    else if (arg === '--bgm') out.bgm = argv[++i] || '';
    else if (arg === '--intro-pad') {
      out.introPad = Number(argv[++i]);
      out.introPadSet = true;
    } else if (arg === '--scene-gap') {
      out.sceneGap = Number(argv[++i]);
      out.sceneGapSet = true;
    } else if (arg === '--outro-pad') {
      out.outroPad = Number(argv[++i]);
      out.outroPadSet = true;
    } else if (arg === '--slogan-gap') {
      out.sloganGap = Number(argv[++i]);
      out.sloganGapSet = true;
    } else if (arg === '--no-slogans') out.noSlogans = true;
    else if (arg === '--voice-master') {
      out.voiceMaster = true;
      out.voiceMasterSet = true;
    } else if (arg === '--no-voice-master') {
      out.voiceMaster = false;
      out.voiceMasterSet = true;
    } else if (arg === '--voice-lufs') {
      const raw = argv[++i];
      if (raw === undefined || raw.trim() === '' || !Number.isFinite(Number(raw))) {
        throw new Error(`无效的 --voice-lufs 参数：${raw ?? '(缺失)'}（应为数值，如 -15.6）`);
      }
      out.voiceLufs = Number(raw);
      out.voiceLufsSet = true;
    } else if (arg === '--bgm-vol') out.bgmVol = Number(argv[++i]);
    else if (arg === '--bitrate') out.bitrate = argv[++i] || '128k';
    else if (arg === '--dry-run') out.dryRun = true;
  }
  return out;
}

/**
 * Resolve voice mastering options: explicit CLI flag > episode.json mixOptions > default broadcast baseline.
 */
export function resolveVoiceMasterOptions(args, epMixOptions = null) {
  let enabled = DEFAULT_VOICE_MASTER_OPTIONS.enabled;
  if (typeof epMixOptions?.voiceMaster === 'boolean') {
    enabled = epMixOptions.voiceMaster;
  }
  if (args?.voiceMasterSet && typeof args.voiceMaster === 'boolean') {
    enabled = args.voiceMaster;
  }

  let targetLufs = DEFAULT_VOICE_MASTER_OPTIONS.targetLufs;
  if (epMixOptions?.voiceTargetLufs !== undefined) {
    if (typeof epMixOptions.voiceTargetLufs !== 'number' || !Number.isFinite(epMixOptions.voiceTargetLufs)) {
      throw new Error(`episode.json mixOptions.voiceTargetLufs 必须为有限数值，实际：${epMixOptions.voiceTargetLufs}`);
    }
    targetLufs = epMixOptions.voiceTargetLufs;
  }
  if (args?.voiceLufsSet) {
    if (typeof args.voiceLufs !== 'number' || !Number.isFinite(args.voiceLufs)) {
      throw new Error(`无效的 --voice-lufs 参数：${args.voiceLufs}（应为有限数值，如 -15.6）`);
    }
    targetLufs = args.voiceLufs;
  }

  let ceilingDbfs = DEFAULT_VOICE_MASTER_OPTIONS.ceilingDbfs;
  if (epMixOptions?.voiceCeilingDbfs !== undefined) {
    if (typeof epMixOptions.voiceCeilingDbfs !== 'number' || !Number.isFinite(epMixOptions.voiceCeilingDbfs)) {
      throw new Error(`episode.json mixOptions.voiceCeilingDbfs 必须为有限数值，实际：${epMixOptions.voiceCeilingDbfs}`);
    }
    ceilingDbfs = epMixOptions.voiceCeilingDbfs;
  }

  if (targetLufs < VOICE_TARGET_LUFS_RANGE[0] || targetLufs > VOICE_TARGET_LUFS_RANGE[1]) {
    throw new Error(
      `人声目标响度 targetLufs=${targetLufs} 超出安全范围 [${VOICE_TARGET_LUFS_RANGE[0]}, ${VOICE_TARGET_LUFS_RANGE[1]}] LUFS`
    );
  }
  if (ceilingDbfs < VOICE_CEILING_DBFS_RANGE[0] || ceilingDbfs > VOICE_CEILING_DBFS_RANGE[1]) {
    throw new Error(
      `限幅峰值 ceilingDbfs=${ceilingDbfs} 超出安全范围 [${VOICE_CEILING_DBFS_RANGE[0]}, ${VOICE_CEILING_DBFS_RANGE[1]}] dBFS`
    );
  }
  if (targetLufs >= ceilingDbfs - 1.0) {
    throw new Error(
      `人声目标响度 targetLufs=${targetLufs} LUFS 须低于限幅峰值 ceilingDbfs=${ceilingDbfs} dBFS 至少 1.0 dB`
    );
  }

  return { enabled, targetLufs, ceilingDbfs };
}

/**
 * Resolve mix padding/gap timings: explicit CLI flag > episode.json mixOptions > site/default fallback.
 */
export function resolveMixTimings(args, epMixOptions = null, siteSloganGap = 0.8) {
  const pick = (cliVal, cliSet, epVal, fallback) => {
    if (cliSet && Number.isFinite(cliVal)) return cliVal;
    if (typeof epVal === 'number' && Number.isFinite(epVal)) return epVal;
    return fallback;
  };
  return {
    introPad: pick(args?.introPad, args?.introPadSet, epMixOptions?.introPad, 2.5),
    sceneGap: pick(args?.sceneGap, args?.sceneGapSet, epMixOptions?.sceneGap, 1.2),
    outroPad: pick(args?.outroPad, args?.outroPadSet, epMixOptions?.outroPad, 4.0),
    sloganGap: pick(
      args?.sloganGap,
      args?.sloganGapSet,
      epMixOptions?.sloganGap,
      Number.isFinite(siteSloganGap) ? siteSloganGap : 0.8
    ),
  };
}

function findAssetBgm(assetsDir) {
  for (const name of ['bgm.mp3', 'bgm.wav', 'bgm.m4a']) {
    const p = path.join(assetsDir, name);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function findAssetCover(assetsDir) {
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp', '.svg']) {
    const p = path.join(assetsDir, `cover${ext}`);
    if (fs.existsSync(p)) return { path: p, ext };
  }
  return null;
}

/**
 * Locate assets/theme-song.{mp3,m4a,wav} and optional assets/theme-song.json.
 */
export function findAssetThemeSong(assetsDir) {
  const metaPath = path.join(assetsDir, 'theme-song.json');
  const meta = fs.existsSync(metaPath) ? readJson(metaPath) : null;
  for (const ext of ['.mp3', '.m4a', '.wav']) {
    const audioPath = path.join(assetsDir, `theme-song${ext}`);
    if (fs.existsSync(audioPath)) {
      return { audioPath, ext, metaPath: meta ? metaPath : null, meta };
    }
  }
  if (meta) {
    return { audioPath: null, ext: null, metaPath, meta };
  }
  return null;
}

/**
 * Resolve site-wide intro/outro slogan WAV masters configured in site.json.
 */
export function resolveSloganMasters(configDir = CONFIG_DIR) {
  const sitePath = path.join(configDir, 'site.json');
  if (!fs.existsSync(sitePath)) {
    return { introPath: null, introDurationSec: 0, outroPath: null, outroDurationSec: 0, sloganGap: 0.8 };
  }
  const site = readJson(sitePath);
  const slogans = site.slogans || {};
  const sloganGap = typeof slogans.sloganGap === 'number' ? slogans.sloganGap : 0.8;

  const introCandidate = slogans.introAudio ? path.resolve(configDir, slogans.introAudio) : null;
  const outroCandidate = slogans.outroAudio ? path.resolve(configDir, slogans.outroAudio) : null;

  const introPath = introCandidate && fs.existsSync(introCandidate) ? introCandidate : null;
  const outroPath = outroCandidate && fs.existsSync(outroCandidate) ? outroCandidate : null;

  return {
    introPath,
    introDurationSec: introPath ? readWavDurationSec(introPath) : 0,
    outroPath,
    outroDurationSec: outroPath ? readWavDurationSec(outroPath) : 0,
    sloganGap,
  };
}

/**
 * Probe audio duration in seconds via WAV header or FFmpeg stderr output.
 */
export function probeAudioDurationSec(filePath, ffmpegPath = resolveFfmpeg()) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  if (filePath.toLowerCase().endsWith('.wav')) {
    try {
      return readWavDurationSec(filePath);
    } catch {
      return null;
    }
  }
  try {
    const res = spawnSync(ffmpegPath, ['-i', filePath], { encoding: 'utf8' });
    const text = `${res.stderr || ''}\n${res.stdout || ''}`;
    const m = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    if (!m) return null;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  } catch {
    return null;
  }
}

/**
 * Count how many independent BGM copies are needed to cover totalDurationSec with crossfade.
 */
export function countBgmLoopCopies({ bgmDurationSec, totalDurationSec, crossfadeSec = 3.0 }) {
  if (!bgmDurationSec || bgmDurationSec <= 0 || bgmDurationSec >= totalDurationSec) {
    return 1;
  }
  const cf = Math.min(crossfadeSec, Math.max(0.5, bgmDurationSec * 0.25));
  const stride = Math.max(0.5, bgmDurationSec - cf);
  return Math.max(2, Math.ceil((totalDurationSec - bgmDurationSec) / stride) + 1);
}

/**
 * Build FFmpeg filter chain segments that loop BGM smoothly via triangular acrossfade.
 * Uses independent input streams (one `-i bgm` per copy) because feeding `asplit` from a
 * single input directly into chained `acrossfade` truncates FFmpeg output after one cycle.
 */
export function buildBgmLoopFilter({ inputIndex, inputIndices, bgmDurationSec, totalDurationSec, crossfadeSec = 3.0 }) {
  const indices =
    Array.isArray(inputIndices) && inputIndices.length > 0
      ? inputIndices
      : typeof inputIndex === 'number'
        ? [inputIndex]
        : [];
  const n = countBgmLoopCopies({ bgmDurationSec, totalDurationSec, crossfadeSec });
  if (n === 1) {
    const idx = indices[0];
    return [
      `[${idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[bgm_norm]`,
      `[bgm_norm]atrim=0:${totalDurationSec.toFixed(3)},asetpts=PTS-STARTPTS[bgm_loop]`,
    ];
  }
  if (indices.length < n) {
    throw new Error(`buildBgmLoopFilter 需要 ${n} 个独立 BGM 输入索引，实际仅有 ${indices.length} 个。`);
  }

  const cf = Math.min(crossfadeSec, Math.max(0.5, bgmDurationSec * 0.25));
  const parts = [];
  for (let i = 0; i < n; i += 1) {
    parts.push(
      `[${indices[i]}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[b${i}]`
    );
  }

  let prevLabel = 'b0';
  for (let i = 1; i < n; i += 1) {
    const nextLabel = i === n - 1 ? 'bmix' : `bx${i}`;
    parts.push(`[${prevLabel}][b${i}]acrossfade=d=${cf.toFixed(3)}:c1=tri:c2=tri[${nextLabel}]`);
    prevLabel = nextLabel;
  }
  parts.push(`[bmix]atrim=0:${totalDurationSec.toFixed(3)},asetpts=PTS-STARTPTS[bgm_loop]`);
  return parts;
}

export function buildFfmpegArgs({
  sceneWavPaths,
  bgmPath,
  bgmDurationSec = null,
  bgmCrossfadeSec = 3.0,
  introSloganPath = null,
  outroSloganPath = null,
  sloganGap = 0.8,
  outAudioPath,
  introPad,
  sceneGap,
  outroPad,
  bgmVol,
  totalDurationSec,
  bitrate,
}) {
  const inputs = [];
  let nextIdx = 0;

  const sceneIndices = sceneWavPaths.map((wav) => {
    inputs.push('-i', wav);
    const idx = nextIdx;
    nextIdx += 1;
    return idx;
  });

  let introSloganIdx = -1;
  if (introSloganPath) {
    inputs.push('-i', introSloganPath);
    introSloganIdx = nextIdx;
    nextIdx += 1;
  }

  let outroSloganIdx = -1;
  if (outroSloganPath) {
    inputs.push('-i', outroSloganPath);
    outroSloganIdx = nextIdx;
    nextIdx += 1;
  }

  let bgmIdx = -1;
  const bgmIndices = [];
  const useCrossfadeLoop = Boolean(bgmPath && bgmDurationSec && bgmDurationSec > 0);
  if (bgmPath) {
    if (useCrossfadeLoop) {
      const bgmCopies = countBgmLoopCopies({
        bgmDurationSec,
        totalDurationSec,
        crossfadeSec: bgmCrossfadeSec,
      });
      for (let i = 0; i < bgmCopies; i += 1) {
        inputs.push('-i', bgmPath);
        bgmIndices.push(nextIdx);
        nextIdx += 1;
      }
      bgmIdx = bgmIndices[0];
    } else {
      inputs.push('-stream_loop', '-1', '-i', bgmPath);
      bgmIdx = nextIdx;
      bgmIndices.push(nextIdx);
      nextIdx += 1;
    }
  }

  const filterParts = [];
  const concatInputs = [];

  if (introPad > 0) {
    filterParts.push(`anullsrc=r=48000:cl=stereo,atrim=0:${introPad.toFixed(3)},asetpts=PTS-STARTPTS[pad_in]`);
    concatInputs.push('[pad_in]');
  }

  if (introSloganIdx !== -1) {
    filterParts.push(
      `[${introSloganIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[intro_slogan]`
    );
    concatInputs.push('[intro_slogan]');
    if (sloganGap > 0) {
      filterParts.push(
        `anullsrc=r=48000:cl=stereo,atrim=0:${sloganGap.toFixed(3)},asetpts=PTS-STARTPTS[gap_intro_slogan]`
      );
      concatInputs.push('[gap_intro_slogan]');
    }
  }

  sceneIndices.forEach((inputIdx, idx) => {
    filterParts.push(
      `[${inputIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[v${idx}]`
    );
    concatInputs.push(`[v${idx}]`);
    if (idx < sceneIndices.length - 1 && sceneGap > 0) {
      filterParts.push(
        `anullsrc=r=48000:cl=stereo,atrim=0:${sceneGap.toFixed(3)},asetpts=PTS-STARTPTS[gap${idx}]`
      );
      concatInputs.push(`[gap${idx}]`);
    }
  });

  if (outroSloganIdx !== -1) {
    if (sloganGap > 0) {
      filterParts.push(
        `anullsrc=r=48000:cl=stereo,atrim=0:${sloganGap.toFixed(3)},asetpts=PTS-STARTPTS[gap_outro_slogan]`
      );
      concatInputs.push('[gap_outro_slogan]');
    }
    filterParts.push(
      `[${outroSloganIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[outro_slogan]`
    );
    concatInputs.push('[outro_slogan]');
  }

  if (outroPad > 0) {
    filterParts.push(`anullsrc=r=48000:cl=stereo,atrim=0:${outroPad.toFixed(3)},asetpts=PTS-STARTPTS[pad_out]`);
    concatInputs.push('[pad_out]');
  }

  filterParts.push(`${concatInputs.join('')}concat=n=${concatInputs.length}:v=0:a=1[voice_raw]`);

  if (bgmIdx !== -1) {
    const fadeOutStart = Math.max(0, totalDurationSec - Math.min(3.5, outroPad)).toFixed(3);
    filterParts.push('[voice_raw]asplit=2[voice_mix][voice_sc]');
    if (useCrossfadeLoop) {
      filterParts.push(
        ...buildBgmLoopFilter({
          inputIndices: bgmIndices,
          bgmDurationSec,
          totalDurationSec,
          crossfadeSec: bgmCrossfadeSec,
        })
      );
      filterParts.push(
        `[bgm_loop]highpass=f=80,lowpass=f=8500,volume=${bgmVol},` +
          `afade=t=in:st=0:d=1.8,afade=t=out:st=${fadeOutStart}:d=${Math.min(3.5, outroPad).toFixed(3)}[bgm_shaped]`
      );
    } else {
      filterParts.push(
        `[${bgmIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,` +
          `atrim=0:${totalDurationSec.toFixed(3)},asetpts=PTS-STARTPTS,` +
          `highpass=f=80,lowpass=f=8500,volume=${bgmVol},` +
          `afade=t=in:st=0:d=1.8,afade=t=out:st=${fadeOutStart}:d=${Math.min(3.5, outroPad).toFixed(3)}[bgm_shaped]`
      );
    }
    filterParts.push(
      `[bgm_shaped][voice_sc]sidechaincompress=threshold=0.035:ratio=2.2:knee=6:attack=200:release=3500:detection=rms:makeup=1[bgm_ducked]`
    );
    filterParts.push(`[voice_mix][bgm_ducked]amix=inputs=2:duration=first:normalize=0[mixed]`);
    filterParts.push(`[mixed]alimiter=limit=0.95[outa]`);
  } else {
    filterParts.push(`[voice_raw]alimiter=limit=0.95[outa]`);
  }

  return [
    '-y',
    ...inputs,
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[outa]',
    '-c:a',
    'libmp3lame',
    '-b:a',
    bitrate,
    '-ar',
    '44100',
    outAudioPath,
  ];
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }
  if (!args.slug) {
    console.error(
      '用法：node SourceCode/pipeline/mix-episode.mjs --slug <slug> [--bgm path] [--no-slogans] [--voice-master | --no-voice-master] [--voice-lufs -15.6] [--dry-run]'
    );
    process.exit(2);
  }

  const epRoot = episodeDir(args.slug);
  const scriptPath = path.join(epRoot, 'script.md');
  const ttsDir = path.join(epRoot, 'tts');
  const assetsDir = path.join(epRoot, 'assets');
  const distDir = path.join(epRoot, 'dist');
  const episodeJsonPath = path.join(epRoot, 'episode.json');

  if (!fs.existsSync(scriptPath)) {
    console.error(`找不到口播稿：${scriptPath}`);
    process.exit(1);
  }

  const scenes = parsePodcastScript(fs.readFileSync(scriptPath, 'utf8'));
  if (scenes.length === 0) {
    console.error('口播稿未包含有效分场');
    process.exit(1);
  }

  const sceneFiles = [];
  const sceneWavPaths = [];
  for (const scene of scenes) {
    const wavPath = path.join(ttsDir, `${scene.sid}.wav`);
    const metaPath = path.join(ttsDir, `${scene.sid}.meta.json`);
    const wordsPath = path.join(ttsDir, `${scene.sid}.json`);
    if (!fs.existsSync(wavPath) || !fs.existsSync(metaPath)) {
      console.error(`缺少 ${scene.sid} 的 WAV 或 meta.json：${ttsDir}`);
      process.exit(1);
    }
    sceneWavPaths.push(wavPath);
    sceneFiles.push({
      sid: scene.sid,
      durationSec: readWavDurationSec(wavPath),
      meta: readJson(metaPath),
      words: fs.existsSync(wordsPath) ? readJson(wordsPath) : [],
    });
  }

  const existingEp = fs.existsSync(episodeJsonPath) ? readJson(episodeJsonPath) : null;
  const slogans = args.noSlogans
    ? { introPath: null, introDurationSec: 0, outroPath: null, outroDurationSec: 0, sloganGap: 0.8 }
    : resolveSloganMasters(CONFIG_DIR);
  const timings = resolveMixTimings(args, existingEp?.mixOptions, slogans.sloganGap);
  let voiceMasterOpts;
  try {
    voiceMasterOpts = resolveVoiceMasterOptions(args, existingEp?.mixOptions);
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }

  const timelineRes = buildEpisodeTranscript({
    slug: args.slug,
    scenes,
    sceneFiles,
    introPad: timings.introPad,
    sceneGap: timings.sceneGap,
    outroPad: timings.outroPad,
    introSloganDurationSec: slogans.introDurationSec,
    outroSloganDurationSec: slogans.outroDurationSec,
    sloganGap: timings.sloganGap,
  });
  const sourceFile = findSourceTextFile(path.join(epRoot, 'source'));
  if (sourceFile) {
    applyTranscriptParagraphSpacing(timelineRes.transcript, fs.readFileSync(sourceFile, 'utf8'));
  }

  fs.mkdirSync(distDir, { recursive: true });
  const transcriptOut = path.join(distDir, 'transcript.json');
  writeJson(transcriptOut, timelineRes.transcript);
  console.log(
    `已生成时间轴 ${transcriptOut}（${timelineRes.chaptersCount} 章，${timelineRes.sentenceCount} 句，${timelineRes.wordCount} 词，片头偏移 ${timelineRes.introOffsetSec}s，总长 ${timelineRes.totalDurationSec}s）`
  );

  const bgmPath = args.bgm ? path.resolve(args.bgm) : findAssetBgm(assetsDir);
  const outAudioPath = path.join(distDir, 'audio.mp3');
  const ffmpeg = args.dryRun ? 'ffmpeg' : resolveFfmpeg();
  const bgmDurationSec = bgmPath && !args.dryRun ? probeAudioDurationSec(bgmPath, ffmpeg) : null;

  if (!args.dryRun) {
    let mixSceneWavPaths = sceneWavPaths;
    let masterTmpDir = null;
    let mixExitCode = 0;

    try {
      if (voiceMasterOpts.enabled) {
        masterTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-voice-master-'));
        mixSceneWavPaths = [];
        let totalProcessed = 0;
        let totalOverlapped = 0;
        let beforeMin = Infinity;
        let beforeMax = -Infinity;
        let afterMin = Infinity;
        let afterMax = -Infinity;
        let maxPeakDbfs = -120;

        for (let i = 0; i < sceneWavPaths.length; i += 1) {
          const sf = sceneFiles[i];
          const tmpWav = path.join(masterTmpDir, `${sf.sid}.wav`);
          const { stats } = masterSceneWavFile(sceneWavPaths[i], tmpWav, sf.meta, voiceMasterOpts);
          mixSceneWavPaths.push(tmpWav);
          totalProcessed += stats.processedCount;
          totalOverlapped += stats.overlappedCount || 0;
          if (stats.beforeMinLufs !== null && stats.beforeMinLufs < beforeMin) beforeMin = stats.beforeMinLufs;
          if (stats.beforeMaxLufs !== null && stats.beforeMaxLufs > beforeMax) beforeMax = stats.beforeMaxLufs;
          if (stats.afterMinLufs !== null && stats.afterMinLufs < afterMin) afterMin = stats.afterMinLufs;
          if (stats.afterMaxLufs !== null && stats.afterMaxLufs > afterMax) afterMax = stats.afterMaxLufs;
          if (stats.peakDbfs > maxPeakDbfs) maxPeakDbfs = stats.peakDbfs;
        }

        if (totalProcessed > 0) {
          console.log(
            `人声母带：${sceneFiles.length} 场 ${totalProcessed} 句，句级 LUFS [${beforeMin.toFixed(1)}, ${beforeMax.toFixed(1)}] -> [${afterMin.toFixed(1)}, ${afterMax.toFixed(1)}]（目标 ${voiceMasterOpts.targetLufs.toFixed(1)}，峰值 ${maxPeakDbfs.toFixed(1)} dBFS，原始 tts/*.wav 未改动）`
          );
        } else {
          console.warn(
            `[WARN] 人声母带已启用但未处理任何有效句子（请检查 tts/S*.meta.json 是否为空或全为静音）。`
          );
        }
        if (totalOverlapped > 0) {
          console.warn(
            `[WARN] 人声母带检测到 ${totalOverlapped} 处重叠句时间戳，已自动裁剪重叠起止避免覆写前句尾音。`
          );
        }
      }

      const ffArgs = buildFfmpegArgs({
        sceneWavPaths: mixSceneWavPaths,
        bgmPath,
        bgmDurationSec,
        introSloganPath: slogans.introPath,
        outroSloganPath: slogans.outroPath,
        sloganGap: timings.sloganGap,
        outAudioPath,
        introPad: timings.introPad,
        sceneGap: timings.sceneGap,
        outroPad: timings.outroPad,
        bgmVol: args.bgmVol,
        totalDurationSec: timelineRes.totalDurationSec,
        bitrate: args.bitrate,
      });
      console.log(
        `正在混音：${ffmpeg}（BGM: ${bgmPath || '无，仅纯人声'}${bgmDurationSec ? ` / ${bgmDurationSec.toFixed(1)}s` : ''}，Slogan: ${slogans.introPath || slogans.outroPath ? '已启用' : '无'}，人声母带: ${voiceMasterOpts.enabled ? `${voiceMasterOpts.targetLufs} LUFS` : '关闭'}）...`
      );
      const res = spawnSync(ffmpeg, ffArgs, { stdio: 'inherit' });
      mixExitCode = res.status ?? 1;
    } finally {
      if (masterTmpDir) {
        fs.rmSync(masterTmpDir, { recursive: true, force: true });
      }
    }

    if (mixExitCode !== 0) {
      process.exit(mixExitCode);
    }
  } else {
    console.log(
      `[dry-run] 已跳过人声母带与 FFmpeg 音频混音（人声母带: ${voiceMasterOpts.enabled ? `启用 / 目标 ${voiceMasterOpts.targetLufs} LUFS` : '关闭'}）。`
    );
  }

  const coverAsset = findAssetCover(assetsDir);
  let coverFileName = null;
  if (coverAsset) {
    coverFileName = `cover${coverAsset.ext}`;
    fs.copyFileSync(coverAsset.path, path.join(distDir, coverFileName));
  }

  const themeSongAsset = findAssetThemeSong(assetsDir);
  let themeSongDistName = null;
  const distThemeSongPath = path.join(distDir, 'theme-song.mp3');
  if (themeSongAsset?.audioPath) {
    if (themeSongAsset.ext === '.mp3') {
      fs.copyFileSync(themeSongAsset.audioPath, distThemeSongPath);
      themeSongDistName = 'theme-song.mp3';
    } else if (!args.dryRun) {
      console.log(`正在转码配套音乐：${themeSongAsset.audioPath} -> ${distThemeSongPath} ...`);
      const tsRes = spawnSync(
        ffmpeg,
        ['-y', '-i', themeSongAsset.audioPath, '-vn', '-c:a', 'libmp3lame', '-b:a', '192k', '-ar', '44100', distThemeSongPath],
        { stdio: 'inherit' }
      );
      if (tsRes.status !== 0) {
        process.exit(tsRes.status || 1);
      }
      themeSongDistName = 'theme-song.mp3';
    } else {
      console.log(`[dry-run] 已跳过配套音乐转码（${themeSongAsset.audioPath}）。`);
    }
  }

  if (fs.existsSync(episodeJsonPath)) {
    const ep = readJson(episodeJsonPath);
    ep.durationSec = timelineRes.totalDurationSec;
    ep.chapterCount = timelineRes.chaptersCount;
    if (themeSongAsset?.meta) {
      ep.themeSong = {
        title: themeSongAsset.meta.title || ep.title,
        styleTags: themeSongAsset.meta.styleTags || '',
        lyrics: themeSongAsset.meta.lyrics || '',
        durationSec: themeSongAsset.meta.durationSec || 0,
        sunoUrl: themeSongAsset.meta.sunoUrl || '',
      };
    }
    const nextFiles = {
      ...(ep.files || {}),
      audio: fs.existsSync(outAudioPath) ? 'audio.mp3' : ep.files?.audio || 'audio.mp3',
      transcript: 'transcript.json',
      ...(coverFileName ? { cover: coverFileName } : {}),
    };
    if (themeSongDistName || fs.existsSync(distThemeSongPath)) {
      nextFiles.themeSong = 'theme-song.mp3';
    } else {
      delete nextFiles.themeSong;
    }
    ep.files = nextFiles;
    if (ep.status === 'draft') ep.status = 'published';
    writeJson(episodeJsonPath, ep);
  }

  let needsLyricTimeline = false;
  if (fs.existsSync(distThemeSongPath)) {
    const timelinePath = path.join(assetsDir, 'theme-song-timeline.json');
    if (!fs.existsSync(timelinePath)) {
      needsLyricTimeline = true;
    } else {
      try {
        const tl = readJson(timelinePath);
        const actualHash = createHash('sha256').update(fs.readFileSync(distThemeSongPath)).digest('hex');
        if (tl?.audioSha256 !== actualHash) needsLyricTimeline = true;
      } catch {
        needsLyricTimeline = true;
      }
    }
  }

  if (needsLyricTimeline) {
    console.log(
      `单集打包完成；检测到配套音乐尚未对齐（或录音已更新），请先执行：\n` +
        `  node SourceCode/pipeline/align-theme-song.mjs --slug ${args.slug}\n` +
        `再同步站点：node SourceCode/pipeline/sync-site.mjs`
    );
  } else {
    console.log(`单集打包完成，下一步：node SourceCode/pipeline/sync-site.mjs`);
  }
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main();
}
