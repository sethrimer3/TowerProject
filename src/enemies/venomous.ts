/** Venomous enemies, from the eighth tower and delve up (docs/ENEMY_SCHEDULE.md):
 * any enemy but a boss or Greater Boss may be Venomous, on a tile roll of its
 * own, so it may carry any other attribute as well. Each of its strikes and
 * shots that reaches the hero, whatever HP it takes, poisons the hero: a venom
 * stack that cuts the hero's Regen by its percent for `VENOM_TURNS` turns.
 * Stacks add up, so many can turn Regen into a loss each turn. Each tile's
 * roll is a fixed number of the run seed, the floor and the tile
 * (`VENOMOUS_SALT`). The research Venomous Effect and Venomous Duration
 * (opened by Tower VIII's floor 40 Goal) cut each new stack's percent and
 * turns. */
import type { Tile } from "../entities.ts";
import { snap } from "../exact.ts";
import { tileRandom } from "../random.ts";
import { assassinShare } from "./assassin.ts";
import { mayBeFast } from "./fast.ts";

const VENOMOUS_SALT = 0x7e40a;
/** The first tier with Venomous enemies. */
export const VENOMOUS_TIER = 8;
/** The turns one venom stack lasts, before research. */
export const VENOM_TURNS = 200;

/** The share of enemies that are Venomous on equivalent floor `floor` (from
 * 1) of tier `tier`, in thousandths of a percent: the Assassin share of the
 * tier below, growing as it does. */
export const venomousShare = (tier: number, floor: number) => (tier < VENOMOUS_TIER ? 0 : assassinShare(tier - 1, floor));

/** Whether an enemy may be Venomous: anything but a boss or Greater Boss. */
export const mayBeVenomous = mayBeFast;

/** The percent of the hero's Regen one hit of a Venomous enemy on equivalent
 * floor `floor` (from 1) takes away while its stack lasts: 1%, and 1% more
 * every 1,000 floors. */
export const venomPercent = (floor: number) => snap(1 + floor / 1000);

/** Whether the enemy at (x, y) on equivalent floor `floor` of tier `tier`
 * is Venomous, for a run of seed `seed`. */
export function rollsVenomous(seed: number, tier: number, floor: number, x: number, y: number) {
  const share = venomousShare(tier, floor);
  return share > 0 && tileRandom(x, y, (seed ^ VENOMOUS_SALT ^ Math.imul(floor, 0x9e3779b1)) | 0) * 100_000 < share;
}

/** `cells` (as they stand in tier `tier`, `tierCells`) with each enemy that
 * rolls Venomous made so, carrying its floor's venom percent; `floorAt` gives
 * each tile's equivalent floor. The same map below the eighth tier. */
export function venomousCells(cells: Map<string, Tile>, tier: number, seed: number, floorAt: (x: number, y: number) => number) {
  if (tier < VENOMOUS_TIER) return cells;
  const out = new Map<string, Tile>();
  for (const [k, t] of cells) {
    const e = t.kind === "enemy" ? t.enemy : undefined;
    if (e && mayBeVenomous(e)) {
      const [x, y] = k.split(",").map(Number) as [number, number], floor = floorAt(x, y);
      if (rollsVenomous(seed, tier, floor, x, y)) {
        out.set(k, { ...t, enemy: { ...e, venomous: venomPercent(floor) } });
        continue;
      }
    }
    out.set(k, t);
  }
  return out;
}

// —— The hero's venom ——————————————————————————————————————————————————

/** Venom stacks on the hero (`run.venom`): `count` stacks alike, each taking
 * `percent` of the hero's Regen, with `turns` turns left. Stacks taken in one
 * fight are alike, so they share an entry. */
export type VenomStack = { percent: number; turns: number; count: number };

/** What research cuts from each new stack: `effect` percent of its percent
 * and `duration` percent of its turns. */
export type VenomCut = { effect: number; duration: number };

/** `stacks` with `count` new stacks of a Venomous enemy whose hits take
 * `percent` of Regen, cut by `cut`. A stack cut to no turns adds nothing. */
export function addVenom(stacks: readonly VenomStack[] | undefined, percent: number, count: number, cut: VenomCut = { effect: 0, duration: 0 }): VenomStack[] {
  const list = [...(stacks ?? [])];
  const each = snap((percent * (100 - cut.effect)) / 100), turns = Math.round((VENOM_TURNS * (100 - cut.duration)) / 100);
  if (count <= 0 || turns <= 0 || each <= 0) return list;
  const same = list.findIndex((s) => s.percent === each && s.turns === turns);
  if (same >= 0) list[same] = { ...list[same]!, count: list[same]!.count + count };
  else list.push({ percent: each, turns, count });
  return list;
}

/** `stacks` a turn later: each a turn shorter, those out of turns gone. */
export const tickVenom = (stacks: readonly VenomStack[]) =>
  stacks.flatMap((s) => (s.turns > 1 ? [{ ...s, turns: s.turns - 1 }] : []));

/** The venom on the hero all told: how many stacks, the percent of Regen they
 * take together, and the turns they have left on average (each stack counted). */
export function venomTotal(stacks: readonly VenomStack[] | undefined) {
  let count = 0, percent = 0, turns = 0;
  for (const s of stacks ?? []) {
    count += s.count;
    percent = snap(percent + s.percent * s.count);
    turns += s.turns * s.count;
  }
  return { count, percent, turns: count ? turns / count : 0 };
}

/** The Regen a step regains with `stacks` on the hero, from `regen` without
 * them: cut by their percent, and below 0 once they pass 100%. */
export const venomedRegen = (regen: number, stacks: readonly VenomStack[] | undefined) => {
  const { percent } = venomTotal(stacks);
  return percent ? snap((regen * (100 - percent)) / 100) : regen;
};
