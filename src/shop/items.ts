import type { Save } from "../save/shape.ts";
import { CURRENCIES, type CurrencyId } from "./currency.ts";
import { ENTITLEMENTS, owns, type EntitlementId } from "./entitlements.ts";
import { boostEvent, boostRefusal } from "../events/progress.ts";
import { settlePerks } from "./perks.ts";
import { grantGifts } from "../economy/gifts.ts";

// What an offer grants. Granting hands the item to the system that owns it
// (a currency's balance, the save's entitlements); the Shop keeps no copy.
// More kinds (materials, consumables, generated equipment) are one more
// case here each.

export type ShopItem =
  | { kind: "currency"; currency: CurrencyId; amount: number }
  /** A permanent perk, with any currencies granted beside it. */
  | { kind: "entitlement"; id: EntitlementId; amounts?: Partial<Record<CurrencyId, number>> }
  /** Several currencies at once, such as a pack of Arcanite and Gems. */
  | { kind: "bundle"; amounts: Partial<Record<CurrencyId, number>> }
  /** The running Event's booster: its Medals doubled, retroactively, and its
   * premium relics opened (events/progress.ts), with currencies and `gifts`
   * (economy/gifts.ts) beside them. Its training speed is the Shop desk's. */
  | { kind: "eventBoost"; amounts?: Partial<Record<CurrencyId, number>>; gifts?: number };

/** A bundle's currencies and amounts, in its order. */
export const bundleAmounts = (amounts: Partial<Record<CurrencyId, number>> = {}) => Object.entries(amounts) as [CurrencyId, number][];

/** Every currency `item` grants, in its order: none for a perk alone. */
export function itemCurrencies(item: ShopItem | undefined): [CurrencyId, number][] {
  if (item?.kind === "currency") return [[item.currency, item.amount]];
  return item ? bundleAmounts(item.amounts) : [];
}

/** Why `item` can't be granted to `save` now, or null when it can. Checked
 * before anything is paid, so a grant that follows never fails. */
export function grantRefusal(save: Save, item: ShopItem): "owned" | "locked" | null {
  if (item.kind === "eventBoost") return boostRefusal(save);
  return item.kind === "entitlement" && owns(save, item.id) ? "owned" : null;
}

/** Hands `quantity` of `item` to its owner. */
export function grant(save: Save, item: ShopItem, quantity: number) {
  for (const [c, n] of itemCurrencies(item)) CURRENCIES[c].credit(save, n * quantity);
  if (item.kind === "entitlement") {
    save.entitlements.push(item.id);
    // Its archivists join those already hired; its relic is the player's.
    for (let i = 0; i < (ENTITLEMENTS[item.id].archivists ?? 0); i++) save.archives.slots.push({ autoContinue: false });
    settlePerks(save);
  }
  if (item.kind === "eventBoost") {
    boostEvent(save);
    grantGifts(save, (item.gifts ?? 0) * quantity);
  }
}

/** The item in a few words, for confirmations and the history. */
export function itemName(item: ShopItem): string {
  const amount = (c: CurrencyId, n: number) => `${n.toLocaleString("en-US")} ${CURRENCIES[c].name}`;
  if (item.kind === "currency") return amount(item.currency, item.amount);
  if (item.kind === "eventBoost") return "Carnival Booster";
  if (item.kind === "bundle") return bundleAmounts(item.amounts).map(([c, n]) => amount(c, n)).join(" + ");
  return [ENTITLEMENTS[item.id].name, ...bundleAmounts(item.amounts).map(([c, n]) => amount(c, n))].join(" + ");
}
