# Crossings between neighbouring districts

Refs #29. Design only, no code yet. It builds on the separate cardinal
districts described in [DISTRICT-PROMOTION-PROTOTYPE.md](DISTRICT-PROMOTION-PROTOTYPE.md).

## What the player gets

A street drawn to the edge of a district carries on in the claimed
neighbour. The two ends meet across the narrow seam between the two
surveys, the join is visible from both sides, and goods start moving
between the two districts as they do along an ordinary road between
towns. Older towns load and play exactly as before.

## Why not one shared grid

Each district keeps its own 145×145 field and its own lot mesh, with a
different seed and angle. Lot edges on either side of the seam do not
line up, and every saved cell is addressed by its lot index. Merging the
grids would renumber lots, so it would break the rule that existing
saves stay unchanged. Keeping districts separate and joining them at a
few points is the smallest step that keeps every address stable.

## Smallest design

1. **Saved data.** One optional game-level list, `crossings`, with
   entries `{a, ka, b, kb, id}`. `a` and `b` are camp indices, `ka` and
   `kb` are the lot keys of the street ends on each side, and `id` is the
   street type. A save without the list is valid and behaves as today.
   `removeCamp` filters and renumbers it like `roads`, and linked
   districts already cannot be deleted one by one.
2. **Validation.** Both camps share a district root and are cardinal
   neighbours. Both lots exist, lie on the facing edge, hold a street of
   type `id` and sit at most a few metres apart along the edge. `readSave`
   checks the list's shape like `roads`. The per-entry checks run in
   `migrate`, which every load goes through, including the local slot that
   skips full validation: an entry that fails is dropped with a notice,
   never the whole save.
3. **Drawing.** When the street tool ends on an edge lot that faces a
   claimed neighbour, the game looks up the nearest edge lot on the other
   side, checks that it is in the neighbour's playable mask, dry and empty
   or already the same street, and previews the join. Confirming writes
   one street cell into the neighbour's `cells`, one `crossings` entry
   and, if there is none yet, one entry in `roads` between the two camps.
   That entry is a real road: its `path` runs from one street end to the
   other in longitude and latitude and `km` is the seam length, because
   `gatesFor` in traffic.js, `fare` and `days` read both. The entry is
   marked as made by a crossing. Undo removes the street cell and the
   crossing, and removes the `roads` entry only if this crossing made it
   and no other crossing joins the same two districts. Cost is the usual street cost on each
   side, paid from each district's own stock.
4. **Display.** The roughly 40 m seam between the two surveys gets a
   short ribbon of the street type, drawn with the existing non-picking
   context layer. Nothing is added to the detailed construction mesh, so
   picking and performance in the active district do not change.
5. **Simulation.** Each district keeps its own simulation and stock.
   The `roads` link reuses the existing exchanges between towns, so the
   crossing has a gameplay effect without a shared simulation. Walkers
   and vehicles turn back at the edge for now.

## Older clients

A client from before this change ignores `crossings`. It still loads the
save, but if it deletes an unrelated town it does not renumber the list.
The new client's per-entry checks in `migrate` then drop the entries that
no longer match, so the risk is a lost join, never a broken save.

## Buildings

A building stays inside one district. Buildings on either side of the
seam can front the crossing street, so a row of houses reads as one
street from both sides. A single building that straddles the seam would
need a shared grid, which this design avoids. This changes the issue's
"Finished when" line and needs a maintainer decision.

## Checks for the implementation

- Unit tests: import with and without `crossings`, invalid entries
  dropped, renumbering after deleting an unrelated town, undo of a join.
- Browser script: extend `scripts/districtPromotion.mjs` to draw a street
  to the edge, join it, reload and check both sides.
- Responsiveness: one stroke at the seam in a town of more than 1,000
  plots, measured with `scripts/building.mjs`.
