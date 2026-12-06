import { expect, test } from '@playwright/test';

interface CatalogThemeSong {
  audioUrl?: string;
  lyrics?: string;
  lyricTimings?: [number, number][];
}

interface CatalogEpisode {
  slug: string;
  title: string;
  themeSong?: CatalogThemeSong;
}

interface CatalogPayload {
  episodes: CatalogEpisode[];
}

function getFirstLyricLine(lyrics?: string): string {
  if (!lyrics) return '';
  return (
    lyrics
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line && !/^\[[^\]]+\]$/.test(line)) || ''
  );
}

for (const width of [320, 390]) {
  test(`keeps playback actions on one compact row at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');

    const catalogRes = await page.request.get('/data/catalog.json');
    expect(catalogRes.ok()).toBe(true);
    const catalog = (await catalogRes.json()) as CatalogPayload;
    const latestEpisode = catalog.episodes[0];
    expect(latestEpisode).toBeTruthy();

    const player = page.getByRole('region', { name: '播放器控件' });
    const actions = page.getByTestId('playback-actions');
    await player.scrollIntoViewIfNeeded();
    await expect(actions).toBeVisible();

    const expectCompactRow = async () => {
      await expect(page.getByText('正在缓冲音频流...')).toBeHidden();
      await expect(page.getByText('音频加载失败')).toHaveCount(0);
      const controls = actions.locator('button:visible, select:visible');
      await expect(controls).toHaveCount(6);
      const centers = await controls.evaluateAll((elements) =>
        elements.map((element) => {
          const rect = element.getBoundingClientRect();
          return rect.top + rect.height / 2;
        })
      );
      expect(Math.max(...centers) - Math.min(...centers)).toBeLessThanOrEqual(1);

      const playerBox = await player.boundingBox();
      expect(playerBox).not.toBeNull();
      expect(playerBox!.height).toBeLessThanOrEqual(100);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    };

    await expectCompactRow();
    await page.screenshot({ path: testInfo.outputPath(`${width}-narration.png`) });

    await page.getByRole('button', { name: '播放', exact: true }).click();
    await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '暂停', exact: true }).click();
    await expect(page.getByRole('button', { name: /^(播放|继续)$/ })).toBeVisible();

    await page.getByRole('button', { name: '静音', exact: true }).click();
    await expect(page.getByRole('button', { name: '取消静音', exact: true })).toBeVisible();

    await page.getByRole('button', { name: '切换至同情绪音乐' }).click();
    await expect(page.getByRole('group', { name: '声道切换' })).toBeVisible();
    await expect(page.getByRole('button', { name: '开启单曲循环' })).toBeVisible();
    if (latestEpisode.themeSong?.audioUrl && latestEpisode.themeSong?.lyrics) {
      const lyricsRegion = page.getByRole('region', { name: '歌词正文' });
      await expect(lyricsRegion).toBeVisible();
      const firstLine = getFirstLyricLine(latestEpisode.themeSong.lyrics);
      if (firstLine) {
        await expect(lyricsRegion.getByText(firstLine, { exact: true })).toBeVisible();
      }
      if (latestEpisode.themeSong.lyricTimings?.length) {
        await expect(page.getByRole('button', { name: '暂停歌词跟随' })).toBeVisible();
      }
    }
    await expectCompactRow();
    await page.screenshot({ path: testInfo.outputPath(`${width}-music.png`) });

    await page.getByRole('group', { name: '声道切换' }).getByRole('button', { name: '朗读', exact: true }).click();
    await expect(page.getByRole('button', { name: '切换至同情绪音乐' })).toBeVisible();
    await expectCompactRow();
  });
}

test('renders unified episode catalog without column tabs on desktop and mobile drawer', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  expect(catalog.episodes.length).toBeGreaterThan(0);

  await expect(page.getByText('PROGRAMS', { exact: true })).toBeVisible();
  await expect(page.getByText(`${catalog.episodes.length} EP`, { exact: true })).toBeVisible();
  await expect(page.getByRole('tablist', { name: '专栏筛选' })).toHaveCount(0);
  await expect(page.getByText('人机之间')).toHaveCount(0);
  await expect(page.getByText('技术之思')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: catalog.episodes[0].title })).toBeVisible();
  for (const ep of catalog.episodes) {
    await expect(page.getByText(ep.title).first()).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath('desktop-unified-catalog.png') });

  await page.goto('/column/human-society');
  await expect(page.getByRole('tablist', { name: '专栏筛选' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: catalog.episodes[0].title })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '打开节目单' }).click();
  const drawer = page.getByRole('dialog', { name: '播客节目单' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('tablist', { name: '专栏筛选' })).toHaveCount(0);
  for (const ep of catalog.episodes) {
    await expect(drawer.getByText(ep.title)).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath('mobile-drawer-unified-catalog.png') });
});
