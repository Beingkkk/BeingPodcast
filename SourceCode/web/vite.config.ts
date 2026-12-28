import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite';
// @ts-expect-error ESM pipeline helper consumed directly by Vite build & Node tests
import { injectCloudflareAnalytics, renderEpisodeStaticHtml } from '../pipeline/lib/episode-html.mjs';

interface EditorialFontChunk {
  index?: number;
  family: string;
  weight?: string | number;
  url: string;
  bytes?: number;
  charCount?: number;
  unicodeRange?: string;
}

interface FontManifest {
  editorial?: EditorialFontChunk | null;
  editorialExtra?: EditorialFontChunk | null;
  editorialChunks?: EditorialFontChunk[];
  editorialChunksCss?: {
    url: string;
    bytes?: number;
    chunkCount?: number;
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

interface CatalogSiteBootstrap {
  title?: string;
  enTitle?: string;
  description?: string;
  siteUrl?: string;
  cfAnalyticsToken?: string;
}

interface CatalogBootstrap {
  site?: CatalogSiteBootstrap;
  episodes?: Array<{
    slug?: string;
    episodeNumber?: number;
    title?: string;
    summary?: string;
    publishedAt?: string;
    coverUrl?: string;
    coverSmUrl?: string;
    ogImageUrl?: string;
    transcriptUrl?: string;
    themeSong?: {
      title?: string;
      signatureLine?: string;
    };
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

function podcastPreloadAndFontsPlugin(catalogVersion: string, isBuild: boolean): Plugin {
  const publicDir = path.resolve(__dirname, 'public');
  const siteConfigPath = path.resolve(__dirname, '..', 'config', 'site.json');

  return {
    name: 'podcast-preload-and-fonts',
    configurePreviewServer(server) {
      // Simulate Cloudflare Pages Pretty URLs locally so `/episode/<slug>` serves `dist/episode/<slug>.html`
      const distDir = path.resolve(__dirname, 'dist');
      server.middlewares.use((req, _res, next) => {
        const rawUrl = req.url || '';
        const [pathname, query] = rawUrl.split('?');
        const match = pathname.match(/^\/episode\/([A-Za-z0-9_-]+)\/?$/);
        if (match) {
          const flatHtmlPath = path.join(distDir, 'episode', `${match[1]}.html`);
          if (fs.existsSync(flatHtmlPath)) {
            req.url = `/episode/${match[1]}.html${query ? `?${query}` : ''}`;
          }
        }
        next();
      });
    },
    transformIndexHtml(html, ctx) {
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
          const rangeCss = fontManifest.editorial.unicodeRange
            ? `unicode-range:${fontManifest.editorial.unicodeRange};`
            : '';
          cssRules.push(
            `@font-face{font-family:"${fontManifest.editorial.family}";font-style:normal;font-weight:${weightVal};font-display:swap;${rangeCss}src:url("${fontManifest.editorial.url}") format("woff2");}`
          );
          // 仅预加载极轻的首屏核心子集，正文扩展包由浏览器按 unicode-range 惰性拉取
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
        if (fontManifest.editorialChunksCss?.url) {
          // 多片正文扩展字体声明外置为带指纹 CSS，以非阻塞方式接入，避免 index.html 随字库同步膨胀；
          // 严禁对任何扩展 WOFF2 切片输出 preload，由浏览器按 unicode-range 按需拉取
          tags.push({
            tag: 'link',
            attrs: {
              rel: 'stylesheet',
              href: fontManifest.editorialChunksCss.url,
              media: 'print',
              onload: "this.media='all'",
              'data-self-hosted-font-chunks': 'true',
            },
            injectTo: 'head',
          });
          tags.push({
            tag: 'noscript',
            children: `<link rel="stylesheet" href="${fontManifest.editorialChunksCss.url}">`,
            injectTo: 'head',
          });
        } else if (fontManifest.editorialExtra?.url) {
          const weightVal = fontManifest.editorialExtra.weight || '400';
          const rangeCss = fontManifest.editorialExtra.unicodeRange
            ? `unicode-range:${fontManifest.editorialExtra.unicodeRange};`
            : '';
          cssRules.push(
            `@font-face{font-family:"${fontManifest.editorialExtra.family}";font-style:normal;font-weight:${weightVal};font-display:swap;${rangeCss}src:url("${fontManifest.editorialExtra.url}") format("woff2");}`
          );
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
      // 首页默认首屏聚焦最新一期（正序末篇），移动端仅预加载 512px cover-sm.webp，桌面端预加载 768px cover.webp
      const latestEpisode = orderedEpisodes[orderedEpisodes.length - 1];
      const initialFocusCover = latestEpisode?.coverUrl;
      const initialFocusCoverSm = latestEpisode?.coverSmUrl;
      if (initialFocusCover && initialFocusCoverSm) {
        tags.push({
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: initialFocusCoverSm,
            as: 'image',
            media: '(max-width: 767px)',
            ...(/\.webp(\?|$)/i.test(initialFocusCoverSm) ? { type: 'image/webp' } : {}),
            fetchpriority: 'high',
          },
          injectTo: 'head',
        });
        tags.push({
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: initialFocusCover,
            as: 'image',
            media: '(min-width: 768px)',
            ...(/\.webp(\?|$)/i.test(initialFocusCover) ? { type: 'image/webp' } : {}),
            fetchpriority: 'high',
          },
          injectTo: 'head',
        });
      } else if (initialFocusCover) {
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

      const siteConfig =
        readJsonSafe<CatalogSiteBootstrap>(siteConfigPath) || catalog?.site || undefined;
      const analyticsToken = isBuild
        ? (process.env.VITE_CF_ANALYTICS_TOKEN || siteConfig?.cfAnalyticsToken || '').trim()
        : '';
      let finalHtml = analyticsToken ? injectCloudflareAnalytics(html, analyticsToken) : html;

      // In dev server mode, also rewrite per-episode OG metadata & cover preload for `/episode/<slug>`
      if (!isBuild && ctx?.originalUrl && Array.isArray(catalog?.episodes)) {
        const pathname = ctx.originalUrl.split('?')[0];
        const match = pathname.match(/^\/episode\/([A-Za-z0-9_-]+)\/?$/);
        if (match) {
          const matchedEp = catalog.episodes.find((ep) => ep?.slug === match[1]);
          if (matchedEp) {
            // Strip default latest-episode image preloads from `tags` and let renderEpisodeStaticHtml emit episode preloads
            for (let i = tags.length - 1; i >= 0; i -= 1) {
              const t = tags[i];
              if (t.tag === 'link' && t.attrs?.rel === 'preload' && t.attrs?.as === 'image') {
                tags.splice(i, 1);
              }
            }
            finalHtml = renderEpisodeStaticHtml(finalHtml, {
              episode: matchedEp,
              site: siteConfig || {},
            });
          }
        }
      }

      return { html: finalHtml, tags };
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const assetNotFoundHtml = '<!doctype html><meta charset="utf-8"><title>404 Not Found</title>Not Found\n';
      for (const subDir of ['assets', 'fonts', 'media']) {
        const targetDir = path.join(distDir, subDir);
        if (fs.existsSync(targetDir) && fs.statSync(targetDir).isDirectory()) {
          fs.writeFileSync(path.join(targetDir, '404.html'), assetNotFoundHtml, 'utf8');
        }
      }
      const distFontManifest = path.join(distDir, 'fonts', 'manifest.json');
      if (fs.existsSync(distFontManifest)) {
        fs.rmSync(distFontManifest, { force: true });
      }

      // Emit flat `dist/episode/<slug>.html` static entrypoints for per-episode OG share cards
      // and episode-matched cover preloads (Cloudflare Pages Pretty URLs serves `/episode/<slug>` with 200 & zero 308)
      const distIndexPath = path.join(distDir, 'index.html');
      const catalog = readJsonSafe<CatalogBootstrap>(path.join(publicDir, 'data', 'catalog.json'));
      const siteConfig =
        readJsonSafe<CatalogSiteBootstrap>(siteConfigPath) || catalog?.site || {};
      if (fs.existsSync(distIndexPath) && Array.isArray(catalog?.episodes)) {
        const baseIndexHtml = fs.readFileSync(distIndexPath, 'utf8');
        const episodeOutDir = path.join(distDir, 'episode');
        fs.rmSync(episodeOutDir, { recursive: true, force: true });
        fs.mkdirSync(episodeOutDir, { recursive: true });
        for (const ep of catalog.episodes) {
          if (!ep?.slug || !/^[A-Za-z0-9_-]+$/.test(ep.slug)) continue;
          const episodeHtml = renderEpisodeStaticHtml(baseIndexHtml, {
            episode: ep,
            site: siteConfig,
          });
          fs.writeFileSync(path.join(episodeOutDir, `${ep.slug}.html`), episodeHtml, 'utf8');
        }
      }
    },
  };
}

export default defineConfig(({ command }) => {
  const publicDir = path.resolve(__dirname, 'public');
  const catalogVersion = computeFileHash8(path.join(publicDir, 'data', 'catalog.json'));

  return {
    define: {
      __CATALOG_VERSION__: JSON.stringify(catalogVersion),
    },
    plugins: [
      react(),
      tailwindcss(),
      podcastPreloadAndFontsPlugin(catalogVersion, command === 'build'),
    ],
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
