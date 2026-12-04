import { test } from "node:test";
import assert from "node:assert/strict";
import { BIOMES, TOWER_BIOMES, biomeTier, outsideArt, towerBiome } from "../src/biomes.ts";
import { DESERT_TIER } from "../src/desert.ts";

test("Towers III to IX run from the mildest biome to the most extreme", () => {
  const order = BIOMES.map((b) => b.id);
  for (let tier = 3; tier < 9; tier++) assert.ok(order.indexOf(towerBiome(tier)) < order.indexOf(towerBiome(tier + 1)), `Tower ${tier} is milder than Tower ${tier + 1}`);
  assert.equal(new Set(Object.values(TOWER_BIOMES)).size, Object.keys(TOWER_BIOMES).length, "each biome stands at one Tower");
});

test("the table alone places a biome: the desert Tower follows it", () => {
  assert.equal(towerBiome(1), "forest");
  assert.equal(DESERT_TIER, biomeTier("desert"));
  assert.equal(outsideArt(towerBiome(DESERT_TIER)), "desert");
  // Biomes without their own art yet draw the forest clearing; a Tower past the table stands in the forest.
  assert.equal(outsideArt("jungle"), "forest");
  assert.equal(towerBiome(99), "forest");
});
