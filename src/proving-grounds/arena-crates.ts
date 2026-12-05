import { ARENA_CRATES, key, type Spot } from "./arena.ts";
import type { TrialState } from "./trial.ts";

/** The arena's crates (`ARENA_CRATES`) are a run's Food crates, and a CRATE
 * card in the trial's hand heads for them. Stepping on one opens it
 * (`opened`) and queues it (`toPay`) for the session, which pays it as a
 * run's crate pays (`TrialSession.payCrates`): its Food, kept for the attempt
 * (`TrialState.food`), and what the CRATE card's powers add (Gold, ore,
 * Gems, its XP), which are the player's to keep.
 * A crate a laser or a slime broke first (`destroyed`) holds nothing. */

/** Whether `p` holds a crate still shut: neither opened nor broken. */
export const crateShut = (s: Pick<TrialState, "opened" | "destroyed">, p: Spot) => {
  const k = key(p);
  return ARENA_CRATES.some((c) => key(c) === k) && !s.opened?.includes(k) && !Object.hasOwn(s.destroyed, k);
};

/** Opens the crate under the hero, if one is shut there, for the session to
 * pay: the line the status shows until it does; "" when there is none. */
export function openArenaCrate(s: TrialState): string {
  if (s.room !== "arena" || s.umbral || !crateShut(s, s.player)) return "";
  const k = key(s.player);
  (s.opened ??= []).push(k);
  (s.toPay ??= []).push(k);
  return "You open a crate.";
}
