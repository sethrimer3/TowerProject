import assert from "node:assert/strict";
import test from "node:test";
import { defaults } from "../src/save/save.ts";
import { VISUAL_DETAILS, setVisualQuality, visualQuality } from "../src/ui/settings-page.ts";

test("every visual detail starts on, the slider at High", () => {
  const s = defaults().settings;
  assert.equal(visualQuality(s), VISUAL_DETAILS.length);
  assert.equal(s.decorOff, false);
  for (const key of ["weatherEffects", "cloudShadows", "waterReflections", "torchLight"] as const) assert.equal(s[key], true);
});

test("each step of the slider turns on the next detail, cheapest first", () => {
  const s = defaults().settings;
  for (let level = 0; level <= VISUAL_DETAILS.length; level++) {
    setVisualQuality(s, level);
    assert.equal(visualQuality(s), level);
  }
  setVisualQuality(s, 2);
  assert.deepEqual([s.weatherEffects, s.cloudShadows, !s.decorOff, s.waterReflections, s.torchLight], [true, true, false, false, false]);
  // Torch light is the last step: the heaviest to draw.
  assert.equal(VISUAL_DETAILS.at(-1), "torchLight");
  // Reflections need the decor's pools, so come after it.
  assert.ok(VISUAL_DETAILS.indexOf("waterReflections") > VISUAL_DETAILS.indexOf("decorOff"));
});

test("a box that skips a step makes the slider Custom", () => {
  const s = defaults().settings;
  s.weatherEffects = false;
  assert.equal(visualQuality(s), null);
  setVisualQuality(s, 1);
  s.torchLight = true;
  assert.equal(visualQuality(s), null);
});
