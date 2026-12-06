import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, defaults } from "../src/save/save.ts";
import { Game } from "../src/state.ts";
import { addItem, autoMerges, defaultEquipment, merge } from "../src/equipment/inventory.ts";
import { decodeForge } from "../src/equipment/forge.ts";
import { FURNACE_UPGRADES, furnaceUpgrade, manaCapacity, reforgeMana } from "../src/equipment/furnace.ts";
import { offlineCapMs } from "../src/offline-gold.ts";

/** A game with the Forge and the Catacombs open, its clock at `at` ms. */
function forgeGame(at = 1_000_000) {
  const g = new Game(defaults());
  g.save.equipment.unlocked = true;
  g.save.upgrades.catacombs = 1;
  let now = at;
  g.clock = () => now;
  return { g, e: g.save.equipment, setClock: (t: number) => { now = t; } };
}
/** Pays for the Mana Forge and buys it. */
function withManaForge(g: Game) {
  g.save.gold += 10_000;
  for (const m of ["fire", "water", "air", "earth"] as const) g.save.equipment.bars[m] += 100;
  assert.ok(g.forge.buyUpgrade("manaForge"));
}

test("the Mana Forge opens with the Catacombs and costs 10K Gold and 100 of each bar, once", () => {
  const { g, e } = forgeGame();
  g.save.upgrades.catacombs = 0;
  g.save.gold = 20_000;
  for (const m of ["fire", "water", "air", "earth"] as const) e.bars[m] = 150;
  assert.equal(g.forge.canBuyUpgrade("manaForge"), false, "closed until the Catacombs are");
  g.save.upgrades.catacombs = 1;
  const price = g.forge.upgradePrice("manaForge")!;
  assert.deepEqual(price[0], { currency: "gold", amount: 10_000 });
  assert.deepEqual(price.slice(1).map((p) => p.currency).sort(), ["air", "earth", "fire", "water"]);
  assert.ok(price.slice(1).every((p) => p.amount === 100));
  assert.ok(g.forge.buyUpgrade("manaForge"));
  assert.equal(g.save.gold, 10_000);
  assert.deepEqual(e.bars, { fire: 50, water: 50, air: 50, earth: 50 });
  assert.equal(g.forge.upgradeLevel("manaForge"), 1);
  assert.equal(g.forge.upgradePrice("manaForge"), null, "MAX once bought");
  assert.equal(g.forge.buyUpgrade("manaForge"), false);
});

test("each idle worker makes 0.01 Mana on each whole second of the wall clock; a smelting one makes none", () => {
  const { g, e, setClock } = forgeGame(1_000_500);
  withManaForge(g);
  setClock(1_010_400);
  g.forge.settle();
  assert.ok(Math.abs(e.forge.mana - 0.1) < 1e-9, "ten second ticks, half-seconds left over");
  // A second worker, then one order smelting for 600 s: one idle worker.
  e.forge.level = 2;
  e.materials.fire = 10;
  assert.equal(g.forge.queue("fire", 1), 1);
  setClock(1_010_400 + 100_000);
  g.forge.settle();
  assert.ok(Math.abs(e.forge.mana - 0.1 - 100 * 0.01) < 1e-9);
  // The order ends 500 s later; both are idle after.
  setClock(1_010_400 + 700_000);
  assert.deepEqual(g.forge.settle(), { fire: 1 });
  assert.ok(Math.abs(e.forge.mana - (0.1 + 600 * 0.01 + 100 * 0.02)) < 1e-9);
});

test("Mana stops at the workers × 1000 capacity; the rest is lost", () => {
  const { g, e, setClock } = forgeGame(0);
  withManaForge(g);
  assert.equal(g.forge.manaCapacity, 1000);
  assert.equal(manaCapacity(3), 3000);
  setClock(200_000_000);
  g.forge.settle();
  assert.equal(e.forge.mana, 1000);
  assert.ok(g.forge.manaFull);
});

test("time away makes Mana only up to the offline limit", () => {
  const { g, e, setClock } = forgeGame(0);
  withManaForge(g);
  const cap = offlineCapMs(g.save);
  assert.equal(cap, 120 * 60_000);
  setClock(cap * 3);
  g.forge.settleAway();
  assert.ok(Math.abs(e.forge.mana - (cap / 1000) * 0.01) < 1e-9);
  assert.equal(e.forge.manaAt, cap * 3);
});

test("Mana Production: +2% a level, needs the Mana Forge, priced in Mana and Ingots, 20 levels open of 25", () => {
  const u = furnaceUpgrade("manaProduction");
  assert.equal(u.cap, 20);
  assert.equal(u.max, 25);
  assert.deepEqual([1, 4, 5, 20, 21, 25].map(u.price), [
    [{ currency: "mana", amount: 500 }, { currency: "brass", amount: 5 }],
    [{ currency: "mana", amount: 2000 }, { currency: "brass", amount: 40 }],
    [{ currency: "mana", amount: 2500 }, { currency: "iron", amount: 5 }],
    [{ currency: "mana", amount: 10_000 }, { currency: "iron", amount: 80 }],
    [{ currency: "mana", amount: 10_500 }, { currency: "steel", amount: 10 }],
    [{ currency: "mana", amount: 12_500 }, { currency: "steel", amount: 50 }],
  ]);
  const { g, e, setClock } = forgeGame(0);
  g.save.catacombs.ingots.brass = 100;
  e.forge.mana = 600;
  assert.equal(g.forge.canBuyUpgrade("manaProduction"), false, "needs the Mana Forge");
  withManaForge(g);
  assert.ok(g.forge.buyUpgrade("manaProduction"));
  assert.equal(e.forge.mana, 100);
  assert.equal(g.save.catacombs.ingots.brass, 95);
  e.forge.mana = 0;
  setClock(100_000);
  g.forge.settle();
  assert.ok(Math.abs(e.forge.mana - 100 * 0.01 * 1.02) < 1e-9);
  e.forge.upgrades.manaProduction = 20;
  assert.equal(g.forge.upgradePrice("manaProduction"), null, "at its open cap");
  assert.deepEqual(FURNACE_UPGRADES.map((x) => x.id), ["manaForge", "forgeCapacity", "manaProduction", "manaCapacity"]);
});

test("Mana Capacity: 25 levels after the Mana Forge, each +10% of the base capacity, priced 1K Mana a level", () => {
  const u = furnaceUpgrade("manaCapacity");
  assert.deepEqual([u.cap, u.max, u.needs], [25, 25, "manaForge"]);
  assert.deepEqual([1, 2, 25].map(u.price), [[{ currency: "mana", amount: 1000 }], [{ currency: "mana", amount: 2000 }], [{ currency: "mana", amount: 25_000 }]]);
  assert.deepEqual([0, 1, 3, 25].map((level) => manaCapacity(1, { manaCapacity: level })), [1000, 1100, 1300, 3500]);
  assert.equal(manaCapacity(40, { manaCapacity: 7 }), 68_000);
  const { g, e, setClock } = forgeGame(0);
  e.forge.mana = 1000;
  assert.equal(g.forge.canBuyUpgrade("manaCapacity"), false, "needs the Mana Forge");
  withManaForge(g);
  assert.ok(g.forge.buyUpgrade("manaCapacity"));
  assert.equal(e.forge.mana, 0);
  assert.equal(g.forge.manaCapacity, 1100);
  setClock(200_000_000);
  g.forge.settle();
  assert.equal(e.forge.mana, 1100, "Mana fills to the raised capacity");
  assert.equal(decodeForge({ upgrades: { manaForge: 1, manaCapacity: 1 }, mana: 5000 }).mana, 1100);
  e.forge.upgrades.manaCapacity = 25;
  assert.equal(g.forge.upgradePrice("manaCapacity"), null, "at its cap");
});

test("Forge Capacity: 80 levels after the Mana Forge, each a queue slot on the 20, priced 100 Mana and 1K Gold a level", () => {
  const u = furnaceUpgrade("forgeCapacity");
  assert.deepEqual([u.cap, u.max, u.needs], [80, 80, "manaForge"]);
  assert.deepEqual([1, 2, 80].map(u.price), [
    [{ currency: "mana", amount: 100 }, { currency: "gold", amount: 1000 }],
    [{ currency: "mana", amount: 200 }, { currency: "gold", amount: 2000 }],
    [{ currency: "mana", amount: 8000 }, { currency: "gold", amount: 80_000 }],
  ]);
  const { g, e } = forgeGame();
  assert.equal(g.forge.stats.slots, 20);
  e.forge.mana = 100;
  g.save.gold = 1000;
  assert.equal(g.forge.canBuyUpgrade("forgeCapacity"), false, "needs the Mana Forge");
  withManaForge(g);
  assert.ok(g.forge.buyUpgrade("forgeCapacity"));
  assert.deepEqual([e.forge.mana, g.save.gold, g.forge.stats.slots], [0, 0, 21]);
  e.materials.fire = 1000;
  assert.equal(g.forge.queue("fire", Infinity), 21, "the queue takes 21 orders");
  e.forge.upgrades.forgeCapacity = 80;
  assert.equal(g.forge.stats.slots, 100, "the most the queue holds");
  assert.equal(g.forge.upgradePrice("forgeCapacity"), null, "at its cap");
  // A saved queue past 20 is kept up to the slots Forge Capacity gives.
  const saved = decodeForge({ level: 1, queue: Array.from({ length: 30 }, () => ({ ore: "fire" })), upgrades: { manaForge: 1, forgeCapacity: 5 } });
  assert.equal(saved.queue.length, 25);
});

test("a Reforge costs Mana by what it makes: none below Legendary, then 10K, 30K, 100K and 20K more a Star", () => {
  assert.deepEqual(["common", "uncommon", "rare", "epic"].map((r) => reforgeMana(r as never)), [0, 0, 0, 0]);
  assert.deepEqual([reforgeMana("legendary"), reforgeMana("mythic"), reforgeMana("ancestral")], [10_000, 30_000, 100_000]);
  assert.deepEqual([1, 2, 3, 4, 5].map((s) => reforgeMana("ancestral", s)), [120_000, 140_000, 160_000, 180_000, 200_000]);
  const e = defaultEquipment();
  e.unlocked = true;
  const epic = () => addItem(e, "raptorBlade", "epic")!;
  const a = epic(), b = epic(), c = epic();
  assert.equal(merge(e, a.id, [b.id, c.id]), "mana");
  assert.equal(autoMerges(e).length, 0, "Auto-reforge leaves out a merge its Mana falls short of");
  e.forge.mana = 10_500;
  assert.equal(autoMerges(e).length, 1);
  assert.equal(typeof merge(e, a.id, [b.id, c.id]), "object");
  assert.equal(e.forge.mana, 500);
  const r1 = addItem(e, "raptorBlade", "rare")!, r2 = addItem(e, "raptorBlade", "rare")!, r3 = addItem(e, "raptorBlade", "rare")!;
  assert.equal(typeof merge(e, r1.id, [r2.id, r3.id]), "object", "below Legendary costs no Mana");
});

test("the Furnace's levels, Mana and its clock survive a save; bad values are dropped", () => {
  const { g, e, setClock } = forgeGame(0);
  withManaForge(g);
  setClock(50_000);
  g.forge.settle();
  const back = decode(JSON.stringify(g.save)).equipment.forge;
  assert.deepEqual(back.upgrades, { manaForge: 1 });
  assert.equal(back.mana, e.forge.mana);
  assert.equal(back.manaAt, 50_000);
  assert.deepEqual(decodeForge({ upgrades: { manaForge: 2, manaProduction: 3, nope: 1 }, mana: 5000, manaAt: 7 }),
    { level: 1, queue: [], auto: [], upgrades: { manaProduction: 3 }, mana: 1000 }, "over the cap, over capacity, no clock without the Mana Forge");
  assert.equal(decodeForge({ mana: -3 }).mana, 0);
});
