import { hoursMinutes } from "../progression/archives.ts";
import type { OfflineGrant } from "../offline-gold.ts";
import { shortAmount } from "../whole.ts";
import { gemIcon, goldIcon } from "./dom.ts";
import { BAR_NAMES, FORGE_ORES, type BarsMade } from "../equipment/forge.ts";
import { barIcon } from "./equipment-icons.ts";

const short = (n: number) => shortAmount(Math.floor(n), 1000);

/** The Offline Gold dialog: the time away (of the most that pays), and
 * the Recent Gold per Hour times the time paid for and the Offline Gold
 * Multiplier, making the Gold granted; under it, the bars the Forge
 * smelted meanwhile, by element (already banked, shown alone when no
 * Gold is owed). Claim or closing it calls `claim` once. */
export function showOfflineGold(modal: HTMLDialogElement, grant: OfflineGrant | null, claim: () => void, bars: BarsMade = {}) {
  const paidMinutes = grant ? Math.min(grant.awayMs, grant.capMs) / 60_000 : 0;
  const smelted = FORGE_ORES.filter((m) => (bars[m] ?? 0) > 0);
  const paid = [grant && grant.gold > 0 ? `${grant.gold.toLocaleString("en-US")} Gold` : "", grant && grant.gems > 0 ? `${grant.gems.toLocaleString("en-US")} Gems` : "",
    ...smelted.map((m) => `${bars[m]!.toLocaleString("en-US")} ${BAR_NAMES[m]}${bars[m] === 1 ? "" : "s"}`)].filter(Boolean);
  const barsRow = smelted.length ? `<p class="offline-sum offline-bars">Smelted: ${smelted.map((m) => `${barIcon(m)} <b>${short(bars[m]!)}</b>`).join(" ")}</p>` : "";
  modal.innerHTML = `<div class="offline-gold"><small>WELCOME BACK</small><h2>${grant ? "Offline Gold" : "While You Were Away"}</h2>
    ${grant ? `<p class="offline-time">${hoursMinutes(grant.awayMs / 60_000)} offline (of ${hoursMinutes(grant.capMs / 60_000)} max)</p>` : ""}
    ${grant && grant.gold > 0 ? `<p class="offline-sum">Recent <b>${short(grant.rgph)}</b> ${goldIcon()} × ${hoursMinutes(paidMinutes)} × <b>${(grant.multiplier / 10).toFixed(1)}%</b> = <b>${short(grant.gold)}</b> ${goldIcon()}</p>` : ""}
    ${grant && grant.gems > 0 ? `<p class="offline-sum">Offline Gems: <b>${grant.gems.toLocaleString("en-US")}</b> ${gemIcon()}</p>` : ""}
    ${barsRow}<div class="dialog-actions"><button id="offline-claim" aria-label="Claim ${paid.join(" and ")}">${grant ? "Claim" : "OK"}</button></div></div>`;
  let claimed = false;
  const done = () => {
    if (claimed) return;
    claimed = true;
    modal.removeEventListener("close", done);
    claim();
  };
  modal.addEventListener("close", done);
  (modal.querySelector("#offline-claim") as HTMLButtonElement).onclick = () => modal.close();
  modal.showModal();
}
