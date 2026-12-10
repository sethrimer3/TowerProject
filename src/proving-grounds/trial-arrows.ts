/** The Archer's arrows in a Proving Grounds trial, as in a run
 * (docs/agents/proving-grounds.md): once a turn is taken, the run's volley
 * (`volleyTurn`) plays its arrows on the arena's foes, with the hero's real
 * arrow rules (`Game.archerTurn`: Attack Speed, Attack Range, ATK / m,
 * Charged Shot, Multishot, Rapid Fire, crits, the cards' Shot ATK and
 * Charged Quiver). Each arrow that lands is the hero's strike on its foe, so
 * the encounter answers it as it answers a strike (the Light Elemental and
 * the Keymaster teleport, the Keymaster's keys scatter, the Magic Tower pops
 * coins, the Monolith counts its damage, the Warden spends the Ember), but
 * nothing strikes back at an arrow. Ricochet Shot springs off each arrow
 * (`arrowRicochets`, which only wounds, as every arcanum's strike in a trial),
 * a shocked foe takes Shock Multiplier, and the worn Uniques' arrow powers
 * work on the arena's foes (`TrialUniques`). The Archer's clock
 * (`TrialState.volleys`), Charged Quiver (`quiver`), Amber Prison's cuts
 * (`amber`) and Mirror Vault's Retribution (`retribution`) are the attempt's;
 * the turn's arrows (`arrows`) are what the board draws and raises. */
import type { Enemy, Tile } from "../entities.ts";
import { volleyTurn, type Shot, type VolleyTurn } from "../volley.ts";
import type { Volleys } from "../enemies/ranged.ts";
import { snap } from "../exact.ts";
import { finite, isRecord, wholeIn } from "../save/decode.ts";
import { AMBER_MOST } from "../equipment/powers.ts";
import { addAmber, reaperMarked, uniqueAttack } from "./trial-spells.ts";
import { same, type Spot } from "./arena.ts";
import { TRIALS } from "./catalog.ts";
import { teleportBoss } from "./boss-movement.ts";
import { arrowOnKeymaster, mimicDamage } from "./keymaster.ts";
import { arrowOnVariant, bossMinionAt, bossPartAt, effectiveBossDef } from "./boss-variants.ts";
import { arrowOnWarden, emberFactor, umbralCounter } from "./umbral.ts";
import type { TrialState } from "./trial.ts";
import { arrowRicochets, foeAt } from "./trial-arcana.ts";

/** The hero's side of a turn's volley that a trial reads from its session's
 * Game (`Game.archerTurn`), with Overseer's beams. */
export type ArcherRules = Pick<VolleyTurn, "hero" | "archer" | "ranks" | "cardCrit" | "handShot" | "quiver" | "ward" | "quicksilver" | "holyPierce" | "beams">;
export { reaperMarked, type TrialUniques } from "./trial-spells.ts";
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
  const foe = plainFoeAt(s, x, y), key = foe && foeAt(s, x, y)?.key;
  if (!foe || !key) return foe;
  // Ricochet Shock's mark: Shock Multiplier raises the hero's ATK on it; and what Armor Break has taken off its DEF.
  const shocked = !!s.arcana?.shocked?.includes(key), broken = s.broken?.[key] ?? 0;
  return shocked || broken ? { ...foe, enemy: { ...foe.enemy, ...(shocked ? { shocked: true } : {}), ...(broken ? { broken } : {}) } } : foe;
}
function plainFoeAt(s: TrialState, x: number, y: number): { enemy: Enemy; full: number } | undefined {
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

/** An arrow (or a Bomb, trial-blow.ts) landing `damage` (whole, at least 1) on the foe at `at`, as the
 * encounter answers the hero's strike there. Returns the status's line. */
export function arrowHit(s: TrialState, at: Spot, damage: number) {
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
function arrowBoard(s: TrialState, lines: string[], hits: (Spot & { foe: object })[]): VolleyTurn["board"] {
  const hit = (x: number, y: number, damage: number, amber = 0) => {
    if (damage <= 0) return;
    const struck = foeAt(s, x, y);
    if (struck) hits.push({ x, y, foe: struck.foe });
    lines.push(arrowHit(s, { x, y }, damage));
    // Amber Prison: an arrow that leaves its foe standing cuts its damage and speed.
    if (!amber || !struck || s.status !== "active") return;
    // The boss teleports from a hit, so it stands while it has HP; any other foe while it holds its tile.
    const stands = struck.key === "boss" ? s.bossHp > 0 : foeAt(s, x, y)?.foe === struck.foe;
    if (stands) addAmber(s, struck.key, amber);
  };
  return {
    tile(x, y): Tile {
      const foe = arrowFoeAt(s, x, y);
      return foe ? { kind: "enemy", enemy: foe.enemy, ...(foe.full > foe.enemy.hp ? { wound: snap(foe.full - foe.enemy.hp) } : {}) } : { kind: "floor" };
    },
    wound: (x, y, damage, _broke, amber) => hit(x, y, damage, amber),
    clear(x, y) {
      const foe = arrowFoeAt(s, x, y);
      if (foe) hit(x, y, foe.enemy.hp);
    },
  };
}

/** Plays the Archer's arrows for the turn `s` just took, the hero having
 * begun it on `from` (none: it stood still, or came up from staging), under
 * `rules` and the worn Uniques (`TrialState.uniques`): none unless the hero is
 * an Archer in an active arena. The Warden's Ember and Battle Trance raise the arrows' ATK
 * as they raise a blow's. Lifesteal's heal stays within max HP. Keeps the
 * clock, Charged Quiver, Amber Prison and Retribution on `s` and the turn's
 * arrows in `s.arrows`; returns the status's line ("" for none). */
export function trialVolley(s: TrialState, rules: ArcherRules, from?: Spot) {
  delete s.arrows;
  if (!rules.archer || s.room !== "arena" || s.status !== "active") return "";
  const archer = rules, uniques = s.uniques ?? {}, shock = s.arcana?.spells?.shock;
  const lines: string[] = [], hits: (Spot & { foe: object })[] = [], v = s.volleys ?? { turn: 0 };
  const factor = (s.umbral ? emberFactor(s.umbral) : 1) * (s.trance ? s.trance.factor : 1);
  const { shock: _shock, ...own } = rules.hero;
  const hero = { ...own, x: s.player.x, y: s.player.y, hp: s.player.hp, maxHp: s.player.maxHp, attack: snap(s.player.attack * factor), defense: s.player.defense, ...(shock && shock !== 1 ? { shock } : {}) };
  const keyAt = (x: number, y: number) => foeAt(s, x, y)?.key;
  const retribution = uniques.mirror && s.retribution ? { pool: s.retribution } : undefined;
  const out = volleyTurn({ ...archer, board: arrowBoard(s, lines, hits), wrap: 0, floorOf: () => 1, hero, ...(from ? { from } : {}), seed: s.seed, volleys: { ...v, turn: v.turn + 1 }, archer: true,
    ...(uniques.reaper ? { doomed: (x: number, y: number) => { const key = keyAt(x, y); return !!key && reaperMarked(s, key, uniques.reaper!); } } : {}),
    // Hoarder Greaves by the Gold Keys held; Challenger's Defiance on all but the boss while it stands.
    ...(uniques.hoard || uniques.defiance ? { attackAt: (x: number, y: number) => uniqueAttack(s, keyAt(x, y)) } : {}),
    ...(uniques.amber ? { amber: uniques.amber } : {}), ...(retribution ? { retribution } : {}) });
  const { foes: _, ...clock } = out.volleys;
  s.volleys = clock;
  if (out.quivered) delete s.quiver;
  if (retribution) {
    if (retribution.pool > 0) s.retribution = retribution.pool;
    else delete s.retribution;
  }
  s.player.hp = Math.min(s.player.maxHp, Math.max(s.player.hp, out.hp));
  const arrows = out.shots.filter((shot) => shot.by === "hero").map(({ from, to, damage, tick, crit, superCrit, charge, fell }): TrialArrow =>
    ({ from, to, damage, tick, ...(crit ? { crit } : {}), ...(superCrit ? { superCrit } : {}), ...(charge ? { charge } : {}), ...(fell ? { fell: true as const } : {}) }));
  if (arrows.length) s.arrows = arrows;
  // Ricochet Shot off each arrow, as it lands.
  arrowRicochets(s, hits.map((hit, i) => ({ ...hit, tick: arrows[i]?.tick ?? 0 })));
  if (s.status !== "active" && !lines.some((l) => l.startsWith("Trial complete"))) lines.push(`Trial complete. ${TRIALS[s.trialId].name} falls to your Arcana.`);
  return lines.filter(Boolean).at(-1) ?? "";
}

/** Whether `raw` is a saved record of each foe's percent, by key, up to `most`. */
const byFoe = (raw: unknown, most: number) => isRecord(raw) && Object.keys(raw).length <= 1000
  && Object.entries(raw).every(([k, v]) => k.length <= 64 && finite(v, most) && (v as number) > 0);
/** The saved marks the hero's hits leave on an attempt, as kept: Amber
 * Prison's cuts, Retribution, Raptor Blade's chain, Armor Break's share of each
 * foe's DEF and Lich King's Crown's rush; none for a bad value (the attempt is refused). */
export function decodeArrowMarks(raw: Record<string, unknown>): Pick<TrialState, "amber" | "retribution" | "chain" | "broken" | "crowned"> | undefined {
  const { amber, retribution, chain, broken, crowned } = raw;
  if (amber !== undefined && !byFoe(amber, AMBER_MOST)) return undefined;
  if (broken !== undefined && !byFoe(broken, 1e9)) return undefined;
  if (retribution !== undefined && (!finite(retribution, 1e300) || (retribution as number) <= 0)) return undefined;
  if ((chain !== undefined && !wholeIn(chain, 1, 1000)) || (crowned !== undefined && crowned !== true)) return undefined;
  return { ...(amber && Object.keys(amber).length ? { amber: { ...amber } as Record<string, number> } : {}), ...(retribution ? { retribution: retribution as number } : {}),
    ...(chain ? { chain: chain as number } : {}), ...(broken && Object.keys(broken).length ? { broken: { ...broken } as Record<string, number> } : {}), ...(crowned ? { crowned: true as const } : {}) };
}

/** A saved Archer's clock (`TrialState.volleys`), as a run's is checked
 * (save.ts), with no Ranged enemy's cooldowns: a trial has none. */
export function decodeArcherClock(raw: unknown): Volleys | undefined | null {
  if (raw === undefined) return undefined;
  if (!isRecord(raw) || !wholeIn(raw.turn, 0, 1e12) || (raw.hero !== undefined && !wholeIn(raw.hero, 0, 1e6))
    || (raw.waited !== undefined && !wholeIn(raw.waited, 1, 1e12)) || (raw.rapid !== undefined && !wholeIn(raw.rapid, 1, 1e4)) || raw.foes !== undefined) return null;
  return { turn: raw.turn, ...(raw.hero === undefined ? {} : { hero: raw.hero }), ...(raw.waited === undefined ? {} : { waited: raw.waited }), ...(raw.rapid === undefined ? {} : { rapid: raw.rapid }) };
}
