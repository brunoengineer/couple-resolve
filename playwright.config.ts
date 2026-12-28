import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

/**
 * Browser tests against the exported web app (the same build GitHub Pages serves).
 * Run `npm run build:web` first; `npm run test:e2e` does both.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Capped to keep memory use modest on the dev machine.
  workers: process.env.CI ? undefined : 2,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/couple-resolve/`,
    trace: 'retain-on-failure',
  },
  projects: [
    // A phone-sized viewport: the app is mobile first.
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `node e2e/serve-dist.mjs ${PORT}`,
    url: `http://localhost:${PORT}/couple-resolve/`,
    reuseExistingServer: !process.env.CI,
  },
});
