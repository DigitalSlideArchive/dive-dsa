import { availableParallelism } from 'node:os';

import { defineConfig } from '@playwright/test';

import { layoutPort } from './lib/paths';

const port = layoutPort();
const baseURL = process.env.LAYOUT_BASE_URL || `http://127.0.0.1:${port}`;

/** Layout checks. See layout-check/README.md. */
export default defineConfig({
  testDir: './scenarios',
  testMatch: /.*\.scenario\.ts$/,
  outputDir: './report/playwright',
  globalSetup: './lib/setup.ts',
  globalTeardown: './lib/report.ts',
  fullyParallel: true,
  workers: process.env.LAYOUT_WORKERS
    ? Number(process.env.LAYOUT_WORKERS)
    : Math.max(2, Math.min(6, Math.floor(availableParallelism() / 2))),
  retries: 0,
  timeout: 90_000,
  reporter: [['list']],
  use: {
    baseURL,
    channel: process.env.LAYOUT_CHANNEL || undefined,
    deviceScaleFactor: 1,
    contextOptions: { reducedMotion: 'reduce' },
    colorScheme: 'dark',
    locale: 'en-US',
    timezoneId: 'UTC',
    serviceWorkers: 'block',
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: '1920x1080', use: { viewport: { width: 1920, height: 1080 } } },
    { name: '1366x768', use: { viewport: { width: 1366, height: 768 } } },
  ],
  webServer: process.env.LAYOUT_BASE_URL ? undefined : {
    command: `npx vite --port ${port} --strictPort --host 127.0.0.1`,
    cwd: '..',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
