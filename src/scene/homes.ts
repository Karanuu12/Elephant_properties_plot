// Puts a home from the kit on every plot: which design, how it is fitted, its compound wall, gate, garden and car.
import * as THREE from 'three';
import { SITE, frontage, seeded, type Pt, type SitePlot } from './site';
import { BUILD_SECONDS, IN, K, KIT, Kit, type Item } from './kit';

const GROUND = 0.12; // plots sit this far above the road
const ROW = ['portal', 'terrace', 'tower', 'jaali', 'tiled'] as const;
const NOMINAL: Record<string, { w: number; d: number }> = { wide: { w: 11, d: 9.3 }, villa: { w: 18, d: 21.4 } };
const PALETTE = [['#f3ede2', '#8f5f3a'], ['#eae0cf', '#9c5236'], ['#f5f2ec', '#4a4038'], ['#ddd7cb', '#7f5231'], ['#efe4d2', '#5c6f61'], ['#e8e6e1', '#a87446'], ['#ecdcc6', '#6d422c']] as const;
const CARS = ['#f1f1ee', '#b9bec2', '#7d1f1c', '#22364f', '#3a3d40', '#e9e3d6'];
const LEAVES = ['#6f9a3f', '#5d8a3a', '#7da648', '#4f7d3b'];

export interface Body { n: number; cx: number; cz: number; yaw: number; hx: number; hz: number; h: number }

/** The plot in its own axes: x to the right as seen from the road, depth away from the road. */
function local(p: SitePlot) {
  const f = frontage(p), right: Pt = [-f.out[1], f.out[0]];
  const pts = p.poly.map(([x, y]) => { const a = x - f.mid[0], b = y - f.mid[1]; return [a * right[0] + b * right[1], -(a * f.out[0] + b * f.out[1])] as Pt; });
  const spanAt = (d: number): Pt => {
    let lo = Infinity, hi = -Infinity;
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if ((a[1] - d) * (b[1] - d) <= 0 && a[1] !== b[1]) { const x = a[0] + ((b[0] - a[0]) * (d - a[1])) / (b[1] - a[1]); lo = Math.min(lo, x); hi = Math.max(hi, x); } });
    return [lo, hi];
  };
  const depthAt = (x: number) => { let m = 0; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) m = Math.max(m, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])); }); return m; };
  const world = (x: number, d: number, y = GROUND): [number, number, number] => [f.mid[0] + right[0] * x - f.out[0] * d, y, -(f.mid[1] + right[1] * x - f.out[1] * d)];
  return { pts, spanAt, depthAt, world, yaw: Math.atan2(right[1], right[0]), len: f.len };
}

export class Homes {
  readonly group = new THREE.Group(); readonly bodies: Body[] = [];
  private near: { mesh: THREE.Mesh; flip: boolean; plots: number[]; lod: 0 | 1 }[] = []; private key = '-'; private at: { i: number; x: number; z: number }[] = [];
  /** seconds of building done, per plot */
  private clock = new Float32Array(SITE.plots.length); private wait = new Float32Array(SITE.plots.length); private goal = new Uint8Array(SITE.plots.length);
  moving = false;

  constructor(private kit: Kit, private detail: number) {
    const homes = new Map<string, Item[]>(), box: Item[] = [], cars: Item[] = [], shrubs: Item[] = [], trees = new Map<string, Item[]>(), glow: Item[] = [];
    SITE.plots.forEach((p, i) => {
      const rnd = seeded(p.n * 977 + 5), L = local(p), [w0, w1] = L.spanAt(0.5), wide = w1 - w0, tree = (name: string, t: Item) => trees.set(name, [...(trees.get(name) ?? []), t]);
      const design = wide > 24 ? 'villa' : wide > 10.4 ? 'wide' : ROW[(p.n + Math.floor(p.n / 5) * 2) % 5], nom = NOMINAL[design] ?? { w: 6.4, d: 9.3 };
      const deepest = L.depthAt((w0 + w1) / 2), front = design === 'villa' ? 9 : THREE.MathUtils.clamp(deepest * 0.21, 2.2, 3.4), gap = design === 'villa' ? 3 : 0.8, rear = design === 'villa' ? 3 : 1.1;
      let [a, b] = L.spanAt(front), d = Math.min(nom.d * (design === 'villa' ? 1.12 : 1.1), deepest - front - rear);
      for (let k = 0; k < 3; k++) { const s = L.spanAt(Math.min(front + d + rear * 0.6, deepest - 0.1)); if (s[1] > s[0]) { a = Math.max(a, s[0]); b = Math.min(b, s[1]); } d = Math.min(d, Math.min(L.depthAt(a + 0.4), L.depthAt(b - 0.4)) - front - rear * 0.6); }
      const w = Math.min(b - a - 2 * gap, nom.w * 1.3), sx = w / nom.w, sz = d / nom.d, cx = (a + b) / 2, flip = design !== 'villa' && rnd() < 0.5, m = flip ? -1 : 1;
      const [wall, accent] = PALETTE[Math.floor(rnd() * PALETTE.length)], pos = L.world(cx, front), seed = rnd(), tall = 0.97 + rnd() * 0.06;
      const key = `${design}:${flip ? 1 : 0}`; homes.set(key, [...(homes.get(key) ?? []), { pos, yaw: L.yaw, scale: [sx * m, tall, sz], color: wall, accent, seed, plot: i }]);
      const mid = L.world(cx, front + d / 2); this.bodies.push({ n: p.n, cx: mid[0], cz: mid[2], yaw: L.yaw, hx: w / 2, hz: d / 2, h: KIT.homes[design].height * tall }); this.at.push({ i, x: mid[0], z: mid[2] });

      // compound wall along the surveyed boundary, with a gate opposite the porch
      const put = (x: number, dep: number, len: number, h: number, t: number, turn: number, kind: number, color: string, at: number, y = 0, extra: Partial<Item> = {}) => box.push({ pos: L.world(x, dep, GROUND + y), yaw: L.yaw + turn, scale: [len, h, t], kind, color, at, for: 0.5, mode: IN.grow, plot: i, ...extra });
      const porch = design === 'villa' ? 6.2 * sx : design === 'wide' ? 3.6 * sx * m : 1.72 * sx * m, gate = design === 'villa' ? 5 : design === 'wide' ? 3.4 : 2.7, gx = cx + porch, shell = '#e6dfd2', wh = design === 'villa' ? 1.5 : 1.1;
      L.pts.forEach((q, e) => {
        const r = L.pts[(e + 1) % L.pts.length], len = Math.hypot(r[0] - q[0], r[1] - q[1]), ux = (r[0] - q[0]) / len, ud = (r[1] - q[1]) / len, nx = ud, nd = -ux; // n points out of the plot
        const inx = Math.abs(ud * 0.09) > 0 && L.pts.reduce((s, v) => s + (v[0] - q[0]) * nx + (v[1] - q[1]) * nd, 0) > 0 ? 1 : -1, turn = Math.atan2(ud, ux);
        const seg = (s: number, t: number) => { if (t - s < 0.25) return; const c = (s + t) / 2; put(q[0] + ux * c + nx * inx * 0.09, q[1] + ud * c + nd * inx * 0.09, t - s, wh, 0.12, turn, K.plaster, shell, 2.1); if (this.detail > 1) put(q[0] + ux * c + nx * inx * 0.09, q[1] + ud * c + nd * inx * 0.09, t - s, 0.06, 0.18, turn, K.plaster, '#f4f0e8', 2.3, wh); };
        if (e !== p.front) return seg(0, len);
        const c = (gx - q[0]) * ux + (0 - q[1]) * ud, g0 = Math.max(0.3, c - gate / 2), g1 = Math.min(len - 0.3, c + gate / 2); seg(0, g0); seg(g1, len);
        for (const s of [g0, g1]) { put(q[0] + ux * s, q[1] + ud * s + 0.1, 0.3, wh + 0.35, 0.3, turn, K.stone, '#cbb898', 2.2); put(q[0] + ux * s, q[1] + ud * s + 0.1, 0.17, 0.17, 0.17, turn, K.lamp, '#ffcf8a', 2.6, wh + 0.35); }
        const c0 = (g0 + g1) / 2; put(q[0] + ux * c0, q[1] + ud * c0 + 0.1, g1 - g0 - 0.3, wh + 0.1, 0.04, turn, K.bars, '#2b2f33', 2.5, 0.08);
        glow.push({ pos: L.world(q[0] + ux * c0, 1.2, GROUND + 0.05), scale: [7.5, 1, 7.5], kind: K.glow, color: '#ff9b45', plot: i, at: 2.6 });
      });
      put(gx, front / 2 + 0.1, gate - 0.1, 0.035, front - 0.2, 0, K.paving, '#b9b2a5', 1.9, 0.005, { mode: IN.spread });
      if (rnd() < 0.72) cars.push({ pos: L.world(gx, design === 'villa' ? front - 0.6 : front + 0.35, GROUND + (design === 'villa' ? 0.14 : 0.1)), yaw: L.yaw, color: CARS[Math.floor(rnd() * CARS.length)], plot: i });
      if (design === 'villa') cars.push({ pos: L.world(gx - 2.4, front - 3.4, GROUND + 0.04), yaw: L.yaw + 0.05, color: '#22364f', plot: i });

      // garden on the side away from the gate
      const gardenFrom = gx > cx ? w0 + 0.5 : gx + gate / 2 + 0.5, gardenTo = gx > cx ? gx - gate / 2 - 0.5 : w1 - 0.5, count = design === 'villa' ? 9 : wide > 10.4 ? 5 : 3;
      for (let k = 0; k < count; k++) { const s = 0.55 + rnd() * 0.45; shrubs.push({ pos: L.world(gardenFrom + ((gardenTo - gardenFrom) * (k + 0.5)) / count, 0.65 + rnd() * 0.2), yaw: rnd() * 6, scale: [s, s * 0.95, s], color: LEAVES[Math.floor(rnd() * 4)], plot: i }); }
      const one = (name: string, x: number, dep: number, h: number, color: string) => tree(name, { pos: L.world(x, dep), yaw: rnd() * 6, scale: [h, h, h], color, plot: i });
      if (design === 'villa') { for (const [x, dep] of [[w0 + 2.5, 3], [w0 + 2.6, 12], [w0 + 2.4, deepest - 3], [cx, deepest - 2.6], [w1 - 2.5, deepest - 3], [w1 - 1.6, 14]]) one(rnd() < 0.5 ? 'neem' : 'gulmohar', x, dep, 5.5 + rnd() * 2, '#6b9440'); for (const x of [cx - 4.4, cx - 7]) one('palm', x, 5.5, 6 + rnd(), '#6f9d45'); }
      else if (rnd() < 0.6) one(rnd() < 0.5 ? 'palm' : 'neem', (gardenFrom + gardenTo) / 2 + (rnd() - 0.5), 1.5, 3 + rnd() * 1.4, LEAVES[Math.floor(rnd() * 4)]);
    });
    for (const [key, items] of homes) {
      const [design, f] = key.split(':'), flip = f === '1';
      for (const lod of [0, 1] as const) { const mesh = kit.batch(`${design}${lod}`, items, { flip }); this.group.add(mesh); this.near.push({ mesh, flip, lod, plots: items.map((q) => q.plot!) }); }
      const glass = kit.has(`${design}0_clear`) && kit.batch(`${design}0_clear`, items, { clear: true, flip }); if (glass) { this.group.add(glass); this.near.push({ mesh: glass, flip, lod: 0, plots: items.map((q) => q.plot!) }); }
      this.group.add(kit.batch(`${design}_ground`, items.map((q) => ({ ...q, pos: [q.pos[0], GROUND + 0.03, q.pos[2]] })), { clear: true, flip }));
    }
    this.group.add(kit.batch('box', box), kit.batch('car', cars), kit.batch('shrub', shrubs), kit.batch('disc', glow, { clear: true }));
    for (const [name, items] of trees) this.group.add(kit.batch(name, items));
    this.group.visible = false; this.write();
  }

  /** Say which plots should have a home. New homes rise in a wave that starts at (x, z); `now` skips the animation. */
  set(want: (n: number) => boolean, x: number, z: number, now = false) {
    const far = Math.max(60, ...this.at.map((q) => Math.hypot(q.x - x, q.z - z)));
    this.at.forEach((q) => {
      const on = want(SITE.plots[q.i].n) ? 1 : 0; if (on === this.goal[q.i] && !now) return;
      this.goal[q.i] = on; const r = Math.hypot(q.x - x, q.z - z) / far;
      this.wait[q.i] = now ? 0 : r * (on ? 2.2 : 0.7) + ((q.i * 0.618) % 1) * 0.18; if (now) this.clock[q.i] = on ? BUILD_SECONDS : 0;
    });
    this.moving = true; this.write();
  }
  /** Homes that started rising during the last step, for dust. */
  readonly started: Body[] = [];
  step(dt: number) {
    this.started.length = 0; if (!this.moving) return false;
    let busy = false;
    for (let i = 0; i < this.clock.length; i++) {
      const goal = this.goal[i] ? BUILD_SECONDS : 0; if (this.clock[i] === goal) continue;
      busy = true; if (this.wait[i] > 0) { this.wait[i] -= dt; continue; }
      if (goal && this.clock[i] === 0) this.started.push(this.bodies[i]);
      this.clock[i] = goal ? Math.min(goal, this.clock[i] + dt) : Math.max(0, this.clock[i] - dt * 4);
    }
    this.moving = busy; this.write(); return true;
  }
  private write() { const u = this.kit.uniforms.uT.value; let any = false; this.clock.forEach((t, i) => { u[i >> 2].setComponent(i & 3, t); if (t > 0) any = true; }); this.group.visible = any; }
  /** How complete the home on plot index `i` is, 0 to 1. */
  built(i: number) { return this.clock[i] / BUILD_SECONDS; }

  /** Swap between the detailed and the light model by distance from the camera. */
  updateDetail(eye: THREE.Vector3, zoom: number) {
    if (!this.group.visible) return;
    const reach = 46 * zoom, near = new Set(this.at.map((q) => ({ i: q.i, d: Math.hypot(q.x - eye.x, eye.y, q.z - eye.z) })).filter((q) => q.d < reach).sort((a, b) => a.d - b.d).slice(0, 8 * this.detail).map((q) => q.i));
    const key = [...near].sort((a, b) => a - b).join(); if (key === this.key) return; this.key = key;
    for (const b of this.near) Kit.show(b.mesh, b.plots.map((p, k) => [p, k]).filter(([p]) => near.has(p) === (b.lod === 0)).map(([, k]) => k));
  }
}
