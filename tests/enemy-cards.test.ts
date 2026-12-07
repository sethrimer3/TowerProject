import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/state.ts";
import { decode } from "../src/save/save.ts";
import { RoomWorld } from "../src/tower/room-world.ts";
import type { Enemy, Tile } from "../src/entities.ts";
import { TOWER_ZONE_ENEMIES } from "../src/enemies/legacy-roster.ts";
import { rosterEntry } from "../src/enemies/roster.ts";
import { CARD_TIERS, cardTier, nextCardTier } from "../src/enemy-cards.ts";
import { sashPolygon } from "../src/ui/enemy-cards.ts";
import { playedSave } from "./first-skills.ts";

test("a card's tier rises from F to SSS with its species' kills, 10,000 taking D to C", () => {
  assert.deepEqual(CARD_TIERS.map(t => t.id), ["F", "E", "D", "C", "B", "A", "S", "SS", "SSS"]);
  assert.equal(cardTier(0).id, "F");
  assert.equal(cardTier(9_999).id, "D");
  assert.equal(cardTier(10_000).id, "C");
  assert.equal(cardTier(1e12).id, "SSS");
  assert.equal(nextCardTier(cardTier(1e12)), undefined);
  for (let i = 1; i < CARD_TIERS.length; i++) assert.ok(CARD_TIERS[i]!.kills > CARD_TIERS[i - 1]!.kills);
});

test("each kill of a roster enemy counts toward its species' card, and the count saves", () => {
  const name = TOWER_ZONE_ENEMIES[0]!.find(e => e.profile === "balanced")!.name;
  const foe: Enemy = { name, hp: 5, attack: 1, defense: 0, tier: 1, strength: "normal", profile: "balanced", fast: true };
  const s = playedSave();
  s.upgrades.bombs = 1;
  s.provisions.bomb = 1;
  const g = new Game(s);
  g.newRun({ seed: 7 });
  (g.world as RoomWorld).cells = new Map<string, Tile>([["0,0", { kind: "floor" }], ["1,0", { kind: "floor" }], ["2,0", { kind: "floor" }], ["3,0", { kind: "enemy", enemy: foe }]]);
  Object.assign(g.run.player, { x: 0, y: 0, attack: 10 });
  g.arm("bomb");
  assert.equal(g.useArmed(3, 0), "used");
  const id = rosterEntry(foe)!.id;
  assert.equal(id, "delve-enemy-balanced-normal-fast");
  assert.equal(g.save.profile.kills[id], 1);
  assert.deepEqual(decode(JSON.stringify(g.save)).profile.kills, { [id]: 1 });
});

test("a saved kill count drops unknown species and broken counts", () => {
  const s = playedSave();
  s.profile.kills = { "delve-enemy-balanced-normal-fast": 12, nonsense: 4, "delve-enemy-balanced-boss-ordinary": -1 } as Record<string, number>;
  assert.deepEqual(decode(JSON.stringify(s)).profile.kills, { "delve-enemy-balanced-normal-fast": 12 });
});

test("the tier sash's diagonal is cut in orthogonal stairs", () => {
  const points = [...sashPolygon(-86, -42).matchAll(/(\d+)px (\d+)px/g)].map(m => [Number(m[1]), Number(m[2])] as const);
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i]!, [bx, by] = points[(i + 1) % points.length]!;
    assert.ok(ax === bx || ay === by, `edge ${i} is horizontal or vertical`);
  }
});
