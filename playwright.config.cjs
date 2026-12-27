const { defineConfig } = require('@playwright/test');

const baseURL = 'http://127.0.0.1:4173';
const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;

module.exports = defineConfig({
  testDir: './tests',
  reporter: 'list',
  workers: process.env.CI ? 2 : undefined,
  use: {
    baseURL,
    browserName: 'chromium',
    channel: executablePath ? undefined : process.env.PLAYWRIGHT_CHANNEL || undefined,
    launchOptions: executablePath ? { executablePath } : {},
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: 'node serve.cjs',
    url: baseURL,
    env: { PORT: '4173' },
    reuseExistingServer: false,
  },
});
