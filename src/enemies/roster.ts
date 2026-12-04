import type { Enemy, EnemyProfile, EnemyStrength } from "../entities.ts";
import { LEGACY_ENEMY_NAMES } from "./legacy-roster.ts";

export const ROSTER_STRENGTHS = ["weak", "normal", "strong", "elite", "boss", "greaterBoss"] as const;
export const ROSTER_TRAITS = ["ordinary", "fast", "ranged", "shielded", "flying", "armored", "aggroed", "assassin", "ensnaring", "venomous"] as const;
export const ROSTER_PROFILES = ["attackHeavy", "balanced", "defenseHeavy"] as const;
export type RosterTrait = typeof ROSTER_TRAITS[number];
export type RosterEnemy = Pick<Enemy, "name"> & Partial<Pick<Enemy, "strength" | "profile" | "fast" | "ranged" | "shielded" | "flying" | "armored" | "assassin" | "venomous" | "ensnaring" | "aggro">>;
const families: Record<EnemyProfile, readonly string[]> = {
  attackHeavy: ["Fangling", "Scythe Mantis", "Bone Archer", "Blood Acolyte", "Vampire Bat", "Iron Berserker", "Rage Wyvern", "Veilblade", "Web Spider", "Cobra"],
  balanced: ["Dungeon Ooze", "Ratfolk Scout", "Sporecap", "Kobold Warder", "Cave Moth", "Bone Guard", "Drake Hound", "Shadeblade", "Net Trapper", "Bog Toad"],
  defenseHeavy: ["Armadillo", "Tunnel Roller", "Crystalback", "Wardscarab", "Stone Gargoyle", "Iron Tortoise", "Hornbeetle", "Buckler Duelist", "Briar", "Viper"],
};
const stages: Record<EnemyProfile, readonly string[]> = {
  attackHeavy: ["Cave", "Ironfang", "Bloodclaw", "Dread", "Infernal", "Abyssal"],
  balanced: ["Cellar", "Tunnel", "Deepstone", "Runic", "Crowned", "Elder"],
  defenseHeavy: ["Pebble", "Slate", "Granite", "Runic", "Basalt", "Adamant"],
};
export type RosterEntry = { id: string; name: string; strength: EnemyStrength; profile: EnemyProfile; trait: RosterTrait };
/** Presentation only: no generation, statistics, RNG or save identities change. */
export const ENEMY_ROSTER: readonly RosterEntry[] = ROSTER_PROFILES.flatMap(profile =>
  ROSTER_STRENGTHS.flatMap((strength, row) => ROSTER_TRAITS.map((trait, column) => ({
    id: `delve-enemy-${profile}-${strength}-${trait}`,
    name: `${stages[profile][row]} ${families[profile][column]}`,
    strength, profile, trait,
  }))),
);
const entries = new Map(ENEMY_ROSTER.map(entry => [`${entry.profile}|${entry.strength}|${entry.trait}`, entry]));
/** Active pursuit overrides flight; flight overrides armor; visible warding
 * overrides armor, ranged and speed. Assassin, Ensnaring and Venomous
 * follow speed in alphabetical order. All additional traits retain their mechanics. */
export function rosterTrait(e: RosterEnemy): RosterTrait {
  if (e.aggro) return "aggroed";
  if (e.flying) return "flying";
  if (e.shielded) return "shielded";
  if (e.armored) return "armored";
  if (e.ranged) return "ranged";
  if (e.fast) return "fast";
  if (e.assassin) return "assassin";
  if (e.ensnaring) return "ensnaring";
  if (e.venomous) return "venomous";
  return "ordinary";
}
export function rosterEntry(e: RosterEnemy, legacy = false): RosterEntry | undefined {
  // Trial bosses and scripted actors retain their dedicated identities/art.
  if (legacy || !LEGACY_ENEMY_NAMES.has(e.name)) return undefined;
  return entries.get(`${e.profile ?? "balanced"}|${e.strength ?? "normal"}|${rosterTrait(e)}`);
}
