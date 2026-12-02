import { test } from "node:test";
import assert from "node:assert/strict";
import { addSnares, ensnaringCells, ensnaringShare, ENSNARING_TIER, mayBeEnsnaring, snaredDash, snareChance, snaresLanded, SNARE_TURNS, snareTotal, tickSnares } from "../src/enemies/ensnaring.ts";
import { venomousShare } from "../src/enemies/venomous.ts";
import { traitOdds } from "../src/enemies/odds.ts";
import { enemyTitle } from "../src/enemies/scaling.ts";
import { ENEMY_GOLD, ENSNARING_GOLD } from "../src/economy/kill-pay.ts";
import { World } from "../src/delve/world.ts";
import { Game } from "../src/state.ts";
import { withStream } from "../src/random.ts";
import { decode, defaults } from "../src/save/save.ts";
import { heroEffects, tileInfo } from "../src/ui/tile-info.ts";
import { contentsFrom, type ContentPainters } from "../src/render/boards/themed-board.ts";
import { RoomWorld } from "../src/tower/room-world.ts";
import type { Enemy, Player, Tile } from "../src/entities.ts";

const foe = (over: Partial<Enemy> = {}): Enemy => ({ name: "Golem", hp: 30, attack: 20, defense: 0, tier: 1, strength: "normal", ...over });

test("Ensnaring enemies come from the ninth tier, at the share Venomous ones have one tier below", () => {
  assert.equal(ENSNARING_TIER, 9);
  for (const tier of [1, 7, 8]) assert.deepEqual([1, 500, 9000].map((f) => ensnaringShare(tier, f)), [0, 0, 0]);
  for (const f of [1, 77, 3000]) assert.equal(ensnaringShare(9, f), venomousShare(8, f));
  assert.ok(ensnaringShare(9, 1) > 0);
});

test("a hit's chance to snare is 10%, and 1% more every 100 floors", () => {
  assert.equal(snareChance(0), 10);
  assert.equal(snareChance(1), 10.01);
  assert.equal(snareChance(1000), 20);
  assert.equal(snareChance(2550), 35.5);
});

test("Tower IX floors make their share of non-boss enemies Ensnaring, carrying their floor's chance", () => {
  let enemies = 0, ensnaring = 0, venomous = 0;
  for (const seed of [3, 41, 977])
    for (let room = 0; room < 60; room++) {
      for (const t of new RoomWorld(seed, room, {}, 0, 8).cells.values()) assert.ok(!(t.enemy ?? t.flyer)?.ensnaring, "none in the eighth tier");
      for (const t of new RoomWorld(seed, room, {}, 0, 9).cells.values()) {
        const e = t.enemy ?? t.flyer;
        if (!e) continue;
        if (mayBeEnsnaring(e)) enemies++;
        if (!e.ensnaring) continue;
        ensnaring++;
        assert.ok(mayBeEnsnaring(e), "never a boss or Greater Boss");
        assert.equal(e.ensnaring, snareChance(room + 1));
        if (e.venomous) venomous++;
      }
    }
  const share = ensnaring / enemies, expected = ensnaringShare(9, 30) / 100_000;
  assert.ok(Math.abs(share - expected) < 0.04, `about ${expected}: ${share}`);
  assert.ok(venomous, "alongside the other attributes");
});

test("snares leave the board alone below the ninth tier, and are fixed by the seed, floor and tile", () => {
  const cells = new Map<string, Tile>([["1,1", { kind: "enemy", enemy: foe() }]]);
  assert.equal(ensnaringCells(cells, 8, 7, () => 1), cells);
  assert.deepEqual(new RoomWorld(41, 7, {}, 0, 9).cells, new RoomWorld(41, 7, {}, 0, 9).cells);
});

test("Delve IX has Ensnaring enemies too, Delve VIII none", () => {
  const scan = (tier: number) => {
    const w = new World({ seed: 23, changes: {}, floor: 0, milestone: 0, tier, percentPotions: 0 } as never);
    let ensnaring = 0;
    for (let y = 0; y < 400; y++) for (let x = 0; x < w.width; x++) if ((w.tile(x, y).enemy ?? w.tile(x, y).flyer)?.ensnaring) ensnaring++;
    return ensnaring;
  };
  assert.equal(scan(8), 0);
  assert.ok(scan(9) > 0);
});

test("Ensnaring says so before its strength, and the enemy stats box lists it from the ninth tier", () => {
  assert.equal(enemyTitle({ name: "Bat", strength: "strong", ensnaring: 10 }, true), "Ensnaring Strong Bat");
  assert.equal(enemyTitle({ name: "Bat", strength: "elite", venomous: 1, ensnaring: 10 }, true), "Venomous Ensnaring Elite Bat");
  assert.equal(traitOdds(8, 0).some((r) => r.trait === "ensnaring"), false);
  assert.equal(traitOdds(9, 0).find((r) => r.trait === "ensnaring")!.chance, ensnaringShare(9, 1) / 1000);
});

test("snares add up, share an entry when alike, wear off a turn at a time, and research cuts their turns", () => {
  let stacks = addSnares(undefined, 3);
  assert.deepEqual(stacks, [{ turns: SNARE_TURNS, count: 3 }]);
  stacks = addSnares(stacks, 2);
  assert.deepEqual(stacks, [{ turns: 200, count: 5 }], "alike snares merge");
  stacks = addSnares(tickSnares(stacks), 1);
  assert.deepEqual(snareTotal(stacks), { count: 6, tiles: 6, turns: (199 * 5 + 200) / 6 });
  assert.deepEqual(addSnares([], 1, { chance: 0, duration: 75 }), [{ turns: 50, count: 1 }]);
  assert.deepEqual(tickSnares([{ turns: 1, count: 4 }, { turns: 2, count: 1 }]), [{ turns: 1, count: 1 }]);
});

test("each hit rolls its own chance, cut by Snare Chance research", () => {
  const rolls = [0.05, 0.15, 0.09, 0.5];
  let i = 0;
  const roll = () => rolls[i++ % rolls.length]!;
  assert.equal(snaresLanded(10, 4, { chance: 0, duration: 0 }, roll), 2, "5% and 9% land under 10%");
  i = 0;
  assert.equal(snaresLanded(10, 4, { chance: 50, duration: 0 }, roll), 0, "under 5% none land");
  assert.equal(snaresLanded(20, 0, { chance: 0, duration: 0 }, roll), 0);
});

test("snares cut Dash down to none, and never End Rush", () => {
  assert.equal(snaredDash(5, undefined), 5);
  assert.equal(snaredDash(5, [{ turns: 10, count: 2 }]), 3);
  assert.equal(snaredDash(5, [{ turns: 10, count: 9 }]), 0);
  const g = new Game(defaults());
  g.save.upgrades.dash = 1;
  g.save.upgrades.endRush = 1;
  g.save.archives.levels.dash = 4;
  g.save.archives.levels.endRush = 3;
  const dash = g.dashFor("enemy"), rush = g.dashFor("stairs");
  assert.ok(dash > 0 && rush > dash);
  g.run.snare = [{ turns: 50, count: 2 }];
  assert.equal(g.dashFor("enemy"), dash - 2);
  assert.equal(g.dashFor("stairs"), rush - 2);
  g.run.snare = [{ turns: 50, count: 99 }];
  assert.equal(g.dashFor("enemy"), 0);
  assert.equal(g.dashFor("stairs"), rush - dash, "End Rush's own tiles stay");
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

test("a strike of an Ensnaring enemy may snare the hero, even one that takes no HP", () => {
  // Three strikes to fell it, two replies, all stopped by DEF; every roll lands.
  const g = beside(foe({ strength: "strong", attack: 5, ensnaring: 10 }), { attack: 10, defense: 50, hp: 50, maxHp: 50 });
  assert.ok(withStream("snares", () => 0, () => g.move(1, 0)));
  assert.equal(g.run.player.hp, 50, "no HP lost");
  assert.deepEqual(g.run.snare, [{ turns: SNARE_TURNS - 1, count: 2 }], "a turn has passed");
  assert.equal(g.snareShown?.count, 2);
  // Rolls that never land leave the hero free.
  const missed = beside(foe({ attack: 5, ensnaring: 10 }), { attack: 10, defense: 50, hp: 50, maxHp: 50 });
  withStream("snares", () => 0.99, () => missed.move(1, 0));
  assert.equal(missed.run.snare, undefined);
  assert.equal(missed.snareShown, null);
});

test("an Ensnaring enemy pays 1 Gold more", () => {
  assert.equal(ENSNARING_GOLD, 1);
  const g = beside(foe({ strength: "strong", attack: 5, ensnaring: 0.0001 }), { attack: 10, defense: 50, hp: 50, maxHp: 50 });
  g.move(1, 0);
  assert.equal(g.save.gold, ENEMY_GOLD.strong + 1);
});

test("Snare Duration research shortens each new snare, and the snares wear off", () => {
  const g = beside(foe({ attack: 5, ensnaring: 10 }), { attack: 10, defense: 50, hp: 50, maxHp: 50 });
  g.save.archives.levels.snareDuration = 75;
  withStream("snares", () => 0, () => g.move(1, 0));
  assert.deepEqual(g.run.snare, [{ turns: 49, count: 2 }]);
  for (let i = 0; i < 48; i++) assert.ok(g.move(0, i % 2 ? -1 : 1));
  assert.deepEqual(g.run.snare, [{ turns: 1, count: 2 }]);
  g.move(0, 1);
  assert.equal(g.run.snare, undefined, "all worn off");
});

test("a run's snares survive a reload, and malformed ones are dropped", () => {
  const save = new Game(defaults()).save, run = save.tower.run!;
  const reload = () => (decode(JSON.stringify(save)).tower.run as { snare?: unknown }).snare;
  run.snare = [{ turns: 12, count: 3 }];
  assert.deepEqual(reload(), [{ turns: 12, count: 3 }]);
  run.snare = [{ turns: 0, count: 3 }];
  assert.equal(reload(), undefined);
});

test("tapping the hero lists the snares beside the other effects", () => {
  assert.deepEqual(heroEffects({ snare: [{ turns: 199, count: 1 }] }), ["Snare: −1 Dash tile · 199 turns"]);
  assert.deepEqual(heroEffects({ venom: [{ percent: 1, turns: 100, count: 1 }], snare: [{ turns: 100, count: 3 }, { turns: 200, count: 1 }] }),
    ["Venom: −1% Regen · 100 turns", "Snare ×4: −4 Dash tiles · 125 turns avg"]);
  const g = beside(foe({ ensnaring: 12 }), {});
  g.run.outside = false;
  g.run.snare = [{ turns: 50, count: 2 }];
  assert.equal(tileInfo(g, 0, 0).body, "Snare ×2: −2 Dash tiles · 50 turns avg");
  g.save.archives.levels.snareChance = 50;
  assert.match(tileInfo(g, 1, 0).body, /Ensnaring: each hit, a 6% chance of −1 Dash tile for 200 turns/);
});

test("every Game theme's board wears the boot, over the enemy's own art", () => {
  const drew: string[] = [];
  const canvas = { fillRect: () => drew.push("mark") } as unknown as CanvasRenderingContext2D;
  const painters = { enemy: () => drew.push("enemy") } as unknown as ContentPainters;
  contentsFrom(painters)(canvas, { kind: "enemy", enemy: foe({ ensnaring: 10 }) }, 0, 0, 0);
  assert.equal(drew[0], "enemy");
  assert.ok(drew.length > 2 && drew.slice(1).every((d) => d === "mark"));
});

test("snare rolls draw from their own stream, leaving the game stream alone", () => {
  const drawn: string[] = [];
  const g = beside(foe({ attack: 5, ensnaring: 10 }), { attack: 10, defense: 50, hp: 50, maxHp: 50 });
  withStream("game", () => (drawn.push("game"), 0.5), () => withStream("snares", () => (drawn.push("snares"), 0), () => g.move(1, 0)));
  assert.deepEqual(drawn, ["snares", "snares"], "one roll a hit, none from the game stream");
});
