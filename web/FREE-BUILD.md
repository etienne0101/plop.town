# Drawing in Plop Town

## Try it

Start a trial with `/?essai&lang=en` or `/?essai&lang=fr`. The town uses session storage. Drag with one finger or the left button. Release to build. A second finger cancels construction and lets you pan, turn and zoom. Explore, the middle button or Space plus drag moves the map. Alt bypasses most fitting.

- Draw a bowed square or four separate sides with House. Hover inside the court to reveal its garden button. Choose individual gardens or a shared forecourt. Switch the shape between square and round if there is room. Touch screens show the button without hover.
- Two or three glass buttons offer the layouts of a court or a leftover corner. Hover or focus one to see it in place, then click to keep it. Undo brings the buttons back. The handles of planted corners appear with the navigation arrow, so they never catch a building click.
- Tap House on the sharp ground of a crossing with four or more streets to place a corner building with a narrow prow.
- Draw a street across a row of houses. The preview shows which plots shrink and which disappear before you accept.
- Start on a roof. Stay on roofs to raise the selected bays or leave the building to draw a wing. Detached placement is explicit. A tap in an empty original parcel in a dense old town can recover that parcel.
- Drag a rectangle for formal gardens, natural spaces, kitchen gardens, vineyards, pastures, flower or wooden decks and pedestrian plaza projects. Near a kerb or building the outline adjusts to the available land. Hold Alt for an unfitted rectangle. A low hedge, drainage channel and gate mark each continuous street or building frontage. A wall between two points on the same curved kerb can follow the bend.
- With a path, pedestrian street, Roman road, avenue or cycleway selected, switch on Square. Tap on open ground beside a street. Each tap adds one paved pedestrian bay at the pedestrian rate. Adjacent bays share a kerb. Cafés, bars and restaurants furnish tables for guests. Flags between facing buildings give way to strings of lights at night, including over boulevards.
- Select a street type. Tap near a street to open a square. An empty tap does nothing. Retrace to replace a run. A second parallel stroke less than one unit away opens a square, except when it follows the centre line closely enough to replace it. A slightly wider gap suggests an offset.
- Bring five or more streets, cycleways or boulevards to a common centre. Hover there with Streets or Explore and drag the glass handle. Read the diameter and lane count while dragging. A radius of 1.6 terrain units (20 m) gives two lanes. Smaller circles have one. Buildings and the water mask limit the outer kerb. The island and traffic paths share the same dimensions.
- Draw houses along the shore or a short distance into shallow water. Stone paving follows the outside edge, with timber steps and a small landing on wide water. An unsupported building far offshore is refused. Try a street across a river and a quay from land out to sea.
- On a steep slope, draw across the fall line or let the gold route form hairpins. Resume at the rounded end to continue downhill. The cut has a level cross section, stone retaining faces and timber rails on the exposed side. Pause and move the end back to shorten the last leg.
- Draw over a ridge. Choose Tunnel after release to accept the underground section between the marked portals. Choose Over the hill where both are possible. Cancel leaves the terrain untouched. For a shallow ridge, select Tunnel beside Bridge before drawing. An open slope needs a surface route.
- Tap in Detached mode away from a street to align a farmhouse with the contour. A gold access path can reach a nearby street. It is separately priced and can be declined.
- Undo returns to a distinct, safe raw stroke when available and then removes it. Costs follow the active version. A rejected or identical raw version never becomes a phantom history step. A tunnel requires a separate tap. Undo restores its unbuilt preview while the same tool is active.

## Input and geometry

One terrain unit is 12.5 m. The resolver compares feasible interpretations using distance, regularity, continuity with the last preview, obstruction and cost. A higher score can skip less likely work only if the discarded candidate cannot win. Open and closed strokes are sampled independently of event rate. Closure uses the larger of one unit and 8% of length, with extra tolerance once closed. For a bowed court, compare the four turns with a fitted circle. For an enclosed street block, sample all four kerbs before shifting the walls. A preview uses the same planned corners as placement. Red marks the blocked section. A whole street must fit before any lot is committed.

Store only committed corners in optional camp.free = {v: 1, lots: {index: [x0,z0,...,x3,z3]}}. The corresponding cells hold the existing inventory, type, profile and level state. Allocate stable indices after the last survey parcel, reuse holes and keep the survey and ground triangles intact. The adapter supplies shared edges, neighbours, entrances, road connections and the existing bilinear transform to architecture, traffic and the day worker. No migration of occupied parcels. The same planned corners feed preview and commit. History includes the corner records. Validate bounds and convexity on import.

Keep specialist water, project and bridge rules and costs. Treat tight turns, mixed old and new connections, accidental overlap, gaps after erasing, worker cache invalidation, pointer cancellation and very large strokes as high-risk cases. Bound drawing and GPU storage. Compare legacy fixtures, actual strokes and repeated days separately. Browser heap limits do not emulate unified memory or a slower GPU.

## Rearranging a block

A street that meets ordinary buildings becomes a proposal. `src/recompose.js` slides the two corners of each facade back along its side walls, turning the wall to follow the new kerb, and moves the shared corner of a neighbour by the same amount. A plot that would lose its usable width disappears. Floors, shops and residents stay with the plots that remain. Castles, estates, districts and bridges never give way, and a proposal touches ten buildings at most. Undo restores the plots and shows the proposal again.

## Leftover corners

`src/pockets.js` rolls a disc of about 9 m over the free ground. Whatever it cannot reach becomes a planted pocket, so its edge follows kerbs and walls and its open side ends in a curve. Pockets are drawn only. They take no plot, and building there recomputes them. The town is split into tiles of 50 m and only tiles with changed neighbours are surveyed again, over several frames in a large town. A choice is saved in `yards` under the position of the pocket.

Each arm of a crossing opens onto the ring with a rounded kerb (`src/flares.js`). Two arms at a sharp angle share a rounded nose.

## Junction clearance

A new arm can start or end on the outer kerb of an island. A tap there adjusts the existing square. The common layout in `roundabouts.js` reserves the outside kerbs before it gives each handle its maximum radius. If an old save specifies conflicting radii, resolve the busiest junctions first, then the largest remaining square. Reduce or hide a conflicting circle without deleting its stored radius. Rendering, traffic, furniture and the handles use this layout. A smaller radius can make room for a neighbouring circle again.

## Touch design notes

We use a 28 CSS pixel capture target for the touch magnet subject to the terrain cap, 48 pixel controls on the map for coarse pointers, and a 44 pixel minimum in the tested mobile dock. These are game choices. The [W3C minimum target size guidance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) describes the minimum and spacing exceptions.

[Pointer cancellation](https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation.html) informed release to commit, a cancelled resize restoring the original radius and the second finger discarding a stroke. [Dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) informed point placement and tap to grow a square. The radius handle also accepts keyboard activation. Verify physical touch precision, assistive technology and trackpad detection separately.

## Street names

Use the nearby map vector tiles once available. Prefer a match along the full stroke to an unrelated nearby label. Otherwise choose an unused local name. Adjacent blocks can continue the same name for about four blocks. Rings and manually opened squares prefer the nearest available real square. The save retains names and their local script. Turning off local script selects an alternative if provided. Missing tiles never prevent building.

**Noms de rues.** Le jeu compare le tracé complet aux rues du fond de carte. Sans correspondance, il choisit le nom disponible le plus proche. Une rue peut garder son nom sur environ quatre îlots. Les boucles et les places reprennent de préférence le nom d’une place réelle voisine. La sauvegarde conserve les noms et l’écriture locale. Le réglage de langue permet de privilégier une autre écriture si elle existe. Sans données, on peut toujours construire.

## Reproducing the checks

Run the checks in [the contribution guide](../CONTRIBUTING.md) from this directory. Run Vite on port 5180 and serve the local build with `npx vite preview --port 5198`. With Playwright installed, run the following commands separately.

```sh
node --test test/drawing.test.js test/intent.test.js test/streetnet.test.js
node scripts/freeDrawing.mjs
node scripts/junctions.mjs
node scripts/relief.mjs
node scripts/placement.mjs
BUILD_PORT=5198 node scripts/drawingPerf.mjs
CPU_RATE=1.5 BUILD_PORT=5198 node scripts/drawingPerf.mjs
node scripts/townDay.mjs
```

Set PLAYWRIGHT_MODULE to the file path of an external installation if needed. SHOTS is an optional filename prefix for desktop and phone screenshots from freeDrawing. The browser scenarios use isolated trial storage and block external requests. The drawing and timing harnesses cap V8 old space at 512 MiB. CPU_RATE slows the main page during the calendar portion only.

Measure three different costs separately. The 300 m timings include stroke interpretation, conflict checks, pricing and writing the preview buffers. They exclude picking, DOM updates and rendering. Placement measures pointer release through scene submission. Calendar timings cover the synchronous click handler. Check the histories of both towns and require replies from the worker, including on the built site. None measures physical display latency.

## Replaying gestures

The automated cases in `test/intent.test.js` cover 525 dead-end approaches, 63 gesture and terrain combinations, 42 radial junctions and four diameters through one centre. The street suite checks 2,664 end adjustments, 20 downhill extensions and the positions of timber rails in both slope directions. The browser suite reopens a town with three conflicting roundabout sizes, draws and shortens a downhill continuation and accepts or declines tunnels. The traces are synthetic. The North Finistère replay uses the original Brittany height field and mask. It checks 1,395 dry approaches on two axes and extends a descent to the valley floor without moving its first twenty bays. Keep the refusal rate for human drawings separate.

For an opt-in sample, use a fresh trial and call `mapzeroTest.recordStrokes('trackpad')` in its developer console. Use `'mouse'` or `'touch'` for those devices. Draw a short sequence of houses, shops or streets around the starting point without undo. Save the result of `JSON.stringify(mapzeroTest.takeStrokes())` locally. The hook collects up to 120 completed drags in memory and returns relative terrain points and tools. It never uploads a sample. Replay with `node scripts/replayStrokes.mjs file.json` to see partial placements and refusals on three terrains. The test does not reproduce the original town, navigation, roof picks or undo. Use `TRACES=/tmp/test- node scripts/freeDrawing.mjs` to exercise capture with synthetic browser events.

## Boundaries

Free coordinates are optional in version 3 towns. Geometry uses convex bays. An edge shared with another bay can give a stepped foundation or a continuous roof. A new road can open a door on an earlier free bay. Garden paths use a rectangular parameter space warped around a loop. Monument foundations keep an oriented rectangular footprint.

Use the spatial index for additions. Rebuild it after a replacement or removal. Keep no more than 512 raw stroke samples and 16,384 free lots per town. Coalesce extra drawing groups after placement and flush them before recording the day. The final scene pass can still involve the whole town. The preview uses approximate roof heights. Specialist water structures keep survey coordinates. A retrace can change the type of a contiguous run of free segments. Arbitrary cuts through occupied survey parcels, complex pointed blocks, steep banks and intersecting compounds still need visual review. Manual radius changes and the automatic waterfront use terrain samples, so a real coastline can differ from the synthetic fixture. No human gesture corpus, physical phone, Safari or lower-memory device was available for these checks.

## Castles and other large buildings

The first tap with a castle, fortress, manor, college or market lays a whole compound. A tap within about two and a half bays of one adds to it instead: the new part leaves from the nearest wall, runs to the pointer in whole square bays and takes the usual height of the parts around. A stroke from a castle draws a wing, a stroke along a side doubles it, and a wing that reaches a facing wall closes the court. Each part shares its corners with the last, so roofs and walls run on. A castle and a fortress can share a wall and keep their own roofs. Tap further away for a second building. Tap a part to raise it into a keep.

These buildings ignore the spacing option, which only concerns rows of houses. Older castles saved as separate parts can be extended too. Uneven ground splits a castle only past 8 m of difference in height, since a castle stands on high footings.

## Street edges and hillsides

A gable can reach the opposite kerb or party wall within one terrain unit. Project each side independently and reject a folded bay, a narrow frontage or a collision. Tapping a slit narrower than 6 m can enlarge an exposed bay in place. Its ID, occupants and stock remain unchanged. Drawing the street last can also refit exposed gables. The preview highlights the affected bay and undo restores both footprints. Shared corners, detached homes and waterfront aprons limit this adjustment. Shop rows meet the kerb without the residential front garden. Shop forecourts are off by default. Toggle them in the shop palette to change the local display for existing and new shops. No parcel or resource is reserved. The material is an artistic choice based on the selected architecture in `styles.js`: small setts in the Loire and Brittany, planks with board and log styles such as Nordic red or Alpine chalets. Other styles default to stone. No new external assets or data are used.

Hover with Wall to see one post. Drag from it to stretch the wall, then release. A tap alone leaves the land empty. Start or finish near an existing post to connect. Adjacent wall segments share a cross section at corners. A blocked stroke leaves no isolated fragments. Fortified walls still require guards.

A street or wall grazing a frontage can move sideways to clear the facade. The entire new strip is checked before placement. A short stroke across facing dead ends joins the actual end edges. A tap still offers a square.

The default planner looks for switchbacks on a climb. Choose Embankment to keep the axis of a hillside street. It can also finish a short route with fill when a turn would not fit. The model limits the direct grade and the height of fill separately. A horizontal section touches the high bank. Retaining stone and timber rails wrap the exposed edge and the end of the road. A cliff can still require another route.

Automatic crossings keep the survey IDs for the deck. The dry approaches are free street lots. A new street can leave either landing of a manual bridge in the direction of the deck. Check the connected component, the drawn corners and the cost across undo, redo and a save round trip.

Run `node scripts/streetscape.mjs` alongside the browser checks above. Set `SHOTS` to an existing directory with a trailing slash for captures. Use `SCENES=link,bend,shops,timber,wall,bridge,fill,block,refit` to focus on the street edges. The script uses simulated input for the streets, shops, navigation and refits. It prepares the estates, monuments, passages and gardens with the model before inspecting the rendered scenes. The clock test counts speed buttons separately from pause. The mobile dock target follows the [W3C enhanced target size guidance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html). The same control must remain usable when a road profile is visible.

## Construction menus

Choosing a category lists its tools with a drawing and a name. Choosing a tool folds the list onto a card with a larger drawing, the materials for one plot (missing ones in red, and in words) and the options. The heading of the card, or the category again, brings the list back. Starting to build from the list folds it too, and the tray fades while a stroke is in progress.

The drawings live in `src/previews.js`. They are SVG strings, not renders, so they cost no 3D work. `lookOf(style, center)` supplies the walls, roof, trim, roof shape, facade treatment, ground and trees of the town, workshop designs included. A new tool or option needs a case in `draw()`: `test/previews.test.js` checks every tool in every regional style.

Run the menus on six screens, in both languages, with touch and keyboard:

```sh
node scripts/menus.mjs
```
