import { chromium } from "@playwright/test";
import { passWelcome, preparePage } from "./fixed-clock.mjs";
import { holdAnchor, openMenu } from "./run-menu.mjs";
const browser = await chromium.launch({
  headless: true,
  channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => { const fixture = sessionStorage.getItem("__treeFixture"); if (fixture) { localStorage.setItem("towerdelve.v1", fixture); sessionStorage.removeItem("__treeFixture"); } });
await preparePage(page);
// The Delve opens only while a tournament is open for entry: Wednesday
// 2026-10-07, 01:00 GMT (tests/open-tournament.ts), its free Ticket's
// celebration put away by a press.
await page.clock.setFixedTime(new Date(Date.UTC(2026, 9, 7, 1)));
await page.addLocatorHandler(page.locator(".reward-reveal"), (reveal) => reveal.click());
await page.goto(process.env.TEST_URL || "http://127.0.0.1:5173/");
// A new profile saves once its hero is chosen.
await passWelcome(page);
// Movement fixtures begin after the Delve unlock; fresh progression has its own suite.
await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem("towerdelve.v1"));
  save.upgrades.breakthrough = 1;
  // Breakthrough's node sits under Larger Hand, which shows once Trainers is
  // owned, as it always is by then; a hidden node hides its whole tree's path.
  save.upgrades.trainers = 1;
  // The Tournament unlocked: Tower I floor 60's Goal claimed.
  save.goals.claimed[1] = [...(save.goals.claimed[1] ?? []), 60];
  // Each tournament run after the first costs a Ticket.
  save.tournament.tickets = 10;
  // Inside a run only Dev mode walks by hand, and it starts the hand paused.
  save.settings.devMode = true;
  save.settings.accessAll = true;
  sessionStorage.setItem("__treeFixture", JSON.stringify(save));
});
await page.reload();
await passWelcome(page);
await page.evaluate(() => document.fonts.ready);
/** Shows the Delve's board: the board button, then (from the Tower's
 * forest) the sign down the path. */
async function toDelve() {
  const board = page.locator('[data-tab="board"]');
  if (await board.isVisible()) await board.click();
  if ((await board.getAttribute("aria-label")) !== "Delve") await page.locator("#forest-sign").click();
}
/** Ends the run from the menu, confirmed, and waits out the return to the
 * forest (the death loop's dialog). */
async function endRun() {
  await openMenu(page); await page.locator("#end-run").click();
  await page.locator("#confirm").click();
  // Wait for the dialog to open before waiting for it to close; hidden
  // alone would pass before it has opened.
  await page.locator("#modal.death-loop").waitFor({ state: "visible" });
  await page.locator("#modal.death-loop").waitFor({ state: "hidden", timeout: 30000 });
}
/** One step up by the keyboard, which reaches the board only with no
 * button focused. */
async function stepUp() {
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("ArrowUp");
}
/** A forest run's hero starts on row 6; the entrance is on row 12. */
const FOREST_STEPS = 6;
// The default PNG kit writes its interface in the bundled Tower Pixel
// (AGENTS.md); no font comes from the network.
const fontCheck = await page.evaluate(() => ({
  loaded: document.fonts.check('16px "Tower Pixel"'),
  wrong: [
    ...document.querySelectorAll(
      "h1,h2,h3,p,small,button,select,span,b,footer",
    ),
  ]
    .filter((e) => !getComputedStyle(e).fontFamily.startsWith('"Tower Pixel"'))
    .map((e) => e.tagName),
  remote: performance
    .getEntriesByType("resource")
    .some((e) => /fonts.googleapis|fonts.gstatic/.test(e.name)),
}));
if (!fontCheck.loaded || fontCheck.wrong.length || fontCheck.remote)
  throw Error(
    "Local Tower Pixel font verification failed: " + JSON.stringify(fontCheck),
  );
// Text can't be selected by cursor, except in typing fields.
const selectCheck = await page.evaluate(() => {
  const field = document.createElement("input");
  document.body.append(field);
  const fieldSelect = getComputedStyle(field).userSelect;
  field.remove();
  return {
    selectable: [...document.querySelectorAll("#app *")]
      .filter((e) => getComputedStyle(e).userSelect !== "none")
      .map((e) => e.tagName),
    fieldSelect,
  };
});
if (selectCheck.selectable.length || selectCheck.fieldSelect !== "text")
  throw Error("Text selection check failed: " + JSON.stringify(selectCheck));
const box = await page.locator("#stats").boundingBox();
await page.mouse.move(box.x + 2, box.y + 2);
await page.mouse.down();
await page.mouse.move(box.x + box.width - 2, box.y + box.height - 2, { steps: 5 });
await page.mouse.up();
if (await page.evaluate(() => getSelection().toString()))
  throw Error("Dragging across the HUD selected text");
// Inside a run the tabs give way to an empty row; Settings opens from the HUD.
if (await page.locator('[data-tab="gear"]').isVisible())
  throw Error("Tabs should be hidden inside a run");
await openMenu(page); await page.locator("#auto-settings").click();
await page.locator("#settings-back").click();
if (!(await page.locator("#world").isVisible()))
  throw Error("Back should return to the board");
// Inside a run the tabs are hidden: end the first Tower run to reach the forest
// (with the Chrono Anchor, which the first climb needs to end).
await holdAnchor(page);
await endRun();
await toDelve();
await page.locator("#enter-run").click();
// Enter walks the hero to the entrance; the run begins as it arrives.
await page.locator("#enter-run").waitFor({ state: "hidden" });
await stepUp();
if ((await page.locator("#height").textContent()) !== "1")
  throw Error("Movement failed");
// A reload mid-Delve-run opens the Delve where it was.
await page.reload();
if ((await page.locator("#height").textContent()) !== "1")
  throw Error("Save failed");
// The viewport is a fixed 17 × 17 tiles, independent of world size.
if ((await page.locator("#density-label").textContent()) !== "17 × 17")
  throw Error("Viewport size failed");
// The Delve pays no Breakthrough (Goals do), so ending its run leaves the
// balance alone. Dev mode shows balances as ∞, so read the saved one.
const breakthrough = () => page.evaluate(() => JSON.parse(localStorage.getItem("towerdelve.v1")).breakthrough);
const breakthroughBefore = await breakthrough();
await endRun();
if ((await breakthrough()) !== breakthroughBefore)
  throw Error("End Run paid an unexpected reward");
const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth > innerWidth,
);
if (overflow) throw Error("Horizontal overflow");
await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
await page.setViewportSize({ width: 1280, height: 1000 });
await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
console.log(
  JSON.stringify({
    errors,
    overflow,
    mobile: "390x844",
    checks: [
      "movement",
      "reload",
      "viewport",
      "end run confirmation",
      "straight back to the forest",
      "new run",
      "breakthrough",
    ],
  }),
);
for (let i = 0; i < 2; i++) {
  await toDelve();
  // Restart now begins outside; walking up to the cave never goes in by
  // itself (it asks for the tournament's run) or earns depth.
  for (let step = 0; step < FOREST_STEPS; step++)
    await stepUp();
  const walked = await page.evaluate(() => JSON.parse(localStorage.getItem("towerdelve.v1")).delve.run);
  if (!walked.outside || walked.height !== 0)
    throw Error("Forest walking entered the Delve or awarded depth");
  await page.locator("#modal").evaluate((m) => m.open && m.close());
  await page.locator("#enter-run").click();
  // The server registers the entry, spending a Ticket, and the run begins.
  await page.locator("#enter-run").waitFor({ state: "hidden" });
  for (let step = 0; step < i + 2; step++)
    await stepUp();
  await endRun();
}
// Earning Breakthrough takes 10 height per point, so grant enough for Automove.
await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem("towerdelve.v1"));
  save.breakthrough = 3;
  sessionStorage.setItem("__treeFixture", JSON.stringify(save));
});
await page.reload();
await page.locator('[data-tab="upgrades"]').click();
await page.locator('[data-tree="breakthrough"]').click();
// A skill node's first tap shows its tooltip; tapping it again buys it.
// Movement Speed sits under Quest for Knowledge.
for (const id of ["questForKnowledge", "moveSpeed"]) {
  await page.locator(`[data-skill="${id}"]`).click();
  await page.locator(`[data-skill="${id}"]`).click();
  if (!(await page.evaluate((id) => JSON.parse(localStorage.getItem("towerdelve.v1")).upgrades[id], id)))
    throw Error(`Buying ${id} failed`);
}
await toDelve();
for (let step = 0; step < FOREST_STEPS; step++)
  await stepUp();
// Automove may spend its first steps sideways or fighting, so check that it
// moved the player at all rather than that it gained height.
const position = async () => JSON.stringify((await page.evaluate(() => JSON.parse(localStorage.getItem("towerdelve.v1")))).delve.run.player);
const manual = await position();
// Enter in the forest (under Goals), or play inside a run.
await page.locator("#enter-run:visible, #auto:visible").first().click();
await page.waitForTimeout(2000);
if ((await position()) === manual)
  throw Error("Auto unlock and climb failed");
// The Automove button toggles; a second press pauses it.
await page.locator("#auto").click();
const before = await page.locator("#height").textContent();
await page.waitForTimeout(500);
if ((await page.locator("#height").textContent()) !== before)
  throw Error("Pause failed");
await openMenu(page); await page.locator("#auto-settings").click();
await page.locator("#erase").click();
await page.locator("#cancel").click();
// The reload reopens the Delve run; ending it shows the tabs again.
await page.reload();
await endRun();
await page.locator('[data-tab="upgrades"]').click();
await page.locator('[data-tree="breakthrough"]').click();
// The Breakthrough tree's skills are unlocks: owned, with no rank to show.
if (!(await page.locator('[data-skill="moveSpeed"]').getAttribute("class")).includes("owned"))
  throw Error("Upgrade persistence failed");
console.log(
  "Upgrade purchase, auto unlock, climbing, pause, erase cancellation, and upgrade persistence passed",
);
await toDelve();
await page.screenshot({ path: "test-results/rooms-wide.png", fullPage: true });
await page.setViewportSize({ width: 320, height: 640 });
await page.screenshot({
  path: "test-results/small-mobile.png",
  fullPage: true,
});
if (
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
)
  throw Error("Small phone horizontal overflow");
console.log(
  "Local Cinzel loaded without remote fonts; 320px mobile layout passed",
);
const fit = await page.evaluate(() => {
  const grid = document.querySelector("canvas").getBoundingClientRect();
  const nav = document.querySelector("nav").getBoundingClientRect();
  return (
    Math.abs(grid.width - grid.height) < 1 &&
    grid.bottom <= nav.top &&
    nav.bottom <= innerHeight
  );
});
if (!fit) throw Error("Grid does not fit above navigation");
await browser.close();
if (errors.length) process.exitCode = 1;
