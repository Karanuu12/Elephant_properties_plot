// `npm run dev` only: the ".dev.ts" ending keeps this file out of the live build, where worker/index.ts answers /api.
// Changes are saved to data-overrides.json. Demo login: admin / admin123.
import fs from 'node:fs/promises';
import { handleApi, type PlotChange, type PlotStore } from '@/server/api';

const FILE = 'data-overrides.json', load = async (): Promise<Record<string, Omit<PlotChange, 'id'>>> => JSON.parse(await fs.readFile(FILE, 'utf8').catch(() => '{}'));
const store: PlotStore = {
  read: async () => Object.entries(await load()).map(([id, fields]) => ({ id, ...fields })),
  save: async (changes) => { const all = await load(); for (const { id, ...fields } of changes) all[id] = { ...all[id], ...fields }; await fs.writeFile(FILE, JSON.stringify(all, null, 1)); },
  clear: () => fs.rm(FILE, { force: true }),
};
const { ADMIN_PASSWORD = 'admin123', EXECUTIVE_PASSWORD = 'executive123', ENQUIRY_WEBHOOK_URL } = process.env;
const answer = (req: Request) => handleApi(req, { ADMIN_PASSWORD, EXECUTIVE_PASSWORD, ADMIN_SECRET: 'development only', ENQUIRY_WEBHOOK_URL, store, allow: async () => true, visitor: 'local' });

export const dynamic = 'force-dynamic';
export { answer as GET, answer as POST, answer as DELETE };
