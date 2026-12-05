// Draws Food's apple, a native 24-pixel UI sprite in the shared 27-colour
// palette (assets/ui-sprites/palette.ppm): charcoal outline, the wine ramp
// for the fruit lit from the upper left, a brown stem and a green leaf.
// Writes public/assets/style/ui-food.png and its manifest entry.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { encodePng } from "./ui-atlas-png.mjs";

const root = fileURLToPath(new URL("../", import.meta.url)), out = join(root, "public/assets/style");
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const C = {
  o: hex("#0c1016"), d: hex("#382027"), m: hex("#693239"), r: hex("#a6544e"), l: hex("#d68a86"), h: hex("#eee0b7"),
  s: hex("#493a2c"), S: hex("#80603d"), g: hex("#3c5837"), G: hex("#668348"), L: hex("#a7bd75"),
};
const N = 24, grid = Array.from({ length: N }, () => Array(N).fill("."));
// The fruit's spans by row: two shoulders either side of the stem's dip,
// round in the middle, a small dimple underneath.
const SPANS = {
  7: [[7, 10], [14, 16]], 8: [[5, 11], [13, 18]], 9: [[4, 19]], 10: [[3, 20]], 11: [[3, 20]], 12: [[3, 20]], 13: [[3, 20]],
  14: [[3, 20]], 15: [[3, 20]], 16: [[3, 20]], 17: [[4, 19]], 18: [[4, 19]], 19: [[5, 18]], 20: [[6, 11], [13, 17]],
};
const inBody = (x, y) => (SPANS[y] ?? []).some(([a, b]) => x >= a && x <= b);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  if (!inBody(x, y)) continue;
  // Light from the upper left: distance from a point up and to the left.
  const d = Math.hypot(x + 0.5 - 8.5, y + 0.5 - 10.5);
  grid[y][x] = d < 3.2 ? "l" : d < 7.6 ? "r" : d < 10 ? "m" : "d";
}
grid[10][8] = "h"; grid[10][9] = "h"; grid[11][8] = "h";
// The stem, rising a little to the right.
for (const [x, y] of [[12, 8], [12, 7], [12, 6], [13, 5], [13, 4]]) grid[y][x] = y < 6 ? "S" : "s";
// The leaf, off the stem to the right.
for (const [x, y, c] of [[14, 5, "g"], [15, 4, "G"], [16, 4, "G"], [17, 4, "L"], [15, 5, "G"], [16, 5, "G"], [17, 5, "G"], [18, 4, "L"], [16, 3, "L"], [17, 3, "L"], [18, 5, "g"]]) grid[y][x] = c;
// A charcoal outline round everything drawn.
const filled = (x, y) => x >= 0 && y >= 0 && x < N && y < N && grid[y][x] !== "." && grid[y][x] !== "o";
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
  if (grid[y][x] === "." && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => filled(x + dx, y + dy))) grid[y][x] = "o";
const pixels = Buffer.alloc(N * N * 4);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (grid[y][x] !== ".") pixels.set(C[grid[y][x]], (y * N + x) * 4);
writeFileSync(join(out, "ui-food.png"), encodePng(N, N, pixels));
const manifest = JSON.parse(readFileSync(join(out, "manifest.json"), "utf8"));
manifest.assets["ui-food"] = { file: "ui-food.png", width: N, height: N };
writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(grid.map((row) => row.join("")).join("\n"));
