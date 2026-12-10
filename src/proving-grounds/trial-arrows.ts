/** The Archer's arrows in a Proving Grounds trial, as in a run
 * (docs/agents/proving-grounds.md): once a turn is taken, the run's volley
 * (`volleyTurn`) plays its arrows on the arena's foes, with the hero's real
 * arrow rules (`Game.archerTurn`: Attack Speed, Attack Range, ATK / m,
 * Charged Shot, Multishot, Rapid Fire, crits, the cards' Shot ATK and
 * Charged Quiver). Each arrow that lands is the hero's strike on its foe, so
 * the encounter answers it as it answers a strike (the Light Elemental and
 * the Keymaster teleport, the Keymaster's keys scatter, the Magic Tower pops
 * coins, the Monolith counts its damage, the Warden spends the Ember), but
 * nothing strikes back at an arrow. The Archer's clock (`TrialState.volleys`)
 * and Charged Quiver (`quiver`) are the attempt's; the turn's arrows
 * (`arrows`) are what the board draws and raises. */
import type { Enemy, Tile } from "../entities.ts";
import { volleyTurn, type Shot, type VolleyTurn } from "../volley.ts";
import type { Volleys } from "../enemies/ranged.ts";
import { snap } from "../exact.ts";
import { isRecord, wholeIn } from "../save/decode.ts";
import { same, type Spot } from "./arena.ts";
import { TRIALS } from "./catalog.ts";
import { teleportBoss } from "./boss-movement.ts";
import { arrowOnKeymaster, mimicDamage } from "./keymaster.ts";
import { arrowOnVariant, bossMinionAt, bossPartAt, effectiveBossDef } from "./boss-variants.ts";
import { arrowOnWarden, emberFactor, umbralCounter } from "./umbral.ts";
import type { TrialState } from "./trial.ts";

/** The hero's side of a turn's volley that a trial reads from its session's
 * Game (`Game.archerTurn`), with Overseer's beams. */
export type ArcherRules = Pick<VolleyTurn, "hero" | "archer" | "ranks" | "cardCrit" | "handShot" | "quiver" | "ward" | "quicksilver" | "holyPierce" | "beams">;
/** An arrow of the turn, as the board draws it and raises its number: from
 * where the hero stood as it fired to its foe, at `tick` of the turn, what
 * it took off, its crits and Charged Shot, and whether it felled the foe. */
export type TrialArrow = Pick<Shot, "from" | "to" | "damage" | "tick" | "crit" | "superCrit" | "charge"> & { fell?: true };

/** Each arrow leaves this far into the turn per tick of it, and flies this long (ms). */
export const ARROW_TURN_MS = 160;
export const ARROW_FLIGHT_MS = 200;
/** When `arrow` leaves and lands, in ms after its turn is drawn. */
export const arrowLeaves = (arrow: TrialArrow) => (arrow.tick / 100) * ARROW_TURN_MS;
export const arrowLands = (arrow: TrialArrow) => arrowLeaves(arrow) + ARROW_FLIGHT_MS;

/** The foe an arrow may strike at (x, y), as a run's enemy with its real HP,
 * ATK and DEF (`trialBoard` keeps the planner's DEF low; arrows meet the
 * real one), and its full HP for the bar: the boss while corporeal, the
 * Keymaster's mimics, the Magic Tower's and Monolith's parts and minions,
 * and the Light Elemental's slimes. None outside an active arena. */
export function arrowFoeAt(s: TrialState, x: number, y: number): { enemy: Enemy; full: number } | undefined {
  if (s.room !== "arena" || s.status !== "active") return undefined;
  const at = { x, y }, v = s.bossVariant;
  if (!s.elemental.incorporeal && s.bossHp > 0 && same(at, s.elemental)) {
    const defense = v ? effectiveBossDef(s) : s.umbral ? s.umbral.def : 0;
    const attack = v ? v.bossAtk : s.umbral ? umbralCounter(s) : Math.max(1, Math.ceil(s.player.maxHp * 0.04));
    return { enemy: { name: TRIALS[s.trialId].name, hp: s.bossHp, attack, defense, tier: 1, strength: "boss" }, full: s.bossMaxHp };
  }
  if (v) {
    const part = bossPartAt(v, x, y);
    if (part) return { enemy: { name: part.name, hp: part.hp, attack: part.attack, defense: part.defense, tier: 1, strength: "elite" }, full: part.maxHp };
    const minion = bossMinionAt(v, x, y);
    if (minion) return { enemy: { name: minion.name, hp: minion.hp, attack: minion.attack, defense: minion.defense, tier: 1, strength: "weak" }, full: minion.maxHp };
  }
  const mimic = s.keymaster?.mimics.find((m) => same(m, at));
  if (mimic) return { enemy: { name: "Mimic", hp: mimic.hp, attack: mimicDamage(s), defense: 0, tier: 1, strength: "strong" }, full: mimic.maxHp };
  if (s.slimes.some((p) => same(p, at))) return { enemy: { name: "Light Slime", hp: 1, attack: 0, defense: 0, tier: 1, strength: "weak" }, full: 1 };
  return undefined;
}

/** An arrow landing `damage` (whole, at least 1) on the foe at `at`, as the
 * encounter answers the hero's strike there. Returns the status's line. */
function arrowHit(s: TrialState, at: Spot, damage: number) {
  const dealt = Math.max(1, Math.round(damage));
  if (s.keymaster) return arrowOnKeymaster(s, at, dealt);
  if (s.bossVariant) return arrowOnVariant(s, at, dealt);
  if (s.umbral) return same(at, s.elemental) ? arrowOnWarden(s, dealt) : "";
  // The Light Elemental scatters into light, as from a strike; a slime disperses.
  if (same(at, s.elemental)) {
    s.bossHp = Math.max(0, s.bossHp - dealt);
    if (s.bossHp > 0) {
      teleportBoss(s, s.steps);
      return "An arrow strikes the elemental. It scatters into light, invincible until its next lasers.";
    }
    s.status = "won";
    s.playing = false;
    s.slimes = [];
    return "Trial complete. The Light Elemental is defeated.";
  }
  s.slimes = s.slimes.filter((p) => !same(p, at));
  return "An arrow disperses a light slime.";
}

/** The arena as the volley sees it: each foe an enemy tile (`arrowFoeAt`),
 * an arrow's wound or kill landing as the encounter's hit (`arrowHit`),
 * whose lines gather in `lines`. */
function arrowBoard(s: TrialState, lines: string[]): VolleyTurn["board"] {
  const hit = (x: number, y: number, damage: number) => {
    if (damage > 0) lines.push(arrowHit(s, { x, y }, damage));
  };
  return {
    tile(x, y): Tile {
      const foe = arrowFoeAt(s, x, y);
      return foe ? { kind: "enemy", enemy: foe.enemy, ...(foe.full > foe.enemy.hp ? { wound: snap(foe.full - foe.enemy.hp) } : {}) } : { kind: "floor" };
    },
    wound: (x, y, damage) => hit(x, y, damage),
    clear(x, y) {
      const foe = arrowFoeAt(s, x, y);
      if (foe) hit(x, y, foe.enemy.hp);
    },
  };
}

/** Plays the Archer's arrows for the turn `s` just took, the hero having
 * begun it on `from` (none: it stood still, or came up from staging),
 * under `rules`: none unless the hero is an Archer in an active arena. The
 * Warden's Ember raises the arrows' ATK as it raises a blow's. Lifesteal's
 * heal stays within max HP. Keeps the clock and Charged Quiver on `s` and the
 * turn's arrows in `s.arrows`; returns the status's line ("" for none). */
export function trialVolley(s: TrialState, rules: ArcherRules, from?: Spot) {
  delete s.arrows;
  if (!rules.archer || s.room !== "arena" || s.status !== "active") return "";
  const lines: string[] = [], v = s.volleys ?? { turn: 0 }, ember = s.umbral ? emberFactor(s.umbral) : 1;
  const hero = { ...rules.hero, x: s.player.x, y: s.player.y, hp: s.player.hp, maxHp: s.player.maxHp, attack: snap(s.player.attack * ember), defense: s.player.defense };
  const out = volleyTurn({ ...rules, board: arrowBoard(s, lines), wrap: 0, floorOf: () => 1, hero, ...(from ? { from } : {}), seed: s.seed, volleys: { ...v, turn: v.turn + 1 }, archer: true });
  const { foes: _, ...clock } = out.volleys;
  s.volleys = clock;
  if (out.quivered) delete s.quiver;
  s.player.hp = Math.min(s.player.maxHp, Math.max(s.player.hp, out.hp));
  const arrows = out.shots.filter((shot) => shot.by === "hero").map(({ from, to, damage, tick, crit, superCrit, charge, fell }): TrialArrow =>
    ({ from, to, damage, tick, ...(crit ? { crit } : {}), ...(superCrit ? { superCrit } : {}), ...(charge ? { charge } : {}), ...(fell ? { fell: true as const } : {}) }));
  if (arrows.length) s.arrows = arrows;
  return lines.filter(Boolean).at(-1) ?? "";
}

/** A saved Archer's clock (`TrialState.volleys`), as a run's is checked
 * (save.ts), with no Ranged enemy's cooldowns: a trial has none. */
export function decodeArcherClock(raw: unknown): Volleys | undefined | null {
  if (raw === undefined) return undefined;
  if (!isRecord(raw) || !wholeIn(raw.turn, 0, 1e12) || (raw.hero !== undefined && !wholeIn(raw.hero, 0, 1e6))
    || (raw.waited !== undefined && !wholeIn(raw.waited, 1, 1e12)) || (raw.rapid !== undefined && !wholeIn(raw.rapid, 1, 1e4)) || raw.foes !== undefined) return null;
  return { turn: raw.turn, ...(raw.hero === undefined ? {} : { hero: raw.hero }), ...(raw.waited === undefined ? {} : { waited: raw.waited }), ...(raw.rapid === undefined ? {} : { rapid: raw.rapid }) };
}
