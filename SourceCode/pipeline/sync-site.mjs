import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { optimizeAudioFile } from './lib/audio-optimize.mjs';
import { optimizeCoverImage } from './lib/cover-optimize.mjs';
import {
  buildWebFonts,
  collectCoreSiteCharacters,
  collectSiteCharacterProfile,
} from './lib/font-optimize.mjs';
import { generateEpisodeOgImage } from './lib/og-image.mjs';
import { CONFIG_DIR, EPISODES_DIR, WEB_DIR, WEB_PUBLIC_DIR, readJson, writeJson } from './lib/paths.mjs';

export const SYNC_CACHE_VERSION = 1;
const DEFAULT_SYNC_CACHE_PATH = path.join(WEB_DIR, '.cache', 'sync-media-cache.json');

function parseArgs(argv) {
  const out = {
    mediaBaseUrl: process.env.VITE_MEDIA_BASE_URL || '',
    skipCopy: false,
    force: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--media-base-url') out.mediaBaseUrl = argv[++i] || '';
    else if (arg === '--skip-copy') out.skipCopy = true;
    else if (arg === '--force') out.force = true;
  }
  return out;
}

function escapeXml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function formatDurationClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
    : `${m}:${String(r).padStart(2, '0')}`;
}

function shortFileHash(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return '';
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 8);
}

function fileStatFingerprint(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return '';
  const stat = fs.statSync(filePath);
  if (!stat.isFile()) return '';
  return `${stat.size}:${Math.trunc(stat.mtimeMs)}`;
}

function appendVersion(url, version) {
  if (!url || !version) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}v=${version}`;
}

export function extractSignatureLyricLine(rawLyrics, fallback = '') {
  if (!rawLyrics) return String(fallback || '').trim();
  const lines = String(rawLyrics)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim());
  let inChorus = false;
  for (const line of lines) {
    if (!line) continue;
    if (/^\[[^\]]+\]$/.test(line)) {
      inChorus = /^\[(?:final\s+)?chorus\]$/i.test(line);
      continue;
    }
    if (inChorus) return line;
  }
  const firstPlain = lines.find((line) => Boolean(line) && !/^\[[^\]]+\]$/.test(line));
  return firstPlain || String(fallback || '').trim();
}

export function extractTempoLabel(styleTags) {
  const raw = String(styleTags || '').trim();
  if (!raw) return '';
  const bpm = raw.match(/(\d{2,3})\s*BPM/i);
  if (bpm) return `${bpm[1]} BPM`;
  if (/rubato/i.test(raw)) return 'RUBATO';
  return '';
}

export function loadSyncCache(cachePath = DEFAULT_SYNC_CACHE_PATH) {
  if (!cachePath || !fs.existsSync(cachePath)) {
    return { version: SYNC_CACHE_VERSION, episodes: {} };
  }
  try {
    const parsed = readJson(cachePath);
    if (parsed?.version !== SYNC_CACHE_VERSION || !parsed.episodes || typeof parsed.episodes !== 'object') {
      return { version: SYNC_CACHE_VERSION, episodes: {} };
    }
    return parsed;
  } catch {
    return { version: SYNC_CACHE_VERSION, episodes: {} };
  }
}

export function saveSyncCache(cacheData, cachePath = DEFAULT_SYNC_CACHE_PATH) {
  if (!cachePath) return;
  writeJson(cachePath, {
    version: SYNC_CACHE_VERSION,
    updatedAt: new Date().toISOString(),
    episodes: cacheData?.episodes || {},
  });
}

export function computeEpisodeMediaVersions(
  ep,
  mediaDir,
  { coverFile, coverSmFile, coverHdFile, ogImageFile, audioFile, themeSongFile, lyricsFile } = {}
) {
  const resolvedAudio =
    audioFile ||
    (fs.existsSync(path.join(mediaDir, 'audio.mp4'))
      ? 'audio.mp4'
      : ep.files?.audio || 'audio.mp3');
  const transcriptName = ep.files?.transcript || 'transcript.json';
  const resolvedCover =
    coverFile ||
    (fs.existsSync(path.join(mediaDir, 'cover.webp'))
      ? 'cover.webp'
      : ep.files?.cover || 'cover.svg');
  const resolvedCoverSm =
    coverSmFile ||
    (fs.existsSync(path.join(mediaDir, 'cover-sm.webp')) ? 'cover-sm.webp' : '');
  const resolvedCoverHd =
    coverHdFile ||
    (fs.existsSync(path.join(mediaDir, 'cover-hd.webp')) ? 'cover-hd.webp' : '');
  const resolvedOg =
    ogImageFile ||
    (fs.existsSync(path.join(mediaDir, 'og.jpg')) ? 'og.jpg' : '');
  const resolvedThemeSong =
    themeSongFile ||
    (ep.files?.themeSong && fs.existsSync(path.join(mediaDir, 'theme-song.mp4'))
      ? 'theme-song.mp4'
      : ep.files?.themeSong || '');
  const resolvedLyrics =
    lyricsFile ||
    (fs.existsSync(path.join(mediaDir, 'lyrics.json')) ? 'lyrics.json' : '');

  return {
    cover: resolvedCover ? shortFileHash(path.join(mediaDir, resolvedCover)) : '',
    coverSm: resolvedCoverSm ? shortFileHash(path.join(mediaDir, resolvedCoverSm)) : '',
    coverHd: resolvedCoverHd ? shortFileHash(path.join(mediaDir, resolvedCoverHd)) : '',
    og: resolvedOg ? shortFileHash(path.join(mediaDir, resolvedOg)) : '',
    audio: fs.existsSync(path.join(mediaDir, resolvedAudio))
      ? shortFileHash(path.join(mediaDir, resolvedAudio))
      : '',
    transcript: fs.existsSync(path.join(mediaDir, transcriptName))
      ? shortFileHash(path.join(mediaDir, transcriptName))
      : '',
    themeSong:
      resolvedThemeSong && fs.existsSync(path.join(mediaDir, resolvedThemeSong))
        ? shortFileHash(path.join(mediaDir, resolvedThemeSong))
        : '',
    lyrics:
      resolvedLyrics && fs.existsSync(path.join(mediaDir, resolvedLyrics))
        ? shortFileHash(path.join(mediaDir, resolvedLyrics))
        : '',
  };
}

function isValidCoverPalette(palette) {
  return (
    palette &&
    Array.isArray(palette.primary) &&
    palette.primary.length === 3 &&
    palette.primary.every((n) => Number.isFinite(n)) &&
    Array.isArray(palette.secondary) &&
    palette.secondary.length === 3 &&
    palette.secondary.every((n) => Number.isFinite(n))
  );
}

/**
 * Copy & optimize only web-facing episode files (audio, transcript, cover, optional themeSong)
 * to public/media/, skipping large local exports such as recorded .mp4 videos.
 * - Supports per-asset incremental reuse when `cacheEntry` is provided (skipping unchanged FFmpeg
 *   and WebP re-encoding while removing stale orphan files cleanly).
 * - Raster covers are transcoded to <=512px mobile WebP, <=768px desktop WebP, and <=1024px HD WebP.
 * - Audio files are transcoded to fast-start AAC-LC audio-only `.mp4` (64k narration / 96k theme song)
 *   so Cloudflare Pages edge-caches them with HTTP 206 Range support (`.m4a` is not cached by default).
 */
export function prepareEpisodeWebFiles(
  ep,
  srcDir,
  destDir,
  { cacheEntry = null, force = false, preserveExtraFiles = [] } = {}
) {
  const canUseIncremental = Boolean(cacheEntry && !force && fs.existsSync(destDir));
  if (!canUseIncremental) {
    fs.rmSync(destDir, { recursive: true, force: true });
  }
  fs.mkdirSync(destDir, { recursive: true });

  const audioName = ep.files?.audio || 'audio.mp3';
  const transcriptName = ep.files?.transcript || 'transcript.json';
  const coverName = ep.files?.cover || 'cover.svg';
  const themeSongName = ep.files?.themeSong;
  const fileNames = [
    audioName,
    transcriptName,
    coverName,
    themeSongName,
  ].filter(Boolean);

  const copied = [];
  const keepFiles = new Set(preserveExtraFiles.filter(Boolean));
  let coverFile = null;
  let coverSmFile = null;
  let coverHdFile = null;
  let coverPalette = null;
  let audioFile = null;
  let audioBytes = null;
  let themeSongFile = null;
  let themeSongBytes = null;
  let reusedAssets = 0;
  let rebuiltAssets = 0;

  const nextCacheEntry = {
    version: SYNC_CACHE_VERSION,
    coverSrc: '',
    coverFp: '',
    coverFile: null,
    coverSmFile: null,
    coverHdFile: null,
    coverPalette: null,
    audioSrc: '',
    audioFp: '',
    audioFile: null,
    audioBytes: null,
    themeSongSrc: '',
    themeSongFp: '',
    themeSongFile: null,
    themeSongBytes: null,
    transcriptSrc: '',
    transcriptFp: '',
  };

  for (const name of new Set(fileNames)) {
    const from = path.join(srcDir, name);
    if (!fs.existsSync(from) || !fs.statSync(from).isFile()) continue;
    const fp = fileStatFingerprint(from);

    if (name === coverName) {
      nextCacheEntry.coverSrc = name;
      nextCacheEntry.coverFp = fp;
      const coverCacheHit =
        canUseIncremental &&
        cacheEntry.version === SYNC_CACHE_VERSION &&
        cacheEntry.coverSrc === name &&
        cacheEntry.coverFp === fp &&
        Boolean(cacheEntry.coverFile) &&
        fs.existsSync(path.join(destDir, cacheEntry.coverFile)) &&
        (!cacheEntry.coverSmFile || fs.existsSync(path.join(destDir, cacheEntry.coverSmFile))) &&
        (!cacheEntry.coverHdFile || fs.existsSync(path.join(destDir, cacheEntry.coverHdFile))) &&
        (cacheEntry.coverFile.endsWith('.webp') ? isValidCoverPalette(cacheEntry.coverPalette) : true);

      if (coverCacheHit) {
        coverFile = cacheEntry.coverFile;
        coverSmFile = cacheEntry.coverSmFile || null;
        coverHdFile = cacheEntry.coverHdFile || null;
        coverPalette = cacheEntry.coverPalette || null;
        copied.push(coverFile);
        keepFiles.add(coverFile);
        if (coverSmFile) {
          copied.push(coverSmFile);
          keepFiles.add(coverSmFile);
        }
        if (coverHdFile) {
          copied.push(coverHdFile);
          keepFiles.add(coverHdFile);
        }
        nextCacheEntry.coverFile = coverFile;
        nextCacheEntry.coverSmFile = coverSmFile;
        nextCacheEntry.coverHdFile = coverHdFile;
        nextCacheEntry.coverPalette = coverPalette;
        reusedAssets += 1;
        continue;
      }

      const optimized = optimizeCoverImage(from, destDir);
      rebuiltAssets += 1;
      if (optimized) {
        copied.push(optimized.coverFile);
        keepFiles.add(optimized.coverFile);
        coverFile = optimized.coverFile;
        if (optimized.coverSmFile) {
          copied.push(optimized.coverSmFile);
          keepFiles.add(optimized.coverSmFile);
          coverSmFile = optimized.coverSmFile;
        }
        if (optimized.coverHdFile) {
          copied.push(optimized.coverHdFile);
          keepFiles.add(optimized.coverHdFile);
          coverHdFile = optimized.coverHdFile;
        }
        coverPalette = optimized.coverPalette;
        nextCacheEntry.coverFile = coverFile;
        nextCacheEntry.coverSmFile = coverSmFile;
        nextCacheEntry.coverHdFile = coverHdFile;
        nextCacheEntry.coverPalette = coverPalette;
        continue;
      }

      const destPath = path.join(destDir, name);
      fs.copyFileSync(from, destPath);
      copied.push(name);
      keepFiles.add(name);
      coverFile = name;
      // 非栅格封面（如 SVG）可缓存；栅格优化降级失败时不缓存，确保环境就绪后自动重压
      const isRaster = /\.(png|jpe?g|webp)$/i.test(name);
      if (isRaster) {
        nextCacheEntry.coverFp = '';
      } else {
        nextCacheEntry.coverFile = coverFile;
      }
      continue;
    }

    if (name === audioName) {
      nextCacheEntry.audioSrc = name;
      nextCacheEntry.audioFp = fp;
      const cachedAudioPath = cacheEntry?.audioFile ? path.join(destDir, cacheEntry.audioFile) : '';
      const cachedAudioSize =
        cachedAudioPath && fs.existsSync(cachedAudioPath) ? fs.statSync(cachedAudioPath).size : 0;
      const audioCacheHit =
        canUseIncremental &&
        cacheEntry.version === SYNC_CACHE_VERSION &&
        cacheEntry.audioSrc === name &&
        cacheEntry.audioFp === fp &&
        Boolean(cacheEntry.audioFile) &&
        cachedAudioSize > 0 &&
        (!cacheEntry.audioBytes || cachedAudioSize === cacheEntry.audioBytes) &&
        (!cacheEntry.audioFile.endsWith('.mp4') || cachedAudioSize >= 8192);

      if (audioCacheHit) {
        audioFile = cacheEntry.audioFile;
        audioBytes = fs.statSync(path.join(destDir, audioFile)).size;
        copied.push(audioFile);
        keepFiles.add(audioFile);
        nextCacheEntry.audioFile = audioFile;
        nextCacheEntry.audioBytes = audioBytes;
        reusedAssets += 1;
        continue;
      }

      const aacName = `${path.parse(name).name}.mp4`;
      const optimizedAudio = optimizeAudioFile(from, path.join(destDir, aacName), {
        format: 'aac',
        targetBitrateKbps: 64,
        maxSourceBitrateKbps: 72,
      });
      rebuiltAssets += 1;
      if (optimizedAudio) {
        copied.push(optimizedAudio.fileName);
        keepFiles.add(optimizedAudio.fileName);
        audioFile = optimizedAudio.fileName;
        audioBytes = optimizedAudio.bytes;
        nextCacheEntry.audioFile = audioFile;
        nextCacheEntry.audioBytes = audioBytes;
        continue;
      }

      const destPath = path.join(destDir, name);
      fs.copyFileSync(from, destPath);
      copied.push(name);
      keepFiles.add(name);
      audioFile = name;
      audioBytes = fs.statSync(destPath).size;
      // 若真实音频（> 4 KB）因缺 ffmpeg 回退复制原 MP3，不写入缓存指纹，确保恢复 ffmpeg 后自动转码
      if (audioBytes > 4096 && /\.mp3$/i.test(name)) {
        nextCacheEntry.audioFp = '';
      } else {
        nextCacheEntry.audioFile = audioFile;
        nextCacheEntry.audioBytes = audioBytes;
      }
      continue;
    }

    if (themeSongName && name === themeSongName) {
      nextCacheEntry.themeSongSrc = name;
      nextCacheEntry.themeSongFp = fp;
      const cachedSongPath = cacheEntry?.themeSongFile
        ? path.join(destDir, cacheEntry.themeSongFile)
        : '';
      const cachedSongSize =
        cachedSongPath && fs.existsSync(cachedSongPath) ? fs.statSync(cachedSongPath).size : 0;
      const songCacheHit =
        canUseIncremental &&
        cacheEntry.version === SYNC_CACHE_VERSION &&
        cacheEntry.themeSongSrc === name &&
        cacheEntry.themeSongFp === fp &&
        Boolean(cacheEntry.themeSongFile) &&
        cachedSongSize > 0 &&
        (!cacheEntry.themeSongBytes || cachedSongSize === cacheEntry.themeSongBytes) &&
        (!cacheEntry.themeSongFile.endsWith('.mp4') || cachedSongSize >= 8192);

      if (songCacheHit) {
        themeSongFile = cacheEntry.themeSongFile;
        themeSongBytes = fs.statSync(path.join(destDir, themeSongFile)).size;
        copied.push(themeSongFile);
        keepFiles.add(themeSongFile);
        nextCacheEntry.themeSongFile = themeSongFile;
        nextCacheEntry.themeSongBytes = themeSongBytes;
        reusedAssets += 1;
        continue;
      }

      const aacSongName = `${path.parse(name).name}.mp4`;
      const optimizedSong = optimizeAudioFile(from, path.join(destDir, aacSongName), {
        format: 'aac',
        targetBitrateKbps: 96,
        maxSourceBitrateKbps: 108,
      });
      rebuiltAssets += 1;
      if (optimizedSong) {
        copied.push(optimizedSong.fileName);
        keepFiles.add(optimizedSong.fileName);
        themeSongFile = optimizedSong.fileName;
        themeSongBytes = optimizedSong.bytes;
        nextCacheEntry.themeSongFile = themeSongFile;
        nextCacheEntry.themeSongBytes = themeSongBytes;
        continue;
      }

      const destPath = path.join(destDir, name);
      fs.copyFileSync(from, destPath);
      copied.push(name);
      keepFiles.add(name);
      themeSongFile = name;
      themeSongBytes = fs.statSync(destPath).size;
      if (themeSongBytes > 4096 && /\.mp3$/i.test(name)) {
        nextCacheEntry.themeSongFp = '';
      } else {
        nextCacheEntry.themeSongFile = themeSongFile;
        nextCacheEntry.themeSongBytes = themeSongBytes;
      }
      continue;
    }

    const destPath = path.join(destDir, name);
    if (name === transcriptName) {
      nextCacheEntry.transcriptSrc = name;
      nextCacheEntry.transcriptFp = fp;
      const trCacheHit =
        canUseIncremental &&
        cacheEntry.version === SYNC_CACHE_VERSION &&
        cacheEntry.transcriptSrc === name &&
        cacheEntry.transcriptFp === fp &&
        fs.existsSync(destPath);

      if (trCacheHit) {
        copied.push(name);
        keepFiles.add(name);
        reusedAssets += 1;
        continue;
      }

      try {
        const parsed = JSON.parse(fs.readFileSync(from, 'utf8'));
        fs.writeFileSync(destPath, JSON.stringify(parsed), 'utf8');
      } catch {
        fs.copyFileSync(from, destPath);
      }
      copied.push(name);
      keepFiles.add(name);
      rebuiltAssets += 1;
      continue;
    }

    fs.copyFileSync(from, destPath);
    copied.push(name);
    keepFiles.add(name);
    rebuiltAssets += 1;
  }

  if (canUseIncremental) {
    for (const existingName of fs.readdirSync(destDir)) {
      if (!keepFiles.has(existingName)) {
        fs.rmSync(path.join(destDir, existingName), { recursive: true, force: true });
      }
    }
  }

  const mediaVersions = computeEpisodeMediaVersions(ep, destDir, {
    coverFile,
    coverSmFile,
    coverHdFile,
    audioFile,
    themeSongFile,
  });

  return {
    copied,
    coverFile,
    coverSmFile,
    coverHdFile,
    coverPalette,
    audioFile,
    audioBytes,
    themeSongFile,
    themeSongBytes,
    mediaVersions,
    cacheEntry: nextCacheEntry,
    cacheStats: {
      reusedAssets,
      rebuiltAssets,
      fullyReused: canUseIncremental && rebuiltAssets === 0 && reusedAssets > 0,
    },
  };
}

export function copyEpisodeWebFiles(ep, srcDir, destDir) {
  return prepareEpisodeWebFiles(ep, srcDir, destDir).copied;
}

export function buildRssXml({ site, episodes }) {
  const baseUrl = site.siteUrl.replace(/\/$/, '');
  const items = episodes
    .map((ep) => {
      const link = `${baseUrl}/episode/${ep.slug}`;
      const audioAbs = ep.audioUrl.startsWith('http') ? ep.audioUrl : `${baseUrl}${ep.audioUrl}`;
      const mime = /\.(mp4|m4a)(\?|$)/i.test(ep.audioUrl)
        ? 'audio/mp4'
        : /\.wav(\?|$)/i.test(ep.audioUrl)
          ? 'audio/wav'
          : 'audio/mpeg';
      const rawDate = ep.createdAt || (ep.publishedAt ? `${ep.publishedAt}T08:00:00+08:00` : '');
      const parsedDate = rawDate ? new Date(rawDate) : new Date(0);
      const pubDate = Number.isNaN(parsedDate.getTime()) ? new Date(0).toUTCString() : parsedDate.toUTCString();
      return `    <item>
      <title>${escapeXml(ep.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(ep.summary)}</description>
      <enclosure url="${escapeXml(audioAbs)}" length="${ep.audioBytes || 0}" type="${mime}" />
      <itunes:duration>${formatDurationClock(ep.durationSec)}</itunes:duration>
      <itunes:episode>${ep.episodeNumber}</itunes:episode>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title>${escapeXml(site.title)}</title>
    <link>${escapeXml(baseUrl)}</link>
    <language>${escapeXml(site.language || 'zh-CN')}</language>
    <description>${escapeXml(site.description)}</description>
    <itunes:author>${escapeXml(site.author)}</itunes:author>
    <itunes:explicit>false</itunes:explicit>
${items}
  </channel>
</rss>
`;
}

function normalizeCoverSignatureCorner(value) {
  return value === 'bottom-left' || value === 'bottom-right' ? value : undefined;
}

function readLyricTimeline(filePath, audioPath, durationSec, warn) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const { audioSha256, lyrics, lyricTimings } = readJson(filePath);
    const lyricLineCount = typeof lyrics === 'string'
      ? lyrics.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !/^\[[^\]]+\]$/.test(line)).length
      : 0;
    let previousEnd = 0;
    const valid = lyricLineCount > 0 && Array.isArray(lyricTimings) &&
      lyricLineCount === lyricTimings.length && lyricTimings.every((range) => {
        if (!Array.isArray(range) || range.length !== 2) return false;
        const [start, end] = range;
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < previousEnd ||
            end <= start || (durationSec > 0 && end > durationSec)) return false;
        previousEnd = end;
        return true;
      });
    if (!valid) throw new Error('行数或起止时间无效');

    const actualHash = createHash('sha256').update(fs.readFileSync(audioPath)).digest('hex');
    if (actualHash !== audioSha256) throw new Error('录音文件与时间轴的 SHA-256 不匹配');
    return { lyrics, lyricTimings };
  } catch (error) {
    warn(`使用静态歌词（${filePath}）：${error.message}`);
    return null;
  }
}

export function resolveEpisodeThemeSong(ep, { distDir, lyricTimelinePath, warn = console.warn } = {}) {
  const masterThemeSongFile = ep.files?.themeSong;
  const themeSongPath = masterThemeSongFile ? path.join(distDir, masterThemeSongFile) : null;
  const hasAudioFile = Boolean(themeSongPath && fs.existsSync(themeSongPath));
  const hasMetadataOnly =
    !hasAudioFile &&
    Boolean(
      ep.themeSong &&
        (String(ep.themeSong.title || '').trim() || String(ep.themeSong.lyrics || '').trim())
    );

  if (!hasAudioFile && !hasMetadataOnly) {
    return null;
  }

  const durationSec = ep.themeSong?.durationSec || 0;
  const timeline = hasAudioFile
    ? readLyricTimeline(lyricTimelinePath, themeSongPath, durationSec, warn)
    : null;
  const lyrics = timeline?.lyrics ?? ep.themeSong?.lyrics ?? '';
  const lyricTimings = timeline?.lyricTimings;
  const styleTags = ep.themeSong?.styleTags || '';
  const sunoUrl = ep.themeSong?.sunoUrl || '';
  const hasLyrics = Boolean(String(lyrics).trim());
  const hasTimedLyrics = Boolean(hasAudioFile && lyricTimings?.length);
  const signatureLine = extractSignatureLyricLine(lyrics);
  const tempoLabel = extractTempoLabel(styleTags);

  return {
    hasAudioFile,
    themeSongPath,
    masterThemeSongFile,
    title: ep.themeSong?.title || ep.title,
    durationSec,
    lyrics,
    lyricTimings,
    styleTags,
    sunoUrl,
    hasLyrics,
    hasTimedLyrics,
    signatureLine,
    tempoLabel,
  };
}

/**
 * Write compact on-demand `/media/<slug>/lyrics.json` when an episode has theme song lyrics,
 * avoiding unnecessary disk churn when content is unchanged.
 */
export function writeEpisodeLyricsFile(
  ep,
  { distDir, destDir, lyricTimelinePath, resolvedThemeSong, warn = console.warn } = {}
) {
  const resolved =
    resolvedThemeSong !== undefined
      ? resolvedThemeSong
      : resolveEpisodeThemeSong(ep, { distDir, lyricTimelinePath, warn });
  const lyricsPath = path.join(destDir, 'lyrics.json');

  if (!resolved || !resolved.hasLyrics) {
    if (fs.existsSync(lyricsPath)) {
      fs.rmSync(lyricsPath, { force: true });
    }
    return { lyricsFile: null, lyricsPath: null, lyricsHash: '', resolved };
  }

  const payload = {
    slug: ep.slug,
    lyrics: resolved.lyrics,
    ...(resolved.lyricTimings ? { lyricTimings: resolved.lyricTimings } : {}),
    ...(resolved.styleTags ? { styleTags: resolved.styleTags } : {}),
    ...(resolved.sunoUrl ? { sunoUrl: resolved.sunoUrl } : {}),
  };
  const nextJson = JSON.stringify(payload);
  fs.mkdirSync(destDir, { recursive: true });
  const prevJson = fs.existsSync(lyricsPath) ? fs.readFileSync(lyricsPath, 'utf8') : null;
  if (prevJson !== nextJson) {
    fs.writeFileSync(lyricsPath, nextJson, 'utf8');
  }
  const lyricsHash = createHash('sha256').update(Buffer.from(nextJson, 'utf8')).digest('hex').slice(0, 8);
  return {
    lyricsFile: 'lyrics.json',
    lyricsPath,
    lyricsHash,
    resolved,
  };
}

function computeOgMetaFingerprint(ep, site, resolvedThemeSong, coverFp) {
  const payload = JSON.stringify({
    v: 2,
    episodeNumber: ep.episodeNumber || 1,
    title: ep.title || '',
    summary: ep.summary || '',
    createdAt: ep.createdAt || '',
    publishedAt: ep.publishedAt || '',
    signatureLine: resolvedThemeSong?.signatureLine || '',
    songTitle: resolvedThemeSong?.title || '',
    siteTitle: site?.title || '',
    enTitle: site?.enTitle || '',
    domain: site?.cfDomain || site?.siteUrl || '',
    coverFp: coverFp || '',
  });
  return createHash('sha256').update(payload, 'utf8').digest('hex').slice(0, 12);
}

/**
 * Incrementally generate a 1200x630 darkroom oil-painting OG share card (`og.jpg`)
 * under `public/media/<slug>/`, reusing cached output whenever cover & metadata are unchanged.
 */
export function writeEpisodeOgImageFile(
  ep,
  {
    site,
    distDir,
    destDir,
    coverPalette,
    resolvedThemeSong,
    cacheEntry = null,
    force = false,
  } = {}
) {
  const coverName = ep.files?.cover || 'cover.svg';
  const srcCoverPath = path.join(distDir, coverName);
  const coverFp =
    fs.existsSync(srcCoverPath) && fs.statSync(srcCoverPath).isFile()
      ? fileStatFingerprint(srcCoverPath)
      : '';
  const ogMetaFp = computeOgMetaFingerprint(ep, site, resolvedThemeSong, coverFp);
  const outPath = path.join(destDir, 'og.jpg');

  const cacheHit =
    !force &&
    Boolean(cacheEntry?.ogFile === 'og.jpg') &&
    cacheEntry.ogMetaFp === ogMetaFp &&
    fs.existsSync(outPath) &&
    fs.statSync(outPath).size > 4096;

  if (cacheHit) {
    return {
      ogFile: 'og.jpg',
      ogHash: shortFileHash(outPath),
      ogMetaFp,
      reused: true,
    };
  }

  const isRasterCover = /\.(png|jpe?g|webp)$/i.test(coverName) && fs.existsSync(srcCoverPath);
  const generated = generateEpisodeOgImage({
    episode: ep,
    site,
    coverPath: isRasterCover ? srcCoverPath : '',
    coverPalette,
    signatureLine: resolvedThemeSong?.signatureLine || '',
    songTitle: resolvedThemeSong?.title || '',
    outPath,
  });

  if (!generated) {
    return {
      ogFile: fs.existsSync(outPath) ? 'og.jpg' : null,
      ogHash: fs.existsSync(outPath) ? shortFileHash(outPath) : '',
      ogMetaFp: '',
      reused: false,
    };
  }

  return {
    ogFile: generated.fileName,
    ogHash: shortFileHash(outPath),
    ogMetaFp,
    reused: false,
  };
}

/**
 * Build a catalog episode entry from episode.json and dist/ files.
 * Returns null if required audio or transcript files are missing.
 * When `lyricsFileOverride` is provided, bulky full `lyrics` / `lyricTimings` / `styleTags`
 * are externalized to `/media/<slug>/lyrics.json?v=xxxxxxxx` to keep `catalog.json` compact.
 */
export function buildCatalogEpisode(ep, {
  distDir,
  mediaPrefix = '',
  lyricTimelinePath,
  coverFileOverride,
  coverSmFileOverride,
  coverHdFileOverride,
  ogImageFileOverride,
  coverPalette,
  audioFileOverride,
  audioBytesOverride,
  themeSongFileOverride,
  themeSongBytesOverride,
  lyricsFileOverride,
  resolvedThemeSong,
  mediaVersions,
  warn = console.warn,
}) {
  const masterAudioFile = ep.files?.audio || 'audio.mp3';
  const webAudioFile = audioFileOverride || masterAudioFile;
  const transcriptFile = ep.files?.transcript || 'transcript.json';
  const coverFile = coverFileOverride || ep.files?.cover || 'cover.svg';

  const audioPath = path.join(distDir, masterAudioFile);
  const transcriptPath = path.join(distDir, transcriptFile);
  const coverPath = path.join(distDir, coverFile);

  if (!fs.existsSync(audioPath) || !fs.existsSync(transcriptPath)) {
    warn(`跳过不完整单集 ${ep.slug}（缺少音频或字幕文件）`);
    return null;
  }

  if (!ep.isDemo && !String(ep.summary || '').trim()) {
    warn(`单集 ${ep.slug} 导语 summary 为空，建议补充 60--100 字精炼导语。`);
  }

  const audioBytes =
    typeof audioBytesOverride === 'number' && audioBytesOverride > 0
      ? audioBytesOverride
      : fs.statSync(audioPath).size;
  const relBase = `/media/${ep.slug}`;
  const hasCover = Boolean(coverFileOverride) || fs.existsSync(coverPath);
  const coverSignatureCorner = normalizeCoverSignatureCorner(ep.coverSignatureCorner);
  const entry = {
    slug: ep.slug,
    episodeNumber: ep.episodeNumber,
    title: ep.title,
    column: ep.column || '',
    summary: ep.summary || '',
    publishedAt: ep.publishedAt,
    ...(ep.createdAt ? { createdAt: ep.createdAt } : {}),
    durationSec: ep.durationSec,
    chapterCount: ep.chapterCount,
    feishuUrl: ep.feishuUrl || '',
    isDemo: Boolean(ep.isDemo),
    audioBytes,
    audioUrl: appendVersion(`${mediaPrefix}${relBase}/${webAudioFile}`, mediaVersions?.audio),
    coverUrl: hasCover
      ? appendVersion(`${mediaPrefix}${relBase}/${coverFile}`, mediaVersions?.cover)
      : '',
    ...(coverSmFileOverride && {
      coverSmUrl: appendVersion(
        `${mediaPrefix}${relBase}/${coverSmFileOverride}`,
        mediaVersions?.coverSm
      ),
    }),
    ...(coverHdFileOverride && {
      coverHdUrl: appendVersion(
        `${mediaPrefix}${relBase}/${coverHdFileOverride}`,
        mediaVersions?.coverHd
      ),
    }),
    ...(ogImageFileOverride && {
      ogImageUrl: appendVersion(
        `${mediaPrefix}${relBase}/${ogImageFileOverride}`,
        mediaVersions?.og
      ),
    }),
    ...(coverSignatureCorner && { coverSignatureCorner }),
    ...(isValidCoverPalette(coverPalette) && { coverPalette }),
    transcriptUrl: appendVersion(`${mediaPrefix}${relBase}/${transcriptFile}`, mediaVersions?.transcript),
  };

  const resolvedSong =
    resolvedThemeSong !== undefined
      ? resolvedThemeSong
      : resolveEpisodeThemeSong(ep, { distDir, lyricTimelinePath, warn });

  if (resolvedSong) {
    const webThemeSongFile = themeSongFileOverride || resolvedSong.masterThemeSongFile;
    const songBytes = resolvedSong.hasAudioFile
      ? typeof themeSongBytesOverride === 'number' && themeSongBytesOverride > 0
        ? themeSongBytesOverride
        : fs.statSync(resolvedSong.themeSongPath).size
      : 0;
    const songAudioUrl = resolvedSong.hasAudioFile
      ? appendVersion(`${mediaPrefix}${relBase}/${webThemeSongFile}`, mediaVersions?.themeSong)
      : '';

    if (lyricsFileOverride) {
      entry.themeSong = {
        title: resolvedSong.title,
        audioUrl: songAudioUrl,
        audioBytes: songBytes,
        durationSec: resolvedSong.durationSec,
        ...(resolvedSong.signatureLine ? { signatureLine: resolvedSong.signatureLine } : {}),
        ...(resolvedSong.tempoLabel ? { tempoLabel: resolvedSong.tempoLabel } : {}),
        hasLyrics: resolvedSong.hasLyrics,
        hasTimedLyrics: resolvedSong.hasTimedLyrics,
        lyricsUrl: appendVersion(`${mediaPrefix}${relBase}/${lyricsFileOverride}`, mediaVersions?.lyrics),
      };
    } else {
      entry.themeSong = {
        title: resolvedSong.title,
        audioUrl: songAudioUrl,
        audioBytes: songBytes,
        durationSec: resolvedSong.durationSec,
        ...(resolvedSong.signatureLine ? { signatureLine: resolvedSong.signatureLine } : {}),
        ...(resolvedSong.tempoLabel ? { tempoLabel: resolvedSong.tempoLabel } : {}),
        hasLyrics: resolvedSong.hasLyrics,
        hasTimedLyrics: resolvedSong.hasTimedLyrics,
        styleTags: resolvedSong.styleTags,
        lyrics: resolvedSong.lyrics,
        ...(resolvedSong.lyricTimings && { lyricTimings: resolvedSong.lyricTimings }),
        sunoUrl: resolvedSong.sunoUrl,
      };
    }
  }

  return entry;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const site = readJson(path.join(CONFIG_DIR, 'site.json'));
  const columnsPath = path.join(CONFIG_DIR, 'columns.json');
  const rawColumns = fs.existsSync(columnsPath) ? readJson(columnsPath) : [];
  const columns = Array.isArray(rawColumns)
    ? rawColumns.slice().sort((a, b) => (a.order || 0) - (b.order || 0))
    : [];
  const mediaPrefix = args.mediaBaseUrl.replace(/\/$/, '');

  const dataOutDir = path.join(WEB_PUBLIC_DIR, 'data');
  const mediaOutDir = path.join(WEB_PUBLIC_DIR, 'media');
  fs.mkdirSync(dataOutDir, { recursive: true });
  const existingCatalogPath = path.join(dataOutDir, 'catalog.json');
  const existingEpisodeMap = new Map();
  if (args.skipCopy && fs.existsSync(existingCatalogPath)) {
    try {
      const prevCatalog = readJson(existingCatalogPath);
      for (const prevEp of prevCatalog?.episodes || []) {
        if (prevEp?.slug) existingEpisodeMap.set(prevEp.slug, prevEp);
      }
    } catch {
      // Ignore malformed previous catalog
    }
  }

  const syncCache = args.force ? { version: SYNC_CACHE_VERSION, episodes: {} } : loadSyncCache();
  const nextCacheEpisodes = {};

  if (!args.skipCopy) {
    if (args.force) {
      fs.rmSync(mediaOutDir, { recursive: true, force: true });
    }
    fs.mkdirSync(mediaOutDir, { recursive: true });
  }

  const episodes = [];
  const transcriptPaths = [];
  const lyricsPaths = [];
  const activeSlugs = new Set();
  let incrementalReusedEpisodes = 0;
  let rebuiltEpisodes = 0;

  if (fs.existsSync(EPISODES_DIR)) {
    for (const dirName of fs.readdirSync(EPISODES_DIR)) {
      const epRoot = path.join(EPISODES_DIR, dirName);
      const epJsonPath = path.join(epRoot, 'episode.json');
      if (!fs.existsSync(epJsonPath)) continue;
      const ep = readJson(epJsonPath);
      if (ep.status === 'draft') continue;

      const distDir = path.join(epRoot, 'dist');
      const audioPath = path.join(distDir, ep.files?.audio || 'audio.mp3');
      const transcriptPath = path.join(distDir, ep.files?.transcript || 'transcript.json');
      if (!fs.existsSync(audioPath) || !fs.existsSync(transcriptPath)) {
        console.warn(`跳过不完整单集 ${ep.slug}（缺少音频或字幕文件）`);
        continue;
      }

      activeSlugs.add(ep.slug);
      const lyricTimelinePath = path.join(epRoot, 'assets', 'theme-song-timeline.json');
      const resolvedThemeSong = resolveEpisodeThemeSong(ep, { distDir, lyricTimelinePath });
      const episodePublicMediaDir = path.join(mediaOutDir, ep.slug);

      let prepared = null;
      let lyricsOutput = null;
      let ogOutput = null;
      if (!args.skipCopy) {
        const prevCacheEntry = syncCache.episodes?.[ep.slug] || null;
        prepared = prepareEpisodeWebFiles(ep, distDir, episodePublicMediaDir, {
          cacheEntry: prevCacheEntry,
          force: args.force,
          preserveExtraFiles: ['lyrics.json', 'og.jpg'],
        });

        lyricsOutput = writeEpisodeLyricsFile(ep, {
          distDir,
          destDir: episodePublicMediaDir,
          lyricTimelinePath,
          resolvedThemeSong,
        });

        ogOutput = writeEpisodeOgImageFile(ep, {
          site,
          distDir,
          destDir: episodePublicMediaDir,
          coverPalette: prepared.coverPalette,
          resolvedThemeSong,
          cacheEntry: prevCacheEntry,
          force: args.force,
        });

        nextCacheEpisodes[ep.slug] = {
          ...prepared.cacheEntry,
          ogFile: ogOutput.ogFile,
          ogMetaFp: ogOutput.ogMetaFp,
        };
        if (prepared.cacheStats?.fullyReused && ogOutput.reused) incrementalReusedEpisodes += 1;
        else rebuiltEpisodes += 1;
      }

      const fallbackVersionDir =
        args.skipCopy && fs.existsSync(episodePublicMediaDir) ? episodePublicMediaDir : distDir;
      const fallbackCoverFile =
        !prepared && fs.existsSync(path.join(fallbackVersionDir, 'cover.webp'))
          ? 'cover.webp'
          : undefined;
      const fallbackCoverSmFile =
        !prepared && fs.existsSync(path.join(fallbackVersionDir, 'cover-sm.webp'))
          ? 'cover-sm.webp'
          : undefined;
      const fallbackCoverHdFile =
        !prepared && fs.existsSync(path.join(fallbackVersionDir, 'cover-hd.webp'))
          ? 'cover-hd.webp'
          : undefined;
      const fallbackOgFile =
        !ogOutput && fs.existsSync(path.join(fallbackVersionDir, 'og.jpg'))
          ? 'og.jpg'
          : undefined;
      const fallbackAudioFile =
        !prepared && fs.existsSync(path.join(fallbackVersionDir, 'audio.mp4'))
          ? 'audio.mp4'
          : undefined;
      const fallbackAudioBytes =
        fallbackAudioFile
          ? fs.statSync(path.join(fallbackVersionDir, fallbackAudioFile)).size
          : undefined;
      const fallbackThemeSongFile =
        !prepared && ep.files?.themeSong && fs.existsSync(path.join(fallbackVersionDir, 'theme-song.mp4'))
          ? 'theme-song.mp4'
          : undefined;
      const fallbackThemeSongBytes =
        fallbackThemeSongFile
          ? fs.statSync(path.join(fallbackVersionDir, fallbackThemeSongFile)).size
          : undefined;
      const fallbackLyricsPath = path.join(fallbackVersionDir, 'lyrics.json');
      const fallbackLyricsFile =
        !prepared && fs.existsSync(fallbackLyricsPath) ? 'lyrics.json' : undefined;

      const effectiveLyricsFile = lyricsOutput?.lyricsFile || fallbackLyricsFile;
      const effectiveOgFile = ogOutput?.ogFile || fallbackOgFile;
      const baseVersions =
        prepared?.mediaVersions ||
        computeEpisodeMediaVersions(ep, fallbackVersionDir, {
          coverFile: fallbackCoverFile,
          coverSmFile: fallbackCoverSmFile,
          coverHdFile: fallbackCoverHdFile,
          ogImageFile: effectiveOgFile,
          audioFile: fallbackAudioFile,
          themeSongFile: fallbackThemeSongFile,
          lyricsFile: effectiveLyricsFile,
        });
      const mediaVersions = {
        ...baseVersions,
        ...(lyricsOutput?.lyricsHash ? { lyrics: lyricsOutput.lyricsHash } : {}),
        ...(ogOutput?.ogHash ? { og: ogOutput.ogHash } : {}),
      };

      const catalogItem = buildCatalogEpisode(ep, {
        distDir,
        mediaPrefix,
        lyricTimelinePath,
        coverFileOverride: prepared?.coverFile || fallbackCoverFile,
        coverSmFileOverride: prepared?.coverSmFile || fallbackCoverSmFile,
        coverHdFileOverride: prepared?.coverHdFile || fallbackCoverHdFile,
        ogImageFileOverride: effectiveOgFile,
        coverPalette:
          prepared?.coverPalette || existingEpisodeMap.get(ep.slug)?.coverPalette || undefined,
        audioFileOverride: prepared?.audioFile || fallbackAudioFile,
        audioBytesOverride: prepared?.audioBytes ?? fallbackAudioBytes,
        themeSongFileOverride: prepared?.themeSongFile || fallbackThemeSongFile,
        themeSongBytesOverride: prepared?.themeSongBytes ?? fallbackThemeSongBytes,
        lyricsFileOverride: effectiveLyricsFile,
        resolvedThemeSong,
        mediaVersions,
      });
      if (!catalogItem) continue;

      episodes.push(catalogItem);
      transcriptPaths.push(transcriptPath);
      if (lyricsOutput?.lyricsPath) {
        lyricsPaths.push(lyricsOutput.lyricsPath);
      } else if (fallbackLyricsFile) {
        lyricsPaths.push(fallbackLyricsPath);
      }
    }
  }

  if (!args.skipCopy && fs.existsSync(mediaOutDir)) {
    for (const entry of fs.readdirSync(mediaOutDir, { withFileTypes: true })) {
      if (entry.isDirectory() && !activeSlugs.has(entry.name)) {
        fs.rmSync(path.join(mediaOutDir, entry.name), { recursive: true, force: true });
      }
    }
    saveSyncCache({ version: SYNC_CACHE_VERSION, episodes: nextCacheEpisodes });
  }

  episodes.sort((a, b) => {
    const aDay = a.publishedAt || a.createdAt?.slice(0, 10) || '';
    const bDay = b.publishedAt || b.createdAt?.slice(0, 10) || '';
    if (aDay !== bDay) return aDay < bDay ? 1 : -1;
    if (a.createdAt && b.createdAt && a.createdAt !== b.createdAt) {
      return a.createdAt < b.createdAt ? 1 : -1;
    }
    return (b.episodeNumber || 0) - (a.episodeNumber || 0);
  });

  const catalog = {
    generatedAt: new Date().toISOString(),
    site,
    columns,
    episodes,
  };

  const catalogJson = JSON.stringify(catalog);
  fs.writeFileSync(path.join(dataOutDir, 'catalog.json'), catalogJson, 'utf8');
  fs.writeFileSync(path.join(WEB_PUBLIC_DIR, 'rss.xml'), buildRssXml({ site, episodes }), 'utf8');

  const { chars: fontChars, frequencies: charFrequencies } = collectSiteCharacterProfile({
    catalog,
    transcriptPaths,
    lyricsPaths,
  });
  const coreFontChars = collectCoreSiteCharacters({ catalog });
  const fontManifest = buildWebFonts({
    outFontsDir: path.join(WEB_PUBLIC_DIR, 'fonts'),
    chars: fontChars,
    coreChars: coreFontChars,
    charFrequencies,
  });

  let fontSummary = '';
  if (fontManifest.editorial) {
    const coreKb = Math.round(fontManifest.editorial.bytes / 1024);
    if (Array.isArray(fontManifest.editorialChunks) && fontManifest.editorialChunks.length > 0) {
      const extraChars = fontManifest.editorialChunks.reduce((sum, c) => sum + (c.charCount || 0), 0);
      const maxChunkKb = Math.round(
        Math.max(...fontManifest.editorialChunks.map((c) => c.bytes || 0)) / 1024
      );
      fontSummary = `，自托管中文字体核心 ${fontManifest.editorial.charCount} 字（${coreKb} KB）+ ${fontManifest.editorialChunks.length} 片按需扩展共 ${extraChars} 字（单片最大 ${maxChunkKb} KB）`;
    } else if (fontManifest.editorialExtra) {
      fontSummary = `，自托管静态中文字体核心 ${fontManifest.editorial.charCount} 字（${coreKb} KB）+ 按需扩展 ${fontManifest.editorialExtra.charCount} 字（${Math.round(fontManifest.editorialExtra.bytes / 1024)} KB）`;
    } else {
      fontSummary = `，自托管静态中文字体 ${fontManifest.editorial.charCount} 字（${coreKb} KB）`;
    }
  }
  const syncModeSummary = args.skipCopy
    ? '（跳过媒体拷贝）'
    : `（增量复用 ${incrementalReusedEpisodes} 期 / 重建 ${rebuiltEpisodes} 期）`;
  console.log(
    `已同步 ${episodes.length} 期节目${syncModeSummary}，catalog.json ${(Buffer.byteLength(catalogJson, 'utf8') / 1024).toFixed(1)} KB${fontSummary}`
  );
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main();
}
