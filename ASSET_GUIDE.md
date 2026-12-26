# Asset guide

Files in `src/assets/` go to visitors. Their originals are in `source-assets/`.

## Campaign artwork and colours
- Logo: `swapna-nagari-white.png` (on magenta or the map) and `swapna-nagari-magenta.png` (on light).
- Brand ambassador: `ambassador-720.webp` and `ambassador-1160.webp`, from `source-assets/brand-ambassador.png`.
- `src/lib/brand.ts` lists them all. Replace a file under the same name and rebuild; phones pick up the new one by themselves.
- Colours are at the top of `src/app/globals.css`: magenta `#bd1a8d`, deep magenta `#8d1a6e`, plum text `#3b0d2e`, yellow `#ffe16b`, gold `#dfb877`. Green is only used for "available".

## Marathi font
Anek Devanagari by Ek Type, SIL Open Font License 1.1. The full font is 726 KB, so `python scripts/build-font.py` keeps only what Marathi needs (2 × 78 KB).

## Plot layout
`npm run site:build` reads the DWG files and `source-assets/site-corners.json`, then writes `src/generated/site.json`
and the facings in `src/data/plots.json`. Run it after changing a DWG or a corner coordinate. Do not edit `site.json` by hand.

## Homes, trees and street furniture
Built by script in Blender (5.3 or newer) from `scripts/blender/`:
```bash
BLENDER_EXE=/path/to/blender npm run kit:build
node scripts/build-kit.mjs --light-only     # only pack the existing Blender output again
```
The homes are design previews, not approved building plans.

## Site photos
Put web-sized images in `public/gallery/` and list them in `src/data/gallery.json`. The gallery appears once the list is not empty.
```json
[{ "imageId": "entrance", "title": "Entrance road", "caption": null, "type": "photo", "verificationStatus": "verified",
   "variants": { "828": "/gallery/entrance-828.webp", "1400": "/gallery/entrance-1400.webp" }, "associatedPlotIds": ["plot-084"] }]
```
Each number under `variants` is an image width in pixels. Leave out `associatedPlotIds` for photos of the whole site.

## Link preview
`src/app/opengraph-image.jpg` (1200×630) and its `.alt.txt`: the picture WhatsApp and Facebook show with a link.
