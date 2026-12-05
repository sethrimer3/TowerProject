import type { Tile } from "./entities.ts";

/** Crates: a pickup generation scatters on open floor, each floor from
 * `CRATE_FIRST_FLOOR` on holding two to four. Stepping on one opens it for
 * `CRATE_FOOD` Food (the run's own currency, gone when the run ends), and
 * the CRATE card's powers add more to what it holds (game/finds.ts). The
 * stage runs last on each floor, on its own stream, so placing crates moves
 * nothing else generation decides. */

/** The first floor (equivalent floor, in the Delve) that holds crates:
 * after the first floors' lessons. */
export const CRATE_FIRST_FLOOR = 6;
/** The Food a crate holds before the CRATE card's Stockpile. */
export const CRATE_FOOD = 1;
/** The colour Food is written in (a gain, a crate's label): the apple's. */
export const FOOD_COLOR = "#d68a86";

/** How many crates a floor holds: two to four. */
export const crateCount = (rng: () => number) => 2 + Math.floor(rng() * 3);

/** Puts a floor's crates on tiles drawn from `open` (keys of plain floor
 * tiles), as many as `crateCount` asks and `open` has room for. */
export function placeCrates(cells: Map<string, Tile>, open: readonly string[], rng: () => number, put: (key: string, tile: Tile) => void = (key, tile) => cells.set(key, tile)) {
  const left = [...open];
  for (let n = crateCount(rng); n > 0 && left.length; n--) {
    const [key] = left.splice(Math.floor(rng() * left.length), 1);
    put(key!, { kind: "crate" });
  }
}
