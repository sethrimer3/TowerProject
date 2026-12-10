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

// Ricochet Shot, Shock and the worn Uniques' arrow powers. The spells are set
// by hand (the session would rebuild them from the save), and the volley is
// played directly with the session hero's arrow rules.
import { trialVolley, decodeArrowMarks, reaperMarked, type TrialUniques } from "../src/proving-grounds/trial-arrows.ts";
import { amberCut, bankRetribution } from "../src/proving-grounds/trial-spells.ts";
import { defaultArcanaRun } from "../src/arcana/arcana.ts";
import { hoardFactor } from "../src/equipment/powers.ts";

/** The turn's arrows under the session hero's rules and `uniques`, the hero having lost `taken` HP. */
function fly(s: TrialState, session: TrialSession, uniques: TrialUniques = {}, taken = 0) {
  s.uniques = uniques;
  bankRetribution(s, taken);
  return trialVolley(s, session.game.archerTurn);
}
/** Arcana held by hand: only `spells`, nothing on a cooldown. */
function spells(s: TrialState, rule: NonNullable<NonNullable<TrialState["arcana"]>["spells"]>, shocked?: string[]) {
  s.arcana = { run: defaultArcanaRun(), beamTurns: 0, spells: rule, ...(shocked ? { shocked } : {}) };
}
/** A Keymaster attempt with the boss out of range and a tough mimic one tile above the hero. */
function mimicArena() {
  const a = arena("keymaster");
  below(a.s, a.s.elemental, 6);
  const at = { x: a.s.player.x, y: a.s.player.y + 1 };
  assert.ok(arenaFloor(at.x, at.y));
  a.s.keymaster!.mimics = [{ ...at, id: 1, hp: 1_000_000, maxHp: 1_000_000 }];
  return { ...a, mimic: () => a.s.keymaster!.mimics.find((m) => m.id === 1) };
}

test("a shocked foe takes an arrow times Shock Multiplier", () => {
  const plain = arena();
  below(plain.s, plain.s.elemental, 2);
  fly(plain.s, plain.session);
  const { s, session } = arena();
  below(s, s.elemental, 2);
  spells(s, { shock: 2 }, ["boss"]);
  fly(s, session);
  assert.equal(s.arrows![0]!.damage, 2 * plain.s.arrows![0]!.damage);
});

test("Ricochet Shot springs off an arrow: Psionic Tempest strikes the foe hit, the rebound the next, and each may shock", () => {
  const { s, session } = arena("magic-tower", ["archer"], 1000);
  below(s, s.elemental, 2);
  spells(s, { ricochet: { boost: 1, rebounds: 1, chance: 100, self: 100, shock: 10_000 } });
  fly(s, session);
  const arrow = s.arrows![0]!, strikes = s.arcana!.strikes ?? [];
  assert.equal(strikes.length, 2);
  assert.ok(strikes.every((k) => k.kind === "ricochet" && k.arrow && k.tick === arrow.tick), "they land with their arrow");
  assert.deepEqual(strikes[0]!.to, { x: s.elemental.x, y: s.elemental.y }, "Tempest on the boss the arrow hit");
  assert.ok(s.arcana!.shocked!.includes("boss"));
  assert.ok(s.bossVariant!.damageThisRun > Math.round(arrow.damage), "the ricochet's damage counts too");
});

test("Soul Reaper's mark makes an arrow destroy its foe, never the boss", () => {
  const { s, session, mimic } = mimicArena();
  assert.equal(reaperMarked(s, "boss", 100), false);
  assert.equal(reaperMarked(s, "mimic:1", 100), true);
  fly(s, session, { reaper: 100 });
  assert.equal(s.arrows?.[0]?.fell, true);
  assert.equal(mimic(), undefined);
});

test("Hoarder Greaves raises an arrow by the Gold Keys held, and Challenger's Defiance on all but the boss", () => {
  const plain = mimicArena();
  fly(plain.s, plain.session);
  const base = plain.s.arrows![0]!.damage;
  const hoard = mimicArena();
  hoard.s.keymaster!.keys = 10;
  fly(hoard.s, hoard.session, { hoard: 1.25 });
  assert.equal(hoard.s.arrows![0]!.damage, base * hoardFactor(1.25, 10));
  const defied = mimicArena();
  fly(defied.s, defied.session, { defiance: 4 });
  assert.equal(defied.s.arrows![0]!.damage, base * 4);
  const boss = arena("keymaster"), defiedBoss = arena("keymaster");
  below(boss.s, boss.s.elemental, 2);
  below(defiedBoss.s, defiedBoss.s.elemental, 2);
  fly(boss.s, boss.session);
  fly(defiedBoss.s, defiedBoss.session, { defiance: 4 });
  assert.equal(defiedBoss.s.arrows![0]!.damage, boss.s.arrows![0]!.damage, "not on the boss");
});

test("Amber Prison: an arrow that leaves its foe standing cuts its damage and speed, and the cut is saved", () => {
  const { s, session } = mimicArena();
  fly(s, session, { amber: 2 });
  assert.deepEqual(s.amber, { "mimic:1": 2 });
  assert.equal(amberCut(s, "mimic:1", 100), 98);
  assert.equal(amberCut(s, "boss", 100), 100);
  assert.deepEqual(decodeTrial(structuredClone(s))!.amber, { "mimic:1": 2 });
  const elemental = arena();
  below(elemental.s, elemental.s.elemental, 2);
  fly(elemental.s, elemental.session, { amber: 50 });
  assert.equal(elemental.s.amber?.boss, 50, "the boss stands after it teleports");
  assert.equal(amberCut(elemental.s, "boss", 41), 21);
});

test("Mirror Vault banks the turn's damage taken as Retribution, which the next arrow to leave its foe standing spends", () => {
  const plain = mimicArena();
  fly(plain.s, plain.session);
  const { s, session, mimic } = mimicArena();
  fly(s, session, { mirror: 2 }, 100);
  assert.equal(s.retribution, undefined, "all 200 spent");
  assert.equal(plain.mimic()!.hp - mimic()!.hp, 200);
  const unspent = mimicArena();
  below(unspent.s, unspent.s.elemental, 7);
  unspent.s.keymaster!.mimics = [];
  fly(unspent.s, unspent.session, { mirror: 2 }, 50);
  assert.equal(unspent.s.retribution, 100, "kept for the next arrow");
  assert.equal(decodeTrial(structuredClone(unspent.s))!.retribution, 100);
});

test("decoding refuses a bad Amber Prison cut or Retribution", () => {
  assert.deepEqual(decodeArrowMarks({}), {});
  for (const bad of [{ amber: { boss: 51 } }, { amber: { boss: 0 } }, { amber: [] }, { retribution: -1 }, { retribution: "x" }])
    assert.equal(decodeArrowMarks(bad), undefined, JSON.stringify(bad));
});
