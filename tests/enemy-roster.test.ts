import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import type { Enemy } from "../src/entities.ts";
import { ENEMY_ROSTER, ROSTER_STRENGTHS, rosterEntry, rosterTrait, type RosterTrait } from "../src/enemies/roster.ts";
import { enemyTitle, getTowerGateEnemy, TOWER_ZONE_ENEMIES, DELVE_ENEMY_NAMES } from "../src/enemies/scaling.ts";
import { kitEnemy } from "../src/sprites/kit.ts";
import { defaults, decode } from "../src/save/save.ts";
import { decodePng } from "../tools/ui-atlas-png.mjs";
import { spriteUrl } from "./sprite-file.ts";

const TRAIT_FLAGS = {
  aggroed: { aggro: true },
  flying: { flying: true },
  shielded: { shielded: true },
  armored: { armored: true },
  ranged: { ranged: true },
  fast: { fast: true },
  assassin: { assassin: { chance: 1, factor: 2 } },
  ensnaring: { ensnaring: 1 },
  venomous: { venomous: 1 },
  ordinary: {},
} satisfies Record<RosterTrait, Partial<Enemy>>;
const NEW_TRAITS: readonly RosterTrait[] = ["assassin", "ensnaring", "venomous"];

test("every strength, trait and profile resolves to its own name and sprite without changing combat", () => {
  assert.equal(ENEMY_ROSTER.length, 180);
  assert.equal(new Set(ENEMY_ROSTER.map(e => e.id)).size, 180);
  assert.equal(new Set(ENEMY_ROSTER.map(e => e.name)).size, 180);
  for (const entry of ENEMY_ROSTER) {
    const enemy: Enemy = { ...getTowerGateEnemy(500, entry.strength, entry.profile), strength: entry.strength };
    Object.assign(enemy, TRAIT_FLAGS[entry.trait]);
    const before = structuredClone(enemy);
    assert.equal(rosterEntry(enemy)?.id, entry.id);
    assert.equal(kitEnemy(enemy), entry.id);
    assert.ok(enemyTitle(enemy).endsWith(entry.name));
    assert.ok(enemyTitle(enemy, true).endsWith(enemy.name));
    assert.equal(kitEnemy(enemy, true), kitEnemy(enemy.name));
    assert.deepEqual(enemy, before);
  }
});

test("combined traits use roster precedence down to ordinary", () => {
  const plain = getTowerGateEnemy(500, "normal", "defenseHeavy");
  const order = Object.entries(TRAIT_FLAGS);
  for (const [index, [trait]] of order.entries()) {
    const enemy = Object.assign({}, plain, ...order.slice(index).map(([, flags]) => flags));
    const before = structuredClone(enemy);
    assert.equal(rosterTrait(enemy), trait);
    assert.equal(rosterEntry(enemy)?.trait, trait);
    assert.deepEqual(enemy, before);
  }
});

test("old Tower and Delve identities resolve, while scripted trial actors keep their identity", () => {
  for (const name of [...TOWER_ZONE_ENEMIES.flatMap(z=>z.map(e=>e.name)), ...DELVE_ENEMY_NAMES]) {
    assert.ok(rosterEntry({name, strength:"normal"}), name);
  }
  for(const name of ["Light Elemental", "Keymaster", "Mimic", "Arcane Spire"]) {
    assert.equal(rosterEntry({name, strength:"boss"}), undefined);
    assert.equal(enemyTitle({name}), name);
  }
});

test("Legacy Enemies defaults off and survives save round trips", () => {
  assert.equal(defaults().settings.legacyEnemies, false);
  for (const legacyEnemies of [false,true]) {
    const save = defaults(); save.settings.legacyEnemies = legacyEnemies;
    assert.equal(decode(JSON.stringify(save)).settings.legacyEnemies, legacyEnemies);
  }
});

test("all 180 individual sprites use the shared palette and exactly match their padded atlas", () => {
  const root = new URL("../assets/legacy-sprites/", import.meta.url);
  const m = JSON.parse(readFileSync(new URL("enemy-roster/atlas.json",root),"utf8"));
  const atlas = decodePng(readFileSync(new URL("enemy-roster/atlas.png",root)));
  const words = readFileSync(new URL("../assets/ui-sprites/palette.ppm",import.meta.url),"utf8").replace(/#[^\n]*/g,"").trim().split(/\s+/).slice(4).map(Number);
  const palette = new Set(Array.from({length:words.length/3},(_,i)=>words.slice(i*3,i*3+3).join(",")));
  const occupied = new Set<string>();
  for(const e of ENEMY_ROSTER) {
    const r = m.regions[e.id], p = decodePng(readFileSync(new URL(`style/${e.id}.png`,root)));
    assert.equal(p.width,24); assert.equal(p.height,24);
    let visible = 0;
    for(let y=0;y<24;y++)for(let x=0;x<24;x++) {
      const i=(y*24+x)*4,a=((r.y+y)*atlas.width+r.x+x)*4;
      assert.deepEqual(p.pixels.subarray(i,i+4),atlas.pixels.subarray(a,a+4),e.id);
      assert.ok(p.pixels[i+3]===0||p.pixels[i+3]===255,e.id);
      if(p.pixels[i+3]){visible++;assert.ok(palette.has([...p.pixels.subarray(i,i+3)].join(",")),e.id);}
      if(x===0||y===0||x===23||y===23)assert.equal(p.pixels[i+3],0,e.id);
    }
    assert.ok(visible>30,e.id);
    if (NEW_TRAITS.includes(e.trait)) {
      const alpha = (x: number, y: number) => p.pixels[(y * 24 + x) * 4 + 3];
      for (let y = 0; y < 23; y++) for (let x = 0; x < 23; x++) {
        const a = alpha(x, y), b = alpha(x + 1, y);
        assert.ok(a === b || a !== alpha(x + 1, y + 1) || b !== alpha(x, y + 1), `diagonal contact: ${e.id}`);
      }
      const coords = Array.from({ length: 24 }, (_, n) => n);
      const columns = coords.filter(x => coords.some(y => alpha(x, y)));
      const rows = coords.filter(y => coords.some(x => alpha(x, y)));
      const footprint = Math.max(columns.at(-1)! - columns[0]!, rows.at(-1)! - rows[0]!) + 1;
      assert.equal(footprint, [14, 16, 18, 20, 21, 22][ROSTER_STRENGTHS.indexOf(e.strength)], e.id);
    }
    for(let y=r.y-2;y<r.y+26;y++)for(let x=r.x-2;x<r.x+26;x++) {
      const key=`${x},${y}`; assert.ok(!occupied.has(key),`overlap: ${e.id}`); occupied.add(key);
      if(x<r.x||y<r.y||x>=r.x+24||y>=r.y+24)assert.equal(atlas.pixels[(y*atlas.width+x)*4+3],0,e.id);
    }
  }
});
