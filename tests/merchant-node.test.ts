import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/state.ts";
import { UPGRADES } from "../src/progression/upgrades.ts";
import { deckCards } from "../src/cards/cards.ts";
import { RESEARCH } from "../src/progression/archives.ts";
import { playedSave } from "./first-skills.ts";

test("Phoenix Spark is a Breakthrough skill; Lifesteal follows the Archives, Buy Quantity Lifesteal, Thorns Buy Quantity, Merchant Key Efficiency, Regen Research Greater Heal", () => {
  assert.equal(UPGRADES.find((u) => u.id === "phoenixSpark")!.currency, "breakthrough");
  const g = new Game(playedSave());
  g.save.tower.inspiration = 1000;
  g.save.upgrades.questForKnowledge = g.save.upgrades.pathToWealth = g.save.upgrades.physician = g.save.upgrades.keyMastery = g.save.upgrades.cardMastery = 1;
  g.save.breakthrough = 100;
  for (const id of ["combatStance", "buildout", "trainers", "largerHand", "shroud", "critical", "breakthrough"] as const) assert.ok(g.skills.buy(id));
  assert.equal(g.skills.buy("lifesteal"), false, "waits for the Archives");
  assert.ok(g.skills.buy("archives"));
  assert.equal(g.skills.buy("buyQuantity"), false, "waits for Lifesteal");
  assert.equal(g.skills.buy("thorns"), false, "waits for Buy Quantity");
  assert.equal(g.skills.buy("merchant"), false, "waits for Key Efficiency");
  assert.equal(g.skills.buy("regenResearch"), false, "waits for Greater Heal");
  assert.ok(g.skills.buy("lifesteal"));
  assert.ok(g.skills.buy("buyQuantity"));
  assert.equal(g.skills.buy("merchant"), false, "waits for Key Efficiency");
  assert.ok(g.skills.buy("thorns"));
  assert.ok(g.skills.buy("arcanaResearch"), "Arcana Research stands between Thorns and Torch");
  assert.ok(g.skills.buy("cardTorch"), "Torch stands between Arcana Research and Find Gold Key");
  assert.ok(g.skills.buy("findYellowKey") && g.skills.buy("keyEfficiency"));
  assert.ok(g.skills.buy("merchant"));
  assert.ok(deckCards(g.save.upgrades).includes("merchant"), "its card joins the deck");
  assert.equal(g.skills.buy("regenResearch"), false, "waits for Greater Heal");
  assert.ok(g.skills.buy("greaterHeal"));
  assert.ok(g.skills.buy("regenResearch"));
});

test("Regen research: +3% Regen a level, priced and timed like Potion HP, needing Regen Research", () => {
  assert.deepEqual(RESEARCH.regen.requires, [{ upgrade: "regenResearch" }]);
  assert.deepEqual(RESEARCH.regen.levels.map((l) => [l.gold, l.hours]), RESEARCH.potionHp.levels.map((l) => [l.gold, l.hours]));
  assert.ok(RESEARCH.regen.levels.every((l) => l.effect.target === "regenPercent" && l.effect.op === "add" && l.effect.value === 3));
  const g = new Game(playedSave());
  g.run.player.regen = 0.5;
  g.save.archives.levels.regen = 10;
  assert.equal(g.stepRules.regen, 0.65, "130% of 0.5");
});
