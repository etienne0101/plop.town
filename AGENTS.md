# Plop Town

These instructions apply to people and coding agents across this repository. The main game lives in `web/`. The Godot prototype in `game/` is independent. Write repository documentation, issues, PRs, comments and new test descriptions in English. Keep both English and French available to players.

Use Plop Town as the display name, plop.town as the public domain and etienne0101/plop.town as the GitHub repository. Keep legacy storage keys compatible. Avoid em dashes in all project copy.

## Build for pleasure

A player should be able to spend ten minutes arranging a square, watch the rain, then come back months later without a penalty.

- Keep the game single-player, free and playable in a browser. No paywalls, paid advantages, mandatory accounts, compulsory leaderboards, wins or losses. Multiplayer is out of scope.
- Let the player advance time. Avoid daily chores, deadlines and penalties for being away. Keep saved camps and generated terrain playable when map services fail.
- Explain the interesting choice a new rule creates. Prefer a visible detail when it delivers the same pleasure. During rain, walkers could shelter under arcades without making players manage a moisture meter.
- Preserve free drawing, the workshop, undo and player settings. Preview terrain restrictions before placement and suggest a nearby alternative.
- Keep old saves working. Test migrations and import/export round trips. Never delete saves to fix incompatibilities.

## Give each place an identity

- Preserve the semi-realistic cartoon style. Check silhouettes from afar and materials, motion and street life up close, by day and night.
- Let water, slopes, climate and regional architecture inform design. Adapt foundations to slopes and roofs to climate. Avoid reducing a country to one style. Players can override the local default.
- For regional contributions, name the area, references, data sources and reuse rights. Distinguish observation from artistic interpretation. Provide a generic fallback and check another region.
- Prioritize believable animation. Vary timing, respect contact points and speed, and prevent abrupt appearances. Keep weather at the right depth. Auroras belong behind rooftops. Keep the pointer and previews legible.
- Reuse controls. Preserve keyboard and touch interaction, localize new UI and respect reduced motion for decorative effects.

## Protect responsiveness

- What counts is what the player feels: no lag while building, moving or turning the view, including in a town of more than 1,000 plots. Aim for no script task over 50 ms after a stroke and a steady 60 fps while turning. Test with `scripts/building.mjs`, not only on an empty map.
- The size of the game is not a goal. The ceilings in `scripts/size.mjs` are wide safety nets against accidents, such as a raw photo in the build. Add the art, regions and animation a feature deserves. Raise a ceiling when a feature needs it and say so in the PR. Never drop detail, shorten readable code or refuse an idea to save kilobytes.
- Measure before and after using [the contribution guide](CONTRIBUTING.md). Explain and fix reproducible slowdowns or request an explicit maintainer decision.
- Bound visible animated objects. Reduce distant detail gradually, batch draws and share geometry and materials. Avoid per-frame allocations, synchronous GPU reads and whole-town work for a local edit.
- Pause invisible work. Release GPU resources, listeners and loops on scene changes. Scale back decorative effects first. Preserve simulation, controls and readability.
- Keep globe and town imports lazy. Assess the cost of dependencies and external services. Avoid per-frame network requests. Never commit keys, environment files, exported games or local builds.
- Run relevant checks and report missing coverage. CI cannot verify visual quality or real-device frame pacing.

## Roadmap

`web/roadmap.json` is the only roadmap source. After editing it, run `npm run roadmap` in `web/` to update ROADMAP.md and the English and French Roadmap and What’s new pages.

- Put each item in the category whose scope fits best. Add a category only when several items fit none, and keep the list short.
- Use `todo` for what comes next, `doing` while in progress, `later` for ideas with no plan yet and `done` with the date and commit. Other dates and `priority` are optional.
- Write one short English sentence about what players will notice and include its French translation in `fr`. Name no one. Mark a player request with `"by": "player"`.
- Group related items when you pick work, and mark them done in the same change.

## Commits and pull requests

Write as if thousands of people contribute.

- Use one plain English subject line that says what changes. Add a body only when the reason is not obvious.
- Keep pull requests short and factual, following the template.
- Include no personal information: no names, contact details, private context or who asked.
- Never paste prompts, chat logs or spoken instructions. Restate the need in your own words.
