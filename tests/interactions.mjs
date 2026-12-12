import { chromium, expect } from "@playwright/test";
import { preparePage } from "./fixed-clock.mjs";
import { holdAnchor, openMenu } from "./run-menu.mjs";
const browser = await chromium.launch({
  headless: true,
  channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } }),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  const fixture = sessionStorage.getItem("__fixture");
  if (fixture) {
    localStorage.setItem("towerdelve.v1", fixture);
    sessionStorage.removeItem("__fixture");
  }
});
await preparePage(page);
// The Delve opens only while a tournament is open for entry: Wednesday
// 2026-10-07, 01:00 GMT (tests/open-tournament.ts), its free Ticket's
// celebration put away by a press.
await page.clock.setFixedTime(new Date(Date.UTC(2026, 9, 7, 1)));
await page.addLocatorHandler(page.locator(".reward-reveal"), (reveal) => reveal.click());
await page.goto(process.env.TEST_URL || "http://127.0.0.1:5173/");
// Inside a run the tabs are hidden: end the first Tower run to reach the forest
// (with the Chrono Anchor, which the first climb needs to end), once the
// return to the forest has played.
await holdAnchor(page);
await openMenu(page); await page.locator("#end-run").click();
await page.locator("#confirm").click();
await page.locator("#modal.death-loop").waitFor({ state: "visible" });
await page.locator("#modal.death-loop").waitFor({ state: "hidden", timeout: 30000 });

const saved = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("towerdelve.v1")));
const player = async () => (await saved()).delve.run.player;
/** Rewrites the save with `edit(save, arg)` in the page and reloads into Delve. */
async function fixture(edit, arg = null) {
  await page.evaluate(([body, arg]) => {
    const s = JSON.parse(localStorage.getItem("towerdelve.v1"));
    // Inside a run only Dev mode walks by hand, and it starts the hand paused.
    s.settings.devMode = true;
    s.settings.accessAll = true;
    new Function("s", "arg", body)(s, arg);
    sessionStorage.setItem("__fixture", JSON.stringify(s));
  }, [`(${edit})(s, arg)`, arg]);
  // A Delve run inside opens where it was; a forest shows the board too.
  await page.reload();
  await expect(page.locator("#world")).toBeVisible();
}
/** Walks to a tile by tapping it twice (inside a run the first tap
 * previews it), mapped through the Delve camera: a 17-tile view on a
 * 30-wide world, centred on the player and clamped to the edges. */
async function tap(x, y) {
  await page.waitForTimeout(250);
  const p = await player(),
    n = 17,
    left = Math.max(0, Math.min(30 - n, p.x - Math.floor(n / 2))),
    bottom = Math.max(0, p.y - Math.floor(n / 2));
  const box = await page.locator("#world").boundingBox();
  for (let i = 0; i < 2; i++)
    await page.mouse.click(
      box.x + ((x - left + 0.5) * box.width) / n,
      box.y + ((n - 0.5 - y + bottom) * box.width) / n,
    );
}
async function swipe(dx, dy) {
  const b = await page.locator("#world").boundingBox(),
    x = b.x + b.width / 2,
    y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx * 45, y + dy * 45, { steps: 4 });
  await page.mouse.up();
}

// Saves only record floor/wall edits, so keys, doors and enemies come from
// the generator: find a seed whose first chunk has each one away from the
// edges, then carve floor and walls around it so each route is fixed.
const scene = await page.evaluate(async () => {
  const { generate } = await import("/src/delve/world.ts");
  const inner = (x, y, below, above) => x >= 2 && x <= 27 && y - below >= 0 && y + above < 20;
  for (let seed = 1; seed < 1000; seed++) {
    const cells = [...generate(seed, 0)].map(([k, t]) => { const [x, y] = k.split(",").map(Number); return { x, y, t }; });
    const key = cells.find(({ x, y, t }) => t.kind === "key" && t.color === "yellow" && inner(x, y, 2, 0));
    // The Delve's doors are Wooden Doors.
    const door = cells.find(({ x, y, t }) => t.kind === "door" && t.door?.type === "wood" && inner(x, y, 2, 3));
    const enemy = cells.find(({ x, y, t }) => t.kind === "enemy" && inner(x, y, 2, 0));
    if (key && door && enemy) return { seed, key, door, enemy };
  }
  throw Error("No seed has a gold key, a Wooden Door and an enemy in its first chunk");
});
const { key, door, enemy } = scene;
/** A fresh run on the chosen seed with the player at (x, y) and `open` /
 * `closed` tiles forced to floor / wall. */
const place = (s, { seed, x, y, open = [], closed = [], stats = {} }) => {
  s.upgrades.breakthrough = 1;
  // A settled camera keeps tap positions deterministic.
  s.settings.transition = "instant";
  const r = s.delve.run;
  r.seed = seed;
  r.outside = false;
  r.floor = 0;
  r.height = 0;
  r.milestone = 0;
  r.changes = {};
  for (const [cx, cy] of open) r.changes[`${cx},${cy}`] = { kind: "floor" };
  for (const [cx, cy] of closed) r.changes[`${cx},${cy}`] = { kind: "wall" };
  // A save whose hero has more HP than its max is dropped as corrupt.
  Object.assign(r.player, { x, y, hp: 120, maxHp: 120, attack: 12, defense: 5, keys: { yellow: 0, blue: 0, red: 0 } }, stats);
  s.delve.fall = null;
};

// A fresh save has no Delve run until Delve is unlocked (the Tournament, by
// Tower I floor 60's Goal) and its forest reached, by the sign down the Tower
// forest's path.
await fixture((s) => { s.upgrades.breakthrough = 1; s.tutorials.story = true; s.goals.claimed[1] = [...(s.goals.claimed[1] ?? []), 60]; });
await page.locator("#forest-sign").click();

// Swipes in all four directions, below the key.
await fixture(place, {
  seed: scene.seed, x: key.x, y: key.y - 2,
  open: [[key.x - 1, key.y - 2], [key.x, key.y - 2], [key.x, key.y - 1]],
});
await swipe(-1, 0);
await expect.poll(async () => (await player()).x).toBe(key.x - 1);
await swipe(1, 0);
await expect.poll(async () => (await player()).x).toBe(key.x);
await swipe(0, -1);
await expect.poll(async () => (await player()).y).toBe(key.y - 1);
await swipe(0, 1);
await expect.poll(async () => (await player()).y).toBe(key.y - 2);

// Tapping walks to the key and picks it up.
await tap(key.x, key.y);
await expect.poll(async () => (await player()).y).toBe(key.y);
await expect.poll(async () => (await player()).keys.yellow).toBe(1);

// Without a key, and with too little HP to break the Wooden Door down, a
// route to a room sealed behind it stops in front of it.
await fixture(place, {
  seed: scene.seed, x: door.x, y: door.y - 2,
  open: [[door.x, door.y - 2], [door.x, door.y - 1], [door.x, door.y + 1], [door.x, door.y + 2]],
  closed: [[door.x - 1, door.y + 1], [door.x + 1, door.y + 1], [door.x - 1, door.y + 2], [door.x + 1, door.y + 2], [door.x, door.y + 3]],
  stats: { hp: 5 },
});
await tap(door.x, door.y + 2);
await expect.poll(async () => (await player()).y).toBe(door.y - 1);
await expect(page.locator("#message")).toContainText(/Requires any one key, or more than \d+ HP to break it down\./);
await page.screenshot({ path: "test-results/blocked-door.png", fullPage: true });

// A lethal fight leaves the hero fallen: the defeat dialog survives a
// refresh, and accepting defeat ends the run and returns to the forest.
const weak = {
  seed: scene.seed, x: enemy.x, y: enemy.y - 2,
  open: [[enemy.x, enemy.y - 2], [enemy.x, enemy.y - 1]],
  // Enough ATK to get past its DEF (a hero who can't hurt it is refused the fight).
  stats: { hp: 1, attack: 5, defense: 0 },
};
await fixture(place, weak);
await swipe(0, -1);
await swipe(0, -1);
await expect(page.locator("#defeat-accept")).toBeVisible();
await expect.poll(async () => (await player()).hp).toBe(0);
await page.reload();
await expect(page.locator("#defeat-accept")).toBeVisible();
await page.locator("#defeat-accept").click();
await expect.poll(async () => (await saved()).delve.run.outside).toBe(true);
await expect.poll(async () => (await saved()).delve.fall).toBe(null);
await page.screenshot({ path: "test-results/touch-controls.png", fullPage: true });

// The Delve wraps left/right where both edge tiles of a row are open. The
// far edge is off-screen in a 17-tile view, so cross it with a swipe.
await fixture(place, { seed: scene.seed, x: 29, y: 0, open: [[0, 0], [29, 0]] });
await page.screenshot({ path: "test-results/wrap-opening.png", fullPage: true });
await swipe(1, 0);
await expect.poll(async () => (await player()).x).toBe(0);
if (errors.length) throw Error(errors.join("\n"));
console.log(
  `Four swipe directions, tap path/pickup, locked-door stop, death reset, the defeat dialog across a refresh, and edge wrap passed (seed ${scene.seed}).`,
);
await browser.close();
