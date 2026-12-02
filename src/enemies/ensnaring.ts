/** Ensnaring enemies, from the ninth tower and delve up (docs/ENEMY_SCHEDULE.md):
 * any enemy but a boss or Greater Boss may be Ensnaring, on a tile roll of
 * its own, so it may carry any other attribute as well. Each of its strikes
 * and shots that reaches the hero, whatever HP it takes, may snare the hero:
 * a snare that cuts the hero's Dash by `SNARE_TILES` tile for `SNARE_TURNS`
 * turns. Snares add up, down to no Dash at all; End Rush's tiles are left
 * alone. Each tile's roll is a fixed number of the run seed, the floor and
 * the tile (`ENSNARING_SALT`); whether a hit snares is a roll of its own stream (`stream("snares")`).
 * The research Snare Chance and Snare Duration (opened by Tower IX's floor 40
 * Goal) cut each hit's chance and each new snare's turns. */
import type { Tile } from "../entities.ts";
import { snap } from "../exact.ts";
import { tileRandom } from "../random.ts";
import { mayBeFast } from "./fast.ts";
import { venomousShare } from "./venomous.ts";

const ENSNARING_SALT = 0x5a4e7e;
/** The first tier with Ensnaring enemies. */
export const ENSNARING_TIER = 9;
/** The turns one snare lasts, before research. */
export const SNARE_TURNS = 200;
/** The Dash tiles one snare takes away. */
export const SNARE_TILES = 1;

/** The share of enemies that are Ensnaring on equivalent floor `floor` (from
 * 1) of tier `tier`, in thousandths of a percent: the Venomous share of the
 * tier below, growing as it does. */
export const ensnaringShare = (tier: number, floor: number) => (tier < ENSNARING_TIER ? 0 : venomousShare(tier - 1, floor));

/** Whether an enemy may be Ensnaring: anything but a boss or Greater Boss. */
export const mayBeEnsnaring = mayBeFast;

/** The percent chance each hit of an Ensnaring enemy on equivalent floor
 * `floor` (from 1) has to snare the hero: 10%, and 1% more every 100 floors. */
export const snareChance = (floor: number) => snap(10 + floor / 100);

/** Whether the enemy at (x, y) on equivalent floor `floor` of tier `tier`
 * is Ensnaring, for a run of seed `seed`. */
export function rollsEnsnaring(seed: number, tier: number, floor: number, x: number, y: number) {
  const share = ensnaringShare(tier, floor);
  return share > 0 && tileRandom(x, y, (seed ^ ENSNARING_SALT ^ Math.imul(floor, 0x9e3779b1)) | 0) * 100_000 < share;
}

/** `cells` (as they stand in tier `tier`, `tierCells`) with each enemy that
 * rolls Ensnaring made so, carrying its floor's snare chance; `floorAt` gives
 * each tile's equivalent floor. The same map below the ninth tier. */
export function ensnaringCells(cells: Map<string, Tile>, tier: number, seed: number, floorAt: (x: number, y: number) => number) {
  if (tier < ENSNARING_TIER) return cells;
  const out = new Map<string, Tile>();
  for (const [k, t] of cells) {
    const e = t.kind === "enemy" ? t.enemy : undefined;
    if (e && mayBeEnsnaring(e)) {
      const [x, y] = k.split(",").map(Number) as [number, number], floor = floorAt(x, y);
      if (rollsEnsnaring(seed, tier, floor, x, y)) {
        out.set(k, { ...t, enemy: { ...e, ensnaring: snareChance(floor) } });
        continue;
      }
    }
    out.set(k, t);
  }
  return out;
}

// —— The hero's snares ——————————————————————————————————————————————————

/** Snares on the hero (`run.snare`): `count` snares with `turns` turns left,
 * each taking `SNARE_TILES` off its Dash. Snares taken in one fight are
 * alike, so they share an entry. */
export type SnareStack = { turns: number; count: number };

/** What research cuts: `chance` percent of each hit's chance to snare, and
 * `duration` percent of each new snare's turns. */
export type SnareCut = { chance: number; duration: number };

/** The chance in percent that one hit with snare chance `chance` snares the
 * hero, after `cut`. */
export const cutSnareChance = (chance: number, cut: SnareCut) => snap((chance * (100 - cut.chance)) / 100);

/** The turns a new snare lasts after `cut`. */
export const snareTurns = (cut: SnareCut) => Math.round((SNARE_TURNS * (100 - cut.duration)) / 100);

/** How many of `hits` hits of an enemy with snare chance `chance` snare the
 * hero, after `cut`, each drawing `roll` (0 to 1) once. */
export function snaresLanded(chance: number, hits: number, cut: SnareCut, roll: () => number) {
  const odds = cutSnareChance(chance, cut);
  let landed = 0;
  for (let i = 0; i < hits; i++) if (roll() * 100 < odds) landed++;
  return landed;
}

/** `stacks` with `count` new snares, cut by `cut`. A snare cut to no turns adds nothing. */
export function addSnares(stacks: readonly SnareStack[] | undefined, count: number, cut: SnareCut = { chance: 0, duration: 0 }): SnareStack[] {
  const list = [...(stacks ?? [])], turns = snareTurns(cut);
  if (count <= 0 || turns <= 0) return list;
  const same = list.findIndex((s) => s.turns === turns);
  if (same >= 0) list[same] = { ...list[same]!, count: list[same]!.count + count };
  else list.push({ turns, count });
  return list;
}

/** `stacks` a turn later: each a turn shorter, those out of turns gone. */
export const tickSnares = (stacks: readonly SnareStack[]) =>
  stacks.flatMap((s) => (s.turns > 1 ? [{ ...s, turns: s.turns - 1 }] : []));

/** The snares on the hero all told: how many, the Dash tiles they take
 * together, and the turns they have left on average (each snare counted). */
export function snareTotal(stacks: readonly SnareStack[] | undefined) {
  let count = 0, turns = 0;
  for (const s of stacks ?? []) {
    count += s.count;
    turns += s.turns * s.count;
  }
  return { count, tiles: count * SNARE_TILES, turns: count ? turns / count : 0 };
}

/** Dash tiles `tiles` with `stacks` on the hero: less their tiles, down to none. */
export const snaredDash = (tiles: number, stacks: readonly SnareStack[] | undefined) => Math.max(0, tiles - snareTotal(stacks).tiles);
