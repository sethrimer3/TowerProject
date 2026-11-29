import type { Torch } from "../entities.ts";
import { computeVisibilityPolygon } from "../torches.ts";
import { LIGHTING_CONFIG } from "./lighting.ts";
import { lightFalloff, rowCrossings } from "./torch-light.ts";
import { screenX, screenY, type BoardTiles, type FrameContext } from "./render-frame.ts";

/** Walls and closed doors occupy their whole collision tile, in every door style. */
export function blocksTorch(world: BoardTiles, x: number, y: number) {
  const kind = world.tile(x, y).kind;
  return kind === "wall" || kind === "door";
}

/** The missing direct light on open ground, sampled on the world grid
 * (`res` samples a tile, the window `tiles` square from `left`, `bottom`,
 * row 0 at the top), and which samples are open ground.
 * Scan each polygon once per row rather than once per pixel.
 * Another visible torch fills a shadow according to its light at that point. */
export function terrainShadowField(torches: readonly Torch[], world: BoardTiles, left: number, bottom: number, tiles: number, res = 12) {
  const size = Math.round(tiles * res), values = new Float32Array(size * size), open = new Uint8Array(size * size);
  const active = torches.filter((t) => t.active && t.baseIntensity > 0);
  for (let row = 0; row < size; row++) {
    const y = bottom + tiles - (row + 0.5) / res;
    const sources = active.map((t) => ({ t, xs: rowCrossings(y, t.visibilityPolygon ?? []), passed: 0 }));
    for (let col = 0; col < size; col++) {
      const x = left + (col + 0.5) / res;
      if (blocksTorch(world, Math.floor(x), Math.floor(y))) continue;
      open[row * size + col] = 1;
      let potential = 0, direct = 0;
      for (const source of sources) {
        const { t, xs } = source;
        while (source.passed < xs.length && xs[source.passed]! <= x) source.passed++;
        const v = lightFalloff(Math.hypot(x - t.x - 0.5, y - t.y - 0.5), t.lightRadius) * t.baseIntensity;
        potential = Math.max(potential, v);
        if ((xs.length - source.passed) % 2) direct = Math.max(direct, v);
      }
      if (potential > direct) values[row * size + col] = Math.sqrt(potential) * (1 - direct / potential);
    }
  }
  return { values, open, size };
}

/** The shadow is baked in square pieces of the world this many tiles
 * across, each once, so the camera gliding over them never rebakes it.
 * Three cover a Tower floor's 17 tiles with one to spare (8 would bake 24),
 * and in the Delve the work per tile walked is about the same either way,
 * in smaller bakes. */
export const SHADOW_PIECE_TILES = 6;
/** Samples a tile: the shadow is worked out this coarsely, then softened
 * and filled in between (`shadowPiecePixels`). */
const SHADOW_RES = 6;
/** The blur's reach in samples (a box run twice, nearly a Gaussian): the
 * soft edge of a shadow, like a flame's, not a point light's hard line. */
const SHADOW_BLUR = 1;
/** Samples worked out beyond a piece's edge, so the blur and the filling
 * in see past it and neighbouring pieces meet without a seam. */
const SHADOW_APRON = 2 * SHADOW_BLUR + 1;
/** Art pixels a tile: each piece is filled in at the art's own grain. */
const ART_PX = 24;
/** Pieces baked a frame at most (about a millisecond each on a desktop, a
 * few on a phone), so a floor's arrival or a door opening spreads its
 * bakes over a few frames instead of stalling one. */
const PIECE_BUDGET = 2;
/** Pieces kept (the Delve's labyrinth runs on); the least recently drawn go first. */
const PIECES_KEPT = 64;

/** Shadow alpha (0 to 1) for each art pixel of the piece whose bottom-left
 * tile is (`px`, `py`), row 0 at the top: the coarse field, blurred and
 * filled in bilinearly over open ground only, so a shadow softens across
 * the floor yet stops exactly at a wall's edge. */
export function shadowPiecePixels(torches: readonly Torch[], world: BoardTiles, px: number, py: number) {
  const tiles = SHADOW_PIECE_TILES, apron = SHADOW_APRON / SHADOW_RES;
  const field = terrainShadowField(torches, world, px - apron, py - apron, tiles + 2 * apron, SHADOW_RES);
  const n = field.size, open = Float32Array.from(field.open);
  const lit = boxBlur(field.values, n, SHADOW_BLUR), cover = boxBlur(open, n, SHADOW_BLUR);
  const blocked = new Uint8Array(tiles * tiles);
  for (let j = 0; j < tiles; j++) for (let i = 0; i < tiles; i++) blocked[j * tiles + i] = blocksTorch(world, px + i, py + tiles - 1 - j) ? 1 : 0;
  const side = tiles * ART_PX, out = new Float32Array(side * side);
  // Each art pixel's place among the samples: the apron keeps every
  // neighbour it reads inside the field.
  const place = (k: number) => SHADOW_APRON + (k + 0.5) * SHADOW_RES / ART_PX - 0.5;
  const cols = Array.from({ length: side }, (_, col) => { const f = place(col), i = Math.floor(f); return { i, t: f - i }; });
  for (let row = 0; row < side; row++) {
    const fy = place(row), j0 = Math.floor(fy), ty = fy - j0, blockedRow = Math.floor(row / ART_PX) * tiles;
    for (let col = 0; col < side; col++) {
      if (blocked[blockedRow + Math.floor(col / ART_PX)]) continue;
      const { i, t: tx } = cols[col]!, a = j0 * n + i, b = a + n;
      const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
      const c = cover[a]! * w00 + cover[a + 1]! * w10 + cover[b]! * w01 + cover[b + 1]! * w11;
      if (c > 1e-3) out[row * side + col] = Math.min(1, (lit[a]! * w00 + lit[a + 1]! * w10 + lit[b]! * w01 + lit[b + 1]! * w11) / c);
    }
  }
  return { values: out, side };
}

/** A box blur of an n×n grid, along rows then columns, run twice. */
function boxBlur(values: Float32Array, n: number, radius: number) {
  let src: Float32Array = values, dst: Float32Array = new Float32Array(values.length);
  const width = 2 * radius + 1;
  for (let pass = 0; pass < 2; pass++)
    for (const [across, along] of [[n, 1], [1, n]] as const) {
      for (let line = 0; line < n; line++) {
        const at = (k: number) => src[line * across + Math.max(0, Math.min(n - 1, k)) * along]!;
        let acc = 0;
        for (let k = -radius; k <= radius; k++) acc += at(k);
        for (let k = 0; k < n; k++) {
          dst[line * across + k * along] = acc / width;
          acc += at(k + radius + 1) - at(k - radius);
        }
      }
      [src, dst] = [dst, src];
    }
  return src;
}

/** A torch's live copy, and the blocking tiles round it (one a tile, row
 * by row) it was made for, with its light's reach and strength. */
type Geometry = { solid: Uint8Array; light: string; torch: Torch };
/** A baked piece: the torches it was baked from, and its image (null when
 * none of them casts a shadow on it). */
type Piece = { torches: Torch[]; canvas: HTMLCanvasElement | null };

/** Shared live visibility for terrain, relief, sprite lighting and cast shadows.
 * Stable Torch copies keep all downstream WeakMap bakes warm.
 * Only a changed blocking tile replaces a copy (doors opening, or a
 * Delve gate closing); pickups and enemy wounds leave it alone. */
export class TerrainShadows {
  private world: BoardTiles | null = null;
  private geometry = new WeakMap<Torch, Geometry>();
  /** Baked pieces by their bottom-left tile, least recently drawn first. */
  private pieces = new Map<string, Piece>();

  torches(f: Pick<FrameContext, "world" | "torches">): Torch[] {
    if (this.world !== f.world) {
      this.world = f.world;
      this.geometry = new WeakMap();
      this.pieces = new Map();
    }
    return f.torches.filter((t) => t.active).map((t) => {
      // Include the extra ring used by computeVisibilityPolygon's exposed faces.
      const reach = Math.ceil(t.lightRadius) + 2, size = reach * 2 + 1;
      const left = t.x - reach, bottom = t.y - reach;
      // Compared tile by tile with what the copy was made for, so the
      // common case (nothing changed) builds nothing.
      const light = `${t.x},${t.y},${t.lightRadius},${t.baseIntensity}`;
      let cached = this.geometry.get(t), same = cached?.light === light && cached.solid.length === size * size;
      const solid = same ? cached!.solid : new Uint8Array(size * size);
      for (let y = bottom, i = 0; y < bottom + size; y++)
        for (let x = left; x < left + size; x++, i++) {
          const blocked = blocksTorch(f.world, x, y) ? 1 : 0;
          if (same && solid[i] !== blocked) {
            same = false;
            // Start a fresh record, keeping the tiles already checked.
            const fresh = new Uint8Array(size * size);
            fresh.set(solid.subarray(0, i));
            return this.rebuild(t, f.world, light, fresh, i, left, bottom, size);
          }
          solid[i] = blocked;
        }
      if (same) return cached!.torch;
      return this.remake(t, light, solid, left, bottom, size);
    });
  }

  /** Finishes recording the blocking tiles from tile `i` on, then remakes the copy. */
  private rebuild(t: Torch, world: BoardTiles, light: string, solid: Uint8Array, i: number, left: number, bottom: number, size: number) {
    for (; i < size * size; i++) solid[i] = blocksTorch(world, left + (i % size), bottom + Math.floor(i / size)) ? 1 : 0;
    return this.remake(t, light, solid, left, bottom, size);
  }

  /** A fresh copy of `t` with its visibility worked out over `solid`. */
  private remake(t: Torch, light: string, solid: Uint8Array, left: number, bottom: number, size: number) {
    const isSolid = (x: number, y: number) => x < left || y < bottom || x >= left + size || y >= bottom + size || solid[(y - bottom) * size + x - left] === 1;
    const torch = { ...t, visibilityPolygon: computeVisibilityPolygon(t, isSolid) };
    this.geometry.set(t, { solid, light, torch });
    return torch;
  }

  /** The pieces in view, each a cached image blit anchored to world tiles.
   * A piece bakes the first time it shows and again only when the torches
   * reaching it change (a door opening gives a torch a fresh copy, or a
   * torch comes within the frame's reach), a few a frame; until then it
   * draws as last baked. */
  draw(f: FrameContext) {
    if (!f.torches.length || typeof document === "undefined") return;
    const k = SHADOW_PIECE_TILES, x0 = Math.floor(f.left / k), x1 = Math.floor((f.left + f.n) / k);
    const y0 = Math.floor(f.bottom / k), y1 = Math.floor((f.bottom + f.n) / k);
    const c = f.c, cfg = LIGHTING_CONFIG.shadow;
    // Pieces meet on whole device pixels, so no seam shows between them.
    const snap = (v: number) => Math.round(v * f.dpr) / f.dpr;
    let budget = PIECE_BUDGET;
    c.save();
    c.imageSmoothingEnabled = false;
    c.globalAlpha = Math.min(0.95, cfg.strength * (1 + cfg.darkBoost * f.darkness));
    for (let py = y0; py <= y1; py++)
      for (let px = x0; px <= x1; px++) {
        const key = `${px},${py}`, reaching = reachingPiece(f.torches, px * k, py * k);
        let piece = this.pieces.get(key);
        const stale = !piece || piece.torches.length !== reaching.length || piece.torches.some((t, i) => t !== reaching[i]);
        if (stale && budget > 0) {
          budget--;
          piece = { torches: reaching, canvas: bakePiece(reaching, f.world, px * k, py * k, piece?.canvas ?? null) };
        }
        if (!piece) continue;
        // Most recently drawn last, so the oldest go first past the cap.
        this.pieces.delete(key);
        this.pieces.set(key, piece);
        if (!piece.canvas) continue;
        const sx = snap(screenX(f, px * k)), sy = snap(screenY(f, py * k + k));
        c.drawImage(piece.canvas, sx, sy, snap(screenX(f, px * k + k)) - sx, snap(screenY(f, py * k)) - sy);
      }
    c.restore();
    while (this.pieces.size > PIECES_KEPT) this.pieces.delete(this.pieces.keys().next().value!);
  }
}

/** The torches whose light reaches the piece whose bottom-left tile is
 * (x, y), or the apron round it that its blur reads. */
function reachingPiece(torches: readonly Torch[], x: number, y: number) {
  const k = SHADOW_PIECE_TILES, apron = SHADOW_APRON / SHADOW_RES;
  return torches.filter((t) => {
    const cx = t.x + 0.5, cy = t.y + 0.5;
    const dx = Math.max(x - cx, 0, cx - x - k), dy = Math.max(y - cy, 0, cy - y - k);
    return t.baseIntensity > 0 && Math.hypot(dx, dy) < t.lightRadius + apron;
  });
}

/** One piece's shadow as an image at the art's grain, or null when it has none. */
function bakePiece(torches: Torch[], world: BoardTiles, x: number, y: number, reuse: HTMLCanvasElement | null) {
  if (!torches.length) return null;
  const { values, side } = shadowPiecePixels(torches, world, x, y);
  if (!values.some((v) => v > 0)) return null;
  const canvas = reuse ?? document.createElement("canvas");
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(side, side), color = LIGHTING_CONFIG.shadow.color;
  for (let i = 0; i < values.length; i++) {
    img.data[i * 4] = color[0]; img.data[i * 4 + 1] = color[1]; img.data[i * 4 + 2] = color[2];
    img.data[i * 4 + 3] = Math.round(255 * values[i]!);
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
