// Builds the 3D homes, trees and street furniture with Blender, then packs them for the web.
//   BLENDER_EXE=/path/to/blender npm run kit:build          (Blender 5.3 or newer; "blender" on the PATH also works)
//   node scripts/build-kit.mjs --light-only                 (only pack source-assets/kit.glb and kit-light.png again)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), only = args.includes('--light-only');
if (!only) {
  const r = spawnSync(process.env.BLENDER_EXE || 'blender', ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(root, 'scripts/blender/build_kit.py'), '--', ...args], { stdio: 'inherit' });
  if (r.error || r.status) { console.error(r.error ? `Blender did not start (${r.error.message}). Set BLENDER_EXE to its full path.` : 'The kit build failed.'); process.exit(1); }
}
const master = path.join(root, 'source-assets/kit.glb'), out = path.join(root, 'src/assets');
await sharp(path.join(root, 'source-assets/kit-light.png')).greyscale().webp({ quality: 72, effort: 6 }).toFile(path.join(out, 'kit-light.webp'));
fs.writeFileSync(path.join(out, 'kit.glb.gz'), gzipSync(fs.readFileSync(master), { level: 9 }));
for (const f of ['kit.glb.gz', 'kit-light.webp']) console.log(f, Math.round(fs.statSync(path.join(out, f)).size / 1024), 'KB');
