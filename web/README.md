# Plop Town Web

[Play online](https://plop.town/) · [Run locally](../README.md) · [Rendering](LANDSCAPES.md) · [Drawing and streets](FREE-BUILD.md) · [Benchmarks](PERFORMANCES.md)

## Start and resume

A new game opens on the coast of North Finistère in **Bretagne Nord**. Choose **Explore the globe** on day one or use the globe icon beside the town name at any time. Open **My towns** to return to an existing town. To found another, select a region and then a site. Green marks building land in the proposed town. Blue marks plots where buildings require a raised foundation. Red marks unsuitable relief or occupied land. If a proposal fails, yellow shows gentle ground worth checking. **Try the marked spot** runs a fresh survey. The nearest local label in the surveyed tiles suggests an editable town name. Choose **Create town** to confirm a valid proposal once you have enough residents. The house tool is ready to use. New towns start with 1,200 wood, 800 stone, 300 bricks and no iron or gold by default. A shortage highlights **Next day**, which collects daily production. Scroll or pinch for a closer view. **Reset view** restores the whole globe. **Next day** advances all towns together. You can build for as long as you like between days. Slow, the default, runs one game minute each second, or 24 minutes per full day. Normal, Fast and Real time are also available. Only **Next day** advances the calendar and production.

The first day starts at 07:30 local solar time on 21 June, or 21 December for a first town in the southern hemisphere. All towns share a calendar. The sun, daylight hours and shadows depend on latitude and season using the [NOAA solar equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF). **Weather** shows sunrise and sunset for a clear horizon. Hills can hide the sun earlier. Choose **View horizon** to face the sun. Pause the clock and traffic with **P**, or switch off **Day and night cycle** in **Settings** to control the light manually.

The browser autosaves after actions and every five minutes. Reopen the same site in the same browser profile to resume. Localhost, production, private windows and other devices have separate storage. Use **General → Export game** to keep a copy. Settings for game rules do not create a portable save.

Use **Open a save** on the globe or in General to choose a previously exported Plop Town file. Only open trusted files. If you have towns, review the incoming day and names before confirming. The game initiates a backup download before replacing the local game. Keep a separate export if downloads are blocked. One town opens directly. With several towns, choose one from the list. Camera and language are local preferences. Towns contain their terrain and can reopen without the globe. A storage warning means the latest changes may only be in memory. Export before leaving.

## Playing without the globe

Choose **Create custom terrain** or visit `/?local`. Pick a country, architectural style, terrain and coastline. Local styles appear first. The game uses a representative region in the selected country for climate. The landscape is fictional. Generated towns cannot use surveyed cross-town routes.

If MapTiler rejects a key, reaches a quota or cannot load the initial style, generated terrain remains available. Retry later or open **Use my MapTiler key**. This option is also available in Settings on the custom terrain screen. Sign in on the [API keys page](https://cloud.maptiler.com/account/keys/), choose **New key**, restrict it to the playing origin and paste the public browser key. Never enter a service token. It stays in session storage and uses your own account quota. Forget it in Settings. The personal globe uses public vector and elevation tiles with a simplified style.

## Controls

| Gesture | Result |
|---|---|
| Left-click or drag | Build, add a compatible floor or draw |
| Right-drag | Cancel the stroke and rotate |
| G, then click or sweep | Erase without refunding building materials |
| Ctrl/Cmd + Z, Ctrl/Cmd + Shift + Z | Undo or redo the last gesture including cost |
| Arrow keys, A/D, +/− | Move, rotate and zoom |
| 1 to 5 | Buildings, streets, shops, gardens and monuments |
| 6 to 9 | Agriculture, services, production and canals |
| X, C, Q, T | Toggle point-to-point drawing, recenter, next district, town |
| P, F | Pause movement or display traffic |
| Walk button, or a street in navigation mode | Stroll behind the sedan chair. Arrows, WASD or ZQSD walk and turn, P throws petals, M lets the queen step down and walk in her heels, or climb back |
| Camera button | Make a postcard of the current view, on this device only |
| Star button | Launch fireworks. Night falls first if needed |
| Escape | Cancel selection, close an overlay or exit the workshop |

Drag to pan in exploration mode. Hold Space or Shift to pan during drawing. Two fingers cancel a stroke. On touchscreens use one finger to move in exploration mode and two to zoom and rotate. Open the overflow menu for tools. Undo retains up to 60 gestures in the current day. Changing towns, advancing time, validating logistics, editing rules or reloading clears that history.

## Custom architecture

In **Workshop → Style editor**, open **My styles** to search saved and regional styles or choose **Blank style**. Rotate the preview and use the floor buttons to check the silhouette at different heights. Preview floors are temporary. Houses support gable, hip, mansard and flat roofs. Enable **Dormers** for one centred dormer per exposed bay or select **Double dormers** for a pair. Each material limits brightness and saturation. Walls use the lightest minimum and a narrower colour range. Large cathedrals offer spires, square towers and lanterns. Other monuments have a limited palette.

**All buildings** starts checked. Clear it to adjust one building type. Only changed settings are overridden. Use **Restore shared settings** to remove those overrides. **Save style** writes the library to browser storage and updates any towns using the style. **Save and apply** also selects it in the current town. **Delete style** asks for confirmation and restores the local architecture in affected towns.

Use **+** beside **Variant** to copy the active variant with a small colour shift. Each style has up to five variants including the first. The first plot of each connected building selects its variant deterministically. A newly placed building does not change its colours at each redraw.

**District renown** uses the mean of nearby housing, trade and tourism appeal before traffic adjustments. The three ranges are 0 to 34, 35 to 59 and 60 to 100. Select a range to override automatic changes to the roof pitch, paint, doors, shutters, windows and lintels. Inspect the distribution in **Town stats → Renown**. These changes are cosmetic.

Draw an optional perimeter in **Choose a region**. Close the outline, then add another if needed. One style supports up to ten independent polygons of 128 points each. New sites suggest the most recently saved match at the site centre. A style without regions remains available manually. The offline map supplements the existing regional data with [Natural Earth Admin 0 countries, 1:50m](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/) in the public domain. To rebuild this layer, run `node scripts/regionCoverage.mjs ne_50m_admin_0_countries.geojson` using the [source GeoJSON](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson). The configured atlas adds detail online.

Styles stay in the browser with the game. A game without a style library exports as JSON. A library adds a ZIP containing `game.json`, a JSON record per style and a matching GeoJSON FeatureCollection in `styles/`. Open the ZIP through **General → Open a save**. If the archive module is unavailable, the game can still export one JSON file with the library embedded.

## Building and workshop

Try a house and a quarry, then advance two days for brickmaking. Production chains include timber, iron and gold. Houses expand capacity and schools accelerate growth. The first expansion normally takes 18 people across towns. Settings can change reserves, costs and prerequisites. A free prerequisite alone does not remove costs.

The workshop is a separate model. Select a plan and style, add or remove floors, compare garden or monument footprints, then use **Return to game** or Escape. In a town, changing the architecture in Settings applies to every building that follows the town style.

A town can mix several styles. Pick a building, then choose one of the local styles under **Architecture**. The first one follows the town. **Style by area** gives a style to existing buildings: circle them with a glowing outline, choose a style, then apply. Undo takes it back in one step. Enable **Unlock every architectural style in the building menu** in Settings to reach the other regions.

Use **Gardens** for decks and natural spaces. **Agriculture** groups kitchen gardens, pastures and vines. Grapes count toward the food harvest. The existing climate map and treeline give a broad planting range. Parish churches and abbeys use a country-level architectural default. Unmapped sites and the settings override keep these choices open. The roof forms and market stalls are original interpretations of the existing regional palettes, with no new external assets.

Under **Canals**, draw an irrigation ditch, a small irrigation canal or one of three navigable canals. Start from a river, a lake or another canal to draw its water, or anywhere else to open a spring. A canal drawn from the sea runs down to it. The preview names the source, counts the locks and shows the altitude from the side. Right-click or use the eraser to fill a canal in. See [how water works](LANDSCAPES.md#canals).

Click for one footprint or drag a row, road or wall. Return to the start to form a courtyard. Trace back to shorten a stroke before release. Red marks blocked sections and gold shows an alternative. Hold Alt/Option to bypass alignment. Choose terraced or detached buildings per type. Redraw a section of a free street between two points on it to change its course. Use X for point-to-point input, then click the last point again or press Enter to finish. In this mode arrows move the cursor, Insert adds a point and Backspace removes one. Escape cancels. Select **Night** in Weather to follow evening visitors. A question mark above a guarded business explains how to shelter its entrance. The lane needs four consecutive street tiles with buildings on both sides and the business closing the end.

Matching plots share foundations and roofs. Try a 3 × 3 terrace and raise the perimeter to make a patio. A tall central column can become a turret. Use porch mode to draw through buildings. The default slope limit is 30%. A dry interior ledge next to building land can also support a building if the local height difference allows a basement. Downhill walls expose lower windows and entrances. This exception does not open the plot to roads or gardens. Manors and castles become available at 500 local inhabitants. Universities develop galleries and a central dome.

[University](../screenshots/web/university.jpg) · [Manor](../screenshots/web/manor.jpg) · [Castle](../screenshots/web/castle.jpg) · [Porch](../screenshots/web/archway.jpg)

## Streets, trade and neighbourhoods

Choose a street type and drag to build. Open Streets again to change type. A tap on a street opens a square. Five or more approaches form a roundabout. Hover over the centre and drag the glass handle to adjust its radius. Cycle paths use one plot and cycle boulevards use two. Covered pedestrian galleries can cross bridges. Stairways follow suitable dry slopes. A direct point-to-point road crossing can form a bridge when its ramps fit. A smaller street can pass through a ridge under a larger one if there is sufficient cover. End a stroke on the other street to create a junction. The game offers a tunnel when the slope and cover allow it. Crossings stay unnumbered. The manual bridge tool is still available. Gardens and monuments reserve their footprint and use staged resources.

Open the town name to review construction, architecture and territory. The territory overlay shows the current boundary. Additional land follows the selected direction where terrain and neighbouring towns allow it. Deleting a town also affects its links. Export first.

Open **Connections** with the ship button to link surveyed towns. Try two nearby Loire sites. Routes favour minor roads and tracks, avoid marked private roads and tunnels, and consider elevation. Nearby towns can establish natural paths and rowing crossings before roads exist. Ports support visitors and maritime deliveries. Use **Recalculate route** in the port panel to update an existing line. A route follows river and canal lines in the same map tiles when available, falling back to the water mask elsewhere. Accuracy varies with tile detail and distance. The save keeps the simplified route, with no tile data or animation index. Traffic and flow overlays show activity around shops, schools and homes.

Use the district menu to locate events or compare housing, retail, tourism and centrality. Suggestions highlight plots without placing anything automatically. Hover over reserves for daily production, trade, construction and exports. Statistics cover housing, food, visitors and supply. Outside ships can bring materials, provisions and tourists.

[Market square](../screenshots/web/market-hall.jpg) · [Traffic](../screenshots/web/traffic-flow.jpg) · [Harbour](../screenshots/web/harbour-promenade.jpg) · [Winter](../screenshots/web/snowy-night.jpg)

New shipping routes require continuous water. A river needs mapped banks with an estimated width of at least 12 m. Mapped canals can follow their centreline. The survey refines inland reaches to a grid of at most 10 m, with a 10 m tolerance at quays. Tile detail and errors in map data still affect accuracy. Offshore sections use a coarser grid. For very long inland routes, try an intermediate port.

The game samples terrain along the route roughly every 100 m. Overlapping reaches allow 4 m of elevation noise plus 2.5 m/km of fall on rivers or 12 m/km on canals to approximate locks. These are gameplay thresholds. Flat high lakes can still support local navigation. The globe tries to resurvey old lines, keeping their previous paths if the check fails. No external map data is required to reopen a saved town.


## Landscape and data

The first town uses the North Finistère landscape from a player-provided game export. `src/brittany.bin` stores one little-endian signed height in decimetres and one packed byte per grid cell. The byte holds ground (bits 0 to 3), cover (4 to 5), water (6) and buildable land (7). The parcel layout is preserved separately in `src/brittany.js`. Buildings, inventory and player progress are excluded. The sampled landscape derives from MapTiler and OpenStreetMap data. Check redistribution rights with the providers before publishing this asset. If the file cannot load, the game opens the globe or the custom terrain picker.

Surveyed plots use a 12.5 m sampling grid. The default target is about 1 km² of usable land. Water, steep slopes and short crossings shape the territory. Heights and vegetation are interpolated or simulated. This is an artistic interpretation and unsuitable for cadastral use. See [landscapes and weather](LANDSCAPES.md). Weather has separate controls for construction effects and ambient sound. Ambient sound starts after an interaction. The mix follows the camera, weather, nearby activity and regional voices. Set ambient volume to zero to stop audio downloads. Construction sounds are synthesized locally and have a separate volume setting.

New towns follow the smoothed bearings of shores, rivers and contours. Existing saves retain their original lots. A wider survey loads on demand to render distant scenery. It never changes the building mask. When tiles are unavailable the game extrapolates from the local terrain.

The Japanese palettes reuse original Plop Town code from commit 3737ba0 under the project license. Kyoto lattice windows, painted tin roofs in Hokkaido and red tiles in Okinawa are artistic interpretations. Latitude and Natural Earth boundaries provide the initial choice, which players can override in Game settings.

Turf roofs on some wooden homes in Norway and, more often, the Faroe Islands are an artistic interpretation of Nordic torvtak: a lower pitch, grass browning towards the eaves and a dark retaining board. The country code picks them, and players can choose another style in Game settings.

Steep thatched gassho roofs on about half of the machiya homes in the Hida mountains, and on some homes in other Japanese towns above 350 metres, are an artistic interpretation of the farmhouses of Shirakawa-go and Gokayama: a very steep gable, thatch greying towards the eaves and no chimney. Other Japanese homes keep their tiled roofs.

Painted front doors on most Irish homes and about half of Georgian brick homes are an artistic interpretation of Dublin doors and Irish village cottages: red, blue, green, yellow, plum, teal, orange or black, with darker panels and a brass knocker. Other homes keep natural wood doors.

Montréal has two styles of its own, chosen by default around the island and offered in the rest of Québec. They are an artistic interpretation of its duplexes and triplexes: orange, brown and buff brick with stone corners, straight, quarter-turn or half-turn iron stairs over a small front garden, dentilled cornices, and an alley side with long galleries, washing lines and spiral stairs. The greystone variant adds canted bays, slate mansards, dormers or turrets, and woodwork in one strong colour per house. The proportions come from general observation and player-provided photographs, not from a survey. New plexes stand on narrow plots about twice as deep as they are wide, with their long party walls between neighbours and a lane behind the gardens. Existing houses keep their plots. The photographs stay in the registry for reference and none is included in the game.

The [architecture registry](../3d-models-registries/architecture.md) is the source of truth for the 68 regional styles: walls, roofs, paints, doors, façade details, regions, cities and names. `src/registry.js` is compiled from it, so change `style.json` and run `node ../3d-models-registries/scripts/build.mjs`, never the compiled file. New towns within a listed city start with its own style. Older towns keep the style they had.

Other regions gain façade details in [facadeDetails](src/facadeDetails.js): louvred shutters, iron grilles and balconies, lattice bays, glazed tiles, carved window surrounds, flower boxes and climbing plants. Each property draws its own mix. These are interpretations of common regional features. A style without an entry keeps a plain cornice and lintels.

Map data © MapTiler and OpenStreetMap contributors. Set VITE_MAPTILER_STYLE in web/.env.local or GitHub Actions to a public MapTiler browser key. Legacy MapTiler style URLs also work. Only the key is read. The globe uses the local layers in src/globeStyle.json and the v4, contours-v2 and terrain-rgb-v2 tilesets. Rebuild after changing the key. Restrict browser keys by origin. The style is visible in network requests and built assets. Never commit a local build or credentials.

The region generator in scripts/regions.py simplifies [Natural Earth Admin 1](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/) into public/regions.json. Boundaries and coastal assignments can be off by several kilometres. Regional palettes draw on sources including [Basse-Zorn](https://www.cc-basse-zorn.fr/FR/Decouvrir/Patrimoine-historique/Maisons-alsaciennes-traditionnelles.html) and [La Prairie](https://cpcq.gouv.qc.ca/app/uploads/2020/06/SP-LaPrairie-06032015.pdf#page=44). A generic style covers missing regions.

## Development and privacy

Run `node scripts/waterways.mjs` for an optional live check with Playwright, the local Vite server on port 5180 and a configured MapTiler style. Set `PLAYWRIGHT_MODULE` for an external installation. This uses the map quota and stores no tiles. The checks cover Norwegian fjords, the Seine, the Vilaine, the Ourcq canal, a steep reach of the upper Rhône and separate water bodies at Cergy. They also insert measured gaps into copies of two real surveys. The normal test suite runs offline.

Build with `npm run build` before each deployment. Its postbuild step measures five fresh instances of the dense town after a warm-up and writes `dist/measurements.json` for the Technical tab. The mean covers model creation and retained memory. Browser frame pacing is measured separately on hardware. Full build size includes the report. Compressed size is rounded to the nearest kB.

Before Vite clears the output, the prebuild script collects the previous measurements. The chart keeps the last 25 builds including the current one. Clean CI and Cloudflare builds also request the latest public report. For a clean manual release, use `PLOP_RELEASE=1 npm run build`. Missing published reports leave only available local measurements. Compare results from the same platform, Node version and scene size.

Run `node scripts/workshop.mjs`, `node scripts/relief.mjs` and `node scripts/hillside.mjs` with Playwright and Vite on port 5180 for isolated editor, crossings, resource hints, hillside placement, map and ZIP import checks. Run tests and [budget checks](../CONTRIBUTING.md) before submitting a change. Use `/?essai` for an isolated tab session. Production uses worker.js and the generated dist directory including _headers. Static hosting alone cannot deliver basic page counts. Pushes to main deploy after the checks succeed. The production workflow uses the public Supabase Actions variables described in [the cloud guide](supabase/README.md). Check /version.json against the latest commit on main.

For a configured production game, basic page counts use a same-origin Cloudflare Worker. Each unlinked opening gets a fresh identifier and a coarse source. Players can turn off future counts in Settings. Players can copy a report. To configure [PostHog](https://posthog.com/docs/api/capture), set VITE_POSTHOG_TOKEN to the public project token and VITE_POSTHOG_REGION to eu or us, then rebuild. Explicit reports use bug_reported or feature_requested with message text, an independent random identifier, language and screen format.

Detailed gameplay measurement requires separate consent on the start screen or in Settings. Do Not Track, Global Privacy Control and trial sessions disable it. Withdrawal clears the random identifier and pending gameplay events. No session replay, automatic click recording, town names, mail, coordinates or save files are collected. See the [PostHog guide](ANALYTICS.md) for the event contract, checks, dashboard queries and PostHog AI prompts.

### Intercoastal navigation and daily charts

The optional `src/deuxMers.bin` contains centre lines derived from [IGN BD TOPO](https://www.data.gouv.fr/datasets/bd-topo-r), December 2026, [Open Licence 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). Run `python3 scripts/deuxMers.py` to query the four watercourses through the Géoplateforme WFS and rebuild the file. The script joins the Canal du Midi, Canal latéral à la Garonne and lower Garonne and simplifies the lines with a 2.5 m tolerance. The game assumes working locks. The sea approaches, lagoon and Gironde estuary still use the water survey. The route is intended only for gameplay.

Population and activity record completed game days. Connections count daily departures in both directions separately for land and water, with totals for goods and passengers. Zero-traffic days take no space in the link archive. Existing saves start at the earliest retained observation. The browser computes offscreen activity in a worker and finishes outstanding samples before export. Run `node scripts/townDay.mjs` against the local development server to check floor upgrades, day changes, saved samples, connections and style controls in an isolated trial session. Set `LIVE_MAP=1` to allow map tiles.
