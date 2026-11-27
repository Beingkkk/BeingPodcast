import fs from 'node:fs';
import path from 'node:path';
import { CONFIG_DIR, EPISODES_DIR, episodeDir, readJson, writeJson } from './lib/paths.mjs';
import { buildContinuousScript, lintScriptForTTS } from './lib/script-parser.mjs';

function parseArgs(argv) {
  const out = {
    slug: '',
    from: '',
    column: '',
    title: '',
    check: false,
    force: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--slug') out.slug = argv[++i] || '';
    else if (arg === '--from') out.from = argv[++i] || '';
    else if (arg === '--column') out.column = argv[++i] || '';
    else if (arg === '--title') out.title = argv[++i] || '';
    else if (arg === '--check') out.check = true;
    else if (arg === '--force') out.force = true;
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

function findSourceTextFile(sourceDir) {
  if (!fs.existsSync(sourceDir)) return null;
  const files = fs.readdirSync(sourceDir).filter((f) => f.endsWith('.md') || f.endsWith('.txt'));
  return files.length > 0 ? path.join(sourceDir, files[0]) : null;
}

function inferTitleFromContent(content, fallback) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    const h1 = line.trim().match(/^#\s+(.+)$/);
    if (h1) return h1[1].trim();
  }
  return fallback;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.slug) {
    console.error(
      '用法：node SourceCode/pipeline/prepare-script.mjs --slug <slug> [--from <article.md|txt>] [--column <columnId>] [--title <标题>] [--check] [--force]'
    );
    process.exit(2);
  }

  const epRoot = episodeDir(args.slug);
  const sourceDir = path.join(epRoot, 'source');
  const scriptPath = path.join(epRoot, 'script.md');
  const episodeJsonPath = path.join(epRoot, 'episode.json');

  if (args.check) {
    if (!fs.existsSync(scriptPath)) {
      console.error(`找不到口播稿：${scriptPath}`);
      process.exit(1);
    }
    const report = lintScriptForTTS(fs.readFileSync(scriptPath, 'utf8'));
    console.log(
      `口播稿检查：内部 ${report.scenesCount} 个合成块，${report.sentencesCount} 句，${report.totalChars} 字，预计语音时长 ${report.estimatedSpeechSec}s`
    );
    if (report.issues.length === 0) {
      console.log('未发现 TTS 格式风险。');
      return;
    }
    let hasError = false;
    for (const issue of report.issues) {
      if (issue.level === 'error') hasError = true;
      const loc = issue.line > 0 ? `第 ${issue.line} 行` : '全局';
      console.log(`[${issue.level.toUpperCase()}] (${loc}) ${issue.message}`);
    }
    if (hasError) process.exit(1);
    return;
  }

  // 支持直接传入本地文章（免飞书链接），自动归档原稿与初始化元数据
  if (args.from) {
    const inputPath = path.resolve(args.from);
    if (!fs.existsSync(inputPath)) {
      console.error(`找不到输入文章：${inputPath}`);
      process.exit(1);
    }
    fs.mkdirSync(sourceDir, { recursive: true });
    fs.mkdirSync(path.join(epRoot, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(epRoot, 'tts'), { recursive: true });
    fs.mkdirSync(path.join(epRoot, 'dist'), { recursive: true });

    const destPath = path.join(sourceDir, path.basename(inputPath));
    fs.copyFileSync(inputPath, destPath);

    if (!fs.existsSync(episodeJsonPath)) {
      const columns = readJson(path.join(CONFIG_DIR, 'columns.json'));
      const columnIds = new Set(columns.map((c) => c.id));
      const selectedColumn = args.column || columns[0].id;
      if (!columnIds.has(selectedColumn)) {
        console.error(`未知专栏 "${selectedColumn}"，可选：${Array.from(columnIds).join(', ')}`);
        process.exit(2);
      }
      const rawContent = fs.readFileSync(inputPath, 'utf8');
      const inferredTitle =
        args.title ||
        inferTitleFromContent(rawContent, path.basename(inputPath, path.extname(inputPath)));

      writeJson(episodeJsonPath, {
        slug: args.slug,
        episodeNumber: nextEpisodeNumber(),
        title: inferredTitle,
        column: selectedColumn,
        summary: '',
        publishedAt: new Date().toISOString().slice(0, 10),
        durationSec: 0,
        chapterCount: 0,
        feishuUrl: '',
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
    }
  }

  if (fs.existsSync(scriptPath) && !args.force) {
    console.log(`已存在 ${scriptPath}（使用 --force 覆盖，或使用 --check 校验）。`);
    return;
  }

  const sourceFile = findSourceTextFile(sourceDir);
  if (!sourceFile) {
    console.error(`未找到原稿文件（需先拉取飞书文章或传入 --from <file>）：${sourceDir}`);
    process.exit(1);
  }

  const draft = buildContinuousScript(fs.readFileSync(sourceFile, 'utf8'));
  fs.writeFileSync(scriptPath, draft, 'utf8');
  console.log(`已自动生成连续口播稿（内部透明切块）：${scriptPath}`);
  console.log('如有 `> [需听觉化改写：...]` 提示请口语化调整后运行 --check 验证。');
}

main();
