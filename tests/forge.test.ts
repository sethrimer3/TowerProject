import { test } from "node:test";
import assert from "node:assert/strict";
import { defaults, decode } from "../src/save/save.ts";
import { Game } from "../src/state.ts";
import { decodeEquipment, defaultEquipment } from "../src/equipment/inventory.ts";
import {
  canQueue, FORGE_BASE, msLeft, progressOf, queueOrders, queueRoom, queuedOf, setAuto, settleForge, type ForgeStats,
} from "../src/equipment/forge.ts";
import { forgeTimer } from "../src/ui/forge-panel.ts";

const MIN = 300_000;
const forge = (ore = 0) => { const e = defaultEquipment(); e.unlocked = true; e.materials.whetstone = ore; return e; };

test("the furnace's base: 20 slots, one order at a time, 300 seconds, 10 ore a bar", () => {
  assert.deepEqual(FORGE_BASE, { slots: 20, workers: 1, seconds: 300, ore: 10, bars: 1, auto: false });
});

test("queuing pays the ore at once, stops at the slots or the ore, and starts an idle furnace", () => {
  const e = forge(35);
  assert.equal(queueOrders(e, "whetstone", 1, 1000), 1);
  assert.equal(e.materials.whetstone, 25, "the ore is paid as the order is queued");
  assert.deepEqual(e.forge.queue, [{ ore: "whetstone", startedAt: 1000 }], "the first order starts at once");
  assert.equal(queueOrders(e, "whetstone", Infinity, 2000), 2, "Max queues what the ore pays for");
  assert.deepEqual(e.forge.queue.map((o) => o.startedAt), [1000, undefined, undefined], "the rest wait their turn");
  assert.equal(e.materials.whetstone, 5);
  assert.ok(!canQueue(e, "whetstone"), "5 ore can't pay an order");
  assert.equal(queueOrders(e, "whetstone", 1, 2000), 0);
  e.materials.hobnails = 1e6;
  assert.equal(queueRoom(e, "hobnails"), 17);
  assert.equal(queueOrders(e, "hobnails", Infinity, 2000), 17, "no more than the slots hold");
  assert.equal(e.forge.queue.length, FORGE_BASE.slots);
  assert.ok(!canQueue(e, "hobnails"), "a full queue takes no more");
  assert.deepEqual([queuedOf(e.forge, "whetstone"), queuedOf(e.forge, "hobnails")], [3, 17]);
});

test("orders finish in turn on the clock, each starting as the last ends, time away counting the same", () => {
  const e = forge(30);
  queueOrders(e, "whetstone", 3, 0);
  assert.deepEqual(settleForge(e, MIN - 1), {}, "not done a moment early");
  assert.equal(progressOf(e.forge, 0, MIN / 2), 0.5);
  assert.equal(msLeft(e.forge, 0, MIN / 2), MIN / 2);
  assert.equal(progressOf(e.forge, 1, MIN / 2), null, "only the working place progresses");
  assert.deepEqual(settleForge(e, MIN), { whetstone: 1 });
  assert.equal(e.bars.whetstone, 1);
  assert.deepEqual(e.forge.queue.map((o) => o.startedAt), [MIN, undefined], "the next starts when the last finished");
  // The app closed for an hour: the other two finish, no faster and no slower.
  assert.deepEqual(settleForge(e, MIN + 60 * 60_000), { whetstone: 2 });
  assert.equal(e.bars.whetstone, 3);
  assert.deepEqual(e.forge.queue, []);
  assert.equal(progressOf(e.forge, 0, 1e9), null, "an empty furnace is idle");
});

test("more working places smelt side by side, and a freed place takes the next order", () => {
  const stats: ForgeStats = { ...FORGE_BASE, workers: 2 }, e = forge(40);
  queueOrders(e, "whetstone", 3, 0, stats);
  assert.deepEqual(e.forge.queue.map((o) => o.startedAt), [0, 0, undefined]);
  assert.deepEqual(settleForge(e, MIN, stats), { whetstone: 2 });
  assert.deepEqual(e.forge.queue.map((o) => o.startedAt), [MIN]);
  queueOrders(e, "whetstone", 1, MIN + 5, stats);
  assert.deepEqual(e.forge.queue.map((o) => o.startedAt), [MIN, MIN + 5], "an idle place starts a new order at once");
});

test("Auto keeps the queue filled while its ore lasts, once Auto-queue is open", () => {
  const closed = forge(100);
  setAuto(closed.forge, "whetstone", true);
  assert.deepEqual(settleForge(closed, 0), {}, "nothing while Auto-queue is closed");
  assert.equal(closed.forge.queue.length, 0);
  const stats: ForgeStats = { ...FORGE_BASE, auto: true, slots: 3 }, e = forge(50);
  setAuto(e.forge, "whetstone", true);
  settleForge(e, 0, stats);
  assert.equal(e.forge.queue.length, 3, "filled to the slots");
  assert.equal(e.materials.whetstone, 20);
  // Each completion frees a slot that Auto fills at that moment, until the ore runs out.
  assert.deepEqual(settleForge(e, 5 * MIN, stats), { whetstone: 5 });
  assert.deepEqual([e.materials.whetstone, e.forge.queue.length], [0, 0]);
  setAuto(e.forge, "whetstone", false);
  assert.deepEqual(e.forge.auto, []);
});

test("bars and the queue survive a save, and leveling pays bars, not ore", () => {
  const g = new Game(defaults()), e = g.save.equipment;
  e.unlocked = true;
  e.materials.padding = 25;
  g.clock = () => 10_000;
  assert.equal(g.forge.queue("padding", 5), 2);
  e.bars.rivets = 7;
  const back = decode(JSON.stringify(g.save)).equipment;
  assert.deepEqual(back.forge, e.forge);
  assert.equal(back.bars.rivets, 7);
  assert.deepEqual(decodeEquipment({ forge: { queue: [{ ore: "nope" }, { ore: "padding", startedAt: -1 }, 5], auto: ["padding", "x"] } }).forge,
    { queue: [{ ore: "padding" }], auto: ["padding"] }, "unknown ores and bad starts are dropped");
  g.clock = () => 10_000 + MIN;
  assert.deepEqual(g.forge.settle(), { padding: 1 });
});

test("the timer counts down by tenths of a second", () => {
  assert.deepEqual([MIN, 299_951, 100, 1, 0].map(forgeTimer), ["300.0s", "300.0s", "0.1s", "0.1s", "0.0s"]);
});
