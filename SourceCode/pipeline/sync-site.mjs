import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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

/**
 * Copy only web-facing episode files (audio, transcript, cover, optional themeSong)
 * to public/media/, skipping large local exports such as recorded .mp4 videos.
 */
export function copyEpisodeWebFiles(ep, srcDir, destDir) {
  fs.rmSync(destDir, { recursive: true, force: true });
  fs.mkdirSync(destDir, { recursive: true });
  const fileNames = [
    ep.files?.audio || 'audio.mp3',
    ep.files?.transcript || 'transcript.json',
    ep.files?.cover || 'cover.svg',
    ep.files?.themeSong,
  ].filter(Boolean);

  const copied = [];
  for (const name of new Set(fileNames)) {
    const from = path.join(srcDir, name);
    if (fs.existsSync(from) && fs.statSync(from).isFile()) {
      fs.copyFileSync(from, path.join(destDir, name));
      copied.push(name);
    }
  }
  return copied;
}

function buildRssXml({ site, episodes }) {
  const baseUrl = site.siteUrl.replace(/\/$/, '');
  const items = episodes
    .map((ep) => {
      const link = `${baseUrl}/episode/${ep.slug}`;
      const audioAbs = ep.audioUrl.startsWith('http') ? ep.audioUrl : `${baseUrl}${ep.audioUrl}`;
      const mime = ep.audioUrl.endsWith('.wav') ? 'audio/wav' : 'audio/mpeg';
      const pubDate = new Date(`${ep.publishedAt}T08:00:00+08:00`).toUTCString();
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

/**
 * Build a catalog episode entry from episode.json and dist/ files.
 * Returns null if required audio or transcript files are missing.
 */
export function buildCatalogEpisode(ep, {
  distDir, mediaPrefix = '', lyricTimelinePath, warn = console.warn,
}) {
  const audioFile = ep.files?.audio || 'audio.mp3';
  const transcriptFile = ep.files?.transcript || 'transcript.json';
  const coverFile = ep.files?.cover || 'cover.svg';

  const audioPath = path.join(distDir, audioFile);
  const transcriptPath = path.join(distDir, transcriptFile);
  const coverPath = path.join(distDir, coverFile);

  if (!fs.existsSync(audioPath) || !fs.existsSync(transcriptPath)) {
    warn(`跳过不完整单集 ${ep.slug}（缺少音频或字幕文件）`);
    return null;
  }

  if (!ep.isDemo && !String(ep.summary || '').trim()) {
    warn(`单集 ${ep.slug} 导语 summary 为空，建议补充 60--100 字精炼导语。`);
  }

  const audioBytes = fs.statSync(audioPath).size;
  const relBase = `/media/${ep.slug}`;
  const entry = {
    slug: ep.slug,
    episodeNumber: ep.episodeNumber,
    title: ep.title,
    column: ep.column || '',
    summary: ep.summary || '',
    publishedAt: ep.publishedAt,
    durationSec: ep.durationSec,
    chapterCount: ep.chapterCount,
    feishuUrl: ep.feishuUrl || '',
    isDemo: Boolean(ep.isDemo),
    audioBytes,
    audioUrl: `${mediaPrefix}${relBase}/${audioFile}`,
    coverUrl: fs.existsSync(coverPath) ? `${mediaPrefix}${relBase}/${coverFile}` : '',
    transcriptUrl: `${mediaPrefix}${relBase}/${transcriptFile}`,
  };

  const themeSongFile = ep.files?.themeSong;
  const themeSongPath = themeSongFile ? path.join(distDir, themeSongFile) : null;
  if (themeSongPath && fs.existsSync(themeSongPath)) {
    const durationSec = ep.themeSong?.durationSec || 0;
    const timeline = readLyricTimeline(lyricTimelinePath, themeSongPath, durationSec, warn);
    entry.themeSong = {
      title: ep.themeSong?.title || ep.title,
      audioUrl: `${mediaPrefix}${relBase}/${themeSongFile}`,
      audioBytes: fs.statSync(themeSongPath).size,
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
  if (!args.skipCopy) {
    fs.rmSync(mediaOutDir, { recursive: true, force: true });
    fs.mkdirSync(mediaOutDir, { recursive: true });
  }

  const episodes = [];
  if (fs.existsSync(EPISODES_DIR)) {
    for (const dirName of fs.readdirSync(EPISODES_DIR)) {
      const epRoot = path.join(EPISODES_DIR, dirName);
      const epJsonPath = path.join(epRoot, 'episode.json');
      if (!fs.existsSync(epJsonPath)) continue;
      const ep = readJson(epJsonPath);
      if (ep.status === 'draft') continue;

      const distDir = path.join(epRoot, 'dist');
      const catalogItem = buildCatalogEpisode(ep, {
        distDir,
        mediaPrefix,
        lyricTimelinePath: path.join(epRoot, 'assets', 'theme-song-timeline.json'),
      });
      if (!catalogItem) continue;

      if (!args.skipCopy) {
        copyEpisodeWebFiles(ep, distDir, path.join(mediaOutDir, ep.slug));
      }
      episodes.push(catalogItem);
    }
  }

  episodes.sort((a, b) => {
    if (a.publishedAt !== b.publishedAt) return a.publishedAt < b.publishedAt ? 1 : -1;
    return (b.episodeNumber || 0) - (a.episodeNumber || 0);
  });

  const catalog = {
    generatedAt: new Date().toISOString(),
    site,
    columns,
    episodes,
  };

  writeJson(path.join(dataOutDir, 'catalog.json'), catalog);
  fs.writeFileSync(path.join(WEB_PUBLIC_DIR, 'rss.xml'), buildRssXml({ site, episodes }), 'utf8');
  console.log(`已同步 ${episodes.length} 期节目到 ${WEB_PUBLIC_DIR}`);
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main();
}
