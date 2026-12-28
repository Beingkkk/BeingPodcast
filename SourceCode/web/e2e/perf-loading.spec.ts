import { expect, test } from '@playwright/test';

interface CatalogEpisode {
  slug: string;
  episodeNumber: number;
  title: string;
  coverUrl: string;
  coverSmUrl?: string;
  ogImageUrl?: string;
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
      expect(ep.ogImageUrl).toMatch(/\/og\.jpg\?v=[0-9a-f]{8}$/i);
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

test('serves per-episode flat static OG HTML with episode metadata, cover preload, and share link copy', async ({
  page,
}) => {
  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  const ordered = sortBookOrder(catalog.episodes);
  const firstEp = ordered[0];
  expect(firstEp).toBeTruthy();

  const htmlRes = await page.request.get(`/episode/${firstEp.slug}`);
  expect(htmlRes.status()).toBe(200);
  const html = await htmlRes.text();
  expect(html).toContain(`<title>${firstEp.title}`);
  expect(html).toContain(`property="og:type" content="article"`);
  expect(html).toContain(`/episode/${firstEp.slug}"`);
  expect(firstEp.ogImageUrl).toBeTruthy();
  expect(html).toContain(firstEp.ogImageUrl!);
  expect(html).toContain(`href="${firstEp.coverUrl}"`);

  // Verify the episode OG image asset itself is a valid JPEG under 180 KB
  const ogRes = await page.request.get(firstEp.ogImageUrl!);
  expect(ogRes.status()).toBe(200);
  const ogBuf = await ogRes.body();
  expect(ogBuf[0]).toBe(0xff);
  expect(ogBuf[1]).toBe(0xd8);
  expect(ogBuf.length).toBeLessThan(180 * 1024);

  // Verify copy-link button on spread header
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/episode/${firstEp.slug}`);
  const copyBtn = page.getByTestId('copy-episode-link-btn');
  await expect(copyBtn).toBeVisible();
  await copyBtn.click();
  await expect(copyBtn).toHaveAttribute('data-copied', 'true');
});

test('persists narration resume checkpoints and listener preferences across reloads without audio prefetch', async ({
  page,
}) => {
  const catalogRes = await page.request.get('/data/catalog.json');
  const catalog = (await catalogRes.json()) as CatalogPayload;
  const ordered = sortBookOrder(catalog.episodes);
  const targetEp = ordered[0];
  const latestEp = ordered[ordered.length - 1];
  expect(targetEp).toBeTruthy();

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/episode/${targetEp.slug}`);
  await expect(page.getByRole('heading', { level: 1, name: targetEp.title })).toBeVisible();

  const leftPage = page.getByTestId('spread-left-page');
  // 更改倍速为 1.25x 并通过进度条定位朗读至 95 秒，验证 localStorage 落盘
  await leftPage.getByRole('combobox', { name: '朗读倍速' }).selectOption('1.25');
  const rangeInput = leftPage.getByRole('slider', { name: '拖动朗读进度' });
  await rangeInput.fill('95');
  await rangeInput.dispatchEvent('change');
  await page.waitForTimeout(250);
  // 暂停以固化断点
  const pauseBtn = leftPage.getByRole('button', { name: '暂停朗读' });
  if (await pauseBtn.isVisible()) {
    await pauseBtn.click();
  }

  const storedRaw = await page.evaluate(() => window.localStorage.getItem('being_podcast_playback_v1'));
  expect(storedRaw).toBeTruthy();
  const stored = JSON.parse(storedRaw || '{}') as {
    narration?: Record<string, { time: number }>;
    prefs?: { playbackRate?: number };
  };
  expect(stored.prefs?.playbackRate).toBe(1.25);
  expect(stored.narration?.[targetEp.slug]?.time).toBeGreaterThanOrEqual(90);

  // 刷新回首页：保持聚焦最新一期、零音频预加载、底部呈现可点击的暗房续听细胶囊
  const homeAudioReqs: string[] = [];
  page.on('request', (req) => {
    if (/\.(mp3|m4a|mp4|wav)(\?|$)/i.test(req.url())) {
      homeAudioReqs.push(req.url());
    }
  });
  await page.goto('/');
  await expect(page.getByTestId('cinema-entrance')).toHaveAttribute('data-focused-slug', latestEp.slug);
  const resumePill = page.getByTestId('home-resume-pill');
  await expect(resumePill).toBeVisible();
  await expect(resumePill).toHaveAttribute('data-resume-slug', targetEp.slug);
  await page.waitForTimeout(300);
  expect(homeAudioReqs).toEqual([]);

  // 前往 /worlds 展墙：对应作品卡底部展示 2px 暗金细进度丝线
  await page.goto('/worlds');
  await expect(page.getByTestId(`card-resume-progress-${targetEp.slug}`)).toBeVisible();

  // 直接刷新打开该单篇：零音频预加载、倍速保持 1.25x、按钮为继续朗读并附断点时间与重头按钮
  homeAudioReqs.length = 0;
  await page.goto(`/episode/${targetEp.slug}`);
  await page.waitForTimeout(300);
  expect(homeAudioReqs).toEqual([]);
  await expect(leftPage.getByRole('combobox', { name: '朗读倍速' })).toHaveValue('1.25');
  await expect(leftPage.getByRole('button', { name: '继续朗读' })).toBeVisible();
  await expect(leftPage.getByTestId('console-resume-time')).toBeVisible();
  const restartBtn = leftPage.getByTestId('restart-narration-btn');
  await expect(restartBtn).toBeVisible();

  // 点击重头按钮：清除旧断点并从头开始播放
  await restartBtn.click();
  await expect(leftPage.getByRole('button', { name: '暂停朗读' })).toBeVisible();
  await page.waitForTimeout(200);
  const afterRestart = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem('being_podcast_playback_v1') || '{}')
  ) as { narration?: Record<string, unknown> };
  expect(afterRestart.narration?.[targetEp.slug]).toBeUndefined();
});
