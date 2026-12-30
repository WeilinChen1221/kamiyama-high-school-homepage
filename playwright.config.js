import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3000';
export default defineConfig({
  testDir: './tests',
  use: {
    baseURL,
    viewport: { width: 1440, height: 1080 },
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: { command: 'npm start', url: baseURL, reuseExistingServer: true },
  reporter: 'list',
});
