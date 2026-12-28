import { expect, test } from '@playwright/test';
import { resolveEpisodeLyricsForTest, type CatalogEpisode, type CatalogPayload } from './helpers/catalog';

test('keeps lyrics following music playback across seeks, intro wrap, manual detach, and recenter', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  let timedEp: CatalogEpisode | undefined;
  let timings: [number, number][] = [];
  for (const ep of catalog.episodes) {
    if (!ep.themeSong?.audioUrl) continue;
    const loaded = await resolveEpisodeLyricsForTest(page, ep);
    if ((loaded.lyricTimings?.length ?? 0) >= 25) {
      timedEp = ep;
      timings = loaded.lyricTimings!;
      break;
    }
  }
  expect(timedEp).toBeTruthy();

  await page.goto(`/episode/${timedEp!.slug}`);
  const leftPage = page.getByTestId('spread-left-page');
  const rightPage = page.getByTestId('spread-right-page');
  await expect(leftPage).toBeVisible();
  await expect(rightPage).toBeVisible();

  await leftPage.getByTestId('console-tab-music').click();
  await leftPage.getByRole('button', { name: '播放原声曲' }).click();
  await expect(leftPage.getByRole('button', { name: '暂停原声曲' })).toBeVisible();
  await expect(rightPage.getByTestId('lyrics-stage-panel')).toBeVisible();

  const range = leftPage.locator('input[aria-label="拖动原声曲进度"]');
  const pauseFollowBtn = rightPage.getByRole('button', { name: '暂停歌词跟随' });
  const recenterBtn = rightPage.getByRole('button', { name: '回到当前歌词' });

  const readLyricsState = () =>
    rightPage.locator('[aria-label="歌词正文"]').evaluate((viewport) => {
      const active = viewport.querySelector('[aria-current="true"]');
      const vpRect = viewport.getBoundingClientRect();
      const activeRect = active?.getBoundingClientRect();
      const inView =
        activeRect != null &&
        activeRect.top >= vpRect.top - 4 &&
        activeRect.bottom <= vpRect.bottom + 4;
      return {
        scrollTop: Math.round(viewport.scrollTop),
        inView,
        activeText: active?.textContent ?? null,
      };
    });

  // 1. 连续跨多段跳转进度：平滑滚动过程不得误判为手动滚动，跟随保持开启且当前唱词始终在视口内
  const idxA = Math.floor(timings.length * 0.25);
  const idxB = Math.floor(timings.length * 0.55);
  const idxC = Math.floor(timings.length * 0.8);

  for (const idx of [idxA, idxB, idxC]) {
    const midSec = ((timings[idx][0] + timings[idx][1]) / 2).toFixed(1);
    await range.fill(midSec);
    await range.dispatchEvent('change');
    await expect
      .poll(async () => (await readLyricsState()).inView, { timeout: 3000 })
      .toBe(true);
    await expect(pauseFollowBtn).toBeVisible();
  }

  const stateLate = await readLyricsState();
  expect(stateLate.scrollTop).toBeGreaterThan(200);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-lyrics-following.png') });

  // 2. 手动滚轮滚离当前唱词后自动暂停跟随，点击「回正」恢复居中并继续保持跟随
  const lyricsRegion = rightPage.locator('[aria-label="歌词正文"]');
  const box = await lyricsRegion.boundingBox();
  expect(box).toBeTruthy();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -600);
  }
  await expect(recenterBtn).toBeVisible();

  await recenterBtn.click();
  await expect(pauseFollowBtn).toBeVisible();
  await expect
    .poll(async () => (await readLyricsState()).inView, { timeout: 3000 })
    .toBe(true);
  await page.waitForTimeout(450);
  await expect(pauseFollowBtn).toBeVisible();

  // 回正后继续推进进度，确认后续唱词仍自动跟随
  const nextMidSec = ((timings[idxB][0] + timings[idxB][1]) / 2).toFixed(1);
  await range.fill(nextMidSec);
  await range.dispatchEvent('change');
  await expect
    .poll(async () => (await readLyricsState()).inView, { timeout: 3000 })
    .toBe(true);
  await page.waitForTimeout(450);
  await expect(pauseFollowBtn).toBeVisible();

  // 3. 模拟单曲循环或拖回片头（0s），歌词自动平滑回顶并保持跟随
  await range.fill('0');
  await range.dispatchEvent('change');
  await expect
    .poll(async () => (await readLyricsState()).scrollTop, { timeout: 3000 })
    .toBeLessThanOrEqual(2);
  await expect(pauseFollowBtn).toBeVisible();

  // 4. 在暖色调篇章（EP06）切至朗读态截取对照截图，验证四边真色厚涂笔触随画作色温自然切换
  await leftPage.getByTestId('console-tab-narration').click();
  await leftPage.getByRole('button', { name: '播放朗读' }).click();
  await expect(leftPage.getByTestId('rhythm-light-canvas')).toHaveAttribute(
    'data-narration-style',
    'impasto-brush'
  );
  await page.waitForTimeout(850);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-narration-ep06.png') });

  expect(errors).toEqual([]);
});

test('keeps active playback uninterrupted across different chapters unless user explicitly plays the target chapter', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  const ordered = catalog.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
  expect(ordered.length).toBeGreaterThanOrEqual(4);
  const latestEp = ordered[ordered.length - 1];
  const ep3 = ordered[2];
  const ep4 = ordered[3];

  // 1. 首页默认聚焦最新一篇，播其原声曲，然后滑到第 3 篇点「翻开这一篇」：最新一篇音乐必须继续播不断流，不切走、不抢跳回最新一篇
  await page.getByTestId('stage-play-focused-btn').click();
  await expect(page.getByTestId('album-floating-bar')).toBeVisible();
  await expect(
    page.getByTestId('album-floating-bar').getByRole('button', { name: '暂停播放' })
  ).toBeVisible();

  await page
    .getByTestId('aperture-dial-rail')
    .getByRole('tab', { name: new RegExp(ep3.title) })
    .click();
  await expect(page.getByRole('heading', { level: 2, name: ep3.title })).toBeVisible();

  await page.getByTestId('open-focused-chapter-link').click();
  await expect(page).toHaveURL(new RegExp(`/episode/${ep3.slug}$`));
  await expect(page.getByTestId('spatial-artwork-flight')).toHaveCount(0, { timeout: 2500 });
  await page.waitForTimeout(350);

  // 稳稳停留在 EP03，未被连播逻辑强跳回最新一篇；EP03 控台静默待播，底部浮条保持最新一篇原声继续播放
  await expect(page).toHaveURL(new RegExp(`/episode/${ep3.slug}$`));
  const leftPage = page.getByTestId('spread-left-page');
  const rightPage = page.getByTestId('spread-right-page');
  await expect(rightPage.getByRole('heading', { level: 1, name: ep3.title })).toBeVisible();
  await expect(leftPage.getByRole('button', { name: '播放朗读' })).toBeVisible();
  await expect(leftPage.locator('[data-vinyl-state="resting"]')).toHaveCount(1);

  const spreadFloatingBar = page.getByTestId('album-floating-bar');
  await expect(spreadFloatingBar).toBeVisible();
  if (latestEp.themeSong?.title) {
    await expect(spreadFloatingBar).toContainText(`《${latestEp.themeSong.title}》`);
  }
  await expect(spreadFloatingBar.getByRole('button', { name: '暂停播放' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-other-episode-continuing.png') });

  // 2. 在 EP03 单篇页点「下一篇」翻至 EP04：EP01 仍继续播放不中断
  await rightPage.getByRole('button', { name: new RegExp(ep4.title) }).click();
  await expect(page).toHaveURL(new RegExp(`/episode/${ep4.slug}$`));
  await expect(rightPage.getByRole('heading', { level: 1, name: ep4.title })).toBeVisible();
  await expect(spreadFloatingBar).toBeVisible();
  await expect(spreadFloatingBar.getByRole('button', { name: '暂停播放' })).toBeVisible();

  // 3. 从 EP04 点「← 首页」返回：首页保留 EP04 聚焦（不被 EP01 强拉回），EP01 仍继续播放
  await page.getByTestId('back-to-gallery-link').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('spatial-artwork-flight')).toHaveCount(0, { timeout: 2500 });
  await expect(page.getByRole('heading', { level: 2, name: ep4.title })).toBeVisible();
  await expect(page.getByTestId('album-floating-bar').getByRole('button', { name: '暂停播放' })).toBeVisible();

  // 4. 在首页改播 EP04 文稿朗读，再翻开 EP03：验证文稿朗读跨异篇同样保持继续播放不断流，直到用户主动点 EP03 播放才切换
  await page.getByTestId('stage-play-narration-btn').click();
  await expect(page.getByTestId('album-floating-bar')).toHaveAttribute(
    'data-floating-track',
    'narration'
  );
  await page
    .getByTestId('aperture-dial-rail')
    .getByRole('tab', { name: new RegExp(ep3.title) })
    .click();
  await page.getByTestId('open-focused-chapter-link').click();
  await expect(page).toHaveURL(new RegExp(`/episode/${ep3.slug}$`));
  await expect(page.getByTestId('spatial-artwork-flight')).toHaveCount(0, { timeout: 2500 });
  await expect(spreadFloatingBar).toBeVisible();
  await expect(spreadFloatingBar).toHaveAttribute('data-floating-track', 'narration');
  await expect(spreadFloatingBar).toContainText(ep4.title);
  await expect(spreadFloatingBar.getByRole('button', { name: '暂停播放' })).toBeVisible();

  // 用户主动点击 EP03 的「播放朗读」：此时才切至 EP03 并自动收起异篇浮条
  await leftPage.getByRole('button', { name: '播放朗读' }).click();
  await expect(leftPage.getByRole('button', { name: '暂停朗读' })).toBeVisible();
  await expect(page.getByTestId('album-floating-bar')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('supports three-mode music loop with automatic wrap from latest episode to 01 and circular track stepping', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByTestId('cinema-stage')).toBeVisible();

  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  const playable = catalog.episodes
    .slice()
    .sort((a, b) => a.episodeNumber - b.episodeNumber)
    .filter((ep) => Boolean(ep.themeSong?.audioUrl));
  expect(playable.length).toBeGreaterThanOrEqual(2);

  const firstEp = playable[0];
  const secondEp = playable[1];
  const lastEp = playable[playable.length - 1];
  const totalPad = String(playable.length).padStart(2, '0');

  // 1. 首页默认聚焦最后一篇，点播主按钮试听原声；默认进入「列表循环 (list)」
  await expect(page.getByTestId('cinema-entrance')).toHaveAttribute('data-focused-slug', lastEp.slug);
  await page.getByTestId('stage-play-focused-btn').click();

  const floatingBar = page.getByTestId('album-floating-bar');
  await expect(floatingBar).toBeVisible();
  await expect(floatingBar).toHaveAttribute('data-floating-track', 'music');
  await expect(floatingBar).toContainText(`《${lastEp.themeSong?.title}》`);
  await expect(floatingBar).toContainText(`${totalPad} / ${totalPad}`);

  const floatingLoopBtn = floatingBar.getByTestId('floating-loop-btn');
  await expect(floatingLoopBtn).toBeVisible();
  await expect(floatingLoopBtn).toHaveAttribute('data-loop-mode', 'list');
  await expect(floatingLoopBtn).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: testInfo.outputPath('desktop-floating-loop-list.png') });

  // 将最后一首真实进度拖至片尾前 0.35s，等待原生 ended 事件自然触发回绕至 01
  const floatingRange = floatingBar.locator('input[aria-label="拖动全辑播放进度"]');
  await expect
    .poll(async () => Number(await floatingRange.getAttribute('max')), { timeout: 5000 })
    .toBeGreaterThan(20);
  const lastMax = Number(await floatingRange.getAttribute('max'));
  await floatingRange.fill(String(Math.max(0, lastMax - 0.35).toFixed(2)));
  await floatingRange.dispatchEvent('change');

  await expect(floatingBar).toContainText(`《${firstEp.themeSong?.title}》`, { timeout: 6000 });
  await expect(floatingBar).toContainText(`01 / ${totalPad}`);
  await expect(page.getByTestId('cinema-entrance')).toHaveAttribute('data-focused-slug', firstEp.slug);
  await expect(floatingBar.getByRole('button', { name: '暂停播放' })).toBeVisible();

  // 2. 列表循环态下首尾手动切曲回绕：01 点上一首 -> 最后一首，最后一首点下一首 -> 01
  await floatingBar.getByRole('button', { name: '上一首原声曲' }).click();
  await expect(floatingBar).toContainText(`《${lastEp.themeSong?.title}》`);
  await expect(floatingBar).toContainText(`${totalPad} / ${totalPad}`);
  await floatingBar.getByRole('button', { name: '下一首原声曲' }).click();
  await expect(floatingBar).toContainText(`《${firstEp.themeSong?.title}》`);
  await expect(floatingBar).toContainText(`01 / ${totalPad}`);

  // 3. 切换至单曲循环 (one)：01 播到片尾自动从头重播仍留在 01，手动上一首仍可回绕至末尾并保留单曲循环态
  await floatingLoopBtn.click();
  await expect(floatingLoopBtn).toHaveAttribute('data-loop-mode', 'one');
  await expect(floatingLoopBtn).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(350);
  await page.screenshot({ path: testInfo.outputPath('desktop-floating-loop-one.png') });

  const firstMax = Number(await floatingRange.getAttribute('max'));
  await floatingRange.fill(String(Math.max(0, firstMax - 0.35).toFixed(2)));
  await floatingRange.dispatchEvent('change');
  await expect
    .poll(async () => Number(await floatingRange.inputValue()), { timeout: 6000 })
    .toBeLessThan(8);
  await expect(floatingBar).toContainText(`《${firstEp.themeSong?.title}》`);
  await expect(floatingBar.getByRole('button', { name: '暂停播放' })).toBeVisible();

  await floatingBar.getByRole('button', { name: '上一首原声曲' }).click();
  await expect(floatingBar).toContainText(`《${lastEp.themeSong?.title}》`);
  await expect(floatingLoopBtn).toHaveAttribute('data-loop-mode', 'one');

  // 4. 切换至顺序播放 (off)：位于最后一首时「下一首」置灰，播到片尾自然停止不回绕
  await floatingLoopBtn.click();
  await expect(floatingLoopBtn).toHaveAttribute('data-loop-mode', 'off');
  await expect(floatingLoopBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(floatingBar.getByRole('button', { name: '下一首原声曲' })).toBeDisabled();

  const lastMaxOff = Number(await floatingRange.getAttribute('max'));
  await floatingRange.fill(String(Math.max(0, lastMaxOff - 0.35).toFixed(2)));
  await floatingRange.dispatchEvent('change');
  await expect(floatingBar.getByRole('button', { name: '继续播放' })).toBeVisible({ timeout: 6000 });
  await expect(floatingBar).toContainText(`《${lastEp.themeSong?.title}》`);

  // 切回列表循环 (list)
  await floatingLoopBtn.click();
  await expect(floatingLoopBtn).toHaveAttribute('data-loop-mode', 'list');
  await expect(floatingBar.getByRole('button', { name: '下一首原声曲' })).toBeEnabled();

  // 5. 单篇页验证：正停留在最后一篇听歌时，曲终自动回绕并跳转至 01 歌词页；手动首尾切曲同步回绕
  await page.goto(`/episode/${lastEp.slug}`);
  const leftPage = page.getByTestId('spread-left-page');
  await expect(leftPage).toBeVisible();
  await leftPage.getByTestId('console-tab-music').click();
  const consoleLoopBtn = leftPage.getByTestId('console-loop-btn');
  await expect(consoleLoopBtn).toHaveAttribute('data-loop-mode', 'list');
  await expect(leftPage.getByRole('button', { name: '下一首原声曲' })).toBeEnabled();
  await leftPage.getByRole('button', { name: '播放原声曲' }).click();
  await expect(leftPage.getByRole('button', { name: '暂停原声曲' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-console-loop-list.png') });

  const consoleRange = leftPage.locator('input[aria-label="拖动原声曲进度"]');
  await expect
    .poll(async () => Number(await consoleRange.getAttribute('max')), { timeout: 5000 })
    .toBeGreaterThan(20);
  const spreadLastMax = Number(await consoleRange.getAttribute('max'));
  await consoleRange.fill(String(Math.max(0, spreadLastMax - 0.35).toFixed(2)));
  await consoleRange.dispatchEvent('change');

  await expect(page).toHaveURL(new RegExp(`/episode/${firstEp.slug}$`), { timeout: 6000 });
  await expect(page.getByRole('heading', { level: 1, name: firstEp.title })).toBeVisible();
  await expect(leftPage.getByRole('button', { name: '暂停原声曲' })).toBeVisible();

  // 在 01 单篇点上一首回绕至最后一篇
  await leftPage.getByRole('button', { name: '上一首原声曲' }).click();
  await expect(page).toHaveURL(new RegExp(`/episode/${lastEp.slug}$`));
  await expect(leftPage.getByRole('button', { name: '暂停原声曲' })).toBeVisible();

  // 6. 异篇伴听不抢跳：后台播最后一首时跳转去读第 02 篇，曲终回绕至 01 仅更新底部浮条，页面仍留在第 02 篇
  await page.getByRole('link', { name: /全部小世界/ }).first().click();
  await expect(page).toHaveURL(/\/worlds$/);
  await page.getByTestId(`album-card-${secondEp.slug}`).locator('a').first().click();
  await expect(page).toHaveURL(new RegExp(`/episode/${secondEp.slug}$`));
  const spreadFloating = page.getByTestId('album-floating-bar');
  await expect(spreadFloating).toBeVisible();
  await expect(spreadFloating).toContainText(`《${lastEp.themeSong?.title}》`);

  const bgRange = spreadFloating.locator('input[aria-label="拖动全辑播放进度"]');
  const bgMax = Number(await bgRange.getAttribute('max'));
  await bgRange.fill(String(Math.max(0, bgMax - 0.35).toFixed(2)));
  await bgRange.dispatchEvent('change');

  await expect(spreadFloating).toContainText(`《${firstEp.themeSong?.title}》`, { timeout: 6000 });
  await expect(page).toHaveURL(new RegExp(`/episode/${secondEp.slug}$`));
  await expect(page.getByRole('heading', { level: 1, name: secondEp.title })).toBeVisible();

  expect(errors).toEqual([]);
});

test('holds previous lyric on short pauses and renders quiet breathing indicator during intro/long interludes on home, immersion, and lyrics stage', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;

  const parsePureLines = (raw?: string) =>
    (raw || '')
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => Boolean(l) && !/^\[[^\]]+\]$/.test(l));

  // 找到一首同时包含明显前奏、短句间停顿（0.6~4.5s）与长纯器乐间奏（>= 6s）的曲目
  let targetEp: CatalogEpisode | undefined;
  let targetLines: string[] = [];
  let shortGapIdx = -1;
  let longGapIdx = -1;

  let targetTimings: [number, number][] = [];
  for (const ep of catalog.episodes) {
    if (!ep.themeSong?.audioUrl) continue;
    const loaded = await resolveEpisodeLyricsForTest(page, ep);
    const timings = loaded.lyricTimings;
    const lines = parsePureLines(loaded.lyrics);
    if (!timings?.length || timings.length !== lines.length) continue;
    if (timings[0][0] < 5) continue;
    const sIdx = timings.findIndex(
      (range, i) =>
        i + 1 < timings.length &&
        timings[i + 1][0] - range[1] >= 0.6 &&
        timings[i + 1][0] - range[1] < 4.5
    );
    const lIdx = timings.findIndex(
      (range, i) => i + 1 < timings.length && timings[i + 1][0] - range[1] >= 6
    );
    if (sIdx >= 0 && lIdx >= 0) {
      targetEp = ep;
      targetLines = lines;
      targetTimings = timings;
      shortGapIdx = sIdx;
      longGapIdx = lIdx;
      break;
    }
  }

  expect(targetEp).toBeTruthy();
  const timings = targetTimings;
  const songTitle = targetEp!.themeSong!.title;

  const shortGapMidSec = (timings[shortGapIdx][1] + timings[shortGapIdx + 1][0]) / 2;
  const nextAfterShortMidSec = (timings[shortGapIdx + 1][0] + timings[shortGapIdx + 1][1]) / 2;
  const longGapTailHoldSec = timings[longGapIdx][1] + 0.5;
  const longGapMidSec = Math.min(
    timings[longGapIdx + 1][0] - 0.8,
    timings[longGapIdx][1] + 3.2
  );
  const nextAfterLongMidSec = (timings[longGapIdx + 1][0] + timings[longGapIdx + 1][1]) / 2;

  // 1. 首页聚焦目标篇章并验证 idle -> intro 呼吸符 -> 短空隙保持上一句 -> 下一句开唱 -> 长间奏呼吸符
  await page
    .getByTestId('aperture-dial-rail')
    .getByRole('tab', { name: new RegExp(targetEp!.title) })
    .click();
  const homeCaption = page.getByTestId('cinema-caption-line');
  await expect(homeCaption).toHaveAttribute('data-caption-mode', 'idle');
  await expect(homeCaption).toHaveAttribute('data-lyric-phase', 'static');

  await page.getByTestId('stage-play-focused-btn').click();
  const floatingBar = page.getByTestId('album-floating-bar');
  await expect(floatingBar).toBeVisible();
  const floatingRange = floatingBar.locator('input[aria-label="拖动全辑播放进度"]');
  await expect
    .poll(async () => Number(await floatingRange.getAttribute('max')), { timeout: 5000 })
    .toBeGreaterThan(20);

  // 前奏：显示静谧呼吸符，不再回退显示标志句或歌名
  await floatingRange.fill('1.0');
  await floatingRange.dispatchEvent('change');
  await expect(homeCaption).toHaveAttribute('data-caption-mode', 'music');
  await expect(homeCaption).toHaveAttribute('data-lyric-phase', 'intro');
  await expect(homeCaption.getByTestId('lyric-breath-indicator')).toBeVisible();
  await expect(homeCaption.getByTestId('lyric-breath-indicator')).toHaveAttribute(
    'data-breath-playing',
    'true'
  );
  await expect(homeCaption).not.toContainText(songTitle);
  await page.waitForTimeout(350);
  await page.screenshot({ path: testInfo.outputPath('desktop-home-music-intro-breath.png') });

  // 短句间空隙：保持上一句歌词不闪跳
  await floatingRange.fill(shortGapMidSec.toFixed(2));
  await floatingRange.dispatchEvent('change');
  await expect(homeCaption).toHaveAttribute('data-lyric-phase', 'hold');
  await expect(homeCaption).toHaveText(targetLines[shortGapIdx]);

  // 下一句开唱：自然切为下一句歌词
  await floatingRange.fill(nextAfterShortMidSec.toFixed(2));
  await floatingRange.dispatchEvent('change');
  await expect(homeCaption).toHaveAttribute('data-lyric-phase', 'singing');
  await expect(homeCaption).toHaveText(targetLines[shortGapIdx + 1]);

  // 长纯器乐间奏：先短暂保留上一句余韵，再转入静谧呼吸符
  await floatingRange.fill(longGapTailHoldSec.toFixed(2));
  await floatingRange.dispatchEvent('change');
  await expect(homeCaption).toHaveAttribute('data-lyric-phase', 'hold');
  await expect(homeCaption).toHaveText(targetLines[longGapIdx]);

  await floatingRange.fill(longGapMidSec.toFixed(2));
  await floatingRange.dispatchEvent('change');
  await expect(homeCaption).toHaveAttribute('data-lyric-phase', 'interlude');
  await expect(homeCaption.getByTestId('lyric-breath-indicator')).toBeVisible();
  await expect(homeCaption).not.toContainText(songTitle);

  // 暂停时呼吸符静默定格
  await floatingBar.getByRole('button', { name: '暂停播放' }).click();
  await expect(homeCaption.getByTestId('lyric-breath-indicator')).toHaveAttribute(
    'data-breath-playing',
    'false'
  );
  await floatingBar.getByRole('button', { name: '继续播放' }).click();
  await expect(homeCaption.getByTestId('lyric-breath-indicator')).toHaveAttribute(
    'data-breath-playing',
    'true'
  );

  // 2. 移动端 390px 首页呼吸符零溢出自检
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const mobileHomeNoOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth
  );
  expect(mobileHomeNoOverflow).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('mobile-390-home-music-breath.png') });

  // 3. 单篇页「熄灯听画」与双栏完整歌词视图验证
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/episode/${targetEp!.slug}`);
  const leftPage = page.getByTestId('spread-left-page');
  const rightPage = page.getByTestId('spread-right-page');
  await expect(leftPage).toBeVisible();
  await expect(rightPage).toBeVisible();

  await leftPage.getByTestId('console-tab-music').click();
  const playSongBtn = leftPage.getByRole('button', { name: '播放原声曲' });
  if (await playSongBtn.isVisible()) {
    await playSongBtn.click();
  }
  await expect(leftPage.getByRole('button', { name: '暂停原声曲' })).toBeVisible();

  // 双栏歌词在短句间空隙仍稳稳保持上一句高亮，不闪烁熄灭
  const spreadRange = leftPage.locator('input[aria-label="拖动原声曲进度"]');
  await spreadRange.fill(shortGapMidSec.toFixed(2));
  await spreadRange.dispatchEvent('change');
  await expect(rightPage.locator('[aria-label="歌词正文"] [aria-current="true"]')).toHaveText(
    targetLines[shortGapIdx]
  );

  // 双栏歌词在长间奏中段自然退去高亮
  await spreadRange.fill(longGapMidSec.toFixed(2));
  await spreadRange.dispatchEvent('change');
  await expect(rightPage.locator('[aria-label="歌词正文"] [aria-current="true"]')).toHaveCount(0);

  // 进入「熄灯听画」全链路验证前奏 / 短空隙 / 长间奏 / 开唱
  await page.getByTestId('enter-immersion-btn').click();
  const overlay = page.getByTestId('darkroom-immersion-overlay');
  await expect(overlay).toBeVisible();
  await expect(overlay).toHaveAttribute('data-immersion-mode', 'music');
  const immersionCaption = overlay.getByTestId('immersion-live-caption');
  const immersionRange = overlay.locator('input[aria-label="拖动沉浸播放进度"]');

  await immersionRange.fill('1.0');
  await immersionRange.dispatchEvent('change');
  await expect(immersionCaption).toHaveAttribute('data-lyric-phase', 'intro');
  await expect(immersionCaption.getByTestId('lyric-breath-indicator')).toBeVisible();
  await expect(immersionCaption).not.toContainText(songTitle);
  await page.waitForTimeout(380);
  await page.screenshot({ path: testInfo.outputPath('desktop-immersion-music-intro-breath.png') });

  await immersionRange.fill(shortGapMidSec.toFixed(2));
  await immersionRange.dispatchEvent('change');
  await expect(immersionCaption).toHaveAttribute('data-lyric-phase', 'hold');
  await expect(immersionCaption).toHaveText(targetLines[shortGapIdx]);

  await immersionRange.fill(longGapMidSec.toFixed(2));
  await immersionRange.dispatchEvent('change');
  await expect(immersionCaption).toHaveAttribute('data-lyric-phase', 'interlude');
  await expect(immersionCaption.getByTestId('lyric-breath-indicator')).toBeVisible();
  await page.waitForTimeout(380);
  await page.screenshot({
    path: testInfo.outputPath('desktop-immersion-music-interlude-breath.png'),
  });

  await immersionRange.fill(nextAfterLongMidSec.toFixed(2));
  await immersionRange.dispatchEvent('change');
  await expect(immersionCaption).toHaveAttribute('data-lyric-phase', 'singing');
  await expect(immersionCaption).toHaveText(targetLines[longGapIdx + 1]);
  await page.waitForTimeout(380);
  await page.screenshot({ path: testInfo.outputPath('desktop-immersion-music-singing.png') });

  await overlay.getByTestId('immersion-close-btn').click();
  await expect(overlay).toHaveCount(0);

  expect(errors).toEqual([]);
});
