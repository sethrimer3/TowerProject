import { test } from "node:test";
import assert from "node:assert/strict";
import type { Tile } from "../src/entities.ts";
import { openTileRects } from "../src/render/dungeon-light.ts";
import { DecorLayer } from "../src/render/decor/decor-render.ts";
import { random } from "../src/random.ts";

/** A canvas context that accepts any call and counts drawImage. */
function fakeContext(counts: { drawImage: number }) {
  return new Proxy({} as Record<string | symbol, unknown>, {
    get: (target, prop) => prop in target ? target[prop] : prop === "drawImage" ? () => counts.drawImage++ : () => {},
    set: (target, prop, value) => ((target[prop] = value), true),
  }) as unknown as CanvasRenderingContext2D;
}

test("the open-tile clip covers exactly the tiles in view that aren't walls, in far fewer rectangles", () => {
  const rng = random(17);
  for (let trial = 0; trial < 20; trial++) {
    const walls = new Set<string>();
    for (let y = 0; y < 40; y++) for (let x = -5; x < 40; x++) if (rng() < 0.35) walls.add(`${x},${y}`);
    const world = { tile: (x: number, y: number): Tile => ({ kind: walls.has(`${x},${y}`) ? "wall" : "floor" }) };
    const f = { world, now: trial, left: 3.4 + trial / 7, bottom: 2.6, n: 17, s: 24 };
    const rects = openTileRects(f);
    let tiles = 0;
    for (let row = -1; row <= f.n; row++)
      for (let col = -1; col <= f.n; col++) {
        const x = col + Math.floor(f.left), y = Math.floor(f.bottom) + row;
        if (y < 0) continue;
        // The tile's centre on screen falls in exactly one rectangle, or none on a wall.
        const cx = (x + 0.5 - f.left) * f.s, cy = (f.n - 1 - (y - f.bottom) + 0.5) * f.s;
        let inside = 0;
        for (let i = 0; i < rects.length; i += 4)
          if (cx > rects[i]! && cx < rects[i]! + rects[i + 2]! && cy > rects[i + 1]! && cy < rects[i + 1]! + rects[i + 3]!) inside++;
        assert.equal(inside, walls.has(`${x},${y}`) ? 0 : 1, `tile ${x},${y}`);
        if (!walls.has(`${x},${y}`)) tiles++;
      }
    assert.ok(rects.length / 4 < tiles / 2, `${rects.length / 4} rectangles for ${tiles} open tiles`);
  }
});

test("the open-tile rectangles are worked out once a frame", () => {
  let lookups = 0;
  const world = { tile: (): Tile => (lookups++, { kind: "floor" }) };
  const f = { world, now: 123456, left: 0, bottom: 0, n: 9, s: 24 };
  const first = openTileRects(f);
  const after = lookups;
  assert.equal(openTileRects({ ...f }), first, "the same frame reuses them");
  assert.equal(lookups, after);
  openTileRects({ ...f, now: 123457 });
  assert.ok(lookups > after, "the next frame works them out again");
});

test("crates draw from their cache until one breaks or the tile under one changes", () => {
  const counts = { drawImage: 0 }, ctx = fakeContext(counts);
  const g = globalThis as { document?: unknown };
  const before = g.document;
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  try {
    const decor = new DecorLayer();
    decor.src = { key: "crate-cache", seed: 1, kind: () => "floor", torch: () => false, lush: () => 0, damp: () => 0, clutter: () => 0 };
    const plan = { crates: [{ x: 3, y: 9, w: 8, h: 8, lift: 0, kind: "crate", tone: 0 }], plants: [], blades: [] };
    decor["visibleTiles"] = () => [[2, 3, plan as never]];
    let kind: Tile["kind"] = "floor";
    const frame = (now: number) => decor.drawGround(ctx, {
      view: { left: 0, bottom: 0, n: 9, s: 24 }, now, tileAt: () => ({ kind }), reduceMotion: true, styledSprites: false, dpr: 2,
    });
    const cache = decor["crateCache"];
    frame(0);
    assert.equal(cache.builds, 1);
    for (let now = 16; now < 2000; now += 16) frame(now);
    assert.equal(cache.builds, 1, "a still board paints its crates once");
    decor["effects"].broken.add("crate-cache:2,3");
    frame(2000);
    assert.equal(cache.builds, 2, "a broken crate repaints them");
    kind = "potion";
    let drawn = counts.drawImage;
    frame(2016);
    assert.equal(counts.drawImage, drawn, "a crate under an item isn't drawn");
    kind = "floor";
    drawn = counts.drawImage;
    frame(2032);
    assert.ok(counts.drawImage > drawn, "taking the item shows the crate again");
    assert.equal(cache.builds, 2, "from the same picture, as nothing about it changed");
  } finally {
    g.document = before;
  }
});
