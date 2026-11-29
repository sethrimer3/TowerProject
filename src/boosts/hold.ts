import type { ModeSave, Save } from "../save/shape.ts";
import type { BoostId } from "./catalog.ts";

/** Run boosts: the temporary bonuses that pay out inside a run (the Gold
 * ad's boost, each run's Level-up Boost, and the Golden Scarabs' boosts
 * but for Research Speed, Training Speed and Gem Bank Refill, which speed up
 * timers that run on the wall clock outside a run too) count down only
 * while a run plays: the app open and in view, inside a run, the hand
 * playing or a fight playing out. Their ends stay wall clock times, so
 * everything that reads them reads the wall clock as before; time that
 * shouldn't count pushes each end still to come later by as much. */

/** The Golden Scarab boosts that count down only while a run plays. */
export const RUN_BOOSTS: readonly BoostId[] = ["gold", "xp", "cardXp", "speed", "endRush", "equipmentDrops", "rubies", "cells"];

/** A gap between frames longer than this (ms) is time the app wasn't
 * running (hidden, or asleep), however the run stood before it. */
export const HELD_GAP_MS = 2000;

/** `until` pushed `by` ms later when it was still to come at `from`. */
const later = (until: number | undefined, from: number, by: number) => (until !== undefined && until > from ? until + by : until);

type Held = Pick<Save, "boosts" | "goldBoostUntil"> & { tower: Pick<ModeSave, "run">; delve: Pick<ModeSave, "run"> };

/** Holds the run boosts through the time from `from` to `to` (wall clock
 * ms) that didn't count. With `playing`, the mode whose run played then,
 * only the other mode's Level-up Boost is held: the rest counted down. */
export function holdRunBoosts(save: Held, from: number, to: number, playing?: "tower" | "delve") {
  const by = to - from;
  if (!(by > 0)) return;
  for (const mode of ["tower", "delve"] as const) {
    const run = save[mode].run;
    if (mode !== playing && run?.levelBoostUntil !== undefined) run.levelBoostUntil = later(run.levelBoostUntil, from, by);
  }
  if (playing) return;
  save.goldBoostUntil = later(save.goldBoostUntil, from, by)!;
  for (const id of RUN_BOOSTS) {
    const until = later(save.boosts[id], from, by);
    if (until !== undefined) save.boosts[id] = until;
  }
}
