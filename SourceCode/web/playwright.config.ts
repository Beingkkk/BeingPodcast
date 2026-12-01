import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  outputDir: '../../.tmp/e2e/test-results',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:24200',
    channel: 'chrome',
    headless: true,
  },
  webServer: {
    command: 'pnpm run dev -- --port 24200',
    url: 'http://127.0.0.1:24200',
    reuseExistingServer: true,
  },
});
