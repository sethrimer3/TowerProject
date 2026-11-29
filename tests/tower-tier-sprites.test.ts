import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TIERS } from "../src/tiers.ts";
import { decodePng } from "../tools/ui-atlas-png.mjs";
const towers = Array.from({length:TIERS-1},(_,i)=>i+2);
import { drawDungeonGround, towerFloorFrame, towerTierAtlasId, towerTileset, dungeonWallVariant, DUNGEON_CORNERS, TOWER_INNER_CORNER_FRAME } from "../src/sprites/dungeon.ts";
import { paintTile, type BoardLook } from "../src/render/tile-painters.ts";

test("Towers II–IX each ship a distinct native floor panel and connected wall atlas", () => {
  for (const part of ["floor", "walls"] as const) {
    const files = towers.map(tier => readFileSync(new URL(`../public/assets/style/${towerTierAtlasId(tier, part)}.png`, import.meta.url)));
    for (const bytes of files) assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [96, part === "floor" ? 96 : 720]);
    assert.equal(new Set(files.map(b=>b.toString("base64"))).size,towers.length,"each tower has its own artwork");
  }
  for (const tier of [undefined, 1, 0, 10, 2.5, NaN]) assert.equal(towerTileset("tower", tier), undefined);
  for (const tier of towers) {
    assert.equal(towerTileset("tower", tier), tier);
    assert.equal(towerTileset("delve", tier), undefined, "the matching Delve tier keeps its existing cave art");
  }
});

test("fixed Tower materials ignore ten-floor biome changes and cover floor under contents plus every wall join", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "Image");
  class ReadyImage { src = ""; complete = true; naturalWidth = 96; naturalHeight = 720; }
  Object.defineProperty(globalThis, "Image", { configurable: true, value: ReadyImage });
  const draws: (string | number)[][] = [];
  const c = new Proxy({}, { set: () => true, get: (_, name) => name === "drawImage"
    ? (image: ReadyImage, ...args: number[]) => draws.push([image.src.split("/").at(-1)!, ...args]) : () => {} }) as CanvasRenderingContext2D;
  try {
    const world = { tile: () => ({ kind: "floor" as const }) };
    for (const tier of towers) for (const height of [0, 9, 10, 29, 90, 100, 1234]) {
      const look: BoardLook = { mode: "tower", tier, height, seed: 1103, outside: false, entranceX: 8,
        styledSprites: true, reduceMotion: true, themed: null };
      for (const tile of [{ kind: "floor" }, { kind: "door", color: "blue" }, { kind: "attack" }] as const) {
        draws.length = 0; paintTile(c, world, tile, -3, 5, 0, 0, look);
        const frame = towerFloorFrame(-3, 5, look.seed);
        assert.deepEqual(draws[0], [`dungeon-tower-${tier}-floor.png`, frame % 4 * 24, Math.floor(frame / 4) * 24, 24, 24, 0, 0, 24, 24]);
      }
      for (let mask = 0; mask < 16; mask++) {
        draws.length = 0;
        drawDungeonGround(c, { mode: "tower", tier, height, seed: 1103, x: 2, y: 5, wall: true, empty: false,
          neighbors: { northWall: !!(mask & 1), eastWall: !!(mask & 2), southWall: !!(mask & 4), westWall: !!(mask & 8) } });
        const frame = 4 + dungeonWallVariant(2, 5, 1103) * 16 + mask;
        assert.deepEqual(draws[0], [`dungeon-tower-${tier}-walls.png`, frame % 4 * 24, Math.floor(frame / 4) * 24, 24, 24, 0, 0, 24, 24]);
      }

    }
  } finally {
    if (original) Object.defineProperty(globalThis, "Image", original); else Reflect.deleteProperty(globalThis, "Image");
  }
});


test("new tower sprites use only the shared palette and preserve outer corners and pack all six inner-corner variants", () => {
  const values=readFileSync(new URL("../assets/ui-sprites/palette.ppm",import.meta.url),"utf8").replace(/#[^\n]*/g,"").trim().split(/\s+/).slice(4).map(Number);
  const palette=new Set(Array.from({length:values.length/3},(_,i)=>values.slice(i*3,i*3+3).join(",")));
  const base=decodePng(readFileSync(new URL("../public/assets/style/dungeon-tower-2-walls.png",import.meta.url)));
  for(const tier of towers)for(const part of ["floor","walls"] as const) {
    const path=`../public/assets/style/${towerTierAtlasId(tier,part)}.png`;
    const {width,height,pixels}=decodePng(readFileSync(new URL(path,import.meta.url)));
    for(let i=0;i<pixels.length;i+=4) {
      assert.ok(pixels[i+3]===0||pixels[i+3]===255,`${tier}: binary alpha`);
      if(pixels[i+3])assert.ok(palette.has([...pixels.subarray(i,i+3)].join(",")),`${tier}: palette`);
    }
    if(part==="walls") {
      for(let frame=100;frame<104;frame++)for(let y=0;y<24;y++)for(let x=0;x<24;x++) {
        const pos=((Math.floor(frame/4)*24+y)*width+(frame%4*24+x))*4+3;
        assert.equal(pixels[pos],base.pixels[pos],`${tier}: original collision corner silhouette`);
      }
      const at = (frame: number, x: number, y: number) => {
        const i = ((Math.floor(frame / 4) * 24 + y) * width + frame % 4 * 24 + x) * 4;
        return pixels.subarray(i, i + 4);
      };
      for (const [corner, [dx, dy]] of DUNGEON_CORNERS.entries()) {
        const top = dy > 0 ? 0 : 15, height = dy > 0 ? 3 : 9, edge = dx < 0 ? 0 : 2;
        for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
          const rgba = at(TOWER_INNER_CORNER_FRAME + corner, x, y);
          assert.equal(rgba[3], x < 18 && y < height ? 255 : 0, `${tier}: corner footprint`);
          if (x < 18 && y < height) {
            const variant = Math.floor(x / 3), local = x % 3;
            const source = 4 + variant * 16 + (dy > 0 ? 14 : 11);
            const sx = local === edge ? dx < 0 ? 23 : 0 : (dx < 0 ? 0 : 21) + local;
            assert.deepEqual(rgba, at(source, sx, top + y), `${tier}: aligned lip and facade texels`);
          }
        }
      }
    }
  }
});

test("inner corners draw only for a diagonal opening between two solid sides", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "Image");
  class ReadyImage { src = ""; complete = true; naturalWidth = 96; naturalHeight = 720; }
  Object.defineProperty(globalThis, "Image", { configurable: true, value: ReadyImage });
  const draws: number[][] = [];
  const c = new Proxy({}, { set: () => true, get: (_, name) => name === "drawImage"
    ? (_image: ReadyImage, ...args: number[]) => draws.push(args) : () => {} }) as CanvasRenderingContext2D;
  try {
    for (const [corner, [dx, dy]] of DUNGEON_CORNERS.entries()) {
      const left = dx < 0 ? 0 : 21, top = dy > 0 ? 0 : 15, height = dy > 0 ? 3 : 9;
      const tile = { kind: "wall" as const }, floor = { kind: "floor" as const }, door = { kind: "door" as const, color: "blue" as const };
      const look: BoardLook = { mode: "tower", tier: 2, height: 0, seed: 7, outside: false, entranceX: 8, styledSprites: true, reduceMotion: true, themed: null };
      const world = (diagonalOpen: boolean, cardinal: typeof tile | typeof floor | typeof door) => ({
        tile: (x: number, y: number) => (x === dx && y === dy && diagonalOpen) ? floor : x === dx && y === 0 ? cardinal : tile,
      });
      const draw = (diagonalOpen: boolean, cardinal: typeof tile | typeof floor | typeof door, style = look) => {
        draws.length = 0;
        paintTile(c, world(diagonalOpen, cardinal), tile, 0, 0, 0, 0, style);
        return draws.filter(args => args[1] === 696 && args[2] === 3);
      };
      const horizontal = dungeonWallVariant(dx, 0, look.seed);
      assert.deepEqual(draw(true, tile), [[corner * 24 + horizontal * 3, 696, 3, height, left, top, 3, height]]);
      assert.deepEqual(draw(true, door), draw(true, tile), "a closed arched door counts as wall");
      assert.deepEqual(draw(true, door, { ...look, squareDoors: true }), []);
      assert.deepEqual(draw(false, tile), []);
      assert.deepEqual(draw(true, floor), []);
      assert.deepEqual(draw(true, tile, { ...look, tier: 1 }), []);
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "Image", original); else Reflect.deleteProperty(globalThis, "Image");
  }
});
