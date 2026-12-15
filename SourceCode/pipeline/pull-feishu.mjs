import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  CONFIG_DIR,
  EPISODES_DIR,
  FEISHU_LIB,
  FEISHU_PULL,
  episodeDir,
  readJson,
  resolveEpisodeColumn,
  writeJson,
} from './lib/paths.mjs';

function parseArgs(argv) {
  const out = { url: '', slug: '', column: '' };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--') && !out.url) {
      out.url = arg;
    } else if (arg === '--slug') {
      out.slug = argv[++i] || '';
    } else if (arg === '--column') {
      out.column = argv[++i] || '';
    }
  }
  return out;
}

/**
 * Convert a Feishu Unix epoch timestamp (seconds) into fixed-offset ISO timestamps
 * (default UTC+8 / Asia/Shanghai) without depending on host OS timezone.
 */
export function formatFeishuTimestamp(epochSec, tzOffsetMinutes = 480) {
  const sec = Number(epochSec);
  if (!Number.isFinite(sec) || sec <= 0) return null;
  const shifted = new Date(sec * 1000 + tzOffsetMinutes * 60_000);
  const pad2 = (n) => String(n).padStart(2, '0');
  const y = shifted.getUTCFullYear();
  const m = pad2(shifted.getUTCMonth() + 1);
  const d = pad2(shifted.getUTCDate());
  const hh = pad2(shifted.getUTCHours());
  const mm = pad2(shifted.getUTCMinutes());
  const ss = pad2(shifted.getUTCSeconds());
  const sign = tzOffsetMinutes >= 0 ? '+' : '-';
  const absOffset = Math.abs(tzOffsetMinutes);
  const tzH = pad2(Math.floor(absOffset / 60));
  const tzM = pad2(absOffset % 60);
  const publishedAt = `${y}-${m}-${d}`;
  return {
    publishedAt,
    createdAt: `${publishedAt}T${hh}:${mm}:${ss}${sign}${tzH}:${tzM}`,
  };
}

async function fetchFeishuCreateTime(url) {
  const wikiMatch = String(url || '').match(/\/wiki\/([A-Za-z0-9]+)/);
  if (!wikiMatch || !fs.existsSync(FEISHU_LIB)) return null;
  try {
    const { Feishu } = await import(pathToFileURL(FEISHU_LIB).href);
    const client = new Feishu();
    const data = await client.call('GET', `/wiki/v2/spaces/get_node?token=${wikiMatch[1]}&obj_type=wiki`);
    const node = data?.node;
    const rawTime = node?.obj_create_time || node?.node_create_time;
    return formatFeishuTimestamp(rawTime);
  } catch (err) {
    console.warn(`读取飞书文档创建时间失败，将回退为今日日期：${err?.message || err}`);
    return null;
  }
}

function nextEpisodeNumber() {
  if (!fs.existsSync(EPISODES_DIR)) return 1;
  let max = 0;
  for (const name of fs.readdirSync(EPISODES_DIR)) {
    const epPath = path.join(EPISODES_DIR, name, 'episode.json');
    if (fs.existsSync(epPath)) {
      const ep = readJson(epPath);
      if (typeof ep.episodeNumber === 'number' && ep.episodeNumber > max) {
        max = ep.episodeNumber;
      }
    }
  }
  return max + 1;
}

function findFirstMarkdown(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir)) {
    if (entry.endsWith('.md')) return path.join(dir, entry);
  }
  return null;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.url || !args.slug) {
    console.error('用法：node SourceCode/pipeline/pull-feishu.mjs <飞书链接> --slug <slug> [--column <columnId>]');
    process.exit(2);
  }

  const columnsPath = path.join(CONFIG_DIR, 'columns.json');
  const columns = fs.existsSync(columnsPath) ? readJson(columnsPath) : [];
  let selectedColumn = '';
  try {
    selectedColumn = resolveEpisodeColumn(args.column, columns);
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }

  const epRoot = episodeDir(args.slug);
  const sourceDir = path.join(epRoot, 'source');
  fs.mkdirSync(sourceDir, { recursive: true });
  fs.mkdirSync(path.join(epRoot, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(epRoot, 'tts'), { recursive: true });
  fs.mkdirSync(path.join(epRoot, 'dist'), { recursive: true });

  console.log(`正在从飞书拉取原稿到 ${sourceDir} ...`);
  const res = spawnSync(process.execPath, [FEISHU_PULL, args.url, '--out', sourceDir], {
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    process.exit(res.status || 1);
  }

  const pulledMd = findFirstMarkdown(sourceDir);
  const inferredTitle = pulledMd ? path.basename(pulledMd, '.md') : args.slug;
  const episodeJsonPath = path.join(epRoot, 'episode.json');

  if (!fs.existsSync(episodeJsonPath)) {
    const feishuTime = await fetchFeishuCreateTime(args.url);
    const today = new Date().toISOString().slice(0, 10);
    writeJson(episodeJsonPath, {
      slug: args.slug,
      episodeNumber: nextEpisodeNumber(),
      title: inferredTitle,
      column: selectedColumn,
      summary: '',
      publishedAt: feishuTime?.publishedAt || today,
      ...(feishuTime?.createdAt ? { createdAt: feishuTime.createdAt } : {}),
      durationSec: 0,
      chapterCount: 0,
      feishuUrl: args.url,
      isDemo: false,
      status: 'draft',
      bgmNotes: '',
      coverPrompt: '',
      files: {
        audio: 'audio.mp3',
        cover: 'cover.png',
        transcript: 'transcript.json',
      },
    });
    console.log(`已初始化 ${episodeJsonPath}`);
  } else {
    console.log(`保留已存在的 ${episodeJsonPath}`);
  }

  console.log(`拉取完成。下一步：node SourceCode/pipeline/prepare-script.mjs --slug ${args.slug}`);
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  await main();
}
