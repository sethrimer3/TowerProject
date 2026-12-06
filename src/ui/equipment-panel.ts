import { controlIcon } from "./control-icon.ts";
import type { Mode } from "../entities.ts";
import {
  CATEGORIES, CATEGORY_IDS, EQUIP_MATERIALS, itemDef, materialsOf, hasMaterials,
  type CategoryId, type EquipMaterialId,
} from "../equipment/catalog.ts";
import {
  EFFECT_CANDIDATES, EQUIP_RARITIES, EQUIPMENT_CAPACITY, PITY, PULL_ALL_DISCOUNT, PULL_RATES, pullGems, RARITY_TIERS, rarityRank, REFINE_CHOICE_EVERY, REFINE_GUARANTEE_EVERY,
  STARS, starPercent, type EquipRarity, type PullCount,
} from "../equipment/balance.ts";
import {
  autoMerges, availableCategories, categoryOpen, categoryOf, defaultFodder, findItem, fodderFits, isProtected, isUnique, levelCap, levelCost, manaFor, maxLevel, mergeFodder, mergeMana, mergePlan, overRarityCap,
  openSlotCount, salvageTotals, wornIn, type EffectChoice, type EffectSlot, type EquipItem, type MergePlan,
} from "../equipment/inventory.ts";
import { effectParts, effectText, equipmentEffects, pieceEfficiency, pieceMain } from "../equipment/effects.ts";
import type { EffectKind } from "../equipment/catalog.ts";
import { unlockAt } from "../goals.ts";
import { tierNumeral } from "../tiers.ts";
import { FAMILIES, slotEffectDef, slotEffectName, slotValue } from "../equipment/slot-effects.ts";
import {
  choicesLeft, effectCap, improveCost, nextMilestone, refineCost, slotEffects, slotPlan, slotPool, type SlotRefusal,
} from "../equipment/slots.ts";
import type { AppContext } from "./app.ts";
import { askForGems } from "./dialogs.ts";
import { el, equipTicketIcon, gemIcon, manaIcon, onePieceIcon, riseFrom, uiSprite } from "./dom.ts";
import { shortAmount } from "../whole.ts";
import { onePieceChoices, redeemTicket } from "../shop/champion.ts";
import { currencyAmount, priceAmount } from "./hud.ts";
import { ACTION_ICONS, barIcon, categoryIcon, itemIcon, materialIcon } from "./equipment-icons.ts";
import { BAR_NAMES } from "../equipment/forge.ts";
import { playSlagMerge } from "./slag-merge.ts";
import { drawTogglesOpen, pullRates } from "../equipment/acquire.ts";
import { relicAmount } from "../economy/relic-effects.ts";
import { isPower, POWER_TEXT, powerTier } from "../equipment/powers.ts";
import { isPowerKind } from "../equipment/catalog.ts";
import { kitIcon } from "../sprites/kit.ts";

/** The Equipment screen's views, chosen by the tabs along its bottom: the
 * loadout (Equip), Reforge (merging, the code's "assemble") and Buy Equipment
 * (Gem pulls). Craft is not in the interface: pieces are bought or found in a climb. */
type View = "list" | "assemble" | "pulls";
const VIEWS: { id: View; name: string }[] = [{ id: "list", name: "Equip" }, { id: "assemble", name: "Reforge" }, { id: "pulls", name: "Buy Equipment" }];
type SortKey = "rarity" | "level" | "category" | "newest" | "name";
const SORTS: { id: SortKey; name: string }[] = [
  { id: "rarity", name: "Rarity" }, { id: "level", name: "Level" }, { id: "category", name: "Category" }, { id: "newest", name: "Newest" }, { id: "name", name: "Name" },
];
const MODE_NAMES: Record<Mode, string> = { tower: "Tower", delve: "Delve" };
/** Why a slot command was refused, for the player. */
const REFUSALS: Partial<Record<SlotRefusal, string>> = {
  gold: "Not enough Gold.", bars: "Not enough bars.", offered: "Choose a candidate or keep the current substat first.",
};
const idNumber = (item: EquipItem) => Number(item.id.slice(1));
const nameOf = (item: EquipItem) => itemDef(item.def)!.name;
/** "a Rare", "an Uncommon". */
const article = (word: string) => `${/^[AEIOU]/.test(word) ? "an" : "a"} ${word}`;
const rarityTag = (r: EquipRarity, stars = 0) => `<span class="rarity-tag rar-${r}">${RARITY_TIERS[r].name}${stars ? ` ★${stars}` : ""}</span>`;
/** "Ancestral ★2", "Epic". */
const rarityName = (item: Pick<EquipItem, "rarity" | "stars">) => `${RARITY_TIERS[item.rarity].name}${item.stars ? ` ★${item.stars}` : ""}`;
/** A piece's main effect (and a Chestplate's efficiency) in words, at its
 * own rarity and level, before any worn Chestplate's efficiency. */
function mainLines(item: EquipItem) {
  const main = pieceMain(item), eff = pieceEfficiency(item);
  return [...(main ? [effectText(main.kind, main.value)] : []), ...(eff ? [`+${String(Math.round(eff * 100) / 100)}% to the other worn pieces' main effects`] : [])];
}
const barAmount = (id: EquipMaterialId, n: number) => `${barIcon(id)}<b>${currencyAmount(n)}</b>`;
/** The starting plus, each future corner between the two pieces it joins:
 * the Amulet (Shield and Helmet) top left, the Belt (Helmet and Sword) top
 * right, the Cape (Shield and Boots) bottom left, the Gloves (Sword and
 * Boots) bottom right. Corners stay empty until opened. */
const GRID: readonly CategoryId[] = ["amulet", "helmet", "belt", "shield", "chestplate", "weapon", "cape", "boots", "gloves"];
/** A dialog's title with its close button at the right edge of the same row. */
const dialogHead = (title: string, id = "eq-close") =>
  `<div class="eq-dialog-head"><span class="eq-dialog-pad" aria-hidden="true"></span><h2>${title}</h2><button id="${id}" class="dialog-x" aria-label="Close" data-tip="Close">${controlIcon("close")}</button></div>`;
/** Sets what pressing the button `sel` finds does, if it is there. */
const onPress = (sel: string, fn: () => void) => { const b = document.querySelector<HTMLButtonElement>(sel); if (b) b.onclick = fn; };

/** The Equipment screen, inside the Gear page (and opened by the forest's
 * Blacksmith). Each view is drawn from the save; presses go through the
 * game's EquipmentDesk. */
export class EquipmentPanel {
  private view: View = "list";
  /** The loadout shown: the board's mode when the page opens. */
  private mode: Mode = "tower";
  private category: CategoryId | "all" = "all";
  private rarity: EquipRarity | "all" = "all";
  private sort: SortKey = "rarity";
  private selecting = false;
  /** Whether the Salvage section is open, kept across redraws. */
  private salvageOpen = false;
  private selected = new Set<string>();
  private pullCategory: CategoryId | "all" = "all";
  /** The piece being assembled into the next rarity, and the copies chosen
   * to use up. */
  private target: string | null = null;
  private copies: string[] = [];

  constructor(private ctx: AppContext) {}

  private get game() {
    return this.ctx.game;
  }
  private get e() {
    return this.ctx.game.save.equipment;
  }

  /** Opens on the list, with the loadout of the mode the board shows. */
  opened() {
    this.view = "list";
    this.mode = this.game.mode;
    this.selected.clear();
    this.selecting = false;
    this.target = null;
  }

  html() {
    const top = this.view === "list" ? this.loadoutHtml() : this.view === "assemble" ? this.assembleHtml() : this.pullsHtml();
    const ready = this.mergeable().length > 0;
    // The view's own area keeps one height on every view, so the tabs and
    // the inventory below them stay in place.
    return `<div class="eq-screen"><div class="eq-top eq-top-${this.view}">${top}</div>
      <div class="eq-views" role="group" aria-label="Equipment views">${VIEWS.map((v) =>
        `<button data-eq-view="${v.id}" aria-pressed="${this.view === v.id}">${v.name}${v.id === "assemble" && ready ? `<span class="eq-new" data-tip="A piece is ready to reforge">N</span>` : ""}${v.id === "pulls" && this.e.tickets ? `<span class="eq-new" data-tip="Equipment Tickets to spend">${this.e.tickets}</span>` : ""}</button>`).join("")}</div>
      ${this.inventoryHtml()}</div>`;
  }

  /** The balance of the bars a starting outer piece levels with, centred
   * under its place on the loadout (none under a future corner), and under
   * the Chestplate, which uses all four, the Forge's Mana once it makes any. */
  private oreHtml(category: CategoryId) {
    if (category === "chestplate") {
      const forge = this.game.forge;
      return forge.manaOn ? `<span class="mat-balance eq-slot-ore eq-slot-mana" data-tip="Mana: made by idle Forge workers, spent to Reforge" aria-label="Mana: ${Math.floor(forge.mana)}">${manaIcon()}${shortAmount(Math.floor(forge.mana), 1000)}</span>` : "";
    }
    const ores = materialsOf(category);
    if (ores.length !== 1) return "";
    const m = ores[0], name = BAR_NAMES[m];
    return `<span class="mat-balance eq-slot-ore" data-eq-bar="${m}" data-tip="${name}: smelted from ${EQUIP_MATERIALS[m].name} at the Forge" aria-label="${name}: ${this.e.bars[m]}">${barAmount(m, this.e.bars[m])}</span>`;
  }

  /** A piece as a square tile: its icon on its rarity's colour, the rarity
   * mark, its level, a check when the shown loadout wears it, a lock. */
  private tile(item: EquipItem, attr: string, extra = "", inside = "") {
    const def = itemDef(item.def)!, worn = this.e.equipped[this.mode][def.category] === item.id;
    const label = `${def.name}, ${rarityName(item)}, Level ${item.level}${worn ? `, worn in the ${MODE_NAMES[this.mode]}` : ""}${item.locked ? ", locked" : ""}`;
    return `<button class="eq-tile rar-${item.rarity}${extra}" data-${attr}="${item.id}" data-tip="${label}" aria-label="${label}">${itemIcon(def.id, "eq-tile-icon")}
      <span class="eq-tile-mark">${RARITY_TIERS[item.rarity].mark}${item.stars ? `<span class="eq-tile-stars">★${item.stars}</span>` : ""}</span><span class="eq-tile-level">${item.level}</span>
      ${worn ? kitIcon("ui-equip-worn", "✓", "eq-tile-worn") : ""}${item.locked ? `<span class="eq-tile-lock">${ACTION_ICONS.lock}</span>` : ""}${def.class === "unique" ? kitIcon("ui-equip-unique", "★", "eq-tile-unique") : ""}${inside}</button>`;
  }
  /** An empty place for a piece of `category`, its icon dimmed. */
  private ghost(category: CategoryId, attr = "", label = CATEGORIES[category].name, inside = "") {
    return `<${attr ? "button" : "span"} class="eq-tile eq-ghost"${attr} data-tip="${label}" aria-label="${label}">${categoryIcon(category, "eq-tile-icon")}${inside}</${attr ? "button" : "span"}>`;
  }

  // --- Equip: the loadout ---

  /** The mode's loadout: its switch at the top left, Equipment's i by its
   * heading, the unlocked slots in a
   * 3×3 grid shaped like the hero (what they add up to is behind the i's
   * Bonuses). A worn piece
   * opens its details; an empty slot shows only that category below. */
  private loadoutHtml() {
    const worn = this.e.equipped[this.mode], delve = this.game.tournament.unlocked, other = this.mode === "tower" ? "delve" : "tower";
    const slots = GRID.map((c) => {
      if (!categoryOpen(this.e, c)) return `<div class="eq-slot eq-slot-reserved" aria-hidden="true"></div>`;
      const item = worn[c] ? findItem(this.e, worn[c]!) : undefined;
      // The category's name sits inside its box, to spare a line under each.
      const name = `<small class="eq-slot-name">${CATEGORIES[c].name}</small>`;
      return `<div class="eq-slot${item ? ` rar-${item.rarity}` : ""}" data-eq-category="${c}">${item ? this.tile(item, "eq-item", "", name) : this.ghost(c, ` data-eq-slot="${c}"`, `${CATEGORIES[c].name}: empty`, name)}${this.oreHtml(c)}</div>`;
    }).join("");
    const switcher = delve
      ? `<button class="eq-mode" data-eq-mode="${other}" data-tip="Showing the ${MODE_NAMES[this.mode]} loadout: switch to the ${MODE_NAMES[other]}'s">${uiSprite(this.mode)}<span>${MODE_NAMES[this.mode]}</span><b aria-hidden="true">${controlIcon("swap")}</b></button>`
      : `<span class="eq-mode">${uiSprite(this.mode)}<span>${MODE_NAMES[this.mode]}</span></span>`;
    const copy = delve ? `<button class="link-button eq-copy" data-eq-copy="${other}">Copy the ${MODE_NAMES[other]}'s</button>` : "";
    return `<div class="eq-loadout" aria-label="${MODE_NAMES[this.mode]} loadout"><div class="eq-loadout-head">${switcher}<h3>Loadout<button class="tree-help eq-info" id="equip-info" aria-label="About Equipment" data-tip="About Equipment">i</button></h3>${copy}</div>
      <div class="eq-slots">${slots}</div></div>`;
  }

  /** The pieces shown after the filters, in the chosen order. */
  private shown() {
    const order: Record<SortKey, (a: EquipItem, b: EquipItem) => number> = {
      rarity: (a, b) => rarityRank(b.rarity) - rarityRank(a.rarity) || b.level - a.level,
      level: (a, b) => b.level - a.level || rarityRank(b.rarity) - rarityRank(a.rarity),
      category: (a, b) => CATEGORY_IDS.indexOf(categoryOf(a)) - CATEGORY_IDS.indexOf(categoryOf(b)) || rarityRank(b.rarity) - rarityRank(a.rarity),
      newest: (a, b) => idNumber(b) - idNumber(a),
      name: (a, b) => nameOf(a).localeCompare(nameOf(b), "en"),
    };
    return this.e.items
      .filter((i) => (this.category === "all" || categoryOf(i) === this.category) && (this.rarity === "all" || i.rarity === this.rarity))
      .sort((a, b) => order[this.sort](a, b) || idNumber(a) - idNumber(b));
  }

  /** The inventory's controls, a column of their own beside the grid: the
   * type, rarity and sort dropdowns, then Select and what a selection does. */
  private filtersHtml() {
    const select = (id: string, label: string, options: [string, string][], chosen: string) =>
      `<label class="equip-filter">${label}<select id="${id}">${options.map(([v, name]) => `<option value="${v}"${v === chosen ? " selected" : ""}>${name}</option>`).join("")}</select></label>`;
    const cats = select("eq-cat", "Type", [["all", "All types"], ...availableCategories(this.e).map((c): [string, string] => [c, CATEGORIES[c].plural])], this.category);
    const rars = select("eq-rar", "Rarity", [["all", "Any rarity"], ...EQUIP_RARITIES.map((r): [string, string] => [r, RARITY_TIERS[r].name])], this.rarity);
    const sort = select("eq-sort", "Sort", SORTS.map((s): [string, string] => [s.id, s.name]), this.sort);
    return `<div class="equip-toolbar">${cats}${rars}${sort}<button data-eq-select="toggle" aria-pressed="${this.selecting}">${this.selecting ? "Done" : "Select"}</button>${this.selecting ? this.selectionBar() : ""}</div>`;
  }

  private inventoryHtml() {
    const items = this.shown();
    const head = `<h3 class="eq-section">Inventory <small>${this.e.items.length} / ${EQUIPMENT_CAPACITY}</small></h3>`;
    const grid = items.length ? `<div class="eq-grid">${items.map((i) => this.inventoryTile(i)).join("")}</div>`
      : `<p class="hint">${this.e.items.length ? "No pieces match these filters." : "No equipment yet."}</p>`;
    // The grid scrolls on its own, the controls beside it staying put.
    return `${head}<div class="eq-inventory">${this.filtersHtml()}<div class="eq-grid-scroll">${grid}</div></div>${this.salvageHtml()}`;
  }

  /** An inventory tile. While selecting, a press chooses it; in Assemble it
   * becomes the piece kept, or a copy used up, the others dimmed; elsewhere
   * it opens the piece's details. */
  private inventoryTile(item: EquipItem) {
    if (this.selecting) return this.tile(item, "eq-item", this.selected.has(item.id) ? " selected" : isProtected(this.e, item) ? " eq-blocked" : "");
    if (this.view !== "assemble") return this.tile(item, "eq-item");
    const target = this.target ? findItem(this.e, this.target) : undefined, plan = target && mergePlan(target);
    if (!target || !plan) return this.mergeable(true).includes(item) ? this.tile(item, "eq-target") : this.tile(item, "eq-item", " eq-blocked");
    if (item.id === target.id) return this.tile(item, "eq-untarget", " eq-kept");
    if (this.copies.includes(item.id)) return this.tile(item, "eq-unpick", " selected");
    return mergeFodder(this.e, target).some((i) => i.id === item.id) ? this.tile(item, "eq-pick") : this.tile(item, "eq-item", " eq-blocked");
  }

  /** The selection's actions: dismantle what can be, compare two. */
  private selectionBar() {
    const chosen = [...this.selected].map((id) => findItem(this.e, id)).filter((i): i is EquipItem => !!i);
    const compare = chosen.length === 2 ? `<button data-eq-compare="1">Compare</button>` : "";
    return `<div class="equip-selection"><span>${chosen.length} selected</span><button data-eq-select="none"${chosen.length ? "" : " disabled"}>Clear</button>${compare}<button class="danger" data-eq-dismantle="selected"${chosen.length ? "" : " disabled"}>${ACTION_ICONS.dismantle} Dismantle</button></div>`;
  }

  /** Quick salvage: every unprotected piece of a rarity at once, and the
   * Auto-salvage toggle for Common drops found in a run. */
  private salvageHtml() {
    const quick = EQUIP_RARITIES.map((r) => {
      const n = this.e.items.filter((i) => i.rarity === r && !isProtected(this.e, i)).length;
      return `<button data-eq-salvage-all="${r}"${n ? "" : " disabled"}>${ACTION_ICONS.dismantle} All ${RARITY_TIERS[r].name} (${n})</button>`;
    }).join("");
    const auto = this.e.autoSalvage;
    const toggle = `<button class="eq-auto-salvage" data-eq-auto-salvage="1" aria-pressed="${auto}"><span class="eq-check" aria-hidden="true">${auto ? kitIcon("check", "✓", "eq-check-icon") : ""}</span>${kitIcon("ui-equip-salvage", "", "eq-salvage-icon")}Auto-salvage common drops</button>`;
    return `<details class="eq-salvage"${this.salvageOpen ? " open" : ""}><summary>${ACTION_ICONS.dismantle} Salvage</summary><div class="equip-quick">${quick}</div>${toggle}<p class="hint">While on, a ${RARITY_TIERS.common.name} piece from an Equipment Chest or a Gem pull is broken down into its ore right away, instead of going to your inventory.</p></details>`;
  }

  // --- Assemble: pieces alike into the next rarity, or a Star ---

  /** Every piece with enough unprotected pieces to assemble, best first:
   * within the Forge's Equipment Rarity Cap, or (`evenCapped`, the pieces
   * that may be chosen, to say why) past it too. */
  private mergeable(evenCapped = false) {
    return this.e.items.filter((i) => { const plan = mergePlan(i); return !!plan && fodderFits(i, plan, defaultFodder(this.e, i)) && manaFor(this.e, plan) && (evenCapped || !overRarityCap(this.e, plan)); })
      .sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity) || b.level - a.level || idNumber(a) - idNumber(b));
  }

  /** Starts assembling `id`: the piece kept, with the pieces `defaultFodder`
   * would use up already chosen. */
  private assemble(id: string) {
    const item = findItem(this.e, id);
    if (!item || !mergePlan(item)) return;
    this.target = id;
    this.copies = defaultFodder(this.e, item).map((i) => i.id);
    this.view = "assemble";
  }

  /** The recipe in words: "2× Kingsbane Epic + 1× any Epic Sword → 1×
   * Kingsbane Legendary", or the Star a Legendary copy adds. */
  private formulaHtml(target: EquipItem, plan: MergePlan) {
    const name = (r: EquipRarity, stars = 0) => `<span class="rar-${r} eq-need-name">${nameOf(target)}</span> ${rarityTag(r, stars)}`;
    const arrow = `<span class="eq-formula-arrow">→</span>`;
    if (plan.kind === "star") return `${name("ancestral", target.stars ?? 0)} + ${name(STARS.fodder)} ${arrow} ${name("ancestral", plan.stars)}`;
    const any = plan.any ? ` + <b>${plan.any}×</b> any ${rarityTag(target.rarity)} ${CATEGORIES[categoryOf(target)].name}` : "";
    return `<b>${plan.same}×</b> ${name(target.rarity)}${any} ${arrow} <b>1×</b> ${name(plan.next)}`;
  }

  /** What the merge changes: the rarity or Stars, the level cap, the main effect. */
  private mergeHint(target: EquipItem, plan: MergePlan) {
    const after: EquipItem = plan.kind === "star" ? { ...target, stars: plan.stars } : { ...target, rarity: plan.next };
    const main = (i: EquipItem) => mainLines(i)[0] ?? "";
    const was = main(target), now = main(after);
    const effect = was && now !== was ? ` Main effect ${was} → ${now}.` : "";
    if (plan.kind === "star") return `${rarityTag("ancestral", target.stars ?? 0)} → ${rarityTag("ancestral", plan.stars)}: level cap ${maxLevel(target)} → ${maxLevel(after)}, main effect ×${starPercent(plan.stars) / 100}.${effect}`;
    return `${rarityTag(target.rarity)} Lv ${target.level} → ${rarityTag(plan.next)} Lv ${target.level} (up to ${levelCap(plan.next)}).${effect}`;
  }

  /** The result above its inputs (the piece kept, plus the copies used up),
   * what is still needed, and below it the pieces to choose from. */
  private assembleHtml() {
    const target = this.target ? findItem(this.e, this.target) : undefined, plan = target && mergePlan(target);
    if (!target || !plan) {
      this.target = null;
      const none = this.mergeable().length ? "" : `<p class="hint">None are ready yet.</p>`;
      const empty = `<span class="eq-tile eq-ghost" aria-hidden="true"></span>`;
      return `<div class="eq-assemble"><div class="eq-recipe"><span class="eq-inputs">${this.inputsHtml([empty, empty, empty])}</span><span class="eq-arrow" aria-hidden="true">${controlIcon("forward", "▶")}</span><span class="eq-tile eq-ghost eq-result-slot" aria-hidden="true">?</span></div>
        <div class="eq-need-row"><p class="eq-need">Choose the piece to keep below</p><button id="eq-auto-asm"${autoMerges(this.e).length ? "" : " disabled"}>${ACTION_ICONS.merge} Auto-reforge</button></div></div>${none}${this.assembleActions(false)}`;
    }
    const need = plan.need, category = categoryOf(target);
    const fodder = mergeFodder(this.e, target), copies = this.copies.map((id) => fodder.find((i) => i.id === id)).filter((i): i is EquipItem => !!i);
    const result: EquipItem = plan.kind === "star" ? { ...target, stars: plan.stars } : { ...target, rarity: plan.next };
    const inputs = this.inputsHtml([this.tile(target, "eq-untarget", " eq-kept"),
      ...Array.from({ length: need }, (_, k) => copies[k] ? this.tile(copies[k], "eq-unpick") : this.ghost(category))]);
    const lost = copies.filter((i) => i.spent);
    const warning = lost.length ? `<p class="warning">⚠ ${lost.length === 1 ? "One piece has" : `${lost.length} pieces have`} been leveled. Everything put into ${lost.length === 1 ? "it" : "them"} (${currencyAmount(lost.reduce((n, i) => n + (i.spent?.gold ?? 0), 0))} Gold, ${lost.reduce((n, i) => n + (i.spent?.bars ?? 0), 0)} bars) is lost.</p>` : "";
    const mana = mergeMana(plan), manaShort = !this.game.free && !manaFor(this.e, plan);
    // Past the Forge's Equipment Rarity Cap the Reforge can't happen, free purchases or not.
    const capped = overRarityCap(this.e, plan);
    const ready = fodderFits(target, plan, copies) && !manaShort && !capped;
    const capLine = capped ? `<p class="eq-capped">Upgrade the Forge's Equipment Rarity Cap to reforge equipment to this rarity tier.</p>` : "";
    const manaLine = mana ? `<p class="eq-mana${manaShort ? " short" : ""}" aria-label="Costs ${mana} Mana, ${Math.floor(this.e.forge.mana)} held">Costs ${manaIcon()} <b>${shortAmount(mana, 1000)}</b> Mana · ${shortAmount(Math.floor(this.e.forge.mana), 1000)} held</p>` : "";
    const blocked = this.e.items.filter((i) => i.id !== target.id && isProtected(this.e, i) && (plan.kind === "star"
      ? i.def === target.def && i.rarity === STARS.fodder
      : i.rarity === target.rarity && (plan.any ? categoryOf(i) === category : i.def === target.def)));
    const sameNote = plan.kind === "rarity" && plan.any && copies.length === need && !fodderFits(target, plan, copies) ? `: ${plan.same - 1} must be ${nameOf(target)}` : "";
    return `<div class="eq-assemble"><p class="eq-formula">${this.formulaHtml(target, plan)}</p>
      <div class="eq-recipe"><span class="eq-inputs">${inputs}</span><span class="eq-arrow" aria-hidden="true">${controlIcon("forward", "▶")}</span>${this.tile(result, "eq-result", " eq-result-slot")}</div>
      <p class="eq-need">${copies.length + 1} of ${need + 1} pieces chosen${ready ? ": ready to reforge" : copies.length < need ? `: choose ${need - copies.length} more below` : manaShort && copies.length === need ? ": not enough Mana" : sameNote}</p>${manaLine}${capLine}</div>
      <p class="hint">${this.mergeHint(target, plan)}</p>
      ${warning}${blocked.length ? `<p class="hint">Not offered (locked or worn): ${blocked.map((i) => `${nameOf(i)} Lv ${i.level}`).join(", ")}.</p>` : ""}
      ${this.assembleActions(ready)}`;
  }

  /** The pieces going in, numbered 1 to 3 and joined by +. */
  private inputsHtml(tiles: string[]) {
    return tiles.map((tile, k) => `${k ? `<span class="eq-plus" aria-hidden="true">+</span>` : ""}<span class="eq-input"><span class="eq-input-n">${k + 1}</span>${tile}</span>`).join("");
  }

  private assembleActions(ready: boolean) {
    return `<div class="eq-assemble-actions"><button id="eq-asm-go" class="eq-go"${ready ? "" : " disabled"}>${ACTION_ICONS.merge} Reforge</button></div>`;
  }

  /** Assembles the chosen piece, melts the three into the new one, then
   * shows what it became. */
  private doAssemble() {
    if (!this.target) return;
    const going = [this.target, ...this.copies].map((id) => findItem(this.e, id)).filter((i): i is EquipItem => !!i)
      .map((i) => ({ def: i.def, rarity: i.rarity }));
    const result = this.game.equipment.merge(this.target, this.copies);
    if (typeof result === "string") return;
    const id = this.target;
    this.target = null;
    this.copies = [];
    this.changed();
    const item = findItem(this.e, id);
    if (item) playSlagMerge(going, { def: item.def, rarity: item.rarity }, this.game.save.settings.reduceMotion, () => this.showResult("Reforge Complete!", [item]));
  }

  /** Auto-assemble: every merge the inventory makes at once (`autoMerges`),
   * each with a box to leave it out, then Assemble makes those checked,
   * without the melt. The ✕ or a press outside the dialog cancels. */
  private showAutoAssemble() {
    const merges = autoMerges(this.e), chosen = new Set(merges.map((_, k) => k));
    if (!merges.length) return;
    const { modal } = this.ctx;
    const rows = merges.map((m, k) => {
      const target = findItem(this.e, m.target)!, plan = mergePlan(target)!, next = plan.kind === "rarity" ? plan.next : target.rarity;
      const fodder = m.fodder.map((id) => findItem(this.e, id)!);
      const lost = fodder.some((i) => i.spent) ? ` <span class="warning" data-tip="A piece used up has been leveled: what was put into it is lost">⚠</span>` : "";
      return `<li><label class="eq-auto-row"><input type="checkbox" data-eq-auto="${k}" checked>
        <span class="equip-icon-frame rar-${target.rarity}">${itemIcon(target.def)}</span>
        <span class="eq-auto-text"><strong class="rar-${target.rarity} eq-need-name">${nameOf(target)}</strong>
        <span>${rarityTag(target.rarity)} → ${rarityTag(next)} Lv ${target.level}${target.locked ? ` ${ACTION_ICONS.lock}` : ""}</span>
        <small>Uses up Lv ${fodder.map((i) => i.level).join(", Lv ")}${lost}</small></span></label></li>`;
    }).join("");
    modal.innerHTML = `<div class="eq-auto"><button id="eq-auto-close" class="dialog-x" aria-label="Close" data-tip="Close">${controlIcon("close")}</button>
      <small>${ACTION_ICONS.merge} ASSEMBLE</small><h2>Auto-assemble</h2>
      <p class="eq-auto-note">Every merge your pieces make. Worn pieces take no part; locked ones are only kept. Uncheck any to leave it out.</p>
      <ul class="eq-auto-list">${rows}</ul>
      <div class="dialog-actions"><button id="eq-auto-go" class="eq-go">${ACTION_ICONS.merge} Reforge (<span id="eq-auto-count">${chosen.size}</span>)</button></div></div>`;
    const go = el("eq-auto-go") as HTMLButtonElement;
    modal.querySelectorAll<HTMLInputElement>("[data-eq-auto]").forEach((box) => (box.onchange = () => {
      const k = Number(box.dataset.eqAuto);
      if (box.checked) chosen.add(k);
      else chosen.delete(k);
      el("eq-auto-count").textContent = String(chosen.size);
      go.disabled = !chosen.size;
    }));
    // A press on the backdrop (outside the dialog's box) cancels.
    modal.onclick = (ev) => {
      const r = modal.getBoundingClientRect();
      if (ev.target === modal && (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)) modal.close();
    };
    modal.addEventListener("close", () => { modal.onclick = null; }, { once: true });
    el("eq-auto-close").onclick = () => modal.close();
    go.onclick = () => {
      modal.onclick = null;
      const made = merges.filter((_, k) => chosen.has(k))
        .filter((m) => typeof this.game.equipment.merge(m.target, m.fodder) !== "string")
        .map((m) => findItem(this.e, m.target)).filter((i): i is EquipItem => !!i);
      this.target = null;
      this.copies = [];
      this.changed();
      if (made.length) this.showResult("Reforge Complete!", made);
      else modal.close();
    };
    modal.showModal();
  }

  // --- Buy Equipment: Gem pulls ---

  private pullsHtml() {
    const c = this.pullCategory, all = c === "all", gems = this.game.save.gems;
    const off = `<span class="pull-off">−${PULL_ALL_DISCOUNT}%</span>`;
    const cats = `<button class="pull-cat pull-all" data-eq-pullcat="all" aria-pressed="${all}">${off}<span class="pull-all-icons">${availableCategories(this.e).map((id) => categoryIcon(id)).join("")}</span><span>All types</span><small>${this.e.pity.all}/${PITY}</small></button>`
      + availableCategories(this.e).map((id) => `<button class="pull-cat" data-eq-pullcat="${id}" aria-pressed="${c === id}">${categoryIcon(id)}<span>${CATEGORIES[id].name}</span><small>${this.e.pity[id]}/${PITY}</small></button>`).join("");
    // The same buttons for every category; only the price follows it.
    const button = (n: PullCount) => {
      const paid = this.game.equipment.pullPrice(n, c);
      const price = paid.tickets ? paid.gems : pullGems(n, all), short = !this.game.free && gems < price;
      const gemPart = price ? `<span class="price">${price}</span>${gemIcon()}` : "";
      const ticketPart = paid.tickets ? `<b>${paid.tickets}</b>${equipTicketIcon()}${price ? `<span class="pull-plus">+</span>` : ""}` : "";
      const label = `Buy ${n} for ${[paid.tickets ? `${paid.tickets} Equipment Ticket${paid.tickets === 1 ? "" : "s"}` : "", price ? `${price} Gems` : ""].filter(Boolean).join(" and ") || "free"}`;
      return `<button class="gem-buy${short ? " short" : ""}" data-eq-pull="${n}" aria-label="${label}" data-tip="${label}"><span>Buy ×${n}</span><span class="pull-cost">${ticketPart}${gemPart}</span></button>`;
    };
    return `<div class="pull-cats">${cats}</div>
      <div class="pull-buttons">${button(1)}${button(10)}<button class="pull-rates" id="eq-rates" aria-label="Draw rates">Rates</button></div>${this.onePieceHtml()}`;
  }

  /** One Piece Tickets held (Champion Status's): each redeems a free
   * five-Star Unique of any open category. */
  private onePieceHtml() {
    const held = this.game.save.champion.tickets;
    if (!held) return "";
    return `<div class="one-piece-box">${onePieceIcon()}<span><b>${held}</b> One Piece Ticket${held === 1 ? "" : "s"}: a free five-Star Unique each</span><button id="eq-one-piece" class="eq-go">Redeem</button></div>`;
  }

  /** The One Piece Ticket's choice: every Unique of the open categories,
   * one pressed to take its five-Star copy. */
  private showOnePiece() {
    const { modal } = this.ctx, save = this.game.save;
    const list = onePieceChoices(save).map((d) => `<li><button data-one-piece="${d.id}">${itemIcon(d.id)}<span><strong>${d.name}</strong><small>${CATEGORIES[d.category].name} · ${d.identity}</small></span></button></li>`).join("");
    modal.innerHTML = `<div class="one-piece-dialog"><button id="eq-close" class="dialog-x" aria-label="Close" data-tip="Close">${controlIcon("close")}</button>
      <small>ONE PIECE TICKET</small><h2>${onePieceIcon()} Choose a five-Star Unique</h2><p class="hint">${save.champion.tickets} held. The piece comes at Ancestral with five Stars, and leaves future Gem pulls.</p>
      <ul class="one-piece-list">${list}</ul></div>`;
    if (!modal.open) modal.showModal();
    el("eq-close").onclick = () => modal.close();
    modal.querySelectorAll<HTMLElement>("[data-one-piece]").forEach((b) => (b.onclick = () => {
      const result = redeemTicket(save, b.dataset.onePiece!);
      if (result === "room") {
        modal.innerHTML = `<h2>No room</h2><p>The inventory holds ${EQUIPMENT_CAPACITY} pieces. Dismantle one to make room.</p><div class="dialog-actions"><button id="eq-close">Close</button></div>`;
        el("eq-close").onclick = () => modal.close();
        return;
      }
      if (typeof result === "string") return modal.close();
      this.changed();
      this.showResult("Five-Star Unique!", [result]);
    }));
  }

  /** Relics' Epic chance more, which moves from Common. */
  private get epicMore() {
    return relicAmount(this.game.save, "rarePull");
  }

  /** The draw rates of the chosen pulls: each rarity's chance and each named
   * piece's share of it, and, once a five-Star piece is owned, a box for
   * each Unique to leave it out of future pulls (its share going evenly to
   * the rest). */
  private showRates() {
    const { modal } = this.ctx, c = this.pullCategory, toggles = drawTogglesOpen(this.e);
    const percent = (n: number) => `${Number(n.toFixed(n && n < 0.01 ? 4 : 3))}%`;
    const rows = pullRates(this.e, c, this.epicMore).map(({ rarity, chance, pieces }) => {
      const list = pieces.map(({ def, chance: share }) => {
        const d = itemDef(def)!, off = this.e.drawOff.includes(def);
        const box = toggles && d.class === "unique" ? `<input type="checkbox" data-eq-draw="${def}"${off ? "" : " checked"} aria-label="Include ${d.name} in Gem pulls">` : "";
        return `<li class="${off ? "pull-off-draw" : ""}">${box}<span>${d.name}</span><b>${percent(share)}</b></li>`;
      }).join("");
      return `<tr><th>${rarityTag(rarity)}</th><td>${percent(chance)}</td></tr><tr><td colspan="2"><ul class="pull-rate-pieces">${list}</ul></td></tr>`;
    }).join("");
    const note = toggles ? `<p class="hint">Uncheck a Unique to leave it out of future pulls; its share goes evenly to the others of its rarity.</p>` : "";
    modal.innerHTML = `<div class="eq-rates">${dialogHead(`Draw rates · ${c === "all" ? "All types" : CATEGORIES[c].plural}`)}
      <table class="pull-rate-table"><tbody>${rows}</tbody></table>${note}
      <p class="hint">Pity: the ${PITY}th pull in a row without an Epic or better is sure to bring an Epic Unique.</p></div>`;
    if (!modal.open) modal.showModal();
    el("eq-close").onclick = () => modal.close();
    modal.querySelectorAll<HTMLInputElement>("[data-eq-draw]").forEach((box) => (box.onchange = () => {
      this.game.equipment.setDrawn(box.dataset.eqDraw!, box.checked);
      this.ctx.save();
      this.rerender();
      this.showRates();
    }));
  }

  /** `count` Gem pulls in the chosen category, then every result at once. */
  private pull(count: PullCount) {
    const result = this.game.equipment.pull(this.pullCategory, count);
    if (result === "gems") return askForGems(this.ctx, this.game.equipment.pullPrice(count, this.pullCategory).gems);
    const { modal } = this.ctx;
    if (result === "excluded") {
      const c = this.pullCategory, what = c === "all" ? "every type" : CATEGORIES[c].plural;
      modal.innerHTML = `<h2>Every Unique left out</h2><p>You've maxed every Unique of ${what} and left them all out of Gem pulls, so these pulls would bring nothing new.</p><p>Turn some back on in Rates if you want to buy more of ${what}.</p><div class="dialog-actions"><button id="eq-close">Close</button><button id="eq-to-rates" class="eq-go">Rates</button></div>`;
      modal.showModal();
      el("eq-close").onclick = () => modal.close();
      el("eq-to-rates").onclick = () => this.showRates();
      return;
    }
    if (result === "locked") {
      modal.innerHTML = `<h2>Equipment is locked</h2><p>Claim Tower ${tierNumeral(unlockAt("equipment").tower)}'s floor ${unlockAt("equipment").floor} Goal to buy equipment.</p><div class="dialog-actions"><button id="eq-close">Close</button></div>`;
      modal.showModal();
      el("eq-close").onclick = () => modal.close();
      return;
    }
    if (result === "room") {
      modal.innerHTML = `<h2>No room</h2><p>The inventory holds ${EQUIPMENT_CAPACITY} pieces. Dismantle some to make room for ${count}.</p><div class="dialog-actions"><button id="eq-close">Close</button></div>`;
      modal.showModal();
      el("eq-close").onclick = () => modal.close();
      return;
    }
    this.ctx.save();
    this.ctx.update();
    this.rerender();
    const best = result.reduce<EquipRarity | null>((b, r) => (!b || rarityRank(r.item.rarity) > rarityRank(b) ? r.item.rarity : b), null);
    const top = best && rarityRank(best) >= rarityRank("epic") ? result.filter((r) => r.item.rarity === best).length : 0;
    const c = this.pullCategory;
    const salvaged = new Map(result.filter((r) => r.salvaged).map((r) => [r.item.id, r.salvaged!]));
    const sure = result.filter((r) => r.sure).map((r) => r.item.id);
    const notes = [...(sure.length ? ["One of your first ticket pulls: a sure Epic Unique. Wear it from List!"] : []),
      `Pity now ${this.e.pity[c]}/${PITY}.`, ...(salvaged.size ? [`Auto-salvage dismantled ${salvaged.size} Common piece${salvaged.size === 1 ? "" : "s"}.`] : [])];
    this.showResult(top ? `${top} ${RARITY_TIERS[best!].name}!` : "Pull Complete!", result.map((r) => r.item), result.filter((r) => r.pity).map((r) => r.item.id),
      notes.join(" "), salvaged, sure);
  }

  /** The full screen shown after an assemble or a pull: what came of it,
   * each piece with its name and rarity (and, for one Auto-salvage
   * dismantled, the ore it returned), and OK. */
  private showResult(title: string, items: EquipItem[], pity: string[] = [], note = "", salvaged = new Map<string, { id: EquipMaterialId; quantity: number }>(), sure: string[] = []) {
    const { modal } = this.ctx;
    const salvage = (id: string) => {
      const s = salvaged.get(id);
      return s ? `<span class="eq-result-salvaged">${materialIcon(s.id)} Salvaged +${s.quantity} ${EQUIP_MATERIALS[s.id].name}</span>` : "";
    };
    const cards = items.map((item) => `<div class="eq-result-item${salvaged.has(item.id) ? " salvaged" : ""}">${this.tile(item, "eq-shown")}<strong>${nameOf(item)}</strong>${rarityTag(item.rarity)}${pity.includes(item.id) ? `<small>Pity</small>` : ""}${sure.includes(item.id) ? `<small>Sure</small>` : ""}${salvage(item.id)}</div>`).join("");
    modal.classList.add("eq-result");
    modal.innerHTML = `<h2 class="eq-result-title">${title}</h2><div class="eq-result-items">${cards}</div>${note ? `<p class="hint">${note}</p>` : ""}<div class="dialog-actions"><button id="eq-ok" class="eq-go">OK</button></div>`;
    modal.addEventListener("close", () => modal.classList.remove("eq-result"), { once: true });
    if (!modal.open) modal.showModal();
    el("eq-ok").onclick = () => modal.close();
  }

  // --- Presses ---

  /** Click handlers by data attribute; each gets that attribute's value. */
  bind() {
    const handlers: Record<string, (v: string, b: HTMLElement) => void> = {
      eqView: (v) => { this.view = v as View; this.selecting = false; this.selected.clear(); this.rerender(); },
      eqMode: (v) => { this.mode = v as Mode; this.rerender(); },
      eqCopy: (v) => { this.game.equipment.copyLoadout(v as Mode, this.mode); this.changed(); },
      eqSlot: (v) => { this.category = this.category === v ? "all" : v as CategoryId; this.rerender(); },
      eqSelect: (v) => {
        if (v === "toggle") this.selecting = !this.selecting;
        this.selected.clear();
        this.rerender();
      },
      eqItem: (v) => {
        if (!this.selecting) return this.showItem(v);
        const item = findItem(this.e, v);
        if (!item || isProtected(this.e, item)) return;
        if (this.selected.has(v)) this.selected.delete(v);
        else this.selected.add(v);
        this.rerender();
      },
      eqCompare: () => { const [a, b] = [...this.selected]; this.showCompare(a, b); },
      eqDismantle: () => this.confirmDismantle([...this.selected]),
      eqAutoSalvage: () => {
        this.game.equipment.setAutoSalvage(!this.e.autoSalvage);
        this.ctx.save();
        this.rerender();
      },
      eqSalvageAll: (v) => this.confirmDismantle(this.e.items.filter((i) => i.rarity === v && !isProtected(this.e, i)).map((i) => i.id)),
      eqTarget: (v) => { this.assemble(v); this.rerender(); },
      eqUntarget: () => { this.target = null; this.copies = []; this.rerender(); },
      eqPick: (v) => {
        const target = this.target ? findItem(this.e, this.target) : undefined;
        const plan = target && mergePlan(target);
        if (plan && this.copies.length < plan.need) this.copies.push(v);
        this.rerender();
      },
      eqUnpick: (v) => { this.copies = this.copies.filter((id) => id !== v); this.rerender(); },
      eqPullcat: (v) => { this.pullCategory = v as CategoryId | "all"; this.rerender(); },
      eqPull: (v) => this.pull(Number(v) as PullCount),
    };
    for (const [key, handle] of Object.entries(handlers)) {
      const attr = key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
      document.querySelectorAll<HTMLElement>(`#gear [data-${attr}]`).forEach((b) => (b.onclick = () => handle(b.dataset[key]!, b)));
    }
    const on = (id: string, fn: () => void) => { const b = document.querySelector<HTMLButtonElement>(`#gear #${id}`); if (b) b.onclick = fn; };
    on("eq-one-piece", () => this.showOnePiece());
    on("eq-asm-go", () => this.doAssemble());
    on("eq-auto-asm", () => this.showAutoAssemble());
    on("eq-rates", () => this.showRates());
    const salvage = document.querySelector<HTMLDetailsElement>("#gear .eq-salvage");
    if (salvage) salvage.ontoggle = () => { this.salvageOpen = salvage.open; };
    const choose = (id: string, set: (v: string) => void) => {
      const box = document.querySelector<HTMLSelectElement>(`#gear #${id}`);
      if (box) box.onchange = () => { set(box.value); this.rerender(); };
    };
    choose("eq-cat", (v) => (this.category = v as CategoryId | "all"));
    choose("eq-rar", (v) => (this.rarity = v as EquipRarity | "all"));
    choose("eq-sort", (v) => (this.sort = v as SortKey));
  }

  /** How Equipment works, in short sections, opened by the welcome's More
   * Details. It leaves out what the welcome already says (tickets, rates,
   * pity). */
  showDetails() {
    const { modal } = this.ctx;
    const part = (title: string, lines: string[]) => `<section><h3>${title}</h3>${lines.map((l) => `<p>${l}</p>`).join("")}</section>`;
    modal.innerHTML = `${dialogHead("More details", "eq-details-close")}<div class="eq-details">
      ${part("Wearing pieces", [
        "Your hero wears one piece in each slot. The first slots are Helmet, Shield, Chestplate, Sword and Boots, and more open later.",
        "The Tower and the Delve each have their own loadout.",
        "Tap a piece to wear it, level it up or lock it.",
      ])}
      ${part("What pieces do", [
        "Swords raise ATK, Shields raise DEF and Helmets raise Arcanum Damage. Boots raise the Gold you find, and Chestplates raise max HP.",
        "A Chestplate also makes your other worn pieces stronger.",
        "Pieces gain extra bonuses, called substats, as they level up.",
      ])}
      ${part("Finding pieces", [
        "Standard pieces come from Equipment Chests in a climb and from Buy Equipment.",
        "Uniques come only from Buy Equipment.",
      ])}
      ${part("Leveling up", [
        "Leveling up a piece costs Gold and bars, smelted from ore at the Forge. Each slot's bars, and how many you have, are shown under it on the loadout.",
        "Chestplates use all four ores.",
        "Rarer pieces can reach higher levels.",
      ])}
      ${part("Reforging", [
        "In Reforge, combine copies of a piece to raise it to the next rarity. Common pieces can't be reforged.",
        "Reforging into Legendary or higher, and adding a Star, also costs Mana, made at the Forge.",
        "The piece you keep keeps its level and upgrades. The copies are used up.",
        "Once a piece is Ancestral, more copies add Stars, and each Star makes it stronger.",
      ])}
      ${part("Salvaging", [
        "Dismantle pieces you don't need to get ore back. Smelt it into bars at the Forge. Upgrades put into them aren't returned.",
        "Locked and worn pieces are never dismantled.",
        "With Auto-salvage on, Common pieces are dismantled as soon as you get them.",
      ])}
      ${part("Buying", [
        `Choose a category to buy from, or buy from all types for ${PULL_ALL_DISCOUNT}% less.`,
        "Rates shows the chance of each piece.",
      ])}
      </div>`;
    if (!modal.open) modal.showModal();
    el("eq-details-close").onclick = () => modal.close();
  }

  /** The welcome on first opening Equipment, and again from the i beside
   * the loadout's heading (`again`): what tickets and Gems buy, the rarity
   * chances, pity, and a push to spend the tickets and wear what they
   * bring. Its More Details opens `showDetails`, and Buy Equipment the
   * pulls. */
  showWelcome(again = false) {
    const { modal } = this.ctx, held = this.e.tickets;
    const rows = pullRates(this.e, "all", this.epicMore).map(({ rarity, chance }) =>
      `<tr><th>${rarityTag(rarity)}</th><td>${chance}%</td><td>${rarityRank(rarity) >= rarityRank("epic") ? "a Unique" : "a Standard piece"}</td></tr>`).join("");
    const tickets = held
      ? `<p>${again ? "You have" : "The Blacksmith gives you"} ${equipTicketIcon()} <b>${held}</b> Equipment Ticket${held === 1 ? "" : "s"}. Each pays for one pull in place of its Gems; pulls use your tickets first, then Gems for the rest.${this.e.welcome.epic ? ` One of your first ${this.e.welcome.left} ticket pulls is sure to bring an Epic Unique.` : ""}</p>`
      : `<p>Each pull costs ${gemIcon()} Gems; an Equipment Ticket pays for one in place of its Gems.</p>`;
    modal.innerHTML = `${dialogHead("Equip your hero", "eq-welcome-close")}${tickets}
      <p>Each pull in Buy Equipment brings a piece at a rolled rarity:</p>
      <table class="eq-welcome-rates"><tbody>${rows}</tbody></table>
      <p><b>Pity.</b> The ${PITY}th pull in a row without an Epic or better is sure to bring an Epic Unique. Each category, and pulls of all types, counts its own.</p>
      <p class="hint">Spend your tickets, then tap the pieces they bring in Equip to wear them. Each one raises your stats, and Uniques add powers of their own.</p>
      <div class="dialog-actions eq-welcome-actions"><button id="eq-welcome-more">More Details</button><button id="eq-welcome-bonuses">Bonuses</button><button id="eq-welcome-go" class="eq-go">Buy Equipment</button></div>`;
    if (!modal.open) modal.showModal();
    el("eq-welcome-more").onclick = () => this.showDetails();
    el("eq-welcome-close").onclick = () => modal.close();
    el("eq-welcome-bonuses").onclick = () => this.showBonuses();
    el("eq-welcome-go").onclick = () => {
      modal.close();
      this.view = "pulls";
      this.rerender();
    };
  }

  /** What the worn pieces add up to, in a table: each bonus by loadout
   * (the Delve's once it is open), then the Uniques' powers. */
  showBonuses() {
    const { modal } = this.ctx, modes: Mode[] = this.game.tournament.unlocked ? ["tower", "delve"] : ["tower"];
    const totals = modes.map((m) => equipmentEffects(this.e, m));
    const kinds = (Object.keys(totals[0]!) as EffectKind[]).filter((k) => totals.some((t) => t[k]));
    const stats = kinds.filter((k) => !isPowerKind(k)), powers = kinds.filter(isPowerKind);
    const head = modes.length > 1 ? `<thead><tr><th>Bonus</th>${modes.map((m) => `<th>${MODE_NAMES[m]}</th>`).join("")}</tr></thead>` : "";
    const rows = stats.map((k) => {
      const words = effectParts(k, totals.find((t) => t[k])![k]).words;
      return `<tr><th>${words[0]!.toUpperCase()}${words.slice(1)}</th>${totals.map((t) => `<td>${t[k] ? effectParts(k, t[k]).number : "—"}</td>`).join("")}</tr>`;
    }).join("");
    const powerLines = powers.map((k) => {
      const where = modes.length > 1 && !totals.every((t) => t[k]) ? ` (${MODE_NAMES[modes[totals.findIndex((t) => t[k])]!]} only)` : "";
      return `<li><strong>${itemDef(k)!.name}</strong>${where}: ${POWER_TEXT[k](Math.max(...totals.map((t) => t[k])))}</li>`;
    }).join("");
    const body = rows || powerLines
      ? `${rows ? `<table class="eq-bonus-table">${head}<tbody>${rows}</tbody></table>` : ""}${powerLines ? `<h3>Powers</h3><ul class="eq-bonus-powers">${powerLines}</ul>` : ""}`
      : `<p class="hint">Wear pieces in Equip to gain bonuses.</p>`;
    modal.innerHTML = `${dialogHead("Bonuses")}${body}`;
    if (!modal.open) modal.showModal();
    el("eq-close").onclick = () => modal.close();
  }

  private rerender() {
    this.ctx.renderPage();
  }
  /** After a change to what a hero wears or how strong it is. */
  private changed() {
    this.ctx.save();
    this.ctx.renderPage();
    this.ctx.update();
  }

  /** A piece's details: everything it does at each rarity, how it compares
   * with what is worn, and what can be done with it. */
  private showItem(id: string) {
    const item = findItem(this.e, id);
    if (!item) return;
    const { modal } = this.ctx, def = itemDef(item.def)!;
    modal.innerHTML = `<div class="equip-detail"><button id="eq-close" class="dialog-x" aria-label="Close" data-tip="Close">${controlIcon("close")}</button>
      <small>${CATEGORIES[def.category].name.toUpperCase()} · ${def.class === "unique" ? "UNIQUE" : "STANDARD"}</small>
      <h2 class="equip-title"><span class="equip-icon-frame rar-${item.rarity}">${itemIcon(def.id)}</span>${def.name}</h2>
      <p class="item-meta">${rarityTag(item.rarity, item.stars)} Level ${item.level}/${maxLevel(item)}</p>${this.progressHtml(item)}<p class="item-identity">${def.identity}.</p>${def.class === "unique" && isPower(def.id) ? `<h3 class="equip-heading">Power</h3><p class="item-power">${POWER_TEXT[def.id](powerTier(item.rarity))}.</p>` : ""}
      <h3 class="equip-heading">Main effect</h3><ul class="effect-list">${this.mainHtml(item)}</ul>
      <h3 class="equip-heading">Substats</h3>${this.slotsHtml(item)}${this.compareWorn(item)}${this.levelHtml(item)}${this.notesHtml(item)}
      ${this.itemActionsHtml(item)}</div>`;
    modal.showModal();
    this.bindItem(item);
  }

  /** What leveling the piece raises, now and at the next level. */
  private mainHtml(item: EquipItem) {
    const now = mainLines(item), next = item.level < maxLevel(item) ? mainLines({ ...item, level: item.level + 1 }) : [];
    if (!now.length) return `<li class="locked-line">None yet.</li>`;
    return now.map((text, k) => `<li>${text}${next[k] ? ` <small class="unlock-at">(next level ${next[k]})</small>` : ""}</li>`).join("");
  }

  /** What the next level costs and the buttons that buy it, or, at the
   * rarity's highest level, what merging up would bring. */
  private levelHtml(item: EquipItem) {
    const cost = levelCost(item), mat = categoryOf(item);
    if (cost) {
      const off = this.affords(cost, mat) ? "" : " disabled";
      return `<p class="level-cost">Next level: ${this.costText(cost, mat)}</p>
        <div class="dialog-actions"><button id="eq-level"${off}>${ACTION_ICONS.upgrade} Level up</button><button id="eq-level10"${off}>+10</button><button id="eq-levelmax"${off}>Max</button></div>`;
    }
    return `<p class="hint">At ${rarityName(item)}'s highest level.${this.nextStepText(item)}</p>`;
  }

  /** What merging next does for `item`'s cap, in words (" Merge to Epic to
   * raise its cap to 80."), or nothing at the top. */
  private nextStepText(item: EquipItem) {
    const plan = mergePlan(item);
    if (!plan) return "";
    if (plan.kind === "star") return ` A ${RARITY_TIERS[STARS.fodder].name} copy adds Star ${plan.stars}, raising its cap to ${levelCap("ancestral", plan.stars)}.`;
    return ` Merge to ${RARITY_TIERS[plan.next].name} to raise its cap to ${levelCap(plan.next)}.`;
  }

  /** What has been spent on the piece, and why it can't be used up, if it can't. */
  private notesHtml(item: EquipItem) {
    const invested = item.spent ? `<p class="hint">Invested: ${currencyAmount(item.spent.gold)} Gold and ${item.spent.bars} bars.</p>` : "";
    const protectedNote = isProtected(this.e, item) ? `<p class="hint">${item.locked ? "Locked" : "Worn"}: it can't be dismantled or used up in a merge until you ${item.locked ? "unlock it" : "take it off"}.</p>` : "";
    return invested + protectedNote;
  }

  /** Equip or take off in each loadout, Lock, Reforge and Dismantle. */
  private itemActionsHtml(item: EquipItem) {
    const worn = wornIn(this.e, item.id);
    const equipButtons = (this.game.tournament.unlocked ? (["tower", "delve"] as const) : (["tower"] as const)).map((m) => worn.includes(m)
      ? `<button data-eq-off="${m}">Take off (${MODE_NAMES[m]})</button>`
      : `<button data-eq-on="${m}">Equip (${MODE_NAMES[m]})</button>`).join("");
    const plan = mergePlan(item), chosen = plan ? defaultFodder(this.e, item) : [];
    const mergeButton = plan ? `<button id="eq-merge"${fodderFits(item, plan, chosen) ? "" : " disabled"} data-tip="Needs ${plan.need} more unlocked, unworn pieces">${ACTION_ICONS.merge} ${plan.kind === "star" ? "Add a Star" : "Reforge"} (${chosen.length}/${plan.need})</button>` : "";
    const dismantle = isProtected(this.e, item) ? "" : `<button id="eq-dismantle" class="danger">${ACTION_ICONS.dismantle} Dismantle</button>`;
    return `<div class="equip-actions"><div class="equip-actions-row">${equipButtons}</div><div class="equip-actions-row"><button id="eq-lock">${ACTION_ICONS.lock} ${item.locked ? "Unlock" : "Lock"}</button>${mergeButton}${dismantle}</div></div>`;
  }

  private bindItem(item: EquipItem) {
    const { modal } = this.ctx;
    const again = () => this.showItem(item.id);
    const level = (n: number) => () => { this.game.equipment.levelUp(item.id, n); this.changed(); again(); };
    onPress("#eq-close", () => modal.close());
    onPress("#eq-level", level(1));
    onPress("#eq-level10", level(10));
    onPress("#eq-levelmax", level(maxLevel(item)));
    onPress("#eq-lock", () => { this.game.equipment.setLocked(item.id, !item.locked); this.ctx.save(); this.rerender(); again(); });
    onPress("#eq-merge", () => { modal.close(); this.assemble(item.id); this.rerender(); });
    onPress("#eq-dismantle", () => this.confirmDismantle([item.id]));
    modal.querySelectorAll<HTMLElement>("[data-eq-slotopen]").forEach((b) => (b.onclick = () => this.showSlot(item.id, Number(b.dataset.eqSlotopen))));
    modal.querySelectorAll<HTMLElement>("[data-eq-on]").forEach((b) => (b.onclick = () => { this.game.equipment.equip(b.dataset.eqOn as Mode, item.id); this.changed(); again(); }));
    modal.querySelectorAll<HTMLElement>("[data-eq-off]").forEach((b) => (b.onclick = () => { this.game.equipment.unequip(b.dataset.eqOff as Mode, categoryOf(item)); this.changed(); again(); }));
  }

  /** A price in Gold and bars of each of `category`'s elements, as icons and amounts. */
  private costText(c: { gold: number; bars: number }, category: CategoryId) {
    return `${uiSprite("gold", "ui-sprite gold-icon")} ${priceAmount(c.gold)} + ${materialsOf(category).map(m =>
      `<span data-tip="${BAR_NAMES[m]}">${barIcon(m)} ${c.bars}</span>`).join(" + ")}`;
  }
  /** Whether the Gold and the bars held pay `c` (always, with free purchases on). */
  private affords(c: { gold: number; bars: number }, category: CategoryId) {
    return this.game.free || (this.game.save.gold >= c.gold && hasMaterials(this.e.bars, category, c.bars));
  }

  /** Where `item` stands on its way up: what merging next raises its cap to. */
  private progressHtml(item: EquipItem) {
    if (item.rarity === "common") return `<p class="hint">${RARITY_TIERS.common.name} pieces can't be merged. Wear them as they are, or salvage them.</p>`;
    const step = this.nextStepText(item);
    if (step) return `<p class="hint">${step.trim()}</p>`;
    return `<p class="hint">${item.rarity === "ancestral" ? "Every Star is added, so its cap can't go any higher." : `${isUnique(item) ? "Top rarity" : `Standard pieces go no higher than ${RARITY_TIERS[item.rarity].name}`}.`}</p>`;
  }

  /** An effect at a rarity on `item`: its name, rarity and what it does there. */
  private choiceHtml(item: EquipItem, choice: EffectChoice) {
    const def = slotEffectDef(choice.effect)!;
    return `<strong>${slotEffectName(def, choice.rarity)}</strong> ${rarityTag(choice.rarity)} <span class="slot-text">${effectText(def.kind, slotValue(def, choice.rarity), def.mode)}</span>`;
  }

  /** The item's effect slots: each open one's effect (or its free first
   * roll), its Refinement, and each locked one's requirement. */
  private slotsHtml(item: EquipItem) {
    return `<ul class="slot-list">${slotPlan(item).map(({ index, level, open, needs: req, slot }) => {
      const head = `<small>SUBSTAT ${index + 1}</small>`;
      if (!open || !slot) {
        const needs = req ? ` · needs ${rarityTag(req.rarity, req.stars)}` : "";
        return `<li class="slot-row slot-locked">${head}<span>Unlocks at Level ${level}${needs}</span></li>`;
      }
      if (!slot.effect || !slot.rarity) {
        return `<li class="slot-row">${head}<span>${slot.offer ? "Candidates waiting" : "Open: its first roll is free"}</span><button data-eq-slotopen="${index}">${slot.offer ? "Choose" : "Roll (free)"}</button></li>`;
      }
      const refined = slot.refinement ? ` · Refinement ${slot.refinement}` : "";
      return `<li class="slot-row rar-${slot.rarity}">${head}<span>${this.choiceHtml(item, { effect: slot.effect, rarity: slot.rarity })}</span><small class="slot-meta">${slot.offer ? "Candidates waiting" : ""}${refined}${choicesLeft(slot) ? ` · ${choicesLeft(slot)} Choice${choicesLeft(slot) === 1 ? "" : "s"}` : ""}</small><button data-eq-slotopen="${index}">${slot.offer ? "Choose" : "Refine"}</button></li>`;
    }).join("")}</ul>`;
  }

  /** What a Refinement milestone brings, in words. */
  private milestoneText(item: EquipItem, reward: "choice" | "guarantee") {
    const cap = RARITY_TIERS[effectCap(item)].name;
    return reward === "choice" ? `a Choice: any substat, ${cap}` : `a guaranteed ${cap} candidate`;
  }

  /** One slot's screen: the effect held (CURRENT), any candidates on offer,
   * its Refinement and next milestone, and Refine, Improve and Choice. */
  private showSlot(id: string, index: number, note = "") {
    const item = findItem(this.e, id), slot = item?.slots[index];
    if (!item || !slot || index >= openSlotCount(item)) return;
    const { modal } = this.ctx;
    const current = slot.effect && slot.rarity ? `<div class="slot-current"><small>CURRENT</small><p>${this.choiceHtml(item, { effect: slot.effect, rarity: slot.rarity })}</p></div>` : "";
    const first = !slot.effect && !slot.offer ? `<p class="hint">This slot's first roll is free. Pick one of ${EFFECT_CANDIDATES} candidates from the ${CATEGORIES[categoryOf(item)].name.toLowerCase()}'s substats.</p><div class="dialog-actions"><button id="eq-first">Roll (free)</button></div>` : "";
    modal.innerHTML = `<small>${nameOf(item).toUpperCase()} · SUBSTAT ${index + 1}</small><h2>${slot.effect ? "Refine" : "New substat slot"}</h2>
      ${note ? `<p class="warning">${note}</p>` : ""}${current}${this.offerHtml(item, slot)}${first}${this.refinementHtml(item, slot)}${this.slotActionsHtml(item, slot)}
      <div class="dialog-actions"><button id="eq-back">Back</button></div>`;
    if (!modal.open) modal.showModal();
    const after = (result: unknown) => {
      this.changed();
      this.showSlot(id, index, typeof result === "string" && REFUSALS[result as SlotRefusal] ? REFUSALS[result as SlotRefusal] : "");
    };
    onPress("#eq-back", () => this.showItem(id));
    onPress("#eq-first", () => after(this.game.equipment.firstRoll(id, index)));
    onPress("#eq-refine", () => after(this.game.equipment.refine(id, index)));
    onPress("#eq-keep", () => after(this.game.equipment.keepCurrent(id, index)));
    onPress("#eq-improve", () => after(this.game.equipment.improve(id, index)));
    onPress("#eq-choice", () => this.showChoice(id, index));
    modal.querySelectorAll<HTMLElement>("[data-eq-take]").forEach((b) => (b.onclick = () => after(this.game.equipment.takeCandidate(id, index, Number(b.dataset.eqTake)))));
  }

  /** The candidates a slot's roll offers, to take one of (or keep the current effect). */
  private offerHtml(item: EquipItem, slot: EffectSlot) {
    if (!slot.offer) return "";
    return `<div class="slot-offer"><small>${slot.effect ? "NEW CANDIDATES" : "CHOOSE ONE"}</small>${slot.offer.map((c, i) =>
      `<button class="slot-candidate rar-${c.rarity}" data-eq-take="${i}">${this.choiceHtml(item, c)}</button>`).join("")}
      ${slot.effect ? `<button id="eq-keep">Keep Current</button>` : ""}</div>`;
  }

  /** A slot's Refinement, the bar to its next guarantee and what its next milestone brings. */
  private refinementHtml(item: EquipItem, slot: EffectSlot) {
    if (!slot.effect) return "";
    const milestone = nextMilestone(slot), refinement = slot.refinement ?? 0;
    return `<div class="refine-progress"><small>REFINEMENT</small><p>Refinement: ${refinement} / ${milestone.at}</p>
      <div class="refine-bar"><span style="width:${Math.round(((refinement % REFINE_GUARANTEE_EVERY) / REFINE_GUARANTEE_EVERY) * 100)}%"></span></div>
      <p class="hint">Next milestone: ${this.milestoneText(item, milestone.reward)}. Every Refine counts, whatever you keep. Every ${REFINE_GUARANTEE_EVERY}th guarantees ${article(RARITY_TIERS[effectCap(item)].name)} candidate, and every ${REFINE_CHOICE_EVERY}th earns a Choice.</p></div>`;
  }

  /** Refine, Improve (while the effect is below the piece's cap) and Use a
   * Choice, with their prices, for a slot holding an effect and no offer. */
  private slotActionsHtml(item: EquipItem, slot: EffectSlot) {
    if (!slot.effect || slot.offer) return "";
    const mat = categoryOf(item), rc = refineCost(item), ic = improveCost(item);
    const canImprove = slot.rarity && rarityRank(slot.rarity) < rarityRank(effectCap(item));
    return `<p class="level-cost">Refine: ${this.costText(rc, mat)}</p>
      <div class="dialog-actions"><button id="eq-refine"${this.affords(rc, mat) ? "" : " disabled"}>Refine</button>
      ${canImprove ? `<button id="eq-improve"${this.affords(ic, mat) ? "" : " disabled"} data-tip="${this.costText(ic, mat).replace(/<[^>]+>/g, "")}">Improve to ${RARITY_TIERS[EQUIP_RARITIES[rarityRank(slot.rarity!) + 1]].name}</button>` : ""}
      ${choicesLeft(slot) ? `<button id="eq-choice">Use a Choice (${choicesLeft(slot)})</button>` : ""}</div>
      ${canImprove ? `<p class="hint">Improve: the same substat one rarity higher, for ${this.costText(ic, mat)}.</p>` : ""}`;
  }

  /** Spending a Choice: every effect the slot may hold, by family, at the
   * item's highest effect rarity. */
  private showChoice(id: string, index: number) {
    const item = findItem(this.e, id);
    if (!item) return;
    const { modal } = this.ctx, cap = effectCap(item), pool = slotPool(item, index);
    const families = [...new Set(pool.map((d) => d.family))];
    modal.innerHTML = `<small>${nameOf(item).toUpperCase()} · SUBSTAT ${index + 1}</small><h2>Use a Choice</h2>
      <p class="hint">Take any of these at ${rarityTag(cap)}. Any candidates on offer go.</p>
      ${families.map((f) => `<h3 class="equip-heading">${FAMILIES[f].name}</h3>${pool.filter((d) => d.family === f).map((d) =>
        `<button class="slot-candidate rar-${cap}" data-eq-exact="${d.id}">${this.choiceHtml(item, { effect: d.id, rarity: cap })}</button>`).join("")}`).join("")}
      <div class="dialog-actions"><button id="eq-back">Back</button></div>`;
    el("eq-back").onclick = () => this.showSlot(id, index);
    modal.querySelectorAll<HTMLElement>("[data-eq-exact]").forEach((b) => (b.onclick = () => {
      this.game.equipment.spendChoice(id, index, b.dataset.eqExact!);
      this.changed();
      this.showSlot(id, index);
    }));
  }

  /** What each loadout's worn piece of the same category does, beside this one. */
  private compareWorn(item: EquipItem) {
    const category = categoryOf(item);
    const others = (["tower", "delve"] as const).map((m) => this.e.equipped[m][category]).filter((id, i, all): id is string => !!id && id !== item.id && all.indexOf(id) === i);
    if (!others.length) return "";
    return others.map((id) => {
      const worn = findItem(this.e, id)!;
      return `<div class="compare-box"><small>COMPARED WITH THE WORN ${CATEGORIES[category].name.toUpperCase()}</small>${this.compareTable(item, worn)}</div>`;
    }).join("");
  }

  /** Two pieces' open effects side by side, each kind once. */
  private compareTable(a: EquipItem, b: EquipItem) {
    const sum = (i: EquipItem) => {
      const t = new Map<string, number>();
      const main = pieceMain(i);
      if (main) t.set(`${main.kind}|`, main.value);
      for (const { def, rarity } of slotEffects(i)) t.set(`${def.kind}|${def.mode ?? ""}`, (t.get(`${def.kind}|${def.mode ?? ""}`) ?? 0) + slotValue(def, rarity));
      return t;
    };
    const ta = sum(a), tb = sum(b), keys = [...new Set([...ta.keys(), ...tb.keys()])];
    const cell = (t: Map<string, number>, key: string) => {
      const [kind, mode] = key.split("|");
      return t.has(key) ? effectText(kind as never, t.get(key)!, (mode || undefined) as Mode | undefined) : "—";
    };
    const head = (i: EquipItem) => `${nameOf(i)}<br>${rarityTag(i.rarity, i.stars)} Lv ${i.level}`;
    return `<table class="compare-table"><thead><tr><th>${head(a)}</th><th>${head(b)}</th></tr></thead><tbody>${keys.map((k) => `<tr><td>${cell(ta, k)}</td><td>${cell(tb, k)}</td></tr>`).join("")}</tbody></table>`;
  }

  private showCompare(a: string, b: string) {
    const ia = findItem(this.e, a), ib = findItem(this.e, b);
    if (!ia || !ib) return;
    const { modal } = this.ctx;
    modal.innerHTML = `<small>COMPARE</small><h2>${nameOf(ia)} and ${nameOf(ib)}</h2>${this.compareTable(ia, ib)}<div class="dialog-actions"><button id="eq-close">Close</button></div>`;
    modal.showModal();
    el("eq-close").onclick = () => modal.close();
  }

  /** Asks before dismantling `ids` (none locked or worn): how many, their
   * rarities, the bars returned, and a warning for valuable ones. */
  private confirmDismantle(ids: string[]) {
    const items = ids.map((id) => findItem(this.e, id)).filter((i): i is EquipItem => !!i && !isProtected(this.e, i));
    if (!items.length) return;
    const totals = salvageTotals(this.e, items.map((i) => i.id));
    const byRarity = EQUIP_RARITIES.map((r) => [r, items.filter((i) => i.rarity === r).length] as const).filter(([, n]) => n);
    const valuable = items.filter((i) => rarityRank(i.rarity) >= rarityRank("rare") || isUnique(i) || i.level > 0);
    const warn = valuable.length ? `<p class="warning">⚠ Includes ${valuable.length} valuable piece${valuable.length === 1 ? "" : "s"} (Rare or above, Unique or leveled): ${valuable.slice(0, 4).map((i) => `${nameOf(i)} ${rarityName(i)} Lv ${i.level}`).join(", ")}${valuable.length > 4 ? " …" : ""}. Upgrades are not returned.</p>` : "";
    const { modal } = this.ctx;
    modal.innerHTML = `<small>${ACTION_ICONS.dismantle} SALVAGE</small><h2>Dismantle ${items.length} piece${items.length === 1 ? "" : "s"}?</h2>
      <p>${byRarity.map(([r, n]) => `${n} ${rarityTag(r)}`).join(" ")}</p>
      <p class="salvage-total">Returns ${(Object.entries(totals) as [EquipMaterialId, number][]).map(([m, n]) => `${materialIcon(m)} +${n} ${EQUIP_MATERIALS[m].name}`).join(" · ")}</p>${warn}
      <p class="hint">This can't be undone.</p><div class="dialog-actions"><button id="eq-cancel">Keep them</button><button id="eq-do-dismantle" class="danger">Dismantle</button></div>`;
    modal.showModal();
    el("eq-cancel").onclick = () => modal.close();
    el("eq-do-dismantle").onclick = () => {
      const result = this.game.equipment.dismantle(items.map((i) => i.id));
      modal.close();
      if (typeof result === "string") return;
      this.selected.clear();
      this.ctx.save();
      this.rerender();
      // A light reward: each element's ore gained rises, as ore, from its slot on the loadout.
      for (const [m, n] of Object.entries(result) as [EquipMaterialId, number][])
        riseFrom(document.querySelector<HTMLElement>(`#gear [data-eq-bar="${m}"]`), `${materialIcon(m)} +${n}`);
    };
  }

}
