import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/state.ts";
import { defaults, decode } from "../src/save/save.ts";
import { DESERT_PIECES, DesertWorld, desertWeather, weatherOutside } from "../src/desert.ts";
import { ENTRANCE_Y, onPath, OUTSIDE_SIZE, OUTSIDE_START_Y, OutsideWorld, roadsOf } from "../src/outside.ts";
import { castShadow, DESERT_SUN, Footprints, planDesert, sandHeight } from "../src/render/desert.ts";
import { forestProtected } from "../src/render/decor/forest-foliage.ts";
import { DESERT_SPRITES } from "../src/sprites/desert.ts";
import { landAt, skyAt, starsAt } from "../src/ui/caravan-journey.ts";

function outside(tier: number, seed = 7) {
  const g = new Game(defaults(), () => .345);
  g.save.tower.tiersOpen = 3;
  g.newRun({ outside: true, seed });
  if (tier !== 1) assert.ok(g.selectTier(tier));
  return g;
}
const arrive = (g: Game) => { g.forestArrivalFrame(0); g.forestArrivalFrame(1000); };
const flags = [[false, false, false, false, false], [true, true, true, true, true], [true, false, true, false, true]] as const;

test("Tower II's outside is the Sunken Sands, and no other outside is", () => {
  const g = outside(1);
  assert.ok(!(g.world instanceof DesertWorld));
  assert.equal(g.inDesert, false);
  g.travelForest(1);
  assert.ok(g.world instanceof DesertWorld);
  assert.ok(g.inDesert);
  assert.match(g.message, /trees give way to sand/);
  arrive(g);
  g.travelForest(1);
  assert.ok(g.world instanceof OutsideWorld && !(g.world instanceof DesertWorld));
  assert.equal(g.inDesert, false);
  // A reload in the desert opens in the desert.
  const back = outside(2);
  const reloaded = new Game(decode(JSON.stringify(back.save)));
  assert.ok(reloaded.world instanceof DesertWorld);
});

test("every open tile of the desert is reachable from the crossroads, round every building", () => {
  for (const [blacksmith, hall, prev, next, mausoleum] of flags) for (const seed of [1, 7, 99]) {
    const w = new DesertWorld(seed, "tower", blacksmith, hall, prev, next, mausoleum);
    const start = { x: w.entranceX, y: OUTSIDE_START_Y };
    assert.equal(w.tile(start.x, start.y).kind, "floor");
    const seen = new Set([`${start.x},${start.y}`]), queue = [start];
    while (queue.length) {
      const p = queue.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = p.x + dx, y = p.y + dy;
        if (x < 0 || y < 0 || x >= w.width || y >= OUTSIDE_SIZE || seen.has(`${x},${y}`) || w.tile(x, y).kind === "wall") continue;
        seen.add(`${x},${y}`); queue.push({ x, y });
      }
    }
    for (let y = 0; y < OUTSIDE_SIZE; y++) for (let x = 0; x < w.width; x++)
      if (w.tile(x, y).kind !== "wall") assert.ok(seen.has(`${x},${y}`), `(${x}, ${y}) is cut off`);
    // The path, the roads and the entrance stay open.
    for (let y = 0; y < ENTRANCE_Y; y++) for (let x = 0; x < w.width; x++)
      if (onPath({ x, y, seed, center: w.entranceX, roads: roadsOf(w) })) assert.notEqual(w.tile(x, y).kind, "wall", `path (${x}, ${y})`);
    assert.equal(w.tile(w.entranceX, ENTRANCE_Y).kind, "stairs");
  }
});

test("the desert's pieces keep clear of the path, the arch and the buildings' yards", () => {
  const all = new DesertWorld(1, "tower", true, true, true, true, true);
  for (const p of DESERT_PIECES) {
    assert.ok(p.id in DESERT_SPRITES, p.id);
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) {
      // The gate stands astride the path on purpose, its middle open.
      if (p.id === "desert-gate") continue;
      if (y >= ENTRANCE_Y) continue;
      assert.ok(!forestProtected(all, x, y), `${p.id} at (${x}, ${y})`);
    }
  }
});

test("the desert never rains, and its weather follows the run seed", () => {
  for (let seed = 0; seed < 400; seed++) {
    const w = desertWeather(seed);
    assert.ok(w === "sunny" || w === "evening" || w === "cloudy", w);
    assert.equal(weatherOutside(seed, true), w);
  }
});

test("the desert's scatter is planned from the seed alone, on open sand only", () => {
  const w = new DesertWorld(42, "tower", true, false, true, true, false);
  const a = planDesert(w), b = planDesert(new DesertWorld(42, "tower", true, false, true, true, false));
  assert.deepEqual(a, b);
  for (const o of a.filter(o => o.flat)) {
    const x = Math.floor(o.x / 24), y = OUTSIDE_SIZE - 1 - Math.floor(o.y / 24);
    assert.equal(w.tile(x, y).kind, "floor");
    assert.ok(!forestProtected(w, x, y));
  }
  assert.ok(a.some(o => o.id === "desert-gate"));
});

test("a standing thing's shadow falls east and long in the evening, short down and right by day", () => {
  const art = { width: 4, height: 30, data: new Uint8ClampedArray(4 * 30 * 4).fill(255) };
  const o = { id: "pillar", x: 200, y: 200, width: 4, height: 30, row: 0, rise: 1, flat: false };
  const extent = (shadow: [number, number]) => {
    const shade = new Uint8Array(32 * 24 * (OUTSIDE_SIZE + 4) * 24);
    castShadow(shade, art, o, shadow);
    let right = 0, low = 0;
    shade.forEach((v, i) => { if (v) { right = Math.max(right, i % (32 * 24)); low = Math.max(low, Math.floor(i / (32 * 24))); } });
    return { right, low };
  };
  const day = extent(DESERT_SUN.sunny.shadow!), evening = extent(DESERT_SUN.evening.shadow!);
  assert.ok(evening.right > day.right + 20, "the evening's shadow is longer");
  assert.ok(day.low > evening.low, "the day's falls further south");
  assert.equal(DESERT_SUN.cloudy.shadow, null);
});

test("the dunes rise and fall over the sand, never below the ground", () => {
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < 3000; i++) { const h = sandHeight(i * 7.3, i * 3.1, 5); low = Math.min(low, h); high = Math.max(high, h); }
  assert.ok(low >= 0 && high > 8);
});

test("the hero leaves footprints on the sand, none on the road, and the wind fills them", () => {
  const w = new DesertWorld(3, "tower");
  const prints = new Footprints();
  // Along an open row of sand, then up the road.
  for (let t = 0; t <= 40; t++) prints.walk(w, 1 + t * .05, 9, t * 16);
  const onSand = prints.list.length;
  assert.ok(onSand >= 5, `${onSand} prints`);
  for (let t = 0; t <= 40; t++) prints.walk(w, w.entranceX, 1 + t * .05, 1000 + t * 16);
  assert.equal(prints.list.length, onSand, "the road keeps no prints");
  const c = { fillStyle: "", fillRect() {} } as unknown as CanvasRenderingContext2D;
  prints.draw(c, 1000 + 61_000, true);
  assert.equal(prints.list.length, onSand, "kept while motion is reduced");
  prints.draw(c, 1000 + 61_000, false);
  assert.equal(prints.list.length, 0, "filled in after a minute");
});

test("the caravan's journey plays the first time the hero crosses from Tower I to Tower II, and never again", () => {
  const g = outside(1);
  assert.equal(g.save.tutorials.caravan, false);
  g.travelForest(1);
  assert.equal(g.caravanJourney, true);
  assert.equal(g.save.tutorials.caravan, true);
  g.caravanJourney = false;
  arrive(g);
  g.travelForest(-1); arrive(g);
  assert.equal(g.caravanJourney, false, "not on the way back");
  g.travelForest(1);
  assert.equal(g.caravanJourney, false, "not a second time");
  // The mark survives a reload.
  assert.equal(decode(JSON.stringify(g.save)).tutorials.caravan, true);
});

test("the journey's sky turns from dusk through night to dawn as the land scrolls from forest to dunes", () => {
  assert.deepEqual(skyAt(0), [[52, 40, 78], [224, 136, 80]]);
  assert.deepEqual(skyAt(.45), [[10, 14, 30], [30, 38, 66]]);
  assert.deepEqual(skyAt(1), [[92, 128, 184], [240, 200, 144]]);
  assert.equal(starsAt(0), 0); assert.equal(starsAt(.45), 1); assert.equal(starsAt(1), 0);
  assert.equal(landAt(0), 0);
  assert.ok(landAt(1) > landAt(.5) && landAt(.5) > 0);
});
