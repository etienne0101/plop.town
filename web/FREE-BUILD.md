# Drawing in Plop Town

A stroke lives in terrain coordinates (one unit is 12.5 m). Filter pointer jitter in screen space, reduce the stroke, fit near-straight runs and round arcs, and recognize a near rectangle before subdividing. Close within 6 m or 8% of length. Square lengths and headings within 12% and 12 degrees. Alt bypasses inference. Frontage and detached placement are explicit. Reject invalid footprints before charging.

Store only committed corners in optional camp.free = {v: 1, lots: {index: [x0,z0,...,x3,z3]}}. The corresponding cells hold the existing inventory, type, profile and level state. Allocate stable indices after the last survey parcel, reuse holes and keep the survey and ground triangles intact. The adapter supplies shared edges, neighbours, entrances, road connections and the existing bilinear transform to architecture, traffic and the day worker. No migration of occupied parcels. The same planned corners feed preview and commit. History includes the corner records. Validate bounds and convexity on import.

Keep specialist water, project and bridge rules and costs. Treat tight turns, mixed old and new connections, accidental overlap, gaps after erasing, worker cache invalidation, pointer cancellation and very large strokes as high-risk cases. Bound drawing and GPU storage. Compare legacy fixtures, actual strokes and repeated days separately. Browser heap limits do not emulate unified memory or a slower GPU.

## Reproducing the checks

Run the checks in [the contribution guide](../CONTRIBUTING.md) from this directory. Run Vite on port 5180 and serve the local build with `npx vite preview --port 5198`. With Playwright installed, run the following commands separately.

```sh
node --test test/drawing.test.js
node scripts/freeDrawing.mjs
node scripts/placement.mjs
BUILD_PORT=5198 node scripts/drawingPerf.mjs
CPU_RATE=1.5 BUILD_PORT=5198 node scripts/drawingPerf.mjs
node scripts/townDay.mjs
```

Set PLAYWRIGHT_MODULE to the file path of an external installation if needed. SHOTS is an optional filename prefix for desktop and phone screenshots from freeDrawing. Both new browser scripts use isolated trial storage, block external requests and cap V8 old space at 512 MiB. CPU_RATE slows the main page during the calendar portion only.

Measure three different costs separately. The 300 m timings include stroke interpretation, conflict checks, pricing and writing the preview buffers. They exclude picking, DOM updates and rendering. Placement measures pointer release through scene submission. Calendar timings cover the synchronous click handler. Check the histories of both towns and require replies from the worker, including on the built site. None measures physical display latency.

## Boundaries

Free coordinates are optional in version 3 towns. Geometry uses convex bays. An edge shared with another bay can give a stepped foundation or a continuous roof. A new road can open a door on an earlier free bay. Garden paths use a rectangular parameter space warped around a loop. Monument foundations keep an oriented rectangular footprint.

Use the spatial index for additions. Rebuild it after a replacement or removal. Keep no more than 512 raw stroke samples and 16,384 free lots per town. Coalesce extra drawing groups after placement and flush them before recording the day. The final scene pass can still involve the whole town. The preview uses approximate roof heights. Specialist water structures keep survey coordinates. Redrawing a road replaces only a contiguous run of free segments of the same type.
