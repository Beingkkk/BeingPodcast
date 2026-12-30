import { expect, test } from '@playwright/test';

interface CatalogThemeSong {
  title?: string;
  audioUrl?: string;
  hasLyrics?: boolean;
  lyricsUrl?: string;
  lyrics?: string;
  lyricTimings?: [number, number][];
}

interface CatalogEpisode {
  slug: string;
  episodeNumber: number;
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
  test(`keeps mobile cinema entrance, worlds gallery, and spread overflow-free at ${width}px`, async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');

    const catalogRes = await page.request.get('/data/catalog.json');
    expect(catalogRes.ok()).toBe(true);
    const catalog = (await catalogRes.json()) as CatalogPayload;
    const ordered = catalog.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
    const targetEpisode = ordered[ordered.length - 1];
    expect(targetEpisode).toBeTruthy();

    await expect(page.getByRole('heading', { level: 1, name: 'Being 的世界' })).toBeVisible();
    await expect(page.getByTestId('aperture-dial-rail')).toBeVisible();
    await expect(page.getByTestId('open-all-worlds-link')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
      true
    );

    if (width === 390) {
      await page.screenshot({ path: testInfo.outputPath('mobile-390-cinema-home.png') });
    }

    // Play full EP in place on cinema entrance
    await page.getByTestId('play-full-ep-btn').click();
    const floatingBar = page.getByTestId('album-floating-bar');
    await expect(floatingBar).toBeVisible();
    const mobileLoopBtn = floatingBar.getByTestId('floating-loop-btn');
    await expect(mobileLoopBtn).toBeVisible();
    await expect(mobileLoopBtn).toHaveAttribute('data-loop-mode', 'list');
    await mobileLoopBtn.click();
    await expect(mobileLoopBtn).toHaveAttribute('data-loop-mode', 'one');
    await mobileLoopBtn.click();
    await expect(mobileLoopBtn).toHaveAttribute('data-loop-mode', 'off');
    await mobileLoopBtn.click();
    await expect(mobileLoopBtn).toHaveAttribute('data-loop-mode', 'list');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
      true
    );
    if (width === 320 || width === 390) {
      await page.waitForTimeout(220);
      await page.screenshot({ path: testInfo.outputPath(`mobile-${width}-floating-loop.png`) });
    }

    // Navigate to second-page worlds gallery and verify zero overflow
    await page.getByTestId('open-all-worlds-link').click();
    await expect(page).toHaveURL(/\/worlds$/);
    await expect(page.getByRole('heading', { level: 1, name: '全部小世界' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
      true
    );
    if (width === 390) {
      await page.screenshot({ path: testInfo.outputPath('mobile-390-worlds.png') });
    }

    // Open target episode spread page
    await page.goto(`/episode/${targetEpisode.slug}`);
    await expect(page.getByRole('heading', { level: 1, name: targetEpisode.title })).toBeVisible();
    const dualDeck = page.getByTestId('mobile-dual-track-deck');
    await expect(dualDeck).toBeVisible();
    await expect(dualDeck.getByRole('tab', { name: /听我读/ })).toBeVisible();
    if (targetEpisode.themeSong?.title) {
      await expect(dualDeck.getByRole('tab', { name: new RegExp(`《${targetEpisode.themeSong.title}》`) })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
      true
    );

    // Narration track controls:首屏不重复显示底部迷你条，滚入正文后自动浮现
    await dualDeck.getByRole('button', { name: '播放朗读' }).click();
    await expect(dualDeck.getByRole('button', { name: '暂停朗读' })).toBeVisible();
    if (width === 390) {
      await page.waitForTimeout(550);
      await page.screenshot({ path: testInfo.outputPath('mobile-390-spread-narration.png') });
    }
    await expect(page.getByTestId('mobile-mini-player')).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, 960));
    await expect(page.getByTestId('mobile-mini-player')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await dualDeck.getByRole('button', { name: '暂停朗读' }).click();
    await expect(dualDeck.getByRole('button', { name: /^(播放朗读|继续朗读)$/ })).toBeVisible();

    // Switch unified mobile console to companion original song -> auto switches to lyrics view
    await dualDeck.getByTestId('console-tab-music').click();
    await dualDeck.getByRole('button', { name: '播放原声曲' }).click();
    await expect(dualDeck.getByRole('button', { name: '暂停原声曲' })).toBeVisible();

    let targetLyrics = targetEpisode.themeSong?.lyrics || '';
    if (!targetLyrics && targetEpisode.themeSong?.lyricsUrl) {
      const lyrRes = await page.request.get(targetEpisode.themeSong.lyricsUrl);
      if (lyrRes.ok()) {
        const lyrJson = (await lyrRes.json()) as { lyrics?: string };
        targetLyrics = lyrJson.lyrics || '';
      }
    }
    if (targetLyrics) {
      await expect(page.getByTestId('lyrics-stage-panel')).toBeVisible();
      const firstLine = getFirstLyricLine(targetLyrics);
      if (firstLine) {
        await expect(page.getByTestId('lyrics-stage-panel').getByText(firstLine, { exact: true }).first()).toBeVisible();
      }
    }
    if (width === 390) {
      await page.waitForTimeout(550);
      await page.screenshot({ path: testInfo.outputPath('mobile-390-spread-music.png') });
    }

    // 听歌时一键切回文章正文，音乐不断流
    await page.getByTestId('content-tab-article').click();
    await expect(page.getByRole('article', { name: '文章正文' })).toBeVisible();
    await expect(dualDeck.getByRole('button', { name: '暂停原声曲' })).toBeVisible();

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
      true
    );
    expect(errors).toEqual([]);
  });
}

test('preserves column route fallback cleanly on worlds archive without multi-column tabs', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/column/human-society');
  await expect(page.getByRole('tablist', { name: '分辑筛选' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: '全部小世界' })).toBeVisible();
});
