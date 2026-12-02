import test from "node:test";
import assert from "node:assert/strict";
import { FRAME_TINTS } from "../src/render/frame-tints.ts";
import { atLightness, DESERT_TINT, frameBase, frameShades, type FrameSpot } from "../src/ui/frame-tint.ts";
// @ts-expect-error: a plain JavaScript tool
import { frameTintsModule } from "../tools/prepare-frame-tints.mjs";
import { readFileSync } from "node:fs";

const spot = (over: Partial<FrameSpot>): FrameSpot => ({ mode: "tower", outside: false, atLake: false, tier: 1, height: 0, seed: 7, x: 3, y: 2, ...over });

test("the frame tints match the tilesets' PNGs (rerun tools/prepare-frame-tints.mjs)", () => {
  assert.equal(readFileSync(new URL("../src/render/frame-tints.ts", import.meta.url), "utf8"), frameTintsModule());
});

test("the frame takes the colour of the ground underfoot", () => {
  assert.equal(frameBase(spot({ outside: true })), FRAME_TINTS.forest);
  assert.equal(frameBase(spot({ outside: true, atLake: true })), FRAME_TINTS.lake);
  assert.equal(frameBase(spot({ mode: "delve", outside: true })), FRAME_TINTS.forest);
  // Tower II's outside is the Sunken Sands.
  assert.equal(frameBase(spot({ outside: true, tier: 2 })), DESERT_TINT);
  assert.equal(frameBase(spot({ mode: "delve", outside: true, tier: 2 })), FRAME_TINTS.forest);
  // Tower I follows its floor tone, a new one every ten floors.
  assert.equal(frameBase(spot({ height: 0 })), FRAME_TINTS.towerOne[0]);
  assert.equal(frameBase(spot({ height: 45 })), FRAME_TINTS.towerOne[4]);
  assert.equal(frameBase(spot({ height: 131 })), FRAME_TINTS.towerOne[3]);
  for (let tier = 2; tier <= 9; tier++) assert.equal(frameBase(spot({ tier, height: 45 })), FRAME_TINTS.towers[tier]);
  assert.ok((FRAME_TINTS.delve as readonly string[]).includes(frameBase(spot({ mode: "delve" }))));
});

test("every tint reads at the same brightness on the dark frame", () => {
  const lightness = (c: string) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return (Math.max(...v) + Math.min(...v)) / 510; };
  for (const tier of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const { light, mid } = frameShades(spot({ tier }));
    assert.ok(Math.abs(lightness(light) - 0.6) < 0.01, light);
    assert.ok(Math.abs(lightness(mid) - 0.42) < 0.01, mid);
  }
  assert.equal(atLightness("#808080", 0.6), "#999999");
});
