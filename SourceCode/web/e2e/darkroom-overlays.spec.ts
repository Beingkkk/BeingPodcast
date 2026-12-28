import { expect, test } from '@playwright/test';
import { formatExpectedDotDate, type CatalogPayload } from './helpers/catalog';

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

  // 1. 方案 A：单击满幅封面打开暗房高清无字原画灯箱（惰性加载 1024px 高清版），按 Esc 关闭
  await page.getByTestId('cinema-cover-trigger').click();
  const lightbox = page.getByTestId('artwork-lightbox');
  await expect(lightbox).toBeVisible();
  await expect(lightbox.getByTestId('lightbox-hd-cover')).toHaveCount(1);
  await page.waitForTimeout(480);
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
  const aboutMainSiteLink = aboutModal.getByTestId('about-main-site-link');
  await expect(aboutMainSiteLink.locator('img')).toHaveCount(1);
  await expect(aboutMainSiteLink).toHaveAttribute('href', 'https://www.being.net.ai');
  await expect(aboutMainSiteLink).toContainText('www.being.net.ai');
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

test('supports Darkroom Immersion Mode via button and L/Esc shortcuts with live narration/music brush & light', async ({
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
  const ordered = catalog.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
  const targetEp = ordered[ordered.length - 1];
  expect(targetEp).toBeTruthy();

  await page.goto(`/episode/${targetEp.slug}`);
  const leftPage = page.getByTestId('spread-left-page');
  await expect(leftPage).toBeVisible();

  // 1. 先开播朗读并跳入正文第一句，再点击顶栏「熄灯听画」进入纯画听绪沉浸态
  await leftPage.getByRole('button', { name: '播放朗读' }).click();
  await page.getByRole('article', { name: '文章正文' }).locator('span[role="button"]').first().click();
  await page.getByTestId('enter-immersion-btn').click();

  const overlay = page.getByTestId('darkroom-immersion-overlay');
  await expect(overlay).toBeVisible();
  await expect(overlay).toHaveAttribute('data-immersion-mode', 'narration');
  await expect(overlay.getByTestId('rhythm-light-canvas')).toHaveAttribute(
    'data-narration-style',
    'impasto-brush'
  );
  await expect(overlay.getByTestId('immersion-live-caption')).toBeVisible();
  await page.waitForTimeout(750);
  await page.screenshot({ path: testInfo.outputPath('desktop-immersion-narration.png') });

  // 2. 沉浸态内直接切换原声曲：半露黑胶浮出 + 印象派破碎光斑流转
  if (targetEp.themeSong?.audioUrl) {
    await overlay.getByTestId('immersion-music-btn').click();
    await expect(overlay).toHaveAttribute('data-immersion-mode', 'music');
    await expect(overlay.getByTestId('rhythm-light-canvas')).toHaveAttribute(
      'data-music-style',
      'luminous-arc'
    );
    await page.waitForTimeout(750);
    await page.screenshot({ path: testInfo.outputPath('desktop-immersion-music.png') });
  }

  // 3. Esc 亮灯返回不断流；L 键可再次一键切入并再按 L 关闭
  await page.keyboard.press('Escape');
  await expect(overlay).toHaveCount(0);
  await page.keyboard.press('KeyL');
  await expect(overlay).toBeVisible();
  await page.keyboard.press('KeyL');
  await expect(overlay).toHaveCount(0);

  // 4. 390px 移动端呼出熄灯听画，验证零横向溢出
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId('enter-immersion-btn').click();
  await expect(overlay).toBeVisible();
  await page.waitForTimeout(550);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  await page.screenshot({ path: testInfo.outputPath('mobile-390-immersion.png') });
  await overlay.getByTestId('immersion-close-btn').click();
  await expect(overlay).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('reveals quiet dip-pen artist signatures only in lightbox, darkroom immersion, and article colophon with per-episode corner selection', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  const ordered = catalog.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
  const epBottomLeft = ordered.find((ep) => ep.coverSignatureCorner === 'bottom-left');
  const epDefaultRight = ordered.find(
    (ep) => ep.slug !== epBottomLeft?.slug && ep.coverSignatureCorner !== 'bottom-left'
  );
  expect(epBottomLeft).toBeTruthy();
  expect(epDefaultRight).toBeTruthy();

  // 1. 首页与 /worlds 常规视图零画角落款
  await page.goto('/');
  await expect(page.getByTestId('cinema-stage')).toBeVisible();
  await expect(page.getByTestId('artwork-artist-signature')).toHaveCount(0);

  await page.goto('/worlds');
  await expect(page.getByTestId('worlds-gallery-page')).toBeVisible();
  await expect(page.getByTestId('artwork-artist-signature')).toHaveCount(0);

  // 2. 默认右下角单集（EP01/EP06 等）：单篇常规左页零画角落款，文末呈同源手稿落款；打开灯箱后在右下角显影且悬停微亮
  await page.goto(`/episode/${epDefaultRight!.slug}`);
  const leftPage = page.getByTestId('spread-left-page');
  await expect(leftPage).toBeVisible();
  await expect(page.getByTestId('artwork-artist-signature')).toHaveCount(0);

  const colophon = page.getByTestId('episode-colophon-date');
  await expect(colophon).toBeVisible();
  await expect(colophon.getByTestId('colophon-artist-signature')).toBeVisible();
  await colophon.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({ path: testInfo.outputPath('desktop-colophon-signature.png') });

  await leftPage.getByTestId('sleeve-cover-trigger').click();
  const lightbox = page.getByTestId('artwork-lightbox');
  await expect(lightbox).toBeVisible();
  const rightSig = lightbox.getByTestId('artwork-artist-signature');
  await expect(rightSig).toBeVisible();
  await expect(rightSig).toHaveAttribute('data-signature-corner', 'bottom-right');
  const expectedRightYear = `'${String(epDefaultRight!.createdAt || epDefaultRight!.publishedAt).slice(2, 4)}`;
  await expect(rightSig).toHaveAttribute('data-signature-year', expectedRightYear);
  await page.waitForTimeout(400);
  await page.screenshot({ path: testInfo.outputPath('desktop-lightbox-signature-bottom-right.png') });

  // 悬停画幅时落款由低存在感平稳微亮
  const restOpacity = await rightSig.evaluate((el) => Number(getComputedStyle(el).opacity));
  const artBox = await lightbox.locator('.group\\/artwork').boundingBox();
  expect(artBox).toBeTruthy();
  if (artBox) {
    await page.mouse.move(artBox.x + artBox.width * 0.5, artBox.y + artBox.height * 0.5);
  }
  await page.waitForTimeout(550);
  const hoverOpacity = await rightSig.evaluate((el) => Number(getComputedStyle(el).opacity));
  expect(hoverOpacity).toBeGreaterThan(restOpacity + 0.15);
  await page.screenshot({ path: testInfo.outputPath('desktop-lightbox-signature-hover.png') });

  await page.keyboard.press('Escape');
  await expect(lightbox).toHaveCount(0);

  // 3. 配置 bottom-left 的单集（EP07）：灯箱与熄灯听画均落在左下暗石堤角
  await page.goto(`/episode/${epBottomLeft!.slug}`);
  await expect(page.getByTestId('spread-left-page')).toBeVisible();
  await expect(page.getByTestId('artwork-artist-signature')).toHaveCount(0);

  await page.getByTestId('spread-left-page').getByTestId('sleeve-cover-trigger').click();
  await expect(lightbox).toBeVisible();
  const leftSig = lightbox.getByTestId('artwork-artist-signature');
  await expect(leftSig).toBeVisible();
  await expect(leftSig).toHaveAttribute('data-signature-corner', 'bottom-left');
  const expectedLeftYear = `'${String(epBottomLeft!.createdAt || epBottomLeft!.publishedAt).slice(2, 4)}`;
  await expect(leftSig).toHaveAttribute('data-signature-year', expectedLeftYear);
  await page.waitForTimeout(450);
  await page.screenshot({ path: testInfo.outputPath('desktop-lightbox-signature-bottom-left.png') });

  // 从灯箱直切熄灯听画，验证熄灯画角同样呈现左下角隐秘落款
  await lightbox.getByTestId('lightbox-enter-immersion-btn').click();
  const immersion = page.getByTestId('darkroom-immersion-overlay');
  await expect(immersion).toBeVisible();
  const immersionSig = immersion.getByTestId('artwork-artist-signature');
  await expect(immersionSig).toBeVisible();
  await expect(immersionSig).toHaveAttribute('data-signature-corner', 'bottom-left');
  await page.waitForTimeout(450);
  await page.screenshot({ path: testInfo.outputPath('desktop-immersion-signature-bottom-left.png') });
  await page.keyboard.press('Escape');
  await expect(immersion).toHaveCount(0);

  // 4. 390px 移动端验证文末落款与灯箱画角落款零横向溢出
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileColophon = page.getByTestId('episode-colophon-date');
  await expect(mobileColophon.getByTestId('colophon-artist-signature')).toBeVisible();
  await mobileColophon.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  await page.screenshot({ path: testInfo.outputPath('mobile-390-colophon-signature.png') });

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByTestId('sleeve-cover-trigger').click();
  await expect(lightbox.getByTestId('artwork-artist-signature')).toBeVisible();
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  await page.screenshot({ path: testInfo.outputPath('mobile-390-lightbox-signature.png') });

  expect(errors).toEqual([]);
});

test('verifies raking light, Blueprint X-Ray, vinyl inertia, dial detent, colophon pigments, quote postcard, and gallery spectrum index', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  const audioFileRequests: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('request', (req) => {
    if (/\.(mp3|m4a|mp4|wav)(\?|$)/i.test(req.url())) {
      audioFileRequests.push(req.url());
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  const ordered = catalog.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
  expect(ordered.length).toBeGreaterThanOrEqual(3);

  // 1. 首页时辰氛围属性 + 徕卡刻度尺棘轮声开关（默认静音，开启后步进切换仍零音频文件请求）
  const entrance = page.getByTestId('cinema-entrance');
  await expect(entrance).toHaveAttribute(
    'data-circadian-phase',
    /^(midnight|dawn|day|twilight|late-evening)$/
  );
  const detentBtn = page.getByTestId('dial-detent-toggle');
  await expect(detentBtn).toHaveAttribute('aria-pressed', 'false');
  await detentBtn.click();
  await expect(detentBtn).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(160);
  expect(audioFileRequests).toEqual([]);

  // 2. 架构底稿透视（Blueprint X-Ray）：三击顶栏英文标开启、Escape 退出，再敲击暗号 `arch` 开关
  const bpTrigger = page.getByTestId('blueprint-wordmark-trigger');
  await bpTrigger.click();
  await page.waitForTimeout(80);
  await bpTrigger.click();
  await page.waitForTimeout(80);
  await bpTrigger.click();

  const blueprint = page.getByTestId('blueprint-xray-overlay');
  await expect(blueprint).toBeVisible();
  await expect(blueprint.getByTestId('blueprint-stamp')).toContainText('架构图在外面，这里是留白。');
  await expect(blueprint.getByTestId('blueprint-spec-panel')).toBeVisible();
  await page.waitForTimeout(320);
  await page.screenshot({ path: testInfo.outputPath('desktop-blueprint-xray-home.png') });
  await page.keyboard.press('Escape');
  await expect(blueprint).toHaveCount(0);

  await page.keyboard.type('arch', { delay: 40 });
  await expect(blueprint).toBeVisible();
  // 缩窗至小窗口（< 1024px）自动收起，且小窗口/手机端敲击 arch 或三击顶栏均不弹出透视
  await page.setViewportSize({ width: 768, height: 900 });
  await expect(blueprint).toHaveCount(0);
  await page.keyboard.type('arch', { delay: 40 });
  await bpTrigger.click();
  await bpTrigger.click();
  await bpTrigger.click();
  await expect(blueprint).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });

  // 3. 原画灯箱「美术馆掠射侧光」（Raking Light）：指针滑过画幅产生真实法线高光与阴影像素
  await page.getByTestId('cinema-cover-trigger').click();
  const lightbox = page.getByTestId('artwork-lightbox');
  await expect(lightbox).toBeVisible();
  const rakingCanvas = lightbox.getByTestId('raking-light-canvas');
  await expect(rakingCanvas).toBeVisible();
  const artBox = await lightbox.locator('.group\\/artwork').boundingBox();
  expect(artBox).toBeTruthy();
  if (artBox) {
    await page.mouse.move(artBox.x + artBox.width * 0.32, artBox.y + artBox.height * 0.38);
    await page.mouse.move(artBox.x + artBox.width * 0.56, artBox.y + artBox.height * 0.44, {
      steps: 8,
    });
  }
  await expect(rakingCanvas).toHaveAttribute('data-raking-state', 'active');
  await page.waitForTimeout(340);
  const rakingLitPixels = await rakingCanvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const ctx = c.getContext('2d');
    if (!ctx || !c.width || !c.height) return 0;
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let lit = 0;
    for (let i = 3; i < d.length; i += 16) {
      if (d[i] > 18) lit += 1;
    }
    return lit;
  });
  expect(rakingLitPixels).toBeGreaterThan(80);
  await page.screenshot({ path: testInfo.outputPath('desktop-lightbox-raking-light.png') });
  await page.keyboard.press('Escape');
  await expect(lightbox).toHaveCount(0);

  // 4. 黑胶唱盘真实物理惯性：起播旋转 → 暂停进入 coasting 缓停并保留非零角度后归于 idle
  await page.getByTestId('stage-play-focused-btn').click();
  const rotor = page.getByTestId('cinema-vinyl-trigger').locator('[data-vinyl-physics]').first();
  await expect(rotor).toHaveAttribute('data-vinyl-physics', 'spinning');
  await page.waitForTimeout(480);
  await page.getByTestId('album-floating-bar').getByRole('button', { name: '暂停播放' }).click();
  await expect
    .poll(async () => rotor.getAttribute('data-vinyl-physics'), { timeout: 2000 })
    .toBe('idle');
  const restedTransform = await rotor.evaluate((el) => (el as HTMLElement).style.transform);
  expect(restedTransform).toMatch(/^rotate\([0-9.]+deg\)$/);

  // 5. 第二页 /worlds「画色光谱索引」：悬停联动聚焦与卡片柔暗，点击锁定与重置，390px 零溢出
  await page.goto('/worlds');
  await expect(page.getByTestId('worlds-gallery-page')).toBeVisible();
  const spectrumBar = page.getByTestId('gallery-spectrum-bar');
  await expect(spectrumBar).toBeVisible();

  const targetEp = ordered[1];
  const otherEp = ordered[0];
  const targetSwatch = spectrumBar.getByTestId(`spectrum-swatch-${targetEp.slug}`);
  await targetSwatch.hover();
  await expect(spectrumBar.getByTestId('spectrum-active-label')).toContainText(targetEp.title);
  await expect(
    page.locator(`[data-spectrum-match="highlighted"] [data-testid="album-card-${targetEp.slug}"]`)
  ).toHaveCount(1);
  await expect(
    page.locator(`[data-spectrum-match="dimmed"] [data-testid="album-card-${otherEp.slug}"]`)
  ).toHaveCount(1);
  await expect
    .poll(
      async () =>
        page
          .locator(`[data-spectrum-match="dimmed"]`)
          .first()
          .evaluate((el) => Number(getComputedStyle(el).opacity)),
      { timeout: 1500 }
    )
    .toBeLessThan(0.4);
  await page.waitForTimeout(160);
  await page.screenshot({ path: testInfo.outputPath('desktop-worlds-spectrum-hover.png') });

  await targetSwatch.click();
  await expect(spectrumBar.getByTestId('spectrum-clear-btn')).toBeVisible();
  await spectrumBar.getByTestId('spectrum-clear-btn').click();
  await expect(page.locator('[data-spectrum-match="dimmed"]')).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(180);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  await page.screenshot({ path: testInfo.outputPath('mobile-390-worlds-spectrum.png') });

  // 6. 单篇页：点击文末 Being 签名展开 5 色颜料档案 + 双击金句「存为画签」生成 1080×1440 PNG 预览 + 熄灯听画掠射侧光
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/episode/${targetEp.slug}`);
  const rightPage = page.getByTestId('spread-right-page');
  await expect(rightPage).toBeVisible();

  const colophon = page.getByTestId('episode-colophon-date');
  await colophon.scrollIntoViewIfNeeded();
  await expect(colophon).toHaveText(`写于 ${formatExpectedDotDate(targetEp)}`);
  await colophon.getByTestId('colophon-artist-signature').click();
  const drawer = page.getByTestId('colophon-pigment-drawer');
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('[data-testid^="colophon-swatch-"]')).toHaveCount(5);
  await expect(colophon).toHaveText(`写于 ${formatExpectedDotDate(targetEp)}`);
  await page.waitForTimeout(360);
  await page.screenshot({ path: testInfo.outputPath('desktop-colophon-pigment-drawer.png') });

  // 双击正文句子 → 弹出含「存为画签」入口的轻提示 → 渲染 1080x1440 暗房油画画签
  await page.evaluate(() => window.scrollTo(0, 0));
  const firstSentence = rightPage
    .getByRole('article', { name: '文章正文' })
    .locator('span[role="button"]')
    .nth(1);
  await firstSentence.dblclick();
  const toast = page.getByTestId('quote-copied-toast');
  await expect(toast).toBeVisible();
  await toast.getByTestId('save-quote-postcard-btn').click();

  const postcardModal = page.getByTestId('quote-postcard-modal');
  await expect(postcardModal).toBeVisible();
  const postcardImg = postcardModal.getByTestId('quote-postcard-preview');
  await expect(postcardImg).toBeVisible({ timeout: 5000 });
  const postcardDims = await postcardImg.evaluate((el) => {
    const img = el as HTMLImageElement;
    return {
      isPng: img.src.startsWith('data:image/png'),
      w: img.naturalWidth,
      h: img.naturalHeight,
    };
  });
  expect(postcardDims).toEqual({ isPng: true, w: 1080, h: 1440 });
  await page.waitForTimeout(260);
  await page.screenshot({ path: testInfo.outputPath('desktop-quote-postcard-modal.png') });
  await page.keyboard.press('Escape');
  await expect(postcardModal).toHaveCount(0);

  // 熄灯听画内同样支持美术馆掠射侧光
  await page.keyboard.press('l');
  const immersion = page.getByTestId('darkroom-immersion-overlay');
  await expect(immersion).toBeVisible();
  const immersionRaking = immersion.getByTestId('raking-light-canvas');
  const immArtBox = await immersion.locator('.group\\/artwork').boundingBox();
  expect(immArtBox).toBeTruthy();
  if (immArtBox) {
    await page.mouse.move(immArtBox.x + immArtBox.width * 0.45, immArtBox.y + immArtBox.height * 0.45);
    await page.mouse.move(immArtBox.x + immArtBox.width * 0.62, immArtBox.y + immArtBox.height * 0.52, {
      steps: 6,
    });
  }
  await expect(immersionRaking).toHaveAttribute('data-raking-state', 'active');
  await page.keyboard.press('Escape');
  await expect(immersion).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('flips collector vinyl to etched SIDE B archive without interrupting music playback on desktop and mobile', async ({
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
  const ordered = catalog.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
  const latestEp = ordered[ordered.length - 1];
  expect(latestEp?.themeSong?.audioUrl).toBeTruthy();

  // 1. 先在首页起播原声曲，再经由原画灯箱「翻看 SIDE B」打开收藏压片档案，验证音频全程不断流
  await page.getByTestId('stage-play-focused-btn').click();
  const floatingBar = page.getByTestId('album-floating-bar');
  await expect(floatingBar).toBeVisible();
  await expect(floatingBar.getByRole('button', { name: '暂停播放' })).toBeVisible();

  await page.getByTestId('cinema-cover-trigger').click();
  const lightbox = page.getByTestId('artwork-lightbox');
  await expect(lightbox).toBeVisible();
  await lightbox.getByTestId('open-vinyl-side-b-btn').click();
  await expect(lightbox).toHaveCount(0);

  const sideBModal = page.getByTestId('vinyl-side-b-modal');
  await expect(sideBModal).toBeVisible();
  await expect(sideBModal).toHaveAttribute('data-vinyl-face', 'B');
  await expect(sideBModal).toContainText("PRESSED IN BEING'S SMALL WORLD");
  await expect(sideBModal).toContainText('SIDE B · ARCHIVE PRESSING');
  await expect(sideBModal.getByTestId('vinyl-side-b-epigraph')).toBeVisible();
  await expect(sideBModal.locator('[data-testid^="vinyl-side-b-swatch-"]')).toHaveCount(5);

  // 悬停第 1 枚油画颜料微珠验证下方微读数实时显示 HEX 色值
  await sideBModal.getByTestId('vinyl-side-b-swatch-0').hover();
  await expect(sideBModal.getByTestId('vinyl-side-b-readout')).toContainText(/#[0-9A-F]{6}/);
  await page.mouse.move(40, 40);

  // 等待 3D 翻面弹簧停稳并截取桌面 SIDE B 真机画面
  await page.waitForTimeout(850);
  await page.screenshot({ path: testInfo.outputPath('desktop-vinyl-side-b.png') });

  // 2. 翻回 SIDE A（播歌态继续旋转）再按 F 键翻回 SIDE B，按 Esc 关闭且音乐依然续播不断流
  await sideBModal.getByTestId('vinyl-flip-toggle-btn').click();
  await expect(sideBModal).toHaveAttribute('data-vinyl-face', 'A');
  await expect(sideBModal.getByTestId('vinyl-side-b-play-btn')).toContainText('暂停');
  await page.waitForTimeout(850);
  await page.screenshot({ path: testInfo.outputPath('desktop-vinyl-side-a.png') });

  await page.keyboard.press('KeyF');
  await expect(sideBModal).toHaveAttribute('data-vinyl-face', 'B');
  await page.keyboard.press('Escape');
  await expect(sideBModal).toHaveCount(0);
  await expect(floatingBar.getByRole('button', { name: '暂停播放' })).toBeVisible();

  // 3. 首页题眉隐秘入口「原声《歌名》」一键直达 SIDE B，且首页仍保持 100dvh 零溢出
  const fitsDesktopViewport = await page.evaluate(
    () =>
      document.documentElement.scrollWidth <= window.innerWidth &&
      document.documentElement.scrollHeight <= window.innerHeight + 2
  );
  expect(fitsDesktopViewport).toBe(true);
  await page.getByTestId('cinema-side-b-trigger').click();
  await expect(sideBModal).toBeVisible();
  await expect(sideBModal).toHaveAttribute('data-vinyl-face', 'B');
  await sideBModal.getByTestId('vinyl-side-b-close').click();
  await expect(sideBModal).toHaveCount(0);

  // 4. 单篇页通过题眉「原声《歌名》」开启 SIDE B，并在 390px 移动端验证零横向溢出与完整可读性
  const spreadEp = ordered.find((ep) => ep.slug !== latestEp.slug && ep.themeSong?.title) || latestEp;
  await page.goto(`/episode/${spreadEp.slug}`);
  await expect(page.getByTestId('spread-right-page')).toBeVisible();
  await page.getByTestId('spread-vinyl-side-b-btn').click();
  await expect(sideBModal).toBeVisible();
  await expect(sideBModal).toHaveAttribute('data-vinyl-face', 'B');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(850);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  await page.screenshot({ path: testInfo.outputPath('mobile-390-vinyl-side-b.png') });
  await page.keyboard.press('Escape');
  await expect(sideBModal).toHaveCount(0);

  // 5. prefers-reduced-motion 降级：零 3D 翻转动画且 A/B 切换正常
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByTestId('spread-vinyl-side-b-btn').click();
  await expect(sideBModal).toBeVisible();
  await expect(sideBModal).toHaveAttribute('data-vinyl-face', 'B');
  await sideBModal.getByTestId('vinyl-flip-toggle-btn').click();
  await expect(sideBModal).toHaveAttribute('data-vinyl-face', 'A');
  await page.keyboard.press('Escape');
  await expect(sideBModal).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('verifies folded transcript search, self-hosted editorial Latin serif, atelier About modal, and silent reading sheen', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  const externalFontReqs: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('request', (req) => {
    const u = req.url();
    if (
      u.includes('fonts.googleapis.com') ||
      u.includes('fonts.gstatic.com') ||
      u.includes('cdn.jsdelivr.net')
    ) {
      externalFontReqs.push(u);
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByTestId('cinema-stage')).toBeVisible();

  // 1. 验证自托管高对比衬线拉丁体 @font-face 已内联且加载，零外部字体 CDN 请求
  const fontCheck = await page.evaluate(async () => {
    const styleEl = document.head.querySelector('style[data-self-hosted-fonts]');
    const css = styleEl?.textContent || '';
    await document.fonts.ready;
    const loadedFamilies = Array.from(document.fonts)
      .filter((f) => f.status === 'loaded')
      .map((f) => f.family.replace(/["']/g, ''));
    return {
      hasEditorialLatinCss:
        css.includes('Being Editorial Latin') &&
        css.includes('unicode-range:') &&
        css.includes('size-adjust:'),
      hasEditorialLatinLoaded: loadedFamilies.includes('Being Editorial Latin'),
    };
  });
  expect(fontCheck.hasEditorialLatinCss).toBe(true);
  expect(fontCheck.hasEditorialLatinLoaded).toBe(true);
  expect(externalFontReqs).toEqual([]);
  await page.waitForTimeout(380);
  await page.screenshot({ path: testInfo.outputPath('desktop-cinema-latin-serif.png') });

  // 2. 验证「关于」暗房画册扉页弹层：清除旧圆环星轨水印、适配亚麻天光气质、桌面与移动端零溢出
  await page.getByRole('button', { name: '关于' }).click();
  const aboutModal = page.getByTestId('about-modal');
  await expect(aboutModal).toBeVisible();
  await expect(aboutModal).toHaveAttribute('data-about-theme', 'atelier-linen');
  await expect(aboutModal.locator('circle[stroke-dasharray]')).toHaveCount(0);
  await expect(aboutModal.locator('img[src*="wx-qr"]')).toHaveCount(0);
  await page.waitForTimeout(420);
  await page.screenshot({ path: testInfo.outputPath('desktop-about-atelier.png') });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true
  );
  await page.screenshot({ path: testInfo.outputPath('mobile-390-about-atelier.png') });
  await page.keyboard.press('Escape');
  await expect(aboutModal).toHaveCount(0);

  // 3. 单篇静默默读页：正文检索默认收折、首句纯净、静默赏光随滚动工作并在起播后自动让位
  await page.setViewportSize({ width: 1440, height: 900 });
  const catalogRes = await page.request.get('/data/catalog.json');
  expect(catalogRes.ok()).toBe(true);
  const catalog = (await catalogRes.json()) as CatalogPayload;
  const ordered = catalog.episodes.slice().sort((a, b) => a.episodeNumber - b.episodeNumber);
  const latinTitleEp = ordered.find((ep) => /[A-Za-z]{2,}/.test(ep.title)) || ordered[0];

  await page.goto(`/episode/${latinTitleEp.slug}`);
  await expect(page.getByTestId('spread-right-page')).toBeVisible();
  await expect(page.getByRole('article', { name: '文章正文' })).toBeVisible();
  await expect(page.getByTestId('transcript-search-toggle')).toBeVisible();
  await expect(page.getByTestId('transcript-follow-toggle')).toBeVisible();
  await expect(page.getByTestId('transcript-search-drawer')).toHaveCount(0);

  const silentSheen = page.getByTestId('silent-reading-sheen');
  await expect(silentSheen).toBeVisible();
  await expect(silentSheen).toHaveAttribute('data-sheen-mode', 'scroll-linked');
  await page.waitForTimeout(380);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-folded-silent.png') });

  // 向下滚阅一段确认静默赏光保持柔和在线
  await page.evaluate(() => window.scrollTo(0, 620));
  await page.waitForTimeout(260);
  await expect(silentSheen).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(240);

  // 按 / 快捷键展开正文检索抽屉并自动聚焦，输入关键词验证匹配计数，按 Esc 收折归焦
  await page.keyboard.press('Slash');
  const searchDrawer = page.getByTestId('transcript-search-drawer');
  await expect(searchDrawer).toBeVisible();
  const searchInput = page.getByRole('textbox', { name: '在正文中检索关键词' });
  await expect(searchInput).toBeFocused();
  await searchInput.fill('AI');
  await expect(page.getByTestId('transcript-search-count')).toContainText('匹配');
  await page.waitForTimeout(260);
  await page.screenshot({ path: testInfo.outputPath('desktop-spread-expanded-search.png') });

  await page.keyboard.press('Escape');
  await expect(searchDrawer).toHaveCount(0);
  await expect(page.getByTestId('transcript-search-toggle')).toBeFocused();

  // 切换朗读跟随图标按钮状态
  const followToggle = page.getByTestId('transcript-follow-toggle');
  await expect(followToggle).toHaveAttribute('aria-pressed', 'true');
  await followToggle.click();
  await expect(followToggle).toHaveAttribute('aria-pressed', 'false');
  await followToggle.click();
  await expect(followToggle).toHaveAttribute('aria-pressed', 'true');

  // 起播朗读后静默赏光自动退场让位给实时油画笔触，暂停后恢复
  const leftPage = page.getByTestId('spread-left-page');
  await leftPage.getByRole('button', { name: '播放朗读' }).click();
  await expect(leftPage.getByRole('button', { name: '暂停朗读' })).toBeVisible();
  await expect(silentSheen).toHaveCount(0);
  await leftPage.getByRole('button', { name: '暂停朗读' }).click();
  await expect(silentSheen).toBeVisible();

  expect(externalFontReqs).toEqual([]);
  expect(errors).toEqual([]);
});
