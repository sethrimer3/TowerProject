// The hero's melee blows in the Proving Grounds, struck as a run's fight strikes
// (trial-blow.ts): crits, Super Crits and Raptor Blade's chain, the boss ATK
// percent, Piercing, Armor Break, Lifesteal, and Parry and Thorns on the blows
// struck back; and the session reading them, with Lich King's Crown and Chrono
// Strider, from the player's own save.
import { test } from "node:test";
import assert from "node:assert/strict";
import { arenaFloor, decodeTrial, startTrial, trialStep } from "../src/proving-grounds/trial.ts";
import { TrialSession } from "../src/proving-grounds/session.ts";
import type { TrialMelee } from "../src/proving-grounds/trial-blow.ts";
import { effectiveBossDef } from "../src/proving-grounds/boss-variants.ts";
import { mimicDamage } from "../src/proving-grounds/keymaster.ts";
import type { TrialId } from "../src/proving-grounds/catalog.ts";
import type { Player } from "../src/entities.ts";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { random } from "../src/random.ts";
import { addItem, equip } from "../src/equipment/inventory.ts";
import { POWERS } from "../src/equipment/powers.ts";

const hero = (over: Partial<Player> = {}): Player => ({ x: 0, y: 0, hp: 100_000, maxHp: 100_000, attack: 10, defense: 0, keys: { yellow: 0, blue: 0, red: 0 }, ...over });

/** An attempt at `trialId` in its arena with both controls and an empty hand. */
function arena(trialId: TrialId, attack = 10) {
  const s = startTrial({ maxHp: 100_000, attack, defense: 0 }, "hybrid", [], 12, 1, trialId);
  for (let i = 0; i < 4; i++) trialStep(s, 0, 1);
  return s;
}
/** A Keymaster attempt with a tough mimic one tile above the hero, the boss far off. */
function mimicArena(melee?: Omit<TrialMelee, "hero"> & { hero?: Partial<Player> }) {
  const s = arena("keymaster");
  Object.assign(s.player, { x: s.elemental.x, y: s.elemental.y - 6 });
  const at = { x: s.player.x, y: s.player.y + 1 };
  assert.ok(arenaFloor(at.x, at.y));
  s.keymaster!.useKeys = false;
  s.keymaster!.mimics = [{ ...at, id: 1, hp: 1_000_000, maxHp: 1_000_000 }];
  if (melee) s.melee = { ...melee, hero: hero(melee.hero) };
  const mimicHp = () => s.keymaster!.mimics.find((m) => m.id === 1)?.hp ?? 0;
  return { s, hit: () => { const was = mimicHp(); assert.ok(trialStep(s, 0, 1, "manual").changed); return was - mimicHp(); } };
}
/** A Magic Tower attempt, the hero beside the boss, ATK 1000; `hit` strikes
 * it a round and answers the blow's damage (the boss heals as its turn ends). */
function towerArena(melee: Omit<TrialMelee, "hero"> & { hero?: Partial<Player> }) {
  const s = arena("magic-tower", 1000);
  Object.assign(s.player, { x: s.elemental.x, y: s.elemental.y - 1 });
  s.melee = { ...melee, hero: hero(melee.hero) };
  const def = effectiveBossDef(s);
  const hit = () => { assert.ok(trialStep(s, 0, 1, "manual").changed); return s.bossVariant!.lastRound!.heroDamage; };
  return { s, hit, def, dealt: hit() };
}

test("a plain hero's blow is still ATK less DEF", () => {
  assert.equal(mimicArena().hit(), 10);
  assert.equal(mimicArena({}).hit(), 10);
});

test("a blow crits as a run's strike: each application adds Crit x less 1, past DEF", () => {
  const one = mimicArena({ crit: { chance: 100, factor: 3 } });
  assert.equal(one.hit(), 30);
  assert.deepEqual(one.s.blow, { to: { x: one.s.player.x, y: one.s.player.y + 1 }, crit: 1 });
  assert.equal(mimicArena({ crit: { chance: 200, factor: 3 } }).hit(), 50);
  assert.equal(mimicArena({ crit: { chance: 0.001, factor: 3 } }).hit(), 10);
});

test("a Super Crit multiplies a critical blow again, and Raptor Blade makes the blows after it Super Crits", () => {
  const { s, hit, def, dealt } = towerArena({ crit: { chance: 100, factor: 2, superCrit: { chance: 100, factor: 3 } }, chain: 2 });
  const past = 1000 - def;
  assert.equal(dealt, past * 6);
  assert.equal(s.blow?.superCrit, true);
  assert.equal(s.chain, 2);
  // No crit of its own now: the owed Super Crits still land, critical once, and start no chain.
  s.melee!.crit = { chance: 0, factor: 2, superCrit: { chance: 100, factor: 3 } };
  assert.equal(hit(), past * 6);
  assert.equal(s.chain, 1);
  assert.equal(hit(), past * 6);
  assert.equal(s.chain, undefined);
  assert.equal(hit(), past);
  assert.equal(s.blow, undefined);
  // The chain still owed is saved with the attempt.
  s.chain = 3;
  assert.equal(decodeTrial(structuredClone(s))?.chain, 3);
  assert.equal(decodeTrial({ ...structuredClone(s), chain: 0.5 }), undefined);
});

test("the boss ATK percent raises a blow on the boss, and Piercing takes its share of DEF off", () => {
  const plain = towerArena({});
  assert.ok(plain.def > 0);
  assert.equal(plain.dealt, 1000 - plain.def);
  assert.equal(towerArena({ hero: { bossAttack: 50 } }).dealt, 1500 - plain.def);
  assert.equal(towerArena({ hero: { pierce: 100 } }).dealt, 1000);
});

test("Armor Break takes its share of the foe's DEF off before each blow, and the attempt keeps it", () => {
  const { s, dealt, def } = towerArena({ hero: { armorBreak: 50 } });
  assert.equal(dealt, Math.round(1000 - def / 2));
  assert.deepEqual(s.broken, { boss: 50 });
  assert.deepEqual(decodeTrial(structuredClone(s))?.broken, { boss: 50 });
  assert.equal(decodeTrial({ ...structuredClone(s), broken: { boss: -1 } }), undefined);
});

test("Lifesteal heals the hero by its share of what the blow deals", () => {
  const { s, hit } = mimicArena({ hero: { lifesteal: 50 } });
  s.player.hp = 50_000;
  const bite = mimicDamage(s);
  hit();
  assert.equal(s.player.hp, 50_000 + 5 - bite);
});

test("Parry cuts what a foe strikes back with, and each blow back costs it Thorns", () => {
  const plain = mimicArena({});
  plain.hit();
  const bite = 100_000 - plain.s.player.hp;
  assert.ok(bite > 1);
  const parried = mimicArena({ hero: { parry: 50 } });
  parried.hit();
  assert.equal(100_000 - parried.s.player.hp, Math.max(1, Math.round(bite / 2)));
  const thorned = mimicArena({ hero: { thorns: 10 } });
  assert.equal(thorned.hit(), 10 + 100_000);
  assert.equal(thorned.s.thornHits?.[0]?.damage, 100_000);
});

test("Thorns on the boss take half their share, and fell it as the arcana do", () => {
  const { s } = towerArena({ hero: { thorns: 10 } });
  assert.deepEqual(s.thornHits?.map((k) => k.damage), [Math.round(s.bossMaxHp / 20)]);
  const fell = arena("magic-tower", 1000);
  Object.assign(fell.player, { x: fell.elemental.x, y: fell.elemental.y - 1 });
  fell.melee = { hero: hero({ thorns: 200 }) };
  fell.bossHp = 1000;
  const out = trialStep(fell, 0, 1, "manual");
  assert.equal(fell.status, "won");
  assert.match(out.message, /Thorns/);
});

// --- The session ---

function session(wear: string[] = [], owned: Record<string, [number, number, number]> = {}) {
  const base = new Game(defaults(), random(5));
  base.newRun({ outside: true, seed: 12 });
  base.save.equipment.unlocked = true;
  for (const id of wear) equip(base.save.equipment, "tower", addItem(base.save.equipment, id, "epic")!.id);
  Object.assign(base.save.arcana.owned, owned);
  Object.assign(base.run.player, { attack: 100, hp: 1000, maxHp: 1000 });
  const state = startTrial(base.run.player, "manual", [], 12, 1, "light-elemental");
  base.save.provingGrounds = state;
  return { state, session: new TrialSession(base, state) };
}

test("the session strikes with the hero's crits, Raptor Blade's chain and fight stats", () => {
  assert.equal(session().state.melee, undefined, "nothing to change a blow");
  const raptor = session(["raptorBlade"]);
  assert.equal(raptor.state.melee?.chain, POWERS.raptorBlade.chain[0]);
  assert.deepEqual(raptor.state.melee?.crit, raptor.session.game.crit);
});

test("Lich King's Crown's ghosts rush the boss once, as it first comes in shot range", () => {
  const { state, session: s } = session(["lichKingsCrown"]);
  assert.equal(state.uniques?.crown?.ghosts, POWERS.lichKingsCrown.ghosts[0]);
  for (let i = 0; i < 4; i++) trialStep(state, 0, 1, "manual");
  s.volley();
  assert.equal(state.room, "arena");
  // Far off: no rush.
  Object.assign(state.player, { x: state.elemental.x, y: state.elemental.y - 8 });
  trialStep(state, 0, 0, "manual");
  assert.equal(s.volley(), "");
  assert.equal(state.crowned, undefined);
  Object.assign(state.player, { x: state.elemental.x, y: state.elemental.y - 2 });
  const hp = state.bossHp;
  assert.ok(trialStep(state, 0, 0, "manual").changed);
  assert.match(s.volley(), /Lich King's Crown/);
  assert.equal(state.crowned, true);
  const ghosts = state.arcana!.strikes!.filter((k) => k.kind === "phantasm");
  assert.equal(ghosts.length, POWERS.lichKingsCrown.ghosts[0]);
  assert.equal(hp - state.bossHp, ghosts.reduce((sum, k) => sum + k.damage, 0));
  assert.equal(decodeTrial(structuredClone(state))?.crowned, true);
  // Once an attempt.
  trialStep(state, 0, 0, "manual");
  assert.doesNotMatch(s.volley(), /Lich King's Crown/);
});

test("Chrono Strider's Haste cuts the arcana's cooldowns in a trial", () => {
  const plain = session([], { thunderbolt: [0, 0, 0] }).state.arcana!.spells!.thunderbolt!.turns;
  const hasted = session(["chronoStrider"], { thunderbolt: [0, 0, 0] }).state.arcana!.spells!.thunderbolt!.turns;
  assert.ok(hasted < plain, `${hasted} < ${plain}`);
});
