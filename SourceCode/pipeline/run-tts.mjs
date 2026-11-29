import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BEING_TTS_DIR, episodeDir, resolvePodcastTtsConfig, resolveTtsPython } from './lib/paths.mjs';

function parseArgs(argv) {
  const out = {
    slug: '',
    scenes: [],
    seed: '',
    home: '',
    ref: '',
    refTextFile: '',
    targetRate: null,
    whisperModel: 'large-v3-turbo',
    skipAlign: false,
    skipVerify: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--slug') out.slug = argv[++i] || '';
    else if (arg === '--seed') out.seed = argv[++i] || '';
    else if (arg === '--home') out.home = argv[++i] || '';
    else if (arg === '--ref') out.ref = argv[++i] || '';
    else if (arg === '--ref-text-file') out.refTextFile = argv[++i] || '';
    else if (arg === '--target-rate') out.targetRate = Number(argv[++i]);
    else if (arg === '--whisper-model') out.whisperModel = argv[++i] || 'large-v3-turbo';
    else if (arg === '--skip-align') out.skipAlign = true;
    else if (arg === '--skip-verify') out.skipVerify = true;
    else if (arg === '--scenes') {
      while (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        out.scenes.push(argv[++i]);
      }
    }
  }
  return out;
}

function runStep(python, scriptName, args, label) {
  const scriptPath = `${BEING_TTS_DIR}/${scriptName}`;
  console.log(`\n=== [${label}] ${python} ${scriptPath} ${args.join(' ')} ===`);
  const res = spawnSync(python, [scriptPath, ...args], { stdio: 'inherit' });
  if (res.status !== 0) {
    process.exit(res.status || 1);
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.slug) {
    console.error('用法：node SourceCode/pipeline/run-tts.mjs --slug <slug> [--scenes 1 2] [--seed 20240822]');
    process.exit(2);
  }

  const epRoot = episodeDir(args.slug);
  const scriptPath = path.join(epRoot, 'script.md');
  const ttsDir = path.join(epRoot, 'tts');
  if (!fs.existsSync(scriptPath)) {
    console.error(`找不到口播稿：${scriptPath}`);
    process.exit(1);
  }
  fs.mkdirSync(ttsDir, { recursive: true });

  const { python, home } = resolveTtsPython(args.home);
  const ttsConfig = resolvePodcastTtsConfig();
  const refAudio = args.ref ? path.resolve(args.ref) : ttsConfig.refAudioPath;
  const refTextFile = args.refTextFile ? path.resolve(args.refTextFile) : ttsConfig.refTextFilePath;
  const targetRate =
    args.targetRate !== null && Number.isFinite(args.targetRate)
      ? args.targetRate
      : ttsConfig.targetRate;

  const cloneArgs = ['--script', scriptPath, '--out-dir', ttsDir, '--home', home];
  if (refAudio) cloneArgs.push('--ref', refAudio);
  if (refTextFile) cloneArgs.push('--ref-text-file', refTextFile);
  if (targetRate !== null) cloneArgs.push('--target-rate', String(targetRate));
  if (args.seed) cloneArgs.push('--seed', args.seed);
  if (args.scenes.length > 0) cloneArgs.push('--scenes', ...args.scenes);
  runStep(python, 'clone.py', cloneArgs, '1/3 逐句声音克隆');

  if (!args.skipAlign) {
    const alignArgs = ['--audio-dir', ttsDir, '--model', args.whisperModel];
    if (args.scenes.length > 0) alignArgs.push('--scenes', ...args.scenes);
    runStep(python, 'align.py', alignArgs, '2/3 词级时间轴对齐');
  }

  if (!args.skipVerify) {
    const verifyArgs = ['--script', scriptPath, '--audio-dir', ttsDir];
    runStep(python, 'verify.py', verifyArgs, '3/3 语音覆盖率校验');
  }

  console.log(`\nTTS 合成完成，下一步：node SourceCode/pipeline/mix-episode.mjs --slug ${args.slug}`);
}

main();
