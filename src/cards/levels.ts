import { CARD_IDS, type CardId } from "./cards.ts";
import { count, isRecord, wholeIn } from "../save/decode.ts";
import { ASCEND_GEMS, ASCEND_RUBIES, CARD_RARITIES, LEVELS_PER_RARITY, rarityAt, rarityRank, type CardRarity } from "./rarity.ts";
import type { UpgradeId } from "../progression/upgrades.ts";
import { seesAll } from "../access.ts";

/** The XP each card level costs, from level 1 to 60: five levels at each
 * step of the schedule to level 20, then each level's step 250 XP more
 * than the one before. */
export const CARD_LEVEL_XP: readonly number[] = (() => {
  const xp = [
    100, 200, 300, 400, 500,
    700, 900, 1100, 1300, 1500,
    1800, 2100, 2400, 2700, 3000,
    3500, 4000, 4500, 5000, 5500,
    6250, 7250, 8500, 10000, 11750,
  ];
  for (let step = xp[24] - xp[23]; xp.length < 60;) xp.push(xp[xp.length - 1] + (step += 250));
  return xp;
})();
/** The highest level any card can reach: a mythic card's last. */
export const MAX_CARD_LEVEL = CARD_LEVEL_XP.length;
/** The XP that reaches level 60: a card gains no more past it. */
export const MAX_CARD_XP = CARD_LEVEL_XP.reduce((a, b) => a + b, 0);
/** The most times a card ascends: uncommon, rare, epic, legendary, mythic. */
export const MAX_ASCENSION = CARD_RARITIES.length - 2;

/** The cards that never activate (the class cards): each gains its XP from
 * the floors completed while the run's hand holds it, one a floor (a floor
 * Skip climbs past too), and from its Tap (cards/class-taps.ts). */
export const PASSIVE_CARDS: ReadonlySet<CardId> = new Set<CardId>(["archer", "healer", "ranger", "merchant", "rogue", "barbarian", "paladin"]);

/** Where a card with `xp` stands under its max level `cap`
 * (`cardMaxLevel`): its level, no higher than the cap; the XP gathered
 * toward the next (`into`, which past the cap keeps gathering, so a cap
 * raised later turns it into levels at once) and what that level costs
 * (`needed`, 0 at level 60); and whether the cap holds it back (`capped`). */
export function cardLevel(xp: number, cap = MAX_CARD_LEVEL) {
  const top = Math.min(cap, MAX_CARD_LEVEL);
  let level = 0, left = Math.min(Math.max(0, xp), MAX_CARD_XP);
  while (level < top && left >= CARD_LEVEL_XP[level]) left -= CARD_LEVEL_XP[level++];
  return { level, into: level < MAX_CARD_LEVEL ? left : 0, needed: CARD_LEVEL_XP[level] ?? 0, capped: level === top };
}
export type CardLevel = ReturnType<typeof cardLevel>;
/** Every card's level summed, each under its cap (`capOf`): it rises with
 * each level-up. */
export const cardLevelTotal = (cardXp: Partial<Record<CardId, number>>, capOf: (id: CardId) => number) =>
  CARD_IDS.reduce((sum, id) => sum + cardLevel(cardXp[id] ?? 0, capOf(id)).level, 0);

/** How many times each card has ascended: 1 once it ascends to uncommon,
 * up to `MAX_ASCENSION` at mythic; a card that never has left out. */
export type CardAscensions = Partial<Record<CardId, number>>;
/** What a card's level reads from the save: its XP and its ascensions. */
export type CardLevelSave = { cardXp: Partial<Record<CardId, number>>; cardAscension: CardAscensions };

/** The highest level `card` reaches before it must ascend again: the last
 * of its rarity's ten (10 for common, 20 once ascended to uncommon, … 60). */
export const cardMaxLevel = (ascension: CardAscensions, card: CardId) => Math.min(MAX_CARD_LEVEL, (1 + (ascension[card] ?? 0)) * LEVELS_PER_RARITY);
/** `card`'s level and progress in the save, under its max level. */
export const levelIn = (save: CardLevelSave, card: CardId) => cardLevel(save.cardXp[card] ?? 0, cardMaxLevel(save.cardAscension, card));
/** Every card's level summed, each under its max level: it rises with
 * each level-up and ascension. */
export const totalCardLevels = (save: CardLevelSave) => cardLevelTotal(save.cardXp, (id) => cardMaxLevel(save.cardAscension, id));
/** `card`'s rarity in the save: its level's. */
export const rarityIn = (save: CardLevelSave, card: CardId): CardRarity => rarityAt(levelIn(save, card).level);

/** The highest rarity rank whose powers the player is shown of `card` (its
 * Deck pop-up and the Codex): the rarity after its own, so those above stay
 * a surprise, or every one with Access to Everything. */
export const powersShownTo = (save: CardLevelSave & Parameters<typeof seesAll>[0], card: CardId) =>
  seesAll(save) ? rarityRank("mythic") : rarityRank(rarityIn(save, card)) + 1;

/** The Breakthrough skill that lets cards ascend to each rarity past
 * common: until it is owned, cards stop at the rarity before (a new game's
 * at level 10). */
export const ASCENSION_SKILLS: Readonly<Partial<Record<CardRarity, UpgradeId>>> = {
  uncommon: "ascendUncommon", rare: "ascendRare", epic: "ascendEpic", legendary: "ascendLegendary", mythic: "ascendMythic",
};
/** The rarity `card` ascends to next, the Rubies and Gems it costs and the skill
 * that lets it (`ASCENSION_SKILLS`), while it has one left (none at mythic). */
export function nextAscension(save: CardLevelSave, card: CardId): { rarity: CardRarity; rubies: number; gems: number; skill: UpgradeId } | null {
  const done = save.cardAscension[card] ?? 0;
  if (done >= MAX_ASCENSION) return null;
  const rarity = CARD_RARITIES[done + 2]!;
  return { rarity, rubies: ASCEND_RUBIES[rarity]!, gems: ASCEND_GEMS[rarity]!, skill: ASCENSION_SKILLS[rarity]! };
}
/** Whether `card` waits to ascend: at its max level, short of 60, with
 * the XP for the next level already gathered. */
export function readyToAscend(save: CardLevelSave, card: CardId) {
  const { level, into, needed, capped } = levelIn(save, card);
  return capped && level < MAX_CARD_LEVEL && into >= needed;
}
/** Ascends `card`, raising its max level ten: the levels it reaches at once,
 * lowest first (none when it isn't ready). Paying is the caller's. */
export function ascendCard(save: CardLevelSave, card: CardId): number[] {
  if (!readyToAscend(save, card)) return [];
  const from = levelIn(save, card).level;
  save.cardAscension[card] = (save.cardAscension[card] ?? 0) + 1;
  const to = levelIn(save, card).level, levels: number[] = [];
  for (let l = from + 1; l <= to; l++) levels.push(l);
  return levels;
}
/** A saved `cardAscension`: known cards only, each a whole number of
 * ascensions from 1 to `MAX_ASCENSION`. */
export function decodeCardAscension(raw: unknown): CardAscensions {
  const out: CardAscensions = {};
  if (!isRecord(raw)) return out;
  for (const id of CARD_IDS) if (wholeIn(raw[id], 1, MAX_ASCENSION)) out[id] = raw[id] as number;
  return out;
}

/** A saved `cardXp`: known cards only, each a whole XP (more
 * than the cap comes down to it), and none left out. */
export function decodeCardXp(raw: unknown): Partial<Record<CardId, number>> {
  const xp: Partial<Record<CardId, number>> = {};
  if (!isRecord(raw)) return xp;
  for (const id of CARD_IDS) {
    const n = Math.min(MAX_CARD_XP, count(raw[id], 0, Number.MAX_SAFE_INTEGER));
    if (n > 0) xp[id] = n;
  }
  return xp;
}

/** `xp` more for card `id` in `cardXp`, up to level 60's: the levels it
 * crossed under its max level `cap`, lowest first (none at the cap, though
 * the XP still counts toward the levels a raised cap opens). */
export function addCardXp(cardXp: Partial<Record<CardId, number>>, id: CardId, xp: number, cap = MAX_CARD_LEVEL): number[] {
  const before = cardXp[id] ?? 0, after = Math.min(MAX_CARD_XP, before + xp);
  if (after === before) return [];
  cardXp[id] = after;
  const from = cardLevel(before, cap).level, to = cardLevel(after, cap).level, levels: number[] = [];
  for (let l = from + 1; l <= to; l++) levels.push(l);
  return levels;
}
