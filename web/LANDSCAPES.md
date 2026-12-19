# Landscapes and weather

In Weather, enable fog independently of precipitation. On phones open the overflow menu first. Distant haze controls atmospheric perspective. Ground fog starts at 5 m and can vary from 1 to 15 m. Density independently controls how much of the landscape the banks cover.

## Terrain

[Surface settings](src/surface.js) feed a shared fragment shader in [paving](src/paving.js). The [18 biomes](src/biomes.js) retain their own soils and trees. Mediterranean limestone and stepped pine outcrops, Breton granite, cold mountain rock, desert ridges and tropical lagoons share the same rendering path.

[Mediterranean formations](src/limestone.js) reserve nearby plots for scenery and invalidate 12-unit sectors. Construction takes priority. [Coasts](src/coast.js) use a 145 × 145 RG texture. Red smooths the water edge. Green encodes ocean classification and depths up to 18 m on seven bits. A nonnegative field.depth value overrides the estimate. Gentle slopes expose wet sand. Steep ones expose strata and rocks aligned with the terrain.

## Animation

- Horizon view preserves target and direction. [Auroras](src/sky.js) belong only on visible sky. Clouds move in world space. Lightning favours visible high points.
- [Fog](src/groundFog.js) combines surface depth with terrain height. Density falls up façades and rises over water.
- Grass shares trunk batches. Foliage bending weights use cached alpha. Wind reuses existing animation frames.
- [Ambient sound](src/ambience.js) stays inactive at zero volume. The mix follows visible characters and the shoreline. [CC0 recordings](public/sounds/credits.txt) are decoded on demand. A worker generates small shop and hoofbeat accents.

## Historical rendering comparison

Coastal fortress and port, oblique view, zoom 0.44, 900 × 600 pixels, Three.js with SwiftShader.

| Metric | Before | After |
|---|---:|---:|
| Scene draws | 147 | 142 |
| Scene triangles | 56,910 | 56,490 |
| Clear overlay draws | 5 | 5 |
| Fog overlay draws | 6 | 5 |
| Fog overlay triangles | 11,214 | 4,030 |
| Dedicated fog geometry triangles | 7,184 | 0 |

Sky and fog share [colour and depth compositing](src/life.js). Noise and elevation textures use about 146 KiB raw, allocated on demand and released on exit.
