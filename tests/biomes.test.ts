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

test("a biome's clearing keeps the forest's layout and plants only its own art", async () => {
  const { OutsideWorld } = await import("../src/outside.ts");
  const { planForest } = await import("../src/render/decor/forest-foliage.ts");
  const { BIOME_ART, biomeSprites } = await import("../src/sprites/biome-art.ts");
  for (const [biome, art] of Object.entries(BIOME_ART)) {
    const forest = new OutsideWorld(7, "tower", true), world = new OutsideWorld(7, "tower", true);
    world.biome = biome as typeof world.biome;
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) assert.deepEqual(world.tile(x, y), forest.tile(x, y), "same walls and paths");
    const plan = planForest(world), own = new Set(biomeSprites(art!));
    assert.ok(plan.length > 0);
    for (const p of plan) assert.ok(own.has(p.id), `${biome} plants ${p.id}`);
    assert.deepEqual(planForest(world), plan, "placement is repeatable");
    assert.ok(plan.some((p) => p.id === art!.landmark), `${biome}'s landmark stands somewhere`);
  }
});
