import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { defaults } from "../src/save/save.ts";
import { applyUiTheme } from "../src/ui/medieval.ts";
import { spriteUrl } from "./sprite-file.ts";

test("UI sprites follow the selected theme and are restored by reset", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const classes = new Set<string>();
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { documentElement: { classList: {
      toggle(name: string, on: boolean) { if (on) classes.add(name); else classes.delete(name); },
    } } },
  });
  try {
    // Medieval, earned in an event's Store, wears the sprites as Classic does.
    const save = defaults();
    save.themes.push("medievalUi");
    save.settings.uiTheme = "medieval";
    applyUiTheme(save);
    assert.ok(classes.has("medieval"));
    assert.ok(classes.has("ui-sprites"));
    save.settings.legacyBorders = true;
    applyUiTheme(save);
    assert.ok(classes.has("legacy-borders"));
    save.settings.reduceMotion = true;
    applyUiTheme(save);
    assert.ok(classes.has("ui-sprites"));
    assert.ok(classes.has("medieval"));
    assert.ok(classes.has("reduce-motion"));
    save.themes.push("neonUi");
    save.settings.uiTheme = "neon";
    applyUiTheme(save);
    assert.ok(!classes.has("ui-sprites"));
    assert.ok(classes.has("neon"));
    applyUiTheme(save);
    applyUiTheme(defaults());
    assert.ok(classes.has("ui-sprites"), "reset restores the default pixel art");
    assert.ok(!classes.has("legacy-borders"), "reset restores continuous borders");
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("the deployed UI kit contains real PNGs at the declared native sizes", () => {
  const manifest = JSON.parse(readFileSync(spriteUrl("assets/ui/frames/manifest.json"), "utf8"));
  for (const asset of Object.values(manifest.assets) as { file: string; width: number; height: number }[]) {
    const png = readFileSync(spriteUrl(`assets/ui/frames/${asset.file}`));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", asset.file);
    assert.equal(png.readUInt32BE(16), asset.width, asset.file);
    assert.equal(png.readUInt32BE(20), asset.height, asset.file);
  }
});

test("the legacy border inventory keeps the original native sizes and six-pixel slices", () => {
  const manifest = JSON.parse(readFileSync(spriteUrl("assets/ui/frames/legacy/manifest.json"), "utf8"));
  assert.equal(Object.keys(manifest.assets).length, 16);
  for (const asset of Object.values(manifest.assets) as { file: string; width: number; height: number; slice: number }[]) {
    const png = readFileSync(spriteUrl(`assets/ui/frames/legacy/${asset.file}`));
    assert.equal(png.readUInt32BE(16), asset.width, asset.file);
    assert.equal(png.readUInt32BE(20), asset.height, asset.file);
    if (asset.slice) assert.equal(asset.slice, 6, asset.file);
  }
});
