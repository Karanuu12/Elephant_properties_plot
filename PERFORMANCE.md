# Performance

## Measured
Lighthouse, simulated mid-range phone on slow 4G, production build served by the local Cloudflare runtime, December 2026:

| Page | Performance | Accessibility | Best practices | SEO | First paint | Largest paint | Layout shift |
|---|---|---|---|---|---|---|---|
| Welcome + map | 67 | 100 | 100 | 100 | 0.8–1.0 s | 1.7–2.1 s | 0 |
| A plot's page | 95 | 100 | 100 | 100 | 0.9 s | 0.9 s | 0 |

The map page scores lower because the phone prepares the 3D view behind the welcome page (3.1–3.5 s of blocking in this test).
Most of that is the graphics driver compiling the 3D materials. The work is split into small steps so taps get through in between.

First visit to the map, compressed: JavaScript 536 KB, models 607 KB, fonts 245 KB, images 201 KB, satellite pictures about 1 MB.
Later visits load only satellite pictures: everything else is kept on the phone until it changes.

Not measured on a real phone yet.

## What keeps it fast
- Every page is a ready-made file. Only plot changes come from the server, in one small request.
- Marathi font cut from 726 KB to 2 × 78 KB, and the 3D models from 1.6 MB to 0.6 MB.
- The 3D view draws only when something changes. At rest nothing is drawn, which saves battery.
- Repeated homes, trees and lamps are drawn together, and far homes use a simpler model.
- Shadows and soft light on the homes are baked in Blender into one small image.
- Satellite pictures load around what the camera sees, nearest first.
- Menus, sheets and the dust effect load their code when first used.

## Measure again
```bash
npm run preview                                          # http://localhost:3100
npx lighthouse http://localhost:3100/ --view
```
