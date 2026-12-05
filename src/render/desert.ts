import { DESERT_PIECES, type DesertPiece } from "../desert.ts";
import { BLACKSMITH, ENTRANCE_Y, MAUSOLEUM, onPath, OUTSIDE_SIZE, OutsideWorld, roadsOf, TOURNAMENT_HALL, type Weather } from "../outside.ts";
import { tileRandom } from "../random.ts";
import { drawKit, kitImage, spriteRevision } from "../sprites/kit.ts";
import { DESERT_SPRITES } from "../sprites/desert.ts";
import { forestProtected } from "./decor/forest-foliage.ts";
import type { FrameContext } from "./render-frame.ts";

/** Tiles the baked ground covers, past each side of the 20-tile desert. */
const LEFT = -6, RIGHT = 26, TOP = OUTSIDE_SIZE + 4;
const W = (RIGHT - LEFT) * 24, H = TOP * 24;
/** Board pixels: (0, 0) is the top left of the desert's top row, as the lake draws. */
const boardY = (row: number) => (OUTSIDE_SIZE - 1 - row) * 24;

/** The sand's ramp, darkest first, and the road's sandstone ramp; a pixel
 * in shadow or on a slope away from the sun moves down its own ramp, and
 * one facing the sun moves up it, so the lit ground keeps the kit's palette. */
const SAND_RAMP = ["#604a32", "#946e40", "#b88d52", "#d2a865", "#e1bb78", "#f0d79a"];
const STONE_RAMP = ["#29251f", "#604a32", "#8a6842", "#b28a52", "#c79e62", "#e1bb78"];
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const RAMPS = [SAND_RAMP, STONE_RAMP].map(r => r.map(rgb));
const key3 = (r: number, g: number, b: number) => (r << 16) | (g << 8) | b;
const RAMP_INDEX = new Map<number, [number, number]>();
RAMPS.forEach((ramp, which) => ramp.forEach(([r, g, b], i) => { if (!RAMP_INDEX.has(key3(r, g, b))) RAMP_INDEX.set(key3(r, g, b), [which, i]); }));

/** The sun for each weather: `shadow` is where a pixel one unit up casts
 * its shadow (board pixels across and down), `light` points toward the sun
 * across the ground, `slope` how steep a rise must be to catch or lose the
 * light. Daytime shadows are short and fall down and right, away from the
 * kit's upper-left light; an evening's sun is low in the west, so they
 * stretch far to the east. Cloud casts none. */
export const DESERT_SUN: Record<"sunny" | "evening" | "cloudy", { shadow: [number, number] | null; dunes: number; light: [number, number]; slope: number; lit: number; depth: number }> = {
  sunny: { shadow: [.5, .3], dunes: 1.2, light: [-.86, -.52], slope: .15, lit: .16, depth: 1 },
  evening: { shadow: [1.45, .18], dunes: 6, light: [-.99, -.12], slope: .13, lit: .12, depth: 1 },
  cloudy: { shadow: null, dunes: 0, light: [-.86, -.52], slope: .2, lit: .22, depth: 0 },
};
/** A night casts no long shadows, as cloud doesn't. */
const sunOf = (weather: Weather) => DESERT_SUN[weather === "evening" ? "evening" : weather === "sunny" ? "sunny" : "cloudy"];

type Pixels = { width: number; height: number; data: Uint8ClampedArray };
/** Something drawn standing in the desert, in board pixels. */
export type DesertObject = { id: string; x: number; y: number; width: number; height: number; row: number; rise: number; flat: boolean; depth?: number };

const SCATTER = ["desert-grass", "sand-scrub-0", "sand-scrub-1", "sand-scrub-2", "sand-bone-0", "sand-bone-1", "sand-skull-0",
  "sand-rubble-0", "sand-rubble-1", "sand-rubble-2", "sand-shards-0", "sand-shards-1", "sand-urn-1"] as const;
const SCATTER_SIZE: Record<string, [number, number]> = { "desert-grass": [24, 24], "sand-urn-1": [12, 16] };

/** The pieces, the tower and the buildings, in board pixels, and the seeded
 * scatter of small things on the open sand. Pure placement: it reads tiles
 * and coordinate hashes only, never a game stream, and changes no tile. */
export function planDesert(world: OutsideWorld): DesertObject[] {
  const objects: DesertObject[] = [];
  const piece = (p: DesertPiece) => {
    const [width, height] = DESERT_SPRITES[p.id as keyof typeof DESERT_SPRITES];
    const bottom = boardY(p.y) + 24 + (p.dy ?? 0);
    objects.push({ id: p.id, x: (p.x + p.w / 2) * 24 + (p.dx ?? 0) - width / 2, y: bottom - height, width, height, row: p.y, rise: p.rise, flat: false });
  };
  DESERT_PIECES.forEach(piece);
  for (let y = 0; y < ENTRANCE_Y; y++) for (let x = 0; x < world.width; x++) {
    if (world.tile(x, y).kind !== "floor" || forestProtected(world, x, y)) continue;
    if (tileRandom(x + 311, y - 57, world.seed) > .17) continue;
    const id = SCATTER[Math.floor(tileRandom(x - 29, y + 401, world.seed) * SCATTER.length)];
    const [width, height] = SCATTER_SIZE[id] ?? [12, 12];
    const ox = Math.floor(tileRandom(x + 7, y + 7, world.seed) * (24 - width)), oy = Math.floor(tileRandom(x + 8, y + 9, world.seed) * (24 - height));
    objects.push({ id, x: x * 24 + ox, y: boardY(y) + oy, width, height, row: y, rise: 0, flat: true });
  }
  return objects;
}

/** What else stands and casts a shadow: the tower and the buildings. */
function landmarks(world: OutsideWorld): DesertObject[] {
  const [tw, th] = DESERT_SPRITES["desert-tower-base"];
  const list: DesertObject[] = [{ id: "desert-tower-base", x: world.entranceX * 24 + 12 - tw / 2, y: boardY(ENTRANCE_Y) + 24 - th, width: tw, height: th, row: ENTRANCE_Y, rise: .7, flat: false, depth: 40 }];
  for (const [open, r, id] of [[world.blacksmith, BLACKSMITH, "blacksmith"], [world.hall, TOURNAMENT_HALL, "hall"], [world.mausoleum, MAUSOLEUM, "forest-mausoleum"]] as const)
    if (open) list.push({ id, x: (world.entranceX + r.dx) * 24, y: boardY(r.y + r.height - 1), width: r.width * 24, height: r.height * 24, row: r.y, rise: .55, flat: false });
  return list;
}

/** A smooth hash noise over board pixels, 0..1, in cells of `cell` pixels. */
function noise(x: number, y: number, cell: number, seed: number) {
  const gx = x / cell, gy = y / cell, ix = Math.floor(gx), iy = Math.floor(gy);
  const sx = gx - ix, sy = gy - iy, fx = sx * sx * (3 - 2 * sx), fy = sy * sy * (3 - 2 * sy);
  const at = (a: number, b: number) => tileRandom(ix + a + 900, iy + b - 900, seed + cell);
  const top = at(0, 0) * (1 - fx) + at(1, 0) * fx, low = at(0, 1) * (1 - fx) + at(1, 1) * fx;
  return top * (1 - fy) + low * fy;
}

/** The dunes' height under the open sand, in board pixels: ridges laid
 * across the wind from the west, each a long gentle windward slope up to a
 * crest and a short steep lee face down from it, their crests wandering
 * north to south and their height swelling and dying away across the sands. */
export const DUNE_HEIGHT = 18, DUNE_SPACING = 120;
export function sandHeight(x: number, y: number, seed: number) {
  const u = (x + noise(x, y, 90, seed + 5) * 70 + noise(x, y, 37, seed + 6) * 14) / DUNE_SPACING;
  const t = u - Math.floor(u), profile = t < .78 ? t / .78 : (1 - t) / .22;
  const swell = Math.max(0, Math.min(1, (noise(x, y, 170, seed + 7) - .3) / .4));
  return profile * swell * swell * DUNE_HEIGHT;
}

/** The dunes' light on a grid of `CELL` board pixels: how far each spot
 * sits below the sunlight grazing past the dunes toward the sun (positive:
 * in a dune's shadow) and how steeply it faces the sun. Sampled between
 * cells, so a shadow's edge is a smooth line drawn in whole pixels. */
const CELL = 4, GW = W / CELL + 1, GH = H / CELL + 1;
export function duneLight(seed: number, sun: (typeof DESERT_SUN)[keyof typeof DESERT_SUN]) {
  const height = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++)
    height[j * GW + i] = sandHeight(i * CELL + LEFT * 24, j * CELL - 4 * 24, seed);
  const at = (i: number, j: number) => height[Math.max(0, Math.min(GH - 1, j)) * GW + Math.max(0, Math.min(GW - 1, i))];
  const shadow = new Float32Array(GW * GH), facing = new Float32Array(GW * GH);
  const [lx, ly] = sun.light;
  const reach = sun.dunes;
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const here = at(i, j);
    // Toward the sun the ground must stay under a ray climbing 1/reach a pixel.
    let over = -Infinity;
    if (reach) for (let t = 1; t <= 24; t++) {
      const d = t * CELL;
      over = Math.max(over, at(Math.round(i + lx * t), Math.round(j + ly * t)) - here - d / reach);
    }
    shadow[j * GW + i] = over;
    facing[j * GW + i] = (at(Math.round(i + lx), Math.round(j + ly)) - at(Math.round(i - lx), Math.round(j - ly))) / (2 * CELL);
  }
  const sample = (field: Float32Array, x: number, y: number) => {
    const gx = Math.max(0, Math.min(GW - 1.001, x / CELL)), gy = Math.max(0, Math.min(GH - 1.001, y / CELL));
    const i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j;
    const a = field[j * GW + i], b = field[j * GW + i + 1], c = field[(j + 1) * GW + i], d = field[(j + 1) * GW + i + 1];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  };
  return { shadow: (x: number, y: number) => sample(shadow, x, y), facing: (x: number, y: number) => sample(facing, x, y) };
}

/** The Sunken Sands' scene: its ground baked once a layout and weather,
 * from the sand and road panels, shaded by the dunes' height map and the
 * long shadows of everything standing; its objects drawn behind or in
 * front of the hero by row; and the hero's footprints, filled in by the
 * wind as they age. */
export class DesertScene {
  private key = "";
  private plan: DesertObject[] = [];
  private ground: HTMLCanvasElement | null = null;
  private complete = false;
  private pixels = new Map<string, Pixels>();
  private scratch: HTMLCanvasElement | null = null;
  readonly prints: Footprints = new Footprints();

  private read(id: string): Pixels | null {
    const cached = this.pixels.get(id);
    if (cached) return cached;
    const source = kitImage(id);
    if (!source || typeof document === "undefined") return null;
    const canvas = this.scratch ??= document.createElement("canvas");
    canvas.width = source.naturalWidth; canvas.height = source.naturalHeight;
    const c = canvas.getContext("2d", { willReadFrequently: true })!;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(source, 0, 0);
    const result = { width: canvas.width, height: canvas.height, data: c.getImageData(0, 0, canvas.width, canvas.height).data };
    this.pixels.set(id, result);
    return result;
  }

  /** Keeps the plan and the baked ground in step with the world. */
  private follow(world: OutsideWorld, weather: Weather) {
    const key = [weather, world.seed, world.entranceX, world.blacksmith, world.hall, world.prevRoad, world.nextRoad, world.mausoleum, spriteRevision()].join(":");
    if (key === this.key && this.complete) return;
    const fresh = key !== this.key;
    this.key = key;
    if (fresh) { this.plan = planDesert(world); this.prints.clear(world.seed); }
    this.complete = this.bake(world, weather);
  }

  /** Paints the whole ground at one native pixel an art pixel. */
  private bake(world: OutsideWorld, weather: Weather) {
    if (typeof document === "undefined") return false;
    const sand = this.read("desert-sand"), road = this.read("desert-road");
    if (!sand || !road) return false;
    const sun = sunOf(weather), seed = world.seed, roads = roadsOf(world);
    // Every shadow cast by what stands, as ramp steps down.
    const shade = new Uint8Array(W * H);
    let casters = true;
    if (sun.shadow) for (const o of [...this.plan.filter(p => !p.flat && p.rise > 0), ...landmarks(world)]) {
      const art = this.read(o.id);
      if (!art) { casters = false; continue; }
      castShadow(shade, art, o, sun.shadow);
    }
    const canvas = this.ground ??= document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext("2d")!;
    const image = c.createImageData(W, H), out = image.data;
    const dunes = duneLight(seed, sun);
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const bx = px + LEFT * 24, by = py - 4 * 24;
        const tx = Math.floor(bx / 24), ty = OUTSIDE_SIZE - 1 - Math.floor(by / 24);
        const paved = onPath({ x: tx, y: ty, seed, center: world.entranceX, roads }) && ty >= 0 && ty <= ENTRANCE_Y;
        const panel = paved ? road : sand, size = paved ? 48 : 96;
        const sx = ((bx % size) + size) % size, sy = ((by % size) + size) % size, si = (sy * panel.width + sx) * 4;
        let r = panel.data[si], g = panel.data[si + 1], b = panel.data[si + 2];
        // A dune face turned to the sun catches it; one in another dune's
        // shadow, or turned well away, falls into shade.
        const face = dunes.facing(px, py);
        let step = dunes.shadow(px, py) > 0 || face < -sun.slope ? -1 : face > sun.lit ? 1 : 0;
        // The road's flagstones lie flat: only shadows darken them.
        if (paved) step = 0;
        step -= shade[py * W + px] ? sun.depth : 0;
        if (step) {
          const at = RAMP_INDEX.get(key3(r, g, b));
          if (at) {
            const ramp = RAMPS[at[0]];
            [r, g, b] = ramp[Math.max(0, Math.min(ramp.length - 1, at[1] + step))];
          }
        }
        const o = (py * W + px) * 4;
        out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
      }
    }
    c.putImageData(image, 0, 0);
    return casters;
  }

  /** One ground tile for the renderer's ground cache. */
  drawGround(c: CanvasRenderingContext2D, world: OutsideWorld, weather: Weather, x: number, y: number) {
    this.follow(world, weather);
    const sx = (x - LEFT) * 24, sy = (TOP - 1 - y) * 24;
    if (!this.ground || sx < 0 || sy < 0 || sx + 24 > W || sy + 24 > H) return drawKit(c, "desert-sand", -((x % 4 + 4) % 4) * 24, -((-y % 4 + 4) % 4) * 24, 96, 96);
    c.save();
    c.imageSmoothingEnabled = false;
    c.drawImage(this.ground, sx, sy, 24, 24, 0, 0, 24, 24);
    c.restore();
    return this.complete;
  }

  /** The flat scatter and footprints, then whatever stands behind the hero
   * (`back`) or in front of it (`front`), in board pixels. */
  draw(f: FrameContext, world: OutsideWorld, weather: Weather, layer: "back" | "front") {
    this.follow(world, weather);
    const c = f.c;
    c.save();
    c.translate(-f.left * f.s, (f.n - OUTSIDE_SIZE + f.bottom) * f.s);
    c.scale(f.s / 24, f.s / 24);
    c.imageSmoothingEnabled = false;
    if (layer === "back") {
      for (const o of this.plan) if (o.flat) drawKit(c, o.id, o.x, o.y, o.width, o.height);
      this.prints.draw(c, f.now, f.look.reduceMotion);
    }
    // South of the hero, in front of it; within a layer, north first.
    const front = (o: DesertObject) => o.row < f.playerY - .01;
    const standing = this.plan.filter(o => !o.flat && (layer === "front") === front(o)).sort((a, b) => b.row - a.row);
    for (const o of standing) drawKit(c, o.id, o.x, o.y, o.width, o.height);
    c.restore();
  }
}

/** Marks the ground an object's shadow falls on: each pixel of its art
 * stands as high above the ground as it is drawn above the foot of its
 * column, times its `rise`, and falls `shadow` board pixels across and down
 * a pixel of height. */
export function castShadow(shade: Uint8Array, art: Pixels, o: DesertObject, [kx, ky]: [number, number]) {
  const sx = o.width / art.width, sy = o.height / art.height, depth = o.depth ?? Math.round(Math.min(16, o.width / 3));
  for (let ax = 0; ax < art.width; ax++) {
    let foot = -1;
    for (let ay = art.height - 1; ay >= 0; ay--) if (art.data[(ay * art.width + ax) * 4 + 3]) { foot = ay; break; }
    if (foot < 0) continue;
    for (let ay = 0; ay <= foot; ay++) {
      if (!art.data[(ay * art.width + ax) * 4 + 3]) continue;
      const height = (foot - ay) * sy * o.rise;
      // Half-pixel steps along the shadow leave no gaps in a long one; each
      // column stands on ground `depth` pixels deep, north of its foot.
      for (let h = Math.max(0, height - 1); h <= height; h += .5)
        for (let k = 0; k < Math.ceil(sx); k++) {
          const gx = Math.round(o.x + ax * sx + k + h * kx) - LEFT * 24, gy = Math.round(o.y + foot * sy + h * ky) + 4 * 24;
          if (gx < 0 || gx >= W) continue;
          for (let g = Math.max(0, gy - depth); g <= Math.min(H - 1, gy); g++) shade[g * W + gx] = 1;
        }
    }
  }
}

/** The hero's footprints in the sand: one every `STRIDE` board pixels
 * walked, either side of its line, off the road and anything standing. The
 * wind fills them in: each fades in whole steps and is gone after
 * `PRINT_LIFE` seconds (kept while motion is reduced, as Tower II's are). */
export const STRIDE = 7, PRINT_LIFE = 60, MAX_DESERT_PRINTS = 600;
type Print = { gx: number; gy: number; across: boolean; born: number };
export class Footprints {
  list: Print[] = [];
  private seed = NaN;
  private last: { x: number; y: number } | null = null;
  private stride = 0;
  private foot = 1;
  clear(seed: number) { this.seed = seed; this.list = []; this.last = null; this.stride = 0; }
  /** Follows the hero (tile units, its drawn spot) to lay new prints. */
  walk(world: OutsideWorld, x: number, y: number, now: number) {
    if (world.seed !== this.seed) this.clear(world.seed);
    const last = this.last;
    this.last = { x, y };
    if (!last) return;
    const dx = x - last.x, dy = y - last.y, moved = Math.sqrt(dx * dx + dy * dy) * 24;
    if (moved > 36) { this.stride = 0; return; }
    this.stride += moved;
    if (this.stride < STRIDE) return;
    this.stride %= STRIDE;
    const across = Math.abs(dx) >= Math.abs(dy);
    this.foot = -this.foot;
    const gx = Math.round(x * 24 + 12 + (across ? 0 : this.foot * 2 - 1));
    const gy = Math.round(boardY(y) + 19 + (across ? this.foot * 2 - 1 : 0));
    const tx = Math.floor(gx / 24), ty = OUTSIDE_SIZE - 1 - Math.floor(gy / 24);
    if (world.tile(tx, ty).kind !== "floor" || onPath({ x: tx, y: ty, seed: world.seed, center: world.entranceX, roads: roadsOf(world) })) return;
    this.list.push({ gx, gy, across, born: now });
    if (this.list.length > MAX_DESERT_PRINTS) this.list.splice(0, this.list.length - MAX_DESERT_PRINTS);
  }
  /** Each print a dent darker than the sand with a lit lip below it,
   * fading in three whole steps as the wind fills it. */
  draw(c: CanvasRenderingContext2D, now: number, still: boolean) {
    if (!still) this.list = this.list.filter(p => now - p.born < PRINT_LIFE * 1000);
    for (const p of this.list) {
      const age = still ? 0 : (now - p.born) / 1000;
      const stage = age < PRINT_LIFE / 3 ? 0 : age < PRINT_LIFE * 2 / 3 ? 1 : 2;
      c.fillStyle = ["rgba(60,36,14,0.3)", "rgba(60,36,14,0.2)", "rgba(60,36,14,0.1)"][stage];
      if (p.across) c.fillRect(p.gx - 1, p.gy, 3, 2); else c.fillRect(p.gx, p.gy - 1, 2, 3);
      if (stage === 2) continue;
      c.fillStyle = stage ? "rgba(255,240,200,0.18)" : "rgba(255,240,200,0.32)";
      if (p.across) c.fillRect(p.gx - 1, p.gy + 2, 3, 1); else c.fillRect(p.gx, p.gy + 2, 2, 1);
    }
  }
}
