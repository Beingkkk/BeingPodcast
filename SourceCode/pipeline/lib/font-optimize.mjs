import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CONFIG_DIR, WEB_DIR, resolveTtsPython } from './paths.mjs';

const FONT_SUBSET_STRATEGY = 'static-split-v2';
const STATIC_INSTANCE_WEIGHT = 400;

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

const PYTHON_STATIC_SPLIT_SUBSET_SCRIPT = `
import os
import sys
from fontTools.subset import main as subset_main
from fontTools.ttLib import TTFont

src_font = sys.argv[1]
work_dir = sys.argv[2]
all_chars_file = sys.argv[3]
core_chars_file = sys.argv[4]
core_out_woff2 = sys.argv[5]
extra_chars_file = sys.argv[6] if len(sys.argv) > 6 else ""
extra_out_woff2 = sys.argv[7] if len(sys.argv) > 7 else ""
static_weight = int(sys.argv[8]) if len(sys.argv) > 8 else 400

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

# 3. 分别打包首屏核心 WOFF2 与按需正文扩展 WOFF2
subset_main([
    static_ttf,
    f"--text-file={core_chars_file}",
    "--flavor=woff2",
    f"--output-file={core_out_woff2}",
    "--layout-features=*",
    "--no-hinting",
    "--desubroutinize",
])

if extra_chars_file and extra_out_woff2 and os.path.exists(extra_chars_file):
    with open(extra_chars_file, "r", encoding="utf-8") as fh:
        extra_text = fh.read()
    if extra_text:
        subset_main([
            static_ttf,
            f"--text-file={extra_chars_file}",
            "--flavor=woff2",
            f"--output-file={extra_out_woff2}",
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

function addStringChars(set, text) {
  if (typeof text !== 'string' || !text) return;
  for (const ch of text) {
    if ((ch.codePointAt(0) || 0) >= 0x20) {
      set.add(ch);
    }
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

function addUiCharsFromText(content, set) {
  const stripped = stripSourceComments(content);
  for (const ch of stripped) {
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

function walkUiSourceChars(dir, set) {
  if (!dir || !fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkUiSourceChars(full, set);
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      addUiCharsFromText(fs.readFileSync(full, 'utf8'), set);
    }
  }
}

function extractSignatureLyricLine(ep) {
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

/**
 * Collect the compact character set needed to render the initial homepage and
 * gallery chrome cleanly without waiting for full episode transcripts/lyrics.
 */
export function collectCoreSiteCharacters({
  catalog,
  webSrcDir = path.join(WEB_DIR, 'src'),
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
    for (const ep of catalog.episodes || []) {
      addStringChars(chars, ep.title);
      addStringChars(chars, ep.themeSong?.title);
      addStringChars(chars, extractSignatureLyricLine(ep));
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
 * Collect every unique character needed across the catalog, episode transcripts,
 * and UI source files (comments stripped) so the build-time editorial font subset
 * covers 100% of rendered text.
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
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Generate self-hosted, content-hashed WOFF2 font assets under public/fonts/
 * and emit manifest.json consumed by Vite to inline @font-face rules at build time.
 * Splits Chinese editorial glyphs into a compact preloaded core chunk and a lazy
 * unicode-range extra chunk (never preloaded), instancing variable fonts to static
 * outlines to slash mobile download size.
 */
export function buildWebFonts({
  outFontsDir,
  chars,
  coreChars,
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
  const extraText = extraList.join('');
  const coreCharsHash = computeCharsHash(coreText);
  const extraCharsHash = extraText ? computeCharsHash(extraText) : '';

  let editorial = null;
  let editorialExtra = null;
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

  const reusableExisting =
    existingManifest?.strategy === FONT_SUBSET_STRATEGY &&
    Boolean(existingManifest?.editorial) &&
    existingTotalHash === charsHash &&
    existingTotalCount === charCount &&
    existingManifest.editorial.charsHash === coreCharsHash &&
    (extraText
      ? Boolean(existingManifest.editorialExtra) &&
        existingManifest.editorialExtra.charsHash === extraCharsHash
      : !existingManifest.editorialExtra);

  if (reusableExisting) {
    editorial = existingManifest.editorial;
    editorialExtra = existingManifest.editorialExtra || null;
    keepFiles.add(path.basename(editorial.url.split('?')[0]));
    if (editorialExtra?.url) {
      keepFiles.add(path.basename(editorialExtra.url.split('?')[0]));
    }
  } else if (editorialFontSource && fs.existsSync(editorialFontSource)) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'being-podcast-font-'));
    const allCharsFile = path.join(tmpDir, 'all.txt');
    const coreCharsFile = path.join(tmpDir, 'core.txt');
    const extraCharsFile = path.join(tmpDir, 'extra.txt');
    const tmpCoreWoff2 = path.join(tmpDir, 'core.woff2');
    const tmpExtraWoff2 = path.join(tmpDir, 'extra.woff2');
    try {
      fs.writeFileSync(allCharsFile, allCharText, 'utf8');
      fs.writeFileSync(coreCharsFile, coreText, 'utf8');
      if (extraText) {
        fs.writeFileSync(extraCharsFile, extraText, 'utf8');
      }

      const pyCandidates = Array.from(new Set([pythonPath, 'python'].filter(Boolean)));
      let subsetOk = false;
      let lastError = null;
      for (const py of pyCandidates) {
        try {
          execFileSync(
            py,
            [
              '-c',
              PYTHON_STATIC_SPLIT_SUBSET_SCRIPT,
              editorialFontSource,
              tmpDir,
              allCharsFile,
              coreCharsFile,
              tmpCoreWoff2,
              extraText ? extraCharsFile : '',
              extraText ? tmpExtraWoff2 : '',
              String(STATIC_INSTANCE_WEIGHT),
            ],
            {
              encoding: 'utf8',
              stdio: ['ignore', 'pipe', 'pipe'],
            }
          );
          const hasCore = fs.existsSync(tmpCoreWoff2) && fs.statSync(tmpCoreWoff2).size > 0;
          const hasExtra =
            !extraText || (fs.existsSync(tmpExtraWoff2) && fs.statSync(tmpExtraWoff2).size > 0);
          if (hasCore && hasExtra) {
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
        const coreFileName = extraText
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
          ...(extraText ? { unicodeRange: buildUnicodeRangeCss(coreText) } : {}),
        };

        if (extraText) {
          const extraBuf = fs.readFileSync(tmpExtraWoff2);
          const extraHash = shortBufferHash(extraBuf);
          const extraFileName = `${filePrefix}-extra.${extraHash}.woff2`;
          fs.writeFileSync(path.join(outFontsDir, extraFileName), extraBuf);
          keepFiles.add(extraFileName);
          editorialExtra = {
            family,
            weight: '200 900',
            url: `/fonts/${extraFileName}`,
            bytes: extraBuf.length,
            charCount: extraList.length,
            charsHash: extraCharsHash,
            instancedWeight: STATIC_INSTANCE_WEIGHT,
            unicodeRange: buildUnicodeRangeCss(extraText),
          };
        }
      } else if (existingManifest?.editorial) {
        editorial = existingManifest.editorial;
        editorialExtra = existingManifest.editorialExtra || null;
        keepFiles.add(path.basename(editorial.url.split('?')[0]));
        if (editorialExtra?.url) {
          keepFiles.add(path.basename(editorialExtra.url.split('?')[0]));
        }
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
    editorial = existingManifest.editorial;
    editorialExtra = existingManifest.editorialExtra || null;
    keepFiles.add(path.basename(editorial.url.split('?')[0]));
    if (editorialExtra?.url) {
      keepFiles.add(path.basename(editorialExtra.url.split('?')[0]));
    }
    stale =
      existingManifest.strategy !== FONT_SUBSET_STRATEGY ||
      existingTotalHash !== charsHash ||
      existingTotalCount !== charCount;
  }

  for (const name of fs.readdirSync(outFontsDir)) {
    if (!keepFiles.has(name) && name.endsWith('.woff2')) {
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
    editorialLatin,
    mono,
  };
  fs.writeFileSync(path.join(outFontsDir, 'manifest.json'), JSON.stringify(manifest), 'utf8');
  return manifest;
}
