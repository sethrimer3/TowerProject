import { DOOR_OPEN_MS } from "../../config.ts";
import type { Tile } from "../../entities.ts";
import { toTileSpace, type FrameContext } from "../render-frame.ts";

/** A door just opened: the tile as it stood, where, and when (performance time). */
export type DoorOpening = { x: number; y: number; tile: Tile; at: number };

/** How far (tile pixels) each half slides out before it is gone. */
const SLIDE = 9;

/** The doors opened in the last DOOR_OPEN_MS: each splits down its middle,
 * its left half sliding left and its right half right, both fading to
 * nothing fast. `paint` draws a tile's contents in tile space (0..24).
 * The halves move in whole tile pixels, so the sprite's pixels stay
 * square; with reduced motion they fade where they stand. */
export function drawDoorsOpening(f: FrameContext, doors: readonly DoorOpening[],
  paint: (c: CanvasRenderingContext2D, t: Tile, x: number, y: number) => void) {
  for (const door of doors) {
    const age = f.now - door.at;
    if (age < 0 || age >= DOOR_OPEN_MS) continue;
    const k = age / DOOR_OPEN_MS, out = 1 - (1 - k) * (1 - k), alpha = (1 - k) * (1 - k);
    const dx = f.look.reduceMotion ? 0 : Math.round(SLIDE * out);
    for (const side of [-1, 1]) {
      const c = f.c;
      c.save();
      toTileSpace(c, f, door.x, door.y);
      c.globalAlpha *= alpha;
      c.translate(side * dx, 0);
      // Each half keeps its own side of the middle, outline and all.
      c.beginPath();
      c.rect(side < 0 ? -4 : 12, -4, 16, 32);
      c.clip();
      paint(c, door.tile, door.x, door.y);
      c.restore();
    }
  }
}
