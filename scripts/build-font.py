"""Makes the two small Marathi font files the site uses from the full Anek Devanagari (Ek Type, SIL Open Font License 1.1).

    pip install fonttools brotli
    python scripts/build-font.py

The full variable font is 726 KB. Kept here: the letters Marathi needs, with every joined form, in two styles.
English letters come from Archivo, so they are left out.
"""
import os
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SKIP = {0x900, 0x904, 0x90C, 0x90E, 0x912, 0x929, 0x934, 0x93A, 0x93B, 0x946, 0x94A, 0x94E, 0x94F, 0x950, *range(0x951, 0x964), 0x970, 0x971, *range(0x973, 0x980)} | {0x93C}
KEEP = [c for c in range(0x900, 0x980) if c not in SKIP] + [0x200C, 0x200D, 0x25CC]

for name, style in {'regular': dict(wght=400, wdth=100), 'bold': dict(wght=700, wdth=112)}.items():
    font = instantiateVariableFont(TTFont(os.path.join(ROOT, 'source-assets', 'anek-devanagari.woff2')), style)
    o = Options(); o.hinting = False; o.flavor = 'woff2'; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    s = Subsetter(o); s.populate(unicodes=KEEP); s.subset(font); font.flavor = 'woff2'
    out = os.path.join(ROOT, 'src', 'assets', f'anek-devanagari-{name}.woff2'); font.save(out); print(name, os.path.getsize(out) // 1024, 'KB,', len(font.getGlyphOrder()), 'glyphs')
