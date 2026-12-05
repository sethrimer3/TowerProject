import type { Board } from "../../board.ts";
import type { BoardView } from "../render-frame.ts";
import { tileRandom } from "../../random.ts";
import { decorSourceFor, FLOWER_COLORS, TILE_PX, tileDecor, tileKey, waterAt, type DecorSource, type Flower, type Plant, type TileDecor } from "./decor.ts";
import { DecorBaker, OBJECT_MARGIN, paintKitFlower, paintKitPlant, paintPlantBody, type DecorLayerKind } from "./decor-bake.ts";
import type { ShadowCaster } from "../entity-lighting.ts";
import { DecorEffects, type EffectFrame, type TileAt } from "./decor-effects.ts";
import { WaterReflections, type MirroredSprites, type ReflectionScene, type Wave } from "./decor-reflections.ts";
import { kitImage, spriteRevision } from "../../sprites/kit.ts";
import { dungeonWallDepth } from "../wall-depth.ts";
import { TileLayerCache } from "../tile-cache.ts";
import { FLOWER_LIGHTS, FLOWER_SPRITES, GLOWCAP_LIGHT, GLOWCAP_SPRITES } from "../../sprites/environment.ts";
import { drawBlades, drawCrates, DRIP_FALL, dripNow, dripRings, PixelBatch, ring, type DripNow, type Sway } from "./decor-sprites.ts";

export type { MirroredSprites } from "./decor-reflections.ts";

/** Draws the dungeon dressing planned in decor.ts. Static pixels come from
 * decor-bake.ts, which the renderer caches with the rest of the ground; the
 * live parts are drawn here every frame in world pixels (one decor pixel is
 * one of the 24 sprite units across a tile, like the hero sprite):
 * reflections, glints, drips and ripples in pools (decor-reflections.ts),
 * crates and tall grass (decor-sprites.ts), glowing blooms and fireflies,
 * and the particles and hero reactions of decor-effects.ts. Planning is
 * budgeted per frame so entering a room never stalls. */

/** One frame of the board as the decor passes see it: the view, the time in
 * ms, the board's tiles, and whether motion is reduced. */
export type DecorFrame = { view: BoardView; now: number; tileAt: TileAt; reduceMotion: boolean; styledSprites?: boolean;
  /** Device pixels a CSS pixel, for the crates' cache; without it they draw live. */
  dpr?: number;
  /** Whether the pools mirror what stands round them (Water reflections); on unless false. */
  reflections?: boolean };
/** One step of the live effects: seconds since the last, the time in ms,
 * the hero's interpolated tile position, the board's tiles, and whether
 * motion is reduced. */
export type DecorStep = Omit<EffectFrame, "src">;
export type DecorGlow = { x: number; y: number; rgb: readonly number[]; radius: number; strength: number };

const GLOWCAP: readonly number[] = [140, 240, 170];

/** A tile and its plan. */
type DecorTile = [number, number, TileDecor];
/** The crates and tall grass standing on floor in view. */
type Standing = { crates: DecorTile[]; thickets: DecorTile[] };
/** The hero sprite's top-left corner in world pixels. */
type HeroPixels = { hgx: number; hgy: number };

export class DecorLayer {
  private styledSprites = false;
  src: DecorSource | null = null;
  private world: Board | null = null;
  private baker = new DecorBaker();
  private effects = new DecorEffects((x, y) => this.plan(x, y));
  private reflections = new WaterReflections();
  /** Tiles already planned; planning past these is budgeted per frame. */
  private plannedTiles = new Set<number>();
  /** The decorated tiles in view, rebuilt only when the view moves a whole
   * tile (or while some are still waiting to be planned). */
  private visible: { key: string; tiles: DecorTile[]; complete: boolean } = { key: "", tiles: [], complete: false };
  private glowCache: DecorGlow[] | null = null;
  /** The crates and barrels standing in view (and the tile round it), drawn
   * once and reused until one breaks, a tile under one changes, the view
   * moves a tile or the art changes: no margin, so its key, made from the
   * crates in view, covers every tile it holds. */
  private crateCache = new TileLayerCache(0, 0);
  private glowStyleKey = "";
  /** Tiles planned per frame at most, so entering a room never stalls. */
  planBudget = 60;
  private planned = 0;

  /** Crates broken this session, by source + tile. */
  get broken() {
    return this.effects.broken;
  }
  get particles() {
    return this.effects.particles;
  }
  get ripples() {
    return this.effects.ripples;
  }
  /** Whether anything live is still settling (flying pieces, spreading
   * ripples, grass still wobbling), so the frame rate shouldn't drop yet. */
  get busy() {
    return this.effects.busy;
  }

  /** The source's key, or null off the dungeon: part of the ground cache's key. */
  get key() {
    return this.src?.key ?? null;
  }

  /** Points the layer at the current board; clears live effects on change. */
  sync(world: Board, seed: number) {
    if (world === this.world) return;
    this.world = world;
    const src = decorSourceFor(world, seed);
    if (src?.key !== this.src?.key) {
      this.baker.clear();
      this.plannedTiles.clear();
      this.visible = { key: "", tiles: [], complete: false };
      this.glowCache = null;
      this.effects.reset();
    }
    this.src = src;
  }

  /** Paints tile (x, y)'s baked `layer`, in tile units (0..24), for the
   * renderer's cached decor: its surface (moss, water) inside the tile, or
   * its objects (vines, flowers, plants), which may spill OBJECT_MARGIN
   * past each edge. Every tile's surface goes down before any tile's
   * objects, so no seam cuts an object off. False while the tile is still
   * waiting to be planned. */
  bakeTile(c: CanvasRenderingContext2D, x: number, y: number, styled = false, layer: DecorLayerKind = "surface") {
    if (styled && this.world?.tile(x, y)?.kind === "wall" && dungeonWallDepth(this.world, x, y) === 2) return true;
    const d = this.plan(x, y);
    if (!d) return false;
    if (d.empty) return true;
    const img = this.baker.bake(this.src!, x, y, d, styled, layer);
    if (img) {
      const m = layer === "objects" ? OBJECT_MARGIN : 0;
      c.save(); c.imageSmoothingEnabled = false;
      c.drawImage(img, -m, -m, TILE_PX + 2 * m, TILE_PX + 2 * m);
      c.restore();
    }
    return true;
  }

  /** Advances live effects and reacts to the hero. */
  update(step: DecorStep) {
    this.planned = 0;
    if (this.src) this.effects.update({ src: this.src, ...step });
  }

  // ---------------------------------------------------------------- planning

  /** The plan for a tile if ready; plans a limited number per frame. */
  private plan(x: number, y: number): TileDecor | null {
    const src = this.src;
    if (!src) return null;
    const key = tileKey(x, y);
    if (!this.plannedTiles.has(key)) {
      if (this.planned >= this.planBudget) return null;
      this.planned++;
      this.plannedTiles.add(key);
    }
    return tileDecor(src, x, y);
  }

  private visibleTiles(v: BoardView) {
    const key = `${Math.floor(v.left)},${Math.floor(v.bottom)},${v.n}`;
    if (this.visible.key === key && this.visible.complete) return this.visible.tiles;
    const tiles: DecorTile[] = [];
    let complete = true;
    for (let row = -1; row <= v.n; row++)
      for (let col = -1; col <= v.n; col++) {
        const x = col + Math.floor(v.left), y = Math.floor(v.bottom) + row;
        if (y < 0) continue;
        const d = this.plan(x, y);
        if (!d) complete = false;
        else if (!d.empty) tiles.push([x, y, d]);
      }
    this.visible = { key, tiles, complete };
    this.glowCache = null;
    return tiles;
  }

  private eachTile(v: BoardView, fn: (x: number, y: number, d: TileDecor) => void) {
    for (const [x, y, d] of this.visibleTiles(v)) fn(x, y, d);
  }

  /** Applies the world-pixel transform: tile (x, y) starts at (24x, -24y). */
  private worldSpace(c: CanvasRenderingContext2D, v: BoardView) {
    c.translate(-v.left * v.s, (v.n - 1 + v.bottom) * v.s);
    c.scale(v.s / TILE_PX, v.s / TILE_PX);
  }

  // ---------------------------------------------------------------- ground

  /** The live ground decor: reflections, glints, drips, ripples, crates,
   * and tall grass. (The static pixels come from bakeTile, which the
   * renderer caches with the rest of the ground.) */
  drawGround(c: CanvasRenderingContext2D, f: DecorFrame, sprites?: MirroredSprites) {
    this.styledSprites = !!f.styledSprites;
    const src = this.src;
    if (!src) return;
    c.save();
    this.worldSpace(c, f.view);
    c.imageSmoothingEnabled = false;
    const px = new PixelBatch(), t = f.now / 1000;
    const standing: Standing = { crates: [], thickets: [] };
    this.eachTile(f.view, (x, y, d) => {
      addStanding(standing, [x, y, d], f.tileAt);
      if (!f.reduceMotion) surfaceSparkle(px, src, [x, y, d], t);
    });
    // Reflections sit on the water, under its glints and ripple rings.
    if (f.reflections !== false) this.reflections.draw(c, this.reflectionScene(f, sprites));
    this.drawRipples(px, src, f.now);
    drawFootprints(px, this.effects.prints);
    px.flush(c);
    if (f.dpr) {
      c.restore();
      this.drawCachedCrates(c, f, standing.crates, f.dpr);
      c.save();
      this.worldSpace(c, f.view);
      c.imageSmoothingEnabled = false;
    } else for (const tile of standing.crates) this.drawCratesAt(c, tile);
    for (const [x, y, d] of standing.thickets) drawBlades(px, d.blades, this.sway(x, y, t, f.reduceMotion), null);
    px.flush(c);
    c.restore();
  }

  private reflectionScene({ view, now, tileAt, reduceMotion }: DecorFrame, sprites?: MirroredSprites): ReflectionScene {
    const src = this.src!, pools: DecorTile[] = [];
    this.eachTile(view, (x, y, d) => {
      if (d.water && d.waterCount) pools.push([x, y, d]);
    });
    return {
      key: src.key + (this.styledSprites ? `:kit:${spriteRevision()}` : ""), pools, now, reduceMotion, tileAt, sprites,
      waves: () => this.waves(view, now),
      plan: (x, y) => this.plan(x, y),
      isBroken: (x, y) => this.effects.isBroken(src.key, x, y),
      drawCrates: (ctx, x, y, d) => this.drawCratesAt(ctx, [x, y, d]),
    };
  }

  /** Rings spreading on the water right now: the hero's ripples and the
   * ceiling drips. */
  private waves(v: BoardView, now: number) {
    const out: Wave[] = this.effects.ripples.map((r) => ({ gx: r.gx, gy: r.gy, r: ((now - r.t0) / 1000) * r.speed, fade: 1 - (now - r.t0) / r.life }));
    const t = now / 1000;
    this.eachTile(v, (x, y, d) => {
      if (!d.drip) return;
      const s = dripNow(x, y, d.drip, t), age = s.local - DRIP_FALL;
      if (age >= 0 && age < 1.8) out.push({ gx: s.gx, gy: s.gy, r: age * 11, fade: 1 - age / 1.8 });
    });
    return out;
  }

  /** The hero's ripples: a bright ring with a fainter one inside it. */
  private drawRipples(px: PixelBatch, src: DecorSource, now: number) {
    for (const r of this.effects.ripples) {
      const age = (now - r.t0) / 1000, fade = 1 - (now - r.t0) / r.life, radius = age * r.speed;
      ring(px, src, { gx: r.gx, gy: r.gy, r: radius }, `rgba(176,214,228,${(fade * 0.8).toFixed(2)})`);
      if (radius > 4) ring(px, src, { gx: r.gx, gy: r.gy, r: radius - 4 }, `rgba(120,168,188,${(fade * 0.5).toFixed(2)})`);
    }
  }

  /** The crates in view from their cache (screen space on `c`). */
  private drawCachedCrates(c: CanvasRenderingContext2D, f: DecorFrame, crates: DecorTile[], dpr: number) {
    const src = this.src!, at = new Map<string, DecorTile>();
    let key = `${src.key}|${this.styledSprites ? `kit:${spriteRevision()}` : ""}|${Math.floor(f.view.left)},${Math.floor(f.view.bottom)},${f.view.n}`;
    for (const tile of crates) {
      const [x, y] = tile, broken = this.effects.isBroken(src.key, x, y);
      at.set(`${x},${y}`, tile);
      key += `;${x},${y}${broken ? "x" : ""}`;
    }
    if (!crates.length) return;
    this.crateCache.draw(c, f.view, dpr, key, f.now, [-Infinity, Infinity], (ctx, x, y) => {
      const tile = at.get(`${x},${y}`);
      if (!tile) return true;
      // drawCrates paints in world pixels: tile (x, y) starts at (24x, -24y).
      ctx.translate(-x * TILE_PX, y * TILE_PX);
      this.drawCratesAt(ctx, tile);
      return true;
    });
  }

  private drawCratesAt(c: CanvasRenderingContext2D, [x, y, d]: DecorTile) {
    drawCrates(c, x, y, d.crates, this.effects.isBroken(this.src!.key, x, y), this.styledSprites);
  }

  /** Small solid objects use their real sprite and ground contact, never a tile-sized box. */
  shadowCasters(f: DecorFrame): ShadowCaster[] {
    const src = this.src, out: ShadowCaster[] = [];
    if (!src) return out;
    this.eachTile(f.view, (x, y, d) => {
      if (f.tileAt(x, y).kind === "wall") return;
      if (f.tileAt(x, y).kind === "floor" && !this.effects.isBroken(src.key, x, y))
        for (const crate of d.crates) {
          const base = crate.y + crate.h;
          out.push({ x, y, base, prop: true,
            key: `prop:${crate.kind}:${crate.x},${crate.y},${crate.w},${crate.h},${crate.lift},${crate.tone}`,
            sampleX: x + (crate.x + crate.w / 2) / TILE_PX, sampleY: y + 1 - base / TILE_PX,
            draw: (c) => drawCrates(c, 0, 0, [crate], false, !!f.styledSprites, false),
          });
        }
      for (const plant of d.plants) {
        if (plant.kind === "web" || plant.kind === "pebbles") continue;
        const base = Math.min(TILE_PX, plant.j + 2);
        out.push({ x, y, base, prop: true,
          key: `plant:${plant.kind}:${plant.i},${plant.j},${plant.variant},${!!plant.glow}`,
          sampleX: x + (plant.i + 0.5) / TILE_PX, sampleY: y + 1 - base / TILE_PX,
          draw: (c) => paintPlantBody(c, plant, src, x, y, !!f.styledSprites),
        });
      }
    });
    return out.concat(this.effects.shadowCasters(f.view, f.reduceMotion));
  }

  /** How tile (x, y)'s tall grass moves this frame. */
  private sway(x: number, y: number, t: number, reduceMotion: boolean): Sway {
    const hero = this.effects.hero;
    return {
      ox: x * TILE_PX, oy: -y * TILE_PX, t,
      stir: reduceMotion ? 0 : this.effects.stirAt(x, y),
      heroGx: hero.x * TILE_PX + 12, heroGy: -hero.y * TILE_PX + 19,
      breeze: !reduceMotion,
    };
  }

  // ---------------------------------------------------------------- glow

  /** Glowing flowers and caps as light sources for the darkness pass. */
  glows(v: BoardView, styled = false): DecorGlow[] {
    const styleKey = styled ? `kit:${spriteRevision()}` : "original";
    if (styleKey !== this.glowStyleKey) { this.glowCache = null; this.glowStyleKey = styleKey; }
    this.visibleTiles(v);
    if (this.glowCache) return this.glowCache;
    const out: DecorGlow[] = (this.glowCache = []);
    this.eachTile(v, (x, y, d) => {
      for (const f of d.flowers)
        out.push({
          x: x + (f.i + 0.5) / TILE_PX - 0.5, y: y + 0.5 - (f.j + 0.5) / TILE_PX,
          rgb: styled && kitImage(FLOWER_SPRITES[f.color]) ? FLOWER_LIGHTS[f.color] : FLOWER_COLORS[f.color], radius: 0.62, strength: 0.5,
        });
      for (const p of d.plants)
        if (p.kind === "mushrooms" && p.glow)
          out.push({ x: x + (p.i + 0.5) / TILE_PX - 0.5, y: y + 0.5 - (p.j - 1) / TILE_PX,
            rgb: styled && kitImage(GLOWCAP_SPRITES[p.variant]) ? GLOWCAP_LIGHT : GLOWCAP, radius: 0.5, strength: 0.42 });
    });
    return out;
  }

  /** Emitted light drawn over the darkness: bright bloom pixels on the
   * glowing flowers and caps, plus fireflies over lush spots. Stronger the
   * darker the dungeon (`k` = 0 at default brightness, 1 at darkest). */
  drawGlow(c: CanvasRenderingContext2D, f: Omit<DecorFrame, "tileAt">, k: number) {
    if (!this.src || k <= 0) return;
    const glow: GlowFrame = { t: f.now / 1000, k, pulse: !f.reduceMotion }, px = new PixelBatch();
    c.save();
    this.worldSpace(c, f.view);
    c.globalCompositeOperation = "lighter";
    this.eachTile(f.view, (x, y, d) => {
      bloom(px, [x, y, d], glow, c, !!f.styledSprites);
      if (!f.reduceMotion && this.hasFireflies([x, y, d])) firefly(px, [x, y], glow);
    });
    this.effects.drawSporeGlow(px, k);
    px.flush(c);
    c.restore();
  }

  /** Fireflies drift over some overgrown and flowering spots. */
  private hasFireflies([x, y, d]: DecorTile) {
    return (d.thicket || d.flowers.length > 0) && tileRandom(x, y, this.src!.seed ^ 0xf1f) < 0.4;
  }

  // ---------------------------------------------------------------- foreground

  /** World-pixel box around everything drawForeground would draw this
   * frame, or null when it would draw nothing, so the renderer can skip or
   * shrink its darkened foreground pass. */
  foregroundBounds({ view, now, tileAt, reduceMotion }: DecorFrame) {
    const src = this.src;
    if (!src) return null;
    const box = new Bounds(), { hgx, hgy } = this.heroPixels();
    if (this.grassAroundHero(tileAt) || waterAt(src, hgx + 12, hgy + 21)) box.add(hgx - 4, hgy, hgx + TILE_PX + 4, hgy + TILE_PX + 1);
    this.effects.particleBounds(box.add);
    if (!reduceMotion) {
      const t = now / 1000;
      this.eachTile(view, (x, y, d) => {
        const s = d.drip && dripNow(x, y, d.drip, t);
        if (s && s.local < DRIP_FALL) box.add(s.gx - 1, s.gy - 48, s.gx + 2, s.gy + 3);
      });
    }
    return box.result();
  }

  /** Things in front of the hero: grass over its feet, the water line,
   * flying splinters and falling drips. */
  drawForeground(c: CanvasRenderingContext2D, { view, now, tileAt, reduceMotion, styledSprites }: DecorFrame) {
    this.styledSprites = !!styledSprites;
    const src = this.src;
    if (!src) return;
    const t = now / 1000, px = new PixelBatch();
    c.save();
    this.worldSpace(c, view);
    c.imageSmoothingEnabled = false;
    const hero = this.heroPixels(), { hgx, hgy } = hero;
    // Only blades rooted at or below the hero's feet stand in front of it.
    const area = { gx0: hgx + 2, gx1: hgx + 22, gy0: hgy + 20, gy1: hgy + 24 };
    this.eachTileAroundHero((x, y) => {
      const d = this.plan(x, y);
      if (d?.thicket && tileAt(x, y).kind === "floor") drawBlades(px, d.blades, this.sway(x, y, t, reduceMotion), area);
      return false;
    });
    wetFeet(px, src, hero);
    this.eachTile(view, (x, y, d) => {
      if (d.drip && !reduceMotion) fallingDrop(px, dripNow(x, y, d.drip, t));
    });
    this.effects.drawParticles(px);
    px.flush(c);
    c.restore();
  }

  private heroPixels(): HeroPixels {
    const hero = this.effects.hero;
    return { hgx: Math.round(hero.x * TILE_PX), hgy: Math.round(-hero.y * TILE_PX) };
  }

  /** Visits the 3x3 tiles around the hero, row by row, until `fn` returns true. */
  private eachTileAroundHero(fn: (x: number, y: number) => boolean) {
    const tx = Math.round(this.effects.hero.x), ty = Math.round(this.effects.hero.y);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if (fn(tx + dx, ty + dy)) return true;
    return false;
  }

  private grassAroundHero(tileAt: TileAt) {
    return this.eachTileAroundHero((x, y) => !!this.plan(x, y)?.thicket && tileAt(x, y).kind === "floor");
  }
}

/** A growing world-pixel box. */
class Bounds {
  private x0 = Infinity;
  private y0 = Infinity;
  private x1 = -Infinity;
  private y1 = -Infinity;
  add = (ax: number, ay: number, bx: number, by: number) => {
    this.x0 = Math.min(this.x0, ax); this.y0 = Math.min(this.y0, ay);
    this.x1 = Math.max(this.x1, bx); this.y1 = Math.max(this.y1, by);
  };
  result() {
    return this.x0 === Infinity ? null : { x0: this.x0, y0: this.y0, x1: this.x1, y1: this.y1 };
  }
}

/** Files a tile's crates and tall grass, if it is floor. */
function addStanding(standing: Standing, tile: DecorTile, tileAt: TileAt) {
  const [x, y, d] = tile;
  if (tileAt(x, y).kind !== "floor") return;
  if (d.crates.length) standing.crates.push(tile);
  if (d.thicket) standing.thickets.push(tile);
}

/** Glints catching the light on a pool, and a drip's rings. */
function surfaceSparkle(px: PixelBatch, src: DecorSource, [x, y, d]: DecorTile, t: number) {
  for (const [i, j] of d.glints) {
    const s = Math.sin(t * 1.4 + i * 0.9 + j * 1.7 + x * 3.1 + y * 1.3);
    if (s > 0.55) px.add(`rgba(196,228,238,${((s - 0.55) * 1.6).toFixed(2)})`, x * TILE_PX + i, -y * TILE_PX + j, 2, 1);
  }
  if (d.drip) dripRings(px, src, dripNow(x, y, d.drip, t));
}

/** The hero's feet sink below the surface of a pool. */
function wetFeet(px: PixelBatch, src: DecorSource, { hgx, hgy }: HeroPixels) {
  for (let j = 20; j < 24; j++)
    for (let i = 5; i < 20; i++)
      if (waterAt(src, hgx + i, hgy + j)) px.add(j === 20 ? "rgba(150,196,214,0.55)" : "rgba(34,70,92,0.6)", hgx + i, hgy + j);
}

/** A drop falling from the ceiling, accelerating toward its landing spot. */
function fallingDrop(px: PixelBatch, { gx, gy: landing, local }: DripNow) {
  if (local >= DRIP_FALL) return;
  const k = local / DRIP_FALL, gy = landing - Math.round((1 - k * k) * 46);
  px.add("rgba(170,214,232,0.9)", gx, gy - 1, 1, 2);
  px.add("rgba(235,250,255,0.9)", gx, gy + 1);
}

/** Seconds, the glow strength (see drawGlow), and whether it pulses. */
type GlowFrame = { t: number; k: number; pulse: boolean };

/** The bloom on a tile's glowing flowers and caps. */
function bloom(px: PixelBatch, [x, y, d]: DecorTile, glow: GlowFrame, c: CanvasRenderingContext2D, styled: boolean) {
  for (const f of d.flowers) {
    const pulse = glow.pulse ? 0.8 + 0.2 * Math.sin(glow.t * 1.6 + f.i + x * 2.1 + y) : 1;
    if (!(styled && kitBloom(c, x, y, glow.k * pulse, () => paintKitFlower(c, f)))) flowerGlow(px, [x, y], f, glow);
  }
  for (const p of d.plants) if (p.kind === "mushrooms" && p.glow) {
    const pulse = glow.pulse ? 0.75 + 0.25 * Math.sin(glow.t * 0.9 + p.i * 1.7 + y) : 1;
    if (!(styled && kitBloom(c, x, y, glow.k * pulse, () => paintKitPlant(c, p)))) capGlow(px, [x, y], p, glow);
  }
}

/** Emission follows the PNG itself rather than painting an older star/cap
 * over it, unclipped, as the baked objects spill past their tile. */
function kitBloom(c: CanvasRenderingContext2D, x: number, y: number, strength: number, paint: () => boolean) {
  c.save();
  c.translate(x * TILE_PX, -y * TILE_PX);
  c.globalAlpha *= Math.min(1, strength) * 0.6;
  const drawn = paint();
  c.restore();
  return drawn;
}

function flowerGlow(px: PixelBatch, [x, y]: [number, number], f: Flower, g: GlowFrame) {
  const ox = x * TILE_PX, oy = -y * TILE_PX;
  const pulse = g.pulse ? 0.8 + 0.2 * Math.sin(g.t * 1.6 + f.i + x * 2.1 + y) : 1;
  const [r, gr, b] = FLOWER_COLORS[f.color];
  const a = Math.min(1, g.k * pulse);
  px.add(`rgba(${r},${gr},${b},${(a * 0.9).toFixed(2)})`, ox + f.i - 1, oy + f.j, 3, 1);
  px.add(`rgba(${r},${gr},${b},${(a * 0.9).toFixed(2)})`, ox + f.i, oy + f.j - 1, 1, 3);
  px.add(`rgba(255,255,240,${a.toFixed(2)})`, ox + f.i, oy + f.j);
  px.add(`rgba(${r},${gr},${b},${(a * 0.28).toFixed(2)})`, ox + f.i - 2, oy + f.j - 1, 5, 3);
  px.add(`rgba(${r},${gr},${b},${(a * 0.28).toFixed(2)})`, ox + f.i - 1, oy + f.j - 2, 3, 1);
  px.add(`rgba(${r},${gr},${b},${(a * 0.28).toFixed(2)})`, ox + f.i - 1, oy + f.j + 2, 3, 1);
}

function capGlow(px: PixelBatch, [x, y]: [number, number], p: Plant, g: GlowFrame) {
  const ox = x * TILE_PX, oy = -y * TILE_PX;
  const a = Math.min(1, g.k * (g.pulse ? 0.75 + 0.25 * Math.sin(g.t * 0.9 + p.i * 1.7 + y) : 1));
  px.add(`rgba(140,240,170,${(a * 0.7).toFixed(2)})`, ox + p.i - 1, oy + p.j - 2, 3, 2);
  px.add(`rgba(210,255,225,${(a * 0.8).toFixed(2)})`, ox + p.i, oy + p.j - 2);
}

function firefly(px: PixelBatch, [x, y]: [number, number], g: GlowFrame) {
  const ox = x * TILE_PX, oy = -y * TILE_PX, t = g.t;
  const ph = tileRandom(y, x, 0x51) * 20;
  const fx = ox + 12 + Math.sin(t * 0.7 + ph) * 11 + Math.sin(t * 1.9 + ph * 2) * 3;
  const fy = oy + 10 + Math.cos(t * 0.53 + ph) * 8 - 4;
  const blink = Math.max(0, Math.sin(t * 1.3 + ph * 3));
  const a = g.k * blink * blink;
  if (a <= 0.02) return;
  px.add(`rgba(230,255,150,${a.toFixed(2)})`, Math.round(fx), Math.round(fy));
  px.add(`rgba(200,255,120,${(a * 0.3).toFixed(2)})`, Math.round(fx) - 1, Math.round(fy) - 1, 3, 3);
}

/** A pressed dent and the lit lip on its far side, faint on purpose. */
const PRINT = "rgba(44,30,18,0.55)", PRINT_LIP = "rgba(246,218,156,0.5)";
function drawFootprints(px: PixelBatch, prints: readonly { gx: number; gy: number; across: boolean }[]) {
  for (const p of prints) {
    // Three pixels long the way the hero walked, two wide, with the lit lip below.
    if (p.across) { px.add(PRINT, p.gx - 1, p.gy, 3, 2); px.add(PRINT_LIP, p.gx - 1, p.gy + 2, 3, 1); }
    else { px.add(PRINT, p.gx, p.gy - 1, 2, 3); px.add(PRINT_LIP, p.gx, p.gy + 2, 2, 1); }
  }
}
