import { test, expect, type Page } from '@playwright/test';
import site from '../../src/generated/site.json' with { type: 'json' };
import data from '../../src/data/plots.json' with { type: 'json' };

// The 3D view exposes itself as window.__site3d, so tests can ask where a plot is on screen.
const loaded = (page: Page) => expect(page.getByRole('status', { name: 'Loading the 3D map' })).toBeHidden({ timeout: 40_000 });
const settled = (page: Page) => page.waitForFunction(() => (window as any).__site3d?.idle, null, { timeout: 30_000, polling: 100 });
const enter = (page: Page) => button(page, 'View project').click();
const open = async (page: Page, url = '/') => { await page.goto(url); if (!url.includes('plot=')) await enter(page); await loaded(page); await settled(page); };
const login = async (page: Page) => { await page.goto('/admin'); await page.fill('#adm-user', 'admin'); await page.fill('#adm-pass', 'test-admin'); await button(page, 'Login').click(); await expect(page.getByText('Plot control')).toBeVisible(); };
const setPlots = async (page: Page, updates: object[]) => { expect((await page.request.post('/api/admin/plots', { data: { updates } })).ok()).toBe(true); };
const at = (page: Page, n: number) => page.evaluate((k) => (window as any).__site3d.screenOf(k), n);
const pose = (page: Page) => page.evaluate(() => ({ ...(window as any).__site3d.pose }));
const press = async (page: Page, n: number) => { const p = await at(page, n); if (page.viewportSize()!.width === 1440) await page.mouse.click(p.x, p.y); else await page.touchscreen.tap(p.x, p.y); };
const card = (page: Page, n: number) => page.getByRole('region', { name: `Plot ${n}`, exact: true });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

// The site opens in Marathi. Most tests read the English version.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { if (!localStorage.getItem('plotsell-lang')) localStorage.setItem('plotsell-lang', 'en'); }); });

test.describe('welcome and language', () => {
  test('logo, ambassador and social links; the corner logo leads back', async ({ page }) => {
    await page.goto('/'); const w = page.getByRole('region', { name: 'Welcome' });
    for (const n of ['Swapna Nagari', /brand ambassador/]) { const img = w.getByRole('img', { name: n }); await expect(img).toBeVisible(); expect(await img.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(100); }
    await expect(w.getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/elephant_properties_'); await expect(w.getByRole('link', { name: 'Facebook' })).toHaveAttribute('href', 'https://www.facebook.com/share/1KuzhoMUfB/');
    await enter(page); await loaded(page); await expect(w).toBeHidden(); await expect(button(page, 'Homes')).toBeVisible();
    await button(page, /Back to the welcome page/).click(); await expect(button(page, 'View project')).toBeVisible();
  });

  test('opens in Marathi, switches to English and remembers it', async ({ browser, baseURL }, info) => {
    const c = await browser.newContext({ ...info.project.use, baseURL }), page = await c.newPage(), errors: string[] = []; page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/'); await expect(page.locator('html')).toHaveAttribute('lang', 'mr'); await expect(page.getByText('आता स्वप्न पूर्ण होणार!')).toBeVisible(); await expect(button(page, 'Project पाहा')).toBeVisible();
    await page.getByRole('region', { name: 'स्वागत' }).getByRole('button', { name: 'English' }).click(); await expect(button(page, 'View project')).toBeVisible();
    await page.reload(); await expect(page.locator('html')).toHaveAttribute('lang', 'en'); await expect(button(page, 'View project')).toBeVisible(); expect(errors).toEqual([]); await c.close();
  });
});

test.describe('map', () => {
  test('every plot can be hit at its centre, and the fields around cannot', async ({ page }) => {
    await open(page);
    const wrong = await page.evaluate((ns) => { const e = (window as any).__site3d; return ns.filter((n) => { const p = e.screenOf(n); return e.hitAt(p.x, p.y)?.plot !== n; }); }, site.plots.map((p) => p.n));
    expect(site.plots).toHaveLength(121); expect(wrong).toEqual([]);
    expect(await page.evaluate(() => (window as any).__site3d.hitAt(4, innerHeight / 2))).toBeNull();
  });

  test('tap opens a plot, Back closes it', async ({ page }) => {
    await open(page); await press(page, 3);
    await expect(card(page, 3)).toBeVisible(); await expect(page).toHaveURL(/plot=plot-003/);
    await expect(card(page, 3).getByText('sq ft').first()).toBeVisible();
    await page.goBack(); await expect(card(page, 3)).toHaveCount(0); expect(new URL(page.url()).search).toBe('');
    await expect(button(page, 'Homes')).toBeVisible();
  });

  test('one finger moves the map; the compass turns it and faces north', async ({ page }) => {
    await open(page); const a = await pose(page), v = page.viewportSize()!;
    await page.mouse.move(v.width * 0.6, v.height * 0.55); await page.mouse.down(); await page.mouse.move(v.width * 0.4, v.height * 0.5, { steps: 6 }); await page.waitForTimeout(120); await page.mouse.up(); await settled(page);
    const b = await pose(page); expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(3); expect(b.az).toBeCloseTo(a.az, 3);
    const c = button(page, /^Compass/), r = (await c.boundingBox())!; await page.mouse.move(r.x + 20, r.y + 20); await page.mouse.down(); await page.mouse.move(r.x - 40, r.y + 20, { steps: 5 }); await page.mouse.up();
    expect(Math.abs((await pose(page)).az - b.az)).toBeGreaterThan(0.3);
    await c.click(); await settled(page); expect((await pose(page)).az).toBeCloseTo(0, 2);
  });

  test('two fingers zoom, turn and tilt', async ({ page, browserName }) => {
    test.skip(page.viewportSize()!.width === 1440 || browserName !== 'chromium', 'touch only');
    await open(page); const cdp = await page.context().newCDPSession(page), v = page.viewportSize()!, cx = v.width / 2, cy = v.height * 0.55;
    const send = (type: string, pts: number[][]) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const gesture = async (f: (t: number) => number[][]) => { await send('touchStart', f(0)); for (let i = 1; i <= 12; i++) await send('touchMove', f(i / 12)); await page.waitForTimeout(100); await send('touchEnd', []); await settled(page); };
    const a = await pose(page); await gesture((t) => [[cx - 40 - 50 * t, cy], [cx + 40 + 50 * t, cy]]); const b = await pose(page); expect(b.dist).toBeLessThan(a.dist * 0.7); expect(b.az).toBeCloseTo(a.az, 1);
    await gesture((t) => { const g = t * 0.9; return [[cx - 70 * Math.cos(g), cy - 70 * Math.sin(g)], [cx + 70 * Math.cos(g), cy + 70 * Math.sin(g)]]; }); const c = await pose(page); expect(Math.abs(c.az - b.az)).toBeGreaterThan(0.4);
    await gesture((t) => [[cx - 50, cy - 60 * t], [cx + 50, cy - 60 * t]]); expect((await pose(page)).pol).toBeGreaterThan(c.pol + 0.1);
  });

  test('homes rise, evening falls, and the view then rests', async ({ page }) => {
    await open(page); await button(page, 'Homes').click(); await expect(button(page, 'Homes')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Sample homes, to show scale', { exact: true })).toBeVisible(); await settled(page); expect(await page.evaluate(() => (window as any).__site3d.homesShown)).toBe(true);
    await button(page, 'Evening').click(); await settled(page); await expect(button(page, 'Evening')).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: `test-results/evening-${page.viewportSize()!.width}.png` });
  });

  test('colour key filters the map', async ({ page }) => {
    await open(page); test.skip(page.viewportSize()!.height < 520, 'the key lives in Find on phones held sideways');
    const key = button(page, 'Booked'); await key.click(); await expect(key).toHaveAttribute('aria-pressed', 'true'); await button(page, 'All plots').click(); await expect(key).toHaveAttribute('aria-pressed', 'false');
  });

  test('tour starts and stops', async ({ page }) => {
    await open(page); await button(page, 'Tour').click(); await expect(page.getByText(/121 plots on Gat No/)).toBeVisible({ timeout: 15_000 });
    await button(page, 'Stop').click(); await expect(button(page, 'Tour')).toBeVisible(); await expect(page.getByText(/121 plots on Gat No/)).toHaveCount(0);
  });
});

test.describe('plot card', () => {
  test('views, sample home, sides and WhatsApp', async ({ page }) => {
    await open(page, '/?plot=plot-091'); const c = card(page, 91); await expect(c.getByText('1,180 sq ft').first()).toBeVisible(); await expect(c.getByText('(109.60 sq m)').first()).toBeVisible();
    for (const k of ['Area', 'Size', 'Facing', 'Road in front', 'Corner plot', 'Open space', 'Land']) await expect(c.locator('dt').filter({ hasText: new RegExp(`^${k}`) }).first()).toBeAttached();
    for (const v of ['From the road', 'Top', 'Above']) { await c.getByRole('button', { name: v }).click(); await expect(c.getByRole('button', { name: v })).toHaveAttribute('aria-pressed', 'true'); await settled(page); }
    await c.getByRole('button', { name: /sample home/ }).click(); await settled(page); await page.screenshot({ path: `test-results/home-${page.viewportSize()!.width}.png` });
    await expect(c.getByText('Gat No. 102/1/A')).toBeAttached();
    const wa = c.getByRole('link', { name: 'Ask on WhatsApp' }); expect(decodeURIComponent((await wa.getAttribute('href'))!)).toContain('Plot 91'); expect(await wa.getAttribute('href')).toContain('wa.me/919673600900');
    await c.getByRole('button', { name: 'Next plot' }).click(); await expect(card(page, 92)).toBeVisible(); await expect(page).toHaveURL(/plot-092/);
    await card(page, 92).getByRole('button', { name: 'Close plot' }).click(); await expect(card(page, 92)).toHaveCount(0);
  });

  test('available, booked and sold are marked', async ({ page }) => {
    await open(page, '/?plot=plot-084'); await expect(card(page, 84).getByText('✅ Available')).toBeVisible();
    await page.route('**/api/plots', (r) => r.fulfill({ json: { changes: [{ id: 'plot-084', status: 'sold' }, { id: 'plot-085', status: 'reserved' }] } })); await page.reload(); await loaded(page);
    await expect(card(page, 84).getByText('❌ Sold')).toBeVisible(); await expect(card(page, 84).getByText(/already booked/)).toHaveCount(0);
    await card(page, 84).getByRole('button', { name: 'Next plot' }).click(); await expect(card(page, 85).getByText('Booked', { exact: true })).toBeVisible(); await expect(card(page, 85).getByText('Oops, already booked😓')).toBeVisible();
  });

  test('a site visit goes out as a WhatsApp message', async ({ page }) => {
    await open(page, '/?plot=plot-084'); await card(page, 84).getByRole('button', { name: 'Site visit' }).click(); await page.fill('#enq-name', 'Test Person'); await page.fill('#enq-phone', '9876543210'); await button(page, 'Request a visit').click();
    const link = page.getByRole('dialog').getByRole('link', { name: 'Send on WhatsApp' }); await expect(link).toBeVisible(); const text = decodeURIComponent((await link.getAttribute('href'))!); for (const x of ['Plot 84', 'Test Person', '9876543210']) expect(text).toContain(x);
  });

  test('commercial plots 1 to 4 never get a home', async ({ page }) => {
    await open(page, '/?plot=plot-003'); const c = card(page, 3); await expect(c.getByText('Commercial plot').first()).toBeVisible(); await expect(c.getByRole('button', { name: /sample home/ })).toHaveCount(0);
    const built = await page.evaluate(async () => { const e = (window as any).__site3d; await e.setSolo(true); await e.setHomes(true); return [1, 2, 3, 4, 5].map((n) => !!e.homes.bodies[n - 1] && e.hasHome(n - 1)); }); expect(built).toEqual([false, false, false, false, true]);
    await c.getByRole('button', { name: 'Close plot' }).click(); await button(page, 'Find').click(); await button(page, 'Commercial plots').click(); await expect(button(page, 'Show 4 plots')).toBeVisible();
  });

  test('save and compare', async ({ page }) => {
    await open(page, '/?plot=24'); await card(page, 24).getByRole('button', { name: 'Save' }).click(); await expect(card(page, 24).getByRole('button', { name: 'Saved' })).toBeVisible();
    await card(page, 24).getByRole('button', { name: 'Compare' }).click();
    await card(page, 24).getByRole('button', { name: 'Next plot' }).click(); await card(page, 25).getByRole('button', { name: 'Compare' }).click(); await card(page, 25).getByRole('button', { name: 'Compare 2' }).click();
    const d = page.getByRole('dialog', { name: 'Compare plots' }); await expect(d.getByRole('columnheader')).toHaveCount(2); await page.keyboard.press('Escape'); await expect(d).toHaveCount(0);
    await button(page, 'Menu').click(); await button(page, 'Saved plots (1)').click(); await expect(page.getByRole('dialog', { name: 'Saved plots' }).getByRole('button', { name: /^Plot 24/ })).toBeVisible();
  });
});

test('nearby places: list, map pin and directions', async ({ page }) => {
  await open(page); await button(page, 'Nearby').click(); const p = page.getByRole('region', { name: 'Nearby places' });
  for (const x of ['Railway station', 'St. Thomas English Medium School', 'Podar International School']) await expect(p.getByText(x)).toBeAttached(); await expect(p.getByText(/as given by the developer/)).toBeVisible();
  await p.getByRole('button', { name: 'Hospitals', exact: true }).click(); await p.getByRole('button', { name: /CNS Hospital/ }).click(); await settled(page);
  expect(await p.getByRole('link', { name: 'Directions in Google Maps' }).getAttribute('href')).toContain('google.com/maps/dir'); await expect(p.getByText('OpenStreetMap')).toBeVisible();
  await page.screenshot({ path: `test-results/nearby-${page.viewportSize()!.width}.png` });
  await button(page, 'See the plots in 3D').click(); await expect(button(page, 'Homes')).toBeVisible();
});

test('find: number, words and filters', async ({ page }) => {
  await open(page); await button(page, 'Find').click(); await page.fill('#f-num', 'east'); await expect(page.getByText('East facing').first()).toBeVisible(); await page.fill('#f-num', '');
  await button(page, 'Corner plots').click(); await button(page, 'Show 18 plots').click(); await expect(page.getByRole('button', { name: /18 plots: Corner/ })).toBeVisible();
  await button(page, 'Find').click(); await page.fill('#f-num', '24'); await button(page, 'Show Plot 24').click(); await expect(card(page, 24)).toBeVisible();
});

test('plot finder: 12 m road option includes the 12 m plots', async ({ page }) => {
  await open(page); await button(page, 'Menu').click(); await button(page, 'Help me choose a plot').click(); for (let i = 0; i < 3; i++) await button(page, 'Skip').click();
  await button(page, '12 m and above').click(); await button(page, 'See matches').click(); expect(await page.getByRole('dialog', { name: 'Your matches' }).getByRole('button', { name: /^Plot \d+/ }).count()).toBeGreaterThan(3);
  await button(page, 'Show them on the map').click(); await expect(page.getByRole('button', { name: /Your \d+ matches/ })).toBeVisible();
});

test('plot pages and old links', async ({ page }) => {
  const missing: string[] = []; page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(new URL(page.url()).origin)) missing.push(r.url()); });
  await page.goto('/plot/21'); await page.waitForLoadState('networkidle'); expect(missing).toEqual([]); await expect(page).toHaveTitle(/^Plot 21 /); await expect(page.getByText('1,197 sq ft').first()).toBeVisible(); await expect(page.getByRole('img', { name: 'Plot 21 highlighted on the plan' })).toBeVisible();
  const wa = page.getByRole('link', { name: 'Ask on WhatsApp' }); await expect.poll(async () => decodeURIComponent((await wa.getAttribute('href'))!)).toContain(new URL('/plot/21', page.url()).href);
  await page.getByRole('link', { name: 'See it in 3D' }).click(); await loaded(page); await expect(card(page, 21)).toBeVisible();
  await page.goto('/projects/elephant-properties-degaon?plot=plot-084'); await expect(card(page, 84)).toBeVisible();
  expect((await page.request.get('/plot/19')).status()).toBe(200); expect((await page.request.get('/plot/122')).status()).toBe(404);
  await page.goto('/amenity/open-space-c'); await expect(page.getByText('14,397 sq ft').first()).toBeVisible();
});

test('facing follows the true compass and areas follow the drawing', () => {
  for (const p of data.plots) {
    const s = site.plots.find((q) => q.n === p.plotNumber)!, a = s.poly[s.front], b = s.poly[(s.front + 1) % s.poly.length], out = [b[1] - a[1], a[0] - b[0]];
    const want = Math.abs(out[0]) > Math.abs(out[1]) ? (out[0] > 0 ? 'E' : 'W') : out[1] > 0 ? 'N' : 'S'; expect([p.plotNumber, p.primaryFacing]).toEqual([p.plotNumber, want]); expect(Math.abs(s.area * 10.7639 - p.areaSqFt)).toBeLessThan(2);
  }
});

test('no price or cost anywhere, not even in the admin panel', async ({ page }) => {
  const money = /₹|\bprice|\bcost\b|\bbudget|\blakh|\bcrore|\bINR\b|\bRs\.?\s?\d/i, clean = async () => expect(await page.locator('body').innerText()).not.toMatch(money);
  await open(page, '/?plot=plot-084'); await clean(); await card(page, 84).getByRole('button', { name: 'Close plot' }).click();
  for (const n of ['Help me choose a plot', 'List of all plots', 'About the project']) { await button(page, 'Menu').click(); await button(page, n).click(); await clean(); await page.keyboard.press('Escape'); }
  await page.goto('/plot/84'); await clean(); await login(page); await clean();
  await setPlots(page, [{ id: 'plot-084', recommended: false, priceInr: 5 }]); expect(await (await page.request.get('/api/plots')).text()).not.toMatch(/price/i); await page.request.post('/api/admin/reset');
});

test('admin: login, bulk edit, reset; owner names stay private', async ({ page, playwright, baseURL }) => {
  const visitor = await playwright.request.newContext({ baseURL }), all = async () => (await visitor.get('/api/plots')).text();
  expect((await visitor.post('/api/admin/plots', { data: { updates: [{ id: 'plot-024', status: 'sold' }] } })).status()).toBe(401);
  expect((await visitor.get('/api/auth/me', { headers: { cookie: 'ps_admin=admin.9999999999999.00' } }).then((r) => r.json())).role).toBeNull();
  await login(page); await page.getByLabel('Select plot 24', { exact: true }).check(); await page.selectOption('#e-status', 'sold'); await page.fill('#e-surname', 'Testkar'); await page.getByRole('button', { name: /Save/ }).click(); await expect(page.getByText(/Saved 1 plot/)).toBeVisible();
  expect(await all()).toContain('"status":"sold"'); expect(await all()).not.toContain('Testkar');
  await page.goto('/plot/24'); await expect(page.getByText('❌ Sold')).toBeVisible();
  await page.goto('/admin'); page.once('dialog', (d) => d.accept()); await page.getByRole('button', { name: /Reset all data/ }).click(); await expect(page.getByText('All staff changes undone')).toBeVisible(); expect(await all()).toBe('{"changes":[]}'); await visitor.dispose();
});

test('full screen from the menu', async ({ page }) => {
  await open(page); await button(page, 'Menu').click(); await button(page, 'Full screen').click(); await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
});

test('no horizontal overflow', async ({ page }) => {
  for (const u of ['/', '/plot/4', '/amenity/open-space-d', '/admin']) { await page.goto(u); expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1); }
});

test('without WebGL the flat plan is shown and still works', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return /webgl/.test(t) ? null : (g as any).call(this, t, ...a); } as any; });
  await page.goto('/'); await enter(page); await loaded(page); await expect(page.getByText(/cannot show the 3D view/)).toBeVisible(); await page.getByRole('button', { name: 'Plot 103', exact: true }).focus(); await page.keyboard.press('Enter'); await expect(card(page, 103)).toBeVisible();
});
