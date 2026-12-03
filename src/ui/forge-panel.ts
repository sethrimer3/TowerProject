import type { EquipMaterialId } from "../equipment/catalog.ts";
import { EQUIP_MATERIALS } from "../equipment/catalog.ts";
import { BAR_NAMES, ELEMENT_NAMES, FORGE_ORES, msLeft, progressOf, queuedOf } from "../equipment/forge.ts";
import { catacombsOpen } from "../catacombs/open.ts";
import { pngIcon } from "../sprites/kit.ts";
import { shortAmount } from "../whole.ts";
import type { AppContext } from "./app.ts";
import { barIcon, materialIcon } from "./equipment-icons.ts";

/** Orders a held +1 adds each second. */
const HOLD_PER_SECOND = 3;
/** The rows top to bottom: Air and Earth first, roughly as the Equip
 * loadout lays them out. */
const ROW_ORDER: readonly EquipMaterialId[] = ["padding", "rivets", "whetstone", "hobnails"];
/** How long a new bar's sparkle plays (ms). */
const SPARKLE_MS = 500;

const short = (n: number) => shortAmount(Math.floor(n), 1000);
/** Seconds left as "xxx.ys", counting down by tenths. */
export const forgeTimer = (ms: number) => `${(Math.ceil(ms / 100) / 10).toFixed(1)}s`;

/** The Gear page's Forge tab: a row for each element (its queued orders,
 * the ore and bars held, the recipe, +1 and Max), the queue's slots and a
 * progress bar for each working place under them, and the furnace upgrades
 * to come. Drawn once by `html`, then moved on in place each frame
 * (`frame`), so a held +1 keeps its button. */
export class ForgePanel {
  /** The bars each element showed last frame, to sparkle the ones that rose. */
  private shownBars: Partial<Record<EquipMaterialId, number>> = {};
  /** The held +1's repeat timer, while one is held. */
  private holding: ReturnType<typeof setInterval> | null = null;

  constructor(private ctx: AppContext) {}

  private get game() {
    return this.ctx.game;
  }
  private get e() {
    return this.game.save.equipment;
  }

  html() {
    const stats = this.game.forge.stats;
    this.shownBars = { ...this.e.bars };
    const rows = ROW_ORDER.filter((m) => FORGE_ORES.includes(m)).map((m) => {
      const ore = EQUIP_MATERIALS[m].name, bar = BAR_NAMES[m];
      const auto = stats.auto ? `<button class="forge-auto" data-forge-auto="${m}" aria-pressed="false" aria-label="Auto-queue ${ELEMENT_NAMES[m]}">Auto</button>` : "";
      return `<div class="forge-row ore-${m}" data-forge-row="${m}">
        <div class="forge-name"><b>${ELEMENT_NAMES[m]}</b><span class="forge-count" data-forge-count="${m}"></span></div>${auto}
        <div class="forge-held"><span title="${ore}">${materialIcon(m)}<b data-forge-ore="${m}"></b></span><span class="forge-bars" title="${bar}">${barIcon(m)}<b data-forge-bar="${m}"></b></span></div>
        <div class="forge-recipe" aria-label="${stats.ore} ${ore} makes ${stats.bars} ${bar}"><span>${materialIcon(m)}<small>${stats.ore}</small></span><i class="forge-arrow" aria-hidden="true"></i><span>${barIcon(m)}<small>${stats.bars}</small></span></div>
        <div class="forge-buttons"><button data-forge-add="${m}" aria-label="Queue one ${ELEMENT_NAMES[m]} order">+1</button><button data-forge-max="${m}" aria-label="Queue as many ${ELEMENT_NAMES[m]} orders as fit">Max</button></div>
      </div>`;
    }).join("");
    const slots = Array.from({ length: stats.slots }, (_, i) => `<i class="forge-slot" data-forge-slot="${i}"></i>`).join("");
    const works = Array.from({ length: stats.workers }, (_, i) =>
      `<div class="forge-progress" data-forge-work="${i}"><b class="forge-fill"></b><span class="forge-timer"></span></div>`).join("");
    // TODO: define the furnace upgrades' tables (queue slots, working
    // places, smelting time, ore to bar ratios, Auto-queue) and show them
    // here once the Catacombs are revealed.
    const upgrades = catacombsOpen(this.game.save) ? "" : `<p class="hint">Visit the Catacombs to unlock upgrades</p>`;
    return `<div class="forge-screen"><p class="hint">Smelt ore into bars. Leveling Equipment costs bars.</p>
      <h3 class="forge-head">Smelting</h3><div class="forge-rows">${rows}</div>
      <div class="forge-works" aria-label="Smelting queue"><div class="forge-queue">${slots}</div>${works}</div>
      <section class="forge-upgrades"><h3>Furnace Upgrades</h3>${upgrades}</section></div>`;
  }

  bind() {
    const root = document.getElementById("gear")!;
    root.querySelectorAll<HTMLButtonElement>("[data-forge-max]").forEach((b) => (b.onclick = () => this.queue(b.dataset.forgeMax as EquipMaterialId, Infinity)));
    root.querySelectorAll<HTMLButtonElement>("[data-forge-auto]").forEach((b) => (b.onclick = () => {
      const ore = b.dataset.forgeAuto as EquipMaterialId;
      this.game.forge.setAuto(ore, !this.e.forge.auto.includes(ore));
      this.changed();
    }));
    root.querySelectorAll<HTMLButtonElement>("[data-forge-add]").forEach((b) => {
      const ore = b.dataset.forgeAdd as EquipMaterialId;
      // A press adds one at once; held, it adds more at HOLD_PER_SECOND.
      b.onpointerdown = (ev) => {
        if (ev.button !== 0) return;
        this.stopHold();
        this.queue(ore, 1);
        this.holding = setInterval(() => { if (!this.queue(ore, 1)) this.stopHold(); }, 1000 / HOLD_PER_SECOND);
        for (const type of ["pointerup", "pointercancel", "blur"]) window.addEventListener(type, () => this.stopHold(), { once: true });
      };
      // The keyboard's press (no pointer) adds one.
      b.onclick = (ev) => { if (ev.detail === 0) this.queue(ore, 1); };
    });
    this.frame();
  }

  private stopHold() {
    if (this.holding !== null) clearInterval(this.holding);
    this.holding = null;
  }

  /** Queues `count` orders of `ore`: how many were queued. */
  private queue(ore: EquipMaterialId, count: number) {
    if (!document.querySelector(`#gear [data-forge-row="${ore}"]`)) return 0;
    const n = this.game.forge.queue(ore, count);
    if (n) this.changed();
    return n;
  }
  private changed() {
    this.ctx.save();
    this.frame();
  }

  /** Each frame while the tab shows: settles what the clock has smelted
   * and moves every count, button, slot and progress bar on in place. */
  frame() {
    const root = document.getElementById("gear");
    if (!root?.querySelector(".forge-screen")) return this.stopHold();
    if (Object.keys(this.game.forge.settle()).length) this.ctx.save();
    const { e } = this, stats = this.game.forge.stats, f = e.forge, now = this.game.clock();
    const set = (sel: string, text: string) => { const n = root.querySelector(sel); if (n && n.textContent !== text) n.textContent = text; };
    for (const m of FORGE_ORES) {
      set(`[data-forge-count="${m}"]`, `${queuedOf(f, m)}/${stats.slots}`);
      set(`[data-forge-ore="${m}"]`, short(e.materials[m]));
      set(`[data-forge-bar="${m}"]`, short(e.bars[m]));
      if (e.bars[m] > (this.shownBars[m] ?? e.bars[m])) this.sparkle(root.querySelector(`[data-forge-bar="${m}"]`)?.parentElement);
      this.shownBars[m] = e.bars[m];
      const can = this.game.forge.canQueue(m);
      for (const b of root.querySelectorAll<HTMLButtonElement>(`[data-forge-add="${m}"], [data-forge-max="${m}"]`)) {
        b.classList.toggle("dim", !can);
        b.setAttribute("aria-disabled", String(!can));
      }
      const auto = root.querySelector<HTMLButtonElement>(`[data-forge-auto="${m}"]`);
      if (auto) auto.setAttribute("aria-pressed", String(f.auto.includes(m)));
    }
    root.querySelectorAll<HTMLElement>("[data-forge-slot]").forEach((s, i) => {
      const order = f.queue[i], cls = `forge-slot${order ? ` ore-${order.ore}` : ""}${order?.startedAt !== undefined ? " working" : ""}`;
      if (s.className !== cls) s.className = cls;
    });
    const waiting = stats.auto && f.auto.length > 0;
    root.querySelectorAll<HTMLElement>("[data-forge-work]").forEach((w, i) => {
      const done = progressOf(f, i, now, stats), left = msLeft(f, i, now, stats), fill = w.firstElementChild as HTMLElement;
      const cls = `forge-progress${done === null ? " idle" : ` ore-${f.queue[i].ore}`}`;
      if (w.className !== cls) w.className = cls;
      fill.style.width = `${((done ?? 0) * 100).toFixed(2)}%`;
      set(`[data-forge-work="${i}"] .forge-timer`, left === null ? (waiting ? "Auto: Waiting for ore" : "Idle - No active jobs") : forgeTimer(left));
    });
  }

  /** A brief burst of sparkles round a bar's amount, as an order completes. */
  private sparkle(at: Element | null | undefined) {
    if (!at || this.game.save.settings.reduceMotion) return;
    const layer = document.createElement("span");
    layer.className = "forge-sparkle";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = Array.from({ length: 4 }, (_, i) => `<i style="--i:${i}">${pngIcon("familiar-sparkle", "forge-glint")}</i>`).join("");
    at.appendChild(layer);
    setTimeout(() => layer.remove(), SPARKLE_MS);
  }
}
