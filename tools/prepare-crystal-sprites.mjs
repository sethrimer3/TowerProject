// Draws the Mana Crystals' placeholder icons (16 x 16, one a rarity) into
// public/assets/style/crystal-<id>.png: a faceted crystal column, clear
// white for base, then red to indigo along the spectrum, and violet for
// Divine, a crystal nothing makes yet.
// Run: node tools/prepare-crystal-sprites.mjs
import { writeFileSync } from "node:fs";
import { encodePng } from "./ui-atlas-png.mjs";

const COLORS = {
  base: [200, 216, 234],
  common: [224, 64, 64],
  uncommon: [240, 138, 42],
  rare: [242, 211, 58],
  epic: [69, 194, 90],
  legendary: [63, 126, 240],
  mythic: [91, 63, 208],
  divine: [176, 78, 232],
};
const mix = (c, t, k) => c.map((v, i) => Math.round(v + (t[i] - v) * k));
const SIZE = 16;
// The column's half-width a row: a point at the top, straight sides, a point at the foot.
const HALF = [0, 1, 2, 3, 4, 5, 5, 5, 5, 5, 5, 4, 3, 2, 1, 0];

for (const [id, color] of Object.entries(COLORS)) {
  const white = [255, 255, 255], black = [0, 0, 0];
  const shades = {
    o: mix(color, black, id === "base" ? 0.62 : 0.7),
    h: mix(color, white, 0.7),
    l: mix(color, white, 0.3),
    m: color,
    d: mix(color, black, 0.35),
  };
  const px = Buffer.alloc(SIZE * SIZE * 4);
  const put = (x, y, c, a = 255) => {
    const i = (y * SIZE + x) * 4;
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = a;
  };
  for (let y = 0; y < SIZE; y++) {
    const w = HALF[y];
    if (!w) continue;
    const left = 8 - w, right = 8 + w - 1;
    for (let x = left; x <= right; x++) {
      let shade;
      if (x === left || x === right || !HALF[y - 1] || !HALF[y + 1]) shade = "o";
      else if (y <= 5) shade = x < 8 ? "h" : "l"; // the top facets catch the light
      else if (y >= 11) shade = x < 8 ? "m" : "d"; // the foot falls into shade
      else shade = x <= left + 1 ? "h" : x < 8 ? "l" : x < right - 1 ? "m" : "d";
      put(x, y, shades[shade], id === "base" && shade !== "o" ? 225 : 255);
    }
  }
  // A glint on the upper left facet.
  put(6, 4, [255, 255, 255]);
  writeFileSync(new URL(`../public/assets/style/crystal-${id}.png`, import.meta.url), encodePng(SIZE, SIZE, px));
}
console.log(`wrote ${Object.keys(COLORS).length} crystal sprites`);
