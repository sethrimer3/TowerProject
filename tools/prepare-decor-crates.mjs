// Draw the actual decor footprints, each from its own whole-pixel matrix.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { encodePng } from "./ui-atlas-png.mjs";

const colors = {
  L: "b28a52", W: "80603d", D: "493a2c", R: "a6544e", F: "693239",
  S: "63717b", I: "3e4c59",
};
const subjects = {
  "crate-8": [
    "LLLLLLLW",
    "LWWDWWWD",
    "LWWDWWRD",
    "LWDDRRWD",
    "LRRRWWWD",
    "WWWWWWWD",
    "WFFFFFFD",
    "WFDFFDFD",
  ],
  "crate-9": [
    "LLLLLLLLW",
    "LWWDWWWWD",
    "LWWDWWWRD",
    "LWWDWRRWD",
    "LWWRRWWWD",
    "LRRDWWWWD",
    "WWWWWWWWD",
    "WFFFFFFFD",
    "WFDFDFFDD",
  ],
  "crate-10": [
    "LLLLLLLLLW",
    "LWWWDWWWWD",
    "LWWWDWWWRD",
    "LWWWDWRRWD",
    "LWWWDRWWWD",
    "LWWRRWWWWD",
    "LRRWDWWWWD",
    "WWWWWWWWWD",
    "WFFFFFFFFD",
    "WFDFDDFFDD",
  ],
  "crate-11": [
    "LLLLLLLLLLW",
    "LWWWDWWWWWD",
    "LWWWDWWWWRD",
    "LWWWDWWRRWD",
    "LWWWDWRWWWD",
    "LWWWRRWWWWD",
    "LWRRDWWWWWD",
    "LRWWDWWWWWD",
    "WWWWWWWWWWD",
    "WFFFFFFFFFD",
    "WFDFDFFDFFD",
  ],
  "barrel-7": [
    ".LLLLW.",
    "LWWDWWD",
    "WWLLLLD",
    "SSSSIII",
    "WWDWWFD",
    "WWDWWFD",
    "SSSIIII",
    "WWDWFDD",
    ".WDFDD.",
  ],
  "barrel-8": [
    ".LLLLLW.",
    "LWWDWWWD",
    "LWWLLLLD",
    "SSSSIIII",
    "LWWDWWFD",
    "WWWDWWFD",
    "WWWDWFDD",
    "SSSSIIII",
    "WWDWWFDD",
    ".WDWFDD.",
  ],
  "barrel-9": [
    ".LLLLLLW.",
    "LWWDWWWWD",
    "LWWDWWWWD",
    "LWWWLLLLD",
    "SSSSSIIII",
    "LWWDWWWFD",
    "WWWDWWFDD",
    "WWDWWWFDD",
    "SSSSIIIII",
    "WWDWWFFDD",
    ".WDDWFDD.",
  ],
};

const palette = readFileSync("assets/ui-sprites/palette.ppm", "utf8")
  .replace(/#[^\n]*/g, "").trim().split(/\s+/).slice(4).map(Number);
const paletteHex = new Set(Array.from({ length: palette.length / 3 }, (_, i) =>
  Buffer.from(palette.slice(i * 3, i * 3 + 3)).toString("hex")));
for (const hex of Object.values(colors)) assert.ok(paletteHex.has(hex), hex);

const dir = "public/assets/style", manifestPath = `${dir}/manifest.json`;
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const sprites = Object.entries(subjects).map(([id, rows]) => {
  const width = Number(id.split("-")[1]), height = width + (id.startsWith("barrel-") ? 2 : 0);
  assert.equal(rows.length, height, id);
  assert.ok(rows.every(row => row.length === width), id);
  const pixels = Buffer.alloc(width * height * 4);
  for (const [i, key] of [...rows.join("")].entries()) {
    if (key === ".") continue;
    pixels.set([...Buffer.from(colors[key], "hex"), 255], i * 4);
  }
  const file = `${id}.png`;
  writeFileSync(`${dir}/${file}`, encodePng(width, height, pixels));
  manifest.assets[id] = { file, width, height };
  return { width, height, pixels };
});
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

function sheet(scale, background) {
  const width = 64 * scale, height = 32 * scale;
  const pixels = Buffer.alloc(width * height * 4);
  if (background) pixels.fill(Buffer.from([41, 53, 67, 255]));
  for (const [i, sprite] of sprites.entries()) {
    const left = i % 4 * 16 + Math.floor((16 - sprite.width) / 2);
    const top = Math.floor(i / 4) * 16 + 14 - sprite.height;
    for (let y = 0; y < sprite.height; y++) for (let x = 0; x < sprite.width; x++) {
      const source = (y * sprite.width + x) * 4;
      if (!sprite.pixels[source + 3]) continue;
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
        const dest = (((top + y) * scale + dy) * width + (left + x) * scale + dx) * 4;
        sprite.pixels.copy(pixels, dest, source, source + 4);
      }
    }
  }
  return encodePng(width, height, pixels);
}

writeFileSync("assets/game-sprites/decor-crates.png", sheet(1, false));
const review = "test-results/decor-crates";
mkdirSync(review, { recursive: true });
for (const scale of [1, 8]) writeFileSync(`${review}/decor-crates-${scale}x.png`, sheet(scale, true));
