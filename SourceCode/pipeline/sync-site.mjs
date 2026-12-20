import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { optimizeAudioFile } from './lib/audio-optimize.mjs';
import { optimizeCoverImage } from './lib/cover-optimize.mjs';
import { buildWebFonts, collectCoreSiteCharacters, collectSiteCharacters } from './lib/font-optimize.mjs';
import { CONFIG_DIR, EPISODES_DIR, WEB_PUBLIC_DIR, readJson, writeJson } from './lib/paths.mjs';

function parseArgs(argv) {
  const out = { mediaBaseUrl: process.env.VITE_MEDIA_BASE_URL || '', skipCopy: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--media-base-url') out.mediaBaseUrl = argv[++i] || '';
    else if (arg === '--skip-copy') out.skipCopy = true;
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

function appendVersion(url, version) {
  if (!url || !version) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}v=${version}`;
}

export function computeEpisodeMediaVersions(
  ep,
  mediaDir,
  { coverFile, coverSmFile, coverHdFile, audioFile, themeSongFile } = {}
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
  const resolvedThemeSong =
    themeSongFile ||
    (ep.files?.themeSong && fs.existsSync(path.join(mediaDir, 'theme-song.mp4'))
      ? 'theme-song.mp4'
      : ep.files?.themeSong || '');

  return {
    cover: resolvedCover ? shortFileHash(path.join(mediaDir, resolvedCover)) : '',
    coverSm: resolvedCoverSm ? shortFileHash(path.join(mediaDir, resolvedCoverSm)) : '',
    coverHd: resolvedCoverHd ? shortFileHash(path.join(mediaDir, resolvedCoverHd)) : '',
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
  };
}

/**
 * Copy only web-facing episode files (audio, transcript, cover, optional themeSong)
 * to public/media/, skipping large local exports such as recorded .mp4 videos.
 * - Raster covers are transcoded to <=512px mobile WebP, <=768px desktop WebP, and <=1024px HD WebP.
 * - Audio files are transcoded to fast-start AAC-LC audio-only `.mp4` (64k narration / 96k theme song)
 *   so Cloudflare Pages edge-caches them with HTTP 206 Range support (`.m4a` is not cached by default).
 */
export function prepareEpisodeWebFiles(ep, srcDir, destDir) {
  fs.rmSync(destDir, { recursive: true, force: true });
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
  let coverFile = null;
  let coverSmFile = null;
  let coverHdFile = null;
  let coverPalette = null;
  let audioFile = null;
  let audioBytes = null;
  let themeSongFile = null;
  let themeSongBytes = null;

  for (const name of new Set(fileNames)) {
    const from = path.join(srcDir, name);
    if (!fs.existsSync(from) || !fs.statSync(from).isFile()) continue;

    if (name === coverName) {
      const optimized = optimizeCoverImage(from, destDir);
      if (optimized) {
        copied.push(optimized.coverFile);
        coverFile = optimized.coverFile;
        if (optimized.coverSmFile) {
          copied.push(optimized.coverSmFile);
          coverSmFile = optimized.coverSmFile;
        }
        if (optimized.coverHdFile) {
          copied.push(optimized.coverHdFile);
          coverHdFile = optimized.coverHdFile;
        }
        coverPalette = optimized.coverPalette;
        continue;
      }
    }

    if (name === audioName) {
      const aacName = `${path.parse(name).name}.mp4`;
      const optimizedAudio = optimizeAudioFile(from, path.join(destDir, aacName), {
        format: 'aac',
        targetBitrateKbps: 64,
        maxSourceBitrateKbps: 72,
      });
      if (optimizedAudio) {
        copied.push(optimizedAudio.fileName);
        audioFile = optimizedAudio.fileName;
        audioBytes = optimizedAudio.bytes;
        continue;
      }
    }

    if (themeSongName && name === themeSongName) {
      const aacSongName = `${path.parse(name).name}.mp4`;
      const optimizedSong = optimizeAudioFile(from, path.join(destDir, aacSongName), {
        format: 'aac',
        targetBitrateKbps: 96,
        maxSourceBitrateKbps: 108,
      });
      if (optimizedSong) {
        copied.push(optimizedSong.fileName);
        themeSongFile = optimizedSong.fileName;
        themeSongBytes = optimizedSong.bytes;
        continue;
      }
    }

    const destPath = path.join(destDir, name);
    if (name === transcriptName) {
      try {
        const parsed = JSON.parse(fs.readFileSync(from, 'utf8'));
        fs.writeFileSync(destPath, JSON.stringify(parsed), 'utf8');
      } catch {
        fs.copyFileSync(from, destPath);
      }
      copied.push(name);
      continue;
    }

    fs.copyFileSync(from, destPath);
    copied.push(name);
    if (name === coverName) {
      coverFile = name;
    } else if (name === audioName) {
      audioFile = name;
    } else if (themeSongName && name === themeSongName) {
      themeSongFile = name;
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
 * Build a catalog episode entry from episode.json and dist/ files.
 * Returns null if required audio or transcript files are missing.
 */
export function buildCatalogEpisode(ep, {
  distDir,
  mediaPrefix = '',
  lyricTimelinePath,
  coverFileOverride,
  coverSmFileOverride,
  coverHdFileOverride,
  coverPalette,
  audioFileOverride,
  audioBytesOverride,
  themeSongFileOverride,
  themeSongBytesOverride,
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
    ...(coverSignatureCorner && { coverSignatureCorner }),
    ...(isValidCoverPalette(coverPalette) && { coverPalette }),
    transcriptUrl: appendVersion(`${mediaPrefix}${relBase}/${transcriptFile}`, mediaVersions?.transcript),
  };

  const masterThemeSongFile = ep.files?.themeSong;
  const webThemeSongFile = themeSongFileOverride || masterThemeSongFile;
  const themeSongPath = masterThemeSongFile ? path.join(distDir, masterThemeSongFile) : null;
  if (themeSongPath && fs.existsSync(themeSongPath)) {
    const durationSec = ep.themeSong?.durationSec || 0;
    const timeline = readLyricTimeline(lyricTimelinePath, themeSongPath, durationSec, warn);
    const songBytes =
      typeof themeSongBytesOverride === 'number' && themeSongBytesOverride > 0
        ? themeSongBytesOverride
        : fs.statSync(themeSongPath).size;
    entry.themeSong = {
      title: ep.themeSong?.title || ep.title,
      audioUrl: appendVersion(`${mediaPrefix}${relBase}/${webThemeSongFile}`, mediaVersions?.themeSong),
      audioBytes: songBytes,
      durationSec,
      styleTags: ep.themeSong?.styleTags || '',
      lyrics: timeline?.lyrics ?? ep.themeSong?.lyrics ?? '',
      ...(timeline && { lyricTimings: timeline.lyricTimings }),
      sunoUrl: ep.themeSong?.sunoUrl || '',
    };
  } else if (
    ep.themeSong &&
    (String(ep.themeSong.title || '').trim() || String(ep.themeSong.lyrics || '').trim())
  ) {
    entry.themeSong = {
      title: ep.themeSong.title || ep.title,
      audioUrl: '',
      audioBytes: 0,
      durationSec: ep.themeSong.durationSec || 0,
      styleTags: ep.themeSong.styleTags || '',
      lyrics: ep.themeSong.lyrics || '',
      sunoUrl: ep.themeSong.sunoUrl || '',
    };
  }

  return entry;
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
  if (!args.skipCopy) {
    fs.rmSync(mediaOutDir, { recursive: true, force: true });
    fs.mkdirSync(mediaOutDir, { recursive: true });
  }

  const episodes = [];
  const transcriptPaths = [];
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

      let prepared = null;
      const episodePublicMediaDir = path.join(mediaOutDir, ep.slug);
      if (!args.skipCopy) {
        prepared = prepareEpisodeWebFiles(ep, distDir, episodePublicMediaDir);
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

      const mediaVersions =
        prepared?.mediaVersions ||
        computeEpisodeMediaVersions(ep, fallbackVersionDir, {
          coverFile: fallbackCoverFile,
          coverSmFile: fallbackCoverSmFile,
          coverHdFile: fallbackCoverHdFile,
          audioFile: fallbackAudioFile,
          themeSongFile: fallbackThemeSongFile,
        });

      const catalogItem = buildCatalogEpisode(ep, {
        distDir,
        mediaPrefix,
        lyricTimelinePath: path.join(epRoot, 'assets', 'theme-song-timeline.json'),
        coverFileOverride: prepared?.coverFile || fallbackCoverFile,
        coverSmFileOverride: prepared?.coverSmFile || fallbackCoverSmFile,
        coverHdFileOverride: prepared?.coverHdFile || fallbackCoverHdFile,
        coverPalette:
          prepared?.coverPalette || existingEpisodeMap.get(ep.slug)?.coverPalette || undefined,
        audioFileOverride: prepared?.audioFile || fallbackAudioFile,
        audioBytesOverride: prepared?.audioBytes ?? fallbackAudioBytes,
        themeSongFileOverride: prepared?.themeSongFile || fallbackThemeSongFile,
        themeSongBytesOverride: prepared?.themeSongBytes ?? fallbackThemeSongBytes,
        mediaVersions,
      });
      if (!catalogItem) continue;

      episodes.push(catalogItem);
      transcriptPaths.push(transcriptPath);
    }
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

  fs.writeFileSync(path.join(dataOutDir, 'catalog.json'), JSON.stringify(catalog), 'utf8');
  fs.writeFileSync(path.join(WEB_PUBLIC_DIR, 'rss.xml'), buildRssXml({ site, episodes }), 'utf8');

  const fontChars = collectSiteCharacters({ catalog, transcriptPaths });
  const coreFontChars = collectCoreSiteCharacters({ catalog });
  const fontManifest = buildWebFonts({
    outFontsDir: path.join(WEB_PUBLIC_DIR, 'fonts'),
    chars: fontChars,
    coreChars: coreFontChars,
  });
  const fontSummary = fontManifest.editorial
    ? fontManifest.editorialExtra
      ? `，自托管静态中文字体核心 ${fontManifest.editorial.charCount} 字（${Math.round(fontManifest.editorial.bytes / 1024)} KB）+ 按需扩展 ${fontManifest.editorialExtra.charCount} 字（${Math.round(fontManifest.editorialExtra.bytes / 1024)} KB）`
      : `，自托管静态中文字体 ${fontManifest.editorial.charCount} 字（${Math.round(fontManifest.editorial.bytes / 1024)} KB）`
    : '';
  console.log(`已同步 ${episodes.length} 期节目到 ${WEB_PUBLIC_DIR}${fontSummary}`);
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main();
}
