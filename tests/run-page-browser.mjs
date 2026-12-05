// A page opened from the menu inside a run fills the screen: the hand and
// the Training bar below it hide while the page shows, and come back with
// the board. At phone, landscape and desktop sizes.
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import { preparePage } from "./fixed-clock.mjs";
const server = await createServer({ server: { host: "127.0.0.1", port: 5199 }, logLevel: "error" });
await server.listen();
const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || ["/usr/bin/chromium", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const browser = await chromium.launch({ headless: true, executablePath, channel: executablePath ? undefined : process.env.PLAYWRIGHT_CHANNEL ?? "msedge" });
mkdirSync("test-results/run-page", { recursive: true });
const shown = (page, sel) => page.locator(sel).evaluate((e) => getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0);
try {
  for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["landscape", { width: 844, height: 390 }], ["desktop", { width: 1280, height: 800 }]]) {
    const page = await browser.newPage({ viewport });
    await preparePage(page);
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      const fixture = sessionStorage.getItem("__runPageFixture");
      if (fixture) { localStorage.setItem("towerdelve.v1", fixture); sessionStorage.removeItem("__runPageFixture"); }
    });
    await page.goto(server.resolvedUrls.local[0]); await page.locator("#hp").waitFor();
    await page.evaluate(async () => {
      const { defaults } = await import("/src/save/save.ts"); const { Game } = await import("/src/state.ts");
      const s = defaults(); Object.keys(s.tutorials).forEach((k) => s.tutorials[k] = true);
      s.speedTaught = 99;
      Object.assign(s.upgrades, { cardDoorKey: 1, cardEnemy: 1, autoClimb: 1, onTheJob: 1 });
      Object.assign(s.settings, { reduceMotion: true, transition: "instant", weatherSound: false });
      const g = new Game(s); g.newRun({ seed: 7, outside: true });
      sessionStorage.setItem("__runPageFixture", JSON.stringify(g.save));
    });
    await page.reload(); await page.locator("#hp").waitFor();
    await page.locator("#enter-run").click();
    await page.locator("nav.in-run").waitFor();
    await page.waitForTimeout(300);
    assert.ok(await shown(page, "nav"), "the hand shows on the board");
    assert.ok(await shown(page, "#training-bar"), "the Training bar shows on the board");
    await page.locator("#run-menu-toggle").click();
    await page.locator("#auto-settings").click();
    await page.locator("#settings.active").waitFor();
    assert.ok(!(await shown(page, "nav")), "the hand hides on a page");
    assert.ok(!(await shown(page, "#training-bar")), "the Training bar hides on a page");
    const settings = await page.locator("#settings").boundingBox();
    assert.ok(settings.y + settings.height >= viewport.height - 40, `the page reaches the screen's foot (${settings.y + settings.height} of ${viewport.height})`);
    await page.screenshot({ path: `test-results/run-page/${name}-settings.png` });
    await page.locator("#settings-back").click();
    await page.locator("#board.active").waitFor();
    assert.ok(await shown(page, "nav"), "the hand comes back with the board");
    assert.ok(await shown(page, "#training-bar"), "the Training bar comes back with the board");
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("run page ok");
} finally {
  await browser.close();
  await server.close();
}
