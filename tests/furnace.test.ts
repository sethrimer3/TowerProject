import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, defaults } from "../src/save/save.ts";
import { Game } from "../src/state.ts";
import { addItem, autoMerges, defaultEquipment, merge } from "../src/equipment/inventory.ts";
import { decodeForge, forgeStats } from "../src/equipment/forge.ts";
import { RARITY_CAP_LEVELS, rarityCapNeeded, FURNACE_UPGRADES, furnaceRevealed, furnaceUpgrade, manaCapacity, reforgeMana } from "../src/equipment/furnace.ts";
import { unlockAt } from "../src/goals.ts";
import { offlineCapMs } from "../src/offline-gold.ts";

/** A game with the Forge open and Tower IV floor 20's Goal claimed (the
 * Mana Forge revealed), its clock at `at` ms. */
function forgeGame(at = 1_000_000) {
  const g = new Game(defaults());
  g.save.equipment.unlocked = true;
  g.save.goals.claimed[4] = [20];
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

test("the Mana Forge is revealed by Tower IV floor 20's Goal and costs 100 of each bar and 10K Gold, once", () => {
  assert.deepEqual(unlockAt("manaForge"), { tower: 4, floor: 20 });
  const { g, e } = forgeGame();
  g.save.goals.claimed[4] = [];
  g.save.gold = 20_000;
  for (const m of ["fire", "water", "air", "earth"] as const) e.bars[m] = 150;
  assert.equal(g.forge.upgradeRevealed("manaForge"), false);
  assert.equal(g.forge.canBuyUpgrade("manaForge"), false, "hidden until the Goal is claimed");
  g.save.goals.claimed[4] = [20];
  assert.equal(g.save.upgrades.catacombs, 0, "the Catacombs needn't be open");
  const price = g.forge.upgradePrice("manaForge")!;
  assert.deepEqual(price.slice(0, 4).map((p) => p.currency).sort(), ["air", "earth", "fire", "water"]);
  assert.ok(price.slice(0, 4).every((p) => p.amount === 100));
  assert.deepEqual(price[4], { currency: "gold", amount: 10_000 }, "the Gold after the bars");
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
  assert.equal(g.forge.canBuyUpgrade("manaProduction"), false, "revealed by the Mana Forge");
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
  assert.deepEqual(FURNACE_UPGRADES.map((x) => x.id), ["manaForge", "forgeCapacity", "manaProduction", "manaCapacity",
    "fireAutoQueue", "waterAutoQueue", "earthAutoQueue", "airAutoQueue", "rarityCap", "manaCrystals", "crystalConversion", "crystalXp", "crystalBoost", "crystalDuration"]);
});

test("Forge Mana Capacity: 25 levels, revealed at Forge Work Queue Capacity 10, each +10% of the base capacity, priced 1K Mana a level", () => {
  const u = furnaceUpgrade("manaCapacity");
  assert.deepEqual([u.name, u.cap, u.max, u.reveal], ["Forge Mana Capacity", 25, 25, { upgrade: "forgeCapacity", level: 10 }]);
  assert.deepEqual([1, 2, 25].map(u.price), [[{ currency: "mana", amount: 1000 }], [{ currency: "mana", amount: 2000 }], [{ currency: "mana", amount: 25_000 }]]);
  assert.deepEqual([0, 1, 3, 25].map((level) => manaCapacity(1, { manaCapacity: level })), [1000, 1100, 1300, 3500]);
  assert.equal(manaCapacity(40, { manaCapacity: 7 }), 68_000);
  const { g, e, setClock } = forgeGame(0);
  e.forge.mana = 1000;
  withManaForge(g);
  e.forge.upgrades.forgeCapacity = 9;
  assert.equal(g.forge.canBuyUpgrade("manaCapacity"), false, "hidden below Forge Work Queue Capacity 10");
  e.forge.upgrades.forgeCapacity = 10;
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

test("Forge Work Queue Capacity: 30 levels after the Mana Forge, each a queue slot on the 20, priced 100 Mana and 1K Gold a level", () => {
  const u = furnaceUpgrade("forgeCapacity");
  assert.deepEqual([u.name, u.cap, u.max, u.reveal], ["Forge Work Queue Capacity", 30, 30, { upgrade: "manaForge", level: 1 }]);
  assert.deepEqual([1, 2, 30].map(u.price), [
    [{ currency: "mana", amount: 100 }, { currency: "gold", amount: 1000 }],
    [{ currency: "mana", amount: 200 }, { currency: "gold", amount: 2000 }],
    [{ currency: "mana", amount: 3000 }, { currency: "gold", amount: 30_000 }],
  ]);
  const { g, e } = forgeGame();
  assert.equal(g.forge.stats.slots, 20);
  e.forge.mana = 100;
  g.save.gold = 1000;
  assert.equal(g.forge.canBuyUpgrade("forgeCapacity"), false, "revealed by the Mana Forge");
  withManaForge(g);
  assert.ok(g.forge.buyUpgrade("forgeCapacity"));
  assert.deepEqual([e.forge.mana, g.save.gold, g.forge.stats.slots], [0, 0, 21]);
  e.materials.fire = 1000;
  assert.equal(g.forge.queue("fire", Infinity), 21, "the queue takes 21 orders");
  e.forge.upgrades.forgeCapacity = 30;
  assert.equal(g.forge.stats.slots, 50, "the most the queue holds");
  assert.equal(g.forge.upgradePrice("forgeCapacity"), null, "at its cap");
  // A saved queue past 20 is kept up to the slots Forge Capacity gives.
  const saved = decodeForge({ level: 1, queue: Array.from({ length: 30 }, () => ({ ore: "fire" })), upgrades: { manaForge: 1, forgeCapacity: 5 } });
  assert.equal(saved.queue.length, 25);
  assert.equal(decodeForge({ upgrades: { manaForge: 1, forgeCapacity: 80 } }).upgrades.forgeCapacity, 30, "a level past the cap comes down to it");
});

test("each Ore Auto-Queue: one level, 250 of its bars and 1K Mana, revealed at Forge Work Queue Capacity 30, opens its ore's Auto", () => {
  for (const [id, ore, name] of [["fireAutoQueue", "fire", "Fire"], ["waterAutoQueue", "water", "Water"], ["earthAutoQueue", "earth", "Earth"], ["airAutoQueue", "air", "Air"]] as const) {
    const u = furnaceUpgrade(id);
    assert.deepEqual([u.name, u.cap, u.reveal], [`${name} Ore Auto-Queue`, 1, { upgrade: "forgeCapacity", level: 30 }]);
    assert.deepEqual(u.price(1), [{ currency: ore, amount: 250 }, { currency: "mana", amount: 1000 }]);
  }
  const { g, e, setClock } = forgeGame(0);
  withManaForge(g);
  e.bars.water = 250;
  e.forge.mana = 1000;
  e.forge.upgrades.forgeCapacity = 29;
  assert.equal(g.forge.upgradeRevealed("waterAutoQueue"), false);
  assert.equal(g.forge.canBuyUpgrade("waterAutoQueue"), false);
  e.forge.upgrades.forgeCapacity = 30;
  assert.deepEqual(g.forge.stats.auto, []);
  g.forge.setAuto("water", true);
  assert.deepEqual(e.forge.auto, [], "no Auto before the upgrade");
  assert.ok(g.forge.buyUpgrade("waterAutoQueue"));
  assert.deepEqual([e.bars.water, e.forge.mana], [0, 0]);
  assert.deepEqual(g.forge.stats.auto, ["water"]);
  g.forge.setAuto("fire", true);
  g.forge.setAuto("water", true);
  assert.deepEqual(e.forge.auto, ["water"], "only the owned ore's Auto turns on");
  e.materials.water = 30;
  setClock(1);
  g.forge.settle();
  assert.equal(e.forge.queue.length, 3, "Auto queues the water ore");
  assert.deepEqual(forgeStats(1, { fireAutoQueue: 1, airAutoQueue: 1 }).auto.slice().sort(), ["air", "fire"]);
});

test("each upgrade's reveal: the Goal, then the Mana Forge, then Forge Work Queue Capacity's levels", () => {
  const none = () => false, claimed = () => true;
  assert.equal(furnaceRevealed("manaForge", {}, none), false);
  assert.equal(furnaceRevealed("manaForge", {}, claimed), true);
  assert.deepEqual(["forgeCapacity", "manaProduction"].map((id) => furnaceRevealed(id as never, { manaForge: 1 }, none)), [true, true]);
  assert.equal(furnaceRevealed("manaCapacity", { manaForge: 1, forgeCapacity: 10 }, none), true);
  assert.equal(furnaceRevealed("airAutoQueue", { manaForge: 1, forgeCapacity: 29 }, none), false);
});

test("a Reforge costs Mana by what it makes: none below Legendary, then 10K, 30K, 100K and 20K more a Star", () => {
  assert.deepEqual(["common", "uncommon", "rare", "epic"].map((r) => reforgeMana(r as never)), [0, 0, 0, 0]);
  assert.deepEqual([reforgeMana("legendary"), reforgeMana("mythic"), reforgeMana("ancestral")], [10_000, 30_000, 100_000]);
  assert.deepEqual([1, 2, 3, 4, 5].map((s) => reforgeMana("ancestral", s)), [120_000, 140_000, 160_000, 180_000, 200_000]);
  const e = defaultEquipment();
  e.unlocked = true;
  e.forge.upgrades.rarityCap = 1;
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
  assert.deepEqual(decodeForge({ upgrades: { manaForge: 0, manaProduction: 30, nope: 1 }, mana: 5000, manaAt: 7 }),
    { level: 1, queue: [], auto: [], upgrades: { manaProduction: 20 }, mana: 1000 }, "down to the cap, over capacity, no clock without the Mana Forge");
  assert.equal(decodeForge({ mana: -3 }).mana, 0);
  assert.equal(decodeForge({ hideDone: true }).hideDone, true, "Hide Completed Upgrades is kept");
  assert.equal(decodeForge({ hideDone: "yes" }).hideDone, undefined);
});

test("Equipment Rarity Cap: revealed by the Catacombs, 8 levels from Legendary to Ancestral five Stars, priced in Mana, Gold, Gems and Ingots", () => {
  const u = furnaceUpgrade("rarityCap");
  assert.deepEqual([u.name, u.cap, u.reveal], ["Equipment Rarity Cap", 8, { catacombs: true }]);
  assert.deepEqual(u.price(1), [{ currency: "mana", amount: 8000 }, { currency: "gold", amount: 1e6 }, { currency: "gems", amount: 500 }, { currency: "brass", amount: 100 }]);
  assert.deepEqual(u.price(8), [{ currency: "mana", amount: 180_000 }, { currency: "gold", amount: 1e13 }, { currency: "gems", amount: 4000 }, { currency: "nickel", amount: 1000 }]);
  assert.deepEqual(RARITY_CAP_LEVELS.map((l) => [l.ingot, l.ingots]), [["brass", 100], ["brass", 1000], ["iron", 100], ["iron", 1000], ["steel", 100], ["steel", 1000], ["nickel", 100], ["nickel", 1000]]);
  assert.deepEqual([rarityCapNeeded("epic"), rarityCapNeeded("legendary"), rarityCapNeeded("mythic"), rarityCapNeeded("ancestral"), rarityCapNeeded("ancestral", 5)], [0, 1, 2, 3, 8]);
  assert.deepEqual([0, 1, 4, 8].map(u.total), ["", "Legendary", "Ancestral 1★", "Ancestral 5★"]);
  const { g, e } = forgeGame();
  Object.assign(g.save, { gold: 2e6, gems: 499 });
  e.forge.mana = 8000;
  g.save.catacombs.ingots.brass = 100;
  assert.equal(g.forge.upgradeRevealed("rarityCap"), false, "hidden until the Catacombs open");
  g.save.upgrades.catacombs = 1;
  assert.equal(g.forge.upgradeRevealed("rarityCap"), true);
  assert.equal(g.forge.canBuyUpgrade("rarityCap"), false, "a Gem short");
  assert.equal(g.forge.canBuyUpgrade("rarityCap", true), true, "short of Gems alone");
  g.save.gems = 500;
  assert.ok(g.forge.buyUpgrade("rarityCap"));
  assert.deepEqual([e.forge.mana, g.save.gold, g.save.gems, g.save.catacombs.ingots.brass], [0, 1e6, 0, 0]);
});

test("a Reforge past the Equipment Rarity Cap is refused, free purchases too, and Auto-reforge leaves it out", () => {
  const e = defaultEquipment();
  e.unlocked = true;
  e.forge.mana = 1e9;
  const piece = (r: "epic" | "mythic") => addItem(e, "raptorBlade", r)!;
  const a = piece("epic"), b = piece("epic"), c = piece("epic");
  assert.equal(merge(e, a.id, [b.id, c.id]), "rarityCap", "Legendary needs level 1");
  assert.equal(merge(e, a.id, [b.id, c.id], true), "rarityCap", "free purchases don't skip it");
  assert.equal(autoMerges(e).length, 0);
  e.forge.upgrades.rarityCap = 1;
  assert.equal(autoMerges(e).length, 1);
  assert.equal(typeof merge(e, a.id, [b.id, c.id]), "object");
  const m1 = piece("mythic"), m2 = piece("mythic");
  assert.equal(merge(e, m1.id, [m2.id]), "rarityCap", "Ancestral needs level 3");
  e.forge.upgrades.rarityCap = 3;
  assert.equal(typeof merge(e, m1.id, [m2.id]), "object");
});
