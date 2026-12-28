import { expect, test } from '@playwright/test';

interface CatalogEpisode {
  slug: string;
  episodeNumber: number;
  title: string;
  publishedAt: string;
  createdAt?: string;
  coverSignatureCorner?: 'bottom-right' | 'bottom-left';
  themeSong?: {
    title: string;
    audioUrl?: string;
    hasLyrics?: boolean;
    hasTimedLyrics?: boolean;
    lyricsUrl?: string;
    lyrics?: string;
    lyricTimings?: [number, number][];
  };
}

async function resolveEpisodeLyricsForTest(
  page: import('@playwright/test').Page,
  ep: CatalogEpisode
): Promise<{ lyrics?: string; lyricTimings?: [number, number][] }> {
  if (ep.themeSong?.lyrics || ep.themeSong?.lyricTimings?.length) {
    return {
      lyrics: ep.themeSong.lyrics,
      lyricTimings: ep.themeSong.lyricTimings,
    };
  }
  if (!ep.themeSong?.lyricsUrl) return {};
  const res = await page.request.get(ep.themeSong.lyricsUrl);
  if (!res.ok()) return {};
  return (await res.json()) as { lyrics?: string; lyricTimings?: [number, number][] };
}

function formatExpectedDotDate(ep: Pick<CatalogEpisode, 'createdAt' | 'publishedAt'>): string {
  const m = String(ep.createdAt || ep.publishedAt || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : '';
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

test('renders first-click dive-into-painting vortex immediately without empty void even under delayed route chunk', async ({
  browser,
}, testInfo) => {
  // 子用例 A：冷启首访稳定后首次点击「翻开这一篇」—— 断言零 React.lazy Suspense 滞顿、首帧直用已解码封面、漩涡开眼时正文页已就绪
  const contextA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageA = await contextA.newPage();
  const errorsA: string[] = [];
  pageA.on('pageerror', (err) => errorsA.push(err.message));
  pageA.on('console', (msg) => {
    if (msg.type() === 'error') errorsA.push(msg.text());
  });

  await pageA.addInitScript(() => {
    const win = window as Window & {
      __vortexProbe?: {
        texAt: number | null;
        firstDrawAt: number | null;
        maxCenterSum: number;
        maxRingAlpha: number;
        spreadReadyBeforeUnmounted: boolean;
        drawCount: number;
      };
    };
    const probe = {
      texAt: null as number | null,
      firstDrawAt: null as number | null,
      maxCenterSum: 0,
      maxRingAlpha: 0,
      spreadReadyBeforeUnmounted: false,
      drawCount: 0,
    };
    win.__vortexProbe = probe;

    const origTex = WebGLRenderingContext.prototype.texImage2D;
    WebGLRenderingContext.prototype.texImage2D = function (...args: unknown[]) {
      if (probe.texAt === null) probe.texAt = performance.now();
      return (origTex as (...a: unknown[]) => unknown).apply(this, args);
    };

    const origDraw = WebGLRenderingContext.prototype.drawArrays;
    WebGLRenderingContext.prototype.drawArrays = function (...args: unknown[]) {
      const res = (origDraw as (...a: unknown[]) => unknown).apply(this, args);
      if (probe.firstDrawAt === null) probe.firstDrawAt = performance.now();
      probe.drawCount += 1;
      if (probe.drawCount % 3 === 0) {
        const w = this.canvas.width;
        const h = this.canvas.height;
        const c = new Uint8Array(4);
        const r = new Uint8Array(4);
        this.readPixels(Math.floor(w * 0.5), Math.floor(h * 0.5), 1, 1, this.RGBA, this.UNSIGNED_BYTE, c);
        this.readPixels(
          Math.floor(w * 0.5 + Math.min(w, h) * 0.3),
          Math.floor(h * 0.5),
          1,
          1,
          this.RGBA,
          this.UNSIGNED_BYTE,
          r
        );
        if (c[3] === 255) {
          probe.maxCenterSum = Math.max(probe.maxCenterSum, c[0] + c[1] + c[2]);
        }
        probe.maxRingAlpha = Math.max(probe.maxRingAlpha, r[3]);
        if (document.querySelector('[data-testid="spread-right-page"]')) {
          probe.spreadReadyBeforeUnmounted = true;
        }
      }
      return res;
    };
  });

  await pageA.goto('/', { waitUntil: 'networkidle' });
  await expect(pageA.getByTestId('open-focused-chapter-link')).toBeVisible();
  await pageA.waitForTimeout(600);

  const clickPerfA = await pageA.evaluate(() => performance.now());
  await pageA.getByTestId('open-focused-chapter-link').click();
  await expect(pageA.getByTestId('vortex-portal-canvas')).toBeVisible({ timeout: 300 });
  await pageA.waitForTimeout(420);
  await pageA.screenshot({ path: testInfo.outputPath('desktop-first-click-vortex-mid.png') });
  await pageA.waitForTimeout(320);
  await pageA.screenshot({ path: testInfo.outputPath('desktop-first-click-vortex-open.png') });
  await expect(pageA).toHaveURL(/\/episode\//);
  await expect(pageA.getByTestId('spatial-artwork-flight')).toHaveCount(0, { timeout: 2500 });
  await expect(pageA.getByTestId('spread-right-page')).toBeVisible();

  const probeA = await pageA.evaluate(
    () =>
      (
        window as Window & {
          __vortexProbe?: {
            texAt: number | null;
            firstDrawAt: number | null;
            maxCenterSum: number;
            maxRingAlpha: number;
            spreadReadyBeforeUnmounted: boolean;
            drawCount: number;
          };
        }
      ).__vortexProbe
  );
  expect(probeA).toBeTruthy();
  expect(probeA!.firstDrawAt).not.toBeNull();
  expect(probeA!.firstDrawAt! - clickPerfA).toBeLessThan(350);
  expect(probeA!.maxCenterSum).toBeGreaterThan(120);
  expect(probeA!.maxRingAlpha).toBeGreaterThan(200);
  expect(probeA!.spreadReadyBeforeUnmounted).toBe(true);
  expect(errorsA).toEqual([]);
  await contextA.close();

  // 子用例 B：弱网冷启（SpreadReaderPage 分包延迟 550ms）下立即首点 —— 漩涡在开眼前平顺续转等待，不提前洞开黑洞
  const contextB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageB = await contextB.newPage();
  const errorsB: string[] = [];
  pageB.on('pageerror', (err) => errorsB.push(err.message));
  pageB.on('console', (msg) => {
    if (msg.type() === 'error') errorsB.push(msg.text());
  });

  await pageB.route('**/assets/SpreadReaderPage*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 550));
    await route.continue();
  });

  await pageB.addInitScript(() => {
    const win = window as Window & {
      __slowProbe?: { spreadSeenDuringVortex: boolean; draws: number };
    };
    win.__slowProbe = { spreadSeenDuringVortex: false, draws: 0 };
    const origDraw = WebGLRenderingContext.prototype.drawArrays;
    WebGLRenderingContext.prototype.drawArrays = function (...args: unknown[]) {
      const res = (origDraw as (...a: unknown[]) => unknown).apply(this, args);
      if (win.__slowProbe) {
        win.__slowProbe.draws += 1;
        if (document.querySelector('[data-testid="spread-right-page"]')) {
          win.__slowProbe.spreadSeenDuringVortex = true;
        }
      }
      return res;
    };
  });

  await pageB.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(pageB.getByTestId('open-focused-chapter-link')).toBeVisible();
  await pageB.getByTestId('open-focused-chapter-link').click();
  await expect(pageB.getByTestId('vortex-portal-canvas')).toBeVisible({ timeout: 500 });
  await expect(pageB).toHaveURL(/\/episode\//);
  await expect(pageB.getByTestId('spatial-artwork-flight')).toHaveCount(0, { timeout: 3000 });
  await expect(pageB.getByTestId('spread-right-page')).toBeVisible();

  const probeB = await pageB.evaluate(
    () =>
      (window as Window & { __slowProbe?: { spreadSeenDuringVortex: boolean; draws: number } })
        .__slowProbe
  );
  expect(probeB).toBeTruthy();
  expect(probeB!.draws).toBeGreaterThan(15);
  expect(probeB!.spreadSeenDuringVortex).toBe(true);
  expect(errorsB).toEqual([]);
  await contextB.close();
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
