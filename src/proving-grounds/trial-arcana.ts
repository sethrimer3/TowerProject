import { boltTargets, chargeBolts, defaultArcanaRun, chargeZap, decodeArcanaRun, settleBolts, settleZap, tickCooldowns, ZAP_SALT } from "../arcana/arcana.ts";
import { inBeams } from "../arcana/overseer.ts";
import { fieldHit, springAmplify, stepLifespring, validLifespring } from "../arcana/lifespring.ts";
import { decayed, fieldsOn, freezes, frostArea, stepFrost, validFrost, validFrosted, validNecro, type Necro } from "../arcana/necrotic-frost.ts";
import { ghostDirection, ghostOffset, inBlast, loseGhost, stepPhantasm, stunFor, touchesTile, validPhantasm } from "../arcana/phantasm.ts";
import { stepDilation, validDilation } from "../arcana/time-dilation.ts";
import { inVortex, placeVortices, stepVoidwell, validVoidwell, voidwellRoll } from "../arcana/voidwell.ts";
import { TURN_TICKS, within } from "../enemies/ranged.ts";
import { thornsOn } from "./trial-blow.ts";
import { boltAmplified, inBoltSplash } from "../volley.ts";
import { tileRandom } from "../random.ts";
import { finite, isRecord, wholeIn } from "../save/decode.ts";
import { activeBossParts, effectiveBossDef } from "./boss-variants.ts";
import { difficultyMultiplier, TRIALS } from "./catalog.ts";
import { ELEMENTAL, same, type Spot } from "./arena.ts";
import type { TrialState } from "./trial.ts";
import { heroAttackOn, trialVortex, type TrialArcana, type TrialSpells, type TrialStrike } from "./trial-spells.ts";

// The arcana's turn in a trial (docs/agents/arcana.md). A hit from an arcanum
// only wounds: it never makes a boss teleport, drop keys or pop coins, and draws
// no counter. A boss gone incorporeal can't be struck.

const TRIAL_RICOCHET_SALT = 0x71c0d;
/** Salts the seed for Necrotic Freeze's rolls. */
const FREEZE_SALT = 0xf7e2e;
/** Ricochet Shock's roll for a ricochet's strike to shock its foe. */
const TRIAL_SHOCK_SALT = 0x5ac0d;
/** Psionic Tempest's roll for a ricochet to strike the foe hit too. */
const TRIAL_TEMPEST_SALT = 0x7e3b5;

/** What an arcanum can strike: its tile, its HP, total HP (`full`) and DEF, what a hit
 * does to it, the saved thing it is (`foe`), which may move off the tile as a turn goes
 * on, and its name among the attempt's foes (`key`). */
type Target = Spot & { foe: object; key: string; hp: number; full: number; defense: number; take: (damage: number) => void };

/** The boss fell to an arcanum: the same ending each encounter gives its last hit. */
function win(s: TrialState) {
  s.status = "won";
  s.playing = false;
  s.slimes = [];
  s.elemental.incorporeal = false;
  if (s.keymaster) s.keymaster.mimics = [];
  if (s.bossVariant) s.bossVariant.minions = [];
  if (s.umbral) { s.umbral.aim = null; s.umbral.glimmers = []; }
}

/** Everything standing in the arena an arcanum can strike. */
function targets(s: TrialState): Target[] {
  if (s.room !== "arena" || s.status !== "active") return [];
  const out: Target[] = [], v = s.bossVariant, k = s.keymaster;
  if (!s.elemental.incorporeal && s.bossHp > 0) out.push({ x: s.elemental.x, y: s.elemental.y, foe: s.elemental, key: "boss", hp: s.bossHp, full: s.bossMaxHp, defense: effectiveBossDef(s), take(damage) {
    if (v) v.damageThisRun += Math.min(s.bossHp, damage);
    s.bossHp = Math.max(0, s.bossHp - damage);
    if (!s.bossHp) win(s);
  } });
  for (const slime of s.slimes) out.push({ x: slime.x, y: slime.y, foe: slime, key: `slime:${slime.id}`, hp: 1, full: 1, defense: 0, take() { s.slimes = s.slimes.filter((o) => o !== slime); } });
  for (const mimic of k?.mimics ?? []) out.push({ x: mimic.x, y: mimic.y, foe: mimic, key: `mimic:${mimic.id}`, hp: mimic.hp, full: mimic.maxHp, defense: 0, take(damage) {
    mimic.hp = Math.max(0, mimic.hp - damage);
    if (!mimic.hp) k!.mimics = k!.mimics.filter((o) => o !== mimic);
  } });
  if (!v) return out;
  for (const part of activeBossParts(v)) out.push({ x: part.x, y: part.y, foe: part, key: `part:${part.id}`, hp: part.hp, full: part.maxHp, defense: part.defense, take(damage) {
    v.damageThisRun += Math.min(part.hp, damage);
    part.hp = Math.max(0, part.hp - damage);
  } });
  for (const minion of v.minions) out.push({ x: minion.x, y: minion.y, foe: minion, key: `minion:${minion.id}`, hp: minion.hp, full: minion.maxHp, defense: minion.defense, take(damage) {
    minion.hp = Math.max(0, minion.hp - damage);
    if (minion.hp) return;
    v.minions = v.minions.filter((o) => o !== minion);
    // A minion's kill pays its Silver, as the hero's does (`roundFightMinion`).
    s.purchases ??= { silver: 0, training: {} };
    s.purchases.silver += Math.max(10, Math.round(15 * difficultyMultiplier(s.level)));
  } });
  return out;
}

/** Where the foe `key` stands, if it does. */
export function foeSpot(s: TrialState, key: string): Spot | undefined {
  const t = targets(s).find((o) => o.key === key);
  return t && { x: t.x, y: t.y };
}
/** Every foe standing in the arena, by key. */
export const allFoeKeys = (s: TrialState) => targets(s).map((t) => t.key);

/** The foe an arcanum can strike at (x, y), as the attempt names it (`Target.key`), if any. */
export function foeAt(s: TrialState, x: number, y: number): { foe: object; key: string } | undefined {
  const t = targets(s).find((o) => same(o, { x, y }));
  return t && { foe: t.foe, key: t.key };
}

/** A Ricochet Shot off the hit on `struck` (its tile as hit, and the foe), if
 * its roll by `salt` comes up: with Psionic Tempest's own roll the foe hit
 * takes a strike too, if it stands, then the `rebounds` closest others; each
 * strike may shock its foe (Ricochet Shock). Its strikes leave at `tick`, an
 * arrow's (`arrow`) as it lands. */
function ricochetOff(s: TrialState, a: NonNullable<TrialState["arcana"]>, rule: NonNullable<TrialSpells["ricochet"]>, struck: Spot & { foe: object }, salt: number, tick: number, strikes: TrialStrike[], arrow = false) {
  if (tileRandom(struck.x, struck.y, (salt ^ TRIAL_RICOCHET_SALT) | 0) * 100 >= rule.chance) return;
  const from = { x: struck.x, y: struck.y };
  const shock = (t: Target) => {
    // Ricochet Shock: by its own roll, a foe still standing is shocked from its next hit on.
    const shocked = (a.shocked ??= []);
    if (rule.shock && !shocked.includes(t.key) && targets(s).some((o) => o.foe === t.foe)
      && tileRandom(t.x, t.y, (salt ^ TRIAL_SHOCK_SALT) | 0) * 10_000 < rule.shock) shocked.push(t.key);
    if (!shocked.length) delete a.shocked;
  };
  const hit = (t: Target) => {
    strike(s, t, rule.boost, "ricochet", from, tick, strikes);
    if (arrow) strikes[strikes.length - 1]!.arrow = true;
    shock(t);
  };
  const self = rule.self && tileRandom(struck.x, struck.y, (salt ^ TRIAL_TEMPEST_SALT) | 0) * 100 < rule.self ? targets(s).find((t) => t.foe === struck.foe) : undefined;
  if (self) hit(self);
  const d2 = (t: Spot) => (t.x - struck.x) * (t.x - struck.x) + (t.y - struck.y) * (t.y - struck.y);
  const near = targets(s).filter((t) => t.foe !== struck.foe).sort((p, q) => d2(p) - d2(q) || p.y - q.y || p.x - q.x).slice(0, rule.rebounds);
  for (const t of near) {
    if (s.status !== "active") break;
    hit(t);
  }
}

/** Ricochet Shot off each of the turn's arrows (trial-arrows.ts), in the order
 * they flew: `hits` holds the tile and foe each struck, and the tick it fired.
 * Rolled per turn, arrow and tile, apart from the step's own; its strikes
 * join the turn's (`TrialArcana.strikes`), landing as their arrows do. */
export function arrowRicochets(s: TrialState, hits: readonly (Spot & { foe: object; tick: number })[]) {
  const a = s.arcana, rule = a?.spells?.ricochet;
  if (!a || !rule || !hits.length) return;
  const strikes: TrialStrike[] = [];
  hits.forEach((hit, shot) => {
    if (s.status !== "active") return;
    const salt = (s.seed ^ Math.imul(s.steps, 0x85ebca6b) ^ Math.imul(shot + 1, 0xc2b2ae35)) | 0;
    ricochetOff(s, a, rule, hit, salt, hit.tick, strikes, true);
  });
  if (strikes.length) a.strikes = [...(a.strikes ?? []), ...strikes];
}

/** The hero's step at (x, y): whether it strikes something, for Ricochet Shot. */
export function noteStrike(s: TrialState, x: number, y: number) {
  const a = s.arcana;
  if (!a?.spells?.ricochet) return;
  delete a.struck;
  const hit = targets(s).find((t) => same(t, { x, y }));
  if (hit) a.struck = { x, y, foe: hit.foe };
}

/** An arcanum's hit on `t`: its share of ATK, Overseer's beams and all, less its DEF, then
 * multiplied by the crits' average. At least 1, as the hero's own hits. */
function strike(s: TrialState, t: Target, boost: number, kind: TrialStrike["kind"], from: Spot, tick: number, strikes: TrialStrike[], splash = false, crit = s.arcana?.spells?.crit ?? 1) {
  const past = heroAttackOn(s, t, t.key) * boost - t.defense, damage = Math.max(1, Math.round(past > 0 ? past * crit : past));
  t.take(damage);
  strikes.push({ kind, from, to: { x: t.x, y: t.y }, damage, tick, ...(splash ? { splash: true as const } : {}) });
}

/** A Thunderbolt bolt on `t`, as in the Tower (`thunderbolts` in volley.ts):
 * raised by Thunderbolt Amplifier for each bolt that has hit it before (counted
 * in `bolted` by its key), and with Thunderbolt Expansion on every other foe
 * within its radius at the same boost. */
function boltStrike(s: TrialState, a: NonNullable<TrialState["arcana"]>, t: Target, rule: NonNullable<TrialSpells["thunderbolt"]>, tick: number, strikes: TrialStrike[]) {
  const radius = rule.radius ?? 0, amplify = rule.amplify ?? 0;
  const splashed = radius ? targets(s).filter((o) => o.foe !== t.foe && inBoltSplash(o.x - t.x, o.y - t.y, radius)) : [];
  const boost = rule.boost * boltAmplified(amplify, a.bolted?.[t.key] ?? 0);
  strike(s, t, boost, "thunderbolt", t, tick, strikes);
  if (amplify) {
    a.bolted ??= {};
    a.bolted[t.key] = (a.bolted[t.key] ?? 0) + 1;
  }
  for (const o of splashed) if (s.status === "active") strike(s, o, boost, "thunderbolt", { x: t.x, y: t.y }, tick, strikes, true);
}

/** Lifespring's part of a turn: its cooldown, its Effect Wave or its field forming,
 * then the field on what stands in it, closest first. Every wave counts for
 * everything in the arena, even what came after it, and nothing there pays a
 * kill, so its Gold, Lore and Health Bonuses find nothing to raise. */
function lifespringTurn(s: TrialState, a: NonNullable<TrialState["arcana"]>, { hp, waves, turns, reach, amplify }: NonNullable<TrialSpells["lifespring"]>, strikes: TrialStrike[]) {
  const spring = (a.lifespring ??= {}), hero = s.player;
  a.springStep = stepLifespring(spring, { waves, turns, amount: hp * hero.attack });
  if (a.springStep.wave) a.springWaves = (a.springWaves ?? 0) + 1;
  const d2 = (t: Spot) => (t.x - hero.x) * (t.x - hero.x) + (t.y - hero.y) * (t.y - hero.y);
  const rate = springAmplify(amplify, a.springWaves ?? 0);
  const near = targets(s).filter((t) => d2(t) * 10_000 <= reach * reach).sort((p, q) => d2(p) - d2(q) || p.y - q.y || p.x - q.x);
  for (const t of near) {
    if (!spring.pool || s.status !== "active") break;
    const hit = fieldHit(spring.pool, t.hp, rate), damage = Math.round(hit.damage);
    if (hit.pool) spring.pool = hit.pool;
    else delete spring.pool;
    if (!damage) continue;
    t.take(damage);
    strikes.push({ kind: "lifespring", from: { x: t.x, y: t.y }, to: { x: t.x, y: t.y }, damage, tick: TURN_TICKS });
  }
}

/** Phantasm Stun's countdown, once the foes have had their turn: each stun a turn
 * shorter, gone at none, and a fallen foe's dropped. One struck after, as this turn
 * ends, holds its foe through the whole of the next. */
function wearStuns(s: TrialState, a: NonNullable<TrialState["arcana"]>) {
  if (!a.stuns) return;
  const standing = new Set(["boss", ...targets(s).map((t) => t.key)]);
  const left = Object.entries(a.stuns).filter(([key, n]) => n > 1 && standing.has(key)).map(([key, n]) => [key, n - 1] as const);
  if (left.length) a.stuns = Object.fromEntries(left);
  else delete a.stuns;
}

/** Phantasm's part of a turn: the ring turning, its cooldown and the ghosts it
 * brings back, then each ghost on what it touches along the arc it turned, the
 * hero standing where the turn ends it, a trial's turn having no walk. */
function phantasmTurn(s: TrialState, a: NonNullable<TrialState["arcana"]>, rule: NonNullable<TrialSpells["phantasm"]>, strikes: TrialStrike[]) {
  const ghosts = (a.phantasm ??= {}), hero = s.player;
  stepPhantasm(ghosts, rule);
  const ring = ghosts.ring;
  for (const slot of ghosts.ghosts ?? []) {
    if (s.status !== "active") return;
    const near = targets(s);
    let at: { x: number; y: number } | undefined;
    for (let tick = 1; tick <= TURN_TICKS && !at; tick++) {
      const off = ghostOffset(ghostDirection(ghosts.turns! - 1, slot, ring!, rule.spin, tick)), there = { x: hero.x + off.x, y: hero.y + off.y };
      if (near.some((t) => touchesTile(t.x - there.x, t.y - there.y))) at = there;
    }
    if (!at) continue;
    loseGhost(ghosts, slot);
    const touched = near.filter((t) => touchesTile(t.x - at!.x, t.y - at!.y)), drain = rule.drain ?? 0;
    for (const t of near.filter((t) => touched.includes(t) || inBlast(t.x - at!.x, t.y - at!.y, rule.blast) || (drain && touched.some((o) => inBlast(t.x - o.x, t.y - o.y, drain))))) {
      if (s.status !== "active") continue;
      strike(s, t, rule.boost, "phantasm", at, TURN_TICKS, strikes);
      // Phantasm Stun on what still stands: the boss half as long, as a Greater Boss.
      const turns = rule.stun && s.status === "active" && targets(s).some((o) => o.key === t.key) ? stunFor(rule.stun, t.key === "boss" ? "greaterBoss" : undefined) : 0;
      if (turns) (a.stuns ??= {})[t.key] = turns;
    }
  }
}

/** Necrotic Frost's part of a turn: the fields' turns and its cooldown, then its decay
 * on all it has touched, wherever they stand now, through DEF. A boss gone incorporeal
 * can't be struck, so its decay waits; what is on a foe that has fallen is dropped.
 * With Necrotic Freeze, each field a foe left standing has entered since the last turn
 * may stun it (the boss half as long, as a Greater Boss), each roll a `tileRandom` of the
 * seed, the step, the field and the foe's tile. */
function frostTurn(s: TrialState, a: NonNullable<TrialState["arcana"]>, rule: NonNullable<TrialSpells["necroticFrost"]>, strikes: TrialStrike[]) {
  const frost = (a.frost ??= {}), hero = s.player;
  stepFrost(frost, rule, s.seed);
  const area = frostArea(frost.fields ?? [], rule.effects), kept: Record<string, Necro> = a.necro?.boss ? { boss: a.necro.boss } : {}, inside: Record<string, number[]> = {};
  for (const t of targets(s)) {
    if (s.status !== "active") break;
    const touching = fieldsOn(area, t.x - hero.x, t.y - hero.y), on = a.necro?.[t.key];
    if (!touching.length && !on) continue;
    const { necro, units } = decayed(on, touching), damage = Math.max(1, Math.round(heroAttackOn(s, t, t.key) * rule.boost * (a.spells?.crit ?? 1) * units));
    kept[t.key] = necro;
    t.take(damage);
    strikes.push({ kind: "necro", from: { x: t.x, y: t.y }, to: { x: t.x, y: t.y }, damage, tick: TURN_TICKS });
    if (!rule.freeze || !touching.length) continue;
    inside[t.key] = touching;
    if (s.status !== "active" || !targets(s).some((o) => o.key === t.key)) continue;
    const roll = (field: number) => tileRandom(t.x, t.y, (s.seed ^ FREEZE_SALT ^ Math.imul(s.steps, 0x85ebca6b) ^ Math.imul(field, 0xc2b2ae35)) | 0);
    const turns = freezes(a.frostIn?.[t.key], touching, rule.freeze, roll) ? stunFor(rule.freeze.turns, t.key === "boss" ? "greaterBoss" : undefined) : 0;
    if (turns > (a.stuns?.[t.key] ?? 0)) (a.stuns ??= {})[t.key] = turns;
  }
  // The boss gone incorporeal keeps its place in the fields, as it keeps its decay.
  if (rule.freeze && a.frostIn?.boss && !inside.boss && !targets(s).some((t) => t.key === "boss")) inside.boss = a.frostIn.boss;
  if (Object.keys(inside).length) a.frostIn = inside;
  else delete a.frostIn;
  const left = new Set(targets(s).map((t) => t.key));
  for (const key of Object.keys(kept)) if (key !== "boss" && !left.has(key)) delete kept[key];
  if (Object.keys(kept).length) a.necro = kept;
  else delete a.necro;
}

/** Voidwell's part of a turn: the vortex's turns and its cooldown. A new one opens on the
 * arena's six-sided floor, its edge at most a tile past the floor's, with its twin
 * opposite it across the hero once Extra Voidwell is researched. */
function voidwellTurn(s: TrialState, a: NonNullable<TrialState["arcana"]>, rule: NonNullable<TrialSpells["voidwell"]>) {
  // The floor's edge lies where |dx| + |dy| / 2 is 11.5, and that measure runs Math.sqrt(1.25) to the tile.
  const limit = 11.5 - Math.sqrt(1.25) * (rule.radius - 1);
  stepVoidwell((a.voidwell ??= {}), rule, (cast) => placeVortices({
    hero: s.player, distance: rule.reach / 100, radius: rule.radius, roll: voidwellRoll(s.seed, cast), twin: rule.twin,
    bounds: { left: 1, right: 23, bottom: 1, top: 23 },
    fits: (x, y) => Math.abs(x - ELEMENTAL.x) + Math.abs(y - ELEMENTAL.y) / 2 <= limit,
  }));
}

/** Voidwell Damage's part of a turn, once the vortex has stepped: everything in it but
 * the boss itself (slimes, mimics, the boss's parts, minions) loses its share of its
 * total HP, rounded up, with no DEF, so at 2% 50 turns fell it. */
function voidwellStrikes(s: TrialState, rate: number, strikes: TrialStrike[]) {
  const zone = trialVortex(s);
  if (!zone) return;
  for (const t of targets(s)) {
    if (t.key === "boss" || !inVortex(zone, t.x, t.y) || s.status !== "active") continue;
    const damage = Math.min(t.hp, Math.ceil((t.full * rate) / 10000));
    t.take(damage);
    strikes.push({ kind: "voidwell", from: { x: t.x, y: t.y }, to: { x: t.x, y: t.y }, damage, tick: TURN_TICKS });
  }
}

/** The arcana's part of a turn the attempt just spent: a Ricochet Shot off the
 * hero's hit, the cooldowns running on, Thunderbolt's bolts, Overseer Zap, Lifespring, Phantasm, Necrotic Frost, Voidwell, Time
 * Dilation's field, which holds back what comes next turn, then the beams turning.
 * An ended attempt does none of it. */
export function trialArcanaTurn<O extends { message: string }>(s: TrialState, outcome: O): O {
  const a = s.arcana, spells = a?.spells;
  if (!a || !spells) return outcome;
  const strikes: TrialStrike[] = [], struck = a.struck;
  delete a.struck;
  if (s.status !== "active") return outcome;
  const { ricochet, thunderbolt, lifespring } = spells;
  if (ricochet && struck) ricochetOff(s, a, ricochet, struck, (s.seed ^ Math.imul(s.steps, 0x85ebca6b)) | 0, 0, strikes);
  const fired = tickCooldowns(thunderbolt ? [{ id: "thunderbolt", turns: thunderbolt.turns }] : [], a.run.timers).length > 0;
  if (thunderbolt && s.status === "active") {
    const { bolts, strike: turn } = chargeBolts(a.run, thunderbolt.bolts, fired);
    if (bolts) {
      const chosen = boltTargets(targets(s), bolts, s.seed, turn);
      chosen.forEach((t, i) => {
        if (s.status !== "active") return;
        boltStrike(s, a, t, thunderbolt, 1 + Math.floor((i * (TURN_TICKS - 1)) / chosen.length), strikes);
      });
      settleBolts(a.run, targets(s).length ? bolts - chosen.length : 0);
    }
  }
  if (spells.zap && spells.beams && s.status === "active" && chargeZap(a.run, spells.zap.turns)) {
    // Overseer Zap: one bolt on a random foe in the beams as the turn begins, as `heroAttackOn` reads them, half way through the turn.
    const beams = { ...spells.beams, turns: a.beamTurns }, hero = s.player;
    const [t] = boltTargets(targets(s).filter((t) => inBeams(beams, 0, t.x - hero.x, t.y - hero.y)), 1, s.seed, (a.run.zaps ?? 0) + 1, ZAP_SALT);
    if (t) strike(s, t, spells.zap.boost, "thunderbolt", t, TURN_TICKS / 2, strikes);
    settleZap(a.run, !!t);
  }
  if (lifespring && s.status === "active") lifespringTurn(s, a, lifespring, strikes);
  wearStuns(s, a);
  if (spells.phantasm && s.status === "active") phantasmTurn(s, a, spells.phantasm, strikes);
  if (spells.necroticFrost && s.status === "active") frostTurn(s, a, spells.necroticFrost, strikes);
  if (spells.voidwell && s.status === "active") voidwellTurn(s, a, spells.voidwell);
  if (spells.voidwell?.damage && s.status === "active") voidwellStrikes(s, spells.voidwell.damage, strikes);
  if (spells.timeDilation && s.status === "active") stepDilation((a.dilation ??= {}), spells.timeDilation);
  if (spells.overseer) a.beamTurns++;
  a.strikes = strikes;
  if (s.status !== "active") return { ...outcome, message: `Trial complete. ${TRIALS[s.trialId].name} falls to your Arcana.` };
  return strikes.length && !outcome.message ? { ...outcome, message: `Your Arcana strike ${strikes.length} ${strikes.length === 1 ? "time" : "times"}.` } : outcome;
}

/** The Thorns the foes' blows this turn cost them (`TrialState.thorned`,
 * trial-blow.ts): each its share of its full HP, with no DEF; trial bosses
 * are immune. They only wound, as an arcanum's strike does. The board shows them (`TrialState.thornHits`). Returns the status's
 * line when the boss falls ("" otherwise). */
export function thornsTurn(s: TrialState) {
  const keys = s.thorned;
  delete s.thorned;
  delete s.thornHits;
  if (!keys?.length || !s.melee?.hero.thorns) return "";
  const hits: TrialStrike[] = [];
  for (const key of keys) {
    const t = s.status === "active" ? targets(s).find((o) => o.key === key) : undefined;
    if (!t) continue;
    const damage = Math.max(1, Math.round(thornsOn(s, key, t.hp, t.full)));
    t.take(damage);
    hits.push({ kind: "thorns", from: { x: t.x, y: t.y }, to: { x: t.x, y: t.y }, damage, tick: 0 });
  }
  if (hits.length) s.thornHits = hits;
  return s.status === "won" ? `Trial complete. ${TRIALS[s.trialId].name} falls to your Thorns.` : "";
}

/** A potion drunk in a trial: Chrono Strider (`TrialUniques.potionCut`) takes
 * its turns off the arcana's cooldowns, Necrotic Frost's aside, as the desk's
 * `cutCooldowns` does in a run, each left at least 1. */
export function drankPotion(s: TrialState) {
  const turns = s.uniques?.potionCut ?? 0, a = s.arcana, sp = a?.spells;
  if (!turns || !a || !sp) return;
  const cut = (timer: number | undefined, full: number) => Math.max(1, Math.min(timer ?? full, full) - turns);
  if (sp.thunderbolt) a.run.timers.thunderbolt = cut(a.run.timers.thunderbolt, sp.thunderbolt.turns);
  if (sp.lifespring && a.lifespring) a.lifespring.timer = cut(a.lifespring.timer, sp.lifespring.turns);
  if (sp.timeDilation) (a.dilation ??= {}).timer = cut(a.dilation?.timer, sp.timeDilation.turns);
  if (sp.phantasm) (a.phantasm ??= {}).timer = cut(a.phantasm?.timer, sp.phantasm.turns);
  if (sp.voidwell) (a.voidwell ??= {}).timer = cut(a.voidwell?.timer, sp.voidwell.turns);
}

/** Lich King's Crown's ghosts (`TrialUniques.crown`), as a turn ends: once an
 * attempt, as the boss first stands within the hero's shot range, `ghosts`
 * strikes rush it, each an arcanum's at Phantasm's first ATK Mult, with the
 * crits' average; they only wound, and stop once it falls. Returns the status's line. */
export function crownRush(s: TrialState) {
  const rule = s.uniques?.crown, hero = s.player;
  if (!rule || s.crowned || s.room !== "arena" || s.status !== "active") return "";
  const boss = targets(s).find((t) => t.key === "boss");
  if (!boss || !within(boss.x - hero.x, boss.y - hero.y, rule.reach)) return "";
  s.crowned = true;
  const strikes: TrialStrike[] = [];
  for (let i = 0; i < rule.ghosts && s.status === "active"; i++) {
    const t = targets(s).find((o) => o.key === "boss");
    if (t) strike(s, t, rule.boost, "phantasm", { x: t.x, y: t.y }, TURN_TICKS, strikes, false, rule.crit);
  }
  const a = (s.arcana ??= { run: defaultArcanaRun(), beamTurns: 0 });
  a.strikes = [...(a.strikes ?? []), ...strikes];
  return (s.status as TrialState["status"]) === "won" ? `Trial complete. ${TRIALS[s.trialId].name} falls to Lich King's Crown.` : `Lich King's Crown · ${strikes.length} ${strikes.length === 1 ? "ghost rushes" : "ghosts rush"} the boss.`;
}

/** The most foes' tallies an attempt keeps: more than ever stand at once, and spent ones linger. */
const MOST_TALLIES = 1000;
const tally = (v: unknown) => finite(v, 100) && (v as number) > 0;
/** The saved tallies of Time Dilation's field, if any are worth keeping. */
function decodeTallies(raw: unknown) {
  if (!isRecord(raw)) return {};
  const kept = Object.entries(raw).filter(([, v]) => tally(v)).slice(0, MOST_TALLIES);
  return kept.length ? { tallies: Object.fromEntries(kept) as Record<string, number> } : {};
}
/** How far its field has held back the saved boss clocks, if at all. */
function decodeLag(raw: unknown) {
  if (!isRecord(raw)) return {};
  const lag = { ...(finite(raw.boss, 1e12) && raw.boss > 0 ? { boss: raw.boss as number } : {}), ...(finite(raw.turret, 1e12) && raw.turret > 0 ? { turret: raw.turret as number } : {}) };
  return Object.keys(lag).length ? { lag } : {};
}

/** The bolts that have hit each saved foe, if any. */
function decodeBolted(raw: unknown) {
  if (!isRecord(raw)) return {};
  const kept = Object.entries(raw).filter(([, v]) => wholeIn(v, 1, 1e9)).slice(0, MOST_TALLIES);
  return kept.length ? { bolted: Object.fromEntries(kept) as Record<string, number> } : {};
}

/** Each saved foe's turns of Phantasm stun left, if any. */
function decodeStuns(raw: unknown) {
  if (!isRecord(raw)) return {};
  const kept = Object.entries(raw).filter(([, v]) => wholeIn(v, 1, 1e3)).slice(0, MOST_TALLIES);
  return kept.length ? { stuns: Object.fromEntries(kept) as Record<string, number> } : {};
}

/** The fields each saved foe stood in as the last turn ended (Necrotic Freeze), if any. */
function decodeFrostIn(raw: unknown) {
  if (!isRecord(raw)) return {};
  const kept = Object.entries(raw).filter(([, v]) => validFrosted(v)).slice(0, MOST_TALLIES);
  return kept.length ? { frostIn: Object.fromEntries(kept) as Record<string, number[]> } : {};
}

/** The foes Ricochet Shock has shocked, if any. */
function decodeShocked(raw: unknown) {
  if (!Array.isArray(raw)) return {};
  const kept = [...new Set(raw.filter((k): k is string => typeof k === "string" && k.length <= 64))].slice(0, MOST_NECRO);
  return kept.length ? { shocked: kept } : {};
}

/** The most foes whose Necro an attempt keeps. */
const MOST_NECRO = 1000;
/** What the saved foes have on them, if anything. */
function decodeNecro(raw: unknown) {
  if (!isRecord(raw)) return {};
  const kept = Object.entries(raw).filter(([, v]) => validNecro(v)).slice(0, MOST_NECRO);
  return kept.length ? { necro: Object.fromEntries(kept) as Record<string, Necro> } : {};
}

/** The saved arcana of an attempt, if it has any. */
export function decodeTrialArcana(raw: unknown): TrialArcana | undefined {
  if (!isRecord(raw)) return undefined;
  return { run: decodeArcanaRun(raw.run), beamTurns: wholeIn(raw.beamTurns, 0, 1e9) ? (raw.beamTurns as number) : 0,
    ...(validLifespring(raw.lifespring) && Object.keys(raw.lifespring).length ? { lifespring: raw.lifespring } : {}), ...(wholeIn(raw.springWaves, 1, 1e9) ? { springWaves: raw.springWaves as number } : {}),
    ...(validDilation(raw.dilation) && Object.keys(raw.dilation).length ? { dilation: raw.dilation } : {}), ...decodeTallies(raw.tallies), ...decodeLag(raw.lag),
    ...(validPhantasm(raw.phantasm) && Object.keys(raw.phantasm).length ? { phantasm: raw.phantasm } : {}),
    ...(validFrost(raw.frost) && Object.keys(raw.frost).length ? { frost: raw.frost } : {}), ...decodeNecro(raw.necro), ...decodeFrostIn(raw.frostIn), ...decodeBolted(raw.bolted), ...decodeStuns(raw.stuns), ...decodeShocked(raw.shocked),
    ...(validVoidwell(raw.voidwell) && Object.keys(raw.voidwell).length ? { voidwell: raw.voidwell } : {}) };
}
