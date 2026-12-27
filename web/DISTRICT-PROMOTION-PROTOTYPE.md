# Cardinal district purchase prototype

Refs #29. This is an isolated prototype, not activated functionality.
It has no UI, renderer, save-slot or economy integration and must not be
merged/deployed as though it completes the feature.

The stage function accepts the current game, a source camp, a cardinal
direction and a full-resolution survey loader. The included loader uses
the existing tile source and cache, with the original root latitude
reference so the neighboring survey uses the same metric scale. The
original survey default remains unchanged. Negative wrapped tile pixel
indices at the antimeridian use a positive local remainder.

Once the existing mask reaches a cardinal edge, the prototype checks
gold and stable district-key duplication, obtains one bounded normal
survey, checks connected dry land across both survey margins (including
height and slope), then prepares a connected 1280-cell addition under
the existing 0.20 km² purchase rule. Other camp overlap aborts the
purchase. The original structure, cell numbering, bridge metadata,
mask and field are never rewritten. A new ordinary camp-shaped district
has zero starting supplies and population in this prototype. The
root-coordinate metadata is optional to legacy readers. The new
district is only staged; no actual slot is written.

The versioned transaction adapter requires a true atomic compare-and-swap
store, so concurrent purchase attempts on the same revision cannot both
commit. A failed save must leave the old game active. Tests use a fake
transactional store; production local/cloud storage is not yet connected.
Cancellation after an in-flight survey blocks the claim, but the existing
survey loader cannot abort already queued individual tile requests.

Current tests: four cardinal directions, high latitude and dateline
coordinate wrap, unchanged old saves and cells, full imported save
round-trip, exact one-time cost, missing land, boundary not reached,
insufficient funds, cancellation, source error, other-camp overlap,
stale stage, failed transaction and duplicate CAS. Synthetic flat and
wet fields only; no actual location or hardware guarantee.

Remaining before activation (and before closing issue #29):

- Connect the candidate to the real expansion UI and the existing
  recovery coordinator. Ensure all mutating gameplay and save switches
  participate in the same versioned transaction, including cross-tab
  and cloud acknowledgement/failure. Validate optional district metadata
  in imported saves, and explicitly design root removal and refund rules.
- Prove margin/coastal seam visual continuity with recorded real survey
  fixture; the current tests only use synthetic data. Verify overlapping
  non-axis-aligned holdings at high latitude with the root projection.
- Render promoted full-resolution terrain opaque and selectable. Extend
  context around the claimed set with no extra simulations. Preserve
  current camera/zoom, touch, old camp selection and old bridge landing.
- Implement shared boundary access/roads, and ensure active district
  economy has an intentional rule, not an independent free resource farm.
- Exercise the real entry point desktop/mobile, save/reload, failure/
  rollback, duplicate click and actual request bounds. Rebenchmark #17.

Until those steps are validated, the original playable square remains
the only playable square. Keep #29 open.
