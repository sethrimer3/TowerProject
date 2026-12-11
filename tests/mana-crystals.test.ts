import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, defaults } from "../src/save/save.ts";
import { Game } from "../src/state.ts";
import { CARD_LEVEL_XP } from "../src/cards/levels.ts";
import { powerBonus } from "../src/cards/powers.ts";
import { CRYSTALS, CRYSTAL_IDS, NO_CRYSTAL_LEVELS, boostAfter, conversionYield, crystalEffect, crystalTurns, crystalXp, spendRefusal, tickCrystals } from "../src/crystals/crystals.ts";
import { FURNACE_UPGRADES, furnaceRevealed, furnaceUpgrade } from "../src/equipment/furnace.ts";
import { TREES } from "../src/progression/skill-trees.ts";
import { UPGRADES } from "../src/progression/upgrades.ts";
import type { RoomWorld } from "../src/tower/room-world.ts";

/** The XP a card needs to reach `level` from 0. */
const xpTo = (level: number) => CARD_LEVEL_XP.slice(0, level).reduce((a, b) => a + b, 0);

/** A game holding ENEMY at level 5 (its base power: +3% ATK against every
 * enemy a level), the Forge open, the Mana Crystals skill owned and
 * `unlocked` crystals open, with crystals held. */
function crystalGame(unlocked = 3) {
  const s = defaults();
  s.hand = [...s.hand.filter((c) => c !== "monster"), "monster"];
  s.cardXp.monster = xpTo(5);
  s.equipment.unlocked = true;
  s.upgrades.manaCrystals = 1;
  s.equipment.forge.upgrades.manaCrystals = unlocked;
  s.equipment.forge.crystals = { base: 50, common: 5.5 };
  return new Game(s);
}
/** One step taken on an open floor: a turn. */
function step(g: Game) {
  const w = g.world as RoomWorld;
  const { x, y } = g.run.player;
  w.cells = new Map([[`${x},${y}`, { kind: "floor" }], [`${x + 1},${y}`, { kind: "floor" }]]);
  assert.ok(g.move(1, 0));
}

test("the crystals: a denomination a card rarity, base to mythic, with Divine a placeholder outside them", () => {
  assert.deepEqual(CRYSTAL_IDS, ["base", "common", "uncommon", "rare", "epic", "legendary", "mythic"]);
  assert.deepEqual(CRYSTAL_IDS.map((id) => [CRYSTALS[id].mana, CRYSTALS[id].gems]), [[10, 1], [40, 5], [160, 20], [500, 60], [1000, 125], [1600, 200], [2250, 300]]);
  assert.deepEqual(CRYSTAL_IDS.map((id) => [CRYSTALS[id].xp, CRYSTALS[id].effect, CRYSTALS[id].turns]),
    [[25, 6, 200], [50, 8, 300], [75, 10, 400], [100, 12, 500], [150, 14, 600], [200, 17, 700], [250, 20, 800]]);
  assert.equal(CRYSTALS.divine.name, "Divine Crystal");
});

test("Mana Crystals (3 Breakthrough) stands between Badges and Training Respec", () => {
  const nodes = TREES.find((t) => t.id === "breakthrough")!.nodes, at = (id: string) => nodes.find((n) => n.id === id)!;
  assert.deepEqual([at("manaCrystals").x, at("manaCrystals").y, at("manaCrystals").requires], [70, 163, ["cardBadges"]]);
  assert.deepEqual(at("trainingRespec").requires, ["manaCrystals"]);
  const skill = UPGRADES.find((u) => u.id === "manaCrystals")!;
  assert.deepEqual([skill.currency, skill.base, skill.max], ["breakthrough", 3, 1]);
});

test("the Mana Crystals Forge Upgrade shows once the skill is owned: 7 levels at 10,000 Mana a level, and reveals the four crystal upgrades", () => {
  const none = () => false;
  assert.equal(furnaceRevealed("manaCrystals", {}, none), false);
  assert.equal(furnaceRevealed("manaCrystals", {}, none, false, true), true);
  const u = furnaceUpgrade("manaCrystals");
  assert.equal(u.cap, 7);
  assert.deepEqual([1, 7].map((l) => u.price(l)), [[{ currency: "mana", amount: 10_000 }], [{ currency: "mana", amount: 70_000 }]]);
  const more = ["crystalConversion", "crystalXp", "crystalBoost", "crystalDuration"] as const;
  assert.deepEqual(more.map((id) => [furnaceUpgrade(id).cap, furnaceUpgrade(id).price(3)[0].amount]), [[50, 3000], [50, 3000], [100, 1500], [100, 1500]]);
  assert.deepEqual(more.map((id) => furnaceRevealed(id, { manaCrystals: 1 }, none)), [true, true, true, true]);
  assert.deepEqual(more.map((id) => furnaceRevealed(id, {}, none, false, true)), [false, false, false, false]);
  assert.equal(new Set(FURNACE_UPGRADES.map((x) => x.id)).size, FURNACE_UPGRADES.length);
});

test("the Forge upgrades' levels raise the crystals' yield, XP, boost and turns", () => {
  const top = { unlocked: 7, conversion: 50, xp: 50, boost: 100, duration: 100 };
  assert.deepEqual([conversionYield(NO_CRYSTAL_LEVELS), conversionYield(top)], [1, 2]);
  assert.deepEqual([crystalXp("base", NO_CRYSTAL_LEVELS), crystalXp("base", top)], [25, 62.5]);
  assert.deepEqual([crystalEffect("mythic", NO_CRYSTAL_LEVELS), crystalEffect("mythic", top)], [20, 40]);
  assert.deepEqual([crystalTurns("base", NO_CRYSTAL_LEVELS), crystalTurns("base", top)], [200, 600]);
});

test("converting pays Mana and Gems a conversion and makes crystals, fractions kept; Max makes as many as both pay for", () => {
  const g = crystalGame(2);
  g.save.equipment.forge.mana = 1000;
  g.save.gems = 7;
  g.save.equipment.forge.crystals = {};
  g.save.equipment.forge.upgrades.crystalConversion = 25;
  assert.equal(g.forge.convert("base", 1), 1.5);
  assert.deepEqual([g.save.equipment.forge.mana, g.save.gems], [990, 6]);
  assert.equal(g.forge.convert("common", 1), 1.5, "common is open at level 2");
  assert.equal(g.forge.convert("uncommon", 1), 0, "uncommon is not");
  assert.equal(g.forge.convert("base", Infinity), 1.5, "one Gem left: one more");
  assert.deepEqual(g.save.equipment.forge.crystals, { base: 3, common: 1.5 });
  assert.equal(g.forge.conversionsAfforded("base"), 0);
  assert.equal(g.forge.conversionsAfforded("base", true), 94, "Gems aside, the Mana pays for 94");
  const back = decode(JSON.stringify(g.save));
  assert.deepEqual(back.equipment.forge.crystals, { base: 3, common: 1.5 }, "it saves");
});

test("a boosted power: a percent stat's factor is multiplied by the crystal's, a flat stat that percent more of itself, only up to the crystal's rarity", () => {
  // STAIRS at level 11: Floor Heal (base, flat) 11, Silver Bonus (common, percent) 10, Stair Skip (uncommon) 2.
  const plain = powerBonus({ stairs: 11 }), base = powerBonus({ stairs: 11 }, { stairs: { rank: 0, percent: 10 } }), common = powerBonus({ stairs: 11 }, { stairs: { rank: 1, percent: 10 } });
  assert.deepEqual([plain.floorHeal, plain.silverBonus, plain.stairSkip], [11, 10, 2]);
  assert.deepEqual([base.floorHeal, base.silverBonus, base.stairSkip], [12.1, 10, 2]);
  assert.deepEqual([common.floorHeal, common.silverBonus, common.stairSkip], [12.1, 21, 2]);
});

test("spending: the same crystal adds its turns, a higher one replaces a lower one's, a lower one waits for a higher to run out", () => {
  const levels = { ...NO_CRYSTAL_LEVELS, unlocked: 3 };
  const held = { base: 5, common: 5, uncommon: 5 };
  const o = (id: "base" | "common" | "uncommon", count: number, boost?: { rarity: "base" | "common" | "uncommon"; turns: number }) => spendRefusal({ id, count, level: 15, held, boost, levels });
  assert.equal(o("base", 2), null);
  assert.equal(o("base", 6), "held");
  assert.equal(o("rare" as never, 1), "locked");
  assert.equal(spendRefusal({ id: "uncommon", count: 1, level: 10, held, boost: undefined, levels }), "level", "no uncommon levels yet");
  assert.equal(o("base", 1, { rarity: "common", turns: 5 }), "higher");
  assert.equal(o("uncommon", 1, { rarity: "common", turns: 5 }), null);
  assert.deepEqual(boostAfter({ rarity: "base", turns: 30 }, "base", 2, levels), { rarity: "base", turns: 430 });
  assert.deepEqual(boostAfter({ rarity: "base", turns: 30 }, "common", 1, levels), { rarity: "common", turns: 300 });
  assert.deepEqual(tickCrystals({ monster: { rarity: "base", turns: 2 }, door: { rarity: "base", turns: 1 }, key: { rarity: "base", turns: 9 } }, ["monster", "door"]),
    { monster: { rarity: "base", turns: 1 }, key: { rarity: "base", turns: 9 } }, "only held cards count down");
});

test("in a Tower climb a crystal on a card boosts its powers at once, its XP, and counts down a turn at a time, kept for the next climb", () => {
  const g = crystalGame();
  g.newRun({ seed: 7 });
  assert.equal(g.crystalsLive, true);
  assert.deepEqual(g.run.player.foeAttack, { monster: 15 });
  assert.equal(g.spendCrystals("monster", "base", 2), true);
  assert.deepEqual(g.save.cardCrystals.monster, { rarity: "base", turns: 400 });
  assert.equal(g.save.equipment.forge.crystals!.base, 48);
  assert.deepEqual(g.run.crystalBoosts, { monster: { rank: 0, percent: 6 } });
  assert.deepEqual(g.run.player.foeAttack, { monster: 21.9 }, "ENEMY's ATK +15% with +6%: 1.15 × 1.06");
  assert.equal(g.spendCrystals("monster", "uncommon", 1), false, "no uncommon levels at level 5");
  step(g);
  assert.equal(g.save.cardCrystals.monster?.turns, 399);
  const xp = g.save.cardXp.monster!;
  g.gainCardXp("monster", 100);
  assert.equal(g.save.cardXp.monster! - xp, 125, "Base: +25% card XP");
  // The next climb starts with what is left.
  const saved = decode(JSON.stringify(g.save));
  assert.deepEqual(saved.cardCrystals.monster, { rarity: "base", turns: 399 });
  const next = new Game(structuredClone(g.save));
  next.newRun({ seed: 9 });
  assert.deepEqual(next.run.crystalBoosts, { monster: { rank: 0, percent: 6 } });
});

test("a crystal's last turn takes its boost away", () => {
  const g = crystalGame();
  g.newRun({ seed: 7 });
  g.spendCrystals("monster", "base", 1);
  g.save.cardCrystals.monster!.turns = 1;
  step(g);
  assert.equal(g.save.cardCrystals.monster, undefined);
  assert.equal(g.run.crystalBoosts, undefined);
  assert.deepEqual(g.run.player.foeAttack, { monster: 15 });
});

test("crystals work only in a Tower climb: not in the forest, nor the Delve, nor without the Forge's Mana Crystals", () => {
  const g = crystalGame();
  g.newRun({ outside: true });
  assert.equal(g.crystalsLive, false, "the forest");
  g.save.cardCrystals.monster = { rarity: "base", turns: 50 };
  g.newRun({ seed: 7 });
  assert.ok(g.run.crystalBoosts);
  const xp = g.save.cardXp.monster!;
  g.mode = "delve";
  assert.equal(g.crystalsLive, false);
  g.gainCardXp("monster", 100);
  assert.equal(g.save.cardXp.monster! - xp, 100, "no XP bonus in the Delve");
  const locked = crystalGame(0);
  locked.newRun({ seed: 7 });
  assert.equal(locked.crystalsLive, false);
  assert.equal(locked.spendCrystals("monster", "base", 1), false);
});
