// The Mana Crystal Boost pop-up: a hand card's crystal button opens it over
// the card in a Tower climb. A row for each crystal the card can take (open
// at the Forge, and a rarity whose power the card has levels in), base
// first: the power, its boost now, the boost its crystal gives, the turns
// left while one covers it, the crystals held, and 1, 10, 100 and Max.
// A tap anywhere else closes it, and goes no further.
import type { CardId } from "../cards/cards.ts";
import { powersOf } from "../cards/powers.ts";
import { CARD_RARITY_NAMES, rarityRank, type CardRarity } from "../cards/rarity.ts";
import { CRYSTALS, cardReaches, crystalEffect, crystalXp, spendable, unlockedCrystals } from "../crystals/crystals.ts";
import type { Game } from "../state.ts";
import { shortAmount } from "../whole.ts";
import { crystalIcon } from "./dom.ts";

/** The crystals one press spends, Max last. */
const SPEND_COUNTS = [1, 10, 100, Infinity] as const;
/** The most crystals that fly per press, and how long each takes (ms). */
const FLIGHTS = 8, FLIGHT_MS = 520, FLIGHT_GAP = 70;

export type CrystalBoostHost = { game: Game; save(): void; update(): void };

let open: { close(): void } | null = null;

/** Closes the pop-up, if it shows. */
export const closeCrystalBoost = () => open?.close();

/** The rarities whose rows card `id` shows: each crystal open whose rarity's
 * power the card has levels in. */
export const boostRows = (game: Game, id: CardId) => {
  const level = game.run.handLevels?.[id] ?? 0;
  return unlockedCrystals(game.forge.crystalLevels).filter((r) => cardReaches(level, r));
};

/** Opens the pop-up for the card `card` (a `.hand-card`) above it. */
export function openCrystalBoost(host: CrystalBoostHost, card: HTMLElement) {
  closeCrystalBoost();
  const id = card.dataset.card as CardId, game = host.game;
  // The backdrop takes every tap outside the panel, so none goes through.
  const backdrop = document.createElement("div");
  backdrop.className = "crystal-boost-backdrop";
  const panel = document.createElement("div");
  panel.className = "crystal-boost";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Mana Crystal Boost");
  backdrop.appendChild(panel);
  document.body.appendChild(backdrop);
  let shownKey = "", busy = 0;
  const timer = setInterval(() => refresh(), 200);
  const close = () => {
    clearInterval(timer);
    backdrop.remove();
    if (open === handle) open = null;
  };
  const handle = { close };
  open = handle;
  backdrop.addEventListener("click", (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (!panel.contains(e.target as Node)) close();
  });
  for (const type of ["pointerdown", "pointerup", "touchstart", "contextmenu"]) backdrop.addEventListener(type, (e) => e.stopPropagation());

  const place = () => {
    const r = card.getBoundingClientRect(), w = panel.offsetWidth, h = panel.offsetHeight;
    const left = Math.max(6, Math.min(window.innerWidth - w - 6, r.left + r.width / 2 - w / 2));
    panel.style.left = `${left}px`;
    panel.style.top = `${Math.max(6, r.top - h - 6)}px`;
  };
  /** The whole table drawn again: on opening, and when a row's state changes. */
  const draw = () => {
    const boost = game.save.cardCrystals[id], levels = game.forge.crystalLevels, held = game.forge.crystals;
    const rows = boostRows(game, id), powers = powersOf(id);
    const covered = (r: CardRarity) => !!boost && rarityRank(r) <= rarityRank(boost.rarity);
    const now = boost ? crystalEffect(boost.rarity, levels) : 0;
    const body = rows.map((r) => {
      const name = powers.find((p) => p.rarity === r)?.name ?? CARD_RARITY_NAMES[r];
      const on = covered(r), buttons = SPEND_COUNTS.map((n) => {
        const label = n === Infinity ? "Max" : String(n);
        return `<button type="button" data-spend="${r}" data-count="${n === Infinity ? "max" : n}" aria-label="Spend ${label} ${CRYSTALS[r].name}${n === 1 ? "" : "s"}">${label}</button>`;
      }).join("");
      return `<div class="cb-row${on ? " on" : ""}" data-row="${r}">
        <span class="cb-power" data-tip="${CARD_RARITY_NAMES[r]} power">${name}</span>
        <span class="cb-now">+${on ? now : 0}%</span><i class="cb-arrow" aria-hidden="true">→</i><span class="cb-with">+${crystalEffect(r, levels)}%</span>
        <span class="cb-turns" data-turns="${r}">${on ? shortAmount(boost!.turns) : ""}</span>
        <span class="cb-held">${crystalIcon(r)}<b data-held="${r}">×${shortAmount(spendable(held, r))}</b></span>
        <span class="cb-buttons">${buttons}</span>
      </div>`;
    }).join("");
    const xp = boost ? `<p class="cb-xp">${crystalIcon(boost.rarity)} ${CRYSTALS[boost.rarity].name}: card XP +${crystalXp(boost.rarity, levels)}%</p>` : "";
    const empty = rows.length ? "" : `<p class="cb-empty">Level this card up to boost its powers.</p>`;
    panel.innerHTML = `<h3>Mana Crystal Boost</h3>${xp}<div class="cb-table">${body}</div>${empty}`;
    panel.querySelectorAll<HTMLButtonElement>("[data-spend]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      spend(b.dataset.spend as CardRarity, b.dataset.count === "max" ? Infinity : Number(b.dataset.count));
    }));
    buttonsFrame();
    place();
  };
  /** Each spend button greyed while it can't be spent: too few held, or a
   * higher crystal at work on the card. */
  const buttonsFrame = () => panel.querySelectorAll<HTMLButtonElement>("[data-spend]").forEach((b) => {
    const r = b.dataset.spend as CardRarity, n = b.dataset.count === "max" ? 1 : Number(b.dataset.count);
    b.disabled = !!game.crystalRefusal(id, r, n);
  });
  const stateKey = () => `${JSON.stringify(game.save.cardCrystals[id] ?? null)}|${JSON.stringify(game.forge.crystals)}|${game.crystalsLive}|${game.run.handLevels?.[id] ?? 0}`;
  /** Each tick: closed once crystals no longer work here (the run left), the
   * table drawn again as the boost counts down or runs out. */
  const refresh = () => {
    if (!game.crystalsLive) return close();
    if (busy) return;
    const key = stateKey();
    if (key !== shownKey) {
      shownKey = key;
      draw();
    }
  };
  /** Spends `count` (Infinity: Max) of crystal `r` on the card: its effect
   * counts at once, then the crystals held count down as each flies to the
   * turns left, which count up as it lands. */
  const spend = (r: CardRarity, count: number) => {
    const n = count === Infinity ? game.crystalMax(id, r) : count;
    const before = spendable(game.forge.crystals, r), boost = game.save.cardCrystals[id];
    const turnsBefore = boost && rarityRank(boost.rarity) >= rarityRank(r) ? boost.turns : 0;
    if (n < 1 || !game.spendCrystals(id, r, n)) return;
    host.save();
    host.update();
    shownKey = stateKey();
    draw();
    const after = spendable(game.forge.crystals, r), turnsAfter = game.save.cardCrystals[id]?.turns ?? 0;
    const held = panel.querySelector<HTMLElement>(`[data-held="${r}"]`), turns = panel.querySelector<HTMLElement>(`[data-turns="${r}"]`);
    if (!held || !turns || game.save.settings.reduceMotion) return;
    const flights = Math.min(n, FLIGHTS);
    held.textContent = `×${shortAmount(before)}`;
    turns.textContent = shortAmount(turnsBefore);
    busy++;
    for (let k = 1; k <= flights; k++) {
      setTimeout(() => {
        held.textContent = `×${shortAmount(Math.round(before - ((before - after) * k) / flights))}`;
        fly(panel, held, turns, () => {
          turns.textContent = shortAmount(Math.round(turnsBefore + ((turnsAfter - turnsBefore) * k) / flights));
          turns.classList.remove("landed");
          void turns.offsetWidth;
          turns.classList.add("landed");
          if (k === flights) busy--;
        }, r);
      }, (k - 1) * FLIGHT_GAP);
    }
  };
  draw();
  shownKey = stateKey();
}

/** One crystal flying in an arc from `from` to `to`, then `landed`. */
function fly(panel: HTMLElement, from: HTMLElement, to: HTMLElement, landed: () => void, r: CardRarity) {
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), box = panel.getBoundingClientRect();
  const icon = document.createElement("span");
  icon.className = "cb-flyer";
  icon.innerHTML = crystalIcon(r);
  panel.appendChild(icon);
  const x0 = a.left - box.left, y0 = a.top - box.top, x1 = b.left + b.width / 2 - 8 - box.left, y1 = b.top - box.top;
  const lift = 26 + Math.abs(x1 - x0) * 0.25;
  // A quadratic arc through a point above the two ends.
  const frames = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - lift;
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t ** 2 * y1;
    return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(1 + 0.3 * Math.sin(Math.PI * t)).toFixed(2)})` };
  });
  const flight = icon.animate(frames, { duration: FLIGHT_MS, easing: "ease-in-out" });
  flight.onfinish = () => {
    icon.remove();
    landed();
  };
}
