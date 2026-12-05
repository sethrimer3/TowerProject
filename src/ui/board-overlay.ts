import { MODES } from "../modes.ts";
import type { Game, RouteEffects } from "../state.ts";
import type { Step } from "../pathfinding.ts";
import { boardKey, type Renderer } from "../render/rendering.ts";
import { el, gemIcon } from "./dom.ts";
import { flyToPurse } from "./flourish.ts";
import { claimHtml } from "./boost-table.ts";
import { holdAmount } from "./hud.ts";
import { litTorches } from "../board.ts";
import { point } from "../entities.ts";
import { routeTotalLines, tileInfo, tileInfoLine } from "./tile-info.ts";
import { drawTrace, planTrace, TILE_CELLS, TRACE_LINES, traceSettled, type TracePlan } from "../render/effects/tile-trace.ts";
import { stream } from "../random.ts";

/** How long the free levels' box shows; its fade over the last half second
 * is in `style.css` (`free-training-fade`). */
const FREE_TRAINING_MS = 2000;
/** How long a tapped floor or wall tile's highlight and boxes stay: shown
 * 2s, then fading over 1s (`tile-info-fade` in `style.css`). */
const PLAIN_TILE_MS = 3000;
/** What the board's tap feedback is drawn with. */
const FEEDBACK = ["tile-highlight", "inspect-box", "route-box"];
/** Whether a tap inside a run also previews the route there and its totals,
 * pausing the hand while they show: off for now, so a tap only inspects. */
const ROUTE_PREVIEW = false;

/** The board's tap feedback: a highlighted tile, its inspect box, and the
 * route totals box. In the forest a tap walks straight there; inside a run a
 * first tap on a tile previews it (and the route there), and tapping it
 * again walks there (in Dev mode; otherwise the hand moves the hero). */
export class BoardOverlay {
  private highlighted: { x: number; y: number } | null = null;
  /** The board the highlighted tile is on (`boardKey`). */
  private highlightedOn = "";
  private fadeTimer: ReturnType<typeof setTimeout> | undefined;
  /** Hides a plain tile's feedback once it has faded (`PLAIN_TILE_MS`). */
  private plainTimer: ReturnType<typeof setTimeout> | undefined;
  private inspectVisible = false;
  /** What the inspect box shows, to tell when its forecast has changed. */
  private inspectShown = "";
  private routeVisible = false;
  private routeEffects: RouteEffects | null = null;
  /** The previewed route's tiles, to total again when the hero changes. */
  private route: Step[] | null = null;
  /** Where the highlight was last placed (`track`), and whether on screen. */
  private placed = "";
  /** Whether the shown preview paused the hand (Pathfinder), to play it on
   * once the preview is gone. */
  private pausedHand = false;
  /** The free levels last announced, and the timer that hides them. */
  private freeShown: Game["freeTrained"] = null;
  private freeTimer: ReturnType<typeof setTimeout> | undefined;
  /** The highlighted tile's traced outline (`render/effects/tile-trace.ts`):
   * its plan, when it began, the size it was last drawn at, and whether it
   * has settled and been drawn still. Null while the old box shows. */
  private trace: { plan: TracePlan; start: number; size: string; still: boolean } | null = null;

  /** `blacksmith` opens the Equipment screen (the forest's Blacksmith
   * tapped), `hall` the Tournament page (its Hall tapped), and `update`
   * refreshes the HUD (a tapped Gem landed in the purse). */
  constructor(private game: Game, private renderer: Renderer, private blacksmith: () => void = () => {}, private hall: () => void = () => {}, private update: () => void = () => {}, private mausoleum: () => void = () => {}) {}

  /** Each Golden Scarab claimed since the last call flies from its tile
   * to its boost's row in the boost table, showing the boost's icon, its
   * value and the time it added ("×1.75 +12:35"). */
  flyClaims() {
    for (const c of this.game.scarabFinder.claims.splice(0)) {
      const { left, top, s, frameRect } = this.tileRect(c.x, c.y);
      flyToPurse(new DOMRect(frameRect.left + left, frameRect.top + top, s, s), [
        { html: claimHtml(c.id, c.value, c.ms), to: document.querySelector(`#boost-table [data-boost="${c.id}"]`) },
      ]);
    }
  }

  tap(x: number, y: number) {
    // A Gem is collected wherever the hero stands, and flies to the purse,
    // which counts it as it lands.
    if (this.game.gemFinder.gemAt(x, y)) {
      const release = holdAmount("gems");
      const paid = this.game.gemFinder.collectAt(x, y) ?? 0;
      this.hide();
      const { left, top, s, frameRect } = this.tileRect(x, y);
      flyToPurse(new DOMRect(frameRect.left + left, frameRect.top + top, s, s), [
        { html: `${gemIcon()}<b>+${paid}</b>`, to: document.querySelector(".purse .gem-stat"), landed: () => (release(), this.update()) },
      ]);
      return;
    }
    // A Golden Scarab is claimed wherever the hero stands; its boost drops
    // into the boost table (`flyClaims`, on the HUD's refresh).
    if (this.game.scarabFinder.collectAt(x, y)) {
      this.hide();
      this.update();
      return;
    }
    if (this.game.atBlacksmith(x, y)) {
      this.hide();
      this.blacksmith();
      return;
    }
    if (this.game.atTournamentHall(x, y)) {
      this.hide();
      this.hall();
      return;
    }
    if (this.game.atMausoleum(x, y)) {
      this.hide();
      this.mausoleum();
      return;
    }
    // The Divine Portal and the Divine Relic's chest say what they are and
    // the hero walks there; in the builders' room it walks wherever tapped.
    const game = this.game, divine = game.atPortal(x, y) || (game.inDivineRoom && game.world.tile(x, y).kind === "reward");
    if (!game.run.outside && (divine || game.inDivineRoom)) {
      if (divine) this.preview(x, y);
      else this.hide();
      game.walkTo(x, y);
      return;
    }
    if (this.game.run.outside || this.isHighlighted({ x, y })) {
      this.hide();
      this.game.walkTo(x, y);
    } else this.preview(x, y);
  }

  /** Re-renders the open boxes after the board changed under them. With
   * `retrained` (a run training purchase, the hero standing where it was),
   * the route's totals are worked out again for the hero's new stats, as
   * the inspect box's forecast is. */
  refresh(retrained = false) {
    if (!this.highlighted) return;
    if (this.inspectVisible) this.showInspect(this.highlighted.x, this.highlighted.y);
    if (retrained && this.routeEffects && this.route) this.routeEffects = this.game.previewRouteEffects(this.route) ?? this.routeEffects;
    if (this.routeVisible && this.routeEffects) this.showRoute(this.routeEffects);
    this.placed = "";
    this.track();
  }

  /** Keeps the highlight and its boxes on the highlighted tile as the
   * camera moves (the Delve's follows the hero), hiding them while the
   * tile is off the board and showing them again once it is back. Run each
   * board frame; it does nothing while nothing moved. */
  track() {
    if (!this.highlighted) return;
    this.drawTrace();
    const { x, y } = this.highlighted;
    const { left, top, s, frameRect } = this.tileRect(x, y);
    const onScreen = left + s > 0 && left < frameRect.width && top + s > 0 && top < frameRect.height;
    const key = `${onScreen}:${left.toFixed(1)}:${top.toFixed(1)}:${s}`;
    if (key === this.placed) return;
    this.placed = key;
    const visibility = onScreen ? "" : "hidden";
    const glow = el("tile-highlight");
    glow.style.visibility = visibility;
    el("inspect-box").style.visibility = visibility;
    el("route-box").style.visibility = visibility;
    if (!onScreen) return;
    this.placeGlow(left, top, s);
    if (this.inspectVisible) this.placeInspect(x, y);
    if (this.routeVisible) this.placeRoute();
  }

  /** Clears the highlight once the player reaches the highlighted tile, or
   * stands on another board (a new Tower floor, run or mode), where it
   * means nothing. */
  clearIfAt(p: { x: number; y: number }) {
    if (this.isHighlighted(p) || (this.highlighted && this.highlightedOn !== this.boardKey())) this.hide();
  }

  /** Shows the inspect box again when what it says has changed, as an
   * enemy's forecast does when the hero's stats move (a shard picked up, a
   * potion drunk, a level gained); run on each HUD refresh. */
  followHero() {
    if (!this.highlighted || !this.inspectVisible) return;
    const { x, y } = this.highlighted;
    if (this.inspectHtml(x, y) !== this.inspectShown) this.showInspect(x, y);
  }

  /** The board the hero stands on (`boardKey`). */
  private boardKey() {
    return boardKey(this.game);
  }

  /** The highlighted tile's info as one line, when the status row shows it. */
  statusLine(): string | null {
    if (!this.highlighted || !this.shows("status")) return null;
    return tileInfoLine(tileInfo(this.game, this.highlighted.x, this.highlighted.y));
  }

  /** Removes the highlight, both boxes and the route preview, playing on
   * the hand the preview paused. */
  hide() {
    if (this.pausedHand) {
      this.pausedHand = false;
      this.game.resumeAfterPreview();
    }
    this.dismiss();
  }

  /** Removes the highlight, both boxes and the route preview, leaving the
   * hand as it is: for play pressed while a preview shows. */
  dismiss() {
    this.pausedHand = false;
    this.fadeAway(false);
    this.highlighted = null;
    this.renderer.previewRoute = null;
    this.hideInspect();
    this.hideRoute();
    this.routeEffects = null;
    this.route = null;
    this.placed = "";
    const glow = el("tile-highlight");
    el("inspect-box").style.visibility = "";
    el("route-box").style.visibility = "";
    if (glow.hidden || glow.style.visibility === "hidden") {
      glow.style.visibility = "";
      glow.hidden = true;
      return;
    }
    glow.classList.remove("active");
    glow.classList.add("fade-out");
    clearTimeout(this.fadeTimer);
    this.fadeTimer = setTimeout(() => {
      glow.hidden = true;
      glow.classList.remove("fade-out");
    }, 300);
  }

  hideInspect() {
    el("inspect-box").hidden = true;
    this.inspectVisible = false;
  }

  /** Highlights the tile and shows its info; with `ROUTE_PREVIEW`, also the
   * route there, drawn on the board, and its totals, pausing the hand while
   * it shows. */
  private preview(x: number, y: number) {
    if (ROUTE_PREVIEW && this.game.pauseForPreview()) this.pausedHand = true;
    this.highlight(x, y);
    const popup = this.shows("popup");
    if (popup) this.showInspect(x, y);
    else this.hideInspect();
    const route = ROUTE_PREVIEW ? this.game.previewRoute(x, y) : null;
    this.renderer.previewRoute = route?.length ? route.map((s) => ({ x: s.x, y: s.y })) : null;
    const effects = popup && route ? this.game.previewRouteEffects(route) : null;
    if (effects) this.showRoute(effects);
    else this.hideRoute();
    this.routeEffects = effects;
    this.route = route?.length ? route : null;
    this.placed = "";
    this.track();
    // A floor (but a lit torch's or the hero's) or wall has little to say, so its feedback fades on its own.
    const kind = this.game.world.tile(x, y).kind, p = this.game.run.player, hero = !this.game.run.outside && p.x === x && p.y === y;
    this.fadeAway(!hero && (kind === "wall" || (kind === "floor" && !litTorches(this.game.world).has(point(x, y)))));
  }

  /** Starts the feedback fading out (`on`), to be hidden once it has, or
   * stops it fading. */
  private fadeAway(on: boolean) {
    clearTimeout(this.plainTimer);
    for (const id of FEEDBACK) el(id).classList.remove("fading");
    if (!on) return;
    for (const id of FEEDBACK) {
      const box = el(id);
      void box.offsetWidth; // Restarts the fade for a tile tapped while one fades.
      box.classList.add("fading");
    }
    this.plainTimer = setTimeout(() => this.hide(), PLAIN_TILE_MS);
  }

  private isHighlighted(p: { x: number; y: number }) {
    return !!this.highlighted && this.highlighted.x === p.x && this.highlighted.y === p.y;
  }

  /** Whether the "Tile info display" setting includes the popup or the status line. */
  private shows(where: "popup" | "status") {
    const infoDisplay = this.game.save.settings.infoDisplay;
    return infoDisplay === where || infoDisplay === "both";
  }

  /** Announces the free levels Free Training gave (`game.freeTrained`):
   * a box at the bottom left of the board, a line for each stat ("+1 ATK"),
   * shown for `FREE_TRAINING_MS` and fading out over the last half second
   * (its animation in `style.css`). Newer levels
   * replace it. Run each board frame. */
  showFreeTraining() {
    const given = this.game.freeTrained;
    if (!given || given === this.freeShown) return;
    this.freeShown = given;
    const elapsed = performance.now() - given.at;
    if (elapsed >= FREE_TRAINING_MS) return;
    const box = el("free-training-box"), r = this.renderer,
      frameRect = el("board-frame").getBoundingClientRect(),
      canvasRect = r.canvas.getBoundingClientRect(),
      status = el("status-row").getBoundingClientRect();
    // Just above the status line where it lies over the board's foot.
    const foot = status.top < canvasRect.bottom && status.bottom > canvasRect.top ? status.top : canvasRect.bottom;
    box.innerHTML = given.lines.map((line) => `<div>${line}</div>`).join("");
    box.style.left = `${canvasRect.left - frameRect.left + 6}px`;
    box.style.bottom = `${frameRect.bottom - foot + 4}px`;
    // Restarts the fade, already `elapsed` into it.
    box.hidden = true;
    box.style.animationDelay = `${-elapsed}ms`;
    void box.offsetWidth;
    box.hidden = false;
    clearTimeout(this.freeTimer);
    this.freeTimer = setTimeout(() => (box.hidden = true), FREE_TRAINING_MS - elapsed);
  }

  /** Where tile (x, y) sits inside the board frame, in CSS pixels. */
  /** Keeps the forest's sign (shown by the HUD) standing just above the
   * foot of the path, where walking swaps forests, its arrow pointing down
   * at it; run each board frame. */
  placeSign() {
    const sign = el("forest-sign");
    if (sign.hidden) return;
    // Its foot on the top edge of the path's last tile.
    const { left, top, s } = this.tileRect(MODES[this.game.mode].entranceX, 0);
    const key = `${left.toFixed(1)}:${top.toFixed(1)}:${s}`;
    if (sign.dataset.placed === key) return;
    sign.dataset.placed = key;
    sign.style.left = `${left + s / 2}px`;
    sign.style.top = `${top}px`;
    sign.style.setProperty("--tile", `${s}px`);
  }

  /** Keeps the boost table (`boost-table.ts`) off the stairs: it stays in
   * its top corner of the board until the stairs lie under it, then moves to
   * the other top corner (`right`), unless they would lie under that one
   * too. The stairs never move on a floor, so it looks once a floor: called
   * each board frame, it does nothing until a new floor is entered (once the
   * table shows there, since a hidden table has no size), or the table grows
   * wider or taller (a boost starting), when it looks once more. */
  placeBoostTable() {
    const box = el("boost-table"), floor = this.boardKey();
    if (!this.boostSize) {
      this.boostSize = new ResizeObserver(() => {
        const w = box.offsetWidth, h = box.offsetHeight;
        if (w > this.boostWidth || h > this.boostHeight) this.boostGrew = true;
        this.boostWidth = w;
        this.boostHeight = h;
      });
      this.boostSize.observe(box);
    }
    // Not before the new floor is drawn: a climb's first frame is slow on a
    // phone, and the table would move over the old floor meanwhile.
    if (box.hidden || floor !== this.renderer.drawnBoard || (floor === this.boostFloor && !this.boostGrew)) return;
    this.boostFloor = floor;
    this.boostGrew = false;
    const stairs = this.stairs();
    if (!stairs) return;
    const right = box.classList.contains("right");
    if (this.covers(box, right, stairs) && !this.covers(box, !right, stairs)) box.classList.toggle("right", !right);
  }

  /** The floor the boost table was last placed for (`boardKey`). */
  private boostFloor = "";
  /** Watches the boost table's size, so a table grown since it was placed
   * is placed once more. */
  private boostSize: ResizeObserver | null = null;
  private boostWidth = 0;
  private boostHeight = 0;
  private boostGrew = false;

  /** The floor's one stairs tile, among the tiles the board shows, if any. */
  private stairs() {
    if (this.game.run.outside) return null;
    const r = this.renderer, n = r.density;
    for (let x = r.left; x < r.left + n; x++)
      for (let y = r.bottom; y < r.bottom + n; y++)
        if (this.game.world.tile(x, y).kind === "stairs") return { x, y };
    return null;
  }

  /** Whether the boost table in its left or right top corner (its CSS inset
   * is 6px) lies over the tile `at`. */
  private covers(box: HTMLElement, right: boolean, at: { x: number; y: number }) {
    const { left, top, s, frameRect } = this.tileRect(at.x, at.y);
    const w = box.offsetWidth, h = box.offsetHeight, x = right ? frameRect.width - 6 - w : 6, y = 6;
    return left < x + w && left + s > x && top < y + h && top + s > y;
  }

  private tileRect(x: number, y: number) {
    const r = this.renderer,
      frame = el("board-frame"), frameRect = frame.getBoundingClientRect(),
      canvasRect = r.canvas.getBoundingClientRect(),
      // Match position()'s displayed canvas, including zoom and pan. The
      // overlay stays in frame pixels so its text never inherits the zoom.
      s = canvasRect.width / r.density || r.size;
    return {
      left: canvasRect.left - frameRect.left - frame.clientLeft + (x - r.left) * s,
      top: canvasRect.top - frameRect.top - frame.clientTop + (r.density - 1 - (y - r.bottom)) * s,
      s,
      frameRect: { left: frameRect.left + frame.clientLeft, top: frameRect.top + frame.clientTop,
        width: frame.clientWidth, height: frame.clientHeight },
    };
  }

  private highlight(x: number, y: number) {
    this.highlighted = { x, y };
    this.highlightedOn = this.boardKey();
    const { left, top, s } = this.tileRect(x, y),
      glow = el("tile-highlight");
    clearTimeout(this.fadeTimer);
    this.placeGlow(left, top, s);
    glow.hidden = false;
    glow.classList.remove("fade-out");
    glow.classList.add("active");
    this.startTrace();
  }

  /** Whether the tapped tile wears the old glowing box: chosen in Settings
   * (Legacy highlight and path), or under Battery saver, whose frames are too
   * far apart to trace. */
  private legacyGlow() {
    const { legacyHighlight, batterySaver } = this.game.save.settings;
    return legacyHighlight || batterySaver;
  }

  /** Starts a new traced outline on the highlight, or puts the old box back. */
  private startTrace() {
    const glow = el("tile-highlight"), legacy = this.legacyGlow();
    glow.classList.toggle("traced", !legacy);
    // A fresh canvas each tap restarts its pulse, which waits out the trace
    // (`tile-trace-pulse`'s delay), so its HTML never changes as it plays.
    glow.querySelector("canvas")?.remove();
    if (legacy) {
      this.trace = null;
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.className = "tile-trace";
    glow.append(canvas);
    this.trace = { plan: planTrace(stream("effects")), start: performance.now(), size: "", still: false };
    this.drawTrace();
  }

  /** Draws the traced outline as it stands now, sized to the tile; once it
   * has settled it is drawn still once, its canvas pulsing by CSS. */
  private drawTrace() {
    const trace = this.trace, canvas = el("tile-highlight").querySelector("canvas");
    if (!trace || !canvas) return;
    if (this.legacyGlow()) return this.startTrace();
    const s = this.tileRect(0, 0).s, dpr = window.devicePixelRatio || 1, cell = (s * dpr) / TILE_CELLS;
    const reduce = this.game.save.settings.reduceMotion, t = (performance.now() - trace.start) / 1000;
    const still = reduce || traceSettled(trace.plan, t), size = `${s}:${dpr}`;
    if (still && trace.still && size === trace.size) return;
    if (size !== trace.size) {
      const span = Math.round((TILE_CELLS + 2 * TRACE_LINES) * cell), inset = Math.round(TRACE_LINES * cell) / dpr;
      canvas.width = canvas.height = span;
      canvas.style.width = canvas.style.height = `${span / dpr}px`;
      canvas.style.left = canvas.style.top = `${-inset}px`;
      trace.size = size;
    }
    const c = canvas.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, canvas.width, canvas.height);
    drawTrace(c, cell, trace.plan, t, still);
    trace.still = still;
  }

  private placeGlow(left: number, top: number, s: number) {
    const glow = el("tile-highlight");
    glow.style.left = `${left}px`;
    glow.style.top = `${top}px`;
    glow.style.width = `${s}px`;
    glow.style.height = `${s}px`;
  }

  private inspectHtml(x: number, y: number) {
    const d = tileInfo(this.game, x, y);
    return `<b style="color:${d.color}">${d.title}</b><div>${d.body}</div>`;
  }

  private showInspect(x: number, y: number) {
    const box = el("inspect-box");
    this.inspectShown = this.inspectHtml(x, y);
    box.innerHTML = this.inspectShown;
    box.hidden = false;
    this.inspectVisible = true;
    this.placeInspect(x, y);
  }

  /** Above the tile, or below it when there is no room above. */
  private placeInspect(x: number, y: number) {
    const box = el("inspect-box");
    const { left: tileLeft, top: tileTop, s, frameRect } = this.tileRect(x, y),
      boxRect = box.getBoundingClientRect();
    let left = tileLeft + s / 2 - boxRect.width / 2;
    left = Math.max(4, Math.min(frameRect.width - boxRect.width - 4, left));
    let top = tileTop - boxRect.height - 8;
    if (top < 4) top = Math.min(frameRect.height - boxRect.height - 4, tileTop + s + 8);
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
  }

  private showRoute(effects: RouteEffects) {
    const lines = routeTotalLines(effects);
    const box = el("route-box");
    if (!lines.length) {
      box.hidden = true;
      this.routeVisible = false;
      return;
    }
    box.innerHTML = `<b>Route totals</b><div>${lines.join("<br>")}</div>`;
    box.hidden = false;
    this.routeVisible = true;
    this.placeRoute();
  }

  /** Just below the inspect box, or above it when there is no room below. */
  private placeRoute() {
    const box = el("route-box");
    const inspectBox = el("inspect-box"),
      frameRect = el("board-frame").getBoundingClientRect(),
      inspectTop = parseFloat(inspectBox.style.top) || 0,
      inspectLeft = parseFloat(inspectBox.style.left) || 0,
      inspectHeight = inspectBox.getBoundingClientRect().height,
      routeRect = box.getBoundingClientRect();
    const left = Math.max(4, Math.min(frameRect.width - routeRect.width - 4, inspectLeft));
    let top = inspectTop + inspectHeight + 6;
    if (top + routeRect.height > frameRect.height - 4) top = inspectTop - routeRect.height - 6;
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
  }

  private hideRoute() {
    el("route-box").hidden = true;
    this.routeVisible = false;
  }
}
