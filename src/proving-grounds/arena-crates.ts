import { CRATE_FOOD } from "../crates.ts";
import { ARENA_CRATES, key, type Spot } from "./arena.ts";
import type { TrialState } from "./trial.ts";

/** The arena's crates (`ARENA_CRATES`) are a run's Food crates: stepping on
 * one opens it for `CRATE_FOOD` Food, kept for the attempt (`TrialState.food`)
 * and gone with it, and a CRATE card in the trial's hand heads for them.
 * A trial pays no rewards, so the CRATE card's powers add nothing here.
 * A crate a laser or a slime broke first (`destroyed`) holds nothing. */

/** Whether `p` holds a crate still shut: neither opened nor broken. */
export const crateShut = (s: Pick<TrialState, "opened" | "destroyed">, p: Spot) => {
  const k = key(p);
  return ARENA_CRATES.some((c) => key(c) === k) && !s.opened?.includes(k) && !Object.hasOwn(s.destroyed, k);
};

/** Opens the crate under the hero, if one is shut there: its Food, and the
 * line the status shows; "" when there is none. */
export function openArenaCrate(s: TrialState): string {
  if (s.room !== "arena" || s.umbral || !crateShut(s, s.player)) return "";
  (s.opened ??= []).push(key(s.player));
  s.food = (s.food ?? 0) + CRATE_FOOD;
  return `The crate holds ${CRATE_FOOD} Food.`;
}
