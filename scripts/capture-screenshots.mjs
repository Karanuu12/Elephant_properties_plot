import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const label = process.argv[2] || 'before';
const base = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3100';
const out = path.join(process.cwd(), 'audit-screenshots', label);
fs.mkdirSync(out, { recursive: true });

const viewports = [
  { name: '390x844-portrait', width: 390, height: 844, mobile: true },
  { name: '844x390-landscape', width: 844, height: 390, mobile: true },
  { name: '1440x900-desktop', width: 1440, height: 900, mobile: false },
];

const screens = [
  { name: 'masterplan', path: '/' },
  { name: 'masterplan-selected', path: '/?plot=plot-024' },
  { name: 'plot-detail', path: '/plot/21' },
  { name: 'admin-login', path: '/admin' },
];

const browser = await chromium.launch();
for (const vp of viewports) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.mobile,
    hasTouch: vp.mobile,
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  for (const s of screens) {
    await page.goto(base + s.path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    const file = path.join(out, `${s.name}-${vp.name}.png`);
    await page.screenshot({ path: file });
    console.log('saved', path.relative(process.cwd(), file));
  }
  // Masterplan sheets: menu, filters, recommended chip
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) {
    await menu.click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(out, `menu-${vp.name}.png`) });
    console.log('saved', `menu-${vp.name}.png`);
    await page.keyboard.press('Escape');
    await page.locator('[role="dialog"]').waitFor({ state: 'hidden' });
    await page.waitForTimeout(250);
  }
  const filterBtn = page.getByRole('button', { name: /Search \/ Filter|Search and filter/i }).first();
  if (await filterBtn.isVisible()) {
    await filterBtn.click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(out, `filters-${vp.name}.png`) });
    console.log('saved', `filters-${vp.name}.png`);
  }
  await ctx.close();
}
await browser.close();
