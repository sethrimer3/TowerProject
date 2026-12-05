import { play } from "../sound.ts";
import { GOLD_SHOP, type GoldItemId } from "../economy/provisions.ts";
import { provisionOpen, provisionPrice, provisionsOpen, provisionText } from "../progression/loadout.ts";
import { whole } from "../whole.ts";
import { UPGRADES } from "../progression/upgrades.ts";
import { unlockAt } from "../goals.ts";
import { tierNumeral } from "../tiers.ts";
import type { AppContext } from "./app.ts";
import { helpButton } from "./dialogs.ts";
import { arcaniteIcon, bombIcon, el, itemSprite, uiSprite } from "./dom.ts";
import { priceAmount } from "./hud.ts";
import { EquipmentPanel } from "./equipment-panel.ts";
import { ArcanaPanel } from "./arcana-panel.ts";
import { ForgePanel } from "./forge-panel.ts";
import { categoryIcon, forgeIcon } from "./equipment-icons.ts";
import { arcanaOpen } from "../arcana/arcana.ts";
import { seesAll } from "../access.ts";

/** Each provision's picture. */
const PROVISION_SPRITES = { heal: "potion_flat", guard: "upgrade_defense", edge: "upgrade_attack", yellowKey: "key_yellow" } as const satisfies Record<Exclude<GoldItemId, "bomb">, string>;
type GearTab = "provisions" | "forge" | "equipment" | "arcana";
const TABS: readonly GearTab[] = ["provisions", "forge", "equipment", "arcana"];
const TAB_NAMES: Record<GearTab, string> = { provisions: "Provisions", forge: "Forge", equipment: "Equipment", arcana: "Arcana" };
/** Each tab's icon: the Elixir, the Forge's door, a Sword and Arcanite. */
const TAB_ICONS: Record<GearTab, () => string> = {
  provisions: () => itemSprite(PROVISION_SPRITES.heal),
  forge: () => forgeIcon("gear-tab-icon"),
  equipment: () => categoryIcon("weapon", "gear-tab-icon"),
  arcana: () => arcaniteIcon("gear-tab-icon"),
};

/** The Gear page: provisions (once one is open, by its skill), the Forge
 * and Equipment (opened by Tower II's floor 60 Goal) and Arcana (once a
 * trainer is hired or Arcanite has been held). Access to Everything shows
 * them all, every provision too, those not unlocked unable to be bought. */
export class GearPage {
  private tab: GearTab = "provisions";
  /** The provision just bought, whose icon glows and count bounces on the next render. */
  private bought: GoldItemId | null = null;
  private equipment: EquipmentPanel;
  private arcana: ArcanaPanel;
  private forge: ForgePanel;

  constructor(private ctx: AppContext) {
    this.equipment = new EquipmentPanel(ctx);
    this.forge = new ForgePanel(ctx);
    this.arcana = new ArcanaPanel(ctx, () => this.changed());
  }

  /** Which tabs can be opened now (all, with Access to Everything). */
  private open(tab: GearTab) {
    const save = this.ctx.game.save;
    return seesAll(save) || (tab === "equipment" || tab === "forge" ? save.equipment.unlocked : tab === "arcana" ? arcanaOpen(save) : provisionsOpen(save));
  }

  /** Opens on the Equipment screen (the forest's Blacksmith, or Equipment
   * newly open), on the loadout of the mode the board shows. */
  openEquipment() {
    this.tab = "equipment";
    this.equipment.opened();
    play("equipmentTab");
  }

  /** Opens on the Arcana screen (its lesson's hand leads here). */
  openArcana() {
    this.tab = "arcana";
  }

  render() {
    if (!this.open(this.tab)) this.tab = this.open("equipment") ? "equipment" : this.open("arcana") ? "arcana" : "provisions";
    const save = this.ctx.game.save;
    // The first look at Equipment opens with its welcome.
    if (this.tab === "equipment" && this.ctx.game.notices.shown("equipment")) queueMicrotask(() => { this.ctx.save(); this.equipment.showWelcome(); });
    if (this.tab === "arcana" && this.ctx.game.notices.shown("arcana")) queueMicrotask(this.ctx.update);
    const body = this.tab === "equipment" ? this.equipment.html() : this.tab === "forge" ? this.forge.html() : this.tab === "arcana" ? this.arcana.html() : this.provisionsHtml();
    // The Forge shows beside Equipment, locked with it.
    const tabs = TABS.filter((t) => t === "equipment" || t === "forge" || this.open(t));
    const unlock = unlockAt("equipment");
    const lockHint = (t: GearTab) => t === "equipment" || t === "forge" ? `Claim Tower ${tierNumeral(unlock.tower)}'s floor ${unlock.floor} Goal to open ${TAB_NAMES[t]}` : "Locked";
    el("gear").innerHTML = `<div class="tree-tabs page-tabs gear-tabs" role="group" aria-label="Gear tabs">
      ${tabs.map((t) => `<button data-geartab="${t}" aria-pressed="${this.tab === t}"${t === "arcana" && this.ctx.game.notices.waiting("arcana") ? ` class="notify"` : ""} ${this.open(t) ? "" : `disabled data-tip="${lockHint(t)}"`}><span>${TAB_ICONS[t]()}</span>${this.open(t) ? TAB_NAMES[t] : "???"}</button>`).join("")}
    </div>
    ${body}`;
    this.bind();
    if (this.tab === "forge") this.forge.bind();
    else if (this.tab === "equipment") {
      this.equipment.bind();
      // Only the list's loadout carries Equipment's i button, which shows the welcome again.
      const info = document.getElementById("equip-info");
      if (info) info.onclick = () => this.equipment.showWelcome(true);
    } else if (this.tab === "arcana") this.arcana.bind();
    else el("gear-help").onclick = () => this.showHelp();
  }

  /** Each frame while the page shows: the Forge's queue and timers move on. */
  frame() {
    if (this.tab === "forge") this.forge.frame();
  }

  /** The Provisions screen's help, behind the ? button at its top. */
  private showHelp() {
    const modal = this.ctx.modal;
    modal.innerHTML = `<small>GEAR</small><h2>Provisions</h2><p>Provisions cost Gold and you keep them permanently. Each one you own gives one use in every climb, from its button next to the board. A Gold Key is used automatically.</p><p class="hint">Each one you buy makes the next of its kind cost a hundred times more.</p><div class="dialog-actions"><button id="gear-help-ok">Got it</button></div>`;
    modal.showModal();
    el("gear-help-ok").onclick = () => modal.close();
  }

  /** Click handlers by data attribute; each gets that attribute's value. */
  private bind() {
    const { game } = this.ctx;
    const handlers: Record<string, (value: string) => void> = {
      geartab: (v) => {
        if (v === "equipment" && this.tab !== "equipment") {
          this.equipment.opened();
          play("equipmentTab");
        }
        this.tab = v as GearTab;
        this.rerender();
      },
      gold: (v) => { if (game.gear.buyProvision(v as GoldItemId)) this.bought = v as GoldItemId; this.changed(); },
    };
    for (const [key, handle] of Object.entries(handlers)) {
      const attr = key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);
      document.querySelectorAll<HTMLButtonElement>(`#gear [data-${attr}]`).forEach(b => b.onclick = () => handle(b.dataset[key]!));
    }
  }

  private rerender() {
    this.ctx.renderPage();
  }
  /** After a change that alters the player's stats or items in the HUD. */
  private changed() {
    this.ctx.save();
    this.ctx.renderPage();
    this.ctx.update();
  }

  private provisionsHtml(): string {
    const game = this.ctx.game;
    const provisionSprite = (id: GoldItemId) => (id === "bomb" ? bombIcon("ui-sprite") : itemSprite(PROVISION_SPRITES[id]));
    const bought = this.bought;
    this.bought = null;
    const open = GOLD_SHOP.filter((item) => provisionOpen(game.save, item.id) || seesAll(game.save));
    return `<div class="provision-head">${helpButton("About provisions", "gear-help")}<p class="hint">Each one owned is one use in every climb.</p></div>${open.map((item) => {
      const owned = game.save.provisions[item.id], price = provisionPrice(game.save, item.id), just = item.id === bought ? " bought" : "";
      // The count owned, in a circle at the icon's foot.
      const count = owned ? `<b class="owned-count${just}" data-tip="${whole(owned)} owned" aria-label="${whole(owned)} owned">${whole(owned)}</b>` : "";
      const buy = provisionOpen(game.save, item.id)
        ? `<button data-gold="${item.id}" ${price > game.save.gold && !game.free ? "disabled" : ""}>Buy · ${uiSprite("gold", "stat-sprite")} ${priceAmount(price)}</button>`
        : `<button disabled data-tip="Unlock ${UPGRADES.find((u) => u.id === item.requires)!.name} on the Upgrades page">Locked</button>`;
      return `<article class="card provision"><div class="item-icon${just}">${provisionSprite(item.id)}${count}</div><div class="provision-text"><h3>${item.name}</h3><p>${provisionText(item.id, game.save.archives)}</p></div>${buy}</article>`;
    }).join("")}`;
  }
}
