// The Manual hand and class cards' Taps in the Proving Grounds, as in a run:
// the attempt carries the Manual hand, a pressed Manual card leads the hero
// to its target once, and a class card's Tap pays from the attempt's Food or
// Elixirs, HEALER's Luck Potion leaving fatal hits at 1 HP and ARCHER's
// Charged Quiver loading the next arrow.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ARENA_CRATES, arenaFloor, decodeTrial, key, startTrial, trialHeld, trialStep, type Spot, type TrialMode, type TrialState } from "../src/proving-grounds/trial.ts";
import { autoplayTrial, pressTrialCard, trialPlan } from "../src/proving-grounds/autoplay.ts";
import { TrialSession } from "../src/proving-grounds/session.ts";
import type { CardId } from "../src/cards/cards.ts";
import { luckTurns, CLASS_TAPS } from "../src/cards/class-taps.ts";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { random } from "../src/random.ts";

/** An attempt at the Light Elemental in its arena, holding `hand` and Manual hand `manual`. */
function arena(mode: TrialMode, hand: CardId[], manual: CardId[], base = new Game(defaults(), random(5))) {
  const s = startTrial({ maxHp: 1000, attack: 10, defense: 0 }, mode, hand, 12, 1, "light-elemental", { manual });
  for (let i = 0; i < 4; i++) trialStep(s, 0, 1, mode === "cards" ? "cards" : "manual");
  return { s, base, session: new TrialSession(base, s) };
}
/** A floor tile beside `p`. */
const beside = (p: Spot) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: p.x + dx!, y: p.y + dy! })).find((q) => arenaFloor(q.x, q.y))!;

test("an attempt with cards carries the Manual hand after the hand's slots; one without cards holds none", () => {
  const { s, session } = arena("hybrid", ["crate"], ["healer", "key"]);
  assert.deepEqual(s.manual, ["healer", "key"]);
  assert.deepEqual(trialHeld(s), ["crate", "healer", "key"]);
  assert.deepEqual(session.game.manualHand, ["healer", "key"]);
  assert.deepEqual(session.game.held, ["crate", "healer", "key"]);
  assert.equal(startTrial({ maxHp: 10, attack: 1, defense: 0 }, "manual", [], 1, 1, "light-elemental", { manual: ["healer"] }).manual, undefined);
});

test("a Manual card never plays by itself; pressed, it leads the hero to its target once", () => {
  const { s } = arena("cards", [], ["crate"]);
  assert.equal(trialPlan(s), null, "the Manual hand waits for a press");
  assert.equal(pressTrialCard(s, 1), false, "no such slot");
  assert.equal(pressTrialCard(s, 0), true);
  assert.equal(s.pressed, 0);
  for (let i = 0; i < 40 && s.pressed !== undefined; i++) autoplayTrial(s);
  assert.equal(s.pressed, undefined, "the press ends on arrival");
  assert.deepEqual(s.opened, [key(s.player)], "it opened the closest crate");
  assert.ok(ARENA_CRATES.some((p) => key(p) === key(s.player)));
  assert.equal(trialPlan(s), null, "and the Manual card waits again");
});

test("only a Manual card's slot is pressed this way, and only in a trial with cards", () => {
  const { s } = arena("hybrid", ["crate"], ["key"]);
  assert.equal(pressTrialCard(s, 0), false, "a hand card switches target instead");
  const manual = startTrial({ maxHp: 10, attack: 1, defense: 0 }, "manual", [], 1);
  assert.equal(pressTrialCard(manual, 0), false);
});

test("HEALER's Luck Potion in a trial costs one of the run's Elixirs, works for its turns, and gives its XP", () => {
  const base = new Game(defaults(), random(5));
  base.save.provisions.heal = 1;
  const { s, session } = arena("hybrid", [], ["healer"], base);
  const xp = base.save.cardXp.healer ?? 0;
  assert.equal(session.tap(0), "lasting");
  assert.deepEqual(s.luck, { left: luckTurns(0), of: luckTurns(0) });
  assert.equal(s.elixirs, 1);
  assert.equal(base.save.cardXp.healer, xp + CLASS_TAPS.healer.xp);
  assert.equal(session.game.tapActive("healer"), true, "its card outlines while it works");
  assert.equal(session.tap(0), "unable", "one already working");
  // Each turn counts it down; after its last it is gone, and no Elixir is left for another.
  for (let i = 0; i < luckTurns(0); i++) trialStep(s, 0, 0);
  assert.equal(s.luck, undefined);
  assert.equal(session.tap(0), "cantPay");
  assert.deepEqual(decodeTrial(structuredClone(s)), s);
});

test("a Luck Potion working leaves a fatal hit at 1 HP; without one the attempt is lost", () => {
  for (const lucky of [true, false]) {
    const { s } = arena("manual", [], []);
    Object.assign(s.player, beside(s.elemental), { hp: 1 });
    if (lucky) s.luck = { left: 3, of: 3 };
    const outcome = trialStep(s, s.elemental.x - s.player.x, s.elemental.y - s.player.y);
    assert.ok(outcome.changed);
    if (lucky) {
      assert.equal(s.status, "active");
      assert.equal(s.player.hp, 1);
      assert.deepEqual(s.luck, { left: 2, of: 3 });
    } else assert.equal(s.status, "lost");
  }
});

test("RANGER's Recover finds no debuffs in a trial and keeps the Food; ARCHER's Charged Quiver spends one to load", () => {
  const { s, session } = arena("hybrid", [], ["ranger", "archer"]);
  s.food = 3;
  assert.equal(session.tap(0), "unable");
  assert.equal(s.food, 3);
  assert.equal(session.tap(1), "lasting");
  assert.equal(s.food, 2);
  assert.equal(s.quiver, true);
  assert.equal(session.tap(1), "unable", "already loaded");
});

test("decoding keeps the Manual hand, a press, a Luck Potion and the Elixirs spent, and refuses them out of bounds", () => {
  const { s } = arena("hybrid", ["crate"], ["key"]);
  Object.assign(s, { pressed: 1, luck: { left: 2, of: 5 }, elixirs: 1 });
  assert.deepEqual(decodeTrial(structuredClone(s)), s);
  const bad: Partial<TrialState>[] = [{ pressed: 0 }, { pressed: 2 }, { luck: { left: 6, of: 5 } }, { elixirs: -1 }, { manual: ["nope" as CardId] }];
  for (const wrong of bad) assert.equal(decodeTrial({ ...structuredClone(s), ...wrong }), undefined, JSON.stringify(wrong));
  const manual = startTrial({ maxHp: 10, attack: 1, defense: 0 }, "manual", [], 1);
  assert.equal(decodeTrial({ ...structuredClone(manual), manual: ["key"] }), undefined, "no Manual hand without cards");
});

/** The session's in-place hooks, as the trial dialog gives them. */
const inPlaceOf = (session: TrialSession) => ({ canAct: (card: CardId) => session.game.handRules.canAct(card), act: (slot: number) => session.actInPlace(slot) });

test("a trial's smelt acts as a run's: Smelt GK takes a Keymaster's Gold Key and heals, taking the turn", () => {
  const s = startTrial({ maxHp: 1000, attack: 10, defense: 0 }, "cards", ["keyToHp"], 12, 1, "keymaster");
  for (let i = 0; i < 4; i++) trialStep(s, 0, 1, "cards");
  assert.equal(s.room, "arena");
  const session = new TrialSession(new Game(defaults(), random(5)), s), inPlace = inPlaceOf(session);
  s.keymaster!.keys = 3;
  s.player.hp = 100;
  session.sync();
  const plan = trialPlan(s, inPlace);
  assert.deepEqual(plan && { card: plan.card, path: plan.path }, { card: 0, path: [] });
  assert.equal(trialPlan(s), null, "without the hooks the trial leaves it out");
  const steps = s.steps;
  autoplayTrial(s, plan, inPlace);
  assert.equal(s.keymaster!.keys, 2);
  assert.ok(s.player.hp > 100, "it healed");
  assert.ok(s.steps > steps, "it took the turn");
});

test("a press on a trial's trade or smelt that can't act says why, in a run's words", () => {
  const s = startTrial({ maxHp: 1000, attack: 10, defense: 0 }, "cards", [], 12, 1, "keymaster", { manual: ["blueTrader", "keyToHp"] });
  const session = new TrialSession(new Game(defaults(), random(5)), s), inPlace = inPlaceOf(session);
  s.keymaster!.keys = 5;
  session.sync();
  assert.equal(pressTrialCard(s, 0, inPlace), false);
  assert.equal(session.game.pressRefusal("blueTrader"), "No lock here takes a blue key.");
  assert.equal(session.game.pressRefusal("keyToHp"), "HP is too high to smelt.");
  s.player.hp = 100;
  session.sync();
  assert.equal(pressTrialCard(s, 1, inPlace), true, "a smelt that can act is pressed");
  assert.equal(s.pressed, 1);
});
