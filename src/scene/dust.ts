// Dust and a few warm sparks where a home starts to rise (three.quarks). Loaded only when homes are first shown.
import * as THREE from 'three';
import { BatchedRenderer, Bezier, ColorOverLife, ConstantColor, ConstantValue, Gradient, IntervalValue, ParticleSystem, PiecewiseBezier, RenderMode, SizeOverLife, Vector3, Vector4, type EmitterShape, type Particle } from 'three.quarks';
import type { Body } from './homes';

/** Places particles around the walls of whichever homes are waiting in the queue. */
class Footprints implements EmitterShape {
  type = 'footprints'; queue: Body[] = []; private i = 0;
  constructor(private up: number, private out: number) {}
  initialize(p: Particle) {
    const b = this.queue[this.i++ % Math.max(1, this.queue.length)]; if (!b) return;
    const side = Math.random() * 4, t = Math.random() * 2 - 1, x = side < 1 ? -1 : side < 2 ? 1 : t, z = side < 2 ? t : side < 3 ? -1 : 1, c = Math.cos(b.yaw), s = Math.sin(b.yaw);
    p.position.set(b.cx + x * b.hx * c + z * b.hz * s, 0.4, b.cz - x * b.hx * s + z * b.hz * c);
    (p.velocity as Vector3).set((x * c + z * s) * this.out, this.up * (0.5 + Math.random() * 0.8), (z * c - x * s) * this.out).multiplyScalar(p.startSpeed);
  }
  toJSON() { return { type: this.type }; }
  update() {}
  clone() { return new Footprints(this.up, this.out); }
}
function puff(soft: number) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(soft, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Dust {
  readonly renderer = new BatchedRenderer(); private jobs: { shape: Footprints; rate: ConstantValue; per: number; sys: ParticleSystem }[] = [];
  constructor(private scene: THREE.Scene, detail: number) {
    const add = (per: number, up: number, out: number, life: [number, number], size: [number, number], color: [number, number, number, number], grow: number, additive: boolean) => {
      const shape = new Footprints(up, out), rate = new ConstantValue(0);
      const sys = new ParticleSystem({
        duration: 1, looping: true, worldSpace: true, shape, startLife: new IntervalValue(...life), startSpeed: new IntervalValue(0.6, 1.4), startSize: new IntervalValue(...size), startRotation: new IntervalValue(0, 6.28),
        startColor: new ConstantColor(new Vector4(...color)), emissionOverTime: rate, renderMode: RenderMode.BillBoard, renderOrder: 8,
        material: new THREE.MeshBasicMaterial({ map: puff(additive ? 0.15 : 0.45), transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }),
        behaviors: [new SizeOverLife(new PiecewiseBezier([[new Bezier(0.4, 0.8, 1, grow), 0]])), new ColorOverLife(new Gradient([[new Vector3(1, 1, 1), 0]], [[0, 0], [1, 0.12], [0.6, 0.5], [0, 1]]))],
      });
      scene.add(sys.emitter); this.renderer.addSystem(sys); this.jobs.push({ shape, rate, per, sys });
    };
    add(5 * detail, 0.5, 1.5, [0.9, 1.7], [1.6, 3.2], [0.86, 0.79, 0.68, 0.34], 1.5, false);
    add(2 * detail, 3.4, 0.5, [0.7, 1.4], [0.12, 0.26], [1, 0.72, 0.28, 0.95], 0.3, true);
    scene.add(this.renderer);
  }
  /** `started`: homes that began rising in this step. Returns true while particles are alive. */
  step(dt: number, started: readonly Body[]) {
    for (const j of this.jobs) { j.shape.queue = [...started]; j.rate.value = dt > 0 ? (started.length * j.per) / dt : 0; }
    this.renderer.update(dt);
    return this.jobs.some((j) => j.sys.particleNum > 0);
  }
  dispose() { for (const j of this.jobs) { (j.sys.material as THREE.MeshBasicMaterial).map?.dispose(); j.sys.material.dispose(); j.sys.dispose(); } this.scene.remove(this.renderer); }
}
