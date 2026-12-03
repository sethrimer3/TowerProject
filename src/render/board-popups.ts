import { boardFont } from "../sprites/font.ts";
import { popupAmount } from "../whole.ts";
import { HEAL_COLOR } from "./effects/damage-labels.ts";
import type { Coin, Encounter, Gain, GainArt, Heal, ShownFight } from "../shown.ts";
import type { Tile } from "../entities.ts";
import { landsAt, type Volley } from "../volley.ts";
import { OPENING_SHRINK_MS } from "../combat.ts";
import { snap } from "../exact.ts";
import { paintContents } from "./tile-painters.ts";
import { drawGemArt } from "./effects/gem-art.ts";
import { RARITY_TIERS } from "../equipment/balance.ts";
import { barPixels, iconPixels, materialPixels, pieceSpriteId } from "../ui/equipment-icons.ts";
import { drawKit, INSPIRATION_SPRITE, kitImage } from "../sprites/kit.ts";
import { tileCenter, toTileSpace, type FrameContext } from "./render-frame.ts";
/** What the popups need of a frame: the canvas, the time, the tiles in view
 * and how the board looks. A run's `FrameContext` is one; the Catacomb's and
 * a trial's boards build their own, so their numbers and rewards rise as a
 * run's do. */
export type PopupFrame = Pick<FrameContext, "c" | "now" | "s" | "n" | "left" | "bottom" | "look">;
/** A tile on the board, world y growing upward. */
type At = { x: number; y: number };
import { BAR_DRAIN_MS, BAR_FADE_MS, BAR_RISE, paintHpBar } from "./hp-bar.ts";

/** How long each popup shows, and the fade that ends it (ms). */
const POPUP_MS = 1000;
const FADE_MS = 250;
/** How far a popup rises over its life, in tiles. */
const REWARD_RISE = 0.7;
/** What rises from one tile at once (a kill's or a chest's drops, a
 * pickup's gains, a heal there) rises as one stack, a row each this far
 * apart (tiles), close but clear of each other. */
const DROP_ROW = 0.7;
/** A gain or heal starting this close to a stack on its tile (ms) joins it. */
const STACK_JOIN_MS = 400;
/** A played-out fight's drops wait until its last numbers begin to fade,
 * so they rise clear of them (ms after the last strike lands). */
const DROP_HOLD_MS = POPUP_MS - FADE_MS;
const DAMAGE_RISE = 0.9;
/** Damage numbers start this far up their tile, clear of the sprite struck. */
const DAMAGE_START = 0.35;
/** Rewards without a sprite are written in the feedback text's gold. */
const REWARD_COLOR = "#f3d69a";
/** Lore's clay, the colour of its amount on the board. */
const CELL_COLOR = "#e1bb78";
/** Damage the hero deals and the darker damage it takes; HP it heals rises
 * in the labels' blue, `HEAL_COLOR`. */
const DAMAGE_COLOR = "#ff4040";
const HERO_DAMAGE_COLOR = "#b3121f";
/** A critical strike's number: a little brighter, in a glow. */
const CRIT_COLOR = "#ff7a6a";
const CRIT_GLOW = "#ffb04a";
/** A Super Critical strike's number: light purple, edged in gold inside an
 * outer black outline, larger than the others, and popping in larger still
 * over its first `SUPER_CRIT_POP_MS`. */
const SUPER_CRIT_COLOR = "#c9a0ff";
const SUPER_CRIT_EDGE = "#ffd34d";
const SUPER_CRIT_POP_MS = 180;
/** CHEST's Double and Triple flash: a large gold multiplier in a glow, as
 * tall as this share of a tile. */
const FLASH_SIZE = 0.9;
const FLASH_COLOR = "#ffd34d";
const FLASH_GLOW = "#ff9a2e";
/** A boss's Takedown: two sword slashes in an X, glowing red, starting this
 * many times its size and shrinking onto it; Tangle's arrow, glowing blue,
 * behind it. Both fade this fast once the first strike swings (ms). */
const SLASH_START = 2.4;
const SLASH_COLOR = "#fff4e0";
const SLASH_GLOW = "#ff3b2e";
const TANGLE_COLOR = "#5cb8ff";
const TANGLE_GLOW = "#2f7dff";
const OPENING_FADE_MS = 150;
/** A Charged Shot's number: a gold outline around its black one, as wide
 * as `width` times the black's; fainter and narrower while the charge is
 * under `FULL_CHARGE` percent. */
type Ring = { color: string; width: number };
const CHARGED_RING: Ring = { color: "#ffd34d", width: 2.2 };
const FAINT_RING: Ring = { color: "rgba(255, 211, 77, 0.45)", width: 1.6 };
const FULL_CHARGE = 50;
/** What the enemy's thorns cost it: yellow, never mistaken for a heal's blue
 * or green. */
const THORN_COLOR = "#ffd83d";
/** The check on a Heart Door's heart, and the plus on max HP raised. */
const CHECK_COLOR = "#5fdc6a";
/** Damage the shroud blocked, and how far apart it and the damage that got
 * through rise when a strike has both, in tiles. */
const SHROUD_COLOR = "#4da3ff";
/** What the Aether Shield took of a strike or shot. */
const SHIELD_COLOR = "#9fd6ff";
const SHROUD_SPLIT = 0.22;
/** The amount of Silver beside its coin. */
const SILVER_COLOR = "#d6dde6";
/** The minus sign on a key a door took. */
const SPENT_COLOR = "#ff6b6b";
/** The HUD's heart, raised with a check when a Heart Door opens. */
const BASE_URL = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/";
const HEART_URL = `${BASE_URL}assets/style/heart.png`;
/** The HUD's Gold coin, raised beside the Gold or Silver found. */
const GOLD_URL = `${BASE_URL}assets/style/gold.png`;
/** The HUD's Inspiration icon. */
export const INSPIRATION_URL = `${BASE_URL}assets/style/${INSPIRATION_SPRITE}.png`;
/** Rewards use the startup-decoded shared cache too. */
export function sprite(url: string) {
  return kitImage(url.split("/").at(-1)!.replace(/\.png$/, ""));
}
const heart = () => sprite(HEART_URL);
/** The Gold coin, or null while it loads. */
export const goldCoin = () => sprite(GOLD_URL);
let silverCoin: HTMLCanvasElement | null = null;
/** The coin for `coin`, or null while it loads. There is no Silver art yet,
 * so Silver is the Gold coin drained of colour and brightened, as the
 * purse shows it (`.silver-sprite`), baked once. */
export function coinImage(coin: Coin): CanvasImageSource | null {
  const gold = sprite(GOLD_URL);
  if (!gold || coin === "gold") return gold;
  if (!silverCoin) {
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
    canvas.width = gold.naturalWidth;
    canvas.height = gold.naturalHeight;
    c.drawImage(gold, 0, 0);
    c.globalCompositeOperation = "saturation";
    c.fillStyle = "#808080";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.35;
    c.drawImage(canvas, 0, 0);
    c.globalCompositeOperation = "destination-in";
    c.globalAlpha = 1;
    c.drawImage(gold, 0, 0);
    silverCoin = canvas;
  }
  return silverCoin;
}
/** How long an arrow's HP bar stays drained before it fades (ms). */
const ARROW_BAR_HOLD_MS = 1000;
/** How far a strike leans into its target at the moment it lands, in tiles. */
const LUNGE = 0.3;
/** How far the hero gives way from a strike it parries, as a share of the
 * enemy's lunge. */
const PARRY_GIVE = 0.4;

type Popup = { x: number; y: number; start: number };
/** Everything rising from one tile together: each row starts with the
 * stack and rises with it, at one rate, in the order `stackRank` gives,
 * the first a row above the tile (when there are two or more) and the
 * rest below it, so none hides another. */
type Stack = { x: number; y: number; start: number; rows: Stacked[] };
type Stacked = Popup & { stack?: Stack };
type Reward = Stacked & { gain: Gain };
type Rising = Stacked & { text: string; color: string; glow?: string; ring?: Ring; superCrit?: true; potion?: true };
/** A rising number's colour, how far it rises (tiles) and its size (of a tile). */
type TextStyle = { color: string; rise: number; size: number; glow?: string; ring?: Ring; edge?: string };
/** A reward without a sprite, written in gold. */
const REWARD_TEXT: TextStyle = { color: REWARD_COLOR, rise: REWARD_RISE, size: 0.42 };
const SUPER_CRIT_TEXT: TextStyle = { color: SUPER_CRIT_COLOR, rise: DAMAGE_RISE, size: 0.75, edge: SUPER_CRIT_EDGE };
const CRIT_TEXT: TextStyle = { color: CRIT_COLOR, rise: DAMAGE_RISE, size: 0.55, glow: CRIT_GLOW };
/** A mark's colour, size (px in tile space) and alignment. */
type MarkStyle = { color: string; size: number; align?: CanvasTextAlign; styled?: boolean };
type Offset = { dx: number; dy: number };
const STILL: Offset = { dx: 0, dy: 0 };

/** What rises off the board over its tiles: the damage number of each strike
 * in a fight as it lands, the HP each potion heals, and each reward picked
 * up. Each starts the moment it happens, over whatever is still rising, and
 * later ones draw on top, every number over every reward sprite. */
export class BoardPopups {
  private rewards: Reward[] = [];
  /** Damage and heal numbers; `potion` marks a potion's heal, drawn over everything. */
  private numbers: Rising[] = [];
  /** The stacks rising (`Stack`), each a tile's rewards and heals together. */
  private stacks: Stack[] = [];
  /** The last heal raised. */
  private healed = 0;
  /** The fights still showing, oldest first, the game's latest last, each
   * with how many of its strikes have landed: an earlier one stays until
   * its strikes have landed and its HP bar has drained and faded, so a
   * fight that begins before the last one's bar is gone leaves it to finish. */
  private fights: { fight: ShownFight; landed: number }[] = [];
  private seed = NaN;
  /** Which of the numbers the Settings show. */
  private shown: Shown = ALL_SHOWN;
  /** The last turn's shots taken (enemies/ranged.ts), and the enemies' HP bars the
   * Archer's arrows raised: drained from `from` to `hp` out of `full` as
   * the arrow lands at `start`, held a while, then faded. */
  private volley: Volley | null = null;
  private arrowBars: { x: number; y: number; from: number; hp: number; full: number; start: number }[] = [];
  /** How many rewards, numbers and arrow HP bars are showing (debug mode's count). */
  get count() {
    return this.rewards.length + this.numbers.length + this.arrowBars.length;
  }

  /** Takes the game's new rewards, starting now (those that came together
   * one after another, but everything rising from a tile with a drop on it
   * all at once, stacked, and a played-out fight's once its last numbers
   * fade, as does whatever joins a stack just starting there), the latest
   * fight's strikes that have landed by `now`, and a new heal, each unless
   * its Settings row is off. A new run clears whatever was still showing. */
  /** Takes `heal` as already shown: the run played on unseen. */
  seen(heal: Heal | null) {
    if (heal) this.healed = heal.id;
  }
  update(game: { run: { seed: number }; gains: Gain[]; fight: ShownFight | null; lastHeal: Heal | null; volley?: Volley | null; save?: { settings: Shown } }, now: number) {
    this.shown = game.save?.settings ?? ALL_SHOWN;
    if (game.run.seed !== this.seed) {
      this.seed = game.run.seed;
      this.rewards = [];
      this.numbers = [];
      this.arrowBars = [];
      this.stacks = [];
    }
    let start = now - POPUP_MS;
    const held = dropsHeld(game.fight, now), gains = game.gains.splice(0);
    const dropped = new Set(gains.filter((g) => g.drop).map(tileKey));
    for (const gain of gains) {
      const from = held && gain.x === held.x && gain.y === held.y ? held.until : now;
      // CHEST's Double and Triple flash over the chest as its drops start.
      if (isFlash(gain)) {
        this.rewards.push({ x: gain.x, y: gain.y, start: gain.drop ? from : now, gain });
        continue;
      }
      // Everything rising from a tile with a drop on it starts together, each in its row; anything else after the last.
      const stack = dropped.has(tileKey(gain)) ? this.stackAt(gain, from, now) : this.joining(gain, now);
      if (stack) this.reward(gain, stack.start, stack);
      else {
        start = Math.max(now, start + POPUP_MS);
        this.rewards.push({ x: gain.x, y: gain.y, start, gain });
      }
    }
    const heal = game.lastHeal;
    if (heal && heal.id !== this.healed) {
      this.healed = heal.id;
      if (this.shown.hpGains) this.healNumber(heal, heal.to - heal.from, now);
    }
    this.strike(game.fight, now);
    this.shots(game.volley ?? null);
    this.arrowBars = this.arrowBars.filter((b) => now < b.start + arrowBarMs(b));
    this.expire(now);
  }
  /** The stack rising from `at`'s tile from about `start`, a new one if none
   * is starting near then. A later start moves one still to start, so none
   * of it begins before it may. */
  private stackAt(at: At, start: number, now: number) {
    let stack = this.stacks.find((s) => s.x === at.x && s.y === at.y && Math.abs(start - s.start) <= STACK_JOIN_MS);
    if (!stack) this.stacks.push((stack = { x: at.x, y: at.y, start, rows: [] }));
    else if (start > stack.start && stack.start > now) {
      stack.start = start;
      for (const row of stack.rows) row.start = start;
    }
    return stack;
  }
  /** The stack just starting from `at`'s tile at `now`, if one is. */
  private joining(at: At, now: number) {
    return this.stacks.find((s) => s.x === at.x && s.y === at.y && Math.abs(now - s.start) <= STACK_JOIN_MS) ?? null;
  }
  /** Puts `p` in its row of `stack`, after those of its rank and before the next. */
  private stacked<T extends Stacked>(p: T, stack: Stack, into: T[]) {
    const rank = stackRank(p), at = stack.rows.findIndex((row) => stackRank(row) > rank);
    p.stack = stack;
    p.start = stack.start;
    stack.rows.splice(at < 0 ? stack.rows.length : at, 0, p);
    into.push(p);
  }
  /** A heal of `amount` over `on` from `start`, a blue +N, in a row of the
   * stack rising there if one is just starting. */
  private healNumber(on: At, amount: number, start: number) {
    const number: Rising = { x: on.x, y: on.y + DAMAGE_START, start, text: `+${popupAmount(amount)}`, color: HEAL_COLOR, potion: true };
    const stack = this.joining(on, start);
    if (stack) this.stacked(number, stack, this.numbers);
    else this.numbers.push(number);
  }
  private strike(fight: ShownFight | null, now: number) {
    // No fight (a new run) clears every bar.
    if (!fight) this.fights = [];
    else if (fight !== this.fights.at(-1)?.fight) this.fights.push({ fight, landed: 0 });
    for (const shown of this.fights) this.land(shown, now);
    this.fights = this.fights.filter((shown) => shown.fight === fight || shown.landed < shown.fight.bout.strikes.length || barMoving(shown.fight, now));
  }
  /** Raises the numbers of `shown`'s strikes that have landed by `now`. */
  private land(shown: { fight: ShownFight; landed: number }, now: number) {
    const fight = shown.fight, strikes = fight.bout.strikes, won = defeated(fight);
    while (shown.landed < strikes.length && fight.start + strikes[shown.landed].at <= now) {
      const s = strikes[shown.landed++];
      // In summary, an enemy that falls has plainly lost all its HP, so only
      // what the hero took rises, over where the hero stands at the end.
      if (s.healed) this.heal(s.healed, won && fight.summary ? fight.to : fight.from, fight.start + s.at);
      if (!hiddenInSummary(fight, s)) this.raise(s, struckAt(fight, s, won), fight.start + s.at);
      // Summary rounds raise no thorns: they would only cover the drops.
      if (s.thorns && !fight.summary) this.thorns(s.thorns, fight.to, fight.start + s.at);
    }
  }
  /** A new turn's shots raise their numbers as they land: what a Ranged
   * enemy's shot cost the hero (with the shroud's share beside it), when it
   * cost any, over the hero, and its thorns over the shooter, with its HP
   * bar; an arrow's damage over the enemy, with its HP bar, and its
   * Lifesteal over the hero. No volley clears the bars. */
  private shots(volley: Volley | null) {
    if (volley === this.volley) return;
    this.volley = volley;
    if (!volley) {
      this.arrowBars = [];
      return;
    }
    for (const s of volley.shots) {
      const start = landsAt(volley, s);
      if (s.by === "enemy") {
        if (s.damage > 0 || s.shielded) this.raise({ by: "enemy", damage: s.damage, ...(s.crit ? { crit: s.crit } : {}), ...(s.shrouded ? { shrouded: s.shrouded } : {}), ...(s.shielded ? { shielded: s.shielded } : {}), start: 0, at: 0, end: 0, hp: 0 }, s.to, start);
        if (s.thorns) this.thorns(s.thorns, s.from, start);
        if (s.thorns && s.full) this.arrowBars.push({ x: s.from.x, y: s.from.y, from: s.before ?? s.full, hp: s.hp ?? 0, full: s.full, start });
        continue;
      }
      this.raise({ by: "hero", damage: s.damage, ...(s.crit ? { crit: s.crit } : {}), ...(s.superCrit ? { superCrit: true as const } : {}), start: 0, at: 0, end: 0, hp: s.hp ?? 0 }, s.to, start, s.charge);
      if (s.healed) this.heal(s.healed, s.from, start);
      if (s.full) this.arrowBars.push({ x: s.to.x, y: s.to.y, from: s.before ?? s.full, hp: s.hp ?? 0, full: s.full, start });
    }
  }
  /** What the enemy's thorns cost it, in yellow over the enemy (`on`), as
   * the strike's damage rises over the hero. */
  private thorns(amount: number, on: { x: number; y: number }, start: number) {
    if (!this.shown.hitNumbers) return;
    this.numbers.push({ x: on.x, y: on.y + DAMAGE_START, start, text: popupAmount(amount), color: THORN_COLOR });
  }
  /** The HP Lifesteal restored, as a blue +N over the hero (nothing when it
   * rounds to none). */
  private heal(amount: number, on: { x: number; y: number }, start: number) {
    if (Math.round(amount) > 0 && this.shown.hitNumbers) this.healNumber(on, amount, start);
  }
  /** A strike's numbers over `on` from `start`: the damage that got
   * through, and what the shroud blocked in blue beside it. A round the
   * hero came out ahead of raises only its blue gain. An arrow with a
   * `charge` (percent) above 0 wears a gold outline around its black one,
   * a faint one under `FULL_CHARGE`, as does a `pronounced` strike (a
   * full one: a Surprise Attack's first, a Power Strike's). A Super Critical
   * hit's own edge takes the place of those, and a "!" follows its number.
   * An Assassin's critical strike or shot on the hero glows as the hero's crits do. */
  private raise(s: Strike, on: { x: number; y: number }, start: number, charge = 0) {
    const blocked = snap((s.shrouded ?? 0) + (s.shielded ?? 0));
    if (!this.shown.hitNumbers || (s.by === "enemy" && s.healed && !s.damage && !blocked)) return;
    const both = !!blocked && s.damage > 0, y = on.y + DAMAGE_START;
    if (blocked) this.numbers.push({ x: on.x - (both ? SHROUD_SPLIT : 0), y, start, text: popupAmount(blocked), color: s.shielded ? SHIELD_COLOR : SHROUD_COLOR });
    if (blocked && !s.damage) return;
    if (s.superCrit) {
      this.numbers.push({ x: on.x, y, start, text: `${popupAmount(s.damage)}!`, color: SUPER_CRIT_COLOR, superCrit: true });
      return;
    }
    this.numbers.push({ x: on.x + (both ? SHROUD_SPLIT : 0), y, start, text: popupAmount(s.damage), ...(s.crit ? { color: CRIT_COLOR, glow: CRIT_GLOW } : { color: s.by === "hero" ? DAMAGE_COLOR : HERO_DAMAGE_COLOR }), ...(s.pronounced ? { ring: CHARGED_RING } : charge > 0 ? { ring: charge < FULL_CHARGE ? FAINT_RING : CHARGED_RING } : {}) });
  }
  /** Which numbers the Settings show, for a board that never calls `update`
   * (the Catacomb's, a trial's). */
  settings(shown: Shown) {
    this.shown = shown;
  }
  /** A hit from outside a run's fights (a Catacomb round, a crosshair, a
   * trial's minion): its number over `on` from `start`, as a fight's strike
   * raises it, a critical one in the crit's glow, a `pronounced` one ringed in gold. */
  hit(on: At, damage: number, by: "hero" | "enemy", start: number, mark: { crit?: boolean; superCrit?: boolean; pronounced?: boolean } = {}) {
    this.raise({ by, damage, ...(mark.crit ? { crit: 1 } : {}), ...(mark.superCrit ? { superCrit: true as const } : {}), ...(mark.pronounced ? { pronounced: true as const } : {}), start: 0, at: 0, end: 0, hp: 0 }, on, start);
  }
  /** The HP a potion healed, as a blue +N over `on`, as a run's potion
   * raises it, in a row of the stack rising there if one is just starting. */
  potionHeal(on: At, amount: number, start: number) {
    if (Math.round(amount) > 0 && this.shown.hpGains) this.healNumber(on, amount, start);
  }
  /** A reward rising from its tile from about `start`, in its row of the
   * stack rising there (`stack`, unless given, the one starting near then
   * or a new one), so what a kill or a pickup gives rises together. */
  reward(gain: Gain, start: number, stack: Stack = this.stackAt(gain, start, -Infinity)) {
    this.stacked<Reward>({ x: gain.x, y: gain.y, start, gain }, stack, this.rewards);
  }
  /** An HP bar over `on` from `start`, as an arrow's: draining from `from`
   * to `hp` of `full`, held, then fading (at once for a felled enemy). */
  bar(on: At, from: number, hp: number, full: number, start: number) {
    if (full > 0) this.arrowBars.push({ x: on.x, y: on.y, from, hp, full, start });
  }
  /** Lets go of what has finished rising, for a board that never calls `update`. */
  expire(now: number) {
    this.rewards = this.rewards.filter((p) => now < p.start + POPUP_MS);
    this.numbers = this.numbers.filter((p) => now < p.start + POPUP_MS);
    this.stacks = this.stacks.filter((s) => now < s.start + POPUP_MS);
    this.arrowBars = this.arrowBars.filter((b) => now < b.start + arrowBarMs(b));
  }
  /** Lets go of everything at once (a board shown afresh). */
  clear() {
    this.rewards = [];
    this.numbers = [];
    this.stacks = [];
    this.arrowBars = [];
  }
  /** Nothing is rising or waiting to, and the enemy's HP bar is still. */
  idle(now: number) {
    return !this.rewards.length && !this.numbers.length && !this.arrowBars.length && !this.fights.some((shown) => barMoving(shown.fight, now));
  }

  /** Each enemy's HP bar, then every reward that has started outside a
   * stack, then every number but a heal, then the stacks, row by row,
   * then the other heals, each oldest first so newer ones draw on top.
   * Numbers draw over the other rewards; stacks draw over the damage
   * numbers, so what a kill gives is never hidden behind its damage; and a
   * heal draws over everything, never hidden behind its sprite. */
  draw(f: PopupFrame) {
    if (this.shown.enemyBars) {
      for (const shown of this.fights) drawEnemyBar(f, shown.fight);
      for (const bar of this.arrowBars) drawArrowBar(f, bar);
    }
    for (const shown of this.fights) drawOpening(f, shown.fight);
    const started = <T extends Popup>(popups: T[]) => popups.filter((p) => p.start <= f.now).sort((a, b) => a.start - b.start);
    const reward = (p: Reward) =>
      isFlash(p.gain) ? this.drawFlash(f, p, p.gain.text) : this.drawSprite(f, p) || this.drawText(f, p, p.gain.text, p.gain.strike === "superCrit" ? SUPER_CRIT_TEXT : p.gain.strike === "crit" ? CRIT_TEXT : REWARD_TEXT);
    const number = (p: Rising) =>
      this.drawText(f, p, p.text, p.superCrit ? SUPER_CRIT_TEXT : { color: p.color, rise: p.stack ? REWARD_RISE : DAMAGE_RISE, size: 0.55, ...(p.glow ? { glow: p.glow } : {}), ...(p.ring ? { ring: p.ring } : {}) });
    for (const p of started(this.rewards)) if (!p.stack) reward(p);
    const numbers = started(this.numbers);
    for (const p of numbers) if (!p.potion) number(p);
    for (const stack of started(this.stacks)) {
      const top = stack.rows.length > 1 ? 1 : 0;
      stack.rows.forEach((p, i) => {
        const placed = { ...p, x: stack.x, y: stack.y + (top - i) * DROP_ROW, start: stack.start };
        if ("gain" in placed) reward(placed as Reward);
        else number(placed as Rising);
      });
    }
    for (const p of numbers) if (p.potion && !p.stack) number(p);
  }
  /** CHEST's Double and Triple: `text` (×2, ×3, ×6) flashed large over
   * the chest, in gold, pulsing in place, fading as a popup does. */
  private drawFlash(f: PopupFrame, p: Popup, text: string) {
    const c = f.c, { alpha } = this.phase(f, p, 0), at = tileCenter(f, p.x, p.y), age = f.now - p.start;
    const pulse = f.look.reduceMotion ? 1 : 1 + 0.08 * Math.sin((age / POPUP_MS) * Math.PI * 6);
    c.save();
    c.globalAlpha = alpha;
    c.font = boardFont(f.look.styledSprites, Math.max(16, f.s * FLASH_SIZE * pulse));
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.lineWidth = Math.max(3, f.s * 0.14);
    c.strokeStyle = "#000";
    c.strokeText(text, at.x, at.y);
    c.shadowColor = FLASH_GLOW;
    c.shadowBlur = Math.max(8, f.s * 0.5);
    c.fillStyle = FLASH_COLOR;
    c.fillText(text, at.x, at.y);
    c.restore();
  }
  /** The popup's opacity and how far it has risen (in tiles) at `now`. */
  private phase(f: PopupFrame, p: Popup, rise: number) {
    const age = f.now - p.start;
    return {
      alpha: Math.max(0, Math.min(1, (POPUP_MS - age) / FADE_MS)),
      rise: f.look.reduceMotion ? 0 : (rise * age) / POPUP_MS,
    };
  }
  private drawText(f: PopupFrame, p: Popup, text: string, { color, rise, size, glow, ring, edge }: TextStyle) {
    const c = f.c, { alpha, rise: up } = this.phase(f, p, rise), at = tileCenter(f, p.x, p.y + up);
    c.save();
    c.globalAlpha = alpha;
    const age = f.now - p.start, pop = edge && !f.look.reduceMotion && age < SUPER_CRIT_POP_MS ? 1 + 0.4 * (1 - age / SUPER_CRIT_POP_MS) : 1;
    c.font = boardFont(f.look.styledSprites, Math.max(11, f.s * size * pop));
    c.textAlign = "center";
    c.textBaseline = "middle";
    const outline = Math.max(2, f.s * 0.1);
    if (ring) {
      // The gold outline, wider, under the black one.
      c.lineJoin = "round";
      c.lineWidth = outline * ring.width;
      c.strokeStyle = ring.color;
      c.strokeText(text, at.x, at.y);
    }
    if (edge) c.lineJoin = "round";
    c.lineWidth = edge ? outline * 2.4 : outline;
    c.strokeStyle = "#000";
    c.strokeText(text, at.x, at.y);
    if (edge) {
      // The gold edge, narrower, over the black outline.
      c.lineWidth = outline * 1.2;
      c.strokeStyle = edge;
      c.strokeText(text, at.x, at.y);
    }
    if (glow) {
      c.shadowColor = glow;
      c.shadowBlur = Math.max(6, f.s * 0.35);
    }
    c.fillStyle = color;
    c.fillText(text, at.x, at.y);
    c.restore();
  }
  /** The reward's own sprite, rising; false when it has none (yet). */
  private drawSprite(f: PopupFrame, p: Popup & { gain: Gain }) {
    const art = p.gain.art;
    if (!art) return false;
    const image = artImage(art);
    if (!image && !paintsItself(art, !!f.look.themed)) return false;
    const c = f.c, { alpha, rise } = this.phase(f, p, REWARD_RISE);
    c.save();
    c.globalAlpha = alpha;
    toTileSpace(c, f, p.x, p.y + rise);
    paintArt(c, f, p, image);
    c.restore();
    return true;
  }
}

/** The Settings rows the popups' own numbers obey: a fight's (its strikes,
 * thorns and Lifesteal) and a heal's. */
type Shown = { hitNumbers: boolean; hpGains: boolean; enemyBars: boolean };
const ALL_SHOWN: Shown = { hitNumbers: true, hpGains: true, enemyBars: true };

type Strike = ShownFight["bout"]["strikes"][number];

/** What takes the enemy's HP, in order: the hero's strikes and the
 * thorns of the enemy's own, each landing at `at` and leaving it `hp`.
 * The enemy's HP only falls, so each hit leaves no more than the one
 * before: a summary round lands the hero's strikes, felling one and all,
 * before the enemy's, whose thorns left it the HP of an earlier strike. */
type Hit = { at: number; hp: number };
function enemyHits(fight: ShownFight): Hit[] {
  let left = fight.hp;
  // A Takedown takes its share before the first strike.
  const opening = fight.bout.opening ? [{ at: fight.bout.opening.at, hp: (left = Math.min(left, fight.bout.opening.hp)) }] : [];
  return [...opening, ...fight.bout.strikes.flatMap((s) => {
    const hp = s.by === "hero" ? s.hp : s.thornHp;
    if (hp === undefined) return [];
    left = Math.min(left, hp);
    return [{ at: s.at, hp: left }];
  })];
}

/** A fight's opening over the enemy (`fight.to`), until its first strike
 * swings: Tangle's blue down arrow, held, behind Takedown's X, which shrinks
 * onto the enemy, then holds. A summary shows none. */
function drawOpening(f: PopupFrame, fight: ShownFight) {
  const o = fight.bout.opening, t = f.now - fight.start;
  if (!o || fight.summary || t < 0 || t > o.at + OPENING_FADE_MS) return;
  const c = f.c, at = tileCenter(f, fight.to.x, fight.to.y), held = o.takedown ? OPENING_SHRINK_MS : 0;
  c.save();
  c.globalAlpha = t > o.at ? 1 - (t - o.at) / OPENING_FADE_MS : 1;
  c.lineCap = "round";
  c.lineJoin = "round";
  if (o.tangle && t >= held) paintTangle(c, at, f.s);
  if (o.takedown) {
    const k = f.look.reduceMotion ? 1 : Math.min(1, t / OPENING_SHRINK_MS), eased = 1 - (1 - k) * (1 - k);
    paintTakedown(c, at, f.s * (SLASH_START - (SLASH_START - 1) * eased));
  }
  c.restore();
}
/** Tangle's arrow, pointing down, a tile tall, centred on `at`. */
function paintTangle(c: CanvasRenderingContext2D, at: { x: number; y: number }, s: number) {
  const w = s * 0.18, top = at.y - s * 0.42, tip = at.y + s * 0.42, head = at.y + s * 0.02;
  const path = () => {
    c.beginPath();
    c.moveTo(at.x - w, top);
    c.lineTo(at.x + w, top);
    c.lineTo(at.x + w, head);
    c.lineTo(at.x + s * 0.38, head);
    c.lineTo(at.x, tip);
    c.lineTo(at.x - s * 0.38, head);
    c.lineTo(at.x - w, head);
    c.closePath();
  };
  path();
  c.lineWidth = Math.max(2, s * 0.08);
  c.strokeStyle = "#071a33";
  c.stroke();
  c.shadowColor = TANGLE_GLOW;
  c.shadowBlur = Math.max(8, s * 0.45);
  c.fillStyle = TANGLE_COLOR;
  path();
  c.fill();
  c.shadowBlur = 0;
}
/** Takedown's X: two sword slashes crossing at `at`, `size` px across. */
function paintTakedown(c: CanvasRenderingContext2D, at: { x: number; y: number }, size: number) {
  const r = size * 0.42;
  for (const [width, color, glow] of [[0.2, "#2a0606", 0], [0.11, SLASH_COLOR, 1]] as const) {
    c.lineWidth = Math.max(2, size * width);
    c.strokeStyle = color;
    c.shadowColor = SLASH_GLOW;
    c.shadowBlur = glow ? Math.max(10, size * 0.4) : 0;
    c.beginPath();
    c.moveTo(at.x - r, at.y - r);
    c.lineTo(at.x + r, at.y + r);
    c.moveTo(at.x + r, at.y - r);
    c.lineTo(at.x - r, at.y + r);
    c.stroke();
  }
}

/** How many of `hits`, in order, have landed by `t`. */
function landedBy(hits: Hit[], t: number) {
  let n = 0;
  while (n < hits.length && hits[n].at <= t) n++;
  return n;
}

/** A tile's key, to group what rises from it. */
const tileKey = (at: At) => `${at.x},${at.y}`;
/** CHEST's Double and Triple, flashed in place over the chest, never stacked. */
const isFlash = (gain: Gain) => !!gain.art && "multiplier" in gain.art;
/** The order a stack's rows go in, top down: words with no sprite (×3
 * drops!), the item itself (a key, a shard, a key spent, the Boss
 * Potion), its HP (healed or taken), then Gold, Silver, Gems, Rubies,
 * Lore, the Catacomb's kit, materials and Equipment pieces. */
function stackRank(p: Stacked): number {
  if (!("gain" in p)) return 2;
  const art = (p as Reward).gain.art;
  if (!art) return 0;
  if ("tile" in art) return 1;
  if ("heart" in art) return 2;
  if ("coin" in art) return art.coin === "gold" ? 3 : 4;
  if ("gem" in art) return 5;
  if ("ruby" in art) return 6;
  if ("cell" in art) return 7;
  if ("kit" in art) return 8;
  if ("equipMaterial" in art || "equipBar" in art) return 9;
  if ("equipPiece" in art) return 10;
  return 11;
}

/** Where a played-out fight's drops rise, the enemy's tile, and when they
 * may (`DROP_HOLD_MS` after its last strike lands), while that is still to
 * come; null for summary rounds, which hold nothing back. */
function dropsHeld(fight: ShownFight | null, now: number) {
  if (!fight || fight.summary) return null;
  const until = fight.start + (fight.bout.strikes.at(-1)?.at ?? 0) + DROP_HOLD_MS;
  return now < until ? { ...fight.to, until } : null;
}

/** The hero's felling strike in summary rounds, which raises no number. */
const hiddenInSummary = (fight: ShownFight, s: Strike) => fight.summary && s.by === "hero" && !s.hp;

/** Where a strike's number rises: over the enemy for the hero's strikes,
 * over the hero for the enemy's, except that in summary rounds the hero's
 * last loss to an enemy it felled rises where the hero ends, on the enemy's
 * tile. */
function struckAt(fight: ShownFight, s: Strike, won: boolean) {
  if (s.by === "hero") return fight.to;
  return fight.summary && won && s.at === fight.bout.duration ? fight.to : fight.from;
}

/** Art drawn without an image: a tile's contents, the Gem, Equipment's
 * pixel icons, or on a themed board the Heart Door's heart. */
const paintsItself = (art: GainArt, themed: boolean) =>
  "tile" in art || "gem" in art || "cell" in art || "kit" in art || "ruby" in art || "equipMaterial" in art || "equipBar" in art || "equipPiece" in art || (themed && "heart" in art);

/** The image a gain's art draws from, or null where it has none or it is
 * still loading. */
function artImage(art: GainArt): CanvasImageSource | null {
  if ("equipMaterial" in art || "equipBar" in art || "equipPiece" in art) return null;
  if ("heart" in art) return heart();
  return "coin" in art ? coinImage(art.coin) : null;
}

/** A gain's art in tile space: a tile's contents (a key a door took with
 * its minus sign), the Gem, a coin after its amount, the Heart Door's heart
 * with a check (with a plus for max HP raised), a material with its count,
 * or an Equipment piece with its rarity's mark. */
function paintArt(c: CanvasRenderingContext2D, f: PopupFrame, p: Popup & { gain: Gain }, image: CanvasImageSource | null) {
  const art = p.gain.art!;
  // A multiplier flashes on its own (`drawFlash`).
  if ("multiplier" in art) return;
  if ("tile" in art) return paintSpentTile(c, f, p, art);
  if ("gem" in art) return drawGemArt(c, art.kind ?? "plain", f.now, true, !!f.look.styledSprites);
  if ("cell" in art) {
    // The amount, then Lore's tablet in place of the word "Lore".
    if (!(f.look.styledSprites && drawKit(c, "cell"))) paintCell(c);
    mark(c, p.gain.text.split(" ")[0], { x: 10, y: 12 }, { color: CELL_COLOR, size: 10, align: "right", styled: f.look.styledSprites });
    return;
  }
  if ("kit" in art) {
    // The amount, then its sprite, as Lore's tablet rises.
    drawKit(c, art.kit, 11, 3, 18);
    mark(c, p.gain.text.split(" ")[0], { x: 10, y: 12 }, { color: art.color, size: 10, align: "right", styled: f.look.styledSprites });
    return;
  }
  if ("ruby" in art) {
    // The amount, then the Ruby: "+2 ◆" in place of "+2 Rubies".
    if (!(f.look.styledSprites && drawKit(c, "ruby", 11, 3, 18))) paintRuby(c);
    mark(c, p.gain.text.split(" ")[0], { x: 10, y: 12 }, { color: RUBY_COLOR, size: 10, align: "right", styled: f.look.styledSprites });
    return;
  }
  if ("equipMaterial" in art || "equipBar" in art) {
    const sprite = "equipBar" in art ? `equip-bar-${art.equipBar}` : `equip-${art.equipMaterial}`;
    if (!(f.look.styledSprites && drawKit(c, sprite))) paintPixels(c, "equipBar" in art ? barPixels(art.equipBar) : materialPixels(art.equipMaterial));
    if (art.quantity > 1) mark(c, `×${art.quantity}`, { x: 18, y: 21 }, { color: REWARD_COLOR, size: 8, align: "left", styled: f.look.styledSprites });
    return;
  }
  if ("equipPiece" in art) {
    const tier = RARITY_TIERS[art.rarity];
    if (!(f.look.styledSprites && drawKit(c, pieceSpriteId(art.equipPiece)))) paintPixels(c, iconPixels(art.equipPiece));
    mark(c, tier.mark, { x: 19, y: 21 }, { color: tier.color, size: 8, align: "left", styled: f.look.styledSprites });
    return;
  }
  c.imageSmoothingEnabled = false;
  if ("coin" in art) {
    // The amount, then the coin: "+5 ●" in place of "+5 Gold".
    if (!(f.look.styledSprites && drawKit(c, art.coin, 11, 3, 18))) c.drawImage(image!, 11, 3, 18, 18);
    mark(c, p.gain.text.split(" ")[0], { x: 10, y: 12 }, { color: art.coin === "gold" ? REWARD_COLOR : SILVER_COLOR, size: 10, align: "right", styled: f.look.styledSprites });
  } else if ("heart" in art) {
    if (f.look.themed) f.look.themed.heart(c);
    else if (!(f.look.styledSprites && drawKit(c, "heart", 2, 2, 18))) c.drawImage(image!, 2, 2, 18, 18);
    if (art.raised) plus(c, 17, 17);
    else check(c, 13, 13);
  }
}

/** A Ruby's red, its amount's colour. */
const RUBY_COLOR = "#ff6f7d";
/** A Ruby: a cut red gem, its crown lighter, filling the same 18 px square as a coin. */
function paintRuby(c: CanvasRenderingContext2D) {
  const face = (points: [number, number][], fill: string) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  face([[11.5, 9], [15, 5], [25, 5], [28.5, 9], [20, 20]], "#a6544e");
  face([[11.5, 9], [15, 5], [25, 5], [28.5, 9]], "#d68a86");
  face([[20, 9], [28.5, 9], [20, 20]], "#693239");
  c.lineWidth = 1;
  c.strokeStyle = "#381f27";
  c.beginPath();
  c.moveTo(11.5, 9); c.lineTo(15, 5); c.lineTo(25, 5); c.lineTo(28.5, 9); c.lineTo(20, 20); c.closePath();
  c.stroke();
}

/** Lore's clay tablet, chipped at its top right and scored with wedges,
 * filling the same 18 px square as a coin. */
function paintCell(c: CanvasRenderingContext2D) {
  c.beginPath();
  c.moveTo(13, 4);
  c.lineTo(23, 4);
  c.lineTo(27, 8);
  c.lineTo(27, 20);
  c.lineTo(13, 20);
  c.closePath();
  c.fillStyle = "#b28a52";
  c.fill();
  c.lineWidth = 1.2;
  c.strokeStyle = "#29251f";
  c.stroke();
  c.fillStyle = "#493a2c";
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) c.fillRect(15 + col * 3.6, 7 + row * 3.4, 2.4, 1.4);
}

/** A 12×12 pixel icon (Equipment's) filling the same 18 px square as a
 * material's sprite. */
function paintPixels(c: CanvasRenderingContext2D, pixels: { x: number; y: number; size: number; color: string }[]) {
  for (const px of pixels) {
    c.fillStyle = px.color;
    c.fillRect(3 + px.x * 1.5, 3 + px.y * 1.5, 1.5 * px.size, 1.5 * px.size);
  }
}

/** A tile's contents rising, in the board's own art (its Game theme's on a
 * themed board);
 * a key a door took shifts right to make room for its minus sign, and a
 * counted item (`countedAmount`) rises small after its amount, as a coin does. */
function paintSpentTile(c: CanvasRenderingContext2D, f: PopupFrame, p: Popup & { gain: Gain }, art: Extract<GainArt, { tile: unknown }>) {
  const look = f.look, amount = countedAmount(p.gain);
  const paint = () => look.themed ? look.themed.contents(c, art.tile)
    : paintContents(c, art.tile, { x: p.x, y: p.y, time: f.now, reduceMotion: look.reduceMotion, lifted: true, legacyEnemies: look.legacyEnemies, styledSprites: look.styledSprites });
  if (amount) {
    // The item in the coin's 18 px square, its amount before it: "+3 ⚔".
    c.save();
    c.translate(11, 3);
    c.scale(0.75, 0.75);
    paint();
    c.restore();
    mark(c, amount, { x: 10, y: 12 }, { color: COUNTED_COLORS[art.tile.kind] ?? REWARD_COLOR, size: 10, align: "right", styled: look.styledSprites });
    return;
  }
  if (art.spent) c.translate(4, 0);
  paint();
  if (!art.spent) return;
  c.translate(-4, 0);
  mark(c, "−", { x: 3, y: 12 }, { color: SPENT_COLOR, size: 14, styled: look.styledSprites });
}

/** The colour of a counted item's amount: an ATK shard's, a DEF shard's, a key's. */
const COUNTED_COLORS: Partial<Record<Tile["kind"], string>> = { attack: "#ff9a7a", defense: "#9fc4ff", key: REWARD_COLOR };
/** The amount a picked-up item rises with beside its sprite ("+3"), or
 * null where the item rises alone: an ATK or DEF shard always shows what
 * it added, a key only when it gave more than one. */
export function countedAmount(gain: Gain): string | null {
  const art = gain.art;
  if (!art || !("tile" in art) || art.spent) return null;
  const kind = art.tile.kind, amount = gain.text.split(" ")[0];
  if (!/^\+\d/.test(amount)) return null;
  if (kind === "attack" || kind === "defense") return amount;
  return kind === "key" && amount !== "+1" ? amount : null;
}

/** Whether the fight ends with the enemy felled, by a strike or its thorns. */
const defeated = (fight: ShownFight) => fight.bout.strikes.some((s) => (s.by === "hero" && !s.hp) || s.thornHp === 0);

/** The enemy's HP the bar shows at `now` and how visible it is: hidden
 * until the hero's first strike lands, draining steadily to each strike's
 * HP (or its thorns') as it lands, then, once the enemy has fallen, fading
 * away. A fight the hero lost leaves it standing, showing what HP the enemy
 * has left. */
export function enemyBar(fight: ShownFight, now: number): { hp: number; alpha: number } | null {
  const t = now - fight.start, hits = enemyHits(fight);
  const i = landedBy(hits, t) - 1;
  if (i < 0) return null;
  const s = hits[i], from = i ? hits[i - 1].hp : fight.hp, drain = drainMs(hits, i),
    k = drain > 0 ? Math.min(1, (t - s.at) / drain) : 1;
  const hp = from + (s.hp - from) * k;
  if (s.hp || k < 1) return { hp, alpha: 1 };
  const fade = 1 - (t - s.at - drain) / BAR_FADE_MS;
  return fade > 0 ? { hp, alpha: fade } : null;
}
/** How long the bar drains after hit `i`: no longer than until the next. */
function drainMs(hits: Hit[], i: number) {
  const next = hits[i + 1];
  return next ? Math.min(BAR_DRAIN_MS, next.at - hits[i].at) : BAR_DRAIN_MS;
}
/** The bar is draining or fading, or waits for the hero's first strike. */
function barMoving(fight: ShownFight, now: number) {
  const last = enemyHits(fight).at(-1);
  return !!last && now - fight.start < last.at + BAR_DRAIN_MS + (last.hp ? 0 : BAR_FADE_MS);
}
function drawEnemyBar(f: PopupFrame, fight: ShownFight) {
  const bar = enemyBar(fight, f.now);
  if (!bar || !fight.hp) return;
  paintBar(f, fight.to, bar.hp / fight.hp, bar.alpha);
}
/** How long an arrow's bar shows: drained, held, then faded (a felled
 * enemy's at once). */
const arrowBarMs = (b: { hp: number }) => BAR_DRAIN_MS + (b.hp ? ARROW_BAR_HOLD_MS : 0) + BAR_FADE_MS;
/** An arrow's HP bar over the enemy it struck: hidden until it lands, then
 * draining from what the enemy had to what it has left of its full HP. */
function drawArrowBar(f: PopupFrame, b: { x: number; y: number; from: number; hp: number; full: number; start: number }) {
  const t = f.now - b.start;
  if (t < 0) return;
  const k = Math.min(1, t / BAR_DRAIN_MS), hp = b.from + (b.hp - b.from) * k;
  const fading = t - BAR_DRAIN_MS - (b.hp ? ARROW_BAR_HOLD_MS : 0);
  paintBar(f, b, hp / b.full, fading > 0 ? Math.max(0, 1 - fading / BAR_FADE_MS) : 1);
}
/** An HP bar over the tile at `on`, filled to `share`. */
function paintBar(f: PopupFrame, on: { x: number; y: number }, share: number, alpha: number) {
  paintHpBar(f.c, tileCenter(f, on.x, on.y + BAR_RISE), f.s, share, alpha);
}

/** How far the hero and the enemy lean into their strikes at `now`: whoever
 * is striking reaches toward the other, furthest as the strike lands, and
 * the hero gives way a little from a strike it parries. */
export function lunges(fight: Encounter | null, now: number, reduceMotion: boolean): { hero: Offset; enemy: Offset } {
  const t = fight ? now - fight.start : 0;
  const s = fight && !reduceMotion ? fight.bout.strikes.find((s) => s.start <= t && t < s.end) : undefined;
  if (!fight || !s) return { hero: STILL, enemy: STILL };
  const reach = LUNGE * Math.sin((Math.PI * (t - s.start)) / (s.end - s.start));
  const { dx, dy } = facing(fight);
  return s.by === "hero"
    ? { hero: { dx: dx * reach, dy: dy * reach }, enemy: STILL }
    : { hero: s.parried ? { dx: -dx * reach * PARRY_GIVE, dy: -dy * reach * PARRY_GIVE } : STILL, enemy: { dx: -dx * reach, dy: -dy * reach } };
}

/** The step from the hero to the enemy: one tile apart, though the
 * Delve's wrap can put them a board apart. */
function facing(fight: Encounter) {
  const across = fight.to.x - fight.from.x;
  return { dx: Math.sign(across) * (Math.abs(across) > 1 ? -1 : 1), dy: Math.sign(fight.to.y - fight.from.y) };
}

/** Outlined text in tile space: a count, or the minus on a spent key. */
function mark(c: CanvasRenderingContext2D, text: string, { x, y }: { x: number; y: number }, { color, size, align = "center", styled }: MarkStyle) {
  c.font = boardFont(styled, size);
  c.textAlign = align;
  c.textBaseline = "middle";
  c.lineWidth = 2;
  c.strokeStyle = "#000";
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}

/** A green plus centred on (x, y), in tile space. */
function plus(c: CanvasRenderingContext2D, x: number, y: number) {
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x - 4, y);
  c.lineTo(x + 4, y);
  c.moveTo(x, y - 4);
  c.lineTo(x, y + 4);
  c.strokeStyle = "#000";
  c.lineWidth = 4;
  c.stroke();
  c.strokeStyle = CHECK_COLOR;
  c.lineWidth = 2;
  c.stroke();
}

/** A green checkmark with its lower-left corner near (x, y), in tile space. */
function check(c: CanvasRenderingContext2D, x: number, y: number) {
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(x, y + 4);
  c.lineTo(x + 3, y + 7);
  c.lineTo(x + 9, y);
  c.strokeStyle = "#000";
  c.lineWidth = 4;
  c.stroke();
  c.strokeStyle = CHECK_COLOR;
  c.lineWidth = 2;
  c.stroke();
}
