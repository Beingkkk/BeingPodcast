import { expect, test } from '@playwright/test';

for (const width of [320, 390]) {
  test(`keeps playback actions on one compact row at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');

    const player = page.getByRole('region', { name: '播放器控件' });
    const actions = page.getByTestId('playback-actions');
    await player.scrollIntoViewIfNeeded();
    await expect(actions).toBeVisible();

    const expectCompactRow = async () => {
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
    await expectCompactRow();
    await page.screenshot({ path: testInfo.outputPath(`${width}-music.png`) });

    await page.getByRole('group', { name: '声道切换' }).getByRole('button', { name: '朗读', exact: true }).click();
    await expect(page.getByRole('button', { name: '切换至同情绪音乐' })).toBeVisible();
    await expectCompactRow();
  });
}
