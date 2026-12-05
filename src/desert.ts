import type { Mode } from "./entities.ts";
import { ENTRANCE_Y, nightForRoll, OutsideWorld, outsideWeather, type Weather } from "./outside.ts";
import { tileRandom } from "./random.ts";
import { biomeTier } from "./biomes.ts";

/** Which Tower's outside is the Sunken Sands instead of a forest clearing
 * (its place in `TOWER_BIOMES`, biomes.ts). */
export const DESERT_TIER = biomeTier("desert") ?? 0;

/** A standing thing in the desert: its sprite, the wall tiles it takes
 * (`x`, `y` its bottom-left tile, `w` × `h` tiles), and how tall it stands
 * for the shadows it casts (`rise`, a share of its drawn height: a low dune
 * casts a short one, a pillar its whole height). `dx`, `dy` nudge the art
 * in native pixels from its footprint's bottom middle. */
export type DesertPiece = { id: string; x: number; y: number; w: number; h: number; rise: number; dx?: number; dy?: number };

/** The fixed layout, by tile, for the Tower's entrance column (8). It keeps
 * clear of the path, the crossroads and its roads, the tower's arch and the
 * Blacksmith's, Hall's and Mausoleum's yards, so every building still
 * stands where it does in a forest. */
export const DESERT_PIECES: readonly DesertPiece[] = [
  // The ruined gate over the path: two pillar tiles either side of it.
  { id: "desert-gate", x: 7, y: 4, w: 3, h: 1, rise: 1 },
  { id: "desert-statue-head", x: 5, y: 3, w: 2, h: 1, rise: .8 },
  // The caravan that brought the hero, resting by the west road: its mule,
  // then the wagon with its driver on the bench.
  { id: "caravan-mule", x: 0, y: 5, w: 1, h: 1, rise: .8, dx: 2 },
  { id: "caravan-wagon", x: 1, y: 5, w: 3, h: 1, rise: .7 },
  { id: "caravan-driver", x: 1, y: 5, w: 1, h: 1, rise: 0, dx: 8, dy: -14 },
  { id: "desert-well", x: 4, y: 1, w: 2, h: 1, rise: .45 },
  { id: "desert-dead-tree", x: 1, y: 2, w: 1, h: 1, rise: 1 },
  { id: "desert-obelisk", x: 12, y: 5, w: 1, h: 1, rise: 1 },
  { id: "desert-column", x: 15, y: 5, w: 1, h: 1, rise: 1 },
  { id: "desert-column", x: 18, y: 5, w: 1, h: 1, rise: 1 },
  { id: "desert-column-fallen", x: 16, y: 5, w: 2, h: 1, rise: .5 },
  { id: "desert-ribcage", x: 11, y: 1, w: 2, h: 1, rise: .6 },
  { id: "desert-cactus", x: 17, y: 9, w: 1, h: 1, rise: 1 },
  { id: "desert-rock-0", x: 5, y: 5, w: 1, h: 1, rise: .6 },
  { id: "desert-rock-1", x: 11, y: 3, w: 1, h: 1, rise: .6 },
  { id: "desert-dune-small", x: 0, y: 0, w: 2, h: 1, rise: .4 },
  { id: "desert-dune-small", x: 19, y: 0, w: 1, h: 1, rise: .4, dx: 8 },
  { id: "desert-dune-small", x: 0, y: 9, w: 1, h: 2, rise: .4, dx: 10 },
  { id: "desert-dune-small", x: 19, y: 10, w: 1, h: 2, rise: .4, dx: -10 },
  // Behind the tower, where the forest has its dense woods.
  { id: "desert-temple", x: 14, y: 12, w: 5, h: 4, rise: .8 },
  { id: "desert-dune-large", x: 0, y: 12, w: 3, h: 2, rise: .4 },
  { id: "desert-dune-large", x: 1, y: 15, w: 3, h: 2, rise: .4 },
  { id: "desert-obelisk", x: 2, y: 17, w: 1, h: 1, rise: 1 },
  { id: "desert-dune-large", x: 16, y: 17, w: 3, h: 2, rise: .4 },
  { id: "desert-dune-small", x: 12, y: 17, w: 2, h: 1, rise: .4 },
];

/** The gate's middle tile is its way through. */
const pieceAt = (x: number, y: number) =>
  DESERT_PIECES.some(p => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h && !(p.id === "desert-gate" && x === p.x + 1));

/** The desert's weather, from the same roll as a forest's: no rain ever
 * falls there. Sunny 55%, a long evening 30%, and cloud 15%; at night, a
 * calm night or a windy one. */
export const desertWeather = (seed: number, night = false): Weather => {
  const roll = tileRandom(81, 37, seed);
  if (night) return nightForRoll(roll, false);
  return roll < 0.55 ? "sunny" : roll < 0.85 ? "evening" : "cloudy";
};
/** A clearing's weather, or the desert's, a night's at night (`nightHour`). */
export const weatherOutside = (seed: number, desert: boolean, night = false): Weather =>
  desert ? desertWeather(seed, night) : outsideWeather(seed, night);

/** Tower II's outside: the Sunken Sands, open sand round the sandstone
 * tower, with ruins, dunes and a few hardy plants where a forest has its
 * trees. Everything that stands is a wall; the rest is walkable sand. */
export class DesertWorld extends OutsideWorld {
  constructor(seed: number, mode: Mode, blacksmith = false, hall = false, prevRoad = false, nextRoad = false, mausoleum = false) {
    super(seed, mode, blacksmith, hall, prevRoad, nextRoad, mausoleum);
  }
  protected override wooded(x: number, y: number) {
    return y >= ENTRANCE_Y || pieceAt(x, y);
  }
}
