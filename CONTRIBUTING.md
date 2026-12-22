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

## Cumulative budgets

The baseline is the December 16, 2026 local build at 9275a63 with Node 22.23.2. The memory baseline uses the same town generator on December 16. Limits are project decisions. All future PRs share the remaining headroom.

| Metric | Baseline | CI ceiling |
|---|---:|---:|
| All local build files | 2.76 MB | 6 MB |
| All files compressed individually with gzip | 0.99 MB | 2 MB |
| JavaScript gzip | 0.67 MB | 0.91 MB |
| Building parts | 52,669 | 58,000 |
| Additional geometry vertices | 7,368 | 8,200 |
| Dense town model, Node heap and buffers | 58 MB | 75 MB |

The previous 3 MB proposal left little space for deferred assets. Separate compressed JavaScript and memory checks let art and regional data grow without granting the same allowance to executable code. The build includes deferred modules and excludes remote tiles. It does not measure first load.

The geometry check takes each maximum across all palettes on a flat 21 × 21 district with streets, homes and cafés. The memory check runs each town in a fresh Node process, collects garbage and measures the increase in heap plus ArrayBuffers while retaining terrain, mesh, simulation and packed architectural data. It excludes the browser, other rendering layers, WebGL and GPU memory. See [historical browser data](web/PERFORMANCES.md).

At 95% of a limit, look for savings. Propose any budget or fixture change in a dedicated review with comparable evidence, visible benefit and real hardware results. Retain old baselines. Every quarter compare the current version with the last accepted fixed reference to catch gradual drift.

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

On the M3 aim for ≤ 30 ms per home edit and ≤ 125 MB of browser JS and backing storage on the dense scene. The December 13 run at 2,792 plots reported 18.3 ms p95, 22 ms per edit and 110.3 MB. A virtual Linux runner cannot verify Metal performance.

Repeat and inspect traces if a target is missed or a cost rises by over 10% against either the base or fixed reference. Check noise for small differences. List unavailable devices. In Safari and Chrome try weather, zoom, placement, undo and five globe/town round trips. Watch for stalls and continued memory growth after settling. Compare effects on and off in the same view. For menus aim for field INP p75 ≤ 200 ms where available. Use frame intervals for animation.

[Web animation](https://web.dev/articles/animations-overview) · [INP](https://web.dev/articles/inp) · [WebGL practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) · [Air M1](https://support.apple.com/en-ie/111883)
