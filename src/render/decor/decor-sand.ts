import { TILE_PX, type SandProp, type SandPropKind } from "./decor.ts";
import type { Rgba, TilePixels } from "./decor-bake.ts";

/** Tower II's sandstone halls, as decor-bake.ts paints them: drifted sand
 * on the surface layer, and the props lying on it (fallen sandstone,
 * pottery, urns, dry scrub, bones) on the object layer, where they may
 * spill a few pixels over a seam. The props are small pixel templates in
 * the Tower II palette, lit from the upper left like the kit; the solid
 * ones get a one-pixel orthogonal outline (never a diagonal corner pixel)
 * and every one a drop shadow down and right. */

/** The sandstone ramp, matching the Tower II walls. */
const SAND_HI: Rgba = [225, 187, 120, 1];
const SAND_LIGHT: Rgba = [199, 158, 98, 1];
const SAND: Rgba = [178, 138, 82, 1];
const SAND_SHADE: Rgba = [138, 104, 66, 1];
const SAND_THIN: Rgba = [150, 114, 70, 0.88];
const SAND_GRAIN: Rgba = [160, 124, 76, 0.9];
const OUTLINE: Rgba = [41, 37, 31, 1];
const SHADOW: Rgba = [20, 16, 12, 0.32];

/** Template letters: the sandstone ramp, clay, bone and dry scrub. */
const COLORS: Record<string, Rgba> = {
  H: SAND_HI, L: SAND_LIGHT, B: SAND, S: SAND_SHADE, D: [96, 74, 50, 1],
  K: [206, 128, 80, 1], C: [170, 92, 60, 1], R: [120, 62, 44, 1],
  W: [232, 222, 196, 1], G: [186, 172, 146, 1], X: [58, 48, 40, 1],
  T: [110, 82, 52, 1], Y: [196, 168, 98, 1], Z: [150, 124, 70, 1],
};

/** Each prop's variants, as rows of template letters ("." is empty). */
const TEMPLATES: Record<SandPropKind, string[][]> = {
  rubble: [
    ["HHLLLLB.", "HLLLLLBS", "LLLLLBBS", "SSSSSSSD", "DDDDDDDD"],
    ["HLLLB.....", "LLLBS.....", "LLBBS.HLB.", "SSSSD.LBS.", "DDDDD.SSD.", "......DDD."],
    ["HHLLLDLLLB", "HLLLLDLLBS", "LLLLDLLBBS", "LLLLDLBBBS", "SSSSDSSSSD", "DDDDDDDDDD"],
  ],
  shards: [
    [".KC.....", "KCR...K.", ".R...KCR", "...C..R.", "..KR...."],
    ["KC..K..", "CR.KCR.", ".....R.", ".KCC...", "..RR..."],
    ["...KC.", ".KCCR.", "..RR..", "K...KC", "CR...R"],
  ],
  urn: [
    ["..KCC..", "...C...", "..KCR..", ".KCCCR.", "KKCCCRR", "KCCCCCR", "CRRRRRR", "KCCCCCR", ".CCCCR.", "..RRR.."],
    ["K..C..R", "KCXXXCR", "KCCXCCR", "RRRRRRR", "KCCCCCR", ".CCCCR.", "..RRR.."],
    ["..KCCCR...", ".KCCCCCRR.", "KCCCCCCRXX", "KCCCCCCRXX", ".RCCCCCRR.", "..RRRRR..."],
  ],
  scrub: [
    ["Y..Y..Y", ".TY.YT.", "..TTT..", "Y.TTT.Y", ".TZTZT.", "..ZTZ.."],
    [".YTYTY.", "TZ.T.ZT", "Y.TZT.Y", "TZ.T.ZT", ".TYTYT."],
    ["Y..Y..Y", ".Y.Y.Y.", ".ZYZYZ.", "..ZZZ.."],
  ],
  skull: [[".WWWWW.", "WWWWWWG", "WXXWXXG", "WWWXWWG", ".GWGWG."]],
  bone: [
    ["WW.....WW", ".WWWWWWG.", "WG.....GG"],
    ["WW.....WW", ".WWWWWWG.", "WG.....GG"],
    [".W.W.W.", "WGWGWGW", "W.W.W.W", "G.G.G.G"],
  ],
};

/** Solid props wear the outline; pottery bits and scrub are too fine for one. */
const OUTLINED: ReadonlySet<SandPropKind> = new Set(["rubble", "urn", "skull", "bone"]);
/** Props that may lie either way round (lit sandstone keeps its light on the left). */
const FLIPS: ReadonlySet<SandPropKind> = new Set(["shards", "scrub", "bone"]);
export const sandPropFlipped = (p: Pick<SandProp, "kind" | "flip">) => p.flip && FLIPS.has(p.kind);

type Cell = { a: number; b: number; c: Rgba };

/** A prop's pixels relative to its root (bottom middle): body, outline and
 * shadow, in drawing order. Cached per kind, variant and facing. */
const propCache = new Map<string, { shadow: [number, number][]; outline: [number, number][]; body: Cell[] }>();
export function propPixels(p: Pick<SandProp, "kind" | "variant" | "flip">) {
  const variants = TEMPLATES[p.kind], rows = variants[p.variant % variants.length];
  const flip = sandPropFlipped(p), key = `${p.kind}:${p.variant % variants.length}:${flip}`;
  let px = propCache.get(key);
  if (px) return px;
  const h = rows.length, w = Math.max(...rows.map((r) => r.length)), x0 = -(w >> 1), y0 = -(h - 1);
  const body: Cell[] = [], filled = new Set<string>();
  rows.forEach((row, b) => [...row].forEach((ch, a) => {
    const c = COLORS[ch];
    if (!c) return;
    const at = x0 + (flip ? w - 1 - a : a), bt = y0 + b;
    body.push({ a: at, b: bt, c });
    filled.add(`${at},${bt}`);
  }));
  // The outline takes only the four orthogonal neighbours of the body, so it
  // never steps through a diagonal corner.
  const outline: [number, number][] = [];
  if (OUTLINED.has(p.kind)) {
    const seen = new Set<string>();
    for (const { a, b } of body)
      for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${a + da},${b + db}`;
        if (filled.has(k) || seen.has(k)) continue;
        seen.add(k);
        outline.push([a + da, b + db]);
      }
  }
  const solid = new Set([...filled, ...outline.map(([a, b]) => `${a},${b}`)]);
  const shadow: [number, number][] = [];
  for (const k of solid) {
    const [a, b] = k.split(",").map(Number), s = `${a + 1},${b + 1}`;
    if (!solid.has(s) && !shadow.some(([sa, sb]) => sa === a + 1 && sb === b + 1)) shadow.push([a + 1, b + 1]);
  }
  px = { shadow, outline, body };
  propCache.set(key, px);
  return px;
}

/** Paints the props, north to south, so a southern one overlaps. */
export function paintSandProps(tp: TilePixels, props: readonly SandProp[]) {
  // A prop spilling over a seam onto a wall tile is clipped there, so the
  // wall stands over it, outline and shadow included.
  const walls = new Map<number, boolean>();
  const onWall = (i: number, j: number) => {
    const dx = i < 0 ? -1 : i >= TILE_PX ? 1 : 0, dy = j < 0 ? 1 : j >= TILE_PX ? -1 : 0;
    if (!dx && !dy) return false;
    const k = (dx + 1) * 3 + dy + 1;
    let wall = walls.get(k);
    if (wall === undefined) walls.set(k, (wall = tp.src.kind(tp.x + dx, tp.y + dy) === "wall"));
    return wall;
  };
  const put = (i: number, j: number, c: Rgba) => { if (!onWall(i, j)) tp.blend(i, j, c); };
  for (const p of props) {
    const { shadow, outline, body } = propPixels(p);
    for (const [a, b] of shadow) put(p.i + a, p.j + b, SHADOW);
    for (const [a, b] of outline) put(p.i + a, p.j + b, OUTLINE);
    for (const { a, b, c } of body) put(p.i + a, p.j + b, c);
  }
}

/** Drifted sand: scattered grains, then a thin skin, then deep drifts
 * whose rims catch the light on their upper-left and shade on their
 * lower-right, with wind ripples across their tops. */
export function paintSand(tp: TilePixels, sand: Uint8Array) {
  const { x, y } = tp;
  let drew = false;
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= TILE_PX || j >= TILE_PX ? -1 : sand[j * TILE_PX + i]);
  for (let k = 0; k < sand.length; k++) {
    const lv = sand[k], i = k % TILE_PX, j = (k - i) / TILE_PX;
    if (!lv) continue;
    if (lv === 1) {
      if (tp.hash(i, j, 0x5a1) < 0.4) { tp.blend(i, j, SAND_GRAIN); drew = true; }
      continue;
    }
    drew = true;
    if (lv === 2) { tp.blend(i, j, SAND_THIN); continue; }
    const lower = (a: number, b: number) => { const v = at(a, b); return v >= 0 && v < 3; };
    if (lower(i, j + 1) || lower(i + 1, j)) tp.blend(i, j, SAND_SHADE);
    else if (lower(i, j - 1) || lower(i - 1, j)) tp.blend(i, j, SAND_LIGHT);
    else tp.blend(i, j, rippleColor(tp, x * TILE_PX + i, -y * TILE_PX + j, i, j));
  }
  return drew;
}

/** Wind ripples: long, gently wavy crests a few pixels apart, each a lit
 * line with a shaded one under it. */
function rippleColor(tp: TilePixels, gx: number, gy: number, i: number, j: number): Rgba {
  const wave = Math.round(Math.sin(gx / 6.5) * 1.6 + tp.noise(i, j, [9, 9], 0x71b) * 4);
  const phase = (((gy + wave) % 6) + 6) % 6;
  return phase === 0 ? SAND_HI : phase === 1 ? SAND_SHADE : SAND;
}
