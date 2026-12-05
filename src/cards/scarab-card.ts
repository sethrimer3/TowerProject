/** The SCARAB card's powers: they count while the card sits in either of
 * the player's hands (the Auto hand or the Manual hand), in the forest or
 * inside a run, like GEM's (`gem-card.ts`), since a Golden Scarab's timer
 * and boosts belong to the profile, not a run. */
import type { CardId } from "./cards.ts";
import { levelsOf, powerBonus, type PowerBonus } from "./powers.ts";
import type { CardLevelSave } from "./levels.ts";

/** What the SCARAB card's bonuses read from the save. */
export type ScarabCardSave = CardLevelSave & { hand: readonly CardId[]; manualHand: readonly CardId[] };

/** Whether either of the player's hands holds the SCARAB card. */
export const holdsScarabCard = (save: Pick<ScarabCardSave, "hand" | "manualHand">) => save.hand.includes("scarab") || save.manualHand.includes("scarab");

/** What the SCARAB card's powers give now: its level's while either hand
 * holds it, nothing otherwise (nor for a save without hands, such as a
 * test's bare owner). */
export const scarabCardBonus = (save: Partial<ScarabCardSave>): PowerBonus =>
  powerBonus(save.hand && save.manualHand && save.cardXp && save.cardAscension && holdsScarabCard(save as ScarabCardSave) ? levelsOf(save as ScarabCardSave, ["scarab"]) : undefined);
