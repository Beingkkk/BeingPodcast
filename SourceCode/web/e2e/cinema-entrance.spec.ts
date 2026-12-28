import { expect, test } from '@playwright/test';
import { formatExpectedDotDate, type CatalogEpisode, type CatalogPayload } from './helpers/catalog';

test('renders darkroom cinema entrance, precision dial, second-page worlds gallery, and dual-protagonist spread', async ({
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
  expect(ordered.length).toBeGreaterThanOrEqual(2);
  const latestEp = ordered[ordered.length - 1];

  // 1. 第一页（/）：100dvh 暗房光学巨幕 × 精密天文游标，默认聚焦最新一篇，零溢出、无目录堆砌
  await expect(page.getByTestId('cinema-entrance')).toBeVisible();
  await expect(page.getByTestId('aperture-backdrop')).toHaveAttribute(
    'data-atmosphere-orbit',
    String(((Math.max(1, latestEp.episodeNumber) - 1) % 6) + 1)
  );
  await expect(page.getByTestId('linen-canvas-weave')).toBeVisible();
  await expect(page.getByTestId('cinema-stage')).toBeVisible();
  await expect(page.getByTestId('aperture-dial-rail')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Being 的世界' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: latestEp.title })).toBeVisible();
  await expect(page.getByTestId('cinema-episode-date')).toHaveText(formatExpectedDotDate(latestEp));
  await expect(page.getByTestId('open-all-worlds-link')).toBeVisible();
  await expect(page.getByRole('link', { name: /浏览全部.*小世界/ })).toHaveCount(0);
  await expect(page.getByTestId('album-floating-bar')).toHaveCount(0);

  // 桌面端首屏零纵向溢出（真正 100dvh 聚焦入口）
  const fitsViewport = await page.evaluate(
    () =>
      document.documentElement.scrollWidth <= window.innerWidth &&
      document.documentElement.scrollHeight <= window.innerHeight + 2
  );
  expect(fitsViewport).toBe(true);

  await page.screenshot({ path: testInfo.outputPath('desktop-cinema-home-latest.png') });

  // 2. 通过底部精密天文游标切换到第 3 篇，验证暗房光场与标题丝滑联动
  const thirdOrdered = ordered[2];
  if (thirdOrdered) {
    await page
      .getByTestId('aperture-dial-rail')
      .getByRole('tab', { name: new RegExp(thirdOrdered.title) })
      .click();
    await expect(page.getByTestId('aperture-backdrop')).toHaveAttribute('data-atmosphere-orbit', '3');
    await expect(page.getByRole('heading', { level: 2, name: thirdOrdered.title })).toBeVisible();
    await page.waitForTimeout(700);
    await page.screenshot({ path: testInfo.outputPath('desktop-cinema-home-ep03.png') });
  }

  // 验证首页触发整辑连播：暗房唱机条升起、首页巨幕黑胶开启节奏洒光且不挤爆视口
  await page.getByTestId('play-full-ep-btn').click();
  const floatingBar = page.getByTestId('album-floating-bar');
  await expect(floatingBar).toBeVisible();
  if (ordered[0].themeSong?.title) {
    await expect(floatingBar.getByText(`《${ordered[0].themeSong.title}》`)).toBeVisible();
  }
  const homeLightCanvas = page.getByTestId('cinema-stage').getByTestId('rhythm-light-canvas');
  await expect(homeLightCanvas).toHaveAttribute('data-rhythm-mode', 'music');
  await expect(homeLightCanvas).toHaveAttribute('data-rhythm-active', 'true');
  await expect(homeLightCanvas).toHaveAttribute('data-music-style', 'luminous-arc');
  await page.waitForTimeout(650);
  const homeFrameA = await homeLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await page.waitForTimeout(380);
  const homeFrameB = await homeLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  expect(homeFrameA).not.toBe(homeFrameB);
  const homeHasLitPixels = await homeLightCanvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const ctx = c.getContext('2d');
    if (!ctx || !c.width || !c.height) return false;
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let lit = 0;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] > 10) lit += 1;
    }
    return lit > 30;
  });
  expect(homeHasLitPixels).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('desktop-cinema-home-playing.png') });

  // 3. 点击右上角「全部小世界」进入第二页 /worlds，验证全部正序画墙与旋转黑胶
  await page.getByTestId('open-all-worlds-link').click();
  await expect(page).toHaveURL(/\/worlds$/);
  await expect(page.getByTestId('worlds-gallery-page')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: '全部小世界' })).toBeVisible();

  const cards = page.locator('[data-testid^="album-card-"]');
  await expect(cards).toHaveCount(ordered.length);
  const renderedIds = await cards.evaluateAll((els) =>
    els.map((el) => el.getAttribute('data-testid'))
  );
  expect(renderedIds).toEqual(ordered.map((ep) => `album-card-${ep.slug}`));

  const firstCard = page.getByTestId(`album-card-${ordered[0].slug}`);
  await expect(firstCard.getByTestId('sleeve-date')).toHaveText(formatExpectedDotDate(ordered[0]));
  await expect(firstCard.locator('[data-vinyl-state="spinning"]')).toHaveCount(1);
  const worldsMainSiteLink = page.getByTestId('worlds-main-site-link');
  await expect(worldsMainSiteLink).toHaveAttribute('href', 'https://www.being.net.ai');
  await expect(worldsMainSiteLink).toContainText('www.being.net.ai');
  await page.waitForTimeout(650);
  await page.screenshot({ path: testInfo.outputPath('desktop-worlds-gallery.png') });

  // 4. 切到下一首原声曲并「翻开此篇」，验证无缝续播进入单篇双主角书页
  await floatingBar.getByRole('button', { name: '下一首原声曲' }).click();
  const secondEp = ordered[1];
  if (secondEp.themeSong?.title) {
    await expect(floatingBar.getByText(`《${secondEp.themeSong.title}》`)).toBeVisible();
  }

  await floatingBar.getByRole('link', { name: /翻开此篇|读文/ }).click();
  await expect(page).toHaveURL(new RegExp(`/episode/${secondEp.slug}$`));

  const leftPage = page.getByTestId('spread-left-page');
  const rightPage = page.getByTestId('spread-right-page');
  await expect(leftPage).toBeVisible();
  await expect(rightPage).toBeVisible();
  await expect(rightPage.getByRole('heading', { level: 1, name: secondEp.title })).toBeVisible();
  await expect(rightPage.getByTestId('episode-header-date')).toHaveText(
    `写于 ${formatExpectedDotDate(secondEp)}`
  );

  // 带原声曲进入单篇：左页呈现唯一统一双轨控台与旋转洒光黑胶，右侧自动切至舒展「同情绪歌词」
  await expect(leftPage.getByTestId('unified-track-console')).toBeVisible();
  await expect(leftPage.locator('[data-vinyl-state="spinning"]')).toHaveCount(1);
  await expect(leftPage.getByRole('button', { name: '暂停原声曲' })).toBeVisible();
  await expect(rightPage.getByTestId('lyrics-stage-panel')).toBeVisible();
  await expect(rightPage.getByRole('region', { name: '歌词正文' })).toBeVisible();

  const spreadLightCanvas = leftPage.getByTestId('rhythm-light-canvas');
  await expect(spreadLightCanvas).toHaveAttribute('data-rhythm-mode', 'music');
  await expect(spreadLightCanvas).toHaveAttribute('data-rhythm-active', 'true');
  await expect(spreadLightCanvas).toHaveAttribute('data-music-style', 'luminous-arc');
  await expect(page.getByTestId('reader-thought-progress')).toBeVisible();
  await page.waitForTimeout(550);
  const spreadMusicFrameA = await spreadLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await page.waitForTimeout(360);
  const spreadMusicFrameB = await spreadLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  expect(spreadMusicFrameA).not.toBe(spreadMusicFrameB);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-music.png') });

  // 4b. 听歌期间一键切回「文章正文」：边听歌边读文不断流，黑胶持续旋转，文末展示飞书创建时间落款
  await rightPage.getByTestId('content-tab-article').click();
  await expect(rightPage.getByRole('article', { name: '文章正文' })).toBeVisible();
  const colophon = rightPage.getByTestId('episode-colophon-date');
  await expect(colophon).toHaveText(`写于 ${formatExpectedDotDate(secondEp)}`);
  await expect(leftPage.locator('[data-vinyl-state="spinning"]')).toHaveCount(1);
  await expect(leftPage.getByRole('button', { name: '暂停原声曲' })).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-music-reading.png') });
  await colophon.scrollIntoViewIfNeeded();
  await expect
    .poll(async () => page.getByTestId('aperture-backdrop').getAttribute('data-light-climate'), {
      timeout: 2500,
    })
    .toBe('dusk');
  await page.waitForTimeout(200);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-colophon-date.png') });
  await page.evaluate(() => window.scrollTo(0, 0));

  // 5. 在左页统一控台切至「听我读」并开播：音频互斥切回朗读态，黑胶收拢停转，画作四边呈现真色厚涂笔触呼吸
  await leftPage.getByTestId('console-tab-narration').click();
  await leftPage.getByRole('button', { name: '播放朗读' }).click();
  await expect(leftPage.getByRole('button', { name: '暂停朗读' })).toBeVisible();
  await expect(leftPage.locator('[data-vinyl-state="resting"]')).toHaveCount(1);
  await expect(spreadLightCanvas).toHaveAttribute('data-rhythm-mode', 'narration');
  await expect(spreadLightCanvas).toHaveAttribute('data-rhythm-active', 'true');
  await expect(spreadLightCanvas).toHaveAttribute('data-narration-style', 'impasto-brush');
  await rightPage.getByRole('article', { name: '文章正文' }).locator('span[role="button"]').first().click();
  await expect(rightPage.locator('.transcript-brush-active')).toHaveCount(1, { timeout: 3000 });
  await page.waitForTimeout(750);
  const spreadNarrationFrameA = await spreadLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await page.waitForTimeout(420);
  const spreadNarrationFrameB = await spreadLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  expect(spreadNarrationFrameA).not.toBe(spreadNarrationFrameB);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-narration.png') });

  // 6. 翻到下一篇：不自动播新篇，且不打断上一篇正在播放的朗读（由底部异篇浮条优雅接管）
  const thirdEp = ordered[2];
  if (thirdEp) {
    await rightPage.getByRole('button', { name: new RegExp(thirdEp.title) }).click();
    await expect(page).toHaveURL(new RegExp(`/episode/${thirdEp.slug}$`));
    await expect(leftPage.getByRole('button', { name: '播放朗读' })).toBeVisible();
    await expect(leftPage.locator('[data-vinyl-state="resting"]')).toHaveCount(1);
    await expect(rightPage.getByRole('article', { name: '文章正文' })).toBeVisible();
    const otherBar = page.getByTestId('album-floating-bar');
    await expect(otherBar).toBeVisible();
    await expect(otherBar).toContainText(secondEp.title);
    await expect(otherBar.getByRole('button', { name: '暂停播放' })).toBeVisible();
  }

  expect(errors).toEqual([]);
});

test('degrades vinyl spin and aura animation cleanly under prefers-reduced-motion', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  await page.getByTestId('play-full-ep-btn').click();
  await expect(page.getByTestId('album-floating-bar')).toBeVisible();

  const animationName = await page
    .locator('.vinyl-spinning')
    .first()
    .evaluate((el) => window.getComputedStyle(el).animationName);
  expect(animationName).toBe('none');
  await expect(page.getByTestId('cinema-stage').getByTestId('rhythm-light-canvas')).toHaveAttribute(
    'data-rhythm-state',
    'reduced'
  );
  await expect(page.getByTestId('cinema-pointer-canvas')).toHaveAttribute(
    'data-playground-state',
    'reduced'
  );
  expect(errors).toEqual([]);
});

test('upgrades bottom aperture dial rail into smooth sliding Leica ring when episodes exceed viewport', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.route(/\/data\/catalog\.json(\?.*)?$/, async (route) => {
    const resp = await route.fetch();
    const data = (await resp.json()) as CatalogPayload;
    const base = data.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
    const expanded: CatalogEpisode[] = [];
    for (let i = 0; i < 14; i += 1) {
      const src = base[i % base.length];
      expanded.push({
        ...src,
        slug: `${src.slug}-extra-${i + 1}`,
        episodeNumber: i + 1,
        title: `${src.title} · 卷 ${i + 1}`,
      });
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...data, episodes: expanded }),
    });
  });

  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto('/');

  const dialRail = page.getByTestId('aperture-dial-rail');
  await expect(dialRail).toBeVisible();
  await expect(dialRail).toHaveAttribute('data-dial-scrollable', 'true');
  await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 14');
  await expect
    .poll(async () => Number(await dialRail.getAttribute('data-dial-offset')), { timeout: 2000 })
    .toBeLessThan(-300);

  // 1. 真实鼠标轻微拖拽 12px 不得跨篇瞬移（仍稳在卷 14）；向右拖一个步距丝滑切至卷 13，再拖回卷 14 验证右边界末篇可达
  const dialViewport = dialRail.locator('div.cursor-grab').first();
  const vpBox = await dialViewport.boundingBox();
  expect(vpBox).toBeTruthy();
  if (vpBox) {
    const startX = vpBox.x + vpBox.width * 0.35;
    const startY = vpBox.y + vpBox.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 12, startY, { steps: 3 });
    await page.mouse.up();
    await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 14');

    // 按步距拖至卷 13，验证相邻篇顺滑可达
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 90, startY, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 13');

    // 向左拖回卷 14，验证右边界末篇可达
    await page.mouse.move(vpBox.x + vpBox.width * 0.65, startY);
    await page.mouse.down();
    await page.mouse.move(vpBox.x + vpBox.width * 0.65 - 100, startY, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 14');

    // 轨内按下后垂直移出并在轨外松开，再无按键重新滑入移动，断言无悬空粘连拖拽
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 2, startY - 80, { steps: 3 });
    await page.mouse.up();
    await page.mouse.move(startX, startY);
    await page.mouse.move(startX + 260, startY, { steps: 8 });
    await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 14');
  }

  // 2. 连续按左方向键步进到第 5 篇，再向右拖至首篇卷 1，验证左边界首篇同样可拖达且偏移回到 0
  for (let i = 0; i < 9; i += 1) {
    await page.keyboard.press('ArrowLeft');
  }
  await page.waitForTimeout(650);
  await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 5');

  if (vpBox) {
    const dragStart = vpBox.x + vpBox.width * 0.22;
    const dragY = vpBox.y + vpBox.height / 2;
    await page.mouse.move(dragStart, dragY);
    await page.mouse.down();
    await page.mouse.move(dragStart + 450, dragY, { steps: 12 });
    await page.mouse.up();
    await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 1');
    await expect(dialRail).toHaveAttribute('data-dial-offset', '0');
  }

  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth
  );
  expect(noOverflow).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('desktop-dial-scrollable-14ep.png') });

  expect(errors).toEqual([]);
});

test('syncs homepage narration audio, watercolor bleed, live transcript caption, dual-track floating bar, and darkroom pointer/click easter eggs', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('request', (req) => requests.push(req.url()));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await expect(page.getByTestId('cinema-stage')).toBeVisible();
  await page.waitForTimeout(350);

  // 1. 静默首屏严格零音频、零文稿 JSON、零高清灯箱图预拉取，且桌面 100dvh 零溢出
  expect(requests.filter((u) => /\.(mp3|m4a|mp4|wav)(\?|$)/i.test(u))).toEqual([]);
  expect(requests.filter((u) => /transcript\.json(\?|$)/i.test(u))).toEqual([]);
  expect(requests.filter((u) => /cover-hd\.webp(\?|$)/i.test(u))).toEqual([]);
  const fitsDesktopViewport = await page.evaluate(
    () =>
      document.documentElement.scrollWidth <= window.innerWidth &&
      document.documentElement.scrollHeight <= window.innerHeight + 2
  );
  expect(fitsDesktopViewport).toBe(true);

  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  const ordered = catalog.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
  const latestEp = ordered[ordered.length - 1];
  expect(latestEp).toBeTruthy();

  // 2. 首页一键点击「听我读」：文稿音频开播、四边真色水彩漫洇生效、黑胶收拢、浮条切换朗读态并支持倍速与实时文稿句同步
  const narrationBtn = page.getByTestId('stage-play-narration-btn');
  await expect(narrationBtn).toBeVisible();
  await narrationBtn.click();
  await expect(narrationBtn).toHaveAttribute('data-narration-active', 'true');
  await expect(narrationBtn).toContainText('暂停朗读');

  const homeLightCanvas = page.getByTestId('cinema-stage').getByTestId('rhythm-light-canvas');
  await expect(homeLightCanvas).toHaveAttribute('data-rhythm-mode', 'narration');
  await expect(homeLightCanvas).toHaveAttribute('data-rhythm-active', 'true');
  await expect(homeLightCanvas).toHaveAttribute('data-narration-style', 'impasto-brush');
  await expect(page.getByTestId('cinema-vinyl-trigger')).toHaveAttribute(
    'data-stage-vinyl-state',
    'resting'
  );
  await expect(
    page.getByTestId('aperture-dial-rail').locator('[data-dial-playing-mode="narration"]')
  ).toHaveCount(1);

  const floatingBar = page.getByTestId('album-floating-bar');
  await expect(floatingBar).toBeVisible();
  await expect(floatingBar).toHaveAttribute('data-floating-track', 'narration');
  await expect(floatingBar.getByTestId('floating-narration-thumb')).toBeVisible();

  // 校验朗读画布像素动态变化
  await page.waitForTimeout(700);
  const narFrameA = await homeLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await page.waitForTimeout(380);
  const narFrameB = await homeLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  expect(narFrameA).not.toBe(narFrameB);

  // 拖动浮条进度到正文中段，验证首页字幕位实时同步出真实朗读文稿句子
  const floatingRange = floatingBar.locator('input[aria-label="拖动全辑播放进度"]');
  await floatingRange.fill('35');
  await floatingRange.dispatchEvent('change');
  const captionEl = page.getByTestId('cinema-caption-line');
  await expect(captionEl).toHaveAttribute('data-caption-mode', 'narration');
  await expect
    .poll(async () => (await captionEl.textContent())?.trim().length ?? 0, { timeout: 3000 })
    .toBeGreaterThan(6);
  expect(requests.some((u) => /transcript\.json(\?|$)/i.test(u))).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('desktop-cinema-home-narration.png') });

  // 倍速按钮循环切换 + 暂停朗读后浮窗仍温柔驻留不消失 + 再续播
  const rateBtn = floatingBar.getByTestId('floating-rate-btn');
  await expect(rateBtn).toHaveText('1x');
  await rateBtn.click();
  await expect(rateBtn).toHaveText('1.25x');

  await floatingBar.getByRole('button', { name: '暂停播放' }).click();
  await expect(floatingBar).toBeVisible();
  await expect(page.getByTestId('cinema-narration-badge')).toContainText('朗读已暂停');
  await floatingBar.getByRole('button', { name: '继续播放' }).click();
  await expect(page.getByTestId('cinema-narration-badge')).toContainText('BEING 朗读中');

  // 3. 带朗读从首页「翻开此篇」进入单篇，再点「← 首页」返回：全程不断流并同步首页朗读画境
  await floatingBar.getByRole('link', { name: /翻开此篇|读文/ }).click();
  await expect(page).toHaveURL(new RegExp(`/episode/${latestEp.slug}$`));
  await expect(page.getByTestId('spread-left-page').getByRole('button', { name: '暂停朗读' })).toBeVisible();

  await page.getByTestId('back-to-gallery-link').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('spatial-artwork-flight')).toHaveCount(0, { timeout: 2500 });
  await expect(page.getByTestId('stage-play-narration-btn')).toHaveAttribute(
    'data-narration-active',
    'true'
  );
  await expect(page.getByTestId('cinema-stage').getByTestId('rhythm-light-canvas')).toHaveAttribute(
    'data-rhythm-mode',
    'narration'
  );

  // 4. 浮窗一键切换为原声曲：首页即时切回黑胶旋转 + 香槟金节拍洒光
  await floatingBar.getByTestId('floating-switch-track-btn').click();
  await expect(floatingBar).toHaveAttribute('data-floating-track', 'music');
  await expect(page.getByTestId('cinema-stage').getByTestId('rhythm-light-canvas')).toHaveAttribute(
    'data-rhythm-mode',
    'music'
  );
  await expect(page.getByTestId('cinema-vinyl-trigger')).toHaveAttribute(
    'data-stage-vinyl-state',
    'spinning'
  );

  // 5. 首页点击 × 移动暗房湿光油画彩蛋验证（柔焦显影光池 + 微尘轻漾 + 油画罩染光波 + 长按湿光厚涂笔触）
  const playgroundCanvas = page.getByTestId('cinema-pointer-canvas');
  await expect(playgroundCanvas).toBeVisible();
  await expect(playgroundCanvas).toHaveAttribute('data-playground-style', 'impasto-oil');

  // 5a. 移动指针经过暗房空白区域触发无边界柔焦显影光池与微尘轻漾动态绘制
  await page.mouse.move(1160, 140);
  await page.mouse.move(1240, 210, { steps: 6 });
  await page.mouse.move(1290, 165, { steps: 6 });
  await expect(playgroundCanvas).toHaveAttribute('data-playground-state', 'live');
  await page.waitForTimeout(260);
  const pgHasPixels = await playgroundCanvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const ctx = c.getContext('2d');
    if (!ctx || !c.width || !c.height) return false;
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < data.length; i += 32) {
      if (data[i] > 3) return true;
    }
    return false;
  });
  expect(pgHasPixels).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('desktop-cinema-hover-soft-bokeh.png') });

  // 5b. 连续 5 次轻点暗房空白区触发全屏测绘脉冲与隐秘暗房手记签
  for (let i = 0; i < 5; i += 1) {
    await page.mouse.click(1220, 150);
    await page.waitForTimeout(90);
  }
  await expect(page.getByTestId('canvas-streak-note')).toBeVisible();
  expect(Number(await playgroundCanvas.getAttribute('data-ripple-count'))).toBeGreaterThanOrEqual(5);
  await page.waitForTimeout(220);
  await page.screenshot({ path: testInfo.outputPath('desktop-cinema-streak-note.png') });

  // 5c. 长按暗房空白区 >= 380ms 触发慢门曝光刻度环，松手锁定 EXP LOCKED
  await page.mouse.move(1260, 240);
  await page.mouse.down();
  await page.waitForTimeout(520);
  await expect(playgroundCanvas).toHaveAttribute('data-hold-active', 'true');
  await page.screenshot({ path: testInfo.outputPath('desktop-cinema-longpress-exposure.png') });
  await page.mouse.up();
  await expect(playgroundCanvas).toHaveAttribute('data-hold-active', 'false');
  await expect(playgroundCanvas).toHaveAttribute('data-last-exposure', /^\d+\.\ds$/);

  // 5d. 点击白墨手写艺术字：触发香槟金流光重镀与暗房私语短句轮换
  const taglineEl = page.getByTestId('cinema-tagline');
  const defaultTagline = (await taglineEl.textContent())?.trim() || '';
  await page.getByTestId('cinema-wordmark-trigger').click();
  await expect(taglineEl).toHaveAttribute('data-tagline-whisper', 'true');
  const whisperText = (await taglineEl.textContent())?.trim() || '';
  expect(whisperText).not.toBe(defaultTagline);
  await page.waitForTimeout(260);
  await page.screenshot({ path: testInfo.outputPath('desktop-cinema-wordmark-whisper.png') });

  // 5e. 点击分割丝线右侧香槟金小菱形：随机跃迁至不同小世界且绝不打断正在播放的音频
  const headingBeforeCompass = (await page.getByRole('heading', { level: 2 }).textContent())?.trim();
  await page.getByTestId('cinema-compass-trigger').click();
  await expect
    .poll(async () => (await page.getByRole('heading', { level: 2 }).textContent())?.trim(), {
      timeout: 2000,
    })
    .not.toBe(headingBeforeCompass);
  await expect(floatingBar).toBeVisible();
  await expect(floatingBar.getByRole('button', { name: '暂停播放' })).toBeVisible();

  // 6. 390px 移动端首页朗读态验证零横向溢出
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId('stage-play-narration-btn').click();
  await expect(page.getByTestId('album-floating-bar')).toHaveAttribute(
    'data-floating-track',
    'narration'
  );
  await page.waitForTimeout(450);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  await page.screenshot({ path: testInfo.outputPath('mobile-390-cinema-narration.png') });

  expect(errors).toEqual([]);
});
