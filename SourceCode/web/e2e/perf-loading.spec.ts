import { expect, test } from '@playwright/test';

interface CatalogEpisode {
  slug: string;
  title: string;
  coverUrl: string;
  transcriptUrl: string;
  coverPalette?: {
    primary: [number, number, number];
    secondary: [number, number, number];
  };
}

interface CatalogPayload {
  episodes: CatalogEpisode[];
}

test('mobile first load avoids audio prefetch, Google Fonts, and redundant covers', async ({
  page,
}) => {
  const requests: string[] = [];
  const coverSizes: number[] = [];

  page.on('request', (req) => {
    requests.push(req.url());
  });
  page.on('response', async (res) => {
    const url = res.url();
    if (/\/cover\.(webp|png|jpe?g)(\?|$)/i.test(url)) {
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

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('textbox', { name: '在文稿中检索关键词' })).toBeVisible();
  await page.waitForTimeout(400);

  const stageCanvasBox = await page.locator('main canvas').first().boundingBox();
  expect(stageCanvasBox).not.toBeNull();
  expect(stageCanvasBox!.height).toBeLessThanOrEqual(1000);

  const externalFontReqs = requests.filter(
    (u) =>
      u.includes('fonts.googleapis.com') ||
      u.includes('fonts.gstatic.com') ||
      u.includes('cdn.jsdelivr.net')
  );
  expect(externalFontReqs).toEqual([]);

  const audioReqs = requests.filter((u) => /\.(mp3|wav)(\?|$)/i.test(u));
  expect(audioReqs).toEqual([]);

  const coverReqs = requests.filter((u) => /\/cover\.(webp|png|jpe?g|svg)(\?|$)/i.test(u));
  expect(coverReqs.length).toBeLessThanOrEqual(1);
  if (coverReqs.length === 1) {
    expect(coverReqs[0]).toMatch(/\.webp(\?|$)/i);
  }
  for (const size of coverSizes) {
    expect(size).toBeLessThan(100 * 1024);
  }

  await page.getByRole('button', { name: '播放', exact: true }).click();
  await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible();
  expect(requests.some((u) => /\/audio\.mp3(\?|$)/i.test(u))).toBe(true);
});

test('desktop first load uses precomputed coverPalette and deduplicates cover requests', async ({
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
      expect(ep.coverPalette?.primary).toHaveLength(3);
      expect(ep.coverPalette?.secondary).toHaveLength(3);
    }
  }

  await expect(page.getByRole('heading', { level: 1, name: catalog.episodes[0].title })).toBeVisible();
  await expect(page.getByRole('textbox', { name: '在文稿中检索关键词' })).toBeVisible();
  await page.waitForTimeout(400);

  const audioReqsBeforePlay = requests.filter((u) => /\.(mp3|wav)(\?|$)/i.test(u));
  expect(audioReqsBeforePlay).toEqual([]);

  const activeCoverUrl = catalog.episodes[0].coverUrl;
  if (activeCoverUrl) {
    const activeCoverCount = requests.filter((u) => u.endsWith(activeCoverUrl)).length;
    expect(activeCoverCount).toBeLessThanOrEqual(1);
  }

  await page.getByRole('button', { name: '播放', exact: true }).click();
  await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible();

  await page.getByRole('button', { name: '切换至同情绪音乐' }).click();
  await expect(page.getByRole('group', { name: '声道切换' })).toBeVisible();
});
