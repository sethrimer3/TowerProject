import { play } from "../sound.ts";
import { DIVINE_FLOOR } from "../divine.ts";
import { kitIcon } from "../sprites/kit.ts";
import { spriteFontRevision } from "../sprites/font.ts";
import { amountUnit, enemyStat, keyCount, shortAmount, stepsIn, whole, wholeChange, wholeHp } from "../whole.ts";
import type { Game } from "../state.ts";
import type { Renderer } from "../render/rendering.ts";
import { levelForXp, xpForLevel } from "../progression/xp.ts";
import { PROVISION_KEY_FLOORS, USED_PROVISIONS, provisionBoost } from "../economy/provisions.ts";
import { reviewDue } from "../review-prompt.ts";
import { provisionsOpen, researchOpen } from "../progression/loadout.ts";
import { arcanaOpen } from "../arcana/arcana.ts";
import { tierNumeral, tierRewardText } from "../tiers.ts";
import { MODES, milestones } from "../modes.ts";
import { batteryCardIconUrl } from "../render/boards/battery-board.ts";
import { uiLook } from "../theme-collection.ts";
import { capitalized, cardArt, crystalIcon, CAVE_ENTER_ICON, CURRENCY_SPRITES, displayedProgress, el, ENTER_ICON, POINTER_SVG, text, ticketIcon, uiSprite } from "./dom.ts";
import { notesResearched } from "./run-notes-dialog.ts";
import { CARDS, IN_PLACE, cardBonusText, type CardId } from "../cards/cards.ts";
import { CRYSTALS, type CardCrystal } from "../crystals/crystals.ts";
import { cardLevelHtml, cardLevelTitle } from "./card-level-marks.ts";
import { badgeDef, badgesOn, badgeValue, type RunBadge } from "../cards/badges.ts";
import { badgeGlyph, badgeStyle } from "./badge-token.ts";
import { heroClass } from "../goals.ts";
/** How long a reformed shield's bar takes to fill in. */
const SHIELD_FILL_MS = 600;
import { shrinesOpen } from "../shrines.ts";
import type { BoardOverlay } from "./board-overlay.ts";
import { CountUp } from "./count-up.ts";
import { PlayClock, RateTally } from "./purse-rate.ts";
import { heldAmount } from "./currencies-dialog.ts";
import { caveLabel, LEAGUE_INFO } from "../tournament/leagues.ts";
import { shortCountdown } from "../tournament/schedule.ts";
import { GOLD_BOOST_FACTOR, GOLD_BOOST_MS } from "../economy/gold-boost.ts";
import { renderBoostTable } from "./boost-table.ts";
import { adsOff } from "../shop/entitlements.ts";
import { renderRunMenu } from "./run-menu.ts";
import { factorText, goldMultipliers, goldMultiplierTotal } from "../economy/gold-multipliers.ts";
import { MISSION_CAPACITY } from "../missions/catalog.ts";
import { seesAll, tiersReachable } from "../access.ts";

/** The stats cluster, action buttons and status line around the board. */

export const devAmount = (game: Pick<Game, "save">, value: number) => game.save.settings.devMode ? "∞" : currencyAmount(whole(value));
/** A currency held, bounded in width: in full with thousands separators
 * below a million, then in millions, billions … decillions with two
 * decimals, rounded down (1.23M, 456.78B, 7.00q), and past 999D in
 * scientific notation. */
export function currencyAmount(n: number) {
  if (n < 1e6) return n.toLocaleString("en-US");
  const found = amountUnit(n);
  if (!found) return n.toExponential(2);
  const [size, unit] = found;
  // Whole hundredths of the unit, so no rounding creeps in (1,150,000 is 1.15M).
  return `${(stepsIn(n, size / 100) / 100).toFixed(2)}${unit}`;
}
/** A price on a buy button (or beside one): in full below `from`, then
 * shortened as the purse is (123K, 4.56M), so the button keeps its width.
 * Gold prices shorten from 100,000; the run's narrow training cards price
 * Silver from 10,000. */
export function priceAmount(price: number, from = 100_000) {
  const n = whole(price);
  return n < from ? n.toLocaleString("en-US") : shortAmount(n, from);
}
/** The purse's and currencies bar's amounts kept at what they read, by id,
 * while what was just gained flies to them (`flyToPurse`). */
const heldAmounts = new Map<string, string>();
/** Keeps the purse's or currencies bar's amount `id` reading as it does now
 * until the function it returns is called, which shows what is held again. */
export function holdAmount(id: string) {
  heldAmounts.set(id, el(id).textContent ?? "");
  return () => void heldAmounts.delete(id);
}
/** Shows `held` in the purse's `id`, shortened (`shown` while it counts up
 * to it), the exact amount in its tooltip (∞ in Dev mode). */
function purse(game: Game, id: string, held: number, name: string, shown = held) {
  const dev = game.save.settings.devMode, value = whole(held);
  text(id, heldAmounts.get(id) ?? (dev ? "∞" : shortAmount(whole(shown))));
  el(id).parentElement!.dataset.tip = `${name}: ${dev ? "∞" : value.toLocaleString("en-US")}`;
}
/** Gold and Silver count up to each rise. */
const goldShown = new CountUp(), silverShown = new CountUp();

/** Gold and Silver found a minute, over the last minute the run played
 * (`clock`), which a tap on either shows in their place inside a run. `run`
 * is the run they were sampled in, so a new one starts them over. */
const rates = { gold: new RateTally(), silver: new RateTally(), clock: new PlayClock(), run: "", shown: false };

/** Switches the purse's Gold and Silver between the amounts held and the
 * rates they are found at (inside a run only). */
export function togglePurseRates(game: Game) {
  if (game.run.outside) return;
  rates.shown = !rates.shown;
  renderPurse(game);
}

/** Whether the run plays, so its rates' clock runs: the hand moving the
 * hero (not paused or stuck) or a fight playing out, with nothing over the
 * board (`live`) and the tab in view. */
function runPlays(game: Game, live: boolean) {
  return live && !document.hidden && game.playing && !game.paused && ((game.auto && !game.handStuck) || !!game.fights.encounter);
}

/** Samples the run's Gold found (`runGold`) and Silver found (held and
 * spent) every `RATE_SAMPLE_MS` of play; true when it took a sample. */
function sampleRates(game: Game, time: number, live: boolean) {
  if (game.run.outside) return false;
  const run = `${game.mode}:${game.run.seed}`;
  if (run !== rates.run) {
    rates.run = run;
    rates.gold.reset();
    rates.silver.reset();
    rates.clock.reset();
  }
  const now = rates.clock.tick(time, runPlays(game, live));
  const gold = rates.gold.sample(game.save[game.mode].runGold, now);
  return rates.silver.sample(game.silver + game.silverSpent, now) || gold;
}

/** Shows the rate `perMinute` in the purse's `id`, abbreviated from 1,000
 * (1.42K), a dash before it is known, with a tiny /min on a row under it.
 * The amount's node is built once and only its text changed after, since a
 * press whose node is replaced before it lifts (each frame of a count-up)
 * makes no click, and the tap would not switch the purse back. */
function purseRate(game: Game, id: string, perMinute: number | null, name: string) {
  const dev = game.save.settings.devMode, rate = perMinute === null ? null : whole(perMinute);
  let amount = el(id).querySelector<HTMLElement>(".rate-amount");
  if (!amount) {
    el(id).innerHTML = `<span class="rate-amount"></span><small class="per-minute">/min</small>`;
    amount = el(id).querySelector<HTMLElement>(".rate-amount")!;
  }
  amount.textContent = dev ? "∞" : rate === null ? "—" : shortAmount(rate, 1000);
  el(id).parentElement!.dataset.tip = `${name} found a minute, over the last minute of play: ${dev ? "∞" : rate === null ? "—" : rate.toLocaleString("en-US")} (tap for ${name} held)`;
}

/** The purse: Gems, Arcanite in the forest, then Gold and, inside a
 * run, the run's Silver, counting up to what they rose to. In the forest
 * Silver shows what the next run starts with, once that is any. */
function renderPurse(game: Game) {
  const now = performance.now(), instant = game.save.settings.reduceMotion;
  purse(game, "gems", game.save.gems, "Gems, kept between climbs");
  purse(game, "arcanite", game.save.arcanite, "Arcanite, kept between climbs");
  el("arcanite").parentElement!.hidden = !game.run.outside;
  // Medals show only in the forest, once held, where the purse has room.
  purse(game, "medals", game.save.medals, "Medals, kept between climbs");
  el("medals").parentElement!.hidden = !game.run.outside || game.save.medals <= 0;
  el("arcanite").closest(".purse")!.classList.toggle("forest", !!game.run.outside);
  const gold = goldShown.show(game.save.gold, now, instant);
  const showRates = rates.shown && !game.run.outside;
  el("gold").closest(".purse")!.classList.toggle("rates", showRates);
  if (showRates) {
    silverShown.show(game.silver, now, instant);
    el("run-silver").parentElement!.hidden = false;
    purseRate(game, "gold", rates.gold.perMinute, "Gold");
    purseRate(game, "run-silver", rates.silver.perMinute, "Silver");
    return;
  }
  purse(game, "gold", game.save.gold, "Gold, kept between climbs", gold);
  if (game.run.outside) {
    const start = game.startingSilver;
    purse(game, "run-silver", start, "Silver each climb starts with");
    el("run-silver").parentElement!.hidden = start <= 0;
  } else {
    purse(game, "run-silver", game.silver, `Silver, spent only inside this ${MODES[game.mode].words.run}`, silverShown.show(game.silver, now, instant));
    el("run-silver").parentElement!.hidden = false;
  }
}

/** Shows `value` in the currencies bar's `id`, unless it is held. */
const barAmount = (id: string, value: string) => text(id, heldAmounts.get(id) ?? value);

/** Each display frame: moves on the Gold and Silver still counting up, and
 * samples their rates, showing each new one while they are shown. `live`
 * is false while a dialog covers the board, which stops the rates' clock. */
export function purseFrame(game: Game, now: number, live = true) {
  const sampled = sampleRates(game, now, live);
  if ((sampled && rates.shown) || goldShown.counting(now) || silverShown.counting(now)) renderPurse(game);
}

/** Refreshes every HUD readout from game state. */
export function renderHud(game: Game, renderer: Renderer, overlay: BoardOverlay, options: {hand?: readonly CardId[]; manual?: boolean} = {}) {
  overlay.clearIfAt(game.run.player);
  overlay.followHero();
  renderVitals(game);
  renderCharges(game);
  renderProgress(game);
  renderModeActions(game);
  renderCurrencyBar(game);
  renderCombo(game);
  renderXp(game);
  renderStatus(game, overlay);
  // The status line sits over the board's bottom row: let the hero show through.
  el("status-row").classList.toggle("see-through", game.run.player.y === renderer.target(renderer.density).bottom);
  renderAutoButton(game);
  // The Manual tab shows the Manual hand's cards, at their slots past the hand's.
  if (options.manual && !options.hand) renderHand(game, game.manualHand, game.hand.length);
  else renderHand(game, options.hand);
  text("density-label", `${renderer.density} × ${renderer.density}`);
  renderSparks(game);
  renderModeTab(game);
  renderForestSign(game);
  el("review-prompt").hidden = !(game.run.outside && reviewDue(game.save.review, game.save.tower.tiersOpen));
  renderRunButtons(game);
  renderTabs(game);
}

/** The currencies bar's Gold, Gems and Arcanite, in full to 9,999,
 * then shortened; the rest are in the dialog its chevron opens. */
function renderCurrencyBar(game: Game) {
  barAmount("gold-held", heldAmount(game, game.save.gold));
  barAmount("gems-held", heldAmount(game, game.save.gems));
  barAmount("arcanite-held", heldAmount(game, game.save.arcanite));
}

/** The Dash Combo meter under the purse, while the combo is 1 or more. */
function renderCombo(game: Game) {
  const combo = game.comboShown;
  el("combo-stat").hidden = combo < 1;
  text("combo", `x ${combo}`);
}

/** The run's buttons beside the board: its menu, the online ones, the Shop, Research and the ad. */
function renderRunButtons(game: Game) {
  renderRunMenu(game);
  renderTournamentButton(game);
  renderMailButton(game);
  renderMissionsButton(game);
  renderEventsButtons(game);
  el("run-shop").hidden = !!game.run.outside;
  el("run-research").classList.toggle("notify", game.notices.waiting("run-research"));
  el("codex-button").classList.toggle("notify", game.notices.waiting("codex"));
  renderAdButton(game);
}

/** The tab bar: which tabs are open yet, and the dots on those with news. */
function renderTabs(game: Game) {
  const all = seesAll(game.save);
  renderLockedTab("deck", !!game.save.upgrades.combatStance || all, "Deck", "Unlock Combat Stance in the Inspiration tree");
  for (const tab of ["deck", "upgrades", "research"] as const)
    document.querySelector(`[data-tab="${tab}"]`)?.classList.toggle("notify", game.notices.waiting(tab));
  renderDeckCount(game);
  renderUpgradesCount(game);
  renderLockedTab("research", researchOpen(game.save) || all, "Research", "Gain a level or unlock Trainers in the Inspiration tree");
  renderLockedTab("gear", provisionsOpen(game.save) || game.save.equipment.unlocked || arcanaOpen(game.save) || all, "Gear", "Unlock a provision in the Inspiration tree");
  document.querySelector(`[data-tab="gear"]`)?.classList.toggle("notify", game.notices.waiting("gear"));
  renderShopDot(game);
}

/** Puts the dot on the Shop tab and the run's Shop while a daily offer can
 * be claimed, and on the run's hamburger while a button folded in its menu
 * wears one (`game.notices`). */
export const renderShopDot = (game: Game) => {
  const waiting = game.notices.waiting("shop");
  document.querySelector(`[data-tab="shop"]`)?.classList.toggle("notify", waiting);
  el("run-shop").classList.toggle("notify", waiting);
  el("run-menu-toggle").classList.toggle("notify", game.notices.waiting("run-menu"));
};
/** The Tournament button, once the Tournament is open to the player: its
 * trophy over the phase, `2d5h` until the next opens, `OPEN`, `ENDING`, or
 * `CLAIM` with a dot while a final prize waits. In the forest under the
 * hamburger, inside the menu's frame as a run's Shop is; inside a run, in
 * the run's menu once the player has entered the tournament, else gone
 * (`renderRunMenu` places it).
 * Refreshed every second too (main's tick), so the countdown runs. */
export function renderTournamentButton(game: Game) {
  const button = el("tournament-button"), desk = game.tournament, inside = !game.run.outside;
  button.hidden = !desk.unlocked || (inside && !desk.entered);
  if (button.hidden) return;
  const phase = desk.phase, claim = desk.waiting;
  text("tournament-state", phase === "open" ? "OPEN" : phase === "ending" ? "ENDING" : claim ? "CLAIM" : shortCountdown(desk.nextOpensAt - desk.now));
  button.classList.toggle("notify", claim);
  button.classList.toggle("live", phase === "open");
}
/** The Mail button: in the forest's menu, only while there is mail to show
 * (`game.mail.recent`), with a dot while any of it is unread. Never inside a run. Refreshed every second too (main's
 * tick), so mail past its time leaves on its own. */
export function renderMailButton(game: Game) {
  const button = el("mail-button"), mail = game.mail;
  button.hidden = !game.run.outside || mail.recent.length === 0;
  button.classList.toggle("notify", !button.hidden && mail.unread);
}
/** The Missions button: a check mark over the missions in the list out
 * of 8 (`3/8`), complete or not, since at 8 no more come; a dot shows
 * while a mission or weekly reward waits to be claimed. In the menu, in the
 * forest and inside a run. Refreshed every second too (main's tick), so new
 * missions show as they come. */
export function renderMissionsButton(game: Game) {
  const button = el("missions-button"), missions = game.missions;
  text("missions-count", `${missions.list.length}/${MISSION_CAPACITY}`);
  button.classList.toggle("notify", missions.waiting);
  const label = `Missions: ${missions.list.length} of ${MISSION_CAPACITY}${missions.waiting ? "; rewards to claim" : ""}`;
  button.dataset.tip = label;
  button.setAttribute("aria-label", label);
}
/** The Events button, once Events are open: a pennant over the time left
 * in the running event (`9d 4h`), with a dot while a new mission or a
 * completed one waits to be seen. In the forest's actions column under the
 * Tournament's; inside a run, in the run's menu (`renderRunMenu` places
 * it). And the Relics button beside Mail in the forest's menu, once Events
 * are open or a relic is owned. Refreshed every second too (main's tick),
 * so the countdown runs. */
export function renderEventsButtons(game: Game) {
  const button = el("events-button"), events = game.events;
  button.hidden = !events.unlocked;
  el("relics-button").hidden = !game.run.outside || (!events.unlocked && game.save.relics.length === 0 && game.save.divineRelics.length === 0);
  el("shrines-button").hidden = !game.run.outside || !shrinesOpen(game.save);
  if (button.hidden) return;
  text("events-state", shortCountdown(events.info.endsAt - events.now));
  button.classList.toggle("notify", events.waiting);
  const label = `Carnival: ${events.info.name}${events.waiting ? "; something new" : ""}`;
  button.dataset.tip = label;
  button.setAttribute("aria-label", label);
}
/** The level at the front of the XP bar, which fills with this level's
 * progress; hovering shows the XP still needed. The hero's class names it
 * above (`heroClass`). */
function renderXp(game: Game) {
  text("hero-class", heroClass(game.save, game.heroClass).toUpperCase());
  // Angel Wings' charge, ready, wears a wing in the portrait's corner.
  el("wings-ready").hidden = !game.wingsReady;
  const level = levelForXp(game.save.xp), from = xpForLevel(level),
    into = game.save.xp - from, need = xpForLevel(level + 1) - from;
  text("level", String(level));
  el("xp-fill").style.width = `${(100 * into) / need}%`;
  const tip = `${into}/${need} XP to level ${level + 1}`;
  const row = el("xp");
  row.dataset.tip = tip;
  row.setAttribute("aria-label", `Level ${level} · ${tip}`);
}

/** The board's heading: the forest's title outside, the mode's inside. */
export function boardTitle(game: Pick<Game, "mode" | "run">) {
  if (game.mode === "tower" && game.run.outside && game.run.forestArea === "lake") return "Lakeside";
  const words = MODES[game.mode].words;
  return game.run.outside ? words.outsideTitle : words.title;
}

/** The board's title, subtitle and caption: the forest clearing outside, or
 * the Tower/Delve name inside. */
export function renderBoardHeading(game: Game, overlay: BoardOverlay) {
  el("board").dataset.outside = String(!!game.run.outside);
  el("board").dataset.heading = headingKey(game);
  headingWeather = game.run.outside ? game.weather : "";
  el("board").classList.toggle("mode-tower", game.mode === "tower");
  const words = MODES[game.mode].words, tiers = tierLine(game);
  text("board-title", boardTitle(game));
  if (game.run.outside) {
    const labels = { cloudy: "CLOUDY", sunny: "SUNNY", evening: "EVENING", rain: "RAINING", storm: "THUNDERSTORM", night: "NIGHT", windyNight: "WINDY NIGHT", rainyNight: "RAINY NIGHT" };
    text("board-subtitle", game.atLake ? `QUIET LAKE · ${labels[game.weather]}` : tiers ?? `FOREST CLEARING · ${labels[game.weather]}`);
    // The sign down the path stands where this hint would, and a lesson's
    // note says what to do next instead.
    el("inspect").textContent = game.atLake ? "Walk onto the dock to speak to the fisherman." : game.canSwapForest || game.boardLesson ? "" : words.begin;
  } else {
    text("board-subtitle", tiers ?? words.subtitle);
    el("inspect").textContent = "";
  }
  renderTierArrows(game);
  overlay.hide();
}

/** Once a second tier is open: the tier climbed and its Gold and XP bonuses.
 * The Delve always names its league's cave, the only one it plays. */
function tierLine(game: Game) {
  if (game.mode === "delve") {
    const league = game.delveLeague;
    return `${caveLabel(league)} · ${tierRewardText(LEAGUE_INFO[league].cave)}`.toUpperCase();
  }
  const slice = game.save[game.mode];
  if (tiersReachable(game.save, game.mode) < 2) return null;
  return `${MODES[game.mode].words.tierName.toUpperCase()} ${tierNumeral(slice.tier)} · ${tierRewardText(slice.tier).toUpperCase()}`;
}

/** Outside, arrows follow the west lake path or adjacent opened towers. */
function renderTierArrows(game: Game) {
  const slice = game.save[game.mode], shown = !!game.run.outside && game.mode === "tower";
  const name = MODES[game.mode].words.tierName;
  for (const [id, to] of [["tier-prev", slice.tier - 1], ["tier-next", slice.tier + 1]] as const) {
    const button = el(id) as HTMLButtonElement;
    button.hidden = !shown;
    const direction = id === "tier-prev" ? -1 : 1;
    button.disabled = shown ? !game.canTravelForest(direction) : !!game.forestArrival || to < 1 || to > tiersReachable(game.save, game.mode);
    button.dataset.tip = button.disabled ? "" : game.atLake ? "Tower I" : to === 0 ? "Lakeside" : `${name} ${tierNumeral(to)} · ${tierRewardText(to)}`;
    button.setAttribute("aria-label", direction === -1 ? (shown && to === 0 ? "Go to Lakeside" : "Previous tower") : (game.atLake ? "Return to Tower I" : "Next tower"));
  }
}

/** What the board's heading shows: redrawn when it changes. */
const headingKey = (game: Game) => {
  const slice = game.save[game.mode];
  return `${game.mode}:${!!game.run.outside}:${slice.tier}:${tiersReachable(game.save, game.mode)}${game.mode === "delve" ? `:${game.delveLeague}` : ""}${game.forestArrival ? ":arriving" : ""}${game.atLake ? ":lake" : ""}${game.run.outside && game.boardLesson ? ":lesson" : ""}`;
};

/** The button's icon inside a run, by what pressing it does: text glyphs
 * (the variation selector keeps ▶ from turning into an emoji). */
const HAND_ICON = { play: "▶︎", pause: "❚❚" };

/** Inside a run the button plays and pauses the hand, showing the play or
 * pause icon (before Auto-Climb, while the hero waits for a card to be
 * tapped, *WAITING* under the pause icon, its outline grey), with the hero's movement speed under it (*3x*: steps a
 * second) between the arrows that change it. In the forest it gives way to
 * Enter, under Goals, which goes straight in to start the run: in the
 * Delve's, into the tournament, wearing its price, a Ticket. */
/** The icon each play/pause slot was last given (kept off the DOM, so the UI snapshots don't change). */
const handIconShown = new WeakMap<HTMLElement, string>();

function renderAutoButton(game: Game) {
  const button = el("auto"), inside = !game.run.outside, enter = el("enter-run");
  button.hidden = !inside;
  enter.hidden = inside || game.atLake;
  const cave = game.mode === "delve";
  if (enter.classList.contains("tournament-entry") !== cave) {
    enter.classList.toggle("tournament-entry", cave);
    enter.querySelector(".mini-icon")!.innerHTML = cave ? CAVE_ENTER_ICON : ENTER_ICON;
    enter.querySelector("small")!.innerHTML = cave ? `ENTER · ${ticketIcon()}<b>1</b>` : "ENTER";
    enter.setAttribute("aria-label", cave ? "Enter the Delve: costs 1 Ticket" : "Enter");
    enter.dataset.tip = cave ? "Enter the Delve · 1 Ticket" : "Enter";
  }
  el("stats").classList.toggle("outside", !inside);
  // Before Auto-Climb the hero waits for a card to be tapped: the button
  // says so, wearing the pause icon and a grey outline, rather than Play.
  const waiting = inside && game.awaitsPress, paused = game.auto || waiting;
  const label = waiting ? "Waiting: tap a card to move" : game.auto ? "Pause the hand" : "Play the hand";
  const icon = paused ? HAND_ICON.pause : HAND_ICON.play,
    slot = button.querySelector<HTMLElement>(".mini-icon")!;
  // Rewritten only when it changes: a sprite icon has no text to compare, and
  // replacing the icon under a press each step would swallow the press's click.
  if (inside && handIconShown.get(slot) !== icon) {
    slot.innerHTML = kitIcon(paused ? "pause" : "play", icon, "hand-control-icon");
    handIconShown.set(slot, icon);
  }
  text("auto-state", waiting ? "WAITING" : game.auto ? "PLAYING" : "PAUSED");
  button.classList.toggle("waiting", waiting);
  renderSpeed(game, inside);
  // The speed lesson waits on the › arrow, not on play; the first run's
  // note, on its tap.
  (button as HTMLButtonElement).disabled = inside && (game.teachesSpeed || game.boardLesson === "climb");
  button.classList.toggle("enabled", inside && game.auto);
  button.setAttribute("aria-label", label);
  button.dataset.tip = label;
}

/** The speed under play/pause, between its arrows: ‹ closed at 0, › at the
 * most research allows. While the speed lesson waits, a hand points up at
 * ›, and ‹ stays closed; while the first run's note waits, both do. Once
 * the top speed rises for good, the hand points at › again until it is
 * pressed (`Game.remindsSpeed`), with ‹ open. */
function renderSpeed(game: Game, inside: boolean) {
  const row = el("auto-speed"), steps = game.stepsPerSecond, lesson = inside && game.teachesSpeed;
  // Once the top speed rises for good, the hand points at › again, while no other lesson shows.
  const pointed = lesson || (inside && game.remindsSpeed && !game.boardLesson);
  row.hidden = !inside;
  // Equipment's movement speed shows in the steps actually taken.
  const value = `${Math.round(game.moveRate * 100) / 100}x`;
  text("speed-value", value);
  // A long speed (12.75x) is set a little smaller, so the arrows keep their room.
  el("speed-value").classList.toggle("long", value.length > 5);
  const held = game.boardLesson === "climb";
  (el("speed-down") as HTMLButtonElement).disabled = steps <= 0 || lesson || held;
  (el("speed-up") as HTMLButtonElement).disabled = steps >= game.maxSpeed || held;
  let pointer = row.querySelector<HTMLElement>(".speed-pointer");
  if (pointed && !pointer) {
    row.insertAdjacentHTML("beforeend", `<span class="speed-pointer${game.save.settings.reduceMotion ? " still" : ""}">${POINTER_SVG}</span>`);
  } else if (!pointed) pointer?.remove();
}

/** The hand (its badges and levels) the cards were last drawn for. */
let shownHand = "";
/** A badge's tooltip line with its value in effect, not its level: a gate
 * reads "HP < 100%", the rest "Skip 7%" (a unit already in the name is not
 * repeated). */
function badgeTitle(badge: RunBadge) {
  const def = badgeDef(badge.id), v = badgeValue(badge.id, badge.level, badge.pick);
  const percent = def.unit.startsWith("%");
  if (def.kind === "gate") return `${def.name} ${v}${percent ? "%" : ""}`;
  const unit = percent ? "%" : def.unit === def.name ? "" : ` ${def.unit}`;
  return `${def.name}: ${def.lead ? `${def.lead} ` : ""}${v}${unit}`;
}
/** A hand card's info, as its long press (or a mouse resting on it)
 * shows it: its name, level and text, its Tap on a row of its own (its name
 * light green, its cost light red), what it gives while held, and inside a
 * run a line for each badge it holds, top slot first, a Tap still working,
 * HEALER's Angel Wings (ready, or the floors until Heavenly Mercy recharges
 * it), BARBARIAN's Berserker and Battle Trance, and PALADIN's Miracle charges. */
export function handCardTip(game: Game, id: CardId) {
  const lines = [`<b class="tip-name">${CARDS[id].name}</b> <small>${cardLevelTitle(game.save, id)}</small>`, game.cardText(id)];
  const tap = game.tapHtml(id), bonus = cardBonusText(id);
  if (tap) lines.push(tap);
  if (bonus) lines.push(bonus);
  if (!game.run.outside) {
    for (const badge of badgesOn(game.run.badges, id)) lines.push(`Badge: ${badgeTitle(badge)}`);
    const left = game.tapTurnsLeft(id);
    if (left) lines.push(`Working: ${left} turn${left === 1 ? "" : "s"} left.`);
    else if (game.tapActive(id)) lines.push("Loaded: your next arrow.");
    if (id === "healer" && game.powerBonus.wingsHeal > 0) {
      const wait = game.wingsRechargeIn;
      lines.push(wait === 0 ? "Angel Wings: ready." : wait === null ? `Angel Wings: spent this ${MODES[game.mode].words.run}.` : `Angel Wings: recharges in ${wait.toLocaleString("en-US")} floor${wait === 1 ? "" : "s"}.`);
    }
    if (id === "barbarian") {
      const berserk = game.berserkStatus;
      if (berserk) lines.push(`Berserker: ${wholeChange(berserk.received)} damage taken, +${wholeChange(berserk.attack)} ATK (cap ${berserk.cap.toLocaleString("en-US")}x ATK).`);
      if (game.powerBonus.tranceAttack > 0) {
        const left = game.tapTurnsLeft(id), wait = game.tranceRechargeIn;
        lines.push(left ? `Battle Trance: working, ${left} turn${left === 1 ? "" : "s"} left.` : wait === 0 ? "Battle Trance: ready." : wait === null ? `Battle Trance: spent this ${MODES[game.mode].words.run}.` : `Battle Trance: recharges in ${wait.toLocaleString("en-US")} floor${wait === 1 ? "" : "s"}.`);
      }
    }
    const crystal = game.crystalsLive ? game.save.cardCrystals[id] : undefined;
    if (crystal) lines.push(`${CRYSTALS[crystal.rarity].name}: ${crystal.turns.toLocaleString("en-US")} turn${crystal.turns === 1 ? "" : "s"} left.`);
    const miracle = id === "paladin" ? game.miracleStatus : null;
    if (miracle) lines.push(`Miracle: ${miracle.ready} of ${miracle.charges} ready${miracle.wait ? `; the next in ${miracle.wait.toLocaleString("en-US")} turn${miracle.wait === 1 ? "" : "s"}` : ""}.`);
  }
  return lines.map((l) => `<div>${l}</div>`).join("");
}
/** The icons of the badges a hand card holds inside a run, down its top
 * right corner, top slot first (their levels are in the card's tooltip). */
function handBadgeHtml(game: Game, id: CardId) {
  const badges = game.run.outside ? [] : badgesOn(game.run.badges, id);
  if (!badges.length) return "";
  return `<span class="hand-badges" aria-hidden="true">${badges.map((b) => `<span class="hand-badge-level rarity-${badgeDef(b.id).rarity}" style="${badgeStyle(b.id)}">${badgeGlyph(b.id)}</span>`).join("")}</span>`;
}
/** Battery saver's face for a hand card: its white pixel icon (battery-board.ts)
 * and its name, or "" where it has none. */
function batteryCardArt(id: CardId) {
  const url = batteryCardIconUrl(id);
  return url ? `<span class="sprite-icon card-art battery-card" aria-hidden="true"><img src="${url}" alt=""></span><small class="sprite-card-label">${CARDS[id].name}</small>` : "";
}
/** The active hand in the row under the board (or the Manual hand, its
 * slots from `first`), the card that made the latest step glowing (paused
 * too); End Run lights up while no card can act. */
function renderHand(game: Game, hand: readonly CardId[] = game.hand, first = 0) {
  const row = el("hand");
  const levels = hand.map((id) => cardLevelHtml(game.save, id));
  // Battery saver and the Battery Saver UI theme show white pixel icons.
  const battery = game.save.settings.batterySaver || uiLook(game.save) === "battery";
  const crystals = game.crystalsLive;
  const key = `${first}|${hand.join()}|${game.run.outside ? "" : JSON.stringify(game.run.badges ?? {})}|${levels.join()}|${battery}|${crystals}`;
  if (key !== shownHand) {
    shownHand = key;
    // Room for five cards; a bigger hand scrolls sideways.
    row.style.setProperty("--slots", String(Math.max(5, hand.length)));
    row.innerHTML = hand.map((id, i) => `<div class="hand-card" role="listitem" data-card="${id}" data-hand-slot="${first + i}">${(battery && batteryCardArt(id)) || cardArt(id, CARDS[id].name)}${levels[i]}${handBadgeHtml(game, id)}${crystals ? crystalTapHtml(id) : ""}</div>`).join("");
    renderHandMore();
  }
  // Paused, the card that made the latest step still glows.
  const glowing = game.handStuck ? null : game.activeCard;
  const focused = game.run.focused ? hand.indexOf(game.run.focused) : -1;
  row.classList.toggle("can-focus", !game.run.outside);
  row.querySelectorAll<HTMLElement>(".hand-card").forEach((card, i) => {
    card.classList.toggle("active", first + i === glowing);
    card.classList.toggle("focused", i === focused);
    // A lasting Tap working outlines its card in white, its turns left counting down on it.
    const active = !game.run.outside && game.tapActive(hand[i]), left = active ? game.tapTurnsLeft(hand[i]) : undefined;
    card.classList.toggle("tap-active", active);
    let turns = card.querySelector<HTMLElement>(".tap-turns");
    if (left && !turns) card.insertAdjacentHTML("beforeend", `<span class="tap-turns" aria-hidden="true"></span>`), turns = card.querySelector<HTMLElement>(".tap-turns");
    if (turns) {
      if (left) turns.textContent = String(left);
      else turns.remove();
    }
    renderMiracleBars(card, hand[i] === "paladin" ? game.miracleBars : null);
    if (crystals) renderCrystalTap(card, game.save.cardCrystals[hand[i]]);
    // A card that acts in place greys out while it can't (GK SIPHON
    // without the Max HP training levels its next use takes), and one
    // resting for the floor (Deprioritize with every mark made).
    card.classList.toggle("unable", !game.run.outside && ((IN_PLACE.has(hand[i]) && !game.handRules.canAct(hand[i])) || game.handRules.cardResting(hand[i])));
  });
}

/** A hand card's Mana Crystal button, top centre: the base crystal, or the
 * crystal working on it with its turns left under it (`renderCrystalTap`).
 * A press opens the Mana Crystal Boost pop-up (ui/crystal-boost.ts). */
const crystalTapHtml = (id: CardId) =>
  `<button class="crystal-tap" type="button" data-crystal-card="${id}" aria-label="Mana Crystal Boost for ${CARDS[id].name}"><span class="crystal-tap-art">${crystalIcon("base")}</span><span class="crystal-turns" hidden></span></button>`;
/** The crystal working on a hand card, and its turns left, on its button. */
function renderCrystalTap(card: HTMLElement, boost: CardCrystal | undefined) {
  const tap = card.querySelector<HTMLElement>(".crystal-tap");
  if (!tap) return;
  const rarity = boost?.rarity ?? "base";
  if (tap.dataset.rarity !== rarity) {
    tap.dataset.rarity = rarity;
    tap.querySelector(".crystal-tap-art")!.innerHTML = crystalIcon(rarity);
  }
  tap.classList.toggle("working", !!boost);
  const turns = tap.querySelector<HTMLElement>(".crystal-turns")!, text = boost ? shortAmount(boost.turns) : "";
  if (turns.textContent !== text) turns.textContent = text;
  turns.hidden = !boost;
}
/** PALADIN's Miracle charges on its card: a small bar each, filling as it
 * recharges, its border white once full (`bars`, each from 0 to 1); none
 * outside a run. */
function renderMiracleBars(card: HTMLElement, bars: readonly number[] | null) {
  let row = card.querySelector<HTMLElement>(".miracle-bars");
  if (!bars?.length) return row?.remove();
  if (!row || row.childElementCount !== bars.length) {
    row?.remove();
    card.insertAdjacentHTML("beforeend", `<span class="miracle-bars" aria-hidden="true">${bars.map(() => `<span class="miracle-bar"><span></span></span>`).join("")}</span>`);
    row = card.querySelector<HTMLElement>(".miracle-bars")!;
  }
  bars.forEach((fill, i) => {
    const bar = row!.children[i] as HTMLElement;
    bar.classList.toggle("full", fill >= 1);
    (bar.firstElementChild as HTMLElement).style.width = `${Math.round(fill * 100)}%`;
  });
}

/** A hand wider than the screen: an arrow at each side it scrolls further
 * to, none at an end it has reached. Called as the hand is built, scrolled
 * or resized (shown again, too, from a training group). */
export function renderHandMore() {
  const row = el("hand"), end = row.scrollWidth - row.clientWidth;
  el("hand-more-left").hidden = row.scrollLeft <= 1;
  el("hand-more-right").hidden = row.scrollLeft >= end - 1;
}

/** True when the heading still shows the other side of the forest entrance. */
/** The weather the heading last named outside, so it turns as night falls or ends. */
let headingWeather = "";
export const boardHeadingStale = (game: Game) => el("board").dataset.heading !== headingKey(game) || (!!game.run.outside && game.weather !== headingWeather);

/** The key colours the run of this seed has held, for the HUD's key row. */
let keysSeen: { run: number | null; colors: Set<string> } = { run: null, colors: new Set() };

/** Shows a combat stat in `id`, shortened from 10,000, its name and exact
 * amount (and `about`) in the stat's tooltip. */
function combatStat(id: string, name: string, n: number, about = "") {
  text(id, Number.isFinite(n) ? shortAmount(n) : n);
  el(id).parentElement!.dataset.tip = `${name}: ${Number.isFinite(n) ? n.toLocaleString("en-US") : n}${about}`;
}

/** What the combat stats' row was last fitted to: its text and the window's width. */
let combatFitted = "";
/** Shrinks the combat stats' row's text, when it changes, just enough that
 * ATK, DEF and the shroud fit on one line (a narrow phone with large
 * stats), down to 7px; otherwise it keeps its size. */
function fitCombatStats() {
  const row = document.querySelector<HTMLElement>(".combat-stats");
  if (!row) return;
  const hp = el("hp"), pixel = document.documentElement.classList.contains("ui-sprites");
  // Pixel digits are tabular: equal-length HP changes need no new measurement.
  const shape = (text: string | null) => (pixel ? text?.replace(/\d/g, "0") : text);
  const shield = el("shield-hp");
  const key = `${row.textContent}|${el("shroud-stat").hidden}|${row.clientWidth}|${document.documentElement.className}|${spriteFontRevision()}|${shape(hp.textContent)}|${shape(shield.textContent)}`;
  if (key === combatFitted) return;
  row.style.fontSize = "";
  // Hidden (another page showing): fitted once it shows again.
  if (!row.clientWidth) return;
  combatFitted = key;
  // The gaps between the stats (3px each at their narrowest) don't scale with the text.
  const gaps = 6, over = (row.scrollWidth - gaps) / (row.clientWidth - gaps);
  if (over > 1) row.style.fontSize = `${Math.max(7, Math.floor((parseFloat(getComputedStyle(row).fontSize) / over) * 10) / 10)}px`;
  fitReadout(hp, 7);
  fitReadout(shield, 7);
}
/** Shrinks a vitals counter's text just enough to fit its box, down to `least` px. */
function fitReadout(readout: HTMLElement, least: number) {
  readout.style.removeProperty("font-size");
  if (readout.clientWidth && readout.scrollWidth > readout.clientWidth + 1)
    readout.style.fontSize = `${Math.max(least, Math.floor(parseFloat(getComputedStyle(readout).fontSize) * readout.clientWidth / readout.scrollWidth))}px`;
}

/** HP, ATK, DEF (and the shroud, once owned), the run's Gold and keys. During a fight being played out, HP counts down
 * strike by strike, the bar's red already at the HP the fight leaves and
 * the HP still to go in purple past it. HP above max (Overheal) fills the
 * red and shows in blue over it, full when it reaches the Overheal
 * ceiling; while it shows, the fight's purple and a heal's growth are
 * drawn on the blue. */
/** The Aether Shield's counter and bar, once the Shield is owned: its HP and
 * its most over a bar whose paler layer shows what it holds above that; while
 * it regrows, the turns left over a hollow bar that grows to the full width
 * turn by turn, and fills in as it reforms. */
function renderShield(game: Game) {
  const p = game.run.player, max = p.shieldMax, owned = max !== undefined, regrow = game.run.shieldRegrow, now = performance.now();
  el("vitals").classList.toggle("has-shield", owned);
  el("shield-readout").hidden = !owned;
  el("shield-track").hidden = !owned;
  if (!owned) return;
  const shield = regrow ? 0 : game.fights.shownShield(now), over = Math.max(0, shield - max);
  el("shield-readout").classList.toggle("regrowing", !!regrow);
  el("shield-track").classList.toggle("regrowing", !!regrow);
  el("shield-fill").classList.toggle("reforming", now - game.shieldFormedAt < SHIELD_FILL_MS);
  text("shield-hp", regrow ? `${shortAmount(regrow.left)} ${regrow.left === 1 ? "turn" : "turns"} to rebuild` : `${shortAmount(whole(shield))} / ${shortAmount(whole(max))}`);
  el("shield-readout").dataset.tip = regrow
    ? `Shield regrowing: ${regrow.left.toLocaleString("en-US")} of ${regrow.of.toLocaleString("en-US")} turns left`
    : `Shield HP: ${whole(shield).toLocaleString("en-US")} / ${whole(max).toLocaleString("en-US")}`;
  el("shield-fill").style.width = `${max ? (100 * Math.min(shield, max)) / max : 0}%`;
  el("shield-over").style.width = `${max ? Math.min(100, (100 * over) / max) : 0}%`;
  el("shield-regrow").style.width = regrow ? `${(100 * (regrow.of - regrow.left)) / regrow.of}%` : "0";
}

export function renderVitals(game: Game) {
  const p = game.run.player, hp = game.fights.shownHp(performance.now());
  // Shortened from 10,000 like the purse, so the line stays one line on a
  // phone; the exact HP is in the tooltip.
  text("hp", `${shortAmount(wholeHp(hp))} / ${shortAmount(whole(p.maxHp))}`);
  const ceiling = game.hpCeiling, upTo = ceiling > p.maxHp ? ` (Overheal up to ${whole(ceiling).toLocaleString("en-US")})` : "";
  el("hp").parentElement!.dataset.tip = `HP: ${wholeHp(hp).toLocaleString("en-US")} / ${whole(p.maxHp).toLocaleString("en-US")}${upTo}`;
  const over = hp > p.maxHp, span = Math.max(ceiling, hp) - p.maxHp;
  el("overheal").hidden = !over;
  renderHealthGain(game, span);
  const left = game.fights.encounter ? Math.min(hp, game.fights.endHp()) : hp;
  if (over) {
    el("health").style.width = "100%";
    el("overheal-fill").style.width = `${(100 * (Math.max(left, p.maxHp) - p.maxHp)) / span}%`;
    renderHealthLoss("health-loss", 0, p.maxHp);
    renderHealthLoss("overheal-loss", hp - Math.max(left, p.maxHp), span);
  } else {
    el("health").style.width = `${(100 * left) / p.maxHp}%`;
    renderHealthLoss("health-loss", hp - left, p.maxHp);
    renderHealthLoss("overheal-loss", 0, 1);
  }
  // ATK, DEF and the shroud shortened the same way, so the three fit on one
  // line on a phone; the exact amounts are in their tooltips.
  combatStat("attack", "ATK", whole(p.attack));
  combatStat("defense", "DEF", whole(p.defense));
  combatStat("shroud", "Shroud", whole(p.shroud ?? 0), ", damage blocked at the start of every fight");
  el("shroud-stat").hidden = !game.save.upgrades.shroud;
  renderShield(game);
  fitCombatStats();
  renderPurse(game);
  // Inside a run, blue and red keys show once the hero holds one, and stay
  // for the rest of the run; the forest shows only the keys a run starts with.
  const run = game.run;
  if (keysSeen.run !== run.seed) keysSeen = { run: run.seed, colors: new Set() };
  for (const k of ["yellow", "blue", "red"] as const) {
    text(k, keyCount(p.keys[k]));
    if (p.keys[k] > 0) keysSeen.colors.add(k);
    el(k).parentElement!.hidden = run.outside ? p.keys[k] <= 0 : k !== "yellow" && !keysSeen.colors.has(k);
  }
  const skeletonKeys = p.skeletonKeys ?? 0;
  text("skeleton", skeletonKeys);
  el("skeleton-key").hidden = skeletonKeys < 1;
  // Food, after the keys, once the run holds some; the row closes up so all four fit on a phone.
  const food = p.food ?? 0;
  text("food", keyCount(food));
  el("food-stat").hidden = food <= 0;
  el("food-stat").parentElement!.classList.toggle("with-food", food > 0);
}

/** The last heal the HP bar has filled up to. */
let shownHeal = 0;
/** A potion just picked up or drunk: the red fill starts at the HP before it with the
 * HP it healed in blue beyond, and grows over the blue in a
 * second. A heal to above max HP does so on the Overheal bar instead
 * (`span` HP across), from the Overheal before it, the red simply full.
 * A fight starting, or the next potion, stops it where it is. */
function renderHealthGain(game: Game, span: number) {
  const heal = game.lastHeal, bars = [["health", "health-gain"], ["overheal-fill", "overheal-gain"]] as const;
  const settle = () => {
    for (const [fill, gain] of bars) {
      el(fill).classList.remove("healing");
      el(gain).classList.remove("healing");
      el(gain).style.width = "0%";
    }
  };
  if (game.fights.encounter) settle();
  if (!heal || heal.id === shownHeal) return;
  shownHeal = heal.id;
  // Only the heal the HUD is looking at now fills up; one from before a
  // reload or a new run is simply there.
  if (heal.to !== game.run.player.hp || game.fights.encounter) return;
  const max = game.run.player.maxHp, over = heal.to > max;
  const [from, healed, across] = over ? [Math.max(heal.from, max) - max, heal.to - Math.max(heal.from, max), span] : [heal.from, heal.to - heal.from, max];
  const [fillId, gainId] = bars[over ? 1 : 0], fill = el(fillId), gain = el(gainId);
  settle();
  fill.style.width = `${(100 * from) / across}%`;
  gain.style.width = `${(100 * healed) / across}%`;
  void fill.offsetWidth; // Lay out the starting widths before the transition.
  fill.classList.add("healing");
  gain.classList.add("healing");
  gain.style.width = "0%";
  fill.addEventListener("transitionend", settle, { once: true });
}

/** The HP the fight being played out is still to cost, shown in purple just
 * past the HP it leaves on bar `id` (`across` HP wide), shrinking strike
 * by strike; any left once the fight settles shrinks away over a second. */
function renderHealthLoss(id: "health-loss" | "overheal-loss", lost: number, across: number) {
  const bar = el(id);
  if (lost > 0) {
    bar.classList.remove("settling");
    bar.style.width = `${(100 * lost) / across}%`;
  } else if (bar.style.width && bar.style.width !== "0%") {
    bar.classList.add("settling");
    bar.style.width = "0%";
  }
}

/** The boons waiting when the Shrine bar was last drawn, so the diamond
 * flashes as another arrives (null before the first draw, so a reload
 * with boons waiting doesn't flash). */
let shrineWaiting: number | null = null;

/** Once Shrines are researched, inside a Tower run: the Shrine bar under
 * the XP bar, filling from the latest boon's floor to the next's, the
 * floors left under it, and on its left end a diamond with the boons
 * waiting to be picked (lit while any wait, flashing as one arrives). */
function renderShrine(game: Game) {
  const shrine = game.shrine, open = shrine.open, bar = el("shrine-bar");
  bar.hidden = !open;
  if (!open) {
    shrineWaiting = null;
    return;
  }
  const waiting = shrine.unspent, next = shrine.floorsToNext, diamond = el("shrine-diamond");
  el("shrine-fill").style.width = `${100 * shrine.progress}%`;
  diamond.classList.toggle("lit", waiting > 0);
  if (shrineWaiting !== null && waiting > shrineWaiting) {
    diamond.classList.remove("flash");
    void diamond.offsetWidth;
    diamond.classList.add("flash");
  }
  shrineWaiting = waiting;
  text("shrine-left", waiting || "");
  text("shrine-next", next ?? "");
  const pick = waiting ? `${waiting} boon${waiting === 1 ? "" : "s"} to pick` : "no boons to pick";
  const left = next === null ? "every boon earned" : `next boon in ${next} floor${next === 1 ? "" : "s"}`;
  bar.setAttribute("aria-label", `Shrine: ${pick}, ${left}`);
}

/** Ignore's and Target's uses left, once each skill is owned; the Bombs and the provisions used at a press likewise. */
function renderCharges(game: Game) {
  renderShrine(game);
  for (const c of ["ignore", "target", "bomb"] as const) {
    const button = el(`${c}-stat`), left = c === "bomb" ? game.bombsLeft : game.chargesLeft(c), name = { ignore: "Ignore", target: "Target", bomb: "Bombs" }[c];
    button.hidden = c === "bomb" ? !game.save.provisions.bomb : !game.save.upgrades[c];
    button.classList.toggle("armed", game.armed === c);
    text(`${c}-left`, left);
    button.setAttribute("aria-label", `${name}: ${left} left`);
    button.setAttribute("aria-pressed", String(game.armed === c));
  }
  // The provisions used at a press: the uses left, and a boost going on
  // lit in its stat's colour, with the turns it has left.
  for (const id of USED_PROVISIONS) {
    const button = el(`${id}-stat`), left = game.provisionsLeft(id), boost = game.boostOf(id);
    const name = { heal: "Traveler's elixir", edge: "Vanguard Banner", guard: "Aegis charm" }[id];
    button.hidden = !game.save.provisions[id];
    button.classList.toggle("boosting", !!boost);
    text(`${id}-left`, left);
    button.setAttribute("aria-label", `${name}: ${left} left${boost ? `, active for ${boost.turns} more turn${boost.turns === 1 ? "" : "s"}` : ""}`);
    if (id !== "heal") {
      turnsTab(id, boost?.turns ?? null);
      const { percent, turns } = provisionBoost(game.save.archives, id);
      const title = `${name}: tap for +${percent}% ${id === "edge" ? "ATK" : "DEF"} for ${turns} turns`;
      if (button.dataset.tip !== title) button.dataset.tip = title;
    }
  }
  // The Gold Key provisions hand themselves out: the keys each time, and
  // the floors until the next.
  const key = el("yellowKey-stat"), owned = game.save.provisions.yellowKey, floors = game.keyFloorsLeft;
  key.hidden = !owned || !!game.run.outside;
  text("yellowKey-left", owned);
  turnsTab("yellowKey", floors);
  const every = `Gold Key: ${owned} gold key${owned === 1 ? "" : "s"} every ${PROVISION_KEY_FLOORS} floors`;
  const label = floors === null ? every : `${every}. Next in ${floors} floor${floors === 1 ? "" : "s"}`;
  if (key.dataset.tip !== label) key.dataset.tip = label;
  key.setAttribute("aria-label", label);
}

/** A limited-use item's countdown on its top edge: `left` (turns or floors), or hidden with none. */
function turnsTab(id: string, left: number | null) {
  const tab = el(`${id}-turns`);
  tab.hidden = left === null;
  if (left !== null) text(`${id}-turns`, left);
}

/** Replays a brief white flash on `target`, as an acknowledgement (a class
 * card's instant Tap). */
export function flashWhite(target: Element) {
  target.classList.remove("flash-white");
  void (target as HTMLElement).offsetWidth;
  target.classList.add("flash-white");
  target.addEventListener("animationend", () => target.classList.remove("flash-white"), { once: true });
}
/** Replays a brief red flash on `target`, as a refusal. */
export function flashRed(target: Element) {
  target.classList.remove("flash-red");
  void (target as HTMLElement).offsetWidth;
  target.classList.add("flash-red");
  target.addEventListener("animationend", () => target.classList.remove("flash-red"), { once: true });
}

/** A refused purchase: the red flash, with red sparks bursting off `target`
 * (only the flash when motion is reduced). */
export function sparkRed(target: HTMLElement, reduceMotion: boolean) {
  flashRed(target);
  if (reduceMotion) return;
  target.querySelectorAll(".red-spark").forEach((s) => s.remove());
  const SPARKS = 8;
  for (let i = 0; i < SPARKS; i++) {
    const spark = document.createElement("i"), turn = (i + 0.5) / SPARKS;
    spark.className = "red-spark";
    spark.style.setProperty("--turn", `${turn}turn`);
    spark.addEventListener("animationend", () => spark.remove(), { once: true });
    target.append(spark);
  }
}

/** Current floor/depth under the tier climbed ("Tower 2", or a tournament
 * run's "Delve 3+"; in the forest, just the tier the entrance leads to), and the reward the run's new best
 * would pay. */
function renderProgress(game: Game) {
  const outside = !!game.run.outside,
    rules = MODES[game.mode];
  const tier = el("height-tier");
  tier.hidden = outside;
  // A tournament run's cave wears its +, for the stronger enemies.
  const t = game.tournamentRun;
  text("height-tier", (t ? caveLabel(t.league) : `${rules.words.tierName} ${game.save[game.mode].tier}`).toUpperCase());
  text("height-label", (outside ? rules.words.tierName : rules.words.progress).toUpperCase());
  const rawRunBest = game.run.maxHeight ?? game.run.height;
  const rawAllBest = game.save[game.mode].best;
  text("height", outside ? (game.mode === "delve" ? `${LEAGUE_INFO[game.delveLeague].cave}+` : game.save.tower.tier) : game.inDivineRoom ? DIVINE_FLOOR : displayedProgress(game.run.height));
  // Once Note Taking is researched, the floor number opens the run's notes.
  const notes = !outside && notesResearched(game.save), height = document.querySelector<HTMLElement>(".height")!;
  if (height.classList.contains("takes-notes") !== notes) {
    height.classList.toggle("takes-notes", notes);
    el("height").dataset.tip = notes ? `${capitalized(rules.words.run)} Notes` : "";
  }
  renderRunEarned(game);
  renderGoldBonus(game);
  renderBaseEnemy(game);
  const rewardEl = el("best-reward");
  // The Delve's depth pays nothing: it only scores a tournament.
  rewardEl.hidden = rawRunBest <= rawAllBest || !rules.pays;
  if (rewardEl.hidden || !rules.pays) return;
  text("best-reward-val", milestones(rules, rawAllBest, rawRunBest));
  text("best-reward-type", rules.pays.currency.toUpperCase());
  rewardEl.dataset.tip = rules.pays.newBest;
}

/** Inside a run, between lines under the floor: every Gold bonus applied,
 * multiplied together; pressed, it lists them (`toggleGoldBonusBox`). */
function renderGoldBonus(game: Game) {
  const button = el("gold-bonus"), inside = !game.run.outside;
  button.hidden = el("gold-bonus-divider").hidden = !inside;
  if (!inside) return;
  text("gold-bonus-val", factorText(goldMultiplierTotal(goldMultipliers(game.goldContext))));
}

/** A stat in a few characters: two decimals below 1,000 when not whole,
 * then to three figures, 1.21K, 12.3M … */
export const shortStat = (n: number) => (n < 1000 ? enemyStat(n) : shortAmount(Math.floor(n), 1000));
/** Under the floor inside a run, below a dividing line: the ATK, DEF and HP
 * of the normal enemy at the run's deepest point, as the board makes it. */
function renderBaseEnemy(game: Game) {
  const box = el("base-enemy"), divider = el("base-enemy-divider");
  const s = game.run.outside ? undefined : game.world.typicalEnemy?.(game.run.height);
  box.hidden = divider.hidden = !s;
  if (!s) return;
  text("base-enemy-atk", shortStat(s.attack));
  text("base-enemy-def", shortStat(s.defense));
  text("base-enemy-hp", shortStat(s.hp));
}

/** The run's Inspiration (Breakthrough in the Delve) last shown under the
 * floor, and the mode it was shown for. */
let earnedShown = { mode: "", amount: 0 };
/** On a line under the floor inside a run, once it has earned any: the mode's
 * currency icon and what the run has earned, flashing each time it rises. */
function renderRunEarned(game: Game) {
  const amount = game.run.outside ? 0 : game.save[game.mode].runCurrency, box = el("run-earned");
  box.hidden = amount < 1;
  const icon = el("run-earned-icon");
  if (icon.dataset.mode !== game.mode) {
    icon.dataset.mode = game.mode;
    icon.innerHTML = uiSprite(CURRENCY_SPRITES[game.mode]);
  }
  box.dataset.tip = `${MODES[game.mode].pays?.currency ?? ""} earned this ${MODES[game.mode].words.run}`;
  text("run-earned-val", String(amount));
  const rose = earnedShown.mode === game.mode && amount > earnedShown.amount;
  earnedShown = { mode: game.mode, amount };
  if (!rose || box.hidden) return;
  box.classList.remove("flash");
  void box.offsetWidth;
  box.classList.add("flash");
}

/** The ad buttons stand under the purse: the Gems' in the forest and
 * inside a run, in both modes, showing its Gems when they can be claimed,
 * an empty space while it waits; and inside a run beside it the Gold
 * ad's, with the boost time stored. Goals shows only in the forest. */
export function renderAdButton(game: Game) {
  const inside = !game.run.outside, button = el("gem-ad") as HTMLButtonElement;
  renderBoosts(game);
  el("section-pick").hidden = inside;
  button.classList.toggle("waiting", !game.gemFinder.adReady);
  button.disabled = !game.gemFinder.adReady;
  renderGemBank(game);
  renderGoldAd(game, inside);
}

/** Whether the Gem button's bank was full when last drawn, so the chime
 * plays once as it fills. */
let bankWasFull = false;
/** The Gem buttons (under the purse, and cinematic mode's) as the GEM
 * card's Gem Bank has them: the Gems every banked reward pays together;
 * with a bank, a blue fill rising across the button from the first reward
 * banked to the last, and a gold outline once it is full. */
function renderGemBank(game: Game) {
  // Waiting, the button (hidden) keeps the next reward's Gems.
  const bank = game.gemFinder.adBank, banking = bank.cap > 1, gems = bank.gems || bank.each, label = `Claim ${gems} Gems`;
  for (const id of ["gem-ad", "cinematic-gems"]) {
    const button = el(id);
    const amount = button.querySelector(".gem-ad-amount b");
    if (amount && amount.textContent !== String(gems)) amount.textContent = String(gems);
    button.classList.toggle("banking", banking);
    button.classList.toggle("full", banking && bank.full);
    if (banking) button.style.setProperty("--fill", bank.fill.toFixed(4));
    else if (button.style.getPropertyValue("--fill")) button.style.removeProperty("--fill");
    if (button.dataset.tip !== label) {
      button.dataset.tip = label;
      button.setAttribute("aria-label", label);
    }
  }
  const full = banking && bank.full;
  // The bank-full chime (`settings.gemBankChime`) rings as it fills.
  if (full && !bankWasFull && game.save.settings.gemBankChime) play("gemBankFull");
  bankWasFull = full;
}

/** The boosts on Gold running when last drawn, so the Gold bonus under
 * the floor is worked out again the second one starts or ends. */
let goldBoostsShown = "";
/** The boost table over the board's corner (`boost-table.ts`): the run's
 * Level-up Boost, the Gold ad's and the Golden Scarabs' boosts, counting
 * down each second (main's tick). */
function renderBoosts(game: Game) {
  const gold = renderBoostTable(game);
  if (gold !== goldBoostsShown) renderGoldBonus(game);
  goldBoostsShown = gold;
}

/** Boost time left, short enough for the narrow button: 18m, 1h40m. */
export function boostTime(ms: number) {
  const minutes = Math.ceil(ms / 60_000), h = Math.floor(minutes / 60), m = minutes % 60;
  return h ? `${h}h${m ? `${String(m).padStart(2, "0")}m` : ""}` : `${m}m`;
}

/** The Gold ad, inside a run: ×1.5 Gold for 20 minutes a claim, stored up
 * to two hours, glowing while the boost lasts (its time left is the boost
 * table's); closed once the store is within ten minutes of full
 * (`canClaimGoldBoost`). Gone
 * once Ad-Disable is owned (its ×1.5 Gold is for good), the Gems' button
 * stretching into its place. */
function renderGoldAd(game: Game, inside: boolean) {
  const button = el("gold-ad") as HTMLButtonElement, left = game.gemFinder.goldBoostLeft;
  button.hidden = !inside || adsOff(game.save);
  button.classList.toggle("active", left > 0);
  button.disabled = !game.gemFinder.goldAdReady;
  text("gold-ad-time", `+${GOLD_BOOST_MS / 60_000}m`);
  const label = left > 0
    ? `Gold ×${GOLD_BOOST_FACTOR}: ${boostTime(left)} left${button.disabled ? " (nearly full)" : `; claim ${GOLD_BOOST_MS / 60_000} more minutes`}`
    : `Claim Gold ×${GOLD_BOOST_FACTOR} for ${GOLD_BOOST_MS / 60_000} minutes`;
  button.dataset.tip = label;
  button.setAttribute("aria-label", label);
}

/** The mode the Goals / To Tower button was last drawn for (kept off the
 * DOM, so the UI snapshots don't change). */
let modeActionsShown: string | null = null;
/** Goals in the Tower's forest; in the Delve's, To Tower, back up the path
 * to the Tower's forest (`Game.swapForest`). */
function renderModeActions(game: Game) {
  const tower = game.mode === "tower";
  const floorsButton = el("section-pick") as HTMLButtonElement;
  if (modeActionsShown !== game.mode) {
    modeActionsShown = game.mode;
    floorsButton.innerHTML = tower ? "Goals" : `${uiSprite("tower", "ui-sprite to-tower-icon")}<span>To Tower</span>`;
    floorsButton.setAttribute("aria-label", tower ? "Goals" : "To Tower: back up the path to the Tower");
    floorsButton.dataset.tip = tower ? "Goals" : "To Tower";
    floorsButton.classList.toggle("to-tower", !tower);
  }
  // A dot while a Goals reward waits to be claimed.
  floorsButton.classList.toggle("notify", tower && game.notices.waiting("goals"));
}

function renderStatus(game: Game, overlay: BoardOverlay) {
  const infoDisplay = game.save.settings.infoDisplay;
  el("status-row").hidden = infoDisplay === "popup" || infoDisplay === "none";
  text("message", game.paused ? "Paused · take a breath." : overlay.statusLine() ?? forestMessage(game));
}

/** The status line's message, without the forest's hint to enter while a
 * lesson's note says what to do next instead. */
function forestMessage(game: Game) {
  const begin = MODES[game.mode].words.begin;
  if (!game.run.outside || !game.boardLesson || !game.message.endsWith(begin)) return game.message;
  return game.message.slice(0, -begin.length).trim();
}

/** Phoenix Spark in the run's limited-use list: the charges the run has
 * left (spent ones never come back). It acts by itself, so it is no button. */
function renderSparks(game: Game) {
  const spark = el("spark-stat"), left = game.sparksLeft;
  text("spark-left", left);
  spark.setAttribute("aria-label", `Phoenix Spark (${left}/${game.sparks})`);
  // Phoenix Spark, or Echoes of time and Phoenix Spark Count research, give charges.
  spark.hidden = !game.sparks;
}

/** The tab bar's mode button wears the active mode's art and name. */
function renderModeTab(game: Game) {
  const icon = el("mode-icon");
  if (icon.dataset.mode === game.mode) return;
  icon.dataset.mode = game.mode;
  icon.innerHTML = uiSprite(game.mode);
  const button = icon.parentElement!, name = capitalized(game.mode);
  button.dataset.tip = name;
  button.setAttribute("aria-label", name);
}

/** The forest's sign at the foot of the path, once the Delve is open: the
 * other mode's art over a down arrow. */
function renderForestSign(game: Game) {
  const sign = el("forest-sign"), other = game.mode === "tower" ? "delve" : "tower";
  sign.hidden = !game.canSwapForest;
  if (sign.hidden || sign.dataset.to === other) return;
  sign.dataset.to = other;
  sign.querySelector(".sign-icon")!.innerHTML = uiSprite(other);
  sign.querySelector(".sign-arrow")!.innerHTML = uiSprite("arrow-down");
  const label = other === "delve" ? "Down the path to the Delve" : "Down the path to the Tower";
  sign.dataset.tip = label;
  sign.setAttribute("aria-label", label);
}

/** The number on the Deck tab's dot, while it shows: the new cards and
 * those ready to ascend with the Rubies to pay (none, a plain dot, for a lesson alone). */
function renderDeckCount(game: Game) {
  const tab = document.querySelector<HTMLButtonElement>(`[data-tab="deck"]`);
  if (!tab) return;
  const count = !tab.hidden && tab.classList.contains("notify") ? game.notices.deckCount() : 0;
  if (count) {
    tab.dataset.count = count > 99 ? "99+" : String(count);
    tab.setAttribute("aria-label", `Deck, ${count} to look at`);
  } else delete tab.dataset.count;
}

/** The number on the Upgrades tab's dot in the forest: the Inspiration and
 * Breakthrough points to spend (none, a plain dot, for a lesson alone). */
function renderUpgradesCount(game: Game) {
  const tab = document.querySelector<HTMLButtonElement>(`[data-tab="upgrades"]`);
  if (!tab) return;
  const points = !tab.hidden && tab.classList.contains("notify") ? game.notices.upgradePoints() : 0;
  if (points) {
    const shown = heldAmount(game, points);
    if (tab.dataset.count !== shown) {
      tab.dataset.count = shown;
      tab.setAttribute("aria-label", `Upgrades, ${shown} points to spend`);
    }
  } else if (tab.dataset.count !== undefined) {
    delete tab.dataset.count;
    tab.setAttribute("aria-label", "Upgrades");
  }
}

function renderLockedTab(id: string, unlocked: boolean, name: string, hint: string) {
  const tab = document.querySelector<HTMLButtonElement>(`[data-tab="${id}"]`);
  if (!tab) return;
  tab.hidden = !unlocked;
  tab.dataset.tip = unlocked ? name : hint;
  tab.setAttribute("aria-label", unlocked ? name : `${name} (locked)`);
}
