// The site's whole API: plot changes, staff login and visit requests. It only uses web standards, so the same code runs
// in the Cloudflare Worker (worker/index.ts), on Vercel (route.vercel.ts) and in `npm run dev` (route.dev.ts).
import { z } from 'zod';
import plotsRaw from '@/data/plots.json';

const status = z.enum(['available', 'reserved', 'sold', 'not_released', 'unknown']);
const Update = z.object({
  id: z.string(),
  status: status.optional(),
  areaSqFt: z.number().positive().max(10_000_000).nullable().optional(),
  dimensions: z.string().max(60).nullable().optional(),
  facing: z.string().max(30).nullable().optional(),
  additionalFacings: z.array(z.string().max(30)).max(4).optional(),
  roadWidthFt: z.number().min(0).max(500).nullable().optional(),
  cornerPlot: z.boolean().nullable().optional(),
  recommended: z.boolean().optional(),
  ownerSurname: z.string().max(60).nullable().optional(),
});
const Enquiry = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{7,19}$/),
  preferredDate: z.string().max(20).optional(),
  message: z.string().max(1000).optional(),
  plotId: z.string().nullable().optional(),
});
const Login = z.object({ username: z.string().min(1).max(40), password: z.string().min(1).max(120) });

export type PlotChange = z.infer<typeof Update>;
type Role = 'admin' | 'executive';
/** Where staff changes are kept. `save` merges: fields that are not given stay as they are. */
export interface PlotStore { read(): Promise<PlotChange[]>; save(changes: PlotChange[]): Promise<void>; clear(): Promise<void> }
export interface ApiSettings {
  ADMIN_PASSWORD?: string; EXECUTIVE_PASSWORD?: string; ADMIN_SECRET?: string; ENQUIRY_WEBHOOK_URL?: string;
  store: PlotStore;
  /** The visitor's address as the host reports it (never a header the visitor can write), for the limits below. */
  visitor: string;
  /** What to tell staff while no password is set. */
  setup?: string;
  /** False once a visitor has made more than `limit` requests of this kind within a minute. */
  allow(kind: string, visitor: string, limit: number): Promise<boolean>;
}

/** Something the owner still has to switch on. Its message is shown to staff. */
export class SetupError extends Error {}

const PLOT_IDS = new Set(plotsRaw.plots.map((p) => p.id)), HOURS = 8, COOKIE = 'ps_admin', DEMO = ['admin123', 'executive123'];
const json = (body: unknown, code = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status: code, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
const no = (error: string, code: number) => json({ error }, code);

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
async function hmac(secret: string, text: string) {
  const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
/** Compares keyed hashes, so the time taken says nothing about the text. */
async function same(secret: string, a: string, b: string) {
  const [x, y] = await Promise.all([hmac(secret, a), hmac(secret, b)]); let diff = 0; for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i); return diff === 0;
}

async function roleOf(req: Request, s: ApiSettings): Promise<Role | null> {
  const raw = /(?:^|;\s*)ps_admin=([^;]+)/.exec(req.headers.get('cookie') ?? '')?.[1]; if (!raw || !s.ADMIN_SECRET) return null;
  const [role, until, sig] = raw.split('.'); if ((role !== 'admin' && role !== 'executive') || !(Number(until) > Date.now()) || !sig) return null;
  return (await same(s.ADMIN_SECRET, sig, await hmac(s.ADMIN_SECRET, `${role}.${until}`))) ? role : null;
}

async function login(req: Request, s: ApiSettings, visitor: string) {
  if (!(await s.allow('login', visitor, 8))) return no('Too many attempts. Try again in a minute.', 429);
  const body = Login.safeParse(await req.json().catch(() => null)); if (!body.success) return no('Enter username and password.', 400);
  const role = body.data.username.trim().toLowerCase(), want = role === 'admin' ? s.ADMIN_PASSWORD : role === 'executive' ? s.EXECUTIVE_PASSWORD : undefined;
  if (!s.ADMIN_SECRET || !s.ADMIN_PASSWORD) return no(s.setup ?? 'Staff login is not set up on this server yet.', 503);
  if (!want || !(await same(s.ADMIN_SECRET, body.data.password, want))) return no(DEMO.includes(body.data.password) ? 'That is the public sample password, which is switched off here. Use the password set for this website.' : 'Wrong username or password.', 401);
  const claim = `${role}.${Date.now() + HOURS * 3_600_000}`, secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return json({ ok: true, role }, 200, { 'set-cookie': `${COOKIE}=${claim}.${await hmac(s.ADMIN_SECRET, claim)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${HOURS * 3600}${secure}` });
}

async function enquiry(req: Request, s: ApiSettings, visitor: string) {
  if (!(await s.allow('enquiry', visitor, 5))) return no('Too many requests. Please try again shortly.', 429);
  const body = Enquiry.safeParse(await req.json().catch(() => null)); if (!body.success) return no('Please check your name and phone number.', 400);
  if (!s.ENQUIRY_WEBHOOK_URL) return json({ error: 'Visit requests go through WhatsApp.', whatsapp: true }, 503);
  const sent = await fetch(s.ENQUIRY_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body.data, receivedAt: new Date().toISOString() }) }).catch(() => null);
  return sent?.ok ? json({ ok: true }) : json({ error: 'Could not deliver your request right now.', whatsapp: true }, 502);
}

export async function handleApi(req: Request, s: ApiSettings): Promise<Response> {
  const path = new URL(req.url).pathname.replace(/^\/api\//, '').replace(/\/$/, ''), route = `${req.method} ${path}`, { visitor } = s;
  try {
    switch (route) {
      // Public: only what differs from the plot list built into the site. Owner names go to staff only.
      case 'GET plots': {
        const staff = !!(await roleOf(req, s)), changes = await s.store.read();
        return json({ changes: staff ? changes : changes.map(({ ownerSurname, ...rest }) => rest) }, 200, staff ? {} : { 'cache-control': 'public, max-age=30', vary: 'Cookie' });
      }
      case 'GET auth/me': return json({ role: await roleOf(req, s) });
      case 'POST auth/login': return await login(req, s, visitor);
      case 'DELETE auth/login': return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` });
      case 'POST enquiry': return await enquiry(req, s, visitor);
      case 'POST admin/plots': {
        if (!(await roleOf(req, s))) return no('Login required.', 401);
        const body = z.object({ updates: z.array(Update).min(1).max(200) }).safeParse(await req.json().catch(() => null));
        if (!body.success) return no('Invalid update.', 400);
        await s.store.save(body.data.updates.filter((u) => PLOT_IDS.has(u.id)).map((u) => (u.ownerSurname === '' ? { ...u, ownerSurname: null } : u)));
        return json({ ok: true, changes: await s.store.read() });
      }
      case 'POST admin/reset': {
        const role = await roleOf(req, s); if (!role) return no('Login required.', 401); if (role !== 'admin') return no('Only Admin can reset all data.', 403);
        await s.store.clear(); return json({ ok: true });
      }
    }
    return no('Not found.', 404);
  } catch (e) { if (e instanceof SetupError) return no(e.message, 503); console.error(route, e); return no('The server could not do that right now. Please try again.', 503); }
}
/** The demo passwords are public in the repo, so on the live site they count as "not set". */
export const realPassword = (p?: string) => (p && !DEMO.includes(p) ? p : undefined);
