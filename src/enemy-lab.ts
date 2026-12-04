import type { Enemy, EnemyProfile, EnemyStrength } from "./entities.ts";
import { ROSTER_PROFILES, ROSTER_STRENGTHS } from "./enemies/roster.ts";
import { TOWER_ZONE_ENEMIES, DELVE_ENEMY_NAMES } from "./enemies/legacy-roster.ts";
import { enemyTier, enemyTitle } from "./enemies/scaling.ts";
import { ATTRIBUTE_BODIES } from "./render/tile-painters.ts";

/** The Enemies tab of the Developer Sprites Lab (ui/enemy-lab.ts): every
 * enemy as the board draws it, plain and with each attribute, at each rank.
 * Presentation only: it builds plain Enemy values and never touches a Game. */

/** An attribute column: what it adds to a plain enemy. Alphabetical, as the
 * board's mark row, then the two that only change the roster's sprite. */
export const ENEMY_LAB_ATTRIBUTES: readonly { id: string; name: string; apply: Partial<Enemy> }[] = [
  { id: "plain", name: "Plain", apply: {} },
  { id: "armored", name: "Armored", apply: { armored: true } },
  { id: "assassin", name: "Assassin", apply: { assassin: { chance: 10, factor: 2 } } },
  { id: "ensnaring", name: "Ensnaring", apply: { ensnaring: 20 } },
  { id: "fast", name: "Fast", apply: { fast: true } },
  { id: "flying", name: "Flying", apply: { flying: true } },
  { id: "ranged", name: "Ranged", apply: { ranged: true } },
  { id: "venomous", name: "Venomous", apply: { venomous: 10 } },
  { id: "shielded", name: "Shielded", apply: { shielded: true } },
  { id: "aggroed", name: "Aggroed", apply: { aggro: true } },
];

/** The ranks in the order the game grows them. */
export const ENEMY_LAB_RANKS: readonly { id: EnemyStrength; name: string }[] = ROSTER_STRENGTHS.map(id => ({
  id, name: { weak: "Weak", normal: "Normal", strong: "Strong", elite: "Elite", boss: "Boss", greaterBoss: "Greater Boss" }[id],
}));

export const ENEMY_LAB_PROFILES: readonly { id: EnemyProfile; name: string }[] = ROSTER_PROFILES.map(id => ({
  id, name: { attackHeavy: "Attack-heavy", balanced: "Balanced", defenseHeavy: "Defense-heavy" }[id],
}));

/** The names the lab gives the bodies Codex drew for the newer attributes. */
const BODY_NAMES: Record<string, string> = {
  "combat-assassin-body-veilblade": "Veilblade", "combat-assassin-body-shadeblade": "Shadeblade",
  "combat-ensnaring-body-spider": "Web Spider", "combat-ensnaring-body-briar": "Briar",
  "combat-venomous-body-cobra": "Cobra", "combat-venomous-body-viper": "Viper",
};
/** Every attribute body half of those attributes' enemies wear on the board
 * (`ATTRIBUTE_BODIES` in render/tile-painters.ts), each with its attribute,
 * shown below the grid. */
export const ATTRIBUTE_BODY_LAB: readonly { id: string; name: string; attribute: string }[] =
  Object.entries(ATTRIBUTE_BODIES).flatMap(([attribute, ids]) => ids.map(id => ({ id, name: BODY_NAMES[id] ?? id, attribute })));

/** Every legacy enemy name, Tower zones first, then the Delve's. */
export const LEGACY_LAB_ENEMIES: readonly { name: string; profile: EnemyProfile }[] = [
  ...TOWER_ZONE_ENEMIES.flat(),
  ...DELVE_ENEMY_NAMES.map(name => ({ name, profile: "balanced" as const })),
];

/** A stand-in legacy name for each profile, so the roster resolves it. */
const ROSTER_STAND_IN: Record<EnemyProfile, string> = Object.fromEntries(
  ROSTER_PROFILES.map(profile => [profile, TOWER_ZONE_ENEMIES[0]!.find(e => e.profile === profile)!.name]),
) as Record<EnemyProfile, string>;

/** One lab enemy, with the attribute applied. */
export function labEnemy(name: string, profile: EnemyProfile, strength: EnemyStrength, attribute: string): Enemy {
  const extra = ENEMY_LAB_ATTRIBUTES.find(a => a.id === attribute)?.apply ?? {};
  return { name, hp: 1, attack: 1, defense: 0, tier: enemyTier(strength), strength, profile, ...extra };
}

/** A row of the grid: its heading and its enemy in each attribute column,
 * with the title the game gives it. */
export type EnemyLabRow = { heading: string; cells: { attribute: string; enemy: Enemy; title: string }[] };

/** The grid for one view, profile and rank (`"all"` for every one). The
 * roster view has a row per profile and rank, its sprite and name chosen by
 * both; the legacy one a row per enemy and rank, filtered by its profile. */
export function enemyLabRows(view: "roster" | "legacy", profile: EnemyProfile | "all", rank: EnemyStrength | "all"): EnemyLabRow[] {
  const ranks = rank === "all" ? ENEMY_LAB_RANKS : ENEMY_LAB_RANKS.filter(r => r.id === rank);
  const legacy = view === "legacy";
  const profileName = (id: EnemyProfile) => ENEMY_LAB_PROFILES.find(p => p.id === id)!.name;
  const bases = (legacy
    ? LEGACY_LAB_ENEMIES.map(e => ({ heading: `${e.name} · ${profileName(e.profile)}`, name: e.name, profile: e.profile }))
    : ENEMY_LAB_PROFILES.map(p => ({ heading: p.name, name: ROSTER_STAND_IN[p.id], profile: p.id })))
    .filter(b => profile === "all" || b.profile === profile);
  return bases.flatMap(base => ranks.map(r => ({
    heading: `${base.heading} · ${r.name}`,
    cells: ENEMY_LAB_ATTRIBUTES.map(a => {
      const enemy = labEnemy(base.name, base.profile, r.id, a.id);
      return { attribute: a.id, enemy, title: enemyTitle(enemy, legacy) };
    }),
  })));
}
