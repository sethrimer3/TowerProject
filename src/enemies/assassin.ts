/** Assassin enemies, from the seventh tower and delve up (docs/ENEMY_SCHEDULE.md):
 * any enemy but a boss or Greater Boss may be an Assassin, on a tile roll of
 * its own, so it may carry any other attribute as well. Each of an Assassin's
 * strikes in a fight may be critical (`assassinCrit`): its damage past the
 * hero's DEF multiplied, before the parry and the shroud. Its chance and
 * multiplier grow with the floor. Each tile's roll is a fixed number of the
 * run seed, the floor and the tile (`ASSASSIN_SALT`). */
import type { Tile } from "../entities.ts";
import { snap } from "../exact.ts";
import { tileRandom } from "../random.ts";
import { armoredShare } from "./armored.ts";
import { mayBeFast } from "./fast.ts";

const ASSASSIN_SALT = 0x5a551;
/** The first tier with Assassin enemies. */
export const ASSASSIN_TIER = 7;

/** The share of enemies that are Assassins on equivalent floor `floor` (from
 * 1) of tier `tier`, in thousandths of a percent: the Armored share of the
 * tier below (12.75% on the seventh tier's floor 1), growing as it does. */
export const assassinShare = (tier: number, floor: number) => (tier < ASSASSIN_TIER ? 0 : armoredShare(tier - 1, floor));

/** Whether an enemy may be an Assassin: anything but a boss or Greater Boss. */
export const mayBeAssassin = mayBeFast;

/** An Assassin's critical strikes on equivalent floor `floor` (from 1): the
 * percent chance each strike is critical (10%, and 10% more every 1,000
 * floors; 100 or more lands that many critical applications for certain and
 * rolls for one more, as the hero's do) and what one application multiplies
 * its damage past DEF by (×2, and ×1 more every 1,000 floors). */
export const assassinCrit = (floor: number) => ({ chance: snap(10 + floor / 100), factor: snap(2 + floor / 1000) });

/** Whether the enemy at (x, y) on equivalent floor `floor` of tier `tier`
 * is an Assassin, for a run of seed `seed`. */
export function rollsAssassin(seed: number, tier: number, floor: number, x: number, y: number) {
  const share = assassinShare(tier, floor);
  return share > 0 && tileRandom(x, y, (seed ^ ASSASSIN_SALT ^ Math.imul(floor, 0x9e3779b1)) | 0) * 100_000 < share;
}

/** An Assassin's crits `rule` after the research Assassin Critical Chance and
 * Assassin Critical Factor (opened by Tower VII's floor 40 Goal): `cut.chance`
 * percent off its chance, and `cut.factor` percent off what its multiplier
 * adds past ×1. */
export function assassinCritCut(rule: { chance: number; factor: number }, cut: { chance: number; factor: number }) {
  if (!cut.chance && !cut.factor) return rule;
  return { chance: snap((rule.chance * (100 - cut.chance)) / 100), factor: snap(1 + ((rule.factor - 1) * (100 - cut.factor)) / 100) };
}

/** `cells` (as they stand in tier `tier`, `tierCells`) with each enemy that
 * rolls Assassin made one, carrying its floor's crits; `floorAt` gives each
 * tile's equivalent floor. The same map below the seventh tier. */
export function assassinCells(cells: Map<string, Tile>, tier: number, seed: number, floorAt: (x: number, y: number) => number) {
  if (tier < ASSASSIN_TIER) return cells;
  const out = new Map<string, Tile>();
  for (const [k, t] of cells) {
    const e = t.kind === "enemy" ? t.enemy : undefined;
    if (e && mayBeAssassin(e)) {
      const [x, y] = k.split(",").map(Number) as [number, number], floor = floorAt(x, y);
      if (rollsAssassin(seed, tier, floor, x, y)) {
        out.set(k, { ...t, enemy: { ...e, assassin: assassinCrit(floor) } });
        continue;
      }
    }
    out.set(k, t);
  }
  return out;
}
