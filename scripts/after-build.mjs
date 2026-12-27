// Next.js 16.5 on Windows writes prefetch files as __next.plot/$d$plotNumber/__PAGE__.txt, but the browser asks for
// __next.plot.$d$plotNumber.__PAGE__.txt. This renames them. On Linux (Cloudflare's builds) there is nothing to do.
import fs from 'node:fs';
import path from 'node:path';

if (!fs.existsSync('out')) process.exit(); // Vercel builds have no out/ folder
const folders = fs.readdirSync('out', { recursive: true, withFileTypes: true }).filter((d) => d.isDirectory() && d.name.startsWith('__next.')).map((d) => path.join(d.parentPath, d.name));
for (const dir of folders) {
  for (const f of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) if (f.isFile()) { const from = path.join(f.parentPath, f.name); fs.renameSync(from, path.join(path.dirname(dir), path.relative(path.dirname(dir), from).split(path.sep).join('.'))); }
  fs.rmSync(dir, { recursive: true });
}
if (folders.length) console.log(`Renamed the prefetch files of ${folders.length} pages`);
