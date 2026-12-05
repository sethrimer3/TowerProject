// The Proving Grounds' arena crates are a run's Food crates: opened by a
// step and paid by the session as a run's crate pays (its Food for the
// attempt, and what the CRATE card's powers add for the player), read by a
// CRATE card, and broken (empty) by a laser or slime that reaches them first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CRATE_FOOD } from "../src/crates.ts";
import { ARENA_CRATES, arenaFloor, decodeTrial, key, propDestroyed, startTrial, trialStep, type Spot, type TrialMode, type TrialState } from "../src/proving-grounds/trial.ts";
import { trialBoard, trialPlan } from "../src/proving-grounds/autoplay.ts";
import { crateShut } from "../src/proving-grounds/arena-crates.ts";
import { TrialSession } from "../src/proving-grounds/session.ts";
import type { TrialId } from "../src/proving-grounds/catalog.ts";
import type { CardId } from "../src/cards/cards.ts";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { random } from "../src/random.ts";
import { holdPowers, realPowers } from "./powers-helper.ts";

/** An attempt at `trialId` in its arena, with the session that pays its crates. */
function arena(trialId: TrialId = "light-elemental", mode: TrialMode = "manual", hand: CardId[] = [], options: { manual?: CardId[]; base?: Game } = {}) {
  const base = options.base ?? new Game(defaults(), random(5));
  const s = startTrial({ maxHp: 1000, attack: 10, defense: 0 }, mode, hand, 12, 1, trialId, { manual: options.manual ?? [] });
  for (let i = 0; i < 4; i++) trialStep(s, 0, 1, mode === "cards" ? "cards" : "manual");
  return { s, base, session: new TrialSession(base, s) };
}
/** A floor tile beside `p`, to step onto it from. */
const beside = (s: TrialState, p: Spot) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: p.x + dx!, y: p.y + dy! }))
  .find((q) => arenaFloor(q.x, q.y) && key(q) !== key(s.elemental))!;
/** Steps the hero onto `crate` from beside it, and the session pays it. */
function open(s: TrialState, session: TrialSession, crate: Spot) {
  const from = beside(s, crate);
  Object.assign(s.player, from);
  const outcome = trialStep(s, crate.x - from.x, crate.y - from.y);
  return { outcome, paid: session.payCrates() };
}
const shutCrate = (s: TrialState) => ARENA_CRATES.find((p) => arenaFloor(p.x, p.y) && trialBoard(s).tile(p.x, p.y).kind === "crate")!;

for (const trialId of ["light-elemental", "keymaster", "magic-tower"] as const) {
  test(`${trialId}: stepping on a crate opens it once for its Food, which the attempt keeps through a reload`, () => {
    const { s, session } = arena(trialId);
    const crate = shutCrate(s);
    const { outcome, paid } = open(s, session, crate);
    assert.ok(outcome.changed);
    assert.equal(s.food, CRATE_FOOD);
    assert.equal(paid?.message, `+${CRATE_FOOD} Food`);
    assert.deepEqual(s.opened, [key(crate)]);
    assert.equal(s.toPay, undefined, "paid once");
    assert.equal(crateShut(s, crate), false);
    assert.equal(trialBoard(s).tile(crate.x, crate.y).kind, "floor");
    // Stepping off and back on gives nothing more.
    const from = beside(s, crate);
    trialStep(s, from.x - crate.x, from.y - crate.y);
    trialStep(s, crate.x - from.x, crate.y - from.y);
    assert.equal(session.payCrates(), null);
    assert.equal(s.food, CRATE_FOOD);
    assert.deepEqual(decodeTrial(structuredClone(s)), s);
  });
}

test("a crate opened before a reload is paid once, by the next session", () => {
  const { s, base } = arena();
  const crate = shutCrate(s);
  Object.assign(s.player, beside(s, crate));
  trialStep(s, crate.x - s.player.x, crate.y - s.player.y);
  const saved = decodeTrial(structuredClone(s))!;
  assert.deepEqual(saved.toPay, [key(crate)]);
  const again = new TrialSession(base, saved);
  assert.equal(again.payCrates()?.message, `+${CRATE_FOOD} Food`);
  assert.equal(saved.food, CRATE_FOOD);
  assert.equal(again.payCrates(), null);
});

test("CRATE's powers pay in an arena as in a run: Stockpile and Double Crate's Food, Treasure Crate's Gold, ore, a Gem and its XP, the player's to keep", () => {
  const base = new Game(defaults(), random(5));
  holdPowers(base.save, "crate", { crateFood: 0.6, crateGold: 10, crateGem: 100, crateSupply: 100, crateDouble: 100 });
  try {
    base.save.equipment.unlocked = true;
    const { s, session } = arena("light-elemental", "hybrid", [], { manual: ["crate"], base });
    const gold = base.save.gold, gems = base.save.gems, xp = base.save.cardXp.crate!;
    const ore = Object.values(base.save.equipment.materials).reduce((a, b) => a + b, 0);
    const { paid } = open(s, session, shutCrate(s));
    assert.equal(s.food, 3.2, "(1 + 0.6) Food, twice over");
    assert.ok(base.save.gold > gold, "Treasure Crate's Gold reaches the player");
    assert.ok(base.save.gems > gems, "Gem Crate's Gem reaches the player");
    assert.ok(Object.values(base.save.equipment.materials).reduce((a, b) => a + b, 0) > ore, "Ore Crate's ore reaches the player");
    assert.equal(base.save.cardXp.crate, xp + 1, "CRATE gains its XP");
    assert.match(paid!.message, /^\+3\.2 Food · .*Gold/);
    assert.ok(paid!.gains.some((g) => /Gold/.test(g.text)) && paid!.gains.some((g) => g.text === "×2"), "its Gold and Double Crate rise off the board");
  } finally {
    realPowers();
  }
});

test("a crate a laser broke holds nothing, and an opened crate can't be broken", () => {
  const { s, session } = arena();
  const [broken, opened] = ARENA_CRATES;
  s.destroyed[key(broken!)] = 1;
  s.steps = Math.max(s.steps, 1);
  assert.equal(trialBoard(s).tile(broken!.x, broken!.y).kind, "floor");
  open(s, session, broken!);
  assert.equal(s.food ?? 0, 0);
  open(s, session, opened!);
  assert.equal(s.food, CRATE_FOOD);
  assert.equal(propDestroyed(s, opened!), false);
});

test("the Umbral Warden's dark has no crates", () => {
  const { s } = arena("umbral-warden");
  for (const p of ARENA_CRATES) assert.notEqual(trialBoard(s).tile(p.x, p.y).kind, "crate");
});

test("decoding keeps only known crates, never one also broken, crates to pay only among those opened, and rejects opened crates in staging", () => {
  const { s } = arena();
  const [a, b, c] = ARENA_CRATES;
  s.steps = 5;
  s.destroyed[key(b!)] = 2;
  const raw = { ...structuredClone(s), opened: [key(a!), key(b!), "12,12", 7], toPay: [key(a!), key(c!), 3], food: 2 };
  const decoded = decodeTrial(raw)!;
  assert.deepEqual(decoded.opened, [key(a!)]);
  assert.deepEqual(decoded.toPay, [key(a!)]);
  assert.equal(decoded.food, 2);
  assert.equal(decodeTrial({ ...structuredClone(s), food: -1 }), undefined);
  assert.equal(decodeTrial({ ...structuredClone(s), toPay: "x" }), undefined);
  const staging = startTrial({ maxHp: 1000, attack: 10, defense: 0 });
  assert.equal(decodeTrial({ ...structuredClone(staging), opened: [key(a!)] }), undefined);
});

test("a CRATE card in a trial's hand heads for the closest crate", () => {
  const { s } = arena("light-elemental", "cards", ["crate"]);
  const plan = trialPlan(s);
  assert.ok(plan, "the CRATE card finds a crate to open");
  const end = plan!.path.reduce((at, step) => ({ x: at.x + step.dx, y: at.y + step.dy }), { x: s.player.x, y: s.player.y });
  assert.ok(ARENA_CRATES.some((p) => key(p) === key(end)), `the plan ends on a crate, not ${key(end)}`);
});
