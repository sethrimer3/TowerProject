import { miraclesReady, rechargeMiracles, spendMiracles } from "../cards/class-powers.ts";
import type { TrialState } from "./trial.ts";

/** What keeps the hero standing in a trial, as in a run: HEALER's Luck
 * Potion (tapped, `TrialSession.tap`) keeps the attempt's fatal hits at 1 HP
 * for its turns (`TrialState.luck`); then PALADIN's Miracle charges, and then
 * BARBARIAN's Battle Trance, once an attempt, each turn a fatal turn back to
 * the HP the hero began it with (`stepHp`). Each encounter asks `spared` where
 * it would end the attempt in defeat, and `trialStep` counts the turns down. */

type Warded = Pick<TrialState, "player" | "luck" | "ward" | "miracle" | "trance" | "tranced" | "stepHp">;

/** Whether the hero, at 0 HP, is spared: by a Luck Potion working, left at 1
 * HP; by a Miracle charge or Battle Trance, the turn's harm undone. The attempt goes on. */
export function spared(s: Warded) {
  if (s.player.hp > 0) return false;
  if (s.luck) {
    s.player.hp = 1;
    return true;
  }
  const ward = s.ward, back = Math.max(1, s.stepHp ?? 1);
  if (ward && miraclesReady(s.miracle, ward.charges) > 0) {
    const miracle = spendMiracles(s.miracle, 1, ward.cooldown);
    if (miracle) s.miracle = miracle;
    s.player.hp = back;
    return true;
  }
  if (ward?.trance && !s.tranced) {
    s.tranced = true;
    s.trance = { left: ward.trance.turns, factor: ward.trance.factor };
    s.player.hp = back;
    return true;
  }
  return false;
}

/** A turn taken counts the Luck Potion and Battle Trance down, gone after
 * their last, and recharges the Miracle charges a turn. */
export function tickLuck(s: Pick<TrialState, "luck" | "trance" | "miracle" | "ward">) {
  if (s.luck) {
    if (s.luck.left > 1) s.luck = { ...s.luck, left: s.luck.left - 1 };
    else delete s.luck;
  }
  if (s.trance) {
    if (s.trance.left > 1) s.trance = { ...s.trance, left: s.trance.left - 1 };
    else delete s.trance;
  }
  if (s.miracle && s.ward) {
    const miracle = rechargeMiracles(s.miracle, 1, s.ward.cooldown);
    if (miracle) s.miracle = miracle;
    else delete s.miracle;
  }
}
