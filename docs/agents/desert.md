# The Sunken Sands

Tower II's outside is a desert instead of a forest clearing.
It is an `OutsideWorld` like any clearing (the path, the crossroads and its roads, the arch, the Blacksmith, the Hall and the Mausoleum all stand where they do in a forest), so travel, entering, the tier arrows and the save need nothing new.

## The world

`src/desert.ts` holds `DesertWorld`, which overrides only `wooded`: every tile from `ENTRANCE_Y` up, and the tiles under the fixed pieces (`DESERT_PIECES`), are walls; the rest is walkable sand.
The Tower whose biome is the desert in `TOWER_BIOMES` (`src/biomes.ts`; Tower II today, `DESERT_TIER`) picks it: `Game.forestWorld` builds a `DesertWorld` for the Tower's forest of that tier, and `Game.inDesert` says the hero stands there.
The pieces are placed by tile for entrance column 8, clear of `forestProtected` (the path, the arch and the buildings' yards), except the gate, which stands astride the path with its middle tile open.
Crossing from Tower I or back sets a message about the long way between them.
`desertWeather` rolls the desert's weather from the same seed roll as a forest's, with no rain: sunny 55%, evening 30%, cloudy 15%; `weatherOutside(seed, desert)` is what the renderer, HUD and ambience ask.

## Drawing

`render/desert.ts` (`DesertScene`) draws the desert for the renderer, which sends Tower II's outside down its own branch of `drawOutside` and skips the forest grass and cloud shadows there.
- **Ground.** The whole area (tiles -6..25 across, 0..23 up) is baked once a layout, weather and sprite revision into one native-pixel canvas, which the ground cache samples a tile at a time.
  Open sand samples the 96 px `desert-sand` panel; the path and roads the 48 px `desert-road` panel.
  Each pixel is then moved along its own palette ramp (`SAND_RAMP`, `STONE_RAMP`), never blended, so the lit ground keeps the kit's colours.
- **Dunes.** `sandHeight` is a height map of ridges across the wind from the west: a long windward slope, a crest and a short steep lee, their crests wandering and their height swelling and dying away.
  `duneLight` samples it on a 4 px grid: a spot facing the sun steps up a tone, one facing well away or lying in another dune's shadow (the sun's elevation from `DESERT_SUN[...].dunes`) steps down, interpolated between cells so the edges are clean whole-pixel lines.
- **Cast shadows.** Everything standing (the pieces, the tower and the buildings) casts a shadow from its sprite: each opaque pixel stands as high as it is drawn above the foot of its column (times `rise`) on ground `depth` pixels deep, and falls `DESERT_SUN[weather].shadow` board pixels across and down per pixel of height.
  By day the shadows are short, down and right, away from the kit's upper-left light; an evening's low western sun throws them far east; cloud casts none.
- **Objects.** `planDesert` places the pieces and a seeded scatter of small things (grass, scrub, bones, rubble, shards, the Tower II `sand-*` props) on open sand, from coordinate hashes only.
  Pieces south of the hero draw after it, the rest before.
- **Footprints.** `Footprints` lays a print every `STRIDE` (7) board pixels the hero walks on sand, not on the road; each fades in whole steps and is gone after `PRINT_LIFE` (60) seconds, or kept while motion is reduced.
  They are live state, cleared with the seed, never saved, as in Tower II's halls.
- The tower is `desert-tower-base`, drawn by `drawForestLandmark` in place of the forest tower.
- The board frame takes the sand's colour (`DESERT_TINT`, `ui/frame-tint.ts`).

## Sprites

`tools/prepare-desert-sprites.py` (Python + Pillow) draws every desert PNG in `public/assets/style/` and its review sheets in `test-results/desert/`, and checks sizes, palette, binary alpha and orthogonal silhouettes; `DESERT_SPRITES` in `src/sprites/desert.ts` lists them.
`desert-tower-base` is the forest tower's masonry recut in the sandstone palette with drifts heaped against its walls.
Rebuild with the script, then `npm run sprites:atlas`.
The caravan that brought the hero (`caravan-mule`, `caravan-wagon`, `caravan-driver`) rests by the west road as pieces.

## The caravan's journey

The first crossing from Tower I to Tower II (`Game.travelForest`, direction 1) sets `save.tutorials.caravan` and raises `Game.caravanJourney` (not saved); `main.ts` clears it and opens `CaravanJourney` (`src/ui/caravan-journey.ts`).
The scene is a 256×144 pixel canvas over the board: the `journey-forest`, `journey-scrub` and `journey-dunes` strips scroll under the rolling `journey-caravan-0/1` while the sky steps from dusk through a starry night to dawn (`skyAt`, `starsAt`, `landAt`).
It runs six seconds on the clock, fades in and out, and a tap or key skips it; Reduce motion shows a still in the dunes.
It never plays again, on the way back or on later crossings; `tests/desert.test.ts` covers both.

## Tests

`tests/desert.test.ts` covers which outside is the desert, reachability round every building, the pieces' clearance, the weather, the scatter's determinism, the shadows' directions, the dunes' heights and the footprints.
`tests/frame-tint.test.ts` checks the frame's sand colour.
The `forestTravel` render scenes walk from Tower I into the desert and back.
