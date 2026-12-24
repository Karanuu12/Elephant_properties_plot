PENDING — client to supply one full-canvas transparent PNG per plot.

Drop files here named plot_001.png .. plot_121.png:
- same canvas size as the hero image (source-assets/Hero_section_image_horizontal.png, 2720x1530)
- plot filled opaque, everything else transparent
- numbering = site plot numbers in src/data/plots.json
  (Gat 102/1/C: 1-43, Gat 102/1/D: 44-121)

Then run: npm run assets:build   (regenerates glow cutouts + tap ID map + manifest)
No code changes needed.
