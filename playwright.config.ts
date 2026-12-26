import { defineConfig } from '@playwright/test';
// PW_CHANNEL=chrome runs the tests in the installed Chrome with the graphics card, which is several times faster.
const channel = process.env.PW_CHANNEL;
export default defineConfig({
  testDir: './tests/e2e', timeout: 60_000, workers: 1,
  use: { channel, launchOptions: channel ? { args: ['--enable-gpu', '--ignore-gpu-blocklist'] } : {}, baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100', trace: 'retain-on-failure' },
  // The same Worker and static files that run on Cloudflare, with a throwaway database.
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : { command: 'npm run build && npm start -- --persist-to test-results/d1 --var ADMIN_PASSWORD:test-admin EXECUTIVE_PASSWORD:test-exec ADMIN_SECRET:test-secret', url: 'http://localhost:3100', timeout: 300_000 },
  projects: [
    { name: 'mobile-360x800', use: { viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true } },
    { name: 'mobile-390x844', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'desktop-1440x900', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'landscape-844x390', use: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } },
  ],
});
