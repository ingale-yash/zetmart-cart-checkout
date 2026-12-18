import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4100);
// Set BASE_URL to run the same specs against any deployed environment.
const externalBaseUrl = process.env.BASE_URL;
// Uses the locally installed Google Chrome by default (no browser download);
// set PW_CHANNEL=chromium after `npm run e2e:install` to use bundled Chromium.
const channel = process.env.PW_CHANNEL ?? 'chrome';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: false, // specs share one database
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: externalBaseUrl ?? `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-IN',
  },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: 'npm run build && node e2e/server.js',
        url: `http://localhost:${PORT}/api/v1/health`,
        timeout: 300_000,
        reuseExistingServer: !process.env.CI,
        env: { E2E_PORT: String(PORT) },
      },
});
