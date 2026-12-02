import { test } from "node:test";
import assert from "node:assert/strict";
import { assassinShare } from "../src/enemies/assassin.ts";
import { addVenom, mayBeVenomous, tickVenom, VENOM_TURNS, venomedRegen, venomousCells, venomousShare, VENOMOUS_TIER, venomPercent, venomTotal } from "../src/enemies/venomous.ts";
import { traitOdds } from "../src/enemies/odds.ts";
import { enemyTitle } from "../src/enemies/scaling.ts";
import { ENEMY_GOLD, VENOMOUS_GOLD } from "../src/economy/kill-pay.ts";
import { World } from "../src/delve/world.ts";
import { Game } from "../src/state.ts";
import { decode, defaults } from "../src/save/save.ts";
import { regenerate, regenerateShield, BASE_RULES } from "../src/step-effects.ts";
import { heroEffects, tileInfo } from "../src/ui/tile-info.ts";
import { contentsFrom, type ContentPainters } from "../src/render/boards/themed-board.ts";
import { RoomWorld } from "../src/tower/room-world.ts";
import type { Enemy, Player, Tile } from "../src/entities.ts";

const foe = (over: Partial<Enemy> = {}): Enemy => ({ name: "Golem", hp: 30, attack: 20, defense: 0, tier: 1, strength: "normal", ...over });

test("Venomous enemies come from the eighth tier, at the share Assassins have one tier below", () => {
  assert.equal(VENOMOUS_TIER, 8);
  for (const tier of [1, 6, 7]) assert.deepEqual([1, 500, 9000].map((f) => venomousShare(tier, f)), [0, 0, 0]);
  for (const tier of [8, 9]) for (const f of [1, 77, 3000]) assert.equal(venomousShare(tier, f), assassinShare(tier - 1, f));
  assert.ok(venomousShare(8, 1) > 0);
});

test("a venom stack takes 1% of Regen, and 1% more every 1,000 floors", () => {
  assert.equal(venomPercent(1), 1.001);
  assert.equal(venomPercent(1000), 2);
  assert.equal(venomPercent(2500), 3.5);
});

test("Tower VIII floors make their share of non-boss enemies Venomous, carrying their floor's venom", () => {
  let enemies = 0, venomous = 0, assassins = 0;
  for (const seed of [3, 41, 977])
    for (let room = 0; room < 60; room++) {
      for (const t of new RoomWorld(seed, room, {}, 0, 7).cells.values()) assert.ok(!(t.enemy ?? t.flyer)?.venomous, "none in the seventh tier");
      for (const t of new RoomWorld(seed, room, {}, 0, 8).cells.values()) {
        const e = t.enemy ?? t.flyer;
        if (!e) continue;
        if (mayBeVenomous(e)) enemies++;
        if (!e.venomous) continue;
        venomous++;
        assert.ok(mayBeVenomous(e), "never a boss or Greater Boss");
        assert.equal(e.venomous, venomPercent(room + 1));
        if (e.assassin) assassins++;
      }
    }
  const share = venomous / enemies, expected = venomousShare(8, 30) / 100_000;
  assert.ok(Math.abs(share - expected) < 0.04, `about ${expected}: ${share}`);
  assert.ok(assassins, "alongside the other attributes");
});

test("venom leaves the board alone below the eighth tier, and is fixed by the seed, floor and tile", () => {
  const cells = new Map<string, Tile>([["1,1", { kind: "enemy", enemy: foe() }]]);
  assert.equal(venomousCells(cells, 7, 7, () => 1), cells);
  assert.deepEqual(new RoomWorld(41, 7, {}, 0, 8).cells, new RoomWorld(41, 7, {}, 0, 8).cells);
});

test("Delve VIII has Venomous enemies too, Delve VII none", () => {
  const scan = (tier: number) => {
    const w = new World({ seed: 23, changes: {}, floor: 0, milestone: 0, tier, percentPotions: 0 } as never);
    let venomous = 0;
    for (let y = 0; y < 400; y++) for (let x = 0; x < w.width; x++) if ((w.tile(x, y).enemy ?? w.tile(x, y).flyer)?.venomous) venomous++;
    return venomous;
  };
  assert.equal(scan(7), 0);
  assert.ok(scan(8) > 0);
});

test("Venomous says so before its strength, and the enemy stats box lists it from the eighth tier", () => {
  assert.equal(enemyTitle({ name: "Bat", strength: "strong", venomous: 1 }, true), "Venomous Strong Bat");
  assert.equal(enemyTitle({ name: "Bat", strength: "elite", armored: true, assassin: { chance: 10, factor: 2 }, venomous: 1 }, true), "Armored Assassin Venomous Elite Bat");
  assert.equal(traitOdds(7, 0).some((r) => r.trait === "venomous"), false);
  assert.equal(traitOdds(8, 0).find((r) => r.trait === "venomous")!.chance, venomousShare(8, 1) / 1000);
});

test("stacks add up, share an entry when alike, wear off a turn at a time, and research cuts new ones", () => {
  let stacks = addVenom(undefined, 1, 3);
  assert.deepEqual(stacks, [{ percent: 1, turns: VENOM_TURNS, count: 3 }]);
  stacks = addVenom(stacks, 1, 2);
  assert.deepEqual(stacks, [{ percent: 1, turns: 200, count: 5 }], "alike stacks merge");
  stacks = tickVenom(stacks);
  stacks = addVenom(stacks, 2, 1);
  assert.deepEqual(venomTotal(stacks), { count: 6, percent: 7, turns: (199 * 5 + 200) / 6 });
  assert.deepEqual(addVenom([], 2, 1, { effect: 75, duration: 75 }), [{ percent: 0.5, turns: 50, count: 1 }]);
  assert.deepEqual(tickVenom([{ percent: 1, turns: 1, count: 4 }, { percent: 1, turns: 2, count: 1 }]), [{ percent: 1, turns: 1, count: 1 }]);
});

test("venom cuts Regen by its percent, past nothing into a loss that never fells the hero", () => {
  assert.equal(venomedRegen(10, undefined), 10);
  assert.equal(venomedRegen(10, [{ percent: 1, turns: 9, count: 5 }]), 9.5, "5 stacks of 1%: 95%");
  assert.equal(venomedRegen(10, [{ percent: 1.5, turns: 9, count: 100 }]), -5);
  const rules = { ...BASE_RULES, regen: -5 };
  assert.equal(regenerate(20, 100, rules), 15);
  assert.equal(regenerate(3, 100, rules), 1);
  assert.equal(regenerate(1, 100, rules), 1);
  assert.equal(regenerate(0, 100, rules), 0);
  assert.equal(regenerate(120, 100, rules), 115, "drains Overheal too");
  // Shield Regen is its share of the venomed Regen, and never drains.
  assert.equal(regenerateShield(10, 100, { ...BASE_RULES, regen: 9.5, shieldRegen: 100 }), 19.5);
  assert.equal(regenerateShield(10, 100, rules.regen < 0 ? { ...rules, shieldRegen: 100 } : rules), 10);
});

/** A Game whose hero stands at (0, 0) beside `enemy` at (1, 0). */
function beside(enemy: Enemy, player: Partial<Player>) {
  const g = new Game(defaults());
  g.save.themes = [];
  const w = g.world as RoomWorld;
  w.cells = new Map();
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) w.cells.set(`${x},${y}`, { kind: "floor" });
  w.cells.set("1,0", { kind: "enemy", enemy });
  Object.assign(g.run.player, { x: 0, y: 0, ...player });
  return g;
}

test("each strike of a Venomous enemy poisons the hero, even one that takes no HP, and pays 1 Gold more", () => {
  // Three strikes to fell it, two replies, all stopped by DEF.
  const g = beside(foe({ strength: "strong", attack: 5, venomous: 1 }), { attack: 10, defense: 50, hp: 50, maxHp: 50 });
  assert.ok(g.move(1, 0));
  assert.equal(g.run.player.hp, 50, "no HP lost");
  assert.deepEqual(g.run.venom, [{ percent: 1, turns: VENOM_TURNS - 1, count: 2 }], "a turn has passed");
  assert.equal(g.venomShown?.count, 2);
  assert.equal(VENOMOUS_GOLD, 1);
  assert.equal(g.save.gold, ENEMY_GOLD.strong + 1);
  const plain = beside(foe({ attack: 5 }), { attack: 10, defense: 50, hp: 50, maxHp: 50 });
  plain.move(1, 0);
  assert.equal(plain.run.venom, undefined);
});

test("research cuts each new stack, and the stacks wear off", () => {
  const g = beside(foe({ attack: 5, venomous: 2 }), { attack: 10, defense: 50, hp: 50, maxHp: 50 });
  g.save.archives.levels.venomEffect = 50;
  g.save.archives.levels.venomDuration = 75;
  g.move(1, 0);
  assert.deepEqual(g.run.venom, [{ percent: 1, turns: 49, count: 2 }]);
  for (let i = 0; i < 48; i++) assert.ok(g.move(0, i % 2 ? -1 : 1));
  assert.deepEqual(g.run.venom, [{ percent: 1, turns: 1, count: 2 }]);
  g.move(0, 1);
  assert.equal(g.run.venom, undefined, "all worn off");
});

test("venom cuts the step's Regen, and drains HP once it passes 100%", () => {
  const g = beside(foe(), { hp: 50, maxHp: 100, regen: 10 });
  assert.equal(g.stepRules.regen, 10);
  g.run.venom = [{ percent: 1, turns: 9, count: 5 }];
  assert.equal(g.stepRules.regen, 9.5);
  g.run.venom = [{ percent: 3, turns: 9, count: 50 }];
  assert.equal(g.stepRules.regen, -5);
  assert.ok(g.move(0, 1));
  assert.equal(g.run.player.hp, 45);
});

test("a run's venom stacks survive a reload, and malformed ones are dropped", () => {
  const save = new Game(defaults()).save, run = save.tower.run!;
  const reload = () => (decode(JSON.stringify(save)).tower.run as { venom?: unknown }).venom;
  run.venom = [{ percent: 1.5, turns: 12, count: 3 }];
  assert.deepEqual(reload(), [{ percent: 1.5, turns: 12, count: 3 }]);
  run.venom = [{ percent: 1, turns: 0, count: 3 }];
  assert.equal(reload(), undefined);
});

test("tapping the hero lists its buffs and debuffs, one row each", () => {
  assert.deepEqual(heroEffects({}), []);
  assert.deepEqual(heroEffects({ venom: [{ percent: 1, turns: 199, count: 1 }] }), ["Venom: −1% Regen · 199 turns"]);
  assert.deepEqual(heroEffects({ boosts: { attack: { amount: 12, turns: 30 } }, venom: [{ percent: 1, turns: 100, count: 3 }, { percent: 2, turns: 200, count: 1 }] }),
    ["Vanguard Banner: +12 ATK · 30 turns", "Venom ×4: −5% Regen · 125 turns avg"]);
  const g = beside(foe(), {});
  g.run.outside = false;
  assert.deepEqual(tileInfo(g, 0, 0), { color: "#c7cedb", title: "Hero", body: "No active effects." });
  g.run.venom = [{ percent: 1, turns: 50, count: 2 }];
  assert.equal(tileInfo(g, 0, 0).body, "Venom ×2: −2% Regen · 50 turns avg");
});

test("every Game theme's board wears the droplet, over the enemy's own art", () => {
  const drew: string[] = [];
  const canvas = { fillRect: () => drew.push("mark") } as unknown as CanvasRenderingContext2D;
  const painters = { enemy: () => drew.push("enemy") } as unknown as ContentPainters;
  contentsFrom(painters)(canvas, { kind: "enemy", enemy: foe({ venomous: 1 }) }, 0, 0, 0);
  assert.equal(drew[0], "enemy");
  assert.ok(drew.length > 2 && drew.slice(1).every((d) => d === "mark"));
});
