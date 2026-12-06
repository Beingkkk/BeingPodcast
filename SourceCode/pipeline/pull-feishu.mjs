import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CONFIG_DIR, EPISODES_DIR, FEISHU_PULL, episodeDir, readJson, resolveEpisodeColumn, writeJson } from './lib/paths.mjs';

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

function main() {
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
    const today = new Date().toISOString().slice(0, 10);
    writeJson(episodeJsonPath, {
      slug: args.slug,
      episodeNumber: nextEpisodeNumber(),
      title: inferredTitle,
      column: selectedColumn,
      summary: '',
      publishedAt: today,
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

main();
