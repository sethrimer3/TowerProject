// The Forge Upgrades (the code's "furnace" upgrades): permanent bonuses
// bought a level at a time on the Forge tab, each revealed by a Goal or by
// an earlier upgrade's level, and Mana, the currency idle workers make once
// the Mana Forge stands. Pure data and arithmetic, so the
// Forge's settle, the desk and the panel all read the same numbers.
import type { IngotId } from "../catacombs/catalog.ts";
import type { GoalUnlock } from "../goals.ts";
import type { EquipRarity } from "./balance.ts";
import { EQUIP_MATERIAL_IDS, type EquipMaterialId } from "./catalog.ts";
import { CONVERSION_LEVELS, CONVERSION_STEP, CRYSTAL_BOOST_LEVELS, CRYSTAL_BOOST_STEP, CRYSTAL_DURATION_LEVELS, CRYSTAL_DURATION_STEP, CRYSTAL_IDS, CRYSTAL_UNLOCK_MANA, CRYSTAL_XP_LEVELS, CRYSTAL_XP_STEP, rarityName, type CrystalLevels } from "../crystals/crystals.ts";

export type FurnaceUpgradeId =
  | "manaForge" | "forgeCapacity" | "manaProduction" | "manaCapacity"
  | "fireAutoQueue" | "waterAutoQueue" | "earthAutoQueue" | "airAutoQueue"
  | "rarityCap" | "manaCrystals" | "crystalConversion" | "crystalXp" | "crystalBoost" | "crystalDuration";
/** What reveals a Forge Upgrade: a Goal's unlock claimed, or another
 * upgrade raised to a level. Until then the list shows it as "???" with a
 * hint saying how to reveal it (`revealHint` in ui/forge-panel.ts), and it
 * can't be bought. */
export type FurnaceReveal = { goal: GoalUnlock } | { upgrade: FurnaceUpgradeId; level: number } | { catacombs: true } | { skill: "manaCrystals" };

/** What a Forge Upgrade can cost: Mana, Gold, Gems, a Catacombs Ingot or
 * an element's bars. */
export type FurnaceCurrency = "mana" | "gold" | "gems" | IngotId | EquipMaterialId;
export type FurnacePrice = { currency: FurnaceCurrency; amount: number }[];

export type FurnaceUpgrade = {
  id: FurnaceUpgradeId;
  name: string;
  /** The levels open now; `max` once later unlocks add theirs. */
  cap: number;
  max: number;
  /** What a level does, for the upgrade's block. */
  each: string;
  /** What the levels bought add up to, or "" when the line says it all. */
  total: (level: number) => string;
  /** The price of level `level` (from 1). */
  price: (level: number) => FurnacePrice;
  /** What reveals it, and lets it be bought. */
  reveal: FurnaceReveal;
};

/** Mana Production's Ingots by level: 5 to 40 Brass, then Iron from 5 by
 * 5s to 80, then Steel from 10 by 10s. */
const PRODUCTION_INGOTS: readonly [IngotId, number][] = [
  ["brass", 5], ["brass", 10], ["brass", 20], ["brass", 40],
  ...Array.from({ length: 16 }, (_, k): [IngotId, number] => ["iron", 5 * (k + 1)]),
  ...Array.from({ length: 5 }, (_, k): [IngotId, number] => ["steel", 10 * (k + 1)]),
];
/** Forge Work Queue Capacity's queue slots a level, on the queue's 20. */
export const FORGE_CAPACITY_STEP = 1;
/** Forge Mana Capacity's bonus a level: +10% of the base capacity. */
export const MANA_CAPACITY_STEP = 0.1;
/** Mana Production's bonus a level: +2% Mana from each idle worker. */
export const MANA_PRODUCTION_STEP = 0.02;

/** An element's Ore Auto-Queue: one level, 250 of its bars and 1,000 Mana,
 * revealed once Forge Work Queue Capacity is at its most. */
const autoQueue = (id: FurnaceUpgradeId, ore: EquipMaterialId, name: string): FurnaceUpgrade => ({
  id, name: `${name} Ore Auto-Queue`, cap: 1, max: 1,
  each: `Auto-queue ${name} ore`,
  total: () => "",
  price: () => [{ currency: ore, amount: 250 }, { currency: "mana", amount: 1000 }],
  reveal: { upgrade: "forgeCapacity", level: FORGE_CAPACITY_MAX },
});
/** Equipment Rarity Cap's levels, each the rarity (and Stars) it lets a
 * Reforge make and its price: Mana, Gold, Gems and Ingots. */
export const RARITY_CAP_LEVELS: readonly { rarity: EquipRarity; stars: number; mana: number; gold: number; gems: number; ingot: IngotId; ingots: number }[] = [
  { rarity: "legendary", stars: 0, mana: 8000, gold: 1e6, gems: 500, ingot: "brass", ingots: 100 },
  { rarity: "mythic", stars: 0, mana: 25_000, gold: 1e7, gems: 1000, ingot: "brass", ingots: 1000 },
  { rarity: "ancestral", stars: 0, mana: 75_000, gold: 1e8, gems: 1500, ingot: "iron", ingots: 100 },
  { rarity: "ancestral", stars: 1, mana: 100_000, gold: 1e9, gems: 2000, ingot: "iron", ingots: 1000 },
  { rarity: "ancestral", stars: 2, mana: 120_000, gold: 1e10, gems: 2500, ingot: "steel", ingots: 100 },
  { rarity: "ancestral", stars: 3, mana: 140_000, gold: 1e11, gems: 3000, ingot: "steel", ingots: 1000 },
  { rarity: "ancestral", stars: 4, mana: 160_000, gold: 1e12, gems: 3500, ingot: "nickel", ingots: 100 },
  { rarity: "ancestral", stars: 5, mana: 180_000, gold: 1e13, gems: 4000, ingot: "nickel", ingots: 1000 },
];
/** The Equipment Rarity Cap level a Reforge into `rarity` with `stars`
 * needs: 1 for Legendary, 2 for Mythic, 3 for Ancestral and one more for
 * each Star; 0 below Legendary. */
export const rarityCapNeeded = (rarity: EquipRarity, stars = 0) => {
  const at = RARITY_CAP_LEVELS.findIndex((l) => l.rarity === rarity && l.stars === stars);
  return at < 0 ? 0 : at + 1;
};
const RARITY_NAMES: Partial<Record<EquipRarity, string>> = { legendary: "Legendary", mythic: "Mythic", ancestral: "Ancestral" };

/** A Mana Crystal upgrade: `levels` levels of `step` more of `what` each,
 * priced `mana` Mana times the level, revealed by Mana Crystals' first level. */
function crystalUpgrade(id: FurnaceUpgradeId, name: string, levels: number, step: number, what: string, mana: number): FurnaceUpgrade {
  const percent = Math.round(step * 100);
  return {
    id, name, cap: levels, max: levels,
    each: `+${percent}% ${what}`,
    total: (level) => (level ? `+${level * percent}%` : ""),
    price: (level) => [{ currency: "mana", amount: mana * level }],
    reveal: { upgrade: "manaCrystals", level: 1 },
  };
}
/** Forge Work Queue Capacity's levels: 30, for 50 queue slots. */
const FORGE_CAPACITY_MAX = 30;

export const FURNACE_UPGRADES: readonly FurnaceUpgrade[] = [
  {
    id: "manaForge", name: "Mana Forge", cap: 1, max: 1,
    each: "Idle workers make Mana",
    total: () => "",
    price: () => [...EQUIP_MATERIAL_IDS.map((m) => ({ currency: m, amount: 100 })), { currency: "gold", amount: 10_000 }],
    reveal: { goal: "manaForge" },
  },
  {
    id: "forgeCapacity", name: "Forge Work Queue Capacity", cap: FORGE_CAPACITY_MAX, max: FORGE_CAPACITY_MAX,
    each: "+1 queue slot",
    total: (level) => (level ? `+${level * FORGE_CAPACITY_STEP}` : ""),
    price: (level) => [{ currency: "mana", amount: 100 * level }, { currency: "gold", amount: 1000 * level }],
    reveal: { upgrade: "manaForge", level: 1 },
  },
  {
    id: "manaProduction", name: "Mana Production", cap: 20, max: 25,
    each: "+2% Mana per idle worker",
    total: (level) => (level ? `+${level * 2}%` : ""),
    price: (level) => {
      const [ingot, amount] = PRODUCTION_INGOTS[level - 1];
      return [{ currency: "mana", amount: 500 * level }, { currency: ingot, amount }];
    },
    reveal: { upgrade: "manaForge", level: 1 },
  },
  {
    id: "manaCapacity", name: "Forge Mana Capacity", cap: 25, max: 25,
    each: "+10% Mana capacity",
    total: (level) => (level ? `+${level * 10}%` : ""),
    price: (level) => [{ currency: "mana", amount: 1000 * level }],
    reveal: { upgrade: "forgeCapacity", level: 10 },
  },
  autoQueue("fireAutoQueue", "fire", "Fire"),
  autoQueue("waterAutoQueue", "water", "Water"),
  autoQueue("earthAutoQueue", "earth", "Earth"),
  autoQueue("airAutoQueue", "air", "Air"),
  {
    id: "rarityCap", name: "Equipment Rarity Cap", cap: RARITY_CAP_LEVELS.length, max: RARITY_CAP_LEVELS.length,
    each: "Reforge one rarity or Star higher",
    total: (level) => {
      const top = RARITY_CAP_LEVELS[level - 1];
      return top ? `${RARITY_NAMES[top.rarity]}${top.stars ? ` ${top.stars}★` : ""}` : "";
    },
    price: (level) => {
      const l = RARITY_CAP_LEVELS[level - 1];
      return [{ currency: "mana", amount: l.mana }, { currency: "gold", amount: l.gold }, { currency: "gems", amount: l.gems }, { currency: l.ingot, amount: l.ingots }];
    },
    reveal: { catacombs: true },
  },
  {
    id: "manaCrystals", name: "Mana Crystals", cap: CRYSTAL_IDS.length, max: CRYSTAL_IDS.length,
    each: "Make Mana Crystals one rarity higher",
    total: (level) => (level ? rarityName(CRYSTAL_IDS[level - 1]) : ""),
    price: (level) => [{ currency: "mana", amount: CRYSTAL_UNLOCK_MANA * level }],
    reveal: { skill: "manaCrystals" },
  },
  crystalUpgrade("crystalConversion", "Mana Crystal Conversion", CONVERSION_LEVELS, CONVERSION_STEP, "Mana Crystals from each conversion", 1000),
  crystalUpgrade("crystalXp", "Mana Crystal XP Bonus", CRYSTAL_XP_LEVELS, CRYSTAL_XP_STEP, "Mana Crystal card XP bonus", 1000),
  crystalUpgrade("crystalBoost", "Mana Crystal Boost", CRYSTAL_BOOST_LEVELS, CRYSTAL_BOOST_STEP, "Mana Crystal power boost", 500),
  crystalUpgrade("crystalDuration", "Mana Crystal Duration", CRYSTAL_DURATION_LEVELS, CRYSTAL_DURATION_STEP, "Mana Crystal duration", 500),
];
export const furnaceUpgrade = (id: FurnaceUpgradeId) => FURNACE_UPGRADES.find((u) => u.id === id)!;

/** What the save keeps of the Furnace: each upgrade's level. */
export type FurnaceLevels = Partial<Record<FurnaceUpgradeId, number>>;
export const furnaceLevel = (levels: FurnaceLevels, id: FurnaceUpgradeId) => levels[id] ?? 0;
/** The levels `id` can reach now. Later unlocks will raise it to `max`. */
export const furnaceCap = (id: FurnaceUpgradeId) => furnaceUpgrade(id).cap;
/** Whether `id` is at its cap. */
export const furnaceMaxed = (levels: FurnaceLevels, id: FurnaceUpgradeId) => furnaceLevel(levels, id) >= furnaceCap(id);
/** Whether `id` is revealed: its Goal claimed (`goal` asks), the upgrade it
 * waits on at its level, or the Catacombs open (`catacombs`). */
export const furnaceRevealed = (id: FurnaceUpgradeId, levels: FurnaceLevels, goal: (what: GoalUnlock) => boolean, catacombs = false, crystals = false) => {
  const r = furnaceUpgrade(id).reveal;
  return "goal" in r ? goal(r.goal) : "catacombs" in r ? catacombs : "skill" in r ? crystals : furnaceLevel(levels, r.upgrade) >= r.level;
};
/** The Forge Upgrade levels the Mana Crystals read. */
export const crystalLevels = (levels: FurnaceLevels): CrystalLevels => ({
  unlocked: furnaceLevel(levels, "manaCrystals"), conversion: furnaceLevel(levels, "crystalConversion"),
  xp: furnaceLevel(levels, "crystalXp"), boost: furnaceLevel(levels, "crystalBoost"), duration: furnaceLevel(levels, "crystalDuration"),
});

/** Each element's Ore Auto-Queue. */
export const AUTO_QUEUE_UPGRADES: Record<EquipMaterialId, FurnaceUpgradeId> = {
  fire: "fireAutoQueue", water: "waterAutoQueue", earth: "earthAutoQueue", air: "airAutoQueue",
};
/** The ores whose Auto-Queue is owned, in `EQUIP_MATERIAL_IDS` order. */
export const autoQueueOres = (levels: FurnaceLevels) =>
  EQUIP_MATERIAL_IDS.filter((m) => furnaceLevel(levels, AUTO_QUEUE_UPGRADES[m]) > 0);

// --- Mana ---

/** The Mana an idle worker makes each second, before Mana Production. */
export const MANA_PER_SECOND = 0.01;
/** The Mana each worker's place holds. */
export const MANA_PER_WORKER = 1000;
/** The Mana Capacity Multiplier before any upgrade raises it. */
export const MANA_CAPACITY_MULTIPLIER = 1;

/** Whether idle workers make Mana: the Mana Forge owned. */
export const manaOn = (levels: FurnaceLevels) => furnaceLevel(levels, "manaForge") > 0;
/** The Mana each idle worker makes a second. */
export const manaRate = (levels: FurnaceLevels) =>
  MANA_PER_SECOND * (1 + MANA_PRODUCTION_STEP * furnaceLevel(levels, "manaProduction"));
/** The most Mana the Forge holds: its workers × 1000 × the capacity
 * multiplier, which Forge Mana Capacity raises by 10% of the base a level. */
export const manaCapacity = (workers: number, levels: FurnaceLevels = {}) =>
  Math.round(workers * MANA_PER_WORKER * (MANA_CAPACITY_MULTIPLIER + MANA_CAPACITY_STEP * furnaceLevel(levels, "manaCapacity")));

/** The Mana a Reforge costs, by the rarity (and Stars) it makes: none below
 * Legendary. */
const REFORGE_MANA: Partial<Record<EquipRarity, number>> = { legendary: 10_000, mythic: 30_000, ancestral: 100_000 };
/** Each Ancestral Star's Mana: 120,000 for the first, 20,000 more each. */
const STAR_MANA = 100_000, STAR_MANA_STEP = 20_000;
export const reforgeMana = (rarity: EquipRarity, stars = 0) =>
  rarity === "ancestral" && stars > 0 ? STAR_MANA + STAR_MANA_STEP * stars : (REFORGE_MANA[rarity] ?? 0);
