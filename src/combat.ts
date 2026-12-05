import type { Enemy, Player } from "./entities.ts";
import { snap } from "./exact.ts";
import { foeAttack } from "./cards/foe-cards.ts";
import { enemyBuffs } from "./enemies/buffs.ts";
import { actsOf, slowedAct, tallyAfter, togetherSlow } from "./arcana/time-dilation.ts";
import { AMBER_MOST } from "./equipment/powers.ts";
import { berserkAttack } from "./cards/class-powers.ts";

/** `hp` after a heal of `n` that stops at `ceiling` (max HP, or the
 * Overheal ceiling for a heal that overheals): a heal never lowers HP that
 * Overheal holds above it. */
export const healUpTo = (hp: number, n: number, ceiling: number) => (hp >= ceiling ? hp : snap(Math.min(ceiling, hp + n)));

export type CombatPrediction = {
  impervious: boolean;
  hit: number;
  turns: number;
  damage: number;
  survivable: boolean;
  requiredAttack: number;
  /** The hero's HP once the fight is over, when Lifesteal is in play (its
   * heals counted as the fight goes, up to max HP): `damage` is then the
   * HP lost net of them, and this the exact ending a step resolves to. */
  hpAfter?: number;
  /** The fight ends on an enemy strike, its thorns felling the enemy: the
   * hero takes `turns` strikes, not `turns` − 1. */
  thornKill?: true;
  /** The enemy is Fast and strikes first: the hero takes one strike more. */
  fast?: true;
  /** The shield left once the fight is over, for a hero with one up. */
  shieldAfter?: number;
  /** The enemy strikes the hero takes, when Time Dilation's field or a Phantasm stun skips some. */
  strikes?: number;
};
/** The enemy strikes a predicted fight's hero takes. */
/** Whether `enemy` opens a fight with a strike: Fast, unless a vortex stuns it. */
export const strikesFirst = (enemy: Pick<Enemy, "fast" | "stunned">) => !!enemy.fast && !enemy.stunned;
export const replies = (r: CombatPrediction) => r.strikes ?? r.turns - 1 + (r.thornKill ? 1 : 0) + (r.fast ? 1 : 0);
/** Whether the hero's first strike wins the fight, the enemy never striking. */
export const instakill = (r: CombatPrediction) => r.turns === 1 && !r.thornKill && !r.fast;

/** The ATK the hero strikes `enemy` with: its own, raised against a boss
 * or Greater Boss by the percent its equipment gives (`bossAttack`), then
 * by the hand's cards' percents added into one factor: the enemy cards
 * covering it (`foeAttack`) and `cards` more (an arrow's Shot ATK). Each
 * kind of source sums its own bonuses; the kinds multiply. Shock Multiplier
 * multiplies all of it on a shocked enemy, and the Hunting Wolf's tag on a
 * tagged one. */
export function attackAgainst(player: Player, enemy: Enemy, cards = 0) {
  const boss = isBoss(enemy) ? (player.bossAttack ?? 0) : 0, card = foeAttack(player.foeAttack, enemy) + cards + vendettaAttack(player, enemy);
  const own = classAttack(player), geared = boss ? snap((own * (100 + boss)) / 100) : own;
  const carded = card ? snap((geared * (100 + card)) / 100) : geared;
  return taggedDamage(player, enemy, shockedAttack(player, enemy, carded));
}
/** `damage` (or the ATK it is struck with) on `enemy`, multiplied by the
 * Hunting Wolf's Bonus where it is tagged and the hero strikes with
 * `Player.tags`, a kind of its own. A new damage source struck with the
 * hero's ATK reads it through `attackAgainst` or here. */
// PALADIN's Leadership Aura raises the Hunting Wolf's tag with the rest of its damage.
export const taggedDamage = (player: Player, enemy: Enemy, damage: number) => (player.tags && enemy.tagged ? snap(damage * enemy.tagged * (player.leadership ?? 1)) : damage);
/** `attack` on `enemy`, multiplied by Shock Multiplier when Ricochet Shock has
 * shocked it and the hero strikes with its factor (`Player.shock`), a kind of its own. */
export const shockedAttack = (player: Player, enemy: Enemy, attack: number) => (player.shock && enemy.shocked ? snap(attack * player.shock) : attack);
/** The hero's ATK with BARBARIAN's powers: Berserker's ATK added
 * (`Player.berserk`, its share of the damage taken, up to its cap times ATK),
 * then Battle Trance's factor while it works (`Player.trance`). */
export function classAttack(player: Player) {
  const berserk = player.berserk ? berserkAttack(player.berserk.received, player.attack, player.berserk.cap) : 0;
  const raised = berserk ? snap(player.attack + berserk) : player.attack;
  return player.trance ? snap(raised * player.trance) : raised;
}
/** RANGER's Vendetta: the percent more ATK against `enemy`, `Player.vendetta` for each of its buffs. */
export const vendettaAttack = (player: Player, enemy: Enemy) => (player.vendetta ? snap(player.vendetta * enemyBuffs(enemy)) : 0);
export const isBoss = (enemy: Enemy) => enemy.strength === "boss" || enemy.strength === "greaterBoss";
/** The percents a fight's opening takes off a boss (ATK UP's Takedown and
 * DEF UP's Tangle) or a Greater Boss (TORCH's Greater Takedown and Greater
 * Tangle): of its max HP (`hp`) and its ATK (`attack`); null for none. */
function bossCuts(player: Player, enemy: Enemy) {
  const s = enemy.strength;
  if (s !== "boss" && s !== "greaterBoss") return null;
  const hp = Math.min(100, player.takedown?.[s] ?? 0), attack = Math.min(100, player.tangle?.[s] ?? 0);
  return hp || attack ? { hp, attack } : null;
}
/** How a fight begins: the hero (`player`) with ATK UP's Power Strike
 * charged strikes with twice its ATK (`powered`), a Dash Combo raises it by
 * its own factor (`comboAttack`), Overseer's beams by theirs (`beamAttack`), and a boss Takedown or
 * Tangle cut (`opening`) loses its share of max HP and ATK (`enemy`), at
 * least 1 HP left, before the hero's first strike. The player comes back
 * without the charge and cuts, so taking a fight through it twice changes
 * nothing more. */
export function squaredUp(player: Player, enemy: Enemy): { player: Player; enemy: Enemy; powered: boolean; opening: { takedown: boolean; tangle: boolean } | null } {
  enemy = lessened(player, enemy);
  if (!player.powerStrike && !player.comboAttack && !player.beamAttack && !player.takedown && !player.tangle) return { player, enemy, powered: false, opening: null };
  const { powerStrike, comboAttack, beamAttack, takedown: _, tangle: __, ...rest } = player, cut = bossCuts(player, enemy), full = enemy.fullHp ?? enemy.hp;
  const charged = powerStrike ? snap(rest.attack * POWER_FACTOR) : rest.attack, combined = comboAttack ? snap((charged * (100 + comboAttack)) / 100) : charged;
  return {
    player: powerStrike || comboAttack || beamAttack ? { ...rest, attack: beamAttack ? snap(combined * beamAttack) : combined } : rest,
    enemy: cut ? {
      ...enemy,
      ...(cut.hp ? { hp: Math.max(1, snap(enemy.hp - (full * cut.hp) / 100)), fullHp: full } : {}),
      ...(cut.attack ? { attack: snap((enemy.attack * (100 - cut.attack)) / 100) } : {}),
    } : enemy,
    powered: !!powerStrike,
    opening: cut ? { takedown: cut.hp > 0, tangle: cut.attack > 0 } : null,
  };
}
/** `enemy` with relics' boss ATK cut (`bossAttackCut`) taken off a boss's
 * or Greater Boss's ATK; itself otherwise. */
export const lessened = (player: Player, enemy: Enemy): Enemy =>
  player.bossAttackCut && isBoss(enemy) ? { ...enemy, attack: snap((enemy.attack * (100 - Math.min(100, player.bossAttackCut))) / 100) } : enemy;
/** Power Strike's ATK multiplier. */
export const POWER_FACTOR = 2;
/** The percent more ATK a Dash Combo gives a fight, per Combo. */
export const COMBO_PERCENT = 20;
/** The highest Combo a Dash Combo's ATK counts; the Combo itself goes on rising. */
export const COMBO_LIMIT = 50;
/** The turns without a fight that end a Dash Combo. */
export const COMBO_TURNS = 2;
/** `player` as it stands against `enemy`: its DEF and shroud raised by the
 * card trees' percents covering it (`foeDefense`, `foeShroud`, and HEART
 * DOOR's Shroud Growth, `doorShroud`), each added into one card factor, and the enemy cards' trees' Lifesteal Overheal
 * covering it added to ENEMY's (`foeStealOverheal`), and relics' share of
 * its shroud added to its DEF (`shroudGuard`); itself when none
 * does. Fights and enemy shots take the hero through it. */
export function facing(player: Player, enemy: Enemy): Player {
  const defense = foeAttack(player.foeDefense, enemy), shroud = snap(foeAttack(player.foeShroud, enemy) + (player.doorShroud ?? 0) + (player.killShroud ?? 0)), steal = foeAttack(player.foeStealOverheal, enemy);
  const guard = player.shroudGuard ? snap(((player.fullShroud ?? player.shroud ?? 0) * player.shroudGuard) / 100) : 0;
  if (!defense && !(shroud && player.shroud) && !steal && !guard) return player;
  return {
    ...player,
    ...(defense || guard ? { defense: snap((player.defense * (100 + defense)) / 100 + guard) } : {}),
    ...(shroud && player.shroud ? { shroud: snap((player.shroud * (100 + shroud)) / 100) } : {}),
    ...(steal ? { stealOverheal: snap((player.stealOverheal ?? 0) + steal) } : {}),
  };
}
/** Thorns: what each of `enemy`'s strikes costs it, the hero's Thorn Damage
 * percent of its max HP (its HP as the fight starts, or before the arrows
 * that wounded it, `fullHp`), half against a boss or Greater Boss. DEF
 * takes nothing off it. */
export function thornDamage(player: Player, enemy: Enemy) {
  const thorns = player.thorns ?? 0;
  return thorns ? snap(((enemy.fullHp ?? enemy.hp) * thorns) / (isBoss(enemy) ? 200 : 100)) : 0;
}
/** The most a parry can cut a strike's damage, in percent, whatever trains
 * or researches Parry %. */
export const PARRY_CAP = 98;
/** Parry: the percent every enemy strike's damage is cut by (Parry %, and
 * HEAL's tree's added to it), at most `PARRY_CAP`. A hero
 * with any Parry % parries every strike, so every prediction counts it. */
export const parryCut = (player: Player) => Math.min(snap((player.parry ?? 0) + (player.cardParry ?? 0)), parryCap(player));
/** The hero's Parry % cap: `PARRY_CAP`, raised by ROGUE's Phantom (`Player.parryCapUp`), never past 100. */
export const parryCap = (player: Player) => (player.parryCapUp ? Math.min(100, snap(PARRY_CAP + player.parryCapUp)) : PARRY_CAP);
/** The percent every enemy strike's damage past DEF is cut by: the parry's, then
 * Time Dilation's Damage Reduction (`Player.dilationGuard`) of what the parry
 * leaves; all of it while the hero is invincible (Angelic Guard,
 * `Player.invincible`), so every prediction counts that too. */
export function strikeCut(player: Player) {
  if (player.invincible) return 100;
  const parry = parryCut(player), guard = player.dilationGuard ?? 0;
  return guard ? snap(100 - ((100 - parry) * (100 - guard)) / 100) : parry;
}
/** What a strike on the Aether Shield costs the enemy, of the `thorn` a strike
 * on the hero would: the share Shield Thorns gives, nothing without it. */
export const shieldThorn = (player: Player, thorn: number) => snap((thorn * (player.shieldThorns ?? 0)) / 100);

/** What each enemy strike of a fight costs it in thorns, strike `k` from 0: its
 * `thorn` once the shield is down, `shieldThorn` while it stands. */
export function thornsByStrike(player: Player, enemy: Enemy, thorn: number, cut: number): (k: number) => number {
  if (!player.shield || !thorn) return () => thorn;
  const on = shieldThorn(player, thorn), thorns: number[] = [];
  let shroud = player.shroud ?? 0, shield = player.shield, attack = enemy.attack;
  return (k) => {
    while (thorns.length <= k) {
      thorns.push(shield > 0 ? on : thorn);
      const struck = struckDamage(attack, player.defense, cut), shrouded = Math.min(shroud, struck);
      shroud = snap(shroud - shrouded);
      shield = snap(Math.max(0, shield - snap(struck - shrouded)));
      attack = raisedAttack(attack);
    }
    return thorns[k]!;
  };
}

/** What an enemy strike of `attack` ATK does to the hero before the shroud
 * and Lifesteal: its ATK less DEF, multiplied by `multiplier` (an Assassin's
 * critical strike's), then cut by `cut` percent when parried. */
export function struckDamage(attack: number, defense: number, cut: number, multiplier = 1) {
  const damage = multiplied(snap(Math.max(0, attack - defense)), multiplier);
  return cut ? snap((damage * (100 - cut)) / 100) : damage;
}
/** How many times its DEF an Armored enemy has (enemies/armored.ts). */
export const ARMORED_DEF = 2;
/** What `broken` percent of Armor Break takes off `enemy`'s DEF: that share of
 * its DEF before Armored, so a higher DEF never makes a hit break more. */
export const defenseBroken = (enemy: Enemy, broken: number) => ((enemy.armored ? enemy.defense / ARMORED_DEF : enemy.defense) * broken) / 100;
/** The DEF `enemy` holds against the hero: its own, less the percent the
 * hero's equipment pierces (`pierce`), less the percent of its own Armor Break
 * has taken off (`broken`), which may take it below 0: a hit then does that
 * much more than ATK. */
export function defenseAgainst(player: Player, enemy: Enemy, broken = enemy.broken ?? 0) {
  // PALADIN's Holy Ground: a hit that ignores DEF meets none.
  if (player.ignoreDef) return 0;
  const held = player.pierce ? snap((enemy.defense * (100 - player.pierce)) / 100) : enemy.defense;
  return broken ? snap(held - defenseBroken(enemy, broken)) : held;
}
/** Whether the hero's hits wear down `enemy`'s DEF (Armor Break). They do
 * whether or not they do damage, so such an enemy can always be fought. */
export const breaksArmor = (player: Player, enemy: Enemy) => !!player.armorBreak && enemy.defense > 0;
/** The percent of its DEF `enemy` has broken after one more of the hero's hits. */
export const brokenAfter = (player: Player, enemy: Enemy, broken = enemy.broken ?? 0) => (breaksArmor(player, enemy) ? snap(broken + player.armorBreak!) : broken);
/** The hero's critical strikes: each strike is critical with `chance` percent
 * (100 or more: that many applications are certain, and the rest rolls for
 * one more), and every application adds `factor` − 1 times the strike's
 * damage past DEF, so one application multiplies it by `factor`. A critical
 * strike is then a Super Critical hit with `superCrit.chance` percent, its
 * multiplier multiplied by `superCrit.factor`. */
export type CritRule = { chance: number; factor: number; cards?: { chance: number; factor: number }; superCrit?: { chance: number; factor: number } };
/** `crit` against `enemy`: the enemy cards' trees' percents covering it
 * (`foeCritChance`, `foeCritFactor`) added to the card percents already in
 * it (`cards`, ENEMY's), as one card factor; itself when none covers it. */
export function critAgainst(crit: CritRule | undefined, player: Player, enemy: Enemy): CritRule | undefined {
  const chance = foeAttack(player.foeCritChance, enemy), factor = foeAttack(player.foeCritFactor, enemy);
  if (!crit || (!chance && !factor)) return crit;
  const had = crit.cards ?? { chance: 0, factor: 0 }, cards = { chance: snap(had.chance + chance), factor: snap(had.factor + factor) };
  return {
    ...crit,
    chance: chance ? snap((crit.chance * (100 + cards.chance)) / (100 + had.chance)) : crit.chance,
    factor: factor ? snap((crit.factor * (100 + cards.factor)) / (100 + had.factor)) : crit.factor,
    cards,
  };
}
/** What a strike with `applications` critical applications multiplies its damage past DEF by. */
export const critMultiplier = (factor: number, applications: number) => (applications ? snap(1 + applications * (factor - 1)) : 1);
/** An Assassin's critical rolls in one fight (enemies/assassin.ts): its
 * `factor`, and how many applications of it the enemy's strike number
 * `strike` (from 0) lands. Predictions leave them out, as they do the
 * hero's chance crits; only a fight played out (`bout`) rolls them. */
export type FoeCrits = { factor: number; applications: (strike: number) => number };
/** The hero's critical rolls in one fight: the `factor` and how many
 * applications strike number `strike` (from 0, the hero's own) has, and
 * what the hero's first strike's ATK is multiplied by on top (`first`:
 * ENEMY's Surprise Attack, ×2), and, with `superFactor`, which strikes that
 * land a critical hit are Super Critical (`superCrit`). */
export type Crits = { factor: number; applications: (strike: number) => number; first?: number; superFactor?: number; superCrit?: (strike: number) => boolean; chainLeft?: (strikes: number) => number; pierce?: (strike: number) => boolean };
/** `crits` with Raptor Blade's chain (equipment/powers.ts): a Super Crit of
 * its own makes the `length` strikes after it Super Crits (critical, at
 * least once), the first `carried` strikes being owed from fights before;
 * a chained strike starts no chain. `chainLeft` is what is still owed after
 * a number of strikes. */
export function chainedCrits(crits: Crits, length: number, carried: number): Crits {
  const own = crits.superCrit;
  if (!own) return crits;
  const chained: boolean[] = [], lefts: number[] = [carried];
  const upTo = (k: number) => {
    for (let i = chained.length; i <= k; i++) {
      const left = lefts[i]!, on = left > 0;
      chained.push(on);
      lefts.push(on ? left - 1 : crits.applications(i) > 0 && own(i) ? length : 0);
    }
  };
  const isChained = (k: number) => (upTo(k), chained[k]!);
  return {
    ...crits,
    applications: (k) => (isChained(k) ? Math.max(1, crits.applications(k)) : crits.applications(k)),
    superCrit: (k) => isChained(k) || own(k),
    chainLeft: (n) => (n > 0 && upTo(n - 1), lefts[n] ?? 0),
  };
}
/** Whether a strike `crit` already made critical is Super Critical, for its
 * `roll` from 0 up to 1. */
export const landsSuperCrit = (crit: CritRule, roll: number) => !!crit.superCrit && roll * 100 < crit.superCrit.chance;
/** How many applications of its critical factor `chance` percent always lands. */
export const guaranteedCrits = (chance: number) => Math.floor(chance / 100);
/** `player` striking with the applications `crit` is certain to land
 * (`hitFactor`): its own when it has none. The worst a fight can go for the hero. */
export function atWorst(player: Player, crit?: CritRule): Player {
  const k = crit ? guaranteedCrits(crit.chance) : 0;
  return k ? { ...player, hitFactor: critMultiplier(crit!.factor, k) } : player;
}
/** `damage` past DEF multiplied by a strike's damage `multiplier` (its crits'):
 * nothing past DEF stays nothing, so no crit gets ATK past a DEF it can't pass. */
export const multiplied = (damage: number, multiplier: number) => (multiplier === 1 || damage <= 0 ? damage : snap(damage * multiplier));
/** `damage` past `enemy`'s DEF (0 or less: none) as it lands: cut by the
 * percent a Shielded enemy's bubble guards it with (enemies/shielded.ts), as a
 * parry cuts the enemy's. The cut never stops a strike that gets past DEF. */
export const guarded = (damage: number, enemy: Enemy) => (enemy.guard && damage > 0 ? snap((damage * (100 - enemy.guard)) / 100) : damage);
/** What each of the hero's strikes takes off `enemy`'s HP (0 or less: none):
 * its ATK less the enemy's DEF (`broken` percent of it taken off), then
 * multiplied by `multiplier` (a critical strike's; `hitFactor` in a prediction). */
export const heroHit = (player: Player, enemy: Enemy, multiplier = player.hitFactor ?? 1, broken?: number) =>
  guarded(multiplied(snap(attackAgainst(player, enemy) - defenseAgainst(player, enemy, broken)), multiplier), enemy);
/** What the hero's strike number `k` (from 0) of a fight takes off `enemy`'s
 * HP: the same every time, unless Armor Break takes more of its DEF off before each. */
function strikeHits(player: Player, enemy: Enemy): (k: number) => number {
  if (!breaksArmor(player, enemy)) {
    const hit = heroHit(player, enemy);
    return () => hit;
  }
  const from = enemy.broken ?? 0, rate = player.armorBreak!;
  return (k) => Math.max(0, heroHit(player, enemy, undefined, snap(from + (k + 1) * rate)));
}
/** The strikes of a fight that are added up one by one when Armor Break makes
 * each different. By then its lowest rank has taken all of any enemy's DEF off, so
 * every later strike does a fixed step more than the one before. */
const BROKEN_PLAYED = 1000;
/** The strikes `hitAt` takes to deal `hp`, each hit `hitAt` of its number. */
function brokenTurns(hp: number, hitAt: (k: number) => number) {
  let left = hp;
  for (let k = 0; k < BROKEN_PLAYED; k++) {
    left = snap(left - hitAt(k));
    if (left <= 0) return k + 1;
  }
  // t strikes more deal t × hit + step × t(t − 1) / 2.
  const hit = hitAt(BROKEN_PLAYED), step = hitAt(BROKEN_PLAYED + 1) - hit;
  if (step <= 0) return BROKEN_PLAYED + Math.ceil(left / hit);
  const b = hit - step / 2;
  return BROKEN_PLAYED + Math.ceil((Math.sqrt(b * b + 2 * step * left) - b) / step);
}
/** Whether the hero's strikes can't hurt `enemy` at all (`predict`'s
 * `impervious`), without working out the rest of the fight. */
export const impervious = (player: Player, enemy: Enemy) => {
  const ready = squaredUp(player, enemy);
  return !breaksArmor(ready.player, ready.enemy) && heroHit(ready.player, ready.enemy) <= 0;
};

/** Rounds a prediction plays out one by one before estimating the rest
 * (`predict`'s `played`): the Damage Visual labels, drawn every frame, play
 * this many and extrapolate longer fights. */
export const PLAYED_ROUNDS = 50;

/** What a fight against `enemy` costs `player`. Past `played` rounds (all of
 * them unless given) the rest of the fight is estimated, not played out:
 * close, but not the exact ending a step resolves to. */
export function predict(player: Player, enemy: Enemy, played = Infinity): CombatPrediction {
  ({ player, enemy } = squaredUp(player, enemy));
  player = facing(player, enemy);
  const breaks = breaksArmor(player, enemy), hitAt = strikeHits(player, enemy), hit = hitAt(0);
  if (hit <= 0 && !breaks) {
    return {
      impervious: true,
      hit: 0,
      turns: Infinity,
      damage: Infinity,
      survivable: false,
      requiredAttack: snap(defenseAgainst(player, enemy) - attackAgainst(player, enemy) + 1),
    };
  }
  // Thorns end a fight within 200 rounds, so it is always played out; a
  // parry cuts every strike.
  // So is a fight Time Dilation slows: only the fight being taken is.
  // A Phantasm stun skips the enemy's first strikes (a Fast one's opening among them).
  const thorn = thornDamage(player, enemy), cut = strikeCut(player), opens = strikesFirst(enemy), slow = player.slowdown ?? 0, stun = enemy.stun ?? 0, fast = opens && !stun;
  if (thorn || slow) played = Infinity;
  // Snapped, so 10.2 HP against strikes of 1.02 takes 10, as it does played out.
  const { turns, strikes, thornKill } = thorn ? thornRounds(enemy.hp, hitAt, thorn, opens, thornsByStrike(player, enemy, thorn, cut), slow, stun) : { turns: breaks ? brokenTurns(enemy.hp, hitAt) : Math.ceil(snap(enemy.hp / hit)), strikes: NaN, thornKill: false };
  // The shroud takes the first of it, whichever strikes that falls on, and the shield what is left of that.
  const shroud = player.shroud ?? 0, shield = player.shield ?? 0, struck = thorn ? strikes : actsOf(Math.max(0, turns - 1 + (opens ? 1 : 0) - stun), slow);
  const shieldLeft = shield ? { shieldAfter: snap(Math.max(0, shield - Math.max(0, damageTaken(enemy.attack, player.defense, struck, played, cut) - shroud))) } : {};
  const ended = { ...(thornKill ? { thornKill: true as const } : {}), ...(fast ? { fast: true as const } : {}), ...(slow || stun ? { strikes: struck } : {}), ...shieldLeft };
  if (player.lifesteal) {
    const hpAfter = lifestealEnding(player, enemy, hitAt, played, thorn, cut);
    if (hpAfter !== null) return { impervious: false, hit, turns, damage: snap(Math.max(0, player.hp - hpAfter)), survivable: true, requiredAttack: 0, hpAfter, ...ended };
  }
  const damage = snap(Math.max(0, damageTaken(enemy.attack, player.defense, struck, played, cut) - shroud - shield));
  return {
    impervious: false,
    hit,
    turns,
    damage,
    survivable: player.hp > damage && !player.lifesteal,
    requiredAttack: 0,
    ...ended,
  };
}

/** How a fight with thorns ends, the hero's strikes each dealing `hitAt` of
 * its number and each of the enemy's costing it `thorn`, played as `bout` plays them (a
 * `fast` enemy striking first, `slow` percent Slowdown skipping some of its strikes): the hero's strikes (`turns`), the enemy's
 * (`strikes`), and whether the enemy's thorns felled it. */
function thornRounds(hp: number, hitAt: (k: number) => number, thorn: number, fast = false, thornAt: (k: number) => number = () => thorn, slow = 0, stun = 0) {
  let strikes = 0, tally = 0, skip = stun;
  const lands = () => {
    // A Phantasm stun sits out the enemy's first strikes, before Time Dilation's tally counts any.
    if (skip) {
      skip--;
      return false;
    }
    if (!slow) return true;
    const next = slowedAct(tally, slow);
    tally = next.tally;
    return next.acts;
  };
  // Thorns never take a whole enemy's HP, so the opening strike's leave it standing.
  if (fast && lands()) hp = snap(Math.max(0, hp - thornAt(strikes++)));
  for (let turns = 1; ; turns++) {
    hp = snap(Math.max(0, hp - hitAt(turns - 1)));
    if (!hp) return { turns, strikes, thornKill: false };
    if (!lands()) continue;
    hp = snap(Math.max(0, hp - thornAt(strikes++)));
    if (!hp) return { turns, strikes, thornKill: true };
  }
}

/** The HP a predicted fight costs `player`, net of Lifesteal's heals:
 * below 0 when the fight heals the hero more than it hurts. */
export const netDamage = (player: Player, r: CombatPrediction) => (r.hpAfter !== undefined ? snap(player.hp - r.hpAfter) : r.damage);

/** What each strike's damage restores of the hero's HP (Lifesteal), the
 * share of it in percent: the strike's whole damage, however little HP the
 * enemy had left. */
export const lifestealHeal = (player: Player, dealt: number) => snap((dealt * (player.lifesteal ?? 0)) / 100);
/** The most HP Lifesteal heals the hero up to: max HP, raised by ENEMY's
 * Lifesteal Overheal percent of it. */
export const stealCeiling = (player: Player) => (player.stealOverheal ? snap((player.maxHp * (100 + player.stealOverheal)) / 100) : player.maxHp);

/** The hero's HP when a fight against `enemy` ends, the hero's strikes each
 * dealing `hitAt` of its number and healing by its Lifesteal as they land (before the
 * enemy's reply, up to max HP), or null when the enemy fells it first. It
 * plays the rounds as `bout` does (a Fast enemy's opening strike healing
 * nothing), so the two end alike, and past `played` rounds estimates the
 * rest (`lifestealEstimate`). */
function lifestealEnding(player: Player, enemy: Enemy, hitAt: (k: number) => number, played = Infinity, thorn = 0, cut = 0) {
  let hp = player.hp, enemyHp = enemy.hp, attack = enemy.attack, shroud = player.shroud ?? 0, shield = player.shield ?? 0, tally = 0, skip = enemy.stun ?? 0;
  const slow = player.slowdown ?? 0;
  // The enemy's strike, unless a Phantasm stun or Time Dilation skips it, then its thorns and its ATK rising: false once the hero falls.
  const reply = () => {
    if (skip) {
      skip--;
      return true;
    }
    if (slow) {
      const next = slowedAct(tally, slow);
      tally = next.tally;
      if (!next.acts) return true;
    }
    const struck = struckDamage(attack, player.defense, cut), shrouded = Math.min(shroud, struck), rest = snap(struck - shrouded), shielded = Math.min(shield, rest), onShield = shield > 0;
    shroud = snap(shroud - shrouded);
    shield = snap(shield - shielded);
    hp = snap(Math.max(0, hp - snap(rest - shielded)));
    if (!hp) return false;
    if (thorn) enemyHp = snap(Math.max(0, enemyHp - (onShield ? shieldThorn(player, thorn) : thorn)));
    attack = raisedAttack(attack);
    return true;
  };
  if (strikesFirst(enemy) && !reply()) return null;
  for (let round = 0; ; round++) {
    const hit = hitAt(round);
    // Hits Armor Break makes rise are estimated as their average over the strikes left.
    if (round >= played && enemyHp > hit) return lifestealEstimate(player, { hp, enemyHp, attack, shroud: snap(shroud + shield) }, breaksArmor(player, enemy) ? enemyHp / brokenTurns(enemyHp, (k) => hitAt(round + k)) : hit, cut);
    enemyHp = snap(Math.max(0, enemyHp - hit));
    hp = healUpTo(hp, lifestealHeal(player, hit), stealCeiling(player));
    if (!enemyHp) return hp;
    if (!reply()) return null;
    if (!enemyHp) return hp;
  }
}

/** Attack Lore: the fewest whole points of ATK more that defeat `enemy` in
 * one hit fewer, or null when one hit does already (or none can). Taking
 * `turns − 1` hits needs each to deal at least HP / (turns − 1), so that
 * much over the enemy's DEF (more under a bubble's guard), rounded up;
 * then checked against `predict`, which snaps as the fight does. */
export function attackForFewerHits(player: Player, enemy: Enemy): number | null {
  const { impervious, turns } = predict(player, enemy);
  if (impervious || turns <= 1) return null;
  const fewer = (more: number) => predict({ ...player, attack: snap(player.attack + more) }, enemy).turns < turns;
  const each = (enemy.guard ? (enemy.hp * 100) / ((turns - 1) * (100 - enemy.guard)) : enemy.hp / (turns - 1)) / (player.hitFactor ?? 1);
  let more = Math.max(1, Math.ceil(snap(each + defenseAgainst(player, enemy) - player.attack)));
  if (breaksArmor(player, enemy)) {
    // That guess is for hits that stay the same, far off when Armor Break makes them rise.
    let low = 0;
    while (!fewer(more)) [low, more] = [more, more * 2];
    while (more - low > 1) {
      const middle = Math.floor((low + more) / 2);
      if (fewer(middle)) more = middle;
      else low = middle;
    }
    return more;
  }
  while (more > 1 && fewer(more - 1)) more--;
  while (!fewer(more)) more++;
  return more;
}

/** The enemy's ATK in the next round: after every round it rises by 1% of
 * its ATK (rounded down), and by at least 1, so no DEF holds it off forever
 * and no fight drags on without end. */
export function raisedAttack(attack: number) {
  return snap(attack + Math.max(1, Math.floor(attack / 100)));
}

/** What the enemy's strikes back cost the hero over `strikes` rounds, starting
 * at `attack` and rising each round, each cut by `cut` percent (a
 * parry). Past what any HP could survive it is
 * Infinity, so a fight with a million rounds is summed in a few thousand.
 * Past `played` strikes the rest are estimated (`estimatedDamage`). */
export function damageTaken(attack: number, defense: number, strikes: number, played = Infinity, cut = 0) {
  let damage = 0, i = 0;
  for (; i < strikes && i < played && damage <= Number.MAX_SAFE_INTEGER; i++, attack = raisedAttack(attack)) {
    damage = snap(damage + struckDamage(attack, defense, cut));
  }
  if (i < strikes && damage <= Number.MAX_SAFE_INTEGER) damage += parriedEstimate(attack, defense, strikes - i, cut);
  return damage > Number.MAX_SAFE_INTEGER ? Infinity : damage;
}

// Estimating a long fight. `raisedAttack` adds exactly 1 a round below 200
// ATK; from there it adds 1% rounded down, on average half a point short of
// 1%, so ATK − 50 grows about 1% a round. Each sum below is then a closed
// form, however long the fight. Only predictions shown (the Damage Visual
// labels) estimate; drawing may use Math freely, so these use ** and log.
const STEADY_FROM = 200;
const GROWTH = 1.01;
const ANCHOR = 50;
/** Of `n` rounds from `attack`, how many are spent below `STEADY_FROM`. */
const linearRounds = (attack: number, n: number) => Math.min(n, Math.max(0, Math.ceil(STEADY_FROM - attack)));
/** The enemy's ATK `n` rounds on from `attack`, estimated. */
export function attackAfter(attack: number, n: number) {
  const linear = linearRounds(attack, n);
  attack += linear;
  return n > linear ? (attack - ANCHOR) * GROWTH ** (n - linear) + ANCHOR : attack;
}
/** The rounds from `attack` before the enemy's ATK first exceeds `above`, estimated. */
export function roundsUntilAbove(attack: number, above: number) {
  if (attack > above) return 0;
  if (above < STEADY_FROM) return Math.floor(above - attack) + 1;
  const linear = linearRounds(attack, Infinity);
  return linear + Math.max(0, Math.ceil(Math.log((above - ANCHOR) / (attack + linear - ANCHOR)) / Math.log(GROWTH)));
}
/** The enemy's ATK summed over `n` rounds from `attack`, estimated. */
function attackSum(attack: number, n: number) {
  const linear = linearRounds(attack, n), rest = n - linear;
  const sum = linear * attack + (linear * (linear - 1)) / 2;
  return rest ? sum + ((attack + linear - ANCHOR) * (GROWTH ** rest - 1)) / (GROWTH - 1) + ANCHOR * rest : sum;
}
/** What `n` enemy strikes from `attack` cost the hero against `defense`, estimated. */
export function estimatedDamage(attack: number, defense: number, n: number) {
  const idle = roundsUntilAbove(attack, defense);
  return idle >= n ? 0 : attackSum(attackAfter(attack, idle), n - idle) - (n - idle) * defense;
}

/** `estimatedDamage` with every strike's damage cut by `cut` percent. */
export function parriedEstimate(attack: number, defense: number, n: number, cut = 0) {
  const damage = estimatedDamage(attack, defense, n);
  return cut ? (damage * (100 - cut)) / 100 : damage;
}

/** A Lifesteal fight's ending estimated from part way through it (`at`:
 * the hero's HP, the enemy's, its ATK and the shroud left, the hero to
 * strike next): while the enemy's strikes take less than a heal restores,
 * the hero's HP climbs toward max HP less the latest strike; after that it
 * only falls. Null when it falls to 0 before the enemy does. */
function lifestealEstimate(player: Player, at: { hp: number; enemyHp: number; attack: number; shroud: number }, hit: number, cut = 0) {
  // A strike cut by a parry takes f × (ATK − DEF), f the share of its damage left.
  const f = (100 - cut) / 100, strikes = Math.ceil(at.enemyHp / hit), replies = strikes - 1, defense = player.defense, top = stealCeiling(player);
  const heal = lifestealHeal(player, hit);
  const climbing = Math.min(replies, roundsUntilAbove(at.attack, defense + heal / f));
  let shroud = at.shroud;
  const absorb = (damage: number) => {
    const taken = Math.min(shroud, damage);
    shroud -= taken;
    return damage - taken;
  };
  const early = absorb(f * estimatedDamage(at.attack, defense, climbing));
  const ceiling = top - Math.max(0, f * (attackAfter(at.attack, climbing - 1) - defense));
  let hp = climbing ? Math.min(Math.max(at.hp, ceiling), at.hp + climbing * heal - early) : at.hp;
  hp -= absorb(f * estimatedDamage(attackAfter(at.attack, climbing), defense, replies - climbing)) - (replies - climbing) * heal;
  return hp <= 0 ? null : hp >= top ? snap(hp) : snap(Math.min(top, hp + heal));
}

/** How long each strike of a fight played out round by round takes: the first
 * round's two strikes take the longest, each later round is quicker, down to
 * the fastest pace. */
export const FIRST_STRIKE_MS = 250;
export const STRIKE_SPEEDUP = 0.9;
export const FASTEST_STRIKE_MS = 50;

/** How long a revival's golden fire and its "REVIVED" text last. */
export const REVIVE_MS = 1400;
/** How long the skull over a hero struck down burns: the defeat dialog
 * opens once it is over, and a revival's fire begins then. */
export const DEFEAT_MS = 2500;
/** How long a fight waits after a strike that revives the hero: the skull,
 * then the revival's fire, before its next strike (or summary round). */
export const REVIVE_PAUSE_MS = DEFEAT_MS + REVIVE_MS;
/** How long Phoenix Spark's skull in its "no" circle shows over the hero,
 * and so how long a fight waits after a strike it shrugged off. */
export const SPARK_MS = 1000;

/** One strike of a fight: who struck, for how much, when it swings (`start`
 * to `end`, in ms from the fight's start) and lands (`at`), and the HP the
 * struck side has left. Of an enemy's strike, the shroud takes what it can
 * (`shrouded`), and `damage` is what gets through to the hero. A strike
 * that would have felled the hero but revived it (`revived`) leaves it at
 * full HP. A critical strike (the hero's, or an Assassin's) carries the applications of the
 * critical factor it landed (`crit`), and one that heals the hero
 * (Lifesteal) the hero's HP after it (`heroHp`) and the HP it restored
 * (`healed`; in a summary round, what the round gave the hero net of the
 * damage it took, on whichever strike lands last). An enemy strike the hero
 * parried (`parried`, its damage cut) makes the hero give way a little as it
 * lands, and one the hero lives through costs the enemy its thorns
 * (`thorns`), leaving it `thornHp`. A hero strike that wears down the enemy's
 * DEF (Armor Break) carries the percent of it now broken (`broken`). A revival Angel Wings gave (`winged`)
 * may smite the enemy too (`smote`, Avenging Angel), ending the fight with
 * it at 0 HP (`thornHp`, as thorns that fell it leave it). A strike that
 * would have felled the hero, which no revival saved, and that Phoenix
 * Spark shrugged off (`sparked`) does nothing at all: no damage, the shroud
 * and the shield as they were. */
export type Strike = { by: "hero" | "enemy"; damage: number; retribution?: number; crit?: number; superCrit?: true; pronounced?: true; broken?: number; heroHp?: number; healed?: number; shrouded?: number; shielded?: number; shieldBroke?: true; shieldTo?: number; revived?: true; winged?: true; smote?: true; sparked?: true; miracle?: true; tranced?: true; raw?: number; parried?: true; thorns?: number; thornHp?: number; start: number; at: number; end: number; hp: number };
/** A fight's opening, before the hero's first strike: a boss's Takedown
 * (`takedown`) and Tangle (`tangle`) shown over it, its HP left `hp` from
 * `at` ms in. */
export type Opening = { at: number; hp: number; takedown: boolean; tangle: boolean };
export type Bout = { strikes: Strike[]; duration: number; opening?: Opening };
/** How long a Takedown's X takes to shrink onto the boss, and how long it,
 * and Tangle's arrow, then show before the first strike (ms). */
export const OPENING_SHRINK_MS = 150;
export const OPENING_HOLD_MS = 500;
const openingMs = (o: { takedown: boolean }) => (o.takedown ? OPENING_SHRINK_MS : 0) + OPENING_HOLD_MS;
/** Whether the enemy's strike numbered `strike` (from 0) in a fight, which
 * would fell the hero, revives it instead (the Revive skill). */
export type Revival = (strike: number) => boolean;
/** Angel Wings' charge (HEALER's power), ready for the fight: the first
 * strike that would fell the hero and that Revive and a Luck Potion don't
 * save raises it instead, to `heal` HP (Soul Healing's overheal in it),
 * and, when Avenging Angel covers the enemy's rank (`smites`), fells the
 * enemy. With Angelic Guard (`guard`) no strike of the fight hurts the hero
 * after it; with Divine Favor the Aether Shield comes back to `shield` HP,
 * when that is more than it holds. */
export type Wings = { smites: boolean; heal: number; guard?: boolean; shield?: number };
/** What else stands between the hero and a fatal blow in a fight, after
 * Revive and a Luck Potion: PALADIN's Miracle charges ready (`miracles`), each
 * ignoring one such blow, then BARBARIAN's Battle Trance, if ready
 * (`trance`): it ignores the blow, and from then on nothing of the fight hurts
 * the hero, whose ATK is multiplied by `trance.factor`. With `tally`, each
 * enemy strike carries its damage before DEF, the shroud and shields
 * (`Strike.raw`), for Berserker. */
export type Ward = { miracles?: number; trance?: { factor: number }; tally?: boolean };

/** The rounds `predict` sums up, one strike at a time: the hero strikes first
 * (a Fast enemy before it, once, enemies/fast.ts),
 * then the enemy (its ATK rising after each round, the shroud taking its
 * strikes until it is spent, its thorns costing it after each strike the
 * hero lives through), until one of them falls. Ends with the same HP as
 * the prediction (or at 0 in a fight the hero loses), unless `revives`
 * raises the hero at full HP from a strike that would fell it: the fight
 * then goes on from the next round, the enemy as it was, once the skull
 * and the revival's fire are over (`REVIVE_PAUSE_MS`). A strike that would
 * fell the hero and that no revival saves spends one of `sparks` (Phoenix
 * Spark's charges) instead, doing nothing, and the fight goes on once its
 * mark is over (`SPARK_MS`). A hero with Parry % parries every strike. */
export function bout(player: Player, enemy: Enemy, revives?: Revival, crits?: Crits, wings?: Wings, sparks = 0, foeCrits?: FoeCrits, ward?: Ward): Bout {
  const ready = squaredUp(player, enemy), powered = ready.powered;
  ({ player, enemy } = ready);
  if (!breaksArmor(player, enemy) && heroHit(player, enemy) <= 0) return { strikes: [], duration: 0 };
  player = facing(player, enemy);
  const t = ready.opening ? openingMs(ready.opening) : 0;
  const fight = play([], { player, enemy, revives, crits, powered, wings, sparks, foeCrits, ward }, { enemyHp: enemy.hp, heroHp: player.hp, shroud: player.shroud ?? 0, shield: player.shield ?? 0, attack: enemy.attack, t, ms: FIRST_STRIKE_MS, enemyStrikes: 0, heroStrikes: 0, enemyNext: strikesFirst(enemy), winged: false, sparked: 0, miracled: 0, tranced: false, broken: enemy.broken ?? 0, tally: 0, amber: enemy.amber ?? 0, stun: enemy.stun ?? 0 });
  return ready.opening ? { ...fight, opening: { at: t, hp: enemy.hp, ...ready.opening } } : fight;
}

/** Where a fight stands before its next strike: each side's HP, what is
 * left of the shroud, the enemy's ATK, when the strike swings and how long
 * it takes, the enemy's strikes so far, whose strike it is, whether
 * Angel Wings has raised the hero in it, the Phoenix Spark charges it has
 * spent, the percent of the enemy's DEF broken so far, Time Dilation's
 * tally on the enemy's strikes, and the strikes a Phantasm stun has yet to skip. */
type BoutState = { enemyHp: number; heroHp: number; shroud: number; shield: number; attack: number; t: number; ms: number; enemyStrikes: number; heroStrikes: number; enemyNext: boolean; winged: boolean; sparked: number; miracled: number; tranced: boolean; broken: number; tally: number; amber: number; stun: number };

/** A strike before it is timed. */
type Blow = Omit<Strike, "start" | "at" | "end">;

/** The two sides of a fight, and whether a strike that would fell the
 * hero revives it instead, the hero's critical strikes, whether Power
 * Strike doubles them (`powered`, already in the hero's ATK; `bout` sets it),
 * Angel Wings' charge, if ready, Phoenix Spark's charges left, and an
 * Assassin's critical strikes. */
export type Fighters = { player: Player; enemy: Enemy; revives?: Revival; crits?: Crits; powered?: boolean; wings?: Wings; sparks?: number; foeCrits?: FoeCrits; ward?: Ward };

/** Plays a fight on from `state`, after the strikes already in `strikes`. */
function play(strikes: Strike[], { player, enemy, revives, crits, powered, wings, sparks = 0, foeCrits, ward }: Fighters, state: BoutState): Bout {
  // A Battle Trance already started in this fight goes on as it began.
  if (state.tranced && ward?.trance) player = tranced(player, ward.trance.factor);
  let hit = heroHit(player, enemy);
  const breaks = breaksArmor(player, enemy), thorn = thornDamage(player, enemy), slow = player.slowdown ?? 0, s = { ...state };
  // Each strike keeps its fields in the same order: its blow, its timing, then the HP left.
  const strike = ({ hp, ...blow }: Blow) => {
    strikes.push({ ...blow, start: s.t, at: s.t + s.ms / 2, end: s.t + s.ms, hp });
    s.t += s.ms;
  };
  for (;;) {
    if (!s.enemyNext) {
      const applications = crits?.applications(s.heroStrikes) ?? 0, first = !s.heroStrikes && crits?.first ? crits.first : 1;
      const superCrit = applications > 0 && !!crits?.superCrit?.(s.heroStrikes);
      const multiplier = snap(critMultiplier(crits?.factor ?? 1, applications) * (superCrit ? crits!.superFactor! : 1) * first);
      // Armor Break takes its share of the enemy's DEF off before the hit lands.
      if (breaks) s.broken = snap(s.broken + player.armorBreak!);
      // PALADIN's Holy Ground: a hit that ignores the enemy's DEF.
      const pierced = !!crits?.pierce?.(s.heroStrikes);
      const struck = pierced ? Math.max(0, heroHit({ ...player, ignoreDef: true }, enemy, multiplier)) : breaks ? Math.max(0, heroHit(player, enemy, multiplier, s.broken)) : multiplier === 1 ? hit : heroHit(player, enemy, multiplier);
      s.heroStrikes++;
      const healed = player.lifesteal ? healUpTo(s.heroHp, lifestealHeal(player, struck), stealCeiling(player)) : s.heroHp;
      const heals = healed !== s.heroHp, gained = snap(healed - s.heroHp);
      s.heroHp = healed;
      s.enemyHp = snap(Math.max(0, s.enemyHp - struck));
      // Mirror Vault: the first strike's Retribution, after its own damage.
      const retribution = s.heroStrikes === 1 && player.retribution && s.enemyHp ? Math.min(player.retribution, s.enemyHp) : 0;
      if (retribution) s.enemyHp = snap(s.enemyHp - retribution);
      // Amber Prison: a strike that doesn't kill weakens and slows its enemy.
      if (player.amber && s.enemyHp) s.amber = Math.min(AMBER_MOST, snap(s.amber + player.amber));
      strike({ by: "hero", damage: retribution ? snap(struck + retribution) : struck, ...(retribution ? { retribution } : {}), ...(applications ? { crit: applications } : {}), ...(superCrit ? { superCrit: true as const } : {}), ...(first !== 1 || powered ? { pronounced: true as const } : {}), ...(breaks ? { broken: s.broken } : {}), ...(heals ? { heroHp: healed, healed: gained } : {}), hp: s.enemyHp });
      if (!s.enemyHp) break;
    }
    s.enemyNext = false;
    // A Phantasm stun skips the enemy's strike while it lasts, a Fast one's opening too.
    if (s.stun) {
      s.stun--;
      continue;
    }
    // Time Dilation's field may skip the enemy's strike: the hero's next comes on (Amber Prison's slowing too).
    const slowed = togetherSlow(slow, s.amber);
    if (slowed) {
      const next = slowedAct(s.tally, slowed);
      s.tally = next.tally;
      if (!next.acts) continue;
    }
    const blow = enemyBlow(s, player, thorn, revives, wings, sparks, foeCrits, ward);
    strike(blow);
    // Battle Trance: the rest of the fight, nothing hurts the hero, whose ATK rises.
    if (blow.tranced) {
      player = tranced(player, ward!.trance!.factor);
      hit = heroHit(player, enemy);
    }
    if (blow.revived) s.t += REVIVE_PAUSE_MS;
    if (blow.sparked) s.t += SPARK_MS;
    if (!s.heroHp || !s.enemyHp) break;
    s.attack = raisedAttack(s.attack);
    s.ms = Math.max(FASTEST_STRIKE_MS, s.ms * STRIKE_SPEEDUP);
  }
  return { strikes, duration: s.t };
}

/** The enemy strikes the hero in `s`: a parried strike's damage is cut, the
 * shroud takes what it can, the rest comes off the hero's HP, and a strike
 * that would fell the hero may revive it at full HP (Revive, or else Angel
 * Wings, once, which may smite the enemy), or failing those, while the
 * fight has spent fewer than `sparks`, Phoenix Spark shrugs it off: it does
 * nothing at all. A strike the hero lives through costs the enemy `thorn` HP.
 * An Assassin's critical strike (`foeCrits`) multiplies its damage past DEF
 * first, so the shroud takes what it can of the whole of it. */
function enemyBlow(s: BoutState, player: Player, thorn: number, revives?: Revival, wings?: Wings, sparks = 0, foeCrits?: FoeCrits, ward?: Ward): Blow {
  // Angelic Guard: once Angel Wings has raised the hero, nothing more of the fight hurts it.
  const cut = s.winged && wings?.guard ? 100 : strikeCut(player), parried = parryCut(player) > 0, applications = foeCrits?.applications(s.enemyStrikes) ?? 0, crit = applications ? { crit: applications } : {};
  // Amber Prison weakens its blows.
  const weakened = s.amber ? snap((s.attack * (100 - s.amber)) / 100) : s.attack, multiplier = critMultiplier(foeCrits?.factor ?? 1, applications);
  const struck = struckDamage(weakened, player.defense, cut, multiplier), shrouded = Math.min(s.shroud, struck), rest = snap(struck - shrouded);
  // Berserker counts the blow as it comes, before DEF, the shroud and shields.
  const raw = ward?.tally ? { raw: multiplied(weakened, multiplier) } : {};
  // What gets past the shroud comes off the Aether Shield first.
  const onShield = s.shield > 0, shielded = Math.min(s.shield, rest), taken = snap(rest - shielded);
  // PALADIN's Miracle, then BARBARIAN's Battle Trance, ignore a blow that would
  // fell the hero once Revive's roll and a Luck Potion have failed, before Angel Wings.
  const fatal = taken >= s.heroHp && !player.lucky && !revives?.(s.enemyStrikes);
  const miracle = fatal && s.miracled < (ward?.miracles ?? 0), trance = fatal && !miracle && !!ward?.trance && !s.tranced;
  if (miracle || trance) {
    if (miracle) s.miracled++;
    else s.tranced = true;
    s.enemyStrikes++;
    const thorns = thorn && s.enemyHp ? (onShield ? shieldThorn(player, thorn) : thorn) : 0;
    if (thorns) s.enemyHp = snap(Math.max(0, s.enemyHp - thorns));
    return { by: "enemy", damage: 0, ...crit, ...raw, ...(miracle ? { miracle: true as const } : { tranced: true as const }), ...(parried ? { parried: true as const } : {}), ...(thorns ? { thorns, thornHp: s.enemyHp } : {}), hp: s.heroHp };
  }
  // Phoenix Spark, once Revive's roll, a Luck Potion and Angel Wings have failed.
  if (taken >= s.heroHp && s.sparked < sparks && !player.lucky && !(wings && !s.winged) && !revives?.(s.enemyStrikes)) {
    s.sparked++;
    s.enemyStrikes++;
    const thorns = thorn && s.enemyHp ? (onShield ? shieldThorn(player, thorn) : thorn) : 0;
    if (thorns) s.enemyHp = snap(Math.max(0, s.enemyHp - thorns));
    return { by: "enemy", damage: 0, ...crit, ...raw, sparked: true, ...(parried ? { parried: true as const } : {}), ...(thorns ? { thorns, thornHp: s.enemyHp } : {}), hp: s.heroHp };
  }
  s.shroud = snap(s.shroud - shrouded);
  s.shield = snap(s.shield - shielded);
  const broke = onShield && !s.shield;
  s.heroHp = snap(Math.max(0, s.heroHp - taken));
  const rolled = !s.heroHp && !!revives?.(s.enemyStrikes);
  // A Luck Potion (HEALER's Tap) leaves the hero standing at 1 HP, Angel Wings unspent.
  const lucky = !s.heroHp && !rolled && !!player.lucky;
  if (lucky) s.heroHp = 1;
  const winged = !s.heroHp && !rolled && !!wings && !s.winged, revived = rolled || winged;
  if (rolled) s.heroHp = player.reviveOverheal ? snap((player.maxHp * (100 + player.reviveOverheal)) / 100) : player.maxHp;
  // Divine Favor brings the Aether Shield back as Angel Wings raises the hero (`shieldTo`).
  let shieldTo: number | undefined;
  if (winged) {
    s.heroHp = Math.max(1, wings!.heal);
    s.winged = true;
    if (wings!.shield !== undefined && wings!.shield > s.shield) s.shield = shieldTo = wings!.shield;
  }
  const smote = winged && wings!.smites;
  if (smote) s.enemyHp = 0;
  s.enemyStrikes++;
  const thorns = thorn && s.heroHp && s.enemyHp ? (onShield ? shieldThorn(player, thorn) : thorn) : 0;
  if (thorns) s.enemyHp = snap(Math.max(0, s.enemyHp - thorns));
  return { by: "enemy", damage: taken, ...crit, ...raw, ...(shrouded ? { shrouded } : {}), ...(shielded ? { shielded } : {}), ...(broke ? { shieldBroke: true as const } : {}), ...(shieldTo !== undefined ? { shieldTo } : {}), ...(revived ? { revived: true as const } : {}), ...(winged ? { winged: true as const } : {}), ...(parried ? { parried: true as const } : {}), ...(thorns ? { thorns, thornHp: s.enemyHp } : {}), ...(smote ? { smote: true as const, thornHp: 0 } : {}), hp: s.heroHp };
}

/** The fight played on with the hero's stats changed mid-fight (training
 * bought in a run): the strikes before `from` stand as they were, and from
 * strike `from` on the hero fights as `player`, whose `hp` and `shroud`
 * are what the hero has left at that point. */
export function resume(fight: Bout, from: number, fighters: Fighters): Bout {
  // The shroud given is what is left of the one the fight began with
  // (already raised against this enemy), so only DEF is raised again.
  const ready = squaredUp(fighters.player, fighters.enemy), enemy = ready.enemy, opening = fight.opening ? { opening: fight.opening } : {};
  const player = { ...ready.player, defense: facing({ ...ready.player, shroud: 0 }, enemy).defense };
  fighters = { ...fighters, player, enemy, powered: ready.powered };
  const kept = fight.strikes.slice(0, from), next = fight.strikes[from];
  if (!next) return { strikes: kept, duration: fight.duration, ...opening };
  let enemyHp = enemy.hp, attack = enemy.attack, ms = FIRST_STRIKE_MS, enemyStrikes = 0, heroStrikes = 0, broken = enemy.broken ?? 0, amber = enemy.amber ?? 0;
  for (const s of kept) {
    if (s.by === "hero") {
      enemyHp = s.hp;
      heroStrikes++;
      if (player.amber && s.hp) amber = Math.min(AMBER_MOST, snap(amber + player.amber));
      if (s.broken !== undefined) broken = s.broken;
      continue;
    }
    enemyStrikes++;
    if (s.thornHp !== undefined) enemyHp = s.thornHp;
    attack = raisedAttack(attack);
    ms = Math.max(FASTEST_STRIKE_MS, ms * STRIKE_SPEEDUP);
  }
  const winged = kept.some((s) => s.winged), sparked = kept.filter((s) => s.sparked).length, miracled = kept.filter((s) => s.miracle).length, tranced = kept.some((s) => s.tranced);
  // The chances the enemy has had to strike: one after each hero strike and a Fast enemy's opening, less the one about to come.
  const opened = heroStrikes + (strikesFirst(enemy) ? 1 : 0) - (next.by === "enemy" ? 1 : 0), stun = Math.max(0, (enemy.stun ?? 0) - opened), chances = Math.max(0, opened - (enemy.stun ?? 0));
  const state = { enemyHp, heroHp: player.hp, shroud: player.shroud ?? 0, shield: player.shield ?? 0, attack, t: next.start, ms, enemyStrikes, heroStrikes, enemyNext: next.by === "enemy", winged, sparked, miracled, tranced, broken, tally: tallyAfter(chances, togetherSlow(player.slowdown ?? 0, amber)), amber, stun };
  return { ...play(kept, fighters, state), ...opening };
}

/** A fight settled at once (Animate fights off), shown as summary rounds:
 * each holds the hero's strikes as one strike and the enemy's as another,
 * landing together. A revival ends a round, and the next begins `gap` ms
 * later, once its skull and fire are over. */
export function summarize(fight: Bout, gap: number): Bout {
  const strikes: Strike[] = [];
  let t = 0, round: Round = {};
  for (const s of fight.strikes) {
    round = withStrike(round, s, t);
    if (s.by === "hero" || !s.revived) continue;
    strikes.push(...roundStrikes(round));
    round = {};
    t += gap;
  }
  strikes.push(...roundStrikes(round));
  return { strikes, duration: strikes.at(-1)?.at ?? 0 };
}

/** A summary round so far: the hero's strikes as one, the enemy's as another. */
type Round = { hero?: Strike; enemy?: Strike };
const roundStrikes = ({ hero, enemy }: Round): Strike[] => {
  const heal = hero?.healed ?? 0;
  if (!hero || !heal) return [hero, enemy].filter((s): s is Strike => !!s);
  // What the hero healed (Lifesteal) folds into what it took, so a round
  // shows its net: the loss, or, when the heals outdid it, the gain, which
  // rides on the round's last strike.
  const taken = enemy?.damage ?? 0, { healed: _, ...plain } = hero;
  if (heal <= taken) return [plain, { ...enemy!, damage: snap(taken - heal) }];
  const net = snap(heal - taken);
  return enemy ? [plain, { ...enemy, damage: 0, healed: net }] : [{ ...hero, healed: net }];
};

/** `round` with strike `s` added to its side's, landing at `t`. */
function withStrike(round: Round, s: Strike, t: number): Round {
  const at = { start: t, at: t, end: t };
  if (s.by === "hero") {
    const crit = (round.hero?.crit ?? 0) + (s.crit ?? 0);
    // A heal comes after the enemy's strikes already in the round, so the HP the round ends on is the healed one.
    const healed = snap((round.hero?.healed ?? 0) + (s.healed ?? 0));
    const heroHp = s.heroHp ?? round.hero?.heroHp, enemy = s.heroHp !== undefined && round.enemy ? { ...round.enemy, hp: s.heroHp } : round.enemy;
    return { ...round, ...(enemy ? { enemy } : {}), hero: { by: "hero", damage: snap((round.hero?.damage ?? 0) + s.damage), ...(crit ? { crit } : {}), ...(round.hero?.superCrit || s.superCrit ? { superCrit: true as const } : {}), ...(s.broken ? { broken: s.broken } : {}), ...(heroHp !== undefined ? { heroHp } : {}), ...(healed ? { healed } : {}), hp: s.hp, ...at } };
  }
  // A summary round shows no parries, only the damage they left, and the enemy's crits as the hero's.
  const prev = round.enemy, crit = (prev?.crit ?? 0) + (s.crit ?? 0), shrouded = snap((prev?.shrouded ?? 0) + (s.shrouded ?? 0)), shielded = snap((prev?.shielded ?? 0) + (s.shielded ?? 0)), thorns = snap((prev?.thorns ?? 0) + (s.thorns ?? 0)), thornHp = s.thornHp ?? prev?.thornHp;
  return { ...round, enemy: { by: "enemy", damage: snap((prev?.damage ?? 0) + s.damage), ...(crit ? { crit } : {}), ...(shrouded ? { shrouded } : {}), ...(shielded ? { shielded } : {}), ...(prev?.shieldBroke || s.shieldBroke ? { shieldBroke: true as const } : {}), ...(s.revived ? { revived: true as const } : {}), ...(s.winged ? { winged: true as const } : {}), ...(s.smote ? { smote: true as const } : {}), ...(prev?.sparked || s.sparked ? { sparked: true as const } : {}), ...(thorns ? { thorns, thornHp } : {}), hp: s.hp, ...at } };
}

/** The hero's HP once the fight is over, from `hp` at its start. */
export const heroHpAfter = (fight: Bout, hp: number) => heroHpDuring(fight, hp, Infinity);
/** When each of the fight's revivals lands (its skull rising, its fire
 * following `DEFEAT_MS` later), in ms from its start. */
export const revivals = (fight: Bout) => fight.strikes.filter((s) => s.revived).map((s) => s.at);
/** When each strike Phoenix Spark shrugged off lands, in ms from the fight's start. */
/** `player` in a Battle Trance: its ATK multiplied by `factor`, no strike hurting it. */
const tranced = (player: Player, factor: number): Player => ({ ...player, trance: snap((player.trance ?? 1) * factor), invincible: true });
/** The Miracle charges `fight` spent, and whether a Battle Trance began in it. */
export const miracles = (fight: Bout) => fight.strikes.filter((s) => s.miracle).length;
export const trancedIn = (fight: Bout) => fight.strikes.some((s) => s.tranced);
/** The damage the enemy's strikes in `fight` dealt before DEF, the shroud and shields (Berserker's tally). */
export const rawTaken = (fight: Bout) => snap(fight.strikes.reduce((sum, s) => (s.raw ? sum + s.raw : sum), 0));
export const sparkings = (fight: Bout) => fight.strikes.filter((s) => s.sparked).map((s) => s.at);

/** The shield left `elapsed` ms into a fight that began with `shield` of it. */
export function shieldDuring(fight: Bout, shield: number, elapsed: number) {
  for (const s of fight.strikes) {
    if (s.at > elapsed) continue;
    if (s.shielded) shield = snap(shield - s.shielded);
    // Divine Favor brought it back as Angel Wings raised the hero.
    if (s.shieldTo !== undefined) shield = s.shieldTo;
  }
  return shield;
}

/** The hero's HP `elapsed` ms into a fight that began at `hp`: none while
 * the skull of a strike that revives it burns. */
export function heroHpDuring(fight: Bout, hp: number, elapsed: number) {
  for (const s of fight.strikes) {
    if (s.at > elapsed) continue;
    if (s.by === "enemy") hp = s.revived && elapsed < s.at + DEFEAT_MS ? 0 : s.hp;
    else if (s.heroHp !== undefined) hp = s.heroHp;
  }
  return hp;
}
