import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PIPELINE_DIR = path.resolve(__dirname, '..');
export const SOURCE_DIR = path.resolve(__dirname, '..', '..');
export const ROOT = path.resolve(SOURCE_DIR, '..');
export const CONFIG_DIR = path.join(SOURCE_DIR, 'config');
export const EPISODES_DIR = path.join(SOURCE_DIR, 'episodes');
export const WEB_DIR = path.join(SOURCE_DIR, 'web');
export const WEB_PUBLIC_DIR = path.join(WEB_DIR, 'public');

const SKILLS_DIR = path.join(os.homedir(), '.agents', 'skills');

export const FEISHU_PULL = path.join(SKILLS_DIR, 'feishu-wiki', 'scripts', 'feishu-pull.mjs').replaceAll('\\', '/');
export const FEISHU_LIB = path.join(SKILLS_DIR, 'feishu-wiki', 'scripts', 'feishu-lib.mjs').replaceAll('\\', '/');
export const BEING_TTS_DIR = path.join(SKILLS_DIR, 'being-tts', 'scripts').replaceAll('\\', '/');
export const GEMINI_IMAGE = path.join(SKILLS_DIR, 'gemini-aigc', 'scripts', 'gemini-image.mjs').replaceAll('\\', '/');
export const GEMINI_MUSIC = path.join(SKILLS_DIR, 'gemini-aigc', 'scripts', 'gemini-music.mjs').replaceAll('\\', '/');
export const CLOUDFLARE_DEPLOY = path.join(SKILLS_DIR, 'cloudflare-deploy', 'deploy.mjs').replaceAll('\\', '/');

/**
 * Resolve ffmpeg binary using the same priority chain as gemini-aigc.
 */
export function resolveFfmpeg() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  const skillFfmpeg = path.join(SKILLS_DIR, 'gemini-aigc', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
  if (fs.existsSync(skillFfmpeg)) {
    return skillFfmpeg;
  }
  return 'ffmpeg';
}

/**
 * Resolve the Python interpreter containing Qwen3-TTS and faster-whisper dependencies.
 */
export function resolveTtsPython(cliHome) {
  const candidates = [];
  if (cliHome) candidates.push(cliHome);
  if (process.env.QWEN3_TTS_HOME) candidates.push(process.env.QWEN3_TTS_HOME);
  candidates.push('D:/');
  candidates.push('E:/Developer/my-video/SourceCode/tools/qwen3-tts');

  for (const home of candidates) {
    const venvPy = path.join(home, 'venv', 'Scripts', 'python.exe');
    if (fs.existsSync(venvPy)) {
      return { python: venvPy, home };
    }
  }
  return { python: 'python', home: cliHome || process.env.QWEN3_TTS_HOME || 'D:/' };
}

export function episodeDir(slug) {
  return path.join(EPISODES_DIR, slug);
}

export function findSourceTextFile(sourceDir) {
  if (!fs.existsSync(sourceDir)) return null;
  const file = fs.readdirSync(sourceDir, { withFileTypes: true }).find(
    (entry) => entry.isFile() && /\.(md|txt)$/.test(entry.name)
  );
  return file ? path.join(sourceDir, file.name) : null;
}

/**
 * Resolve BeingPodcast-specific TTS reference voice and rate settings from site.json.
 */
export function resolvePodcastTtsConfig(configDir = CONFIG_DIR) {
  const sitePath = path.join(configDir, 'site.json');
  if (!fs.existsSync(sitePath)) {
    return { refAudioPath: null, refTextFilePath: null, targetRate: null };
  }
  const site = readJson(sitePath);
  const tts = site.tts || {};

  const refAudioCandidate = tts.refAudio ? path.resolve(configDir, tts.refAudio) : null;
  const refTextCandidate = tts.refTextFile ? path.resolve(configDir, tts.refTextFile) : null;

  return {
    refAudioPath: refAudioCandidate && fs.existsSync(refAudioCandidate) ? refAudioCandidate : null,
    refTextFilePath: refTextCandidate && fs.existsSync(refTextCandidate) ? refTextCandidate : null,
    targetRate: typeof tts.targetRate === 'number' && Number.isFinite(tts.targetRate) ? tts.targetRate : null,
  };
}

/**
 * Resolve episode column id against configured columns.
 * Returns empty string when no columns are configured (single unified catalog).
 */
export function resolveEpisodeColumn(requestedColumn, columns = [], warn = console.warn) {
  const requested = String(requestedColumn || '').trim();
  if (!Array.isArray(columns) || columns.length === 0) {
    if (requested) {
      warn(`当前未启用多专栏，已忽略 --column "${requested}"。`);
    }
    return '';
  }

  const columnIds = new Set(columns.map((c) => c.id));
  const selected = requested || columns[0].id;
  if (!columnIds.has(selected)) {
    throw new Error(`未知专栏 "${selected}"，可选：${Array.from(columnIds).join(', ')}`);
  }
  return selected;
}

export function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}
