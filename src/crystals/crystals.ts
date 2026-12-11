// Mana Crystals: a currency the Forge converts from Mana and Gems, one
// denomination a card rarity, spent on a hand card in a Tower climb to boost
// its XP and its powers for a number of turns. Pure data and arithmetic, so
// the desk, the Forge panel, the hand's pop-up and the run read the same numbers.
import type { CardId } from "../cards/cards.ts";
import { CARD_RARITIES, CARD_RARITY_NAMES, firstLevelOf, rarityRank, type CardRarity } from "../cards/rarity.ts";
import type { CrystalBoosts } from "../cards/powers.ts";
import { isRecord, wholeIn } from "../save/decode.ts";
import { snap } from "../exact.ts";

/** A Mana Crystal's rarity: a card rarity's, or Divine, a placeholder above
 * Mythic that nothing makes or spends yet. */
export type CrystalId = CardRarity | "divine";
/** The crystals in use, base first: one a card rarity. */
export const CRYSTAL_IDS: readonly CardRarity[] = CARD_RARITIES;

export type CrystalDef = {
  name: string;
  /** What one conversion costs. */
  mana: number;
  gems: number;
  /** The card XP gained while it works, in percent more. */
  xp: number;
  /** What it adds to each power it boosts, in percent, before Mana Crystal Boost. */
  effect: number;
  /** The turns one crystal works, before Mana Crystal Duration. */
  turns: number;
};
/** Each crystal: its price, and what it does on a card. Divine is a
 * placeholder, priced and drawn but neither made nor spent. */
export const CRYSTALS: Record<CrystalId, CrystalDef> = {
  base: { name: "Base Crystal", mana: 10, gems: 1, xp: 25, effect: 6, turns: 200 },
  common: { name: "Common Crystal", mana: 40, gems: 5, xp: 50, effect: 8, turns: 300 },
  uncommon: { name: "Uncommon Crystal", mana: 160, gems: 20, xp: 75, effect: 10, turns: 400 },
  rare: { name: "Rare Crystal", mana: 500, gems: 60, xp: 100, effect: 12, turns: 500 },
  epic: { name: "Epic Crystal", mana: 1000, gems: 125, xp: 150, effect: 14, turns: 600 },
  legendary: { name: "Legendary Crystal", mana: 1600, gems: 200, xp: 200, effect: 17, turns: 700 },
  mythic: { name: "Mythic Crystal", mana: 2250, gems: 300, xp: 250, effect: 20, turns: 800 },
  divine: { name: "Divine Crystal", mana: 3000, gems: 400, xp: 300, effect: 25, turns: 900 },
};
/** Each crystal's sprite (`public/assets/style/crystal-<id>.png`). */
export const crystalSprite = (id: CrystalId) => `crystal-${id}`;
export const crystalName = (id: CrystalId) => CRYSTALS[id].name;
export const rarityName = (id: CardRarity) => CARD_RARITY_NAMES[id];

// --- The Forge Upgrades' numbers (equipment/furnace.ts lists them) ---

/** Mana Crystals' levels: one a crystal, base first, each 10,000 Mana more. */
export const CRYSTAL_UNLOCK_MANA = 10_000;
/** Mana Crystal Conversion: +2% crystals from each conversion a level, 50 levels. */
export const CONVERSION_STEP = 0.02, CONVERSION_LEVELS = 50;
/** Mana Crystal XP Bonus: +3% of each crystal's XP bonus a level, 50 levels. */
export const CRYSTAL_XP_STEP = 0.03, CRYSTAL_XP_LEVELS = 50;
/** Mana Crystal Boost: +1% of each crystal's power boost a level, 100 levels. */
export const CRYSTAL_BOOST_STEP = 0.01, CRYSTAL_BOOST_LEVELS = 100;
/** Mana Crystal Duration: +2% of each crystal's turns a level, 100 levels. */
export const CRYSTAL_DURATION_STEP = 0.02, CRYSTAL_DURATION_LEVELS = 100;

/** The Forge Upgrade levels the crystals read. */
export type CrystalLevels = { unlocked: number; conversion: number; xp: number; boost: number; duration: number };
export const NO_CRYSTAL_LEVELS: CrystalLevels = { unlocked: 0, conversion: 0, xp: 0, boost: 0, duration: 0 };

/** Whether `id` can be made and spent: Mana Crystals at its level or above. */
export const crystalUnlocked = (id: CrystalId, levels: CrystalLevels) => id !== "divine" && rarityRank(id) < levels.unlocked;
/** The crystals open now, base first. */
export const unlockedCrystals = (levels: CrystalLevels) => CRYSTAL_IDS.filter((id) => crystalUnlocked(id, levels));
/** The crystals one conversion makes: 1, and 2% more a Conversion level. */
export const conversionYield = (levels: CrystalLevels) => snap(1 + CONVERSION_STEP * levels.conversion);
/** The card XP percent `id` adds while it works. */
export const crystalXp = (id: CrystalId, levels: CrystalLevels) => snap(CRYSTALS[id].xp * (1 + CRYSTAL_XP_STEP * levels.xp));
/** The percent `id` adds to each power it boosts. */
export const crystalEffect = (id: CrystalId, levels: CrystalLevels) => snap(CRYSTALS[id].effect * (1 + CRYSTAL_BOOST_STEP * levels.boost));
/** The turns one `id` works. */
export const crystalTurns = (id: CrystalId, levels: CrystalLevels) => Math.round(CRYSTALS[id].turns * (1 + CRYSTAL_DURATION_STEP * levels.duration));

// --- Held crystals ---

/** The crystals held, by rarity: fractions, shown whole. */
export type CrystalsHeld = Partial<Record<CardRarity, number>>;
export const heldOf = (held: CrystalsHeld, id: CardRarity) => held[id] ?? 0;
/** The whole crystals of `id` that can be spent. */
export const spendable = (held: CrystalsHeld, id: CardRarity) => Math.floor(heldOf(held, id) + 1e-9);
/** The most conversions of `id` the Mana and Gems held pay for. */
export const conversionsAfforded = (id: CardRarity, mana: number, gems: number) =>
  Math.max(0, Math.min(Math.floor(mana / CRYSTALS[id].mana), Math.floor(gems / CRYSTALS[id].gems)));

export function decodeCrystalsHeld(raw: unknown): CrystalsHeld {
  const out: CrystalsHeld = {};
  if (!isRecord(raw)) return out;
  for (const id of CRYSTAL_IDS) {
    const n = raw[id];
    if (typeof n === "number" && Number.isFinite(n) && n > 0 && n < 1e15) out[id] = snap(n);
  }
  return out;
}

// --- A card's boost ---

/** A card's crystal boost: the crystal working and the turns it has left. */
export type CardCrystal = { rarity: CardRarity; turns: number };
/** Each card's boost, kept across climbs; a card without one is left out. */
export type CardCrystals = Partial<Record<CardId, CardCrystal>>;

/** The boosts saved, on the cards `known` (CARD_IDS, passed in, so this
 * module stays clear of the cards' import web). */
export function decodeCardCrystals(raw: unknown, known: readonly CardId[]): CardCrystals {
  const out: CardCrystals = {};
  if (!isRecord(raw)) return out;
  for (const card of known) {
    const b = raw[card];
    if (isRecord(b) && (CRYSTAL_IDS as readonly unknown[]).includes(b.rarity) && wholeIn(b.turns, 1, 1e9)) out[card] = { rarity: b.rarity as CardRarity, turns: b.turns };
  }
  return out;
}

/** Whether a card at `level` has levels in `id`'s power, so a crystal of
 * `id` has something of its own to boost: its base power from level 1, each
 * rarity's from that rarity's first level. */
export const cardReaches = (level: number, id: CardRarity) => level >= Math.max(1, firstLevelOf(id));

/** Why `count` crystals of `id` can't go on a card now, or null when they
 * can: none held enough, the crystal still locked, the card short of its
 * rarity, or a higher crystal working on it (it must run out first). */
export type SpendRefusal = "locked" | "level" | "held" | "higher" | "count";
export function spendRefusal(o: { id: CardRarity; count: number; level: number; held: CrystalsHeld; boost: CardCrystal | undefined; levels: CrystalLevels }): SpendRefusal | null {
  if (!crystalUnlocked(o.id, o.levels)) return "locked";
  if (!cardReaches(o.level, o.id)) return "level";
  if (!Number.isInteger(o.count) || o.count < 1) return "count";
  if (o.boost && rarityRank(o.boost.rarity) > rarityRank(o.id)) return "higher";
  if (spendable(o.held, o.id) < o.count) return "held";
  return null;
}
/** The boost `count` crystals of `id` leave on a card working `boost`: the
 * same crystal adds its turns, a higher one replaces a lower one's with its own. */
export const boostAfter = (boost: CardCrystal | undefined, id: CardRarity, count: number, levels: CrystalLevels): CardCrystal => ({
  rarity: id,
  turns: (boost?.rarity === id ? boost.turns : 0) + count * crystalTurns(id, levels),
});
/** The most crystals of `id` that can go on the card now (Max): every whole one held, or none when refused. */
export const spendMax = (o: Omit<Parameters<typeof spendRefusal>[0], "count">) =>
  spendRefusal({ ...o, count: 1 }) ? 0 : spendable(o.held, o.id);

/** What the boosts of the held cards give a run's powers: each card's
 * crystal's rank (powers up to it boosted) and percent. */
export function crystalPowers(boosts: CardCrystals, held: readonly CardId[], levels: CrystalLevels): CrystalBoosts {
  const out: CrystalBoosts = {};
  for (const card of held) {
    const b = boosts[card];
    if (b) out[card] = { rank: rarityRank(b.rarity), percent: crystalEffect(b.rarity, levels) };
  }
  return out;
}
/** A card's XP `xp` with its boost's XP bonus, whole. */
export const boostedXp = (xp: number, boost: CardCrystal | undefined, levels: CrystalLevels) =>
  boost ? Math.round((xp * (100 + crystalXp(boost.rarity, levels))) / 100) : xp;
/** The boosts after a turn: each held card's a turn less, one run out gone. */
export function tickCrystals(boosts: CardCrystals, held: readonly CardId[]): CardCrystals {
  const out: CardCrystals = { ...boosts };
  for (const card of new Set(held)) {
    const b = out[card];
    if (!b) continue;
    if (b.turns > 1) out[card] = { ...b, turns: b.turns - 1 };
    else delete out[card];
  }
  return out;
}
