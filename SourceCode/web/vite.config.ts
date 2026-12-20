import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite';

interface FontManifest {
  editorial?: {
    family: string;
    weight?: string | number;
    url: string;
    bytes?: number;
    charCount?: number;
  } | null;
  editorialLatin?: Array<{
    family: string;
    weight: string | number;
    url: string;
    bytes?: number;
    unicodeRange?: string;
    sizeAdjust?: string;
    ascentOverride?: string;
    descentOverride?: string;
  }>;
  mono?: Array<{
    family: string;
    weight: number;
    url: string;
    bytes?: number;
  }>;
}

interface CatalogBootstrap {
  episodes?: Array<{
    episodeNumber?: number;
    publishedAt?: string;
    coverUrl?: string;
    transcriptUrl?: string;
  }>;
}

function readJsonSafe<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

function computeFileHash8(filePath: string): string {
  try {
    if (!fs.existsSync(filePath)) return '';
    return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 8);
  } catch {
    return '';
  }
}

function podcastPreloadAndFontsPlugin(catalogVersion: string): Plugin {
  const publicDir = path.resolve(__dirname, 'public');

  return {
    name: 'podcast-preload-and-fonts',
    transformIndexHtml(html) {
      const tags: HtmlTagDescriptor[] = [];

      const catalogPreloadHref = catalogVersion
        ? `/data/catalog.json?v=${catalogVersion}`
        : '/data/catalog.json';
      tags.push({
        tag: 'link',
        attrs: {
          rel: 'preload',
          href: catalogPreloadHref,
          as: 'fetch',
          crossorigin: 'anonymous',
        },
        injectTo: 'head',
      });

      const fontManifest = readJsonSafe<FontManifest>(path.join(publicDir, 'fonts', 'manifest.json'));
      if (fontManifest) {
        const cssRules: string[] = [];
        for (const m of fontManifest.mono || []) {
          cssRules.push(
            `@font-face{font-family:"${m.family}";font-style:normal;font-weight:${m.weight};font-display:swap;src:url("${m.url}") format("woff2");}`
          );
        }
        for (const [idx, lat] of (fontManifest.editorialLatin || []).entries()) {
          const extras = [
            lat.unicodeRange ? `unicode-range:${lat.unicodeRange};` : '',
            lat.sizeAdjust ? `size-adjust:${lat.sizeAdjust};` : '',
            lat.ascentOverride ? `ascent-override:${lat.ascentOverride};` : '',
            lat.descentOverride ? `descent-override:${lat.descentOverride};` : '',
          ].join('');
          cssRules.push(
            `@font-face{font-family:"${lat.family}";font-style:normal;font-weight:${lat.weight};font-display:swap;${extras}src:url("${lat.url}") format("woff2");}`
          );
          if (idx === 0) {
            tags.push({
              tag: 'link',
              attrs: {
                rel: 'preload',
                href: lat.url,
                as: 'font',
                type: 'font/woff2',
                crossorigin: 'anonymous',
              },
              injectTo: 'head',
            });
          }
        }
        if (fontManifest.editorial?.url) {
          const weightVal = fontManifest.editorial.weight || '400';
          cssRules.push(
            `@font-face{font-family:"${fontManifest.editorial.family}";font-style:normal;font-weight:${weightVal};font-display:swap;src:url("${fontManifest.editorial.url}") format("woff2");}`
          );
          tags.push({
            tag: 'link',
            attrs: {
              rel: 'preload',
              href: fontManifest.editorial.url,
              as: 'font',
              type: 'font/woff2',
              crossorigin: 'anonymous',
            },
            injectTo: 'head',
          });
        }
        if (cssRules.length > 0) {
          tags.push({
            tag: 'style',
            attrs: {
              'data-self-hosted-fonts': fontManifest.editorial?.url ? 'full' : 'partial',
            },
            children: cssRules.join(''),
            injectTo: 'head',
          });
        }
      }

      const catalog = readJsonSafe<CatalogBootstrap>(path.join(publicDir, 'data', 'catalog.json'));
      const orderedEpisodes = (catalog?.episodes || [])
        .slice()
        .sort((a, b) => {
          const numDiff = (a.episodeNumber || 0) - (b.episodeNumber || 0);
          if (numDiff !== 0) return numDiff;
          return (a.publishedAt || '').localeCompare(b.publishedAt || '');
        });
      // 首页默认首屏聚焦最新一期（正序末篇），精准预加载当前展示封面而非第 01 篇
      const initialFocusCover = orderedEpisodes[orderedEpisodes.length - 1]?.coverUrl;
      if (initialFocusCover) {
        const isWebp = /\.webp(\?|$)/i.test(initialFocusCover);
        tags.push({
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: initialFocusCover,
            as: 'image',
            ...(isWebp ? { type: 'image/webp' } : {}),
            fetchpriority: 'high',
          },
          injectTo: 'head',
        });
      }

      return { html, tags };
    },
    closeBundle() {
      // 在静态资源子目录写入最小 404.html：保留根目录 Cloudflare Pages 原生 SPA 路由，
      // 同时确保缺失的旧哈希 JS/CSS/字体/媒体返回真正 404 而非 200 text/html 污染 immutable 缓存。
      const distDir = path.resolve(__dirname, 'dist');
      const assetNotFoundHtml = '<!doctype html><meta charset="utf-8"><title>404 Not Found</title>Not Found\n';
      for (const subDir of ['assets', 'fonts', 'media']) {
        const targetDir = path.join(distDir, subDir);
        if (fs.existsSync(targetDir) && fs.statSync(targetDir).isDirectory()) {
          fs.writeFileSync(path.join(targetDir, '404.html'), assetNotFoundHtml, 'utf8');
        }
      }
      // 剔除仅供构建期读取的字体清单，不对外暴露也不命中 /fonts/* immutable 缓存
      const distFontManifest = path.join(distDir, 'fonts', 'manifest.json');
      if (fs.existsSync(distFontManifest)) {
        fs.rmSync(distFontManifest, { force: true });
      }
    },
  };
}

export default defineConfig(() => {
  const publicDir = path.resolve(__dirname, 'public');
  const catalogVersion = computeFileHash8(path.join(publicDir, 'data', 'catalog.json'));

  return {
    define: {
      __CATALOG_VERSION__: JSON.stringify(catalogVersion),
    },
    plugins: [react(), tailwindcss(), podcastPreloadAndFontsPlugin(catalogVersion)],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/react-router') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'react-vendor';
            }
            if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) {
              return 'motion-vendor';
            }
          },
        },
      },
    },
    server: {
      port: 24200,
      strictPort: false,
    },
    preview: {
      port: 24201,
      strictPort: false,
    },
  };
});
