// A fight's openers on the first blow at each foe in the Proving Grounds, and
// what guards and regains the hero there (trial-guard.ts): Berserker, the
// shroud's one pool, the Aether Shield and its regrow, Regen and Shield Regen;
// the supplies (Traveler's elixir, Vanguard Banner, Bombs) and Chrono Strider's
// potion cut.
import { test } from "node:test";
import assert from "node:assert/strict";
import { arenaFloor, decodeTrial, startTrial, trialStep } from "../src/proving-grounds/trial.ts";
import { TrialSession } from "../src/proving-grounds/session.ts";
import { chargePowerStrike, type TrialMelee } from "../src/proving-grounds/trial-blow.ts";
import { hurt, tickGuard } from "../src/proving-grounds/trial-guard.ts";
import { drankPotion } from "../src/proving-grounds/trial-arcana.ts";
import { defaultArcanaRun } from "../src/arcana/arcana.ts";
import { effectiveBossDef } from "../src/proving-grounds/boss-variants.ts";
import type { TrialId } from "../src/proving-grounds/catalog.ts";
import type { Player } from "../src/entities.ts";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { random } from "../src/random.ts";

const hero = (over: Partial<Player> = {}): Player => ({ x: 0, y: 0, hp: 100_000, maxHp: 100_000, attack: 10, defense: 0, keys: { yellow: 0, blue: 0, red: 0 }, ...over });

function arena(trialId: TrialId, attack = 10) {
  const s = startTrial({ maxHp: 100_000, attack, defense: 0 }, "hybrid", [], 12, 1, trialId);
  for (let i = 0; i < 4; i++) trialStep(s, 0, 1);
  return s;
}
/** A Keymaster attempt with a tough mimic one tile above the hero. */
function mimicArena(melee: Omit<TrialMelee, "hero"> & { hero?: Partial<Player> } = {}) {
  const s = arena("keymaster");
  Object.assign(s.player, { x: s.elemental.x, y: s.elemental.y - 6 });
  const at = { x: s.player.x, y: s.player.y + 1 };
  assert.ok(arenaFloor(at.x, at.y));
  s.keymaster!.useKeys = false;
  s.keymaster!.mimics = [{ ...at, id: 1, hp: 1_000_000, maxHp: 1_000_000 }];
  s.melee = { ...melee, hero: hero(melee.hero) };
  const mimicHp = () => s.keymaster!.mimics.find((m) => m.id === 1)?.hp ?? 0;
  return { s, hit: () => { const was = mimicHp(); assert.ok(trialStep(s, 0, 1, "manual").changed); return was - mimicHp(); } };
}
/** A Magic Tower attempt beside the boss, ATK 1000; `hit` answers a round's blow and the boss's answer. */
function towerArena(melee: Omit<TrialMelee, "hero"> & { hero?: Partial<Player> } = {}) {
  const s = arena("magic-tower", 1000);
  Object.assign(s.player, { x: s.elemental.x, y: s.elemental.y - 1 });
  s.melee = { ...melee, hero: hero(melee.hero) };
  const hit = () => { assert.ok(trialStep(s, 0, 1, "manual").changed); const r = s.bossVariant!.lastRound!; return { dealt: r.heroDamage, taken: r.enemyDamage }; };
  return { s, hit, past: 1000 - effectiveBossDef(s) };
}

test("Takedown takes its share of the boss's full HP with the first blow only, and the attempt remembers the foes met", () => {
  const { s, hit, past } = towerArena({ hero: { takedown: { boss: 10 } } });
  assert.equal(hit().dealt, past + s.bossMaxHp / 10);
  assert.equal(hit().dealt, past);
  assert.deepEqual(s.met, ["boss"]);
  assert.deepEqual(decodeTrial(structuredClone(s))?.met, ["boss"]);
});

test("Tangle cuts the boss's blows from the first blow on", () => {
  const plain = towerArena();
  const tangled = towerArena({ hero: { tangle: { boss: 50 } } });
  const a = plain.hit().taken, b = tangled.hit().taken;
  assert.equal(b, Math.round(a / 2));
  assert.equal(tangled.s.tangled, 50);
  assert.equal(decodeTrial(structuredClone(tangled.s))?.tangled, 50);
});

test("Backstab makes the first blow at each foe a crit, even untrained", () => {
  const { hit, past } = towerArena({ backstab: 100 });
  assert.equal(hit().dealt, past * 2);
  assert.equal(hit().dealt, past);
});

test("an ATK shard may charge Power Strike: the next blow strikes with twice the ATK", () => {
  const { s, hit, past } = towerArena({ powerStrike: 100 });
  assert.equal(chargePowerStrike(s, 3, 3), true);
  assert.equal(decodeTrial(structuredClone(s))?.powerStrike, true);
  assert.equal(hit().dealt, past + 1000);
  assert.equal(s.powerStrike, undefined);
  assert.equal(hit().dealt, past);
});

test("Berserker raises the hero's blows by the damage struck at it this attempt", () => {
  const { s, hit } = mimicArena();
  s.guard = { rules: { regen: 0 }, berserk: 1 };
  hurt(s, 500);
  assert.equal(s.received, 500);
  assert.equal(hit(), 15);
});

test("the shroud is one pool for the attempt, worn down until spent, and the Aether Shield takes what it leaves, then regrows", () => {
  const s = startTrial({ maxHp: 1000, attack: 10, defense: 0, shroud: 30, shieldMax: 50 }, "manual", [], 12, 1, "light-elemental");
  assert.equal(s.shroud, 30);
  assert.equal(s.shield, 50);
  s.guard = { rules: { regen: 0 }, shieldMax: 50, regrow: 2 };
  hurt(s, 20);
  assert.deepEqual([s.shroud, s.shield, s.player.hp], [10, 50, 1000]);
  hurt(s, 70);
  assert.deepEqual([s.shroud, s.shield, s.player.hp], [0, 0, 990]);
  assert.deepEqual(s.shieldRegrow, { left: 2, of: 2 });
  const saved = decodeTrial(structuredClone(s))!;
  assert.deepEqual([saved.shroud, saved.shield, saved.shieldRegrow], [0, 0, { left: 2, of: 2 }]);
  tickGuard(s);
  assert.equal(s.shield, 0);
  tickGuard(s);
  assert.equal(s.shield, 50);
  hurt(s, 30);
  assert.deepEqual([s.shroud, s.shield, s.player.hp], [0, 20, 990], "the shroud stays spent");
});

test("Regen heals each turn up to max HP, and Shield Regen refills the shield as it heals", () => {
  const s = startTrial({ maxHp: 1000, attack: 10, defense: 0 }, "manual", [], 12, 1, "light-elemental");
  s.guard = { rules: { regen: 10, shieldRegen: 50 }, shieldMax: 50 };
  s.player.hp = 995;
  s.shield = 10;
  assert.ok(trialStep(s, 0, 1).changed);
  assert.deepEqual([s.player.hp, s.shield], [1000, 15]);
});

// --- Supplies, through the session ---

function session(provisions: Partial<Record<"heal" | "edge" | "guard" | "bomb", number>>) {
  const base = new Game(defaults(), random(5));
  base.newRun({ outside: true, seed: 12 });
  Object.assign(base.save.provisions, provisions);
  Object.assign(base.run.player, { attack: 100, hp: 1000, maxHp: 1000 });
  const state = startTrial(base.run.player, "manual", [], 12, 1, "light-elemental");
  base.save.provingGrounds = state;
  const s = new TrialSession(base, state);
  for (let i = 0; i < 4; i++) trialStep(state, 0, 1);
  assert.equal(state.room, "arena");
  return { state, session: s };
}

test("the Traveler's elixir fills HP in a trial, from the uses a run carries", () => {
  const { state, session: s } = session({ heal: 1 });
  state.player.hp = 400;
  assert.equal(s.useProvision("heal").result, "used");
  assert.equal(state.player.hp, 1000);
  assert.equal(state.elixirs, 1);
  state.player.hp = 400;
  assert.equal(s.useProvision("heal").result, "spent");
});

test("a Vanguard Banner raises ATK for its turns, then takes it back off", () => {
  const { state, session: s } = session({ edge: 1 });
  assert.equal(s.useProvision("edge").result, "used");
  const boost = state.boosts!.attack!;
  assert.ok(boost.amount > 0);
  assert.equal(state.player.attack, 100 + boost.amount);
  assert.deepEqual(decodeTrial(structuredClone(state))?.boosts, state.boosts);
  for (let i = 0; i < boost.turns; i++) trialStep(state, 0, 0);
  assert.equal(state.boosts, undefined);
  assert.equal(state.player.attack, 100);
  assert.equal(s.useProvision("edge").result, "spent");
});

test("a Bomb strikes the foe tapped with the hero's ATK, past its DEF, and takes a turn", () => {
  const { state, session: s } = session({ bomb: 1 });
  Object.assign(state.player, { x: state.elemental.x, y: state.elemental.y - 3 });
  assert.equal(s.bomb(state.player.x, state.player.y), undefined, "no foe there");
  const hp = state.bossHp, steps = state.steps;
  const thrown = s.bomb(state.elemental.x, state.elemental.y);
  assert.ok(thrown?.changed);
  assert.equal(hp - state.bossHp, 100);
  assert.equal(state.bombed?.damage, 100);
  assert.equal(state.steps, steps + 1);
  assert.deepEqual(state.supplies, { bomb: 1 });
  assert.equal(s.bomb(state.elemental.x, state.elemental.y), undefined, "none left");
});

test("Chrono Strider: a potion takes its turns off the arcana's cooldowns", () => {
  const s = startTrial({ maxHp: 1000, attack: 10, defense: 0 }, "manual", [], 12, 1, "light-elemental");
  s.uniques = { potionCut: 10 };
  s.arcana = { run: { ...defaultArcanaRun(), timers: { thunderbolt: 15 } }, beamTurns: 0, spells: { overseer: false, thunderbolt: { boost: 1, bolts: 1, turns: 20 } } };
  drankPotion(s);
  assert.equal(s.arcana.run.timers.thunderbolt, 5);
  drankPotion(s);
  assert.equal(s.arcana.run.timers.thunderbolt, 1);
});

// --- Overheal and the shroud's bonuses ---

test("Regen heals into Overheal as far as Zenith Guard's share of its ceiling", () => {
  const s = startTrial({ maxHp: 1000, attack: 10, defense: 0 }, "manual", [], 12, 1, "light-elemental");
  s.guard = { rules: { regen: 10 } };
  tickGuard(s);
  assert.equal(s.player.hp, 1000, "no Overheal share: max HP");
  s.guard = { rules: { regen: 10, overheal: 1500, regenOverheal: 100 } };
  tickGuard(s);
  assert.equal(s.player.hp, 1010);
  const saved = decodeTrial(structuredClone(s));
  assert.equal(saved?.player.hp, 1010, "the attempt keeps HP above max");
});

test("Lifesteal heals a blow into its Overheal", () => {
  const plain = mimicArena({ hero: { lifesteal: 50 } });
  plain.hit();
  const bite = 100_000 - plain.s.player.hp;
  const { s, hit } = mimicArena({ hero: { lifesteal: 50, stealOverheal: 50 } });
  hit();
  assert.equal(s.player.hp, 100_000 + 5 - bite);
});

test("the shroud's card bonus by foe makes the one pool worth more against the foes it covers", () => {
  const s = startTrial({ maxHp: 1000, attack: 10, defense: 0, shroud: 30 }, "manual", [], 12, 1, "light-elemental");
  s.guard = { rules: { regen: 0 }, foeShroud: { monster: 100 } };
  hurt(s, 40);
  assert.deepEqual([s.shroud, s.player.hp], [10, 1000]);
  hurt(s, 40);
  assert.deepEqual([s.shroud, s.player.hp], [0, 980]);
});

test("Stoneskin's shroud grows the pool's worth with each foe the hero defeats", () => {
  const { s, hit } = mimicArena({ hero: { attack: 10 } });
  s.shroud = 10;
  s.guard = { rules: { regen: 0 }, stoneskin: 100 };
  s.keymaster!.mimics[0]!.hp = 5;
  hit();
  assert.equal(s.kills, 1);
  assert.equal(decodeTrial(structuredClone(s))?.kills, 1);
  hurt(s, 20, "boss");
  assert.deepEqual([s.shroud, s.player.hp], [0, 100_000]);
});
