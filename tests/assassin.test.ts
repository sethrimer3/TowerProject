import { test } from "node:test";
import assert from "node:assert/strict";
import { bout, predict, summarize, type FoeCrits } from "../src/combat.ts";
import { armoredShare } from "../src/enemies/armored.ts";
import { ASSASSIN_TIER, assassinCells, assassinCrit, assassinShare, mayBeAssassin } from "../src/enemies/assassin.ts";
import { TOWER_ZONE_ENEMIES } from "../src/enemies/legacy-roster.ts";
import { traitOdds } from "../src/enemies/odds.ts";
import { enemyTitle } from "../src/enemies/scaling.ts";
import { ASSASSIN_GOLD, ENEMY_GOLD } from "../src/economy/kill-pay.ts";
import { World } from "../src/delve/world.ts";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { contentsFrom, type ContentPainters } from "../src/render/boards/themed-board.ts";
import { kitEnemy } from "../src/sprites/kit.ts";
import { RoomWorld } from "../src/tower/room-world.ts";
import type { Enemy, Player, Tile } from "../src/entities.ts";

const foe = (over: Partial<Enemy> = {}): Enemy => ({ name: "Golem", hp: 30, attack: 20, defense: 0, tier: 1, strength: "normal", ...over });
const hero = (over: Partial<Player> = {}): Player => ({ x: 0, y: 0, hp: 1000, maxHp: 1000, attack: 10, defense: 0, keys: { yellow: 0, blue: 0, red: 0 }, ...over }) as Player;
/** Every enemy strike critical, once, at `factor`. */
const always = (factor: number): FoeCrits => ({ factor, applications: () => 1 });

test("Assassins come from the seventh tier, at the share Armored has one tier below", () => {
  assert.equal(ASSASSIN_TIER, 7);
  for (const tier of [1, 3, 6]) assert.deepEqual([1, 500, 9000].map((f) => assassinShare(tier, f)), [0, 0, 0]);
  assert.equal(assassinShare(7, 1), 12_750, "12.75% on Tower VII's floor 1");
  for (const tier of [7, 8, 10]) for (const f of [1, 77, 3000]) assert.equal(assassinShare(tier, f), armoredShare(tier - 1, f));
});

test("an Assassin's crit chance grows 10% and its multiplier ×1 every 1,000 floors", () => {
  assert.deepEqual(assassinCrit(1), { chance: 10.01, factor: 2.001 });
  assert.deepEqual(assassinCrit(1000), { chance: 20, factor: 3 });
  assert.deepEqual(assassinCrit(2000), { chance: 30, factor: 4 });
  assert.deepEqual(assassinCrit(500), { chance: 15, factor: 2.5 });
});

test("Tower VII floors make about 12.75% of their non-boss enemies Assassins, carrying their floor's crits, and never a boss", () => {
  let enemies = 0, assassins = 0, armored = 0;
  for (const seed of [3, 41, 977])
    for (let room = 0; room < 60; room++) {
      for (const t of new RoomWorld(seed, room, {}, 0, 6).cells.values()) assert.ok(!(t.enemy ?? t.flyer)?.assassin, "none in the sixth tier");
      for (const t of new RoomWorld(seed, room, {}, 0, 7).cells.values()) {
        const e = t.enemy ?? t.flyer;
        if (!e) continue;
        if (mayBeAssassin(e)) enemies++;
        if (!e.assassin) continue;
        assassins++;
        assert.ok(mayBeAssassin(e), "never a boss or Greater Boss");
        assert.deepEqual(e.assassin, assassinCrit(room + 1));
        if (e.armored) armored++;
      }
    }
  const share = assassins / enemies;
  assert.ok(share > 0.105 && share < 0.15, `about 12.75% Assassins: ${share}`);
  assert.ok(armored, "alongside the other attributes");
});

test("assassins leave the board alone below the seventh tier, and are fixed by the seed, floor and tile", () => {
  const cells = new Map<string, Tile>([["1,1", { kind: "enemy", enemy: foe() }]]);
  assert.equal(assassinCells(cells, 6, 7, () => 1), cells);
  assert.deepEqual(new RoomWorld(41, 7, {}, 0, 7).cells, new RoomWorld(41, 7, {}, 0, 7).cells);
});

test("Delve VII has Assassins too, Delve VI none", () => {
  const scan = (tier: number) => {
    const w = new World({ seed: 23, changes: {}, floor: 0, milestone: 0, tier, percentPotions: 0 } as never);
    let enemies = 0, assassins = 0;
    for (let y = 0; y < 400; y++)
      for (let x = 0; x < w.width; x++) {
        const t = w.tile(x, y), e = t.enemy ?? t.flyer;
        if (e && mayBeAssassin(e)) (enemies++, e.assassin && assassins++);
      }
    return { enemies, assassins };
  };
  assert.equal(scan(6).assassins, 0);
  const { enemies, assassins } = scan(7);
  assert.ok(enemies > 50 && assassins / enemies > 0.05 && assassins / enemies < 0.22, `${assassins} of ${enemies}`);
});

test("Assassin says so before its strength, and the old Assassin is a Rogue in its art", () => {
  const crit = assassinCrit(1);
  assert.equal(enemyTitle({ name: "Bat", strength: "strong", assassin: crit }, true), "Assassin Strong Bat");
  assert.equal(enemyTitle({ name: "Bat", strength: "elite", fast: true, armored: true, assassin: crit }, true), "Fast Armored Assassin Elite Bat");
  assert.ok(!TOWER_ZONE_ENEMIES.flat().some((d) => d.name === "Assassin"));
  assert.equal(kitEnemy("Rogue"), "enemy-assassin");
});

test("a critical strike multiplies the damage past DEF, before the parry and the shroud", () => {
  const enemy = foe({ attack: 30, hp: 1000 }), plain = bout(hero({ defense: 10 }), enemy), crit = bout(hero({ defense: 10 }), enemy, undefined, undefined, undefined, 0, always(3));
  const first = (b: typeof plain) => b.strikes.find((s) => s.by === "enemy")!;
  assert.equal(first(plain).damage, 20);
  assert.equal(first(crit).damage, 60, "(30 − 10) × 3");
  assert.equal(first(crit).crit, 1);
  assert.equal(first(plain).crit, undefined);
  assert.equal(first(bout(hero({ defense: 10, parry: 50 }), enemy, undefined, undefined, undefined, 0, always(3))).damage, 30, "parried after");
  const shrouded = first(bout(hero({ defense: 10, shroud: 50 }), enemy, undefined, undefined, undefined, 0, always(3)));
  assert.deepEqual([shrouded.shrouded, shrouded.damage], [50, 10], "the shroud takes what it can of the whole crit");
  assert.equal(first(bout(hero({ defense: 40 }), enemy, undefined, undefined, undefined, 0, always(3))).damage, 0, "nothing past DEF stays nothing");
});

test("a strike lands as many applications as it rolls", () => {
  const two: FoeCrits = { factor: 3, applications: () => 2 };
  assert.equal(bout(hero(), foe({ hp: 1000 }), undefined, undefined, undefined, 0, two).strikes.find((s) => s.by === "enemy")!.damage, 100, "20 × (1 + 2 × 2)");
});

test("predictions leave an Assassin's crits out, and summary rounds count them", () => {
  const enemy = foe({ assassin: { chance: 100, factor: 2 } });
  assert.equal(predict(hero(), enemy).damage, predict(hero(), foe()).damage);
  const rounds = summarize(bout(hero(), enemy, undefined, undefined, undefined, 0, always(2)), 0);
  assert.ok(rounds.strikes.some((s) => s.by === "enemy" && s.crit));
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

test("a fight predicted won can be lost to an Assassin's crits", () => {
  // Three strikes to fell it, two replies: 20 + 21 = 41 of 50 HP, or 82 when both crit.
  const stats = { attack: 10, defense: 0, hp: 50, maxHp: 50 };
  const plain = beside(foe(), stats);
  assert.ok(plain.move(1, 0));
  assert.equal(plain.run.player.hp, 9);
  const g = beside(foe({ assassin: { chance: 100, factor: 2 } }), stats);
  assert.equal(predict(g.run.player, foe({ assassin: { chance: 100, factor: 2 } })).survivable, true);
  g.move(1, 0);
  assert.equal(g.run.player.hp, 0, "felled by its crits");
});

test("an Assassin pays 1 Gold more", () => {
  const g = beside(foe({ strength: "strong", hp: 10, attack: 0, assassin: assassinCrit(1) }), { attack: 1000, defense: 0, hp: 100, maxHp: 100 });
  assert.ok(g.move(1, 0));
  assert.equal(ASSASSIN_GOLD, 1);
  assert.equal(g.save.gold, ENEMY_GOLD.strong + 1);
});

test("the enemy stats box lists Assassin from the seventh tier", () => {
  assert.equal(traitOdds(6, 0).some((r) => r.trait === "assassin"), false);
  assert.deepEqual(traitOdds(7, 0).find((r) => r.trait === "assassin"), { trait: "assassin", chance: 12.75 });
});

test("every Game theme's board wears the red X, over the enemy's own art", () => {
  const drew: string[] = [];
  const canvas = { fillRect: () => drew.push("mark") } as unknown as CanvasRenderingContext2D;
  const painters = { enemy: () => drew.push("enemy") } as unknown as ContentPainters;
  contentsFrom(painters)(canvas, { kind: "enemy", enemy: foe() }, 0, 0, 0);
  assert.deepEqual(drew, ["enemy"]);
  drew.length = 0;
  contentsFrom(painters)(canvas, { kind: "enemy", enemy: foe({ assassin: assassinCrit(1) }) }, 0, 0, 0);
  assert.equal(drew[0], "enemy");
  assert.ok(drew.length > 2 && drew.slice(1).every((d) => d === "mark"));
});
