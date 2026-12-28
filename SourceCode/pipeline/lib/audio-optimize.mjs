import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { resolveFfmpeg } from './paths.mjs';

function parseDurationSec(output) {
  const m = String(output || '').match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

/**
 * Transcode an audio asset for web delivery:
 * - Default `format: 'aac'` emits fast-start AAC-LC in an audio-only `.mp4` container
 *   (`-movflags +faststart`), cutting mobile streaming bandwidth ~40--50% vs 128k/192k MP3
 *   while staying in Cloudflare's default edge-cached extension list (enabling HIT + HTTP 206 Range).
 * - Optional `format: 'mp3'` emits CBR MP3 with Xing seeking header.
 * Keeps source master untouched, degrades cleanly to null on tiny mock fixtures,
 * and emits an explicit warning if ffmpeg is missing or fails on real audio files.
 */
export function optimizeAudioFile(
  srcPath,
  destPath,
  {
    format = 'aac',
    targetBitrateKbps = format === 'aac' ? 64 : 80,
    maxSourceBitrateKbps = format === 'aac' ? 72 : 92,
    ffmpegPath = resolveFfmpeg(),
    warn = console.warn,
  } = {}
) {
  if (!srcPath || !fs.existsSync(srcPath)) return null;
  const srcExt = path.extname(srcPath).toLowerCase();
  if (!['.mp3', '.m4a', '.mp4', '.wav'].includes(srcExt)) return null;

  const srcStat = fs.statSync(srcPath);
  if (!srcStat.isFile() || srcStat.size <= 4096) return null;

  const destExt = path.extname(destPath).toLowerCase();
  const wantAac = format === 'aac' || destExt === '.mp4' || destExt === '.m4a';

  try {
    const probe = spawnSync(ffmpegPath, ['-i', srcPath], { encoding: 'utf8' });
    if (probe.error) {
      warn(
        `警告：无法调用 ffmpeg（${ffmpegPath}），已跳过音频优化（${path.basename(srcPath)}，${Math.round(srcStat.size / 1024)} KB）：${probe.error.message}`
      );
      return null;
    }
    const durationSec = parseDurationSec(`${probe.stderr || ''}\n${probe.stdout || ''}`);
    if (!durationSec || durationSec <= 0) {
      warn(`警告：ffmpeg 无法解析音频时长，已跳过音频优化（${path.basename(srcPath)}）`);
      return null;
    }

    const actualKbps = (srcStat.size * 8) / durationSec / 1000;
    const sameFormatAlreadyLean =
      ((wantAac && srcExt === destExt) || (!wantAac && srcExt === '.mp3')) &&
      actualKbps <= maxSourceBitrateKbps;
    if (sameFormatAlreadyLean) return null;

    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    const parsedDest = path.parse(destPath);
    const tmpDestPath = path.join(
      parsedDest.dir,
      `.${parsedDest.name}.${process.pid}.${Date.now()}.tmp${parsedDest.ext}`
    );
    const ffArgs = wantAac
      ? [
          '-y',
          '-i',
          srcPath,
          '-vn',
          '-c:a',
          'aac',
          '-b:a',
          `${targetBitrateKbps}k`,
          '-ar',
          '44100',
          '-movflags',
          '+faststart',
          '-map_metadata',
          '-1',
          tmpDestPath,
        ]
      : [
          '-y',
          '-i',
          srcPath,
          '-vn',
          '-c:a',
          'libmp3lame',
          '-b:a',
          `${targetBitrateKbps}k`,
          '-ar',
          '44100',
          '-write_xing',
          '1',
          '-map_metadata',
          '-1',
          tmpDestPath,
        ];

    const transcode = spawnSync(ffmpegPath, ffArgs, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (transcode.status !== 0 || !fs.existsSync(tmpDestPath)) {
      fs.rmSync(tmpDestPath, { force: true });
      warn(
        `警告：ffmpeg 转码失败（${path.basename(srcPath)} -> ${path.basename(destPath)}）：${(transcode.stderr || '').split(/\r?\n/).slice(-3).join(' ')}`
      );
      return null;
    }

    const destBytes = fs.statSync(tmpDestPath).size;
    if (destBytes < 1024 || destBytes >= srcStat.size) {
      fs.rmSync(tmpDestPath, { force: true });
      return null;
    }

    fs.renameSync(tmpDestPath, destPath);

    return {
      fileName: path.basename(destPath),
      bytes: destBytes,
      bitrateKbps: targetBitrateKbps,
      format: wantAac ? 'aac' : 'mp3',
    };
  } catch (err) {
    warn(`警告：音频优化异常（${path.basename(srcPath)}）：${err?.message || err}`);
    return null;
  }
}
