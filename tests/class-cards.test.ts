import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { classOf, CLASS_CARDS } from "../src/cards/cards.ts";
import { CLASS_TAPS, luckTurns, quiverBonus, refusalWords, tapHtml, tapLine } from "../src/cards/class-taps.ts";
import { powerBonus, wingsRecharge, WINGS_RECHARGE } from "../src/cards/powers.ts";
import { attackAgainst, bout, heroHpAfter, strikeCut, vendettaAttack } from "../src/combat.ts";
import { enemyBuffs } from "../src/enemies/buffs.ts";
import { volleyTurn } from "../src/volley.ts";
import { RunPurse } from "../src/game/run-purse.ts";
import { snap } from "../src/exact.ts";
import type { Enemy, Player, Tile } from "../src/entities.ts";
import { playedSave } from "./first-skills.ts";

const hero = (over: Partial<Player> = {}): Player => ({ x: 0, y: 0, hp: 100, maxHp: 100, attack: 12, defense: 0, keys: { yellow: 0, blue: 0, red: 0 }, ...over });
// Its fourth strike back fells a 100 HP hero (as in angel-wings.test.ts).
const brute: Enemy = { name: "Brute", hp: 60, attack: 30, defense: 0, tier: 0, strength: "normal" };

/** A Tower run with `hand` held at `levels`, the forest left behind. */
function inRun(hand: Game["run"]["hand"], levels: Record<string, number> = {}) {
  const g = new Game(defaults());
  g.newRun({ seed: 7 });
  Object.assign(g.run, { hand, handLevels: levels });
  return g;
}

test("the class cards, and the hero's class is the Archer before the Ranger before the Healer", () => {
  assert.deepEqual([...CLASS_CARDS].sort(), ["archer", "barbarian", "healer", "merchant", "paladin", "ranger", "rogue"]);
  assert.deepEqual(Object.keys(CLASS_TAPS).sort(), ["archer", "barbarian", "healer", "merchant", "paladin", "ranger", "rogue"]);
  assert.equal(classOf(["stairs", "healer", "ranger", "archer"]), "archer");
  assert.equal(classOf(["healer", "ranger"]), "ranger");
  assert.equal(classOf(["healer"]), "healer");
});

test("a Tap's row names it, its cost and what it does at the card's level", () => {
  assert.equal(tapLine("healer", 10), "Tap: Luck Potion (Cost: 1 Elixir) Survive fatal hits with 1 HP for 20 turns.");
  assert.equal(tapLine("ranger", 3), "Tap: Recover (Cost: 1 Food) Clear your debuffs: venom and snares.");
  assert.equal(tapLine("archer", 0), "Tap: Charged Quiver (Cost: 1 Food) Your next arrow fires fully charged.");
  assert.match(tapLine("archer", 3), /30% chance of a bonus charged arrow/);
  assert.equal(tapLine("stairs", 3), "");
  assert.match(tapHtml("healer", 1), /<b class="tap-name">Luck Potion<\/b> \(Cost: <span class="tap-cost">1 Elixir<\/span>\)/);
  assert.deepEqual([luckTurns(0), luckTurns(5), quiverBonus(0), quiverBonus(12)], [10, 15, 0, 120]);
  assert.deepEqual([CLASS_TAPS.healer.xp, CLASS_TAPS.ranger.xp, CLASS_TAPS.archer.xp], [20, 5, 5]);
});

test("Luck Potion: an Elixir buys fatal hits leaving 1 HP for its turns, gives 20 XP, and can't be tapped again while it works", () => {
  const g = inRun(["stairs", "healer"], { healer: 4 });
  assert.equal(g.tapClass(1), "cantPay", "no Elixir");
  assert.equal(refusalWords("healer", "cantPay"), "No elixirs left this climb.");
  g.save.provisions.heal = 1;
  const xp = g.save.cardXp.healer ?? 0;
  assert.equal(g.tapClass(1), "lasting");
  assert.deepEqual(g.run.luck, { left: 14, of: 14 });
  assert.equal(g.provisionsLeft("heal"), 0, "the Elixir is spent");
  assert.equal((g.save.cardXp.healer ?? 0) - xp, 20);
  assert.ok(g.tapActive("healer"));
  assert.equal(g.tapTurnsLeft("healer"), 14);
  g.save.provisions.heal = 2;
  assert.equal(g.tapClass(1), "unable", "already working");
  // Each turn takes one off, and the last ends it.
  for (let i = 0; i < 13; i++) (g as any).tickTaps();
  assert.equal(g.tapTurnsLeft("healer"), 1);
  (g as any).tickTaps();
  assert.ok(!g.tapActive("healer") && g.run.luck === undefined);
  assert.equal(g.tapClass(0), "unable", "STAIRS has no Tap");
});

test("a lucky hero's fatal hit leaves it at 1 HP, before Phoenix Spark", () => {
  const tough = { ...brute, hp: 120 };
  assert.equal(heroHpAfter(bout(hero(), tough), 100), 0);
  const lucky = bout(hero({ lucky: true }), tough, undefined, undefined, undefined, 1);
  assert.equal(heroHpAfter(lucky, 100), 1, "it fights on at 1 HP and wins");
  assert.ok(!lucky.strikes.some((s) => s.sparked), "the charge is kept");
});

test("Recover: a Food clears venom and snares; with none, nothing to tap", () => {
  const g = inRun(["ranger"], { ranger: 1 });
  g.run.player.food = 2;
  assert.equal(g.tapClass(0), "unable");
  assert.equal(refusalWords("ranger", "unable"), "No debuffs to clear.");
  (g.run as any).venom = [{ damage: 1, turns: 3 }];
  (g.run as any).snare = [{ turns: 2 }];
  assert.equal(g.tapClass(0), "tapped");
  assert.deepEqual([g.run.venom, g.run.snare, g.run.player.food], [undefined, undefined, 1]);
  (g.run as any).venom = [{ damage: 1, turns: 3 }];
  g.run.player.food = 0;
  assert.equal(g.tapClass(0), "cantPay");
});

test("Charged Quiver: a Food loads the next arrow, refused in the forest", () => {
  const g = inRun(["archer"], { archer: 2 });
  g.run.player.food = 1;
  assert.equal(g.tapClass(0), "lasting");
  assert.ok(g.run.quiver && g.tapActive("archer"));
  assert.equal(g.tapTurnsLeft("archer"), undefined, "no countdown: it lasts until the arrow flies");
  assert.equal(g.tapClass(0), "unable");
  const forest = new Game(defaults());
  forest.newRun({ outside: true });
  forest.save.hand = ["archer"];
  assert.equal(forest.tapClass(0), "outside");
});

test("Charged Quiver's arrow fires at the cap's charge, its bonus percent adding sure arrows and a chance", () => {
  const brute: Enemy = { name: "Brute", hp: 50_000, attack: 1, defense: 0, tier: 0, strength: "normal" };
  const tiles = new Map<string, Tile>([["0,1", { kind: "enemy", enemy: brute }]]);
  const ranks = playedSave();
  const shoot = (bonus?: number) => volleyTurn({ board: { tile: (x, y) => tiles.get(`${x},${y}`) ?? { kind: "floor" }, clear: () => {}, wound: () => {} },
    wrap: 0, floorOf: () => 1, hero: hero({ attack: 1000 }), seed: 7, volleys: { turn: 1 }, archer: true, ranks, ...(bonus === undefined ? {} : { quiver: { bonus } }) });
  const plain = shoot(), loaded = shoot(0);
  assert.equal(plain.quivered, undefined);
  assert.equal(loaded.quivered, true);
  const charges = (out: ReturnType<typeof shoot>) => out.shots.filter((s) => s.by === "hero").map((s) => s.charge ?? 0);
  assert.equal(charges(plain)[0], 0, "no wait, no charge");
  assert.equal(charges(loaded)[0], 200, "×3 without research");
  assert.equal(charges(shoot(200)).filter((c) => c === 200).length, charges(loaded).length + 2, "two sure bonus arrows, each charged");
});

test("Angelic Guard's invincibility cuts every hit", () => {
  assert.equal(strikeCut(hero({ invincible: true })), 100);
  assert.equal(heroHpAfter(bout(hero({ invincible: true }), { ...brute, hp: 400 }), 100), 100);
});

test("HEALER's powers: Angel Wings from level 11, its heal rising to full HP at 20, and Heavenly Mercy's recharge", () => {
  assert.equal(powerBonus({ healer: 10 }).wingsHeal, 0);
  assert.equal(powerBonus({ healer: 11 }).wingsHeal, 10);
  assert.equal(powerBonus({ healer: 20 }).wingsHeal, 100);
  assert.deepEqual([...WINGS_RECHARGE], [2000, 1800, 1600, 1400, 1200, 1000, 800, 600, 500, 400]);
  assert.deepEqual([wingsRecharge(0), wingsRecharge(1), wingsRecharge(10), wingsRecharge(12)], [undefined, 2000, 400, 400]);
  const g = inRun(["healer"], { healer: 20 });
  assert.ok(g.wingsReady);
  g.run.wingsSpentAt = 1;
  assert.equal(g.wingsRechargeIn, null, "spent for the run without Heavenly Mercy");
  assert.ok(!g.wingsReady);
  g.run.handLevels = { healer: 31 };
  assert.ok(g.powerBonus.wingsRecharge > 0);
  assert.equal(g.wingsRechargeIn, snap(1 + 2000 - (g as any).wingsFloor), "counts down by floors climbed");
});

test("RANGER: an enemy's buffs, Vendetta's ATK for each, and Bounty Hunter's and Monster Hunter's pay", () => {
  const plain: Enemy = { name: "Imp", hp: 10, attack: 1, defense: 0, tier: 1, strength: "normal" };
  const buffed: Enemy = { ...plain, fast: true, ranged: true, venomous: true };
  assert.deepEqual([enemyBuffs(plain), enemyBuffs(buffed), enemyBuffs({ ...plain, aggroed: true } as Enemy)], [0, 3, 0]);
  assert.equal(vendettaAttack(hero({ vendetta: 3 }), buffed), 9);
  assert.equal(attackAgainst(hero({ attack: 100, vendetta: 3 }), buffed), 109);
  assert.equal(attackAgainst(hero({ attack: 100, vendetta: 3 }), plain), 100);
  const g = inRun(["ranger"], { ranger: 1 });
  const purse = () => new RunPurse(g.save, g.mode, g.run, () => 0.5);
  const without = purse().killGoldPreview(buffed, 3, 3);
  g.run.handLevels = { ranger: 15 };
  assert.ok(g.powerBonus.buffedGold > 0);
  assert.ok(purse().killGoldPreview(buffed, 3, 3) > without, "Bounty Hunter pays more for a buffed enemy");
  assert.equal(purse().killGoldPreview(plain, 3, 3), (() => { g.run.handLevels = { ranger: 1 }; return purse().killGoldPreview(plain, 3, 3); })(), "and nothing more for a plain one");
});
