import type { ThemedBoard } from "./boards/themed-board.ts";
import type { Enemy, EnemyStrength, Mode, Tile, Torch } from "../entities.ts";
import type { BiomeId } from "../biomes.ts";
import { tileRandom } from "../random.ts";
import { potionShade } from "../entities.ts";
import { drawForestTile, type Roads } from "../outside.ts";
import { doorRule, drainsHp } from "../doors.ts";
import { RANK_CHEVRONS } from "./rank-chevrons.ts";
import { drawKit, kitEnemy, onSpritesLoaded } from "../sprites/kit.ts";
import { COMBAT_MARKS } from "../sprites/combat.ts";
import { drawDungeonGround, dungeonDiagonals, dungeonMaterial, towerTileset } from "../sprites/dungeon.ts";
import { dungeonWallProfile } from "./wall-depth.ts";
import { dungeonDetail } from "./dungeon-details.ts";
import { drawAnimatedTorch, drawSquareDoor } from "../sprites/options.ts";
import { paintLitTorch } from "./torch-fire.ts";
import { drawPickupAnimation, drawSpriteFrame } from "../sprites/animations.ts";
import { heroBodyId, heroIdleId, type HeroSkin } from "../sprites/hero-skins.ts";
import { drawPixelOutline } from "../sprites/pixel-outline.ts";
import { environmentPixels } from "../sprites/environment.ts";
import { paintShadowRows, shadowRows } from "./enemy-shadow.ts";

// Everything here paints in 24x24 tile space: the caller translates and
// scales the context to the tile first.

/** Thin outline colors that mark ground items/treasure as interactable,
 * independent of each sprite's own fill colors. Enemies have their own look
 * (ENEMY_LOOK). */
/** How the board looks: which art set applies, and the player's settings. */
export type BoardLook = {
  mode: Mode;
  tier?: number;
  height: number;
  seed: number;
  outside: boolean;
  /** The forest entrance column (outside only). */
  entranceX: number;
  /** The roads laid to the clearing's buildings (outside only). */
  roads?: Roads;
  /** The biome the clearing stands in, when its art replaces the forest's
   * (outside only; biomes.ts). */
  biome?: BiomeId;
  styledSprites?: boolean;
  spriteAnimations?: boolean;
  heroSkin?: HeroSkin;
  squareDoors?: boolean;
  legacyEnemies?: boolean;
  reduceMotion: boolean;
  /** How the Game theme worn draws the board, or null for the lit
   * Classic art (always outside: the forest keeps its art), so what rises
   * off it wears that art too. */
  themed: ThemedBoard | null;
  /** Battery saver is on: the board is drawn in white pixel art on black
   * (`themed` is its board, outside too). */
  battery?: boolean;
  /** Whether the tile at (x, y) stands on a Golden Floor (`Game.goldenAt`);
   * none while the run can't have one. */
  golden?: (x: number, y: number) => boolean;
};
type TileWorld = { tile(x: number, y: number): Tile | undefined };
/** What a contents painter needs besides the tile: its position (for
 * per-tile variation), the time (for sparkles), and which art to use.
 * `lifted` items are off the ground (a reward rising from its tile), so they
 * cast no ground shadow. */
export type TileArt = { x: number; y: number; time: number; reduceMotion: boolean; lifted?: boolean; styledSprites?: boolean; squareDoors?: boolean; spriteAnimations?: boolean; legacyEnemies?: boolean; seed?: number; outline?: boolean };

/** Paints one tile. Layer 0 is the ground (terrain), layer 1 whatever stands
 * on it (items, doors, enemies...). Returns false while ground art is still
 * loading, so cached layers know to repaint it. */
export function paintTile(c: CanvasRenderingContext2D, world: TileWorld, t: Tile, x: number, y: number, time: number, layer: 0 | 1, look: BoardLook) {
  if (look.outside) return layer !== 0 || drawForestTile(c, t, { x, y, seed: look.seed, center: look.entranceX, roads: look.roads, biome: look.biome });
  if (layer === 0) return paintGround(c, world, t, x, y, look);
  if (t.kind === "wall" || t.kind === "floor") return true;
  // An arched door is cut into the wall: the stone fills its tile round the arch.
  if (t.kind === "door" && look.styledSprites && !look.squareDoors) wallRoundArch(c, world, t, x, y, look);
  paintContents(c, t, { x, y, time, reduceMotion: look.reduceMotion, styledSprites: look.styledSprites, squareDoors: look.squareDoors, spriteAnimations: look.spriteAnimations, seed: look.seed, legacyEnemies: look.legacyEnemies });
  return true;
}

/** Each arched door PNG's empty pixels, as one clip path (tile space). */
const archCorners = new Map<string, Path2D | null>();
function archCorner(id: string) {
  if (archCorners.has(id)) return archCorners.get(id)!;
  const px = environmentPixels(id);
  if (!px || typeof Path2D === "undefined") return null;
  const path = new Path2D();
  for (let y = 0; y < px.height; y++)
    for (let x = 0; x < px.width; x++) if (!px.data[(y * px.width + x) * 4 + 3]) path.rect(x, y, 1, 1);
  archCorners.set(id, path);
  return path;
}

/** The wall this door stands in, drawn only where the arch leaves the tile
 * open, so the corners above it are stone like the walls beside it. */
function wallRoundArch(c: CanvasRenderingContext2D, world: TileWorld, t: Tile, x: number, y: number, look: BoardLook) {
  const rule = doorRule(t), corner = archCorner(rule.type === "keys" && rule.mode === "any" ? "door-steel" : "door-wood");
  if (!corner) return;
  c.save();
  c.clip(corner);
  paintGround(c, world, { kind: "wall" }, x, y, look);
  c.restore();
}

/** An arched door stands in its wall, so the stone round it is drawn as one
 * unbroken wall: the board as the ground sees it, closed arched doors read
 * as wall. Square doors stand in an opening instead. */
const DOOR_AS_WALL: Tile = { kind: "wall" };
export const archedDoorsInWalls = (look: Pick<BoardLook, "styledSprites" | "squareDoors" | "outside">) =>
  !!look.styledSprites && !look.squareDoors && !look.outside;
function groundWorld(world: TileWorld, look: BoardLook): TileWorld {
  if (!archedDoorsInWalls(look)) return world;
  return { tile: (x, y) => { const t = world.tile(x, y); return t?.kind === "door" ? DOOR_AS_WALL : t; } };
}

function paintGround(c: CanvasRenderingContext2D, board: TileWorld, t: Tile, x: number, y: number, look: BoardLook) {
  const world = groundWorld(board, look);
  const wallAt = (dx: number, dy: number) => world.tile(x + dx, y + dy)?.kind === "wall";
  const neighbors = {
    northWall: wallAt(0, 1),
    southWall: wallAt(0, -1),
    westWall: wallAt(-1, 0),
    eastWall: wallAt(1, 0),
  };
  const wall = t.kind === "wall";
  const terrain = { mode: look.mode, tier: look.tier, height: look.height, seed: look.seed, x, y, wall, empty: t.kind === "floor", neighbors };
  const profile = wall ? dungeonWallProfile(world, x, y) : undefined;
  const detail = wall && profile?.depth === 0 && !towerTileset(look.mode, look.tier) ? dungeonDetail(world, x, y, look.seed,
    (xx, yy) => dungeonMaterial(look.mode, xx, yy, look.seed)) : undefined;
  const drawn = drawDungeonGround(c, terrain, dungeonDiagonals(world, look.mode, x, y, look.seed), profile, detail);
  if (drawn && !wall && look.golden?.(x, y)) gild(c, GOLDEN_GROUND);
  return drawn;
}

/** How a Golden Floor wears its gold: on its open ground or its walls, in
 * which colour, blended how. Gold belongs to Golden Floors alone. */
export type GoldenLook = {
  on: "floor" | "wall"; color: string; blend: GlobalCompositeOperation; alpha: number;
  /** A second coat brightening the gold: `lift`, blended by `liftBlend` (a screen by default). */
  lift?: string; liftBlend?: GlobalCompositeOperation;
};
/** The Classic stone's own shading in gold, lifted a little so the dark
 * paving still reads as gold. */
export const GOLDEN_GROUND: GoldenLook = { on: "floor", color: "#ffc23a", blend: "color", alpha: 1, lift: "rgba(255, 196, 64, 0.42)" };
/** Gilds the tile in tile space (24x24) as `look` says. */
export function gild(c: CanvasRenderingContext2D, look: GoldenLook) {
  c.save();
  c.globalCompositeOperation = look.blend;
  c.globalAlpha = look.alpha;
  c.fillStyle = look.color;
  c.fillRect(0, 0, 24, 24);
  if (look.lift) {
    c.globalCompositeOperation = look.liftBlend ?? "screen";
    c.globalAlpha = 1;
    c.fillStyle = look.lift;
    c.fillRect(0, 0, 24, 24);
  }
  c.restore();
}

/** Classic contents always use the decoded PNG kit; themes paint their own contents. */
export function paintContents(c: CanvasRenderingContext2D, t: Tile, art: TileArt) {
  if (t.kind === "enemy") { paintEnemy(c, t, art.legacyEnemies, { x: art.x, y: art.y, seed: art.seed ?? 0 }); return; }
  if (art.squareDoors && t.kind === "door") { drawSquareDoor(c, t, art.outline !== false); return; }
  paintKitContents(c, t, art.outline !== false);
  if (art.spriteAnimations && !art.reduceMotion && !art.lifted) drawPickupAnimation(c, t, art.x, art.y, art.time, art.seed);
}

function paintKitContents(c: CanvasRenderingContext2D, t: Tile, outline: boolean) {
  const id = t.kind === "key" ? `key-${t.color ?? "yellow"}`
    : t.kind === "potion" ? `potion-${potionShade(t)}`
    : t.kind === "attack" ? "sword" : t.kind === "defense" ? "shield"
    : t.kind === "stairs" ? "stairs" : t.kind === "oneway" ? "arrow-up" : t.kind === "treasure" ? "chest-wood"
    : t.kind === "reward" ? `chest-${t.tier === "gold" ? "gold" : "silver"}`
    : t.kind === "openedChest" ? "chest-open" : null;
  if (id) {
    if (outline) drawPixelOutline(c, id, t.kind === "stairs" || t.kind === "oneway" ? "blue" : "gold");
    return drawKit(c, id);
  }
  if (t.kind !== "door") return false;
  const rule = doorRule(t);
  const door = rule.type === "keys" && rule.mode === "any" ? "door-steel" : "door-wood";
  if (outline) drawPixelOutline(c, door, "black");
  if (!drawKit(c, door)) return false;
  if (drainsHp(rule)) drawKit(c, "heart", 8, 5, 8);
  // Keep every colored-key requirement visible on mixed doors.
  if (rule.type !== "wood" && "keys" in rule) {
    const colors = rule.keys;
    colors.forEach((color, i) => drawKit(c, `key-${color}`, 3 + i * 6, 12, 7));
  }
  return true;
}

const RED = "#9c1f2e", BRIGHT_RED = "#ff3b2b", GOLD_RIM = "#f4c64e", VIOLET_RIM = "#b45cff";
/** How an enemy's strength shows: bands outside its black outline (the
 * outermost first), and rank chevrons over the sprite. Normal is a dark red
 * rim fading out, weak the same with one chevron pointing down,
 * strong a bright red one with one chevron, elite a bright
 * red band inside a gold rim with two, a boss the elite's bands with
 * three, and a Greater Boss a gold band inside a violet rim with four
 * (`RANK_CHEVRONS`, which every Game theme draws). Only opaque bands cast torch shadows
 * (see toShadow in render/entity-lighting.ts), so the faint outer glow never
 * fattens one. */
type Ring = { r: number; color: string; alpha: number };
const ENEMY_LOOK: Record<EnemyStrength, { rings: Ring[] }> = {
  weak: { rings: [{ r: 3, color: RED, alpha: 0.3 }, { r: 2, color: RED, alpha: 1 }] },
  normal: { rings: [{ r: 3, color: RED, alpha: 0.3 }, { r: 2, color: RED, alpha: 1 }] },
  strong: { rings: [{ r: 3, color: BRIGHT_RED, alpha: 0.45 }, { r: 2, color: BRIGHT_RED, alpha: 1 }] },
  elite: { rings: [{ r: 3, color: GOLD_RIM, alpha: 1 }, { r: 2, color: BRIGHT_RED, alpha: 1 }] },
  boss: { rings: [{ r: 3, color: GOLD_RIM, alpha: 1 }, { r: 2, color: BRIGHT_RED, alpha: 1 }] },
  greaterBoss: { rings: [{ r: 3, color: VIOLET_RIM, alpha: 1 }, { r: 2, color: GOLD_RIM, alpha: 1 }] },
};
/** The one-pixel black outline hugging every enemy, inside its glow.
 * Cardinal only, so the silhouette's outer corners stay crisp. */
const ENEMY_OUTLINE: Ring = { r: 1, color: "#0b0a0e", alpha: 1 };
/** Room round a baked enemy for its outermost ring. */
const ENEMY_MARGIN = 3;
/** Baked enemies by name, tier, strength, whether it is Fast, Ranged or Flying, and whether the sprite art drew. */
const bakedEnemies = new Map<string, HTMLCanvasElement>();
// A body may arrive before its small marks. Re-bake when either loads.
onSpritesLoaded(() => bakedEnemies.clear());

/** The two bodies each attribute's enemies may wear (Codex's art), one of
 * which half of them wear: the roster's body still shows on the rest. */
export const ATTRIBUTE_BODIES = {
  assassin: ["combat-assassin-body-veilblade", "combat-assassin-body-shadeblade"],
  ensnaring: ["combat-ensnaring-body-spider", "combat-ensnaring-body-briar"],
  venomous: ["combat-venomous-body-cobra", "combat-venomous-body-viper"],
} as const;
/** The share of attributed enemies that wear an attribute's body. */
export const ATTRIBUTE_BODY_SHARE = 0.5;
const BODY_SALT = 0xb0d1e5;
/** Where an enemy is drawn: its tile and the run seed. */
export type EnemySpot = { x: number; y: number; seed: number };

/** The attribute body enemy `e` at `spot` wears, or none: presentation only,
 * a fixed roll on the tile it stood on as the board made it (`home`, else
 * where it stands), so it keeps its look as it moves and on every visit.
 * With several attributes the first alphabetically (`ATTRIBUTE_BODIES`'
 * order) decides; a Flying enemy keeps its winged body, and the Legacy
 * Enemies setting keeps every roster body. */
export function attributeBody(e: Enemy, spot: EnemySpot | undefined, legacy = false): string | undefined {
  if (!spot || legacy || e.flying) return undefined;
  const kind = (Object.keys(ATTRIBUTE_BODIES) as (keyof typeof ATTRIBUTE_BODIES)[]).find((k) => !!e[k]);
  if (!kind) return undefined;
  const [x, y] = e.home ? e.home.split(",").map(Number) as [number, number] : [spot.x, spot.y];
  const seed = (spot.seed ^ BODY_SALT) | 0;
  if (tileRandom(x, y, seed) >= ATTRIBUTE_BODY_SHARE) return undefined;
  return ATTRIBUTE_BODIES[kind][tileRandom(x + 97, y - 31, seed) < 0.5 ? 0 : 1];
}

export function paintEnemy(c: CanvasRenderingContext2D, t: Tile, legacy = false, spot?: EnemySpot) {
  const e = t.enemy!, body = attributeBody(e, spot, legacy) ?? kitEnemy(e, legacy);
  const key = `${body}|${e.profile}|${e.shielded}|${e.aggro}|${e.name}|${e.tier}|${e.strength}|${e.fast}|${e.ranged}|${e.flying}|${e.armored}|${!!e.assassin}|${!!e.venomous}|${!!e.ensnaring}`;
  let baked = bakedEnemies.get(key);
  if (!baked) bakedEnemies.set(key, (baked = bakeEnemy(e, body)));
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(baked, -ENEMY_MARGIN, -ENEMY_MARGIN);
  c.restore();
}

/** Enemy ground shadows by sprite and whether the enemy flies. */
const enemyShadows = new Map<string, HTMLCanvasElement | null>();
onSpritesLoaded(() => enemyShadows.clear());

/** An enemy's pixel-art ground shadow (render/enemy-shadow.ts), multiplied
 * onto the ground under it. Drawn in its own pass before the contents and
 * after the room's darkness, so it darkens the lit floor rather than taking
 * the sprites' lighter share of the darkness. */
export function paintEnemyShadow(c: CanvasRenderingContext2D, e: Enemy, legacy = false, spot?: EnemySpot) {
  const body = attributeBody(e, spot, legacy) ?? kitEnemy(e, legacy), key = `${body}|${!!e.flying}`;
  let shadow = enemyShadows.get(key);
  if (shadow === undefined) enemyShadows.set(key, (shadow = bakeShadow(e, body)));
  if (!shadow) return;
  c.save();
  c.imageSmoothingEnabled = false;
  c.globalCompositeOperation = "multiply";
  c.drawImage(shadow, -ENEMY_MARGIN, -ENEMY_MARGIN);
  c.restore();
}

function bakeShadow(e: Enemy, sprite: string) {
  const body = square(24), bc = body.getContext("2d")!;
  drawKit(bc, sprite);
  const alpha = bc.getImageData(0, 0, 24, 24)?.data.filter((_, i) => i % 4 === 3);
  if (!alpha) return null;
  const out = square(24 + 2 * ENEMY_MARGIN);
  paintShadowRows(out.getContext("2d")!, shadowRows(alpha, !!e.flying), ENEMY_MARGIN);
  return out;
}

/** The enemy attributes whose marks an enemy wears, in the row along the
 * foot of its tile: alphabetical, left to right, each with its mark's size
 * in world pixels. */
export const ATTRIBUTE_ROW = [
  { key: "armored", w: 9, h: 8 },
  { key: "assassin", w: 9, h: 9 },
  { key: "ensnaring", w: 10, h: 8 },
  { key: "fast", w: 12, h: 8 },
  { key: "flying", w: 9, h: 8 },
  { key: "ranged", w: 9, h: 8 },
  { key: "venomous", w: 7, h: 9 },
] as const satisfies readonly { key: keyof typeof COMBAT_MARKS & keyof Enemy; w: number; h: number }[];

/** Where each of an enemy's attribute marks sits in its row, in tile space:
 * left to right from the tile's left edge, a pixel apart, bottoms on the
 * tile's foot. A row too long for the tile overlaps its marks evenly, each
 * drawn over the one before, so every mark keeps its full size. */
export function attributeRow(e: Pick<Enemy, (typeof ATTRIBUTE_ROW)[number]["key"]>) {
  const marks = ATTRIBUTE_ROW.filter((a) => !!e[a.key]);
  if (!marks.length) return [];
  const starts: number[] = [];
  let at = 0;
  for (const mark of marks) { starts.push(at); at += mark.w + 1; }
  const last = marks[marks.length - 1]!, end = starts[starts.length - 1]!;
  const squeeze = end + last.w > 24 && end > 0 ? (24 - last.w) / end : 1;
  return marks.map((mark, i) => ({ id: COMBAT_MARKS[mark.key], x: Math.round(starts[i]! * squeeze), y: 24 - mark.h, w: mark.w, h: mark.h }));
}

/** An enemy with its glow, outline, chevrons and its attributes' marks, on a canvas ENEMY_MARGIN
 * wider than the tile on every side. The rings go on from the outside in,
 * each cutting out what lies inside it first, so every band keeps exactly
 * its own opacity; the sprite goes on last. */
function bakeEnemy(e: Enemy, body: string) {
  const m = ENEMY_MARGIN, out = ringed(body, e.strength), oc = out.getContext("2d")!;
  const rank = RANK_CHEVRONS[e.strength];
  const rankId = rank.down ? COMBAT_MARKS.rankDown : COMBAT_MARKS.rankUp;
  for (let i = 0; i < rank.count; i++) drawKit(oc, rankId, m, m + i * 4, 7, 6);
  for (const mark of attributeRow(e)) drawKit(oc, mark.id, m + mark.x, m + mark.y, mark.w, mark.h);
  return out;
}

/** Ringed bodies by sprite and strength, for `paintRingedSprite`. */
const ringedSprites = new Map<string, HTMLCanvasElement>();
onSpritesLoaded(() => ringedSprites.clear());

/** A 24-pixel enemy sprite `id` (an undead in a Catacomb hall) with the
 * glow and black outline a run's enemy of `strength` wears, at (x, y) on
 * `c`: the same rings, without the run's marks. */
export function paintRingedSprite(c: CanvasRenderingContext2D, id: string, strength: EnemyStrength, x = 0, y = 0) {
  const key = `${id}|${strength}`;
  let baked = ringedSprites.get(key);
  if (!baked) ringedSprites.set(key, (baked = ringed(id, strength)));
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(baked, x - ENEMY_MARGIN, y - ENEMY_MARGIN);
  c.restore();
}

/** Sprite `id` with `strength`'s rings and the black outline round it, on a
 * canvas ENEMY_MARGIN wider than the tile on every side. */
function ringed(id: string, strength: EnemyStrength) {
  const m = ENEMY_MARGIN, body = square(24), bc = body.getContext("2d")!;
  drawKit(bc, id);
  const out = square(24 + 2 * m), oc = out.getContext("2d")!;
  const look = ENEMY_LOOK[strength];
  for (const ring of [...look.rings, ENEMY_OUTLINE]) {
    const band = dilated(body, ring, m);
    oc.globalAlpha = 1;
    oc.globalCompositeOperation = "destination-out";
    oc.drawImage(band, 0, 0);
    oc.globalCompositeOperation = "source-over";
    oc.globalAlpha = ring.alpha;
    oc.drawImage(band, 0, 0);
  }
  oc.globalAlpha = 1;
  oc.drawImage(body, m, m);
  return out;
}

/** The body grown by `ring.r` orthogonal steps (a diamond, not a disc), so
 * every band, like the outline, steps round corners without filling them. */
function dilated(body: HTMLCanvasElement, ring: Ring, m: number) {
  const size = body.width + 2 * m, band = square(size), c = band.getContext("2d")!;
  for (let dy = -ring.r; dy <= ring.r; dy++)
    for (let dx = -ring.r; dx <= ring.r; dx++) if (Math.abs(dx) + Math.abs(dy) <= ring.r) c.drawImage(body, m + dx, m + dy);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = ring.color;
  c.fillRect(0, 0, size, size);
  return band;
}

/** The procedural body, for when sprite art is off or missing: each Delve
 * kind has its own, and other enemies take the body for their tier. */
function square(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas;
}

/** The hero with its grounding shadow and outline. */
export function paintHero(c: CanvasRenderingContext2D, facing = { dx: 0, dy: -1 }, idleFrame = 0, outline = true, skin: HeroSkin = "classic") {
  const direction = facing.dx > 0 ? "right" : facing.dx < 0 ? "left" : facing.dy > 0 ? "up" : "down";
  const body = heroBodyId(skin, direction);
  if (outline) drawPixelOutline(c, body, "blue");
  if (!idleFrame || !drawSpriteFrame(c, heroIdleId(skin, direction), idleFrame)) drawKit(c, body);
}

/** The torch on its tile, in tile space: the sprite's stand and bowl with a
 * live pixel-art fire burning in it (render/torch-fire.ts). Without the
 * outline (the lighting's silhouettes), the plain sprite, baked flame and all. */
export function paintTorch(c: CanvasRenderingContext2D, t: Torch, now: number, reduceMotion: boolean, animated = false, outline = true) {
  if (!outline) {
    if (!animated || !drawAnimatedTorch(c, t.x, t.y, now, reduceMotion, false)) drawKit(c, "torch");
    return;
  }
  paintLitTorch(c, t.x, t.y, now, reduceMotion);
}
