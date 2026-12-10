import {teleportBoss,materializeBoss} from "./boss-movement.ts";
import { openArenaCrate } from "./arena-crates.ts";
import { spared, tickLuck } from "./trial-luck.ts";
import { decodeArcherClock, decodeArrowMarks, type TrialArrow } from "./trial-arrows.ts";
import type { Volleys } from "../enemies/ranged.ts";
import type { MiracleRun } from "../cards/class-powers.ts";
import { ARENA_SIZE, ELEMENTAL, ARENA_TORCHES, ARENA_POTIONS, ARENA_CRATES, arenaFloor, arenaFloorFor, floorAt, wallEdge, key, same, directions, type Spot } from "./arena.ts";
export { ARENA_SIZE, ELEMENTAL, ARENA_TORCHES, ARENA_POTIONS, ARENA_CRATES, arenaFloor, floorAt, wallEdge, key, type Spot } from "./arena.ts";
import { newKeymaster, keymasterStep, enterKeymaster, keymasterDoorAt, decodeKeymaster, migrateKeymasterLayout, type KeymasterState } from "./keymaster.ts";
import { newUmbral, enterUmbral, umbralStep, umbralHp, decodeUmbral, type UmbralState } from "./umbral.ts";
import { newBossVariant, enterBossVariant, bossVariantStep, decodeBossVariant, type BossVariantState } from "./boss-variants.ts";
export { effectiveBossDef, effectiveBossRegen, activeBossParts, bossPartAt, bossMinionAt, floorPickupAt, MONOLITH_DEFAULT_TURNS, MONOLITH_SHOT_INTERVAL, MONOLITH_SPECIAL_INTERVAL, type BossVariantState, type BossPart, type BossMinion, type FloorPickup, type CombatRound } from "./boss-variants.ts";
import { TRAINING, type TrainingId } from "../progression/training.ts";
import type { Player } from "../entities.ts";
import { decodeTrialArcana, drankPotion, noteStrike, thornsTurn, trialArcanaTurn } from "./trial-arcana.ts";
import { bossClock, bossTurn, foeActs, meleeLanded, type TrialArcana, type TrialStrike, type TrialUniques } from "./trial-spells.ts";
import { blowTaken, trialBlow, type TrialBlow, type TrialMelee } from "./trial-blow.ts";
import { countKills, decodeGuard, foeKeys, hurt, tickGuard, type TrialBoost, type TrialGuard } from "./trial-guard.ts";
import { CARDS, type CardId } from "../cards/cards.ts";
import { finite, isRecord, wholeIn } from "../save/decode.ts";
import { tileRandom } from "../random.ts";
import { MAX_TRIAL_LEVEL, type SavedBossProgress } from "./access.ts";
import { FIRST_TRIAL, TRIALS, difficultyMultiplier, type TrialId } from "./catalog.ts";

export const BEAM_INTERVAL = 10;
export const SLIME_INTERVAL = 3;
export const MAX_SLIMES = 6;
export const BEAM_AXES = [[0, 1], [1, 1], [1, 0], [1, -1]] as const;
export const BEAM_DIRECTIONS = [...BEAM_AXES,[0,-1],[-1,-1],[-1,0],[-1,1]] as const;
export const beamCount = (level: number) => Math.min(8,1+Math.floor(level/10));
export const slimeSpawnInterval = (level: number) => Math.max(2,20-2*Math.floor(level/5));
export const bossHpFactor = difficultyMultiplier;
export type TrialMode = "cards" | "manual" | "hybrid";
/** Who takes a turn: the cards, the player, or a supply used in place (a Bomb thrown), which waits a turn in any mode. */
export type TrialInput = "cards" | "manual" | "supply";
export type Elemental = Spot & { incorporeal: boolean; teleport: { from: Spot; step: number } | null };
export type Beam = { origin: Spot; axis: number; step: number; count?: number };
export type LightSlime = Spot & { id: number; from: Spot; jumped: number };
export type TrialState = {
  version: 2;
  trialId:TrialId;
  keymaster?:KeymasterState;
  bossVariant?:BossVariantState;
  /** Trial 5's dark chamber (umbral.ts). */
  umbral?:UmbralState;
  level: number;
  mode: TrialMode;
  hand: CardId[];
  /** The Manual hand the attempt went in with (none in a trial without
   * cards): its cards act only when pressed, held after the hand's slots
   * (`trialHeld`). */
  manual?: CardId[];
  /** The slot (in `trialHeld`) of the Manual card pressed, leading the hero
   * to its target ahead of the hand until it arrives. */
  pressed?: number;
  displayHand?: CardId[];
  purchases?: { silver: number; training: Partial<Record<TrainingId,number>> };
  playing: boolean;
  seed: number;
  room: "staging" | "arena";
  status: "active" | "won" | "lost";
  player: Spot & { hp: number; maxHp: number; attack: number; defense: number };
  elemental: Elemental;
  beam: Beam | null;
  bossHp: number;
  bossMaxHp: number;
  steps: number;
  slimes: LightSlime[];
  consumed: string[];
  scorches: Record<string, number>;
  destroyed: Record<string, number>;
  /** The arena's crates the hero opened (arena-crates.ts), by tile key, and
   * the Food they gave, the attempt's own; absent before the first. */
  opened?: string[];
  food?: number;
  /** Crates opened that the session hasn't paid yet (`TrialSession.payCrates`). */
  toPay?: string[];
  /** HEALER's Luck Potion working (trial-luck.ts): its turns left and in all. */
  luck?: { left: number; of: number };
  /** The Elixirs the attempt's Taps spent, of the uses a run carries. */
  elixirs?: number;
  /** The Archer's clock (trial-arrows.ts): its turns, charge, Rapid Fire and
   * the turns its ready arrow waited (Charged Shot); absent before its first. */
  volleys?: Volleys;
  /** ARCHER's Charged Quiver loaded (its Tap): the next arrow fires fully charged. */
  quiver?: true;
  /** The arrows of the last turn, for the board to draw; not saved. */
  arrows?: TrialArrow[];
  /** Amber Prison's cut on each foe the arrows struck and left standing, by
   * `Target.key` (percent, up to `AMBER_MOST`); absent while none. */
  amber?: Record<string, number>;
  /** Mirror Vault's Retribution banked from damage taken, which the next hit
   * or arrow to leave its foe standing spends; absent while none. */
  retribution?: number;
  /** The worn Uniques' powers on the hero's hits and arrows (`TrialUniques`,
   * set by `TrialSession.sync`, never saved); absent without any. */
  uniques?: TrialUniques;
  /** What the hero strikes with (trial-blow.ts, set by `TrialSession.sync`, never saved). */
  melee?: TrialMelee;
  /** The hero's critical blow of the turn, for the board's number (never saved). */
  blow?: TrialBlow;
  /** Raptor Blade's Super Crits still owed to the hero's next blows; absent while none. */
  chain?: number;
  /** The percent of each foe's DEF the hero's Armor Break has taken off, by `Target.key`; absent while none. */
  broken?: Record<string, number>;
  /** The foes whose blows this turn cost them the hero's Thorns, by key, and what the Thorns took off each, for the board (never saved). */
  thorned?: string[];
  thornHits?: TrialStrike[];
  /** Lich King's Crown's ghosts have rushed the boss: once an attempt. */
  crowned?: true;
  /** The foes the hero has struck: a fight's openers (Backstab, Takedown, Tangle) come with the first blow on each (saved). */
  met?: string[];
  /** ATK UP's Power Strike charged by an ATK shard: the next blow strikes with twice the ATK (saved). */
  powerStrike?: true;
  /** The percent Tangle cut the boss's blows by, from the hero's first blow on it (saved). */
  tangled?: number;
  /** What regains and guards the hero (trial-guard.ts, set by `TrialSession.sync`, never saved). */
  guard?: TrialGuard;
  /** The shroud left of the attempt's one pool, and the Aether Shield's HP and regrow (saved). */
  shroud?: number;
  shield?: number;
  shieldRegrow?: { left: number; of: number };
  /** The damage struck at the hero this attempt, which Berserker turns into ATK (saved). */
  received?: number;
  /** The foes the hero has defeated this attempt, the boss aside, which Stoneskin's shroud grows by (saved; counted only with Stoneskin). */
  kills?: number;
  /** The Vanguard Banner's and Aegis charm's boosts going on, and the Banners, charms and Bombs used (saved). */
  boosts?: Partial<Record<"attack" | "defense", TrialBoost>>;
  supplies?: Partial<Record<"edge" | "guard" | "bomb", number>>;
  /** The Bomb thrown this turn, for the board (never saved). */
  bombed?: TrialBlow & { damage: number };
  /** PALADIN's and BARBARIAN's wards as the hand gives them (`TrialSession.sync`,
   * never saved): the Miracle charges and their recharge, and Battle Trance's
   * turns and ATK; absent without either card. */
  ward?: { charges: number; cooldown: number; trance?: { turns: number; factor: number } };
  /** The Miracle charges the attempt has spent and not yet got back (trial-luck.ts). */
  miracle?: MiracleRun;
  /** Battle Trance working: its turns left and what ATK is multiplied by; and whether the attempt has spent it. */
  trance?: { left: number; factor: number };
  tranced?: true;
  /** The hero's HP as the turn being taken began (never saved): a Miracle or Battle Trance turns a fatal turn back to it. */
  stepHp?: number;
  /** The arcana the attempt holds (trial-spells.ts); none without any. */
  arcana?: TrialArcana;
  /** An attempt only Access to Everything let the player begin (below hero
   * level 10, or with no trial key left): it spent no key, and its win or
   * damage records nothing (progression.ts). Absent for every other. */
  preview?: true;
};
/** The most HP an attempt may hold, in times its max HP: Overheal from Regen, Lifesteal and the elixir. */
const MOST_OVERHEAL = 100;
/** Every card the attempt holds: the hand's, then the Manual hand's. A
 * card's slot in it is the one a press names. */
export const trialHeld = (s: Pick<TrialState, "hand" | "manual">): CardId[] => (s.manual?.length ? [...s.hand, ...s.manual] : s.hand);
export const trialDamageThisRun = (s: TrialState): number =>
  s.bossVariant ? s.bossVariant.damageThisRun : Math.max(0, s.bossMaxHp - s.bossHp);
export const trialDpt = (s: TrialState): number =>
  s.steps > 0 ? Math.round((trialDamageThisRun(s) / s.steps) * 10) / 10 : 0;
const breakable = new Set([...ARENA_TORCHES,...ARENA_CRATES].map(key));
export const propDestroyed = (s: TrialState, p: Spot) => Object.hasOwn(s.destroyed,key(p));
function breakProp(s: TrialState, p: Spot) {
  const k=key(p);
  // A crate already opened is gone: nothing is left to break.
  if(breakable.has(k) && !propDestroyed(s,p) && !s.opened?.includes(k))s.destroyed[k]=s.steps;
}

export function startTrial(
  player: Pick<Player, "maxHp" | "attack" | "defense" | "shroud" | "shieldMax">,
  mode: TrialMode = "manual",
  hand: readonly CardId[] = [],
  seed = 7391,
  level = 1,
  trialId: TrialId = FIRST_TRIAL,
  options: { multiPart?: boolean; turnLimit?: number; savedBoss?: SavedBossProgress; manual?: readonly CardId[] } = {},
): TrialState {
  if(!wholeIn(level,1,MAX_TRIAL_LEVEL))throw new RangeError("Invalid trial level");
  const isVariant = trialId === "magic-tower" || trialId === "monolith";
  const variantInit = isVariant ? newBossVariant(trialId, player, level, options) : null;
  const bossMaxHp = variantInit ? variantInit.bossMaxHp : trialId === "umbral-warden" ? umbralHp(player.attack, level) : Math.ceil(Math.max(240, player.attack * 24)*bossHpFactor(level));
  const bossHp = variantInit ? variantInit.bossHp : bossMaxHp;
  return { version: 2, trialId, ...(trialId==="keymaster"?{keymaster:newKeymaster()}:{}), ...(variantInit?{bossVariant:variantInit.state}:{}), ...(trialId==="umbral-warden"?{umbral:newUmbral(player.attack,level)}:{}), level, mode, displayHand:[...hand], hand: mode !== "manual" ? [...hand] : [], ...(mode !== "manual" && options.manual?.length ? { manual: [...options.manual] } : {}), playing: mode !== "manual", seed: seed >>> 0,
    room: "staging", status: "active", player: { x: 4, y: 2, hp: player.maxHp, maxHp: player.maxHp, attack: player.attack, defense: player.defense },
    elemental: {...ELEMENTAL,incorporeal:false,teleport:null}, beam:null,
    bossHp, bossMaxHp, steps: 0, slimes: [], consumed: [], scorches: {}, destroyed: {},
    // The hero's shroud, one pool for the whole attempt, and the Aether Shield, full.
    ...(player.shroud ? { shroud: player.shroud } : {}), ...(player.shieldMax ? { shield: player.shieldMax } : {}) };
}

/** Rays include the first wall they strike, so the wall keeps a burn too. */
export const beamHeadings = (axis: number, count: number) => Array.from({length:count},(_,i)=>(axis+Math.floor(i*8/count))%8);
export const beamDirections = (axis: number, count: number) => beamHeadings(axis,count).map(i=>BEAM_DIRECTIONS[i]);
export function rayCells([dx,dy]: readonly number[], origin: Spot): Spot[] {
  const cells: Spot[] = [];
  for (let d = 1; d < ARENA_SIZE; d++) {
    const x = origin.x + dx * d, y = origin.y + dy * d;
    cells.push({ x, y });
    if (!arenaFloor(x, y)) break;
  }
  return cells;
}
export function beamCells(axis: number, origin: Spot = ELEMENTAL, count = 2): Spot[] {
  return beamDirections(axis,count).flatMap(direction=>rayCells(direction,origin));
}
export const nextBeamAxis = (s: TrialState) => Math.floor(bossClock(s) / (BEAM_INTERVAL * 100)) % 8;

/** Hops and releases have independent schedules. Destinations survive reloads. */
function hopSlimes(s: TrialState, hopExisting: boolean, spawn: boolean) {
  const occupied = new Set(s.slimes.map(key));
  const next: LightSlime[] = [];
  let hits = 0;
  const hop = (slime: LightSlime) => {
    occupied.delete(key(slime));
    const choices: Spot[] = [];
    for (let dy=-2; dy<=2; dy++) for (let dx=-2; dx<=2; dx++) {
      const p = { x: slime.x+dx, y: slime.y+dy };
      if ((dx || dy) && arenaFloor(p.x,p.y) && !same(p,s.elemental) && !occupied.has(key(p))) choices.push(p);
    }
    const target = choices[Math.floor(tileRandom(slime.id,s.steps,s.seed) * choices.length)] ?? slime;
    breakProp(s,target);
    if (same(target,s.player)) {
      hurt(s,Math.max(1,Math.ceil(s.player.maxHp*.05)),`slime:${slime.id}`);
      hits++;
    } else {
      next.push({ id: slime.id, ...target, from: { x: slime.x, y: slime.y }, jumped: s.steps });
      occupied.add(key(target));
    }
  };
  for (const slime of s.slimes) {
    if(hopExisting && foeActs(s,slime,`move:slime:${slime.id}`))hop(slime);else next.push(slime);
  }
  if (spawn && next.length < MAX_SLIMES) hop({ id: s.steps, x:s.elemental.x,y:s.elemental.y, from: {x:s.elemental.x,y:s.elemental.y}, jumped: s.steps });
  s.slimes = next;
  return hits;
}

/** Only the matching input source may spend a turn. Walls cost no turns.
 * Each turn taken counts a Luck Potion down. */
export function trialStep(s: TrialState, dx: number, dy: number, source: TrialInput = "manual"): { changed: boolean; message: string; fired: boolean } {
  const before = s.player.hp, warded = !!s.trance;
  s.stepHp = before;
  const foes = foeKeys(s), outcome = turn(s, dx, dy, source);
  countKills(s, foes);
  delete s.stepHp;
  // Battle Trance working: the hero takes no damage.
  if (warded && s.player.hp < before) s.player.hp = before;
  if (outcome.changed) {
    tickLuck(s);
    tickGuard(s);
  }
  return outcome;
}
function turn(s: TrialState, dx: number, dy: number, source: TrialInput): { changed: boolean; message: string; fired: boolean } {
  const unchanged = { changed: false, message: "", fired: false };
  const supply = source === "supply" && dx === 0 && dy === 0 && s.room === "arena";
  if ((!supply && ((source!=="cards" && source!=="manual") || (s.mode!=="hybrid" && s.mode !== source) || (source === "cards" && !s.playing))) || s.status !== "active"
    || !Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) + Math.abs(dy) > 1) return unchanged;
  const x = s.player.x + dx, y = s.player.y + dy;
  if (!trialFloor(s, x, y)) return unchanged;
  if (s.room === "staging") {
    s.player.x = x; s.player.y = y;
    if (x === 4 && y === 6) {
      s.room = "arena"; s.player.x = ELEMENTAL.x; s.player.y = 2;
      if(s.keymaster)return enterKeymaster(s);
      if(s.bossVariant)return enterBossVariant(s);
      if(s.umbral)return enterUmbral(s);
      return { changed: true, message: `Level ${s.level} Light Elemental. First volley: ${beamCount(s.level)} beam(s) in 10 turns.`, fired: false };
    }
    return { changed: true, message: "Climb the staircase to enter the trial.", fired: false };
  }
  noteStrike(s,x,y);
  delete s.blow;
  if (source !== "supply") delete s.bombed;
  const played=s.keymaster?keymasterStep(s,x,y):s.bossVariant?bossVariantStep(s,x,y):s.umbral?umbralStep(s,x,y):elementalStep(s,x,y);
  // The Thorns the foes' blows cost them, once the encounter has played.
  const thorned=played.changed?thornsTurn(s):"",outcome=thorned?{...played,message:thorned}:played;
  return outcome.changed?trialArcanaTurn(s,outcome):outcome;
}

/** One accepted turn of the Light Elemental's arena. */
function elementalStep(s: TrialState, x: number, y: number): { changed: boolean; message: string; fired: boolean } {
  let message = "";
  if (x === s.elemental.x && y === s.elemental.y && !s.elemental.incorporeal) {
    const strike = meleeLanded(s, "boss", s.bossHp, Math.max(1, trialBlow(s, s.elemental, "boss")));
    s.bossHp = Math.max(0, s.bossHp - strike);
    if (s.bossHp === 0) {
      s.status = "won"; s.playing = false; s.slimes = [];
      return { changed: true, message: "Trial complete. The Light Elemental is defeated.", fired: false };
    }
    const damage = foeActs(s,s.elemental,"boss") ? blowTaken(s, "boss", Math.max(1, Math.ceil(s.player.maxHp * 0.04) - Math.floor(s.player.defense * 0.1))) : 0;
    hurt(s,damage);
    teleportBoss(s);
    message = `You strike the elemental for ${strike} damage. It scatters into light, invincible until its next lasers.${damage?` Its radiance deals ${damage} damage.`:""}`;
  } else {
    const slime = s.slimes.findIndex(p => p.x === x && p.y === y);
    if (slime >= 0) { s.slimes.splice(slime,1); message = "You disperse a light slime."; }
    s.player.x = x; s.player.y = y;
    const k = key(s.player);
    if (ARENA_POTIONS.some(p => key(p) === k) && !s.consumed.includes(k)) {
      const healed = Math.max(0, Math.min(s.player.maxHp - s.player.hp, Math.ceil(s.player.maxHp * 0.35)));
      s.player.hp += healed; s.consumed.push(k); drankPotion(s);
      message = `Potion restores ${healed} HP.`;
    }
    message = openArenaCrate(s) || message;
  }
  s.steps++;
  const due=bossTurn(s,s.elemental);
  const hop=s.steps%SLIME_INTERVAL===0,spawn=due(slimeSpawnInterval(s.level));
  if (s.player.hp > 0 && (hop || spawn)) {
    const hits = hopSlimes(s,hop,spawn);
    if (hits) message = `A light slime lands on you! ${hits * Math.max(1,Math.ceil(s.player.maxHp*.05))} damage.`;
    else message ||= "Light slimes leap through the dark.";
  }
  const fired = due(BEAM_INTERVAL);
  if (fired) {
    const wasGhost=s.elemental.incorporeal;
    materializeBoss(s);
    s.beam={origin:{x:s.elemental.x,y:s.elemental.y},axis:(Math.floor(bossClock(s)/(BEAM_INTERVAL*100))-1)%8,step:s.steps,count:beamCount(s.level)};
    const cells = beamCells(s.beam.axis,s.beam.origin,s.beam.count);
    if(wasGhost) message="The elemental fires its lasers and turns solid. You can strike it again.";
    for (const p of cells) {s.scorches[key(p)] = s.steps;breakProp(s,p);}
    if (cells.some(p => same(p,s.player))) {
      const damage = Math.max(1, Math.ceil(s.player.maxHp * 0.25));
      hurt(s,damage);
      message = `The light beam hits you for ${damage} damage!`;
    } else message ||= `${s.beam.count} beam(s) sear the stone. The next volley turns 45° clockwise.`;
  }
  if (s.player.hp === 0 && !spared(s)) { s.status = "lost"; s.playing = false; message = "The trial ends in defeat. Your Tower progress is safe."; }
  return { changed: true, message, fired };
}

/** Legacy 50×50 attempts restart safely in staging with their copied stats. */
export function decodeTrial(raw: unknown): TrialState | undefined {
  if (!isRecord(raw) || !isRecord(raw.player) || !["staging","arena"].includes(raw.room)
    || !["active","won","lost"].includes(raw.status)) return;
  const p = raw.player;
  if (![p.hp,p.maxHp,p.attack,p.defense,raw.bossHp,raw.bossMaxHp].every(n => finite(n, 1e100))
    || p.maxHp <= 0 || p.hp > p.maxHp * MOST_OVERHEAL || raw.bossMaxHp <= 0 || raw.bossHp > raw.bossMaxHp
    || !wholeIn(raw.steps, 0, 1e9)) return;
  if (raw.version === undefined) return startTrial({maxHp:p.maxHp,attack:p.attack,defense:p.defense});
  const level=raw.level===undefined?1:raw.level;
  if(!wholeIn(level,1,MAX_TRIAL_LEVEL))return;
  // TODO: remove once saves from before the Obelisk became the Monolith are gone.
  if(raw.trialId==="obelisk"){raw.trialId="monolith";if(isRecord(raw.bossVariant) && raw.bossVariant.variant==="obelisk")raw.bossVariant.variant="monolith";}
  const trialId=raw.trialId??FIRST_TRIAL;
  if(typeof trialId!=="string" || !Object.hasOwn(TRIALS,trialId))return;
  // Time Dilation's field moves the boss's effects off the turns they fall on otherwise.
  const held=!!decodeTrialArcana(raw.arcana)?.lag?.boss;
  const keymaster=trialId==="keymaster"?decodeKeymaster(raw.keymaster,raw):undefined;
  if(trialId==="keymaster" && !keymaster)return;
  const isVariant=trialId==="magic-tower" || trialId==="monolith";
  const bossVariant=isVariant?decodeBossVariant(raw.bossVariant,raw):undefined;
  if(isVariant && !bossVariant)return;
  const umbral=trialId==="umbral-warden"?decodeUmbral(raw.umbral,raw):undefined;
  if(trialId==="umbral-warden" && !umbral)return;
  const legacyKeymaster=!!keymaster && raw.keymaster.layout===undefined;
  const layoutTrial=legacyKeymaster?"light-elemental":trialId;
  const position = {x:p.x,y:p.y};
  const e=raw.elemental;
  let elemental: Elemental={...ELEMENTAL,incorporeal:false,teleport:null};
  if(e!==undefined) {
    if(!isRecord(e) || !arenaFloorFor(layoutTrial,e.x,e.y) || typeof e.incorporeal!=="boolean") return;
    let teleport: Elemental["teleport"]=null;
    if(e.teleport!==null) {
      const t=e.teleport;
      if(!isRecord(t) || !isRecord(t.from) || !arenaFloorFor(layoutTrial,t.from.x,t.from.y) || !wholeIn(t.step,1,raw.steps)) return;
      teleport={from:{x:t.from.x,y:t.from.y},step:t.step};
    }
    if(e.incorporeal && (raw.room!=="arena" || raw.status==="won" || !teleport)) return;
    elemental={x:e.x,y:e.y,incorporeal:e.incorporeal,teleport};
  }
  let beam: Beam | null=null;
  if(raw.beam!==undefined && raw.beam!==null) {
    const b=raw.beam;
    if(!isRecord(b) || !isRecord(b.origin) || !arenaFloor(b.origin.x,b.origin.y)
      || !wholeIn(b.step,BEAM_INTERVAL,raw.steps) || (!held && b.step%BEAM_INTERVAL!==0)
      || !wholeIn(b.axis,0,7) || (!held && b.axis!==(b.step/BEAM_INTERVAL-1)%(raw.level===undefined?4:8))
      || (b.count!==undefined && !wholeIn(b.count,1,8))) return;
    beam={origin:{x:b.origin.x,y:b.origin.y},axis:held?b.axis:(b.step/BEAM_INTERVAL-1)%8,step:b.step,...(b.count===undefined?{}:{count:b.count})};
  } else if(trialId!=="keymaster" && !bossVariant && !umbral && raw.elemental===undefined && raw.steps>=BEAM_INTERVAL) {
    const step=Math.floor(raw.steps/BEAM_INTERVAL)*BEAM_INTERVAL;
    beam={origin:{...ELEMENTAL},axis:(step/BEAM_INTERVAL-1)%8,step,...(raw.level===undefined?{}:{count:beamCount(level)})};
  }
  if (raw.version !== 2 || !["cards","manual","hybrid"].includes(raw.mode) || typeof raw.playing !== "boolean"
    || !wholeIn(raw.seed,0,0xffffffff) || !Array.isArray(raw.hand) || raw.hand.length > 64
    || raw.hand.some((id: unknown) => typeof id !== "string" || !Object.hasOwn(CARDS,id))
    || (raw.mode === "manual" && (raw.hand.length > 0 || raw.playing))
    || !(floorAt(raw.room,p.x,p.y,layoutTrial) || (keymaster && raw.room==="arena" && keymasterDoorAt(p.x,p.y)>=0 && keymaster.doors.some(d=>d.door===keymasterDoorAt(p.x,p.y)))) || (raw.room === "arena" && !elemental.incorporeal && same(position,elemental))
    || (raw.status === "active" && (p.hp === 0 || raw.bossHp === 0))
    || (raw.status === "won" && raw.bossHp !== 0) || (raw.status === "lost" && p.hp !== 0 && !(bossVariant?.variant === "monolith" && bossVariant.outOfTurns))
    || (raw.status !== "active" && raw.playing)) return;
  let displayHand: CardId[] | undefined;
  if(raw.displayHand!==undefined) {
    if(!Array.isArray(raw.displayHand) || raw.displayHand.length>64 || raw.displayHand.some((id:unknown)=>typeof id!=="string" || !Object.hasOwn(CARDS,id))) return;
    displayHand=[...raw.displayHand];
  }
  let purchases: TrialState["purchases"];
  if(raw.purchases!==undefined) {
    const bought=raw.purchases;
    if(!isRecord(bought) || !finite(bought.silver,1e100) || !isRecord(bought.training) || Object.keys(bought.training).length>TRAINING.length) return;
    const training: Partial<Record<TrainingId,number>>={};
    for(const [id,n] of Object.entries(bought.training)) {
      if(!TRAINING.some(row=>row.id===id) || !wholeIn(n,0,1e9)) return;
      training[id as TrainingId]=n;
    }
    purchases={silver:bought.silver,training};
  }
  const validKey = (k: string) => {
    if (!/^\d{1,2},\d{1,2}$/.test(k)) return false;
    const [x,y] = k.split(",").map(Number);
    return arenaFloor(x,y) || wallEdge(x,y);
  };
  const scorches: Record<string, number> = {};
  if (isRecord(raw.scorches)) for (const [k,v] of Object.entries(raw.scorches).slice(0,ARENA_SIZE*ARENA_SIZE)) {
    if (validKey(k) && wholeIn(v, BEAM_INTERVAL, raw.steps) && (held || v % BEAM_INTERVAL === 0)) scorches[k] = v;
  }
  const consumed = Array.isArray(raw.consumed) ? raw.consumed.slice(0,ARENA_POTIONS.length).filter((k: unknown) => typeof k === "string" && ARENA_POTIONS.some(p => key(p) === k)) : [];
  const destroyed: Record<string,number>={};
  if(raw.destroyed!==undefined && !isRecord(raw.destroyed))return;
  if(isRecord(raw.destroyed))for(const [k,step] of Object.entries(raw.destroyed).slice(0,breakable.size)) {
    if(breakable.has(k) && wholeIn(step,1,raw.steps))destroyed[k]=step;
  }
  if(raw.room==="staging" && Object.keys(destroyed).length)return;
  // Crates opened: known shut crates only, never one also broken; none in staging or the Warden's dark.
  if(raw.opened!==undefined && (!Array.isArray(raw.opened) || raw.opened.length>ARENA_CRATES.length))return;
  const opened=[...new Set<string>((raw.opened??[]).filter((k:unknown)=>typeof k==="string" && ARENA_CRATES.some(p=>key(p)===k) && !Object.hasOwn(destroyed,k)))];
  if(opened.length && (raw.room==="staging" || trialId==="umbral-warden"))return;
  if(raw.food!==undefined && !finite(raw.food,1e100))return;
  // Crates opened but not yet paid: some of those opened.
  if(raw.toPay!==undefined && !Array.isArray(raw.toPay))return;
  const toPay=[...new Set<string>((raw.toPay??[]).filter((k:unknown)=>typeof k==="string" && opened.includes(k)))];
  // The Manual hand: cards, none in a trial without cards; a press names one of its slots.
  if(raw.manual!==undefined && (!Array.isArray(raw.manual) || raw.manual.length>64 || raw.manual.some((id:unknown)=>typeof id!=="string" || !Object.hasOwn(CARDS,id)) || (raw.mode==="manual" && raw.manual.length)))return;
  const manual:CardId[]=raw.manual?[...raw.manual]:[];
  if(raw.pressed!==undefined && !wholeIn(raw.pressed,raw.hand.length,raw.hand.length+manual.length-1))return;
  if(raw.luck!==undefined && (!isRecord(raw.luck) || !wholeIn(raw.luck.of,1,1e6) || !wholeIn(raw.luck.left,1,raw.luck.of)))return;
  if(raw.elixirs!==undefined && !wholeIn(raw.elixirs,0,1e6))return;
  // The Archer's clock, and Charged Quiver loaded; the last turn's arrows are only drawn, so dropped.
  const volleys=decodeArcherClock(raw.volleys);
  if(volleys===null || (raw.quiver!==undefined && raw.quiver!==true))return;
  const marks=decodeArrowMarks(raw),guard=decodeGuard(raw);
  if(!marks || !guard)return;
  if((raw.met!==undefined && (!Array.isArray(raw.met) || raw.met.length>1000 || raw.met.some(k=>typeof k!=="string" || k.length>64)))
    || (raw.powerStrike!==undefined && raw.powerStrike!==true) || (raw.tangled!==undefined && (!finite(raw.tangled,100) || raw.tangled<=0)))return;
  if(raw.miracle!==undefined && (!isRecord(raw.miracle) || !wholeIn(raw.miracle.spent,1,99) || !finite(raw.miracle.wait,1e6) || raw.miracle.wait<=0))return;
  if(raw.trance!==undefined && (!isRecord(raw.trance) || !wholeIn(raw.trance.left,1,1e6) || !finite(raw.trance.factor,1e9)))return;
  const slimes: LightSlime[] = [], occupied = new Set<string>(), ids = new Set<number>();
  if (!Array.isArray(raw.slimes) || raw.slimes.length > MAX_SLIMES || (raw.room === "staging" && raw.slimes.length)) return;
  for (const slime of raw.slimes) {
    if (!isRecord(slime) || !isRecord(slime.from)) return;
    const position = {x:slime.x,y:slime.y};
    if (!wholeIn(slime.id,1,raw.steps)
      || ids.has(slime.id) || !arenaFloor(slime.x,slime.y) || same(position,elemental) || same(position,{x:p.x,y:p.y})
      || occupied.has(key(position)) || !arenaFloor(slime.from.x,slime.from.y)
      || !wholeIn(slime.jumped,2,raw.steps) || (!held && slime.jumped % SLIME_INTERVAL !== 0 && slime.jumped % slimeSpawnInterval(level) !== 0)
      || Math.abs(slime.x-slime.from.x)>2 || Math.abs(slime.y-slime.from.y)>2) return;
    slimes.push({id:slime.id,x:slime.x,y:slime.y,from:{x:slime.from.x,y:slime.from.y},jumped:slime.jumped});
    occupied.add(key(position)); ids.add(slime.id);
  }
  if(keymaster && (beam || slimes.length || Object.keys(scorches).length || Object.keys(destroyed).length || keymaster.mimics.some(m=>same(m,elemental))))return;
  if((bossVariant || umbral) && (beam || slimes.length || Object.keys(scorches).length || Object.keys(destroyed).length))return;
  const arcana=decodeTrialArcana(raw.arcana);
  const decoded:TrialState = { version:2,trialId:trialId as TrialId,...(raw.preview===true?{preview:true as const}:{}),...(arcana?{arcana}:{}),...(keymaster?{keymaster}:{}),...(bossVariant?{bossVariant}:{}),...(umbral?{umbral}:{}),level,...(displayHand?{displayHand}:{}),...(purchases?{purchases}:{}),elemental,beam,mode:raw.mode,hand:[...raw.hand],playing:raw.playing,seed:raw.seed,
    room: raw.room, status: raw.status, player: { x:p.x,y:p.y,hp:p.hp,maxHp:p.maxHp,attack:p.attack,defense:p.defense },
    bossHp:raw.bossHp,bossMaxHp:raw.bossMaxHp,steps:raw.steps,slimes,consumed:[...new Set<string>(consumed)],scorches,destroyed,...(opened.length?{opened}:{}),...(raw.food?{food:raw.food}:{}),
    ...(toPay.length?{toPay}:{}),...(manual.length?{manual}:{}),...(raw.pressed!==undefined && raw.status==="active"?{pressed:raw.pressed}:{}),...(raw.luck?{luck:{left:raw.luck.left,of:raw.luck.of}}:{}),...(raw.elixirs?{elixirs:raw.elixirs}:{}),
    ...(raw.miracle?{miracle:{spent:raw.miracle.spent,wait:raw.miracle.wait}}:{}),...(raw.trance?{trance:{left:raw.trance.left,factor:raw.trance.factor}}:{}),...(raw.tranced===true?{tranced:true as const}:{}),
    ...(volleys?{volleys}:{}),...(raw.quiver?{quiver:true as const}:{}),...marks,...guard,
    ...(Array.isArray(raw.met) && raw.met.length?{met:[...new Set(raw.met as string[])]}:{}),...(raw.powerStrike?{powerStrike:true as const}:{}),...(raw.tangled?{tangled:raw.tangled as number}:{}) };
  if(legacyKeymaster)migrateKeymasterLayout(decoded);
  return decoded;
}

/** Keymaster cover and four cardinal doors share the same collision map. */
export const trialFloor=(s:Pick<TrialState,"room"|"trialId">,x:number,y:number)=>floorAt(s.room,x,y,s.trialId) || (s.room==="arena" && s.trialId==="keymaster" && keymasterDoorAt(x,y)>=0);
