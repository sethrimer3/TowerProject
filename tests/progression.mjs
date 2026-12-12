import { chromium } from '@playwright/test';
import { passWelcome, preparePage } from "./fixed-clock.mjs";
import { holdAnchor } from "./run-menu.mjs";
import assert from 'node:assert/strict';
const browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => { const fixture = sessionStorage.getItem('hudFixture'); if (fixture) { localStorage.setItem('towerdelve.v1', fixture); sessionStorage.removeItem('hudFixture'); } });
await preparePage(page);
// The Delve opens only while a tournament is open for entry: Wednesday
// 2026-10-07, 01:00 GMT (tests/open-tournament.ts), its free Ticket's
// celebration put away by a press.
await page.clock.setFixedTime(new Date(Date.UTC(2026, 9, 7, 1)));
await page.addLocatorHandler(page.locator('.reward-reveal'), (reveal) => reveal.click());
await page.goto(process.env.TEST_URL || 'http://127.0.0.1:5173/');
await passWelcome(page);
// The first climb ends only with the Chrono Anchor (src/divine.ts).
await holdAnchor(page);
const shown = (selector) => page.locator(selector).isVisible();

// A new game starts inside its first Tower run. The left rail holds the
// purse: Gems, Gold, then Silver.
assert.equal(await page.locator('.tower-heading').isVisible(), false);
assert.deepEqual(await page.locator('.hud-controls .purse > span:visible').evaluateAll((s) => s.map((e) => e.className)), ['gem-stat', 'gold-stat', 'silver-stat']);
// Inside a run the hamburger stands in Settings' place, the Shop under it;
// Settings, Research and End Run wait in its menu (End Run shows in the height
// column too only while no card can act).
assert.equal(await shown('#run-menu-toggle'), true);
assert.equal(await shown('#auto-settings'), false);
assert.equal(await shown('#end-run'), false);
assert.equal(await shown('#stuck-end-run'), false);
assert.equal(await shown('#section-pick'), false);
assert.equal(await shown('#enter-run'), false);
assert.equal(await shown('#run-research'), false);
assert.equal(await shown('#run-shop'), true);
// The Gem ad's button shows its reward over the word Claim.
const gemAd = page.locator('#gem-ad');
const adGems = (await gemAd.getAttribute('aria-label')).match(/^Claim (\d+) Gems$/)?.[1];
assert.ok(adGems, 'the Gem ad names its reward');
assert.equal(await gemAd.innerText(), `${adGems}\nCLAIM`);
await page.locator('#run-menu-toggle').click();
assert.equal(await shown('#auto-settings'), true);
// Research waits until the hero has levelled up or Trainers is owned.
assert.equal(await shown('#run-research'), false);
await page.getByRole('button', { name: 'End current climb', exact: true }).click();
assert.match(await page.locator('#modal').innerText(), /End this climb\?/);
await page.locator('#confirm').click();
// The climb ends once the return to the forest has played.
await page.locator('#modal.death-loop').waitFor({ state: 'visible' });
await page.locator('#modal.death-loop').waitFor({ state: 'hidden', timeout: 30000 });

// In the forest Goals and Enter take End Run's place; Settings and
// Missions wait in the hamburger's menu, and Research is a tab.
assert.equal(await shown('#end-run'), false);
assert.equal(await shown('#run-menu-toggle'), true);
assert.equal(await shown('#auto-settings'), false);
await page.locator('#run-menu-toggle').click();
assert.equal(await shown('#auto-settings'), true);
assert.equal(await shown('#missions-button'), true);
assert.equal(await shown('#end-run'), false);
await page.locator('#run-menu-toggle').click();
assert.equal(await page.getByRole('button', { name: 'Goals', exact: true }).isVisible(), true);
assert.equal(await shown('#enter-run'), true);
assert.equal(await shown('#run-research'), false);
assert.equal(await shown('#run-shop'), false);

// With the Delve open (the Tournament unlocked by Tower I floor 60's Goal),
// the sign leads to its forest, whose second button is To Tower, back up the
// path, and a Delve run's End Run names it.
await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem('towerdelve.v1'));
  save.upgrades.breakthrough = 1;
  save.tutorials.enter = true;
  save.tutorials.story = true;
  save.goals.claimed[1] = [...(save.goals.claimed[1] ?? []), 60];
  sessionStorage.setItem('hudFixture', JSON.stringify(save));
});
await page.reload();
await page.locator('#forest-sign').click();
assert.equal(await page.getByRole('button', { name: 'To Tower: back up the path to the Tower', exact: true }).isVisible(), true);
await page.locator('#enter-run').click();
// Enter walks the hero to the entrance; the run begins as it arrives.
await page.locator('#enter-run').waitFor({ state: 'hidden' });
await page.locator('#run-menu-toggle').click();
await page.getByRole('button', { name: 'End current delve', exact: true }).click();
assert.match(await page.locator('#modal').innerText(), /End this delve\?/);
await page.locator('#cancel').click();
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
assert.deepEqual(errors, []); await browser.close(); console.log('Purse, height-column buttons in and out of a run, and mode-specific HUD checks passed at 390px.');
