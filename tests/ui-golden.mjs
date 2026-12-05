// Characterization snapshots for the DOM built in src/main.ts (pages, HUD,
// inspect panel, dialogs). Fixed saves are loaded with seeded randomness,
// a scripted walk clicks through every page, subtab, tooltip and dialog, and
// after each step the normalized `#app` HTML is hashed against
// tests/fixtures/ui.golden.json. Regenerate with UPDATE_GOLDEN=1 on the code
// *before* a UI refactor, then run without it after. Each run's HTML goes to a
// folder of its own, test-results/ui-runs/<source stamp>/, a recorded run's
// being the baseline later runs print the first differing line against
// (tests/results-dirs.mjs; tests/compare-runs.mjs compares two runs). It runs against the snapshot
// build through `vite preview` (tests/snapshot-preview.mjs; `npm run test:ui`
// builds it first).
// ONLY=<key prefixes> (or ONLY=failed) walks only the sections that can make
// a matching snapshot (each starts from its own fixture save, so it needs no
// other) and compares or records only those (tests/golden-filter.mjs).
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { bounded, startPreview } from "./snapshot-preview.mjs";
import { openMenu } from "./run-menu.mjs";
import { goldenFilter, NOTHING_MATCHED } from "./golden-filter.mjs";
import { resultsDirs } from "./results-dirs.mjs";

const UPDATE = process.env.UPDATE_GOLDEN === "1";
const GOLDEN = new URL("./fixtures/ui.golden.json", import.meta.url);
const filter = goldenFilter("ui");
const { out: OUT_DIR, baseline: BASELINE_DIR } = resultsDirs("ui", { update: UPDATE || !existsSync(GOLDEN), partial: filter.active });
const server = await startPreview(4190);
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : { channel: process.env.PLAYWRIGHT_CHANNEL || "msedge" }) });
let exitCode = 1;
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Seeded randomness from the first script on, and the fixture save (if any).
  await page.addInitScript(() => {
    let seed = 12345;
    const rng = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    // The game's random streams seed themselves from this once, as the page
    // loads; frame effects draw from their own stream, so no reseeding is
    // needed before a step that rolls a new run.
    Math.random = rng;
  // The random streams' start-up seeds, pinned by name, so they never depend
  // on which module (or the dev server's client) drew from Math.random first.
  globalThis.__pinnedSeeds = { game: 3513001552 };
  // The hand would keep stepping inside a run; snapshots need the board
  // still. It starts paused, and pressing play (or a card's Focus) shows it
  // playing without its turns ever running, so no snapshot races a step.
  globalThis.__handStartsPaused = true;
  globalThis.__handHeld = true;
    crypto.getRandomValues = (arr) => { for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(rng() * 2 ** 32); return arr; };
    const fixture = sessionStorage.getItem("__uiFixture");
    if (fixture) localStorage.setItem("towerdelve.v1", fixture);
  });

  /** Waits for the page's HTML and the HUD (filled in as the app starts), not
   * the load event, which also waits on every image. */
  const ready = async () => {
    await page.locator("#boot-loading").waitFor({ state: "hidden", timeout: 120000 });
    await page.locator("#hp").waitFor({ timeout: 30000 });
  };

  // A fixed clock (a Monday noon, GMT), so the Tournament button's countdown
  // and anything else that reads the time shows the same every run; timers
  // still run.
  await page.clock.setFixedTime(new Date("2026-10-05T12:00:00Z"));

  // --- Fixture saves, built in the page from the real defaults ---
  await page.goto(server.url, { waitUntil: "domcontentloaded" });
  await ready();
  const FIXTURES = await page.evaluate(async () => {
    const { defaults: newSave } = await import("/snapshot/save.js");
    const { Game } = await import("/snapshot/state.js");
    // Every fixture wears the Classic UI theme: the Medieval frame a new hero
    // starts in resizes the board, and the theme menus have their own steps.
    const newGame = () => {
      const s = newSave();
      s.settings.uiTheme = "classic";
      return s;
    };
    // Every fixture but the new game is past the first skills: Door & Key,
    // Enemy and Auto-Climb owned, their cards in the hand and met, and the
    // lesson pointing at KEY and DOOR done.
    const defaults = () => {
      const s = newGame();
      Object.assign(s.upgrades, { cardDoorKey: 1, cardEnemy: 1, autoClimb: 1 });
      s.hand = ["stairs", "door", "key", "monster"];
      s.seen.cards = [...s.hand];
      s.seen.met = [...s.hand];
      s.tutorials.keys = s.tutorials.autoClimb = s.tutorials.training = s.tutorials.research = s.tutorials.archives = true;
      s.tutorials.trainerGift = s.tutorials.trainers = true;
      // Past the first skills, the hero has looped through time: it holds the Chrono Anchor (divine.ts).
      s.divineRelics = ["chronoAnchor"];
      return s;
    };
    const make = (edit) => {
      const s = newGame();
      edit?.(s);
      return { save: JSON.stringify(s), targets: [] };
    };
    /** A save with a Tower run inside the tower at `rooms` floors up, built by
     * the real game so the run is valid. */
    const inside = (edit, rooms = 0) => {
      const s = defaults();
      s.tutorials.climb = true;
      edit?.(s);
      const g = new Game(s);
      g.switchMode("tower");
      g.newRun();
      for (let i = 0; i < rooms; i++) g.advanceTowerRoom();
      // One tile of every kind on this floor, so the inspect panel shows each.
      const targets = {};
      for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) {
        const t = g.world.tile(x, y), kind = t.kind === "door" ? `door-${t.color ?? t.door?.type}` : t.kind === "key" ? `key-${t.color}` : t.kind;
        targets[kind] ??= [x, y];
      }
      return { save: JSON.stringify(g.save), targets: Object.values(targets) };
    };
    const quiet = (s) => {
      s.settings.transition = "instant";
      s.settings.reduceMotion = true;
      s.settings.weatherSound = false;
    };
    const rich = (s) => {
      quiet(s);
      Object.assign(s.upgrades, { breakthrough: 1, trainingRespec: 1, questForKnowledge: 1, moveSpeed: 1, legacy: 1, revive: 1, combatStance: 1, buildout: 1, largerHand: 1, cardHeal: 1, bombs: 1, archives: 1, phoenixSpark: 1, greaterHeal: 1, recovery: 1, findPotion: 1, shroud: 1, undos: 1, extraKey: 1, elixirProvision: 1, whetstoneProvision: 1, aegisProvision: 1, trainers: 1, cardBlueKey: 1, pathToWealth: 1, physician: 1 });
      s.breakthrough = 37;
      s.tower.inspiration = 21;
      s.gold = 480;
      s.gems = 260;
      s.trainers = 1;
      s.tutorials.arcana = true;
      s.xp = 900;
      s.tower.reached = 41;
      s.tower.best = 41;
      s.delve.reached = 57;
      s.delve.best = 57;
      s.goals.mastered = { 1: [10, 30] };
      s.goals.cleared = { 1: [10, 20] };
      s.goals.claimed = { 2: [40] }; // Warp, unlocked at Tower II's floor 40
      s.provisions.heal = 2;
    };
    /** A Tower run whose hero, down to 1 HP, has just fallen to the first
     * enemy on the floor, the defeat dialog waiting. */
    const fallen = (edit) => {
      const s = defaults();
      s.tutorials.climb = true;
      quiet(s);
      edit?.(s);
      const g = new Game(s);
      g.switchMode("tower");
      g.newRun({ seed: 7 });
      const p = g.run.player;
      const beside = [];
      for (let y = 1; y < 16 && !beside.length; y++) for (let x = 1; x < 16 && !beside.length; x++)
        if (g.world.tile(x, y).kind === "enemy" && g.world.tile(x, y - 1).kind === "floor") beside.push(x, y - 1);
      Object.assign(p, { x: beside[0], y: beside[1], hp: 1 });
      g.move(0, 1, true);
      return { save: JSON.stringify(g.save), targets: [] };
    };
    /** A save waiting in the forest outside the Tower, built by the real game. */
    const forest = (edit) => {
      const s = defaults();
      edit?.(s);
      const g = new Game(s);
      g.switchMode("tower");
      g.newRun({ outside: true });
      return { save: JSON.stringify(g.save), targets: [] };
    };
    return {
      fresh: make(quiet),
      towerFloor: inside(quiet, 3),
      rich: inside(rich, 12),
      devStatus: inside((s) => {
        rich(s);
        s.settings.devMode = true;
        s.settings.accessAll = true;
        s.settings.infoDisplay = "status";
      }, 25),
      // Built last, so the fixtures above keep their run seeds.
      fallenBare: fallen(),
      // In the forest with Badges: a few owned, two on cards.
      badges: forest((s) => {
        rich(s);
        s.upgrades.cardBadges = 1;
        Object.assign(s.tutorials, { deck: true, removeCard: true, addCard: true, upgrades: true });
        s.badges = { owned: { hp: { copies: 4, pick: 0 }, xp: { copies: 1, pick: 0 }, hpGate: { copies: 3, pick: 1 }, charge: { copies: 2, pick: 0 } }, cards: { stairs: ["hp"], monster: ["charge"] }, rng: 99 };
      }),
      // In the forest of Tower II with its floor 60 completed: its Goal,
      // still to claim, opens Equipment; a few pieces owned, two worn.
      equipment: forest((s) => {
        rich(s);
        s.gold = 20000;
        s.tower.tiersOpen = s.delve.tiersOpen = 2;
        s.tower.tierRecords = { 1: { best: 100, reached: 100 } };
        s.tower.tier = 2;
        s.tower.best = s.tower.reached = 60;
        Object.assign(s.tutorials, { gear: true, upgrades: true });
        const item = (id, def, rarity, level, extra) => ({ id, def, rarity, level, slots: [], ...extra });
        Object.assign(s.equipment, {
          items: [
            item("e1", "knightsSword", "uncommon", 12, { spent: { gold: 3300, material: 70 }, slots: [{ effect: "ferocity", rarity: "uncommon", refinement: 7 }] }),
            item("e2", "knightsSword", "uncommon", 1), item("e3", "knightsSword", "uncommon", 4), item("e4", "knightsSword", "uncommon", 1),
            item("e5", "zenithGuard", "rare", 1, { locked: true }), item("e6", "steelCuirass", "common", 3), item("e7", "equilibriumTether", "uncommon", 1),
          ],
          equipped: { tower: { weapon: "e1", shield: "e5" }, delve: {} },
          materials: { ...s.equipment.materials, whetstone: 40, rivets: 12, amber: 3 },
          bars: { ...s.equipment.bars, whetstone: 4, rivets: 2 },
          pity: { ...s.equipment.pity, shield: 117 },
          nextId: 8,
        });
      }),
      // In the forest with the Tournament open (Tower I's floor 60 claimed):
      // Saturday's tournament entered and its Results over, and a score kept
      // for Wednesday's. Built last, so the fixtures above keep their seeds.
      tournament: forest((s) => {
        rich(s);
        s.goals.claimed = { 1: [60] };
        Object.assign(s.tutorials, { upgrades: true });
        s.tournament.tickets = 1;
        s.tournament.entries = {
          "2026-10-03": { best: 52, place: 0, entrants: 0, pending: null, entry: "2026-10-03#1" },
          "2026-10-07": { best: 70, place: 0, entrants: 0, pending: null, entry: "2026-10-07#1" },
        };
      }),
      // In the forest with Mail in the stand-in server's mailbox: an unread
      // outage notice with 20 Gems this morning, and yesterday's notice,
      // read, with nothing to claim. Built after the Tournament's, for the
      // same reason.
      mail: forest((s) => {
        quiet(s);
        Object.assign(s.tutorials, { enter: true, upgrades: true });
        s.gems = 50;
        const at = (iso) => Date.parse(iso);
        s.mail.stub = [
          { id: "notice", sentAt: at("2026-10-04T09:00:00Z"), subject: "Maintenance on Friday", body: "A short break at 02:00 GMT.\nAbout ten minutes.", items: [], read: true, claimed: false, hidden: false },
          { id: "outage", sentAt: at("2026-10-05T09:30:00Z"), subject: "Sorry about the outage", body: "The servers were down for about an hour this morning.\n\nHere are 20 Gems for the trouble.", items: [{ kind: "currency", currency: "gems", amount: 20 }], read: false, claimed: false, hidden: false },
        ];
      }),
      // In the forest with four missions, one complete, given this period,
      // in Tower II's reach, and 12 claimed this week with the first
      // weekly reward claimed. Built last, so no fixture before it changes.
      missions: forest((s) => {
        quiet(s);
        Object.assign(s.tutorials, { enter: true, upgrades: true });
        s.tower.tiersOpen = 2;
        const now = Date.parse("2026-10-05T12:00:00Z");
        s.missions.list = [
          { id: 1, type: "bosses", progress: 3, material: "silk" },
          { id: 2, type: "floors", progress: 4, material: "amber" },
          { id: 3, type: "basic", progress: 31, material: "rivets" },
          { id: 4, type: "potions", progress: 0, material: "whetstone" },
        ];
        s.missions.nextId = 5;
        s.missions.period = Math.floor(now / (8 * 3_600_000));
        s.missions.week = { id: Math.floor((Math.floor(now / 86_400_000) + 3) / 7), missions: 12, claimed: [0] };
      }),
      // In the forest with the Tournament and Events open (Tower I's floors
      // 60 and 70 claimed), on the first day of the event of 5 October:
      // its seven missions, two with tiers done, the login days' first tier
      // ready to claim, and one complete (already moved under the rest), none
      // new. Built last, so no fixture before it changes.
      events: forest((s) => {
        quiet(s);
        Object.assign(s.tutorials, { enter: true, upgrades: true });
        s.goals.claimed = { 1: [60, 70] };
        const now = Date.parse("2026-10-05T12:00:00Z"), day = Math.floor(now / 86_400_000);
        const types = ["login", "freeGems", "tournaments", "badges", "basic", "bosses", "potions"];
        const progress = [7, 13, 1, 25, 6000, 10, 100];
        s.events = {
          id: Math.floor((day + 3) / 14), missions: types.map((type, i) => ({ id: i + 1, type, progress: progress[i], ...(type === "login" ? { claimed: 0 } : {}) })), nextId: 8, rng: 12345,
          boosted: [], seen: [1, 2, 3, 4, 5, 6, 7], moved: [2], loginDay: day, counted: [], streaks: { run: "", floors: 0, hurt: false, interest: 0 },
        };
        s.medals = 75;
      }),
      // Badge Slots researched once: STAIRS holds GK < over Max HP, with
      // GK ≥ (in conflict with GK <) and Effective in the box, in the forest
      // and in a run inside. Built after the rest, so none of theirs changes.
      badgeSlots: forest((s) => {
        rich(s);
        s.upgrades.cardBadges = 1;
        Object.assign(s.tutorials, { deck: true, removeCard: true, addCard: true, upgrades: true });
        s.archives.levels.badgeSlots = 1;
        s.badges = { owned: { hp: { copies: 4, pick: 0 }, yellowGate: { copies: 1, pick: 0 }, yellowAtLeast: { copies: 1, pick: 0 }, effective: { copies: 3, pick: 0 } }, cards: { stairs: ["yellowGate", "hp"] }, rng: 99 };
      }),
      badgeSlotsRun: inside((s) => {
        quiet(s);
        s.upgrades.cardBadges = 1;
        s.archives.levels.badgeSlots = 1;
        s.badges = { owned: { hp: { copies: 4, pick: 0 }, hpGate: { copies: 1, pick: 0 } }, cards: { stairs: ["hpGate", "hp"] }, rng: 99 };
      }),
      // Note Taking researched, in a run inside: the floor number opens the
      // run's notes, as does the run's end dialog.
      notes: inside((s) => {
        quiet(s);
        s.upgrades.archives = 1;
        s.archives.levels.noteTaking = 1;
      }),
      // Shrine art fixtures are last so every existing run keeps its seed.
      shrinesForest: forest((s) => {
        quiet(s);
        Object.keys(s.tutorials).forEach(k => s.tutorials[k] = true);
        s.upgrades.archives = 1;
        Object.assign(s.archives.levels, { unlockShrines: 1, firstBoonChoice: 1, banBoons: 2, autoPickRanking: 4, autoPickBoons: 1 });
        s.shrines.firstChoice = "attack";
        s.shrines.ranking = ["maxHp", "attack", "gold"];
      }),
      shrinesRun: (() => {
        const s = defaults(); quiet(s);
        Object.keys(s.tutorials).forEach(k => s.tutorials[k] = true);
        s.upgrades.archives = 1;
        Object.assign(s.archives.levels, { unlockShrines: 1, autoPickBoons: 1 });
        const g = new Game(s); g.newRun({ seed: 7 });
        g.run.height = g.run.maxHeight = 199;
        g.run.shrine = { picked: [], rolls: 0, offer: ["attack", "goldMaxHp"] };
        return { save: JSON.stringify(g.save), targets: [] };
      })(),
      // Arcana: the first Arcanite in the forest; one owned, at its highest; and inside a run.
      arcanaForest: forest((s) => {
        quiet(s);
        Object.keys(s.tutorials).forEach(k => s.tutorials[k] = true);
        s.tutorials.arcana = false;
        s.arcanite = 20;
      }),
      arcanaMaxed: forest((s) => {
        quiet(s);
        Object.keys(s.tutorials).forEach(k => s.tutorials[k] = true);
        s.arcanite = 3;
        s.arcana.owned.ricochetShot = [31, 4, 14];
        s.arcana.owned.aurumBloom = [20, 38, 19];
        s.arcana.owned.overseer = [30, 60, 3];
        s.arcana.owned.thunderbolt = [35, 15, 16];
      }),
      arcanaRun: inside((s) => {
        quiet(s);
        s.arcana.owned.ricochetShot = [2, 1, 3];
        s.arcana.owned.aurumBloom = [1, 2, 3];
        s.arcana.owned.overseer = [1, 2, 3];
        s.arcana.owned.thunderbolt = [1, 2, 3];
      }),
      arcanaBoon: (() => {
        const s = defaults(); quiet(s);
        Object.keys(s.tutorials).forEach(k => s.tutorials[k] = true);
        s.upgrades.archives = 1;
        s.archives.levels.unlockShrines = 1;
        const g = new Game(s); g.newRun({ seed: 7 });
        g.run.height = g.run.maxHeight = 199;
        g.run.shrine = { picked: [], rolls: 0, offer: ["unlockArcanum", "attack"] };
        return { save: JSON.stringify(g.save), targets: [] };
      })(),
      // The first run inside with Auto-Climb, its note waiting.
      lessonAutoClimb: inside((s) => {
        quiet(s);
        s.tutorials.autoClimb = false;
      }),
      // Ten steps into the first floor at 2 steps a second: the speed lesson.
      lessonSpeed: (() => {
        const { save } = inside(quiet), s = JSON.parse(save);
        s.tower.run.notes = { startedAt: 0, steps: 10, keys: {}, doors: {}, potions: 0, attackShards: 0, defenseShards: 0, silver: 0 };
        return { save: JSON.stringify(s), targets: [] };
      })(),
      // Back in the forest at level 1, the first training points to spend.
      lessonTraining: forest((s) => {
        quiet(s);
        Object.assign(s.tutorials, { enter: true, upgrades: true, training: false });
        s.xp = 48;
      }),
      // The Aether Shield inside a run: standing, and regrowing. Built last, so
      // no fixture before them changes.
      shieldUp: inside((s) => {
        quiet(s);
        s.upgrades.aetherShield = s.upgrades.heroShield = 1;
      }),
      shieldRegrow: (() => {
        const { save } = inside((s) => {
          quiet(s);
          s.upgrades.aetherShield = s.upgrades.heroShield = 1;
        }), s = JSON.parse(save);
        s.tower.run.player.shield = 0;
        s.tower.run.shieldRegrow = { left: 900, of: 1200 };
        return { save: JSON.stringify(s), targets: [] };
      })(),
      lakeside: (() => {
        const s = defaults(); quiet(s);
        Object.keys(s.tutorials).forEach(k => s.tutorials[k] = true);
        s.tutorials.enemy = false;
        const g = new Game(s); g.newRun({ outside: true, seed: 7 });
        g.travelForest(-1); g.forestArrivalFrame(0); g.forestArrivalFrame(1000);
        return { save: JSON.stringify(g.save), targets: [] };
      })(),
      // Augment boons: an offer with one, the green row taken, and the arcanum's information. Last, for the seeds above.
      arcanaAugment: (() => {
        const s = defaults(); quiet(s);
        Object.keys(s.tutorials).forEach(k => s.tutorials[k] = true);
        s.upgrades.archives = 1;
        s.upgrades.onTheJob = 1;
        s.archives.levels.unlockShrines = 1;
        s.arcana.owned.overseer = [1, 2, 3];
        const g = new Game(s); g.newRun({ seed: 7 });
        g.run.height = g.run.maxHeight = 199;
        g.run.shrine = { picked: [], rolls: 0, offer: ["augmentOverseer", "attack"] };
        return { save: JSON.stringify(g.save), targets: [] };
      })(),
    };
  });

  // --- Snapshot helpers ---
  /** `#app` HTML, with crafted items' random UUIDs replaced by a placeholder. */
  const snapshot = () => page.evaluate(() =>
    document.querySelector("#app").outerHTML.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<uuid>"));
  /** After two animation frames have run (a busy machine can delay one, and
   * HTML the next frame would change, like a canvas it sizes, must not count
   * as settled): whether nothing is still moving. That is no route being
   * walked or fight playing out (`boardBusy`, from the app's debug hooks), no
   * finite CSS animation or transition running (endless ones, like the tile
   * glow's pulse, never finish), and no tile highlight fading out (its class
   * goes as the fade's timer hides it). */
  const quiet = () => page.evaluate(async () => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const animating = document.getAnimations().some((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity);
    return !window.boardBusy?.() && !animating && !document.querySelector(".fade-out");
  });
  /** Waits until nothing is moving and the HTML is the same on two checks in
   * a row, rather than a fixed time after every step. */
  async function settled() {
    let previous = null;
    for (let i = 0; i < 300; i++) {
      if (!(await quiet())) {
        previous = null;
        continue;
      }
      const html = await snapshot();
      if (html === previous) return html;
      previous = html;
    }
    throw Error("UI never settled");
  }
  const shots = {};
  async function shot(name) {
    if (shots[name]) throw Error(`Duplicate snapshot ${name}`);
    shots[name] = await settled();
  }
  /** Walks one section of the tour, unless the run is filtered to snapshots
   * it can't make; `owns` are its snapshot names' prefixes. */
  async function section(...args) {
    const walk = args.pop();
    if (filter.wants(...args)) await walk();
  }
  async function load(name) {
    await page.evaluate((f) => sessionStorage.setItem("__uiFixture", f), FIXTURES[name].save);
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready();
    await page.evaluate(() => document.fonts.ready);
  }
  const click = (selector) => page.locator(selector).first().click();
  /** Clicks a button in the run's menu, opening the menu first inside a run. */
  const menuClick = async (selector) => {
    await openMenu(page);
    await click(selector);
  };
  const tab = (id) => click(`[data-tab="${id}"]`);
  /** Taps Tower tile (x, y): the Tower view is fixed on the 17 × 17 room. */
  async function tapTile(x, y) {
    const box = await page.locator("#world").boundingBox(), s = box.width / 17;
    await page.mouse.click(box.x + (x + 0.5) * s, box.y + (16 - y + 0.5) * s);
  }
  /** Ends the current run and returns to the forest, where the tabs show. */
  async function leaveRun() {
    await menuClick("#end-run");
    await click("#confirm");
    await page.waitForFunction(() => !document.querySelector("#modal").open && !document.querySelector("nav").classList.contains("in-run"));
  }
  async function closeModal() {
    await page.evaluate(() => document.querySelector("#modal").open && document.querySelector("#modal").close());
  }

  // --- Scripted walks ---
  /** Taps round the Tower board a fixture loads onto. */
  async function boardTour(prefix, fixture) {
    await shot(`${prefix}.tower`);
    const tiles = [[8, 1], [8, 3], [3, 8], [13, 8], [8, 13], [1, 1], [15, 15], ...FIXTURES[fixture].targets];
    for (const [x, y] of tiles) {
      if (shots[`${prefix}.tap.${x}.${y}`]) continue;
      await tapTile(x, y);
      await shot(`${prefix}.tap.${x}.${y}`);
    }
    if (prefix === "dev") {
      // Always exercise a manual step, independently of which tile
      // the preceding inspection tour last selected.
      await page.evaluate(() => document.activeElement?.blur());
      await page.keyboard.press("ArrowUp");
    } else {
      // Outside Dev mode, a confirming tap explains that the hand moves.
      await tapTile(8, 2);
      await tapTile(8, 2);
    }
    await shot(`${prefix}.walked`);
  }
  /** Drags the hand's card in slot `from` onto slot `to` on the Deck page. */
  async function dragCard(from, to) {
    const a = await page.locator(`.deck-card[data-slot="${from}"]`).boundingBox();
    const b = await page.locator(".deck-slot").nth(to).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
  }
  /** Drags deck card `id` onto hand slot `to`. */
  async function dragFromDeck(id, to) {
    const a = await page.locator(`.deck-add[data-add="${id}"]`).boundingBox();
    const b = await page.locator(".deck-slot").nth(to).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
  }
  /** The Deck's first visit teaches the drag, then taking a card out and
   * adding one; then the hand reorders and changes freely. */
  async function deckTour(prefix) {
    await tab("deck");
    await shot(`${prefix}.deck.tutorial`);
    await dragCard(0, 3);
    await shot(`${prefix}.deck.praise`);
    await click("#deck-praise-ok");
    await shot(`${prefix}.deck.remove`);
    await click('[data-remove="monster"]');
    await shot(`${prefix}.deck.removePraise`);
    await click("#modal h2");
    await shot(`${prefix}.deck.addNote`);
    await click("#deck-add-note");
    await shot(`${prefix}.deck`);
    await dragCard(2, 0);
    await shot(`${prefix}.deck.reordered`);
    await page.locator('#deck-hand [data-deck-card="door"] .deck-card').focus();
    await page.keyboard.press("ArrowDown");
    await shot(`${prefix}.deck.returned`);
    // Pressing a card shows what it does, as its reveal did.
    await click('.deck-card[data-slot="0"]');
    await shot(`${prefix}.deck.handCard`);
    await page.keyboard.press("Escape");
    await click('[data-add="heal"]');
    await shot(`${prefix}.deck.deckCard`);
    await page.locator('[data-add="heal"]').focus();
    await page.keyboard.press("ArrowUp");
    await shot(`${prefix}.deck.added`);
    // A deck card dragged onto a slot goes there, the cards after it sliding on.
    await dragFromDeck("door", 1);
    await shot(`${prefix}.deck.placed`);
    // Larger Hand sells the next slot for Gems.
    await click(".deck-buy-slot");
    await shot(`${prefix}.deck.buySlot`);
    await click("#confirm");
    await shot(`${prefix}.deck.slotBought`);
  }
  /** Badges on the Deck page: a token's details (a gate's slider),
   * one dragged onto a card and one taken off, then one draw and ten. */
  async function badgesTour(prefix) {
    await tab("deck");
    await shot(`${prefix}.deck`);
    await click('.badge-pick[data-badge="hpGate"]');
    await shot(`${prefix}.detail`);
    await click("#badge-detail-ok");
    // The page draws again once the dialog's close event has fired.
    await settled();
    const a = await page.locator('.badge-pick[data-badge="xp"]').boundingBox();
    const b = await page.locator('[data-deck-card="door"][data-badge-card]').boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
    await shot(`${prefix}.attached`);
    await click('[data-detach="charge"]');
    await shot(`${prefix}.detached`);
    await click('[data-draw="1"]');
    await shot(`${prefix}.drawn`);
    await click(".badge-reveal-go");
    await click('[data-draw="10"]');
    await shot(`${prefix}.ten`);
    await click(".badge-reveal-skip");
    await shot(`${prefix}.ten.summary`);
    await click(".badge-reveal-go");
    await shot(`${prefix}.afterDraws`);
    // A hand card dragged onto the deck goes back to it.
    const card = await page.locator('.deck-slot[data-badge-card="monster"] .deck-card').boundingBox();
    const deck = await page.locator(".deck-reserve.open").boundingBox();
    await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
    await page.mouse.down();
    await page.mouse.move(deck.x + deck.width / 2, deck.y + deck.height / 2, { steps: 8 });
    await shot(`${prefix}.overDeck`);
    await page.mouse.up();
    await shot(`${prefix}.returned`);
  }
  /** Buying a card's skill raises the card over the screen until a press
   * anywhere (here on its text, off the card). */
  async function cardRevealTour(prefix) {
    await tab("upgrades");
    await click('[data-tree="inspiration"]');
    await click('[data-skill="cardAtkUp"]');
    await click('[data-skill="cardAtkUp"]');
    await shot(`${prefix}.cardReveal`);
    await click(".card-reveal-text");
    await shot(`${prefix}.cardRevealed`);
  }
  async function dialogsTour(prefix) {
    // Inside a run the ad's Gems stand under the purse, beside the Gold ad.
    // Pressed, they open Ads Watch; its Watch button plays the ad and pays.
    await click("#gem-ad");
    await shot(`${prefix}.adsWatch`);
    await click("#ads-watch");
    await shot(`${prefix}.adGems`);
    // The hamburger opens the run's menu over the stats, and closes it.
    await click("#run-menu-toggle");
    await shot(`${prefix}.runMenu`);
    await click("#run-menu-toggle");
    await shot(`${prefix}.runMenu.closed`);
    // The Shop, under the hamburger, opens over the run; its Back returns to it.
    await click("#run-shop");
    await shot(`${prefix}.runShop`);
    await click("#shop-back");
    await shot(`${prefix}.runShop.back`);
    await menuClick("#auto-settings");
    await shot(`${prefix}.autoSettings`);
    await click("#settings-back");
    // Research opens over the run, paused; its Back plays on. A Gem reset
    // waits for the forest. It isn't in the menu before the hero has
    // levelled up or Trainers is owned.
    await openMenu(page);
    if (await page.locator("#run-research").isVisible()) {
      await click("#run-research");
      await shot(`${prefix}.runResearch`);
      await click("#research-back");
      await shot(`${prefix}.runResearch.back`);
    }
    await menuClick("#end-run");
    await shot(`${prefix}.endRun`);
    await click("#cancel");
    await shot(`${prefix}.endRun.cancelled`);
  }
  async function upgradesTour(prefix) {
    await tab("upgrades");
    await shot(`${prefix}.upgrades`);
    for (const tree of await page.locator("[data-tree]").evaluateAll((bs) => bs.map((b) => b.dataset.tree))) {
      await click(`[data-tree="${tree}"]`);
      await shot(`${prefix}.tree.${tree}`);
      // The Inspiration and Breakthrough trees explain how their currency is earned.
      if (await page.locator("#tree-help").count()) {
        await click("#tree-help");
        await shot(`${prefix}.tree.${tree}.help`);
        await click("#tree-help-ok");
      }
      const skills = await page.locator("[data-skill]").evaluateAll((bs) => bs.map((b) => b.dataset.skill));
      for (const skill of skills.slice(0, 3)) {
        await click(`[data-skill="${skill}"]`);
        await shot(`${prefix}.tree.${tree}.${skill}`);
      }
      // Second tap on the selected node buys it when affordable.
      await click(`[data-skill="${skills[skills.length > 2 ? 2 : 0]}"]`);
      await shot(`${prefix}.tree.${tree}.buy`);
    }
  }
  /** The Research page: Training, and the Archives once that skill is owned. */
  async function researchTour(prefix) {
    await tab("research");
    await shot(`${prefix}.research`);
    const tabs = await page.locator("[data-research-tab]").evaluateAll((bs) => bs.map((b) => b.dataset.researchTab));
    for (const id of tabs.length ? tabs : ["training"]) {
      if (tabs.length) await click(`[data-research-tab="${id}"]`);
      await shot(`${prefix}.research.${id}`);
      if (await page.locator("#research-help").count()) {
        await click("#research-help");
        await shot(`${prefix}.research.${id}.help`);
        await click("#tree-help-ok");
      }
      if (id === "training") {
        // Train each stat the points still cover.
        for (const stat of await page.locator("[data-train]:not([disabled])").evaluateAll((bs) => bs.map((b) => b.dataset.train))) {
          // Training one stat can spend the last point another needed.
          if (!(await page.locator(`[data-train="${stat}"]:not([disabled])`).count())) continue;
          await click(`[data-train="${stat}"]:not([disabled])`);
          await shot(`${prefix}.research.training.${stat}`);
        }
        // A trained stat resets for Gems, asking first: its ranks bought with points.
        if (await page.locator("[data-reset]:not([disabled])").count()) {
          await click("[data-reset]:not([disabled])");
          await shot(`${prefix}.research.training.resetAsk`);
          await click("#reset-points");
          await shot(`${prefix}.research.training.reset`);
        }
      }
      if (id === "archives") {
        // Idle archivists, so nothing shown depends on the clock; the
        // research costs more Gold than the save holds.
        await click("#research-history-open");
        await shot(`${prefix}.research.archives.history`);
        await click("#research-history-close");
        // An idle archivist opens Select Research; its X goes back.
        await click("[data-pick]");
        await shot(`${prefix}.research.archives.pick`);
        // A project's ? opens its description, level and effect.
        await click("[data-about]");
        await shot(`${prefix}.research.archives.about`);
        await click("#tree-help-ok");
        await page.fill("#research-search", "no such research");
        await shot(`${prefix}.research.archives.search`);
        await page.fill("#research-search", "");
        await click("#research-pick-close");
        await shot(`${prefix}.research.archives.picked`);
      }
    }
  }
  /** The Gear page opens on Provisions;
   * opening it clears the dot a first provision opened put on its button. */
  async function gearTour(prefix) {
    await shot(`${prefix}.gear.waiting`);
    await tab("gear");
    await shot(`${prefix}.gear`);
    if (await page.locator("[data-gold]:not([disabled])").count()) {
      await click("[data-gold]:not([disabled])");
      await shot(`${prefix}.gear.provisions.bought`);
    }
  }
  /** Settings from inside a run: opened from the HUD, left by its Back button. */
  async function settingsTour(prefix) {
    await menuClick("#auto-settings");
    await shot(`${prefix}.settings`);
    // The Stats dialog, closed by its X.
    await click("#stats-open");
    await shot(`${prefix}.stats`);
    await click("#stats-close");
    // The Visuals menu: the theme menus (Classic and the themes, Neon still
    // to be bought), the Visual quality slider and its details.
    await click("#visuals-open");
    await shot(`${prefix}.visuals`);
    await click("#ui-themes");
    await shot(`${prefix}.themes.ui`);
    await click("#themes-back");
    await click("#game-themes");
    await shot(`${prefix}.themes.game`);
    await click("#themes-back");
    // One step down turns the costliest detail off; one box off makes it Custom.
    await page.locator("#visual-quality").press("ArrowLeft");
    await shot(`${prefix}.visuals.lower`);
    await page.locator("#weather-effects").setChecked(false);
    await shot(`${prefix}.visuals.custom`);
    await page.locator("#visual-quality").press("End");
    await click("#visuals-back");
    // The Sounds menu.
    await click("#sounds-open");
    await shot(`${prefix}.sounds`);
    await click("#sounds-back");
    // The Toggles menu: what the board shows in a run.
    await click("#toggles-open");
    await shot(`${prefix}.toggles`);
    await click("#toggles-back");
    await page.locator("#info-display").selectOption("status");
    await click("#settings-back");
    // A tree in the forest above the path: the status line says there's no
    // route, and the hero stays put (the forest's view is wider than 17).
    await tapTile(2, 13);
    await shot(`${prefix}.statusInfo`);
    await menuClick("#auto-settings");
    await page.locator("#info-display").selectOption("popup");
    await click("#settings-back");
    await shot(`${prefix}.popup`);
    await menuClick("#auto-settings");
    // The Dev menu's Dev Mode shows the dev section, where unlimited currency
    // and Access to Everything are turned on.
    await click("#dev-open");
    await page.locator("#dev-tools").setChecked(true);
    await page.locator("#dev-mode").setChecked(true);
    await page.locator("#access-all").setChecked(true);
    // The app's once-a-second tick then releases the event's missions, dotting
    // Events: wait for it, or the shots race the tick.
    await page.locator("#events-button.notify").waitFor({ state: "attached" });
    await shot(`${prefix}.settings.dev`);
    // Access to Everything lists every theme; one is worn from its menu.
    await click("#dev-back");
    await click("#visuals-open");
    await click("#game-themes");
    await shot(`${prefix}.themes.game.owned`);
    await click('.theme-wear[data-look="neon"]');
    await shot(`${prefix}.themes.game.worn`);
    await click("#themes-back");
  }

  await section("fresh", async () => {
    await load("fresh");
    await shot("fresh.start");
    // A new game's note holds the hand of STAIRS alone until the card is pressed.
    await click('#hand .hand-card[data-card="stairs"]');
    await shot("fresh.stairsPressed");
    // Inside a run the button plays and pauses the hand.
    await click("#auto");
    await shot("fresh.handToggled");
    await menuClick("#auto-settings");
    await shot("fresh.settings");
    await click("#settings-back");
    // The first climb ends only once the Chrono Anchor is held (divine.ts, its
    // own tests walk the Divine Portal): the walk hands it over and reloads.
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("towerdelve.v1"));
      s.divineRelics = ["chronoAnchor"];
      sessionStorage.setItem("__uiFixture", JSON.stringify(s));
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready();
    await page.evaluate(() => document.fonts.ready);
    await leaveRun();
    // Back in the forest the story's notes hold everything else until the last is tapped.
    await shot("fresh.forest");
    for (let i = 0; i < 3; i++) await click(".story-tip");
    await shot("fresh.storyLast");
    await click(".story-tip");
    await tab("upgrades");
    await shot("fresh.upgrades");
    // A skill short of its price says how much more it needs.
    await click('[data-skill="cardDoorKey"]');
    await shot("fresh.tree.short");
    await tab("board");
    // In the forest Enter, under Goals, walks the hero in through the entrance.
    await click("#enter-run");
    await shot("fresh.entered");
    // The enemy stats under the floor open every enemy the floor can roll; the X closes it.
    await click("#base-enemy");
    await shot("fresh.enemyOdds");
    await click(".enemy-odds-x");
    if (await page.locator(".enemy-odds-layer").count()) throw Error("the enemy stats box stayed open");
  });

  // A fallen hero: the defeat dialog.
  await section("fallen", async () => {
    await load("fallenBare");
    await shot("fallen.bare");
    await click("#defeat-accept");
    await page.waitForFunction(() => !document.querySelector("#modal").open && !document.querySelector("nav").classList.contains("in-run"));
    await shot("fallen.accepted");
  });

  await section("floor", async () => {
    await load("towerFloor");
    await boardTour("floor", "towerFloor");
    await dialogsTour("floor");
  });

  await section("rich", async () => {
    await load("rich");
    await boardTour("rich", "rich");
    await dialogsTour("rich");
    // Pressing a card: one with no target flashes red for free; one with a
    // target takes the lead, and the others flash red until it arrives.
    for (const card of ["door", "key", "monster"]) {
      await click(`#hand .hand-card[data-card="${card}"]`);
      await shot(`rich.press.${card}`);
    }
    await leaveRun();
    // In the forest, Goals shows the Tower's checkpoints: claiming an unlock
    // (Damage Prediction) explains it, a premium reward offers the
    // pass, an unlock already claimed explains it again, one completed but not
    // mastered says what warping takes, a mastered checkpoint above one that
    // isn't (30, over 20) is greyed out and says so, and one whose areas are
    // all mastered (10) asks to warp there.
    await click("#section-pick");
    await shot("rich.goals");
    await click('[data-goal="1:10:0"]');
    await shot("rich.goals.predictionUnlocked");
    await click("#unlock-ok");
    await shot("rich.goals.claimed");
    await click('[data-goal="1:10:0"]');
    await shot("rich.goals.predictionAgain");
    await click("#unlock-ok");
    await click('[data-goal="1:20:1"]');
    await shot("rich.goals.pass");
    await closeModal();
    await click('[data-warp="1:20"]');
    await shot("rich.goals.unmastered");
    await click('[data-warp="1:30"]');
    await shot("rich.goals.inactiveWarp");
    await click('[data-warp="1:10"]');
    await shot("rich.goals.warp");
    await click("#cancel");
    await click("#goals-back");
    await deckTour("rich");
    await cardRevealTour("rich");
    await upgradesTour("rich");
    await researchTour("rich");
    await gearTour("rich");
    // With no tournament open, the forest path shows no sign down to the
    // Delve (the Tournament section goes there).
    await tab("board");
    await shot("rich.forestSign");
    await settingsTour("rich");
  });

  await section("dev", async () => {
    await load("devStatus");
    await boardTour("dev", "devStatus");
    await leaveRun();
    await tab("gear");
    await shot("dev.gear");
    await tab("upgrades");
    await shot("dev.upgrades");
    // The Shop tab, at the bottom right outside a run, opens the Shop, whose
    // Back returns to the page it was opened from; nothing claimed, so no
    // countdown reads the clock.
    await tab("shop");
    await shot("dev.upgrades.shop");
    await click('[data-detail="coins3"]');
    await shot("dev.shop.details");
    await closeModal();
    await click("#shop-back");
    await shot("dev.upgrades.shopBack");
    await tab("gear");
    await tab("shop");
    await click("#shop-back");
    await shot("dev.gear.shopBack");
  });

  await section("badges", async () => {
    await load("badges");
    await badgesTour("badges");
  });

  // Badge Slots: a card's two badges stacked, a badge in conflict refused
  // with a box naming both, and the two on the card in a run.
  await section("badgeSlots", async () => {
    await load("badgeSlots");
    await tab("deck");
    await shot("badgeSlots.deck");
    {
      const a = await page.locator('.badge-pick[data-badge="yellowAtLeast"]').boundingBox();
      const b = await page.locator('.deck-slot[data-badge-card="stairs"]').boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
      await page.mouse.up();
      await shot("badgeSlots.conflict");
    }
    await load("badgeSlotsRun");
    await shot("badgeSlots.run");
  });

  // Run Notes: opened from the floor number over the board, closed by the
  // X, then from the end dialog's Run Notes button.
  await section("notes", async () => {
    await load("notes");
    await click("#height");
    await shot("notes.open");
    await click("#run-notes-close");
    await menuClick("#end-run");
    await shot("notes.endRun");
    await click("#summary-notes");
    await shot("notes.endRun.notes");
    await click("#run-notes-close");
    await click("#cancel");
  });

  // Equipment: claimed from Tower II's floor 60 Goal, opened through the
  // claim's Visit the Blacksmith (its welcome first), then each view, an
  // item, a merge, a dismantle and a ×10 pull (paid with the welcome's
  // Equipment Tickets).
  await section("equipment", async () => {
    await load("equipment");
    await click("#section-pick");
    await click('[data-goal="2:60:0"]');
    await shot("equipment.claimed");
    await click("#unlock-visit");
    // The first look opens with the welcome: its tickets, rates and pity.
    await shot("equipment.welcome");
    await click("#eq-welcome-close");
    await shot("equipment.loadout");
    // The i beside the heading shows the welcome again, and its More
    // Details holds what the views leave unsaid.
    await click("#equip-info");
    await shot("equipment.info");
    await click("#eq-welcome-more");
    await shot("equipment.details");
    await click("#eq-details-close");
    // Its Bonuses lists what the worn pieces add up to.
    await click("#equip-info");
    await click("#eq-welcome-bonuses");
    await shot("equipment.bonuses");
    await click("#eq-close");
    // An empty slot in the loadout ring shows only its category below.
    await click('[data-eq-slot="helmet"]');
    await shot("equipment.slot");
    await click('[data-eq-slot="helmet"]');
    await click('[data-eq-item="e1"]');
    await shot("equipment.item");
    // Its effect slot: Refine offers candidates beside the current effect,
    // which stays when kept; a fresh piece's slot rolls free.
    await click('[data-eq-slotopen="0"]');
    await shot("equipment.refine");
    await click("#eq-refine");
    await shot("equipment.refined");
    await click("#eq-keep");
    await shot("equipment.kept");
    await click("#eq-back");
    await click("#eq-close");
    await page.locator("#eq-cat").selectOption("weapon");
    await page.locator("#eq-rar").selectOption("uncommon");
    await shot("equipment.filtered");
    await click('[data-eq-select="toggle"]');
    await click('.eq-grid [data-eq-item="e2"]');
    await click('.eq-grid [data-eq-item="e3"]');
    await shot("equipment.selected");
    await click('[data-eq-dismantle]');
    await shot("equipment.dismantle.confirm");
    await click("#eq-cancel");
    // Assemble: choose the piece to keep, its copies fill in, and the result
    // shows full screen.
    await click('[data-eq-view="assemble"]');
    await shot("equipment.assemble");
    await click('[data-eq-target]');
    await shot("equipment.merge");
    await click("#eq-asm-go");
    await shot("equipment.merged");
    await click("#eq-ok");
    await click('[data-eq-view="pulls"]');
    await click('[data-eq-pullcat="shield"]');
    await shot("equipment.pulls");
    await click("#eq-rates");
    await shot("equipment.rates");
    await click("#eq-close");
    await click('[data-eq-pull="10"]');
    await shot("equipment.pulled");
    await click("#eq-ok");
  });

  // Mail: the forest's button with its dot; the list (the outage notice's
  // gift box, the notice's X); the notice opened, claimed, its reward
  // revealed and the message claimed; back to the list, now an X on each;
  // both removed, and the button gone.
  await section("mail", async () => {
    await load("mail");
    await shot("mail.forest");
    await menuClick("#mail-button");
    await shot("mail.list");
    await click('[data-mail-open="outage"]');
    await shot("mail.message");
    await click("#mail-claim");
    await page.locator(".reward-reveal").waitFor();
    await shot("mail.reveal");
    await click(".reward-reveal");
    await page.locator(".mail-claimed").waitFor();
    await shot("mail.claimed");
    await click("#mail-back");
    await shot("mail.listAfter");
    await click('[data-mail-hide="outage"]');
    await shot("mail.removed");
    await click('[data-mail-hide="notice"]');
    await shot("mail.forestAfter");
  });

  // Missions: the forest's button (3/8, with its dot); the screen, under
  // the currencies bar, the weekly bar with the 10's box glowing; a mission
  // claimed, its pay flown to the bar; the weekly reward claimed, its Gold
  // celebrated and pressed on, then its Gems, with Skip passing over its
  // Medals and Training Point; and the X back to the board.
  await section("missions", async () => {
    await load("missions");
    await shot("missions.forest");
    await menuClick("#missions-button");
    await shot("missions.page");
    await click('[data-claim="1"]');
    await shot("missions.claimed");
    await click('[data-weekly="1"]');
    await page.locator(".reward-reveal").waitFor();
    await shot("missions.weekly.gold");
    await click(".reward-reveal");
    await page.locator(".reward-reveal").waitFor();
    await shot("missions.weekly.gems");
    await click("#reward-reveal-skip");
    await shot("missions.weekly");
    await click("#missions-close");
    await shot("missions.closed");
  });

  // Events: the forest's column (the hamburger, the Tournament's and Events'
  // buttons) and its menu (Settings, Missions, Relics); the Events screen
  // (the banner, the relic track, the booster's offer, the missions, the
  // completed one last); a tier claimed, its Medals flown to the bar; the
  // booster refused while the store is closed; a relic on the track pressed,
  // showing its name and bonus; and the Relics screen, empty, and its ?.
  await section("events", "relics", async () => {
    await load("events");
    await shot("events.forest");
    await click("#run-menu-toggle");
    await shot("events.menu");
    await click("#run-menu-toggle");
    await click("#events-button");
    await shot("events.page");
    await click("#events [data-relic]");
    await shot("events.relicPop");
    await click(".relic-pop");
    // Off the relic, so a resting mouse shows none in the next snapshot.
    await page.mouse.move(0, 0);
    await click("#events [data-claim]");
    await shot("events.claimed");
    await click("#event-boost-buy");
    await page.locator("#event-boost-message:not(:empty)").waitFor();
    await shot("events.boostRefused");
    // The Store tab: its Currencies, the event's featured themes, and Music; a
    // Gems box pressed, bought with the Medals held or refused short of them.
    await click('#events [data-event-tab="store"]');
    await shot("events.store");
    await click('#events [data-store="currency:gems"]');
    await shot("events.storeBuy");
    await click("#events-close");
    await menuClick("#relics-button");
    await shot("relics.empty");
    await click("#relics-help");
    await shot("relics.help");
    await click("#tree-help-ok");
    await click("#relics-close");
    await shot("events.closed");
  });

  // The Tournament: on Monday, the button's countdown and the page, which
  // shows nothing of Saturday's results once they're over; All prizes. Then the clock moves on
  // (last, so no other snapshot sees it): Wednesday's opens, granting its
  // Ticket with a celebration, and its page leads to the Delve's forest; entry
  // closes, leading back to the Tower's; its Results come, and the prize is claimed.
  await section("tournament", async () => {
    await load("tournament");
    await shot("tournament.forest");
    await click("#tournament-button");
    await shot("tournament.page");
    await click("#tournament-all");
    await shot("tournament.prizes");
    await click("#prizes-ok");
    await page.clock.setFixedTime(new Date("2026-10-07T01:00:00Z"));
    await page.locator(".reward-reveal").waitFor();
    await shot("tournament.ticket");
    await click(".reward-reveal");
    await shot("tournament.open");
    // Go to the Delve: its forest, whose cave's Enter wears a Ticket, and the
    // mode button takes its art.
    await click("#tournament-begin");
    await shot("tournament.delve");
    // Entry closing leads back to the Tower's forest, saying so until a click.
    await page.clock.setFixedTime(new Date("2026-10-08T05:30:00Z"));
    await page.locator("#modal[open]").waitFor();
    await shot("tournament.entryClosed");
    await click("#modal");
    await click("#tournament-button");
    await page.locator("#tournament-claim").waitFor();
    await shot("tournament.results");
    await click("#tournament-claim");
    await page.locator(".reward-reveal").waitFor();
    await shot("tournament.claimed");
    await click(".reward-reveal");
    await click("#tournament-back");
    await shot("tournament.forestAfter");
  });

  // Shrine management and a waiting offer, including both boon kinds.
  await section("shrines", async () => {
    await load("shrinesForest");
    await menuClick("#shrines-button");
    await shot("shrines.forest");
    await page.locator("#first-boon").selectOption("regen");
    await shot("shrines.firstChoice");
    await page.locator('[data-ban="goldMaxHp"]').check();
    await shot("shrines.banned");
    await click('[data-rank="attack"] [data-up]');
    await shot("shrines.ranked");
    await load("shrinesRun");
    await click("#shrine-bar");
    await shot("shrines.offer");
    await click('[data-boon="attack"]');
    await click("#shrine-bar");
    await shot("shrines.taken");
    await page.locator("#boon-autopick").check();
    await shot("shrines.auto");
  });
  await section("arcana", async () => {
    await load("arcanaForest");
    await shot("arcana.lesson");
    await click('nav [data-tab="gear"]');
    await shot("arcana.empty");
    await click("#arcana-help");
    await shot("arcana.help");
    await click("#tree-help-ok");
    await click("#arcana-select");
    await shot("arcana.choice");
    await click('[data-arcana-buy="ricochetShot"]');
    await shot("arcana.confirm");
    await click("#arcana-buy-confirm");
    await shot("arcana.bought");
    await click('[data-arcana-up="ricochetShot:0"]');
    await shot("arcana.upgraded");
    await click('[data-arcana-row="ricochetShot"] h3');
    await shot("arcana.info");
    await load("arcanaMaxed");
    await click('nav [data-tab="gear"]');
    await shot("arcana.maxed");
    await load("arcanaRun");
    await click('[data-run-tab="arcana"]');
    await shot("arcana.cards");
    await click(".arcana-switch");
    await shot("arcana.toggled");
    await click(".arcana-card .drill-name");
    // The toggle count expires after 900ms; capture the settled info view.
    await page.locator(".arcana-toggles-left").waitFor({ state: "detached" });
    await shot("arcana.cardInfo");
    await load("arcanaBoon");
    await click("#shrine-bar");
    await shot("arcana.boon");
    await click('[data-boon="unlockArcanum"]');
    await click("#shrine-bar");
    await shot("arcana.boonTaken");
    await click("#shrine-close");
    await click('[data-run-tab="arcana"]');
    await shot("arcana.boonLent");
    await load("arcanaAugment");
    await click("#shrine-bar");
    await shot("arcana.augmentOffer");
    await click('[data-boon="augmentOverseer"]');
    await click("#shrine-bar");
    await shot("arcana.augmentTaken");
    await click("#shrine-close");
    await click('[data-run-tab="arcana"]');
    await click(".arcana-card .drill-name");
    await shot("arcana.augmentInfo");
  });
  await section("shield", async () => {
    await load("shieldUp");
    await shot("shield.up");
    await load("shieldRegrow");
    await shot("shield.regrow");
  });
  await section("lessons", async () => {
    await load("lessonAutoClimb");
    await shot("lessons.autoClimb");
    await click(".board-tip");
    await shot("lessons.autoClimb.dismissed");
    await load("lessonSpeed");
    await shot("lessons.speed");
    await load("lessonTraining");
    await shot("lessons.trainingPoints");
    await tab("research");
    await click('[data-training-about="defense"]');
    await shot("lessons.trainingAbout");
    await click("#training-lesson");
    await shot("lessons.trainingDismissed");
  });

  await section("lakeside", async () => {
    await load("lakeside");
    await shot("lakeside.arrival");
    const box = await page.locator("#world").boundingBox();
    await page.locator("#world").click({ position: { x: 6.5 * box.width / 20, y: 12.5 * box.width / 20 } });
    await page.locator("#fisherman-close").waitFor();
    await shot("lakeside.fisherman");
    await click("#fisherman-close");
    await shot("lakeside.farewell");
    await click("#tier-next");
    await shot("lakeside.returned");
  });

  // The Codex, opened from the menu: General, a card expanded with its level
  // and powers, the Enemies tab's fights and tables, and Training's how-to.
  await section("codex", async () => {
    await load("rich");
    await menuClick("#codex-button");
    await shot("codex.general");
    await click('[data-codex-tab="cards"]');
    await click('#codex details[data-codex-entry] > summary');
    await shot("codex.cards");
    await click('[data-codex-tab="enemies"]');
    await shot("codex.enemies");
    await click('[data-codex-tab="training"]');
    await shot("codex.training");
    await click("#codex-close");
    await shot("codex.closed");
  });

  // --- Compare ---
  const hashes = Object.fromEntries(Object.entries(filter.pick(shots)).map(([k, html]) => [k, createHash("sha256").update(html).digest("hex").slice(0, 16)]));
  mkdirSync(OUT_DIR, { recursive: true });
  for (const [k, html] of Object.entries(shots)) writeFileSync(`${OUT_DIR}/${k}.html`, html);
  let failed = false;
  const golden = existsSync(GOLDEN) ? JSON.parse(readFileSync(GOLDEN, "utf8")) : {};
  if (filter.active && !filter.checked(golden, hashes).length) {
    console.error(`No UI snapshots${filter.describe}.`);
    exitCode = NOTHING_MATCHED;
  } else if (UPDATE || !existsSync(GOLDEN)) {
    mkdirSync(BASELINE_DIR, { recursive: true });
    for (const k of Object.keys(hashes)) writeFileSync(`${BASELINE_DIR}/${k}.html`, shots[k]);
    writeFileSync(GOLDEN, JSON.stringify(filter.merge(golden, hashes), null, 2) + "\n");
    filter.recordFailures(Object.keys(hashes), []);
    console.log(`Wrote ${Object.keys(hashes).length} UI snapshot hashes${filter.describe} to the golden file.`);
  } else {
    const checked = filter.checked(golden, hashes);
    const changed = checked.filter((k) => golden[k] !== hashes[k]);
    filter.recordFailures(checked, changed);
    for (const k of changed) {
      const base = `${BASELINE_DIR}/${k}.html`;
      let detail = "no local baseline HTML to compare";
      if (BASELINE_DIR && existsSync(base) && shots[k]) {
        const a = readFileSync(base, "utf8"), b = shots[k];
        let i = 0;
        while (i < a.length && a[i] === b[i]) i++;
        detail = `first difference at char ${i}:\n  was: ${a.slice(Math.max(0, i - 80), i + 120)}\n  now: ${b.slice(Math.max(0, i - 80), i + 120)}`;
      }
      console.error(`${k}: ${golden[k] ?? "missing"} -> ${hashes[k] ?? "missing"} (${detail})`);
    }
    if (changed.length) {
      failed = true;
      console.error(`${changed.length} UI snapshots changed; see ${OUT_DIR}/${BASELINE_DIR ? ` vs ${BASELINE_DIR}/` : " (no baseline recorded on this machine)"}`);
    } else {
      console.log(`All ${Object.keys(hashes).length} UI snapshots${filter.describe} match the golden hashes (${createHash("sha256").update(JSON.stringify(hashes)).digest("hex").slice(0, 8)}).`);
    }
  }
  if (errors.length) throw Error(errors.join("\n"));
  if (exitCode !== NOTHING_MATCHED) exitCode = failed ? 1 : 0;
} catch (error) {
  console.error(error);
  exitCode = 1;
} finally {
  // Always shut down, so a run never hangs waiting on the browser or server.
  await bounded(browser.close());
  await bounded(server.close());
}
process.exit(exitCode);
