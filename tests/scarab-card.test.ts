// The SCARAB card (docs/agents/boosts.md): the Breakthrough skill that adds
// it, its powers on Golden Scarab Effect and Cooldown, and what it does to
// the scarabs on the floors: more of them, Stellar Scarabs, ore and bars.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import type { Save } from "../src/save/shape.ts";
import type { RoomWorld } from "../src/tower/room-world.ts";
import { SCARAB_COOLDOWN_SECONDS } from "../src/boosts/catalog.ts";
import { boostStrength, scarabCooldown, scarabEffect } from "../src/boosts/boosts.ts";
import { decodeScarabDrop } from "../src/boosts/scarabs.ts";
import { random } from "../src/random.ts";
import { powersOf } from "../src/cards/powers.ts";
import { scarabCardBonus } from "../src/cards/scarab-card.ts";
import { UPGRADES } from "../src/progression/upgrades.ts";
import { TREES } from "../src/progression/skill-trees.ts";
import { EQUIP_MATERIAL_IDS } from "../src/equipment/catalog.ts";

const NOW = 1_000_000;
/** How far the scarabs' saved stream moves each draw (`scarabs.ts`). */
const STEP = 0x6d2b79f5;

/** A save whose Auto hand holds SCARAB at level 60, ascended to Mythic. */
function withCard(save: Save = defaults()) {
  save.upgrades.scarabCard = 1;
  save.hand = ["scarab", ...save.hand.filter((c) => c !== "scarab")];
  save.cardXp.scarab = 1e15;
  save.cardAscension.scarab = 5;
  return save;
}

/** A Game on an open 5x5 floor, the hero in the corner. */
function arena(save: Save) {
  const g = new Game(save);
  const w = g.world as RoomWorld;
  w.cells = new Map();
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) w.cells.set(`${x},${y}`, { kind: "floor" });
  w.cells.set("4,4", { kind: "stairs" });
  g.run.player.x = 0;
  g.run.player.y = 0;
  g.clock = () => NOW;
  return g;
}

/** The first state of the scarabs' stream whose draws at `hits` (counted
 * from 0) fall under `under`. */
function streamWith(hits: readonly number[], under: number) {
  for (let s = 0; ; s++) if (hits.every((n) => random((s + n * STEP) >>> 0)() < under)) return s;
}

test("Scarab Card (5 Breakthrough) stands under Golden Scarab Research, both shown once Gem Card is owned, and adds SCARAB", () => {
  const skill = UPGRADES.find((u) => u.id === "scarabCard")!;
  assert.deepEqual([skill.name, skill.base, skill.max, skill.currency, "card" in skill && skill.card], ["Scarab Card", 5, 1, "breakthrough", "scarab"]);
  const nodes = TREES.find((t) => t.id === "breakthrough")!.nodes, at = (id: string) => nodes.find((n) => n.id === id)!;
  assert.deepEqual([at("scarabCard").x, at("scarabCard").y, at("scarabCard").requires, at("scarabCard").reveal], [30, 213, ["goldenScarab"], "gemCard"]);
  assert.equal(at("goldenScarab").reveal, "gemCard");
  assert.deepEqual(powersOf("scarab").map((p) => [p.rarity, p.name]), [
    ["base", "Effect"], ["common", "Spawn Rate"], ["uncommon", "Double Chance"], ["rare", "Triple Chance"],
    ["epic", "Ore Drop"], ["legendary", "Bar Drop"], ["mythic", "Stellar Scarab"],
  ]);
  const bonus = scarabCardBonus(withCard());
  assert.deepEqual([bonus.scarabBoost, bonus.scarabSpawn, bonus.scarabDouble, bonus.scarabTriple, bonus.scarabOre, bonus.scarabBar, bonus.stellarScarab], [30, 10, 10, 10, 10, 10, 5]);
});

test("SCARAB's Effect multiplies Golden Scarab Effect, and its Spawn Rate takes its percent off the cooldown, only while a hand holds it", () => {
  const save = defaults();
  assert.equal(scarabEffect(save), 100);
  assert.equal(scarabCooldown(save), SCARAB_COOLDOWN_SECONDS * 1000);
  withCard(save);
  assert.equal(scarabEffect(save), 130, "+0.5% a level, 60 levels");
  assert.equal(boostStrength(save, "gold"), 1.95, "×1.5 raised 30%");
  assert.equal(scarabCooldown(save), SCARAB_COOLDOWN_SECONDS * 900, "10% off");
  save.hand = save.hand.filter((c) => c !== "scarab");
  save.manualHand = ["scarab"];
  assert.equal(scarabEffect(save), 130, "the Manual hand counts too");
  save.manualHand = [];
  assert.equal(scarabEffect(save), 100, "in the deck alone it gives nothing");
  assert.equal(boostStrength({ archives: save.archives }, "gold"), 1.5, "a bare owner has no card");
});

test("Triple Chance lays three scarabs on the floor, each claimed on its own, the cooldown starting with the first", () => {
  const save = withCard();
  // The first draw is the Triple Chance roll; the rest (each scarab's Stellar roll) miss.
  save.scarab.rng = streamWith([0], 0.1);
  const g = arena(save);
  g.save.scarab.readyAt = 1;
  g.move(0, 1);
  const laid = g.scarabFinder.scarabs;
  assert.equal(laid.length, 3, "two more beside it");
  assert.equal(new Set(laid.map((s) => `${s.x},${s.y}`)).size, 3, "each on its own tile");
  const [first, second] = laid;
  assert.ok(g.scarabFinder.collectAt(second!.x, second!.y));
  assert.equal(g.scarabFinder.scarabs.length, 2);
  assert.equal(g.save.scarab.readyAt, NOW + SCARAB_COOLDOWN_SECONDS * 900, "the cooldown starts, SCARAB's Spawn Rate off it");
  assert.ok(g.scarabFinder.collectAt(first!.x, first!.y));
  assert.equal(g.scarabFinder.scarabs.length, 1, "the last stays out");
  const third = g.scarabFinder.scarabs[0]!;
  assert.ok(g.scarabFinder.collectAt(third.x, third.y));
  assert.deepEqual(g.scarabFinder.scarabs, []);
});

test("SCARAB gains 1 XP from each scarab claimed while the run holds it", () => {
  const save = defaults();
  save.upgrades.scarabCard = 1;
  save.hand = ["scarab", ...save.hand];
  const g = arena(save);
  g.save.scarab.reached.tower = { seed: g.run.seed, floor: g.run.height };
  g.save.scarab.out = { mode: "tower", seed: g.run.seed, floor: g.run.height, x: 2, y: 2 };
  assert.ok(g.scarabFinder.collectAt(2, 2));
  assert.equal(g.save.cardXp.scarab, 1);
});

test("a Stellar Scarab pays a Stellar Gem, and Ore and Bar Drop add an elemental ore and bar", () => {
  const save = withCard();
  // The claim draws Ore's roll, its pick, Bar's roll, then its pick: both rolls hit.
  save.scarab.rng = streamWith([0, 2], 0.1);
  const g = arena(save);
  g.save.scarab.reached.tower = { seed: g.run.seed, floor: g.run.height };
  g.save.scarab.out = { mode: "tower", seed: g.run.seed, floor: g.run.height, x: 2, y: 2, stellar: true };
  const gems = g.save.gems, ores = EQUIP_MATERIAL_IDS.reduce((n, m) => n + g.save.equipment.materials[m], 0);
  const bars = EQUIP_MATERIAL_IDS.reduce((n, m) => n + g.save.equipment.bars[m], 0);
  assert.ok(g.scarabFinder.collectAt(2, 2));
  assert.equal(g.save.gems, gems + 25, "a Stellar Gem's 25 Gems");
  assert.equal(EQUIP_MATERIAL_IDS.reduce((n, m) => n + g.save.equipment.materials[m], 0), ores + 5, "5 of one ore");
  assert.equal(EQUIP_MATERIAL_IDS.reduce((n, m) => n + g.save.equipment.bars[m], 0), bars + 1, "one bar");
});

test("a saved scarab keeps its Stellar kind, and those beside it only on its floor", () => {
  const out = { mode: "tower", seed: 7, floor: 3, x: 1, y: 1, stellar: true };
  const d = decodeScarabDrop({ out, more: [{ ...out, x: 2, stellar: false }, { ...out, floor: 4 }, { ...out, x: 3 }, { ...out, x: 4 }] });
  assert.deepEqual(d.out, out);
  assert.deepEqual(d.more, [{ mode: "tower", seed: 7, floor: 3, x: 2, y: 1 }, { ...out, x: 3 }], "two at most, on its floor");
  assert.deepEqual(decodeScarabDrop({ more: [out] }).more, [], "none beside no scarab");
});
