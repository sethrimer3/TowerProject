import { ProvingGroundsDialog } from "./ui/proving-grounds-dialog.ts";
import { CaravanJourney } from "./ui/caravan-journey.ts";
import { enterFromMausoleum } from "./ui/catacombs-entry.ts";
import { CatacombView } from "./ui/catacomb-view.ts";
import { USED_PROVISIONS } from "./economy/provisions.ts";
import type { UpgradeId } from "./progression/upgrades.ts";
import type { TreeId } from "./progression/skill-trees.ts";
import "./styles/style.css";
import "./styles/medieval.css";
import "./styles/neon.css";
import "./styles/terminal.css";
import "./styles/desktop.css";
import "./styles/glyph.css";
import "./styles/ember.css";
import "./styles/zen.css";
import "./styles/bare.css";
import "./styles/arcade.css";
import "./styles/system.css";
import "./styles/orbit.css";
import "./styles/pixel.css";
import "./styles/doodle.css";
import "./styles/murk.css";
import "./styles/ui-sprites.css";
import "./styles/death-loop.css";
import "./styles/landscape.css";
import "./styles/battery.css";
import { drawKit, onSpritesLoaded } from "./sprites/kit.ts";
import { onSpriteFontLoaded } from "./sprites/font.ts";
import { gameLook } from "./theme-collection.ts";
import { themedBoardOf } from "./render/boards/themed-boards.ts";
import { loadProfile, persist } from "./save/save.ts";
import { chooseFirstHero } from "./ui/hero-picker.ts";
import { heroPortraitId } from "./sprites/hero-skins.ts";
import { stampProfile } from "./save/profile.ts";
import { Game } from "./state.ts";
import { Renderer } from "./render/rendering.ts";
import { bindInput } from "./input.ts";
import { FrameLoop } from "./frame-loop.ts";
import { BATTERY_BOARD } from "./render/boards/battery-board.ts";
import { onBatteryExit, renderBatteryHud } from "./ui/battery-hud.ts";
import { installDebugHooks } from "./debug-hooks.ts";
import { isBoard, type AppContext, type Tab } from "./ui/app.ts";
import { el, gemIcon, goldIcon, ticketIcon } from "./ui/dom.ts";
import { AdsWatch } from "./ui/ads-watch.ts";
import { showReviewPrompt } from "./ui/review-dialog.ts";
import { GOLD_BOOST_FACTOR, GOLD_BOOST_MS } from "./economy/gold-boost.ts";
import { buildShell } from "./ui/shell.ts";
import { drawSelectsUnder } from "./ui/game-select.ts";
import { BoardOverlay } from "./ui/board-overlay.ts";
import { CardLevelUps } from "./ui/card-level-up.ts";
import { renderFrameTint } from "./ui/frame-tint.ts";
import { boardHeadingStale, flashRed, flashWhite, handCardTip, renderAdButton, renderEventsButtons, renderMailButton, renderMissionsButton, renderShopDot, renderTournamentButton, renderBoardHeading, renderHud, renderHandMore, renderVitals, purseFrame, togglePurseRates } from "./ui/hud.ts";
import { ResearchPage } from "./ui/research-page.ts";
import { confirmAction, RunEndDialog } from "./ui/dialogs.ts";
import { showCurrencies } from "./ui/currencies-dialog.ts";
import { RunNotesDialog } from "./ui/run-notes-dialog.ts";
import { closeRunMenu, toggleRunMenu } from "./ui/run-menu.ts";
import { Cinematic } from "./ui/cinematic.ts";
import { GoalsPage } from "./ui/goals-page.ts";
import { SkillTreePage } from "./ui/skill-tree-page.ts";
import { ResearchToasts, researchToast, trainingToast } from "./ui/research-toast.ts";
import { GearPage } from "./ui/gear-page.ts";
import { DeckPage } from "./ui/deck-page.ts";
import { RunTrainingBar } from "./ui/run-training-bar.ts";
import { showHeldArcanum } from "./ui/arcana-panel.ts";
import { holdTabs, renderBoardLesson, towerTabPressed } from "./ui/board-lesson.ts";
import { openSettings, renderSettingsPage } from "./ui/settings-page.ts";
import { SOUND_SETTINGS } from "./save/settings.ts";
import { ShopPage } from "./ui/shop-page.ts";
import { play, playUnlessOther } from "./sound.ts";
import { ANYWHERE_CUES } from "./shown.ts";
import { CUE_STALE_MS } from "./render/board-sounds.ts";
import { applyUiTheme, bindFeedback } from "./ui/medieval.ts";
import { gemSparkle, goldSparkle } from "./ui/flourish.ts";
import { TournamentClient } from "./tournament/client.ts";
import { stubTournament } from "./tournament/server.ts";
import { TournamentPage } from "./ui/tournament-page.ts";
import { TournamentEntry } from "./ui/tournament-entry.ts";
import { revealReward } from "./ui/reward-reveal.ts";
import { toggleGoldBonusBox } from "./ui/gold-bonus-box.ts";
import { refreshEnemyOddsBox, toggleEnemyOddsBox } from "./ui/enemy-odds-box.ts";
import { bindFloorTip } from "./ui/floor-tip.ts";
import { showCardTip } from "./ui/card-tip.ts";
import { openCrystalBoost } from "./ui/crystal-boost.ts";
import { installTips, registerTip } from "./ui/tips.ts";
import { hasTap, refusalWords } from "./cards/class-taps.ts";
import type { CardId } from "./cards/cards.ts";
import { MailClient } from "./mail/client.ts";
import { postStubMail, stubMail } from "./mail/server.ts";
import { MailDialog } from "./ui/mail-dialog.ts";
import { MissionsPage } from "./ui/missions-page.ts";
import { EventsPage } from "./ui/events-page.ts";
import { RelicsPage } from "./ui/relics-page.ts";
import { CodexPage } from "./ui/codex-page.ts";
import type { CodexTarget } from "./codex/codex.ts";
import { noteDiscoveries } from "./codex/discovery.ts";
import { showDivineRelic } from "./ui/relic-pop.ts";
import { ShrinesPage } from "./ui/shrines-page.ts";
import { showShrine } from "./ui/shrine-dialog.ts";
import { uiLook } from "./theme-collection.ts";
import { showOfflineGold } from "./ui/offline-gold-dialog.ts";
import { dropGold } from "./ui/gold-drop.ts";

// Wires the pages together: builds the shell, creates the game and renderer,
// and routes navigation, HUD refreshes and input between the ui/ modules.

buildShell(document.querySelector<HTMLDivElement>("#app")!);
// Every dropdown, on any page or dialog, is the game's own (game-select.ts).
drawSelectsUnder(document.querySelector<HTMLDivElement>("#app")!);
const profile = loadProfile();
const game = new Game(profile.save);
// The game's own tooltips (ui/tips.ts): a hand card's is its info, built as it opens.
installTips();
registerTip(".hand-card", (card) => (card.dataset.card ? handCardTip(game, card.dataset.card as CardId) : ""));
let choosingFirstHero = profile.isNew;
// A new profile (or one from before profiles kept the date) is made now.
stampProfile(game.save, game.clock());
// The time since the app was last open is time offline, before anything
// saves (and marks the app open now): it may owe Offline Gold.
const offlineGrant = game.arriveOffline();
// The Forge smelted while the app was closed: shown with Offline Gold. Its
// idle workers' Mana counts up to the offline limit.
const forgedAway = game.forge.settleAway();
// The Catacombs bank time away now and report it when their screen opens.
const catacombBanked = game.catacombs.arrive(game.clock());
applyUiTheme(game.save);
bindFeedback({
  // The Gem bank's chime answers only to its own setting, not Master Sound.
  sound: (kind) => (kind === "gemBank" || game.save.settings.sound) && game.save.settings[SOUND_SETTINGS[kind]],
  look: () => (game.save.settings.batterySaver ? "battery" : uiLook(game.save)),
  medieval: () => uiLook(game.save) === "medieval",
  reduceMotion: () => game.save.settings.reduceMotion,
});
// The frame loop settles fights as they finish playing out.
game.fights.playsFights = true;
// The hero walks in through the forest's entrance before the run begins.
game.animatesEntrance = true;
const renderer = new Renderer(document.querySelector("#world")!, game);
/** Asks the frame loop for its next frame now (Battery saver waits between
 * frames otherwise); set once the loop starts. */
let wakeFrames = () => {};
onSpriteFontLoaded(() => renderVitals(shownGame()));
window.addEventListener("resize", () => renderVitals(shownGame()));
function renderPortrait() {
  const portraitCtx = (document.querySelector("#portrait-sprite") as HTMLCanvasElement).getContext("2d")!;
  portraitCtx.clearRect(0, 0, 24, 24);
  const { heroSkin, batterySaver } = game.save.settings;
  if (!batterySaver && heroSkin !== "classic" && !catacombView.active) {
    drawKit(portraitCtx, heroPortraitId(heroSkin));
    return;
  }
  const themed = batterySaver ? BATTERY_BOARD : themedBoardOf(gameLook(game.save));
  if (themed) {
    portraitCtx.save();
    themed.hero(portraitCtx, game.facing);
    portraitCtx.restore();
    return;
  }
  drawKit(portraitCtx, "hero-down");
}
let tab: Tab = "tower";
const modal = el("modal") as HTMLDialogElement;
const ctx: AppContext = {
  game,
  modal,
  returnPoint: () => renderer.heroClientPoint(),
  save,
  update,
  renderPage,
  navigate,
  confirm: (prompt, action) => confirmAction(ctx, prompt, action),
  welcomeHero: () => welcomeHero(),
  watchAd: (shown, grant) => adsWatch.watch(shown, grant),
};
// The run's notes (Note Taking), opened from the floor number or the run's summary.
const runNotes = new RunNotesDialog(ctx);
// The Tournament's server (a stand-in until it exists), and what waits on it.
const tournament = new TournamentClient(game, stubTournament(() => game.save.tournament, () => game.clock()));
const runEnd = new RunEndDialog(ctx, tournament, runNotes);
const provingGrounds = new ProvingGroundsDialog(game, modal, save, update, () => isBoard(tab), () => renderer.heroClientPoint());
const shownGame = () => provingGrounds.viewGame ?? game;
const tournamentPage = new TournamentPage(ctx, tournament, refreshTournament);
// The Delve's cave, the way into a tournament.
const tournamentEntry = new TournamentEntry(ctx, game, tournament);
// Mail's server (a stand-in until it exists), and the popup the forest's Mail button opens.
const mail = new MailClient(game.mail, stubMail(() => game.save, () => game.clock()));
const mailDialog = new MailDialog(ctx, mail, refreshMail);
// Tapping the forest's Blacksmith opens the Equipment screen, its Tournament Hall the Tournament page.
const cardLevelUps = new CardLevelUps(game);
const overlay = new BoardOverlay(game, renderer, openBlacksmith, () => navigate("tournament"), () => update(), () => enterFromMausoleum(ctx, () => catacombView.open()));
/** The Catacomb screen, which owns the board while it shows; the run plays on unseen behind it. */
const catacombView = new CatacombView(ctx, () => overlay.hide(), () => renderer.catchUp(), catacombBanked);
const skillTree = new SkillTreePage(ctx);
const research = new ResearchPage(ctx);
const gear = new GearPage(ctx);
const deck = new DeckPage(ctx);
const shop = new ShopPage(ctx);
const adsWatch = new AdsWatch(ctx, shop);
const goals = new GoalsPage(ctx);
const missions = new MissionsPage(ctx);
const events = new EventsPage(ctx);
const relics = new RelicsPage(ctx);
const shrines = new ShrinesPage(ctx);
const codex = new CodexPage(ctx, () => game.arcana.held.map((h) => h.id), followCodex);
/** Follows a Codex link to the page it names, opened on what it points at. */
function followCodex(to: CodexTarget) {
  if (to.page === "deck" && to.card) deck.focus(to.card);
  if (to.page === "upgrades") {
    if (to.skill) skillTree.focus(to.tree, to.skill);
    else skillTree.showTree(to.tree);
  }
  if (to.page === "research") research.show(to.tab);
  if (to.page === "gear") {
    if (to.screen === "equipment") gear.openEquipment();
    else gear.openArcana();
  }
  if (to.page === "shop" && to.offer) shop.focusOffer(to.offer);
  navigate(to.page);
}
// Cinematic mode: inside a run, the board alone. Its look is classes on the
// root, so it reaches what sits on the body too (the research toasts).
const cinematic = new Cinematic({
  settings: () => game.save.settings,
  // The Catacomb screen allows it too, while no lesson of its own waits.
  allowed: () =>
    isBoard(tab) && !provingGrounds.active && !deck.teaching && !document.querySelector("dialog[open]") &&
    (catacombView.active ? !document.querySelector(".catacomb-lesson") : !game.run.outside && !game.fallen && !game.boardLesson && !game.teachesSpeed),
  playing: () => (catacombView.active ? catacombView.playing : game.auto),
  now: () => game.clock(),
  show: (look) => {
    const root = document.documentElement;
    if (look.active && !root.classList.contains("cinematic")) {
      closeRunMenu();
      overlay.hide();
      catacombView.hideInspect();
      document.querySelector(".catacomb-odds-layer")?.remove();
    }
    root.classList.toggle("cinematic", look.active);
    root.classList.toggle("cinematic-dimmed", look.dimmed);
    el("cinematic-back").hidden = !look.back;
    renderCinematicGems();
  },
});
catacombView.cinematic = cinematic;
/** The ad's Gems in cinematic mode, with its option on, while they can be claimed. */
function renderCinematicGems() {
  el("cinematic-gems").hidden = !(cinematic.active && game.save.settings.cinematicGems && game.gemFinder.adReady);
}
// A run training purchase changes the hero, so the highlighted enemy's forecast too.
const runTraining = new RunTrainingBar(shownGame, () => {
  if(provingGrounds.active)provingGrounds.purchasesChanged();
  else {overlay.refresh(true);update();}
}, id => !provingGrounds.active || provingGrounds.allowsTraining(id), (held) => showHeldArcanum(ctx, held, shownGame()));
const researchToasts = new ResearchToasts(() => game.save.settings.reduceMotion);

/** Saves; `seen` (while the page shows) marks the app open now, so a
 * restart counts the time offline from here. */
function save(seen = !document.hidden) {
  if (choosingFirstHero) return;
  if (seen) game.save.offline.seenAt = game.clock();
  if (!persist(game.save))
    game.message = "Storage unavailable. Progress is kept for this session only.";
}
/** Refreshes the HUD from game state, saves, and asks a fallen hero's player what next. */
/** The Gems held when last updated: fewer now is Gems spent. */
let gemsWere = game.save.gems;
/** The sounds a page hears: Gems spent (the Shop's purchase sound, unless
 * what they bought has its own), and, while the board isn't showing to
 * play them, the game's sounds that belong to no board. */
function pageSounds() {
  if (game.save.gems < gemsWere) playUnlessOther("shopPurchase");
  gemsWere = game.save.gems;
  if (isBoard(tab)) return;
  const now = performance.now();
  for (const cue of new Set(game.cues.splice(0).filter((c) => ANYWHERE_CUES.has(c.cue) && now - c.at <= CUE_STALE_MS).map((c) => c.cue))) play(cue);
}
/** Whether the last update found the hero outside, so the one after a run
 * begins can close the menu. */
let wasOutside = !!game.run.outside;
function update() {
  wakeFrames();
  provingGrounds.check();
  if (game.caravanJourney) {
    // The first crossing to the Sunken Sands: the caravan's journey plays once.
    game.caravanJourney = false;
    new CaravanJourney(game.save.settings.reduceMotion);
  }
  const shown=shownGame();
  renderPortrait();
  followMode();
  if (boardHeadingStale(game)) renderBoardHeading(game, overlay);
  renderFrameTint(el("board-frame"), { mode: game.mode, outside: !!game.run.outside, atLake: game.atLake, tier: game.run.tier ?? 1,
    height: game.run.height, seed: game.run.seed, x: game.run.player.x, y: game.run.player.y });
  // Walking in through the entrance, the board's notes and buttons step aside for the view closing in.
  el("board").classList.toggle("walking-in", !!game.walkIn);
  // The menu folds away as the hero walks in (or the run begins at once), so the run starts with it closed.
  if (game.walkIn || (wasOutside && !game.run.outside)) closeRunMenu(game.save.settings.reduceMotion);
  wasOutside = !!game.run.outside;
  // Inside a run the tabs give way to an empty row, kept for the hand.
  document.querySelector("nav")!.classList.toggle("in-run", !shown.run.outside);
  // The Deck tutorials keep the player on its page until they reorder the
  // hand: in the forest only the Deck tab can be pressed.
  // The Archives lesson does the same with the Research tab and page, as
  // does the trainers lesson while the first trainer waits to be hired.
  const only = provingGrounds.active ? null : lessonTab();
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => (b.disabled = !!only && b.dataset.tab !== only));
  holdTabs(!provingGrounds.active && isBoard(tab) && (game.boardLesson === "research" || game.boardLesson === "hire"));
  // A trial shows its copied hand, or its Manual hand while the Manual tab is selected.
  renderHud(shown, renderer, overlay, {hand:runTraining.manualOpen ? undefined : provingGrounds.displayHand, manual: runTraining.manualOpen});
  overlay.flyClaims();
  if (runNotes.open) runNotes.refresh();
  refreshEnemyOddsBox(game);
  runTraining.render();
  if(!provingGrounds.active)renderBoardLesson(game, isBoard(tab), update, tab === "upgrades");
  provingGrounds.decorate();
  catacombView.decorate();
  const finished = [...game.research.done.splice(0).map(researchToast), ...game.training.done.splice(0).map(trainingToast)];
  if (finished.length) play("trained");
  pageSounds();
  researchToasts.add(finished);
  // The Codex remembers the arcana and Uniques the player has come across.
  if (!provingGrounds.active) noteDiscoveries(game.save.codex, game.save, game.arcana.held.map((h) => h.id));
  showDivineReveal();
  save();
  tournamentEntry.check();
  runEnd.check();
  // The run's end, a fall or a lesson takes cinematic mode away at once.
  if (cinematic.active) cinematic.tick();
  renderBatteryHud(shownGame());
}
/** The Divine Relic just taken from the builders' chest rises to the middle
 * of the screen, once; dismissed, the portal back opens (`Game.divineReveal`). */
let divineShown: Game["divineReveal"] = null;
function showDivineReveal() {
  const reveal = game.divineReveal;
  if (!reveal || reveal === divineShown) return;
  divineShown = reveal;
  showDivineRelic(reveal.relic, { obtained: true, reduceMotion: game.save.settings.reduceMotion, dismissed: () => { game.dismissDivineReveal(); update(); } });
}
/** The board follows the game's mode: walking down the forest path
 * swaps it (`Game.swapForest`) without a tab press. */
function followMode() {
  if (!isBoard(tab) || tab === game.mode) return;
  tab = game.mode;
  overlay.hide();
  renderer.weather.silence();
}
function renderPage() {
  if (tab === "deck") deck.render();
  if (tab === "gear") gear.render();
  if (tab === "upgrades") skillTree.render();
  if (tab === "research") research.render();
  if (tab === "settings") renderSettingsPage(ctx, overlay);
  if (tab === "shop") shop.render();
  if (tab === "goals") goals.render();
  if (tab === "tournament") tournamentPage.render();
  if (tab === "missions") missions.render();
  if (tab === "events") events.render();
  if (tab === "relics") relics.render();
  if (tab === "shrines") shrines.render();
  if (tab === "codex") codex.render();
}
/** Locked tabs point at the upgrade that unlocks them instead. */
function unlockTarget(id: string): string {
  const lock = LOCKED_TABS.get(id);
  if (!lock || game.save.upgrades[lock.skill]) return id;
  skillTree.focus(lock.tree, lock.skill);
  return "upgrades";
}
/** Tabs opened by a skill not yet owned: pressed, they open the Upgrades
 * page on that skill instead. */
const LOCKED_TABS = new Map<string, { skill: UpgradeId; tree: TreeId }>([
  ["deck", { skill: "combatStance", tree: "inspiration" }],
]);
/** The pages topped by the currencies bar. */
const CURRENCY_PAGES: string[] = ["upgrades", "research", "deck", "gear", "missions", "events", "shop"];
/** Whether a lesson keeps the player on the Deck page, or leads them to it. */
function deckLesson() {
  return deck.teaching;
}
/** The one tab a lesson leaves to press, if any: the trainers lesson's
 * Research tab while the first trainer waits to be hired, the Deck's lessons'
 * Deck tab, and the Archives lesson's Research tab, from the forest until its
 * note on the Research page is dismissed (inside a run, Back still leaves it). */
function lessonTab() {
  if (game.run.outside && game.training.mustHire) return "research";
  if (deckLesson()) return "deck";
  return game.boardLesson === "research" || (game.archivesLesson && game.run.outside) ? "research" : null;
}
/** Opens page `requested`: `board` is the active mode's board. Leaving the
 * board inside a run pauses the hand, and coming back plays it on as it
 * was (`Game.pauseForPage`). */
function navigate(requested: string) {
  const only = lessonTab();
  if (only && requested !== only) return;
  const id = unlockTarget(requested === "board" ? game.mode : requested) as Tab;
  // Cinematic mode is the board's alone.
  if (!isBoard(id)) cinematic.exit();
  // Only the board plays a fight out: leaving it settles one still playing.
  game.fights.finish();
  const from = tab;
  tab = id;
  if (id === "upgrades" || id === "gear" || id === "research" || id === "deck" || id === "goals") game.notices.shown(id);
  deck.shown(id === "deck");
  // The Shop's Back returns to the page that opened it.
  if (id === "shop" && from !== "shop") shop.open(from);
  // So does the Tournament page's.
  if (id === "tournament" && from !== "tournament") tournamentPage.open(from);
  // And the Missions screen's X.
  if (id === "missions" && from !== "missions") missions.open(from);
  // And the Events and Relics screens'. A relic shown at full size goes with its screen.
  document.querySelector(".relic-pop")?.remove();
  // A newly opened Equipment screen greets the first visit to the Gear page.
  if (id === "gear" && from !== "gear" && game.notices.waiting("equipment")) gear.openEquipment();
  // And the Arcana lesson leads to its tab.
  else if (id === "gear" && from !== "gear" && game.arcanaLesson) gear.openArcana();
  // The trainers lesson waits on the Research page's Training tab.
  if (id === "research" && from !== "research" && (game.training.lesson === "gift" || game.training.mustHire)) research.show("training");
  renderer.weather.silence();
  if (isBoard(id)) {
    game.switchMode(id);
    game.resumeFromPage();
    renderBoardHeading(game, overlay);
  } else {
    if (isBoard(from)) game.pauseForPage();
    game.cancelRoute();
  }
  showPage(id);
  // The Goals screen opens afresh, on the tower the forest leads to; the
  // Events and Relics screens too, once they show.
  if (id === "goals" && from !== "goals") goals.open();
  else if (id === "events" && from !== "events") events.open(from);
  else if (id === "relics" && from !== "relics") relics.open(from);
  else if (id === "shrines" && from !== "shrines") shrines.open(from);
  else if (id === "codex" && from !== "codex") codex.open(from);
  // Settings opens on its main page, whichever menu was open when it was left.
  else if (id === "settings" && from !== "settings") {
    openSettings();
    renderPage();
  }
  else renderPage();
  update();
}
/** Opens the Gear page on its Equipment screen. */
function openBlacksmith() {
  gear.openEquipment();
  navigate("gear");
}
/** Shows page `id` and marks its tab; the stats sit over the board, and
 * the currencies bar tops the pages that spend them, every currency on each. */
function showPage(id: Tab) {
  el("stats").toggleAttribute("hidden", !isBoard(id));
  el("currencies").toggleAttribute("hidden", !CURRENCY_PAGES.includes(id));
  const page = isBoard(id) ? "board" : id;
  document.querySelectorAll(".page").forEach((p) => p.classList.toggle("active", p.id === page));
  document.querySelectorAll<HTMLElement>("[data-tab]").forEach((b) => {
    const open = b.dataset.tab === id || (b.dataset.tab === "board" && isBoard(id));
    b.classList.toggle("selected", open);
    b.setAttribute("aria-current", open ? "page" : "false");
  });
}

// Pressing a hand card inside a run sends the hero to its target, ahead
// of the others; a card that can't reach one, or a press while an earlier
// one still heads for its target, flashes red, the first saying so a moment.
el("hand").onclick = (e) => {
  const card = (e.target as HTMLElement).closest<HTMLElement>(".hand-card");
  if (!card) return;
  // A card's Mana Crystal button opens its Mana Crystal Boost, never pressing the card.
  if ((e.target as HTMLElement).closest(".crystal-tap")) {
    if (game.crystalsLive) openCrystalBoost({ game, save: () => ctx.save(), update }, card);
    return;
  }
  // In a trial, the same: a class card taps, any other leads (provingGrounds.pressCard).
  if (provingGrounds.active) {
    const pressed = provingGrounds.pressCard(Number(card.dataset.handSlot));
    if (pressed === "tapped") flashWhite(card);
    else if (pressed !== "lasting" && pressed !== "focused") {
      flashRed(card);
      if (pressed) showCardTip(card, pressed);
    }
    return;
  }
  if (game.run.outside) return;
  // A class card's press taps it: an instant Tap flashes it white, a lasting
  // one outlines it white while it works (renderHand), a refused one flashes red.
  const id = card.dataset.card as CardId;
  if (hasTap(id)) {
    const tapped = game.tapClass(Number(card.dataset.handSlot));
    if (tapped === "tapped") flashWhite(card);
    else if (tapped !== "lasting") {
      flashRed(card);
      showCardTip(card, refusalWords(id, tapped));
    }
    return update();
  }
  const result = game.focus(Number(card.dataset.handSlot));
  if (result === "noPath" || result === "busy") flashRed(card);
  // Why it was refused, in the words a trial uses too (Game.pressRefusal).
  if (result === "noPath") showCardTip(card, game.pressRefusal(id));
  update();
};
// With no scrollbar shown, a mouse wheel scrolls a hand wider than the screen sideways.
el("hand").addEventListener("wheel", (e) => {
  const row = el("hand");
  if (!e.deltaY || row.scrollWidth <= row.clientWidth) return;
  row.scrollLeft += e.deltaY;
  e.preventDefault();
}, { passive: false });
el("hand").addEventListener("scroll", renderHandMore, { passive: true });
new ResizeObserver(renderHandMore).observe(el("hand"));
// Ignore, Target and Bombs: readied by their button, used by the next board tap.
for (const c of ["ignore", "target", "bomb"] as const)
  el(`${c}-stat`).onclick = () => {
    // In a trial only the Bombs work: readied for the next tap on a foe.
    if(provingGrounds.active){if(c==="bomb" && provingGrounds.armBomb()==="spent")flashRed(el(`${c}-stat`));update();return;}
    overlay.hide();
    if (game.arm(c) === "spent") flashRed(el(`${c}-stat`));
    update();
  };
// The provisions used at a press: a refusal (HP full, a boost already
// going on, none left) flashes red.
for (const id of USED_PROVISIONS)
  el(`${id}-stat`).onclick = () => {
    if (provingGrounds.active) {
      const used = provingGrounds.useProvision(id);
      if (used !== "used" && used !== "unavailable") flashRed(el(`${id}-stat`));
      update();
      return;
    }
    overlay.hide();
    const result = game.useProvision(id);
    if (result !== "used" && result !== "unavailable") flashRed(el(`${id}-stat`));
    save();
    update();
  };
/** A board tap: in cinematic mode, a floating Gem's or one toward leaving
 * it; else where a readied Ignore, Target or Bomb goes, else the overlay's. */
function boardTap(x: number, y: number) {
  if (cinematic.active) {
    if (game.gemFinder.collectAt(x, y) === null && !game.scarabFinder.collectAt(x, y)) cinematic.tap();
    return;
  }
  if (!game.armed) return overlay.tap(x, y);
  const c = game.armed, result = game.useArmed(x, y);
  if (result === "invalid" || result === "noPath") flashRed(el(`${c}-stat`));
  save();
  update();
}
// Goals: the Tower's checkpoints; in the Delve's forest, To Tower, back up
// the path to the Tower's forest, as the sign goes.
// The left rail, tapped anywhere but its buttons inside a run: the purse's
// Gold and Silver show the rates they are found at.
(document.querySelector(".portrait-actions") as HTMLElement).onclick = (e) => {
  if (!(e.target as Element).closest("button")) togglePurseRates(shownGame());
};
el("section-pick").onclick = () => {
  if (game.mode === "tower") return navigate("goals");
  overlay.hide();
  if (game.swapForest()) save();
  update();
};
for (const [id, step] of [["tier-prev", -1], ["tier-next", 1]] as const)
  el(id).onclick = () => {
    if (!game.travelForest(step)) return;
    save();
    update();
  };
for (const id of ["gem-ad", "cinematic-gems"])
  el(id).onclick = () => {
    // Every reward the bank holds, paid at once.
    const gems = game.gemFinder.adBank.gems;
    adsWatch.watch({ amount: String(gems), icon: gemIcon(), label: `${gems} Gems` }, () => {
      if (!game.gemFinder.claimAd()) return false;
      if (!game.save.settings.reduceMotion) gemSparkle(el(id));
      save();
      update();
      renderCinematicGems();
      return true;
    });
  };
// Cinematic mode's Back button: back to the whole page.
el("cinematic-back").onclick = () => cinematic.exit();
// Any input lights a dimmed board and restarts cinematic mode's idle clock;
// in cinematic mode a tap off the board (on the dark around it) counts
// toward leaving, as one on it does, and Escape leaves.
for (const kind of ["pointerdown", "keydown", "wheel"] as const) window.addEventListener(kind, () => cinematic.input(), { capture: true, passive: true });
window.addEventListener("pointerup", (e) => {
  if (cinematic.active && e.isPrimary && !(e.target as Element).closest("canvas, button")) cinematic.tap();
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && cinematic.active) cinematic.exit();
});
el("gold-ad").onclick = () =>
  adsWatch.watch({ amount: `×${GOLD_BOOST_FACTOR}`, icon: goldIcon(), label: `Gold ×${GOLD_BOOST_FACTOR} for ${GOLD_BOOST_MS / 60_000} more minutes` }, () => {
    if (!game.gemFinder.claimGoldAd()) return false;
    if (!game.save.settings.reduceMotion) goldSparkle(el("gold-ad"));
    save();
    update();
    return true;
  });
el("gold-bonus").onclick = () => toggleGoldBonusBox(game);
el("base-enemy").onclick = () => toggleEnemyOddsBox(game);
el("currencies-open").onclick = () => showCurrencies(modal, game);
// The floor number (its tower and label with it) opens the run's notes, once Note Taking is researched.
document.querySelector(".height")!.addEventListener("click", (e) => {
  if ((e.target as Element).closest("#height, #height-label, #height-tier")) runNotes.show();
});
// Resting on the floor number or tapping it says the tier's highest floor.
bindFloorTip(game, () => !provingGrounds.active);
el("end-run").onclick = () => {
  closeRunMenu();
  if(provingGrounds.active)provingGrounds.leave();
  else {game.endRunPressed();runEnd.ask();}
};
// Shown at the foot of the height column while no card can act.
el("stuck-end-run").onclick = () => {if(provingGrounds.active)provingGrounds.leave();else {game.endRunPressed();runEnd.ask();}};
// Inside a run, the hamburger opens and closes the menu over the stats.
el("run-menu-toggle").onclick = () => toggleRunMenu(game.save.settings.reduceMotion);
modal.addEventListener("cancel", (e) => {
  // The defeat dialog waits for an answer.
  if (game.fallen) e.preventDefault();
});
// Battery saver's Back: turns it off, the page and board back to the themes chosen.
onBatteryExit(() => {
  game.save.settings.batterySaver = false;
  applyUiTheme(game.save);
  update();
});
el("auto-settings").onclick = () => {
  closeRunMenu();
  navigate("settings");
};
// The Codex, in the menu inside a climb and in the forest.
el("codex-button").onclick = () => {
  closeRunMenu();
  navigate("codex");
};
// Inside a run, the Shop under the hamburger opens the Shop, whose Back returns to the run.
el("run-shop").onclick = () => {
  closeRunMenu();
  navigate("shop");
};
// The Tournament button: at the top of the forest's actions column, and in
// the run's menu once the player has entered. While a tournament is open it
// leads to the Delve's forest, whose cave enters it; otherwise to its page.
el("tournament-button").onclick = () => {
  closeRunMenu();
  if (!game.toDelveForest()) return navigate("tournament");
  overlay.hide();
  navigate("board");
  update();
};
// The Missions button, in the forest's actions column and the run's menu.
el("missions-button").onclick = () => {
  closeRunMenu();
  navigate("missions");
};
// The Events button, in the forest's actions column and the run's menu.
el("events-button").onclick = () => {
  closeRunMenu();
  navigate("events");
};
// The Relics button, in the forest's menu.
el("relics-button").onclick = () => {
  closeRunMenu();
  navigate("relics");
};
// The Catacomb button, in the menu once a Catacomb run is under way.
el("catacombs-button").onclick = () => {
  closeRunMenu();
  catacombView.open();
};
// The Shrine Boons button, in the forest's menu once Shrines are researched.
el("shrines-button").onclick = () => {
  closeRunMenu();
  navigate("shrines");
};
// The run's Shrine bar: the boons waiting to be picked, or those taken.
el("shrine-bar").onclick = () => {
  overlay.hide();
  showShrine(ctx);
};
// The Mail button, in the forest's menu: the list of recent mail.
el("mail-button").onclick = () => {
  closeRunMenu();
  mailDialog.show();
};
// Inside a run, Research opens Training and the Archives with the run paused.
el("run-research").onclick = () => {
  closeRunMenu();
  navigate("research");
};
// The forest's review button: the Review Prompt's dialog.
el("review-prompt").onclick = () => {
  overlay.hide();
  showReviewPrompt(ctx, () => {
    save();
    update();
  });
};
// The forest's sign: down the path to the other mode's forest.
el("forest-sign").onclick = () => {
  overlay.hide();
  if (game.swapForest()) save();
  update();
};
// Inside a run the button plays and pauses the hand; playing clears a
// tapped tile's highlight and route.
el("auto").onclick = () => {
  if(provingGrounds.active)return provingGrounds.toggleAuto();
  if (!game.run.outside) game.toggleAuto();
  if (game.auto) overlay.dismiss();
  update();
};
// In the forest, Enter (under Goals) walks the hero to the entrance,
// starting the run as it steps on.
el("enter-run").onclick = () => {
  if (!game.run.outside) return;
  overlay.hide();
  game.headForEntrance();
  update();
};
// The speed arrows beside play/pause, inside a run.
el("speed-down").onclick = () => {
  if(provingGrounds.active)return provingGrounds.changeSpeed(-1);
  game.changeSpeed(-1);
  update();
};
el("speed-up").onclick = () => {
  if(provingGrounds.active)return provingGrounds.changeSpeed(1);
  game.changeSpeed(1);
  update();
};
document
  .querySelectorAll<HTMLButtonElement>("[data-tab]")
  .forEach((b) => (b.onclick = () => {
    if (b.dataset.tab === "board") towerTabPressed();
    navigate(b.dataset.tab!);
  }));
bindInput(
  game,
  renderer,
  boardTap,
  () => {
    overlay.refresh();
    update();
  },
  () => isBoard(tab) && !provingGrounds.active,
  cinematic,
);

/** Research completes on the wall clock, whatever page shows. */
function archivesTick() {
  provingGrounds.tick();
  const researched = game.research.settle().length > 0, trained = game.training.settle() > 0;
  // The Forge smelts on the clock too; its tab shows the bars as they come.
  if (Object.keys(game.forge.settle()).length) save();
  // New missions come every 8 hours on the clock, and the Event's daily.
  const given = game.missions.refresh(), released = game.events.refresh();
  const done = researched || trained || given || released;
  // Saved before anything is drawn, so what completed is kept even if the
  // page fails to show it.
  if (done) save();
  if (done) update();
  // The ad button comes back on the wall clock too, and the Shop's daily Gems.
  else {
    renderAdButton(shownGame());
    renderCinematicGems();
    renderShopDot(shownGame());
    renderTournamentButton(shownGame());
    renderMailButton(shownGame());
    renderMissionsButton(shownGame());
    renderEventsButtons(shownGame());
  }
  tournament.tick();
  // Entry closing takes the player out of the Delve's forest at once.
  if (game.leaveClosedDelve()) {
    overlay.hide();
    update();
    if (isBoard(tab)) tournamentEntry.showClosed();
  }
  // Cinematic mode's idle clock, and the Back button a tap showed.
  cinematic.tick();
  // A tournament opening (or ending, or the Tournament unlocked) asks the
  // server again, for the free Ticket and the results.
  const stage = `${game.tournament.unlocked}|${game.tournament.phase}`;
  if (stage !== tournamentStage) {
    tournamentStage = stage;
    void refreshTournament();
    // A prize left unclaimed comes as Mail as its Results end.
    void refreshMail();
  }
  // Past the grace, it is asked again each minute until the results are final.
  else if (game.tournament.awaitingResults && game.clock() - tournamentAskedAt >= 60_000) void refreshTournament();
  // Mail is asked for on arriving in the forest, and every few minutes there.
  const inForest = game.run.outside;
  if (inForest && (!wasInForest || game.clock() - mailAskedAt >= MailClient.POLL_MS)) void refreshMail();
  wasInForest = inForest;
  if (tab === "tournament") tournamentPage.rerender();
  if (tab === "missions") missions.rerender();
  if (tab === "events") events.rerender();
  if (tab === "research") research.archivesTick(done);
  if (tab === "shop") shop.tick();
  // The run's notes keep their clock running.
  if (runNotes.open) runNotes.refresh();
}
/** Whether the tick last saw the player in the forest, and when Mail's
 * server was last asked (the game's clock). */
let wasInForest = game.run.outside, mailAskedAt = -Infinity;
/** Asks Mail's server for the inbox, and redraws what shows it. */
async function refreshMail() {
  mailAskedAt = game.clock();
  await mail.refresh();
  update();
  mailDialog.rerender();
}
/** The Tournament's stage the tick last saw (unlocked, and its phase). */
let tournamentStage = `${game.tournament.unlocked}|${game.tournament.phase}`;
/** When the Tournament's server was last asked (the game's clock). */
let tournamentAskedAt = -Infinity;
/** Asks the Tournament's server for the live tournament, and celebrates the
 * free Ticket a newly opened one grants. */
async function refreshTournament() {
  tournamentAskedAt = game.clock();
  const granted = await tournament.refresh();
  if (granted)
    revealReward(
      { icon: ticketIcon("ticket-icon reward-ticket"), amount: "+1", kicker: "A NEW DELVE HAS BEGUN!", name: "Ticket", text: "Enter it through its cave: the trophy button leads there.", permanent: true },
      game.save.settings.reduceMotion,
    );
  update();
  if (tab === "tournament") tournamentPage.rerender();
}
const loop = new FrameLoop({
  game,
  renderer,
  modal,
  boardFrame: (time) => provingGrounds.frame(time) || catacombView.draw(time),
  background: (time) => {
    catacombView.frame(time);
  },
  // Behind the Catacombs the run plays on at its speed, drawn and heard by nothing.
  runBehind: () => catacombView.active && !provingGrounds.active,
  behind: () => {
    game.gains.length = 0;
    game.cues.length = 0;
  },
  boosts: (playing) => game.holdBoosts(playing),
  tab: () => tab,
  upgradesFrame: (time) => skillTree.drawParticles(time),
  researchFrame: (time) => research.frame(time),
  gearFrame: () => gear.frame(),
  archivesTick,
  update,
  vitals: () => {
    renderVitals(shownGame());
    renderBatteryHud(shownGame());
  },
  purse: (time) => purseFrame(shownGame(), time, !modal.open),
  highlight: () => {
    if(provingGrounds.active)return;
    overlay.track();
    overlay.placeSign();
    overlay.placeBoostTable();
    overlay.showFreeTraining();
    cardLevelUps.frame();
  },
  save,
});
wakeFrames = () => loop.wake();
// Hidden or shown again, the app was open until (or from) now.
document.addEventListener("visibilitychange", () => {
  loop.resetAutoTimer();
  save(true);
});
window.addEventListener("pagehide", () => save());
installDebugHooks(
  game,
  async () => {
    const refused = await tournament.begin();
    update();
    return refused;
  },
  async (draft) => {
    postStubMail(game.save, draft, game.clock());
    await refreshMail();
  },
);
// Start on the Tower board: stats showing, currencies (for the Upgrades, Deck and Gear pages) hidden.
el("stats").toggleAttribute("hidden", false);
el("currencies").toggleAttribute("hidden", true);
onSpritesLoaded(renderPortrait);
renderBoardHeading(game, overlay);
game.missions.refresh();
game.events.refresh();
update();
/** Start gameplay only after bootstrap has decoded artwork and revealed the UI. */
export function startGame() {
  renderVitals(game);
  renderHandMore();
  renderer.draw(performance.now());
  if (choosingFirstHero) welcomeHero(beginPlay);
  else beginPlay();
}

/** The welcome's choice of hero avatar, on a new profile and after Erase
 * all progress: nothing saves until it is made, then `then` runs. */
function welcomeHero(then?: () => void) {
  choosingFirstHero = true;
  chooseFirstHero(modal, (skin) => {
    game.save.settings.heroSkin = skin;
    choosingFirstHero = false;
    update();
    then?.();
  }, game.save.settings.reduceMotion);
}

function beginPlay() {
  loop.start();
  if (offlineGrant || Object.keys(forgedAway).length) offerOfflineGold();
  void refreshTournament();
  void refreshMail();
}
/** The Offline Gold owed as the app started, and the bars the Forge
 * smelted meanwhile: the run in progress waits while the dialog shows, and
 * Claim banks the Gold, drops it, and plays on. */
function offerOfflineGold() {
  const grant = game.save.offline.grant;
  if (!grant && !Object.keys(forgedAway).length) return;
  game.pauseForPage();
  showOfflineGold(modal, grant, () => {
    const gold = game.claimOfflineGold();
    game.resumeFromPage();
    save();
    update();
    dropGold(gold, game.save.settings.reduceMotion);
  }, forgedAway);
}
