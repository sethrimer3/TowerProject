import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { RoomWorld } from "../src/tower/room-world.ts";
import { bout, heroHpDuring, predict, raisedAttack, REVIVE_MS, summarize } from "../src/combat.ts";
import { BoardPopups, enemyBar, lunges } from "../src/render/board-popups.ts";
import { HEAL_COLOR } from "../src/render/effects/damage-labels.ts";
import { Renderer } from "../src/render/rendering.ts";
import { unlockAt } from "../src/goals.ts";
import type { Enemy, Player, Tile } from "../src/entities.ts";
import type { FrameContext } from "../src/render/render-frame.ts";

/** The damage and heal numbers rising off the board. */
const numbers = (popups: BoardPopups) =>
  (popups as unknown as { numbers: { x: number; y: number; text: string; color: string }[] }).numbers;
const hero = (over: Partial<Player> = {}): Player =>
  ({ x: 0, y: 0, hp: 100, maxHp: 100, attack: 10, defense: 2, keys: { yellow: 0, blue: 0, red: 0 }, ...over });
const foe = (over: Partial<Enemy> = {}): Enemy => ({ name: "Slime", hp: 30, attack: 7, defense: 4, tier: 0, ...over });

/** A Tower floor of open tiles, the hero at (0, 0), `east` beside it, the
 * stairs in the far corner and an enemy that keeps the floor from clearing. */
function arena(east: Tile, animate = true) {
  const g = new Game(defaults());
  g.fights.playsFights = true;
  g.save.settings.fightAnimation = animate;
  // Only Instant Combat lets fights settle at once.
  if (!animate) g.save.upgrades.instantCombat = 1;
  const w = g.world as RoomWorld;
  w.cells = new Map();
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) w.cells.set(`${x},${y}`, { kind: "floor" });
  w.cells.set("1,0", east);
  w.cells.set("2,2", { kind: "stairs" });
  w.cells.set("0,2", { kind: "enemy", enemy: foe() });
  g.run.player.x = 0;
  g.run.player.y = 0;
  return g;
}

test("a bout plays the prediction's rounds out: the hero strikes first, each round quicker", () => {
  const p = hero(), e = foe({ hp: 36 }); // 6 hits of 6; the enemy strikes 5 times, from 5 up.
  const fight = bout(p, e), odds = predict(p, e);
  assert.deepEqual(fight.strikes.map((s) => s.by), ["hero", "enemy", "hero", "enemy", "hero", "enemy", "hero", "enemy", "hero", "enemy", "hero"]);
  assert.deepEqual(fight.strikes.map((s) => s.damage), [6, 5, 6, 6, 6, 7, 6, 8, 6, 9, 6]);
  const ms = fight.strikes.map((s) => s.end - s.start);
  assert.deepEqual(ms.slice(0, 4).map((d) => Math.round(d * 10) / 10), [250, 250, 225, 225]);
  assert.equal(fight.strikes.at(-1)!.hp, 0, "the enemy falls");
  assert.equal(heroHpDuring(fight, p.hp, fight.duration), p.hp - odds.damage);
  assert.equal(heroHpDuring(fight, p.hp, fight.strikes[1].at - 1), p.hp, "HP drops only as a strike lands");
  assert.equal(heroHpDuring(fight, p.hp, fight.strikes[1].at), p.hp - 5);
});

test("the enemy's ATK rises after every round by 1% (at least 1), so no DEF holds it off forever", () => {
  assert.deepEqual([7, 99, 100, 250, 1000].map(raisedAttack), [8, 100, 101, 252, 1010]);
  // DEF 50 over ATK 20: nothing gets through for 31 rounds, then more each round.
  const p = hero({ attack: 11, defense: 50, hp: 1000 }), e = foe({ hp: 40, attack: 20, defense: 10 });
  const fight = bout(p, e), odds = predict(p, e);
  const struck = fight.strikes.filter((s) => s.by === "enemy").map((s) => s.damage);
  assert.equal(struck.length, 39);
  assert.deepEqual(struck.slice(29, 34), [0, 0, 1, 2, 3]);
  assert.equal(odds.damage, struck.reduce((a, b) => a + b, 0));
  assert.equal(heroHpDuring(fight, p.hp, fight.duration), p.hp - odds.damage);
  // A fight a million rounds long is lethal, not free, and sums quickly.
  const endless = predict(hero({ attack: 11, defense: 10_000 }), foe({ hp: 1_000_000, attack: 1, defense: 10 }));
  assert.equal(endless.survivable, false);
  assert.equal(endless.damage, Infinity);
});

test("the shroud takes the enemy's first damage, then the hero's HP takes the rest", () => {
  const p = hero({ shroud: 8 }), e = foe({ hp: 36 }); // The enemy strikes 5, 6, 7, 8, 9.
  const fight = bout(p, e), odds = predict(p, e);
  const struck = fight.strikes.filter((s) => s.by === "enemy");
  assert.deepEqual(struck.map((s) => [s.shrouded ?? 0, s.damage]), [[5, 0], [3, 3], [0, 7], [0, 8], [0, 9]]);
  assert.equal(odds.damage, 35 - 8);
  assert.equal(heroHpDuring(fight, p.hp, fight.duration), p.hp - odds.damage);
  assert.equal(predict(hero({ shroud: 50 }), e).damage, 0, "a shroud bigger than the fight blocks all of it");

  const popups = new BoardPopups(), game = { run: { seed: 1 }, gains: [], fight: null, lastHeal: null };
  const shown = { from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, bout: fight, start: 0, hp: 36, summary: false };
  popups.update({ ...game, fight: shown }, fight.strikes[3].at);
  assert.deepEqual(numbers(popups).filter((d) => d.x < 1).map((d) => `${d.x}:${d.text}:${d.color}`),
    ["0:5:#4da3ff", "-0.22:3:#4da3ff", "0.22:3:#b3121f"], "what the shroud blocks rises in blue, beside what got through");
});

test("a fight's numbers stay off the board while their setting is off, and a heal's while HP's is", () => {
  const fight = bout(hero(), foe()), shown = { from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, bout: fight, start: 0, hp: 30, summary: false };
  const raised = (settings: { hitNumbers: boolean; hpGains: boolean }) => {
    const popups = new BoardPopups();
    popups.update({ run: { seed: 1 }, gains: [], fight: shown, lastHeal: { from: 1, to: 5, x: 0, y: 0, id: 1 }, save: { settings } }, fight.duration);
    return numbers(popups).map((d) => d.text);
  };
  const all = raised({ hitNumbers: true, hpGains: true });
  assert.ok(all.includes("+4") && all.length > 1);
  assert.deepEqual(raised({ hitNumbers: false, hpGains: true }), ["+4"]);
  assert.ok(!raised({ hitNumbers: true, hpGains: false }).includes("+4"));
  assert.deepEqual(raised({ hitNumbers: false, hpGains: false }), []);
});

test("the shroud is whole again for every fight", () => {
  const g = arena({ kind: "enemy", enemy: foe() }, false);
  g.world.cells.set("0,1", { kind: "enemy", enemy: foe() });
  g.run.player.shroud = 4;
  const full = predict({ ...g.run.player, shroud: 0 }, foe()).damage;
  assert.ok(g.move(1, 0));
  assert.equal(g.run.player.hp, 100 - (full - 4));
  assert.ok(g.move(-1, 0) && g.move(0, 1));
  assert.equal(g.run.player.hp, 100 - 2 * (full - 4), "the second fight is shrouded too");
  assert.equal(g.run.player.shroud, 4);
});

test("strikes speed up by a tenth a round down to 50 ms, then hold", () => {
  const fight = bout(hero({ attack: 5, hp: 10_000 }), foe({ hp: 40, defense: 4, attack: 3 }));
  const rounds = fight.strikes.filter((s) => s.by === "hero").map((s) => s.end - s.start);
  assert.equal(rounds.length, 40);
  for (let r = 1; r < rounds.length; r++) assert.ok(Math.abs(rounds[r] - Math.max(50, rounds[r - 1] * 0.9)) < 1e-9);
  assert.equal(rounds.at(-1), 50);
});

test("a lost bout ends on the strike that fells the hero", () => {
  const fight = bout(hero({ hp: 12 }), foe({ hp: 60 }));
  const last = fight.strikes.at(-1)!;
  assert.equal(last.by, "enemy");
  assert.equal(last.hp, 0);
  assert.equal(fight.strikes.filter((s) => s.by === "enemy").length, 3);
});

test("a fight played out waits beside the enemy, then counts exactly like one settled at once", () => {
  const enemy: Tile = { kind: "enemy", enemy: foe() };
  const played = arena(structuredClone(enemy)), instant = arena(structuredClone(enemy), false);
  played.run.seed = instant.run.seed;
  // The two runs began a moment apart on the wall clock.
  played.run.notes = structuredClone(instant.run.notes);
  const hp = played.run.player.hp;
  assert.ok(played.move(1, 0));
  assert.ok(played.fights.encounter, "the fight is playing out");
  assert.deepEqual([played.run.player.x, played.run.player.hp], [0, hp], "nothing counts yet");
  assert.equal(played.world.tile(1, 0).kind, "enemy");
  assert.ok(!played.stepManually(0, 1) && !played.move(0, 1), "steps wait for the fight");
  played.walkTo(2, 2);
  assert.equal(played.route.length, 0);
  assert.ok(played.fights.shownHp(played.fights.encounter.start + played.fights.encounter.bout.duration) < hp);

  assert.ok(played.fights.finish());
  assert.ok(instant.move(1, 0));
  assert.equal(played.fights.encounter, null);
  assert.deepEqual(played.run, instant.run);
  assert.equal(played.message, instant.message);
  assert.deepEqual([played.run.player.x, played.world.tile(1, 0).kind], [1, "floor"]);
});

test("a fight the hero loses leaves it fallen only once it has played out", () => {
  const g = arena({ kind: "enemy", enemy: foe({ hp: 600, attack: 30 }) });
  assert.ok(g.move(1, 0, true));
  assert.equal(g.fallen, false);
  g.fights.finish();
  assert.ok(g.fallen);
});

test("pickups and treasure queue their rewards to rise from their tiles", () => {
  const key = arena({ kind: "key", color: "blue" });
  key.move(1, 0);
  assert.deepEqual(key.gains, [
    { x: 1, y: 0, text: "+1 blue key", art: { tile: { kind: "key", color: "blue" } } },
    { x: 1, y: 0, text: "+2 Gold", art: { coin: "gold" }, drop: true },
  ], "a blue key's 2 Gold rises with it, a row above");
  assert.equal(key.message, "+1 blue key");
  assert.equal(key.effect.until, 0, "no text flashes over the board");

  const chest = arena({ kind: "treasure" });
  chest.move(1, 0);
  assert.match(chest.gains[0].text, /^\+\d+ Gold$/);
  assert.deepEqual(chest.gains[0].art, { coin: "gold" }, "Gold rises as its coin");
  for (const g of chest.gains.slice(1)) assert.ok(g.art && "material" in g.art);
  assert.ok(chest.gains.every((g) => g.x === 1 && g.y === 0));
});

test("every victory, a weak enemy's too, raises both its Gold and its Silver as their coins", () => {
  const g = arena({ kind: "enemy", enemy: foe({ hp: 1, attack: 0, strength: "weak" }) }, false);
  assert.ok(g.move(1, 0));
  assert.deepEqual(g.gains.slice(0, 2).map((gain) => gain.art), [{ coin: "gold" }, { coin: "silver" }]);
  assert.match(g.gains[0].text, /^\+\d+ Gold$/);
  assert.match(g.gains[1].text, /^\+\d+ Silver$/);
  assert.ok(g.save.gold > 0 && g.silver > 0);
});

/** A canvas that records where each text is written, as [text, y]. */
function textCanvas() {
  const filled: [string, number][] = [];
  const c = new Proxy({} as Record<string, unknown>, {
    get: (t, k) => (k === "fillText" ? (text: string, _x: number, y: number) => filled.push([text, y]) : k in t ? t[k as string] : () => ({ addColorStop() {} })),
    set: (t, k, v) => ((t[k as string] = v), true),
  });
  return { c, filled };
}

test("a stack draws over the damage numbers, and a heal outside it over everything", () => {
  const popups = new BoardPopups();
  const gains = [{ x: 1, y: 0, text: "+1 blue key", art: null }, { x: 1, y: 0, text: "+2 Gold", art: null, drop: true as const }, { x: 3, y: 0, text: "+1 Slime Gel", art: null }];
  popups.update({ run: { seed: 1 }, gains, fight: null, lastHeal: { from: 50, to: 60, x: 2, y: 0, id: 1 } }, 1000);
  popups.hit({ x: 2, y: 0 }, 7, "hero", 1000);
  const { c, filled } = textCanvas();
  popups.draw({ c, s: 40, now: 1010, left: 0, bottom: 0, n: 9, look: { reduceMotion: true, themed: null } } as never);
  assert.deepEqual(filled.map(([text]) => text), ["+1 Slime Gel", "7", "+1 blue key", "+2 Gold", "+10"]);
});

test("everything rising from a defeated enemy's tile starts together and rises together, a row each, its heal among them", () => {
  const popups = new BoardPopups(), at = { x: 1, y: 0 };
  const gains = [
    { ...at, text: "×3 drops!", art: null },
    { ...at, text: "+4 Silver", art: { coin: "silver" as const }, drop: true as const },
    { ...at, text: "+9 Gold", art: { coin: "gold" as const }, drop: true as const },
    { ...at, text: "+1 Ruby", art: { ruby: true as const }, drop: true as const },
  ];
  popups.update({ run: { seed: 1 }, gains, fight: null, lastHeal: { from: 50, to: 60, ...at, id: 1 } }, 1000);
  const shown = popups as unknown as { rewards: { start: number }[]; numbers: { start: number; stack?: unknown }[]; stacks: { rows: { text?: string; gain?: { text: string } }[] }[] };
  assert.equal(shown.stacks.length, 1, "one stack");
  assert.deepEqual(shown.stacks[0].rows.map((r) => r.gain?.text ?? r.text), ["×3 drops!", "+10", "+9 Gold", "+4 Silver", "+1 Ruby"], "a row each, the heal over the coins");
  assert.ok([...shown.rewards, ...shown.numbers].every((p) => p.start === 1000), "all start at once");
  const rows = (now: number) => {
    const { c, filled } = textCanvas();
    popups.draw({ c, s: 40, now, left: 0, bottom: 0, n: 9, look: { reduceMotion: false, themed: null } } as never);
    return filled.slice(0, 4).map(([, y]) => y);
  };
  const early = rows(1100), late = rows(1600);
  // The words, the heal and the coins (with no art loaded, as text); the Ruby paints itself in its tile's space.
  const gaps = (ys: number[]) => ys.slice(1).map((y, i) => Math.round(y - ys[i]));
  assert.deepEqual(gaps(early), gaps(late), "rising at one rate, their rows stay apart");
  assert.ok(gaps(early).every((g) => g > 0), "each row below the last");
});

test("the board shows rewards that came together one after another, and each strike's damage as it lands", () => {
  const popups = new BoardPopups(), gain = (text: string) => ({ x: 1, y: 0, text, art: null });
  const game = { run: { seed: 1 }, gains: [gain("+5 Gold"), gain("+1 Slime Gel")], fight: null, lastHeal: null };
  popups.update(game, 1000);
  assert.deepEqual(game.gains, [], "the board takes the rewards");
  const shown = (popups as unknown as { rewards: { start: number }[] }).rewards.map((p) => p.start);
  assert.deepEqual(shown, [1000, 2000]);
  game.gains.push(gain("+3 Inspiration"));
  popups.update(game, 1500);
  assert.equal((popups as unknown as { rewards: { start: number }[] }).rewards.at(-1)!.start, 1500, "a later reward starts at once, over the others");
  popups.update(game, 4000);
  assert.ok(popups.idle(4000));

  const fight = { from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, bout: bout(hero(), foe()), start: 5000, hp: 30, summary: false, settle() {} };
  const damage = () => numbers(popups).map((d) => `${d.x}:${d.text}:${d.color}`);
  popups.update({ ...game, fight }, 5000 + fight.bout.strikes[0].at);
  assert.deepEqual(damage(), ["1:6:#ff4040"], "the hero's strike rises off the enemy");
  popups.update({ ...game, fight }, 5000 + fight.bout.strikes[1].at);
  assert.deepEqual(damage(), ["1:6:#ff4040", "0:5:#b3121f"], "the enemy's rises off the hero, a darker red");

  const mid = 5000 + fight.bout.strikes[0].at;
  assert.ok(lunges(fight, mid, false).hero.dx > 0.29, "the hero leans into its strike");
  assert.deepEqual(lunges(fight, mid, true).hero, { dx: 0, dy: 0 }, "not with motion reduced");
  assert.ok(lunges(fight, 5000 + fight.bout.strikes[1].at, false).enemy.dx < -0.29);
});

test("a potion records the HP it healed from and to, for the HP bar to fill up", () => {
  const g = arena({ kind: "potion", amount: 30 });
  g.run.player.hp = 50;
  g.move(1, 0);
  assert.deepEqual(g.lastHeal, { from: 50, to: 80, x: 1, y: 0, id: 1 });
  const full = arena({ kind: "potion", amount: 30 });
  full.move(1, 0);
  assert.equal(full.lastHeal, null, "a potion at full HP heals nothing to show");
});

test("each heal raises its HP healed in blue over the hero, once", () => {
  const popups = new BoardPopups();
  const game = { run: { seed: 1 }, gains: [], fight: null, lastHeal: { from: 40, to: 75, x: 3, y: 2, id: 1 } };
  popups.update(game, 1000);
  popups.update(game, 1100);
  assert.deepEqual(numbers(popups).map((n) => [n.x, n.text, n.color]), [[3, "+35", HEAL_COLOR]]);
  popups.update(game, 2000);
  assert.ok(popups.idle(2000));
});

test("a door raises each key it took, with a minus sign, and a Heart Door a checked heart", () => {
  const keys = arena({ kind: "door", door: { type: "keys", keys: ["yellow", "blue"], mode: "all" } });
  Object.assign(keys.run.player.keys, { yellow: 1, blue: 1 });
  assert.ok(keys.move(1, 0));
  assert.deepEqual(keys.gains.map((g) => [g.text, g.art]), [
    ["−1 gold key", { tile: { kind: "key", color: "yellow" }, spent: true }],
    ["−1 blue key", { tile: { kind: "key", color: "blue" }, spent: true }],
    ["+3 Gold", { coin: "gold" }],
  ], "a Gold + Blue Door pays its colours' 1 + 2 Gold");
  assert.match(keys.message, /opened · 2 keys spent$/);
  assert.equal(keys.effect.until, 0, "no text flashes over the board");

  const heart = arena({ kind: "door", door: { type: "fullHp" } });
  assert.ok(heart.move(1, 0));
  assert.deepEqual(heart.gains.map((g) => [g.x, g.y, g.art]), [[1, 0, { heart: true }], [1, 0, { coin: "gold" }]]);
});

test("each kind of gain stays off the board while its setting is off, what it pays paid all the same", () => {
  const shown = (setting: "attackGains" | "defenseGains" | "hpGains" | "keyGains" | "doorGains" | "goldGains", east: Tile) => {
    const g = arena(east);
    g.save.settings[setting] = false;
    Object.assign(g.run.player.keys, { yellow: 1 });
    const gold = g.save.gold;
    assert.ok(g.move(1, 0));
    assert.ok(g.save.gold > gold, "the Gold is paid");
    return g.gains.map((gain) => gain.text);
  };
  assert.deepEqual(shown("attackGains", { kind: "attack", amount: 1 }), ["+1 Gold"]);
  assert.deepEqual(shown("defenseGains", { kind: "attack", amount: 1 }), ["+1 attack", "+1 Gold"], "each stat has its own row");
  assert.deepEqual(shown("defenseGains", { kind: "defense", amount: 1 }), ["+1 Gold"]);
  assert.deepEqual(shown("keyGains", { kind: "key", color: "blue" }), ["+2 Gold"]);
  assert.deepEqual(shown("goldGains", { kind: "attack", amount: 1 }), ["+1 attack"]);
  assert.deepEqual(shown("doorGains", { kind: "door", door: { type: "keys", keys: ["yellow"], mode: "all" } }), ["+1 Gold"]);
  const kill = arena({ kind: "enemy", enemy: foe({ hp: 1, attack: 0, strength: "weak" }) }, false);
  kill.save.settings.silverGains = false;
  assert.ok(kill.move(1, 0));
  assert.ok(kill.gains.every((gain) => !gain.art || !("coin" in gain.art) || gain.art.coin === "gold"), "no Silver rises");
});

test("the enemy's HP bar shows from the hero's first strike, drains with each, and fades once the enemy falls", () => {
  const fight = bout(hero(), foe()), hits = fight.strikes.filter((s) => s.by === "hero");
  const shown = { from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, bout: fight, start: 0, hp: 30, summary: false };
  assert.equal(enemyBar(shown, hits[0].at - 1), null, "hidden until the first strike lands");
  assert.deepEqual(enemyBar(shown, hits[0].at), { hp: 30, alpha: 1 }, "full as the strike lands");
  const mid = enemyBar(shown, hits[0].at + 100)!.hp;
  assert.ok(mid < 30 && mid > hits[0].hp, "then drains steadily");
  assert.equal(enemyBar(shown, hits[1].at)!.hp, hits[0].hp, "down to what the strike left");
  const last = hits.at(-1)!.at;
  assert.ok(enemyBar(shown, last + 250)!.alpha < 1, "the felled enemy's bar fades");
  assert.equal(enemyBar(shown, last + 1000), null, "and is gone");

  const lost = bout(hero({ hp: 12 }), foe({ hp: 60 }));
  const standing = { ...shown, bout: lost, hp: 60 };
  assert.deepEqual(enemyBar(standing, 60_000), { hp: 42, alpha: 1 }, "an enemy that wins keeps showing what HP it has left");
});

test("a fight begun before the last one's bar is gone leaves that bar to drain and fade on its own", () => {
  const popups = new BoardPopups(), bars = () => (popups as unknown as { fights: { fight: { to: { x: number } } }[] }).fights.map((s) => s.fight.to.x);
  const first = { from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, bout: bout(hero(), foe()), start: 0, hp: 30, summary: false };
  const felled = first.bout.strikes.filter((s) => s.by === "hero").at(-1)!.at;
  const second = { ...first, from: { x: 1, y: 0 }, to: { x: 2, y: 0 }, bout: bout(hero(), foe()), start: felled + 100 };
  const game = { run: { seed: 1 }, gains: [], fight: first as typeof first | null, lastHeal: null };
  popups.update(game, felled);
  game.fight = second;
  popups.update(game, second.start);
  assert.deepEqual(bars(), [1, 2], "both bars show");
  assert.ok(enemyBar(first, second.start)!.alpha > 0, "the first still draining");
  popups.update(game, felled + 1000);
  assert.deepEqual(bars(), [2], "the first is gone once it has faded");
  popups.update(game, second.start + 60_000);
  assert.equal(popups.idle(second.start + 60_000), true, "and nothing keeps the board busy once both are gone");
  game.fight = null;
  popups.update(game, second.start + 60_000);
  assert.deepEqual(bars(), [], "no fight clears them");
});

test("summary rounds sum a fight's strikes, a revival starting the next once its fire is out", () => {
  // Hits of 6 against 60 HP; the enemy strikes 5, 6, 7… and every strike
  // that would fell the hero (12, then 30 HP) revives it.
  const fight = bout(hero({ hp: 12, maxHp: 30 }), foe({ hp: 60 }), () => true), sum = summarize(fight, REVIVE_MS);
  const rounds: number[] = [];
  let at = 0;
  // Each strike's round: a revival closes the round it lands in.
  for (const s of fight.strikes) {
    rounds.push(at);
    if (s.revived) at++;
  }
  for (let r = 0; r <= at; r++) {
    const own = fight.strikes.filter((_, i) => rounds[i] === r);
    for (const by of ["hero", "enemy"] as const) {
      const total = own.filter((s) => s.by === by).reduce((a, s) => a + s.damage, 0), shown = sum.strikes.find((s) => s.by === by && s.at === r * REVIVE_MS);
      if (total || shown) assert.equal(shown?.damage, total, `round ${r}, ${by}`);
    }
  }
  assert.equal(at, 2, "the hero revives twice");
  assert.deepEqual(sum.strikes.filter((s) => s.revived).map((s) => s.at), [0, REVIVE_MS], "each round begins once the last revival's fire is out");
  assert.equal(sum.duration, 2 * REVIVE_MS);
  assert.equal(sum.strikes.at(-2)!.hp, 0, "the last round fells the enemy");
  assert.deepEqual(summarize(bout(hero(), foe()), REVIVE_MS).strikes.map((s) => [s.by, s.damage, s.hp, s.at]),
    [["hero", 30, 0, 0], ["enemy", 5 + 6 + 7 + 8, 100 - 26, 0]], "one round without a revival");
});

test("Animate fights stays on until Instant Combat opens the setting", () => {
  const g = arena({ kind: "enemy", enemy: foe() });
  g.save.settings.fightAnimation = false;
  assert.ok(g.animatesFights, "the setting is hidden, so fights still play out");
  g.move(1, 0);
  assert.ok(g.fights.encounter);
  g.save.upgrades.instantCombat = 1;
  assert.equal(g.animatesFights, false);
});

test("a fight won at once raises only what the hero took, over the hero, and no bar", () => {
  const g = arena({ kind: "enemy", enemy: foe() }, false);
  assert.ok(g.move(1, 0));
  assert.equal(g.fights.encounter, null, "it counts at once");
  assert.deepEqual([g.run.player.x, g.fights.shown!.summary], [1, true]);
  const popups = new BoardPopups(), now = g.fights.shown!.start, taken = g.fights.shown!.bout.strikes[1].damage;
  popups.update({ ...g, gains: [], fight: g.fights.shown }, now);
  assert.equal(taken, 100 - g.run.player.hp);
  assert.deepEqual(numbers(popups).map((d) => `${d.x}:${d.text}`), [`1:${taken}`], "no number over the felled enemy");
  assert.equal(enemyBar(g.fights.shown!, now + 1000), null);
});

test("a fight lost at once raises a summary over both, and the enemy's bar shows its HP left", () => {
  const g = arena({ kind: "enemy", enemy: foe({ hp: 600, attack: 30 }) }, false);
  assert.ok(!g.move(1, 0, true));
  assert.ok(g.fallen && !g.fights.encounter);
  const popups = new BoardPopups(), now = g.fights.shown!.start;
  popups.update({ ...g, gains: [], fight: g.fights.shown }, now);
  const [dealt, taken] = g.fights.shown!.bout.strikes.map((s) => s.damage);
  assert.ok(taken >= 100, "every strike it took, the last one in full");
  assert.deepEqual(numbers(popups).map((d) => `${d.x}:${d.text}`), [`1:${dealt}`, `0:${taken}`]);
  assert.deepEqual(enemyBar(g.fights.shown!, now + 60_000), { hp: 600 - dealt, alpha: 1 });
});

test("the enemy's HP bar stays off the board while its Toggle is off", () => {
  const fight = bout(hero(), foe()), shown = { from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, bout: fight, start: 0, hp: 30, summary: false };
  const at = fight.strikes.find((s) => s.by === "hero")!.at;
  const bars = (enemyBars: boolean) => {
    let rects = 0;
    const c = new Proxy({} as CanvasRenderingContext2D, { get: (_t, k) => (k === "fillRect" ? () => rects++ : () => {}), set: () => true });
    const popups = new BoardPopups();
    popups.update({ run: { seed: 1 }, gains: [], fight: shown, lastHeal: null, save: { settings: { hitNumbers: false, hpGains: true, enemyBars } } }, at);
    popups.draw({ c, s: 20, n: 5, left: 0, bottom: 0, now: at, look: {} } as unknown as FrameContext);
    return rects;
  };
  assert.ok(bars(true) > 0);
  assert.equal(bars(false), 0);
});

test("an enemy that appears where the latest fight ended wears its damage label, as a Greater Boss on a kill's tile does", () => {
  const g = arena({ kind: "enemy", enemy: foe({ hp: 1, attack: 0 }) }, false);
  const at = unlockAt("damageVisual");
  g.save.goals.claimed[at.tower] = [at.floor];
  assert.ok(g.move(1, 0));
  assert.deepEqual(g.fights.shown?.to, { x: 1, y: 0 }, "the fight won is still the latest shown");
  g.move(-1, 0);
  g.run.changes["1,0"] = { kind: "enemy", enemy: foe({ strength: "greaterBoss" }) };
  const labelled: string[] = [];
  const c = new Proxy({} as Record<string, unknown>, {
    get: (t, k) => (k === "fillText" ? (_text: string, x: number, y: number) => labelled.push(`${x},${y}`) : k in t ? t[k as string] : () => {}),
    set: (t, k, v) => ((t[k as string] = v), true),
  });
  const renderer = new Renderer({ getContext: () => ({}), getBoundingClientRect: () => ({ width: 400 }) } as unknown as HTMLCanvasElement, g);
  (renderer as unknown as { drawDamageLabels(f: FrameContext): void }).drawDamageLabels({ c, s: 20, n: 3, left: 0, bottom: 0, world: g.world, look: { styledSprites: false } } as unknown as FrameContext);
  // Tile (1, 0)'s bottom edge is 3 rows down a 3-tile view of 20px tiles.
  assert.ok(labelled.includes(`${20 + 1.2},${60 - 1.2}`), `labels at ${labelled}`);
});
