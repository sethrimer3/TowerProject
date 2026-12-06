import { controlIcon } from "./control-icon.ts";
import { cellIcon, el, ingotIcon, manaIcon, spiritIcon, equipTicketIcon, gemIcon, goldIcon, medalIcon, onePieceIcon, pointsIcon, arcaniteIcon, rubyIcon, ticketIcon, uiSprite, vipIcon } from "./dom.ts";
import { isChampion } from "../shop/champion.ts";
import { barIcon, materialIcon } from "./equipment-icons.ts";
import { BAR_NAMES, FORGE_ORES } from "../equipment/forge.ts";
import { EQUIP_MATERIALS, EQUIP_MATERIAL_IDS } from "../equipment/catalog.ts";
import { trainingPoints } from "../progression/loadout.ts";
import { shortAmount, whole } from "../whole.ts";
import type { Game } from "../state.ts";
import { INGOTS, SPIRIT_RARITIES } from "../catacombs/catalog.ts";
import { catacombsOpen } from "../catacombs/open.ts";
import { manaOn } from "../equipment/furnace.ts";

const titled = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** A currency held, as the currencies bar and its dialog show it: in full to
 * 9,999, then shortened (12.3K, 4.56M), ∞ in Dev mode. */
export const heldAmount = (game: Pick<Game, "save">, n: number) => game.save.settings.devMode ? "∞" : shortAmount(whole(n));

/** One line of the currencies dialog: the currency's icon, its name and the
 * amount held, shortened, with the exact amount for its tooltip. */
export type CurrencyRow = { id: string; icon: string; name: string; value: string; exact: string };

/** Every currency the player holds, in the dialog's order: Gold, Gems,
 * Rubies (once one is had), Arcanite, Medals, VIP Points (for a Champion), the run's Silver, Training Points, Inspiration
 * and Breakthrough, then Lore, the Catacombs' seven Spirits and four Ingots (once they are open), the Forge's Mana (once the Mana Forge stands), Tournament, Equipment and One Piece Tickets (once one is had) and each Equipment material. Each shows
 * once the system behind it is open (all of them in Dev mode), so the list
 * never names what the player hasn't reached. */
export function currencyRows(game: Game): CurrencyRow[] {
  const save = game.save, dev = save.settings.devMode, outside = !!game.run.outside;
  const silver = outside ? game.startingSilver : game.silver;
  const rows: [boolean, string, string, string, number][] = [
    [true, "gold", goldIcon(), "Gold", save.gold],
    [true, "gems", gemIcon(), "Gems", save.gems],
    [save.profile.earned.rubies > 0, "rubies", rubyIcon(), "Rubies", save.rubies],
    [true, "arcanite", arcaniteIcon(), "Arcanite", save.arcanite],
    [true, "medals", medalIcon(), "Medals", save.medals],
    [isChampion(save), "vip", vipIcon(), "VIP Points", save.vip],
    [!outside || silver > 0, "silver", uiSprite("gold", "ui-sprite silver-sprite"), outside ? "Silver (next climb)" : "Silver", silver],
    [true, "training", pointsIcon(), "Training Points", trainingPoints(save).left],
    [true, "inspiration", uiSprite("inspiration"), "Inspiration", save.tower.inspiration],
    [!!save.upgrades.breakthrough, "breakthrough", uiSprite("breakthrough"), "Breakthrough", save.breakthrough],
    [save.profile.earned.cells > 0, "cells", cellIcon(), "Lore Fragments", save.cells],
    // The Catacombs' Spirit and Ingots, once they are open.
    ...SPIRIT_RARITIES.map((r): [boolean, string, string, string, number] =>
      [catacombsOpen(save), `spirit-${r}`, spiritIcon(r), `${titled(r)} Spirit`, save.catacombs.spirit[r]]),
    ...INGOTS.map((i): [boolean, string, string, string, number] =>
      [catacombsOpen(save), `ingot-${i}`, ingotIcon(i), `${titled(i)} Ingots`, save.catacombs.ingots[i]]),
    // The Forge's Mana, once the Mana Forge makes it.
    [manaOn(save.equipment.forge.upgrades), "mana", manaIcon(), "Mana", Math.floor(save.equipment.forge.mana)],
    [game.tournament.unlocked, "tickets", ticketIcon(), "Delve Tickets", save.tournament.tickets],
    [save.equipment.unlocked, "equip-tickets", equipTicketIcon(), "Equipment Tickets", save.equipment.tickets],
    [save.champion.ticketsClaimed > 0, "one-piece", onePieceIcon(), "One Piece Tickets", save.champion.tickets],
    ...EQUIP_MATERIAL_IDS.map((m): [boolean, string, string, string, number] =>
      [save.equipment.unlocked, `material-${m}`, materialIcon(m), EQUIP_MATERIALS[m].name, save.equipment.materials[m]]),
    ...FORGE_ORES.map((m): [boolean, string, string, string, number] =>
      [save.equipment.unlocked, `bar-${m}`, barIcon(m), BAR_NAMES[m], save.equipment.bars[m]]),
  ];
  return rows.filter(([open]) => open || dev).map(([, id, icon, name, n]) =>
    ({ id, icon, name, value: heldAmount(game, n), exact: dev ? "∞" : whole(n).toLocaleString("en-US") }));
}

/** The currencies bar's chevron opens this: every currency held, a row each,
 * in a table that scrolls, closed by the X at its top right. */
export function showCurrencies(modal: HTMLDialogElement, game: Game) {
  modal.innerHTML = `<div class="currencies-dialog"><button id="currencies-close" class="dialog-x" aria-label="Close" data-tip="Close">${controlIcon("close")}</button><h2>Currencies</h2>
    <div class="currencies-scroll"><table class="stats-table currencies-table"><tbody>${currencyRows(game).map((r) =>
      `<tr data-currency="${r.id}" data-tip="${r.name}: ${r.exact}"><th scope="row"><span class="currencies-icon">${r.icon}</span>${r.name}</th><td>${r.value}</td></tr>`).join("")}</tbody></table></div></div>`;
  el("currencies-close").onclick = () => modal.close();
  modal.showModal();
}
