// Moves each loose sprite that an atlas now carries out of public/ into the
// archive (tools/sprite-sources.mjs), so the build ships it only inside the
// atlas, and points the stylesheets' url()s for it at its CSS variable.
// `npm run sprites:atlas` runs this after packing.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { archiveFile, cssVariable, looseSprites, publicFile } from "./sprite-sources.mjs";

const regions = {};
for (const atlas of ["ui", "world"]) Object.assign(regions, JSON.parse(readFileSync(`public/assets/atlases/${atlas}.json`, "utf8")).regions);
const packed = looseSprites().filter(path => regions[path]);
for (const path of packed) {
  const to = archiveFile(path);
  mkdirSync(dirname(to), { recursive: true });
  renameSync(publicFile(path), to);
}
let rewritten = 0;
for (const name of readdirSync("src/styles").filter(n => n.endsWith(".css"))) {
  const file = `src/styles/${name}`, css = readFileSync(file, "utf8");
  const next = css.replace(/url\(["']?((?:\.\.\/)+public\/(assets\/[^"')]+))["']?\)/g, (whole, _url, path) =>
    regions[path] && !existsSync(publicFile(path)) ? (rewritten++, `var(${cssVariable(path)}, none)`) : whole);
  if (next !== css) writeFileSync(file, next);
}
console.log(`Archived ${packed.length} packed sprites; ${rewritten} stylesheet references now use atlas variables.`);
