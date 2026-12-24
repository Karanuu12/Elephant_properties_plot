# Elephant Properties — interactive plotted-development sales website

Elephant Properties layout at **Gat No. 102/1/C & 102/1/D, Degaon, Tal. North Solapur, Dist. Solapur** — built on the same PlotSell3D masterplan engine as the Akkalkot Gramin site (main branch).

- **121 plots**: Gat 102/1/C plots 1–43 (DDMCS-26-51214) + Gat 102/1/D plots 44–121 (DDMCS-26-51211 source 1–78). Areas, dimensions and facings are extracted from the sanctioned DWGs — see Scripts.
- **Status: 117 of 121 plot glow PNGs received and built.** Client cutouts `plot_001.png` … `plot_117.png` are in `source-assets/output_plots_fullcanvas/` (all 2720×1530, alpha-verified, 0 ID-map overlaps) and `npm run assets:build` has generated the glow cutouts + tap ID map. **Still missing: `plot_118.png` … `plot_121.png`** (Gat 102/1/D source plots 75–78) — those 4 plots are absent from the site until the files arrive; drop them in and re-run `npm run assets:build` (no code changes). `npm run assets:validate` fails until then (missing-mask errors only); interim builds used `ALLOW_MISSING_MASKS=1 npm run assets:build`. See `MISSING_INFO.md`.

## Run
```bash
npm install
npm run assets:build       # full build once plot PNGs are present (see above)
npm run assets:validate
npm run dev                # http://localhost:3000
```

## Commands
- `npm run build` / `npm run start` — production.
- `npm run typecheck`
- `npm run test:e2e` — Playwright (360–1920 class viewports).
- `npm run perf:measure` — asset size report.

## Data pipeline (DWG → inventory)
```bash
node scripts/dwg-to-json.mjs "source-assets/DDMCS-26-51214_Validation_R0 (1).dwg" .dwg-dump-c.json
node scripts/dwg-to-json.mjs "source-assets/DDMCS-26-51211_Validation_R0 (1).dwg" .dwg-dump-d.json
python scripts/extract-elephant-dwg.py .dwg-dump-c.json .dwg-dump-d.json
# -> rewrites src/data/plots.json (121 plots) + generated-assets/elephant-geo.json
```
Areas/dimensions come from the DWG block names (validated against drawn polygon areas after print-scale normalisation); facing/corner/park-facing are derived from road/open-space adjacency. Availability is `unknown` for every plot until Elephant Properties supplies it — nothing is estimated.

## Configuration
- Plot inventory (availability, featured, areaSqFt, facing…): `src/data/plots.json` — regenerate from DWG with the pipeline above; small status edits can be made directly.
- Builder details, logo, maps link: `src/data/builder.json`.
- Highlight preset / dimming: `scripts/assets-lib.mjs` → `npm run assets:build` → `npm run assets:preview`.

Docs: ASSET_GUIDE.md · MISSING_INFO.md · DEVELOPMENT_PLAN.md · PERFORMANCE.md
