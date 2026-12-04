import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {decodePng} from "../tools/ui-atlas-png.mjs";
import {TILESET_EXAMPLES,exampleIndex,LAB_SEED,LAB_ROOM,LAB_SIZE,LAB_HERO,LAB_TORCHES,labTile} from "../src/tileset-lab.ts";
import {DUNGEON_TONES, dungeonMaterial, towerTileset} from "../src/sprites/dungeon.ts";
import { spriteUrl } from "./sprite-file.ts";

test("the showcase covers every live Classic tileset and palette", () => {
  const live = TILESET_EXAMPLES.filter(e => !e.experimental);
  const towers = live.filter(e => e.mode === "tower");
  assert.deepEqual([...new Set(towers.map(e => e.tier))], [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const tones = Array.from({ length: DUNGEON_TONES }, (_, tone) => tone);
  assert.deepEqual(towers.filter(e => e.tier === 1).map(e => e.tone ?? 0), tones);
  assert.deepEqual(live.filter(e => e.mode === "delve").map(e => e.tone), tones);
  for (const wall of [true, false]) {
    const materials = new Set<string>();
    for (let y = 0; y < LAB_SIZE; y++) for (let x = 0; x < LAB_SIZE; x++) {
      if ((labTile(x, y).kind === "wall") === wall) materials.add(dungeonMaterial("delve", x, y, LAB_SEED));
    }
    assert.deepEqual(materials, new Set(["stone", "earth"]));
  }
});

test("the showcase keeps unique IDs and three preview-only experiments",()=>{
  const count = TILESET_EXAMPLES.length;
  assert.equal(new Set(TILESET_EXAMPLES.map(e=>e.id)).size,count);
  assert.equal(exampleIndex(-1),count-1);assert.equal(exampleIndex(count),0);
  const experiments=TILESET_EXAMPLES.filter(e=>e.experimental);
  assert.deepEqual(experiments.map(e=>e.id),["EXP-A","EXP-B","EXP-C"]);
  const values=readFileSync(new URL("../assets/ui-sprites/palette.ppm",import.meta.url),"utf8").replace(/#[^\n]*/g,"").trim().split(/\s+/).slice(4).map(Number);
  const palette=new Set(Array.from({length:values.length/3},(_,i)=>values.slice(i*3,i*3+3).join(",")));
  for(const part of ["floor","walls"] as const) {
    const files=experiments.map(e=>readFileSync(spriteUrl(`assets/style/${e.material![part]}.png`)));
    assert.equal(new Set(files.map(f=>f.toString("base64"))).size,3);
    for(const file of files) {
      const {width,height,pixels}=decodePng(file);
      assert.deepEqual([width,height],[96,part==="floor"?96:720]);
      for(let i=0;i<pixels.length;i+=4) {
        assert.ok(pixels[i+3]===0||pixels[i+3]===255);
        if(pixels[i+3])assert.ok(palette.has([...pixels.subarray(i,i+3)].join(",")));
      }
    }
  }
  for(const tier of [10,11,12])assert.equal(towerTileset("tower",tier),undefined,"experiments never become playable towers");
});

test("the fixed room keeps all props and the hero on connected walkable tiles",()=>{
  assert.equal(LAB_ROOM.length,LAB_SIZE);assert.ok(LAB_ROOM.every(r=>r.length===LAB_SIZE));
  const seen=new Set<string>(),queue=[LAB_HERO];
  for(let i=0;i<queue.length;i++) {
    const p=queue[i],key=`${p.x},${p.y}`;if(seen.has(key))continue;seen.add(key);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x=p.x+dx,y=p.y+dy;if(labTile(x,y).kind!=="wall"&&!seen.has(`${x},${y}`))queue.push({x,y});
    }
  }
  for(let y=0;y<LAB_SIZE;y++)for(let x=0;x<LAB_SIZE;x++)if(labTile(x,y).kind!=="wall")assert.ok(seen.has(`${x},${y}`));
  for(const t of LAB_TORCHES)assert.ok(seen.has(`${t.x},${t.y}`));
  assert.equal(labTile(-1,0).kind,"wall");assert.equal(labTile(0,LAB_SIZE).kind,"wall");
});
