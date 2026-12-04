import { test } from "node:test";
import assert from "node:assert/strict";
import { ATTRIBUTE_ROW, attributeRow } from "../src/render/tile-painters.ts";

test("attribute marks sit in one alphabetical row along the tile's foot", () => {
  assert.deepEqual(ATTRIBUTE_ROW.map((a) => a.key), [...ATTRIBUTE_ROW.map((a) => a.key)].sort());
  const one = attributeRow({ venomous: 1 });
  assert.equal(one.length, 1);
  assert.equal(one[0]!.x, 0, "a lone mark starts at the left edge, always the same place");
  const all = attributeRow({ armored: true, assassin: { chance: 1, factor: 2 }, ensnaring: 1, fast: true, flying: true, ranged: true, venomous: 1 });
  assert.equal(all.length, ATTRIBUTE_ROW.length);
  for (let i = 1; i < all.length; i++) assert.ok(all[i]!.x > all[i - 1]!.x, "left to right");
  for (const m of all) {
    assert.equal(m.y + m.h, 24, "bottoms on the tile's foot");
    assert.ok(m.x >= 0 && m.x + m.w <= 24, "inside the tile");
  }
});
