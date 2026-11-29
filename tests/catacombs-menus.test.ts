// The Catacomb screen's menus (ui/catacomb-menus.ts): the Skills boxes, the
// Spirit upgrades, the abilities, and the stats table (catacombs/summary.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { catacombStatRows, defaultCatacombs, enterCatacomb, mxpForLevel, skillLines } from "../src/catacombs/index.ts";
import { abilitiesHtml, menuPanelHtml, skillBoxHtml, spiritUpgradesHtml, upgradeHtml } from "../src/ui/catacomb-menus.ts";
import { seedAll } from "./catacombs-seed.ts";

test("a skill's lines: each effect, a point's worth and the total", () => {
  assert.deepEqual(skillLines("might", 17).map((l) => [l.name, l.per, l.total, l.percent]),
    [["MAtk", 1, 17, false], ["MAtk", 1, 17, true], ["MCrit factor", 3, 51, true]]);
  assert.deepEqual(skillLines("fortune", 3).map((l) => l.total), [6, 0.6, 1.5]);
});

test("a closed box shows its name and points of its cap; an open one its buttons, each off when it can't be pressed", () => {
  const c = defaultCatacombs();
  c.mxp = mxpForLevel(3);
  c.points.focus = 2;
  const closed = skillBoxHtml(c, "focus", false);
  assert.match(closed, /Focus<\/b><small>2\/25</);
  assert.doesNotMatch(closed, /catacomb-point/);
  const open = skillBoxHtml(c, "focus", true);
  assert.match(open, /MXP gain \+5% <b>\(\+10%\)<\/b>/);
  assert.match(open, /MXP Drop chance \+0.3% <b>\(\+0.6%\)<\/b>/);
  assert.doesNotMatch(open, /a point ·/, "compact: no \"a point\"");
  assert.match(open, /data-delta="-1" aria-label="Take a point from Focus">/, "a point to take back");
  assert.match(open, /data-delta="1" aria-label="Put a point in Focus" disabled>/, "no point free");
  c.points.focus = 0;
  const none = skillBoxHtml(c, "focus", true);
  assert.match(none, /Take a point from Focus" disabled>/);
  assert.match(none, /<li>MXP gain \+5%<\/li>/, "no total without a point in");
  // A full skill takes no more.
  c.mxp = mxpForLevel(40);
  c.points.focus = 25;
  assert.match(skillBoxHtml(c, "focus", true), /Put a point in Focus" disabled>/);
});

test("the Skills panel lists every skill and the points free; Spirit sells its upgrades; the rest say what they will do", () => {
  const c = defaultCatacombs();
  c.mxp = mxpForLevel(4);
  const skills = menuPanelHtml(c, "skills", null);
  for (const name of ["Might", "Weaving", "Resonance", "Focus", "Fortune"]) assert.match(skills, new RegExp(name));
  assert.match(skills, /3 free/);
  assert.match(skills, /id="catacomb-stats-table"/);
  c.ingots.iron = 4;
  assert.match(menuPanelHtml(c, "forge", null), /Iron 4[\s\S]*catacomb-cards[\s\S]*Ingots to upgrade the Blacksmith's forge/);
  // Every menu's cards sit in one row that scrolls sideways.
  for (const m of ["skills", "spirit", "forge", "academy"] as const) assert.match(menuPanelHtml(c, m, null), /<div class="catacomb-cards" role="list">/);
  const spirit = menuPanelHtml(c, "spirit", null);
  assert.match(spirit, /No Spirit yet/);
  assert.match(spirit, /Unlock Ability[\s\S]*MHP \+10[\s\S]*Magic ATK \+1/);
  assert.match(menuPanelHtml(c, "academy", null), /boosts outside the Catacombs/);
});

test("Spirit's cards: the open ones, then the next hall's locked ones, then Reveal More while more wait", () => {
  const c = defaultCatacombs();
  const cards = () => [...spiritUpgradesHtml(c).matchAll(/data-(?:upgrade|locked)="(\w+)"|(reveal-more)/g)].map((m) => m[1] ?? m[2]).filter((v, i, a) => a.indexOf(v) === i);
  assert.deepEqual(cards(), ["unlock", "mhp", "matk", "pierce", "reveal-more"]);
  assert.match(spiritUpgradesHtml(c), /data-locked="pierce"[\s\S]*Unlocks at Hall 5<\/span>[\s\S]*Reveal More With Next Unlock/);
  assert.doesNotMatch(spiritUpgradesHtml(c), /data-locked="pierce"[^]*?<button/, "a locked card has no button");
  c.best[1] = 20;
  assert.deepEqual(cards(), ["unlock", "mhp", "matk", "pierce", "mxp", "crit", "vitality", "matk2", "reveal-more"]);
  c.best[2] = 23;
  assert.deepEqual(cards(), ["unlock", "mhp", "matk", "pierce", "mxp", "crit", "vitality", "matk2", "loot", "surge"], "the last locked card, with none past it");
  c.best[2] = 25;
  assert.doesNotMatch(spiritUpgradesHtml(c), /locked/);
  // Hide Maxed: only once an upgrade is maxed; on, the maxed cards go.
  assert.doesNotMatch(spiritUpgradesHtml(c), /Hide Maxed/);
  c.upgrades.unlock = 5;
  assert.match(spiritUpgradesHtml(c), /<input type="checkbox" data-hide-maxed> Hide Maxed/);
  assert.ok(cards().includes("unlock"));
  c.hideMaxed = true;
  assert.match(spiritUpgradesHtml(c), /data-hide-maxed checked/);
  assert.ok(!cards().includes("unlock") && cards().includes("mhp"));
});

test("a Spirit upgrade shows its level and price, off while short, MAX once maxed", () => {
  const c = defaultCatacombs();
  assert.match(upgradeHtml(c, "unlock"), /0\/5[\s\S]*aria-label="Buy Unlock Ability for 10 Common Spirit" disabled>.*spirit-common.*<b>10</);
  c.spirit.common = 10;
  assert.doesNotMatch(upgradeHtml(c, "unlock"), /disabled/);
  c.upgrades.matk = 25;
  assert.match(upgradeHtml(c, "matk"), /25\/25[\s\S]*disabled>MAX/);
});

test("abilities show once unlocked: Auto over each, Ready or the turns left under it", () => {
  const c = defaultCatacombs();
  seedAll(c, 1);
  enterCatacomb(c, 1);
  c.upgrades.unlock = 1;
  assert.equal(abilitiesHtml(c), "", "Spirit Potion takes no slot");
  c.upgrades.unlock = 4;
  c.abilities.rush = { charges: 0, cooldown: 42, auto: true };
  const html = abilitiesHtml(c);
  assert.match(html, /data-auto="surge" aria-pressed="false"[\s\S]*Spell Surge<\/button><small class="catacomb-cooldown">Ready/);
  assert.match(html, /data-auto="rush" aria-pressed="true"[\s\S]*aria-label="Cast Renewing Rush" disabled>Renewing Rush<\/button><small class="catacomb-cooldown">42/);
  assert.doesNotMatch(html, /Arcane Barrage/);
});

test("the stats table: the Magician, the drops, the run, Lore and every Spirit and Ingot", () => {
  const c = defaultCatacombs();
  seedAll(c, 3);
  enterCatacomb(c, 3);
  c.mxp = mxpForLevel(2) + 10;
  c.points.fortune = 1;
  c.spirit.rare = 5;
  const rows = Object.fromEntries(catacombStatRows(c, 41.7));
  assert.equal(rows["MAtk"], "10");
  assert.equal(rows["MHP"], "1,000 / 1,000");
  assert.equal(rows["MCrit chance"], "2%");
  assert.equal(rows["MCrit factor"], "×1.5");
  assert.equal(rows["MXP Drop chance"], "0.2%: ×3 to ×5 MXP from this undead");
  assert.equal(rows["Speed Drop chance"], "0.2%: +10 to +110 attacks at ×2 attack speed");
  assert.equal(rows["Gold Crosshair chance"], "0.5%: ×3 damage");
  assert.equal(rows["Magic level"], "2");
  assert.equal(rows["MXP to next level"], "10 / 288");
  assert.equal(rows["Max hall reached"], "1");
  assert.equal(rows["Loot Drop chance"], "0.2%: ×2 to ×5 Spirit from this undead");
  c.upgrades.loot = 1;
  assert.equal(Object.fromEntries(catacombStatRows(c, 0))["Loot Drop chance"], "0.2%: ×2.3 to ×5.3 Spirit from this undead");
  assert.equal(rows["Magic skill points"], "0 free of 1");
  assert.equal(rows["Catacomb"], "III");
  assert.equal(rows["Hall"], "1");
  assert.equal(rows["Lore bonus"], "×3.1");
  assert.equal(rows["Lore"], "41");
  assert.equal(rows["Rare Spirit"], "5");
  assert.equal(rows["Ancestral Spirit"], "0");
  assert.equal(rows["Nickel Ingots"], "0");
});
