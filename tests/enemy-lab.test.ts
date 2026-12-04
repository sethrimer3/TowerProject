import { test } from "node:test";
import assert from "node:assert/strict";
import { ATTRIBUTE_BODY_LAB, ENEMY_LAB_ATTRIBUTES, enemyLabRows, LEGACY_LAB_ENEMIES } from "../src/enemy-lab.ts";
import { ENEMY_ROSTER } from "../src/enemies/roster.ts";
import { SPRITE_ASSETS } from "../src/sprites/assets.ts";
import { kitEnemy } from "../src/sprites/kit.ts";

test("the roster grid shows every roster enemy, by profile and rank", () => {
  const rows = enemyLabRows("roster", "all", "all");
  assert.equal(rows.length, 3 * 6);
  const shown = new Set(rows.flatMap(row => row.cells.map(cell => kitEnemy(cell.enemy))));
  for (const entry of ENEMY_ROSTER) assert.ok(shown.has(entry.id), `${entry.id} is in the grid`);
});

test("each row has a plain enemy and one with each attribute, named as the game names it", () => {
  const [row] = enemyLabRows("roster", "attackHeavy", "elite");
  assert.equal(row!.cells.length, ENEMY_LAB_ATTRIBUTES.length);
  assert.equal(row!.cells[0]!.attribute, "plain");
  assert.match(row!.cells[0]!.title, /^Elite /);
  assert.match(row!.cells.find(c => c.attribute === "venomous")!.title, /^Venomous Elite /);
});

test("the legacy grid filters its enemies by their profile", () => {
  const rows = enemyLabRows("legacy", "defenseHeavy", "normal");
  assert.equal(rows.length, LEGACY_LAB_ENEMIES.filter(e => e.profile === "defenseHeavy").length);
  assert.ok(rows.every(row => row.heading.includes("Defense-heavy")));
});

test("every attribute body is bundled art", () => {
  for (const body of ATTRIBUTE_BODY_LAB) assert.ok(SPRITE_ASSETS.some(path => path.endsWith(`/${body.id}.png`)), body.id);
});

test("the lab names every attribute body the board can roll", () => {
  assert.equal(ATTRIBUTE_BODY_LAB.length, 6);
  assert.ok(ATTRIBUTE_BODY_LAB.every(body => !body.name.startsWith("combat-")));
});
