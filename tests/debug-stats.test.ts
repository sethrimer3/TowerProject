import { test } from "node:test";
import assert from "node:assert/strict";
import { beginTally, endTally, tally, tallying } from "../src/debug/counters.ts";
import { DebugStats, percentile } from "../src/debug/debug-stats.ts";
import { decodeSettings } from "../src/save/settings.ts";

const sources = { renderer: () => ({ canvasBacking: "100x100" }), game: () => ({ mode: "tower" }), settings: () => ({ debugStats: true }) };

test("tallies count only while debug mode counts the frame", () => {
  beginTally(false);
  tally("enemies", 3);
  assert.deepEqual(endTally(), {});
  beginTally(true);
  assert.equal(tallying(), true);
  tally("enemies", 3);
  tally("enemies");
  tally("canvas.drawImage", 2);
  assert.deepEqual(endTally(), { enemies: 4, "canvas.drawImage": 2 });
  assert.equal(tallying(), false);
});

test("percentile picks the nearest rank", () => {
  const sorted = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(percentile(sorted, 0.5), 5);
  assert.equal(percentile(sorted, 0.95), 10);
  assert.equal(percentile([], 0.5), 0);
});

test("frame rates: average, lowest and highest second, with pauses left out", () => {
  const d = new DebugStats();
  let t = 1000;
  d.frame(t, true, {}, sources);
  // One second at 60 frames a second, then one at 30, then a hidden page.
  for (let i = 0; i < 60; i++) d.frame((t += 1000 / 60), true, {}, sources);
  for (let i = 0; i < 30; i++) d.frame((t += 1000 / 30), true, {}, sources);
  d.frame((t += 5000), true, {}, sources);
  const { fps, frameMs } = d.timing();
  assert.equal(fps.highest, 60);
  assert.equal(fps.lowest, 30);
  assert.equal(fps.average, 45);
  assert.equal(frameMs.max, 33.33);
  assert.equal(frameMs.min, 16.67);
  assert.equal(frameMs.over33ms, 0);
  assert.equal(d.report().session.pauses, 1);
});

test("per-frame counts keep the last, average and peak, and sum the draw calls", () => {
  const d = new DebugStats();
  d.frame(0, true, { "entities.enemy": 4, "canvas.drawImage": 10, "canvas.fill": 2, "canvas.save": 5 }, sources);
  d.frame(16, true, { "canvas.drawImage": 6 }, sources);
  const per = d.perFrame();
  assert.deepEqual(per["entities.enemy"], { last: 0, average: 2, peak: 4 });
  assert.deepEqual(per.drawCalls, { last: 6, average: 9, peak: 12 });
  const report = d.report(0);
  assert.equal(report.exported, "1970-01-01T00:00:00.000Z");
  assert.equal(report.build.number, "dev");
  assert.deepEqual(report.renderer, { canvasBacking: "100x100" });
  assert.deepEqual(report.settings, { debugStats: true });
  assert.match(d.overlayText(sources), /Draw calls 6/);
});

test("turning debug mode off forgets what it gathered", () => {
  const d = new DebugStats();
  d.frame(0, true, { popups: 2 }, sources);
  d.frame(16, true, {}, sources);
  d.frame(32, false, {}, sources);
  assert.equal(d.active, false);
  assert.deepEqual(d.perFrame(), {});
  assert.equal(d.timing().fps.average, 0);
});

test("a source that throws is reported, not lost", () => {
  const d = new DebugStats();
  d.frame(0, true, {}, { ...sources, renderer: () => { throw new Error("no canvas"); } });
  assert.deepEqual(d.report().renderer, { error: "Error: no canvas" });
});

test("a save with Debug mode on opens Dev Mode", () => {
  assert.equal(decodeSettings({ debugStats: true }).devTools, true);
  assert.equal(decodeSettings({}).debugStats, false);
});
