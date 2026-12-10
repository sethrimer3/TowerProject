import type { Tile } from "../entities.ts";
import { enemyOf, landsAt, leavesAt, RICOCHET_FLASH_MS, SHOT_FLIGHT, shortWay, THUNDERBOLT_FALL_MS, THUNDERBOLT_FLASH_MS, volleyOver, type Shot, type Volley } from "../volley.ts";
import { paintThunderbolt, paintThunderlight } from "./effects/thunderbolt.ts";
import { tileCenter, tileTransform, type BoardTiles, type FrameContext } from "./render-frame.ts";
import { drawKit } from "../sprites/kit.ts";
import { arrowSprite } from "../sprites/combat.ts";

/** A Ranged enemy's shot: a small glowing ball, its radius in tiles. */
const SHOT_COLOR = "#ffb347";
const SHOT_GLOW = "#ff6a1a";
const SHOT_RADIUS = 0.09;
/** The Archer's arrow: a shaft, a head and fletching, its length in tiles. */
const ARROW_COLOR = "#e9edf4";
const ARROW_HEAD = "#ffd34d";
const FLETCH_COLOR = "#e86d7a";
const ARROW_LENGTH = 0.42;
/** A Charged Shot's arrow flies in a blue glow. */
const CHARGED_GLOW = "#4da6ff";
/** Volleys kept in flight at once; at high speed older ones are dropped. */
const MAX_IN_FLIGHT = 8;

/** The shots in flight at `f.now` (enemies/ranged.ts): each leaves on the frame
 * nearest its tick of the turn (`shotFlight`) and flies `SHOT_FLIGHT` of a
 * turn, an arrow from where the hero stood as it fired to its target, an
 * enemy's shot from its tile to the hero as drawn, so it lands on the hero
 * wherever its step has taken it. `wrap`, the board's width where it wraps
 * (the Delve), sends a shot the short way round. */
export function drawVolley(f: FrameContext, volleys: readonly Volley[], wrap = 0) {
  const early = (f.dt * 1000) / 2;
  for (const volley of volleys)
    for (const shot of volley.shots) {
      // Lifespring's field, Phantasm's ghosts, Necrotic Frost's decay and Voidwell's damage show here only as their numbers and HP bars.
      if (shot.lifespring || shot.phantasm || shot.necro || shot.voidwell || shot.familiar) continue;
      if (shot.ricochet) {
        if (f.now >= landsAt(volley, shot) && f.now < landsAt(volley, shot) + RICOCHET_FLASH_MS) drawRicochet(f, shot, wrap);
        continue;
      }
      if (shot.thunderbolt) {
        drawThunderbolt(f, shot, f.now - leavesAt(volley, shot), wrap);
        continue;
      }
      const t = shotFlight(volley, shot, f.now, early);
      if (t === undefined) continue;
      const to = shot.by === "enemy" ? { x: f.playerX, y: f.playerY } : shot.to;
      let dx = to.x - shot.from.x;
      if (wrap && Math.abs(dx) > wrap / 2) dx -= Math.sign(dx) * wrap;
      const dy = to.y - shot.from.y;
      const at = tileCenter(f, shot.from.x + dx * t, shot.from.y + dy * t);
      if (shot.by === "enemy") drawShot(f, at);
      // World y grows upward, the screen's downward.
      else drawArrow(f, at, Math.atan2(-dy, dx), !!shot.charge);
    }
}

/** How far along its path `shot` of `volley` is at `now`: 0 as it leaves,
 * 1 as it lands, undefined before it leaves or once it has landed. It
 * leaves on the frame nearest its moment, so up to `early` ms (half a
 * frame) before it, a tie going to the later frame, and counts its flight
 * from the moment itself. */
export function shotFlight(volley: Volley, shot: Shot, now: number, early = 0) {
  const ahead = leavesAt(volley, shot) - now;
  if ((ahead > 0 && ahead >= early) || now >= landsAt(volley, shot)) return undefined;
  return Math.max(0, -ahead / (volley.ms * SHOT_FLIGHT));
}

/** The volleys still in flight, oldest first (a turn's last shots may land
 * as the next turn's leave), and the board as they show it: an enemy an
 * arrow felled stands on its tile until that arrow lands. */
export class ShotsInFlight {
  volleys: Volley[] = [];
  private seen: Volley | null = null;
  private ghosts = new Map<string, Tile>();
  private wrap = 0;
  private boards = new WeakMap<BoardTiles, BoardTiles>();
  /** Takes the game's latest volley (none: a new board drops them
   * all) and lets go of those landed by `now`. */
  update(latest: Volley | null, now: number, wrap: number) {
    if (latest !== this.seen) {
      this.seen = latest;
      this.volleys = latest ? [...this.volleys, latest].slice(-MAX_IN_FLIGHT) : [];
    }
    this.volleys = this.volleys.filter((v) => !volleyOver(v, now));
    this.wrap = wrap;
    this.ghosts.clear();
    for (const v of this.volleys)
      for (const s of v.shots) if (s.fell && now < landsAt(v, s)) this.ghosts.set(`${enemyOf(s).x},${enemyOf(s).y}`, s.fell.flying ? { kind: "floor", flyer: s.fell } : { kind: "enemy", enemy: s.fell });
  }
  /** Whether every shot it holds has landed by `now`. */
  over(now: number) {
    return this.volleys.every((v) => volleyOver(v, now));
  }
  /** `world` with the felled enemies still standing: one object per board,
   * as the drawing passes expect. */
  board(world: BoardTiles): BoardTiles {
    let shown = this.boards.get(world);
    if (!shown) {
      shown = {
        tile: (x, y) => {
          const t = world.tile(x, y);
          if (!this.ghosts.size || t.kind !== "floor" || t.flyer) return t;
          const ghost = this.ghosts.get(`${this.wrap ? ((x % this.wrap) + this.wrap) % this.wrap : x},${y}`);
          return ghost ? { ...t, ...ghost } : t;
        },
      };
      this.boards.set(world, shown);
    }
    return shown;
  }
}

/** A ricochet: a straight white line from the enemy the arrow struck to the next. */
function drawRicochet(f: FrameContext, shot: Shot, wrap: number) {
  let dx = shot.to.x - shot.from.x;
  if (wrap && Math.abs(dx) > wrap / 2) dx -= Math.sign(dx) * wrap;
  const from = tileCenter(f, shot.from.x, shot.from.y), to = tileCenter(f, shot.from.x + dx, shot.to.y), c = f.c;
  c.save();
  c.strokeStyle = "#fff";
  c.lineWidth = Math.max(1.5, f.s * 0.06);
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(from.x, from.y);
  c.lineTo(to.x, to.y);
  c.stroke();
  c.restore();
}

/** A thunderbolt `age` ms after it starts to fall: straight down from the
 * board's upper edge to its target, then the jagged light round the target. */
function drawThunderbolt(f: FrameContext, shot: Shot, age: number, wrap: number) {
  if (age < 0 || age >= THUNDERBOLT_FALL_MS + THUNDERBOLT_FLASH_MS) return;
  const x = f.playerX + shortWay(shot.to.x - f.playerX, wrap), { x: cx, y: bottom } = tileCenter(f, x, shot.to.y), c = f.c;
  if (bottom < 0) return;
  c.save();
  // A Thunderbolt Expansion splash shows only the strike on its enemy, no bolt of its own.
  if (!shot.splash) paintThunderbolt(c, cx, bottom, f.look.reduceMotion ? 1 : age / THUNDERBOLT_FALL_MS, shot.to.x, shot.to.y, shot.tick, f.s);
  if (age >= THUNDERBOLT_FALL_MS || f.look.reduceMotion) {
    c.setTransform(tileTransform(f, x, shot.to.y));
    paintThunderlight(c, f.look.reduceMotion ? 0 : age);
  }
  c.restore();
}

function drawShot(f: FrameContext, at: { x: number; y: number }) {
  const size = f.s * 8 / 24;
  if (f.look.styledSprites && drawKit(f.c, "combat-shot", at.x - size / 2, at.y - size / 2, size)) return;
  const c = f.c, r = Math.max(2, f.s * SHOT_RADIUS);
  c.save();
  c.shadowColor = SHOT_GLOW;
  c.shadowBlur = Math.max(4, f.s * 0.3);
  c.fillStyle = SHOT_COLOR;
  c.beginPath();
  c.arc(at.x, at.y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawArrow(f: FrameContext, at: { x: number; y: number }, angle: number, charged = false) {
  paintArrow(f.c, at, angle, charged, f.s, f.look.styledSprites);
}

/** The Archer's arrow centred on `at`, pointing along `angle` (screen
 * radians), on tiles `s` pixels wide: the Classic kit's sprite under
 * Sprites (`styled`), else a shaft, head and fletching, in a blue glow
 * when `charged`. A Proving Grounds trial draws its arrows with it too. */
export function paintArrow(c: CanvasRenderingContext2D, at: { x: number; y: number }, angle: number, charged: boolean, s: number, styled = false) {
  const size = s * 16 / 24;
  if (styled && drawKit(c, arrowSprite(angle, charged), at.x - size / 2, at.y - size / 2, size)) return;
  const len = s * ARROW_LENGTH, w = Math.max(1.5, s * 0.05);
  c.save();
  if (charged) {
    c.shadowColor = CHARGED_GLOW;
    c.shadowBlur = Math.max(6, s * 0.4);
  }
  c.translate(at.x, at.y);
  c.rotate(angle);
  c.lineCap = "round";
  c.strokeStyle = "#000";
  c.lineWidth = w + 2;
  c.beginPath();
  c.moveTo(-len / 2, 0);
  c.lineTo(len / 2, 0);
  c.stroke();
  c.strokeStyle = ARROW_COLOR;
  c.lineWidth = w;
  c.stroke();
  // The head at the front, the fletching at the back.
  c.fillStyle = ARROW_HEAD;
  c.beginPath();
  c.moveTo(len / 2 + w * 2.5, 0);
  c.lineTo(len / 2 - w, -w * 1.8);
  c.lineTo(len / 2 - w, w * 1.8);
  c.closePath();
  c.fill();
  c.strokeStyle = FLETCH_COLOR;
  c.lineWidth = w * 0.9;
  c.beginPath();
  c.moveTo(-len / 2, 0);
  c.lineTo(-len / 2 - w * 1.5, -w * 1.8);
  c.moveTo(-len / 2, 0);
  c.lineTo(-len / 2 - w * 1.5, w * 1.8);
  c.stroke();
  c.restore();
}
