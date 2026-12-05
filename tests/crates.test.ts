import { test } from "node:test";
import assert from "node:assert/strict";
import { CRATE_FIRST_FLOOR, CRATE_FOOD } from "../src/crates.ts";
import { point } from "../src/entities.ts";
import { TOWER_START_X } from "../src/config.ts";
import { generateTowerFloor, geometryProblems } from "../src/tower/index.ts";
import { ENTRY } from "../src/tower/embedder.ts";
import { region } from "../src/delve/labyrinth.ts";
/** An equivalent floor: ten depths each (delve/labyrinth.ts). */
const floorOf = (depth: number) => Math.floor(depth / 10);
import { resolveStep } from "../src/step-effects.ts";
import { powerBonus, CARD_POWERS } from "../src/cards/powers.ts";
import { CARDS } from "../src/cards/cards.ts";
import { UPGRADES } from "../src/progression/upgrades.ts";
import { TREES } from "../src/progression/skill-trees.ts";
import { defaults } from "../src/save/save.ts";
import { Game } from "../src/state.ts";

const crates = (cells: Map<string, { kind: string }>) => [...cells].filter(([, t]) => t.kind === "crate").map(([k]) => k);

test("Tower floors hold two to four crates from floor 6, none before, never on the way in, and every floor stays valid", () => {
  for (const seed of [1, 77, 4242]) for (let room = 1; room <= 30; room++) {
    const { cells } = generateTowerFloor(seed, room);
    const found = crates(cells);
    if (room < CRATE_FIRST_FLOOR) assert.equal(found.length, 0, `floor ${room}`);
    else assert.ok(found.length >= 2 && found.length <= 4, `floor ${room}: ${found.length}`);
    assert.ok(!found.includes(point(TOWER_START_X, 0)) && !found.includes(point(...ENTRY)));
    assert.deepEqual(geometryProblems(cells), []);
  }
});

test("each Delve equivalent floor from 6 holds two to four crates, none before", () => {
  for (const area of [0, 1, 3]) {
    const r = region(9, area), byFloor = new Map<number, number>();
    for (const key of crates(r.cells)) {
      const f = floorOf(r.metadata.get(key)!.depth);
      byFloor.set(f, (byFloor.get(f) ?? 0) + 1);
    }
    for (let f = area * 10; f < area * 10 + 10; f++) {
      const n = byFloor.get(f) ?? 0;
      if (f < CRATE_FIRST_FLOOR) assert.equal(n, 0, `floor ${f}`);
      else assert.ok(n >= 2 && n <= 4, `floor ${f}: ${n}`);
    }
  }
});

test("a crate gives the hero Food, Stockpile adds to it, and Double and Triple Crate multiply it", () => {
  const hero = { x: 0, y: 0, hp: 10, maxHp: 10, attack: 1, defense: 0, keys: { yellow: 0, blue: 0, red: 0 } };
  const rules = { potionHeal: 100, percentPotion: 0, regen: 0 };
  const plain = resolveStep(hero, { kind: "crate" }, rules);
  assert.ok(!plain.blocked);
  assert.equal(plain.player.food, CRATE_FOOD);
  assert.equal(plain.food, 1);
  const rich = resolveStep({ ...hero, food: 2 }, { kind: "crate" }, { ...rules, crateFood: 1.5, crateTimes: 6 });
  assert.ok(!rich.blocked);
  assert.equal(rich.player.food, 11);
  assert.equal(hero.food, undefined, "resolving never changes the hero it was given");
});

test("CRATE: a 30-point Inspiration card after Heart Door, aiming at crates, its powers by rarity", () => {
  const row = UPGRADES.find((u) => u.id === "cardCrate")!;
  assert.deepEqual([row.card, row.base, row.max, row.currency], ["crate", 30, 1, "inspiration"]);
  const node = TREES.find((t) => t.id === "inspiration")!.nodes.find((n) => n.id === "cardCrate")!;
  assert.deepEqual(node.requires, ["cardHeartDoor"]);
  assert.equal(CARDS.crate.name, "Crate");
  assert.deepEqual(CARD_POWERS.crate!.map((p) => [p.rarity, p.name]), [
    ["base", "Stockpile"], ["common", "Treasure Crate"], ["uncommon", "Ore Crate"], ["rare", "Equipment Crate"],
    ["epic", "Gem Crate"], ["legendary", "Double Crate"], ["mythic", "Triple Crate"],
  ]);
  const top = powerBonus({ crate: 60 });
  assert.deepEqual([top.crateFood, top.crateGold, top.crateSupply, top.crateEquipment, top.crateGem, top.crateDouble, top.crateTriple], [6, 10, 2, 1, 10, 30, 20]);
});

/** A Delve run inside, a crate on the tile above the hero. */
function withCrate(hand?: { levels: number }) {
  const save = defaults();
  save.upgrades.breakthrough = 1;
  const g = new Game(save);
  g.switchMode("delve");
  if (hand) {
    g.run.hand = ["crate", "stairs"];
    g.run.handLevels = { crate: hand.levels };
  }
  const { x, y } = g.run.player;
  g.world.changes[`${x},${y + 1}`] = { kind: "crate" };
  return { g, at: { x, y: y + 1 } };
}

test("opening a crate in a run: Food for the run, the crate gone, and no card XP without CRATE held", () => {
  const { g, at } = withCrate();
  assert.ok(g.move(0, 1));
  assert.equal(g.run.player.food, 1);
  assert.equal(g.world.tile(at.x, at.y).kind, "floor");
  assert.equal(g.save.cardXp.crate ?? 0, 0);
});

test("with CRATE held, each crate opened gives it 1 XP, its powers raise the Food by its tile's own Double and Triple roll, and Treasure Crate pays Gold", () => {
  const { g, at } = withCrate({ levels: 60 });
  const times = g.crateRoll(at.x, at.y).times, gold = g.save.gold;
  assert.ok(g.move(0, 1));
  assert.equal(g.run.player.food, (CRATE_FOOD + 6) * times);
  assert.equal(g.save.cardXp.crate, 1);
  // 1 for opening it, as every item pays, then Treasure Crate's 1 Gold a level, whatever the floor.
  assert.equal(g.save.gold - gold, 1 + 10 * times);
});
