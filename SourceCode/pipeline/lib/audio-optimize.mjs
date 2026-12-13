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
 * Transcode an MP3 asset to a leaner constant bitrate with Xing seeking header
 * when source bitrate exceeds threshold. Keeps source master untouched and
 * degrades cleanly to null for tiny mock files or missing ffmpeg.
 */
export function optimizeAudioFile(
  srcPath,
  destPath,
  { targetBitrateKbps = 80, maxSourceBitrateKbps = 92, ffmpegPath = resolveFfmpeg() } = {}
) {
  if (!srcPath || !fs.existsSync(srcPath)) return null;
  if (path.extname(srcPath).toLowerCase() !== '.mp3') return null;

  const srcStat = fs.statSync(srcPath);
  if (!srcStat.isFile() || srcStat.size <= 4096) return null;

  try {
    const probe = spawnSync(ffmpegPath, ['-i', srcPath], { encoding: 'utf8' });
    const durationSec = parseDurationSec(`${probe.stderr || ''}\n${probe.stdout || ''}`);
    if (!durationSec || durationSec <= 0) return null;

    const actualKbps = (srcStat.size * 8) / durationSec / 1000;
    if (actualKbps <= maxSourceBitrateKbps) return null;

    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    const transcode = spawnSync(
      ffmpegPath,
      [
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
        destPath,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );
    if (transcode.status !== 0 || !fs.existsSync(destPath)) {
      fs.rmSync(destPath, { force: true });
      return null;
    }

    const destBytes = fs.statSync(destPath).size;
    if (destBytes === 0 || destBytes >= srcStat.size) {
      fs.rmSync(destPath, { force: true });
      return null;
    }

    return {
      bytes: destBytes,
      bitrateKbps: targetBitrateKbps,
    };
  } catch {
    fs.rmSync(destPath, { force: true });
    return null;
  }
}
