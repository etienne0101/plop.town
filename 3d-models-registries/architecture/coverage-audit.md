# Architecture coverage audit

This is a game catalogue, not a survey of historic buildings. The 73 models are artistic interpretations of the written references in their own fiches. The country groups and neighborhood lists in [recommendations.json](recommendations.json) rank plausible regional or climatic analogues. They do not assert that every model occurs in every settlement. Where there is no local model, the neutral stone-and-wood house is an honest fallback rather than a random foreign style.

## Geographic source and limitations

- The already bundled Natural Earth 1:10m administrative boundaries are used for 679 country or subdivision codes. The original file is unchanged.
- Natural Earth 5.1.2, 1:50m [admin-0 map units](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/) supply 246 country and territory codes. Map units distinguish overseas France, Caribbean Netherlands and other separate geographic areas. [Terms of use](https://www.naturalearthdata.com/about/terms-of-use/): public domain. Exact [source file](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_map_units.geojson), SHA-256 `b8d421aca6e9e08e8cdf09cc26af111cc3e0deba4fe915611d58ade71e8a4db0`.
- 3,000 existing shells included eight invalid individual polygons and ten invalid combined regional MultiPolygons. The generator repairs invalid geometry, unions overlapping shells, quantizes to 0.001 degrees and stores representative interior points. Result: 2,998 fine contours and 1,509 coarse country contours. All 3,145 derived GeoJSON features are nonempty and valid under Shapely 2.1.2 (73 nonempty style collections). Exterior-only rings omit interior holes; smaller overlapping enclaves have priority. The simplified boundaries are indicative, not legal cadastral or geopolitical boundaries. Four map features without assigned usable ISO codes (Somaliland, Northern Cyprus, Siachen Glacier and Antarctica) are not assigned fictitious codes. They fall back to a nearby known boundary or a neutral style.
- Exact fine polygons take precedence, then exact country polygons, then nearby coastlines. Overlap resolution uses the smaller bounding footprint and a stable code tie-break, not the input feature order. City radii are approximate overlays. Country fallback data is loaded only when no fine polygon contains the point. No new external geographic request is made during play.
- The [world overview](coverage.svg) colors the primary recommendations. Gray signifies a neutral default. The per-style GeoJSON maps include every ranked region where that style is suggested, even when the style is not first, with explicit rank and role. City circles and the Montréal rectangle are approximate local overrides; coastlines and administrative boundaries are not exclusive cultural boundaries. The overview is a regional summary, not a map of city-scale overrides. A country with finer subdivided coverage uses those finer contours in the catalogue; coarse country contours supplement other countries and gaps in the runtime.
- 127 country and territory codes have a curated regional group; 119 of the 246 map-unit codes do not. A few currently supported broad examples are themselves only analogues. Bangladesh, Georgia, Indonesia, much of Africa, Brazil, Australia and New Zealand, for example, do not yet have specific vernacular models. Earthen West African references are informed by the [UNESCO Djenné urban heritage atlas](https://whc.unesco.org/en/activities/1294), not extrapolated as an exact model for all Africa. The existing style fiches document the specific architectural references and source rights.

## Ranking and compatibility

The new architectural era 4 uses geographic sets, still keeping exact primary city and subdivision references when appropriate, with coherent regional alternatives. Earlier eras 1, 2 and 3 retain their original selectors and identifiers. No existing building, location, design or base style is changed by updating the construction palette. The game still offers manually chosen styles from other countries, custom workshop designs, and published designs. The existing town base architecture control is independent and explicitly says that changing it changes buildings which follow it.

Most places show two to five geographically recommended official choices. A place without a credible represented family intentionally shows one neutral option; saved active base styles and personal or published designs remain available. Players can add or remove built-in options for each town, cannot remove the last one, and can reset to the recommended list. Changes are stored in the town save, apply to future construction, and do not overwrite previously placed style IDs.

## Reproduction

From the repository root:

```sh
curl -fsSL https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_map_units.geojson -o /tmp/ne50-map-units.json
cd web
python -m pip install shapely==2.1.2
python scripts/architectureContours.py /tmp/ne50-map-units.json
node scripts/local-regions.mjs
cd ..
node 3d-models-registries/scripts/build.mjs
cd web
node --test test/architectureRegions.test.js
npm test
```

For full geometry validation, `python scripts/auditArchitectureContours.py` checks all 73 GeoJSON collections with Shapely. The browser integration script `scripts/architectureSettings.mjs` exercises an actual disposable town on desktop and touch viewports. It checks native checkboxes, adds one style, removes the regional styles, verifies a new house uses the selected style, verifies earlier houses and the town base remain unchanged, reloads, and restores defaults. No login or third-party request is used.

Normal fine lookup is 326 KB gzip (previous 295 KB), a 31 KB increase. The optional country lookup is 223 KB gzip. A local Node sample of 500 representative searches and rankings took about 151 ms, roughly 0.3 ms per query; this is not a real-device performance claim. Geometry and house models are unchanged, and no geographic lookup occurs per rendered frame.
