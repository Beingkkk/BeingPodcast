import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CONFIG_DIR, WEB_DIR, resolveTtsPython } from './paths.mjs';

export const FONT_SUBSET_STRATEGY = 'static-chunks-v3';
const STATIC_INSTANCE_WEIGHT = 400;
export const CORE_RECENT_EPISODES = 12;
export const EXTRA_CHUNK_TARGET_CHARS = 220;

const BASE_CHARSET =
  '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ ' +
  '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~' +
  '，。、？！：；“”‘’「」『』（）《》【】〈〉—…·～－—￥％＋－＝×÷';

const CORE_UI_RELATIVE_FILES = [
  'App.tsx',
  'pages/CinemaEntrancePage.tsx',
  'components/ApertureDialRail.tsx',
  'components/AlbumFloatingBar.tsx',
  'lib/media.ts',
];

const PYTHON_STATIC_CHUNKS_SUBSET_SCRIPT = `
import json
import os
import sys
from fontTools.subset import main as subset_main
from fontTools.ttLib import TTFont

spec_path = sys.argv[1]
with open(spec_path, "r", encoding="utf-8") as fh:
    spec = json.load(fh)

src_font = spec["srcFont"]
work_dir = spec["workDir"]
all_chars_file = spec["allCharsFile"]
static_weight = int(spec.get("staticWeight", 400))
outputs = spec.get("outputs", [])

# 1. 先按全站最终字符集做一次快速裁剪（避免对 25 MB 完整可变字体全量实例化）
pre_subset_ttf = os.path.join(work_dir, "pre-subset.ttf")
subset_main([
    src_font,
    f"--text-file={all_chars_file}",
    f"--output-file={pre_subset_ttf}",
    "--layout-features=*",
    "--no-hinting",
    "--desubroutinize",
])

# 2. 若源字体为 Variable Font，将 wght 轴固化为单一静态字重轮廓（剔除 gvar/fvar/avar，体积直降 ~60%）
static_ttf = pre_subset_ttf
font = TTFont(pre_subset_ttf)
try:
    if "fvar" in font:
        from fontTools.varLib.instancer import instantiateVariableFont
        instantiateVariableFont(font, {"wght": static_weight}, inplace=True)
        static_ttf = os.path.join(work_dir, "static-instanced.ttf")
        font.save(static_ttf)
finally:
    font.close()

# 3. 逐片打包首屏核心 WOFF2 与按需扩展 WOFF2 切片
for item in outputs:
    chars_file = item["charsFile"]
    out_woff2 = item["outWoff2"]
    if not chars_file or not os.path.exists(chars_file):
        continue
    with open(chars_file, "r", encoding="utf-8") as fh:
        text = fh.read()
    if not text:
        continue
    subset_main([
        static_ttf,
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

export function computeCharsHash(chars) {
  return shortBufferHash(Buffer.from(String(chars || BASE_CHARSET), 'utf8'));
}

/**
 * Strip JS/TS single-line and block comments while preserving string/template literals,
 * so developer comments in Chinese do not bloat the web font subset.
 */
export function stripSourceComments(source) {
  const str = String(source || '');
  let out = '';
  let i = 0;
  let mode = 'code'; // 'code' | 'single' | 'double' | 'template' | 'line-comment' | 'block-comment'

  while (i < str.length) {
    const ch = str[i];
    const next = str[i + 1];

    if (mode === 'code') {
      if (ch === '/' && next === '/') {
        mode = 'line-comment';
        i += 2;
        continue;
      }
      if (ch === '/' && next === '*') {
        mode = 'block-comment';
        i += 2;
        continue;
      }
      if (ch === "'") {
        mode = 'single';
        out += ch;
        i += 1;
        continue;
      }
      if (ch === '"') {
        mode = 'double';
        out += ch;
        i += 1;
        continue;
      }
      if (ch === '`') {
        mode = 'template';
        out += ch;
        i += 1;
        continue;
      }
      out += ch;
      i += 1;
    } else if (mode === 'line-comment') {
      if (ch === '\n') {
        mode = 'code';
        out += '\n';
      }
      i += 1;
    } else if (mode === 'block-comment') {
      if (ch === '*' && next === '/') {
        mode = 'code';
        out += ' ';
        i += 2;
      } else {
        i += 1;
      }
    } else if (mode === 'single' || mode === 'double' || mode === 'template') {
      out += ch;
      if (ch === '\\' && i + 1 < str.length) {
        out += next;
        i += 2;
        continue;
      }
      const quote = mode === 'single' ? "'" : mode === 'double' ? '"' : '`';
      if (ch === quote) {
        mode = 'code';
      }
      i += 1;
    }
  }

  return out;
}

/**
 * Format a character set into a compact CSS `unicode-range` descriptor list.
 */
export function buildUnicodeRangeCss(chars) {
  const codePoints = Array.from(
    new Set(
      Array.from(String(chars || ''))
        .map((ch) => ch.codePointAt(0) || 0)
        .filter((cp) => cp >= 0x20)
    )
  ).sort((a, b) => a - b);

  if (codePoints.length === 0) return '';

  const formatHex = (cp) => cp.toString(16).toUpperCase().padStart(4, '0');
  const ranges = [];
  let start = codePoints[0];
  let end = codePoints[0];

  for (let i = 1; i < codePoints.length; i += 1) {
    const cp = codePoints[i];
    if (cp === end + 1) {
      end = cp;
    } else {
      ranges.push(start === end ? `U+${formatHex(start)}` : `U+${formatHex(start)}-${formatHex(end)}`);
      start = cp;
      end = cp;
    }
  }
  ranges.push(start === end ? `U+${formatHex(start)}` : `U+${formatHex(start)}-${formatHex(end)}`);
  return ranges.join(', ');
}

function addStringChars(set, text, freqMap = null) {
  if (typeof text !== 'string' || !text) return;
  for (const ch of text) {
    if ((ch.codePointAt(0) || 0) >= 0x20) {
      set.add(ch);
      if (freqMap) {
        freqMap.set(ch, (freqMap.get(ch) || 0) + 1);
      }
    }
  }
}

function walkStrings(value, set, freqMap = null) {
  if (typeof value === 'string') {
    addStringChars(set, value, freqMap);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) walkStrings(item, set, freqMap);
    return;
  }
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) walkStrings(v, set, freqMap);
  }
}

function addUiCharsFromText(content, set, freqMap = null) {
  const stripped = stripSourceComments(content);
  for (const ch of stripped) {
    const code = ch.codePointAt(0) || 0;
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff00 && code <= 0xffef)
    ) {
      set.add(ch);
      if (freqMap) {
        freqMap.set(ch, (freqMap.get(ch) || 0) + 1);
      }
    }
  }
}

function walkUiSourceChars(dir, set, freqMap = null) {
  if (!dir || !fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkUiSourceChars(full, set, freqMap);
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      addUiCharsFromText(fs.readFileSync(full, 'utf8'), set, freqMap);
    }
  }
}

function extractSignatureLyricLine(ep) {
  const precomputed = ep?.themeSong?.signatureLine;
  if (typeof precomputed === 'string' && precomputed.trim()) return precomputed.trim();
  const raw = ep?.themeSong?.lyrics;
  if (!raw) return ep?.summary || '';
  const lines = String(raw)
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
  return firstPlain || ep?.summary || '';
}

function sortEpisodesNewestFirst(episodes) {
  return (Array.isArray(episodes) ? episodes.slice() : []).sort((a, b) => {
    const numDiff = (b?.episodeNumber || 0) - (a?.episodeNumber || 0);
    if (numDiff !== 0) return numDiff;
    const aDay = a?.publishedAt || a?.createdAt?.slice(0, 10) || '';
    const bDay = b?.publishedAt || b?.createdAt?.slice(0, 10) || '';
    if (aDay !== bDay) return aDay < bDay ? 1 : -1;
    if (a?.createdAt && b?.createdAt && a.createdAt !== b.createdAt) {
      return a.createdAt < b.createdAt ? 1 : -1;
    }
    return 0;
  });
}

/**
 * Collect the bounded character set needed to render the initial homepage and
 * gallery chrome cleanly without growing unboundedly as episode count scales:
 * - Site & column chrome + core UI files + base punctuation
 * - Latest episode: title + song title + signature lyric line (zero FOUT on hero paint)
 * - Recent episodes (up to `recentLimit`, default 12): title + song title only
 */
export function collectCoreSiteCharacters({
  catalog,
  webSrcDir = path.join(WEB_DIR, 'src'),
  recentLimit = CORE_RECENT_EPISODES,
} = {}) {
  const chars = new Set();
  addStringChars(chars, BASE_CHARSET);

  if (catalog) {
    addStringChars(chars, catalog.site?.title);
    addStringChars(chars, catalog.site?.enTitle);
    addStringChars(chars, catalog.site?.imprint);
    addStringChars(chars, catalog.site?.tagline);
    addStringChars(chars, catalog.site?.author);
    walkStrings(catalog.columns, chars);

    const recentEpisodes = sortEpisodesNewestFirst(catalog.episodes).slice(
      0,
      Math.max(0, recentLimit)
    );
    for (let i = 0; i < recentEpisodes.length; i += 1) {
      const ep = recentEpisodes[i];
      addStringChars(chars, ep?.title);
      addStringChars(chars, ep?.themeSong?.title);
      // 仅首页默认首屏聚焦的最新 1 期将代表句打入核心包，其余历史篇代表句走按需切片
      if (i === 0) {
        addStringChars(chars, extractSignatureLyricLine(ep));
      }
    }
  }

  if (webSrcDir && fs.existsSync(webSrcDir)) {
    for (const rel of CORE_UI_RELATIVE_FILES) {
      const full = path.join(webSrcDir, rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        addUiCharsFromText(fs.readFileSync(full, 'utf8'), chars);
      }
    }
  }

  return Array.from(chars).sort().join('');
}

/**
 * Collect every unique character (plus per-character occurrence frequencies for
 * frequency-tiered font chunking) across the catalog, episode transcripts,
 * externalized lyrics files, and UI source files (comments stripped).
 */
export function collectSiteCharacterProfile({
  catalog,
  transcriptPaths = [],
  lyricsPaths = [],
  webSrcDir = path.join(WEB_DIR, 'src'),
} = {}) {
  const chars = new Set();
  const frequencies = new Map();
  addStringChars(chars, BASE_CHARSET, frequencies);

  if (catalog) {
    walkStrings(catalog.site, chars, frequencies);
    walkStrings(catalog.columns, chars, frequencies);
    for (const ep of catalog.episodes || []) {
      addStringChars(chars, ep.title, frequencies);
      addStringChars(chars, ep.summary, frequencies);
      addStringChars(chars, ep.themeSong?.title, frequencies);
      addStringChars(chars, ep.themeSong?.signatureLine, frequencies);
      addStringChars(chars, ep.themeSong?.tempoLabel, frequencies);
      addStringChars(chars, ep.themeSong?.lyrics, frequencies);
    }
  }

  for (const tp of transcriptPaths) {
    if (!tp || !fs.existsSync(tp)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(tp, 'utf8'));
      for (const ch of parsed.chapters || []) {
        addStringChars(chars, ch.title, frequencies);
        for (const p of ch.paragraphs || []) {
          for (const s of p.sentences || []) {
            addStringChars(chars, s.text, frequencies);
          }
        }
      }
    } catch {
      // Ignore malformed transcript while collecting characters
    }
  }

  for (const lp of lyricsPaths) {
    if (!lp || !fs.existsSync(lp)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(lp, 'utf8'));
      addStringChars(chars, parsed?.lyrics, frequencies);
    } catch {
      // Ignore malformed lyrics file while collecting characters
    }
  }

  walkUiSourceChars(webSrcDir, chars, frequencies);
  return {
    chars: Array.from(chars).sort().join(''),
    frequencies,
  };
}

/**
 * Collect every unique character needed across the catalog, episode transcripts,
 * externalized lyrics files, and UI source files (comments stripped) so the
 * build-time editorial font subset covers 100% of rendered text.
 */
export function collectSiteCharacters(options = {}) {
  return collectSiteCharacterProfile(options).chars;
}

/**
 * Partition extra (non-core) characters into mutually exclusive frequency-tiered
 * slices so common essay glyphs concentrate in early slices while rare glyphs
 * settle into tail slices, keeping every WOFF2 chunk compact (<= 60 KB).
 */
export function partitionExtraCharacters(
  extraChars,
  { charFrequencies = null, chunkSize = EXTRA_CHUNK_TARGET_CHARS } = {}
) {
  const unique = Array.from(new Set(Array.from(String(extraChars || ''))));
  if (unique.length === 0) return [];
  const safeSize = Math.max(1, Math.floor(chunkSize || EXTRA_CHUNK_TARGET_CHARS));

  const ordered = unique.slice().sort((a, b) => {
    const fa = charFrequencies instanceof Map ? (charFrequencies.get(a) || 0) : 0;
    const fb = charFrequencies instanceof Map ? (charFrequencies.get(b) || 0) : 0;
    if (fa !== fb) return fb - fa;
    return (a.codePointAt(0) || 0) - (b.codePointAt(0) || 0);
  });

  const chunks = [];
  for (let i = 0; i < ordered.length; i += safeSize) {
    chunks.push(ordered.slice(i, i + safeSize));
  }
  // 避免末尾出现极小残片（例如 1101 字切出 1 字尾片）：当尾片 < 20% 且合并后不超过 112% 时并入上一片
  const minTail = Math.max(1, Math.floor(safeSize * 0.2));
  const maxMerged = Math.ceil(safeSize * 1.12);
  if (
    chunks.length >= 2 &&
    chunks[chunks.length - 1].length < minTail &&
    chunks[chunks.length - 2].length + chunks[chunks.length - 1].length <= maxMerged
  ) {
    const tail = chunks.pop();
    chunks[chunks.length - 1].push(...tail);
  }
  // Each chunk is canonically sorted by codepoint for stable hashing & compact unicode-range
  return chunks.map((list) => list.sort().join(''));
}

/**
 * Locate the local editorial serif master font file used for build-time subsetting.
 * Prefers Noto Serif SC Variable Font (instanced at build time to a crisp static weight),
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
    if (parsed?.editorialExtra?.url) {
      const fileName = path.basename(parsed.editorialExtra.url.split('?')[0]);
      if (!fs.existsSync(path.join(outFontsDir, fileName))) {
        parsed.editorialExtra = null;
      }
    }
    if (Array.isArray(parsed?.editorialChunks)) {
      const allPresent = parsed.editorialChunks.every((chunk) => {
        if (!chunk?.url) return false;
        const fileName = path.basename(chunk.url.split('?')[0]);
        return fs.existsSync(path.join(outFontsDir, fileName));
      });
      if (!allPresent) {
        parsed.editorialChunks = null;
      }
    }
    if (parsed?.editorialChunksCss?.url) {
      const cssFile = path.basename(parsed.editorialChunksCss.url.split('?')[0]);
      if (!fs.existsSync(path.join(outFontsDir, cssFile))) {
        parsed.editorialChunksCss = null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildEditorialChunksCss(chunks) {
  const rules = [];
  for (const chunk of chunks || []) {
    if (!chunk?.url || !chunk?.family) continue;
    const weightVal = chunk.weight || '200 900';
    const rangeCss = chunk.unicodeRange ? `unicode-range:${chunk.unicodeRange};` : '';
    rules.push(
      `@font-face{font-family:"${chunk.family}";font-style:normal;font-weight:${weightVal};font-display:swap;${rangeCss}src:url("${chunk.url}") format("woff2");}`
    );
  }
  return rules.join('');
}

/**
 * Generate self-hosted, content-hashed WOFF2 font assets under public/fonts/
 * and emit manifest.json consumed by Vite at build time.
 * Splits Chinese editorial glyphs into:
 * - one bounded preloaded core chunk (`editorial`), and
 * - multiple frequency-tiered lazy `unicode-range` chunks (`editorialChunks`, never preloaded)
 *   declared in an external content-hashed stylesheet (`editorialChunksCss`).
 */
export function buildWebFonts({
  outFontsDir,
  chars,
  coreChars,
  charFrequencies = null,
  extraChunkSize = EXTRA_CHUNK_TARGET_CHARS,
  configFontsDir = path.join(CONFIG_DIR, 'fonts'),
  editorialFontSource = resolveEditorialFontSource(configFontsDir),
  pythonPath = resolveTtsPython().python,
  warn = console.warn,
}) {
  fs.mkdirSync(outFontsDir, { recursive: true });
  const existingManifest = readExistingManifest(outFontsDir);
  const keepFiles = new Set(['manifest.json']);

  const editorialLatin = [];
  const editorialLatinSpecs = [
    {
      weight: '200 450',
      src: 'cormorant-garamond-latin-500-normal.woff2',
      prefix: 'cormorant-garamond-500',
    },
    {
      weight: '451 900',
      src: 'cormorant-garamond-latin-600-normal.woff2',
      prefix: 'cormorant-garamond-600',
    },
  ];

  for (const spec of editorialLatinSpecs) {
    const srcPath = path.join(configFontsDir, spec.src);
    if (!fs.existsSync(srcPath)) continue;
    const buf = fs.readFileSync(srcPath);
    const hash = shortBufferHash(buf);
    const fileName = `${spec.prefix}.${hash}.woff2`;
    fs.writeFileSync(path.join(outFontsDir, fileName), buf);
    keepFiles.add(fileName);
    editorialLatin.push({
      family: 'Being Editorial Latin',
      weight: spec.weight,
      url: `/fonts/${fileName}`,
      bytes: buf.length,
      unicodeRange: 'U+0020-007E, U+00C0-00FF',
      sizeAdjust: '114%',
      ascentOverride: '90%',
      descentOverride: '22%',
    });
  }

  // 全站界面已停用 IBM Plex Mono，不再输出冗余等宽 WOFF2 与无效 @font-face
  const mono = [];

  const allCharList = Array.from(new Set(Array.from(String(chars || BASE_CHARSET)))).sort();
  const allCharSet = new Set(allCharList);
  const allCharText = allCharList.join('');
  const charCount = allCharList.length;
  const charsHash = computeCharsHash(allCharText);

  const rawCoreList = coreChars
    ? Array.from(new Set(Array.from(String(coreChars)))).filter((ch) => allCharSet.has(ch)).sort()
    : allCharList;
  const effectiveCoreList = rawCoreList.length > 0 ? rawCoreList : allCharList;
  const coreSet = new Set(effectiveCoreList);
  const extraList = allCharList.filter((ch) => !coreSet.has(ch));

  const coreText = effectiveCoreList.join('');
  const coreCharsHash = computeCharsHash(coreText);
  const extraChunkTexts = partitionExtraCharacters(extraList.join(''), {
    charFrequencies,
    chunkSize: extraChunkSize,
  });
  const expectedChunkHashes = extraChunkTexts.map((txt) => computeCharsHash(txt));

  let editorial = null;
  let editorialExtra = null;
  let editorialChunks = [];
  let editorialChunksCss = null;
  let stale = false;

  const existingTotalHash =
    existingManifest?.editorial?.totalCharsHash ||
    existingManifest?.charsHash ||
    existingManifest?.editorial?.charsHash ||
    '';
  const existingTotalCount =
    existingManifest?.editorial?.totalCharCount ??
    existingManifest?.expectedCharCount ??
    existingManifest?.editorial?.charCount ??
    0;

  const existingChunksMatch =
    expectedChunkHashes.length === 0
      ? (!existingManifest?.editorialChunks || existingManifest.editorialChunks.length === 0) &&
        !existingManifest?.editorialChunksCss
      : Array.isArray(existingManifest?.editorialChunks) &&
        existingManifest.editorialChunks.length === expectedChunkHashes.length &&
        existingManifest.editorialChunks.every(
          (chunk, idx) => chunk?.charsHash === expectedChunkHashes[idx]
        ) &&
        Boolean(existingManifest?.editorialChunksCss?.url);

  const reusableExisting =
    existingManifest?.strategy === FONT_SUBSET_STRATEGY &&
    Boolean(existingManifest?.editorial) &&
    existingTotalHash === charsHash &&
    existingTotalCount === charCount &&
    existingManifest.editorial.charsHash === coreCharsHash &&
    existingChunksMatch;

  const retainExistingAssets = () => {
    editorial = existingManifest.editorial;
    editorialExtra = existingManifest.editorialExtra || null;
    editorialChunks = Array.isArray(existingManifest.editorialChunks)
      ? existingManifest.editorialChunks
      : [];
    editorialChunksCss = existingManifest.editorialChunksCss || null;
    if (editorial?.url) {
      keepFiles.add(path.basename(editorial.url.split('?')[0]));
    }
    if (editorialExtra?.url) {
      keepFiles.add(path.basename(editorialExtra.url.split('?')[0]));
    }
    for (const chunk of editorialChunks) {
      if (chunk?.url) {
        keepFiles.add(path.basename(chunk.url.split('?')[0]));
      }
    }
    if (editorialChunksCss?.url) {
      keepFiles.add(path.basename(editorialChunksCss.url.split('?')[0]));
    }
  };

  if (reusableExisting) {
    retainExistingAssets();
  } else if (editorialFontSource && fs.existsSync(editorialFontSource)) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-font-'));
    const allCharsFile = path.join(tmpDir, 'all.txt');
    const coreCharsFile = path.join(tmpDir, 'core.txt');
    const tmpCoreWoff2 = path.join(tmpDir, 'core.woff2');
    const specFile = path.join(tmpDir, 'spec.json');
    try {
      fs.writeFileSync(allCharsFile, allCharText, 'utf8');
      fs.writeFileSync(coreCharsFile, coreText, 'utf8');
      const outputs = [{ charsFile: coreCharsFile, outWoff2: tmpCoreWoff2 }];
      const chunkTmpSpecs = extraChunkTexts.map((txt, idx) => {
        const pad = String(idx + 1).padStart(2, '0');
        const cFile = path.join(tmpDir, `p${pad}.txt`);
        const wFile = path.join(tmpDir, `p${pad}.woff2`);
        fs.writeFileSync(cFile, txt, 'utf8');
        outputs.push({ charsFile: cFile, outWoff2: wFile });
        return { index: idx + 1, pad, text: txt, charsHash: expectedChunkHashes[idx], wFile };
      });

      fs.writeFileSync(
        specFile,
        JSON.stringify({
          srcFont: editorialFontSource,
          workDir: tmpDir,
          allCharsFile,
          staticWeight: STATIC_INSTANCE_WEIGHT,
          outputs,
        }),
        'utf8'
      );

      const pyCandidates = Array.from(new Set([pythonPath, 'python'].filter(Boolean)));
      let subsetOk = false;
      let lastError = null;
      for (const py of pyCandidates) {
        try {
          execFileSync(py, ['-c', PYTHON_STATIC_CHUNKS_SUBSET_SCRIPT, specFile], {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'pipe'],
          });
          const hasCore = fs.existsSync(tmpCoreWoff2) && fs.statSync(tmpCoreWoff2).size > 0;
          const hasAllChunks = chunkTmpSpecs.every(
            (item) => fs.existsSync(item.wFile) && fs.statSync(item.wFile).size > 0
          );
          if (hasCore && hasAllChunks) {
            subsetOk = true;
            break;
          }
        } catch (err) {
          lastError = err;
        }
      }

      if (subsetOk) {
        const coreBuf = fs.readFileSync(tmpCoreWoff2);
        const coreHash = shortBufferHash(coreBuf);
        const srcBase = path.basename(editorialFontSource).toLowerCase();
        const isNotoSerif = srcBase.includes('notoserifsc');
        const filePrefix = isNotoSerif ? 'noto-serif-sc' : 'lxgw-wenkai';
        const family = isNotoSerif ? 'Noto Serif SC' : 'LXGW WenKai Screen';
        const hasExtraChunks = chunkTmpSpecs.length > 0;
        const coreFileName = hasExtraChunks
          ? `${filePrefix}-core.${coreHash}.woff2`
          : `${filePrefix}.${coreHash}.woff2`;
        fs.writeFileSync(path.join(outFontsDir, coreFileName), coreBuf);
        keepFiles.add(coreFileName);

        editorial = {
          family,
          weight: '200 900',
          url: `/fonts/${coreFileName}`,
          bytes: coreBuf.length,
          charCount: effectiveCoreList.length,
          charsHash: coreCharsHash,
          totalCharCount: charCount,
          totalCharsHash: charsHash,
          instancedWeight: STATIC_INSTANCE_WEIGHT,
          ...(hasExtraChunks ? { unicodeRange: buildUnicodeRangeCss(coreText) } : {}),
        };

        editorialChunks = [];
        for (const item of chunkTmpSpecs) {
          const chunkBuf = fs.readFileSync(item.wFile);
          const chunkHash = shortBufferHash(chunkBuf);
          const chunkFileName = `${filePrefix}-p${item.pad}.${chunkHash}.woff2`;
          fs.writeFileSync(path.join(outFontsDir, chunkFileName), chunkBuf);
          keepFiles.add(chunkFileName);
          editorialChunks.push({
            index: item.index,
            family,
            weight: '200 900',
            url: `/fonts/${chunkFileName}`,
            bytes: chunkBuf.length,
            charCount: Array.from(item.text).length,
            charsHash: item.charsHash,
            instancedWeight: STATIC_INSTANCE_WEIGHT,
            unicodeRange: buildUnicodeRangeCss(item.text),
          });
        }

        if (editorialChunks.length > 0) {
          const cssText = buildEditorialChunksCss(editorialChunks);
          const cssBuf = Buffer.from(cssText, 'utf8');
          const cssHash = shortBufferHash(cssBuf);
          const cssFileName = `editorial-chunks.${cssHash}.css`;
          fs.writeFileSync(path.join(outFontsDir, cssFileName), cssBuf);
          keepFiles.add(cssFileName);
          editorialChunksCss = {
            url: `/fonts/${cssFileName}`,
            bytes: cssBuf.length,
            chunkCount: editorialChunks.length,
          };
        }
      } else if (existingManifest?.editorial) {
        retainExistingAssets();
        stale =
          existingManifest.strategy !== FONT_SUBSET_STRATEGY ||
          existingTotalHash !== charsHash ||
          existingTotalCount !== charCount;
        warn(
          stale
            ? `警告：字体子集已过期（当前 ${existingTotalCount} 字，全站现需 ${charCount} 字），部署前请在含 fontTools 环境中重跑 sync-site.mjs：${lastError?.message || 'fontTools 不可用'}`
            : `字体子集化跳过，沿用已有自托管子集：${lastError?.message || 'fontTools 不可用'}`
        );
      } else {
        stale = true;
        warn(`字体子集化失败，前端将回退 CDN 单套字体：${lastError?.message || 'fontTools 不可用'}`);
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  } else if (existingManifest?.editorial) {
    retainExistingAssets();
    stale =
      existingManifest.strategy !== FONT_SUBSET_STRATEGY ||
      existingTotalHash !== charsHash ||
      existingTotalCount !== charCount;
  }

  for (const name of fs.readdirSync(outFontsDir)) {
    if (!keepFiles.has(name) && (name.endsWith('.woff2') || name.endsWith('.css'))) {
      fs.rmSync(path.join(outFontsDir, name), { force: true });
    }
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    strategy: FONT_SUBSET_STRATEGY,
    charsHash,
    expectedCharCount: charCount,
    coreCharsHash,
    expectedCoreCharCount: effectiveCoreList.length,
    stale,
    editorial,
    editorialExtra,
    editorialChunks,
    editorialChunksCss,
    editorialLatin,
    mono,
  };
  fs.writeFileSync(path.join(outFontsDir, 'manifest.json'), JSON.stringify(manifest), 'utf8');
  return manifest;
}
