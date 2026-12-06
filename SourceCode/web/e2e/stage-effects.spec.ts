import { expect, test, type Locator } from '@playwright/test';

async function countNonZeroAlphaPixels(canvasLocator: Locator): Promise<number> {
  return canvasLocator.evaluate((el) => {
    const canvas = el as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx || canvas.width === 0 || canvas.height === 0) return 0;
    const stepX = Math.max(1, Math.floor(canvas.width / 120));
    const stepY = Math.max(1, Math.floor(canvas.height / 80));
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let nonZero = 0;
    for (let y = 0; y < height; y += stepY) {
      for (let x = 0; x < width; x += stepX) {
        if (data[(y * width + x) * 4 + 3] > 0) {
          nonZero += 1;
        }
      }
    }
    return nonZero;
  });
}

test('renders stage effects across lit narration, music morphing, and blind stardust states', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  const mainStage = page.locator('main');
  await expect(mainStage).toHaveAttribute('data-lamp-on', 'true');

  const canvases = mainStage.locator('canvas');
  await expect(canvases).toHaveCount(2);
  const stageCanvas = canvases.nth(0);
  const particleCanvas = canvases.nth(1);

  const stageBox = await stageCanvas.boundingBox();
  const particleBox = await particleCanvas.boundingBox();
  expect(stageBox?.width ?? 0).toBeGreaterThan(200);
  expect(stageBox?.height ?? 0).toBeGreaterThan(200);
  expect(particleBox?.width ?? 0).toBeGreaterThan(200);
  expect(particleBox?.height ?? 0).toBeGreaterThan(60);

  await page.getByRole('button', { name: '播放', exact: true }).click();
  await page.waitForTimeout(900);
  expect(await countNonZeroAlphaPixels(particleCanvas)).toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('desktop-lit-narration.png') });

  await page.getByRole('button', { name: '切换至同情绪音乐' }).click();
  await expect(page.getByRole('group', { name: '声道切换' })).toBeVisible();
  await page.waitForTimeout(800);
  expect(await countNonZeroAlphaPixels(particleCanvas)).toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('desktop-lit-music.png') });

  const lampSwitch = page.getByRole('switch');
  await lampSwitch.click();
  await expect(lampSwitch).toHaveAttribute('aria-checked', 'false');
  await expect(mainStage).toHaveAttribute('data-lamp-on', 'false');
  await page.waitForTimeout(900);
  expect(await countNonZeroAlphaPixels(stageCanvas)).toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('desktop-blind-nebula.png') });

  await lampSwitch.click();
  await expect(lampSwitch).toHaveAttribute('aria-checked', 'true');
  await expect(mainStage).toHaveAttribute('data-lamp-on', 'true');
  expect(errors).toEqual([]);
});

test('degrades stage and particle effects cleanly under prefers-reduced-motion', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  const mainStage = page.locator('main');
  const stageCanvas = mainStage.locator('canvas').nth(0);
  const particleCanvas = mainStage.locator('canvas').nth(1);

  await page.waitForTimeout(200);
  expect(await countNonZeroAlphaPixels(stageCanvas)).toBeGreaterThan(0);
  expect(await countNonZeroAlphaPixels(particleCanvas)).toBeGreaterThan(0);

  await page.getByRole('button', { name: '切换至同情绪音乐' }).click();
  await page.waitForTimeout(150);
  expect(await countNonZeroAlphaPixels(particleCanvas)).toBeGreaterThan(0);

  const lampSwitch = page.getByRole('switch');
  await lampSwitch.click();
  await expect(lampSwitch).toHaveAttribute('aria-checked', 'false');
  await page.waitForTimeout(150);
  expect(await countNonZeroAlphaPixels(stageCanvas)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
