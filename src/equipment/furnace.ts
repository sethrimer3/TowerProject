// The Forge's Furnace Upgrades: permanent bonuses bought a level at a time
// on the Forge tab once the Catacombs are open, and Mana, the currency idle
// workers make once the Mana Forge stands. Pure data and arithmetic, so the
// Forge's settle, the desk and the panel all read the same numbers.
import type { IngotId } from "../catacombs/catalog.ts";
import type { EquipRarity } from "./balance.ts";
import { EQUIP_MATERIAL_IDS, type EquipMaterialId } from "./catalog.ts";

export type FurnaceUpgradeId = "manaForge" | "forgeCapacity" | "manaProduction" | "manaCapacity";
/** What a Furnace Upgrade can cost: Mana, Gold, a Catacombs Ingot or an
 * element's bars. */
export type FurnaceCurrency = "mana" | "gold" | IngotId | EquipMaterialId;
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
  /** An upgrade that must be owned first. */
  needs?: FurnaceUpgradeId;
};

/** Mana Production's Ingots by level: 5 to 40 Brass, then Iron from 5 by
 * 5s to 80, then Steel from 10 by 10s. */
const PRODUCTION_INGOTS: readonly [IngotId, number][] = [
  ["brass", 5], ["brass", 10], ["brass", 20], ["brass", 40],
  ...Array.from({ length: 16 }, (_, k): [IngotId, number] => ["iron", 5 * (k + 1)]),
  ...Array.from({ length: 5 }, (_, k): [IngotId, number] => ["steel", 10 * (k + 1)]),
];
/** Forge Capacity's queue slots a level, on the queue's 20. */
export const FORGE_CAPACITY_STEP = 1;
/** Mana Capacity's bonus a level: +10% of the base capacity. */
export const MANA_CAPACITY_STEP = 0.1;
/** Mana Production's bonus a level: +2% Mana from each idle worker. */
export const MANA_PRODUCTION_STEP = 0.02;

export const FURNACE_UPGRADES: readonly FurnaceUpgrade[] = [
  {
    id: "manaForge", name: "Mana Forge", cap: 1, max: 1,
    each: "Idle workers make Mana",
    total: () => "",
    price: () => [{ currency: "gold", amount: 10_000 }, ...EQUIP_MATERIAL_IDS.map((m) => ({ currency: m, amount: 100 }))],
  },
  {
    id: "forgeCapacity", name: "Forge Capacity", cap: 80, max: 80, needs: "manaForge",
    each: "+1 queue slot",
    total: (level) => (level ? `+${level * FORGE_CAPACITY_STEP}` : ""),
    price: (level) => [{ currency: "mana", amount: 100 * level }, { currency: "gold", amount: 1000 * level }],
  },
  {
    id: "manaProduction", name: "Mana Production", cap: 20, max: 25, needs: "manaForge",
    each: "+2% Mana per idle worker",
    total: (level) => (level ? `+${level * 2}%` : ""),
    price: (level) => {
      const [ingot, amount] = PRODUCTION_INGOTS[level - 1];
      return [{ currency: "mana", amount: 500 * level }, { currency: ingot, amount }];
    },
  },
  {
    id: "manaCapacity", name: "Mana Capacity", cap: 25, max: 25, needs: "manaForge",
    each: "+10% Mana capacity",
    total: (level) => (level ? `+${level * 10}%` : ""),
    price: (level) => [{ currency: "mana", amount: 1000 * level }],
  },
];
export const furnaceUpgrade = (id: FurnaceUpgradeId) => FURNACE_UPGRADES.find((u) => u.id === id)!;

/** What the save keeps of the Furnace: each upgrade's level. */
export type FurnaceLevels = Partial<Record<FurnaceUpgradeId, number>>;
export const furnaceLevel = (levels: FurnaceLevels, id: FurnaceUpgradeId) => levels[id] ?? 0;
/** The levels `id` can reach now. Later unlocks will raise it to `max`. */
export const furnaceCap = (id: FurnaceUpgradeId) => furnaceUpgrade(id).cap;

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
 * multiplier, which Mana Capacity raises by 10% of the base a level. */
export const manaCapacity = (workers: number, levels: FurnaceLevels = {}) =>
  Math.round(workers * MANA_PER_WORKER * (MANA_CAPACITY_MULTIPLIER + MANA_CAPACITY_STEP * furnaceLevel(levels, "manaCapacity")));

/** The Mana a Reforge costs, by the rarity (and Stars) it makes: none below
 * Legendary. */
const REFORGE_MANA: Partial<Record<EquipRarity, number>> = { legendary: 10_000, mythic: 30_000, ancestral: 100_000 };
/** Each Ancestral Star's Mana: 120,000 for the first, 20,000 more each. */
const STAR_MANA = 100_000, STAR_MANA_STEP = 20_000;
export const reforgeMana = (rarity: EquipRarity, stars = 0) =>
  rarity === "ancestral" && stars > 0 ? STAR_MANA + STAR_MANA_STEP * stars : (REFORGE_MANA[rarity] ?? 0);
