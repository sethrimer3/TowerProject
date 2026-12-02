import { test } from "node:test";
import assert from "node:assert/strict";
import { assassinCritCut } from "../src/enemies/assassin.ts";
import { RESEARCH, researched } from "../src/progression/archives.ts";
import { CHECKPOINTS, unlockAt, UNLOCK_NAMES } from "../src/goals.ts";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";

test("Tower VII's and Tower VIII's floor 40 Goals open the Assassin and Venomous research", () => {
  assert.deepEqual(unlockAt("assassinResearch"), { tower: 7, floor: 40 });
  assert.deepEqual(unlockAt("venomResearch"), { tower: 8, floor: 40 });
  assert.equal(UNLOCK_NAMES.assassinResearch, "Assassin Critical Reduction");
  assert.equal(UNLOCK_NAMES.venomResearch, "Venomous Debuff Reduction");
  assert.ok(CHECKPOINTS[7]!.some((c) => c.floor === 40 && c.reward.kind === "unlock"));
  for (const id of ["assassinCritChance", "assassinCritFactor"] as const) assert.ok(RESEARCH[id].requires.some((r) => "goalUnlock" in r && r.goalUnlock === "assassinResearch"));
  for (const id of ["venomEffect", "venomDuration"] as const) assert.ok(RESEARCH[id].requires.some((r) => "goalUnlock" in r && r.goalUnlock === "venomResearch"));
});

test("each has 75 levels of 1% on Critical Chance's hours, the Assassin's at 100 times its Gold and Venomous at 3 times the Assassin's", () => {
  const crit = RESEARCH.critChance.levels;
  for (const id of ["assassinCritChance", "assassinCritFactor", "venomEffect", "venomDuration"] as const) {
    const levels = RESEARCH[id].levels, times = id.startsWith("venom") ? 300 : 100;
    assert.equal(levels.length, 75);
    levels.forEach((level, i) => {
      assert.equal(level.hours, crit[i]!.hours);
      assert.equal(level.gold, crit[i]!.gold * times);
      assert.equal(level.effect.value, 1);
    });
  }
  const a = defaults().archives;
  a.levels = { assassinCritChance: 75, assassinCritFactor: 75, venomEffect: 75, venomDuration: 75 };
  for (const target of ["assassinCritChanceCut", "assassinCritFactorCut", "venomEffectCut", "venomDurationCut"] as const) assert.equal(researched(a, target), 75);
});

test("the Assassin research cuts its chance, and what its multiplier adds past ×1", () => {
  const rule = { chance: 20, factor: 3 };
  assert.equal(assassinCritCut(rule, { chance: 0, factor: 0 }), rule);
  assert.deepEqual(assassinCritCut(rule, { chance: 75, factor: 75 }), { chance: 5, factor: 1.5 });
  assert.deepEqual(assassinCritCut(rule, { chance: 10, factor: 0 }), { chance: 18, factor: 3 });
});

test("a fight against an Assassin crits by less with the research done", () => {
  const fight = (levels: number) => {
    const g = new Game(defaults());
    g.save.themes = [];
    g.save.archives.levels = { assassinCritChance: 0, assassinCritFactor: levels };
    const w = g.world as import("../src/tower/room-world.ts").RoomWorld;
    w.cells = new Map();
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) w.cells.set(`${x},${y}`, { kind: "floor" });
    w.cells.set("1,0", { kind: "enemy", enemy: { name: "Golem", hp: 30, attack: 20, defense: 0, tier: 1, strength: "normal", assassin: { chance: 100, factor: 3 } } });
    Object.assign(g.run.player, { x: 0, y: 0, attack: 10, defense: 0, hp: 500, maxHp: 500 });
    assert.deepEqual(g.assassinCut, { chance: 0, factor: levels });
    g.move(1, 0);
    return 500 - g.run.player.hp;
  };
  // Two replies, every strike a crit: 20 and 21 ATK × 3, or × 1.5 with 75 levels.
  assert.equal(fight(0), 123);
  assert.equal(fight(75), 61.5);
});
