import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
import { openMenu } from "./run-menu.mjs";

const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : { channel: process.env.PLAYWRIGHT_CHANNEL || "msedge" }) });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 840 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    const fixture = sessionStorage.getItem("heroSkinFixture");
    if (fixture) {
      localStorage.setItem("towerdelve.v1", fixture);
      sessionStorage.removeItem("heroSkinFixture");
    }
  });
  await page.goto(process.env.TEST_URL || "http://127.0.0.1:5173/");
  const ready = () => page.locator("#boot-loading").waitFor({ state: "hidden", timeout: 120_000 });
  await ready();

  const picker = page.getByRole("dialog", { name: "Welcome to Tower Delve!" });
  await expect(picker.getByRole("radio")).toHaveText(["Original", "Woman", "Androgynous"]);
  await expect(picker.getByText("Select your hero avatar")).toBeVisible();
  // Select waits for a choice; the backdrop is black.
  await expect(picker.locator("#hero-select")).toBeDisabled();
  assert.equal(await picker.evaluate(e => getComputedStyle(e, "::backdrop").backgroundColor), "rgb(0, 0, 0)");
  await page.keyboard.press("Escape");
  await expect(picker).toBeVisible();
  await page.reload();
  await ready();
  await expect(picker).toBeVisible();
  await mkdir("test-results/hero-skins", { recursive: true });
  await picker.screenshot({ path: "test-results/hero-skins/startup-picker.png" });

  // Watch the real renderer's atlas blits, excluding the HUD canvas.
  await page.evaluate(async () => {
    const { WORLD_ATLAS } = await import("/src/sprites/world-atlas-data.ts");
    const bodies = new Map(Object.entries(WORLD_ATLAS.regions).flatMap(([path, region]) => {
      const match = /\/hero-(woman|androgynous)-(down|up|left|right)\.png$/.exec(path);
      return match ? [[`${region.x},${region.y},${region.width},${region.height}`, match[1]]] : [];
    }));
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    window.drawnHeroSkins = new Set();
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (this.canvas.id !== "portrait-sprite" && image.src?.includes("/atlases/world.png") && args.length === 8) {
        const skin = bodies.get(args.slice(0, 4).join(","));
        if (skin) window.drawnHeroSkins.add(skin);
      }
      drawImage.call(this, image, ...args);
    };
  });

  const storedSkin = () => page.evaluate(() => JSON.parse(localStorage.getItem("towerdelve.v1"))?.settings.heroSkin);
  const bodyDrawn = (skin) => page.evaluate(skin => window.drawnHeroSkins.has(skin), skin);
  const portraitMatches = (skin) => page.locator("#portrait-sprite").evaluate(async (portrait, skin) => {
    const expected = new Image();
    expected.src = `./assets/style/hero-portrait-${skin}.png`;
    await expected.decode();
    const canvas = document.createElement("canvas"), context = canvas.getContext("2d");
    canvas.width = canvas.height = 24;
    context.drawImage(expected, 0, 0);
    const pixels = context.getImageData(0, 0, 24, 24).data;
    return portrait.getContext("2d").getImageData(0, 0, 24, 24).data.every((value, i) => value === pixels[i]);
  }, skin);

  // A tapped box is chosen, the others fade, and its hero turns round.
  await picker.getByRole("radio", { name: "Woman" }).click();
  await expect(picker.getByRole("radio", { name: "Woman" })).toHaveAttribute("aria-checked", "true");
  assert.ok(await picker.locator('[data-hero-skin="classic"]').evaluate(e => getComputedStyle(e).filter !== "none"), "an avatar not chosen fades");
  const frames = new Set();
  for (let i = 0; i < 8; i++) {
    frames.add(await picker.locator('[data-hero-skin="woman"] canvas').evaluate(c => c.toDataURL()));
    await page.waitForTimeout(400);
  }
  assert.ok(frames.size > 2, "the chosen hero cycles through its frames");
  await picker.locator("#hero-select").click();
  await expect(picker).toBeHidden();
  await expect.poll(storedSkin).toBe("woman");
  await expect.poll(() => portraitMatches("woman")).toBe(true);
  await expect.poll(() => bodyDrawn("woman")).toBe(true);

  await openMenu(page);
  await page.locator("#auto-settings").click();
  await page.locator("#visuals-open").click();
  await expect(page.locator("#hero-skin")).toHaveValue("woman");
  await page.locator("#hero-skin").selectOption("androgynous");
  await expect.poll(storedSkin).toBe("androgynous");
  await page.locator("#visuals-back").click();
  await page.locator("#settings-back").click();
  await expect.poll(() => portraitMatches("androgynous")).toBe(true);
  await expect.poll(() => bodyDrawn("androgynous")).toBe(true);
  await page.reload();
  await ready();
  await expect(picker).toBeHidden();
  await expect.poll(() => portraitMatches("androgynous")).toBe(true);

  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem("towerdelve.v1"));
    delete save.settings.heroSkin;
    sessionStorage.setItem("heroSkinFixture", JSON.stringify(save));
  });
  await page.reload();
  await ready();
  await expect(picker).toBeHidden();
  await expect.poll(storedSkin).toBe("classic");
  // Erasing all progress greets the player again from the choice of hero.
  await openMenu(page);
  await page.locator("#auto-settings").click();
  await page.locator("#erase").click();
  await page.locator("#confirm").click();
  await expect(picker).toBeVisible();
  await expect(picker.locator("#hero-select")).toBeDisabled();
  await picker.getByRole("radio", { name: "Androgynous" }).click();
  await picker.locator("#hero-select").click();
  await expect(picker).toBeHidden();
  await expect.poll(storedSkin).toBe("androgynous");
  if (errors.length) throw new Error(errors.join("\n"));
  console.log("Welcome picker, board sprites, live portraits, the Visuals menu, reload, legacy default and Erase all work.");
} finally {
  await browser.close();
}
