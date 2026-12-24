import { chromium } from '@playwright/test';
const browser = await chromium.launch();
for (const [name, vp] of [['390x844-portrait', { width: 390, height: 844 }], ['1440x900-desktop', { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  await page.goto('http://localhost:3100/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2900);
  await page.screenshot({ path: `audit-screenshots/after/welcome-${name}.png` });
  console.log('saved welcome-' + name);
  await page.getByRole('button', { name: /View Project/i }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `audit-screenshots/after/entered-${name}.png` });
  console.log('saved entered-' + name);
  await ctx.close();
}
await browser.close();
