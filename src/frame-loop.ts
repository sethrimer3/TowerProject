import type { Game } from "./state.ts";
import type { Renderer } from "./render/rendering.ts";
import { isBoard, type Tab } from "./ui/app.ts";
import { batteryLight, batteryLightMoving, batteryPress } from "./battery-light.ts";
import { RunTicker } from "./run-ticker.ts";
import { FpsMeter } from "./ui/fps-meter.ts";
import { beginTally, endTally } from "./debug/counters.ts";
import { debugStats, type DebugSources } from "./debug/debug-stats.ts";

export type FrameLoopHost = {
  game: Game;
  renderer: Renderer;
  modal: HTMLDialogElement;
  tab(): Tab;
  /** A separate encounter may own the shared board for this frame. */
  boardFrame?(time: number): boolean;
  /** While another screen owns the board: whether the run behind it plays
   * on unseen (the Catacombs), its turns taken without drawing them. */
  runBehind?(): boolean;
  /** The run behind another screen changed: what a turn leaves for the
   * board to show or play is let go, and nothing else is drawn. */
  behind?(): void;
  /** Each frame: whether the run played through it, which counts its time
   * toward the run boosts (`Game.holdBoosts`). */
  boosts?(playing: boolean): void;
  /** Each frame, whatever page shows: the Catacombs take the turns their
   * clock says are due (ui/catacomb-view.ts). */
  background?(time: number): void;
  /** Redraws the skill tree's particles while the Upgrades page shows. */
  upgradesFrame(time: number): void;
  /** Moves the tab's countdowns on as each shows another second, and
   * redraws the Training tab's particles, while the Research page shows. */
  researchFrame(time: number): void;
  /** Moves the Forge's queue and timers on while the Gear page shows it. */
  gearFrame?(time: number): void;
  update(): void;
  /** Once a second: completes research the clock has reached and ticks the
   * Archives' countdowns. */
  archivesTick(): void;
  /** Refreshes only the HP readouts, as a fight's strikes land. */
  vitals(): void;
  /** Moves on the purse's Gold and Silver while they count up. */
  purse(time: number): void;
  /** Keeps the tile highlight on its tile as the camera moves, and shows
   * Free Training's levels as they are given. */
  highlight(): void;
  save(): void;
};

/** Runs `part` of a frame, reporting an error it throws instead of
 * letting it end the frame. */
function guard(part: () => void) {
  try {
    part();
  } catch (e) {
    console.error(e);
  }
}

/** Battery saver: a frame at most every this many ms while anything on the
 * board moves (about 15 a second), or sooner when Automove's next turn is
 * due first, so every turn it takes is drawn... */
const BATTERY_BUSY_MS = 66;
/** ...and every this many ms while all is still. A press or a change to the
 * game asks for the next frame at once. */
const BATTERY_IDLE_MS = 400;
const AUTOSAVE_MS = 10000;
const ARCHIVES_TICK_MS = 1000;

/** The requestAnimationFrame loop: draws the visible page, plays fights
 * out, walks queued routes, runs Automove at its chosen speed, and
 * autosaves. */
export class FrameLoop {
  /** Moves the run on, apart from drawing it. */
  private ticker: RunTicker;
  private lastSave = 0;
  private lastArchives = 0;
  /** The Display FPS setting's counter. */
  private fps = new FpsMeter();
  /** Battery saver's wait for the next frame, while one is pending. */
  private waiting: ReturnType<typeof setTimeout> | null = null;

  constructor(private host: FrameLoopHost) {
    this.ticker = new RunTicker(() => host.game, () => !!host.modal?.open);
  }

  start() {
    requestAnimationFrame(this.frame);
    if (typeof window === "undefined") return;
    // Battery saver: a press anywhere lights the white up to full.
    window.addEventListener("pointerdown", () => {
      if (this.host.game.save.settings.batterySaver) batteryPress(this.chosenWhite(), performance.now());
    }, { capture: true, passive: true });
    for (const type of ["pointerdown", "pointerup", "keydown", "wheel"]) window.addEventListener(type, () => this.wake(), { passive: true });
  }

  /** Battery saver: draws the next frame now rather than after its wait,
   * as the player presses something or the game changes. */
  wake() {
    if (this.waiting === null) return;
    clearTimeout(this.waiting);
    this.waiting = null;
    requestAnimationFrame(this.frame);
  }

  /** Asks for the next frame: at the screen's own rate, or with Battery
   * saver on, after a wait (shorter while the board moves). */
  private next() {
    const wait = this.batteryWait();
    if (!wait) return void requestAnimationFrame(this.frame);
    this.waiting = setTimeout(() => {
      this.waiting = null;
      requestAnimationFrame(this.frame);
    }, wait);
  }

  /** Battery saver's white chosen, 0 to 1. */
  private chosenWhite() {
    return this.host.game.save.settings.batteryWhite / 100;
  }

  /** Battery saver: the page's white follows the light a press gives,
   * written only as it changes. */
  private lastWhite = "";
  private pageWhite(now: number) {
    if (!this.host.game.save.settings.batterySaver) return void (this.lastWhite = "");
    const white = batteryLight(this.chosenWhite(), now).toFixed(3);
    if (white === this.lastWhite) return;
    this.lastWhite = white;
    document.documentElement.style.setProperty("--battery-white", white);
  }

  /** How long Battery saver waits before the next frame, or 0 while it is off. */
  private batteryWait() {
    const { game, renderer } = this.host;
    if (!game.save.settings.batterySaver) return 0;
    const now = performance.now();
    const turn = this.untilTurn(now);
    // The display frame after the timer takes the turn, at most a frame
    // late, which the next turn's schedule makes up.
    if (turn !== undefined) return Math.min(BATTERY_BUSY_MS, turn);
    const busy = batteryLightMoving(this.chosenWhite(), now) || !renderer.isIdle(now) || game.route.length > 0 || !!game.fights.encounter || !!game.walkIn || !!game.forestArrival || !!game.portalWarp;
    return busy ? BATTERY_BUSY_MS : BATTERY_IDLE_MS;
  }

  /** Ms until Automove's next turn is due (0 once it is), while it plays and
   * the game is live; undefined otherwise. */
  private untilTurn(now: number) {
    return this.ticker.untilTurn(now);
  }

  /** Restarts Automove's step timer, e.g. when the page becomes visible
   * again, so it does not take a burst of catch-up steps. */
  resetAutoTimer() {
    this.ticker.resetAutoTimer(performance.now());
  }

  /** Each frame's parts run apart, and the next frame is asked for whatever
   * they throw, so an error in one part (reported to the console) never
   * stops the others, or the loop itself: research and training still
   * complete, and the game still saves. The next frame is asked for last,
   * so Battery saver times its wait from the turn this frame took. */
  private frame = (time: number) => {
    try {
      this.parts(time);
    } finally {
      try {
        this.next();
      } catch (e) {
        console.error(e);
        requestAnimationFrame(this.frame);
      }
    }
  };

  /** What debug mode reads from the game and renderer. */
  private debugSources: DebugSources = {
    renderer: () => this.host.renderer.debugInfo(),
    game: () => {
      const g = this.host.game, run = g.run;
      return { mode: g.mode, tab: this.host.tab(), outside: !!run.outside, tier: run.tier ?? 1, height: run.height, seed: run.seed,
        player: { x: run.player.x, y: run.player.y, hp: run.player.hp }, paused: g.paused, fallen: !!g.fallen, route: g.route.length,
        fighting: !!g.fights.encounter, hidden: typeof document !== "undefined" && document.hidden };
    },
    settings: () => ({ ...this.host.game.save.settings }),
  };

  private parts(time: number) {
    // Read with care: a broken game must never stop the loop.
    const debug = !!this.host.game?.save?.settings?.debugStats;
    beginTally(debug);
    try {
      this.frameParts(time);
    } finally {
      const counts = endTally();
      guard(() => debugStats.frame(time, debug, counts, this.debugSources));
    }
  }

  private frameParts(time: number) {
    const { host } = this, tab = host.tab();
    guard(() => this.fps.frame(time, host.game.save.settings.showFps));
    guard(() => this.pageWhite(performance.now()));
    if (host.background) guard(() => host.background!(time));
    let ticked = false;
    if (!document.hidden) {
      if (tab === "upgrades") guard(() => host.upgradesFrame(time));
      if (tab === "research") guard(() => host.researchFrame(time));
      if (tab === "gear" && host.gearFrame) guard(() => host.gearFrame!(time));
      if (isBoard(tab)) {
        guard(() => (ticked = this.boardFrame(time)));
        guard(() => host.purse(time));
        guard(() => host.highlight());
      }
    }
    if (host.boosts) guard(() => host.boosts!(ticked && this.ticker.plays()));
    // Off the board (or hidden), the forest's wind dies away.
    if (document.hidden || !isBoard(tab)) guard(() => host.renderer.hush?.());
    if (time - this.lastArchives > ARCHIVES_TICK_MS) {
      this.lastArchives = time;
      guard(() => host.archivesTick());
    }
    if (time - this.lastSave > AUTOSAVE_MS) {
      this.lastSave = time;
      guard(() => host.save());
    }
  }

  /** Draws the board and moves the run on, refreshing the HUD when it
   * changed; or, while another screen owns the board, moves the run behind
   * it on unseen when that screen lets it. Returns whether the run was
   * moved on (its clock ran) this frame. */
  private boardFrame(time: number) {
    const host = this.host;
    if (host.boardFrame?.(time)) {
      if (!host.runBehind?.()) return false;
      if (this.ticker.advance(time)) host.behind?.();
      return true;
    }
    host.renderer.draw(time);
    const fighting = !!host.game.fights.encounter;
    if (this.ticker.advance(time)) host.update();
    // Shows the HP the fight's strikes have left, as they land.
    else if (fighting) host.vitals();
    return true;
  }
}
