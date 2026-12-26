"""Small modelling library for the home kit. Every part carries the data the website's shader needs:
   _TINT  rgb + slot (0 = own colour, 1 = the home's wall colour, 2 = its accent colour)
   _PART  surface kind, start second, seconds taken, how it arrives
   _PIVOT point it grows from (glTF axes)
Home axes: x = left-right seen from the road, y = depth away from the road (front wall at 0), z = up. Metres."""
import math
import numpy as np

KIND = dict(plaster=0, glass=1, wood=2, stone=3, tile=4, paving=5, rail=6, bars=7, jaali=8, solar=9, grass=10, door=11, lamp=12, paint=13, leaf=14, brick=16, water=17, metal=18)
MODE = dict(grow=0, drop=1, pop=2, spread=3, drive=4, sprout=5)
C = dict(white='#f4f0e8', stone='#9c958a', dark='#30343a', concrete='#c2bdb3', wood='#8f5f3a', brick='#a4573d', clay='#b4583a', glass='#20303a', steel='#8c9196', tank='#26292d', solar='#0d1a33',
         tan='#cbb898', lamp='#ffcf8a', pool='#4fb3bd', deck='#a98a68', leaf='#5f8f3f')
# when each trade arrives on site (seconds)
AT = dict(plinth=0.0, wall1=0.22, slab1=0.72, wall2=0.9, slab2=1.4, roof=1.55, window=1.75, clad=1.6, rail=2.0, fix=2.15)


def lin(hexcol):
    v = [int(hexcol[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v]


class Model:
    def __init__(self, name, lod=0):
        self.name, self.lod = name, lod
        self.clear = None if lod else Model(name + '_clear', 1)   # see-through parts are drawn separately
        self.v, self.n, self.f, self.tint, self.part, self.pivot = [], [], [], [], [], []

    # ---- raw faces -------------------------------------------------------------------------------------------------
    def add(self, verts, normals, faces, kind, color, at, mode='grow', slot=0, dur=0.45, pivot=None, xf=None):
        verts, normals = np.asarray(verts, float), np.asarray(normals, float)
        lo, hi = verts.min(0), verts.max(0)
        if pivot is None:
            pivot = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] if mode in ('grow', 'sprout', 'drop', 'drive') else (lo[2] + hi[2]) / 2]
        if xf is not None:
            R, o = xf; verts = (verts - o) @ R.T + o; normals = normals @ R.T
        k = len(self.v)
        t = ([1, 1, 1] if slot and kind != 'leaf' else lin(C.get(color, color))) + [slot]; p = [KIND[kind], AT.get(at, at) if isinstance(at, str) else at, dur, MODE[mode]]
        for a, b in zip(verts, normals):
            self.v.append(a.tolist()); self.n.append(b.tolist()); self.tint.append(t); self.part.append(p)
            self.pivot.append([pivot[0], pivot[2], -pivot[1]])
        self.f += [[i + k for i in f] for f in faces]

    # ---- boxes: a soft chamfer that catches the light, at no extra vertices --------------------------------------------
    def box(self, x0, x1, y0, y1, z0, z1, kind='plaster', color='white', at='wall1', mode='grow', bev=0.02, skip='b', **kw):
        lo, hi = np.array([min(x0, x1), min(y0, y1), min(z0, z1)], float), np.array([max(x0, x1), max(y0, y1), max(z0, z1)], float)
        b = 0 if self.lod else min(bev, *(0.3 * (hi - lo)))
        sides = dict(l=(0, -1), r=(0, 1), f=(1, -1), k=(1, 1), b=(2, -1), t=(2, 1))
        V, N, F, idx = [], [], [], {}
        for name, (ax, s) in sides.items():
            u, w = (ax + 1) % 3, (ax + 2) % 3
            quad = []
            for su, sw in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                p = np.zeros(3); p[ax] = hi[ax] if s > 0 else lo[ax]
                p[u] = hi[u] - b if su > 0 else lo[u] + b; p[w] = hi[w] - b if sw > 0 else lo[w] + b
                n = np.zeros(3); n[ax] = s
                c = [0, 0, 0]; c[ax], c[u], c[w] = s, su, sw
                idx[(ax, tuple(c))] = len(V); quad.append(len(V)); V.append(p); N.append(n)
            if name not in skip: F.append(quad if s > 0 else quad[::-1])
        if b > 0:
            gone = {sides[c] for c in skip}
            for ax in range(3):
                u, w = (ax + 1) % 3, (ax + 2) % 3
                for su in (-1, 1):
                    for sw in (-1, 1):
                        if (u, su) in gone or (w, sw) in gone: continue
                        def corner(s, own):
                            c = [0, 0, 0]; c[ax], c[u], c[w] = s, su, sw
                            return idx[(own, tuple(c))]
                        q = [corner(-1, u), corner(1, u), corner(1, w), corner(-1, w)]
                        F.append(self._wind(V, q, [0 if i == ax else (su if i == u else sw) for i in range(3)]))
            for c in [(a, b2, d) for a in (-1, 1) for b2 in (-1, 1) for d in (-1, 1)]:
                if any((i, c[i]) in gone for i in range(3)): continue
                F.append(self._wind(V, [idx[(i, c)] for i in range(3)], c))
        used = sorted({i for f in F for i in f}); re = {o: i for i, o in enumerate(used)}
        self.add([V[i] for i in used], [N[i] for i in used], [[re[i] for i in f] for f in F], kind, color, at, mode, **kw)

    @staticmethod
    def _wind(V, q, out):
        a, b, c = np.array(V[q[0]]), np.array(V[q[1]]), np.array(V[q[2]])
        return q if np.dot(np.cross(b - a, c - a), out) > 0 else q[::-1]

    def quad(self, pts, kind, color, at, mode='pop', **kw):
        p = np.asarray(pts, float); n = np.cross(p[1] - p[0], p[2] - p[0]); n = n / np.linalg.norm(n)
        self.add(p, [n] * len(p), [list(range(len(p)))], kind, color, at, mode, **kw)

    # ---- walls with real, recessed openings ------------------------------------------------------------------------------
    # openings: {'f': [(u0, u1, v0, v1, style)]}; u runs left to right as seen from outside, v up from the floor
    def walls(self, x0, x1, y0, y1, z0, z1, openings=None, kind='plaster', color='white', slot=1, at='wall1', skip='', top=False, dur=0.6, frame='dark'):
        openings = openings or {}
        faces = dict(f=((x0, y0), (1, 0), (0, -1), x1 - x0), r=((x1, y0), (0, 1), (1, 0), y1 - y0), k=((x1, y1), (-1, 0), (0, 1), x1 - x0), l=((x0, y1), (0, -1), (-1, 0), y1 - y0))
        mid = [(x0 + x1) / 2, (y0 + y1) / 2, z0]
        for s, (o, d, n, L) in faces.items():
            if s in skip: continue
            ops = openings.get(s, []); H = z1 - z0; deep = 0.0 if self.lod else 0.16
            pt = lambda u, v, w=0.0: [o[0] + d[0] * u - n[0] * w, o[1] + d[1] * u - n[1] * w, z0 + v]
            us, vs = sorted({0, L, *(q for p in ops for q in p[:2])}), sorted({0, H, *(q for p in ops for q in p[2:4])})
            V, N, F = [], [], []
            def face(ps, nn):
                F.append([len(V) + i for i in range(4)]); V.extend(ps); N.extend([nn] * 4)
            # merge the cells of a row, so a plain wall stays one quad
            for a, b in zip(vs, vs[1:]):
                run = None
                for i, (c, e) in enumerate(zip(us, us[1:])):
                    hole = any(p[0] <= (c + e) / 2 <= p[1] and p[2] <= (a + b) / 2 <= p[3] for p in ops)
                    if not hole and run is None: run = c
                    if run is not None and (hole or i == len(us) - 2):
                        end = c if hole else e
                        face([pt(run, a), pt(end, a), pt(end, b), pt(run, b)], [n[0], n[1], 0]); run = None
            if deep:
                for p in ops:
                    u0, u1, v0, v1 = p[:4]
                    face([pt(u0, v0), pt(u0, v0, deep), pt(u0, v1, deep), pt(u0, v1)][::-1], [d[0], d[1], 0])
                    face([pt(u1, v0), pt(u1, v0, deep), pt(u1, v1, deep), pt(u1, v1)], [-d[0], -d[1], 0])
                    face([pt(u0, v1), pt(u0, v1, deep), pt(u1, v1, deep), pt(u1, v1)][::-1], [0, 0, -1])
                    if v0 > 0.03: face([pt(u0, v0), pt(u0, v0, deep), pt(u1, v0, deep), pt(u1, v0)], [0, 0, 1])
            F = [self._wind(V, f, N[f[0]]) for f in F]
            self.add(V, N, F, kind, color, at, 'grow', slot=slot, dur=dur, pivot=mid)
            for p in ops: self.opening(pt, n, p, deep, frame)
        if top: self.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], kind, color, at, 'grow', slot=slot, dur=dur, pivot=mid)

    def opening(self, pt, n, p, deep, frame):
        u0, u1, v0, v1 = p[:4]; style = p[4] if len(p) > 4 else 'window'; w = deep - 0.03 if deep else -0.02
        ring = [pt(u0, v0, w), pt(u1, v0, w), pt(u1, v1, w), pt(u0, v1, w)]
        if style == 'door':
            self.quad(ring, 'door', 'wood', 'window', slot=2)
            return
        self.quad(ring, 'glass', 'glass', 'window')
        if self.lod: return
        t, W, H = 0.05, u1 - u0, v1 - v0
        def bar(a, b, c, e):  # bar in opening coordinates, standing just proud of the glass
            q = [pt(a, c, w - 0.045), pt(b, e, w + 0.0)]; q2 = np.array(q)
            lo, hi = q2.min(0), q2.max(0)
            face_in = {(0, -1): 'k', (0, 1): 'f', (1, 0): 'l', (-1, 0): 'r'}[tuple(n)]
            self.box(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], 'metal', frame, 'window', 'pop', bev=0, skip=face_in, pivot=[*np.mean(ring, 0)[:2], (pt(0, v0)[2] + pt(0, v1)[2]) / 2])
        bar(u0, u1, v0, v0 + t); bar(u0, u1, v1 - t, v1); bar(u0, u0 + t, v0 + t, v1 - t); bar(u1 - t, u1, v0 + t, v1 - t)
        panes = max(1, round(W / 1.05))
        for i in range(1, panes): c = u0 + W * i / panes; bar(c - t / 2, c + t / 2, v0 + t, v1 - t)
        if H > 2.0 and style != 'tall': bar(u0 + t, u1 - t, v1 - 0.55, v1 - 0.55 + t)

    # ---- reusable building elements ---------------------------------------------------------------------------------------
    def slab(self, x0, x1, y0, y1, z, h=0.16, color='white', at='slab1', slot=0, bev=0.03, skip='', kind='plaster'):
        self.box(x0, x1, y0, y1, z, z + h, kind, color, at, 'spread', bev, skip, slot=slot)

    def chajja(self, side, u0, u1, z, ref, depth=0.45):
        """Sunshade over an opening. ref = the wall's x or y."""
        r = dict(f=(u0, u1, ref - depth, ref), k=(u0, u1, ref, ref + depth), l=(ref - depth, ref, u0, u1), r=(ref, ref + depth, u0, u1))[side]
        self.box(*r, z, z + 0.08, 'plaster', 'white', 'clad', 'pop', 0.02, skip=dict(f='k', k='f', l='r', r='l')[side])

    def parapet(self, x0, x1, y0, y1, z, h=0.85, t=0.13, at='roof', sides='flkr', slot=1):
        for s in sides:
            r = dict(f=(x0, x1, y0, y0 + t), k=(x0, x1, y1 - t, y1), l=(x0, x0 + t, y0 + t, y1 - t), r=(x1 - t, x1, y0 + t, y1 - t))[s]
            self.box(*r, z, z + h, 'plaster', 'white', at, 'grow', 0.0, slot=slot)
            if not self.lod: self.box(r[0] - 0.03, r[1] + 0.03, r[2] - 0.03, r[3] + 0.03, z + h, z + h + 0.06, 'plaster', 'white', at, 'grow', 0.015, skip='b')

    def rail(self, pts, z, style='rail', h=1.0):
        """Balcony rail along a polyline: frameless glass with a steel cap, or slim bars."""
        for a, b in zip(pts, pts[1:]):
            x0, x1, y0, y1 = min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1]); t = 0.02
            into = self if style == 'bars' else self.clear
            if into: into.box(x0 - t * (x1 == x0), x1 + t * (x1 == x0), y0 - t * (y1 == y0), y1 + t * (y1 == y0), z, z + h, style, 'glass' if style == 'rail' else 'dark', 'rail', 'grow', 0, skip='bt', slot=0)
            if not self.lod: self.box(x0 - 0.03, x1 + 0.03, y0 - 0.03, y1 + 0.03, z + h, z + h + 0.05, 'metal', 'steel' if style == 'rail' else 'dark', 'rail', 'grow', 0.012, skip='')

    def tube(self, x, y, z0, z1, r, kind='metal', color='steel', at='roof', mode='drop', seg=14, r2=None, cap=True):
        seg = 7 if self.lod else seg; r2 = r if r2 is None else r2
        V, N, F = [], [], []
        for i in range(seg + 1):
            a = 2 * math.pi * i / seg; c, s = math.cos(a), math.sin(a)
            V += [[x + r * c, y + r * s, z0], [x + r2 * c, y + r2 * s, z1]]; N += [[c, s, 0]] * 2
        F = [[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(seg)]
        if cap:
            k = len(V); V += [[x + r2 * math.cos(2 * math.pi * i / seg), y + r2 * math.sin(2 * math.pi * i / seg), z1] for i in range(seg)]; N += [[0, 0, 1]] * seg; F.append([k + i for i in range(seg)])
        self.add(V, N, F, kind, color, at, mode)

    def tank(self, x, y, z, color='tank'):
        self.tube(x, y, z, z + 0.95, 0.55, 'metal', color, 2.1)
        if not self.lod: self.tube(x, y, z + 0.95, z + 1.15, 0.55, 'metal', color, 2.1, r2=0.22)

    def headroom(self, x0, x1, y0, y1, z, h=2.25, tank=True, door='f'):
        self.walls(x0, x1, y0, y1, z, z + h, {door: [(0.3, 1.2, 0.0, 2.0, 'door')]}, at='roof', dur=0.4)
        self.slab(x0 - 0.15, x1 + 0.15, y0 - 0.25, y1 + 0.15, z + h, 0.12, at=1.85)
        if tank: self.tank((x0 + x1) / 2, (y0 + y1) / 2 + 0.2, z + h + 0.12)

    def solar(self, x, y, z, nx=2, ny=1):
        a = math.radians(16); R = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
        for j in range(ny):
            o = np.array([x, y + j * 1.95, z + 0.18])
            self.box(x, x + nx * 1.05, o[1], o[1] + 1.7, z + 0.18, z + 0.23, 'solar', 'solar', 2.2, 'drop', 0, skip='b', xf=(R, o))

    def pergola(self, x0, x1, y0, y1, z, h=2.35, color='wood', slats=9):
        for x in (x0, x1 - 0.12):
            for y in (y0, y1 - 0.12): self.box(x, x + 0.12, y, y + 0.12, z, z + h, 'wood', color, 1.7, 'grow', 0.012, slot=2)
            self.box(x - 0.01, x + 0.13, y0 - 0.3, y1 + 0.2, z + h, z + h + 0.18, 'wood', color, 1.85, 'spread', 0.012, '', slot=2)
        n = slats if not self.lod else max(3, slats // 2)
        for i in range(n):
            y = y0 - 0.15 + (y1 - y0 + 0.1) * i / (n - 1)
            self.box(x0 - 0.35, x1 + 0.35, y, y + (0.06 if not self.lod else 0.1), z + h + 0.18, z + h + 0.3, 'wood', color, 1.95 + 0.03 * i, 'drop', 0, '', slot=2)

    def planter(self, x0, x1, y0, y1, z, h=0.45):
        self.box(x0, x1, y0, y1, z, z + h, 'plaster', 'concrete', 'rail', 'grow', 0.015)
        self.box(x0 + 0.06, x1 - 0.06, y0 + 0.06, y1 - 0.06, z + h, z + h + (0.28 if not self.lod else 0.22), 'leaf', 'leaf', 2.4, 'sprout', 0.08)

    def gable(self, x0, x1, y0, y1, z, rise, over=0.45, axis='x', at='roof', color='clay'):
        """Clay-tiled roof, ridge along x or y, with thickness and wooden barge boards."""
        t = 0.1
        if axis == 'x': P = lambda a, b, c: [a, b, c]
        else: P = lambda a, b, c: [b, a, c]
        a0, a1, b0, b1 = (x0, x1, y0, y1) if axis == 'x' else (y0, y1, x0, x1)
        bm = (b0 + b1) / 2; run = (b1 - b0) / 2; k = rise / run; pv = [(x0 + x1) / 2, (y0 + y1) / 2, z]
        for s in (-1, 1):
            e = bm + s * (run + over); ze = z - over * k
            top = [P(a0 - over, e, ze + t), P(a1 + over, e, ze + t), P(a1 + over, bm, z + rise + t), P(a0 - over, bm, z + rise + t)]
            low = [[p[0], p[1], p[2] - t] for p in top]
            for pts, kind, col in ((top, 'tile', color), (low[::-1], 'wood', 'wood'), ([low[0], low[1], top[1], top[0]], 'wood', 'wood'), ([low[1], low[2], top[2], top[1]], 'wood', 'wood'), ([low[3], low[0], top[0], top[3]], 'wood', 'wood')):
                q = np.array(pts); n = np.cross(q[1] - q[0], q[2] - q[0])
                want = np.array([0, 0, 1.0]) if kind == 'tile' else (np.array([0, 0, -1.0]) if pts is not top and abs(n[2]) > 1e-3 and kind == 'wood' and np.allclose(q[:, 2] - np.array(low)[:, 2][::-1], 0) else q.mean(0) - np.array(P((a0 + a1) / 2, bm, z)))
                if np.dot(n, want) < 0: q = q[::-1]
                self.quad(q, kind, col, at, 'drop', pivot=pv, dur=0.55)
        for a, s in ((a0, -1), (a1, 1)):  # gable ends in wall colour
            q = np.array([P(a, b0, z), P(a, b1, z), P(a, bm, z + rise)]); n = np.cross(q[1] - q[0], q[2] - q[0])
            if np.dot(n, np.array(P(s, 0, 0))) < 0: q = q[::-1]
            self.quad(q, 'plaster', 'white', 'slab2', 'grow', slot=1, pivot=pv)
