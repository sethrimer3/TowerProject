import { catacombsOpen } from "../catacombs/open.ts";
import { INGOTS, type IngotId } from "../catacombs/catalog.ts";
import type { EquipMaterialId } from "../equipment/catalog.ts";
import { canQueue, forgeLevelCost, forgeStats, manaFull, queueOrders, setAuto, settleForge, type BarsMade } from "../equipment/forge.ts";
import { furnaceCap, furnaceLevel, furnaceUpgrade, manaCapacity, manaOn, type FurnaceCurrency, type FurnacePrice, type FurnaceUpgradeId } from "../equipment/furnace.ts";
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
  /** Turns Auto on or off for `ore`, once Auto-queue is open. */
  setAuto(ore: EquipMaterialId, on: boolean) {
    if (!this.open || !this.stats.auto) return;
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

  // --- Furnace Upgrades and Mana ---

  /** Whether the Furnace Upgrades are open: the Forge, and the Catacombs revealed. */
  get upgradesOpen() {
    return this.open && catacombsOpen(this.host.save);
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
  /** Furnace Upgrade `id`'s level. */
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
    return currency === "mana" ? this.e.forge.mana : currency === "gold" ? save.gold : isIngot(currency) ? save.catacombs.ingots[currency] : this.e.bars[currency];
  }
  private pay(currency: FurnaceCurrency, amount: number) {
    const save = this.host.save;
    if (currency === "mana") this.e.forge.mana -= amount;
    else if (currency === "gold") save.gold -= amount;
    else if (isIngot(currency)) save.catacombs.ingots[currency] -= amount;
    else this.e.bars[currency] -= amount;
  }
  /** Whether `id` waits on another upgrade still unbought. */
  upgradeLocked(id: FurnaceUpgradeId) {
    const needs = furnaceUpgrade(id).needs;
    return !!needs && this.upgradeLevel(needs) === 0;
  }
  /** Whether `id`'s next level can be bought now: open, below its cap, what
   * it needs owned and every price held. */
  canBuyUpgrade(id: FurnaceUpgradeId) {
    const price = this.upgradePrice(id);
    return this.upgradesOpen && !!price && !this.upgradeLocked(id) && price.every((p) => this.held(p.currency) >= p.amount);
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
