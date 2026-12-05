import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/state.ts";
import { decode, defaults } from "../src/save/save.ts";
import { CARDS, classOf, CLASS_CARDS, deckCards } from "../src/cards/cards.ts";
import { CLASS_TAPS, CONSECRATE_TURNS, refusalWords, tapLine } from "../src/cards/class-taps.ts";
import { berserkAttack, miracleBars, miracleCooldown, MIRACLE_FASTEST, rechargeMiracles, smiteEvery, spendMiracles } from "../src/cards/class-powers.ts";
import { CARD_POWERS, powerBonus, tranceRecharge } from "../src/cards/powers.ts";
import { firstLevelOf } from "../src/cards/rarity.ts";
import { PASSIVE_CARDS } from "../src/cards/levels.ts";
import { bout, heroHpAfter, miracles, rawTaken, trancedIn } from "../src/combat.ts";
import { UPGRADES } from "../src/progression/upgrades.ts";
import { RunPurse } from "../src/game/run-purse.ts";
import { TREES } from "../src/progression/skill-trees.ts";
import { spared, tickLuck } from "../src/proving-grounds/trial-luck.ts";
import type { TrialState } from "../src/proving-grounds/trial.ts";
import type { Enemy, Player } from "../src/entities.ts";

const hero = (over: Partial<Player> = {}): Player => ({ x: 0, y: 0, hp: 100, maxHp: 100, attack: 12, defense: 0, keys: { yellow: 0, blue: 0, red: 0 }, ...over });
// Its fourth strike back (30, 31, 32, 33: it rages) fells a 100 HP hero; the hero's fifth fells it.
const brute: Enemy = { name: "Brute", hp: 60, attack: 30, defense: 0, tier: 0, strength: "normal" };

/** A Tower run with `hand` held at `levels`, the forest left behind. */
function inRun(hand: Game["run"]["hand"], levels: Record<string, number> = {}) {
  const g = new Game(defaults());
  g.newRun({ seed: 7 });
  Object.assign(g.run, { hand, handLevels: levels });
  return g;
}

test("MERCHANT, ROGUE, BARBARIAN and PALADIN are class cards with seven powers, the siphon nodes theirs at 35, 40 and 50, PALADIN's at 60", () => {
  for (const id of ["merchant", "rogue", "barbarian", "paladin"] as const) {
    assert.ok(CLASS_CARDS.has(id) && PASSIVE_CARDS.has(id), id);
    assert.equal(CARD_POWERS[id]!.length, 7, id);
    assert.ok(CARDS[id], id);
  }
  assert.deepEqual([classOf(["paladin", "archer", "merchant"]), classOf(["paladin", "barbarian", "rogue"]), classOf(["paladin", "barbarian"]), classOf(["paladin", "healer"])], ["merchant", "rogue", "barbarian", "healer"], "Merchant first, Rogue before Barbarian, Paladin last");
  const cost = (id: string) => UPGRADES.find((u) => u.id === id)!;
  assert.deepEqual(["merchant", "rogue", "barbarian", "paladin"].map((id) => [cost(id).currency, cost(id).base]), [["inspiration", 35], ["inspiration", 40], ["inspiration", 50], ["inspiration", 60]]);
  const nodes = TREES.find((t) => t.id === "inspiration")!.nodes, at = (id: string) => nodes.find((n) => n.id === id)!;
  assert.deepEqual(["rogue", "barbarian", "paladin"].map((id) => at(id).requires), [["cardWoodenDoor"], ["cardYellowDoor"], ["cardHeartDoor"]]);
  for (const [id, after] of [["rogue", "cardWoodenDoor"], ["barbarian", "cardYellowDoor"], ["paladin", "cardHeartDoor"]] as const) {
    assert.equal(at(id).y, at(after).y, `${id} beside ${after}`);
    assert.ok(at(id).x > at(after).x, `${id} right of ${after}`);
  }
  assert.ok(deckCards({ ...defaults().upgrades, paladin: 1 }).includes("paladin"));
});

test("a save from before keeps its siphons as the class cards", () => {
  const old = defaults() as any;
  old.upgrades.keySiphon = old.upgrades.blueSiphon = old.upgrades.redSiphon = 1;
  old.cardXp = { keySiphon: 40 };
  const save = decode(JSON.stringify(old));
  assert.deepEqual([save.upgrades.merchant, save.upgrades.rogue, save.upgrades.barbarian], [1, 1, 1]);
  assert.equal(save.cardXp.merchant, 40);
});

test("the siphon Taps: Food for a key of their colour, 1, 2 and 4 Food, 5, 10 and 20 XP", () => {
  assert.deepEqual(["merchant", "rogue", "barbarian"].map((id) => [CLASS_TAPS[id as "merchant"].amount ?? 1, CLASS_TAPS[id as "merchant"].xp]), [[1, 5], [2, 10], [4, 20]]);
  assert.equal(tapLine("rogue", 1), "Tap: BK Siphon (Cost: 2 Food) Make a Blue Key.");
  for (const [id, color, food] of [["merchant", "yellow", 1], ["rogue", "blue", 2], ["barbarian", "red", 4]] as const) {
    const g = inRun([id], { [id]: 1 }), p = g.run.player;
    p.food = food - 1;
    assert.equal(g.tapClass(0), "cantPay", id);
    p.food = food;
    const xp = g.save.cardXp[id] ?? 0, keys = p.keys[color];
    assert.equal(g.tapClass(0), "tapped", id);
    assert.deepEqual([p.keys[color], p.food ?? 0, (g.save.cardXp[id] ?? 0) - xp], [keys + 1, 0, CLASS_TAPS[id].xp], id);
  }
  assert.equal(refusalWords("rogue", "cantPay"), "Needs 2 Food.");
  const trial = inRun(["rogue"], { rogue: 1 });
  trial.keyless = new Set(["blue"]);
  trial.run.player.food = 2;
  assert.equal(trial.tapClass(0), "unable", "no lock here takes a Blue Key");
});

test("Miracle charges: spent ones recharge one after another, leftover turns running on", () => {
  assert.equal(miracleCooldown(0), 1200);
  assert.equal(miracleCooldown(5000), MIRACLE_FASTEST);
  const spent = spendMiracles(undefined, 2, 100)!;
  assert.deepEqual(spent, { spent: 2, wait: 100 });
  assert.deepEqual(rechargeMiracles(spent, 130, 100), { spent: 1, wait: 70 });
  assert.equal(rechargeMiracles(spent, 200, 100), undefined);
  assert.deepEqual(miracleBars({ spent: 2, wait: 25 }, 3, 100), [1, 0.75, 0]);
  // Radiant Ward's 60 levels, then Courage Aura's and Devotion's ten each, each adding a charge.
  const all = powerBonus({ paladin: 60 });
  assert.deepEqual([all.miracleCut, all.miracleCharges], [720, 2]);
  assert.equal(powerBonus({ paladin: firstLevelOf("uncommon") }).miracleCharges, 1, "Courage Aura's charge comes with its first level");
});

test("a Miracle shrugs off the fatal blow, after Revive and before Phoenix Spark", () => {
  assert.equal(heroHpAfter(bout(hero(), brute), 100), 0);
  const fight = bout(hero(), brute, undefined, undefined, undefined, 1, undefined, { miracles: 1 });
  assert.equal(heroHpAfter(fight, 100), 7, "the fourth blow is shrugged off; the fifth strike wins");
  assert.equal(miracles(fight), 1);
  assert.ok(!fight.strikes.some((s) => s.sparked), "Phoenix Spark is kept");
});

test("Battle Trance: the fatal blow shrugged off once, the hero invincible and its ATK multiplied", () => {
  const fight = bout(hero(), { ...brute, hp: 400 }, undefined, undefined, undefined, 0, undefined, { trance: { factor: 11 } });
  assert.ok(trancedIn(fight));
  assert.equal(heroHpAfter(fight, 100), 7, "no harm once it works");
  assert.equal(fight.strikes.filter((s) => s.by === "hero").length, 7, "4 strikes of 12, then 132s: 48 + 3 × 132 ≥ 400");
  // Miracle comes first.
  const both = bout(hero(), brute, undefined, undefined, undefined, 0, undefined, { miracles: 1, trance: { factor: 11 } });
  assert.deepEqual([miracles(both), trancedIn(both)], [1, false]);
});

test("Berserker counts the blows before DEF and adds 1% of them to ATK, up to its cap", () => {
  const fight = bout(hero({ defense: 10 }), { ...brute, hp: 36 }, undefined, undefined, undefined, 0, undefined, { tally: true });
  assert.equal(rawTaken(fight), 61, "blows of 30 and 31, DEF aside");
  assert.equal(berserkAttack(60_000, 12, 1), 12, "capped at 1x ATK");
  assert.equal(berserkAttack(500, 12, 1), 5);
  const g = inRun(["barbarian"], { barbarian: 60 });
  assert.equal(g.ward?.tally, true);
  assert.ok(g.ward?.trance, "Battle Trance ready");
  assert.deepEqual([tranceRecharge(0), tranceRecharge(1), tranceRecharge(10)], [undefined, 2000, 300]);
  // Funeral Pyre: 50x ATK a level on the cap for its turns after Angel Wings.
  const pyre = inRun(["barbarian"], { barbarian: firstLevelOf("mythic") + 1 });
  pyre.run.received = 1e9;
  assert.equal(pyre.berserkStatus!.cap, 10);
  pyre.run.pyre = 30;
  assert.equal(pyre.berserkStatus!.cap, 110);
});

test("PALADIN wards a run with its Miracle charges; Consecrate brings the next back 20 turns sooner", () => {
  const g = inRun(["paladin"], { paladin: 1 });
  assert.deepEqual(g.ward, { miracles: 1 });
  g.run.player.food = 1;
  assert.equal(g.tapClass(0), "unable", "every charge ready");
  assert.equal(refusalWords("paladin", "unable"), "Your Miracle charges are full.");
  g.run.miracle = { spent: 1, wait: 100 };
  assert.equal(g.ward, undefined);
  assert.equal(g.tapClass(0), "tapped");
  assert.deepEqual(g.run.miracle, { spent: 1, wait: 100 - CONSECRATE_TURNS });
  assert.deepEqual([smiteEvery(1), smiteEvery(10), smiteEvery(40)], [29, 20, 1]);
});

test("ROGUE's Quicksilver slows enemies by its percent; PALADIN's Holy Ground gives 1% Crit and 1% chance to pierce a level", () => {
  assert.equal(inRun(["rogue"], { rogue: 7 }).quicksilver, 7);
  assert.equal(inRun(["stairs"]).quicksilver, 0);
  const holy = powerBonus({ paladin: firstLevelOf("epic") + 2 });
  assert.deepEqual([holy.holyPierce, holy.critChance], [3, 3]);
});

test("in a trial, a Luck Potion first, then a Miracle, then Battle Trance once, each turn back the fatal turn", () => {
  const s = { player: { hp: 0 }, ward: { charges: 1, cooldown: 3, trance: { turns: 2, factor: 11 } }, stepHp: 40 } as unknown as TrialState;
  assert.ok(spared(s));
  assert.deepEqual([s.player.hp, s.miracle], [40, { spent: 1, wait: 3 }]);
  s.player.hp = 0;
  assert.ok(spared(s));
  assert.deepEqual([s.player.hp, s.trance, s.tranced], [40, { left: 2, factor: 11 }, true]);
  s.player.hp = 0;
  assert.equal(spared(s), false, "both spent");
  for (let i = 0; i < 3; i++) tickLuck(s);
  assert.deepEqual([s.trance, s.miracle], [undefined, undefined], "the trance over, the charge back");
});

test("Critical Gold pays only when the blow that fells the enemy is a critical hit", () => {
  const g = inRun(["rogue"], { rogue: 30 }), rat: Enemy = { name: "rat", hp: 1, attack: 0, defense: 0, tier: 0, strength: "normal" };
  const roll = RunPurse.prototype.critGold;
  RunPurse.prototype.critGold = () => 1;
  try {
    const paid = (killCrit: boolean) => {
      g.gains.length = 0;
      g.finds.kill(rat, { x: 3, y: 0 }, 1, false, 2, killCrit);
      return g.gains.some((gain) => gain.text.startsWith("Critical Gold"));
    };
    assert.equal(paid(false), false, "crits earlier in the fight, a plain last blow");
    assert.equal(paid(true), true);
  } finally {
    RunPurse.prototype.critGold = roll;
  }
});
