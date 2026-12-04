import { test } from "node:test";
import assert from "node:assert/strict";
import { contentsFrom, type ContentPainters } from "../src/render/boards/themed-board.ts";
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

test("alternate themes draw the native attribute symbols over the enemy art", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "Image");
  class LoadedImage {
    src = "";
    complete = true;
    naturalWidth = 9;
  }
  Object.defineProperty(globalThis, "Image", { configurable: true, value: LoadedImage });
  try {
    const drew: string[] = [];
    const canvas = {
      save() {}, restore() {},
      drawImage(image: LoadedImage) { drew.push(image.src.split("/").at(-1)!); },
    } as unknown as CanvasRenderingContext2D;
    const painters = { enemy: () => drew.push("enemy") } as unknown as ContentPainters;
    const draw = contentsFrom(painters);
    draw(canvas, { kind: "enemy" });
    assert.deepEqual(drew, ["enemy"]);
    drew.length = 0;
    draw(canvas, { kind: "enemy", enemy: { name: "Bat", strength: "normal", hp: 10, attack: 1, defense: 0, tier: 1,
      assassin: { chance: 1, factor: 2 }, ensnaring: 1, venomous: 1 } });
    assert.deepEqual(drew, ["enemy", "combat-assassin.png", "combat-snare.png", "combat-venom.png"]);
  } finally {
    if (original) Object.defineProperty(globalThis, "Image", original);
    else Reflect.deleteProperty(globalThis, "Image");
  }
});
