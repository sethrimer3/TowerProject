import type { TrialState } from "./trial.ts";

/** HEALER's Luck Potion in a trial, as in a run (`Game.tapClass`): tapped
 * (`TrialSession.tap`), it keeps the attempt's fatal hits at 1 HP for its
 * turns (`TrialState.luck`). Each encounter asks `spared` where it would
 * end the attempt in defeat, and `trialStep` counts the turns down. */

/** Whether the hero, at 0 HP, is spared by a Luck Potion working: left at 1
 * HP, and the attempt goes on. */
export function spared(s: Pick<TrialState, "player" | "luck">) {
  if (s.player.hp > 0 || !s.luck) return false;
  s.player.hp = 1;
  return true;
}

/** A turn taken counts the Luck Potion down: gone after its last. */
export function tickLuck(s: Pick<TrialState, "luck">) {
  if (!s.luck) return;
  if (s.luck.left > 1) s.luck = { ...s.luck, left: s.luck.left - 1 };
  else delete s.luck;
}
