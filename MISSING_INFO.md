# Missing information — Elephant Properties (Degaon)

Everything below is needed from Elephant Properties / the client. Nothing here has been invented in the site.

## Blocking (site is ready for these, content pending)
1. **Per-plot glow PNGs 118–121 missing** — received 2026-12-24: `plot_001.png` … `plot_117.png`
   (all 2720×1530 with alpha, aligned to the hero, 0 ID-map overlaps; built and verified — tap/glow works).
   Still awaited: `plot_118.png` … `plot_121.png` (Gat 102/1/D source plots 75–78).
   On arrival: drop into `source-assets/output_plots_fullcanvas/` and run `npm run assets:build` — no code changes.
   Interim build used `ALLOW_MISSING_MASKS=1`; `npm run assets:validate` correctly fails until all 121 exist.
2. **Phone / WhatsApp number** — header Call/WhatsApp buttons currently point nowhere (`tel:` / empty `wa.me`).
   Also needed: email, website, office address (only the Degaon site address is known).
3. **Availability per plot** — Available / Booked / Sold for all 121 plots. Currently `unknown` ("Status to be confirmed") for every plot; no sample statuses are faked.
4. **Recommended / featured plots** — none marked yet (Akkalkot had a client list; Elephant list awaited).

## Content to confirm
5. **Prices** — none supplied; pricing stays hidden (`publicPricing: false`).
6. **Amenity polygons on the hero** — open spaces (Gat C 1,337.38 sq m; Gat D 1,458.47 sq m) and MSEB transformers (25 sq m each) are in `src/data/amenities.json` with areas from the DWGs, but their on-hero polygons still need tracing (do with the plot PNGs).
7. **Gallery photos** — none in the plot galleries yet (pages show "Images to be added").
   The client's location map is kept at `source-assets/location-map.jpg` (converted from the CMYK
   original); it was removed from `Images/` because as a generic gallery image it rendered as a
   misleading dark hero on every plot page. Real site/photos awaited; the location map can be
   placed in the Location section if the client wants it there.
8. **RERA / sanction number** — DWG title blocks show validation layouts DDMCS-26-51214 & DDMCS-26-51211 dated 08/06/2026 (engineer: Tilak Diddi, Solapur). Final sanction number and RERA number not supplied — not displayed.
9. **North arrow** — layout north is assumed DWG +y (PDF shows a north arrow); `northVerified: false` in `src/config/project.ts` until the client confirms.
10. **Tagline / since / customers** — `src/data/builder.json` placeholders are blank; supply brand lines if wanted.
11. **Preset layout condition** — Akkalkot site showed "Sample availability" because statuses were demo data; once real availability arrives (item 3), set `isDemoData: false` in `src/data/plots.json`.

## Supplied and used
- DWGs: Gat 102/1/C (43 plots) + Gat 102/1/D (78 plots) — areas/dims/types/roads/open spaces extracted
  (`scripts/extract-elephant-dwg.py`; 18 corner plots, 9 park-facing, all facings derived from road adjacency).
- Hero image: `HeroSectionImage.png` (2720×1530) → pipeline copy `Hero_section_image_horizontal.png`.
- Logo: `Elephant Properties Logo…pdf` p.2 (green on white) → `public/elephant-properties-logo.png` (white removed).
- Location: Google Maps short link from `source-assets/google_map_link.txt` (used as-is; coordinates not guessed).
- Layout Plan PDF (combined C-over-D sheet) — reference only.
