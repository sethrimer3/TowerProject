import { existsSync } from "node:fs";

/** A startup sprite's file, from the path the game requests
 * (`assets/style/gold.png`): its loose copy in public/ while it has one, else
 * its packed original in the archive (tools/sprite-sources.mjs). */
export function spriteUrl(path: string): URL {
  const loose = new URL(`../public/${path}`, import.meta.url);
  return existsSync(loose) ? loose : new URL(`../assets/legacy-sprites/${path.replace(/^assets\//, "")}`, import.meta.url);
}

/** A packed sprite's original in the archive, whether or not a loose copy replaces it. */
export const archivedSpriteUrl = (path: string): URL => new URL(`../assets/legacy-sprites/${path.replace(/^assets\//, "")}`, import.meta.url);
