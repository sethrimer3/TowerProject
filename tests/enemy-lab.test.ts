import { test } from "node:test";
import assert from "node:assert/strict";
import { ENEMY_LAB_ATTRIBUTES, enemyLabRows, LEGACY_LAB_ENEMIES } from "../src/enemy-lab.ts";
import { ENEMY_ROSTER } from "../src/enemies/roster.ts";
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

test("each enemy card shows its roster art, its real stats and a line of lore", async () => {
  const { enemyCards } = await import("../src/enemy-cards.ts");
  const { rosterEntry } = await import("../src/enemies/roster.ts");
  const cards = enemyCards();
  assert.ok(cards.length >= 5);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);
  for (const card of cards) {
    assert.equal(rosterEntry(card.enemy)?.name, card.name, `${card.id} is drawn as its roster species`);
    assert.ok(card.stats.attack > 0 && card.stats.hp > 0, `${card.id} has stats`);
    assert.ok(card.flavor.length <= 140 && !card.flavor.includes("—"), `${card.id}'s lore is one short line`);
    assert.equal(card.flavor.split(/[.!?](\s|$)/).filter(s => s && s.trim()).length, 1, `${card.id}'s lore is one sentence`);
  }
});

test("a Fast card's ATK is the Fast carry, as on the board", async () => {
  const { enemyCards } = await import("../src/enemy-cards.ts");
  const { fastCarry } = await import("../src/enemies/fast.ts");
  const fast = enemyCards().find(c => c.enemy.fast)!;
  assert.ok(fast.stats.attack >= fastCarry("tower", 2));
});
