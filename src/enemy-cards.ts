import type { Enemy, EnemyProfile, EnemyStrength } from "./entities.ts";
import { ENEMY_LAB_ATTRIBUTES, ENEMY_LAB_PROFILES, ENEMY_LAB_RANKS } from "./enemy-lab.ts";
import { enemyFirstFloor } from "./enemies/schedule.ts";
import { getTowerGateEnemy } from "./enemies/scaling.ts";
import { rosterEntry } from "./enemies/roster.ts";
import { TOWER_SECTION } from "./config.ts";
import { tierTile } from "./tiers.ts";
import { fastCarry } from "./enemies/fast.ts";
import { ARMORED_DEF } from "./combat.ts";
import { snap } from "./exact.ts";

/** The Enemy Cards tab of the Developer Sprites Lab (ui/enemy-cards.ts): a
 * few roster enemies as trading cards, each with the board's own art, the
 * stats it really has where it first stands, its trait and a line of lore.
 * Presentation only: it builds plain Enemy values and never touches a Game. */

/** A card's trait: the lab attribute it wears (`plain` for none). */
type CardTrait = "plain" | "fast" | "ranged" | "shielded" | "flying" | "armored" | "assassin" | "venomous" | "ensnaring";

/** Where a card's enemy stands: the Tower it is first met in and the floor
 * (counting from 1) its stats are read on. */
export type EnemyCardSpec = {
  id: string;
  profile: EnemyProfile;
  strength: EnemyStrength;
  trait: CardTrait;
  tower: number;
  /** Counting from 1. Left out: the first floor its rank stands on. */
  floor?: number;
  flavor: string;
};

/** The deck, weakest first. Each trait's Tower is where it first appears
 * (docs/gameplay/fights.md), and none is a trait bosses never carry. */
export const ENEMY_CARD_SPECS: readonly EnemyCardSpec[] = [
  { id: "cave-fangling", profile: "attackHeavy", strength: "weak", trait: "plain", tower: 1,
    flavor: "It was the runt of the litter, and it has been biting ankles to make up for it ever since." },
  { id: "tunnel-ratfolk-scout", profile: "balanced", strength: "normal", trait: "fast", tower: 2,
    flavor: "Every scout who reached the stairs first was promoted, so the ratfolk learned never to walk." },
  { id: "granite-wardscarab", profile: "defenseHeavy", strength: "strong", trait: "shielded", tower: 4,
    flavor: "The old wardens carved one rune on its shell, and the shell has been holding a grudge ever since." },
  { id: "dread-vampire-bat", profile: "attackHeavy", strength: "elite", trait: "flying", tower: 5,
    flavor: "Climbers count the floors they clear, while the bats count the climbers who never looked up." },
  { id: "runic-viper", profile: "defenseHeavy", strength: "elite", trait: "venomous", tower: 8,
    flavor: "The mages bred it to guard their scrolls, then found it had learned to read the poison ones." },
  { id: "crowned-dungeon-ooze", profile: "balanced", strength: "boss", trait: "plain", tower: 1, floor: TOWER_SECTION,
    flavor: "It swallowed a king's crown on floor ten and has ruled the ten floors below it ever since." },
  { id: "adamant-armadillo", profile: "defenseHeavy", strength: "greaterBoss", trait: "plain", tower: 1, floor: 100,
    flavor: "Miners spent a century cutting through the Tower's hardest stone, only to find it curled up inside." },
];

/** What each trait does, in a sentence, for the card's rules box. */
const TRAIT_RULES: Record<CardTrait, string> = {
  plain: "",
  fast: "Strikes before the hero, so it always lands a blow.",
  ranged: "Shoots the hero from a distance, through walls and doors.",
  shielded: "Monsters in its bubble take 60% less damage until it falls.",
  flying: "Shoots from above. Only arrows can reach it.",
  armored: "Twice the DEF.",
  assassin: "Each strike has a 10% chance to hit twice as hard.",
  venomous: "Each strike and shot poisons the hero, even one DEF stops.",
  ensnaring: "Each strike and shot may snare the hero.",
};

/** What a boss's rank adds to its rules box. */
const RANK_RULES: Partial<Record<EnemyStrength, string>> = {
  boss: "Guards the stairs on every tenth floor.",
  greaterBoss: "Summoned. Twice a boss's ATK, DEF and HP.",
};

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

/** A card's tier, F to SSS, from the kills of its species: each raises the
 * card's metal and its effects. The kills are lifetime totals of that roster
 * species (`profile.kills`), so a tier, once reached, is never lost. */
export const CARD_TIERS = [
  { id: "F", metal: "Stone", kills: 0 },
  { id: "E", metal: "Copper", kills: 100 },
  { id: "D", metal: "Silver", kills: 1_000 },
  { id: "C", metal: "Gold", kills: 10_000 },
  { id: "B", metal: "Platinum", kills: 50_000 },
  { id: "A", metal: "Diamond", kills: 250_000 },
  { id: "S", metal: "Holo Diamond", kills: 1_000_000 },
  { id: "SS", metal: "Prismatic", kills: 5_000_000 },
  { id: "SSS", metal: "Celestial", kills: 25_000_000 },
] as const;
export type CardTier = (typeof CARD_TIERS)[number];
export type CardTierId = CardTier["id"];

/** The tier `kills` of a species reach. */
export const cardTier = (kills: number): CardTier => CARD_TIERS.reduce<CardTier>((at, t) => (kills >= t.kills ? t : at), CARD_TIERS[0]);
/** The tier after `tier`, if any. */
export const nextCardTier = (tier: CardTier): CardTier | undefined => CARD_TIERS[CARD_TIERS.indexOf(tier) + 1];

/** A finished card: everything its face shows. */
export type EnemyCard = {
  id: string;
  /** The roster species whose kills raise its tier. */
  species: string;
  enemy: Enemy;
  name: string;
  /** The type line: rank and profile. */
  type: string;
  traitName?: string;
  rules: string[];
  flavor: string;
  /** Where the stats are read: *Tower V · Floor 41*. */
  where: string;
  /** Pips for the rank, as the board's chevrons: weak shows one down. */
  pips: number;
  stats: { attack: number; defense: number; hp: number };
  profile: EnemyProfile;
};

const PIPS: Record<EnemyStrength, number> = { weak: 1, normal: 0, strong: 1, elite: 2, boss: 3, greaterBoss: 4 };

/** The card for `spec`: the enemy as that Tower's floor makes it, its tier
 * factor applied, with the trait's own changes. */
export function enemyCard(spec: EnemyCardSpec): EnemyCard {
  const floor = spec.floor ?? (spec.strength === "weak" || spec.strength === "normal" || spec.strength === "boss" || spec.strength === "greaterBoss"
    ? 1 : enemyFirstFloor(spec.strength, spec.tower));
  const base = tierTile({ kind: "enemy", enemy: getTowerGateEnemy(floor - 1, spec.strength, spec.profile, spec.tower) }, spec.tower).enemy!;
  const trait = ENEMY_LAB_ATTRIBUTES.find(a => a.id === spec.trait)!;
  // As the floor makes them: Fast raises ATK to its carry, Armored doubles DEF.
  const enemy: Enemy = {
    ...base, ...trait.apply,
    attack: spec.trait === "fast" ? Math.max(base.attack, fastCarry("tower", spec.tower)) : base.attack,
    defense: spec.trait === "armored" ? snap(base.defense * ARMORED_DEF) : base.defense,
  };
  const rank = ENEMY_LAB_RANKS.find(r => r.id === spec.strength)!.name;
  const profile = ENEMY_LAB_PROFILES.find(p => p.id === spec.profile)!.name;
  return {
    id: spec.id,
    species: rosterEntry(enemy)?.id ?? spec.id,
    enemy,
    // The roster's name alone: rank and trait have their own lines.
    name: rosterEntry(enemy)?.name ?? base.name,
    type: `${rank} · ${profile}`,
    traitName: spec.trait === "plain" ? undefined : trait.name,
    rules: [TRAIT_RULES[spec.trait], RANK_RULES[spec.strength] ?? ""].filter(Boolean),
    flavor: spec.flavor,
    where: `Tower ${ROMAN[spec.tower] ?? spec.tower} · Floor ${floor}`,
    pips: PIPS[spec.strength],
    stats: { attack: enemy.attack, defense: enemy.defense, hp: enemy.hp },
    profile: spec.profile,
  };
}

/** Every card in the deck. */
export const enemyCards = () => ENEMY_CARD_SPECS.map(enemyCard);
