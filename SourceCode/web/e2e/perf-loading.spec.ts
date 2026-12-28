import { expect, test } from '@playwright/test';

interface CatalogEpisode {
  slug: string;
  episodeNumber: number;
  title: string;
  coverUrl: string;
  coverSmUrl?: string;
  transcriptUrl: string;
  coverPalette?: {
    primary: [number, number, number];
    secondary: [number, number, number];
  };
  themeSong?: {
    title: string;
    audioUrl?: string;
    signatureLine?: string;
    tempoLabel?: string;
    hasLyrics?: boolean;
    hasTimedLyrics?: boolean;
    lyricsUrl?: string;
    lyrics?: string;
    lyricTimings?: [number, number][];
  };
}

interface CatalogPayload {
  episodes: CatalogEpisode[];
}

function sortBookOrder(episodes: CatalogEpisode[]): CatalogEpisode[] {
  return episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
}

test('mobile gallery and spread loads avoid audio prefetch, oversized covers, extra fonts, and external CDNs', async ({
  page,
}) => {
  const requests: string[] = [];
  const coverSizes: number[] = [];

  page.on('request', (req) => {
    requests.push(req.url());
  });
  page.on('response', async (res) => {
    const url = res.url();
    if (/\/cover(?:-sm)?\.(webp|png|jpe?g)(\?|$)/i.test(url)) {
      try {
        const body = await res.body();
        coverSizes.push(body.length);
      } catch {
        // Ignore aborted or cached responses without body
      }
    }
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'Being 的世界' })).toBeVisible();
  await page.waitForTimeout(450);

  const externalFontReqs = requests.filter(
    (u) =>
      u.includes('fonts.googleapis.com') ||
      u.includes('fonts.gstatic.com') ||
      u.includes('cdn.jsdelivr.net')
  );
  expect(externalFontReqs).toEqual([]);

  const audioReqsBeforePlay = requests.filter((u) => /\.(mp3|m4a|mp4|wav)(\?|$)/i.test(u));
  expect(audioReqsBeforePlay).toEqual([]);

  const coverReqs = requests.filter((u) => /\/cover(?:-sm)?\.(webp|png|jpe?g|svg)(\?|$)/i.test(u));
  expect(coverReqs.length).toBeGreaterThan(0);
  // 防复发断言：手机端精准加载 512px cover-sm.webp 且零重复下载（不额外拉 768px cover.webp）
  const uniqueCoverUrls = new Set(coverReqs);
  expect(coverReqs.length).toBe(uniqueCoverUrls.size);
  for (const url of coverReqs) {
    if (!/\.svg(\?|$)/i.test(url)) {
      expect(url).toMatch(/\/cover-sm\.webp\?v=[0-9a-f]{8}$/i);
    }
  }
  for (const size of coverSizes) {
    expect(size).toBeLessThan(110 * 1024);
  }

  // 防复发断言：手机首页不提前拉取正文扩展中文字体切片、全量歌词与文稿，且不触发桌面指针画布/WebGL 预热
  expect(requests.filter((u) => /noto-serif-sc-(?:extra|p\d+)\./i.test(u))).toEqual([]);
  expect(requests.filter((u) => /\/(?:lyrics|transcript)\.json(\?|$)/i.test(u))).toEqual([]);
  expect(requests.filter((u) => /VortexPortalCanvas|CinemaPointerPlayground/i.test(u))).toEqual([]);

  // 防复发断言：catalog.json 必须带构建期 8 位内容指纹且页面无废弃 IBM Plex Mono 声明
  const catalogReqs = requests.filter((u) => /\/data\/catalog\.json(\?|$)/i.test(u));
  expect(catalogReqs.length).toBeGreaterThan(0);
  for (const url of catalogReqs) {
    expect(url).toMatch(/\/data\/catalog\.json\?v=[0-9a-f]{8}$/);
  }
  const fontStyleText = await page.evaluate(
    () => document.head.querySelector('style[data-self-hosted-fonts]')?.textContent || ''
  );
  expect(fontStyleText).not.toContain('IBM Plex Mono');
  expect(fontStyleText).toContain('Being Editorial Latin');
  expect(fontStyleText).toContain('Noto Serif SC');

  // Navigate directly to first episode spread and verify zero audio prefetch until play
  const catalogRes = await page.request.get('/data/catalog.json');
  const catalog = (await catalogRes.json()) as CatalogPayload;
  const firstEp = sortBookOrder(catalog.episodes)[0];

  requests.length = 0;
  await page.goto(`/episode/${firstEp.slug}`);
  await expect(page.getByRole('heading', { level: 1, name: firstEp.title })).toBeVisible();
  await expect(page.getByRole('article', { name: '文章正文' })).toBeVisible();
  await expect(page.getByTestId('transcript-search-toggle')).toBeVisible();
  await expect(page.getByRole('textbox', { name: '在正文中检索关键词' })).toHaveCount(0);
  await page.waitForTimeout(350);

  expect(requests.filter((u) => /\.(mp3|m4a|mp4|wav)(\?|$)/i.test(u))).toEqual([]);

  await page.getByRole('button', { name: '播放朗读' }).click();
  await expect(page.getByRole('button', { name: '暂停朗读' })).toBeVisible();
  expect(requests.some((u) => /\/audio\.(mp4|m4a|mp3)(\?|$)/i.test(u))).toBe(true);
});

test('desktop catalog uses precomputed coverPalette and loads spread without duplicate audio', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (req) => {
    requests.push(req.url());
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  expect(catalog.episodes.length).toBeGreaterThan(0);

  for (const ep of catalog.episodes) {
    expect(ep.transcriptUrl).toMatch(/\/transcript\.json\?v=[0-9a-f]{8}$/);
    if (ep.coverUrl && !/\.svg(\?|$)/i.test(ep.coverUrl)) {
      expect(ep.coverUrl).toMatch(/\.webp(\?|$)/i);
      expect(ep.coverSmUrl).toMatch(/cover-sm\.webp\?v=[0-9a-f]{8}$/i);
      expect(ep.coverPalette?.primary).toHaveLength(3);
      expect(ep.coverPalette?.secondary).toHaveLength(3);
    }
    if (ep.themeSong?.hasLyrics) {
      expect(ep.themeSong.lyricsUrl).toMatch(/\/lyrics\.json\?v=[0-9a-f]{8}$/);
      expect(ep.themeSong.lyrics).toBeUndefined();
      expect(ep.themeSong.lyricTimings).toBeUndefined();
    }
  }

  const ordered = sortBookOrder(catalog.episodes);
  const firstEp = ordered[0];
  await expect(page.getByRole('heading', { level: 1, name: 'Being 的世界' })).toBeVisible();
  await page.waitForTimeout(350);
  expect(requests.filter((u) => /\.(mp3|m4a|mp4|wav)(\?|$)/i.test(u))).toEqual([]);

  requests.length = 0;
  await page.goto(`/episode/${firstEp.slug}`);
  await expect(page.getByRole('heading', { level: 1, name: firstEp.title })).toBeVisible();
  await expect(page.getByTestId('spread-left-page')).toBeVisible();
  await expect(page.getByTestId('spread-right-page')).toBeVisible();
  await page.waitForTimeout(350);
  expect(requests.filter((u) => /\.(mp3|m4a|mp4|wav)(\?|$)/i.test(u))).toEqual([]);

  const leftPage = page.getByTestId('spread-left-page');
  await leftPage.getByTestId('console-tab-music').click();
  await leftPage.getByRole('button', { name: '播放原声曲' }).click();
  await expect(leftPage.getByRole('button', { name: '暂停原声曲' })).toBeVisible();
  expect(requests.some((u) => /\/theme-song\.(mp4|m4a|mp3)(\?|$)/i.test(u))).toBe(true);
  if (firstEp.themeSong?.hasLyrics) {
    expect(requests.some((u) => /\/lyrics\.json\?v=[0-9a-f]{8}$/i.test(u))).toBe(true);
    await expect(page.getByRole('region', { name: '歌词正文' })).toBeVisible();
  }
});
