import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { RoomWorld } from "../src/tower/room-world.ts";
import { World } from "../src/delve/world.ts";
import type { Board } from "../src/board.ts";
import { clearDecorCache, decorSourceFor, tileDecor, type TileDecor } from "../src/render/decor/decor.ts";

// Characterization hash of the decor planner: every tile of a spread of real
// Tower floors and Delve chunks is planned and hashed per board against a
// golden file, so a refactor that reorders the planner's random draws shows
// up here. Regenerate (only when a decor change is intended) with UPDATE_GOLDEN=1.
const GOLDEN = new URL("./fixtures/decor-plan.golden.json", import.meta.url);

const TOWER = Array.from({ length: 8 }, (_, s) => Array.from({ length: 12 }, (_, room) => [s + 1, room * 7] as const)).flat();
const DELVE = [11, 12, 13, 14];
/** Tower II's sandstone halls, which plan sand and props instead of moss. */
const SANDSTONE = Array.from({ length: 4 }, (_, s) => Array.from({ length: 6 }, (_, room) => [s + 21, room * 9] as const)).flat();

const plain = (d: TileDecor) => JSON.stringify(d, (_, v) => (v instanceof Uint8Array ? [...v].join("") : v));

function boards(): [string, Board, number, [number, number], [number, number]][] {
  return [
    ...TOWER.map(([seed, room]) => [`tower:${seed}:${room}`, new RoomWorld(seed, room, {}), seed, [-1, 17], [-1, 17]] as [string, Board, number, [number, number], [number, number]]),
    ...SANDSTONE.map(([seed, room]) => [`sandstone:${seed}:${room}`, new RoomWorld(seed, room, {}, 0, 2), seed, [-1, 17], [-1, 17]] as [string, Board, number, [number, number], [number, number]]),
    ...DELVE.map((seed) => [`delve:${seed}`, new World({ seed, changes: {}, floor: 0, milestone: 0 }), seed, [-1, 30], [0, 80]] as [string, Board, number, [number, number], [number, number]]),
  ];
}

function plans(each: (d: TileDecor) => void = () => {}) {
  clearDecorCache();
  const out: Record<string, string> = {};
  for (const [name, board, seed, [x0, x1], [y0, y1]] of boards()) {
    const src = decorSourceFor(board, seed)!, hash = createHash("sha256");
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const d = tileDecor(src, x, y);
        each(d);
        hash.update(plain(d));
      }
    out[name] = hash.digest("hex").slice(0, 12);
  }
  return out;
}

test("decor plans match the recorded hashes", () => {
  const actual = plans();
  if (process.env.UPDATE_GOLDEN || !existsSync(GOLDEN)) {
    writeFileSync(GOLDEN, JSON.stringify(actual, null, 1) + "\n");
    return;
  }
  assert.deepEqual(actual, JSON.parse(readFileSync(GOLDEN, "utf8")));
});

test("the decor corpus exercises every feature", () => {
  // Guards the corpus itself: the hashes above only protect features it plans.
  const seen = new Set<string>();
  plans((d) => {
    if (d.moss) seen.add("moss");
    if (d.water) seen.add("water");
    if (d.thicket) seen.add("thicket");
    if (d.drip) seen.add("drip");
    if (d.glints.length) seen.add("glints");
    if (d.flowers.length) seen.add("flowers");
    if (d.vines.length) seen.add("vines");
    for (const c of d.crates) seen.add(c.lift ? "stacked" : c.kind);
    for (const p of d.plants) seen.add(p.kind);
    if (d.sand?.includes(3)) seen.add("drift");
    for (const p of d.props ?? []) seen.add(p.kind);
  });
  const want = ["moss", "water", "thicket", "drip", "glints", "flowers", "vines", "crate", "barrel", "stacked", "tuft", "fern", "sprout", "mushrooms", "pebbles", "web",
    "drift", "rubble", "shards", "urn", "scrub", "skull", "bone"];
  assert.deepEqual(want.filter((f) => !seen.has(f)), []);
});

test("Tower II's sandstone halls drift sand instead of growing moss, vines or pools", () => {
  clearDecorCache();
  let sandy = 0, props = 0, tiles = 0;
  for (const [seed, room] of SANDSTONE) {
    const src = decorSourceFor(new RoomWorld(seed, room, {}, 0, 2), seed)!;
    assert.ok(src.sand && src.key.endsWith(":sand"));
    for (let y = 0; y < 17; y++)
      for (let x = 0; x < 17; x++) {
        const d = tileDecor(src, x, y);
        assert.ok(!d.moss && !d.water && !d.vines.length && !d.thicket && !d.plants.some((p) => p.kind !== "web"));
        tiles++;
        if (d.sand) sandy++;
        props += d.props?.length ?? 0;
      }
  }
  assert.ok(sandy > tiles * 0.2, `sand on ${sandy} of ${tiles} tiles`);
  assert.ok(props > SANDSTONE.length * 4, `${props} props`);
  // Other towers never plan sand.
  const plain = decorSourceFor(new RoomWorld(1, 3, {}, 0, 3), 1)!;
  assert.ok(!plain.sand);
  for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) assert.ok(!tileDecor(plain, x, y).sand && !tileDecor(plain, x, y).props);
});

test("the hero leaves footprints only where it walks over sand", async () => {
  const { DecorEffects } = await import("../src/render/decor/decor-effects.ts");
  const { sandAt } = await import("../src/render/decor/decor.ts");
  clearDecorCache();
  const walk = (tier: number) => {
    const seed = 21, world = new RoomWorld(seed, 9, {}, 0, tier), src = decorSourceFor(world, seed)!;
    const fx = new DecorEffects((x, y) => tileDecor(src, x, y));
    const tileAt = (x: number, y: number) => world.tile(x, y);
    let now = 0;
    // Every floor tile, row by row, in small steps: the hero glides tile to tile.
    for (let y = 0; y < 17; y++)
      for (let x = 0; x < 16; x++) {
        if (tileAt(x, y).kind !== "floor" || tileAt(x + 1, y).kind !== "floor") continue;
        fx.hero = { x, y };
        for (let k = 1; k <= 8; k++) fx.update({ src, dt: 0.03, now: (now += 30), hx: x + k / 8, hy: y, tileAt, reduceMotion: false });
      }
    return { src, fx };
  };
  const { src, fx } = walk(2);
  assert.ok(fx.prints.length > 20, `${fx.prints.length} footprints`);
  for (const p of fx.prints) assert.ok(sandAt(src, p.gx, p.gy) >= 2);
  fx.reset();
  assert.equal(fx.prints.length, 0);
  assert.equal(walk(3).fx.prints.length, 0, "no sand, no footprints");
});
