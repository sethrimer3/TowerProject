// Native fixture drawn around the live flame's ember bed at (11.5, 9.5).
import { readFileSync, writeFileSync } from "node:fs";
import { encodePng } from "./ui-atlas-png.mjs";

const colors = { h: "e1bb78", b: "b28a52", c: "80603d", d: "493a2c", s: "63717b", i: "3e4c59", n: "293543" };
const bowl = [
  "hhbbbbcc",
  "chbbbbcd",
  ".cbbccd.",
  "..sinn..",
  "...sn...",
  "...si...",
  "...si...",
  "...in...",
  "..sinn..",
  "..innn..",
  "...in...",
  "...in...",
];
const pixels = Buffer.alloc(24 * 24 * 4);
for (const [y, row] of bowl.entries()) for (const [x, key] of [...row].entries()) {
  if (key !== ".") pixels.set([...Buffer.from(colors[key], "hex"), 255], ((y + 10) * 24 + x + 8) * 4);
}
const dir = "public/assets/style", file = "torch-hardware.png";
writeFileSync(`${dir}/${file}`, encodePng(24, 24, pixels));
const manifest = JSON.parse(readFileSync(`${dir}/manifest.json`, "utf8"));
manifest.assets["torch-hardware"] = { file, width: 24, height: 24 };
writeFileSync(`${dir}/manifest.json`, JSON.stringify(manifest, null, 2) + "\n");
