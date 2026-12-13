import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite';

interface FontManifest {
  editorial?: {
    family: string;
    url: string;
    bytes?: number;
    charCount?: number;
  } | null;
  mono?: Array<{
    family: string;
    weight: number;
    url: string;
    bytes?: number;
  }>;
}

interface CatalogBootstrap {
  episodes?: Array<{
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

function podcastPreloadAndFontsPlugin(): Plugin {
  const publicDir = path.resolve(__dirname, 'public');

  return {
    name: 'podcast-preload-and-fonts',
    transformIndexHtml(html) {
      const tags: HtmlTagDescriptor[] = [];

      const fontManifest = readJsonSafe<FontManifest>(path.join(publicDir, 'fonts', 'manifest.json'));
      if (fontManifest) {
        const cssRules: string[] = [];
        for (const m of fontManifest.mono || []) {
          cssRules.push(
            `@font-face{font-family:"${m.family}";font-style:normal;font-weight:${m.weight};font-display:swap;src:url("${m.url}") format("woff2");}`
          );
          if (m.weight === 400) {
            tags.push({
              tag: 'link',
              attrs: {
                rel: 'preload',
                href: m.url,
                as: 'font',
                type: 'font/woff2',
                crossorigin: 'anonymous',
              },
              injectTo: 'head',
            });
          }
        }
        if (fontManifest.editorial?.url) {
          cssRules.push(
            `@font-face{font-family:"${fontManifest.editorial.family}";font-style:normal;font-weight:400;font-display:swap;src:url("${fontManifest.editorial.url}") format("woff2");}`
          );
        }
        if (cssRules.length > 0) {
          tags.push({
            tag: 'style',
            attrs: {
              'data-self-hosted-fonts': fontManifest.editorial?.url ? 'full' : 'mono',
            },
            children: cssRules.join(''),
            injectTo: 'head',
          });
        }
      }

      const catalog = readJsonSafe<CatalogBootstrap>(path.join(publicDir, 'data', 'catalog.json'));
      const latest = catalog?.episodes?.[0];
      if (latest?.transcriptUrl) {
        tags.push({
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: latest.transcriptUrl,
            as: 'fetch',
            crossorigin: 'anonymous',
          },
          injectTo: 'head',
        });
      }
      if (latest?.coverUrl) {
        const isWebp = /\.webp(\?|$)/i.test(latest.coverUrl);
        tags.push({
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: latest.coverUrl,
            as: 'image',
            ...(isWebp ? { type: 'image/webp' } : {}),
            fetchpriority: 'high',
          },
          injectTo: 'head',
        });
      }

      return { html, tags };
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), podcastPreloadAndFontsPlugin()],
  server: {
    port: 24200,
    strictPort: false,
  },
  preview: {
    port: 24201,
    strictPort: false,
  },
});
