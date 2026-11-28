import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/state.ts";
import { defaults } from "../src/save/save.ts";
import { addBoost, boostOn } from "../src/boosts/boosts.ts";
import { HELD_GAP_MS, RUN_BOOSTS, holdRunBoosts } from "../src/boosts/hold.ts";
import { claimGoldBoost, goldBoostLeft } from "../src/economy/gold-boost.ts";
import { startLevelBoost, levelBoostLeft } from "../src/economy/level-boost.ts";

const MINUTE = 60_000;

test("the run boosts are held through time that doesn't count; Research, Training and Gem Bank boosts run on", () => {
  const save = defaults(), now = 1_000_000;
  for (const id of ["gold", "xp", "research", "training", "gemBank"] as const) addBoost(save, id, 12 * MINUTE, now);
  claimGoldBoost(save, now);
  holdRunBoosts(save, now, now + 5 * MINUTE);
  assert.equal(save.boosts.gold, now + 17 * MINUTE, "Gold is held");
  assert.equal(save.boosts.xp, now + 17 * MINUTE);
  for (const id of ["research", "training", "gemBank"] as const) assert.equal(save.boosts[id], now + 12 * MINUTE, `${id} runs on the wall clock`);
  assert.equal(goldBoostLeft(save, now + 5 * MINUTE), 20 * MINUTE, "the Gold ad's boost is held");
  assert.ok(!RUN_BOOSTS.includes("research") && !RUN_BOOSTS.includes("training") && !RUN_BOOSTS.includes("gemBank"));
});

test("a boost already over stays over, and a run's Level-up Boost is held unless its own run plays", () => {
  const save = defaults(), now = 1_000_000;
  addBoost(save, "gold", MINUTE, now - 2 * MINUTE);
  const over = save.boosts.gold;
  const game = new Game(save);
  game.newRun({ seed: 3 });
  startLevelBoost(game.run, now);
  holdRunBoosts(save, now, now + MINUTE, "tower");
  assert.equal(levelBoostLeft(game.run, now + MINUTE), 9 * MINUTE, "its own run played: it counted down");
  holdRunBoosts(save, now + MINUTE, now + 2 * MINUTE, "delve");
  assert.equal(levelBoostLeft(game.run, now + 2 * MINUTE), 9 * MINUTE, "the other mode played: held");
  holdRunBoosts(save, now + 2 * MINUTE, now + 3 * MINUTE);
  assert.equal(levelBoostLeft(game.run, now + 3 * MINUTE), 9 * MINUTE, "nothing played: held");
  assert.equal(save.boosts.gold, over, "a boost over before the gap isn't brought back");
});

test("Game holds the run boosts while the run doesn't play, across a gap the app wasn't running, and while it was closed", () => {
  let now = 5_000_000;
  const save = defaults();
  save.offline.seenAt = now;
  addBoost(save, "gold", 12 * MINUTE, now);
  now += 60 * MINUTE;
  const game = new Game(save);
  game.clock = () => now;
  game.arriveOffline();
  assert.ok(boostOn(save, "gold", now), "an hour closed took nothing off it");
  assert.equal(save.boosts.gold! - now, 12 * MINUTE);
  for (let i = 0; i < 60; i++) { now += 1000; game.holdBoosts(true); }
  assert.equal(save.boosts.gold! - now, 11 * MINUTE, "a minute of play counted");
  for (let i = 0; i < 60; i++) { now += 1000; game.holdBoosts(false); }
  assert.equal(save.boosts.gold! - now, 11 * MINUTE, "a minute paused didn't");
  now += HELD_GAP_MS + 1;
  game.holdBoosts(true);
  assert.equal(save.boosts.gold! - now, 11 * MINUTE, "nor did a gap the app wasn't running, playing or not");
});
