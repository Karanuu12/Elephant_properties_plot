"""Extract Elephant Properties plot inventory from the two sanctioned-layout DWGs.

Input : JSON dumps produced by scripts/dwg-to-json.mjs from
        source-assets/DDMCS-26-51214_Validation_R0 (1).dwg  (Gat 102/1/C, 43 plots)
        source-assets/DDMCS-26-51211_Validation_R0 (1).dwg  (Gat 102/1/D, 78 plots)
Output: src/data/plots.json (main-branch inventory format; areas/dimensions parsed
        from the DWG block names and validated against the drawn polygon area)
        + <out-dir>/elephant-geo.json with world-space polygons for future tracing.

Site numbering: Gat C keeps 1-43; Gat D is renumbered 44-121 so plot URLs stay unique.
Run:  python scripts/extract-elephant-dwg.py <dumpC.json> <dumpD.json>
"""
import json, math, re, sys
from shapely.geometry import Polygon, Point

FT = 3.28084

def compose(parent, ins):
    """parent: (a,b,c,d,e,f) affine x'=a*x+b*y+c, y'=d*x+e*y+f. ins: INSERT entity."""
    ip = ins.get('insertionPoint') or {'x': 0, 'y': 0}
    sx = ins.get('xScale') or 1.0
    sy = ins.get('yScale') or sx
    r = ins.get('rotation') or 0.0
    cos, sin = math.cos(r), math.sin(r)
    m = (sx * cos, -sy * sin, ip['x'], sx * sin, sy * cos, ip['y'])
    a, b, c, d, e, f = parent
    A, B, C, D, E, F = m
    return (a * A + b * D, a * B + b * E, a * C + b * F + c,
            d * A + e * D, d * B + e * E, d * C + e * F + f)

def apply(m, x, y):
    a, b, c, d, e, f = m
    return (a * x + b * y + c, d * x + e * y + f)

def expand(entities, blocks, mat, block_name, depth, out):
    if depth > 8:
        return
    for e in entities:
        t = e.get('type')
        if t == 'INSERT':
            blk = blocks.get(e.get('name'))
            if blk:
                expand(blk.get('entities') or [], blocks, compose(mat, e), e.get('name'), depth + 1, out)
        elif t == 'LWPOLYLINE':
            verts = e.get('vertices') or []
            if len(verts) > 2:
                out.append((block_name, e.get('layer'), [apply(mat, v['x'], v['y']) for v in verts]))

def parse_block(name):
    """Return dict for Area_* layout blocks, else None."""
    if name.startswith('Area_subplotBoundary#'):
        parts = name.split('#')
        m = re.search(r'\$(\d+)\$1$', name)
        if not m or len(parts) < 11:
            return None
        return dict(kind='plot', type=parts[1], depth=float(parts[8]), width=float(parts[9]),
                    area=float(parts[10]), src=int(m.group(1)))
    if name.startswith('Area_InternalRoad$') or name.startswith('Area_DpRoad$'):
        tok = name.split('#')[0].split('$')
        return dict(kind='road', width=float(tok[3]), length=float(tok[7]), area=float(tok[10]))
    if name.startswith('Area_openspace#'):
        area = float(name.split('#')[1].split('$')[0])
        tok = name.split('#')[1].split('$')
        return dict(kind='open', area=area, dims=(float(tok[1]), float(tok[2])))
    if name.startswith('Area_TRANSFOREMER#'):
        return dict(kind='mseb', area=float(name.split('#')[1].split('$')[0]))
    return None

def load_layout(path, phase, offset):
    db = json.load(open(path, encoding='utf-8'))
    blocks = {b['name']: b for b in db['tables']['BLOCK_RECORD']['entries']}
    found = []
    expand(db['entities'], blocks, (1, 0, 0, 0, 1, 0), '', 0, found)
    plots, roads, opens, msebs = {}, [], [], []
    for bname, layer, poly in found:
        meta = parse_block(bname or '')
        if not meta:
            continue
        P = Polygon(poly)
        if not P.is_valid:
            P = P.buffer(0)
        if meta['kind'] == 'plot':
            prev = plots.get(meta['src'])
            if prev is None or P.area > prev[0].area:
                plots[meta['src']] = (P, meta)
        elif meta['kind'] == 'road':
            roads.append((P, meta['width']))
        elif meta['kind'] == 'open':
            opens.append((P, meta))
        elif meta['kind'] == 'mseb':
            msebs.append((P, meta))
    print(f"{phase}: plots={len(plots)} roads={len(roads)} openspace={len(opens)} mseb={len(msebs)}")
    # print-sheet insert scale: drawn area = stated area / k^2, k uniform per layout
    ratios = sorted(m['area'] / P.area for P, m in plots.values() if P.area > 0)
    k = math.sqrt(ratios[len(ratios) // 2]) if ratios else 1.0
    print(f"  drawn->real scale factor k={k:.4f} (area ratio median {k*k:.3f})")
    allpts = [pt for P, _m in plots.values() for pt in P.exterior.coords]
    cx = (min(p[0] for p in allpts) + max(p[0] for p in allpts)) / 2
    cy = (min(p[1] for p in allpts) + max(p[1] for p in allpts)) / 2
    def scaled(P):
        return [[round(cx + (x - cx) * k, 2), round(cy + (y - cy) * k, 2)] for x, y in P.exterior.coords]
    geo_extra = dict(k=k, roads=[dict(width=w, poly=scaled(rp)) for rp, w in roads],
                     opens=[dict(area=m['area'], poly=scaled(op)) for op, m in opens],
                     msebs=[dict(area=m['area'], poly=scaled(op)) for op, m in msebs])
    # facing from road adjacency (DWG +y = north; layouts are near-axis-aligned)
    road_polys = roads
    out_plots = []
    for src in sorted(plots):
        P, meta = plots[src]
        drawn = P.area
        pts = list(P.exterior.coords)[:-1]
        sides = {}
        park = False
        for i in range(len(pts)):
            x1, y1 = pts[i]; x2, y2 = pts[(i + 1) % len(pts)]
            ex, ey = x2 - x1, y2 - y1
            L = math.hypot(ex, ey)
            if L < 1.0:
                continue
            ux, uy = ey / L, -ex / L  # right-hand normal candidates; test both
            for sgn in (1, -1):
                px, py = (x1 + x2) / 2 + sgn * ux * 0.7, (y1 + y2) / 2 + sgn * uy * 0.7
                pt = Point(px, py)
                road_hit = next((w for rp, w in road_polys if rp.contains(pt)), None)
                if road_hit:
                    nx, ny = sgn * ux, sgn * uy
                    d = ('S' if nx > 0 else 'N') if abs(nx) > abs(ny) else ('E' if ny > 0 else 'W')  # plan is drawn with north to the left
                    key = d
                    if key not in sides or L > sides[key][1]:
                        sides[key] = (road_hit, L)
                    break
                if any(op.contains(pt) for op, _ in opens):
                    park = True
                    break
        dirs = sorted(sides, key=lambda d: -sides[d][1])
        front_dims = f"{meta['width']:g} x {meta['depth']:g} m"
        out_plots.append(dict(
            site=src + offset, src=src, phase=phase, poly=[[round(x, 2), round(y, 2)] for x, y in pts],
            drawn=round(drawn, 2), areaSqM=meta['area'], dims=front_dims, type=meta['type'],
            facing=dirs[0] if dirs else None, also=dirs[1:], roadM=sides[dirs[0]][0] if dirs else None,
            roadDirs=dirs, corner=len(dirs) >= 2, park=park))
    return out_plots, geo_extra

def main():
    dump_c, dump_d, out_geo = sys.argv[1], sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else 'generated-assets/elephant-geo.json')
    pc, gc = load_layout(dump_c, 'Gat 102/1/C', 0)
    pd, gd = load_layout(dump_d, 'Gat 102/1/D', 43)
    allp = pc + pd
    bad = [(p['phase'], p['src'], p['areaSqM'], p['drawn']) for p in allp if abs(p['areaSqM'] - p['drawn']) > 1.0]
    print('note: drawn areas at print scale; inventory uses DWG stated areas. raw mismatch count:', len(bad))
    noface = [(p['phase'], p['src']) for p in allp if not p['facing']]
    print('plots with no road-facing found:', noface)
    inventory = []
    for p in allp:
        inventory.append(dict(
            id=f"plot-{p['site']:03d}", plotNumber=p['site'],
            areaSqFt=round(p['areaSqM'] * 10.7639), areaSqMSource=p['areaSqM'],
            dimensions=p['dims'], facing=p['facing'], primaryFacing=p['facing'],
            additionalFacings=p['also'],
            roadWidthFt=round(p['roadM'] * FT) if p['roadM'] else None,
            roadWidthMSource=p['roadM'], isCornerPlot=p['corner'], parkFacing=p['park'],
            phaseId='gat-102-1-c' if p['phase'].endswith('/C') else 'gat-102-1-d',
            phase= p['phase'], sourcePlotNumber=p['src'], plotType=p['type'],
            recommended=False, featured=False, featuredPriority=None, featuredReason=None,
            status='unknown', availabilityDemo=False, ownerSurname=None, nearbyAmenities=[], images=[],
            verificationStatus='dwg-block-name; facing/corner derived from road adjacency'))
    doc = dict(_generatedFrom='DDMCS-26-51214 (Gat 102/1/C, plots 1-43) + DDMCS-26-51211 (Gat 102/1/D, source 1-78 renumbered 44-121); regenerate with scripts/extract-elephant-dwg.py',
               isDemoData=True, recommendedPlotNumbers=[], plots=inventory)
    json.dump(doc, open('src/data/plots.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    geo = dict(plots=[dict(site=p['site'], phase=p['phase'], src=p['src'], poly=p['poly']) for p in allp],
               roads=[dict(phase='Gat 102/1/C', **r) for r in gc['roads']] + [dict(phase='Gat 102/1/D', **r) for r in gd['roads']],
               openSpaces=[dict(phase='Gat 102/1/C', **o) for o in gc['opens']] + [dict(phase='Gat 102/1/D', **o) for o in gd['opens']],
               mseb=[dict(phase='Gat 102/1/C', **o) for o in gc['msebs']] + [dict(phase='Gat 102/1/D', **o) for o in gd['msebs']],
               scaleFactor=dict(C=gc['k'], D=gd['k']))
    import os
    os.makedirs(os.path.dirname(out_geo) or '.', exist_ok=True)
    json.dump(geo, open(out_geo, 'w', encoding='utf-8'))
    print(f"wrote src/data/plots.json ({len(inventory)} plots) and {out_geo}")
    print('corner(D dirs>=2):', [(p['phase'], p['src'], p['roadDirs']) for p in allp if p['corner']][:30])
    print('parkFacing:', [(p['phase'], p['src']) for p in allp if p['park']])

if __name__ == '__main__':
    main()
