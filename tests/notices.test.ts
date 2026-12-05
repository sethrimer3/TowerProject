import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, defaults } from "../src/save/save.ts";
import { Game } from "../src/state.ts";
import { xpForLevel } from "../src/progression/xp.ts";
import { hintsRevealed } from "../src/codex/codex.ts";
import { noteHintRead, noteShown } from "../src/codex/discovery.ts";
import { TREES } from "../src/progression/skill-trees.ts";

/** A game in the forest, its Deck lessons done. */
function forest() {
  const g = new Game(defaults());
  g.newRun({ outside: true, seed: 1 });
  Object.assign(g.save.tutorials, { deck: true, removeCard: true, addCard: true });
  return g;
}

test("the first Inspiration puts a dot on the Upgrades tab, and its points keep it there until spent", () => {
  const g = forest();
  assert.equal(g.notices.waiting("upgrades"), false);
  g.save.tower.inspiration = 1;
  assert.equal(g.notices.waiting("upgrades"), true);
  assert.equal(g.notices.shown("upgrades"), true);
  assert.equal(g.notices.upgradePoints(), 1);
  assert.equal(g.notices.waiting("upgrades"), true, "a point to spend keeps the dot");
  g.save.tower.inspiration = 0;
  assert.equal(g.notices.waiting("upgrades"), false);
  assert.equal(g.notices.shown("upgrades"), false, "nothing new the second time");
});

test("the Upgrades tab's dot counts the Inspiration and Breakthrough to spend, in the forest only", () => {
  const g = forest();
  g.save.tower.inspiration = 12.7;
  assert.equal(g.notices.upgradePoints(), 12, "whole points");
  g.save.breakthrough = 5;
  assert.equal(g.notices.upgradePoints(), 12, "Breakthrough counts only once its tree is open");
  // Breakthrough opened as a player opens it: its skill, and the path to it, owned.
  const nodes = TREES.flatMap((t) => t.nodes), own = (id: (typeof nodes)[number]["id"]): void => {
    g.save.upgrades[id] = 1;
    nodes.find((n) => n.id === id)!.requires.forEach(own);
  };
  own(TREES.find((t) => t.id === "breakthrough")!.gate!);
  assert.equal(g.notices.upgradePoints(), 17);
  g.newRun({ seed: 2 });
  assert.equal(g.notices.upgradePoints(), 0, "none inside a run");
});

test("a first provision opened dots the Gear tab until shown, and Equipment opened dots it until that tab shows", () => {
  const g = forest();
  assert.equal(g.notices.shown("gear"), false, "nothing to see before a provision opens");
  g.save.upgrades.whetstoneProvision = 1;
  assert.equal(g.notices.waiting("gear"), true);
  g.notices.shown("gear");
  assert.equal(g.notices.waiting("gear"), false);
  g.save.equipment.unlocked = true;
  assert.ok(g.notices.waiting("gear") && g.notices.waiting("equipment"));
  g.notices.shown("gear");
  assert.ok(g.notices.waiting("gear"), "opening the page on Provisions leaves Equipment unseen");
  assert.equal(g.notices.shown("equipment"), true);
  assert.ok(!g.notices.waiting("gear") && !g.notices.waiting("equipment"));
});

test("a first provision opened shows the provisions lesson in the forest, its hand on the Gear tab, until the Gear tab is pressed", () => {
  const g = forest();
  Object.assign(g.save.tutorials, { enter: true, delve: true });
  assert.equal(g.provisionsLesson, false, "none open");
  g.save.upgrades.elixirProvision = 1;
  assert.ok(g.provisionsLesson);
  assert.equal(g.boardLesson, "provisions");
  g.notices.shown("gear");
  assert.equal(g.provisionsLesson, false);
  assert.equal(g.boardLesson, null);
});

test("a level-up with points to spend dots the run's Research button and hamburger until the page shows, and the next brings it back", () => {
  const g = forest();
  g.save.xp = xpForLevel(1);
  // The Codex's Training tab, opened by the level, already shown: its dot would hold the hamburger's.
  g.save.codex.seen.push("training");
  assert.ok(g.notices.waiting("research"), "the Research tab shows points to spend");
  assert.equal(g.notices.waiting("run-research"), false, "the run's button is never dotted in the forest");
  assert.ok(g.enterRun());
  assert.ok(g.notices.waiting("run-research") && g.notices.waiting("run-menu"));
  assert.equal(g.notices.shown("research"), true);
  assert.ok(!g.notices.waiting("run-research") && !g.notices.waiting("run-menu"));
  assert.ok(g.notices.waiting("research"), "the tab's dot stays while points can be spent");
  g.save.xp = xpForLevel(2);
  assert.ok(g.notices.waiting("run-research"), "the next level-up");
});

test("the Research page's Training tab is dotted after a level-up until it shows", () => {
  const g = forest();
  g.save.xp = xpForLevel(1);
  assert.ok(g.notices.waiting("training"));
  g.notices.shown("research");
  assert.ok(g.notices.waiting("training"), "showing the Archives tab leaves it");
  assert.equal(g.notices.shown("training"), true);
  assert.equal(g.notices.waiting("training"), false);
  g.save.xp = xpForLevel(2);
  assert.ok(g.notices.waiting("training"));
});

test("a card new to the deck dots the Deck tab until the page shows, as does a lesson waiting", () => {
  const g = forest();
  g.save.upgrades.combatStance = 1;
  assert.equal(g.notices.waiting("deck"), false);
  g.save.upgrades.cardHeal = 1;
  assert.ok(g.notices.waiting("deck"));
  assert.equal(g.notices.shown("deck"), true);
  assert.equal(g.notices.waiting("deck"), false);
  g.save.tutorials.deck = false;
  assert.ok(g.notices.waiting("deck"), "the first lesson waits behind the tab");
});

test("showing a tree clears its dot and records it seen", () => {
  const g = forest();
  g.save.treeNotices.inspiration = true;
  g.save.tower.inspiration = 1;
  assert.ok(g.notices.waiting("inspiration") && g.notices.waiting("upgrades"));
  g.notices.shown("upgrades");
  assert.ok(g.notices.waiting("upgrades"), "opening the page on another tree leaves it");
  assert.equal(g.notices.shown("inspiration"), true);
  assert.equal(g.save.treeNotices.inspiration, false);
  assert.ok(!g.notices.waiting("inspiration"));
  g.save.tower.inspiration = 0;
  assert.ok(!g.notices.waiting("upgrades"));
  assert.equal(g.notices.shown("inspiration"), false);
});

test("the Archives lead to the Research tab from the Tower's forest, with its dot, then wait on their note on the Research page", () => {
  const g = forest();
  assert.notEqual(g.boardLesson, "research");
  g.save.upgrades.archives = 1;
  assert.equal(g.boardLesson, "research");
  assert.ok(g.notices.waiting("research"), "the Research tab wears a dot");
  assert.equal(g.archivesLesson, false);
  assert.equal(g.finishArchivesLesson(), false, "nothing to dismiss before the page opens");
  g.newRun({ seed: 1 });
  assert.notEqual(g.boardLesson, "research", "the forest's alone");
  g.newRun({ outside: true, seed: 1 });
  g.notices.shown("research");
  assert.notEqual(g.boardLesson, "research");
  assert.ok(!g.notices.waiting("research"));
  assert.ok(g.archivesLesson, "the note waits on the Research page");
  assert.ok(g.finishArchivesLesson());
  assert.ok(!g.archivesLesson && g.save.tutorials.archives, "done for good");
  const researched = defaults();
  researched.upgrades.archives = 1;
  researched.archives.history.push({ research: "researchSpeed", level: 1, at: 0 } as never);
  const decoded = new Game(decode(JSON.stringify(researched)));
  assert.ok(decoded.save.tutorials.research && decoded.save.tutorials.archives, "a save that has researched needs no lesson");
});

test("the first training points to spend lead to the Research tab in the forest, until the Training tab's note is dismissed", () => {
  const g = forest();
  assert.notEqual(g.boardLesson, "trainingPoints");
  assert.ok(!g.trainingLesson, "no note before any points are earned");
  assert.ok(!g.finishTrainingLesson());
  g.save.xp = xpForLevel(1);
  assert.equal(g.boardLesson, "trainingPoints");
  assert.ok(g.trainingLesson);
  g.newRun({ seed: 1 });
  assert.notEqual(g.boardLesson, "trainingPoints", "the forest's alone");
  g.newRun({ outside: true, seed: 1 });
  g.notices.shown("research");
  assert.equal(g.boardLesson, "trainingPoints", "opening Research leaves the lesson waiting");
  assert.ok(g.finishTrainingLesson());
  assert.ok(g.save.tutorials.training && !g.trainingLesson);
  assert.notEqual(g.boardLesson, "trainingPoints", "done for good");
});

test("the Codex button and the hamburger wear a dot while anything in the Codex does", () => {
  const g = forest();
  assert.equal(g.notices.waiting("codex"), false);
  g.save.tutorials.chamber = true;
  assert.ok(g.notices.waiting("codex") && g.notices.waiting("run-menu"), "the Story opened");
  noteShown(g.save.codex, "story", hintsRevealed(g.save), ["intro"]);
  assert.equal(g.notices.waiting("codex"), false);
  g.save.tower.tiersOpen = 2;
  assert.ok(g.notices.waiting("codex"), "a hint revealed");
  noteShown(g.save.codex, "hints", hintsRevealed(g.save));
  assert.ok(g.notices.waiting("codex"), "the hint still unread");
  noteHintRead(g.save.codex, "checkpointClears");
  assert.ok(!g.notices.waiting("codex") && !g.notices.waiting("run-menu"));
  g.save.settings.accessAll = true;
  assert.equal(g.notices.waiting("codex"), false, "no dots with Access to Everything");
});
