// Touch and mouse control that behaves like a phone's map app.
//   one finger: move the ground under it (or circle around the plot, when one is open)
//   two fingers: pinch to zoom, twist to turn, slide up or down together to tilt
//   mouse: drag to move, right-drag to turn and tilt, wheel to zoom
import type { Pose } from './engine';

export interface Host {
  pose: Pose;
  /** ground position under a screen point, or null above the horizon */
  groundAt(x: number, y: number): [number, number] | null;
  size(): { w: number; h: number };
  orbiting(): boolean; canTurn(): boolean;
  changed(): void; began(): void; tap(x: number, y: number): void; hover(x: number, y: number): void;
}
interface Finger { x: number; y: number; x0: number; y0: number }
const TAU = Math.PI * 2, wrap = (a: number) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

export class Controls {
  private fingers = new Map<number, Finger>(); private grab: [number, number] | null = null; private moved = false; private button = 0; private downAt = 0; private many = false;
  private two: { d: number; a: number; mx: number; my: number; mode: '' | 'tilt' | 'free'; turned: boolean; a0: number; d0: number; y0: number[] } | null = null;
  private v = { x: 0, y: 0, az: 0, pol: 0, zoom: 0 }; private last = 0; private wheel = 0; private wheelAt: [number, number] = [0, 0]; private off: (() => void)[] = [];

  constructor(private el: HTMLElement, private host: Host) {
    const on = <T extends Event>(t: string, f: (e: T) => void, target: EventTarget = el) => { target.addEventListener(t, f as EventListener, { passive: false }); this.off.push(() => target.removeEventListener(t, f as EventListener)); };
    el.style.touchAction = 'none';
    on<PointerEvent>('pointerdown', (e) => this.down(e)); on<PointerEvent>('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) on<PointerEvent>(t, (e) => this.up(e, t === 'pointerup'));
    on<WheelEvent>('wheel', (e) => { e.preventDefault(); this.stop(); this.host.began(); const p = this.at(e); this.wheelAt = [p.x, p.y]; this.wheel += Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 24 : 1))) * (e.ctrlKey ? 0.012 : 0.0022); this.host.changed(); });
    on<MouseEvent>('contextmenu', (e) => e.preventDefault());
    on<KeyboardEvent>('keydown', (e) => this.key(e));
  }
  dispose() { this.off.forEach((f) => f()); }
  get active() { return this.fingers.size > 0; }
  /** Stop any glide. */
  stop() { this.v = { x: 0, y: 0, az: 0, pol: 0, zoom: 0 }; this.wheel = 0; }

  private at(e: MouseEvent) { const r = this.el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  private down(e: PointerEvent) {
    const p = this.at(e); this.el.setPointerCapture(e.pointerId); this.stop(); this.host.began();
    if (!this.fingers.size) { this.moved = false; this.many = false; this.downAt = performance.now(); this.button = e.button || (e.ctrlKey || e.shiftKey ? 2 : 0); }
    this.fingers.set(e.pointerId, { ...p, x0: p.x, y0: p.y }); if (this.fingers.size > 1) { this.many = true; this.moved = true; }
    this.rebase();
  }
  private rebase() {
    const f = [...this.fingers.values()]; this.two = null; this.grab = null; this.last = performance.now();
    if (f.length === 1) this.grab = this.host.groundAt(f[0].x, f[0].y);
    if (f.length >= 2) { const [a, b] = f, d = Math.hypot(b.x - a.x, b.y - a.y), g = Math.atan2(b.y - a.y, b.x - a.x); this.two = { d, a: g, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, mode: '', turned: false, a0: g, d0: d, y0: [a.y, b.y, a.x, b.x] }; }
  }
  private move(e: PointerEvent) {
    const f = this.fingers.get(e.pointerId), p = this.at(e);
    if (!f) { if (e.pointerType === 'mouse') this.host.hover(p.x, p.y); return; }
    const dx = p.x - f.x, dy = p.y - f.y; f.x = p.x; f.y = p.y; const now = performance.now(), dt = Math.max(4, now - this.last) / 1000; this.last = now;
    if (!this.moved) { if (Math.hypot(p.x - f.x0, p.y - f.y0) < (e.pointerType === 'mouse' ? 4 : 9)) return; this.moved = true; this.grab = this.host.groundAt(p.x, p.y); return; }
    const pose = this.host.pose;
    if (this.fingers.size === 1) {
      if (this.many) return; // the finger left over after a pinch does nothing
      if ((this.button === 2 || this.host.orbiting()) && this.host.canTurn()) {
        const k = 3.4 / Math.min(this.host.size().w, 900), a = dx * k, b = -dy * k * 0.75; pose.az += a; pose.pol += b; this.track({ az: a / dt, pol: b / dt });
      } else {
        const q = this.host.groundAt(p.x, p.y); let mx: number, my: number;
        const near = (g: [number, number] | null) => g && Math.hypot(g[0] - pose.x, g[1] - pose.y) < pose.dist * 2.2;
        if (near(q) && near(this.grab)) { mx = this.grab![0] - q![0]; my = this.grab![1] - q![1]; }
        else { const m = (pose.dist * 1.1) / this.host.size().h, s = Math.sin(pose.az), c = Math.cos(pose.az); mx = (-dx * c + dy * s) * m; my = (dx * s + dy * c) * m; } // near the horizon the ground races away, so move by a steady amount
        pose.x += mx; pose.y += my; this.track({ x: mx / dt, y: my / dt }); this.host.changed(); this.grab = this.host.groundAt(p.x, p.y); return;
      }
    } else if (this.two) {
      const [a, b] = [...this.fingers.values()], t = this.two, d = Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), g = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (!t.mode) {
        const ya = a.y - t.y0[0], yb = b.y - t.y0[1], same = Math.sign(ya) === Math.sign(yb) && Math.min(Math.abs(ya), Math.abs(yb)) > 9 && Math.abs(ya) > Math.abs(a.x - t.y0[2]) * 1.4, level = Math.abs(Math.sin(g)) < 0.75;
        if (same && level && Math.abs(d - t.d0) < 26 && this.host.canTurn()) t.mode = 'tilt'; else if (Math.abs(d - t.d0) > 12 || Math.abs(wrap(g - t.a0)) * d > 30 || Math.hypot(mx - t.mx, my - t.my) > 22) t.mode = 'free'; else return;
        t.d = d; t.a = g; t.mx = mx; t.my = my; return;
      }
      if (t.mode === 'tilt') { const m = -(my - t.my) * 0.0062; pose.pol += m; this.track({ pol: m / dt }); }
      else {
        const orbit = this.host.orbiting(), c = orbit ? null : this.host.groundAt(t.mx, t.my), k = t.d / d;
        if (c) { pose.x = c[0] + (pose.x - c[0]) * k; pose.y = c[1] + (pose.y - c[1]) * k; }
        pose.dist *= k; this.track({ zoom: Math.log(k) / dt });
        if (!t.turned && Math.abs(wrap(g - t.a0)) > 0.13) t.turned = true; // a pinch is never perfectly straight; turn only on purpose
        if (t.turned && this.host.canTurn()) { const r = wrap(g - t.a); pose.az -= r; if (c) { const x = pose.x - c[0], y = pose.y - c[1], cs = Math.cos(r), sn = Math.sin(r); pose.x = c[0] + x * cs - y * sn; pose.y = c[1] + x * sn + y * cs; } this.track({ az: -r / dt }); }
        this.host.changed();
        const from = this.host.groundAt(t.mx, t.my), to = this.host.groundAt(mx, my); if (!orbit && from && to && Math.hypot(to[0] - from[0], to[1] - from[1]) < pose.dist) { pose.x += from[0] - to[0]; pose.y += from[1] - to[1]; }
      }
      t.d = d; t.a = g; t.mx = mx; t.my = my;
    }
    this.host.changed();
  }
  private track(n: Partial<Controls['v']>) { for (const k of ['x', 'y', 'az', 'pol', 'zoom'] as const) this.v[k] = this.v[k] * 0.72 + (n[k] ?? 0) * 0.28; }
  private up(e: PointerEvent, real: boolean) {
    const f = this.fingers.get(e.pointerId); if (!f) return; this.fingers.delete(e.pointerId);
    if (performance.now() - this.last > 70) this.stop(); // held still before letting go: no glide
    if (!this.fingers.size && real && !this.moved && this.button === 0 && performance.now() - this.downAt < 600) { this.stop(); this.host.tap(f.x, f.y); }
    if (this.fingers.size) this.rebase(); this.host.changed();
  }
  private key(e: KeyboardEvent) {
    const p = this.host.pose, s = p.dist * 0.12, sn = Math.sin(p.az), cs = Math.cos(p.az), go = (r: number, f: number) => { p.x += cs * r + sn * f; p.y += -sn * r + cs * f; };
    const turn = e.shiftKey && this.host.canTurn();
    const act: Record<string, () => void> = {
      ArrowLeft: () => (turn ? (p.az -= 0.15) : go(-s, 0)), ArrowRight: () => (turn ? (p.az += 0.15) : go(s, 0)), ArrowUp: () => (turn ? (p.pol -= 0.08) : go(0, s)), ArrowDown: () => (turn ? (p.pol += 0.08) : go(0, -s)),
      '+': () => (p.dist *= 0.8), '=': () => (p.dist *= 0.8), '-': () => (p.dist *= 1.25),
    };
    if (!act[e.key] || e.altKey || e.metaKey || e.ctrlKey) return; e.preventDefault(); this.host.began(); act[e.key](); this.host.changed();
  }
  /** Glide after a flick. Returns true while still moving. */
  step(dt: number) {
    const p = this.host.pose; let on = false;
    if (Math.abs(this.wheel) > 0.0005) { const k = this.wheel * Math.min(1, dt * 14), c = this.host.orbiting() ? null : this.host.groundAt(...this.wheelAt), m = Math.exp(k); this.wheel -= k; if (c && Math.hypot(c[0] - p.x, c[1] - p.y) < p.dist * 2.5) { p.x = c[0] + (p.x - c[0]) * m; p.y = c[1] + (p.y - c[1]) * m; } p.dist *= m; on = true; }
    if (this.fingers.size) return on;
    const v = this.v, max = p.dist * 3.2, sp = Math.hypot(v.x, v.y); if (sp > max) { v.x *= max / sp; v.y *= max / sp; }
    if (sp > p.dist * 0.012 || Math.abs(v.az) > 0.02 || Math.abs(v.pol) > 0.02 || Math.abs(v.zoom) > 0.03) {
      p.x += v.x * dt; p.y += v.y * dt; p.az += Math.max(-4, Math.min(4, v.az)) * dt; p.pol += v.pol * dt; p.dist *= Math.exp(Math.max(-3, Math.min(3, v.zoom)) * dt); const k = Math.exp(-dt * 4.6); v.x *= k; v.y *= k; v.az *= k; v.pol *= Math.exp(-dt * 7); v.zoom *= Math.exp(-dt * 8); on = true;
    }
    return on;
  }
}
