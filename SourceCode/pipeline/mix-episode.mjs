import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { episodeDir, readJson, resolveFfmpeg, writeJson } from './lib/paths.mjs';
import { parsePodcastScript } from './lib/script-parser.mjs';
import { buildEpisodeTranscript } from './lib/timeline.mjs';
import { readWavDurationSec } from './lib/wav-utils.mjs';

function parseArgs(argv) {
  const out = {
    slug: '',
    bgm: '',
    introPad: 2.5,
    sceneGap: 1.2,
    outroPad: 4.0,
    bgmVol: 0.22,
    bitrate: '128k',
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--slug') out.slug = argv[++i] || '';
    else if (arg === '--bgm') out.bgm = argv[++i] || '';
    else if (arg === '--intro-pad') out.introPad = Number(argv[++i]);
    else if (arg === '--scene-gap') out.sceneGap = Number(argv[++i]);
    else if (arg === '--outro-pad') out.outroPad = Number(argv[++i]);
    else if (arg === '--bgm-vol') out.bgmVol = Number(argv[++i]);
    else if (arg === '--bitrate') out.bitrate = argv[++i] || '128k';
    else if (arg === '--dry-run') out.dryRun = true;
  }
  return out;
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

function buildFfmpegArgs({ sceneWavPaths, bgmPath, outAudioPath, introPad, sceneGap, outroPad, bgmVol, totalDurationSec, bitrate }) {
  const inputs = [];
  for (const wav of sceneWavPaths) {
    inputs.push('-i', wav);
  }
  const bgmIdx = bgmPath ? sceneWavPaths.length : -1;
  if (bgmPath) {
    inputs.push('-stream_loop', '-1', '-i', bgmPath);
  }

  const filterParts = [];
  const concatInputs = [];

  if (introPad > 0) {
    filterParts.push(`anullsrc=r=48000:cl=stereo,atrim=0:${introPad.toFixed(3)},asetpts=PTS-STARTPTS[pad_in]`);
    concatInputs.push('[pad_in]');
  }

  sceneWavPaths.forEach((_, idx) => {
    filterParts.push(
      `[${idx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[v${idx}]`
    );
    concatInputs.push(`[v${idx}]`);
    if (idx < sceneWavPaths.length - 1 && sceneGap > 0) {
      filterParts.push(
        `anullsrc=r=48000:cl=stereo,atrim=0:${sceneGap.toFixed(3)},asetpts=PTS-STARTPTS[gap${idx}]`
      );
      concatInputs.push(`[gap${idx}]`);
    }
  });

  if (outroPad > 0) {
    filterParts.push(`anullsrc=r=48000:cl=stereo,atrim=0:${outroPad.toFixed(3)},asetpts=PTS-STARTPTS[pad_out]`);
    concatInputs.push('[pad_out]');
  }

  filterParts.push(`${concatInputs.join('')}concat=n=${concatInputs.length}:v=0:a=1[voice_raw]`);

  let finalLabel = 'voice_raw';
  if (bgmPath) {
    const fadeOutStart = Math.max(0, totalDurationSec - Math.min(3.5, outroPad)).toFixed(3);
    filterParts.push('[voice_raw]asplit=2[voice_mix][voice_sc]');
    filterParts.push(
      `[${bgmIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,` +
        `atrim=0:${totalDurationSec.toFixed(3)},asetpts=PTS-STARTPTS,` +
        `highpass=f=80,lowpass=f=8500,volume=${bgmVol},` +
        `afade=t=in:st=0:d=1.8,afade=t=out:st=${fadeOutStart}:d=${Math.min(3.5, outroPad).toFixed(3)}[bgm_shaped]`
    );
    filterParts.push(
      `[bgm_shaped][voice_sc]sidechaincompress=threshold=0.025:ratio=6:attack=40:release=450:makeup=1[bgm_ducked]`
    );
    filterParts.push(`[voice_mix][bgm_ducked]amix=inputs=2:duration=first:normalize=0[mixed]`);
    filterParts.push(`[mixed]alimiter=limit=0.95[outa]`);
    finalLabel = 'outa';
  } else {
    filterParts.push(`[voice_raw]alimiter=limit=0.95[outa]`);
    finalLabel = 'outa';
  }

  return [
    '-y',
    ...inputs,
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    `[${finalLabel}]`,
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
  const args = parseArgs(process.argv.slice(2));
  if (!args.slug) {
    console.error('用法：node SourceCode/pipeline/mix-episode.mjs --slug <slug> [--bgm path] [--dry-run]');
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

  const timelineRes = buildEpisodeTranscript({
    slug: args.slug,
    scenes,
    sceneFiles,
    introPad: args.introPad,
    sceneGap: args.sceneGap,
    outroPad: args.outroPad,
  });

  fs.mkdirSync(distDir, { recursive: true });
  const transcriptOut = path.join(distDir, 'transcript.json');
  writeJson(transcriptOut, timelineRes.transcript);
  console.log(
    `已生成时间轴 ${transcriptOut}（${timelineRes.chaptersCount} 章，${timelineRes.sentenceCount} 句，${timelineRes.wordCount} 词，总长 ${timelineRes.totalDurationSec}s）`
  );

  const bgmPath = args.bgm ? path.resolve(args.bgm) : findAssetBgm(assetsDir);
  const outAudioPath = path.join(distDir, 'audio.mp3');

  if (!args.dryRun) {
    const ffmpeg = resolveFfmpeg();
    const ffArgs = buildFfmpegArgs({
      sceneWavPaths,
      bgmPath,
      outAudioPath,
      introPad: args.introPad,
      sceneGap: args.sceneGap,
      outroPad: args.outroPad,
      bgmVol: args.bgmVol,
      totalDurationSec: timelineRes.totalDurationSec,
      bitrate: args.bitrate,
    });
    console.log(`正在混音：${ffmpeg}（BGM: ${bgmPath || '无，仅纯人声'}）...`);
    const res = spawnSync(ffmpeg, ffArgs, { stdio: 'inherit' });
    if (res.status !== 0) {
      process.exit(res.status || 1);
    }
  } else {
    console.log('[dry-run] 已跳过 FFmpeg 音频混音。');
  }

  const coverAsset = findAssetCover(assetsDir);
  let coverFileName = null;
  if (coverAsset) {
    coverFileName = `cover${coverAsset.ext}`;
    fs.copyFileSync(coverAsset.path, path.join(distDir, coverFileName));
  }

  if (fs.existsSync(episodeJsonPath)) {
    const ep = readJson(episodeJsonPath);
    ep.durationSec = timelineRes.totalDurationSec;
    ep.chapterCount = timelineRes.chaptersCount;
    ep.files = {
      ...(ep.files || {}),
      audio: fs.existsSync(outAudioPath) ? 'audio.mp3' : ep.files?.audio || 'audio.mp3',
      transcript: 'transcript.json',
      ...(coverFileName ? { cover: coverFileName } : {}),
    };
    if (ep.status === 'draft') ep.status = 'published';
    writeJson(episodeJsonPath, ep);
  }

  console.log(`单集打包完成，下一步：node SourceCode/pipeline/sync-site.mjs`);
}

main();
