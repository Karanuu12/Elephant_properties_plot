import * as THREE from 'three';
import { SITE, toLatLng } from './site';
import type { TileSource } from './tiles';

interface Tile { z: number; x: number; y: number; cx: number; cz: number; size: number; sphere: THREE.Sphere; state: 'idle' | 'loading' | 'ready' | 'failed'; mesh?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; kids?: Tile[]; seen: number }

const ROOT_ZOOM = 12, MAX_LOADING = 16, KEEP = 260;
const lngOf = (x: number, z: number) => (x / 2 ** z) * 360 - 180;
const latOf = (y: number, z: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;

/** Satellite ground that loads sharper map tiles where the camera looks. A tile stays until its four replacements are ready. */
export class Ground {
  readonly group = new THREE.Group();
  readonly tint = new THREE.Color(1, 1, 1);
  private roots: Tile[] = []; private all: Tile[] = []; private queue: Tile[] = []; private loading = 0; private frame = 0; private disposed = false;
  private frustum = new THREE.Frustum(); private pv = new THREE.Matrix4(); private loader = new THREE.TextureLoader().setCrossOrigin('anonymous');

  constructor(private source: TileSource, private anisotropy: number, private onChange: () => void) {
    const n = 2 ** ROOT_ZOOM, { lat, lng } = SITE.origin;
    const tx = Math.floor(((lng + 180) / 360) * n), ty = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(9e4, 9e4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5d5140', toneMapped: false })); under.position.y = -3; under.renderOrder = -20; this.group.add(under); // seen only while tiles load
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) this.roots.push(this.make(ROOT_ZOOM, tx + dx, ty + dy));
  }
  get busy() { return this.loading > 0 || this.queue.length > 0; }

  private make(z: number, x: number, y: number): Tile {
    const m = SITE.metresPerDegree, o = SITE.origin;
    const w = (lngOf(x, z) - o.lng) * m.lng, e = (lngOf(x + 1, z) - o.lng) * m.lng, n = (latOf(y, z) - o.lat) * m.lat, s = (latOf(y + 1, z) - o.lat) * m.lat;
    const cx = (w + e) / 2, cz = -(n + s) / 2;
    return { z, x, y, cx, cz, size: e - w, sphere: new THREE.Sphere(new THREE.Vector3(cx, 0, cz), (e - w) * 0.75), state: 'idle', seen: 0 };
  }

  /** Pick the tiles for this camera. `focal` is the pixel height of an object one metre tall at one metre. */
  update(camera: THREE.PerspectiveCamera, focal: number) {
    this.frame++; this.queue = [];
    this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const t of this.all) if (t.mesh) t.mesh.visible = false;
    for (const t of this.roots) this.visit(t, camera.position, focal);
    this.queue.sort((a, b) => a.z - b.z || this.away(a, camera.position) - this.away(b, camera.position));
    this.pump();
    if (this.all.length > KEEP) this.trim();
  }
  private away(t: Tile, p: THREE.Vector3) {
    const h = t.size / 2, dx = Math.max(0, Math.abs(p.x - t.cx) - h), dz = Math.max(0, Math.abs(p.z - t.cz) - h);
    return Math.hypot(dx, dz, p.y);
  }
  private visit(t: Tile, eye: THREE.Vector3, focal: number) {
    t.seen = this.frame;
    if (!this.frustum.intersectsSphere(t.sphere)) { if (t.mesh) t.mesh.visible = true; return; }
    if (t.state === 'idle') this.queue.push(t);
    if (t.z < this.source.maxZoom && (t.size / this.away(t, eye)) * focal > 560) {
      t.kids ??= [0, 1, 2, 3].map((i) => this.make(t.z + 1, t.x * 2 + (i & 1), t.y * 2 + (i >> 1)));
      if (t.kids.every((k) => k.state === 'ready')) { for (const k of t.kids) this.visit(k, eye, focal); return; }
      if (!t.kids.some((k) => k.state === 'failed')) for (const k of t.kids) { k.seen = this.frame; if (k.state === 'idle') this.queue.push(k); }
    }
    if (t.mesh) t.mesh.visible = true;
  }
  private pump() {
    while (this.loading < MAX_LOADING && this.queue.length) this.load(this.queue.shift()!);
  }
  private load(t: Tile) {
    if (t.state !== 'idle') return;
    t.state = 'loading'; this.loading++;
    const done = () => { this.loading--; if (!this.disposed) { this.pump(); this.onChange(); } };
    this.loader.load(this.source.url(t.z, t.x, t.y), (tex) => {
      if (this.disposed) { tex.dispose(); return; }
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = this.anisotropy; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      const geo = new THREE.PlaneGeometry(t.size * 1.0005, t.size * 1.0005).rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); mat.color = this.tint; // shared: one tint dims every tile
      t.mesh = new THREE.Mesh(geo, mat); t.mesh.position.set(t.cx, -0.25, t.cz); t.mesh.renderOrder = -10 + t.z * 0.01; t.mesh.visible = false;
      t.state = 'ready'; this.all.push(t); this.group.add(t.mesh); done();
    }, undefined, () => { t.state = 'failed'; done(); });
  }
  private trim() {
    const old = this.all.filter((t) => t.z > ROOT_ZOOM && t.seen < this.frame - 60).sort((a, b) => a.seen - b.seen).slice(0, this.all.length - KEEP);
    for (const t of old) { this.drop(t); t.state = 'idle'; }
    if (old.length) this.all = this.all.filter((t) => t.mesh);
  }
  private drop(t: Tile) { if (!t.mesh) return; this.group.remove(t.mesh); t.mesh.material.map?.dispose(); t.mesh.material.dispose(); t.mesh.geometry.dispose(); t.mesh = undefined; }
  dispose() { this.disposed = true; for (const t of this.all) this.drop(t); }

  /** Map area in view, for the imagery credit line. */
  static boundsAround(x: number, z: number, r: number) {
    const a = toLatLng([x - r, -z - r]), b = toLatLng([x + r, -z + r]);
    return { south: a.lat, west: a.lng, north: b.lat, east: b.lng };
  }
}
