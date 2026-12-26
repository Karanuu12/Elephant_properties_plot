# Missing information: Elephant Properties (Degaon)

Needed from Elephant Properties. Nothing here has been invented on the site.

## Needed before going live
1. **Availability of each plot.** `plots.json` holds sample statuses (`isDemoData: true`), which the site labels "Sample availability".
   Set `isDemoData: false` once the real list is in.
2. **Recommended plots.** 15 are marked as samples. Confirm or replace them.
   The sample booked and recommended flags stayed on the same spots on the ground when the plot numbers were corrected to match the plan.
3. **Google Map Tiles API key**, if Google imagery is wanted. Until then the site shows Esri satellite imagery. See `README.md`.
4. **Email and office address.** Only phone, WhatsApp, Instagram, Facebook and the site address are known (`src/data/builder.json`).

## To confirm
5. **Corner coordinates.** The plan fits the four supplied points to within 1.8–3.3 m, which is normal for points picked by hand on a map.
   Surveyed coordinates would place it more exactly. Put them in `source-assets/site-corners.json` and run `npm run site:build`.
6. **Facings.** They now follow the real compass direction from the corner coordinates (the top of the printed plan is east, not north).
   Please check a few plots on site, since buyers rely on this for Vastu.
7. **RERA and final sanction numbers.** The plans show validation layouts DDMCS-26-51214 and DDMCS-26-51211 dated 08/06/2026
   (engineer: Tilak Diddi, Solapur). No other number was supplied, so none is shown.
8. **Two distances in the supplied "nearby" list.** It gives 2.5 km to the railway station and to the RTO office. On OpenStreetMap the
   straight lines are already about 2.8 km and 3.0 km, and a road cannot be shorter. Shown as supplied, marked approximate (`src/data/highlights.json`).
9. **Site photos.** None yet, so the gallery is hidden. See `ASSET_GUIDE.md` for adding them.
10. **Tagline, year established, customers.** Blank in `src/data/builder.json`.

## Supplied and used
- Plots 1 to 4 are commercial: marked on the map, never shown with a home (`isCommercial` in `src/scene/site.ts`).
- DWG files for both layouts: plots, roads, open spaces and transformer areas.
- Layout plan PDF, used to check the numbering.
- Four corner coordinates and the Google Maps link.
- Logo PDF → `source-assets/elephant-properties-logo.png`.
- Campaign posters: Swapna Nagari logo, brand ambassador, slogan and colours.
- Marathi "nearby" list (PDF) and the Instagram and Facebook links.
