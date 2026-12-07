import { TRAINING } from "../progression/training.ts";
import { fraction, isRecord, time, whole } from "./decode.ts";
import { ENEMY_ROSTER } from "../enemies/roster.ts";

const ROSTER_IDS = new Set(ENEMY_ROSTER.map((e) => e.id));
import type { Save } from "./shape.ts";
import { snap } from "../exact.ts";

/** The currencies whose lifetime earnings the player profile tallies. */
export const LIFETIME_CURRENCIES = ["gold", "silver", "gems", "arcanite", "rubies", "cells", "medals", "inspiration", "breakthrough", "tickets", "trialPoints"] as const;
export type LifetimeCurrency = (typeof LIFETIME_CURRENCIES)[number];

/** The lifetime tallies the Settings page's Stats dialog shows: kept as
 * they happen, never derived from what is held now, so spending never
 * lowers what was earned. */
export type Profile = {
  /** When the profile was made (wall clock, ms); 0 until the app stamps it. */
  createdAt: number;
  /** Each currency earned over the profile's life: found, won, claimed or
   * bought (nothing spent is taken off). Silver found in a run counts as
   * it is found. */
  earned: Record<LifetimeCurrency, number>;
  /** Training ranks gained, by training points or trainers (a reset never
   * takes them off). */
  trainingLevels: number;
  /** Research levels completed. */
  researchLevels: number;
  /** Gold paid to trainers, less what came back (a rank stopped, a reset). */
  trainingGold: number;
  /** Gold paid for research, less what came back (research stopped). */
  researchGold: number;
  /** Tower floors climbed: each staircase taken, and each floor Skip on
   * STAIRS climbs past. */
  floorsClimbed: number;
  /** Enemies felled by roster species (`RosterEntry.id`: profile, rank and
   * trait), whichever look the board wears. Raises each enemy card's tier. */
  kills: Record<string, number>;
};

/** The tallies that are counts rather than a currency earned. */
export type ProfileCount = "trainingLevels" | "researchLevels" | "trainingGold" | "researchGold" | "floorsClimbed";

/** Anything holding a profile: a `Save`, or a part of one a module reads
 * (the Archives' owner); a test's bare owner may have none. */
type Holder = { profile?: Profile };

export function defaultProfile(): Profile {
  return {
    createdAt: 0,
    earned: Object.fromEntries(LIFETIME_CURRENCIES.map((c) => [c, 0])) as Profile["earned"],
    trainingLevels: 0,
    researchLevels: 0,
    trainingGold: 0,
    researchGold: 0,
    floorsClimbed: 0,
    kills: {},
  };
}

/** Adds `amount` of currency `c` to what the profile has earned. */
export function earn(o: Holder, c: LifetimeCurrency, amount: number) {
  if (o.profile && amount > 0) o.profile.earned[c] = snap(o.profile.earned[c] + amount);
}

/** Moves count `k` by `amount` (less for Gold given back), never below 0. */
export function tally(o: Holder, k: ProfileCount, amount: number) {
  if (o.profile && amount) o.profile[k] = Math.max(0, snap(o.profile[k] + amount));
}

/** Counts one kill of roster species `id`. */
export function countKill(o: Holder, id: string) {
  if (o.profile) o.profile.kills[id] = (o.profile.kills[id] ?? 0) + 1;
}

/** Stamps the profile's creation at `now`, unless it has one. */
export function stampProfile(save: Save, now: number) {
  if (!save.profile.createdAt) save.profile.createdAt = now;
}

export function decodeProfile(raw: unknown): Profile {
  const d = defaultProfile();
  if (!isRecord(raw)) return d;
  d.createdAt = time(raw.createdAt);
  for (const c of LIFETIME_CURRENCIES) d.earned[c] = fraction(raw.earned?.[c], 0);
  // TODO: remove once saves from before the rename are gone.
  d.earned.breakthrough ||= fraction(raw.earned?.courage, 0);
  d.earned.arcanite ||= fraction(raw.earned?.ascensionShards, 0);
  for (const k of ["trainingLevels", "researchLevels", "trainingGold", "researchGold", "floorsClimbed"] as const) d[k] = fraction(raw[k], 0);
  if (isRecord(raw.kills)) for (const [id, n] of Object.entries(raw.kills)) if (ROSTER_IDS.has(id) && whole(n) && n > 0) d.kills[id] = n;
  return d;
}

/** Raises each tally to at least what the rest of `save` proves (a save
 * from before the profile kept them): the currencies held, the Training
 * ranks held and the Gold paid for them, the research levels done, and
 * the floors climbed to the Tower's highest. */
export function backfillProfile(save: Save) {
  const p = save.profile, at = (c: LifetimeCurrency, held: number) => (p.earned[c] = Math.max(p.earned[c], held));
  at("gold", save.gold);
  at("gems", save.gems);
  at("arcanite", save.arcanite);
  at("rubies", save.rubies);
  at("cells", save.cells);
  at("medals", save.medals);
  at("inspiration", save.tower.inspiration);
  at("breakthrough", save.breakthrough);
  at("tickets", save.tournament.tickets);
  at("trialPoints", save.trialAccess.points);
  const ranks = TRAINING.reduce((n, t) => n + save.training[t.id], 0);
  const gold = TRAINING.reduce((n, t) => snap(n + save.trainingPaid[t.id].gold), 0);
  const levels = Object.values(save.archives.levels).reduce<number>((n, l) => n + (l ?? 0), 0);
  p.trainingLevels = Math.max(p.trainingLevels, ranks);
  p.trainingGold = Math.max(p.trainingGold, gold);
  p.researchLevels = Math.max(p.researchLevels, levels);
  p.floorsClimbed = Math.max(p.floorsClimbed, save.tower.best);
}
