// DWG layouts + client corner coordinates -> src/generated/site.json (the geometry the 3D site draws)
// and the compass facings in src/data/plots.json.   Run: npm run site:build
//
// Coordinates in site.json are metres from `origin`: x = east, y = north.
// The plan is only moved and rotated to fit the client's four corners, never stretched, so every plot keeps its
// sanctioned dimensions.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LibreDwg, Dwg_File_Type } from '@mlightcad/libredwg-web';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'source-assets');
const LAYOUTS = [
  { gat: 'C', file: 'DDMCS-26-51214_Validation_R0 (1).dwg', offset: 0 },   // plots 1-43
  { gat: 'D', file: 'DDMCS-26-51211_Validation_R0 (1).dwg', offset: 43 },  // plan plots 1-78 -> site 44-121
];
const r2 = (v) => Math.round(v * 100) / 100;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const areaOf = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const ccw = (p) => (areaOf(p) < 0 ? [...p].reverse() : p);
const inside = ([x, y], poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

// ---------- 1. read the layout block of each DWG (drawn 1:1 in metres) ----------
const lib = await LibreDwg.create(path.join(root, 'node_modules/@mlightcad/libredwg-web/wasm') + '/');
function readLayout({ gat, file, offset }) {
  const db = lib.convert(lib.dwg_read_data(fs.readFileSync(path.join(SRC, file)).buffer, Dwg_File_Type.DWG));
  const blocks = new Map(db.tables.BLOCK_RECORD.entries.map((b) => [b.name, b]));
  const layout = [...blocks.values()].sort((a, b) => count(b) - count(a))[0];
  function count(b) { return (b.entities ?? []).filter((e) => e.type === 'INSERT' && e.name.startsWith('Area_subplotBoundary#')).length; }
  const out = { plots: [], roads: [], opens: [], msebs: [], boundary: [] };
  for (const e of layout.entities) {
    if (e.type === 'LINE' && e.layer === 'A-PLOT_BOUNDRY-G') out.boundary.push([e.startPoint.x, e.startPoint.y], [e.endPoint.x, e.endPoint.y]);
    if (e.type === 'LWPOLYLINE' && e.layer === 'A-PLOT_BOUNDRY-G') out.boundary.push(...e.vertices.map((v) => [v.x, v.y]));
    if (e.type !== 'INSERT' || !e.name.startsWith('Area_')) continue;
    const cos = Math.cos(e.rotation ?? 0), sin = Math.sin(e.rotation ?? 0), sx = e.xScale ?? 1, sy = e.yScale ?? sx;
    const outline = blocks.get(e.name).entities.filter((x) => x.type === 'LWPOLYLINE').sort((a, b) => b.vertices.length - a.vertices.length)[0];
    let poly = outline.vertices.map((v) => [v.x * sx * cos - v.y * sy * sin + e.insertionPoint.x, v.x * sx * sin + v.y * sy * cos + e.insertionPoint.y]);
    if (dist(poly[0], poly.at(-1)) < 1e-3) poly = poly.slice(0, -1);
    poly = ccw(poly);
    const f = e.name.split('#');
    if (f[0] === 'Area_subplotBoundary') {
      const src = Number(/\$(\d+)\$1$/.exec(e.name)[1]), stated = Number(f[10]);
      if (Math.abs(areaOf(poly) - stated) > 0.05) throw new Error(`${gat}${src}: drawn ${areaOf(poly)} != stated ${stated}`);
      out.plots.push({ n: src + offset, gat, src, area: stated, poly });
    } else if (/^Area_(InternalRoad|DpRoad)/.test(f[0])) out.roads.push({ width: Number(f[0].split('$')[3]), poly });
    else if (f[0] === 'Area_openspace') out.opens.push({ gat, area: Number(f[1].split('$')[0]), poly });
    else if (f[0] === 'Area_TRANSFOREMER') out.msebs.push({ gat, area: Number(f[1].split('$')[0]), poly });
  }
  return out;
}
const [C, D] = LAYOUTS.map(readLayout);
if (C.plots.length !== 43 || D.plots.length !== 78) throw new Error(`Expected 43 + 78 plots, got ${C.plots.length} + ${D.plots.length}`);

// ---------- 2. join the two sheets along their shared boundary ----------
const most = (pts, f) => pts.reduce((a, b) => (f(b) > f(a) ? b : a));
const cBL = most(C.boundary, (p) => -p[0] - p[1]), cBR = most(C.boundary, (p) => p[0] - 3 * p[1]);
const dPts = [...D.plots, ...D.roads].flatMap((s) => s.poly);
const dTL = most(dPts, (p) => -p[0] + p[1]), dTR = most(dPts, (p) => p[0] + 3 * p[1]);
const shift = [cBL[0] - dTL[0], cBL[1] - dTL[1]];
const joinError = dist([dTR[0] + shift[0], dTR[1] + shift[1]], cBR);
if (joinError > 0.1) throw new Error(`Sheets do not meet: ${joinError.toFixed(3)} m`);
for (const s of [...D.plots, ...D.roads, ...D.opens, ...D.msebs]) s.poly = s.poly.map(([x, y]) => [x + shift[0], y + shift[1]]);
const all = { plots: [...C.plots, ...D.plots], roads: [...C.roads, ...D.roads], opens: [...C.opens, ...D.opens], msebs: [...C.msebs, ...D.msebs] };

// Road centrelines and the outer road halves are read off the printed plan (the site boundary runs down the middle of
// the 18 m D.P. road and of the 9 m road on its right-hand side).
const topL = most(C.boundary, (p) => -p[0] + p[1]), topR = most(C.boundary, (p) => p[0] + p[1]);
const d = (x, y) => [x + shift[0], y + shift[1]];
const along = (a, b, m) => { const L = dist(a, b); return [b[0] + ((b[0] - a[0]) / L) * m, b[1] + ((b[1] - a[1]) / L) * m]; };
const strip = (a, b, w) => { const L = dist(a, b), nx = ((b[1] - a[1]) / L) * w, ny = (-(b[0] - a[0]) / L) * w; return ccw([a, b, [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]]); };
const sideEnd = d(24.6, 64.59);
const dpFrom = along(topL, topR, 24), dpTo = along(topR, topL, 24);
const lines = [
  { a: dpFrom, b: dpTo, width: 18 }, { a: topR, b: sideEnd, width: 9 },
  { a: [-44.67, 7.85], b: [69.5, 7.85], width: 9 }, { a: [-17.58, -28.15], b: [64.6, -28.15], width: 9 },
  { a: d(-82.66, 70.5), b: d(22.5, 70.5), width: 12 }, { a: d(-82.66, 33.09), b: d(20.3, 33.09), width: 9 }, { a: d(-82.66, -2.91), b: d(15.3, -2.91), width: 9 },
  { a: d(-26.55, -38.91), b: d(10.4, -38.91), width: 9 }, { a: d(-31.05, 64.59), b: d(-31.05, -54), width: 9 },
];
all.roads.push(
  { width: 18, outside: true, poly: strip(dpFrom, dpTo, 9) },                       // far half of the 18 m road
  { width: 18, outside: true, poly: ccw([topR, dpFrom, D_dp(1), D_dp(0)]) }, // its near half, carried past the site
  { width: 18, outside: true, poly: ccw([topL, dpTo, D_dp(3), D_dp(2)]) },
  { width: 9, outside: true, poly: strip(sideEnd, topR, 4.5) },                      // far half of the 9 m boundary road
);
function D_dp(k) { // corners of the 18 m strip: right near-edge, right extended, left near-edge, left extended
  const nearR = C.roads.find((s) => s.width === 18).poly.reduce((a, b) => (b[0] - 5 * Math.abs(b[1] - 69.8) > a[0] - 5 * Math.abs(a[1] - 69.8) ? b : a));
  const nearL = C.roads.find((s) => s.width === 18).poly.reduce((a, b) => (-b[0] - 5 * Math.abs(b[1] - 68.9) > -a[0] - 5 * Math.abs(a[1] - 68.9) ? b : a));
  return [nearR, along(nearL, nearR, 24), nearL, along(nearR, nearL, 24)][k];
}

// ---------- 3. fit to the client's corners (rotation + translation only) ----------
const lowest = D.plots.flatMap((p) => p.poly);
const planCorners = {
  'top-left': most(C.boundary, (p) => -p[0] + p[1]), 'top-right': most(C.boundary, (p) => p[0] + p[1]),
  'bottom-right': most(lowest, (p) => p[0] - 9 * p[1]), 'bottom-left': [cBL[0], most(D.opens[0].poly, (p) => -p[0] - p[1])[1]],
};
const { corners } = JSON.parse(fs.readFileSync(path.join(SRC, 'site-corners.json'), 'utf8'));
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const origin = { lat: mean(corners.map((c) => c.lat)), lng: mean(corners.map((c) => c.lng)) };
const rad = Math.PI / 180, s2 = Math.sin(origin.lat * rad) ** 2, A = 6378137, E2 = 0.00669437999014;
const mLat = (A * (1 - E2)) / (1 - E2 * s2) ** 1.5 * rad, mLng = (A * Math.cos(origin.lat * rad)) / Math.sqrt(1 - E2 * s2) * rad; // WGS84 metres per degree
const target = corners.map((c) => [(c.lng - origin.lng) * mLng, (c.lat - origin.lat) * mLat]);
const turn = ([x, y]) => [y, -x]; // the plan is printed with north to the left (see its compass): plan up = east
const from = corners.map((c) => turn(planCorners[c.planCorner]));
const cf = [mean(from.map((p) => p[0])), mean(from.map((p) => p[1]))], ct = [mean(target.map((p) => p[0])), mean(target.map((p) => p[1]))];
let sxx = 0, sxy = 0;
from.forEach((p, i) => { const [a, b] = [p[0] - cf[0], p[1] - cf[1]], [u, v] = [target[i][0] - ct[0], target[i][1] - ct[1]]; sxx += a * u + b * v; sxy += a * v - b * u; });
const th = Math.atan2(sxy, sxx), co = Math.cos(th), si = Math.sin(th);
const place = (p) => { const [a, b] = turn(p); const x = a - cf[0], y = b - cf[1]; return [r2(ct[0] + x * co - y * si), r2(ct[1] + x * si + y * co)]; };
const residuals = corners.map((c, i) => { const p = place(planCorners[c.planCorner]); return { corner: c.id, metres: r2(dist(p, target[i])) }; });
for (const g of Object.values(all)) for (const s of g) s.poly = s.poly.map(place);
for (const l of lines) { l.a = place(l.a); l.b = place(l.b); }

// ---------- 4. what lies on each side of a plot ----------
const COMPASS = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'];
const planAngle = th; // facings are named relative to the plan's grid, which sits ~1° off true north
const compass = (nx, ny) => COMPASS[Math.round((((Math.atan2(ny, nx) - planAngle) / rad + 720) % 360) / 45) % 8];
const planAxis = (nx, ny) => ({ E: 'E', NE: 'E', SE: 'E', N: 'N', NW: 'N', W: 'W', SW: 'W', S: 'S' })[compass(nx, ny)];
const outsideName = (n, dir) => dir === 'N' ? (n <= 43 ? 'Gat No. 102/1/B' : 'Gat No. 102/1/A') : dir === 'W' ? 'Gat No. 102' : 'Gat No. 103';
for (const p of all.plots) {
  p.edges = p.poly.map((a, i) => {
    const b = p.poly[(i + 1) % p.poly.length], len = dist(a, b), nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len; // outward, polygon is ccw
    const probe = [(a[0] + b[0]) / 2 + nx * 0.8, (a[1] + b[1]) / 2 + ny * 0.8], dir = planAxis(nx, ny);
    const road = all.roads.find((s) => !s.outside && inside(probe, s.poly)), open = all.opens.find((s) => inside(probe, s.poly)), next = all.plots.find((s) => s !== p && inside(probe, s.poly));
    const to = road ? { road: road.width } : next ? { plot: next.n } : open ? { open: open.gat } : { land: outsideName(p.n, dir) };
    return { a, b, len: r2(len), n: [nx, ny], dir, ...to };
  });
}
for (const p of all.plots) { // a corner plot fronts the same road as the plot beside it
  const roads = p.edges.filter((e) => e.road);
  if (!roads.length) throw new Error(`Plot ${p.n} has no road side`);
  const votes = p.edges.filter((e) => e.plot).map((e) => all.plots.find((q) => q.n === e.plot)).filter((q) => q.edges.filter((e) => e.road).length === 1)
    .map((q) => q.edges.find((e) => e.road).dir);
  const front = roads.length === 1 ? roads[0] : roads.find((e) => votes.includes(e.dir)) ?? roads.sort((a, b) => b.road - a.road || a.len - b.len)[0];
  p.facing = front.dir; p.also = [...new Set(roads.filter((e) => e !== front).map((e) => e.dir))].filter((d) => d !== front.dir); p.road = front.road;
  // names as seen by someone standing on the road, looking at the plot
  p.sides = p.edges.map((e) => {
    const dot = e.n[0] * front.n[0] + e.n[1] * front.n[1], cross = front.n[0] * e.n[1] - front.n[1] * e.n[0];
    const side = e === front ? 'front' : dot > 0.7 ? 'front' : dot < -0.7 ? 'back' : cross > 0 ? 'right' : 'left';
    const { road, plot, open, land } = e;
    return { side, len: e.len, ...(road ? { road } : plot ? { plot } : open ? { open } : { land }) };
  });
  p.front = p.edges.indexOf(front); p.park = p.edges.some((e) => e.open);
}

// ---------- 5. write ----------
const bbox = (poly) => { const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: r2(Math.max(...xs) - Math.min(...xs)), h: r2(Math.max(...ys) - Math.min(...ys)) }; };
const site = {
  generatedBy: 'scripts/build-site.mjs', origin, metresPerDegree: { lat: r2(mLat), lng: r2(mLng) },
  rotationDeg: r2(th / rad), cornerFit: residuals,
  boundary: [planCorners['top-left'], planCorners['top-right'], planCorners['bottom-right'], planCorners['bottom-left']].map(place),
  plots: all.plots.map((p) => ({ n: p.n, gat: p.gat, src: p.src, area: p.area, poly: p.poly, front: p.front, sides: p.sides })),
  roads: all.roads.map((s) => ({ width: s.width, poly: s.poly, ...(s.outside ? { outside: true } : {}) })), lines, opens: all.opens.map((s) => ({ ...s, box: bbox(s.poly) })), msebs: all.msebs,
};
fs.writeFileSync(path.join(root, 'src/generated/site.json'), JSON.stringify(site));

const invPath = path.join(root, 'src/data/plots.json'), inv = JSON.parse(fs.readFileSync(invPath, 'utf8'));
for (const row of inv.plots) {
  const p = all.plots.find((q) => q.n === row.plotNumber);
  if (Math.abs(p.area - row.areaSqMSource) > 0.02) throw new Error(`Plot ${p.n}: inventory area ${row.areaSqMSource} != DWG ${p.area}`);
  Object.assign(row, { facing: p.facing, primaryFacing: p.facing, additionalFacings: p.also, isCornerPlot: p.also.length > 0, parkFacing: p.park, roadWidthMSource: p.road, roadWidthFt: Math.round(p.road * 3.28084) });
}
fs.writeFileSync(invPath, JSON.stringify(inv, null, 1) + '\n');
const tally = (f) => JSON.stringify(all.plots.reduce((m, p) => ({ ...m, [f(p)]: (m[f(p)] ?? 0) + 1 }), {}));
console.log(`${all.plots.length} plots, ${all.roads.length} roads | sheets meet within ${(joinError * 100).toFixed(1)} cm | rotated ${site.rotationDeg}° | corner fit ${residuals.map((r) => `${r.corner}: ${r.metres} m`).join(', ')}`);
console.log(`facing ${tally((p) => p.facing)} corner ${all.plots.filter((p) => p.also.length).map((p) => p.n).join()}`);
