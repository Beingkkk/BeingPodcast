import { expect, test } from '@playwright/test';
import { type CatalogPayload } from './helpers/catalog';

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
