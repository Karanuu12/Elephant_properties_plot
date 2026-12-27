// Vercel only: the ".vercel.ts" ending keeps this file out of every other build (see next.config.ts). Cloudflare uses
// worker/index.ts instead. Staff changes are kept in Upstash Redis, which Vercel's Storage tab connects.
import { SetupError, handleApi, realPassword, type PlotChange, type PlotStore } from '@/server/api';

const { VERCEL_ENV, ADMIN_PASSWORD, EXECUTIVE_PASSWORD, ADMIN_SECRET, ENQUIRY_WEBHOOK_URL } = process.env;
const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL, token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
/** Test links (previews) keep their own changes, so trying things out never touches the public site. */
const live = VERCEL_ENV === 'production', KEY = live ? 'plots' : 'plots:preview';

async function redis<T>(...commands: (string | number)[][]): Promise<T[]> {
  const res = await fetch(`${url}/pipeline`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(commands), cache: 'no-store', signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Redis answered ${res.status}`);
  return ((await res.json()) as { result: T; error?: string }[]).map((r) => { if (r.error) throw new Error(r.error); return r.result; });
}
const connected = !!(url && token), needsStorage = () => { throw new SetupError('Changes cannot be saved yet. In Vercel open Storage, add "Upstash for Redis" (free), connect it to this project, then redeploy.'); };
const readAll = async () => { const [flat] = await redis<string[]>(['HGETALL', KEY]), out = new Map<string, Omit<PlotChange, 'id'>>(); for (let i = 0; i < flat.length; i += 2) out.set(flat[i], JSON.parse(flat[i + 1])); return out; };
const store: PlotStore = {
  read: async () => (connected ? [...(await readAll())].map(([id, fields]) => ({ ...fields, id })) : []),
  save: async (changes) => { if (!connected) return needsStorage(); if (!changes.length) return; const old = await readAll(); await redis(['HSET', KEY, ...changes.flatMap(({ id, ...fields }) => [id, JSON.stringify({ ...old.get(id), ...fields })])]); },
  clear: async () => { if (!connected) return needsStorage(); await redis(['DEL', KEY]); },
};

const seen = new Map<string, number>(); // without storage: counted per running copy of the server
async function allow(kind: string, visitor: string, limit: number) {
  const hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${kind}:${visitor}`))).toString('hex').slice(0, 32), key = `try:${Math.floor(Date.now() / 60_000)}:${hash}`;
  if (connected) return (await redis<number>(['INCR', key], ['EXPIRE', key, 90]))[0] <= limit;
  if (seen.size > 5000) seen.clear(); const n = (seen.get(key) ?? 0) + 1; seen.set(key, n); return n <= limit;
}

// The sample logins are printed in the repo. They only work on test links, which Vercel itself keeps behind a login.
const admin = realPassword(ADMIN_PASSWORD) ?? (VERCEL_ENV === 'preview' ? 'admin123' : undefined), executive = realPassword(EXECUTIVE_PASSWORD) ?? (VERCEL_ENV === 'preview' ? 'executive123' : undefined);
const answer = (req: Request) => handleApi(req, {
  ADMIN_PASSWORD: admin, EXECUTIVE_PASSWORD: executive, ADMIN_SECRET: ADMIN_SECRET || (admin && `staff cookie:${admin}`), ENQUIRY_WEBHOOK_URL, store, allow, visitor: req.headers.get('x-real-ip') ?? 'unknown',
  setup: 'Staff login is not switched on yet. In Vercel open Settings, Environment Variables, add ADMIN_PASSWORD with your own password (admin123 is public and not accepted), then redeploy.',
});

export const dynamic = 'force-dynamic';
export { answer as GET, answer as POST, answer as DELETE };
