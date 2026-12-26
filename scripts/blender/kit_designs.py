"""The home designs. Row homes are 6.4 m wide and 9.3 m deep to suit the layout's 8 x 13.5 m plots."""
F1, S1, F2, S2, RT = 0.45, 3.42, 3.6, 6.52, 6.7   # ground floor, slab, first floor, roof slab, terrace level
H1, H2 = S1 - F1, S2 - F2


def side_windows(y=((1.0, 2.2), (4.6, 6.0)), v0=0.9, v1=2.1, D=9.3, flip=False):
    """Openings measured along a side wall. The left wall runs back-to-front, so its distances are mirrored."""
    return [((D - b, D - a) if flip else (a, b)) + (v0, v1) for a, b in y]


def portal(m):
    """White picture frame around a timber-lined bay, with a balcony over the car porch."""
    m.box(-3.2, 0.2, 0.3, 9.3, 0, F1, 'stone', 'stone', 'plinth', 'grow', 0.02); m.box(0.2, 3.2, 3.0, 9.3, 0, F1, 'stone', 'stone', 'plinth', 'grow', 0.02, skip='bl')
    m.box(0.2, 3.2, 0.0, 3.0, 0, 0.14, 'paving', 'concrete', 'plinth', 'grow', 0.02); m.box(0.5, 1.9, 2.6, 3.0, 0.14, 0.3, 'stone', 'stone', 'plinth', skip='bk')
    m.walls(-3.2, 0.2, 0.3, 9.3, F1, S1, dict(f=[(0.55, 2.85, 0.35, 2.4)], l=side_windows(D=9.0, flip=True), k=[(1.0, 2.4, 0.9, 2.1)], r=[(0.6, 2.0, 0.9, 2.2)]))
    m.walls(0.2, 3.2, 3.0, 9.3, F1, S1, dict(f=[(0.35, 1.5, 0.0, 2.25, 'door'), (1.85, 2.65, 0.9, 2.25)], r=[(0.8, 2.0, 0.9, 2.1), (3.6, 4.8, 0.9, 2.1)], k=[(0.8, 2.0, 0.9, 2.1)]), skip='l')
    m.box(2.92, 3.2, 0.02, 0.3, 0.14, S1, 'wood', 'wood', 'wall1', 'grow', 0.015, skip='bt', slot=2)
    m.slab(-3.26, 3.26, -0.06, 9.36, S1, F2 - S1)
    m.walls(-3.2, 0.2, 0.55, 9.3, F2, S2, dict(f=[(1.35, 3.1, 0.12, 2.5)], l=side_windows(D=8.75, flip=True), k=[(1.0, 2.4, 0.9, 2.1)], r=[(0.35, 1.25, 0.05, 2.2)]), at='wall2')
    m.walls(0.2, 3.2, 2.1, 9.3, F2, S2, dict(f=[(0.45, 2.6, 0.04, 2.3)], r=[(1.4, 2.6, 0.9, 2.1), (4.4, 5.6, 0.9, 2.1)], k=[(0.8, 2.0, 0.9, 2.1)]), at='wall2', skip='l')
    m.box(-3.12, -1.95, 0.4, 0.56, F2, S2, 'wood', 'wood', 'clad', 'grow', 0.0, skip='bkt', slot=2)                      # timber lining
    for a in ((-3.42, -3.18, F2 - 0.3, 7.1), (0.18, 0.42, F2 - 0.3, 7.1)): m.box(a[0], a[1], -0.55, 0.6, a[2], a[3], 'plaster', 'white', 'wall2', 'grow', 0.025, skip='')
    m.box(-3.42, 0.42, -0.55, 0.6, 7.1, 7.34, 'plaster', 'white', 'roof', 'spread', 0.025, ''); m.box(-3.18, 0.18, -0.55, 0.6, F2 - 0.3, F2 - 0.06, 'plaster', 'white', 'wall2', 'spread', 0.0, '')
    m.rail([(0.42, 0.02), (3.16, 0.02), (3.16, 2.1)], F2)
    m.slab(0.2, 3.45, 0.9, 9.42, S2, RT - S2, at='slab2'); m.slab(-3.2, 0.2, 0.55, 9.42, S2, RT - S2, at='slab2', skip='r')
    m.parapet(-3.2, 3.2, 1.7, 9.3, RT)
    m.headroom(0.3, 2.9, 6.3, 9.1, RT); m.solar(-2.8, 5.4, RT, 2, 2)


def tower(m):
    """Stone stair tower with a tall slit of glass between two plain volumes."""
    m.box(-3.2, 0.7, 0.4, 9.3, 0, F1, 'stone', 'stone', 'plinth', 'grow', 0.02); m.box(0.7, 3.2, 3.2, 9.3, 0, F1, 'stone', 'stone', 'plinth', skip='bl')
    m.box(0.7, 3.2, 0.0, 3.2, 0, 0.14, 'paving', 'concrete', 'plinth')
    m.walls(-3.2, -0.9, 0.4, 9.3, F1, S1, dict(f=[(0.35, 1.95, 0.75, 2.3)], l=side_windows(D=8.9, flip=True), k=[(0.5, 1.7, 0.9, 2.1)]), skip='r')
    m.walls(0.7, 3.2, 3.2, 9.3, F1, S1, dict(f=[(0.2, 1.3, 0.0, 2.25, 'door'), (1.6, 2.2, 0.9, 2.25)], r=[(0.7, 1.9, 0.9, 2.1), (3.6, 4.8, 0.9, 2.1)], k=[(0.7, 1.9, 0.9, 2.1)]), skip='l')
    m.walls(-0.9, 0.7, -0.3, 9.2, F1 - 0.45, 8.35, dict(f=[(0.5, 1.1, 1.3, 7.4, 'tall')]), kind='stone', color='tan', slot=0, at='wall1', dur=1.15)
    m.slab(-0.98, 0.78, -0.38, 2.4, 8.35, 0.12, at='roof')
    m.slab(-3.26, -0.9, -0.12, 9.36, S1, F2 - S1, skip='r'); m.slab(0.7, 3.26, -0.12, 9.36, S1, F2 - S1, skip='l')
    m.box(2.95, 3.2, 0.0, 0.25, 0.14, S1, 'plaster', 'white', 'wall1', 'grow', 0.02, skip='bt')
    m.walls(-3.2, -0.9, 0.4, 9.3, F2, S2, dict(f=[(0.35, 1.95, 0.45, 2.3)], l=side_windows(D=8.9, flip=True), k=[(0.5, 1.7, 0.9, 2.1)]), at='wall2', skip='r')
    m.walls(0.7, 3.2, 1.7, 9.3, F2, S2, dict(f=[(0.3, 2.1, 0.04, 2.3)], r=[(1.5, 2.7, 0.9, 2.1), (4.6, 5.8, 0.9, 2.1)], k=[(0.7, 1.9, 0.9, 2.1)]), at='wall2', skip='l')
    for z in (F1 + 2.42, F2 + 2.42): m.box(-3.3, -0.9, -0.25, 0.4, z, z + 0.09, 'plaster', 'white', 'clad', 'pop', 0.02, skip='k')
    for i in range(5 if not m.lod else 0): m.box(-3.24, -3.0, 0.1, 0.4, F2 + 0.3 + i * 0.42, F2 + 0.42 + i * 0.42, 'wood', 'wood', 1.9 + i * 0.04, 'pop', 0.01, skip='k', slot=2)
    m.rail([(0.72, 0.0), (3.14, 0.0), (3.14, 1.7)], F2, 'bars')
    m.slab(-3.35, -0.9, 0.0, 9.42, S2, RT - S2, at='slab2', skip='r'); m.slab(0.7, 3.4, 0.6, 9.42, S2, RT - S2, at='slab2', skip='l')
    m.parapet(-3.2, 3.2, 1.0, 9.3, RT); m.tank(1.9, 7.8, RT + 0.02, 'white'); m.solar(-2.9, 3.0, RT, 1, 2); m.solar(1.0, 3.4, RT, 2, 1)


def terrace(m):
    """Stepped back above, with a planted front terrace under a timber pergola."""
    m.box(-3.2, 3.2, 2.9, 9.3, 0, F1, 'stone', 'stone', 'plinth'); m.box(-3.2, 0.3, 0.0, 2.9, 0, F1, 'stone', 'stone', 'plinth', skip='bk'); m.box(0.3, 3.2, 0.0, 2.9, 0, 0.14, 'paving', 'concrete', 'plinth')
    m.walls(-3.2, 0.3, 0.0, 9.3, F1, S1, dict(f=[(1.35, 3.1, 0.05, 2.35)], l=side_windows(flip=True), k=[(1.0, 2.4, 0.9, 2.1)], r=[(0.7, 1.9, 0.9, 2.2)]))
    m.walls(0.3, 3.2, 2.9, 9.3, F1, S1, dict(f=[(0.35, 1.5, 0.0, 2.25, 'door'), (1.8, 2.5, 0.3, 2.25)], r=[(0.8, 2.0, 0.9, 2.1), (3.6, 4.8, 0.9, 2.1)], k=[(0.8, 2.0, 0.9, 2.1)]), skip='l')
    m.box(-3.3, -2.0, -0.12, 0.0, 0.0, F2 + 0.95, 'brick', 'brick', 'clad', 'grow', 0.0, skip='bk')                       # brick blade wall
    m.box(-3.32, -3.2, -0.12, 1.4, 0.0, F2 + 0.95, 'brick', 'brick', 'clad', 'grow', 0.0, skip='br')
    m.box(2.96, 3.2, 0.0, 0.24, 0.14, S1, 'wood', 'wood', 'wall1', 'grow', 0.015, skip='bt', slot=2)
    m.slab(-3.2, 3.35, -0.35, 9.36, S1, F2 - S1)
    m.walls(-3.2, 1.3, 3.5, 9.3, F2, S2, dict(f=[(0.5, 3.6, 0.04, 2.35)], l=side_windows(((0.9, 2.1), (3.4, 4.6)), D=5.8, flip=True), k=[(1.2, 2.8, 0.9, 2.1)], r=[(0.8, 2.0, 0.9, 2.1), (3.6, 4.6, 0.9, 2.1)]), at='wall2')
    m.slab(-3.45, 1.75, 2.5, 9.5, S2, RT - S2, at='slab2')
    m.rail([(-2.0, -0.28), (3.28, -0.28), (3.28, 3.5)], F2); m.rail([(1.3, 9.24), (3.28, 9.24), (3.28, 3.5)], F2, 'bars')
    m.pergola(0.9, 3.0, 0.5, 3.3, F2); m.planter(-1.9, 0.4, -0.2, 0.2, F2); m.planter(2.75, 3.15, 4.2, 8.8, F2)
    m.parapet(-3.2, 1.3, 3.5, 9.3, RT, 0.5); m.tank(-2.2, 8.2, RT + 0.02, 'white'); m.solar(-1.2, 4.6, RT, 2, 2)


def tiled(m):
    """Clay-tiled gables and a timber verandah, the way older Solapur homes are roofed."""
    m.box(-3.2, 3.2, 1.7, 9.3, 0, F1, 'stone', 'stone', 'plinth'); m.box(-3.2, 0.1, 0.0, 1.7, 0, F1, 'stone', 'stone', 'plinth', skip='bk'); m.box(0.1, 3.2, -0.3, 1.7, 0, 0.14, 'paving', 'concrete', 'plinth')
    m.walls(-3.2, 0.1, 0.0, 9.3, F1, S1, dict(f=[(0.75, 2.55, 0.7, 2.3)], l=side_windows(flip=True), k=[(1.0, 2.4, 0.9, 2.1)], r=[(0.35, 1.25, 0.9, 2.2)]))
    m.walls(0.1, 3.2, 1.7, 9.3, F1, S1, dict(f=[(0.35, 1.5, 0.0, 2.25, 'door'), (1.85, 2.75, 0.9, 2.25)], r=[(1.2, 2.4, 0.9, 2.1), (4.6, 5.8, 0.9, 2.1)], k=[(0.8, 2.0, 0.9, 2.1)]), skip='l')
    for x in (0.28, 3.0): m.box(x - 0.09, x + 0.09, -0.12, 0.06, 0.14, 2.85, 'wood', 'wood', 'wall1', 'grow', 0.015, skip='bt', slot=2)
    m.box(0.1, 3.2, -0.14, 0.08, 2.85, 3.02, 'wood', 'wood', 'slab1', 'spread', 0.012, '', slot=2)
    q = [[0.0, -0.55, 2.9], [3.5, -0.55, 2.9], [3.5, 1.72, 3.75], [0.0, 1.72, 3.75]]                                      # verandah roof
    m.quad(q, 'tile', 'clay', 'slab2', 'drop'); m.quad([[p[0], p[1], p[2] - 0.09] for p in q][::-1], 'wood', 'wood', 'slab2', 'drop'); m.quad([[0.0, -0.55, 2.81], [3.5, -0.55, 2.81], [3.5, -0.55, 2.9], [0.0, -0.55, 2.9]], 'wood', 'wood', 'slab2', 'drop')
    m.quad([[3.5, -0.55, 2.81], [3.5, 1.72, 3.66], [3.5, 1.72, 3.75], [3.5, -0.55, 2.9]], 'wood', 'wood', 'slab2', 'drop')
    m.box(-3.27, 0.14, -0.07, 9.37, S1, F2, 'plaster', 'white', 'slab1', 'spread', 0.02)
    m.walls(-3.2, 0.1, 0.0, 9.3, F2, 6.2, dict(f=[(0.75, 2.55, 0.5, 2.0)], l=side_windows(flip=True, v1=2.0), k=[(1.0, 2.4, 0.9, 2.0)]), at='wall2')
    m.walls(0.1, 3.2, 1.7, 9.3, F2 - 0.18, 6.2, dict(f=[(0.75, 2.35, 0.95, 2.2)], r=[(1.2, 2.4, 1.05, 2.2), (4.6, 5.8, 1.05, 2.2)], k=[(0.8, 2.0, 1.05, 2.2)]), at='wall2', skip='l')
    m.box(-2.6, -0.5, -0.4, 0.0, F2 + 0.28, F2 + 0.36, 'wood', 'wood', 'clad', 'pop', 0.01, skip='k', slot=2)
    if not m.lod:
        m.box(-2.55, -0.55, -0.36, -0.04, F2 + 0.36, F2 + 0.6, 'leaf', 'leaf', 2.4, 'sprout', 0.06)
        for x0, x1, y, z in ((-2.75, -2.48, -0.05, F1 + 0.65), (-0.62, -0.35, -0.05, F1 + 0.65)): m.box(x0, x1, y, 0.0, z, z + 1.7, 'wood', 'wood', 1.95, 'pop', 0.01, skip='k', slot=2)
    m.gable(-3.2, 3.2, 1.7, 9.3, 6.2, 1.75); m.gable(-3.2, 0.1, 0.0, 5.4, 6.2, 1.1, 0.4, 'y')
    m.box(1.4, 2.0, 7.0, 7.6, 6.9, 8.35, 'plaster', 'white', 'roof', 'grow', 0.02, slot=1)


def jaali(m):
    """A floating upper box behind a terracotta jaali screen."""
    m.box(-3.2, 0.0, 0.9, 9.3, 0, F1, 'stone', 'stone', 'plinth'); m.box(0.0, 3.2, 3.1, 9.3, 0, F1, 'stone', 'stone', 'plinth', skip='bl'); m.box(0.0, 3.2, 0.1, 3.1, 0, 0.14, 'paving', 'concrete', 'plinth')
    m.box(-3.2, 0.0, 0.1, 0.9, 0, 0.3, 'stone', 'stone', 'plinth', skip='bk')
    m.walls(-3.2, 0.0, 0.9, 9.3, F1, S1, dict(f=[(0.3, 2.9, 0.04, 2.45)], l=side_windows(D=8.4, flip=True), k=[(1.0, 2.4, 0.9, 2.1)], r=[(0.5, 1.7, 0.9, 2.2)]), kind='brick', color='brick', slot=0)
    m.walls(0.0, 3.2, 3.1, 9.3, F1, S1, dict(f=[(0.4, 1.6, 0.0, 2.3, 'door'), (1.95, 2.85, 0.04, 2.3)], r=[(0.7, 1.9, 0.9, 2.1), (3.6, 4.8, 0.9, 2.1)], k=[(0.8, 2.0, 0.9, 2.1)]), skip='l')
    m.tube(2.85, 0.45, 0.14, S1 - 0.1, 0.1, 'metal', 'dark', 'wall1', 'grow', 12, cap=False)
    m.slab(-3.4, 3.4, -0.3, 9.36, S1 - 0.1, 0.28)
    m.walls(-3.2, 3.2, 0.7, 9.3, F2, S2, dict(f=[(0.5, 5.9, 0.04, 2.55)], l=side_windows(D=8.6, flip=True), r=side_windows(D=8.6), k=[(1.0, 2.4, 0.9, 2.1), (4.0, 5.4, 0.9, 2.1)]), at='wall2')
    n = 4
    for i in range(n):  # screen panels, one left open
        if i == 2: continue
        a = -3.12 + i * 1.57; m.box(a, a + 1.5, -0.16, -0.09, F2 + 0.02, S2 - 0.02, 'jaali', 'clay', 1.65 + 0.12 * i, 'grow', 0, skip='bt', slot=2)
    m.rail([(0.05, -0.2), (1.55, -0.2)], F2)
    for x in (-3.4, 3.2): m.box(x, x + 0.2, -0.3, 0.9, F2 - 0.1, S2 + 0.05, 'plaster', 'white', 'wall2', 'grow', 0.02, skip='b')
    m.slab(-3.4, 3.4, -0.3, 9.4, S2, 0.22, at='slab2')
    m.parapet(-3.2, 3.2, 1.2, 9.3, S2 + 0.22, 0.7); m.headroom(-3.0, -0.4, 6.2, 9.0, S2 + 0.22); m.pergola(0.3, 2.8, 2.2, 5.0, S2 + 0.22, 2.2, slats=8)


def wide(m):
    """For the wide corner plots: 11 m of frontage around a double-height glazed entrance."""
    m.box(-5.5, 1.7, 0.4, 9.3, 0, F1, 'stone', 'stone', 'plinth'); m.box(1.7, 5.5, 3.4, 9.3, 0, F1, 'stone', 'stone', 'plinth', skip='bl'); m.box(1.7, 5.5, 0.0, 3.4, 0, 0.14, 'paving', 'concrete', 'plinth')
    m.box(-0.9, 1.5, -0.5, 0.4, 0, 0.3, 'stone', 'stone', 'plinth', skip='bk')
    m.walls(-5.5, -1.1, 0.4, 9.3, F1, S1, dict(f=[(0.6, 3.7, 0.3, 2.4)], l=side_windows(D=8.9, flip=True), k=[(1.0, 2.6, 0.9, 2.1)]), skip='r')
    m.walls(-1.1, 1.7, 0.9, 9.3, F1, 7.5, dict(f=[(0.25, 1.35, 0.0, 2.4, 'door'), (1.55, 2.5, 0.0, 6.2, 'tall'), (0.25, 1.35, 2.9, 6.2, 'tall')], r=[(0.6, 1.8, 0.9, 2.2)]), kind='stone', color='tan', slot=0, dur=1.1)
    m.walls(1.7, 5.5, 3.4, 9.3, F1, S1, dict(f=[(0.6, 3.1, 0.9, 2.2)], r=side_windows(D=5.9, y=((0.7, 1.9), (3.6, 4.8))), k=[(1.0, 2.6, 0.9, 2.1)]), skip='l')
    m.slab(-5.56, -1.1, -0.1, 9.36, S1, F2 - S1, skip='r'); m.slab(1.7, 5.56, -0.1, 9.36, S1, F2 - S1, skip='l')
    m.box(5.2, 5.5, 0.0, 0.3, 0.14, S1, 'wood', 'wood', 'wall1', 'grow', 0.015, skip='bt', slot=2)
    m.walls(-5.5, -1.1, 0.6, 9.3, F2, S2, dict(f=[(1.5, 4.0, 0.12, 2.5)], l=side_windows(D=8.7, flip=True), k=[(1.0, 2.6, 0.9, 2.1)]), at='wall2', skip='r')
    m.box(-5.42, -4.05, 0.44, 0.6, F2, S2, 'wood', 'wood', 'clad', 'grow', 0, skip='bkt', slot=2)
    for a in (-5.74, -1.34): m.box(a, a + 0.24, -0.6, 0.65, F2 - 0.3, 7.1, 'plaster', 'white', 'wall2', 'grow', 0.025, '')
    m.box(-5.74, -1.1, -0.6, 0.65, 7.1, 7.34, 'plaster', 'white', 'roof', 'spread', 0.025, ''); m.box(-5.5, -1.34, -0.6, 0.65, F2 - 0.3, F2 - 0.06, 'plaster', 'white', 'wall2', 'spread', 0, '')
    m.walls(1.7, 5.5, 2.0, 9.3, F2, S2, dict(f=[(0.5, 3.3, 0.04, 2.35)], r=side_windows(D=7.3, y=((1.4, 2.6), (4.6, 5.8))), k=[(1.0, 2.6, 0.9, 2.1)]), at='wall2', skip='l')
    m.rail([(1.72, 0.0), (5.44, 0.0), (5.44, 2.0)], F2)
    m.slab(-1.35, 1.95, 0.1, 9.3, 7.5, 0.18, at='roof'); m.slab(-5.5, -1.1, 0.6, 9.42, S2, RT - S2, at='slab2', skip='r'); m.slab(1.7, 5.85, 0.7, 9.42, S2, RT - S2, at='slab2', skip='l')
    m.parapet(-5.5, 5.5, 1.6, 9.3, RT); m.solar(-5.0, 3.4, RT, 3, 2); m.tank(3.8, 8.0, RT + 0.02, 'white'); m.pergola(2.2, 5.0, 3.0, 5.6, RT, 2.2)


def villa(m):
    """For the four plots on the 18 m road (over 12,000 sq ft): two wings around a glazed hall, with a pool deck."""
    m.box(-9, 9, 2.0, 15.0, 0, F1, 'stone', 'stone', 'plinth'); m.box(-2.4, 2.4, -1.6, 2.0, 0, 0.3, 'stone', 'stone', 'plinth', skip='bk'); m.box(3.4, 9.2, -2.2, 2.0, 0, 0.14, 'paving', 'concrete', 'plinth')
    m.walls(-9, -2.6, 0.6, 14.0, F1, S1, dict(f=[(0.7, 5.7, 0.2, 2.45)], l=side_windows(((1.0, 3.4), (5.0, 7.4), (9.0, 11.4)), 0.4, 2.3, 13.4, True), k=[(1.0, 5.2, 0.04, 2.4)]))
    m.walls(-2.6, 2.6, 2.0, 13.0, F1, 7.7, dict(f=[(0.5, 1.9, 0.0, 6.4, 'tall'), (2.1, 3.3, 0.0, 2.6, 'door'), (2.1, 3.3, 3.0, 6.4, 'tall'), (3.5, 4.8, 0.0, 6.4, 'tall')], k=[(0.6, 4.6, 0.04, 6.2)]), kind='stone', color='tan', slot=0, dur=1.1, skip='lr')
    m.walls(2.6, 9, 3.4, 15.0, F1, S1, dict(f=[(0.8, 2.8, 0.7, 2.3), (3.4, 5.6, 0.7, 2.3)], r=side_windows(((1.0, 3.2), (5.0, 7.2), (8.6, 10.6)), 0.8, 2.2, 11.6), k=[(1.0, 5.2, 0.04, 2.4)]))
    m.slab(-9.25, -2.6, -0.3, 14.2, S1, F2 - S1, skip='r'); m.slab(2.6, 9.25, -2.2, 15.2, S1, F2 - S1, skip='l')
    for x in (3.5, 8.85): m.box(x, x + 0.3, -2.1, -1.8, 0.14, S1, 'stone', 'tan', 'wall1', 'grow', 0.02, skip='bt')
    m.walls(-9, -2.6, 0.9, 12.0, F2, S2, dict(f=[(2.0, 6.0, 0.1, 2.55)], l=side_windows(((1.4, 3.8), (6.0, 8.4)), 0.5, 2.3, 11.1, True), k=[(1.0, 5.2, 0.04, 2.4)]), at='wall2')
    m.box(-8.9, -7.1, 0.74, 0.9, F2, S2, 'wood', 'wood', 'clad', 'grow', 0, skip='bkt', slot=2)
    for a in (-9.28, -2.84): m.box(a, a + 0.26, -0.6, 0.95, F2 - 0.32, 7.12, 'plaster', 'white', 'wall2', 'grow', 0.03, '')
    m.box(-9.28, -2.58, -0.6, 0.95, 7.12, 7.4, 'plaster', 'white', 'roof', 'spread', 0.03, ''); m.box(-9.02, -2.84, -0.6, 0.95, F2 - 0.32, F2 - 0.06, 'plaster', 'white', 'wall2', 'spread', 0, '')
    m.walls(2.6, 9, 1.6, 15.0, F2, S2, dict(f=[(0.8, 5.6, 0.04, 2.4)], r=side_windows(((1.6, 4.0), (6.4, 8.8)), 0.8, 2.2, 13.4), k=[(1.0, 5.2, 0.04, 2.4)]), at='wall2')
    m.rail([(2.7, -2.1), (9.15, -2.1), (9.15, 1.6)], F2); m.rail([(2.62, -2.1), (2.62, 1.6)], F2)
    m.slab(-3.0, 3.0, 0.4, 13.3, 7.7, 0.24, at='roof'); m.slab(-9, -2.6, 0.9, 12.3, S2, RT - S2, at='slab2', skip='r'); m.slab(2.6, 9.6, 0.4, 15.3, S2, RT - S2, at='slab2', skip='l')
    m.parapet(-9, -2.6, 1.6, 12.0, RT); m.parapet(2.6, 9, 1.8, 15.0, RT); m.solar(-8.2, 3.4, RT, 4, 3); m.pergola(4.0, 8.4, 3.2, 7.4, RT, 2.4, slats=11); m.tank(7.4, 13.4, RT + 0.02, 'white')
    m.box(-8.4, 2.0, 15.0, 21.4, 0, 0.16, 'wood', 'deck', 'plinth', 'grow', 0.02); m.box(-7.2, 0.6, 16.0, 20.2, 0.1, 0.18, 'water', 'pool', 'window', 'spread', 0, skip='b')   # pool and deck
    for s in ((-7.5, 0.9, 15.7, 16.0), (-7.5, 0.9, 20.2, 20.5), (-7.5, -7.2, 16.0, 20.2), (0.6, 0.9, 16.0, 20.2)): m.box(*s, 0.1, 0.24, 'plaster', 'white', 'clad', 'grow', 0.015)


DESIGNS = dict(portal=portal, tower=tower, terrace=terrace, tiled=tiled, jaali=jaali, wide=wide, villa=villa)
