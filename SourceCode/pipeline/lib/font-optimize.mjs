import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CONFIG_DIR, WEB_DIR, resolveTtsPython } from './paths.mjs';

const BASE_CHARSET =
  '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ ' +
  '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~' +
  '，。、？！：；“”‘’「」『』（）《》【】〈〉—…·～－—￥％＋－＝×÷';

const PYTHON_SUBSET_SCRIPT = `
import sys
from fontTools.subset import main as subset_main

src_font = sys.argv[1]
chars_file = sys.argv[2]
out_woff2 = sys.argv[3]

subset_main([
    src_font,
    f"--text-file={chars_file}",
    "--flavor=woff2",
    f"--output-file={out_woff2}",
    "--layout-features=*",
    "--no-hinting",
    "--desubroutinize",
])
`;

function shortBufferHash(buf) {
  return createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

function addStringChars(set, text) {
  if (typeof text !== 'string' || !text) return;
  for (const ch of text) {
    set.add(ch);
  }
}

function walkStrings(value, set) {
  if (typeof value === 'string') {
    addStringChars(set, value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) walkStrings(item, set);
    return;
  }
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) walkStrings(v, set);
  }
}

function walkUiSourceChars(dir, set) {
  if (!dir || !fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkUiSourceChars(full, set);
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      const content = fs.readFileSync(full, 'utf8');
      for (const ch of content) {
        const code = ch.codePointAt(0) || 0;
        if (
          (code >= 0x4e00 && code <= 0x9fff) ||
          (code >= 0x3000 && code <= 0x303f) ||
          (code >= 0xff00 && code <= 0xffef)
        ) {
          set.add(ch);
        }
      }
    }
  }
}

/**
 * Collect every unique character needed across the catalog, episode transcripts,
 * and UI source files so the build-time editorial font subset covers 100% of rendered text.
 */
export function collectSiteCharacters({
  catalog,
  transcriptPaths = [],
  webSrcDir = path.join(WEB_DIR, 'src'),
} = {}) {
  const chars = new Set();
  addStringChars(chars, BASE_CHARSET);

  if (catalog) {
    walkStrings(catalog.site, chars);
    walkStrings(catalog.columns, chars);
    for (const ep of catalog.episodes || []) {
      addStringChars(chars, ep.title);
      addStringChars(chars, ep.summary);
      addStringChars(chars, ep.themeSong?.title);
      addStringChars(chars, ep.themeSong?.lyrics);
    }
  }

  for (const tp of transcriptPaths) {
    if (!tp || !fs.existsSync(tp)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(tp, 'utf8'));
      for (const ch of parsed.chapters || []) {
        addStringChars(chars, ch.title);
        for (const p of ch.paragraphs || []) {
          for (const s of p.sentences || []) {
            addStringChars(chars, s.text);
          }
        }
      }
    } catch {
      // Ignore malformed transcript while collecting characters
    }
  }

  walkUiSourceChars(webSrcDir, chars);
  return Array.from(chars).sort().join('');
}

/**
 * Locate the local editorial serif master font file used for build-time subsetting.
 * Prefers Noto Serif SC Variable Font (思源宋体可变字重，支持 200--900 完整印刷字重对比),
 * falling back gracefully to static Noto Serif SC or LXGW WenKai if unavailable.
 */
export function resolveEditorialFontSource(configFontsDir = path.join(CONFIG_DIR, 'fonts')) {
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [
    path.join(configFontsDir, 'NotoSerifSC-VF.ttf'),
    path.join(configFontsDir, 'NotoSerifSC-Regular.ttf'),
    'C:/Windows/Fonts/NotoSerifSC-VF.ttf',
    'C:/Windows/Fonts/NotoSerifSC-Regular.ttf',
    ...(localAppData
      ? [
          path.join(localAppData, 'Microsoft', 'Windows', 'Fonts', 'NotoSerifSC-VF.ttf'),
          path.join(localAppData, 'Microsoft', 'Windows', 'Fonts', 'NotoSerifSC-Regular.ttf'),
        ]
      : []),
    path.join(configFontsDir, 'LXGWWenKaiScreen.ttf'),
    path.join(configFontsDir, 'LXGWWenKai-Regular.ttf'),
    'C:/Windows/Fonts/LXGWWenKaiScreen.ttf',
    'C:/Windows/Fonts/LXGWWenKai-Regular.ttf',
  ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function readExistingManifest(outFontsDir) {
  const manifestPath = path.join(outFontsDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (parsed?.editorial?.url) {
      const fileName = path.basename(parsed.editorial.url.split('?')[0]);
      if (!fs.existsSync(path.join(outFontsDir, fileName))) {
        parsed.editorial = null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Generate self-hosted, content-hashed WOFF2 font assets under public/fonts/
 * and emit manifest.json consumed by Vite to inline @font-face rules at build time.
 */
export function buildWebFonts({
  outFontsDir,
  chars,
  configFontsDir = path.join(CONFIG_DIR, 'fonts'),
  editorialFontSource = resolveEditorialFontSource(configFontsDir),
  pythonPath = resolveTtsPython().python,
  warn = console.warn,
}) {
  fs.mkdirSync(outFontsDir, { recursive: true });
  const existingManifest = readExistingManifest(outFontsDir);
  const keepFiles = new Set(['manifest.json']);

  const mono = [];
  const monoSpecs = [
    { weight: 400, src: 'ibm-plex-mono-latin-400.woff2', prefix: 'ibm-plex-mono-400' },
    { weight: 500, src: 'ibm-plex-mono-latin-500.woff2', prefix: 'ibm-plex-mono-500' },
  ];

  for (const spec of monoSpecs) {
    const srcPath = path.join(configFontsDir, spec.src);
    if (!fs.existsSync(srcPath)) continue;
    const buf = fs.readFileSync(srcPath);
    const hash = shortBufferHash(buf);
    const fileName = `${spec.prefix}.${hash}.woff2`;
    fs.writeFileSync(path.join(outFontsDir, fileName), buf);
    keepFiles.add(fileName);
    mono.push({
      family: 'IBM Plex Mono',
      weight: spec.weight,
      url: `/fonts/${fileName}`,
      bytes: buf.length,
    });
  }

  let editorial = null;
  const charText = String(chars || BASE_CHARSET);
  const charCount = Array.from(charText).length;

  if (editorialFontSource && fs.existsSync(editorialFontSource)) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-font-'));
    const charsFile = path.join(tmpDir, 'chars.txt');
    const tmpWoff2 = path.join(tmpDir, 'subset.woff2');
    try {
      fs.writeFileSync(charsFile, charText, 'utf8');
      const pyCandidates = Array.from(new Set([pythonPath, 'python'].filter(Boolean)));
      let subsetOk = false;
      let lastError = null;
      for (const py of pyCandidates) {
        try {
          execFileSync(py, ['-c', PYTHON_SUBSET_SCRIPT, editorialFontSource, charsFile, tmpWoff2], {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'pipe'],
          });
          if (fs.existsSync(tmpWoff2) && fs.statSync(tmpWoff2).size > 0) {
            subsetOk = true;
            break;
          }
        } catch (err) {
          lastError = err;
        }
      }

      if (subsetOk) {
        const buf = fs.readFileSync(tmpWoff2);
        const hash = shortBufferHash(buf);
        const srcBase = path.basename(editorialFontSource).toLowerCase();
        const isNotoSerif = srcBase.includes('notoserifsc');
        const isVariable = srcBase.includes('-vf');
        const filePrefix = isNotoSerif ? 'noto-serif-sc' : 'lxgw-wenkai';
        const family = isNotoSerif ? 'Noto Serif SC' : 'LXGW WenKai Screen';
        const weight = isVariable ? '200 900' : '400';
        const fileName = `${filePrefix}.${hash}.woff2`;
        fs.writeFileSync(path.join(outFontsDir, fileName), buf);
        keepFiles.add(fileName);
        editorial = {
          family,
          weight,
          url: `/fonts/${fileName}`,
          bytes: buf.length,
          charCount,
        };
      } else if (existingManifest?.editorial) {
        editorial = existingManifest.editorial;
        keepFiles.add(path.basename(editorial.url.split('?')[0]));
        warn(`字体子集化跳过，沿用已有自托管子集：${lastError?.message || 'fontTools 不可用'}`);
      } else {
        warn(`字体子集化失败，前端将回退 CDN 单套字体：${lastError?.message || 'fontTools 不可用'}`);
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  } else if (existingManifest?.editorial) {
    editorial = existingManifest.editorial;
    keepFiles.add(path.basename(editorial.url.split('?')[0]));
  }

  for (const name of fs.readdirSync(outFontsDir)) {
    if (!keepFiles.has(name) && name.endsWith('.woff2')) {
      fs.rmSync(path.join(outFontsDir, name), { force: true });
    }
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    editorial,
    mono,
  };
  fs.writeFileSync(path.join(outFontsDir, 'manifest.json'), JSON.stringify(manifest), 'utf8');
  return manifest;
}
