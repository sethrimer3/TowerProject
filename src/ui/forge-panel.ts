import type { EquipMaterialId } from "../equipment/catalog.ts";
import { EQUIP_MATERIALS } from "../equipment/catalog.ts";
import { BAR_NAMES, ELEMENT_NAMES, FORGE_ORES, msLeft, progressOf, queuedOf, type ForgeStats } from "../equipment/forge.ts";
import { FURNACE_UPGRADES, furnaceCap, furnaceUpgrade, type FurnaceCurrency, type FurnaceUpgradeId } from "../equipment/furnace.ts";
import { unlockAt } from "../goals.ts";
import { tierNumeral } from "../tiers.ts";
import { INGOTS, type IngotId } from "../catacombs/catalog.ts";
import { catacombsOpen } from "../catacombs/open.ts";
import { stream } from "../random.ts";
import { kitIcon, pngIcon } from "../sprites/kit.ts";
import { shortAmount } from "../whole.ts";
import type { AppContext } from "./app.ts";
import { crystalIcon, gemIcon, goldIcon, ingotIcon, manaIcon } from "./dom.ts";
import { CRYSTALS, CRYSTAL_IDS, conversionYield, crystalUnlocked, heldOf } from "../crystals/crystals.ts";
import { CARD_RARITY_NAMES, type CardRarity } from "../cards/rarity.ts";
import { askForGems } from "./dialogs.ts";
import { ACTION_ICONS, barIcon, forgeCapacityIcon, forgeIcon, materialIcon } from "./equipment-icons.ts";

/** Orders a held +1 adds each second. */
const HOLD_PER_SECOND = 3;
/** The rows top to bottom: Air and Earth first, roughly as the Equip
 * loadout lays them out. */
const ROW_ORDER: readonly EquipMaterialId[] = ["air", "earth", "fire", "water"];
/** How long a new bar's sparkle plays (ms). */
const SPARKLE_MS = 500;
/** The most rows of workers before they split into another column. */
const WORKER_ROWS = 5;
/** The sparks a new Forge level showers, and how long they fly (ms). */
const LEVEL_SPARKS = 18, LEVEL_SPARK_MS = 1100;
const effects = stream("effects");
const titled = (s: string) => s[0].toUpperCase() + s.slice(1);
/** How long an idle worker's bar glows blue after each second's Mana (ms). */
const MANA_PULSE_MS = 400;
/** Each Forge Upgrade's icon, at the left of its block. */
const UPGRADE_ICONS: Record<FurnaceUpgradeId, () => string> = {
  manaForge: () => forgeIcon("furnace-icon"),
  forgeCapacity: () => forgeCapacityIcon("furnace-icon"),
  manaProduction: () => manaIcon("furnace-icon"),
  manaCapacity: () => manaIcon("furnace-icon"),
  fireAutoQueue: () => materialIcon("fire", "furnace-icon"),
  waterAutoQueue: () => materialIcon("water", "furnace-icon"),
  earthAutoQueue: () => materialIcon("earth", "furnace-icon"),
  airAutoQueue: () => materialIcon("air", "furnace-icon"),
  rarityCap: () => kitIcon("merge", "", "furnace-icon"),
  manaCrystals: () => crystalIcon("base", "furnace-icon"),
  crystalConversion: () => crystalIcon("common", "furnace-icon"),
  crystalXp: () => crystalIcon("rare", "furnace-icon"),
  crystalBoost: () => crystalIcon("epic", "furnace-icon"),
  crystalDuration: () => crystalIcon("legendary", "furnace-icon"),
};
/** The conversions each Mana Crystal row's buttons make, Max last. */
const CONVERT_COUNTS = [1, 10, 100, Infinity] as const;
/** What an unrevealed upgrade's "???" block says reveals it: "Unlock in
 * Tower IV" for a Goal's, "Unlock by purchasing the Mana Forge" for a
 * one-level upgrade's purchase, else "Unlock by upgrading X to level N".
 * Every new upgrade's hint follows from its `reveal`. */
export const revealHint = (id: FurnaceUpgradeId) => {
  const r = furnaceUpgrade(id).reveal;
  if ("goal" in r) return `Unlock in Tower ${tierNumeral(unlockAt(r.goal).tower)}`;
  if ("catacombs" in r) return "Unlock by opening the Catacombs";
  if ("skill" in r) return "Unlock with the Mana Crystals skill";
  const before = furnaceUpgrade(r.upgrade);
  return before.max === 1 && r.level === 1 ? `Unlock by purchasing the ${before.name}` : `Unlock by upgrading ${before.name} to level ${r.level}`;
};
/** The queue's `n` slots, each an order's cell. */
const slotsHtml = (n: number) => Array.from({ length: n }, (_, i) => `<i class="forge-slot" data-forge-slot="${i}"></i>`).join("");
const isIngot = (c: FurnaceCurrency): c is IngotId => (INGOTS as readonly string[]).includes(c);
/** A currency's icon and its name, for a price. */
const currencyIcon = (c: FurnaceCurrency) =>
  c === "mana" ? manaIcon() : c === "gold" ? goldIcon() : c === "gems" ? gemIcon() : isIngot(c) ? ingotIcon(c) : barIcon(c);
const currencyName = (c: FurnaceCurrency) =>
  c === "mana" ? "Mana" : c === "gold" ? "Gold" : c === "gems" ? "Gems" : isIngot(c) ? `${titled(c)} Ingots` : `${BAR_NAMES[c]}s`;

/** The workers' grid: as many columns as keep them to WORKER_ROWS rows or
 * fewer, filled top to bottom and as evenly as they share out. */
export const workerGrid = (workers: number) => {
  const columns = Math.ceil(workers / WORKER_ROWS);
  return { columns, rows: Math.ceil(workers / columns) };
};

const short = (n: number) => shortAmount(Math.floor(n), 1000);
/** Seconds left as "xxx.ys", counting down by tenths. */
export const forgeTimer = (ms: number) => `${(Math.ceil(ms / 100) / 10).toFixed(1)}s`;

/** The Gear page's Forge tab: a row for each element (its queued orders,
 * the ore and bars held, the recipe, +1 and Max), the Forge's level and its
 * Upgrade, the queue's slots and a progress bar for each worker under them,
 * and the furnace upgrades to come beside the Ingots held. Drawn once by `html`, then moved on in place each frame
 * (`frame`), so a held +1 keeps its button. */
export class ForgePanel {
  /** The bars each element showed last frame, to sparkle the ones that rose. */
  private shownBars: Partial<Record<EquipMaterialId, number>> = {};
  /** The held +1's repeat timer, while one is held. */
  private holding: ReturnType<typeof setInterval> | null = null;
  /** Whether Smelting is folded away, to leave room for the upgrades. */
  private smeltingClosed = false;
  /** Whether the Mana Crystals section is folded away. */
  private crystalsClosed = false;
  /** The crystals each row showed last frame, to sparkle the ones that rose. */
  private shownCrystals: Partial<Record<CardRarity, number>> = {};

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
      const auto = stats.auto.includes(m) ? `<button class="forge-auto" data-forge-auto="${m}" aria-pressed="false" aria-label="Auto-queue ${ELEMENT_NAMES[m]}">Auto</button>` : "";
      return `<div class="forge-row ore-${m}" data-forge-row="${m}">
        <div class="forge-name"><b>${ELEMENT_NAMES[m]}</b><span class="forge-count" data-forge-count="${m}"></span></div>${auto}
        <div class="forge-held"><span data-tip="${ore}">${materialIcon(m)}<b data-forge-ore="${m}"></b></span><span class="forge-bars" data-tip="${bar}">${barIcon(m)}<b data-forge-bar="${m}"></b></span></div>
        <div class="forge-recipe" aria-label="${stats.ore} ${ore} makes ${stats.bars} ${bar}"><span>${materialIcon(m)}<small>${stats.ore}</small></span><i class="forge-arrow" aria-hidden="true"></i><span>${barIcon(m)}<small>${stats.bars}</small></span></div>
        <div class="forge-buttons"><button data-forge-add="${m}" aria-label="Queue one ${ELEMENT_NAMES[m]} order">+1</button><button data-forge-max="${m}" aria-label="Queue as many ${ELEMENT_NAMES[m]} orders as fit">Max</button></div>
      </div>`;
    }).join("");
    const slots = slotsHtml(stats.slots);
    const open = catacombsOpen(this.game.save);
    const mana = `<span class="forge-mana" data-tip="Mana: made by idle workers, up to the Forge's capacity" hidden>${manaIcon()}<b data-forge-mana></b></span>`;
    const ingots = `<div class="forge-ingots">${mana}${open ? INGOTS.map((i) =>
      `<span data-tip="${titled(i)} Ingots">${ingotIcon(i)}<b data-forge-ingot="${i}"></b></span>`).join("") : ""}</div>`;
    return `<div class="forge-screen"><p class="hint">Smelt ore into bars. Leveling Equipment costs bars.</p>
      <details class="forge-smelting"${this.smeltingClosed ? "" : " open"}><summary><h3 class="forge-head">Smelting</h3></summary><div class="forge-rows">${rows}</div></details>
      ${this.crystalsHtml()}
      <div class="forge-level-head"><h3>Forge Level <b class="forge-level" data-forge-level>${this.game.forge.level}</b></h3>
        <button class="forge-level-up" data-forge-level-up></button></div>
      <div class="forge-works" aria-label="Smelting queue"><div class="forge-queue">${slots}</div>${this.workersHtml(stats)}</div>
      <section class="forge-upgrades"><div class="forge-upgrades-head"><h3>Forge Upgrades</h3>${ingots}</div>${this.upgradesHtml()}</section></div>`;
  }

  /** The Forge Upgrades: Hide Completed Upgrades once one is at its cap,
   * then every revealed upgrade (less the completed ones while hidden) and
   * the first unrevealed one as "???", in the list's order. Later
   * unrevealed ones stay out of sight. */
  private upgradesHtml() {
    const forge = this.game.forge;
    const hide = forge.anyUpgradeMaxed
      ? `<label class="forge-hide-done"><input type="checkbox" data-forge-hide-done${forge.hideDone ? " checked" : ""}> Hide Completed Upgrades</label>` : "";
    const next = FURNACE_UPGRADES.find((u) => !forge.upgradeRevealed(u.id));
    const blocks = FURNACE_UPGRADES.filter((u) => u === next || (forge.upgradeRevealed(u.id) && !(forge.hideDone && forge.upgradeMaxed(u.id))))
      .map((u) => (u === next ? this.hiddenHtml(u.id) : this.upgradeHtml(u.id))).join("");
    return `<div class="furnace-list">${hide}${blocks}</div>`;
  }

  /** A Forge Upgrade's block: its icon, its name and what a level does,
   * its level, and its buy button (filled in by `frame`). */
  private upgradeHtml(id: FurnaceUpgradeId) {
    const u = furnaceUpgrade(id);
    return `<div class="furnace-up" data-furnace="${id}"><span class="furnace-art">${UPGRADE_ICONS[id]()}</span>
      <span class="furnace-text"><b>${u.name}</b><small>${u.each}</small></span>
      <span class="furnace-level"><span data-furnace-level="${id}"></span><small data-furnace-total="${id}"></small></span>
      <button class="furnace-buy" data-furnace-buy="${id}"></button></div>`;
  }
  /** An unrevealed upgrade's block: a padlock, "???" and what reveals it. */
  private hiddenHtml(id: FurnaceUpgradeId) {
    return `<div class="furnace-up unrevealed" data-furnace="${id}"><span class="furnace-art">${ACTION_ICONS.lock}</span>
      <span class="furnace-text"><b>???</b><small>${revealHint(id)}</small></span></div>`;
  }
  /** Draws the upgrades again: a purchase may reveal more, complete one, or
   * open an ore's Auto. */
  private redraw() {
    const screen = document.querySelector("#gear .forge-screen");
    if (!screen) return;
    screen.outerHTML = this.html();
    this.bind();
  }

  /** The Mana Crystals section under Smelting, once Mana Crystals' first
   * level is bought: a row for each crystal open, base first (its name, the
   * crystals held, what a conversion costs and makes, and +1, +10, +100 and
   * Max), folding away like Smelting. */
  private crystalsHtml() {
    const forge = this.game.forge;
    if (!forge.crystalsOpen) return "";
    this.shownCrystals = { ...forge.crystals };
    const levels = forge.crystalLevels, made = conversionYield(levels);
    const rows = CRYSTAL_IDS.filter((id) => crystalUnlocked(id, levels)).map((id) => {
      const def = CRYSTALS[id], name = CARD_RARITY_NAMES[id];
      const buttons = CONVERT_COUNTS.map((n) => {
        const label = n === Infinity ? "Max" : `+${n}`;
        const aria = n === Infinity ? `Convert as many ${def.name}s as the Mana and Gems held pay for` : `Convert ${n} ${def.name}${n === 1 ? "" : "s"} for ${def.mana * n} Mana and ${def.gems * n} Gems`;
        return `<button data-crystal-convert="${id}" data-count="${n === Infinity ? "max" : n}" aria-label="${aria}">${label}</button>`;
      }).join("");
      return `<div class="crystal-row crystal-${id}" data-crystal-row="${id}">
        <div class="crystal-name"><b>${name}</b><span data-tip="${def.name}s held">${crystalIcon(id)}<b data-crystal-held="${id}"></b></span></div>
        <div class="crystal-recipe" aria-label="${def.mana} Mana and ${def.gems} Gems make ${made} ${def.name}"><span class="crystal-costs"><span>${manaIcon()}<small>${short(def.mana)}</small></span><span data-crystal-gems="${id}">${gemIcon()}<small>${short(def.gems)}</small></span></span><i class="forge-arrow" aria-hidden="true"></i><span>${crystalIcon(id)}<small>${made}</small></span></div>
        <div class="crystal-buttons">${buttons}</div>
      </div>`;
    }).join("");
    return `<details class="forge-smelting forge-crystals"${this.crystalsClosed ? "" : " open"}><summary><h3 class="forge-head">Mana Crystals</h3></summary><div class="forge-rows">${rows}</div></details>`;
  }
  /** Converts Mana and Gems into `count` of crystal `id` (Infinity: Max).
   * Short of Gems alone, says how many more and offers the Shop. */
  private convert(id: CardRarity, count: number) {
    const forge = this.game.forge, byMana = forge.conversionsAfforded(id, true);
    if (byMana < 1 || (count !== Infinity && byMana < count)) return;
    const n = Math.min(count, byMana);
    if (forge.conversionsAfforded(id) < n) return askForGems(this.ctx, CRYSTALS[id].gems * n);
    if (forge.convert(id, n)) this.changed();
  }
  /** Moves each Mana Crystal row on: the crystals held (sparkling as they
   * rise), the Gem price red while short, and each button dimmed while the
   * Mana held can't pay for it (never for Gems: a press then asks for them). */
  private crystalsFrame(root: HTMLElement) {
    const forge = this.game.forge, held = forge.crystals;
    for (const id of CRYSTAL_IDS) {
      const shown = root.querySelector(`[data-crystal-held="${id}"]`);
      if (!shown) continue;
      const n = heldOf(held, id), text = short(n);
      if (shown.textContent !== text) shown.textContent = text;
      if (n > (this.shownCrystals[id] ?? n)) this.sparkle(shown.parentElement);
      this.shownCrystals[id] = n;
      const byMana = forge.conversionsAfforded(id, true), all = forge.conversionsAfforded(id);
      root.querySelector(`[data-crystal-gems="${id}"]`)?.classList.toggle("short", all < 1 && byMana >= 1);
      root.querySelectorAll<HTMLButtonElement>(`[data-crystal-convert="${id}"]`).forEach((b) => {
        const count = b.dataset.count === "max" ? 1 : Number(b.dataset.count), can = byMana >= count;
        b.classList.toggle("dim", !can);
        b.setAttribute("aria-disabled", String(!can));
      });
    }
  }

  /** A progress bar for each worker, in columns of WORKER_ROWS or fewer. */
  private workersHtml(stats: ForgeStats) {
    const { columns, rows } = workerGrid(stats.workers);
    const works = Array.from({ length: stats.workers }, (_, i) =>
      `<div class="forge-progress" data-forge-work="${i}"><b class="forge-fill"></b><span class="forge-timer"></span></div>`).join("");
    return `<div class="forge-workers" data-columns="${columns}" style="--columns:${columns};--rows:${rows}">${works}</div>`;
  }

  bind() {
    const root = document.getElementById("gear")!;
    const up = root.querySelector<HTMLButtonElement>("[data-forge-level-up]");
    if (up) up.onclick = () => this.levelUp();
    const smelting = root.querySelector<HTMLDetailsElement>(".forge-smelting");
    if (smelting) smelting.ontoggle = () => { this.smeltingClosed = !smelting.open; };
    const crystals = root.querySelector<HTMLDetailsElement>(".forge-crystals");
    if (crystals) crystals.ontoggle = () => { this.crystalsClosed = !crystals.open; };
    root.querySelectorAll<HTMLButtonElement>("[data-crystal-convert]").forEach((b) => (b.onclick = () =>
      this.convert(b.dataset.crystalConvert as CardRarity, b.dataset.count === "max" ? Infinity : Number(b.dataset.count))));
    root.querySelectorAll<HTMLButtonElement>("[data-furnace-buy]").forEach((b) => (b.onclick = () => {
      const id = b.dataset.furnaceBuy as FurnaceUpgradeId, forge = this.game.forge;
      // Short of Gems alone: say how many more, and offer the Shop.
      const gems = forge.upgradePrice(id)?.find((p) => p.currency === "gems");
      if (gems && forge.held("gems") < gems.amount && forge.canBuyUpgrade(id, true)) return askForGems(this.ctx, gems.amount);
      if (!forge.buyUpgrade(id)) return;
      this.ctx.save();
      this.redraw();
    }));
    const hide = root.querySelector<HTMLInputElement>("[data-forge-hide-done]");
    if (hide) hide.onchange = () => {
      this.game.forge.hideDone = hide.checked;
      this.ctx.save();
      this.redraw();
    };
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
  /** Buys the next Forge level: the new worker's bar joins the rest, and
   * the level's number flashes and showers sparks. */
  private levelUp() {
    const root = document.getElementById("gear");
    if (!root?.querySelector(".forge-screen") || !this.game.forge.levelUp()) return;
    root.querySelector(".forge-workers")!.outerHTML = this.workersHtml(this.game.forge.stats);
    const level = root.querySelector<HTMLElement>("[data-forge-level]")!;
    level.textContent = String(this.game.forge.level);
    this.celebrate(level);
    this.changed();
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
    // Forge Capacity bought: the queue grows to its new slots.
    const queue = root.querySelector(".forge-queue");
    if (queue && queue.childElementCount !== stats.slots) queue.innerHTML = slotsHtml(stats.slots);
    root.querySelectorAll<HTMLElement>("[data-forge-slot]").forEach((s, i) => {
      const order = f.queue[i], cls = `forge-slot${order ? ` ore-${order.ore}` : ""}${order?.startedAt !== undefined ? " working" : ""}`;
      if (s.className !== cls) s.className = cls;
    });
    const up = root.querySelector<HTMLButtonElement>("[data-forge-level-up]"), cost = this.game.forge.levelCost;
    if (up) {
      const label = cost === null ? "MAX" : `Upgrade<span class="forge-level-cost">${ingotIcon("brass")}<b>${short(cost)}</b></span>`;
      if (up.dataset.shown !== label) {
        up.dataset.shown = label;
        up.innerHTML = label;
        up.setAttribute("aria-label", cost === null ? "The Forge is at its highest level" : `Upgrade the Forge to level ${this.game.forge.level + 1} for ${cost} Brass Ingots`);
      }
      up.classList.toggle("maxed", cost === null);
      up.disabled = !this.game.forge.canLevelUp;
    }
    for (const i of INGOTS) set(`[data-forge-ingot="${i}"]`, short(this.game.save.catacombs.ingots[i]));
    const forge = this.game.forge, manaShown = root.querySelector<HTMLElement>(".forge-mana");
    if (manaShown) manaShown.hidden = !forge.manaOn;
    set("[data-forge-mana]", `${short(forge.mana)} / ${short(forge.manaCapacity)}`);
    this.upgradesFrame(root);
    this.crystalsFrame(root);
    // Narrower bars say less: split, a short idle word; four columns or more, whole seconds.
    const waiting = forge.autoWaiting, { columns } = workerGrid(stats.workers), narrow = columns > 1;
    const timer = (ms: number) => (columns >= 4 ? `${Math.ceil(ms / 1000)}s` : forgeTimer(ms));
    const idle = narrow ? (waiting ? "Waiting" : "Idle") : waiting ? "Auto: Waiting for ore" : "Idle - No active jobs";
    // An idle worker's bar glows a dim blue as each second's Mana lands,
    // all together on the wall clock's second; not while Mana is full.
    const making = forge.manaOn && !forge.manaFull;
    const glow = this.game.save.settings.reduceMotion ? 0.5 : Math.max(0, 1 - (now % 1000) / MANA_PULSE_MS);
    root.querySelectorAll<HTMLElement>("[data-forge-work]").forEach((w, i) => {
      const done = progressOf(f, i, now, stats), left = msLeft(f, i, now, stats), fill = w.firstElementChild as HTMLElement;
      const cls = `forge-progress${done === null ? ` idle${making ? " mana" : ""}` : ` ore-${f.queue[i].ore}`}`;
      if (w.className !== cls) w.className = cls;
      if (done === null && making) w.style.setProperty("--mana", glow.toFixed(2));
      fill.style.width = `${((done ?? 0) * 100).toFixed(2)}%`;
      set(`[data-forge-work="${i}"] .forge-timer`, left === null ? idle : timer(left));
    });
  }

  /** Moves each Forge Upgrade's level and buy button on: its price, a
   * currency a row, dimmed while it can't be bought, gold MAX at its cap. */
  private upgradesFrame(root: HTMLElement) {
    const forge = this.game.forge;
    for (const u of FURNACE_UPGRADES) {
      const button = root.querySelector<HTMLButtonElement>(`[data-furnace-buy="${u.id}"]`);
      if (!button) continue;
      const level = forge.upgradeLevel(u.id), cap = furnaceCap(u.id), price = forge.upgradePrice(u.id);
      const set = (sel: string, text: string) => { const n = root.querySelector(sel); if (n && n.textContent !== text) n.textContent = text; };
      set(`[data-furnace-level="${u.id}"]`, `Lv ${level}/${cap}`);
      set(`[data-furnace-total="${u.id}"]`, u.total(level));
      const label = price ? price.map((p) => `<span class="furnace-price${forge.held(p.currency) < p.amount ? " short" : ""}">${currencyIcon(p.currency)}<b>${short(p.amount)}</b></span>`).join("") : "MAX";
      if (button.dataset.shown !== label) {
        button.dataset.shown = label;
        button.innerHTML = label;
        button.setAttribute("aria-label", price ? `Buy ${u.name} level ${level + 1} for ${price.map((p) => `${p.amount} ${currencyName(p.currency)}`).join(", ")}` : `${u.name} is at its highest level`);
      }
      // A Gem price never dims the button: only what else is short does.
      const can = forge.canBuyUpgrade(u.id), bright = forge.canBuyUpgrade(u.id, true);
      button.classList.toggle("maxed", !price);
      button.classList.toggle("many", !!price && price.length > 2);
      button.classList.toggle("dim", !!price && !bright);
      button.setAttribute("aria-disabled", String(!bright));
    }
  }

  /** The new level's number flashes, and (motion allowed) sparks shower
   * off it. */
  private celebrate(level: HTMLElement) {
    level.classList.remove("flash");
    void level.offsetWidth;
    level.classList.add("flash");
    if (this.game.save.settings.reduceMotion) return;
    const layer = document.createElement("span");
    layer.className = "forge-level-sparks";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = Array.from({ length: LEVEL_SPARKS }, (_, i) => {
      // Up and out in a fan, then falling: each spark's own angle, reach and delay.
      const angle = Math.PI * (0.1 + 0.8 * ((i + effects()) / LEVEL_SPARKS)), reach = 18 + 26 * effects();
      const dx = Math.cos(angle) * reach, dy = -Math.sin(angle) * reach;
      return `<i style="--dx:${dx.toFixed(1)}px;--dy:${dy.toFixed(1)}px;--fall:${(22 + 20 * effects()).toFixed(1)}px;animation-delay:${Math.floor(120 * effects())}ms"></i>`;
    }).join("");
    level.appendChild(layer);
    setTimeout(() => layer.remove(), LEVEL_SPARK_MS + 150);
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
