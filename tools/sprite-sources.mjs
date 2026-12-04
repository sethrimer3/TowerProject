// Where each startup sprite's PNG lives.
// The game ships only the two atlases plus loose PNGs still in public/.
// A packed sprite's original moves to the archive below, which keeps the
// same folders as public/assets/ but is never served or deployed.
// A loose file in public/ wins over its archived copy: it is newer art.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

export const ARCHIVE = "assets/legacy-sprites";
/** The startup sprite folders, as paths the game requests. */
export const SPRITE_DIRS = ["assets/style", "assets/ui/frames", "assets/themes"];
export const isSprite = (name) => /\.(png|svg|webp|jpe?g|gif)$/i.test(name);
/** `assets/style/gold.png` → `assets/legacy-sprites/style/gold.png`. */
export const archiveFile = (path) => join(ROOT, ARCHIVE, path.slice("assets/".length));
export const publicFile = (path) => join(ROOT, "public", path);
/** The file to read a sprite's pixels from. */
export const spriteFile = (path) => existsSync(publicFile(path)) ? publicFile(path) : archiveFile(path);

function scan(root, dir, out) {
  if (!existsSync(join(ROOT, root, dir))) return;
  for (const item of readdirSync(join(ROOT, root, dir), { withFileTypes: true })) {
    const path = join(dir, item.name).replaceAll("\\", "/");
    if (item.isDirectory()) scan(root, path, out);
    else if (isSprite(item.name)) out.add(path);
  }
}
/** Sprite paths with a loose file in public/. */
export function looseSprites(dirs = SPRITE_DIRS) {
  const out = new Set();
  for (const dir of dirs) scan("public", dir, out);
  return [...out].sort();
}
/** Sprite paths whose original sits in the archive. */
export function archivedSprites(dirs = SPRITE_DIRS) {
  const out = new Set();
  for (const dir of dirs) scan(ARCHIVE, dir.slice("assets/".length), out);
  return [...out].map(p => `assets/${p}`).sort();
}
/** Every startup sprite, loose or archived, once each. */
export const allSprites = (dirs = SPRITE_DIRS) => [...new Set([...looseSprites(dirs), ...archivedSprites(dirs)])].sort();
/** The CSS variable a stylesheet uses for a packed sprite:
 * `assets/ui/frames/legacy/button.png` → `--sprite-ui-frames-legacy-button`. */
export const cssVariable = (path) => `--sprite-${path.slice("assets/".length).replace(/\.[a-z]+$/i, "").replace(/[^a-z0-9-]/gi, "-")}`;
