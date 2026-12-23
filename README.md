# Plop Town

**A laid-back city builder for map lovers. Free and open source.**

Choose a place on Earth and build at your own pace. Follow a river with a winding street, put a café on the corner, then sit back and watch the rain. No scores, deadlines or paywalls.

[Play in your browser](https://plop.town/) · [How to play](https://plop.town/guide/) · [Guide en français](https://plop.town/fr/) · [Contribute](CONTRIBUTING.md)

![Sailboats and a lighthouse in front of the terracotta roofs of Cassis](screenshots/web/cassis-marina.webp)

*The marina at Cassis, built in Plop Town.*

## From Brittany to Provence

| Snow settling on a square in northern Brittany | Evening light on the amphitheatre in Cassis |
| --- | --- |
| ![Snow on slate roofs and the trees around a fountain](screenshots/web/brittany-snow.webp) | ![The cathedral, arcades and amphitheatre at sunset](screenshots/web/cassis-evening.webp) |

These towns were built by a player. The landscape comes from map data, while the streets and buildings reflect the player's choices.

![The coast near Cassis as a square model: hills, calanque and sea, cut to show the rock below](screenshots/web/cassis-model.webp)

*The land you choose stands on the table like a model, with its real relief, local trees and a cut through the rock and the sea. Map data © MapTiler and OpenStreetMap contributors.*

## Contribute a local detail

AI makes it easier than ever to build a game and put it up for sale. I’d rather see what happens if a bunch of us put that effort into one game we can all play for free.

I know what a street in my neighbourhood looks like after it rains. You might know how houses sit on a hillside in your hometown, or how fishing boats move in a sheltered bay. Imagine putting all those little observations on the same map.

You can start with a photo you took, a sketch, a bug report or a few lines of code. Tell us where the detail belongs and what a player would notice.

## Catalogue of styles

| Porto | Montréal | Gdańsk |
| --- | --- | --- |
| [![Five narrow tiled houses](3d-models-registries/architecture/styles/porto/front.svg)](3d-models-registries/architecture/styles/porto/README.md) | [![Five brick plexes with outside stairs](3d-models-registries/architecture/styles/montreal/front.svg)](3d-models-registries/architecture/styles/montreal/README.md) | [![Five gabled merchant houses](3d-models-registries/architecture/styles/gdansk/front.svg)](3d-models-registries/architecture/styles/gdansk/README.md) |

68 regional styles, each with its street and yard fronts, roofs, sections, five variants, a PDF plate and a map. Browse [the catalogue](3d-models-registries/README.md) or [the wiki, region by region](3d-models-registries/architecture.md). The same data draws the game, so correcting a style there corrects it for every player.

## What can I build?

- **On a real map** Choose a stretch of the Loire, a bend in the St Lawrence or a place you know. Shape your streets around slopes and riverbanks.
- **Along the water** Dig a ditch between two fields or a canal lined with quays. Water runs downhill, locks climb the slopes and streets cross on stone bridges.
- **On generated terrain** Start with a bay, a plain or rolling hills. Try a different regional style without signing up.
- **In the workshop** Sketch a courtyard, compare rooflines or place a cathedral without changing your saved game.

Plop Town is a single-player 3D browser game in English and French. It uses MapLibre GL JS for the globe and Three.js for the town, with data from OpenStreetMap, MapTiler and Natural Earth.

[Report a bug](https://github.com/etienne0101/plop.town/issues/new) · [Suggest a regional detail](https://github.com/etienne0101/plop.town/issues/new) · [Read the design principles](AGENTS.md)

## Run locally

With Node 22.12 or later, run the following from the repository root.

```sh
cd web
npm ci
npm run dev -- --port 5180 --strictPort
```

Open [localhost](http://127.0.0.1:5180/). Use [generated terrain](http://127.0.0.1:5180/?local) to skip the globe. On a configured Mac, the launcher is `Plop Town Web.command`. Browser saves are specific to the site and browser profile. Export a JSON copy to move a game.

## Help shape the game

A better animation, a regional building detail or a simpler gesture is a welcome contribution. Read [the design principles](AGENTS.md) and [the testing guide](CONTRIBUTING.md).

## License

Original Plop Town source code is licensed under the [GNU General Public License, version 3 only](LICENSE) (GPL-3.0-only). If you distribute a modified build, make the corresponding source available under the same license and preserve the required notices.

Third-party libraries, map data, imagery and services retain their respective licenses and terms. See the [web data credits](web/README.md#landscape-and-data) and [terrain provider credits](game/atlas/CREDITS.md). The code license does not grant access to any hosted service or API key.

## Earlier Mac prototype

Open `game/project.godot` in Godot 4.5.1 or use `Launch.command` with a local copy of the engine in `.runtime/Godot.app`. This version has separate saves. Select a group, choose a site and try the [15 plans](screenshots/workshop/layouts.html). Rotate a row with R, rotate the camera with Q/E, toggle overhead view with V and return with Escape. Left-click to build up to six levels and right-click to remove a level. Adjoining roofs, courtyards and terraces respond to the footprint. The prototype has no simulated economy or weather.

Its orthographic globe uses [Natural Earth](https://www.naturalearthdata.com/) public-domain data and resampled [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) from AWS. See [provider credits](game/atlas/CREDITS.md). Global heights are approximate up to 85° latitude. The Po, St Lawrence and Nile presets use zoom 12 terrain with terraced 5 m plots. Other workshops use flat ground.

To regenerate this atlas, extract Natural Earth NE2_50M_SR_W and 1:10m land, lakes and rivers_lake_centerlines alongside all 256 Terrarium tiles named 4-X-Y.png. Run `python3 tools/atlas.py DIRECTORY` with NumPy and Pillow. Keep the four local zoom 12 tiles in game/atlas. For the Mac smoke test create /private/tmp/mzdata and run `.runtime/Godot.app/Contents/MacOS/Godot --path game --quit-after 200 -- --test`. Expect MAPZERO TEST OK and no script errors.
