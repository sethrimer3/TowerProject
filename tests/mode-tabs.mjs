import { chromium, expect } from "@playwright/test";
import {mkdirSync} from "node:fs";
import { preparePage } from "./fixed-clock.mjs";
import assert from "node:assert/strict";
import { holdAnchor, openMenu } from "./run-menu.mjs";

const browser = await chromium.launch({
  headless: true,
  channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
});
try {
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
});

const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.addInitScript(() => {
  const fixture = sessionStorage.getItem("__testFixture");
  if (fixture) {
    localStorage.setItem("towerdelve.v1", fixture);
  }
});

const url = process.env.TEST_URL || "http://127.0.0.1:5173/";
await preparePage(page);
// The forest sign shows only while a tournament is open for entry: Wednesday
// 2026-10-07, 01:00 GMT (tests/open-tournament.ts), its free Ticket's
// celebration put away by a press.
await page.clock.setFixedTime(new Date(Date.UTC(2026, 9, 7, 1)));
await page.addLocatorHandler(page.locator(".reward-reveal"), (reveal) => reveal.click());
await page.goto(url);
await expect(page.locator("#world")).toBeVisible({timeout:30000});

// 0. A fresh game starts inside a Tower run, where the tabs are hidden but
// keep their row; ending the run returns to the forest and shows them.
assert.equal(await page.locator('[data-tab="board"]').isVisible(), false, "Tabs should be hidden inside a run");
assert.ok((await page.locator("nav").boundingBox()).height > 40, "The tab row should keep its space inside a run");
// The first climb ends only with the Chrono Anchor (src/divine.ts).
await holdAnchor(page);
await openMenu(page); await page.locator("#end-run").click();
await page.locator("#confirm").click();
// The run ends once the return to the forest has played.
await page.locator("#modal.death-loop").waitFor({ state: "visible" });
await page.locator("#modal.death-loop").waitFor({ state: "hidden", timeout: 30000 });

// 1. Fresh start: one board button (the Tower's), no Delve sign, and the
// Deck and Gear tabs hidden until their skills are owned, Research until a
// level or Trainers.
assert.equal(await page.locator('[data-tab="board"]').getAttribute("aria-label"), "Tower", "The board button should be the Tower's");
assert.equal(await page.locator("#forest-sign").isVisible(), false, "The forest sign should be hidden until the Delve is open");
for (const tab of ["deck", "gear", "research"])
  assert.equal(await page.locator(`[data-tab="${tab}"]`).isVisible(), false, `${tab} tab should be hidden when not unlocked`);
for (const tab of ["board", "upgrades", "shop"])
  assert.equal(await page.locator(`[data-tab="${tab}"]`).isVisible(), true, `${tab} tab should be visible`);
// The tab bar is icons only: no words in its buttons.
assert.equal((await page.locator("nav > button").allInnerTexts()).join("").trim(), "", "Tabs should show icons, not words");

// Check overflow on mobile
for (const width of [390, 320]) {
  await page.setViewportSize({ width, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(overflow, false, `Fresh tabs should not overflow at ${width}px`);
}

// 2. Unlock the Tournament (Tower I floor 60's Goal), and with it the Delve:
// the forest's sign appears.
await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem("towerdelve.v1") || "{}");
  save.upgrades = save.upgrades || {};
  save.upgrades.breakthrough = 1;
  save.goals.claimed[1] = [...(save.goals.claimed[1] ?? []), 60];
  sessionStorage.setItem("__testFixture", JSON.stringify(save));
});
await page.reload();
await expect(page.locator("#world")).toBeVisible({timeout:30000});

const delveVisibleUnlocked = await page.locator("#forest-sign").isVisible();
await expect(page.locator('[data-tab="defend"]')).toHaveCount(0);
assert.equal(delveVisibleUnlocked, true, "The forest sign should show once the Delve is unlocked");

// Short desktop/browser windows use the compact board layout. The playfield
// must retain a real square row after the status and controls move into it.
await page.setViewportSize({ width: 800, height: 600 });
for (const mode of ["tower", "delve"]) {
  // The sign leads from the Tower's forest to the Delve's, and the board button follows.
  if (mode === "delve") await page.locator("#forest-sign").click();
  assert.equal(await page.locator('[data-tab="board"]').getAttribute("aria-label"), mode === "tower" ? "Tower" : "Delve");
  const world = await page.locator("#world").boundingBox();
  assert.ok(world && world.width > 0 && world.height > 0, `${mode} viewport should not collapse in a short window`);
  assert.ok(Math.abs(world.width - world.height) < 1, `${mode} viewport should remain square in a short window`);
}

// Check overflow with Delve unlocked
for (const width of [390, 320]) {
  await page.setViewportSize({ width, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(overflow, false, `Tabs with Delve unlocked should not overflow at ${width}px`);
}

// 3. Unlock AN ENDURING LEGACY: the additional skill tree opens
await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem("towerdelve.v1") || "{}");
  save.upgrades = save.upgrades || {};
  save.upgrades.legacy = 1;
  sessionStorage.setItem("__testFixture", JSON.stringify(save));
});
await page.reload();
await expect(page.locator("#world")).toBeVisible({timeout:30000});

const delveVisibleBoth = await page.locator("#forest-sign").isVisible();
await expect(page.locator('[data-tab="defend"]')).toHaveCount(0);
assert.equal(delveVisibleBoth, true, "The forest sign should still show");

for (const width of [390, 320]) {
  await page.setViewportSize({ width, height: 844 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(overflow, false, `Every tab should not overflow at ${width}px`);
}


// Dev mode also has no retired page, debug hook or saved city.
await page.evaluate(()=> {
  const save=JSON.parse(localStorage.getItem("towerdelve.v1"));
  save.settings.devMode=true;
  save.settings.accessAll=true;
  save.defend={seed:99,bestWave:100};save.materials={ironBar:80};
  sessionStorage.setItem("__testFixture",JSON.stringify(save));
});
await page.reload();
await expect(page.locator("#world")).toBeVisible({timeout:30000});
await expect(page.locator('[data-tab="defend"], #defend')).toHaveCount(0);
assert.equal(await page.evaluate(()=>"defendDebug" in window),false);
await expect(page.locator('[data-tab="board"]')).toBeVisible();

mkdirSync("test-results/removed-defend",{recursive:true});
for(const width of [320,1024]) {
  await page.setViewportSize({width,height:844});
  await expect(page.locator("nav [data-tab]")).toHaveCount(6);
  await page.locator(".shell").screenshot({path:`test-results/removed-defend/forest-${width}.png`});
}

// Clean up fixture from sessionStorage
await page.evaluate(() => sessionStorage.removeItem("__testFixture"));

assert.deepEqual(errors, []);
console.log("All mode-tabs browser checks passed, including removal in Legacy/Dev mode and old-save compatibility.");
} finally {await browser.close();}
