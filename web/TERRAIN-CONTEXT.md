# Surrounding terrain: visual context and district promotion

## Delivered visual context

The existing playable square and its cut terrain are unchanged. Eight
transparent, noninteractive context squares surround it. The full extent is
three times the existing cut width in both directions, i.e. nine times its
area. The base cut is 143.2 game units wide (1790 m at the existing 12.5 m
spacing). The context extent is 429.6 units (5370 m).

The existing lazy atlas survey covers six times the normal sampling spacing.
It is reused, not fetched nine times. The ring samples that actual wide field
at x/6 and z/6, in the same projection and elevation datum as the camp. A
short seam transition meets the exact existing ground/shore samples at the
cut. Sea and land colors use the existing local and atlas shoreline textures.
The outermost edge fades. If the atlas is missing, only a neutral square
outline is shown; it is not a geographic model. Explicitly generated camps use
their existing terrain, extended from the saved edge samples.

The context is excluded from raycasting, lots, roads, simulation and save
serialization. It is cached against the existing camp field and disposed
with the view. Zooming out to the complete 3×3 overview is possible on both
portrait and landscape screens, but the camera is not forced there.

## Promotion is not part of this patch

The current game has a fixed N=145 survey and cell-index lattice. The current
enlarge action opens more cells within that same grid. Changing N or
reindexing it would invalidate existing buildings, bridge landings, water and
saved masks. The coarse context field cannot be made buildable simply by
making it opaque.

Implement a separate cardinal district first:

1. Use an optional district key consisting of root camp ID and integer tile
   coordinates. Keep all existing camp and cell IDs, local N×N arrays, masks,
   fields, roads, and existing saves unchanged. Align the new cut origin to
   the root metric lattice, one cut width away, with overlapping survey
   margins and matched shared-edge samples. Handle latitude and dateline in
   the root projection, not by assuming a constant degree width.
2. Expose a read-only candidate only when the current expansion reaches a
   cardinal edge. Validate land connection, water/slope limits, other camp
   overlap and available gold before commitment. Fetch one bounded
   full-resolution district survey using the current source and existing
   quota behavior. A failed, canceled or stale request must neither claim
   land nor charge gold.
3. Commit the validated separate camp-shaped district with optional grouping
   metadata and an idempotent tile claim/cost. Preserve the old save and
   existing indices. On reload, restore the persisted full-resolution
   field, not a newly requested atlas. Preserve independent old camps and
   never shift their indices. A legacy reader may see it as a separate
   ordinary camp if it ignores the optional metadata; test that explicitly.
4. Render the promoted tile opaque and make it selectable as an active
   district. Recenter its surrounding context lazily, excluding claimed
   neighboring tiles. Maintain a separate boundary-link model for routes
   without rewriting existing local road/bridge IDs. This permits one
   active detailed simulation; nine simultaneous simulations are not
   necessary. Continuous cross-district building and pathfinding are a
   subsequent stage, not an implicit result of visual promotion.
5. Verify all four cardinal directions and the shared border, water/coast,
   steep slope, high latitude/dateline, overlap, canceled or failed survey,
   duplicate purchase and one-time cost, crash/reload, old saves/rollback,
   and unaffected original house/bridge landings and IDs. Benchmark the
   dense town and mobile entry again before release.

## Verification

Run `node --test test/terrainContext.test.js` from web. The local browser
integration script `scripts/context.mjs` uses the real game entry with
intercepted, synthetic atlas responses, no live key or external requests.
Start the existing Vite dev server, then set PORT to its port, CHROMIUM to
the Chromium executable, and optionally MOBILE=1 and SHOT to a PNG path.
BASELINE=1 runs the same fixture/camera against a baseline server.

Measured in software-rendered Chromium, 1346 existing plots:

| Metric | Baseline | Context |
| --- | ---: | ---: |
| Cold intercepted requests | 10 | 10 |
| Warm extra requests | 0 | 0 |
| Vertices | 49729 | 4800 |
| Triangles | 97600 | 9216 |
| Geometry buffer bytes | 1779096 | 170496 |
| Six two-RAF camera updates, median ms | 33.3 | 31.3 |

The patched mobile emulation median was 33.35 ms, with a 174 ms outlier.
These are bounded local smoke measurements, not physical-device or
hardware GPU benchmarks. The synthetic response proves the code path and
request bound, not visual fidelity of a particular real-world location.
The before/after central cell, height, water and mask hashes match exactly.
Desktop pointer and emulated touch outside the cut create no new plots.
Promotion and its save/cost tests remain open.
