import type { Game } from "./state.ts";

/** Walked routes advance one tile per this many ms. */
const ROUTE_STEP_MS = 130;
/** The walk in through the forest's entrance takes a turn per this many ms. */
const WALK_IN_TURN_MS = 260;
/** A frame up to this many ms short of a turn's due time takes it, since a
 * display frame's time may fall just before the timer that asked for it
 * ran out; the turns after it stay on their schedule. */
export const TURN_SLACK_MS = 1;

/** Whether a page has asked the hand never to take its turns, playing or
 * not (`globalThis.__handHeld`): the UI snapshot suite, so pressing play
 * or a card's Focus changes the HUD but never moves the board under a
 * snapshot. */
export const handHeld = () => !!(globalThis as { __handHeld?: boolean }).__handHeld;

/** Moves a run on through time, apart from drawing it: settles each fight
 * once its strikes have played out, plays the forest arrival, a Divine
 * Portal's warp and the walk in, steps a tapped route, and takes the hand's
 * turns at the run's speed. The frame loop calls `advance` each frame, after
 * drawing the board, or alone while another screen covers the board (the
 * Catacombs), so the run plays on unseen at the same pace. */
export class RunTicker {
  private lastAuto = 0;
  private lastRoute = 0;

  /** `held`: whether something over the board (a dialog) holds the run. */
  constructor(private game: () => Game, private held: () => boolean) {}

  /** Moves the run on to `time` (ms, the frame's clock); returns whether
   * anything changed, so the caller refreshes what shows it. */
  advance(time: number) {
    const game = this.game();
    let changed = false;
    const fight = game.fights.encounter;
    if (fight && time >= fight.start + fight.bout.duration) {
      game.fights.finish();
      changed = true;
    }
    if (game.forestArrival) return (this.canAct() && game.forestArrivalFrame(time)) || changed;
    // Through a Divine Portal: the floor fades out, then the hero arrives.
    if (game.portalWarp) return (this.canAct() && game.portalWarpFrame(time)) || changed;
    if (game.walkIn) {
      // Once the hero is gone, the walk in waits only on the view closing in.
      const due = game.walkIn.stage === "gone" || time - this.lastRoute > WALK_IN_TURN_MS;
      if (due && this.canAct() && game.walkInTurn(time)) {
        this.lastRoute = time;
        return true;
      }
      return changed;
    }
    if (game.route.length && this.canAct() && time - this.lastRoute > ROUTE_STEP_MS) {
      this.lastRoute = time;
      game.routeStep();
      changed = true;
    }
    const interval = 1000 / game.moveRate;
    if (game.auto && !handHeld() && this.canAct() && time - this.lastAuto >= interval - TURN_SLACK_MS) {
      // Each turn falls due an interval after the last fell due, not after
      // the frame that took it, so turns keep their rate on average whatever
      // the display's frame rate; after a hold (a pause, a fight, a dialog)
      // the timer starts again rather than taking catch-up turns.
      this.lastAuto = time - this.lastAuto < 2 * interval ? this.lastAuto + interval : time;
      game.autoTurn();
      changed = true;
    }
    return changed;
  }

  /** Ms until the hand's next turn is due (0 once it is), while it plays
   * and the game is live; undefined otherwise (a fight, a dialog or a pause
   * waits as the rest of the board does). */
  untilTurn(now: number) {
    const game = this.game();
    if (!game.auto || handHeld() || !this.canAct() || !(game.moveRate > 0)) return undefined;
    return Math.max(0, this.lastAuto + 1000 / game.moveRate - TURN_SLACK_MS - now);
  }

  /** Restarts the hand's step timer, e.g. when the page becomes visible
   * again, so it does not take a burst of catch-up steps. */
  resetAutoTimer(now: number) {
    this.lastAuto = now;
  }

  /** Whether the run plays: the hand moving the hero (not paused or stuck)
   * or a fight playing out, inside a run, with nothing holding it. The run
   * boosts count down only then (`Game.holdBoosts`). */
  plays() {
    const game = this.game();
    return game.playing && !game.paused && !game.lessonHolds && !this.held() && (!!game.fights.encounter || (game.auto && !game.handStuck));
  }

  /** Steps only run while the game is live: not paused, held by a lesson,
   * finished, in a fight still playing out, or behind a dialog. */
  canAct() {
    const game = this.game();
    return !game.paused && !game.lessonHolds && !game.fallen && !game.fights.encounter && !this.held();
  }
}
