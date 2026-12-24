# Landscapes and weather

In Weather, enable fog independently of precipitation. On phones open the overflow menu first. Distant haze controls atmospheric perspective. Ground fog starts at 5 m and can vary from 1 to 15 m. Density independently controls how much of the landscape the banks cover.

## Terrain

[Surface settings](src/surface.js) feed a shared fragment shader in [paving](src/paving.js). The [18 biomes](src/biomes.js) retain their own soils and trees. Mediterranean limestone and stepped pine outcrops, Breton granite, cold mountain rock, desert ridges and tropical lagoons share the same rendering path.

[Mediterranean formations](src/limestone.js) reserve nearby plots for scenery and invalidate 12-unit sectors. Construction takes priority. [Coasts](src/coast.js) use a 145 × 145 RG texture. Red smooths the water edge. Green encodes ocean classification and depths up to 18 m on seven bits. A nonnegative field.depth value overrides the estimate. Gentle slopes expose wet sand. Steep ones expose strata and rocks aligned with the terrain.

[Escarpments](src/escarpment.js) shape a copy of the elevation field on steep, unbuildable inland slopes. Ledges vary with the local slope and folded bedding. Rock shading follows the terrain across plot boundaries. Surveyed ice and high concave snowfields can produce ice tongues. The model is illustrative. It preserves the survey, buildable mask, neighbouring foundation samples and shoreline. These effects reuse the existing terrain triangles.

## Rivers

The survey keeps a 145 × 145 mask of wet cells. That mask decides where one may build and never changes. [True banks](src/shores.js) draw the same water from the polygons and centrelines of the map tiles, four samples to a cell, stored in `field.shores` as twentieths of a cell. Towns founded before this receive their outline on the next online visit. Without it, on generated land or offline, the mask is smoothed into rounded bends.

[Riverbeds](src/rivers.js) give the surface its height. Elevation data is noisy over water, so the level is fitted along each course: it only falls, lies level from bank to bank, stays flat on lakes and the sea and drops through visible rapids where the land does. The ground is carved to meet it with a low bank. [Currents](src/currents.js) then draw streaks that follow the flow, faster in the middle and white on steep reaches. They live in the animated layer, stop with reduced motion and never redraw the town.

Checked on tiles of the Seine at Les Andelys, the Loire, the Rhône, the Ardèche, the Arve, the Dordogne, a Norwegian fjord, the Kamo in Kyoto, the Mekong, the Nile, the Merced, Amsterdam and Cassis. The shape of the banks comes from OpenStreetMap through MapTiler. Colours, depth, speed and rapids are artistic interpretation.

## Canals

[Waterways](src/waterways.js) hold the rules and [canals](src/canals.js) the picture. Five sizes go from an irrigation ditch 2 m wide to a navigable canal 23 m wide. One rule explains them all: water only runs down. A canal takes the level of the river, lake or canal it touches. Out of reach of any water, a spring feeds its upper end. It keeps close to the ground, cuts no more than 2.5 to 7 m into rises, and stands level with the lower bank at most, give or take a metre or two beside a lock.

The sea feeds nothing. A canal drawn from the coast starts at a spring inland and comes down to sea level, through locks if boats use it. Where the coast is low enough, a navigable canal lets the sea in and lies still. Where the ground refuses, the stroke is dug as far as the water can go and the rest shows in red. The [side view](src/sideView.js) beside the pointer draws the ground, the water and the altitude of both ends in metres.

Ditches slope with the land. Navigable canals stay level between locks. Streets of the free plan cross both on a bridge, high enough for a boat on navigable ones, and may not stop over the water. Fields within 50 m of fresh water yield a quarter more. A navigable canal open to the sea is brackish and does not count.

Quays use local materials: brick around the North Sea, stone elsewhere. Lamps, bollards, benches, ladders, plane trees and moored barges stand on them. Verges carry tussocks, reeds and flowers from the biome. Moored boats, moving boats and tussocks are capped for a whole town. A town keeps `canals={"1":{k:"canal",p:[x,z,...]}}`, a list replaced at each edit because its lookup tables live as long as it does.

## Animation

- Horizon view preserves target and direction. [Auroras](src/sky.js) belong only on visible sky. Clouds move in world space. Lightning favours visible high points.
- [Fog](src/groundFog.js) combines surface depth with terrain height. Density falls up façades and rises over water.
- The soil blends across plot boundaries using a filtered 145 × 145 RGBA map. Grass is a world-space shader detail that fades with pixel footprint. The placement cursor bends the blades without a simulation loop.
- Close forest tiles add branch forks, crowns and shadows. Separate entry and exit thresholds keep the detail level stable. Run `node scripts/landscape.mjs` against the local dev server to compare stationary frames in Brittany.

## Weather, water and light

- [Natural weather](src/skies.js) follows a repeatable sequence of clear spells, cumulus, high or low clouds, fog, drizzle, showers and bright spells. Rain falls as snow in cold seasons. A light rainbow needs moist air, a sun that is up and gaps in the cloud.
- [Cumulus clouds](src/cumulus.js) are ray marched at a fraction of the resolution, ten times a second at most. They stay behind roofs in the sky. From above they keep to the edges of the view.
- [Weathered ground](src/weathered.js) darkens and shines when wet, collects puddles, then carries a snow cover whose depth the player chooses.
- [The compositor](src/compositor.js) keeps the finished town as colour and depth. Contact shadows, reflections in water and puddles, and clouds all read those two textures, so none of them redraws the town. Software renderers and machines that stay slow for four seconds keep the plain picture. The finished picture is never bent or displaced.

## Vegetation and farmland

[Fifteen grown trees](src/grown.js) carry most species: branches grown by [ez-tree](https://github.com/dgreenheck/ez-tree), photographed sprigs for leaves, and a light copy for the distance. [Nine rocks](src/boulders.js) come from [Poly Haven](https://polyhaven.com/license) scans and build the cliffs, outcrops and beaches. Their recipes, sources and portraits live in the [3D models registries](../3d-models-registries/README.md).

[Leaves, needles, fronds, grasses and crops](src/foliage.js) share twelve light shapes and one sheet of plants drawn when the first town opens. The wind moves the leaves and stalks themselves, never the picture. Reduced motion stops it. Broadleaved trees turn in the autumn of their hemisphere.

[Fields](src/fields.js) grow only where the player sows them from the Agriculture menu. The landscape never adds one on its own. Each region proposes its usual crops and hedges. Wheat, lavender and sunflowers stand between cypress hedges in the south of France and the northern Mediterranean. Rows of oaks border wheat, hay and maize elsewhere in Europe. Maize dominates in North America, with poplar windbreaks. Warm climates and other regions use a generic mix. Parcels, crop shares and hedges are an artistic interpretation and do not reproduce land use data.

## Edge of the land

[The land stands as a square model](src/diorama.js), cut on its four sides down to 125 m below its lowest ground or sea. The cut follows the real relief at the edge, shows its strata and the depth of the sea, and rests on a thick base. The landscape fills the whole square up to the cut, with its own trees, rocks and water. [A black and white wire grid](src/wireland.js) carries on the real elevation outside the square, then dissolves into a slight blur. The grid is a drawing, not extra building land.

[Tunnels](src/tunnels.js) descend in a cutting flush with the street, and their floor keeps the paving of the street that enters them.

## People

[The crowd](src/cast.js) uses animated characters baked by `scripts/cast.mjs` into `src/people.bin`. [The wardrobe](src/townsfolk.js) gives each person a model, colours, a hat or something to carry, always the same for the same person. At most 190 characters are drawn at once. Feet follow the paving, and the walk follows the distance covered.

The original models are by [Quaternius](https://quaternius.com/), published under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) and downloaded from Poly Pizza: [Animated Woman with a dress](https://poly.pizza/m/nIItLV9nxS), [Animated Woman with a blouse](https://poly.pizza/m/qJ2gsTUBHL), [Punk](https://poly.pizza/m/djXoqejw6w), [Business Man](https://poly.pizza/m/JFrLIKqvCH), [Farmer](https://poly.pizza/m/7pn3R6hPvE), [Hoodie Character](https://poly.pizza/m/gKLBoRsyKe) and [Casual Character](https://poly.pizza/m/kZ3DmIoGip). The queen, her bearers, hats and props are changes made for this game.

## Back gardens and lanes

[Each plot](src/plotLife.js) draws its garden from the number of its house: vegetable beds, a terrace or a lawn with a tree, and most often two of them. Sheds, washing lines, parasols, swings and paddling pools vary from one plot to the next. Nothing is stored in a save. A whole town shares 9,000 pieces and 140 garden trees.

[Lanes](src/backyards.js) run between gardens. Behind Montréal plexes they are wide enough for a cart, open on the street at each end, and carry board fences, gates, bins, poles and now and then a hockey net. Some keep a planted middle, an interpretation of the city's green alleys. Elsewhere a narrow gravel path separates two rows.

## Small surprises

[Balloons, snowmen and fireworks](src/delights.js) add at most three draw calls. Balloons fly on fine days, snowmen appear in deep snow on open ground beside streets.

## Regional audio

[Location rules](src/soundscape.js) filter the recording index before any clip request. Country and subdivision codes come from the town survey. Missing codes only allow generic sounds, geographic climate rules and narrow coordinate checks. The artistic interpretation of each filename lives in [soundCues.json](scripts/soundCues.json). Check voices by ear, especially for regional speech.

[The player](src/soundPlayer.js) requests at most two segments concurrently after a gesture. The browser can cache the compressed clips. The mixer holds at most four active sources, including fades. Distant views keep a single bed. Close views combine two or three beds with a passing sound. The scene is sampled every 350 ms from a local building index. For instance, a church requires 8 to 20 seconds of continuous presence. Bells and choir share a cooldown of at least 95 seconds after the clip. Construction effects use their own gain.

Normal development and CI use the prepared mono bank. To regenerate it, supply the complete original collection under `public/sounds/`, review the cue map, and run `python3 scripts/prepareSounds.py` with FFmpeg and libmp3lame available. The script deduplicates identical originals, measures integrated loudness and true peak on the encoded files, and writes a source manifest. The mixer targets -23 LUFS per track with a -2 dBTP ceiling before scene gain and bus compression. Vite splits independent 24 kHz frames into segments of at most 18.432 seconds. Run `node scripts/audio.mjs` with Playwright and the local server for delayed downloads, zoom, weather, focus, mute and placement checks.

[Existing CC0 credits](public/sounds/credits.txt) cover only rain.mp3, surf.mp3, voices.mp3 and wind.mp3. Additional source filenames in [the manifest](soundbank/catalog.json) identify the supplied recordings. Confirm permission and attribution for those sources before distribution.

## Historical rendering comparison

Coastal fortress and port, oblique view, zoom 0.44, 900 × 600 pixels, Three.js with SwiftShader.

| Metric | Before | After |
|---|---:|---:|
| Scene draws | 147 | 142 |
| Scene triangles | 56,910 | 56,490 |
| Clear overlay draws | 5 | 5 |
| Fog overlay draws | 6 | 5 |
| Fog overlay triangles | 11,214 | 4,030 |
| Dedicated fog geometry triangles | 7,184 | 0 |

Sky and fog share [colour and depth compositing](src/life.js). Noise and elevation textures use about 146 KiB raw, allocated on demand and released on exit.

## Regional architecture and farming

The built-in palettes and procedural meshes are original GPL-3.0-only artwork. They interpret visual references such as the striped towers of the Iroise coast, Baltic brick towers, Norwegian timber gables, Maghrebi horseshoe arches and shaded earthen houses in the West African savanna. These are broad suggestions, not surveys or replicas of individual buildings. Style selection uses the existing regional outlines, local reference points and hand-authored climate zones. The harbour tower and local stone palette are fallbacks. A player can choose another building style in Game settings.

Ports and marinas use the same twelve tower profiles by coastline. Each main port keeps one beacon regardless of its extensions. Its height grows with capacity. Pier geometry and shipping channels stay independent of the appearance of the beacon.

The same regional outlines and workshop colours inform harbour buildings, universities, schools and libraries. Original GPL-3.0-only designs interpret the terraced courtyard galleries of northern Morocco, the tiled campaniles of the Mediterranean coast and steep timber gables in western Norway. The reference scenes use Tangier, Marseille, Bergen and Brest on the same synthetic waterfront. The generic port and classical college are the fallback. Player-selected palettes still apply to existing towns.

The same snow uniform covers garden beds and pasture ground while leaving garden water visible. The six herd choices affect the animals only. A local herd follows the land: goats in deserts and dry scrub, white sheep on slopes, steppe and tundra, cattle on temperate plains. The ground, the shelter and the fences follow too. A meadow keeps its hedges and ditches, a hillside has one light fence around large enclosures, a dry farm has low lines of loose stones. This is an artistic reading of common grazing systems, not a survey.

`src/herds.js` moves the animals. Each flock strolls over its own group of plots, there and back, and every animal keeps its place in it. The position depends only on a clock, so nothing is stored in a save. At most 140 animals in view are drawn, in two instanced batches. They stand still with reduced motion or when the town is paused, and lie down at night.

 New vineyards use a broad climate, altitude and latitude filter which excludes Norway. Existing estates keep their harvest.

The Pacific coast from northern California to British Columbia has its own rainforest of Douglas fir, spruce, fir and maple. Its cedar lodges are an interpretation of West Coast timber houses, with exposed trusses, large panes and fieldstone chimneys. Four gable designs alternate. Attic lights elsewhere are round, arched, paned or louvred.

Dunes form one continuous sheet per sand sea (`src/landforms.js`). Crests follow the local wind, wander, fork and die out, with a long windward slope and a sharper slip face. Wide open ergs carry the tallest ones, and the back of a sandy beach gets low foredunes. Dry regions also receive a few large rock towers, stepped or rounded, each with its own plan. On a steep coast the shoreline is followed by a single stratified wall with buttresses, gullies and a grassy lip. The palette follows the local rock: chalk, pink granite, basalt or grey stone. These forms are artistic interpretations of the existing soil, water, wind and height fields. They are decorative and yield to construction. They never change the survey elevation or the water mask.
