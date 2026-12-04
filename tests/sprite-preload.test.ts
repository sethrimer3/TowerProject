import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { spriteUrl } from "./sprite-file.ts";
import { SPRITE_ASSETS } from "../src/sprites/assets.ts";

test("startup covers every deployed sprite, control frame, theme preview", () => {
  const found: string[] = [];
  // Loose files in public/ and packed originals in the archive both start up.
  function scan(root: string, path: string) {
    const dir = new URL(`../${root}/${path}`, import.meta.url);
    if (!existsSync(dir)) return;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) scan(root, `${path}/${e.name}`);
      else if (/\.(png|svg|webp|jpe?g|gif)$/i.test(e.name)) found.push(`${path}/${e.name}`);
    }
  }
  for (const dir of ["assets/style", "assets/ui/frames", "assets/themes"]) {
    scan("public", dir);
    scan("assets/legacy-sprites", dir.slice("assets/".length));
  }
  const all = found.map(p => p.startsWith("assets/") ? p : `assets/${p}`);
  assert.deepEqual([...SPRITE_ASSETS], [...new Set(all)].sort(), "regenerate with npm run sprites:manifest after adding art");
  for (const path of SPRITE_ASSETS) {
    assert.ok(!/assets\/(cards|enemies|materials|sprites|tilesets)\//.test(path), path);
    if (!path.endsWith(".png")) continue;
    const png = readFileSync(spriteUrl(path));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", path);
    assert.ok(png.readUInt32BE(16) > 0 && png.readUInt32BE(20) > 0, path);
  }
});
