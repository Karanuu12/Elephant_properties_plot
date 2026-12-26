// Draws the Blender kit (src/assets/kit.glb.gz): homes, trees, cars and street furniture, all instanced so the whole
// site is a handful of draw calls. The vertex shader also runs the "home being built" animation.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import kitLight from '@/assets/kit-light.webp';
import kitInfo from '@/generated/kit.json';

export const KIT = kitInfo as unknown as { homes: Record<string, { ground: number[]; groundUv: number[]; height: number }>; tris: Record<string, number> };
/** Surface kinds, shared with scripts/blender/kit_parts.py. */
export const K = { plaster: 0, glass: 1, wood: 2, stone: 3, tile: 4, paving: 5, rail: 6, bars: 7, jaali: 8, solar: 9, grass: 10, door: 11, lamp: 12, paint: 13, leaf: 14, glow: 15, brick: 16, water: 17, metal: 18, contact: 19 } as const;
export const IN = { grow: 0, drop: 1, pop: 2, spread: 3, drive: 4, sprout: 5 } as const;
/** Seconds until one home is complete. Must be exact in 32 bits, or the build clock never quite arrives and the view never rests. */
export const BUILD_SECONDS = 3.25;

export interface Item {
  pos: [number, number, number]; yaw?: number; scale?: [number, number, number]; color?: THREE.ColorRepresentation; accent?: THREE.ColorRepresentation; seed?: number;
  /** plot index whose build clock this follows; leave out for things that are always there */
  plot?: number;
  /** only for the plain box: surface, start second, duration, arrival */
  kind?: number; at?: number; for?: number; mode?: number;
}

const HEAD = /* glsl */ `
  attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD; attribute vec4 iE;
  attribute vec4 _tint; attribute vec4 _part; attribute vec3 _pivot;
  uniform vec4 uT[31]; uniform vec4 uWay; uniform float uWayOn;
  varying vec3 vM; varying vec3 vMN; varying vec3 vV; varying vec3 vPaint; varying vec2 vL; varying float vNew; varying float vReady;
  flat varying float vKind; flat varying float vSeed;
  vec4 partOf() { return _part.x < 0. ? vec4(iB.w, iD.xyz) : _part; }
  float plotTime() { int i = int(iE.w + .5); return iE.w < -.5 ? 99. : uT[i / 4][i % 4]; }
  vec3 turn(vec3 v) { float c = cos(iA.w), s = sin(iA.w); return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); }
  vec3 partPlace(vec3 p) {
    vec4 part = partOf(); float t = clamp((plotTime() - part.y) / max(part.z, .001), 0., 1.), q = 1. - t, m = part.w;
    vNew = q; vReady = t;
    if (iE.w < -.5 && uWayOn > 0.) {                                 // street trees and lamps step out of the line of sight
      vec2 way = uWay.zw - uWay.xy; float k = clamp(dot(iA.xz - uWay.xy, way) / dot(way, way), 0., 1.);
      if (distance(iA.xz, uWay.xy + way * k) < 6. - 3.4 * k) p = _pivot + (p - _pivot) * (1. - uWayOn);
      if (uWayOn > .99 && p == _pivot) return vec3(iA.x, -4., iA.z);
    }
    if (t <= 0.) return vec3(iA.x, -4., iA.z);                       // not here yet: folded away under the ground
    float ease = 1. - q * q * q, back = 1. + 2.2 * pow(t - 1., 3.) + 1.2 * pow(t - 1., 2.);
    vec3 s = vec3(1.), o = vec3(0.);
    if (m < .5) s.y = ease;
    else if (m < 1.5) { s = vec3(smoothstep(0., .25, t)); o.y = 4.5 * q * q * (1. - .35 * t); }
    else if (m < 2.5) s = vec3(back);
    else if (m < 3.5) s.xz = vec2(ease);
    else if (m < 4.5) { s = vec3(smoothstep(0., .15, t)); o.z = 12. * q * q * q; }
    else s = vec3(back);
    return turn((_pivot + (p - _pivot) * s + o) * iB.xyz) + iA.xyz;
  }`;

const SURFACE = /* glsl */ `
  uniform float uEvening; uniform sampler2D uLight; uniform vec3 uGlow;
  varying vec3 vM; varying vec3 vMN; varying vec3 vV; varying vec3 vPaint; varying vec2 vL; varying float vNew; varying float vReady;
  flat varying float vKind; flat varying float vSeed;
  float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
  float joint(float x, float w) { float d = min(fract(x), 1. - fract(x)), a = fwidth(x) + 1e-4; return (1. - smoothstep(w - a, w + a, d)) * clamp(w * 4. / a, 0., 1.); }
  // A furnished room behind every pane, traced per pixel: real depth without modelling any interiors.
  vec3 room(vec3 p, vec3 d) {
    float up = step(3.5, p.y) + step(6.55, p.y); vec3 lo = vec3(floor(p.x / 3.2) * 3.2, .45 + 3.12 * up, floor(p.z / 3.2) * 3.2), hi = lo + vec3(3.2, 2.97, 3.2);
    d += vec3(1e-4); vec3 tt = (mix(lo, hi, step(0., d)) - p) / d; float t = min(tt.x, min(tt.y, tt.z)); vec3 h = p + d * t;
    float id = h1(lo.xz * 1.7 + up * 5. + vSeed * 61.), hy = h.y - lo.y; vec3 c;
    if (t == tt.y) c = d.y > 0. ? vec3(.86, .84, .8) : mix(vec3(.42, .27, .16), vec3(.6, .55, .48), step(.5, id)) * (.85 + .2 * h1(floor(h.xz * vec2(1.2, 6.))));
    else {
      vec2 w = vec2(t == tt.x ? h.z - lo.z : h.x - lo.x, hy); c = mix(vec3(.78, .72, .62), vec3(.62, .68, .68), id);
      c = mix(c, mix(vec3(.45, .28, .18), vec3(.25, .33, .38), fract(id * 7.)), step(w.y, .85) * step(.5, w.x) * step(w.x, 2.5));                       // low furniture
      c = mix(c, mix(vec3(.75, .45, .25), vec3(.3, .42, .4), fract(id * 13.)), step(abs(w.x - 1.6), .55) * step(abs(w.y - 1.65), .35));                 // a picture
    }
    float on = step(.3, fract(id * 3.7 + vSeed)); vec3 bulb = vec3(lo.x + 1.6, hi.y - .35, lo.z + 1.6);
    float day = .34 * exp(-t * .28), night = on * 1.9 / (1. + .55 * dot(h - bulb, h - bulb));
    return c * (vec3(.9, .97, 1.) * day * (1. - uEvening * .9) + uEvening * night * vec3(1.35, .86, .46));
  }
  vec3 surface(vec3 base, inout float rough, inout vec3 light, inout float alpha) {
    vec3 an = abs(vMN); int k = int(vKind + .5); vec3 c = base;
    vec2 uv = an.y > .75 ? vM.xz : an.x > an.z ? vM.zy : vM.xy; vec2 px = fwidth(uv); float far = smoothstep(.015, .09, max(px.x, px.y)); // fine patterns calm down before they shimmer
    if (k == ${K.glass}) { rough = .05; c = vec3(.015, .02, .022); light += room(vM, normalize(vV)); }
    else if (k == ${K.plaster}) { c *= .97 + .06 * vnoise(uv * 2.6 + vSeed * 40.) * (1. - far * .5); rough = .9; }
    else if (k == ${K.wood}) { bool flat_ = an.y > .75; float x = (flat_ ? uv.y : uv.x) / .15, id = floor(x), g = flat_ ? uv.x : uv.y; c *= .82 + .3 * h1(vec2(id, vSeed * 9.)); c *= mix(.9 + .2 * vnoise(vec2(x * 6., g * 1.4 + id * 7.)), 1., far); c *= 1. - .5 * joint(x, .045); rough = .58; }
    else if (k == ${K.stone}) { float r = floor(uv.y / .32), x = uv.x / .7 + .5 * mod(r, 2.) + .3 * h1(vec2(r, 3.)), id = h1(vec2(floor(x), r + floor(vSeed * 9.))); c *= .8 + .32 * id; c *= mix(.9 + .2 * vnoise(uv * 8.), 1., far); c *= 1. - .36 * max(joint(uv.y / .32, .03), joint(x, .015)); rough = .92; }
    else if (k == ${K.tile}) { float s = max(.2, length(vMN.xz)); vec2 h = normalize(vMN.xz + 1e-5); float x = dot(vM.xz, vec2(-h.y, h.x)) / .25, y = vM.y / s / .36; c *= .8 + .34 * h1(vec2(floor(x), floor(y) + floor(vSeed * 50.))); c *= mix(.6 + .5 * abs(sin(3.14159 * x)), .92, far); c *= 1. - .4 * smoothstep(.3, 0., fract(y)) * (1. - far); rough = .82; }
    else if (k == ${K.paving}) { c *= .9 + .16 * h1(floor(uv / .6)); c *= 1. - .22 * max(joint(uv.x / .6, .018), joint(uv.y / .6, .018)); }
    else if (k == ${K.rail}) { alpha = .3; c = vec3(.5, .62, .65); rough = .05; }
    else if (k == ${K.bars}) { float b = step(abs(mod(uv.x, .13) - .065), .013); if (b < .5) { if (px.x < .05) discard; if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < .5) discard; } rough = .45; }
    else if (k == ${K.jaali}) { vec2 g = uv / .36; float hole = max(step(abs(fract(g.x) - .5) + abs(fract(g.y) - .5), .37), step(length(fract(g + .5) - .5), .13)); if (hole > .5) { if (far < .6) discard; c *= .5; light += uEvening * vec3(.45, .24, .09); } rough = .88; }
    else if (k == ${K.solar}) { c = mix(vec3(.012, .03, .085) * (1. + .5 * h1(floor(uv / .17))), vec3(.55), max(joint(uv.x / 1.05, .022), joint(uv.y / 1.7, .014))); rough = .12; }
    else if (k == ${K.grass}) { c *= .8 + .24 * vnoise(uv * 1.3) + .2 * vnoise(uv * 9.) * (1. - far); }
    else if (k == ${K.door}) { c *= (.84 + .2 * h1(vec2(floor(uv.x / .19), 2.))) * (1. - .5 * joint(uv.x / .19, .05)); rough = .5; }
    else if (k == ${K.lamp}) { light += base * mix(.04, 5., uEvening); }
    else if (k == ${K.paint}) { rough = .22; }
    else if (k == ${K.leaf}) { c *= .8 + .4 * vnoise(vM.xy * 3.1 + vM.z * 4.3 + vSeed * 30.); rough = 1.; }
    else if (k == ${K.glow}) { float d = length(vM.xz) * 2.; light += base * uEvening * pow(clamp(1. - d, 0., 1.), 1.8); alpha = 0.; c = vec3(0.); }
    else if (k == ${K.brick}) { float r = floor(uv.y / .09), x = uv.x / .24 + .5 * mod(r, 2.); c *= .8 + .32 * h1(vec2(floor(x), r)); c = mix(c, vec3(.5, .45, .39), .5 * (1. - far) * max(joint(uv.y / .09, .07), joint(x, .03))); rough = .9; }
    else if (k == ${K.water}) { c *= .8 + .35 * vnoise(uv * 1.3 + 3.) + .3 * smoothstep(.55, .85, vnoise(uv * 2.7)); rough = .04; light += uEvening * vec3(.02, .3, .34); }
    else if (k == ${K.metal}) { rough = .42; }
    else if (k == ${K.contact}) { c = vec3(0.); alpha = 0.; }
    light += uGlow * vNew * vNew * step(.001, vReady) * .55;         // each part arrives warm, then settles
    return c;
  }`;

/** The model travels gzipped inside the file, because many hosts (Cloudflare too) do not compress .glb: 330 KB instead of 1.2 MB. */
async function loadModel(manager?: THREE.LoadingManager) {
  const url = new URL('../assets/kit.glb.gz', import.meta.url).href; manager?.itemStart(url);
  try {
    const res = await fetch(url); if (!res.ok || !res.body) throw new Error(`The 3D models did not load (${res.status})`);
    const file = typeof DecompressionStream === 'undefined' // iPhones before iOS 16.4
      ? (await import('three/examples/jsm/libs/fflate.module.js')).gunzipSync(new Uint8Array(await res.arrayBuffer())).buffer as ArrayBuffer
      : await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file, '');
  } finally { manager?.itemEnd(url); }
}

export class Kit {
  readonly uniforms = { uT: { value: Array.from({ length: 31 }, () => new THREE.Vector4(99, 99, 99, 99)) }, uWay: { value: new THREE.Vector4() }, uWayOn: { value: 0 }, uEvening: { value: 0 }, uGlow: { value: new THREE.Color(1, 0.55, 0.12) }, uLight: { value: null as THREE.Texture | null } };
  private geometry = new Map<string, THREE.BufferGeometry>(); private solid!: THREE.Material; private clear!: THREE.Material; private depth!: THREE.MeshDepthMaterial;

  static async load(manager?: THREE.LoadingManager) {
    const kit = new Kit();
    const [glb, light] = await Promise.all([
      loadModel(manager),
      new THREE.TextureLoader(manager).loadAsync(kitLight.src),
    ]);
    light.flipY = false; light.format = THREE.RedFormat; light.generateMipmaps = true; light.minFilter = THREE.LinearMipmapLinearFilter; light.anisotropy = 4;
    kit.uniforms.uLight.value = light;
    glb.scene.updateMatrixWorld(true);
    const floats = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { // the file stores compact integers
      const out = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
      return new THREE.BufferAttribute(out, a.itemSize);
    };
    glb.scene.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      for (const n of Object.keys(m.geometry.attributes)) m.geometry.setAttribute(n, floats(m.geometry.attributes[n]));
      kit.geometry.set(m.name, m.geometry.applyMatrix4(m.matrixWorld));
    });
    // a plain box for walls, kerbs and paving cut to each plot
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), disc = new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2);
    for (const [name, g] of [['box', box], ['disc', disc]] as const) {
      const n = g.attributes.position.count, fill = (v: number[]) => new THREE.BufferAttribute(new Float32Array(n * v.length).map((_, i) => v[i % v.length]), v.length);
      g.setAttribute('_tint', fill([1, 1, 1, 1])); g.setAttribute('_part', fill([-1, 0, 0, 0])); g.setAttribute('_pivot', fill([0, 0, 0])); kit.geometry.set(name, g);
    }
    for (const [name, h] of Object.entries(KIT.homes)) { // the soft shadow each home leaves on its own ground
      const [x0, y0, x1, y1] = h.ground, [u0, v0, u1, v1] = h.groundUv, g = new THREE.BufferGeometry(), four = (v: number[]) => new THREE.Float32BufferAttribute([...v, ...v, ...v, ...v], v.length);
      g.setAttribute('position', new THREE.Float32BufferAttribute([x0, 0, -y0, x1, 0, -y0, x1, 0, -y1, x0, 0, -y1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, 1 - v0, u1, 1 - v0, u1, 1 - v1, u0, 1 - v1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('normal', four([0, 1, 0])); g.setAttribute('_tint', four([0, 0, 0, 0])); g.setAttribute('_part', four([K.contact, 0.3, 1.4, IN.spread])); g.setAttribute('_pivot', four([0, 0, -(y0 + y1) / 2])); kit.geometry.set(`${name}_ground`, g);
    }
    for (const [name, g] of kit.geometry) if (!/(\d|_ground)$/.test(name)) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).map((_, i) => (i % 2 ? 0.0625 : 0.9375)), 2)); // the white corner of the light map
    kit.solid = kit.material(false); kit.clear = kit.material(true);
    kit.depth = new THREE.MeshDepthMaterial();
    kit.depth.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uT: kit.uniforms.uT, uWay: kit.uniforms.uWay, uWayOn: kit.uniforms.uWayOn });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`)
        .replace('#include <begin_vertex>', `vec3 transformed = partPlace(position); float dk = partOf().x; if (dk == ${K.bars}. || dk == ${K.rail}. || dk == ${K.grass}.) transformed = vec3(0., -9., 0.);`);
    };
    return kit;
  }

  private material(clear: boolean) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
    if (clear) { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; }
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`)
        .replace('#include <beginnormal_vertex>', 'vec3 ln = normalize(normal / iB.xyz); vec3 objectNormal = turn(ln);')
        .replace('#include <begin_vertex>', `
          vec3 transformed = partPlace(position);
          vKind = partOf().x; vSeed = iC.w; vMN = normal; vL = uv; vM = _part.x < 0. && vKind != ${K.glow}. ? position * iB.xyz : position; // patterns on cut-to-size boxes are in metres
          vPaint = _tint.a < .5 ? _tint.rgb : _tint.rgb * (_tint.a < 1.5 ? iC.rgb : iE.rgb);
          vec3 toEye = transformed - cameraPosition; float vc = cos(iA.w), vs = sin(iA.w);
          vV = vec3(toEye.x * vc - toEye.z * vs, toEye.y, toEye.x * vs + toEye.z * vc) / iB.xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SURFACE}`)
        .replace('#include <color_fragment>', 'vec3 partLight = vec3(0.); float partRough = roughness, partAlpha = 1.; diffuseColor.rgb = surface(vPaint, partRough, partLight, partAlpha);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = partRough;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += partLight;')
        .replace('#include <aomap_fragment>', `
          float sky = texture2D(uLight, vL).r; sky = mix(1., .16 + .84 * sky, vReady);
          reflectedLight.indirectDiffuse *= sky; reflectedLight.indirectSpecular *= sky; reflectedLight.directDiffuse *= mix(1., sky, .35);`)
        .replace('#include <opaque_fragment>', clear ? `gl_FragColor = vKind == ${K.contact}. ? vec4(0., 0., 0., (1. - sky) * .8 * vReady) : vKind == ${K.glow}. ? vec4(partLight, 0.) : vec4(outgoingLight, partAlpha);` : '#include <opaque_fragment>');
      // colour is already multiplied by alpha here, so distance haze has to fade the whole pixel instead of adding haze
      if (clear) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor *= 1. - smoothstep(fogNear, fogFar, vFogDepth);');
    };
    m.customProgramCacheKey = () => `kit-${clear}`;
    return m;
  }

  /** One draw call: `items` copies of the kit piece `name`. `flip` draws the mirror image (give the items a negative x scale). */
  batch(name: string, items: Item[], opts: { clear?: boolean; shadow?: boolean; flip?: boolean } = {}) {
    const base = this.geometry.get(name); if (!base) throw new Error(`Kit piece "${name}" is missing`);
    const g = new THREE.InstancedBufferGeometry();
    for (const n of ['position', 'normal', 'uv', '_tint', '_part', '_pivot']) g.setAttribute(n, base.attributes[n]);
    if (base.index) { if (!opts.flip) g.setIndex(base.index); else { const a = Array.from(base.index.array); for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]; g.setIndex(a); } }
    const n = items.length, data = ['iA', 'iB', 'iC', 'iD', 'iE'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute(k, a); return a.array as Float32Array; }), col = new THREE.Color();
    items.forEach((p, i) => {
      data[0].set([...p.pos, p.yaw ?? 0], i * 4); data[1].set([...(p.scale ?? [1, 1, 1]), p.kind ?? -1], i * 4);
      col.set(p.color ?? '#ffffff'); data[2].set([col.r, col.g, col.b, p.seed ?? (i * 0.618034) % 1], i * 4);
      data[3].set([p.at ?? 0, p.for ?? 0.45, p.mode ?? 0, 0], i * 4);
      col.set(p.accent ?? '#8f5f3a'); data[4].set([col.r, col.g, col.b, p.plot ?? -1], i * 4);
    });
    g.instanceCount = n; g.userData.all = data.map((a) => a.slice());
    const mesh = new THREE.Mesh(g, opts.clear ? this.clear : this.solid);
    mesh.frustumCulled = false; mesh.name = name; mesh.renderOrder = opts.clear ? 6 : 0;
    if (!opts.clear) { mesh.receiveShadow = true; mesh.castShadow = opts.shadow !== false; mesh.customDepthMaterial = this.depth; }
    return mesh;
  }
  /** Draw only these items of a batch (used to swap homes between their near and far models). */
  static show(mesh: THREE.Mesh, which: number[]) {
    const g = mesh.geometry as THREE.InstancedBufferGeometry, all = g.userData.all as Float32Array[];
    ['iA', 'iB', 'iC', 'iD', 'iE'].forEach((k, d) => { const a = g.attributes[k] as THREE.InstancedBufferAttribute; which.forEach((w, i) => (a.array as Float32Array).set(all[d].subarray(w * 4, w * 4 + 4), i * 4)); a.needsUpdate = true; });
    g.instanceCount = which.length; mesh.visible = which.length > 0;
  }
  has(name: string) { return this.geometry.has(name); }
  dispose() { for (const g of this.geometry.values()) g.dispose(); this.solid.dispose(); this.clear.dispose(); this.depth.dispose(); this.uniforms.uLight.value?.dispose(); }
}
