// Draws Mana's star, a native 24-pixel UI sprite in the shared 27-colour
// palette (assets/ui-sprites/palette.ppm): a five-pointed star in the blue
// ramp, lit from the upper left, with a pale glint and a charcoal outline.
// Writes public/assets/style/ui-mana.png and its manifest entry.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { encodePng } from "./ui-atlas-png.mjs";

const root = fileURLToPath(new URL("../", import.meta.url)), out = join(root, "public/assets/style");
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const C = { o: hex("#0c1016"), d: hex("#16303d"), m: hex("#315363"), b: hex("#54879a"), l: hex("#88c5db"), h: hex("#b8c2bb") };
const N = 24, grid = Array.from({ length: N }, () => Array(N).fill("."));
// The star's ten corners round the centre, the first point straight up.
const cx = 12, cy = 12.6, outer = 11.2, inner = 4.6;
const corners = Array.from({ length: 10 }, (_, k) => {
  const angle = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? inner : outer;
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
});
const inside = (x, y) => {
  let hit = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const [xi, yi] = corners[i], [xj, yj] = corners[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  if (!inside(x + 0.5, y + 0.5)) continue;
  // Light from the upper left: lighter toward it, darker away.
  const lit = (cx - (x + 0.5)) * 0.6 + (cy - (y + 0.5)) * 0.8;
  grid[y][x] = lit > 3 ? "l" : lit > -1 ? "b" : lit > -4.5 ? "m" : "d";
}
for (const [x, y] of [[10, 9], [11, 8], [10, 10]]) if (grid[y][x] !== ".") grid[y][x] = "h";
// A charcoal outline round everything drawn.
const filled = (x, y) => x >= 0 && y >= 0 && x < N && y < N && grid[y][x] !== "." && grid[y][x] !== "o";
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
  if (grid[y][x] === "." && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => filled(x + dx, y + dy))) grid[y][x] = "o";
const pixels = Buffer.alloc(N * N * 4);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (grid[y][x] !== ".") pixels.set(C[grid[y][x]], (y * N + x) * 4);
writeFileSync(join(out, "ui-mana.png"), encodePng(N, N, pixels));
const manifest = JSON.parse(readFileSync(join(out, "manifest.json"), "utf8"));
manifest.assets["ui-mana"] = { file: "ui-mana.png", width: N, height: N };
writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(grid.map((row) => row.join("")).join("\n"));
