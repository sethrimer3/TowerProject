import { chromium, expect } from "@playwright/test";
import { preparePage } from "./fixed-clock.mjs";
import { openMenu } from "./run-menu.mjs";
const browser = await chromium.launch({
  headless: true,
  channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await preparePage(page);
await page.goto(process.env.TEST_URL || "http://127.0.0.1:5173/");
const results = await page.evaluate(async () => {
  const { Renderer } = await import("/src/render/rendering.ts");
  const { Game } = await import("/src/state.ts");
  const { defaults, decode } = await import("/src/save/save.ts");
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:fixed;left:-9999px;width:400px;height:400px";
  document.body.append(canvas);
  const data = {};
  // Viewport is 17 tiles on a 30-wide Delve. The camera holds still while
  // the hero walks within its dead zone (2 tiles each way), so the hero
  // walks four diagonal steps, a fifth of a second each, from (15,10) to
  // (19,14): the camera comes to rest at left 9 and bottom 4, and a smooth
  // or fast one is still gliding there after the last step.
  const step = (g, renderer, x, y, t) => { g.run.player.x = x; g.run.player.y = y; renderer.draw(t); };
  for (const mode of ["smooth", "fast", "instant"]) {
    const g = new Game(defaults());
    g.save.upgrades.breakthrough = 1;
    g.switchMode("delve");
    g.save.settings.transition = mode;
    g.run.player.x = 15;
    g.run.player.y = 10;
    const original = g.world.tile.bind(g.world);
    g.world.tile = (x, y) => {
      if (!Number.isInteger(x) || !Number.isInteger(y))
        throw Error("Fractional world tile lookup");
      return original(x, y);
    };
    const renderer = new Renderer(canvas, g);
    let t = 100;
    renderer.draw(t);
    if (renderer.left !== 7 || renderer.bottom !== 2) throw Error("Camera did not start centred");
    for (let i = 1; i <= 4; i++) step(g, renderer, 15 + i, 10 + i, (t += 200));
    data[mode] = {
      left: renderer.left,
      bottom: renderer.bottom,
      playerX: renderer.playerX,
      playerY: renderer.playerY,
    };
    const box = canvas.getBoundingClientRect(),
      size = renderer.size,
      n = renderer.density;
    const hit = renderer.position(
      box.left + (19 - renderer.left + 0.5) * size,
      box.top + (n - 0.5 - (14 - renderer.bottom)) * size,
    );
    if (hit.x !== 19 || hit.y !== 14)
      throw Error("Tap mapping fails during camera interpolation");
    // Rest, then walk back eight steps: the camera glides left after it,
    // trailing where an instant camera would be (left 5).
    for (let i = 0; i < 30; i++) renderer.draw((t += 100));
    const rested = renderer.left;
    for (let i = 1; i <= 8; i++) step(g, renderer, 19 - i, 14 - i, (t += 200));
    if (mode === "instant" ? renderer.left !== 5 : !(renderer.left < rested && renderer.left > 5))
      throw Error("Leftward camera did not interpolate");
    // Reduce motion snaps the hero and the camera: a later frame moves neither.
    g.save.settings.reduceMotion = true;
    step(g, renderer, 12, 7, (t += 16));
    const snapped = [renderer.left, renderer.bottom];
    renderer.draw((t += 16));
    if (
      renderer.left !== snapped[0] ||
      renderer.bottom !== snapped[1] ||
      renderer.playerX !== 12 ||
      renderer.playerY !== 7
    )
      throw Error("Reduce motion did not snap");
  }
  if (!(
    data.smooth.left > 7 &&
    data.smooth.left < 9 &&
    data.smooth.bottom > 2 &&
    data.smooth.bottom < 4
  ))
    throw Error("Smooth camera snapped");
  if (!(
    data.fast.left > data.smooth.left &&
    data.fast.left < 9 &&
    data.fast.bottom > data.smooth.bottom
  ))
    throw Error("Fast is not faster");
  if (
    data.instant.left !== 9 ||
    data.instant.bottom !== 4 ||
    data.instant.playerX !== 19 ||
    data.instant.playerY !== 14
  )
    throw Error("Instant does not snap all movement");
  if (
    decode(JSON.stringify({ version: 1, settings: { transition: "invalid" } }))
      .settings.transition !== "smooth"
  )
    throw Error("Invalid setting fallback");
  canvas.remove();
  return data;
});
await openMenu(page); await page.locator("#auto-settings").click(); await page.locator("#visuals-open").click();
await expect(page.locator("#transition")).toHaveValue("smooth");
for (const mode of ["fast", "instant", "smooth"]) {
  await page.locator("#transition").selectOption(mode);
  await page.reload();
  await openMenu(page); await page.locator("#auto-settings").click(); await page.locator("#visuals-open").click();
  await expect(page.locator("#transition")).toHaveValue(mode);
}
await expect(page.locator("#sprite-animations")).not.toBeChecked();
await page.locator("#sprite-animations").check();
await page.reload();
await openMenu(page); await page.locator("#auto-settings").click(); await page.locator("#visuals-open").click();
await expect(page.locator("#sprite-animations")).toBeChecked();
await page.locator("#sprite-animations").uncheck();
await page.screenshot({
  path: "test-results/transition-settings.png",
  fullPage: true,
});
if (errors.length) throw Error(errors.join("\n"));
console.log(
  "Camera modes, bidirectional interpolation, integer tile sampling, moving tap mapping, reduce-motion override and persistence passed.",
  results,
);
await browser.close();
