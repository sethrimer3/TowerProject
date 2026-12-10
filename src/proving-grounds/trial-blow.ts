/** The hero's melee blow in a Proving Grounds trial, struck as a run's fight
 * strikes (docs/agents/proving-grounds.md): the trial's own ATK (Battle
 * Trance, Overseer's beams, Shock Multiplier, the worn Uniques, the Warden's
 * Ember) raised by what the run's strike adds (the boss ATK percent, the enemy
 * cards' percents, Vendetta), less the foe's DEF as Piercing and Armor Break
 * leave it, then multiplied by its critical hit: Crit %, Crit x, the cards'
 * and enemy cards' crit percents, Super Crits and Raptor Blade's chain of them,
 * and Holy Ground's chance to ignore DEF. Lifesteal heals by what it deals.
 * A fight's openers come with the first blow at each foe (`TrialState.met`):
 * Backstab, Takedown and Tangle on the boss; a charged Power Strike doubles
 * the next blow, and Berserker adds ATK from the damage taken.
 * Every foe's blow back is cut as a run's strike is (`blowTaken`: Amber Prison,
 * Tangle, Parry and Time Dilation's Damage Reduction) and costs the foe its
 * Thorns; trial bosses are immune to them. A Bomb (`trialBomb`) lands as an arrow does.
 * `TrialSession.sync` fills `TrialState.melee` from its Game; without it (a
 * test's bare attempt) a blow is the trial's ATK less DEF. */
import type { Player } from "../entities.ts";
import type { Spot } from "./arena.ts";
import {
  breaksArmor, critAgainst, facing, healUpTo, POWER_FACTOR, stealCeiling, critMultiplier, guaranteedCrits, heroHit, landsSuperCrit, lifestealHeal, strikeCut, thornDamage, type CritRule,
} from "../combat.ts";
import { snap } from "../exact.ts";
import { tileRandom } from "../random.ts";
import { amberCut, heroAttackOn, keyHash, meleeAttackOn } from "./trial-spells.ts";
import { arrowFoeAt, arrowHit } from "./trial-arrows.ts";
import { foeAt } from "./trial-arcana.ts";
import type { TrialState } from "./trial.ts";

/** What the hero strikes with in a trial, as its session's Game gives it
 * (`Game.striker`, `Game.crit`, `Game.holyPierce`): never saved. `chain` is
 * Raptor Blade's: the strikes a Super Crit makes Super Crits after it;
 * `backstab`, ROGUE's Backstab points on the first blow at each foe; `powerStrike`,
 * ATK UP's chance an ATK shard charges Power Strike. */
export type TrialMelee = { hero: Player; crit?: CritRule; chain?: number; holyPierce?: number; backstab?: number; powerStrike?: number };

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
  const m = s.melee, foe = arrowFoeAt(s, at.x, at.y);
  // ATK UP's Power Strike: a charged blow strikes with twice the ATK.
  const powered = !!s.powerStrike;
  delete s.powerStrike;
  const attack = snap(meleeAttackOn(s, at, key) * ember * (powered ? POWER_FACTOR : 1));
  if (!m || !foe) return attack - (foe?.enemy.defense ?? 0);
  // A fight's openers come with the hero's first blow on each foe.
  const first = !s.met?.includes(key);
  if (first) (s.met ??= []).push(key);
  // The trial's ATK already holds Battle Trance, the beams and Shock Multiplier.
  const { shock: _a, trance: _b, berserk: _c, hitFactor: _d, powerStrike: _e, comboAttack: _f, beamAttack: _g, takedown, tangle, retribution: _j, amber: _k, ...rest } = m.hero;
  // BARBARIAN's Berserker: ATK from the damage struck at the hero this attempt.
  const cap = s.guard?.berserk ?? 0;
  const player: Player = { ...rest, x: s.player.x, y: s.player.y, hp: s.player.hp, maxHp: s.player.maxHp, defense: s.player.defense, attack, ...(cap && s.received ? { berserk: { received: s.received, cap } } : {}) };
  const enemy = foe.enemy;
  // ROGUE's Backstab adds its points to the first blow's crit chance, on a hero without crits trained at the plain factor.
  const backstab = first ? (m.backstab ?? 0) : 0, own = critAgainst(m.crit, player, enemy);
  const rule = own ? (backstab ? { ...own, chance: snap(own.chance + backstab) } : own) : backstab ? { chance: backstab, factor: 2 } : undefined;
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
  const struck = pierced ? heroHit({ ...player, ignoreDef: true }, enemy, multiplier) : heroHit(player, enemy, multiplier, broken);
  // ATK UP's Takedown takes its share of the boss's full HP as the first blow lands, at least 1 HP left; DEF UP's Tangle cuts its blows from then on.
  const opening = first && key === "boss" ? { takedown: Math.min(100, takedown?.boss ?? 0), tangle: Math.min(100, tangle?.boss ?? 0) } : undefined;
  if (opening?.tangle) s.tangled = opening.tangle;
  const cut = opening?.takedown ? Math.max(0, Math.min(snap(foe.enemy.hp - 1 - Math.max(0, struck)), snap((foe.full * opening.takedown) / 100))) : 0;
  const damage = cut ? snap(Math.max(0, struck) + cut) : struck;
  // Lifesteal heals by what the blow deals, up to its Overheal ceiling against this foe, as a run's.
  if (player.lifesteal && damage > 0) s.player.hp = healUpTo(s.player.hp, lifestealHeal(player, damage), stealCeiling(facing(player, enemy)));
  if (applications) s.blow = { to: { x: at.x, y: at.y }, crit: applications, ...(superCrit ? { superCrit: true as const } : {}) };
  return damage;
}

const POWER_SALT = 0x9f0e3;
const BOMB_SALT = 0xb0b3e;
const BOMB_SUPER_SALT = 0xb5c1e;

/** A Bomb thrown at the foe at `at`, as a run's (`Game.bombStrike`): the
 * hero's ATK on it (Overseer's beams, Shock Multiplier), times the gifts'
 * Provisions factor (`more`), critical and Super Critical by rolls fixed for
 * the attempt and Bomb, its DEF no help; it lands as an arrow does
 * (`arrowHit`: the boss answers it as a strike, never striking back).
 * Keeps it on `s.bombed` for the board; returns the status's line. */
export function trialBomb(s: TrialState, at: Spot, more: number) {
  const foe = arrowFoeAt(s, at.x, at.y), struck = foeAt(s, at.x, at.y);
  if (!foe || !struck) return "";
  const m = s.melee, attack = snap(heroAttackOn(s, at, struck.key) * more);
  const player: Player = { ...(m?.hero ?? { x: 0, y: 0, hp: 1, maxHp: 1, defense: 0, keys: { yellow: 0, blue: 0, red: 0 } }), attack };
  const crit = critAgainst(m?.crit, player, foe.enemy), rolls = (s.seed ^ BOMB_SALT ^ Math.imul(s.supplies?.bomb ?? 0, 0x85ebca6b)) | 0;
  let applications = 0, superCrit = false;
  if (crit) {
    const sure = guaranteedCrits(crit.chance), rest = snap(crit.chance - 100 * sure);
    applications = sure + (tileRandom(at.x, at.y, rolls) * 100 < rest ? 1 : 0);
    superCrit = applications > 0 && landsSuperCrit(crit, tileRandom(at.x, at.y, (rolls ^ BOMB_SUPER_SALT) | 0));
  }
  const damage = Math.max(1, Math.round(snap(attack * critMultiplier(crit?.factor ?? 1, applications) * (superCrit ? crit!.superCrit!.factor : 1))));
  s.bombed = { to: { x: at.x, y: at.y }, damage, crit: applications, ...(superCrit ? { superCrit: true as const } : {}) };
  const line = arrowHit(s, at, damage);
  return line.replace(/^An arrow/, "A Bomb");
}
/** ATK UP's Power Strike: the ATK shard just taken at (x, y) may charge the
 * hero's next blow, by a roll fixed for the attempt and tile. Returns whether it did. */
export function chargePowerStrike(s: TrialState, x: number, y: number) {
  const chance = s.melee?.powerStrike ?? 0;
  if (s.powerStrike || !chance || tileRandom(x, y, (s.seed ^ POWER_SALT ^ Math.imul(s.steps + 1, 0x85ebca6b)) | 0) * 100 >= chance) return false;
  s.powerStrike = true;
  return true;
}

/** The blow of `damage` the foe `key` strikes the hero with, as it lands: less
 * Amber Prison's cut, then the hero's Parry and Time Dilation's Damage
 * Reduction (all of it while invincible), at least 1 unless all of it is cut.
 * Tangle cuts the boss's first. Each blow but the boss's costs the foe its
 * Thorns (`s.thorned`, dealt once the turn's encounter has played,
 * `thornsTurn` in trial-arcana.ts): trial bosses are immune to Thorns. */
export function blowTaken(s: TrialState, key: string, damage: number) {
  const ambered = amberCut(s, key, damage), hero = s.melee?.hero;
  // DEF UP's Tangle on the boss's blows.
  const tangled = key === "boss" && s.tangled && ambered > 0 ? Math.max(1, Math.round((ambered * (100 - s.tangled)) / 100)) : ambered;
  if (!hero) return tangled;
  const cut = strikeCut(hero), taken = !cut || tangled <= 0 ? tangled : cut >= 100 ? 0 : Math.max(1, Math.round((tangled * (100 - cut)) / 100));
  // Thorns: every foe but the boss, which a trial makes immune.
  if (hero.thorns && key !== "boss") (s.thorned ??= []).push(key);
  return taken;
}

/** Thorns on the foe `key` (never the boss) with `hp` left of `full`: the hero's Thorn Damage percent of its full HP. */
export const thornsOn = (s: TrialState, key: string, hp: number, full: number) =>
  thornDamage({ ...s.melee!.hero }, { name: key, hp, fullHp: full, attack: 0, defense: 0, tier: 1, strength: "normal" });
