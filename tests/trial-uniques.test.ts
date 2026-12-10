// The worn Uniques' powers on the hero's melee hits in the Proving Grounds, as
// in a run: Soul Reaper, Hoarder Greaves, Challenger's Defiance, Amber Prison
// and Mirror Vault. The session reads them from the worn equipment at `sync`
// (`TrialState.uniques`) and banks Retribution from each turn's HP lost.
import { test } from "node:test";
import assert from "node:assert/strict";
import { arenaFloor, startTrial, trialStep, type TrialState } from "../src/proving-grounds/trial.ts";
import { TrialSession } from "../src/proving-grounds/session.ts";
import { amberCut, reaperMarked, type TrialUniques } from "../src/proving-grounds/trial-spells.ts";
import type { TrialId } from "../src/proving-grounds/catalog.ts";
import { hoardFactor } from "../src/equipment/powers.ts";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { random } from "../src/random.ts";

/** An attempt at `trialId` in its arena with both controls and an empty hand, ATK 10. */
function arena(trialId: TrialId) {
  const s = startTrial({ maxHp: 100_000, attack: 10, defense: 0 }, "hybrid", [], 12, 1, trialId);
  for (let i = 0; i < 4; i++) trialStep(s, 0, 1);
  return s;
}
/** A Keymaster attempt, his keys left alone, with a tough mimic one tile above the hero and the boss far off. */
function mimicArena(uniques?: TrialUniques) {
  const s = arena("keymaster");
  Object.assign(s.player, { x: s.elemental.x, y: s.elemental.y - 6 });
  const at = { x: s.player.x, y: s.player.y + 1 };
  assert.ok(arenaFloor(at.x, at.y));
  s.keymaster!.useKeys = false;
  s.keymaster!.mimics = [{ ...at, id: 1, hp: 1_000_000, maxHp: 1_000_000 }];
  if (uniques) s.uniques = uniques;
  return { s, hit: () => { assert.ok(trialStep(s, 0, 1, "manual").changed); return 1_000_000 - (mimic(s)?.hp ?? 0); } };
}
const mimic = (s: TrialState) => s.keymaster!.mimics.find((m) => m.id === 1);

test("with no Unique worn, a melee hit is the hero's ATK less DEF", () => {
  assert.equal(mimicArena().hit(), 10);
});

test("Soul Reaper's mark makes a melee hit destroy its foe, never the boss", () => {
  const { s, hit } = mimicArena({ reaper: 100 });
  assert.equal(reaperMarked(s, "mimic:1", 100), true);
  hit();
  assert.equal(mimic(s), undefined);
  const boss = arena("light-elemental");
  boss.uniques = { reaper: 100 };
  Object.assign(boss.player, { x: boss.elemental.x, y: boss.elemental.y - 1 });
  const hp = boss.bossHp;
  trialStep(boss, 0, 1, "manual");
  assert.equal(hp - boss.bossHp, 10);
});

test("Hoarder Greaves raises a melee hit by the Gold Keys held, and Challenger's Defiance on all but the boss", () => {
  const hoard = mimicArena({ hoard: 1.25 });
  hoard.s.keymaster!.keys = 10;
  assert.equal(hoard.hit(), Math.round(10 * hoardFactor(1.25, 10)));
  assert.equal(mimicArena({ defiance: 4 }).hit(), 40);
  const boss = arena("magic-tower");
  boss.uniques = { defiance: 4 };
  Object.assign(boss.player, { x: boss.elemental.x, y: boss.elemental.y - 1 });
  const plain = arena("magic-tower");
  Object.assign(plain.player, { x: plain.elemental.x, y: plain.elemental.y - 1 });
  trialStep(boss, 0, 1, "manual");
  trialStep(plain, 0, 1, "manual");
  assert.equal(boss.bossVariant!.damageThisRun, plain.bossVariant!.damageThisRun, "not on the boss");
});

test("Amber Prison: a melee hit that leaves its foe standing cuts its damage and speed", () => {
  const { s, hit } = mimicArena({ amber: 2.5 });
  hit();
  assert.deepEqual(s.amber, { "mimic:1": 2.5 });
  assert.equal(amberCut(s, "mimic:1", 100), 98);
});

test("Mirror Vault: the session banks each turn's HP lost, and the next melee hit to leave its foe standing spends it", () => {
  // The same turns without Mirror Vault, for what the hits deal on their own.
  const plain = mimicArena();
  assert.ok(trialStep(plain.s, 0, 0).changed);
  const own = plain.hit();
  const { s, hit } = mimicArena();
  const session = new TrialSession(new Game(defaults(), random(5)), s);
  // Mirror Vault worn at Legendary: ×2.
  Object.defineProperty(session.game, "worn", { get: () => ({ mirrorVault: 2 }) });
  session.sync();
  assert.deepEqual(s.uniques, { mirror: 2 });
  assert.ok(trialStep(s, 0, 0).changed);
  s.player.hp -= 50;
  session.volley();
  assert.equal(s.retribution, 100);
  assert.equal(hit(), own + 100, "the hits, then the Retribution");
  assert.equal(s.retribution, undefined);
});
