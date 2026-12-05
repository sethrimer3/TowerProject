// The Proving Grounds' arena crates are a run's Food crates: opened by a
// step for Food the attempt keeps, read by a CRATE card, and broken (empty)
// by a laser or slime that reaches them first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CRATE_FOOD } from "../src/crates.ts";
import { ARENA_CRATES, arenaFloor, decodeTrial, key, propDestroyed, startTrial, trialStep, type Spot, type TrialState } from "../src/proving-grounds/trial.ts";
import { trialBoard, trialPlan } from "../src/proving-grounds/autoplay.ts";
import { crateShut } from "../src/proving-grounds/arena-crates.ts";
import type { TrialId } from "../src/proving-grounds/catalog.ts";
import type { CardId } from "../src/cards/cards.ts";

function arena(trialId: TrialId = "light-elemental", mode: "manual" | "cards" = "manual", hand: CardId[] = []) {
  const s = startTrial({ maxHp: 1000, attack: 10, defense: 0 }, mode, hand, 12, 1, trialId);
  for (let i = 0; i < 4; i++) trialStep(s, 0, 1, mode);
  return s;
}
/** A floor tile beside `p`, to step onto it from. */
const beside = (s: TrialState, p: Spot) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: p.x + dx!, y: p.y + dy! }))
  .find((q) => arenaFloor(q.x, q.y) && key(q) !== key(s.elemental))!;
/** Steps the hero onto `crate` from beside it. */
function open(s: TrialState, crate: Spot) {
  const from = beside(s, crate);
  Object.assign(s.player, from);
  return trialStep(s, crate.x - from.x, crate.y - from.y);
}

for (const trialId of ["light-elemental", "keymaster", "magic-tower"] as const) {
  test(`${trialId}: stepping on a crate opens it once for its Food, which the attempt keeps through a reload`, () => {
    const s = arena(trialId);
    const crate = ARENA_CRATES.find((p) => arenaFloor(p.x, p.y) && trialBoard(s).tile(p.x, p.y).kind === "crate")!;
    assert.equal(trialBoard(s).tile(crate.x, crate.y).kind, "crate");
    const outcome = open(s, crate);
    assert.ok(outcome.changed);
    assert.equal(s.food, CRATE_FOOD);
    assert.deepEqual(s.opened, [key(crate)]);
    assert.equal(crateShut(s, crate), false);
    assert.equal(trialBoard(s).tile(crate.x, crate.y).kind, "floor");
    // Stepping off and back on gives nothing more.
    const from = beside(s, crate);
    trialStep(s, from.x - crate.x, from.y - crate.y);
    trialStep(s, crate.x - from.x, crate.y - from.y);
    assert.equal(s.food, CRATE_FOOD);
    assert.deepEqual(decodeTrial(structuredClone(s)), s);
  });
}

test("a crate a laser broke holds nothing, and an opened crate can't be broken", () => {
  const s = arena();
  const [broken, opened] = ARENA_CRATES;
  s.destroyed[key(broken!)] = 1;
  s.steps = Math.max(s.steps, 1);
  assert.equal(trialBoard(s).tile(broken!.x, broken!.y).kind, "floor");
  open(s, broken!);
  assert.equal(s.food ?? 0, 0);
  open(s, opened!);
  assert.equal(s.food, CRATE_FOOD);
  assert.equal(propDestroyed(s, opened!), false);
});

test("the Umbral Warden's dark has no crates", () => {
  const s = arena("umbral-warden");
  for (const p of ARENA_CRATES) assert.notEqual(trialBoard(s).tile(p.x, p.y).kind, "crate");
});

test("decoding keeps only known crates, never one also broken, and rejects opened crates in staging", () => {
  const s = arena();
  const [a, b] = ARENA_CRATES;
  s.steps = 5;
  s.destroyed[key(b!)] = 2;
  const raw = { ...structuredClone(s), opened: [key(a!), key(b!), "12,12", 7], food: 2 };
  const decoded = decodeTrial(raw)!;
  assert.deepEqual(decoded.opened, [key(a!)]);
  assert.equal(decoded.food, 2);
  assert.equal(decodeTrial({ ...structuredClone(s), food: -1 }), undefined);
  const staging = startTrial({ maxHp: 1000, attack: 10, defense: 0 });
  assert.equal(decodeTrial({ ...structuredClone(staging), opened: [key(a!)] }), undefined);
});

test("a CRATE card in a trial's hand heads for the closest crate", () => {
  const s = arena("light-elemental", "cards", ["crate"]);
  const plan = trialPlan(s);
  assert.ok(plan, "the CRATE card finds a crate to open");
  const end = plan!.path.reduce((at, step) => ({ x: at.x + step.dx, y: at.y + step.dy }), { x: s.player.x, y: s.player.y });
  assert.ok(ARENA_CRATES.some((p) => key(p) === key(end)), `the plan ends on a crate, not ${key(end)}`);
});
