/** The hero's melee blow in a Proving Grounds trial, struck as a run's fight
 * strikes (docs/agents/proving-grounds.md): the trial's own ATK (Battle
 * Trance, Overseer's beams, Shock Multiplier, the worn Uniques, the Warden's
 * Ember) raised by what the run's strike adds (the boss ATK percent, the enemy
 * cards' percents, Vendetta), less the foe's DEF as Piercing and Armor Break
 * leave it, then multiplied by its critical hit: Crit %, Crit x, the cards'
 * and enemy cards' crit percents, Super Crits and Raptor Blade's chain of them,
 * and Holy Ground's chance to ignore DEF. Lifesteal heals by what it deals.
 * Every foe's blow back is cut as a run's strike is (`blowTaken`: Amber Prison,
 * Parry and Time Dilation's Damage Reduction) and costs the foe its Thorns.
 * `TrialSession.sync` fills `TrialState.melee` from its Game; without it (a
 * test's bare attempt) a blow is the trial's ATK less DEF. */
import type { Player } from "../entities.ts";
import type { Spot } from "./arena.ts";
import {
  breaksArmor, critAgainst, critMultiplier, guaranteedCrits, heroHit, landsSuperCrit, lifestealHeal, strikeCut, thornDamage, type CritRule,
} from "../combat.ts";
import { snap } from "../exact.ts";
import { tileRandom } from "../random.ts";
import { amberCut, keyHash, meleeAttackOn } from "./trial-spells.ts";
import { arrowFoeAt } from "./trial-arrows.ts";
import type { TrialState } from "./trial.ts";

/** What the hero strikes with in a trial, as its session's Game gives it
 * (`Game.striker`, `Game.crit`, `Game.holyPierce`): never saved. `chain` is
 * Raptor Blade's: the strikes a Super Crit makes Super Crits after it. */
export type TrialMelee = { hero: Player; crit?: CritRule; chain?: number; holyPierce?: number };

/** A critical blow, for the board's number: where it struck, its applications, and whether it was Super Critical. */
export type TrialBlow = { to: Spot; crit: number; superCrit?: true };

const CRIT_SALT = 0x3c71b;
const SUPER_SALT = 0x5e9c7;
const PIERCE_SALT = 0x91e7c;

/** A roll from 0 up to 1 for the blow of the attempt's turn on the foe `key`, by `salt`: fixed, so a reload strikes the same. */
const roll = (s: TrialState, key: string, salt: number) => tileRandom(s.steps, keyHash(key), (s.seed ^ salt) | 0);

/** The hero's blow on the foe `key` standing at `at`, before the worn Uniques'
 * marks (`meleeLanded`): its damage past DEF, crits and all (0 or less: none),
 * `ember` multiplying its ATK. Rolls its crit, Super Crit and Holy Ground,
 * spends or starts Raptor Blade's chain, takes Armor Break's share of the foe's
 * DEF and heals the hero by its Lifesteal. Keeps a critical blow on `s.blow` for the board. */
export function trialBlow(s: TrialState, at: Spot, key: string, ember = 1) {
  const attack = snap(meleeAttackOn(s, at, key) * ember), foe = arrowFoeAt(s, at.x, at.y), m = s.melee;
  if (!m || !foe) return attack - (foe?.enemy.defense ?? 0);
  // The trial's ATK already holds Battle Trance, the beams and Shock Multiplier; a fight's openings don't come into a single blow.
  const { shock: _a, trance: _b, berserk: _c, hitFactor: _d, powerStrike: _e, comboAttack: _f, beamAttack: _g, takedown: _h, tangle: _i, retribution: _j, amber: _k, ...rest } = m.hero;
  const player: Player = { ...rest, x: s.player.x, y: s.player.y, hp: s.player.hp, maxHp: s.player.maxHp, defense: s.player.defense, attack };
  const enemy = foe.enemy;
  const rule = critAgainst(m.crit, player, enemy);
  let applications = 0, superCrit = false;
  if (rule) {
    const sure = guaranteedCrits(rule.chance), rest = snap(rule.chance - 100 * sure);
    applications = sure + (roll(s, key, CRIT_SALT) * 100 < rest ? 1 : 0);
    if (rule.superCrit && (s.chain ?? 0) > 0) {
      // Raptor Blade: a Super Crit owed from before, critical at least once; it starts no chain.
      applications = Math.max(1, applications);
      superCrit = true;
      if (s.chain! > 1) s.chain!--;
      else delete s.chain;
    } else if (applications > 0 && landsSuperCrit(rule, roll(s, key, SUPER_SALT))) {
      superCrit = true;
      if (m.chain) s.chain = m.chain;
    }
  }
  const multiplier = snap(critMultiplier(rule?.factor ?? 1, applications) * (superCrit ? rule!.superCrit!.factor : 1));
  let broken = s.broken?.[key] ?? 0;
  if (breaksArmor(player, enemy)) {
    broken = snap(broken + player.armorBreak!);
    (s.broken ??= {})[key] = broken;
  }
  // PALADIN's Holy Ground: a blow that ignores the foe's DEF.
  const pierced = !!m.holyPierce && roll(s, key, PIERCE_SALT) * 100 < m.holyPierce;
  const damage = pierced ? heroHit({ ...player, ignoreDef: true }, enemy, multiplier) : heroHit(player, enemy, multiplier, broken);
  // Lifesteal heals by what the blow deals, within max HP, as an arrow's does.
  if (player.lifesteal && damage > 0) s.player.hp = Math.min(s.player.maxHp, Math.max(s.player.hp, snap(s.player.hp + lifestealHeal(player, damage))));
  if (applications) s.blow = { to: { x: at.x, y: at.y }, crit: applications, ...(superCrit ? { superCrit: true as const } : {}) };
  return damage;
}

/** The blow of `damage` the foe `key` strikes the hero with, as it lands: less
 * Amber Prison's cut, then the hero's Parry and Time Dilation's Damage
 * Reduction (all of it while invincible), at least 1 unless all of it is cut.
 * Each blow costs the foe its Thorns (`s.thorned`, dealt once the turn's
 * encounter has played, `thornsTurn` in trial-arcana.ts). */
export function blowTaken(s: TrialState, key: string, damage: number) {
  const ambered = amberCut(s, key, damage), hero = s.melee?.hero;
  if (!hero) return ambered;
  const cut = strikeCut(hero), taken = !cut || ambered <= 0 ? ambered : cut >= 100 ? 0 : Math.max(1, Math.round((ambered * (100 - cut)) / 100));
  if (hero.thorns) (s.thorned ??= []).push(key);
  return taken;
}

/** Thorns on the foe `key` with `hp` left of `full`: the hero's Thorn Damage percent of its full HP, half on the boss. */
export const thornsOn = (s: TrialState, key: string, hp: number, full: number) =>
  thornDamage({ ...s.melee!.hero }, { name: key, hp, fullHp: full, attack: 0, defense: 0, tier: 1, strength: key === "boss" ? "boss" : "normal" });
