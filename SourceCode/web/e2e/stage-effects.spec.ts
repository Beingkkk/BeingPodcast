import { expect, test } from '@playwright/test';

interface CatalogEpisode {
  slug: string;
  episodeNumber: number;
  title: string;
  themeSong?: {
    title: string;
    audioUrl?: string;
    lyrics?: string;
    lyricTimings?: [number, number][];
  };
}

interface CatalogPayload {
  episodes: CatalogEpisode[];
}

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

  // 1. 第一页（/）：100dvh 暗房光学巨幕 × 精密天文游标，零溢出、无目录堆砌
  await expect(page.getByTestId('cinema-entrance')).toBeVisible();
  await expect(page.getByTestId('aperture-backdrop')).toHaveAttribute('data-atmosphere-orbit', '1');
  await expect(page.getByTestId('cinema-stage')).toBeVisible();
  await expect(page.getByTestId('aperture-dial-rail')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Being 的世界' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: ordered[0].title })).toBeVisible();
  await expect(page.getByTestId('open-all-worlds-link')).toBeVisible();
  await expect(page.getByTestId('album-floating-bar')).toHaveCount(0);

  // 桌面端首屏零纵向溢出（真正 100dvh 聚焦入口）
  const fitsViewport = await page.evaluate(
    () =>
      document.documentElement.scrollWidth <= window.innerWidth &&
      document.documentElement.scrollHeight <= window.innerHeight + 2
  );
  expect(fitsViewport).toBe(true);

  await page.screenshot({ path: testInfo.outputPath('desktop-cinema-home-ep01.png') });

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
  await expect(firstCard.locator('[data-vinyl-state="spinning"]')).toHaveCount(1);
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

  // 带原声曲进入单篇：左页呈现唯一统一双轨控台与旋转洒光黑胶，右侧自动切至舒展「同情绪歌词」
  await expect(leftPage.getByTestId('unified-track-console')).toBeVisible();
  await expect(leftPage.locator('[data-vinyl-state="spinning"]')).toHaveCount(1);
  await expect(leftPage.getByRole('button', { name: '暂停原声曲' })).toBeVisible();
  await expect(rightPage.getByTestId('lyrics-stage-panel')).toBeVisible();
  await expect(rightPage.getByRole('region', { name: '歌词正文' })).toBeVisible();

  const spreadLightCanvas = leftPage.getByTestId('rhythm-light-canvas');
  await expect(spreadLightCanvas).toHaveAttribute('data-rhythm-mode', 'music');
  await expect(spreadLightCanvas).toHaveAttribute('data-rhythm-active', 'true');
  await page.waitForTimeout(550);
  const spreadMusicFrameA = await spreadLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await page.waitForTimeout(360);
  const spreadMusicFrameB = await spreadLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  expect(spreadMusicFrameA).not.toBe(spreadMusicFrameB);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-music.png') });

  // 4b. 听歌期间一键切回「文章正文」：边听歌边读文不断流，黑胶持续旋转
  await rightPage.getByTestId('content-tab-article').click();
  await expect(rightPage.getByRole('article', { name: '文章正文' })).toBeVisible();
  await expect(leftPage.locator('[data-vinyl-state="spinning"]')).toHaveCount(1);
  await expect(leftPage.getByRole('button', { name: '暂停原声曲' })).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-music-reading.png') });

  // 5. 在左页统一控台切至「听我读」并开播：音频互斥切回朗读态，黑胶收拢停转，画作四边呈现真色水彩漫洇
  await leftPage.getByTestId('console-tab-narration').click();
  await leftPage.getByRole('button', { name: '播放朗读' }).click();
  await expect(leftPage.getByRole('button', { name: '暂停朗读' })).toBeVisible();
  await expect(leftPage.locator('[data-vinyl-state="resting"]')).toHaveCount(1);
  await expect(spreadLightCanvas).toHaveAttribute('data-rhythm-mode', 'narration');
  await expect(spreadLightCanvas).toHaveAttribute('data-rhythm-active', 'true');
  await expect(spreadLightCanvas).toHaveAttribute('data-narration-style', 'watercolor-bleed');
  await page.waitForTimeout(750);
  const spreadNarrationFrameA = await spreadLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await page.waitForTimeout(420);
  const spreadNarrationFrameB = await spreadLightCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  expect(spreadNarrationFrameA).not.toBe(spreadNarrationFrameB);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-narration.png') });

  // 6. 翻到下一篇，验证静默切换不自动播放且默认回到「文章正文」
  const thirdEp = ordered[2];
  if (thirdEp) {
    await rightPage.getByRole('button', { name: new RegExp(thirdEp.title) }).click();
    await expect(page).toHaveURL(new RegExp(`/episode/${thirdEp.slug}$`));
    await expect(leftPage.getByRole('button', { name: '播放朗读' })).toBeVisible();
    await expect(leftPage.locator('[data-vinyl-state="resting"]')).toHaveCount(1);
    await expect(rightPage.getByRole('article', { name: '文章正文' })).toBeVisible();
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
  expect(errors).toEqual([]);
});

test('supports Scheme A cover lightbox, clickable vinyl, canvas echo, God-throws-dice coin toss, and quote clip', async ({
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

  // 1. 方案 A：单击满幅封面打开暗房高清无字原画灯箱，按 Esc 关闭
  await page.getByTestId('cinema-cover-trigger').click();
  const lightbox = page.getByTestId('artwork-lightbox');
  await expect(lightbox).toBeVisible();
  await page.waitForTimeout(420);
  await page.screenshot({ path: testInfo.outputPath('desktop-artwork-lightbox.png') });
  await page.keyboard.press('Escape');
  await expect(lightbox).toHaveCount(0);

  // 2. 真实点击半露黑胶唱片右侧露出边缘，直接落针开播原声曲
  const vinylBtn = page.getByTestId('cinema-vinyl-trigger');
  const vinylBox = await vinylBtn.boundingBox();
  expect(vinylBox).toBeTruthy();
  if (vinylBox) {
    await page.mouse.click(vinylBox.x + vinylBox.width - 14, vinylBox.y + vinylBox.height / 2);
  }
  await expect(vinylBtn).toHaveAttribute('data-stage-vinyl-state', 'spinning');
  await expect(page.getByTestId('album-floating-bar')).toBeVisible();

  // 3. 双击暗房空白画布，触发测绘准星与隐藏短句微注脚
  await page.mouse.dblclick(1180, 145);
  await expect(page.getByTestId('canvas-whisper-echo')).toBeVisible();

  // 4. 用真实两次间隔鼠标单击直接点在猫耳星球圆徽正中（模拟真人双击），验证原位弹出立体硬币回正且绝不切篇、绝不中断播放
  const initialHeading = await page.getByRole('heading', { level: 2 }).textContent();
  const logoBadgeBox = await page
    .getByTestId('brand-logo-trigger')
    .locator('span')
    .first()
    .boundingBox();
  expect(logoBadgeBox).toBeTruthy();
  if (logoBadgeBox) {
    const cx = logoBadgeBox.x + logoBadgeBox.width / 2;
    const cy = logoBadgeBox.y + logoBadgeBox.height / 2;
    await page.mouse.click(cx, cy);
    await page.waitForTimeout(140);
    await page.mouse.click(cx, cy);
  }
  const coinOverlay = page.getByTestId('coin-oracle-overlay');
  await expect(coinOverlay).toBeVisible();
  await expect(page.getByTestId('coin-oracle-slogan')).toContainText("BEING'S SMALL WORLD");
  await page.waitForTimeout(1680);
  await page.screenshot({ path: testInfo.outputPath('desktop-coin-oracle.png') });

  // 等待硬币飞回左上角归位，验证保持原篇章且黑胶仍在平稳旋转
  await expect(coinOverlay).toHaveCount(0, { timeout: 3500 });
  const nextHeading = await page.getByRole('heading', { level: 2 }).textContent();
  expect(nextHeading).toBe(initialHeading);
  await expect(vinylBtn).toHaveAttribute('data-stage-vinyl-state', 'spinning');

  // 5. 打开暗房扉页式「关于」弹层，验证无二维码、主站含原色 Logo、公开工程笔记飞书入口与双邮箱直邮/复制
  await page.getByRole('button', { name: '关于' }).click();
  const aboutModal = page.getByTestId('about-modal');
  await expect(aboutModal).toBeVisible();
  await expect(aboutModal.locator('img[src*="wx-qr"]')).toHaveCount(0);
  await expect(aboutModal.getByTestId('about-main-site-link').locator('img')).toHaveCount(1);
  await expect(aboutModal.getByTestId('about-feishu-link')).toContainText('公开工程笔记');
  await expect(aboutModal.getByTestId('about-feishu-link')).toHaveAttribute(
    'href',
    'https://feishu.cn/wiki/EPtjwHBCtiPUVmkoedIcbnVxnFN'
  );
  await expect(aboutModal.getByTestId('about-email-link')).toHaveAttribute(
    'href',
    'mailto:being_xiong@outlook.com'
  );
  await expect(aboutModal.getByTestId('about-secondary-email-link')).toHaveAttribute(
    'href',
    'mailto:15196392867@163.com'
  );
  await page.waitForTimeout(420);
  await page.screenshot({ path: testInfo.outputPath('desktop-about-modal.png') });
  await aboutModal.getByTestId('about-copy-email-btn').click();
  await expect(aboutModal.getByTestId('about-copy-email-btn')).toContainText('已复制');
  await aboutModal.getByTestId('about-copy-secondary-email-btn').click();
  await expect(aboutModal.getByTestId('about-copy-secondary-email-btn')).toContainText('已复制');
  await page.keyboard.press('Escape');
  await expect(aboutModal).toHaveCount(0);

  // 6. 点击「翻开这一篇」触发 WebGL 星盘光圈「吸入画中（dive-into-painting）」转场
  await page.getByTestId('open-focused-chapter-link').click();
  const divePortal = page.getByTestId('spatial-artwork-flight');
  await expect(divePortal).toHaveAttribute('data-flight-kind', 'dive-into-painting');
  await expect(page.getByTestId('vortex-portal-canvas')).toBeVisible();
  await page.waitForTimeout(360);
  await page.screenshot({ path: testInfo.outputPath('desktop-dive-into-painting.png') });
  await page.waitForTimeout(160);
  await page.screenshot({ path: testInfo.outputPath('desktop-dive-iris-open.png') });
  await expect(page).toHaveURL(/\/episode\//);
  await expect(divePortal).toHaveCount(0, { timeout: 2500 });
  // 此时原声曲续播中，右侧自动停在歌词舞台；点击「文章正文」不断流切回正文，双击抄录金句仍不打断音乐
  await page.getByTestId('content-tab-article').click();
  const article = page.getByRole('article', { name: '文章正文' });
  await expect(article).toBeVisible();
  await article.locator('span[role="button"]').first().dblclick();
  await expect(page.getByTestId('quote-copied-toast')).toContainText('已抄录这一句');
  await expect(page.getByTestId('spread-left-page').locator('[data-vinyl-state="spinning"]')).toHaveCount(1);

  // 7. 点击「← 首页」触发 WebGL 反向解旋「从画中退出（emerge-from-painting）」并断言回首页严丝合缝满屏无黑边
  await page.getByTestId('back-to-gallery-link').click();
  const emergePortal = page.getByTestId('spatial-artwork-flight');
  await expect(emergePortal).toHaveAttribute('data-flight-kind', 'emerge-from-painting');
  await page.waitForTimeout(430);
  await page.screenshot({ path: testInfo.outputPath('desktop-emerge-from-painting.png') });
  await expect(page).toHaveURL(/\/$/);
  await expect(emergePortal).toHaveCount(0, { timeout: 2500 });
  await page.waitForTimeout(350);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(initialHeading || '');
  await page.screenshot({ path: testInfo.outputPath('desktop-home-returned-fullbleed.png') });

  const fullBleedAfterEpisode = await page.evaluate(() => {
    const routeWrap = document.querySelector('[data-route-group="cinema"]') as HTMLElement | null;
    const entrance = document.querySelector('[data-testid="cinema-entrance"]') as HTMLElement | null;
    const backdrop = document.querySelector('[data-testid="aperture-backdrop"]') as HTMLElement | null;
    const er = entrance?.getBoundingClientRect();
    const br = backdrop?.getBoundingClientRect();
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      routeTransform: routeWrap ? getComputedStyle(routeWrap).transform : 'missing',
      entranceRect: er ? { left: er.left, top: er.top, width: er.width, height: er.height } : null,
      backdropRect: br ? { left: br.left, top: br.top, width: br.width, height: br.height } : null,
    };
  });
  expect(fullBleedAfterEpisode.routeTransform).toBe('none');
  expect(fullBleedAfterEpisode.entranceRect?.left).toBe(0);
  expect(fullBleedAfterEpisode.entranceRect?.top).toBe(0);
  expect(Math.abs((fullBleedAfterEpisode.entranceRect?.width || 0) - fullBleedAfterEpisode.vw)).toBeLessThanOrEqual(1);
  expect(Math.abs((fullBleedAfterEpisode.entranceRect?.height || 0) - fullBleedAfterEpisode.vh)).toBeLessThanOrEqual(1);
  expect(fullBleedAfterEpisode.backdropRect?.left).toBe(0);
  expect(fullBleedAfterEpisode.backdropRect?.top).toBe(0);
  expect(Math.abs((fullBleedAfterEpisode.backdropRect?.width || 0) - fullBleedAfterEpisode.vw)).toBeLessThanOrEqual(1);
  expect(Math.abs((fullBleedAfterEpisode.backdropRect?.height || 0) - fullBleedAfterEpisode.vh)).toBeLessThanOrEqual(1);

  // 8. 再验证从「全部小世界」返回首页同样 100% 满屏贴合、零黑边、无残留 transform
  await page.getByTestId('open-all-worlds-link').click();
  await expect(page).toHaveURL(/\/worlds$/);
  await expect(page.getByTestId('worlds-gallery-page')).toBeVisible();
  await page.waitForTimeout(450);
  await page.getByTestId('back-to-cinema-link').click();
  await expect(page).toHaveURL(/\/$/);
  await page.waitForTimeout(550);
  const fullBleedAfterWorlds = await page.evaluate(() => {
    const routeWrap = document.querySelector('[data-route-group="cinema"]') as HTMLElement | null;
    const entrance = document.querySelector('[data-testid="cinema-entrance"]') as HTMLElement | null;
    const er = entrance?.getBoundingClientRect();
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      routeTransform: routeWrap ? getComputedStyle(routeWrap).transform : 'missing',
      entranceRect: er ? { left: er.left, top: er.top, width: er.width, height: er.height } : null,
    };
  });
  expect(fullBleedAfterWorlds.routeTransform).toBe('none');
  expect(fullBleedAfterWorlds.entranceRect?.left).toBe(0);
  expect(fullBleedAfterWorlds.entranceRect?.top).toBe(0);
  expect(Math.abs((fullBleedAfterWorlds.entranceRect?.width || 0) - fullBleedAfterWorlds.vw)).toBeLessThanOrEqual(1);
  expect(Math.abs((fullBleedAfterWorlds.entranceRect?.height || 0) - fullBleedAfterWorlds.vh)).toBeLessThanOrEqual(1);

  expect(errors).toEqual([]);
});

test('upgrades bottom aperture dial rail into smooth sliding Leica ring when episodes exceed viewport', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.route('**/data/catalog.json', async (route) => {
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
  await expect(dialRail).toHaveAttribute('data-dial-offset', '0');

  // 1. 真实鼠标轻微拖拽 12px 不得跨篇瞬移（仍稳在卷 1）；再拖拽一个步距丝滑切至卷 2
  const dialViewport = dialRail.locator('div.cursor-grab').first();
  const vpBox = await dialViewport.boundingBox();
  expect(vpBox).toBeTruthy();
  if (vpBox) {
    const startX = vpBox.x + vpBox.width * 0.65;
    const startY = vpBox.y + vpBox.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX - 12, startY, { steps: 3 });
    await page.mouse.up();
    await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 1');

    // 按步距拖至卷 2，验证相邻篇顺滑可达
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX - 90, startY, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 2');

    // 向右拖回卷 1，验证左边界首篇可达
    await page.mouse.move(vpBox.x + vpBox.width * 0.35, startY);
    await page.mouse.down();
    await page.mouse.move(vpBox.x + vpBox.width * 0.35 + 100, startY, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 1');

    // 轨内按下后垂直移出并在轨外松开，再无按键重新滑入移动，断言无悬空粘连拖拽
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX - 2, startY - 80, { steps: 3 });
    await page.mouse.up();
    await page.mouse.move(startX, startY);
    await page.mouse.move(startX - 260, startY, { steps: 8 });
    await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 1');
  }

  // 2. 连续按右方向键步进到第 10 篇，验证标尺带向左平滑滚动居中锁定，且整页仍零横向溢出
  for (let i = 0; i < 9; i += 1) {
    await page.keyboard.press('ArrowRight');
  }
  await page.waitForTimeout(650);
  const offsetAfter = Number(await dialRail.getAttribute('data-dial-offset'));
  expect(offsetAfter).toBeLessThan(-300);

  // 3. 从第 10 篇向左拖至末篇卷 14，验证右边界末篇同样可拖达
  if (vpBox) {
    const dragStart = vpBox.x + vpBox.width * 0.78;
    const dragY = vpBox.y + vpBox.height / 2;
    await page.mouse.move(dragStart, dragY);
    await page.mouse.down();
    await page.mouse.move(dragStart - 450, dragY, { steps: 12 });
    await page.mouse.up();
    await expect(page.getByRole('heading', { level: 2 })).toContainText('卷 14');
  }

  const noOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth
  );
  expect(noOverflow).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('desktop-dial-scrollable-14ep.png') });

  expect(errors).toEqual([]);
});

test('enforces review regression guards: coin early dismiss, modal isolation, short laptop viewport, offscreen return, and repeated WebGL portals', async ({
  page,
}) => {
  const errors: string[] = [];
  const webglWarnings: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    } else if (msg.type() === 'warning' && /Too many active WebGL contexts/i.test(msg.text())) {
      webglWarnings.push(msg.text());
    }
  });

  // 1. 矮屏桌面（1280x640）+ 末篇长标题 + 唱机条展开：不锁死裁切，可自然滚到底部刻度尺且 color-scheme 为 dark
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.goto('/');
  await expect(page.getByTestId('cinema-stage')).toBeVisible();

  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  const ordered = catalog.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
  expect(ordered.length).toBeGreaterThanOrEqual(3);

  const colorScheme = await page.evaluate(
    () => window.getComputedStyle(document.documentElement).colorScheme
  );
  expect(colorScheme).toBe('dark');

  await page.getByTestId('play-full-ep-btn').click();
  const floatingBar = page.getByTestId('album-floating-bar');
  await expect(floatingBar).toBeVisible();

  // 切换到第 3 篇后，双击唱机条不触发画布彩蛋，且暂停再继续不强行拉回第 1 篇
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const thirdTitle = ordered[2].title;
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(thirdTitle);

  const barBox = await floatingBar.boundingBox();
  expect(barBox).toBeTruthy();
  if (barBox) {
    await page.mouse.dblclick(barBox.x + 160, barBox.y + barBox.height / 2);
  }
  await expect(page.getByTestId('canvas-whisper-echo')).toHaveCount(0);

  await floatingBar.getByRole('button', { name: '暂停播放' }).click();
  await floatingBar.getByRole('button', { name: '继续播放' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(thirdTitle);

  // 切到末篇（第 6 篇长标题）验证矮屏下刻度尺不被 overflow-hidden 截断，滚动后完整可交互
  await page.getByTestId('aperture-dial-rail').getByRole('tab').last().scrollIntoViewIfNeeded();
  await page.getByTestId('aperture-dial-rail').getByRole('tab').last().click();
  await expect(page.getByTestId('open-focused-chapter-link')).toBeVisible();

  // 2. 硬币彩蛋中途点击提前关闭（<= 600ms 快速卸载，不卡 2.85s）+ Escape 关闭
  await page.setViewportSize({ width: 1440, height: 900 });
  const triggerCoin = async () => {
    const badgeBox = await page
      .getByTestId('brand-logo-trigger')
      .locator('span')
      .first()
      .boundingBox();
    expect(badgeBox).toBeTruthy();
    if (badgeBox) {
      const cx = badgeBox.x + badgeBox.width / 2;
      const cy = badgeBox.y + badgeBox.height / 2;
      await page.mouse.click(cx, cy);
      await page.waitForTimeout(130);
      await page.mouse.click(cx, cy);
    }
  };

  await triggerCoin();
  const coinOverlay = page.getByTestId('coin-oracle-overlay');
  await expect(coinOverlay).toBeVisible();
  await page.waitForTimeout(700);
  await page.mouse.click(720, 450);
  await expect(coinOverlay).toHaveCount(0, { timeout: 700 });

  // 立即点击「关于」按钮验证遮罩已无点击拦截
  await page.getByRole('button', { name: '关于' }).click();
  await expect(page.getByTestId('about-modal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('about-modal')).toHaveCount(0);

  // Escape 关闭硬币彩蛋
  await triggerCoin();
  await expect(coinOverlay).toBeVisible();
  await page.waitForTimeout(350);
  await page.keyboard.press('Escape');
  await expect(coinOverlay).toHaveCount(0, { timeout: 700 });

  // 3. 单篇灯箱打开时屏蔽全局 Space 朗读播放快捷键
  await page.getByTestId('open-focused-chapter-link').click();
  await expect(page).toHaveURL(/\/episode\//);
  await expect(page.getByTestId('spatial-artwork-flight')).toHaveCount(0, { timeout: 2500 });
  const leftPage = page.getByTestId('spread-left-page');
  await expect(leftPage).toBeVisible();
  await leftPage.getByRole('button', { name: '播放朗读' }).click();
  await leftPage.getByRole('button', { name: '暂停朗读' }).click();

  await leftPage.getByTestId('sleeve-cover-trigger').click();
  await expect(page.getByTestId('artwork-lightbox')).toBeVisible();
  await page.keyboard.press('Space');
  await page.waitForTimeout(180);
  await expect(leftPage.getByRole('button', { name: /^(播放朗读|继续朗读)$/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('artwork-lightbox')).toHaveCount(0);

  // 4. /worlds 滚离顶部后点击「聚焦入口」不触发视口外负坐标飞移
  await page.goto('/worlds');
  await expect(page.getByTestId('worlds-gallery-page')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(150);
  await page.getByTestId('back-to-cinema-link').click();
  await expect(page.getByTestId('spatial-artwork-flight')).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('cinema-stage')).toBeVisible();

  // 5. 连续 9 轮进出单篇触发 18 次 WebGL 旋涡创建与释放，断言零上下文配额告警与零异常
  for (let round = 0; round < 9; round += 1) {
    await page.getByTestId('open-focused-chapter-link').click();
    await expect(page).toHaveURL(/\/episode\//);
    await expect(page.getByTestId('spread-right-page')).toBeVisible();
    await page.getByTestId('back-to-gallery-link').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId('cinema-stage')).toBeVisible();
  }
  await expect(page.getByTestId('spatial-artwork-flight')).toHaveCount(0, { timeout: 2500 });

  expect(webglWarnings).toEqual([]);
  expect(errors).toEqual([]);
});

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
  const timedEp = catalog.episodes.find(
    (ep) => ep.themeSong?.audioUrl && (ep.themeSong.lyricTimings?.length ?? 0) >= 25
  );
  expect(timedEp).toBeTruthy();
  const timings = timedEp!.themeSong!.lyricTimings!;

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

  // 4. 在暖色调篇章（EP06）切至朗读态截取对照截图，验证四边真色水彩漫洇随画作色温自然切换
  await leftPage.getByTestId('console-tab-narration').click();
  await leftPage.getByRole('button', { name: '播放朗读' }).click();
  await expect(leftPage.getByTestId('rhythm-light-canvas')).toHaveAttribute(
    'data-narration-style',
    'watercolor-bleed'
  );
  await page.waitForTimeout(850);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-narration-ep06.png') });

  expect(errors).toEqual([]);
});
