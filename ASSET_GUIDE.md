# Asset guide — Elephant Properties

Source originals (read-only, never edited): `source-assets/`
- `Hero_section_image_horizontal.png` — canonical masterplan hero, 2720×1530
  (pipeline copy of the client's `HeroSectionImage.png`).
- `output_plots_fullcanvas/plot_001.png` … `plot_117.png` — full-canvas transparent
  cutouts, same dimensions. **118–121 still pending from client** (see README.txt in that folder).
  Site numbering: Gat 102/1/C = 1–43, Gat 102/1/D = 44–121.
- `location-map.jpg` — converted from the client's CMYK location-map original (kept out of
  `Images/` — it is not a plot gallery image).

Commands (Windows + macOS/Linux):
- `npm run assets:inspect` — dimensions/sizes/hashes report, no writes.
- `npm run assets:validate` — fails on dimension mismatches, missing/duplicated plots, stale manifest.
  Expected plot count is read from `src/data/plots.json` (121), not hardcoded.
- `npm run assets:build` — regenerates everything below into `public/generated/` + `src/generated/manifest.json`.
  Content-hash filenames; dropping in the client PNGs + this command is the only step needed.
- `npm run assets:preview` — dev-only HTML preview of the global highlight preset on sample plots.
- `node scripts/build-pending-manifest.mjs` — interim state while PNGs are pending:
  hero + gallery derivatives and an empty-plot manifest (plot tap/highlight inactive).

Generated: hero WebP at 828/1242/1656/2208/2720w (+AVIF, +blurred placeholder), cropped enhanced WebP masks
(crop = alpha bounds + 16px padding; exact `left/top` offsets stored in the manifest), offline ID map
`idmap-<hash>-s3.bin` (Uint8, 907×510, alpha≥160, overlaps reported), gallery WebP variants (828/1400/1920).

Highlight preset lives in `scripts/assets-lib.mjs` (`HIGHLIGHT_PRESET`) and `DIM_BRIGHTNESS` there
(mirrored into the manifest and read by the app as `HIGHLIGHT.dimBrightness` = 0.65).
Edit preset → `assets:build` → preview.

Plot inventory (availability, featured, area, facing…) is edited in `src/data/plots.json`
(regenerate from the DWGs with `scripts/extract-elephant-dwg.py`). Area unit is square feet (`areaSqFt`).

Replacing the hero with different dimensions/geometry: `assets:validate`/`build` will fail loudly —
masks must be re-exported at the new canvas size first. CAD files are never copied to `public/`.
