# Missing information — Elephant Properties (Degaon)

Everything below is needed from Elephant Properties / the client. Nothing here has been invented in the site.

## Blocking (site is ready for these, content pending)
1. **Per-plot glow PNGs** — one full-canvas transparent PNG per plot, same size as the hero
   (`source-assets/Hero_section_image_horizontal.png`, 2720×1530), named
   `plot_001.png` … `plot_121.png` in `source-assets/output_plots_fullcanvas/`
   (site numbering: Gat 102/1/C = 1–43, Gat 102/1/D = 44–121).
   On arrival: `npm run assets:build` — no code changes. Until then plot tap/highlight is inactive (pending manifest).
2. **Phone / WhatsApp number** — header Call/WhatsApp buttons currently point nowhere (`tel:` / empty `wa.me`).
   Also needed: email, website, office address (only the Degaon site address is known).
3. **Availability per plot** — Available / Booked / Sold for all 121 plots. Currently `unknown` ("Status to be confirmed") for every plot; no sample statuses are faked.
4. **Recommended / featured plots** — none marked yet (Akkalkot had a client list; Elephant list awaited).

## Content to confirm
5. **Prices** — none supplied; pricing stays hidden (`publicPricing: false`).
6. **Amenity polygons on the hero** — open spaces (Gat C 1,337.38 sq m; Gat D 1,458.47 sq m) and MSEB transformers (25 sq m each) are in `src/data/amenities.json` with areas from the DWGs, but their on-hero polygons still need tracing (do with the plot PNGs).
7. **Gallery photos** — only the location map (`source-assets/Images/location-map.jpg`, converted from the client's CMYK original) is in the gallery. Real site/photos of open space etc. awaited.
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
