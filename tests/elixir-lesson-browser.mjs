// The elixir lesson and the All Gold Bonuses box: the first climb entered
// with a Traveler's elixir owned shows the note and a hand under the
// elixir's button, the hero held, until the note is tapped; and the box
// keeps a margin above and below on a short screen, its list scrolling.
// At phone and desktop widths.
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import { preparePage } from "./fixed-clock.mjs";
const server = await createServer({ server: { host: "127.0.0.1", port: 5198 }, logLevel: "error" });
await server.listen();
const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || ["/usr/bin/chromium", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const browser = await chromium.launch({ headless: true, executablePath, channel: executablePath ? undefined : process.env.PLAYWRIGHT_CHANNEL ?? "msedge" });
mkdirSync("test-results/elixir-lesson", { recursive: true });
try {
  for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["short", { width: 390, height: 300 }], ["desktop", { width: 1280, height: 800 }]]) {
    const page = await browser.newPage({ viewport });
    await preparePage(page);
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      const fixture = sessionStorage.getItem("__elixirFixture");
      if (fixture) { localStorage.setItem("towerdelve.v1", fixture); sessionStorage.removeItem("__elixirFixture"); }
    });
    await page.goto(server.resolvedUrls.local[0]); await page.locator("#hp").waitFor();
    await page.evaluate(async () => {
      const { defaults } = await import("/src/save/save.ts"); const { Game } = await import("/src/state.ts");
      const s = defaults(); Object.keys(s.tutorials).forEach((k) => s.tutorials[k] = true);
      s.tutorials.elixir = false;
      s.speedTaught = 99;
      Object.assign(s.upgrades, { cardDoorKey: 1, cardEnemy: 1, autoClimb: 1, elixirProvision: 1 });
      s.provisions.heal = 1;
      Object.assign(s.settings, { reduceMotion: true, transition: "instant", weatherSound: false });
      const g = new Game(s); g.newRun({ seed: 7, outside: true });
      sessionStorage.setItem("__elixirFixture", JSON.stringify(g.save));
    });
    await page.reload(); await page.locator("#hp").waitFor();
    assert.equal(await page.locator('.board-tip[data-lesson="elixir"]').count(), 0, "not in the forest");
    await page.locator("#enter-run").click();
    const note = page.locator('.board-tip[data-lesson="elixir"]');
    await note.waitFor();
    assert.match(await note.innerText(), /You have 1 elixir to use each climb\.\s*Tap it to restore your HP\./);
    const hand = await page.locator("#heal-stat .forest-pointer.elixir").boundingBox(), button = await page.locator("#heal-stat").boundingBox();
    assert.ok(hand && hand.width > 10 && hand.y >= button.y + button.height - 4, "the hand shows, under the elixir");
    const at = await page.evaluate(() => document.querySelector("#floor")?.textContent);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `test-results/elixir-lesson/${name}-lesson.png` });
    assert.equal(await page.evaluate(() => document.querySelector("#floor")?.textContent), at, "the hero holds still");
    await note.click();
    await note.waitFor({ state: "detached" });
    assert.equal(await page.locator(".forest-pointer.elixir").count(), 0, "tapping the note takes the hand away");
    // The All Gold Bonuses box fits the screen with a margin, its list scrolling.
    await page.locator("#gold-bonus").click();
    const box = await page.locator(".gold-bonus-box").boundingBox();
    assert.ok(box.y >= 30 && box.y + box.height <= viewport.height - 30, `the box keeps a margin (${box.y}, ${box.height})`);
    const list = await page.locator(".gold-bonus-box ul").evaluate((e) => ({ scroll: e.scrollHeight, client: e.clientHeight, overflow: getComputedStyle(e).overflowY }));
    assert.equal(list.overflow, "auto");
    if (name === "short") assert.ok(list.scroll > list.client, "on a short screen the list scrolls");
    await page.screenshot({ path: `test-results/elixir-lesson/${name}-gold.png` });
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("elixir lesson ok");
} finally {
  await browser.close();
  await server.close();
}
