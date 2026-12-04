import { readFileSync } from "node:fs";
import { decodePng } from "../tools/ui-atlas-png.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { HALF_PIXEL_STATUS_ICONS, STATUS_COLORS, STATUS_PULSE_MS, STATUS_ICONS, isHalfPixelIcon, statusIcon, statusIconIn, statusOutlineColor, statusPulse, useHalfPixelStatusIcons } from "../src/sprites/status-outline.ts";
import { pixelOutline } from "../src/sprites/pixel-outline.ts";
import { spriteUrl } from "./sprite-file.ts";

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

test("all five live status icons have hand-drawn twin PNGs at the same board footprint", () => {
  const sizes = [[8, 8], [11, 8], [8, 8], [7, 9], [10, 8]];
  const statuses = ["burn", "stun", "shock", "poison", "snare"] as const;
  try {
    for (const [index, kind] of statuses.entries()) {
      const id = STATUS_ICONS[kind]!;
      useHalfPixelStatusIcons(false);
      assert.equal(statusIcon(id), id);
      useHalfPixelStatusIcons(true);
      assert.equal(statusIcon(id), id + "-half");
      const base = decodePng(readFileSync(spriteUrl(`assets/style/${id}.png`)));
      const fine = decodePng(readFileSync(spriteUrl(`assets/style/${statusIcon(id)}.png`)));
      assert.deepEqual([base.width, base.height], sizes[index]);
      assert.deepEqual([fine.width, fine.height], [base.width * 2, base.height * 2]);
      let redrawn = false;
      for (let y = 0; y < fine.height; y++) for (let x = 0; x < fine.width; x++) {
        const standard = (Math.floor(y / 2) * base.width + Math.floor(x / 2)) * 4;
        const detailed = (y * fine.width + x) * 4;
        if (base.pixels.readUInt32BE(standard) !== fine.pixels.readUInt32BE(detailed)) redrawn = true;
      }
      assert.ok(redrawn, `${id} has new detail on the fine grid`);
    }
  } finally {
    useHalfPixelStatusIcons(false);
  }
});

test("the lab trap has its own pair and keeps the live snare on the tethered boot", () => {
  try {
    for (const enabled of [false, true]) {
      useHalfPixelStatusIcons(enabled);
      const suffix = enabled ? "-half" : "", scale = enabled ? 2 : 1;
      assert.equal(statusIcon(STATUS_ICONS.snare), `combat-snare${suffix}`);
      assert.equal(statusIcon("combat-snare-trap"), `combat-snare-trap${suffix}`);
      const { width, height } = decodePng(readFileSync(spriteUrl(`assets/style/combat-snare-trap${suffix}.png`)));
      assert.deepEqual([width, height], [10 * scale, 8 * scale]);
    }
  } finally {
    useHalfPixelStatusIcons(false);
  }
});

test("the lab's own switch picks either set, and only the 0.5-pixel icons get the half-pixel rim", () => {
  useHalfPixelStatusIcons(false);
  for (const [full, half] of Object.entries(HALF_PIXEL_STATUS_ICONS)) {
    assert.equal(statusIconIn(full, false), full);
    assert.equal(statusIconIn(full, true), half);
    assert.ok(isHalfPixelIcon(half), `${half} is drawn with a half-pixel outline`);
    assert.ok(!isHalfPixelIcon(full), `${full} keeps its one-pixel outline`);
  }
  // The lab's switch never changes the board's set.
  assert.equal(statusIcon("familiar-burn"), "familiar-burn");
});
