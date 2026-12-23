# Contributing to Plop Town

Read [the design principles](AGENTS.md). You can contribute without writing code. Open an issue with a place, an observation and a reference if available. Keep each PR focused on one change. Write in English and include both player-facing languages.

## Sharing your work

By contributing original code you agree to share it under [GPL-3.0-only](LICENSE). Only submit work you have permission to share. Identify third-party materials and their terms. For a local detail, describe the place and include a reference if you can. A short description of something you noticed on your street can be enough to start a discussion.

## Local checks

Run these commands from the repository root with Node 22.12 or newer in the 22.x series. The placeholder URL is for build checks only. Never deploy this build.

```sh
cd web
npm ci
npm test
VITE_MAPTILER_STYLE=https://example.invalid/style.json npm run build
node scripts/budgets.mjs
node scripts/discovery.mjs
node scripts/memory.mjs
```

GitHub Actions runs the same checks for pull requests and pushes to main without a map key. Follow the [web guide](web/README.md) to play. Use `/?essai` for isolated session storage.

## What we protect

Smooth play comes first: building, moving and turning the view must not lag, even in a large town. The size of the game matters far less. The ceilings below are wide on purpose. They catch accidents, such as a raw photo or a second copy of a library in the build. They are not targets to stay close to or to save against.

| Metric | December 23, 2026 | CI ceiling |
|---|---:|---:|
| All local build files | 6.34 MB | 30 MB |
| All files compressed individually with gzip | 2.92 MB | 10 MB |
| JavaScript gzip | 1.10 MB | 3 MB |
| Largest optional sound clip | 0.13 MB | 0.5 MB |
| Building parts | 41,042 | 200,000 |
| Additional geometry vertices | 7,692 | 60,000 |
| Dense town model, Node heap and buffers | 57 MB | 250 MB |

A PR may raise a ceiling when a feature needs it. Say why in the description. Do not remove detail, compress readable code or turn an idea down to save kilobytes. Keep the globe and the towns behind lazy imports, since a player waits for the first load. Large optional files load when they are needed.

The build includes deferred modules and excludes remote tiles. It does not measure first load. The geometry check takes each maximum across all palettes on a flat 21 × 21 district with streets, homes and cafés. The memory check runs each town in a fresh Node process, collects garbage and measures the increase in heap plus ArrayBuffers while retaining terrain, mesh, simulation and packed architectural data. It excludes the browser, WebGL and GPU memory. See [historical browser data](web/PERFORMANCES.md).

## Adding or correcting a regional style

Styles, buildings, trees and rocks live in [the 3D models registries](3d-models-registries/README.md). Change the data, never the generated drawings or `web/src/registry.js`:

```sh
cd 3d-models-registries
node scripts/style.mjs set porto variants.0.door=#1f3b33
node scripts/build.mjs
```

The build redraws only what changed. `npm test` fails when the game and the registry disagree. Link references on Wikimedia Commons or Wikipedia rather than copying them, and only add photographs you took or may publish.

## Building in a large town

Run this check for any change to drawing, streets, buildings, gardens, traffic or scenery. Start Vite on port 5180, then in web:

```sh
SIZE=13 node scripts/building.mjs
```

It draws a town of about 1,200 plots on the North Brittany terrain, then lays houses and streets with real pointer strokes, raises floors, undoes and turns the view. `task` is the longest script task in milliseconds, `longest` the longest gap between two frames. Other programs on the computer disturb these numbers: run it alone, and twice.

| Step | Aim on an Air M3 |
|---|---|
| Houses, floors, streets, undo | No task much over 50 ms |
| Turning the view | No gap over 34 ms |

When a step is slow, record `PROFILE=x.cpuprofile` and look for work that scans the whole town after a local edit. Index it, limit it to the edited area, or give each pass its own frame.

## Hardware review

Compare base and PR with the same camera, browser, power mode and 60 Hz display. Start Vite on port 5180. In a second terminal in web, with Playwright and Chromium available, warm up once and run three times.

```sh
SYNC=1 DPR=2 SIZES=6x8,12x16,18x24 node scripts/heavy.mjs
```

Set PLAYWRIGHT_MODULE to use an external installation. Verify Metal in the GPU output. Record browser version, commit, actual plot count and the median of the three runs per size for moving.median, moving.p95, edit, streetEdit, build and usedSize + backingStorageSize. The p95 is the interval within which 95% of frames complete.

| 1440 × 900, DPR 2 | Rotation with traffic |
|---|---|
| Air M3, 24 GB | Median ≤ 17 ms and p95 ≤ 20 ms across sizes |
| Air M1, 8 GB, 7-core GPU, pending validation | Aim for 60 fps in small towns and p95 ≤ 33.3 ms in large towns with adaptive detail |

On the M3 aim for ≤ 30 ms per home edit on the dense scene. Memory has no target there: report it, and look for growth that never stops. The December 13 run at 2,792 plots reported 18.3 ms p95, 22 ms per edit and 110.3 MB. A virtual Linux runner cannot verify Metal performance.

Repeat and inspect traces if a frame or edit target is missed. Check noise for small differences. List unavailable devices. In Safari and Chrome try weather, zoom, placement, undo and five globe/town round trips. Watch for stalls and continued memory growth after settling. Compare effects on and off in the same view. For menus aim for field INP p75 ≤ 200 ms where available. Use frame intervals for animation.

[Web animation](https://web.dev/articles/animations-overview) · [INP](https://web.dev/articles/inp) · [WebGL practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) · [Air M1](https://support.apple.com/en-ie/111883)
