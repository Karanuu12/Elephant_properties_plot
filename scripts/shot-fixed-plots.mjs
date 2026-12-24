import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto('http://localhost:3100/?plot=plot-016', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__plotsell3d?.idMapReady(), null, { timeout: 30000 });
await page.waitForTimeout(1500);
// zoom in on the 15/16/17/18 block via the test handle transform: select plot 16 then zoom further with wheel
await page.evaluate(() => window.__plotsell3d.selectPlot('plot-016'));
await page.waitForTimeout(900);
await page.screenshot({ path: 'audit-screenshots/after/plots-15-18-fixed.png' });
console.log('saved plots-15-18-fixed.png');
const hit16 = await page.evaluate(() => { const p = window.__plotsell3d.screenPointForPlot('plot-016'); return window.__plotsell3d.hitAt(p.x, p.y); });
const hit18 = await page.evaluate(() => { const p = window.__plotsell3d.screenPointForPlot('plot-018'); return window.__plotsell3d.hitAt(p.x, p.y); });
console.log('hit plot-016:', hit16, '| hit plot-018:', hit18);
await browser.close();
