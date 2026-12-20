import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectSiteCharacters, computeCharsHash } from './font-optimize.mjs';
import { CONFIG_DIR, EPISODES_DIR, WEB_DIR, WEB_PUBLIC_DIR, readJson } from './paths.mjs';

const CF_PAGES_MAX_FILE_BYTES = 25 * 1024 * 1024;
const COVER_MAX_BYTES = 260 * 1024;
const COVER_SM_MAX_BYTES = 110 * 1024;
const CORE_FONT_MAX_BYTES = 120 * 1024;
const TOTAL_EDITORIAL_FONT_MAX_BYTES = 320 * 1024;
const NARRATION_MAX_KBPS = 96;
const THEME_SONG_MAX_KBPS = 144;
const RESERVED_CF_PROJECT = 'being-site';

function shortFileHash8(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 8);
}

/**
 * Parse a Cloudflare Pages `_headers` file into ordered rule blocks and validate
 * cache layering + `! Cache-Control` detach rules so narrow rules never get
 * comma-merged with broader `immutable` / long-lived rules.
 */
export function validateHeadersContent(headersText) {
  const errors = [];
  const raw = String(headersText || '');
  if (!raw.trim()) {
    return { ok: false, errors: ['_headers 内容为空'] };
  }

  // Cloudflare Pages requires a single space after `!` when detaching a header (error 100324 otherwise)
  const lines = raw.split(/\r?\n/);
  const blocks = [];
  let current = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (!/^\s/.test(line)) {
      current = { pattern: trimmed, headers: [], detached: [], line: i + 1 };
      blocks.push(current);
      continue;
    }

    if (!current) {
      errors.push(`_headers 第 ${i + 1} 行缺少路径规则头：${trimmed}`);
      continue;
    }

    if (trimmed.startsWith('!')) {
      if (!/^!\s+\S/.test(trimmed)) {
        errors.push(`_headers 第 ${i + 1} 行剥离语法缺少空格（会触发 Cloudflare 400 / 100324）：${trimmed}`);
      } else {
        current.detached.push(trimmed.slice(1).trim().toLowerCase());
      }
      continue;
    }

    const sepIdx = trimmed.indexOf(':');
    if (sepIdx <= 0) {
      errors.push(`_headers 第 ${i + 1} 行格式非法：${trimmed}`);
      continue;
    }
    const name = trimmed.slice(0, sepIdx).trim().toLowerCase();
    const value = trimmed.slice(sepIdx + 1).trim();
    current.headers.push({ name, value, line: i + 1 });
  }

  const findBlockIndex = (pattern) => blocks.findIndex((b) => b.pattern === pattern);
  const getCacheValues = (block) =>
    block ? block.headers.filter((h) => h.name === 'cache-control').map((h) => h.value) : [];

  const rootIdx = findBlockIndex('/*');
  if (rootIdx !== 0) {
    errors.push('_headers 首条规则必须为 `/*`，统一兜底所有 SPA 路由的 Cache-Control');
  } else {
    const rootCc = getCacheValues(blocks[rootIdx]).join(', ');
    if (!/max-age=0/i.test(rootCc) || !/must-revalidate/i.test(rootCc)) {
      errors.push(`_headers 顶层 /* 必须包含 max-age=0 与 must-revalidate（当前：${rootCc || '无'}）`);
    }
  }

  // 所有后续覆写 Cache-Control 的块都必须先写 `! Cache-Control`，彻底杜绝 Cloudflare 逗号拼接污染
  for (let i = 1; i < blocks.length; i += 1) {
    const b = blocks[i];
    const ccVals = getCacheValues(b);
    if (ccVals.length > 0 && !b.detached.includes('cache-control')) {
      errors.push(`_headers 规则 ${b.pattern}（第 ${b.line} 行）设置 Cache-Control 前缺少 \`! Cache-Control\`，会导致与上层规则逗号拼接`);
    }
  }

  const dataIdx = findBlockIndex('/data/*');
  if (dataIdx < 0) {
    errors.push('_headers 缺少 /data/* 规则');
  } else {
    const cc = getCacheValues(blocks[dataIdx]).join(', ');
    if (!/max-age=0/i.test(cc) || !/must-revalidate/i.test(cc)) {
      errors.push(`/data/* 必须使用 max-age=0, must-revalidate（当前：${cc || '无'}）`);
    }
  }

  const rssIdx = findBlockIndex('/rss.xml');
  if (rssIdx < 0) {
    errors.push('_headers 缺少 /rss.xml 缓存规则');
  }

  for (const sub of ['assets', 'fonts', 'media']) {
    const wildIdx = findBlockIndex(`/${sub}/*`);
    const notFoundIdx = findBlockIndex(`/${sub}/404.html`);
    if (wildIdx < 0) {
      errors.push(`_headers 缺少 /${sub}/* 规则`);
    }
    if (notFoundIdx < 0) {
      errors.push(`_headers 缺少 /${sub}/404.html 规则`);
    } else {
      if (wildIdx >= 0 && notFoundIdx < wildIdx) {
        errors.push(`_headers 中 /${sub}/404.html 必须位于 /${sub}/* 之后才能覆盖`);
      }
      const cc = getCacheValues(blocks[notFoundIdx]).join(', ');
      if (!/no-store/i.test(cc)) {
        errors.push(`_headers 中 /${sub}/404.html 必须配置 Cache-Control: no-store（当前：${cc || '无'}）`);
      }
    }
  }

  const mediaMp4Idx = findBlockIndex('/media/*.mp4');
  if (mediaMp4Idx < 0) {
    errors.push('_headers 缺少 /media/*.mp4 规则（须以 `! Content-Type` + `Content-Type: audio/mp4` 声明音频型 MP4）');
  } else {
    const mp4Block = blocks[mediaMp4Idx];
    const ctVals = mp4Block.headers.filter((h) => h.name === 'content-type').map((h) => h.value);
    if (!mp4Block.detached.includes('content-type') || !ctVals.some((v) => /^audio\/mp4\b/i.test(v))) {
      errors.push('_headers 中 /media/*.mp4 必须同时包含 `! Content-Type` 与 `Content-Type: audio/mp4`');
    }
  }

  return { ok: errors.length === 0, errors };
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function parseVersionedPath(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return { pathOnly: '', version: '', isExternal: false };
  const isExternal = /^https?:\/\//i.test(rawUrl);
  try {
    const u = new URL(rawUrl, 'https://local.invalid');
    return {
      pathOnly: u.pathname,
      version: u.searchParams.get('v') || '',
      isExternal,
    };
  } catch {
    return { pathOnly: rawUrl, version: '', isExternal };
  }
}

/**
 * Run all pre-deploy architecture gates against the built `dist/` and `public/` outputs.
 * Fails fast on any regression that could reintroduce stale caches, black-screen 404s,
 * oversized audio bitrates, bloated/incomplete fonts, oversized Pages uploads, or deploys
 * to the reserved main site.
 */
export function runDeployPreflight({
  distDir = path.join(WEB_DIR, 'dist'),
  publicDir = WEB_PUBLIC_DIR,
  site = readJson(path.join(CONFIG_DIR, 'site.json')),
  episodesDir = EPISODES_DIR,
  webSrcDir = path.join(WEB_DIR, 'src'),
  checkFontCoverage = true,
} = {}) {
  const errors = [];
  const warnings = [];

  // 1. Cloudflare Pages 项目名防误发保护
  if (!site?.cfProject) {
    errors.push('site.json 缺少 cfProject 配置');
  } else if (String(site.cfProject).trim().toLowerCase() === RESERVED_CF_PROJECT) {
    errors.push(`禁止部署至保留主站项目 "${RESERVED_CF_PROJECT}"`);
  }

  if (!fs.existsSync(distDir) || !fs.statSync(distDir).isDirectory()) {
    return { ok: false, errors: [...errors, `构建产物目录不存在：${distDir}`], warnings };
  }

  // 2. SPA 原生回落与子目录真 404 校验
  if (fs.existsSync(path.join(distDir, '404.html'))) {
    errors.push('dist 根目录不得存在 404.html，否则会破坏 Cloudflare Pages 原生 SPA 路由回落');
  }
  for (const sub of ['assets', 'fonts', 'media']) {
    const p = path.join(distDir, sub, '404.html');
    if (!fs.existsSync(p)) {
      errors.push(`缺少静态资源真 404 兜底文件：dist/${sub}/404.html`);
    }
  }

  // 3. 构建中间文件不对外暴露
  if (fs.existsSync(path.join(distDir, 'fonts', 'manifest.json'))) {
    errors.push('dist/fonts/manifest.json 不应发布至线上（会命中 /fonts/* immutable 缓存）');
  }

  // 4. _headers 规则与防叠加语法校验
  const distHeadersPath = path.join(distDir, '_headers');
  if (!fs.existsSync(distHeadersPath)) {
    errors.push('构建产物缺少 dist/_headers');
  } else {
    const headerCheck = validateHeadersContent(fs.readFileSync(distHeadersPath, 'utf8'));
    if (!headerCheck.ok) {
      errors.push(...headerCheck.errors);
    }
  }

  // 5. catalog.json 存在性、版本号与媒体强版本校验
  const distCatalogPath = path.join(distDir, 'data', 'catalog.json');
  let catalog = null;
  let catalogHash = '';
  if (!fs.existsSync(distCatalogPath)) {
    errors.push('构建产物缺少 dist/data/catalog.json');
  } else {
    catalogHash = shortFileHash8(distCatalogPath);
    try {
      catalog = JSON.parse(fs.readFileSync(distCatalogPath, 'utf8'));
    } catch (err) {
      errors.push(`dist/data/catalog.json 解析失败：${err.message}`);
    }
  }

  // 6. index.html 零外域字体 CDN + 带版本号 catalog 预加载 + 同步校验
  const distIndexPath = path.join(distDir, 'index.html');
  let distIndexHtml = '';
  if (!fs.existsSync(distIndexPath)) {
    errors.push('构建产物缺少 dist/index.html');
  } else {
    distIndexHtml = fs.readFileSync(distIndexPath, 'utf8');
    if (/fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net/i.test(distIndexHtml)) {
      errors.push('dist/index.html 包含外域字体 CDN 引用，违反零外链基线');
    }
    if (!distIndexHtml.includes('data-self-hosted-fonts="full"')) {
      errors.push('dist/index.html 缺少完整自托管字体声明 data-self-hosted-fonts="full"');
    }
    if (/IBM Plex Mono/i.test(distIndexHtml)) {
      errors.push('dist/index.html 仍包含已废弃的 IBM Plex Mono 冗余 @font-face');
    }
    if (catalogHash) {
      const expectedPreload = `/data/catalog.json?v=${catalogHash}`;
      if (!distIndexHtml.includes(expectedPreload)) {
        errors.push(`dist/index.html 缺少与当前 catalog.json 匹配的预加载指纹：${expectedPreload}`);
      }
      const distAssetsDir = path.join(distDir, 'assets');
      const entryJsFiles = fs.existsSync(distAssetsDir)
        ? fs.readdirSync(distAssetsDir).filter((f) => /^index-.*\.js$/.test(f))
        : [];
      const hasMatchingBundle = entryJsFiles.some((f) =>
        fs.readFileSync(path.join(distAssetsDir, f), 'utf8').includes(catalogHash)
      );
      if (entryJsFiles.length === 0 || !hasMatchingBundle) {
        errors.push(`入口 JS bundle 未包含当前 catalog 版本指纹 ${catalogHash}，请先重新执行构建`);
      }
    }
  }

  if (catalog) {
    const episodes = Array.isArray(catalog.episodes) ? catalog.episodes : [];
    if (episodes.length === 0) {
      errors.push('dist/data/catalog.json 不包含任何可发布单集');
    }

    for (const ep of episodes) {
      const mediaFields = [
        ['audioUrl', ep.audioUrl, true],
        ['coverSmUrl', ep.coverSmUrl, false],
        ['coverUrl', ep.coverUrl, false],
        ['coverHdUrl', ep.coverHdUrl, false],
        ['transcriptUrl', ep.transcriptUrl, true],
        ['themeSong.audioUrl', ep.themeSong?.audioUrl, false],
      ];

      for (const [label, rawUrl, required] of mediaFields) {
        if (!rawUrl) {
          if (required) errors.push(`单集 ${ep.slug} 缺少必填字段 ${label}`);
          continue;
        }
        const { pathOnly, version, isExternal } = parseVersionedPath(rawUrl);
        if (!/^[0-9a-f]{8}$/.test(version)) {
          errors.push(`单集 ${ep.slug} 的 ${label} 缺少 8 位内容哈希版本号 (?v=xxxxxxxx)：${rawUrl}`);
        }
        if (!isExternal && pathOnly.startsWith('/')) {
          const localAssetPath = path.join(distDir, pathOnly.replace(/^\/+/, ''));
          if (!fs.existsSync(localAssetPath)) {
            errors.push(`单集 ${ep.slug} 的 ${label} 指向不存在的构建产物：${pathOnly}`);
          } else {
            if (/^[0-9a-f]{8}$/.test(version)) {
              const actual = shortFileHash8(localAssetPath);
              if (actual !== version) {
                errors.push(
                  `单集 ${ep.slug} 的 ${label} 版本号与实际文件哈希不一致（URL=${version}，实测=${actual}）`
                );
              }
            }
            const bytes = fs.statSync(localAssetPath).size;
            if (label === 'coverUrl' && /\.webp$/i.test(pathOnly)) {
              if (bytes > COVER_MAX_BYTES) {
                errors.push(
                  `单集 ${ep.slug} 桌面封面超过 260 KB 红线（实测 ${Math.round(bytes / 1024)} KB）`
                );
              }
              if (
                bytes > 256 &&
                (!Array.isArray(ep.coverPalette?.primary) ||
                  ep.coverPalette.primary.length !== 3 ||
                  !Array.isArray(ep.coverPalette?.secondary) ||
                  ep.coverPalette.secondary.length !== 3)
              ) {
                errors.push(`单集 ${ep.slug} 缺少预计算 coverPalette（请执行完整 sync-site.mjs）`);
              }
            }
            if (label === 'coverSmUrl' && /\.webp$/i.test(pathOnly) && bytes > COVER_SM_MAX_BYTES) {
              errors.push(
                `单集 ${ep.slug} 移动端小封面超过 110 KB 红线（实测 ${Math.round(bytes / 1024)} KB）`
              );
            }
            if ((label === 'audioUrl' || label === 'themeSong.audioUrl') && /\.m4a$/i.test(pathOnly)) {
              errors.push(
                `单集 ${ep.slug} 的 ${label} 使用了 .m4a 后缀（${pathOnly}）；Cloudflare CDN 默认不缓存 .m4a 会导致 DYNAMIC 且忽略 Range 206，必须改用音频型 .mp4（audio/mp4）或 .mp3`
              );
            }
            if (label === 'audioUrl' && bytes > 8192 && ep.durationSec > 0) {
              const avgKbps = (bytes * 8) / ep.durationSec / 1000;
              if (avgKbps > NARRATION_MAX_KBPS) {
                errors.push(
                  `单集 ${ep.slug} 朗读音频码率超标（实测 ${avgKbps.toFixed(1)} kbps，红线 <= ${NARRATION_MAX_KBPS} kbps），请确认 ffmpeg 可用并重跑 sync-site.mjs`
                );
              }
            }
            if (label === 'themeSong.audioUrl' && bytes > 8192 && ep.themeSong?.durationSec > 0) {
              const avgKbps = (bytes * 8) / ep.themeSong.durationSec / 1000;
              if (avgKbps > THEME_SONG_MAX_KBPS) {
                errors.push(
                  `单集 ${ep.slug} 原声曲音频码率超标（实测 ${avgKbps.toFixed(1)} kbps，红线 <= ${THEME_SONG_MAX_KBPS} kbps），请确认 ffmpeg 可用并重跑 sync-site.mjs`
                );
              }
            }
          }
        }
      }
    }
  }

  // 7. 字体子集完整性、体积预算与禁止预加载正文扩展包校验
  const publicFontManifestPath = path.join(publicDir, 'fonts', 'manifest.json');
  if (!fs.existsSync(publicFontManifestPath)) {
    errors.push(`缺少字体构建清单：${publicFontManifestPath}`);
  } else {
    try {
      const fm = JSON.parse(fs.readFileSync(publicFontManifestPath, 'utf8'));
      if (fm.stale) {
        errors.push(
          `自托管字体子集已标记过期（manifest charCount=${fm.editorial?.totalCharCount ?? fm.editorial?.charCount ?? 0}，期望=${fm.expectedCharCount ?? 0}），请在含 fontTools 环境下重跑 sync-site.mjs`
        );
      }
      let totalEditorialFontBytes = 0;
      if (!fm.editorial?.url) {
        errors.push('字体清单缺少自托管中文字体 editorial 项');
      } else {
        const woffFile = path.join(distDir, fm.editorial.url.replace(/^\/+/, ''));
        if (!fs.existsSync(woffFile)) {
          errors.push(`构建产物缺少中文字体文件：${fm.editorial.url}`);
        } else {
          const coreBytes = fs.statSync(woffFile).size;
          totalEditorialFontBytes += coreBytes;
          if (fm.editorialExtra?.url && coreBytes > CORE_FONT_MAX_BYTES) {
            errors.push(
              `首屏核心中文字体超过 120 KB 红线（实测 ${Math.round(coreBytes / 1024)} KB），请检查核心字符集是否掺入正文或注释`
            );
          }
        }
      }
      if (fm.editorialExtra?.url) {
        const extraFile = path.join(distDir, fm.editorialExtra.url.replace(/^\/+/, ''));
        if (!fs.existsSync(extraFile)) {
          errors.push(`构建产物缺少按需扩展中文字体文件：${fm.editorialExtra.url}`);
        } else {
          totalEditorialFontBytes += fs.statSync(extraFile).size;
        }
        const escapedExtraUrl = fm.editorialExtra.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const linkTags = distIndexHtml ? distIndexHtml.match(/<link\b[^>]*>/gi) || [] : [];
        if (
          linkTags.some(
            (tag) => /\brel=["']preload["']/i.test(tag) && new RegExp(escapedExtraUrl, 'i').test(tag)
          )
        ) {
          errors.push(`dist/index.html 不得预加载按需正文扩展字体包：${fm.editorialExtra.url}`);
        }
      }
      if (totalEditorialFontBytes > TOTAL_EDITORIAL_FONT_MAX_BYTES) {
        errors.push(
          `自托管中文字体总体积超过 320 KB 红线（实测 ${Math.round(totalEditorialFontBytes / 1024)} KB），请确认已静态固化字重而非打包完整可变字体`
        );
      }
      if (Array.isArray(fm.mono) && fm.mono.length > 0) {
        errors.push('字体清单仍包含已停用的 IBM Plex Mono 项，请重新运行 sync-site.mjs');
      }
      if (checkFontCoverage && catalog && fm.editorial) {
        const transcriptPaths = (catalog.episodes || []).map((ep) =>
          path.join(episodesDir, ep.slug, 'dist', 'transcript.json')
        );
        const liveChars = collectSiteCharacters({ catalog, transcriptPaths, webSrcDir });
        const liveHash = computeCharsHash(liveChars);
        const liveCount = Array.from(liveChars).length;
        const manifestHash = fm.editorial.totalCharsHash || fm.charsHash || fm.editorial.charsHash;
        const manifestCount = fm.editorial.totalCharCount ?? fm.expectedCharCount ?? fm.editorial.charCount;
        if (manifestHash !== liveHash || manifestCount !== liveCount) {
          errors.push(
            `中文字体子集落后于当前全站字符（已打包 ${manifestCount ?? 0} 字 / hash=${manifestHash || '无'}，当前需 ${liveCount} 字 / hash=${liveHash}），请重跑 sync-site.mjs 并重建`
          );
        }
      }
    } catch (err) {
      errors.push(`字体清单解析失败：${err.message}`);
    }
  }

  // 8. Cloudflare Pages 25 MiB 单文件体积红线
  for (const file of walkFiles(distDir)) {
    const size = fs.statSync(file).size;
    if (size > CF_PAGES_MAX_FILE_BYTES) {
      const rel = path.relative(distDir, file).replaceAll('\\', '/');
      errors.push(
        `文件 ${rel} 体积 ${(size / (1024 * 1024)).toFixed(2)} MiB 超过 Cloudflare Pages 25 MiB 上限`
      );
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      catalogHash,
      episodeCount: catalog?.episodes?.length ?? 0,
    },
  };
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  const result = runDeployPreflight();
  for (const w of result.warnings) {
    console.warn(`[preflight warn] ${w}`);
  }
  if (!result.ok) {
    console.error(`部署前架构门禁失败（共 ${result.errors.length} 项）：`);
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `部署前架构门禁全部通过（${result.stats.episodeCount} 期节目，catalog v=${result.stats.catalogHash}）`
  );
}
