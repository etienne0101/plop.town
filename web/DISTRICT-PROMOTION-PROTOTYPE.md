# Separate playable cardinal districts

Refs #29 and #31. First playable extension, with separate active districts
rather than a continuous multi-district simulation.

From Management > Gameplay, directional Unlock buttons appear when the
current playable mask reaches an eligible boundary. Unlocking costs the
existing 0.20 km² expansion price and moves up to 60 wood, 30 stone and
10 bricks from the existing town's stock to the new district. It does not
create free supplies or settlers. The source must have a dry traversable
seam and sufficient connected land on the new full-resolution survey.
There is no extra map provider and no payment API.

The purchased district opens as a regular playable town, with its own
full-resolution field, lots and existing gameplay tools. The previous
town is accessible from Management. The terrain context of the active
town omits any claimed neighboring square from the transparent ring and
renders it opaque using its actual saved height and water samples. The
active tile remains the only detailed construction mesh; the peripheral
opaque tile is a non-picking overview. A player chooses another
district in Management to construct there. The next 3×3 overview is
centered on the selected district. A single-width street that reaches
the edge is paved up to the cut, and the neighbouring district shows a
faint start where it can continue; once both sides have one, they meet on
the seam. Each district keeps its own lots, so buildings stay on one side.
Simulation and inventories are per district.

The original 145×145 grid, terrain, cell indices, structures, bridge
landings and mask are unchanged. Only optional version-1 district
metadata and the agreed cost/transfer are added to the old camp;
a regular camp-shaped record is appended without renumbering. Metadata
keys validate on imported files; older files without them remain valid.
Linked district deletion is blocked until group deletion/refund semantics
are designed.

The normal save-slot write happens before the in-memory purchase, using
the existing raw/compact failure guards. Current-version game tabs take
an origin-wide exclusive Web Lock for their writable lifetime, including
ordinary autosave, import, cloud restore and recovery. Other tabs remain
readable and queue for ownership; after ownership moves, the byte-level
stale guard rejects a snapshot from before the successful purchase.
This is not a guarantee against an older non-cooperating client racing
the storage API, but the existing stale and preserved-copy safeguards
continue to apply. The purchase compares a gameplay revision (excluding
only the volatile visual clock) after the asynchronous survey. Source
traffic pauses during the survey. Browsers without Web Locks retain
legacy ordinary saves, but promotion explicitly refuses without cost.
Local storage and remote cloud checkpoint are not one transaction;
upload uses the existing cloud mechanism. A canceled, stale, failed or
quota-blocked purchase does not change current game or deduct gold.
Cancellation after an in-flight survey blocks the claim, although
already queued tile requests may finish.

The existing survey's geographic sampling uses the root latitude and
Web Mercator alignment for districts, unchanged for legacy camps. The
normal survey reuses existing tile metadata and cache. The context uses
the existing lazy wide survey centered on the selected district; it
does not process nine simulations. Negative wrapped tile pixel indices
at the antimeridian use a positive local remainder.

## Verification

Run from web: `node --test test/districtPromotion.test.js test/seam.test.js test/terrainContext.test.js`.
The browser script `scripts/districtPromotion.mjs` uses actual local
game controls with synthetic atlas responses, without a real API key.
Start Vite, set PORT, CHROMIUM, and optionally MOBILE=1 and SHOT.
The nontrial script `scripts/districtSaveOwnership.mjs` exercises real shared localStorage and a second tab. The existing mocked cloud script with DISTRICT_RESTORE_ONLY=1 verifies private cloud district metadata and reload.

The promotion script checks rejected atlas requests, rejected local/compact storage,
successful purchase, one house construction, opaque adjacent territory,
switching districts and reload. The unit fixture includes four cardinal
directions, dateline coordinate wrap, previous save/bridge/building
preservation, failed and duplicate transaction, and cancellation.
Synthetic data is not evidence of visual fidelity at a particular
real-world location, nor is emulation a physical phone benchmark.

## Remaining scope

Shared simulation, inventories and trade along a seam street are not
part of this. Towns can still be linked by an ordinary road between towns.
A production real-world coastline and device check remains necessary,
including steep relief and opposing sea edges. The current separate
active district approach is explicitly described in the game UI.
