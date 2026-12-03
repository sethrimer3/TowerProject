import { test } from "node:test";
import assert from "node:assert/strict";
import { STATUS_COLORS, STATUS_PULSE_MS, statusOutlineColor, statusPulse } from "../src/sprites/status-outline.ts";
import { pixelOutline } from "../src/sprites/pixel-outline.ts";

test("status outlines breathe together from a light tint to near black and back", () => {
  assert.equal(statusPulse(0, true), 0);
  assert.equal(statusPulse(STATUS_PULSE_MS / 2, true), 1);
  assert.equal(statusPulse(STATUS_PULSE_MS, true), 0);
  // One clock for every status: the same moment is the same shade.
  for (const kind of Object.keys(STATUS_COLORS) as (keyof typeof STATUS_COLORS)[]) {
    const light = statusOutlineColor(kind, 0), dark = statusOutlineColor(kind, 1), base = STATUS_COLORS[kind];
    light.forEach((v, i) => assert.ok(v >= base[i]!, `${kind}'s light tint is lighter than its colour`));
    assert.ok(Math.max(...dark) <= 40, `${kind}'s dark end is almost black`);
  }
});

test("without motion the outline holds at its light tint", () => {
  for (const now of [0, 700, STATUS_PULSE_MS / 2, 12345]) assert.equal(statusPulse(now, false), 0);
});

test("a flat colour outline is one pixel, orthogonal, in that colour only", () => {
  // A 2x2 block: its rim is the 8 pixels beside it, never the 4 corners.
  const alpha = new Uint8ClampedArray([255, 255, 255, 255]), color = [10, 200, 30] as const;
  const px = pixelOutline(alpha, 2, 2, [color, color, color]);
  let rim = 0;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const i = (y * 4 + x) * 4;
    if (!px[i + 3]) continue;
    rim++;
    assert.deepEqual([px[i], px[i + 1], px[i + 2]], [...color]);
    assert.ok(!((x === 0 || x === 3) && (y === 0 || y === 3)), "no diagonal corner pixels");
  }
  assert.equal(rim, 8);
});
