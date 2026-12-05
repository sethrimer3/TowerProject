import type { CardId } from "./cards.ts";

import type { KeyColor } from "../entities.ts";

/** What a Tap costs: Traveler's Elixir uses (`elixir`, the run's `heal`
 * provision) or Food (`Player.food`), `ClassTap.amount` of them (one when absent). */
export type TapCost = "elixir" | "food";

/** A class card's Tap: the effect a press on it sets off inside a run. Its
 * name and cost (`amount` of it, one when absent), the card XP it gives,
 * whether it lasts (a duration, or until it is used up) rather than acting at
 * once, and what it does at the card's `level`. */
export type ClassTap = { name: string; cost: TapCost; amount?: number; xp: number; lasting: boolean; text: (level: number) => string };

/** The turns a Luck Potion works at HEALER's `level`: 10, and one more a level. */
export const luckTurns = (level: number) => 10 + level;
/** The percent chance of Charged Quiver's bonus arrow at ARCHER's `level`: 10 a level. */
export const quiverBonus = (level: number) => 10 * level;
/** The turns PALADIN's Consecrate takes off the Miracle charge recharging. */
export const CONSECRATE_TURNS = 20;
/** The key each siphon Tap makes (MERCHANT's, ROGUE's, BARBARIAN's). */
export const TAP_KEYS = { merchant: "yellow", rogue: "blue", barbarian: "red" } as const satisfies Record<string, KeyColor>;
export type SiphonTap = keyof typeof TAP_KEYS;
export const isSiphonTap = (id: CardId): id is SiphonTap => Object.hasOwn(TAP_KEYS, id);

/** Each class card's Tap. */
export const CLASS_TAPS = {
  healer: { name: "Luck Potion", cost: "elixir", xp: 20, lasting: true, text: (level: number) => `Survive fatal hits with 1 HP for ${luckTurns(level)} turns.` },
  ranger: { name: "Recover", cost: "food", xp: 5, lasting: false, text: () => "Clear your debuffs: venom and snares." },
  archer: { name: "Charged Quiver", cost: "food", xp: 5, lasting: true, text: (level: number) => `Your next arrow fires fully charged${level ? `, with a ${quiverBonus(level)}% chance of a bonus charged arrow` : ""}.` },
  merchant: { name: "GK Siphon", cost: "food", xp: 5, lasting: false, text: () => "Make a Gold Key." },
  rogue: { name: "BK Siphon", cost: "food", amount: 2, xp: 10, lasting: false, text: () => "Make a Blue Key." },
  barbarian: { name: "RK Siphon", cost: "food", amount: 4, xp: 20, lasting: false, text: () => "Make a Red Key." },
  paladin: { name: "Consecrate", cost: "food", xp: 5, lasting: false, text: () => `Recharge your Miracle shield ${CONSECRATE_TURNS} turns sooner.` },
} as const satisfies Partial<Record<CardId, ClassTap>>;
export type TapCard = keyof typeof CLASS_TAPS;
export const hasTap = (id: CardId): id is TapCard => Object.hasOwn(CLASS_TAPS, id);

/** A Tap's cost as the player reads it: "1 Elixir", "2 Food". */
export const costWords = (tap: Pick<ClassTap, "cost" | "amount">) => {
  const n = tap.amount ?? 1;
  return tap.cost === "elixir" ? `${n} Elixir${n === 1 ? "" : "s"}` : `${n} Food`;
};

/** Card `id`'s Tap at `level` as its row reads: the name, the cost and what it
 * does; undefined for a card without one. */
export function tapRow(id: CardId, level: number) {
  if (!hasTap(id)) return undefined;
  const tap: ClassTap = CLASS_TAPS[id];
  return { name: tap.name, cost: costWords(tap), text: tap.text(level) };
}
/** The row as one line of plain text: "Tap: Luck Potion (Cost: 1 Elixir) Survive …". */
export function tapLine(id: CardId, level: number) {
  const row = tapRow(id, level);
  return row ? `Tap: ${row.name} (Cost: ${row.cost}) ${row.text}` : "";
}
/** The row as HTML, its name light green and its cost light red (`.tap-name`, `.tap-cost`). */
export function tapHtml(id: CardId, level: number) {
  const row = tapRow(id, level);
  return row ? `<span class="tap-row">Tap: <b class="tap-name">${row.name}</b> (Cost: <span class="tap-cost">${row.cost}</span>) ${row.text}</span>` : "";
}

/** Why a Tap can't happen now: the run can't pay (`cantPay`), its effect is
 * already working or there is nothing for it to do (`unable`), or there is
 * no run inside to tap in (`outside`). */
export type TapRefusal = "cantPay" | "unable" | "outside";
/** Why card `id`'s Tap was refused, as the note over it says. */
export function refusalWords(id: TapCard, refusal: TapRefusal) {
  if (refusal === "outside") return "Tap it inside a climb.";
  const tap: ClassTap = CLASS_TAPS[id];
  if (refusal === "cantPay") return tap.cost === "elixir" ? "No elixirs left this climb." : (tap.amount ?? 1) > 1 ? `Needs ${costWords(tap)}.` : "No Food to spend.";
  return { healer: "A Luck Potion is already working.", ranger: "No debuffs to clear.", archer: "Charged Quiver is already loaded.",
    merchant: "No locks to open here.", rogue: "No locks to open here.", barbarian: "No locks to open here.", paladin: "Your Miracle charges are full." }[id];
}
/** What a Tap did: an instant effect (`tapped`, flashing the card white) or
 * one that lasts (`lasting`, outlining the card white while it works). */
export type TapResult = "tapped" | "lasting" | TapRefusal;
