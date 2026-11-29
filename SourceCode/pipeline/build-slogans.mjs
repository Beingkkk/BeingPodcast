import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BEING_TTS_DIR, CONFIG_DIR, readJson, resolvePodcastTtsConfig, resolveTtsPython, writeJson } from './lib/paths.mjs';
import { readWavDurationSec } from './lib/wav-utils.mjs';

function parseArgs(argv) {
  const out = {
    seed: '',
    home: '',
    ref: '',
    refTextFile: '',
    targetRate: null,
    force: false,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--seed') out.seed = argv[++i] || '';
    else if (arg === '--home') out.home = argv[++i] || '';
    else if (arg === '--ref') out.ref = argv[++i] || '';
    else if (arg === '--ref-text-file') out.refTextFile = argv[++i] || '';
    else if (arg === '--target-rate') out.targetRate = Number(argv[++i]);
    else if (arg === '--force') out.force = true;
    else if (arg === '--dry-run') out.dryRun = true;
  }
  return out;
}

/**
 * Build a being-tts compatible 2-scene script for site-wide intro and outro slogans.
 */
export function buildSloganScriptMarkdown(introText, outroText) {
  const intro = String(introText || '').trim();
  const outro = String(outroText || '').trim();
  return [
    '## S01 片头',
    '',
    intro,
    '',
    '---',
    '',
    '## S02 片尾',
    '',
    outro,
    '',
  ].join('\n');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const sitePath = path.join(CONFIG_DIR, 'site.json');
  const site = readJson(sitePath);
  const slogans = site.slogans || {};

  if (!slogans.introText || !slogans.outroText) {
    console.error(`site.json 缺少 slogans.introText 或 slogans.outroText：${sitePath}`);
    process.exit(1);
  }

  const introPath = path.resolve(CONFIG_DIR, slogans.introAudio || 'audio/intro.wav');
  const outroPath = path.resolve(CONFIG_DIR, slogans.outroAudio || 'audio/outro.wav');
  const metaOutPath = path.join(CONFIG_DIR, 'audio', 'slogans.meta.json');

  if (!args.force && fs.existsSync(introPath) && fs.existsSync(outroPath)) {
    const introDur = readWavDurationSec(introPath);
    const outroDur = readWavDurationSec(outroPath);
    console.log(
      `Slogan 母版已存在（加 --force 可重新合成）：片头 ${introDur.toFixed(3)}s (${introPath})，片尾 ${outroDur.toFixed(3)}s (${outroPath})`
    );
    return;
  }

  const scriptContent = buildSloganScriptMarkdown(slogans.introText, slogans.outroText);
  const { python, home } = resolveTtsPython(args.home);
  const ttsConfig = resolvePodcastTtsConfig();
  const refAudio = args.ref ? path.resolve(args.ref) : ttsConfig.refAudioPath;
  const refTextFile = args.refTextFile ? path.resolve(args.refTextFile) : ttsConfig.refTextFilePath;
  const targetRate =
    args.targetRate !== null && Number.isFinite(args.targetRate)
      ? args.targetRate
      : ttsConfig.targetRate;
  const cloneScript = `${BEING_TTS_DIR}/clone.py`;

  if (args.dryRun) {
    const previewArgs = [
      cloneScript,
      '--script',
      '<temp>/slogans.md',
      '--out-dir',
      '<temp>/out',
      '--home',
      home,
    ];
    if (refAudio) previewArgs.push('--ref', refAudio);
    if (refTextFile) previewArgs.push('--ref-text-file', refTextFile);
    if (targetRate !== null) previewArgs.push('--target-rate', String(targetRate));
    if (args.seed) previewArgs.push('--seed', args.seed);
    console.log('=== 计划合成的 Slogan 脚本 ===');
    console.log(scriptContent.trimEnd());
    console.log('=== 目标输出路径 ===');
    console.log(`片头：${introPath}`);
    console.log(`片尾：${outroPath}`);
    console.log(`元信息：${metaOutPath}`);
    console.log('=== 计划执行命令 ===');
    console.log(`${python} ${previewArgs.join(' ')}`);
    return;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-slogans-'));
  try {
    const tmpScript = path.join(tmpDir, 'slogans.md');
    const tmpOut = path.join(tmpDir, 'out');
    fs.mkdirSync(tmpOut, { recursive: true });
    fs.writeFileSync(tmpScript, scriptContent, 'utf8');

    const cloneArgs = [cloneScript, '--script', tmpScript, '--out-dir', tmpOut, '--home', home];
    if (refAudio) cloneArgs.push('--ref', refAudio);
    if (refTextFile) cloneArgs.push('--ref-text-file', refTextFile);
    if (targetRate !== null) cloneArgs.push('--target-rate', String(targetRate));
    if (args.seed) cloneArgs.push('--seed', args.seed);

    console.log(`正在合成全站 Slogan 母版：${python} ${cloneArgs.join(' ')}`);
    const res = spawnSync(python, cloneArgs, { stdio: 'inherit' });
    if (res.status !== 0) {
      process.exit(res.status || 1);
    }

    const s01Wav = path.join(tmpOut, 'S01.wav');
    const s02Wav = path.join(tmpOut, 'S02.wav');
    if (!fs.existsSync(s01Wav) || !fs.existsSync(s02Wav)) {
      console.error(`clone.py 未生成预期的 S01.wav / S02.wav：${tmpOut}`);
      process.exit(1);
    }

    fs.mkdirSync(path.dirname(introPath), { recursive: true });
    fs.mkdirSync(path.dirname(outroPath), { recursive: true });
    fs.copyFileSync(s01Wav, introPath);
    fs.copyFileSync(s02Wav, outroPath);

    const introDurationSec = readWavDurationSec(introPath);
    const outroDurationSec = readWavDurationSec(outroPath);
    writeJson(metaOutPath, {
      generatedAt: new Date().toISOString(),
      seed: args.seed || 'default',
      refAudio: refAudio ? path.relative(CONFIG_DIR, refAudio).replaceAll('\\', '/') : 'being-tts/default',
      targetRate: targetRate !== null ? targetRate : 'being-tts/default',
      introText: slogans.introText,
      outroText: slogans.outroText,
      introAudio: path.relative(CONFIG_DIR, introPath).replaceAll('\\', '/'),
      outroAudio: path.relative(CONFIG_DIR, outroPath).replaceAll('\\', '/'),
      introDurationSec,
      outroDurationSec,
    });

    console.log(
      `Slogan 母版已生成：片头 ${introDurationSec.toFixed(3)}s (${introPath})，片尾 ${outroDurationSec.toFixed(3)}s (${outroPath})`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main();
}
