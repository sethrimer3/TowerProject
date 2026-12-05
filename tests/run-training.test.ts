import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/state.ts";
import { decode, defaults } from "../src/save/save.ts";
import { LIMIT_BREAKS, TRAINING, trained, trainedAmount, trainingDef } from "../src/progression/training.ts";
import { xpForLevel, levelForXp } from "../src/progression/xp.ts";

import { ranksInRun, runTrainingOffer, runTrainingValue, silverPrice } from "../src/progression/run-training.ts";
import type { RoomWorld } from "../src/tower/room-world.ts";

/** A Tower run inside on an open 5×5 floor, with undo, On the Job and `silver` to spend. */
function arena(silver: number, edit?: (g: Game) => void) {
  const g = new Game(defaults());
  g.save.upgrades.onTheJob = 1;
  g.save.xp = xpForLevel(10);
  edit?.(g);
  const w = g.world as RoomWorld;
  w.cells = new Map();
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) w.cells.set(`${x},${y}`, { kind: "floor" });
  w.cells.set("4,4", { kind: "stairs" });
  g.run.player.x = 0;
  g.run.player.y = 0;
  g.run.silver = silver;
  return g;
}

test("Silver prices start at the row's base and rise by a step plus the ranks bought, the step growing every five", () => {
  const prices = (id: Parameters<typeof silverPrice>[0], n: number) => Array.from({ length: n }, (_, k) => silverPrice(id, k));
  // Max HP and Shroud from 3: +1+N for five ranks, then +3+N, then +5+N.
  assert.deepEqual(prices("hp", 12), [3, 5, 8, 12, 17, 23, 32, 42, 53, 65, 78, 94]);
  assert.deepEqual(prices("shroud", 12), prices("hp", 12));
  // +1+N for five ranks, then +4+N, then +7+N.
  assert.deepEqual(prices("attack", 17), [5, 7, 10, 14, 19, 25, 35, 46, 58, 71, 85, 103, 122, 142, 163, 185, 211]);
  // +2+N, then +5+N, then +8+N.
  assert.deepEqual(prices("floorGold", 12), [10, 13, 17, 22, 28, 35, 46, 58, 71, 85, 100, 119]);
  // +4+N, then +8+N, then +12+N.
  assert.deepEqual(prices("potion", 12), [20, 25, 31, 38, 46, 55, 69, 84, 100, 117, 135, 158]);
  // Revive: 100 × n × (1 + ((n − 1) / 6.4)³), about tenfold every few ranks early on.
  assert.deepEqual(prices("revive", 13), [100, 201, 310, 442, 623, 887, 1277, 1847, 2658, 3781, 5297, 7293, 9870]);
  assert.deepEqual([23, 41].map((n) => silverPrice("revive", n - 1)), [95724, 1005077]);
  // Attack Range from 50 and Attack Speed from 30, cubic: about 1,000 by the 12th rank.
  assert.deepEqual([1, 12, 36, 78].map((n) => silverPrice("attackRange", n - 1)), [50, 1165, 8573, 64075]);
  assert.deepEqual([1, 12, 34, 92].map((n) => silverPrice("attackSpeed", n - 1)), [30, 1166, 8870, 116464]);
  for (const row of TRAINING) {
    const schedule = trainingDef(row.id).silver, base = "prices" in schedule ? schedule.prices[0] : schedule.base;
    assert.ok([3, 5, 10, 12, 20, 30, 40, 50, 60, 75, 100, 120, 150, 240, 300, 450, 1000].includes(base), `${row.id} starts at 3, 5, 10, 12, 20, 30, 40, 50, 60, 75, 100, 120, 150, 240, 300, 450 or 1,000`);
    let last = 0;
    for (let k = 0; k < Math.min(1000, row.max); k++) {
      const price = silverPrice(row.id, k);
      assert.ok(Number.isInteger(price) && price > last, "each rank dearer than the last, in whole Silver");
      last = price;
    }
  }
  assert.ok(trainingDef("hp").silver.base < trainingDef("floorGold").silver.base, "Max HP costs least");
});

test("training for the run spends Silver and raises the stat at once", () => {
  const g = arena(100);
  const attack = g.run.player.attack, level = levelForXp(g.save.xp), row = TRAINING.find((t) => t.id === "attack")!;
  assert.ok(g.trainInRun("attack"));
  assert.equal(g.silver, 95);
  assert.equal(g.run.player.attack, attack + trained(row, 1, level));
  assert.equal(g.run.loadout!.attack, g.run.player.attack);
  assert.equal(runTrainingOffer(g.save, g.run, "attack").level, 1);
  assert.equal(runTrainingOffer(g.save, g.run, "attack").price, 7, "the next costs more");
  assert.equal(g.save.training.attack, 0, "the hero's own training is untouched");
});

test("maximum HP bought for the run comes with the HP to fill it", () => {
  const g = arena(100);
  g.run.player.hp = 50;
  const max = g.run.player.maxHp;
  assert.ok(g.trainInRun("hp"));
  const gain = g.run.player.maxHp - max;
  assert.ok(gain > 0);
  assert.equal(g.run.player.hp, 50 + gain);
  assert.equal(runTrainingValue(g.save, g.run, "hp").value, Math.floor(g.run.player.maxHp), "shown whole");
});

test("training for the run is refused without On the Job", () => {
  const g = arena(100, (g) => (g.save.upgrades.onTheJob = 0));
  assert.equal(g.trainsOnTheJob, false);
  assert.equal(g.trainInRun("attack"), false, "On the Job not owned");
  assert.equal(g.run.silver, 100);
  g.save.upgrades.onTheJob = 1;
  assert.ok(g.trainInRun("attack"));
});

test("training for the run is refused without the Silver or its upgrade, and in the forest", () => {
  const g = arena(4);
  assert.equal(g.trainInRun("attack"), false, "5 Silver needed");
  assert.equal(g.trainInRun("shroud"), false, "Shroud not owned");
  g.run.silver = 1000;
  g.save.upgrades.shroud = 1;
  assert.ok(g.trainInRun("shroud"));
  g.newRun({ outside: true });
  g.run.silver = 1000;
  assert.equal(g.trainInRun("attack"), false, "not before the run goes inside");
});

test("a row reaches no higher in a run than its most on the Training tab, or the cap without one", () => {
  const g = arena(0, (g) => {
    g.save.upgrades.recovery = 1;
    g.save.upgrades.findPotion = 1;
    g.save.training.findPotion = 71;
  });
  g.save.settings.freePurchases = true;
  assert.ok(g.trainInRun("findPotion"));
  assert.equal(runTrainingOffer(g.save, g.run, "findPotion").maxed, true);
  assert.equal(g.trainInRun("findPotion"), false, "72 is Find Potion's most");
  assert.equal(g.run.percentPotions, 2000, "the run's potions at once");
  assert.equal((g.world as RoomWorld).percentPotions, 2000, "on the floor stood on too");
  for (const id of LIMIT_BREAKS) g.save.upgrades[id] = 1;
  g.save.upgrades.advancedTraining = g.save.upgrades.esotericTraining = 1;
  g.save.training.hp = 5999;
  assert.ok(g.trainInRun("hp"));
  assert.equal(g.trainInRun("hp"), false, "6,000 is Max HP's most, with every Limit Break");
  g.save.upgrades.shroud = 1;
  g.save.training.shroud = 4999;
  assert.ok(g.trainInRun("shroud"));
  assert.equal(g.trainInRun("shroud"), false, "5,000 is Shroud's most");
  assert.ok(TRAINING.every((t) => Number.isInteger(t.max) && t.max > 0), "every row has its most");
});

test("the hero's own ranks raise where a run starts, at the same Silver prices", () => {
  const g = arena(100, (g) => { g.save.upgrades.revive = 1; g.save.training.revive = 10; });
  assert.deepEqual(runTrainingOffer(g.save, g.run, "revive").price, trainingDef("revive").silver.base);
  assert.equal(runTrainingOffer(g.save, g.run, "revive").level, 10);
  assert.ok(g.trainInRun("revive"));
  assert.equal(ranksInRun(g.save, g.run).revive, 11);
  assert.equal(runTrainingValue(g.save, g.run, "revive").value, trainedAmount({ upgrades: g.save.upgrades, training: { ...g.save.training, revive: 11 } }, "revive") / 100);
});

test("training for the run ends with the run, and a save keeps it while the run lasts", () => {
  const g = arena(100);
  assert.ok(g.trainInRun("defense"));
  assert.deepEqual(decode(JSON.stringify(g.save)).tower.run!.training, { defense: 1 });
  const bad = JSON.parse(JSON.stringify(g.save));
  bad.tower.run.training = { defense: -1 };
  assert.equal(decode(JSON.stringify(bad)).tower.run!.training, undefined, "a malformed record is dropped");
  g.finish("Ended");
  assert.equal(g.run.training, undefined);
  assert.equal(runTrainingOffer(g.save, g.run, "defense").level, 0);
});

test("training bought while a fight plays out counts in it from the next strike", () => {
  const g = arena(1e6);
  g.fights.playsFights = true;
  g.save.settings.fightAnimation = true;
  const w = g.world as RoomWorld;
  // Five hits to fell it; its four strikes back (8, 9, 10, 11) fell a hero of 20 HP.
  w.cells.set("1,0", { kind: "enemy", enemy: { name: "Brute", hp: 50, attack: 8, defense: 0, tier: 0, strength: "normal" } });
  Object.assign(g.run.player, { attack: 10, defense: 0, hp: 20, maxHp: 20 });
  delete g.run.player.shroud;
  assert.ok(g.move(1, 0));
  const fight = g.fights.encounter!;
  assert.ok(fight && !fight.outcome.combat!.survivable, "lethal as it stands");
  const first = fight.bout.strikes[0]!;
  // Max HP until the fight is won: each rank raises the HP left as well.
  let bought = 0;
  while (!fight.outcome.combat!.survivable && bought < 50) assert.ok(g.trainInRun("hp")), bought++;
  assert.ok(fight.outcome.combat!.survivable && bought > 0);
  assert.equal(g.fights.encounter, fight, "the same fight plays on");
  assert.equal(fight.bout.strikes[0], first, "the strike already swung stands");
  const atk = g.run.player.attack;
  assert.ok(g.trainInRun("attack"));
  assert.ok(g.run.player.attack > atk);
  const hits = fight.bout.strikes.filter((s) => s.by === "hero").map((s) => s.damage);
  assert.equal(hits[0], 10);
  assert.ok(hits.slice(1).every((d) => d === g.run.player.attack), "later strikes hit with the ATK bought");
  const end = fight.bout.strikes.filter((s) => s.by === "enemy").at(-1)!.hp;
  const maxHp = g.run.player.maxHp, attack = g.run.player.attack;
  assert.ok(g.fights.finish());
  assert.ok(!g.fallen, "the training won the fight");
  assert.equal(g.run.player.hp, end);
  assert.deepEqual([g.run.player.maxHp, g.run.player.attack], [maxHp, attack], "the stats bought are kept once it counts");
  assert.equal(g.run.kills, 1);
});

test("ranks bought with points at a row's cap take the run's Silver ranks past it off, no Silver back", () => {
  const row = TRAINING.find((t) => t.id === "attack")!;
  const g = arena(1000, (g) => {
    g.save.xp = xpForLevel(300);
    g.save.training.attack = row.max - 2;
  });
  assert.ok(g.trainInRun("attack") && g.trainInRun("attack"));
  assert.equal(runTrainingOffer(g.save, g.run, "attack").level, row.max, "at its cap");
  const attack = g.run.player.attack, silver = g.silver;
  assert.ok(g.training.train("attack"));
  assert.equal(g.save.training.attack, row.max - 1, "the hero's own rank rises");
  assert.equal(g.run.training?.attack, 1, "one Silver rank comes off");
  assert.equal(runTrainingOffer(g.save, g.run, "attack").level, row.max, "the run stays at the cap, not past it");
  assert.equal(g.silver, silver, "no Silver back");
  assert.equal(g.run.player.attack, attack, "the hero keeps the cap's ATK");
  assert.ok(g.training.train("attack"));
  assert.equal(g.run.training?.attack, undefined, "the last Silver rank comes off");
  assert.equal(runTrainingOffer(g.save, g.run, "attack").level, row.max);
  assert.equal(g.run.player.attack, attack);
});
