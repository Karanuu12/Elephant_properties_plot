// The 3D view: satellite ground, layout, homes, light and camera. React talks to it only through this class.
import * as THREE from 'three';
import { SITE, centroid, frontage, fromLatLng, inPoly, isCommercial, type Pt } from './site';
import { openTileSource, type TileSource } from './tiles';
import { Ground } from './ground';
import { Kit } from './kit';
import { Layout, type PlotLook } from './layout';
import { Homes } from './homes';
import { Controls } from './controls';
import type { Dust } from './dust';

/** Where the camera looks: a ground point (x east, y north), its height, and distance, heading, tilt and lens. Radians. */
export interface Pose { x: number; y: number; h: number; dist: number; az: number; pol: number; fov: number }
export type View = 'above' | 'road' | 'top';
export type Mode = 'plots' | 'nearby';
export interface Insets { top: number; right: number; bottom: number; left: number }
export type Pick = { plot: number } | { open: 'C' | 'D' } | { mseb: 'C' | 'D' } | null;
export interface Caption { en: string; mr: string }
export interface Handlers {
  progress(p: number): void; ready(): void; failed(): void; pick(p: Pick): void; hover(n: number | null): void; frame(): void; touched(): void; caption(text: Caption | null): void; tourEnded(): void; credit(text: string, google: boolean): void;
}
const UP = new THREE.Vector3(0, 1, 0), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, TAU = Math.PI * 2, wrap = (a: number) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2), index = new Map(SITE.plots.map((p, i) => [p.n, i]));
const OUTLINE: Pt[] = SITE.plots.flatMap((p) => p.poly), HOME_H = 7;
const DAY = { sun: new THREE.Color('#fff1db'), sunI: 3.3, sky: new THREE.Color('#dfeaf5'), soil: new THREE.Color('#8d8468'), hemi: 1.15, env: 0.5, top: new THREE.Color('#8fb7da'), low: new THREE.Color('#dfe7e6'), tint: new THREE.Color(1, 1, 1), expo: 1.02, from: new THREE.Vector3(0.62, 0.82, 0.5) };
const DUSK = { sun: new THREE.Color('#ff9d5e'), sunI: 0.85, sky: new THREE.Color('#5e72ad'), soil: new THREE.Color('#3a3340'), hemi: 0.95, env: 0.13, top: new THREE.Color('#1b2747'), low: new THREE.Color('#b87f72'), tint: new THREE.Color(0.16, 0.17, 0.27), expo: 1.12, from: new THREE.Vector3(-0.9, 0.3, 0.42) };

/** Lets the browser handle taps and paint before the next piece of work. */
const breath = () => new Promise<void>((next) => { setTimeout(next); });

export class SiteEngine {
  readonly pose: Pose; private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(36, 1, 1, 9000);
  private sun = new THREE.DirectionalLight(); private hemi = new THREE.HemisphereLight(); private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>; private fog = new THREE.Fog('#dfe7e6', 300, 3000);
  private ground?: Ground; private source?: TileSource; private kit?: Kit; private layout?: Layout; private homes?: Homes; private dust?: Dust; private controls: Controls;
  private w = 1; private h = 1; private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }; private insetGoal: Insets = { ...this.insets };
  private flight: { a: Pose; b: Pose; t: number; ms: number; bump: number; done?: () => void; steady?: boolean } | null = null;
  private raf = 0; private last = 0; private dirty = true; private gone = false; private isReady = false; private warming = false; private entered = false;
  private mode: Mode = 'plots'; private selected = -1; private view: View = 'above'; private homesOn = false; private solo = -1; private evening = 0; private eveningGoal = 0; private looks: PlotLook[] = [];
  private shadowAt = { x: 1e9, z: 0, r: 0, e: -1, t: 0 }; private sunTurn = 0; private wayGoal = 0; private touring = 0; private blocked = new Set<number>(); private ratio: number; private slow = 0; private detail: number; private shadows: boolean; private still: boolean; private hoverXY: [number, number] | null = null; private creditTimer = 0; private watch: ResizeObserver;

  constructor(private canvas: HTMLCanvasElement, private on: Handlers, font: string) {
    const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) throw new Error('WebGL 2 is not available');
    const info = probe.getExtension('WEBGL_debug_renderer_info'), gpu = String(info ? probe.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''); probe.getExtension('WEBGL_lose_context')?.loseContext();
    const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu), memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
    this.detail = software || memory <= 3 ? 1 : 2; this.shadows = !software; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.ratio = software ? 1 : Math.min(devicePixelRatio || 1, 2);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !software, powerPreference: 'high-performance' });
    r.setPixelRatio(this.ratio); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = this.shadows; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.camera.rotation.order = 'YXZ'; this.scene.fog = this.fog; this.scene.add(this.sun, this.sun.target, this.hemi);
    this.sun.castShadow = this.shadows; const size = memory <= 3 ? 1024 : 2048; this.sun.shadow.mapSize.set(size, size); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.sun.shadow.radius = 2.2;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 10., 1.); }',
      fragmentShader: 'varying vec3 d; uniform vec3 top, low; void main() { float k = pow(clamp(normalize(d).y * 1.6, 0., 1.), .55); gl_FragColor = vec4(mix(low, top, k), 1.); \n#include <colorspace_fragment>\n}',
    }));
    this.sky.renderOrder = -100; this.sky.frustumCulled = false; this.scene.add(this.sky);
    this.pose = { x: 0, y: 0, h: 0, dist: 300, az: -1, pol: 0.9, fov: 36 };
    this.controls = new Controls(canvas, {
      pose: this.pose, groundAt: (x, y) => this.groundAt(x, y), size: () => ({ w: this.w, h: this.h }), orbiting: () => this.selected >= 0 && this.mode === 'plots', canTurn: () => true,
      changed: () => this.invalidate(), began: () => { if (this.flight) this.flight = null; if (this.touring) this.stopTour(); this.on.touched(); }, tap: (x, y) => this.tap(x, y), hover: (x, y) => { this.hoverXY = [x, y]; this.invalidate(); },
    });
    this.watch = new ResizeObserver(() => this.resize()); this.watch.observe(canvas.parentElement!); this.resize();
    canvas.addEventListener('webglcontextlost', this.lost);
    void this.load(font);
  }
  private lost = (e: Event) => { e.preventDefault(); if (!this.gone) this.on.failed(); };

  private async load(font: string) {
    try {
      const manager = new THREE.LoadingManager(); manager.onProgress = (_, a, b) => this.on.progress(0.1 + (0.5 * a) / Math.max(b, 3));
      const files = Promise.all([openTileSource(), Kit.load(manager), document.fonts?.load(`700 54px ${font}`).catch(() => null)]); files.catch(() => {}); // downloads while the light is prepared
      await breath(); if (!this.gone) this.environment(); await breath();
      const [source, kit] = await files; if (this.gone) return kit.dispose();
      this.source = source; this.kit = kit; this.ground = new Ground(source, Math.min(8, this.renderer.capabilities.getMaxAnisotropy()), () => this.invalidate()); this.scene.add(this.ground.group);
      await breath(); this.layout = new Layout(kit, font, this.detail); await breath(); this.homes = new Homes(kit, this.detail); await breath(); if (this.gone) return;
      this.scene.add(this.layout.group, this.homes.group);
      if (this.looks.length) this.layout.setLooks(this.looks);
      this.isReady = true; Object.assign(this.pose, this.overviewPose()); this.applyLight(); this.on.progress(0.75); this.homes.group.visible = true; // draw everything once now, so the first tap on Homes is smooth
      this.warming = true; await this.renderer.compileAsync(this.scene, this.camera).catch(() => {}); await this.drawInSteps(); this.warming = false; if (this.gone) return;
      this.invalidate();
      const began = performance.now(), wait = () => { if (this.gone) return; if (!this.ground!.busy || performance.now() - began > 2600) { this.homes!.set(() => false, 0, 0); this.on.progress(1); this.on.ready(); this.credit(); } else { this.on.progress(Math.min(0.98, 0.8 + (performance.now() - began) / 19000)); setTimeout(wait, 120); } };
      setTimeout(wait, 200);
    } catch (e) { console.error('The 3D view could not start.', e); if (!this.gone) this.on.failed(); }
  }

  /** The first draw sends every model and picture to the graphics chip. One piece at a time, so the welcome page keeps reacting to taps. */
  private async drawInSteps() {
    const parts = [...this.layout!.group.children, ...this.homes!.group.children].filter((o) => o.visible); parts.forEach((o) => { o.visible = false; }); this.applyCamera();
    for (const t of [this.kit!.uniforms.uLight.value, this.layout!.uniforms.uAtlas.value]) { await breath(); if (this.gone) return; if (t) this.renderer.initTexture(t); }
    for (const o of parts) { await breath(); if (this.gone) return; o.visible = true; this.renderer.render(this.scene, this.camera); }
    await breath();
  }

  // ---- light -----------------------------------------------------------------------------------------------------------
  private environment() {
    const s = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; void main() { vec3 n = normalize(d); vec3 c = n.y < 0. ? vec3(.24, .23, .18) : mix(vec3(1.05, 1.02, .96), vec3(.3, .5, .85), pow(n.y, .6)); c += vec3(9., 8., 6.5) * pow(max(dot(n, normalize(vec3(.62, .82, .5))), 0.), 90.); gl_FragColor = vec4(c, 1.); }' }));
    s.add(dome); const p = new THREE.PMREMGenerator(this.renderer); this.scene.environment = p.fromScene(s, 0.02).texture; p.dispose(); dome.geometry.dispose(); (dome.material as THREE.Material).dispose();
  }
  private applyLight() {
    const e = this.evening * this.evening * (3 - 2 * this.evening), c = (a: THREE.Color, b: THREE.Color, out: THREE.Color) => out.copy(a).lerp(b, e), n = (a: number, b: number) => lerp(a, b, e);
    c(DAY.sun, DUSK.sun, this.sun.color); this.sun.intensity = n(DAY.sunI, DUSK.sunI); c(DAY.sky, DUSK.sky, this.hemi.color); c(DAY.soil, DUSK.soil, this.hemi.groundColor); this.hemi.intensity = n(DAY.hemi, DUSK.hemi); this.scene.environmentIntensity = n(DAY.env, DUSK.env);
    const u = this.sky.material.uniforms; c(DAY.top, DUSK.top, u.top.value); c(DAY.low, DUSK.low, u.low.value); c(DAY.low, DUSK.low, this.fog.color); this.renderer.setClearColor(this.fog.color); this.renderer.toneMappingExposure = n(DAY.expo, DUSK.expo);
    if (this.ground) c(DAY.tint, DUSK.tint, this.ground.tint); if (this.kit) this.kit.uniforms.uEvening.value = e; if (this.layout) this.layout.uniforms.uDim.value = n(1, 0.72);
  }
  /** From the road, the sun swings round to light the front of the home. Returns true while it moves. */
  private turnSun(dt: number) {
    let goal = 0; if (this.view === 'road' && this.selected >= 0) { const o = frontage(SITE.plots[this.selected]).out, from = Math.atan2(DAY.from.x, DAY.from.z), to = Math.atan2(o[0], -o[1]) + 0.75; goal = wrap(to - from) * (1 - this.evening); }
    const d = goal - this.sunTurn; if (!d) return false; this.sunTurn = Math.abs(d) < 0.01 || this.still ? goal : this.sunTurn + d * Math.min(1, dt * 4); return true;
  }
  private fitShadow(force: boolean) {
    if (!this.shadows) return; const p = this.pose, r = clamp(p.dist * 0.62, 34, 170), x = clamp(p.x, -120, 120), z = clamp(-p.y, -50, 60), s = this.shadowAt;
    if (!force && Math.hypot(x - s.x, z - s.z) < s.r * 0.22 && r / s.r < 1.25 && r / s.r > 0.7 && s.e === this.evening && s.t === this.sunTurn) return;
    this.shadowAt = { x, z, r, e: this.evening, t: this.sunTurn }; const d = DAY.from.clone().lerp(DUSK.from, this.evening).normalize().applyAxisAngle(UP, this.sunTurn); this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).addScaledVector(d, 320);
    const c = this.sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 60; c.far = 620; c.updateProjectionMatrix(); this.renderer.shadowMap.needsUpdate = true;
  }

  // ---- camera ----------------------------------------------------------------------------------------------------------
  private resize() {
    const b = this.canvas.parentElement!.getBoundingClientRect(); this.w = Math.max(1, b.width); this.h = Math.max(1, b.height); this.renderer.setSize(this.w, this.h, false);
    if (this.isReady && !this.entered) Object.assign(this.pose, this.overviewPose()); else if (this.isReady && this.selected >= 0 && !this.controls.active) this.fly(this.plotPose(this.selected, this.view), 350);
    this.applyCamera(); this.invalidate();
  }
  private applyCamera(p = this.pose, cam = this.camera, ins = this.insets) {
    cam.fov = p.fov; cam.aspect = this.w / this.h; cam.near = Math.max(0.3, p.dist * 0.03); cam.far = p.dist * 14 + 4200;
    cam.setViewOffset(this.w, this.h, (ins.right - ins.left) / 2, (ins.bottom - ins.top) / 2, this.w, this.h);
    const s = Math.sin(p.pol) * p.dist; cam.position.set(p.x - Math.sin(p.az) * s, Math.max(1.1, p.h + Math.cos(p.pol) * p.dist), -(p.y - Math.cos(p.az) * s)); cam.rotation.set(p.pol - Math.PI / 2, -p.az, 0); cam.updateMatrixWorld();
  }
  private ray = new THREE.Raycaster(); private v2 = new THREE.Vector2(); private v3 = new THREE.Vector3();
  private rayAt(x: number, y: number) { this.applyCamera(); this.ray.setFromCamera(this.v2.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.camera); return this.ray.ray; }
  private groundAt(x: number, y: number): Pt | null { const r = this.rayAt(x, y); if (r.direction.y > -0.008) return null; const t = (0.12 - r.origin.y) / r.direction.y; return [r.origin.x + r.direction.x * t, -(r.origin.z + r.direction.z * t)]; }
  private limit() {
    const p = this.pose, near = this.mode === 'nearby'; p.dist = clamp(p.dist, near ? 450 : this.selected >= 0 ? 9 : 26, near ? 16000 : 900);
    const max = near ? 0.95 : p.fov > 40 && this.selected >= 0 ? 1.5 : lerp(1.46, 1.12, clamp((p.dist - 60) / 500, 0, 1)); p.pol = clamp(p.pol, 0, max); p.az = wrap(p.az);
    const bx = near ? 9000 : 190, by = near ? 9000 : 130; p.x = clamp(p.x, -bx, bx); p.y = clamp(p.y, -by, by);
  }
  /** Distance and centre at which all points fit between the insets. */
  private fit(points: [number, number, number][], az: number, pol: number, fov: number, pad = 18, ins = this.insetGoal): Pose {
    const fw = Math.max(80, this.w - ins.left - ins.right - pad * 2), fh = Math.max(80, this.h - ins.top - ins.bottom - pad * 2), f = this.h / 2 / Math.tan((fov * Math.PI) / 360), h = Math.min(...points.map((q) => q[2]));
    const p: Pose = { x: points.reduce((s, q) => s + q[0], 0) / points.length, y: points.reduce((s, q) => s + q[1], 0) / points.length, h, dist: 200, az, pol, fov }, sa = Math.sin(az), ca = Math.cos(az), sp = Math.sin(pol), cp = Math.cos(pol);
    for (let k = 0; k < 24; k++) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [E, N, H] of points) { const e = E - p.x, n = N - p.y, u = H - h, fwd = e * sa + n * ca, z = p.dist + fwd * sp - u * cp, sx = ((e * ca - n * sa) * f) / Math.max(1, z), sy = ((fwd * cp + u * sp) * f) / Math.max(1, z); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, m = p.dist / f, fy = cp > 0.25 ? (cy * m) / cp : 0; if (cp <= 0.25) p.h += cy * m * 0.5; p.x += cx * m * ca + fy * sa; p.y += -cx * m * sa + fy * ca;
      p.dist *= clamp(Math.max((x1 - x0) / fw, (y1 - y0) / fh), 0.5, 2) ** 0.9;
    }
    return p;
  }
  private overviewPose(): Pose { const tall = this.h > this.w * 1.05; return this.fit(OUTLINE.map(([x, y]) => [x, y, 0]), tall ? -1.02 : -0.42, tall ? 0.76 : 0.9, tall ? 34 : 30, tall ? 10 : 26); }
  private plotPose(i: number, view: View): Pose {
    const p = SITE.plots[i], f = frontage(p), az = Math.atan2(-f.out[0], -f.out[1]), home = this.hasHome(i) ? HOME_H : 0, big = Math.sqrt(p.area), c = centroid(p.poly);
    const grow = (k: number): [number, number, number][] => p.poly.flatMap(([x, y]) => { const q: [number, number, number] = [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k, 0]; return home ? [q, [x, y, home] as [number, number, number]] : [q]; });
    if (view === 'top') return this.fit(grow(1.45), az, 0, 30, 24);
    if (view === 'road') { // standing across the road, looking in at the gate
      const fov = 56, px = this.h / 2 / Math.tan((fov * Math.PI) / 360), i = this.insetGoal, wide = Math.max(120, this.w - i.left - i.right), high = Math.max(120, this.h - i.top - i.bottom), back = Math.min(4, big * 0.25);
      return { x: f.mid[0] - f.out[0] * back, y: f.mid[1] - f.out[1] * back, h: 2.6, dist: clamp(Math.max(((f.len * 1.12 + 1) * px) / wide, (9 * px) / high) + back, 14, 64), az: az + 0.2, pol: 1.39, fov };
    }
    return this.fit(grow(1.35 + 4 / big), az + 0.42, 0.84, 34, 16);
  }
  private fly(b: Pose, ms = 1100, done?: () => void, steady = false) {
    this.controls.stop(); const a = { ...this.pose }; b = { ...b, az: a.az + wrap(b.az - a.az) };
    if (this.still || ms <= 0) { Object.assign(this.pose, b); this.flight = null; this.insets = { ...this.insetGoal }; this.invalidate(); done?.(); return; }
    const far = Math.hypot(b.x - a.x, b.y - a.y), bump = steady ? 0 : Math.max(0, far * 0.55 - Math.max(a.dist, b.dist) * 0.55); this.flight = { a, b, t: 0, ms, bump, done, steady }; this.invalidate();
  }
  private stepFlight(dt: number) {
    const f = this.flight; if (!f) return false; f.t = Math.min(1, f.t + (dt * 1000) / f.ms); const t = f.steady ? 0.5 - Math.cos(Math.PI * f.t) / 2 : ease(f.t), { a, b } = f, p = this.pose;
    const d = Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)), near = Math.abs(a.dist - b.dist) / Math.max(a.dist, b.dist) > 0.3 && !f.bump ? (d - a.dist) / (b.dist - a.dist) : t;
    p.dist = d + f.bump * Math.sin(Math.PI * t); p.x = lerp(a.x, b.x, near); p.y = lerp(a.y, b.y, near); p.h = lerp(a.h, b.h, t); p.az = lerp(a.az, b.az, t); p.pol = lerp(a.pol, b.pol, t); p.fov = lerp(a.fov, b.fov, t);
    if (f.t >= 1) { this.flight = null; f.done?.(); } return true;
  }

  // ---- frame -----------------------------------------------------------------------------------------------------------
  invalidate() { this.dirty = true; if (!this.raf && !this.gone) { this.last = 0; this.raf = requestAnimationFrame(this.tick); } }
  private tick = (now: number) => {
    this.raf = 0; if (this.gone || this.warming) return; const real = this.last ? (now - this.last) / 1000 : 1 / 60, dt = Math.min(0.12, real); this.last = now; let busy = false;
    if (this.controls.step(dt)) busy = true; if (this.stepFlight(dt)) busy = true; else this.limit();
    for (const k of ['top', 'right', 'bottom', 'left'] as const) { const d = this.insetGoal[k] - this.insets[k]; if (Math.abs(d) > 0.4) { this.insets[k] += d * Math.min(1, dt * 8); busy = true; } else this.insets[k] = this.insetGoal[k]; }
    if (this.evening !== this.eveningGoal) { const s = this.still ? 1 : dt / 1.7; this.evening = this.eveningGoal > this.evening ? Math.min(1, this.evening + s) : Math.max(0, this.evening - s); this.applyLight(); busy = true; }
    let grew = false; if (this.isReady && this.turnSun(dt)) busy = true;
    if (this.kit) { const w = this.kit.uniforms.uWayOn, d = this.wayGoal - w.value; if (d) { w.value = Math.abs(d) < 0.01 ? this.wayGoal : w.value + d * Math.min(1, dt * 7); busy = grew = true; } }
    if (this.isReady) {
      grew = this.homes!.step(dt) || grew; if (grew) busy = true; if (this.dust?.step(dt, this.still ? [] : this.homes!.started)) busy = true; if (this.layout!.step(dt)) busy = true;
      const u = this.layout!.uniforms, q = Math.PI / 2, base = (SITE.rotationDeg * Math.PI) / 180, want = base + Math.round((-this.pose.az - base) / q) * q, gap = wrap(want - u.uTurn.value); u.uLook.value.set(Math.sin(this.pose.az), Math.cos(this.pose.az));
      if (Math.abs(gap) > 0.004) { u.uTurn.value += gap * Math.min(1, dt * 10); busy = true; } const hg = (this.homesOn ? 1 : 0) - u.uHomes.value; if (Math.abs(hg) > 0.003) { u.uHomes.value += hg * Math.min(1, dt * 5); busy = true; } else u.uHomes.value += hg;
    }
    if (this.dirty || busy) {
      this.dirty = false; this.applyCamera(); const p = this.pose; this.fog.near = p.dist * 1.5 + 160; this.fog.far = p.dist * 7 + 2400;
      if (this.isReady) { this.ground!.update(this.camera, this.h * Math.min(this.ratio, 1.5) / 2 / Math.tan((p.fov * Math.PI) / 360)); this.homes!.updateDetail(this.camera.position, (this.h / 800) * (36 / p.fov)); this.fitShadow(grew); }
      if (this.hoverXY) { const hit = this.hit(...this.hoverXY), n = hit && 'plot' in hit ? hit.plot : null; this.hoverXY = null; this.layout?.setHover(n == null ? -1 : index.get(n)!); this.on.hover(n); this.canvas.style.cursor = hit ? 'pointer' : 'grab'; }
      this.renderer.render(this.scene, this.camera); this.on.frame(); this.pace(real, busy);
    }
    if (busy || this.dirty || this.controls.active) { if (!this.raf) this.raf = requestAnimationFrame(this.tick); } else this.last = 0;
  };
  /** Drop resolution a little on phones that cannot keep up; it never drops below one pixel per point. */
  private pace(real: number, busy: boolean) {
    if (!busy || real > 0.4) return; this.slow = this.slow * 0.94 + (real > 0.03 ? 1 : 0) * 0.06; if (this.slow < 0.55 || this.ratio <= 1) return;
    this.slow = 0; this.ratio = Math.max(1, this.ratio * 0.8); this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.w, this.h, false);
  }
  private credit() {
    clearTimeout(this.creditTimer); if (!this.source) return; const p = this.pose, r = p.dist * 0.6;
    this.creditTimer = window.setTimeout(async () => { const t = await this.source!.credit(Ground.boundsAround(p.x, -p.y, r), clamp(Math.round(26 - Math.log2(p.dist)), 1, this.source!.maxZoom)).catch(() => ''); if (!this.gone) this.on.credit(t, this.source!.name === 'google'); }, 400);
  }

  // ---- picking ---------------------------------------------------------------------------------------------------------
  private hasHome(i: number) { return !isCommercial(SITE.plots[i].n) && ((this.homesOn && !this.looks[i]?.dim) || this.solo === i); }
  private hit(x: number, y: number): Pick {
    if (!this.isReady || this.mode !== 'plots') return null; const r = this.rayAt(x, y); let best = Infinity, n = 0;
    this.homes!.bodies.forEach((b, i) => { // a home counts as its plot
      const k = this.homes!.built(i); if (k < 0.3) return; const c = Math.cos(b.yaw), s = Math.sin(b.yaw), ox = r.origin.x - b.cx, oz = r.origin.z - b.cz, o = [ox * c - oz * s, r.origin.y, ox * s + oz * c], d = [r.direction.x * c - r.direction.z * s, r.direction.y, r.direction.x * s + r.direction.z * c], lo = [-b.hx, 0, -b.hz], hi = [b.hx, b.h * k, b.hz];
      let t0 = 0, t1 = Infinity; for (let a = 0; a < 3; a++) { const u = (lo[a] - o[a]) / (d[a] || 1e-9), v = (hi[a] - o[a]) / (d[a] || 1e-9); t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } if (t0 < t1 && t0 < best) { best = t0; n = b.n; }
    });
    const g = this.groundAt(x, y), t = g ? this.v3.set(g[0], 0.12, -g[1]).distanceTo(this.camera.position) : Infinity; if (n && best < t) return { plot: n }; if (!g) return null;
    const p = SITE.plots.find((q) => inPoly(g[0], g[1], q.poly)); if (p) return { plot: p.n }; const m = SITE.msebs.find((q) => inPoly(g[0], g[1], q.poly)); if (m) return { mseb: m.gat }; const o = SITE.opens.find((q) => inPoly(g[0], g[1], q.poly)); return o ? { open: o.gat } : null;
  }
  private tap(x: number, y: number) { this.on.pick(this.hit(x, y)); }
  hitAt(x: number, y: number) { return this.hit(x, y); }

  // ---- what React calls --------------------------------------------------------------------------------------------------
  /** Screen position of a ground point (metres). */
  project(x: number, y: number, h = 0.15) { const v = this.v3.set(x, h, -y).project(this.camera); return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, visible: v.z < 1 && v.z > -1 }; }
  projectPlace(lat: number, lng: number) { const [x, y] = fromLatLng(lat, lng); return this.project(x, y, 0); }
  /** Middle of a plot on screen (used by the browser tests). */
  screenOf(n: number) { const c = centroid(SITE.plots[index.get(n)!].poly); return this.project(c[0], c[1]); }
  get heading() { return this.pose.az; }
  setInsets(i: Insets) { if ((['top', 'right', 'bottom', 'left'] as const).every((k) => Math.abs(this.insetGoal[k] - i[k]) < 1)) return; this.insetGoal = i; if (!this.entered) { this.insets = { ...i }; if (this.isReady) Object.assign(this.pose, this.overviewPose()); } this.invalidate(); }
  setLooks(l: PlotLook[]) { this.looks = l; this.layout?.setLooks(l); this.wantHomes(); this.invalidate(); }
  /** First arrival: drop out of the sky onto the site. */
  enter() { if (this.entered) return; this.entered = true; if (this.selected >= 0) return; const b = this.overviewPose(); if (this.still) return; Object.assign(this.pose, { ...b, dist: b.dist * 4.2, pol: 0.12, az: b.az - 0.7 }); this.fly(b, 2600, () => this.credit()); }
  overview(ms = 1200) { this.view = 'above'; this.fly(this.overviewPose(), ms, () => this.credit()); }
  select(n: number | null, view: View = 'above') {
    this.entered = true; const i = n == null ? -1 : index.get(n) ?? -1, was = this.selected; this.selected = i; this.view = view; this.layout?.select(i); if (i !== this.solo) this.solo = -1;
    if (i >= 0) { this.fly(this.plotPose(i, view), was >= 0 ? 850 : 1250); this.clearView(); } else { this.clearView(); if (was >= 0) { const p = this.pose; this.fly({ ...p, h: 0, fov: 34, dist: Math.max(p.dist * 1.9, 95), pol: clamp(p.pol, 0.5, 0.9) }, 900); } } this.wantHomes(); this.invalidate();
  }
  setView(v: View) { if (this.selected < 0) return; this.view = v; this.fly(this.plotPose(this.selected, v), 950); this.clearView(); this.wantHomes(); }
  /** In the street view, homes across the road step aside so the plot can be seen. */
  private clearView() {
    this.blocked.clear(); if (this.view !== 'road' || this.selected < 0) { this.wayGoal = 0; return; } const p = this.plotPose(this.selected, 'road'), f = frontage(SITE.plots[this.selected]), s = Math.sin(p.pol) * p.dist, cam: Pt = [p.x - Math.sin(p.az) * s, p.y - Math.cos(p.az) * s]; this.wayGoal = 1; this.kit?.uniforms.uWay.value.set(cam[0], -cam[1], f.mid[0], -f.mid[1]);
    this.homes?.bodies.forEach((b, i) => { if (i === this.selected) return; const vx = f.mid[0] - cam[0], vy = f.mid[1] - cam[1], t = clamp(((b.cx - cam[0]) * vx + (-b.cz - cam[1]) * vy) / (vx * vx + vy * vy), 0, 1), front = (b.cx - f.mid[0]) * f.out[0] + (-b.cz - f.mid[1]) * f.out[1]; if (front > 2 && Math.hypot(b.cx - cam[0] - vx * t, -b.cz - cam[1] - vy * t) < 9.5) this.blocked.add(i); });
  }
  private wantHomes() { this.homes?.set((n) => { const i = index.get(n)!; return this.hasHome(i) && !this.blocked.has(i); }, this.pose.x, -this.pose.y, this.still); this.layout?.setBuilt(this.selected >= 0 && this.hasHome(this.selected)); this.invalidate(); }
  async setHomes(on: boolean) { if (on === this.homesOn) return; this.homesOn = on; if (on) await this.needDust(); this.wantHomes(); if (this.selected >= 0 && !this.flight && !this.controls.active && this.view !== 'top') this.fly(this.plotPose(this.selected, this.view), 900); }
  /** A sample home on the open plot only. */
  async setSolo(on: boolean) { this.solo = on ? this.selected : -1; if (on) await this.needDust(); this.wantHomes(); if (this.selected >= 0 && this.view !== 'top') this.fly(this.plotPose(this.selected, this.view), 900); }
  private async needDust() { if (this.dust || this.still || !this.shadows) return; try { const { Dust } = await import('./dust'); if (!this.gone && !this.dust) this.dust = new Dust(this.scene, this.detail > 1 && this.w > 700 ? 2 : 1); } catch { /* the homes still rise without dust */ } }
  setEvening(on: boolean) { this.eveningGoal = on ? 1 : 0; this.invalidate(); }
  setMode(m: Mode, places: { lat: number; lng: number }[] = []) { if (m === this.mode) return; this.stopTour(); this.mode = m; this.entered = true; if (m === 'nearby') this.showPlaces(places); else this.overview(1700); }
  /** Frame the site together with these places, seen from straight above with north up. */
  showPlaces(places: { lat: number; lng: number }[]) { this.fly(this.fit([[0, 0, 0], ...places.map((q) => [...fromLatLng(q.lat, q.lng), 0] as [number, number, number])], 0, 0.02, 34, 44), 1700, () => this.credit()); }
  zoom(k: number) { const p = this.flight?.b ?? this.pose; this.fly({ ...p, dist: p.dist * k }, 320, () => this.credit()); }
  /** Compass pad: turn and tilt with one finger, or face north again. */
  turn(dAz: number, dPol: number) { this.flight = null; this.stopTour(); this.pose.az += dAz; this.pose.pol += dPol; this.invalidate(); }
  faceNorth() { this.fly({ ...this.pose, az: 0 }, 600); }

  startTour() {
    if (!this.isReady) return; this.stopTour(false); const id = this.touring = performance.now(), tall = this.h > this.w, k = tall ? 1.25 : 1, areas = SITE.plots.map((p) => p.area * 10.7639), o = SITE.opens, c = o.map((q) => centroid(q.poly)), line = (l: { a: Pt; b: Pt }, t: number): Pt => [lerp(l.a[0], l.b[0], t), lerp(l.a[1], l.b[1], t)], dp = SITE.lines[0], fmt = (v: number) => Math.round(v).toLocaleString('en-IN');
    const P = (p: Pt, dist: number, az: number, pol: number): Pose => ({ x: p[0], y: p[1], h: 0, dist: dist * k, az, pol, fov: 36 }), all = this.overviewPose();
    const stops: { from: Pose; to: Pose; text: Caption; ms: number; homes?: boolean }[] = [
      { from: { ...all, dist: all.dist * 0.95 }, to: { ...all, az: all.az + 0.45, dist: all.dist * 0.82 }, text: { en: `${SITE.plots.length} plots on Gat No. 102/1/C and 102/1/D, Degaon.`, mr: `Gat No. 102/1/C आणि 102/1/D, देगाव येथे ${SITE.plots.length} plots.` }, ms: 5200 },
      { from: P(line(dp, 0.28), 95, -0.35, 1.02), to: P(line(dp, 0.72), 95, -0.6, 1.02), text: { en: 'An 18 m road runs along the eastern edge.', mr: 'पूर्व बाजूला 18 m चा मोठा road.' }, ms: 5600 },
      { from: P([c[0][0] - 4, c[0][1]], 78, 0.5, 0.98), to: P(c[0], 66, 1.35, 0.98), text: { en: `Open space in Gat 102/1/C: ${fmt(o[0].area * 10.7639)} sq ft.`, mr: `Gat 102/1/C मध्ये ${fmt(o[0].area * 10.7639)} sq ft ची open space.` }, ms: 5200 },
      { from: P(line(SITE.lines[4], 0.75), 88, -2.9, 1.0), to: P(line(SITE.lines[4], 0.3), 88, -2.75, 1.0), text: { en: 'A 12 m road runs through the middle. Every other road inside is 9 m wide.', mr: 'मधून 12 m चा road. आतले बाकी सर्व roads 9 m रुंद.' }, ms: 5800 },
      { from: P(c[1], 84, -0.9, 0.96), to: P(c[1], 72, -0.1, 0.96), text: { en: `A second open space: ${fmt(o[1].area * 10.7639)} sq ft.`, mr: `दुसरी open space: ${fmt(o[1].area * 10.7639)} sq ft.` }, ms: 5000 },
      { from: P([-40, 5], 150, -0.5, 0.95), to: P([10, 5], 150, -1.1, 0.95), text: { en: `Plots from ${fmt(Math.min(...areas))} to ${fmt(Math.max(...areas))} sq ft. The homes are samples, to show scale.`, mr: `${fmt(Math.min(...areas))} ते ${fmt(Math.max(...areas))} sq ft चे plots. घरे फक्त नमुना म्हणून दाखवली आहेत.` }, ms: 7600, homes: true },
    ];
    const run = (i: number) => { if (this.touring !== id) return; if (i === stops.length) { this.stopTour(); this.overview(1800); return; } const s = stops[i]; this.on.caption(null); this.fly(s.from, i ? 2100 : 1300, () => { if (this.touring !== id) return; this.on.caption(s.text); if (s.homes) void this.setHomes(true); this.fly(s.to, s.ms, () => run(i + 1), true); }); };
    if (this.still) { this.overview(0); this.on.caption(stops[0].text); this.touring = 0; this.on.tourEnded(); return; } run(0);
  }
  stopTour(tell = true) { if (!this.touring) return; this.touring = 0; this.flight = null; this.on.caption(null); if (tell) this.on.tourEnded(); }
  get homesShown() { return this.homesOn; }
  get idle() { return this.isReady && !this.flight && !this.homes!.moving && !this.raf; }

  dispose() {
    this.gone = true; cancelAnimationFrame(this.raf); clearTimeout(this.creditTimer); this.watch.disconnect(); this.controls.dispose(); this.canvas.removeEventListener('webglcontextlost', this.lost);
    this.dust?.dispose(); this.layout?.dispose(); this.ground?.dispose(); this.kit?.dispose(); this.scene.environment?.dispose(); this.sky.geometry.dispose(); this.sky.material.dispose(); this.renderer.dispose();
  }
}
