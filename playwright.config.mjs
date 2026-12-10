// Browser test matrix (see plans/08-testing-strategy.md §3).
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const UA = {
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
};

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'artifacts/test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list'], ['html', { outputFolder: 'artifacts/report', open: 'never' }]],
  timeout: 45_000,
  expect: { timeout: 8_000 },
  use: {
    baseURL: `http://localhost:${PORT}/`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-GB',
    timezoneId: 'Asia/Karachi',
  },
  webServer: {
    command: `node tools/serve.mjs --port ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
  },
  projects: [
    { name: 'android-chrome', use: { ...devices['Pixel 7'], userAgent: UA.android, viewport: { width: 412, height: 915 } } },
    { name: 'android-small', use: { ...devices['Galaxy S9+'], userAgent: UA.samsung, viewport: { width: 360, height: 740 } } },
    { name: 'android-tiny', use: { ...devices['Pixel 7'], userAgent: UA.android, viewport: { width: 320, height: 640 } }, grep: /@layout/ },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
    { name: 'iphone-se', use: { ...devices['iPhone SE'] }, grep: /@layout/ },
    { name: 'ipad', use: { ...devices['iPad Pro 11'] }, grep: /@layout/ },
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } } },
    { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 860 } } },
    { name: 'desktop-safari', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 860 } } },
  ],
});
