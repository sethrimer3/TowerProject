// The Archer's arrows in the Proving Grounds, as in a run: once a turn is
// taken, a hero holding ARCHER shoots the closest foe in range on its own
// clock, and each arrow that lands is the hero's strike there, answered as
// the encounter answers one (teleports, keys, coins, Ember), with no answer
// back at the arrow.
import { test } from "node:test";
import assert from "node:assert/strict";
import { arenaFloor, decodeTrial, startTrial, trialStep, type Spot, type TrialState } from "../src/proving-grounds/trial.ts";
import { TrialSession } from "../src/proving-grounds/session.ts";
import type { TrialId } from "../src/proving-grounds/catalog.ts";
import type { CardId } from "../src/cards/cards.ts";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { random } from "../src/random.ts";

/** An attempt at `trialId` in its arena with both controls, holding `hand`. */
function arena(trialId: TrialId = "light-elemental", hand: CardId[] = ["archer"], attack = 10) {
  const s = startTrial({ maxHp: 100_000, attack, defense: 0 }, "hybrid", hand, 12, 1, trialId);
  for (let i = 0; i < 4; i++) trialStep(s, 0, 1);
  return { s, session: new TrialSession(new Game(defaults(), random(5)), s) };
}
/** Stands the hero on an open floor tile `d` tiles straight below `p`. */
function below(s: TrialState, p: Spot, d: number) {
  const at = { x: p.x, y: p.y - d };
  assert.ok(arenaFloor(at.x, at.y), `${at.x},${at.y} is floor`);
  Object.assign(s.player, at);
}
/** The hero waits a turn, then its arrows fly. */
function waitTurn(s: TrialState, session: TrialSession) {
  assert.ok(trialStep(s, 0, 0).changed);
  return session.volley();
}

test("an Archer's arrow strikes the Light Elemental in range, and it scatters into light as from a strike", () => {
  const { s, session } = arena();
  below(s, s.elemental, 2);
  const hp = s.bossHp;
  const message = waitTurn(s, session);
  assert.equal(s.arrows?.length, 1);
  const [arrow] = s.arrows!;
  assert.deepEqual(arrow!.to, { x: 12, y: 12 });
  assert.ok(arrow!.damage >= 10, "at least ATK less no DEF");
  assert.equal(hp - s.bossHp, Math.round(arrow!.damage));
  assert.equal(s.elemental.incorporeal, true);
  assert.match(message, /scatters into light/);
  assert.equal(s.volleys?.turn, 1);
  // Its clock keeps the next arrow a few turns off.
  for (let i = 0; i < 3; i++) waitTurn(s, session);
  assert.equal(s.arrows, undefined);
});

test("a hero without ARCHER shoots no arrows, and none fly out of range", () => {
  const plain = arena("light-elemental", []);
  below(plain.s, plain.s.elemental, 2);
  waitTurn(plain.s, plain.session);
  assert.equal(plain.s.arrows, undefined);
  assert.equal(plain.s.volleys, undefined);
  const far = arena();
  below(far.s, far.s.elemental, 6);
  waitTurn(far.s, far.session);
  assert.equal(far.s.arrows, undefined);
});

test("an arrow disperses a light slime in range", () => {
  const { s, session } = arena();
  below(s, s.elemental, 8);
  s.slimes.push({ id: 1, x: s.player.x, y: s.player.y + 2, from: { x: s.player.x, y: s.player.y + 2 }, jumped: 3 });
  waitTurn(s, session);
  assert.equal(s.arrows?.[0]?.fell, true);
  assert.equal(s.slimes.some((p) => p.id === 1), false);
});

test("an arrow on the Keymaster scatters his keys and he teleports", () => {
  const { s, session } = arena("keymaster");
  below(s, s.elemental, 2);
  const drops = s.keymaster!.drops.length, hp = s.bossHp;
  waitTurn(s, session);
  assert.equal(s.arrows?.length, 1);
  assert.ok(s.bossHp < hp);
  assert.ok(s.keymaster!.drops.length > drops, "keys scatter");
  assert.equal(s.elemental.incorporeal, true);
});

test("an arrow on the Magic Tower counts toward the damage this run and pops coins", () => {
  const { s, session } = arena("magic-tower", ["archer"], 1000);
  below(s, s.elemental, 2);
  const v = s.bossVariant!, pickups = v.pickups.length;
  waitTurn(s, session);
  assert.equal(s.arrows?.length, 1);
  assert.equal(v.damageThisRun, Math.round(s.arrows![0]!.damage));
  assert.ok(v.pickups.length > pickups, "coins pop out");
});

test("the Umbral Warden's DEF stops plain arrows; Ember lets one through, which spends it", () => {
  const { s, session } = arena("umbral-warden");
  below(s, s.elemental, 2);
  waitTurn(s, session);
  assert.equal(s.arrows, undefined, "no arrow is wasted on what it can't hurt");
  const u = s.umbral!;
  u.ember = 1e9;
  below(s, s.elemental, 2);
  const hp = s.bossHp;
  waitTurn(s, session);
  assert.equal(s.arrows?.length, 1);
  assert.ok(s.bossHp < hp);
  assert.equal(u.ember, 0);
});

test("Charged Quiver's arrow flies fully charged, then the quiver is empty", () => {
  const plain = arena();
  below(plain.s, plain.s.elemental, 2);
  waitTurn(plain.s, plain.session);
  const { s, session } = arena();
  s.food = 1;
  assert.equal(session.tap(0), "lasting");
  below(s, s.elemental, 2);
  waitTurn(s, session);
  const [arrow] = s.arrows!;
  assert.equal(arrow!.charge, 200, "the cap's ×3");
  assert.ok(arrow!.damage > 2.5 * plain.s.arrows![0]!.damage);
  assert.equal(s.quiver, undefined);
});

test("decoding keeps the Archer's clock and a loaded quiver, drops the last turn's arrows, and refuses a bad clock", () => {
  const { s, session } = arena();
  below(s, s.elemental, 2);
  waitTurn(s, session);
  s.quiver = true;
  const decoded = decodeTrial(structuredClone(s))!;
  assert.deepEqual(decoded.volleys, s.volleys);
  assert.equal(decoded.quiver, true);
  assert.equal(decoded.arrows, undefined);
  for (const volleys of [{ turn: -1 }, { turn: 1, foes: {} }, { turn: 1, hero: 0.5 }, "x"])
    assert.equal(decodeTrial({ ...structuredClone(s), volleys }), undefined, JSON.stringify(volleys));
  assert.equal(decodeTrial({ ...structuredClone(s), quiver: 1 }), undefined);
});
