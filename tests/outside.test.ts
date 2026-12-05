import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/state.ts";
import { defaults, decode } from "../src/save/save.ts";
import { OutsideWorld, ENTRANCE_Y, ENTRANCE_ZOOM_MS, OUTSIDE_SIZE, OUTSIDE_START_Y, weatherForRoll, outsideWeather, nightForRoll, nightHour, isNight, onPath, roadsOf, BLACKSMITH, TOURNAMENT_HALL } from "../src/outside.ts";
import { lightningOpacity } from "../src/render/weather.ts";
import { weatherOutside } from "../src/desert.ts";
import { chooseStep } from "../src/automation.ts";
import { TOWER_UNLOCK_FLOOR } from "../src/goals.ts";

test("the Tower's entrance walks the hero in: up into the arch, gone, then in once the view has closed in", () => {
  const g = new Game(defaults());
  g.newRun({ outside: true });
  g.animatesEntrance = true;
  g.walkTo(g.run.player.x, ENTRANCE_Y);
  for (let i = 0; i < 20 && g.route.length; i++) g.routeStep();
  const x = g.run.player.x;
  assert.deepEqual({ ...g.walkIn, then: undefined }, { x, y: ENTRANCE_Y + 1, stage: "steps", since: 0, then: undefined });
  assert.ok(g.run.outside);
  // Nothing else moves the hero meanwhile.
  assert.equal(g.stepManually(0, -1), false);
  const entered = () => g.cues.filter((c) => c.cue === "enterTower").length;
  assert.ok(g.walkInTurn(100));
  assert.equal(g.walkIn?.stage, "arch");
  assert.equal(entered(), 0);
  assert.ok(g.walkInTurn(200));
  assert.equal(g.walkIn?.stage, "gone");
  // The way in sounds as the hero vanishes and the view starts closing in.
  assert.equal(entered(), 1);
  assert.equal(g.walkInTurn(200 + ENTRANCE_ZOOM_MS - 1), false);
  assert.ok(g.run.outside);
  assert.ok(g.walkInTurn(200 + ENTRANCE_ZOOM_MS));
  assert.equal(g.walkIn, null);
  assert.equal(entered(), 1);
  assert.equal(g.run.outside, false);
  assert.equal(g.run.player.y, 0);
  // With motion reduced, it goes in as the hero goes.
  const reduced = new Game(defaults());
  reduced.newRun({ outside: true });
  reduced.animatesEntrance = true;
  reduced.save.settings.reduceMotion = true;
  reduced.walkTo(reduced.run.player.x, ENTRANCE_Y);
  for (let i = 0; i < 20 && reduced.route.length; i++) reduced.routeStep();
  reduced.walkInTurn(0);
  reduced.walkInTurn(0);
  assert.ok(reduced.walkInTurn(0));
  assert.equal(reduced.run.outside, false);
});

for (const mode of ["tower", "delve"] as const) {
  test(`${mode}: death, forest persistence and entry preserve progression`, () => {
    const g = new Game(defaults());
    g.save.upgrades.breakthrough = 1;
    g.switchMode(mode);
    // Lethal but damageable (low defense so it's not impervious), on the
    // board as it stands.
    const guard = () => {
      const originalTile = g.world.tile.bind(g.world);
      g.world.tile = (x, y) => y === 1 && x === g.run.player.x
        ? { kind: "enemy", enemy: { name: "Fatal guardian", hp: 999999, attack: 9999, defense: 0, tier: 3 } }
        : originalTile(x, y);
    };
    guard();
    g.move(0, 1);
    assert.ok(g.fallen);
    assert.ok(g.acceptDefeat());
    assert.ok(g.run.outside);
    assert.ok(g.world instanceof OutsideWorld);
    assert.equal(g.run.height, 0);
    g.newRun({ outside: true });
    g.move(0, 1);
    const loaded = new Game(decode(JSON.stringify(g.save)));
    loaded.switchMode(mode);
    assert.ok(loaded.world instanceof OutsideWorld);
    assert.equal(loaded.run.player.y, OUTSIDE_START_Y + 1);
    assert.equal(outsideWeather(loaded.run.seed), outsideWeather(g.run.seed));
    loaded.walkTo(loaded.run.player.x, ENTRANCE_Y);
    assert.ok(loaded.route.length);
    for (let i = 0; i < 20 && loaded.route.length; i++) loaded.routeStep();
    // The Delve's cave asks for a tournament run instead (forest-swap.test.ts).
    if (mode === "delve") return assert.ok(loaded.run.outside && loaded.tournamentRequested === "ticket");
    assert.equal(loaded.run.outside, false);
    assert.equal(loaded.run.height, 0);
    assert.equal(loaded.run.player.y, 0);
    assert.equal(loaded.run.kills, 0);
  });
  test(`${mode}: automation finds the forest entrance without farming height`, () => {
    const g = new Game(defaults()); g.save.upgrades.breakthrough = 1; g.switchMode(mode); g.newRun({ outside: true });
    for (let i = 0; i < 25 && g.run.outside && !g.tournamentRequested; i++) {
      const step = chooseStep(g); assert.ok(step); assert.ok(g.move(step.dx, step.dy, false));
      assert.equal(g.run.height, 0);
    }
    // The Delve's cave asks for a tournament run instead of going in.
    if (mode === "delve") assert.ok(g.run.outside && g.tournamentRequested);
    else assert.equal(g.run.outside, false);
  });
}

test("night falls from 10 pm to 6 am local time, calm 60%, windy 25% and rainy 15%, and never rains in the desert", () => {
  const at = (hour: number, minute = 0) => new Date(2026, 11, 4, hour, minute).getTime();
  assert.equal(nightHour(at(21, 59)), false);
  assert.equal(nightHour(at(22)), true);
  assert.equal(nightHour(at(0)), true);
  assert.equal(nightHour(at(5, 59)), true);
  assert.equal(nightHour(at(6)), false);
  assert.equal(nightHour(at(12)), false);
  const counts: Record<string, number> = {}, desert: Record<string, number> = {};
  for (let i = 0; i < 1000; i++) {
    const w = nightForRoll((i + 0.5) / 1000), d = nightForRoll((i + 0.5) / 1000, false);
    counts[w] = (counts[w] ?? 0) + 1;
    desert[d] = (desert[d] ?? 0) + 1;
  }
  assert.deepEqual(counts, { night: 600, windyNight: 250, rainyNight: 150 });
  assert.deepEqual(desert, { night: 600, windyNight: 400 });
  for (let seed = 0; seed < 200; seed++) {
    assert.ok(isNight(outsideWeather(seed, true)));
    assert.ok(!isNight(outsideWeather(seed)));
    assert.notEqual(weatherOutside(seed, true, true), "rainyNight");
    assert.ok(isNight(weatherOutside(seed, true, true)));
  }
});

test("the forest shows a night's weather while the game's clock reads night, and its own by day", () => {
  const g = new Game(defaults());
  g.newRun({ outside: true, seed: 12 });
  g.clock = () => new Date(2026, 11, 4, 23, 30).getTime();
  assert.equal(g.weather, outsideWeather(12, true));
  g.clock = () => new Date(2026, 11, 4, 14, 0).getTime();
  assert.equal(g.weather, outsideWeather(12));
});

test("weather uses exact 40/20/10/20/10 intervals; lightning is slow and faint", () => {
  const counts = { cloudy: 0, sunny: 0, evening: 0, rain: 0, storm: 0 };
  for (let i = 0; i < 1000; i++) counts[weatherForRoll((i + 0.5) / 1000)]++;
  assert.deepEqual(counts, { cloudy: 400, sunny: 200, evening: 100, rain: 200, storm: 100 });
  assert.equal(lightningOpacity(-1), 0);
  assert.equal(lightningOpacity(5), 0);
  assert.equal(lightningOpacity(2), 0.015);
  for (let t = 0; t <= 4; t += 0.01) {
    assert.ok(lightningOpacity(t) <= 0.015);
    assert.ok(Math.abs(lightningOpacity(t + 0.01) - lightningOpacity(t)) < 0.00012);
  }
});

test("the crossroads' road goes on to each building's door once that building stands", () => {
  const world = new OutsideWorld(7, "tower", true, true), center = world.entranceX, row = OUTSIDE_START_Y;
  const roadAt = (x: number, roads?: { blacksmith: boolean; hall: boolean }) =>
    onPath({ x, y: row, seed: 7, center, roads });
  const door = { blacksmith: center + BLACKSMITH.dx + 1, hall: center + TOURNAMENT_HALL.dx + 1 };
  for (let x = door.blacksmith; x <= door.hall; x++) {
    const near = Math.abs(x - center) <= 1;
    assert.equal(roadAt(x), near, "no road past the crossroads before a building stands");
    assert.equal(roadAt(x, { blacksmith: true, hall: false }), near || x < center, "the Blacksmith's side");
    assert.equal(roadAt(x, { blacksmith: false, hall: true }), near || x > center, "the Hall's side");
    assert.ok(roadAt(x, { blacksmith: true, hall: true }), "both roads form one row from door to door");
  }
  assert.ok(!roadAt(door.blacksmith - 1, { blacksmith: true, hall: true }) && !roadAt(door.hall + 1, { blacksmith: true, hall: true }), "and stop at the doors");
  for (let x = door.blacksmith; x <= door.hall; x++) assert.equal(world.tile(x, row).kind, "floor", "the road is walkable");
});

for (const mode of ["tower", "delve"] as const)
  test(`${mode}: the crossroads' road runs out to the forest's edge toward each opened tier the arrows can reach`, () => {
    const g = new Game(defaults());
    g.save.upgrades.breakthrough = 1;
    g.switchMode(mode);
    const row = OUTSIDE_START_Y;
    const roadTo = (edge: number) => {
      const world = g.world as OutsideWorld, center = world.entranceX, roads = roadsOf(world);
      // Out to the view's edge: the forest shows OUTSIDE_SIZE columns, past the Tower board's right edge.
      const last = Math.max(world.width, OUTSIDE_SIZE) - 1;
      const xs = edge < center ? Array.from({ length: center }, (_, x) => x) : Array.from({ length: last - center }, (_, i) => center + 1 + i);
      return xs.every(x => world.tile(x, row).kind === "floor" && onPath({ x, y: row, seed: world.seed, center, roads }));
    };
    const right = g.world.width - 1;
    g.newRun({ outside: true });
    assert.deepEqual([roadTo(0), roadTo(right)], [mode === "tower", false], "Tower I has a west road to the lake even before another tier opens");
    g.save[mode].tiersOpen = 3;
    assert.ok(g.selectTier(2));
    assert.deepEqual([roadTo(0), roadTo(right)], [true, true], "the middle tier leads both ways");
    assert.ok(g.selectTier(3));
    assert.deepEqual([roadTo(0), roadTo(right)], [true, false], "the last open tier leads only back");
    assert.ok(g.selectTier(1));
    assert.deepEqual([roadTo(0), roadTo(right)], [mode === "tower", true], "Tower I leads west to the lake and east to the next tier");
  });

test("claiming the Goal that opens the next tower lays the road out to it in the forest at once", () => {
  const g = new Game(defaults());
  g.save.tower.best = g.save.tower.reached = TOWER_UNLOCK_FLOOR;
  g.newRun({ outside: true, seed: 7 });
  assert.equal(roadsOf(g.world)?.next, false, "no road out before Tower II opens");
  assert.equal(g.claimGoal(1, TOWER_UNLOCK_FLOOR, false)?.kind, "tower");
  assert.equal(roadsOf(g.world)?.next, true, "the forest the claim was made from is redrawn with the road");
});
