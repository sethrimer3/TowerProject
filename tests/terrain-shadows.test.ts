import assert from "node:assert/strict";
import { test } from "node:test";
import type { Tile, Torch } from "../src/entities.ts";
import { SHADOW_PIECE_TILES, TerrainShadows, shadowPiecePixels, terrainShadowField } from "../src/render/terrain-shadows.ts";
import { insidePolygon, torchReaches } from "../src/render/floor-relief.ts";
import { EntityLighting, torchShadowCaster, type ShadowCaster } from "../src/render/entity-lighting.ts";
import { DecorLayer } from "../src/render/decor/decor-render.ts";
import type { FrameContext } from "../src/render/render-frame.ts";
import { DecorEffects, type Particle } from "../src/render/decor/decor-effects.ts";

function room() {
  const tiles = new Map<string, Tile>();
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++)
    tiles.set(`${x},${y}`, { kind: x === 4 && y !== 4 ? "wall" : "floor" });
  tiles.set("4,4", { kind: "door", color: "yellow" });
  const world = { tile: (x: number, y: number): Tile => tiles.get(`${x},${y}`) ?? { kind: "wall" } };
  const torch: Torch = { x: 2, y: 4, lightRadius: 6, baseIntensity: 0.7, active: true };
  const terrain = new TerrainShadows();
  return { tiles, world, torch, terrain, prepare: (list = [torch]) => terrain.torches({ world, torches: list }) };
}

const sample = (field: ReturnType<typeof terrainShadowField>, x: number, y: number) =>
  field.values[Math.floor((9 - y) * 12) * field.size + Math.floor(x * 12)];

test("walls and closed doors cast shadows only on open ground within the torch radius", () => {
  const { world, prepare } = room();
  const field = terrainShadowField(prepare(), world, 0, 0, 9);
  assert.equal(sample(field, 3.5, 4.5), 0, "the torch side is lit");
  assert.ok(sample(field, 5.5, 4.5) > 0.1, "a door shadows the floor behind it");
  assert.ok(sample(field, 5.5, 2.5) > 0.1, "a wall shadows the floor behind it");
  assert.equal(sample(field, 4.5, 4.5), 0, "the door itself is masked out");
  assert.equal(sample(field, 4.5, 2.5), 0, "the wall top is masked out");
  assert.equal(sample(field, 8.8, 0.2), 0, "no cast shadow beyond the light's reach");
});

test("a shadow piece stays off walls, softens its edge and meets its neighbour without a seam", () => {
  const { world, prepare } = room(), torches = prepare();
  const k = SHADOW_PIECE_TILES, left = shadowPiecePixels(torches, world, 0, 0), right = shadowPiecePixels(torches, world, k, 0);
  const side = left.side, art = side / k;
  // Art pixel (x, y) in world art pixels from (0, 0), y up.
  const at = (x: number, y: number) => {
    const piece = x < side ? left : right, col = x % side;
    return piece.values[(side - 1 - y) * side + col]!;
  };
  for (let y = 0; y < side; y++) assert.equal(at(4 * art + 12, y), 0, "nothing on the wall or the door");
  assert.ok(at(5 * art + 12, 4 * art + 12) > 0.1, "the door shadows the floor behind it");
  for (let y = 0; y < side; y++)
    assert.ok(Math.abs(at(side - 1, y) - at(side, y)) < 0.12, `no seam between pieces at art row ${y}`);
});

test("the camera gliding across tiles bakes each piece once, and a door opening rebakes only the pieces it lights", () => {
  const { world, tiles, terrain, prepare } = room();
  let bakes = 0, blits = 0;
  const ctx = { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: () => bakes++ };
  const g = globalThis as { document?: unknown };
  const before = g.document;
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  try {
    const c = { save() {}, restore() {}, drawImage: () => blits++ } as unknown as CanvasRenderingContext2D;
    const frame = (left: number) => terrain.draw({ c, dpr: 2, left, bottom: 0, n: 9, s: 24, darkness: 0, world, torches: prepare() } as unknown as FrameContext);
    for (let left = -3; left <= 3; left += 0.25) frame(left);
    const pieces = bakes;
    assert.ok(pieces > 0 && pieces <= 6, `each piece the view crossed baked once (${pieces})`);
    assert.ok(blits > 0);
    for (let left = 3; left >= -3; left -= 0.25) frame(left);
    assert.equal(bakes, pieces, "gliding back bakes nothing");
    tiles.set("4,4", { kind: "floor" });
    frame(0);
    frame(0);
    assert.ok(bakes > pieces, "the door's light rebakes the pieces it reaches");
  } finally {
    g.document = before;
  }
});

test("a sprite's shadow silhouette is baked once; only one whose art had not drawn yet is tried again", () => {
  let reads = 0, solid = false;
  const ctx = {
    getImageData: () => { reads++; const data = new Uint8ClampedArray(24 * 24 * 4); if (solid) data[3] = 255; return { data }; },
    putImageData() {},
  };
  const g = globalThis as { document?: unknown };
  const before = g.document;
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  try {
    const lighting = new EntityLighting(), silhouette = (now: number) => lighting["silhouette"]("sprite", () => {}, now);
    silhouette(0);
    silhouette(1000);
    assert.equal(reads, 1, "an empty one waits before trying again");
    solid = true;
    silhouette(2000);
    assert.equal(reads, 2, "then tries again");
    for (const now of [4000, 60_000, 600_000]) silhouette(now);
    assert.equal(reads, 2, "one with a body is never rebaked on a timer");
  } finally {
    g.document = before;
  }
});

test("light through an open door leaves a soft-edged shadow, not a hard line", () => {
  const { world, tiles, prepare } = room();
  tiles.set("4,4", { kind: "floor" });
  const piece = shadowPiecePixels(prepare(), world, 0, 0), side = piece.side, art = side / SHADOW_PIECE_TILES;
  const at = (x: number, y: number) => piece.values[(side - 1 - y) * side + x]!;
  const floor = (x: number, y: number) => x < side && y < side && world.tile(Math.floor(x / art), Math.floor(y / art)).kind === "floor";
  // Neighbouring floor pixels never differ by much: the beam's edges fade
  // over a few pixels (sampled per pixel without the blur, they jump by
  // about half the shadow's strength).
  let most = 0, jump = 0;
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      if (!floor(x, y)) continue;
      most = Math.max(most, at(x, y));
      if (floor(x + 1, y)) jump = Math.max(jump, Math.abs(at(x + 1, y) - at(x, y)));
      if (floor(x, y + 1)) jump = Math.max(jump, Math.abs(at(x, y + 1) - at(x, y)));
    }
  assert.ok(most > 0.3, "the floor beside the beam is in shadow");
  assert.ok(jump < 0.1, `a soft edge, not a hard line (largest step ${jump.toFixed(3)})`);
});

test("opening and restoring a door updates the shared visibility and keeps unchanged bakes warm", () => {
  const { world, tiles, prepare } = room();
  const [closed] = prepare();
  assert.equal(torchReaches(closed, 5, 4), false);
  assert.equal(prepare()[0], closed);
  tiles.set("3,3", { kind: "potion" });
  assert.equal(prepare()[0], closed, "pickups do not invalidate geometry");
  tiles.set("4,4", { kind: "floor" });
  const [open] = prepare();
  assert.notEqual(open, closed);
  assert.equal(torchReaches(open, 5, 4), true);
  assert.equal(sample(terrainShadowField([open], world, 0, 0, 9), 5.5, 4.5), 0);
  tiles.set("4,4", { kind: "door", door: { type: "fullHp" } });
  const [restored] = prepare();
  assert.notEqual(restored, open);
  assert.equal(torchReaches(restored, 5, 4), false);
});

test("a second visible torch fills a terrain shadow and an extinguished one does not", () => {
  const { world, torch, prepare } = room();
  const other: Torch = { x: 6, y: 4, lightRadius: 6, baseIntensity: 0.7, active: true };
  const single = sample(terrainShadowField(prepare(), world, 0, 0, 9), 5.5, 4.5);
  const lit = sample(terrainShadowField(prepare([torch, other]), world, 0, 0, 9), 5.5, 4.5);
  assert.ok(single > 0);
  assert.equal(lit, 0);
  other.active = false;
  const field = terrainShadowField(prepare([torch, other]), world, 0, 0, 9);
  assert.equal(sample(field, 5.5, 4.5), single);
});

test("torch hardware casts only from another visible torch and excludes its flame", () => {
  const { torch, prepare } = room(), [light] = prepare();
  const lighting = new EntityLighting(), f = { now: 0, darkness: 0, look: { reduceMotion: true } } as FrameContext;
  const on = (caster: ShadowCaster) => lighting["lightCaster"](f, caster, light, { e: 0, w: 0, n: 0, s: 0 });
  assert.equal(on(torchShadowCaster(torch)), null, "no self-shadow");
  assert.ok(on(torchShadowCaster({ ...torch, x: 3 })), "a stand can cast from another flame");
  assert.equal(on(torchShadowCaster({ ...torch, x: 5 })), null, "no shadow from a hidden stand");
  const previous = Object.getOwnPropertyDescriptor(globalThis, "Image");
  class ReadyFixture { src = ""; complete = true; naturalWidth = 24; }
  Object.defineProperty(globalThis, "Image", { configurable: true, value: ReadyFixture });
  try {
    const sprites: string[] = [];
    const ctx = { save() {}, restore() {}, drawImage: (image: ReadyFixture) => sprites.push(image.src.split("/").at(-1)!) } as unknown as CanvasRenderingContext2D;
    torchShadowCaster(torch).draw(ctx);
    assert.deepEqual(sprites, ["torch-hardware.png"], "only the flame-free fixture casts a shadow");
  } finally {
    if (previous) Object.defineProperty(globalThis, "Image", previous);
    else Reflect.deleteProperty(globalThis, "Image");
  }
});

test("items, props and a moving hero behind geometry receive no cast shadow or directional torchlight", () => {
  const { prepare } = room(), [torch] = prepare();
  const lighting = new EntityLighting();
  // Test the light decision before any canvas or silhouette work is done.
  const on = (caster: ShadowCaster) => lighting["lightCaster"]({ now: 0, darkness: 0, look: { reduceMotion: true } } as FrameContext,
    caster, torch, { e: 0, w: 0, n: 0, s: 0 });
  const caster = { x: 5, y: 4, key: "item", draw() {} };
  assert.equal(on(caster), null);
  assert.ok(on({ ...caster, x: 3 }));
  assert.equal(on({ ...caster, x: 4.51, hero: true }), null);
  assert.equal(on({ ...caster, x: 3, sampleX: 5.5, sampleY: 4.5, prop: true }), null);
  assert.equal(insidePolygon(5.5, 4.5, torch.visibilityPolygon!), false);
});

test("crates, barrels and mushrooms have profiles matching their feet, and broken crates disappear", () => {
  const decor = new DecorLayer();
  decor.src = { key: "shadow-fixture", seed: 1, kind: () => "floor", torch: () => false, lush: () => 0, damp: () => 0, clutter: () => 0 };
  const plan = { crates: [
    { x: 3, y: 9, w: 8, h: 10, lift: 0, kind: "crate", tone: 0 },
    { x: 13, y: 10, w: 7, h: 9, lift: 0, kind: "barrel", tone: 1 },
  ], plants: [{ kind: "mushrooms", i: 12, j: 17, variant: 0, glow: true }] };
  decor["visibleTiles"] = () => [[2, 3, plan as never]];
  const f = { view: { left: 0, bottom: 0, n: 9, s: 24 }, now: 0, tileAt: () => ({ kind: "floor" as const }), reduceMotion: true, styledSprites: true };
  const profiles = decor.shadowCasters(f);
  assert.equal(profiles.length, 3);
  assert.deepEqual(profiles.map(p => p.base), [19, 19, 19]);
  assert.ok(profiles.every(p => p.prop));
  assert.equal(profiles[0].sampleX, 2 + 7 / 24);
  decor["effects"].isBroken = () => true;
  assert.equal(decor.shadowCasters(f).length, 1, "only the mushrooms remain");
});

const fragment = (changes: Partial<Particle> = {}): Particle => ({
  kind: "splinter", gx: 80, gy: -85, z: 10, w: 3, h: 1, age: 0, life: 15,
  vx: 0, vy: 0, vz: 0, color: "#81593a", ...changes,
});
const fragmentView = { left: 0, bottom: 0, n: 9, s: 24 };

test("flying wood shadows fade quickly, track height and stop when settled or motion is reduced", () => {
  const effects = new DecorEffects(() => null), p = fragment();
  effects.particles = [p];
  const first = effects.shadowCasters(fragmentView, false)[0];
  assert.ok(first.opacity! > 0);
  assert.equal(first.elevation, 10);
  p.age = 0.3; p.z = 18; p.gx += 6;
  const later = effects.shadowCasters(fragmentView, false)[0];
  assert.ok(later.opacity! < first.opacity!);
  assert.equal(later.elevation, 18);
  assert.ok(later.sampleX! > first.sampleX!);
  assert.equal(later.key, first.key, "moving/fading pieces share one shape bake");
  assert.deepEqual(effects.shadowCasters(fragmentView, true), []);
  p.z = 0;
  assert.deepEqual(effects.shadowCasters(fragmentView, false), []);
  p.z = 10; p.age = 0.65;
  assert.deepEqual(effects.shadowCasters(fragmentView, false), [], "old debris never keeps casting");
});

test("fragment shadows have a bounded cost and exclude dust, tiny chips and offscreen debris", () => {
  const effects = new DecorEffects(() => null);
  effects.particles = [fragment({ kind: "dust" }), fragment({ w: 1 }), fragment({ gx: 5000 })];
  assert.deepEqual(effects.shadowCasters(fragmentView, false), []);
  effects.particles.push(...Array.from({ length: 80 }, () => fragment()));
  assert.equal(effects.shadowCasters(fragmentView, false).length, 24);
});

test("fragment torch shadows obey live door occlusion and their own fade", () => {
  const { prepare } = room(), [torch] = prepare();
  const effects = new DecorEffects(() => null), lighting = new EntityLighting();
  const f = { now: 0, darkness: 0, look: { reduceMotion: false } } as FrameContext;
  const p = fragment({ gx: 5 * 24 + 10, gy: -4 * 24 + 10 });
  effects.particles = [p];
  const on = () => lighting["lightCaster"](f, effects.shadowCasters(fragmentView, false)[0], torch, { e: 0, w: 0, n: 0, s: 0 });
  assert.equal(on(), null, "hidden splinters cast no torch shadow");
  p.gx = 3 * 24 + 10;
  const lit = on();
  assert.ok(lit);
  p.age = 0.4;
  assert.ok(on()!.alpha < lit.alpha, "the cast shadow fades with its particle profile");
});
