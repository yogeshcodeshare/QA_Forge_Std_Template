import { defineConfig, devices } from '@playwright/test';
import { env } from './src/config/env';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 1,
  workers: isCI ? 2 : undefined,
  timeout: 60_000,
  expect: { timeout: 10_000 },

  // results/results.json is what the QA Forge extension reads back.
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'results/results.json' }],
  ],

  use: {
    baseURL: env.baseUrl,
    locale: env.locale,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // PW_VIDEO=off: the QA Forge Runner sets it when Playwright's video recorder (ffmpeg) isn't installed on a PC.
    video: process.env.PW_VIDEO === 'off' ? 'off' : 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
  },

  projects: [
    // PW_CHANNEL=chrome runs in the installed Google Chrome (QA Forge Runner sets it when Playwright's
    // own Chromium can't start on a PC, or when you choose "Use my installed Chrome").
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) } },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'] },
      grep: /@mobile/,
    },
  ],
});
