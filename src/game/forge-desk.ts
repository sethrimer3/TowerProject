import type { EquipMaterialId } from "../equipment/catalog.ts";
import { canQueue, forgeLevelCost, forgeStats, queueOrders, setAuto, settleForge, type BarsMade } from "../equipment/forge.ts";
import type { DeskHost } from "./desk.ts";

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
    return forgeStats(this.level);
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
  /** Completes the orders the clock has finished: the bars made. */
  settle(): BarsMade {
    return this.open ? settleForge(this.e, this.host.clock(), this.stats) : {};
  }
}
