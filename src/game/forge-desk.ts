import { INGOTS, type IngotId } from "../catacombs/catalog.ts";
import type { EquipMaterialId } from "../equipment/catalog.ts";
import { autoOres, canQueue, forgeLevelCost, forgeStats, manaFull, queueOrders, setAuto, settleForge, type BarsMade } from "../equipment/forge.ts";
import { goalUnlocked } from "../goals.ts";
import { catacombsOpen } from "../catacombs/open.ts";
import { CRYSTALS, conversionYield, conversionsAfforded, crystalUnlocked, heldOf, type CrystalsHeld } from "../crystals/crystals.ts";
import type { CardRarity } from "../cards/rarity.ts";
import { snap } from "../exact.ts";
import { FURNACE_UPGRADES, crystalLevels, furnaceCap, furnaceLevel, furnaceMaxed, furnaceRevealed, furnaceUpgrade, manaCapacity, manaOn, type FurnaceCurrency, type FurnacePrice, type FurnaceUpgradeId } from "../equipment/furnace.ts";
import { offlineCapMs } from "../offline-gold.ts";
import type { DeskHost } from "./desk.ts";

const isIngot = (c: FurnaceCurrency): c is IngotId => (INGOTS as readonly string[]).includes(c);

/** The Forge's commands (the Gear page's Forge tab): raising its level with
 * Brass Ingots, queuing smelting orders, Auto, and settling what the wall clock has smelted, whatever
 * page shows and while the app was closed. */
export class ForgeDesk {
  constructor(private readonly host: DeskHost) {}

  private get e() {
    return this.host.save.equipment;
  }
  /** Whether the Forge is open: with Equipment. */
  get open() {
    return this.e.unlocked;
  }
  get stats() {
    return forgeStats(this.level, this.e.forge.upgrades);
  }
  /** The Forge's level, from 1: a worker for each. Furnace upgrades may ask
   * for a minimum level. */
  get level() {
    return this.e.forge.level;
  }
  /** The Brass Ingots the next level costs, or null at the highest. */
  get levelCost() {
    return forgeLevelCost(this.level);
  }
  /** Whether the next level can be bought now: open, below the highest
   * and enough Brass Ingots. */
  get canLevelUp() {
    const cost = this.levelCost;
    return this.open && cost !== null && this.host.save.catacombs.ingots.brass >= cost;
  }
  /** Buys the next level for its Brass Ingots: the new worker takes the next
   * waiting order at once. Whether it was bought. */
  levelUp() {
    const cost = this.levelCost;
    if (!this.canLevelUp || cost === null) return false;
    this.settle();
    this.host.save.catacombs.ingots.brass -= cost;
    this.e.forge.level++;
    this.settle();
    return true;
  }

  /** Whether one more order of `ore` can be queued now. */
  canQueue(ore: EquipMaterialId) {
    return this.open && canQueue(this.e, ore, this.stats);
  }
  /** Queues up to `count` orders of `ore` (Max: as many as fit); returns
   * how many were queued. */
  queue(ore: EquipMaterialId, count = 1) {
    if (!this.open) return 0;
    this.settle();
    return queueOrders(this.e, ore, count, this.host.clock(), this.stats);
  }
  /** Turns Auto on or off for `ore`, once its Ore Auto-Queue is owned. */
  setAuto(ore: EquipMaterialId, on: boolean) {
    if (!this.open || !this.stats.auto.includes(ore)) return;
    setAuto(this.e.forge, ore, on);
    this.settle();
  }
  /** Completes the orders the clock has finished, and counts the idle
   * workers' Mana: the bars made. */
  settle(): BarsMade {
    return this.open ? settleForge(this.e, this.host.clock(), this.stats) : {};
  }
  /** Settles the time the app was closed, as it starts: every order the
   * clock finished, but the idle workers' Mana only up to the offline limit. */
  settleAway(): BarsMade {
    return this.open ? settleForge(this.e, this.host.clock(), this.stats, offlineCapMs(this.host.save)) : {};
  }

  /** Whether any ore's Auto is on and open, so an idle worker waits for ore. */
  get autoWaiting() {
    return autoOres(this.e.forge, this.stats).length > 0;
  }

  // --- Forge Upgrades and Mana ---

  /** Whether the Forge Upgrades are open: with the Forge. Each upgrade is
   * revealed on its own (`upgradeRevealed`). */
  get upgradesOpen() {
    return this.open;
  }
  /** Whether idle workers make Mana: the Mana Forge bought. */
  get manaOn() {
    return manaOn(this.e.forge.upgrades);
  }
  /** The Mana held. */
  get mana() {
    return this.e.forge.mana;
  }
  /** The most Mana the Forge holds. */
  get manaCapacity() {
    return manaCapacity(this.stats.workers, this.e.forge.upgrades);
  }
  /** Whether the Mana is at capacity, so idle workers' Mana is lost. */
  get manaFull() {
    return manaFull(this.e.forge, this.stats);
  }
  /** Forge Upgrade `id`'s level. */
  upgradeLevel(id: FurnaceUpgradeId) {
    return furnaceLevel(this.e.forge.upgrades, id);
  }
  /** The price of `id`'s next level, or null once it is at its cap. */
  upgradePrice(id: FurnaceUpgradeId): FurnacePrice | null {
    const level = this.upgradeLevel(id);
    return level >= furnaceCap(id) ? null : furnaceUpgrade(id).price(level + 1);
  }
  /** How much of `currency` is held. */
  held(currency: FurnaceCurrency) {
    const save = this.host.save;
    return currency === "mana" ? this.e.forge.mana : currency === "gold" ? save.gold : currency === "gems" ? save.gems : isIngot(currency) ? save.catacombs.ingots[currency] : this.e.bars[currency];
  }
  private pay(currency: FurnaceCurrency, amount: number) {
    const save = this.host.save;
    if (currency === "mana") this.e.forge.mana -= amount;
    else if (currency === "gold") save.gold -= amount;
    else if (currency === "gems") save.gems -= amount;
    else if (isIngot(currency)) save.catacombs.ingots[currency] -= amount;
    else this.e.bars[currency] -= amount;
  }
  /** Whether `id` is revealed: its Goal claimed, or the upgrade it waits on
   * at its level. */
  upgradeRevealed(id: FurnaceUpgradeId) {
    return furnaceRevealed(id, this.e.forge.upgrades, (what) => goalUnlocked(this.host.save, what), catacombsOpen(this.host.save), this.host.save.upgrades.manaCrystals > 0);
  }
  /** Whether `id` is at its cap. */
  upgradeMaxed(id: FurnaceUpgradeId) {
    return furnaceMaxed(this.e.forge.upgrades, id);
  }
  /** Whether any upgrade is at its cap, which shows Hide Completed Upgrades. */
  get anyUpgradeMaxed() {
    return FURNACE_UPGRADES.some((u) => this.upgradeMaxed(u.id));
  }
  /** Whether Hide Completed Upgrades is checked. */
  get hideDone() {
    return this.e.forge.hideDone === true;
  }
  set hideDone(on: boolean) {
    if (on) this.e.forge.hideDone = true;
    else delete this.e.forge.hideDone;
  }
  /** Whether `id`'s next level can be bought now: open, revealed, below its
   * cap and every price held (but the Gems, with `gemsAside`, so the
   * button can stay bright while only Gems are short). */
  canBuyUpgrade(id: FurnaceUpgradeId, gemsAside = false) {
    const price = this.upgradePrice(id);
    return this.upgradesOpen && !!price && this.upgradeRevealed(id) && price.every((p) => (gemsAside && p.currency === "gems") || this.held(p.currency) >= p.amount);
  }
  // --- Mana Crystals ---

  /** The Forge Upgrade levels the Mana Crystals read. */
  get crystalLevels() {
    return crystalLevels(this.e.forge.upgrades);
  }
  /** Whether the Mana Crystals section shows: the Forge open, the skill
   * owned and Mana Crystals' first level bought. */
  get crystalsOpen() {
    return this.open && this.host.save.upgrades.manaCrystals > 0 && this.crystalLevels.unlocked > 0;
  }
  /** The crystals held. */
  get crystals(): CrystalsHeld {
    return this.e.forge.crystals ?? {};
  }
  /** How many conversions of `id` the Mana and Gems held pay for now (none
   * while it is locked). With `gemsAside`, the Gems aren't counted, so a
   * button short of Gems alone can stay bright. */
  conversionsAfforded(id: CardRarity, gemsAside = false) {
    if (!this.crystalsOpen || !crystalUnlocked(id, this.crystalLevels)) return 0;
    return conversionsAfforded(id, this.e.forge.mana, gemsAside ? Number.MAX_SAFE_INTEGER : this.host.save.gems);
  }
  /** Converts Mana and Gems into `count` conversions of `id` (Max: as many
   * as they pay for), each making `conversionYield` crystals. How many were made. */
  convert(id: CardRarity, count: number) {
    this.settle();
    const n = Math.min(count, this.conversionsAfforded(id));
    if (n < 1) return 0;
    const def = CRYSTALS[id], made = n * conversionYield(this.crystalLevels);
    this.e.forge.mana -= def.mana * n;
    this.host.save.gems -= def.gems * n;
    this.e.forge.crystals = { ...this.crystals, [id]: snap(heldOf(this.crystals, id) + made) };
    return made;
  }

  /** Buys `id`'s next level. The Mana Forge starts the idle workers' Mana
   * from now. Whether it was bought. */
  buyUpgrade(id: FurnaceUpgradeId) {
    this.settle();
    const price = this.upgradePrice(id);
    if (!price || !this.canBuyUpgrade(id)) return false;
    for (const p of price) this.pay(p.currency, p.amount);
    this.e.forge.upgrades[id] = this.upgradeLevel(id) + 1;
    if (id === "manaForge") this.e.forge.manaAt = this.host.clock();
    return true;
  }
}
