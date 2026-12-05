// Composes one card face (`card-<id>.png`, 48 × 64) from its layers in
// src/sprites/cards.ts without ImageMagick: it starts from a shipped card
// (CHEST's), whose frame every card shares, clears the frame's inside to
// its flat slate, then draws each layer scaled by nearest neighbour.
// Sources are read from public/assets (loose) or assets/legacy-sprites
// (packed into the atlases). Usage: node tools/compose-card-face.mjs <id>
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { decodePng, encodePng } from "./ui-atlas-png.mjs";
import { CARD_SPRITE_LAYERS } from "../src/sprites/cards.ts";

const root = fileURLToPath(new URL("../", import.meta.url)), out = join(root, "public/assets/style");
const id = process.argv[2], layers = CARD_SPRITE_LAYERS[id];
if (!layers) throw new Error(`No card layers for ${id}`);
const source = (path) => {
  for (const base of ["public/assets", "assets/legacy-sprites"]) if (existsSync(join(root, base, path))) return decodePng(readFileSync(join(root, base, path)));
  throw new Error(`Missing ${path}`);
};
const W = 48, H = 64, pixels = Buffer.alloc(W * H * 4);
/** Draws the `sw` × `sh` region of `img` at (sx, sy) into (dx, dy) at `dw` × `dh`, nearest neighbour, alpha over. */
function blit(img, sx, sy, sw, sh, dx, dy, dw, dh) {
  for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
    const px = sx + Math.floor(((x + 0.5) * sw) / dw), py = sy + Math.floor(((y + 0.5) * sh) / dh), s = (py * img.width + px) * 4, a = img.pixels[s + 3] / 255;
    const tx = dx + x, ty = dy + y;
    if (!a || tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
    const d = (ty * W + tx) * 4, da = pixels[d + 3] / 255, oa = a + da * (1 - a);
    for (let k = 0; k < 3; k++) pixels[d + k] = Math.round((img.pixels[s + k] * a + pixels[d + k] * da * (1 - a)) / oa);
    pixels[d + 3] = Math.round(oa * 255);
  }
}
const base = source("style/card-chest.png");
base.pixels.copy(pixels);
// The frame's inside, its slate, cleared of CHEST's subject.
const SLATE = [27, 36, 48, 255];
for (let y = 6; y < 58; y++) for (let x = 6; x < 42; x++) pixels.set(SLATE, (y * W + x) * 4);
for (const { sprite, x, y, size } of layers) {
  const img = source(`style/${sprite}.png`);
  blit(img, 0, 0, img.width, img.height, x, y, size, size);
}
writeFileSync(join(out, `card-${id}.png`), encodePng(W, H, pixels));
const manifestPath = join(out, "manifest.json"), manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
manifest.assets[`card-${id}`] = { file: `card-${id}.png`, width: W, height: H };
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Composed card-${id}.png`);
