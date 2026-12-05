/** The time the browser suites run at: a Monday noon GMT, as the UI golden's
 * pages start, so what depends on the date (the Tournament's phase and its
 * free Ticket's celebration, the Shop's day) is the same on every run.
 * Timers still run; only `Date` stands still. */
export const FIXED_TIME = new Date("2026-10-05T12:00:00Z");

/** Chooses the first hero on the welcome a new profile opens on
 * (`ui/hero-picker.ts`) and Selects it, as a player would, once the page has
 * loaded; does nothing when the welcome isn't showing. */
export async function passWelcome(page) {
  await page.locator("#boot-loading").waitFor({ state: "hidden", timeout: 120000 });
  const welcome = page.locator("#modal.hero-welcome");
  if (!(await welcome.isVisible())) return;
  await welcome.locator("[data-hero-skin]").first().click();
  await welcome.locator("#hero-select").click();
  await welcome.waitFor({ state: "hidden" });
}

/** The browser suites' page setup; call it before the first `goto`.
 * Fixes `page`'s clock at `FIXED_TIME`, and passes the welcome whenever it
 * shows before an action or assertion (tests/hero-skins.mjs tests the
 * welcome itself). */
export async function preparePage(page) {
  await page.addLocatorHandler(page.locator("#modal.hero-welcome"), () => passWelcome(page));
  await page.clock.setFixedTime(FIXED_TIME);
}
