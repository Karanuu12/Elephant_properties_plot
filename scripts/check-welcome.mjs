import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const welcomeVisible = () => page.getByRole('button', { name: /View Project/i }).isVisible().catch(() => false);

// 1. Fresh load -> welcome shows
await page.goto('http://localhost:3100/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2600);
console.log('fresh load welcome visible:', await welcomeVisible());
await page.screenshot({ path: 'audit-screenshots/after/welcome-reload-check.png' });

// 2. Enter, then HARD reload same tab -> welcome shows again (the reported bug)
await page.getByRole('button', { name: /View Project/i }).click();
await page.waitForTimeout(900);
console.log('after enter welcome visible:', await welcomeVisible());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(2600);
console.log('after hard reload welcome visible:', await welcomeVisible());

// 3. Deep link -> no welcome
await page.goto('http://localhost:3100/?plot=plot-024', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
console.log('deep link welcome visible:', await welcomeVisible());

await browser.close();
