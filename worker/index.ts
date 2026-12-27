// Runs on Cloudflare for /api/* only. Every page and file is static and never reaches this code.
import type { D1Database } from '@cloudflare/workers-types';
import { handleApi, realPassword, type PlotChange, type PlotStore } from '../src/server/api';

interface Env { DB: D1Database; ADMIN_PASSWORD?: string; EXECUTIVE_PASSWORD?: string; ADMIN_SECRET?: string; ENQUIRY_WEBHOOK_URL?: string }

const TABLES = [
  'CREATE TABLE IF NOT EXISTS plot_changes (id TEXT PRIMARY KEY, data TEXT NOT NULL, changed_at TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS attempts (key TEXT PRIMARY KEY, minute INTEGER NOT NULL, count INTEGER NOT NULL)',
];
/** The database starts empty, so the tables are made the first time one is missing. */
async function withTables<T>(db: D1Database, run: () => Promise<T>): Promise<T> {
  try { return await run(); } catch (e) {
    if (!/no such table/i.test(String(e))) throw e;
    await db.batch(TABLES.map((t) => db.prepare(t))); return run();
  }
}

const store = (db: D1Database): PlotStore => ({
  read: () => withTables(db, async () => (await db.prepare('SELECT id, data FROM plot_changes').all<{ id: string; data: string }>()).results.map((r) => ({ ...JSON.parse(r.data), id: r.id }) as PlotChange)),
  save: (changes) => withTables(db, async () => {
    if (!changes.length) return;
    const now = new Date().toISOString(), put = db.prepare('INSERT INTO plot_changes (id, data, changed_at) VALUES (?1, ?2, ?3) ON CONFLICT (id) DO UPDATE SET data = ?2, changed_at = ?3');
    const old = new Map((await db.prepare('SELECT id, data FROM plot_changes').all<{ id: string; data: string }>()).results.map((r) => [r.id, JSON.parse(r.data)]));
    await db.batch(changes.map(({ id, ...fields }) => put.bind(id, JSON.stringify({ ...old.get(id), ...fields }), now)));
  }),
  clear: () => withTables(db, async () => { await db.prepare('DELETE FROM plot_changes').run(); }),
});

/** Counts per visitor and minute. Only a hash of the address is kept, and only until the next minute. */
const limiter = (db: D1Database) => (kind: string, visitor: string, limit: number) => withTables(db, async () => {
  const minute = Math.floor(Date.now() / 60_000), hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${kind}:${visitor}`)), key = Array.from(new Uint8Array(hash, 0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  const [, row] = await db.batch<{ count: number }>([
    db.prepare('DELETE FROM attempts WHERE minute < ?1').bind(minute),
    db.prepare('INSERT INTO attempts (key, minute, count) VALUES (?1, ?2, 1) ON CONFLICT (key) DO UPDATE SET count = count + 1 RETURNING count').bind(key, minute),
  ]);
  return row.results[0].count <= limit;
});

export default {
  fetch: (req: Request, env: Env) => handleApi(req, {
    ADMIN_PASSWORD: realPassword(env.ADMIN_PASSWORD), EXECUTIVE_PASSWORD: realPassword(env.EXECUTIVE_PASSWORD), ADMIN_SECRET: env.ADMIN_SECRET, ENQUIRY_WEBHOOK_URL: env.ENQUIRY_WEBHOOK_URL,
    store: store(env.DB), allow: limiter(env.DB), visitor: req.headers.get('cf-connecting-ip') ?? 'local',
    setup: 'Staff login is not switched on yet. In Cloudflare open this Worker, Settings, Variables and Secrets, and add ADMIN_PASSWORD (not admin123) and ADMIN_SECRET.',
  }),
};
