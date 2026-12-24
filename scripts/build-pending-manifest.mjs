// Pending-state asset build: hero + gallery derivatives and an EMPTY plot manifest.
// Use only until the client supplies per-plot full-canvas PNGs in
// source-assets/output_plots_fullcanvas/ — then run `npm run assets:build` instead,
// which regenerates glow cutouts, the tap ID map and the full manifest.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { HERO, OUT_PUBLIC, OUT_GEN, HIGHLIGHT_PRESET as P, ID_MAP, DIM_BRIGHTNESS, hashFile, listGallery } from './assets-lib.mjs';

if (!fs.existsSync(HERO)) { console.error('Missing hero:', HERO); process.exit(1); }
const meta = await sharp(HERO).metadata();
const { width: W, height: H } = meta;
const heroHash = hashFile(HERO);
fs.mkdirSync(OUT_PUBLIC, { recursive: true });
fs.mkdirSync(OUT_GEN, { recursive: true });
fs.mkdirSync(path.join(OUT_PUBLIC, 'gallery'), { recursive: true });
fs.mkdirSync(path.join(OUT_PUBLIC, 'masks'), { recursive: true });
const rel = (p) => '/generated/' + path.relative(OUT_PUBLIC, p).split(path.sep).join('/');

const heroSrcset = [];
for (const w of [828, 1242, 1656, 2208, 2720]) {
  const out = path.join(OUT_PUBLIC, `masterplan-${heroHash}-${w}.webp`);
  if (!fs.existsSync(out)) await sharp(HERO).resize({ width: w }).webp({ quality: 86 }).toFile(out);
  heroSrcset.push({ width: w, url: rel(out) });
}
const heroAvif = path.join(OUT_PUBLIC, `masterplan-${heroHash}.avif`);
if (!fs.existsSync(heroAvif)) { try { await sharp(HERO).resize({ width: 2208 }).avif({ quality: 60 }).toFile(heroAvif); } catch { /* AVIF optional */ } }
const placeholderBuf = await sharp(HERO).resize({ width: 32 }).webp({ quality: 40 }).toBuffer();
const placeholder = 'data:image/webp;base64,' + placeholderBuf.toString('base64');
console.log(`hero ${W}x${H} hash=${heroHash}`);

const mapW = Math.ceil(W / ID_MAP.scale), mapH = Math.ceil(H / ID_MAP.scale);
const idmapPath = path.join(OUT_PUBLIC, `idmap-${heroHash}-s${ID_MAP.scale}.bin`);
fs.writeFileSync(idmapPath, Buffer.alloc(mapW * mapH));

const gallery = [];
for (const f of listGallery()) {
  if (/^1\.LAYOUT/i.test(f)) continue;
  const src = path.join(HERO, '..', 'Images', f); const gh = hashFile(src);
  const slug = f.replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  const variants = {};
  for (const w of [828, 1400, 1920]) {
    const out = path.join(OUT_PUBLIC, 'gallery', `${slug}-${gh}-${w}.webp`);
    if (!fs.existsSync(out)) await sharp(src).resize({ width: w, withoutEnlargement: true }).webp({ quality: 82 }).toFile(out);
    variants[w] = rel(out);
  }
  gallery.push({ imageId: `img-${slug}`, file: f, title: f.replace(/^\d+\./, '').replace(/\.[^.]+$/, ''), variants, type: 'render', verificationStatus: 'unverified', associatedPlotIds: [], x: null, y: null, caption: null });
}

const manifest = {
  generatedAt: new Date().toISOString(), heroHash, pendingPlotPngs: true,
  hero: { width: W, height: H, aspect: +(W / H).toFixed(4), srcset: heroSrcset, avif: fs.existsSync(heroAvif) ? rel(heroAvif) : null, placeholder },
  idMap: { url: rel(idmapPath), width: mapW, height: mapH, scale: ID_MAP.scale, alphaThreshold: ID_MAP.alphaThreshold, bytes: fs.statSync(idmapPath).size, overlaps: 0, bytesPerPixel: 1 },
  highlightPreset: P, dimBrightness: DIM_BRIGHTNESS, plots: [], gallery,
  excludedGallery: [],
};
fs.writeFileSync(path.join(OUT_GEN, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`PENDING manifest: 0 plots (client PNGs not yet supplied), ${gallery.length} gallery images, hero=${heroHash}`);
