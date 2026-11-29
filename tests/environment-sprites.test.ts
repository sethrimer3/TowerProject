import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { decodePng } from "../tools/ui-atlas-png.mjs";
import { paintKitFlower, paintKitPlant } from "../src/render/decor/decor-bake.ts";
import { ENVIRONMENT_SPRITES, FLOWER_SPRITES, GLOWCAP_SPRITES, MOSS_SPRITES, SAND_PROP_SPRITES, VINE_SPRITES, WATER_SPRITES } from "../src/sprites/environment.ts";

test("environment PNGs retain native density and distinct material/plant variants", () => {
  const manifest = JSON.parse(readFileSync(new URL("../public/assets/style/manifest.json", import.meta.url), "utf8"));
  const hashes = new Set<string>();
  const materials = new Set<string>([...MOSS_SPRITES, ...WATER_SPRITES]), caps = new Set<string>(GLOWCAP_SPRITES);
  const sand = new Set<string>(Object.values(SAND_PROP_SPRITES).flat());
  for (const id of ENVIRONMENT_SPRITES.filter(id => !sand.has(id))) {
    const tile = materials.has(id);
    const size = tile ? 24 : caps.has(id) ? 12 : 8;
    const bytes = readFileSync(new URL(`../public/assets/style/${id}.png`, import.meta.url));
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [size, size], id);
    assert.equal(!!manifest.assets[id].tile, tile, id);
    hashes.add(createHash("sha256").update(bytes).digest("hex"));
  }
  assert.equal(hashes.size, 16, "material tones and plant silhouettes must remain distinct");
  assert.equal(VINE_SPRITES.length, 2);
});

test("flowers and glowing mushroom variants use native pixels at their planned anchors", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "Image");
  class ReadyImage { src = ""; complete = true; naturalWidth = 12; }
  Object.defineProperty(globalThis, "Image", { configurable: true, value: ReadyImage });
  const draws: unknown[][] = [];
  const c = { save() {}, restore() {}, drawImage(image: ReadyImage, ...args: number[]) { draws.push([image.src.split("/").at(-1), ...args]); } } as unknown as CanvasRenderingContext2D;
  try {
    FLOWER_SPRITES.forEach((id, color) => {
      assert.equal(paintKitFlower(c, { i: 10, j: 15, color }), true);
      assert.deepEqual(draws.at(-1), [`${id}.png`, 6, 11, 8, 8]);
    });
    GLOWCAP_SPRITES.forEach((id, variant) => {
      assert.equal(paintKitPlant(c, { kind: "mushrooms", glow: true, variant, i: 10, j: 20 }), true);
      assert.deepEqual(draws.at(-1), [`${id}.png`, 4, 10, 12, 12]);
    });
  } finally {
    if (original) Object.defineProperty(globalThis, "Image", original);
    else Reflect.deleteProperty(globalThis, "Image");
  }
});

test("sandstone sprites have native dimensions, transparent padding and orthogonal outlines", () => {
  const hashes = new Set<string>();
  for (const [kind, variants] of Object.entries(SAND_PROP_SPRITES)) for (const [variant, id] of variants.entries()) {
    const { width, height, pixels } = decodePng(readFileSync(new URL(`../public/assets/style/${id}.png`, import.meta.url)));
    assert.deepEqual([width, height], kind === "urn" ? variant === 2 ? [16, 12] : [12, 16] : [12, 12], id);
    const ink = (i: number) => pixels.subarray(i * 4, i * 4 + 3).toString("hex");
    const alpha = (i: number) => pixels[i * 4 + 3];
    let baseline = -1;
    for (let i = 0; i < width * height; i++) {
      const x = i % width, y = Math.floor(i / width);
      if (x === 0 || x === width - 1 || y === 0 || y === height - 1) assert.equal(alpha(i), 0, id);
      if (!alpha(i)) continue;
      assert.equal(alpha(i), 255, id);
      baseline = y;
      if (ink(i) === "29251f") {
        assert.ok(kind !== "shards" && kind !== "scrub", id);
        assert.ok([i - 1, i + 1, i - width, i + width].some(n => alpha(n) && ink(n) !== "29251f"), id);
      }
    }
    assert.equal(baseline, height - 2, id);
    hashes.add(createHash("sha256").update(pixels).digest("hex"));
  }
  assert.equal(hashes.size, 16);
});
