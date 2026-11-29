// Hand-drawn Tower II decor. Dots are transparent. Each letter is one art pixel.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { encodePng } from "./ui-atlas-png.mjs";

const colors = {
  O: "29251f", H: "e1bb78", L: "c79e62", B: "b28a52", S: "8a6842", D: "604a32",
  K: "ce8050", C: "aa5c3c", R: "783e2c", W: "e8dec4", G: "baac92", X: "3a3028",
  T: "6e5234", Y: "c4a862", Z: "967c46", A: "eee0b7", M: "80603d",
};
const sprites = {
  rubble: [
    ["HHLLBB..", "HLLLLBS.", "HLLLBBSD", "LBBBSDSD", "SSSSSDDD", ".DDDDDD."],
    ["HLLB....", "HLLBS...", "LBSSD.HL", "SSSDHLBS", ".DDD.LSD", ".....SDD"],
    [".HLDBLB.", "HLDBLBBS", "LLBDLBSS", "BBDBSSSD", ".SSDSDD.", "..DDDD.."],
  ],
  shards: [
    ["KKC....K..", ".CCR..KCR.", "..RR..CRR.", "..........", "...KKC....", "....CR...."],
    ["..KCC.....", ".KCCRR.KC.", "KCRR...CR.", ".R......R.", "..........", "...KCR....", "....RR...."],
    ["......KKC.", "KKC....CRR", ".CR.....R.", "....KK....", "...KCRR...", "...CRR...."],
  ],
  urn: [
    ["...KKC...", "..KCXCR..", "...CCR...", "...KR....", "..KKCR...", ".KKCCCR..", "KKCCCCRR.", "KCCCCCRR.", "RRRRRRRR.", "KKCCCCRR.", ".KCCCRR..", "..RRRR..."],
    ["..K.K....", ".KCXXXR..", ".KXXXXRR.", ".KKXCRR..", "KKCCCCRR.", "KCCCCCRR.", "RRRRRRRR.", "KCCCCCRR.", ".KCCCRR..", "..RRRR..."],
    ["...KKCCC.......", "..KKCCCRR.KR", ".KKCCCCRKCXR", "KKCCCCRRCRXR", "KCCCCCRRCXXR", ".CCCCRRRCRR.", "..RRRRRRR..."],
  ],
  scrub: [
    ["Y....Y..Y.", ".Y...Y.Y..", "..T..TY...", "Y..T.T..Y.", ".Y.ZTT.Y..", "..T.TTT...", "...ZTT....", "...ZTZ...."],
    ["..Y.Y.Y...", ".YTZTTZY..", "YZZTYYTZY.", "TZYTZTZTY.", ".TZTYTTZ..", "..TTTZZ...", "...TZT...."],
    ["Y..Y.Y.Y..", ".Y.Y.Y..Y.", ".YY.YY.Y..", "..Y.YZY...", "..ZYZY.Z..", "...ZYZZ...", "....ZZ...."],
  ],
  skull: [
    ["..AAWW..", ".AAWWWG.", "AWWWWWGG", "AXXWWXXG", "WXXWGXXG", ".WWXWGG.", "..WGWG..", "..GG.G.."],
  ],
  bone: [
    ["AW....AW", "AWWWWWWG", "WGGGGGGG", ".G....G."],
    ["WW......", "AWG...AW", ".AWWWWAG", "..GGGGWG", "......G."],
    ["..AWWWW.", ".AWGWGWG", "AW.W.GWG", "W.W.G.GG", ".WG.G.G.", "..G.G.G."],
  ],
};

const solid = new Set(["rubble", "urn", "skull", "bone"]);
const sides = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const rgba = Object.fromEntries(Object.entries(colors).map(([key, hex]) => [key, [...Buffer.from(hex, "hex"), 255]]));
const dir = "public/assets/style";
const path = `${dir}/manifest.json`;
const manifest = JSON.parse(readFileSync(path, "utf8"));
const art = [];

for (const [kind, variants] of Object.entries(sprites)) for (const [variant, rows] of variants.entries()) {
  const id = `sand-${kind}-${variant}`;
  const width = kind === "urn" && variant === 2 ? 16 : 12;
  const height = kind === "urn" && variant !== 2 ? 16 : 12;
  const outline = Number(solid.has(kind));
  const bodyWidth = Math.max(...rows.map(row => row.replace(/\.+$/, "").length));
  const left = Math.floor((width - bodyWidth) / 2), top = height - 1 - outline - rows.length;
  const body = new Map();
  for (const [y, row] of rows.entries()) for (const [x, key] of [...row].entries()) {
    if (key !== ".") body.set((top + y) * width + left + x, key);
  }
  const pixels = Buffer.alloc(width * height * 4);
  const put = (i, key) => {
    assert.ok(i % width > 0 && i % width < width - 1 && i >= width && i < (height - 1) * width, `${id}: transparent padding`);
    pixels.set(rgba[key], i * 4);
  };
  if (outline) for (const i of body.keys()) for (const [dx, dy] of sides) {
    const neighbor = i + dx + dy * width;
    if (!body.has(neighbor)) put(neighbor, "O");
  }
  for (const [i, key] of body) put(i, key);
  const file = `${id}.png`;
  writeFileSync(`${dir}/${file}`, encodePng(width, height, pixels));
  manifest.assets[id] = { file, width, height };
  art.push({ width, height, pixels });
}
writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");

// The source sheet keeps native pixels and transparent gutters. Review sheets
// composite the same pixels over warm sandstone for contrast.
function sheet(scale, background) {
  const width = 80 * scale, height = 80 * scale;
  const pixels = Buffer.alloc(width * height * 4);
  if (background) pixels.fill(Buffer.from([73, 58, 44, 255]));
  for (const [index, sprite] of art.entries()) {
    const left = (index % 4) * 20 + (20 - sprite.width) / 2;
    const top = Math.floor(index / 4) * 20 + 18 - sprite.height;
    for (let y = 0; y < sprite.height; y++) for (let x = 0; x < sprite.width; x++) {
      const start = (y * sprite.width + x) * 4;
      if (!sprite.pixels[start + 3]) continue;
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++)
        sprite.pixels.copy(pixels, (((top + y) * scale + dy) * width + (left + x) * scale + dx) * 4, start, start + 4);
    }
  }
  return encodePng(width, height, pixels);
}

writeFileSync("assets/game-sprites/sandstone-decor.png", sheet(1, false));
const review = "test-results/sandstone-decor";
mkdirSync(review, { recursive: true });
for (const scale of [1, 8]) writeFileSync(`${review}/sandstone-${scale}x.png`, sheet(scale, true));
