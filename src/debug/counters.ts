/** Debug mode's per-frame counters (Settings, Dev Mode, Debug mode): what
 * the board drew this frame, tallied by name where it is drawn. Imports
 * nothing, so any drawing module can tally; while debug mode is off a
 * tally is one test and does nothing. */

let counting = false;
let counts: Record<string, number> = {};

/** Adds `n` to this frame's count named `name`, while debug mode counts. */
export function tally(name: string, n = 1) {
  if (counting) counts[name] = (counts[name] ?? 0) + n;
}

/** Whether debug mode is counting this frame. */
export const tallying = () => counting;

/** Starts a frame's counts afresh, counting only while `on`. */
export function beginTally(on: boolean) {
  counting = on;
  counts = {};
}

/** Ends the frame's counts, returning them, and stops counting. */
export function endTally(): Record<string, number> {
  const out = counts;
  counting = false;
  counts = {};
  return out;
}
