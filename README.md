# स्वप्न नगरी (Swapna Nagari) by Elephant Properties: 3D plot map

Sales website for the 121 plots at **Gat No. 102/1/C & 102/1/D, Degaon, Tal. North Solapur, Dist. Solapur**.
Visitors move around the real site in 3D on live satellite imagery, open any plot for its full details, see it from its road, and show a sample home on it.

- Opens in Marathi (with everyday English words such as "Plot"), with an English switch.
- Plots 1–43 are Gat 102/1/C (DDMCS-26-51214) and 44–121 are Gat 102/1/D (DDMCS-26-51211), numbered as on the layout plan.
- Every boundary, area and side length comes from the DWG files, fitted to the four corner coordinates from the client and never stretched.
- No prices anywhere, including the admin panel. A test guards this.
- Availability is still sample data. See `MISSING_INFO.md`.

## Run
```bash
npm install
npm run dev        # http://localhost:3000, staff login admin / admin123
```

## Commands
| Command | What it does |
|---|---|
| `npm run build` | Static site → `out/` |
| `npm start` | Runs `out/` and the Worker as on Cloudflare, at http://localhost:3100 |
| `npm run preview` | Both of the above |
| `npm run deploy` | Builds and publishes to Cloudflare. First read `DEPLOY.md` |
| `npm run typecheck` | TypeScript check |
| `npm run test:e2e` | Browser tests on two phone sizes, desktop and phone landscape, against the real Worker |
| `npm run site:build` | DWG files + corner coordinates → `src/generated/site.json` and the facings in `plots.json` |
| `npm run kit:build` | Blender → homes, trees and street furniture |

With Chrome installed, `PW_CHANNEL=chrome npm run test:e2e` uses the graphics card and is much faster.

## Where things are
| Folder | Contents |
|---|---|
| `src/app/` | Pages: map, one page per plot, open spaces, admin |
| `src/components/site/` | Welcome page, and the controls and cards over the map |
| `src/scene/` | The 3D view: camera, plots, satellite ground, homes, touch |
| `src/lib/i18n.tsx` | Languages. Text is written in place as `t('English', 'मराठी')` |
| `src/server/api.ts` | The whole API, shared by the Worker and `npm run dev` |
| `worker/` | Cloudflare Worker and its database access |
| `src/data/` | `plots.json` availability and facing · `builder.json` phone, WhatsApp, social links · `highlights.json` the client's nearby list · `nearby.json` places from OpenStreetMap |
| `src/assets/` | Logos, photo, fonts and 3D models as sent to visitors |
| `source-assets/` | Originals: DWG, PDF, full-size cutouts, Blender output. Never sent to visitors |

## Satellite imagery
Without a key the site uses live Esri World Imagery. For Google's, create a Google Cloud key with the **Map Tiles API** enabled,
restrict it to your domain, and set `NEXT_PUBLIC_GOOGLE_MAPS_KEY` as a build variable. Tiles are always requested live with
the provider's credit on screen; do not save them into the repo. The Google path has not been run with a real key yet.

More: `DEPLOY.md` · `ASSET_GUIDE.md` · `MISSING_INFO.md` · `PERFORMANCE.md`
