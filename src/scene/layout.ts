// The layout plan drawn on the satellite ground: plots, roads, numbers, open spaces, trees and lamps.
import * as THREE from 'three';
import { SITE, centroid, frontage, inPoly, isCommercial, seeded, type Pt } from './site';
import { IN, K, Kit, type Item } from './kit';

export interface PlotLook { status: string; recommended: boolean; dim: boolean }
const col = (hex: string) => new THREE.Color(hex);
const LOOK = { available: col('#587d39'), recommended: col('#c99a3f'), reserved: col('#8f9189'), sold: col('#77797a'), selected: col('#a3187a'), dim: col('#74806a'), edge: col('#eef3e2'), edgeSelected: col('#ffe16b') };
const NOISE = /* glsl */ `
  float gh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }`;

/** Shift a convex, counter-clockwise outline inwards by d metres. */
export function inset(poly: Pt[], d: number): Pt[] {
  const n = poly.length;
  return poly.map((p, i) => {
    const a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], u: Pt = [p[0] - a[0], p[1] - a[1]], v: Pt = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    const n1: Pt = [-u[1] / lu, u[0] / lu], n2: Pt = [-v[1] / lv, v[0] / lv], k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    return [p[0] + ((n1[0] + n2[0]) * d) / k, p[1] + ((n1[1] + n2[1]) * d) / k];
  });
}
const rounded = (poly: Pt[], times = 3): Pt[] => { for (let t = 0; t < times; t++) poly = poly.flatMap((a, i) => { const b = poly[(i + 1) % poly.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]] as Pt[]; }); return poly; };

/** Collects flat shapes (east, north, height) into one mesh. */
class Sheet {
  pos: number[] = []; nor: number[] = []; col: number[] = []; fx: number[] = [];
  private put(p: Pt, y: number, n: number[], c: THREE.Color, f: number) { this.pos.push(p[0], y, -p[1]); this.nor.push(...n); this.col.push(c.r, c.g, c.b); this.fx.push(f); }
  get count() { return this.fx.length; }
  fill(poly: Pt[], y: number, c: THREE.Color, f = 0) {
    for (const t of THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(...p)), [])) for (const i of t) this.put(poly[i], y, [0, 1, 0], c, f);
  }
  ring(outer: Pt[], inner: Pt[], y: number, c: THREE.Color, f = 0) {
    outer.forEach((a, i) => { const j = (i + 1) % outer.length, b = outer[j], p = inner[i], q = inner[j]; for (const v of [a, b, q, a, q, p]) this.put(v, y, [0, 1, 0], c, f); });
  }
  skirt(poly: Pt[], top: number, bottom: number, c: THREE.Color, f = 0) {
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l]; for (const [v, y] of [[a, bottom], [b, bottom], [b, top], [a, bottom], [b, top], [a, top]] as [Pt, number][]) this.put(v, y, n, c, f); });
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('fx', new THREE.Float32BufferAttribute(this.fx, 1));
    return g;
  }
}
/** Lambert surface with vertex colours and a little procedural life. `paint` may change `c` (colour) and `a` (alpha). */
function ground(paint: string, extra: THREE.MeshLambertMaterialParameters = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fx; varying float vFx; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx = fx; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vFx; varying vec3 vP;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 c = diffuseColor.rgb; float a = 1.; vec2 w = vP.xz; float far = smoothstep(.02, .3, max(fwidth(w.x), fwidth(w.y))); ${paint} diffuseColor = vec4(c, a); }`);
  };
  m.customProgramCacheKey = () => paint;
  return m;
}

export class Layout {
  readonly group = new THREE.Group();
  private plots!: THREE.Mesh; private range: [number, number, number, number][] = []; // per plot: surface from/to, edge from/to
  private now = SITE.plots.map(() => ({ c: LOOK.available.clone(), e: LOOK.edge.clone(), fx: 0 })); private want = SITE.plots.map(() => ({ c: LOOK.available, e: LOOK.edge, fx: 0 }));
  private looks: PlotLook[] = SITE.plots.map(() => ({ status: 'available', recommended: false, dim: false })); private selected = -1; private hover = -1;
  private halo: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private haloGoal = 0;
  readonly uniforms = { uAtlas: { value: null as THREE.Texture | null }, uTurn: { value: 0 }, uLook: { value: new THREE.Vector2(0, 1) }, uHomes: { value: 0 }, uDim: { value: 1 } };
  private numberTint!: THREE.BufferAttribute;

  constructor(kit: Kit, fontFamily: string, detail: number) {
    this.group.add(this.buildPlots(), this.buildRoads(), this.buildOpens(), this.buildLabels(fontFamily));
    this.furnish(kit, detail);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(460, 320).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.34 })); shade.position.y = -0.1; shade.receiveShadow = true; shade.renderOrder = -5; this.group.add(shade);
    this.halo = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 } },
      vertexShader: 'attribute float up; varying float u; uniform float o; void main() { u = up; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y + up * 1.7 * o, position.z, 1.); }',
      fragmentShader: 'varying float u; uniform float o; void main() { gl_FragColor = vec4(1., .62, .12, pow(1. - u, 2.2) * .4 * o); }',
    }));
    this.halo.renderOrder = 7; this.halo.visible = false; this.group.add(this.halo);
  }

  private buildPlots() {
    const s = new Sheet();
    for (const p of SITE.plots) { const a = s.count, inner = inset(p.poly, 0.17); s.fill(inner, 0.12, LOOK.available); s.skirt(p.poly, 0.12, -0.15, LOOK.available); const b = s.count; s.ring(p.poly, inner, 0.125, LOOK.edge, 9); this.range.push([a, b, b, s.count]); }
    const deg = (SITE.rotationDeg * Math.PI) / 180;
    this.plots = new THREE.Mesh(s.geometry(), ground(`
      vec2 r = mat2(${Math.cos(deg).toFixed(5)}, ${Math.sin(deg).toFixed(5)}, ${(-Math.sin(deg)).toFixed(5)}, ${Math.cos(deg).toFixed(5)}) * w;
      if (vFx < 5.) {
        c *= .9 + .2 * gn(w * .55) + .12 * (gn(w * 6.) - .5) * (1. - far);
        c *= 1. + .035 * sign(sin(r.x * 2.4)) * (1. - smoothstep(.25, .9, far));     // mown stripes
        c *= 1. - .2 * clamp(vFx, 0., 1.) * step(.5, fract((r.x + r.y) * .42));       // booked plots carry a diagonal hatch
      }`));
    this.plots.receiveShadow = true;
    return this.plots;
  }

  private buildRoads() {
    const s = new Sheet(), dark = col('#33383d'), white = col('#e8e6dd'), g = new THREE.Group();
    for (const r of SITE.roads) s.fill(r.poly, 0, dark);
    // the 18 m road runs on past the site, so its drawn ends melt into the real one
    const dp = SITE.lines[0], L = Math.hypot(dp.b[0] - dp.a[0], dp.b[1] - dp.a[1]), u: Pt = [(dp.b[0] - dp.a[0]) / L, (dp.b[1] - dp.a[1]) / L], along = `float t = (vP.x - (${dp.a[0]})) * (${u[0]}) + (-vP.z - (${dp.a[1]})) * (${u[1]}); a = smoothstep(0., 20., t) * smoothstep(0., 20., ${L} - t);`;
    const road = new THREE.Mesh(s.geometry(), ground(`c *= .88 + .2 * gn(w * .35) + .14 * (gn(w * 9.) - .5) * (1. - far); ${along}`, { transparent: true })); road.receiveShadow = true; road.renderOrder = -2;
    const d = new Sheet(), near = (p: Pt, l: { a: Pt; b: Pt }) => { const x = l.b[0] - l.a[0], y = l.b[1] - l.a[1], t = THREE.MathUtils.clamp(((p[0] - l.a[0]) * x + (p[1] - l.a[1]) * y) / (x * x + y * y), 0, 1); return Math.hypot(p[0] - l.a[0] - t * x, p[1] - l.a[1] - t * y); };
    for (const l of SITE.lines) {
      const len = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]), ux = (l.b[0] - l.a[0]) / len, uy = (l.b[1] - l.a[1]) / len, w = l.width > 12 ? 0.11 : 0.08, dash = l.width > 12 ? 4 : 2.6;
      for (let t = 3; t < len - 3; t += dash * 2) {
        const c: Pt = [l.a[0] + ux * (t + dash / 2), l.a[1] + uy * (t + dash / 2)]; if (SITE.lines.some((o) => o !== l && near(c, o) < o.width / 2 + dash / 2 + 0.6)) continue;
        const q = (a: number, b: number): Pt => [c[0] + ux * a - uy * b, c[1] + uy * a + ux * b]; d.fill([q(-dash / 2, -w), q(dash / 2, -w), q(dash / 2, w), q(-dash / 2, w)], 0.02, white);
      }
    }
    const dashes = new THREE.Mesh(d.geometry(), ground(along, { transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); dashes.receiveShadow = true; dashes.renderOrder = -1;
    g.add(road, dashes); return g;
  }

  private paths: Pt[][] = [];
  private buildOpens() {
    const s = new Sheet(), lawn = col('#4d7434'), sand = col('#d9c9a6');
    for (const o of SITE.opens) {
      s.fill(o.poly, 0.1, lawn); s.skirt(o.poly, 0.1, -0.15, LOOK.edge); s.ring(o.poly, inset(o.poly, 0.17), 0.115, LOOK.edge, 9);
      const outer = rounded(rounded(inset(o.poly, 5.2).filter((p, i, a) => { const q = a[(i + 1) % a.length], r = a[(i + a.length - 1) % a.length]; const cr = (p[0] - r[0]) * (q[1] - p[1]) - (p[1] - r[1]) * (q[0] - p[0]); return Math.abs(cr) > 8; }), 1), 3), inner = inset(outer, 1.7);
      this.paths.push(inset(outer, 0.85)); s.ring(outer, inner, 0.13, sand, 9);
    }
    for (const m of SITE.msebs) { s.fill(m.poly, 0.16, col('#b5b0a6'), 9); s.skirt(m.poly, 0.16, 0, col('#9c978d'), 9); }
    const mesh = new THREE.Mesh(s.geometry(), ground('if (vFx < 5.) c *= .86 + .22 * gn(w * .4) + .14 * (gn(w * 6.) - .5) * (1. - far); else c *= .95 + .1 * gn(w * 3.) * (1. - far);')); mesh.receiveShadow = true;
    return mesh;
  }

  /** Numbers and names lie on the ground and turn in quarter steps, so they always read the right way up. */
  private buildLabels(font: string) {
    const W = 2048, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const pos: number[] = [], cor: number[] = [], uv: number[] = [], home: number[] = [], kind: number[] = [], tint: number[] = [];
    const add = (at: Pt, hw: number, hh: number, r: [number, number, number, number], k: number, front: Pt = at, dy = 0) => {
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(at[0], 0.17, -at[1]); cor.push(x * hw, y * hh + dy); uv.push(x < 0 ? r[0] / W : r[2] / W, y < 0 ? 1 - r[3] / H : 1 - r[1] / H); home.push(front[0], -front[1]); kind.push(k); tint.push(1); }
    };
    c.font = `700 54px ${font}`;
    SITE.plots.forEach((p, i) => {
      const x = (i % 16) * 128, y = Math.floor(i / 16) * 64; c.fillText(String(p.n), x + 64, y + 35, 120);
      const f = frontage(p), depth = p.area / f.len, h = Math.min(2.1, Math.min(f.len, depth) * 0.25) * (p.area > 700 ? 2.3 : 1), at = centroid(p.poly);
      add(at, h, h / 2, [x, y, x + 128, y + 64], -10, isCommercial(p.n) ? at : [f.mid[0] + f.out[0] * 1.5, f.mid[1] + f.out[1] * 1.5]); // numbers step aside for homes
    });
    c.font = `600 58px ${font}`; const widths = [...new Set(SITE.lines.map((l) => l.width))]; widths.forEach((w, i) => c.fillText(`${w} m road`, 256 + i * 512, 560));
    for (const l of SITE.lines) {
      const len = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]), ux = (l.b[0] - l.a[0]) / len, uy = (l.b[1] - l.a[1]) / len, i = widths.indexOf(l.width), side = l.width / 4 + 0.15, many = Math.max(1, Math.round(len / 62)), size = l.width > 12 ? 8 : 5.4;
      for (let k = 0; k < many; k++) { const t = (len * (k + 0.5)) / many + (many === 1 ? 7 : 5); add([l.a[0] + ux * t - uy * side, l.a[1] + uy * t + ux * side], size, size / 5.4, [i * 512, 512, i * 512 + 512, 607], Math.atan2(uy, ux)); }
    }
    SITE.opens.forEach((o, i) => {
      c.font = `700 84px ${font}`; c.fillText('Open space', 256 + i * 560, 712); c.font = `500 54px ${font}`; c.fillText(`${Math.round(o.area * 10.7639).toLocaleString('en-IN')} sq ft`, 256 + i * 560, 790);
      add(centroid(o.poly), 8.4, 3, [i * 560, 650, i * 560 + 512, 833], -10);
    });
    c.font = `600 76px ${font}`; c.fillText('Commercial', 256, 910);
    for (const p of SITE.plots) if (isCommercial(p.n)) { const at = centroid(p.poly); add(at, 6.2, 1.2, [0, 860, 512, 960], -10, at, -3.3); }
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; tex.generateMipmaps = true; this.uniforms.uAtlas.value = tex;
    const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['cor', cor, 2], ['uv', uv, 2], ['home', home, 2], ['kind', kind, 1], ['tint', tint, 1]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    this.numberTint = g.attributes.tint as THREE.BufferAttribute;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: this.uniforms, toneMapped: false,
      vertexShader: `attribute vec2 cor, home; attribute float kind, tint; uniform float uTurn, uHomes; uniform vec2 uLook; varying vec2 vUv; varying float vA;
        void main() { vec3 p = position; float t = uTurn, k = 1.; vA = tint; vUv = uv;
          if (kind > -9.) { t = kind; if (dot(vec2(-sin(t), cos(t)), uLook) < 0.) t += 3.14159265; vA *= 1. - uHomes * step(abs(cor.x), 6.); } // names of narrow roads make way for the plot numbers
          else { p.xz = mix(p.xz, home, uHomes); k = mix(1., .62, uHomes * step(.001, distance(position.xz, home))); }
          p.xz += vec2(cor.x * cos(t) - cor.y * sin(t), -(cor.x * sin(t) + cor.y * cos(t))) * k;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'uniform sampler2D uAtlas; uniform float uDim; varying vec2 vUv; varying float vA; void main() { float a = texture2D(uAtlas, vUv, -.6).a * vA; if (a < .01) discard; gl_FragColor = vec4(vec3(1., 1., .97) * uDim, a * .96); }',
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; return mesh;
  }

  private furnish(kit: Kit, detail: number) {
    const rnd = seeded(42), trees: Record<string, Item[]> = { neem: [], ashoka: [], gulmohar: [], palm: [] }, lamps: Item[] = [], pools: Item[] = [], box: Item[] = [], shrubs: Item[] = [], benches: Item[] = [];
    const three = (p: Pt, y = 0): [number, number, number] => [p[0], y, -p[1]], inPlot = (p: Pt) => SITE.plots.some((q) => inPoly(p[0], p[1], q.poly)), green = ['#739c43', '#628e3c', '#82a94a', '#557f3a'];
    const plant = (name: string, p: Pt, h: number, y = 0.05) => trees[name].push({ pos: three(p, y), yaw: rnd() * 6.3, scale: [h * (0.92 + rnd() * 0.16), h, h * (0.92 + rnd() * 0.16)], color: name === 'gulmohar' ? ['#d9602b', '#e0762c', '#cf4f2b'][Math.floor(rnd() * 3)] : green[Math.floor(rnd() * 4)] });
    const light = (p: Pt, out: Pt, k = 1) => { lamps.push({ pos: three(p, 0.02), yaw: Math.atan2(out[0], -out[1]), scale: [k, k, k] }); pools.push({ pos: three([p[0] + out[0] * 1.4 * k, p[1] + out[1] * 1.4 * k], 0.07), scale: [13 * k, 1, 13 * k], kind: K.glow, color: '#ffb668' }); };
    // street trees and lamps stand where two plots meet, clear of every gate
    let turn = 0;
    for (const p of SITE.plots) {
      const f = frontage(p), a = p.poly[p.front], v: Pt = [-f.out[1], f.out[0]];
      const at = (s: number, o: number): Pt => [a[0] + v[0] * s + f.out[0] * o, a[1] + v[1] * s + f.out[1] * o];
      if (!inPlot(at(1, -1)) || !inPlot(at(-1, -1))) continue;
      turn++; if (turn % 5 === 0) light(at(0, 0.5), f.out); else if (turn % 5 !== 3) plant(turn % 2 ? 'ashoka' : 'neem', at(0, 0.8), turn % 2 ? 5.2 + rnd() * 1.2 : 3.6 + rnd());
      if (p.area > 700) for (const s of [7, 14, 21]) plant('palm', at(s, 0.9), 6.5 + rnd());
    }
    SITE.opens.forEach((o, k) => {
      const c = centroid(o.poly), m = SITE.msebs.find((q) => q.gat === o.gat)!, mc = centroid(m.poly), ring = inset(o.poly, 2.3), per = ring.map((a, i) => Math.hypot(ring[(i + 1) % ring.length][0] - a[0], ring[(i + 1) % ring.length][1] - a[1])), total = per.reduce((s, v) => s + v, 0), n = Math.round(total / 5.4);
      for (let i = 0; i < n; i++) { let t = (total * i) / n, e = 0; while (t > per[e]) t -= per[e++]; const a = ring[e], b = ring[(e + 1) % ring.length], p: Pt = [a[0] + ((b[0] - a[0]) * t) / per[e] + (rnd() - 0.5), a[1] + ((b[1] - a[1]) * t) / per[e] + (rnd() - 0.5)]; if (Math.hypot(p[0] - mc[0], p[1] - mc[1]) < 5) continue; plant(i % 6 === 2 ? 'gulmohar' : i % 6 === 5 ? 'palm' : 'neem', p, 4.6 + rnd() * 2.6, 0.1); }
      const path = this.paths[k], inner = inset(path, 3.4); path.forEach((p, i) => { const s = path.length; if (i % Math.floor(s / 6) === 0) { const d = Math.hypot(c[0] - p[0], c[1] - p[1]), out: Pt = [(c[0] - p[0]) / d, (c[1] - p[1]) / d]; light([p[0] - out[0] * 1.4, p[1] - out[1] * 1.4], out, 0.58); benches.push({ pos: three([p[0] + out[0] * 1.5, p[1] + out[1] * 1.5], 0.1), yaw: Math.atan2(-out[0], out[1]) }); } });
      inner.forEach((p, i) => { if (i % 5 === 0) { const s = 0.7 + rnd() * 0.5; shrubs.push({ pos: three(p, 0.1), yaw: rnd() * 6, scale: [s, s, s], color: green[i % 4] }); } });
      // transformer yard with its fence
      const e = m.poly, yaw = Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]), v = (x: number, y: number): Pt => [mc[0] + Math.cos(yaw) * x - Math.sin(yaw) * y, mc[1] + Math.sin(yaw) * x + Math.cos(yaw) * y];
      box.push({ pos: three(v(0, 0), 0.16), yaw, scale: [1.7, 1.5, 1.1], kind: K.metal, color: '#8d9995' }, { pos: three(v(0, 0), 1.66), yaw, scale: [1.8, 0.1, 1.2], kind: K.metal, color: '#7c8784' }); for (let i = 0; i < 6; i++) for (const s of [-0.78, 0.78]) box.push({ pos: three(v(-0.65 + i * 0.26, s), 0.4), yaw, scale: [0.05, 1.05, 0.42], kind: K.metal, color: '#7c8784' });
      const F = inset(e, 0.2); F.forEach((a, i) => { const b = F[(i + 1) % F.length]; box.push({ pos: three([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 0.16), yaw: Math.atan2(b[1] - a[1], b[0] - a[0]), scale: [Math.hypot(b[0] - a[0], b[1] - a[1]), 1.7, 0.03], kind: K.bars, color: '#3a4245' }, { pos: three(a, 0.16), yaw, scale: [0.1, 1.85, 0.1], kind: K.metal, color: '#3a4245' }); });
    });
    this.group.add(kit.batch('lamp', lamps), kit.batch('bench', benches, { shadow: detail > 1 }), kit.batch('box', box), kit.batch('shrub', shrubs), kit.batch('disc', pools, { clear: true }));
    for (const [n, items] of Object.entries(trees)) if (items.length) this.group.add(kit.batch(n, items));
    void IN;
  }

  // ---- state -----------------------------------------------------------------------------------------------------------
  setLooks(looks: PlotLook[]) { this.looks = looks; this.aim(); }
  setHover(i: number) { if (i !== this.hover) { this.hover = i; this.aim(); } }
  select(i: number) {
    this.selected = i; this.haloGoal = i < 0 ? 0 : 1; this.aim(); if (i < 0) return;
    const pos: number[] = [], up: number[] = [], p = SITE.plots[i].poly; p.forEach((a, k) => { const b = p[(k + 1) % p.length]; for (const [q, u] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]] as [Pt, number][]) { pos.push(q[0], 0.14, -q[1]); up.push(u); } });
    this.halo.geometry.dispose(); const g = this.halo.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('up', new THREE.Float32BufferAttribute(up, 1)); this.halo.material.uniforms.o.value = 0; this.halo.visible = true;
  }
  /** With a home standing on it, the open plot shows its garden again; the amber outline stays. */
  private built = false;
  setBuilt(v: boolean) { if (v !== this.built) { this.built = v; this.aim(); } }
  private busy = true;
  private aim() {
    this.busy = true;
    this.looks.forEach((l, i) => {
      const base = l.status === 'available' ? (l.recommended ? LOOK.recommended : LOOK.available) : l.status === 'sold' ? LOOK.sold : LOOK.reserved, on = i === this.selected;
      let c = on && !this.built ? LOOK.selected : l.dim ? base.clone().lerp(LOOK.dim, 0.6).multiplyScalar(0.62) : base; if (i === this.hover && !on) c = c.clone().lerp(col('#ffffff'), 0.22);
      this.want[i] = { c, e: on ? LOOK.edgeSelected : l.dim ? LOOK.edge.clone().multiplyScalar(0.6) : LOOK.edge, fx: on || l.status === 'available' ? 0 : 1 };
      for (let k = 0; k < 6; k++) this.numberTint.setX(i * 6 + k, l.dim && !on ? 0.42 : l.status === 'available' || on ? 1 : 0.8);
    });
    this.numberTint.needsUpdate = true;
  }
  /** Ease colours towards their goal. Returns true while something is still changing. */
  step(dt: number) {
    const o = this.halo.material.uniforms.o; let halo = false;
    if (Math.abs(o.value - this.haloGoal) > 0.002) { o.value += (this.haloGoal - o.value) * Math.min(1, dt * 7); halo = true; } else if (!this.haloGoal) this.halo.visible = false;
    if (!this.busy) return halo;
    const k = Math.min(1, dt * 9), g = this.plots.geometry, C = g.attributes.color as THREE.BufferAttribute, F = g.attributes.fx as THREE.BufferAttribute; let left = 0;
    this.now.forEach((n, i) => {
      const w = this.want[i], d = Math.abs(n.c.r - w.c.r) + Math.abs(n.c.g - w.c.g) + Math.abs(n.c.b - w.c.b) + Math.abs(n.e.r - w.e.r) + Math.abs(n.fx - w.fx); if (d < 1e-4) return; const j = d < 0.004 ? 1 : k; left = Math.max(left, d);
      n.c.lerp(w.c, j); n.e.lerp(w.e, j); n.fx += (w.fx - n.fx) * j; const [a, b, e, f] = this.range[i];
      for (let q = a; q < b; q++) { C.setXYZ(q, n.c.r, n.c.g, n.c.b); F.setX(q, n.fx); } for (let q = e; q < f; q++) { C.setXYZ(q, n.e.r, n.e.g, n.e.b); F.setX(q, 9); }
    });
    C.needsUpdate = F.needsUpdate = true; this.busy = left > 0; return this.busy || halo;
  }
  dispose() { this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !m.geometry.userData.all) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.uniforms.uAtlas.value?.dispose(); }
}
