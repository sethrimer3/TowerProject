import { test } from "node:test";
import assert from "node:assert/strict";
import { assassinCritCut } from "../src/enemies/assassin.ts";
import { RESEARCH, researched } from "../src/progression/archives.ts";
import { CHECKPOINTS, unlockAt, UNLOCK_NAMES } from "../src/goals.ts";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { volleyTurn, type VolleyTurn } from "../src/volley.ts";
import { foeShotCost } from "../src/enemies/ranged.ts";
import type { Enemy, Player, Tile } from "../src/entities.ts";

test("Tower VII's, VIII's and IX's floor 40 Goals open the Assassin, Venomous and Snare research", () => {
  assert.deepEqual(unlockAt("assassinResearch"), { tower: 7, floor: 40 });
  assert.deepEqual(unlockAt("venomResearch"), { tower: 8, floor: 40 });
  assert.equal(UNLOCK_NAMES.assassinResearch, "Assassin Critical Reduction");
  assert.equal(UNLOCK_NAMES.venomResearch, "Venomous Debuff Reduction");
  assert.deepEqual(unlockAt("snareResearch"), { tower: 9, floor: 40 });
  assert.equal(UNLOCK_NAMES.snareResearch, "Snare Debuff Reduction");
  assert.ok(CHECKPOINTS[7]!.some((c) => c.floor === 40 && c.reward.kind === "unlock"));
  for (const id of ["assassinCritChance", "assassinCritFactor"] as const) assert.ok(RESEARCH[id].requires.some((r) => "goalUnlock" in r && r.goalUnlock === "assassinResearch"));
  for (const id of ["venomEffect", "venomDuration"] as const) assert.ok(RESEARCH[id].requires.some((r) => "goalUnlock" in r && r.goalUnlock === "venomResearch"));
  for (const id of ["snareChance", "snareDuration"] as const) assert.ok(RESEARCH[id].requires.some((r) => "goalUnlock" in r && r.goalUnlock === "snareResearch"));
});

test("each has 75 levels of 1% on Critical Chance's hours, the Assassin's at 100 times its Gold, Venomous at 3 times the Assassin's and Snare at twice Venomous", () => {
  const crit = RESEARCH.critChance.levels;
  for (const id of ["assassinCritChance", "assassinCritFactor", "venomEffect", "venomDuration", "snareChance", "snareDuration"] as const) {
    const levels = RESEARCH[id].levels, times = id.startsWith("venom") ? 300 : id.startsWith("snare") ? 600 : 100;
    assert.equal(levels.length, 75);
    levels.forEach((level, i) => {
      assert.equal(level.hours, crit[i]!.hours);
      assert.equal(level.gold, crit[i]!.gold * times);
      assert.equal(level.effect.value, 1);
    });
  }
  const a = defaults().archives;
  a.levels = { assassinCritChance: 75, assassinCritFactor: 75, venomEffect: 75, venomDuration: 75, snareChance: 75, snareDuration: 75 };
  for (const target of ["assassinCritChanceCut", "assassinCritFactorCut", "venomEffectCut", "venomDurationCut", "snareChanceCut", "snareDurationCut"] as const) assert.equal(researched(a, target), 75);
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

test("a Ranged Assassin's shots may be critical, cut by the research like its strikes", () => {
  const shoot = (assassin?: { chance: number; factor: number }, assassinCut?: { chance: number; factor: number }) => {
    const shooter: Enemy = { name: "Archer", hp: 50, attack: 7, defense: 0, tier: 3, strength: "normal", ranged: true, ...(assassin ? { assassin } : {}) };
    const tiles = new Map<string, Tile>([["1,0", { kind: "enemy", enemy: shooter }]]);
    const board = { tile: (x: number, y: number): Tile => tiles.get(`${x},${y}`) ?? { kind: "floor" }, clear: () => {}, wound: () => {} };
    const hero = { x: 0, y: 0, hp: 100, maxHp: 100, attack: 1, defense: 2, keys: { yellow: 0, blue: 0, red: 0 } } as Player;
    const out = volleyTurn({ board, wrap: 0, floorOf: () => 1, hero, seed: 7, volleys: { turn: 1, foes: { "1,0": foeShotCost(1) } }, archer: false, ranks: defaults(), ...(assassinCut ? { assassinCut } : {}) } as unknown as VolleyTurn);
    return out.shots.filter((s) => s.by === "enemy").map((s) => [s.damage, s.crit ?? 0]);
  };
  assert.deepEqual(shoot(), [[5, 0]], "7 ATK less 2 DEF");
  assert.deepEqual(shoot({ chance: 0, factor: 3 }), [[5, 0]]);
  assert.deepEqual(shoot({ chance: 100, factor: 3 }), [[15, 1]], "past DEF, ×3");
  assert.deepEqual(shoot({ chance: 100, factor: 3 }, { chance: 0, factor: 75 }), [[7.5, 1]], "×1.5 with 75 levels of Factor");
  assert.deepEqual(shoot({ chance: 200, factor: 3 }), [[25, 2]], "a chance past 100% crits more than once");
});
