import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { encodePng } from "./ui-atlas-png.mjs";

const FIRST_FRAME = 116, TILE = 24, VARIANTS = 6;
const corners = [
  { x: 0, y: 0, height: 3, horizontalMask: 14, seamX: 23 },
  { x: 21, y: 0, height: 3, horizontalMask: 14, seamX: 0 },
  { x: 21, y: 15, height: 9, horizontalMask: 11, seamX: 0 },
  { x: 0, y: 15, height: 9, horizontalMask: 11, seamX: 23 },
];

/** Pack six 3-pixel-wide pieces into each reserved frame, in NW/NE/SE/SW order.
 * Copy the horizontal lip/facade literally, including its edge column where
 * it crosses the seam. The renderer joins the perpendicular lip's end row. */
export function packTowerInnerCorners(pixels, width) {
  const offset = (frame, x, y) => ((Math.floor(frame / 4) * TILE + y) * width + frame % 4 * TILE + x) * 4;
  for (const [index, corner] of corners.entries()) {
    const destination = FIRST_FRAME + index;
    for (let y = 0; y < TILE; y++) {
      const start = offset(destination, 0, y);
      pixels.fill(0, start, start + TILE * 4);
    }
    for (let variant = 0; variant < VARIANTS; variant++) {
      const source = 4 + variant * 16 + corner.horizontalMask;
      for (let y = 0; y < corner.height; y++) for (let x = 0; x < 3; x++) {
        const atSeam = x === (corner.x === 0 ? 0 : 2);
        const from = offset(source, atSeam ? corner.seamX : corner.x + x, corner.y + y);
        pixels.copy(pixels, offset(destination, variant * 3 + x, y), from, from + 4);
      }
    }
  }
  return pixels;
}

export function writeTowerCornerReview(pixels, stride, directory) {
  mkdirSync(directory, { recursive: true });
  for (const scale of [1, 8]) {
    const width = 48 * scale, height = 72 * scale;
    const sheet = Buffer.alloc(width * height * 4).fill(Buffer.from([41, 53, 67, 255]));
    for (const [index, corner] of corners.entries()) {
      for (let variant = 0; variant < VARIANTS; variant++) {
        for (let y = 0; y < corner.height; y++) for (let x = 0; x < 3; x++) {
          const from = ((29 * TILE + y) * stride + index * TILE + variant * 3 + x) * 4;
          const left = (index * 12 + 4 + x) * scale, top = (variant * 12 + 1 + y) * scale;
          for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
            const to = ((top + dy) * width + left + dx) * 4;
            pixels.copy(sheet, to, from, from + 4);
          }
        }
      }
    }
    writeFileSync(join(directory, `pieces-${scale}x.png`), encodePng(width, height, sheet));
  }
}
