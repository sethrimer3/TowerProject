import { test } from "node:test";
import assert from "node:assert/strict";
import { FpsMeter, fpsReading } from "../src/ui/fps-meter.ts";

/** A stand-in page whose body keeps the counter the meter makes. */
function fakePage() {
  const made: { id: string; hidden: boolean; textContent: string; setAttribute(): void }[] = [];
  (globalThis as any).document = {
    createElement: () => {
      const e = { id: "", hidden: false, textContent: "", setAttribute() {} };
      made.push(e);
      return e;
    },
    body: { append() {} },
  };
  return made;
}

test("the reading gives frames a second and the longest frame", () => {
  assert.equal(fpsReading(60, 1000, 16.7), "60 FPS · 17 ms");
  assert.equal(fpsReading(45, 1500, 120), "30 FPS · 120 ms");
});

test("the counter refreshes once a second and hides while the setting is off", () => {
  const made = fakePage(), meter = new FpsMeter();
  meter.frame(0, false);
  assert.equal(made.length, 0, "nothing is made while it is off");
  const period = 1000 / 60;
  let time = 1000;
  meter.frame(time, true);
  // A steady 60 Hz second, one frame of it dropped.
  for (let i = 1; i <= 60; i++) if (i !== 30) meter.frame((time = 1000 + i * period), true);
  assert.equal(made.length, 1);
  assert.equal(made[0]!.id, "fps-meter");
  assert.equal(made[0]!.textContent, "59 FPS · 33 ms", "the dropped frame shows as the longest");
  meter.frame(time + period, false);
  assert.equal(made[0]!.hidden, true);
  meter.frame(time + 2 * period, true);
  assert.equal(made[0]!.hidden, false, "turned back on, it counts afresh");
  assert.equal(made[0]!.textContent, "… FPS");
});
