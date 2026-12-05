import { snap } from "../exact.ts";

// The rules of the class cards' lasting powers (docs/agents/hand-and-automation.md):
// PALADIN's Miracle charges, BARBARIAN's Battle Trance, Berserker and Funeral
// Pyre, and PALADIN's Smite Evil cadence. This module reads nothing of the game
// but what it is given; `Game` keeps their state on the run.

/** The turns a Miracle charge takes to recharge, before Radiant Ward, Courage
 * Aura and Devotion take theirs off. */
export const MIRACLE_TURNS = 1200;
/** The fewest turns a Miracle charge takes to recharge, whatever cuts it. */
export const MIRACLE_FASTEST = 60;
/** The turns a Miracle charge takes to recharge with `cut` turns off. */
export const miracleCooldown = (cut: number) => Math.max(MIRACLE_FASTEST, Math.round(MIRACLE_TURNS - cut));

/** The Miracle charges a run has spent and not yet got back (`spent`), and the
 * turns left until the next one is back (`wait`). Absent while every charge is ready. */
export type MiracleRun = { spent: number; wait: number };

/** The Miracle charges ready, of `charges`. */
export const miraclesReady = (state: MiracleRun | undefined, charges: number) => Math.max(0, charges - (state?.spent ?? 0));

/** `state` after `n` charges are spent: the recharge starts if none was running. */
export function spendMiracles(state: MiracleRun | undefined, n: number, cooldown: number): MiracleRun | undefined {
  if (n <= 0) return state;
  return state ? { spent: state.spent + n, wait: state.wait } : { spent: n, wait: cooldown };
}

/** `state` after `turns` of recharge (a turn taken, or Consecrate's turns),
 * charges coming back one after another: what is left over of `turns` once a
 * charge is back runs on into the next. Undefined once every charge is back. */
export function rechargeMiracles(state: MiracleRun | undefined, turns: number, cooldown: number): MiracleRun | undefined {
  if (!state) return undefined;
  let { spent, wait } = state;
  wait -= turns;
  while (wait <= 0 && spent > 0) {
    spent--;
    if (spent > 0) wait += cooldown;
  }
  return spent > 0 ? { spent, wait } : undefined;
}

/** How full each of `charges` Miracle bars is, from 0 to 1, first first: the
 * ready ones full, the one recharging part full, the rest empty. */
export function miracleBars(state: MiracleRun | undefined, charges: number, cooldown: number): number[] {
  const ready = miraclesReady(state, charges);
  return Array.from({ length: charges }, (_, i) =>
    i < ready ? 1 : i === ready && state ? Math.min(1, Math.max(0, (cooldown - state.wait) / cooldown)) : 0);
}

/** The turns a Battle Trance lasts, before Juggernaut's. */
export const TRANCE_TURNS = 150;
/** The Battle Trance working: the turns it has left. */
export type TranceRun = { left: number };

/** Berserker's share: the hero's ATK rises by this percent of the damage
 * enemies deal it, before DEF, the shroud and shields. */
export const BERSERK_SHARE = 1;
/** Funeral Pyre: Berserker's cap, times ATK, and the turns it lasts after Angel Wings. */
export const PYRE_CAP = 500;
export const PYRE_TURNS = 30;
/** The ATK Berserker adds: its share of the damage `received`, no more than
 * `cap` times `attack`. */
export const berserkAttack = (received: number, attack: number, cap: number) =>
  cap > 0 ? Math.min(snap((received * BERSERK_SHARE) / 100), snap(attack * cap)) : 0;

/** The turns between Smite Evil's smites at its `level`: 30, one fewer a level, at least 1. */
export const SMITE_TURNS = 30;
export const smiteEvery = (level: number) => Math.max(1, SMITE_TURNS - level);
