"""Builds the 3D kit used by the website: homes (two detail levels), trees, car and street furniture.

   blender -b --factory-startup -P scripts/blender/build_kit.py -- [--res 2048] [--samples 96] [--blend out.blend]

Writes source-assets/kit.glb, source-assets/kit-light.png (baked sky light) and src/generated/kit.json.
`npm run kit:build` runs this and then compresses the light map. Needs Blender 5.2 or newer.
"""
import argparse, json, math, os, random, sys
sys.dont_write_bytecode = True
import bpy, bmesh
import numpy as np
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE)
from kit_parts import Model, KIND, MODE, C, lin   # noqa: E402
from kit_designs import DESIGNS                    # noqa: E402

ap = argparse.ArgumentParser(); ap.add_argument('--res', type=int, default=2048); ap.add_argument('--samples', type=int, default=96); ap.add_argument('--blend', default='')
args = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def to_object(m):
    me = bpy.data.meshes.new(m.name); me.from_pydata(m.v, [], m.f); me.update()
    for name, data, kind in (('_TINT', m.tint, 'FLOAT_COLOR'), ('_PART', m.part, 'FLOAT_COLOR'), ('_PIVOT', m.pivot, 'FLOAT_VECTOR')):
        a = me.attributes.new(name, kind, 'POINT'); a.data.foreach_set('color' if kind == 'FLOAT_COLOR' else 'vector', np.asarray(data, np.float32).ravel())
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(m.n)
    ob = bpy.data.objects.new(m.name, me); scene.collection.objects.link(ob)
    return ob


# ---------------------------------------------------------------- trees, shrubs, car, lamp
def blob(name, balls, tris, seed, rough=0.1):
    """Merge balls into one leafy crown: voxel remesh, ripple, then reduce to a phone-friendly triangle count."""
    bm = bmesh.new()
    for x, y, z, r, sq in balls:
        geo = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
        for v in geo['verts']: v.co = Vector((v.co.x + x, v.co.y + y, v.co.z * sq + z))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    md = ob.modifiers.new('r', 'REMESH'); md.mode = 'VOXEL'; md.voxel_size = 0.022
    bpy.ops.object.modifier_apply(modifier='r')
    off = Vector((seed * 3.1, seed, 0))
    for v in ob.data.vertices:
        k = noise.noise(v.co * 7 + off) * rough + noise.noise(v.co * 17 + off) * rough * 0.5
        v.co += v.normal * k
    md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, tris / sum(len(p.vertices) - 2 for p in ob.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
    ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons)); ob.data.update()
    v = [list(q.co) for q in ob.data.vertices]; n = [list(q.normal) for q in ob.data.vertices]; f = [list(p.vertices) for p in ob.data.polygons]
    bpy.data.objects.remove(ob)
    return v, n, f


def limb(m, a, b, r0, r1, seg=6):
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, [0.3, 1, 0.1]); u /= np.linalg.norm(u); w = np.cross(d, u); V, N, F = [], [], []
    for i in range(seg):
        t = 2 * math.pi * i / seg; c = u * math.cos(t) + w * math.sin(t); V += [a + c * r0, b + c * r1]; N += [c, c]
    for i in range(seg): j = (i + 1) % seg; F.append([2 * i, 2 * j, 2 * j + 1, 2 * i + 1])
    m.add(V, N, [Model._wind(V, q, N[q[0]] + N[q[1]]) for q in F], 'wood', '#7a6350', 0.0, 'sprout', pivot=(0, 0, 0))


def tree(name, crown, limbs, tris, seed, rough=0.1):
    m = Model(name); v, n, f = blob(name + '_b', crown, tris, seed, rough)
    for l in limbs: limb(m, *l)
    m.add(v, n, f, 'leaf', '#ffffff', 0.0, 'sprout', slot=1, pivot=(0, 0, 0))
    return m


def palm():
    m = Model('palm'); rnd = random.Random(4); p = (0, 0, 0); r = 0.028
    for i in range(5): q = (0.012 * (i + 1) ** 1.35, 0, 0.13 * (i + 1)); limb(m, p, q, r, r * 0.9, 7); p, r = q, r * 0.9
    top = np.array(p)
    for i in range(13):
        a = 2 * math.pi * i / 13 + rnd.uniform(-0.15, 0.15); lift = rnd.uniform(0.25, 1.15); L = rnd.uniform(0.34, 0.42); d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-d[1], d[0], 0]); spine, V, N, F = [], [], [], []
        for k in range(7):
            t = k / 6; spine.append(top + d * L * (t * (1 - 0.15 * t)) + np.array([0, 0, L * (lift * t - (0.75 + lift * 0.62) * t * t)]))
        for k, c in enumerate(spine):
            t = k / 6; w = 0.062 * math.sin(math.pi * min(1, t * 0.9 + 0.12)) ** 0.7; dz = np.array([0, 0, -0.55 * w])
            V += [c - s * w + dz, c, c + s * w + dz]; N += [np.array([0, 0, 1.0]) * 0.8 - s * 0.6, np.array([0, 0, 1.0]), np.array([0, 0, 1.0]) * 0.8 + s * 0.6]
        for k in range(6):
            for h in (0, 1): F.append([3 * k + h, 3 * k + h + 1, 3 * k + h + 4, 3 * k + h + 3])
        F = [Model._wind(V, q, np.array([0, 0, 1.0])) for q in F]; n0 = len(V)
        m.add(V + [v - np.array([0, 0, 0.0015]) for v in V], N + [-x * 0.6 + np.array([0, 0, 0.3]) for x in N], F + [[j + n0 for j in q[::-1]] for q in F], 'leaf', '#ffffff', 0.0, 'sprout', slot=1, pivot=(0, 0, 0))
    return m


def car():
    """A compact hatchback, nose towards the road (-y). Loft of cross-sections along its length."""
    m = Model('car')
    prof = [(-1.93, .36, .70, .70, .74), (-1.80, .26, .80, .80, .80), (-1.05, .22, .93, .93, .85), (-.62, .22, 1.0, 1.02, .86), (.12, .22, 1.02, 1.44, .86), (.95, .22, 1.03, 1.47, .86), (1.55, .22, 1.04, 1.36, .85), (1.88, .26, .98, 1.02, .82), (1.95, .42, .80, .82, .78)]
    rings = [[(-w, z0), (-w - .015, (z0 + zb) / 2), (-w + .02, zb), (-w + (.18 if zt - zb > .1 else .1), zt), (w - (.18 if zt - zb > .1 else .1), zt), (w - .02, zb), (w + .015, (z0 + zb) / 2), (w, z0)] for _, z0, zb, zt, w in prof]
    bm = bmesh.new(); vs = [[bm.verts.new((x, p[0], z)) for x, z in ring] for p, ring in zip(prof, rings)]
    for a, b in zip(vs, vs[1:]):
        for i in range(7): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bm.faces.new(vs[0]); bm.faces.new(vs[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    dark, V = [], bm.verts
    cab = lambda f: all(0.99 < v.co.z < 1.5 for v in f.verts) and f.calc_center_median().z > 1.12 and f.normal.z < 0.9 and f.calc_area() > .05
    for want_glass in (True, False):
        fs = [f for f in bm.faces if cab(f) == want_glass]; idx = {}; vv, nn, ff = [], [], []
        for f in fs:
            r = []
            for v in f.verts:
                key = (v.index if False else tuple(round(c, 4) for c in v.co), tuple(round(c, 1) for c in f.normal) if want_glass else 0)
                if key not in idx: idx[key] = len(vv); vv.append(list(v.co)); nn.append(list(f.normal if want_glass else v.normal))
                r.append(idx[key])
            ff.append(r)
        m.add(vv, nn, ff, 'paint', '#11161a' if want_glass else '#ffffff', 2.35, 'drive', slot=0 if want_glass else 1, dur=0.9, pivot=(0, 0, 0))
    bm.free()
    for x in (-.78, .78):
        for y in (-1.22, 1.22):
            for r, w, col in ((.31, .11, '#15171a'), (.19, .12, '#b9bdc1')):
                k = 14; t = [2 * math.pi * i / k for i in range(k)]; sx = 1 if x > 0 else -1; ring = [[x + sx * w, y + r * math.cos(a), .31 + r * math.sin(a)] for a in t]; inn = [[x - sx * w, p[1], p[2]] for p in ring]
                m.add(ring, [[sx, 0, 0]] * k, [Model._wind(ring, list(range(k)), [sx, 0, 0])], 'metal', col, 2.35, 'drive', dur=.9, pivot=(0, 0, 0))
                if col == '#15171a': VV = ring + inn; NN = [[0, math.cos(a), math.sin(a)] for a in t] * 2; m.add(VV, NN, [Model._wind(VV, [i, (i + 1) % k, (i + 1) % k + k, i + k], NN[i]) for i in range(k)], 'metal', col, 2.35, 'drive', dur=.9, pivot=(0, 0, 0))
    for x0, x1 in ((-.68, -.36), (.36, .68)):
        m.box(x0, x1, -1.95, -1.86, .62, .74, 'lamp', '#fff1d0', 2.35, 'drive', .015, skip='k', dur=.9, pivot=(0, 0, 0)); m.box(x0, x1, 1.88, 1.97, .72, .86, 'paint', '#a3160f', 2.35, 'drive', .015, skip='f', dur=.9, pivot=(0, 0, 0))
    return m


def lamp():
    m = Model('lamp'); m.tube(0, 0, 0, 0.25, .11, 'metal', 'dark', 0, 'grow', 10); m.tube(0, 0, .25, 6.2, .055, 'metal', 'dark', 0, 'grow', 8, r2=.04)
    m.box(-.03, .03, -1.5, .06, 6.12, 6.18, 'metal', 'dark', 0, 'grow', .01, ''); m.box(-.11, .11, -1.75, -1.05, 6.06, 6.13, 'metal', 'dark', 0, 'grow', .015, 'b'); m.box(-.08, .08, -1.7, -1.1, 6.045, 6.06, 'lamp', 'lamp', 0, 'grow', 0, '')
    return m


def bench():
    m = Model('bench')
    for i in range(4): m.box(-.8, .8, -.2 + i * .13, -.1 + i * .13, .42, .46, 'wood', 'wood', 0, 'grow', .008, '')
    for i in range(3): m.box(-.8, .8, .32 + i * .02, .35 + i * .02, .55 + i * .13, .65 + i * .13, 'wood', 'wood', 0, 'grow', .008, '')
    for x in (-.62, .56): m.box(x, x + .06, -.2, .32, 0, .42, 'metal', 'dark', 0, 'grow', .008); m.box(x, x + .06, .32, .38, 0, .95, 'metal', 'dark', 0, 'grow', .008)
    return m


rnd = random.Random(11)
def cluster(n, rx, z0, z1, r0, r1, sq=.85):
    return [(rx * math.cos(a) * k, rx * math.sin(a) * k, z0 + (z1 - z0) * rnd.random(), rnd.uniform(r0, r1), sq) for i in range(n) for a, k in [(i * 2.4, math.sqrt((i + .5) / n))]]


props = [
    tree('neem', [(0, 0, .72, .2, .85)] + cluster(9, .24, .5, .74, .13, .18), [((0, 0, 0), (.01, 0, .34), .035, .024), ((.01, 0, .3), (.16, .05, .52), .02, .01), ((.01, 0, .3), (-.15, .06, .54), .02, .01), ((.01, 0, .3), (.02, -.15, .55), .02, .01)], 300, 1),
    tree('ashoka', [(0, 0, .2 + i * .095, .1 * (1 - (i / 8.6) ** 1.6) + .018, 1.25) for i in range(9)], [((0, 0, 0), (0, 0, .2), .018, .015)], 190, 2, .07),
    tree('gulmohar', [(0, 0, .74, .17, .6)] + cluster(10, .37, .6, .74, .12, .17, .62), [((0, 0, 0), (0, 0, .3), .036, .026), ((0, 0, .28), (.24, .04, .6), .02, .01), ((0, 0, .28), (-.2, .14, .6), .02, .01), ((0, 0, .28), (-.03, -.24, .6), .02, .01)], 300, 3),
    tree('shrub', [(0, 0, .42, .36, .95), (.22, .1, .34, .24, .9), (-.2, .12, .32, .25, .9), (.02, -.22, .33, .24, .9)], [], 90, 4, .12), palm(), car(), lamp(), bench()]
props = [to_object(m) for m in props]
homes = []
for name, build in DESIGNS.items():
    for lod in (0, 1):
        m = Model(f'{name}{lod}', lod); build(m); homes.append((name, lod, to_object(m)))
        if m.clear and m.clear.v: props.append(to_object(m.clear))
clear = [o for o in props if o.name.endswith('_clear')]

# ---------------------------------------------------------------- one light map for everything
R = args.res; atlas = bpy.data.images.new('light', R, R, alpha=False, float_buffer=False); atlas.colorspace_settings.name = 'Non-Color'; atlas.generated_color = (1, 1, 1, 1)
mat = bpy.data.materials.new('clay'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
out, dif, tex = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeBsdfDiffuse'), nt.nodes.new('ShaderNodeTexImage'); dif.inputs[0].default_value = (.7, .7, .7, 1); nt.links.new(dif.outputs[0], out.inputs[0]); tex.image = atlas; nt.nodes.active = tex
world = bpy.data.worlds.new('sky'); scene.world = world; world.use_nodes = True; bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1
scene.render.engine = 'CYCLES'; cy = scene.cycles; cy.samples = args.samples; cy.use_denoising = False; cy.max_bounces = cy.diffuse_bounces = 3
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
    try: prefs.compute_device_type = kind
    except TypeError: continue
    prefs.get_devices(); devs = [d for d in prefs.devices if d.type == kind]
    if devs:
        for d in prefs.devices: d.use = d.type == kind
        cy.device = 'GPU'; break
print('bake device', cy.device)

U = R // 8                                   # the atlas is an 8 x 8 grid; villa 0 gets 4x4, other homes 0 get 2x2
cells = {'villa0': (0, 0, 4), 'wide0': (4, 0, 3)}
for i, n in enumerate(('portal', 'tower', 'terrace', 'tiled')): cells[n + '0'] = (2 * i, 4, 2)
cells['jaali0'] = (0, 6, 2)
free = [(2, 6), (3, 6), (4, 6), (5, 6), (6, 6), (7, 6), (2, 7), (3, 7), (4, 7), (5, 7), (6, 7), (7, 3), (7, 0), (7, 1), (7, 2)]
for n in DESIGNS: cells[n + '1'] = (*free.pop(0), 1)
for n in DESIGNS: cells[n + '_ground'] = (*free.pop(0), 1)
kit = {'homes': {}, 'light': [R, R]}


def select(ob):
    bpy.context.view_layer.update()
    for o in bpy.data.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob


def fit_uv(ob, cell, pad):
    x, y, s = cell; uv = ob.data.uv_layers.active.data; a = np.empty(len(uv) * 2, np.float32); uv.foreach_get('uv', a); a = a.reshape(-1, 2); a -= a.min(0); a /= a.max()
    a = (np.array([x, y]) * U + pad + a * (s * U - 2 * pad)) / R; uv.foreach_set('uv', a.ravel())


for o in props + [h[2] for h in homes]: o.data.materials.append(mat); o.hide_render = True
ground = bpy.data.objects.new('ground', bpy.data.meshes.new('ground')); ground.data.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)]); scene.collection.objects.link(ground)
gm = mat.copy(); gm.node_tree.nodes.remove(next(n for n in gm.node_tree.nodes if n.type == 'TEX_IMAGE')); ground.data.materials.append(gm)
bake = dict(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=False, margin=max(2, R // 512), margin_type='EXTEND')
for name, lod, ob in homes:
    ob.hide_render = False; select(ob); ob.data.uv_layers.new(name='light')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.002 if lod == 0 else 0.004, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT'); fit_uv(ob, cells[ob.name], 3); bpy.ops.object.bake(**bake)
    co = np.array([v.co for v in ob.data.vertices]); lo, hi = co.min(0), co.max(0)
    if lod == 1:                              # the soft shadow the home leaves on its own ground
        b = [lo[0] - 1.6, lo[1] - 1.6, hi[0] + 1.6, hi[1] + 1.6]; g = bpy.data.objects.new('g', bpy.data.meshes.new('g')); scene.collection.objects.link(g)
        g.data.from_pydata([(b[0], b[1], .01), (b[2], b[1], .01), (b[2], b[3], .01), (b[0], b[3], .01)], [], [(0, 1, 2, 3)]); g.data.materials.append(mat); uv = g.data.uv_layers.new(name='light').data
        x, y, s = cells[name + '_ground']; p = 2; r = [(x * U + p) / R, (y * U + p) / R, ((x + s) * U - p) / R, ((y + s) * U - p) / R]
        for i, c in enumerate(((r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3]))): uv[i].uv = c
        ground.hide_render = True; select(g); bpy.ops.object.bake(**bake); ground.hide_render = False; bpy.data.objects.remove(g)
        kit['homes'][name] = dict(ground=[round(float(v), 3) for v in b], groundUv=[round(v, 5) for v in r])
    else: top = hi
    if lod == 1: kit['homes'][name].update(height=round(float(top[2]), 2))
    ob.hide_render = True
for ob in [o for o in props if o not in clear]:  # trees and cars keep their light in the vertex colours
    ob.hide_render = False; select(ob); ca = ob.data.color_attributes.new('bake', 'FLOAT_COLOR', 'POINT'); ob.data.color_attributes.active_color = ca
    ground.location.z = -.002; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); n = len(ob.data.vertices)
    ao = np.empty(n * 4, np.float32); ob.data.color_attributes['bake'].data.foreach_get('color', ao); ao = np.clip(ao.reshape(-1, 4)[:, :3].mean(1), .12, 1)
    a = ob.data.attributes['_TINT']; t = np.empty(n * 4, np.float32); a.data.foreach_get('color', t); t = t.reshape(-1, 4); t[:, :3] *= (ao ** .8)[:, None]; a.data.foreach_set('color', t.ravel())
    ob.data.color_attributes.remove(ob.data.color_attributes['bake']); ob.hide_render = True
bpy.data.objects.remove(ground)
atlas.filepath_raw = os.path.join(ROOT, 'source-assets', 'kit-light.png'); atlas.file_format = 'PNG'; atlas.save()

# ---------------------------------------------------------------- export
for o in props + [h[2] for h in homes]: o.hide_render = False; o.data.materials.clear(); o.select_set(True)
if args.blend: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.blend), copy=True)
os.makedirs(os.path.join(ROOT, 'public', 'models'), exist_ok=True)
opts = dict(filepath=os.path.join(ROOT, 'source-assets', 'kit.glb'), export_format='GLB', use_selection=True, export_attributes=True, export_materials='NONE', export_animations=False, export_yup=True, export_normals=True, export_texcoords=True)
known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
if 'export_meshopt_compression_enable' in known: opts['export_meshopt_compression_enable'] = True
print('meshopt options', [k for k in known if 'meshopt' in k or 'quant' in k])
bpy.ops.export_scene.gltf(**{k: v for k, v in opts.items() if k in known or k == 'filepath'})
kit['tris'] = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in props + [h[2] for h in homes]}
json.dump(kit, open(os.path.join(ROOT, 'src', 'generated', 'kit.json'), 'w'), separators=(',', ':'))
print('KIT', json.dumps(kit['tris']), os.path.getsize(opts['filepath']))
