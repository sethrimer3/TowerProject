import { snap } from "./exact.ts";
import { CRATE_FOOD } from "./crates.ts";
import { atWorst, critAgainst, healUpTo, predict, type CombatPrediction, type CritRule } from "./combat.ts";
import { doorCost, doorDiscount, doorKeyScale, doorRule, drainsHp, goldLocked, keyNeed, woodToll, type DoorDiscounts } from "./doors.ts";
import type { Player, Tile, KeyColor } from "./entities.ts";

/** What stepping onto each pickup grants. The single source for the move
 * itself, route previews, the inspect panel, and Automove's planning. */
export const POTION_HEAL = 35;
/** What an ATK or DEF shard raises its stat by in the first tier; a later
 * tier's shards carry their own `amount` (`tierShard`). */
export const SHARD = 1;
/** What the ATK or DEF shard `tile` raises its stat by. */
export const shardGain = (tile: Tile) => tile.amount ?? SHARD;
/** The HP a Heart Door leaves the hero. */
export const HEART_DOOR_HP = 1;

export type StepBlocked =
  | { blocked: "wall" }
  | { blocked: "locked" }
  | { blocked: "impervious"; combat: CombatPrediction };
export type StepEffect = {
  blocked?: undefined;
  /** The player after the step's fight, door, or pickup. Always a fresh
   * object (keys included), so resolving never mutates the input. A lethal
   * fight leaves hp at 0; check `combat.survivable`. */
  player: Player;
  /** Enemies only. */
  combat: CombatPrediction | null;
  /** Doors only: the keys the door consumes (empty for Heart Doors). */
  keysSpent: KeyColor[];
  /** Potions, doors and keys: HP actually restored (a potion's capped at
   * max HP, or above it by Overheal; a door's DOOR's Door Heal, at max HP;
   * a key's KEY's Key Heal and Key Overheal). */
  healed: number;
  /** Doors and keys: how much of a key each key colour took or gave, when
   * a badge's scale or a held key card's bonus made it other than 1. */
  keyAmount?: number;
  /** Doors only: how much of a key each colour took, when the colours a
   * door took cost apart (a key colour's tree cutting its own key). */
  keyAmounts?: Partial<Record<KeyColor, number>>;
  /** Enemies only, under a badge's scale: the damage added to the fight's
   * (or, below 0, given back) once it is over. */
  extraDamage?: number;
  /** Enemies only: the scale the fight was taken under, which its Silver,
   * Gold and XP are multiplied by too. */
  scale?: number;
  /** Doors only: DOOR's Secret Knock opened it for nothing. */
  free?: true;
  /** Crates only: the Food it held. */
  food?: number;
};
export type StepOutcome = StepBlocked | StepEffect;

/** What upgrades change about stepping, read at the moment of the step so
 * a research level completed mid-run counts at once: the percent of its HP
 * a potion restores (Potion HP research), what a percent potion restores
 * beyond its HP, in hundredths of a percent of max HP (Recovery and
 * Potion % training), and the HP the step regains (Regen: none in the
 * forest, or on the tiles a Dash crosses after its first step). */
export type StepRules = {
  potionHeal: number;
  percentPotion: number;
  /** The percent more HP every potion restores, from HEAL's tree (a card
   * factor on top of Potion HP and a percent potion's share); none when
   * absent. */
  potionCard?: number;
  regen: number;
  /** Effective and Dampen, on the step that activates their card: what the
   * target's effect is multiplied by (1.05 is 5% stronger). */
  scale?: number;
  /** How far potions may heal above max HP (Overheal training), as a
   * multiple of max HP in thousandths: 1,000 (none above) when absent. */
  overheal?: number;
  /** The percent of the room between max HP and the Overheal ceiling Regen
   * may heal into (Zenith Guard, equipment/powers.ts); none when absent. */
  regenOverheal?: number;
  /** What each kind of pickup yields more for the run (Mobius Cipher,
   * equipment/powers.ts): a potion's heal, a shard's stat, a key's worth,
   * each a factor; 1 when absent. */
  yields?: Partial<Record<"potion" | "attack" | "defense" | KeyColor, number>>;
  /** The percent of max HP the hero regains after each fight it wins
   * (equipment), before the step's Regen. */
  victoryHeal?: number;
  /** The percent of its toll a Heart Door drains (Heart Door Resilience
   * research), 100 when absent. */
  heartToll?: number;
  /** The percent of its durability breaking a Wooden Door takes (relics),
   * 100 when absent. */
  woodToll?: number;
  /** How much of a key each key colour a door takes costs, in tenths of a
   * percent (Key Efficiency research), 1,000 when absent. */
  keyCost?: number;
  /** The percent less each kind of door costs, from the door cards the
   * run's hand holds (`handBonus`), none when absent. */
  doorOff?: DoorDiscounts;
  /** The percent of max HP each door opened heals (DOOR's Door Heal),
   * after a Heart Door's drain, up to max HP; none when absent. */
  doorHeal?: number;
  /** GOLD DOOR's Gold Door Heal, added to DOOR's for a door with a gold lock. */
  yellowLockHeal?: number;
  /** The door stepped into opens for nothing: no keys, no HP (DOOR's
   * Secret Knock, which `Game` rolls for the step it takes; previews and
   * planners never count on it). */
  freeDoor?: true;
  /** The potion stepped onto heals twice (a relic's chance, which `Game`
   * rolls for the step it takes). */
  potionTwice?: true;
  /** The percent of max HP each key picked up heals, up to max HP (KEY's
   * Key Heal), then the percent of the Overheal ceiling, up to it (Key
   * Overheal); none when absent. */
  keyHeal?: number;
  keyOverheal?: number;
  /** GOLD, BLUE and RED KEY's Key Heal and Key Overheal, added to KEY's for a key of their colour. */
  yellowKeyHeal?: number;
  yellowKeyOverheal?: number;
  blueKeyHeal?: number;
  blueKeyOverheal?: number;
  redKeyHeal?: number;
  redKeyOverheal?: number;
  /** The key picked up is two (KEY's Locksmith, which `Game` rolls as
   * Secret Knock is). */
  doubleKey?: true;
  /** The Food each crate opened holds, `CRATE_FOOD` when absent (CRATE's
   * Stockpile adds to it). */
  crateFood?: number;
  /** How many times over the crate opened pays (CRATE's Double and Triple
   * Crate, which `Game` rolls for the step it takes), 1 when absent. */
  crateTimes?: number;
  /** The percent more a key of each colour picked up is worth, from the
   * key cards the run's hand holds (`handBonus`), none when absent. */
  keyFind?: Partial<Record<KeyColor, number>>;
  /** The percent of its stat an ATK or DEF shard gives (Shard ATK and
   * Shard DEF research), 100 when absent. */
  shardAttack?: number;
  shardDefense?: number;
  /** The percent of the step's Regen a standing shield regains too (Shield
   * Regen research), none when absent. */
  shieldRegen?: number;
  /** The hero's critical strikes (Critical): resolving a fight counts only
   * the applications it is certain to land (chance of 100% or more), the
   * worst it can go; `Game` plays the real rolls out over it. */
  crit?: CritRule;
};
export const BASE_RULES: StepRules = { potionHeal: 100, percentPotion: 0, regen: 0 };
/** What the ATK or DEF shard `tile` raises its stat by under `rules`, rounded. */
export const shardStat = (tile: Tile, rules: StepRules) =>
  snap((shardGain(tile) * ((tile.kind === "attack" ? rules.shardAttack : rules.shardDefense) ?? 100)) / 100);
/** The HP a potion of `amount` restores under `rules`, rounded. */
export const potionHeal = (amount: number, rules: StepRules) => snap((amount * rules.potionHeal) / 100);
/** The HP the potion `tile` restores to a hero of `maxHp` under `rules`
 * (before a badge's scale, and before the HP the hero lacks caps it): a
 * percent (red) potion its HP, which Potion HP leaves alone, and a share of
 * max HP; then HEAL's tree raises either (`potionCard`). */
export const potionRestores = (tile: Tile, maxHp: number, rules: StepRules) => {
  const amount = tile.amount ?? POTION_HEAL;
  const heal = tile.color === "red" ? snap(amount + (maxHp * rules.percentPotion) / 10000) : potionHeal(amount, rules);
  return rules.potionCard ? snap((heal * (100 + rules.potionCard)) / 100) : heal;
};

/** The most HP a hero of `maxHp` may hold under `rules`: its max HP, times
 * its Overheal once owned. Potions, the smelt cards and badge heals heal up to
 * it; every other heal stops at max HP. */
export const hpCeiling = (maxHp: number, rules: Pick<StepRules, "overheal">) =>
  rules.overheal && rules.overheal > 1000 ? snap((maxHp * rules.overheal) / 1000) : maxHp;

/** What a door takes under `rules` at a badge's `scale`: the part of a key
 * each colour costs (Key Efficiency and the door cards' discounts), and the
 * share of a Wooden Door's durability breaking it costs in HP. */
export function doorScales(tile: Tile, rules: StepRules, scale = 1) {
  const off = doorDiscount(tile, rules.doorOff);
  const keyScale = doorKeyScale(tile, (scale * (rules.keyCost ?? 1000)) / 1000, rules.doorOff);
  const tollScale = snap((scale * off.toll * (doorRule(tile).type === "wood" ? rules.woodToll ?? 100 : 100)) / 100);
  return { keyScale, tollScale };
}

/** Resolves stepping onto `tile` with stats `player`: whether the step is
 * possible, and the player's stats afterwards. Pure: movement, previews, and
 * AI planning all apply the same rules without touching game state. */
export function resolveStep(player: Player, tile: Tile, rules: StepRules = BASE_RULES): StepOutcome {
  if (tile.kind === "wall") return { blocked: "wall" };
  const scale = rules.scale ?? 1, scaled = (n: number) => (scale === 1 ? n : snap(n * scale));
  const next: Player = { ...player, keys: { ...player.keys } };
  const effect: StepEffect = { player: next, combat: null, keysSpent: [], healed: 0 };
  switch (tile.kind) {
    case "enemy": {
      const combat = predict(atWorst(player, critAgainst(rules.crit, player, tile.enemy!)), tile.enemy!);
      if (combat.impervious) return { blocked: "impervious", combat };
      // The fight plays out as predicted; a scale adds to (or gives back)
      // its damage once it is over, which can fell the hero.
      const damage = scaled(combat.damage);
      // With Lifesteal the fight ends on the HP `predict` worked out, heals
      // counted; a scale's extra damage comes off that.
      const left = combat.hpAfter === undefined ? snap(next.hp - damage) : snap(combat.hpAfter - (damage - combat.damage));
      next.hp = healAfterVictory(snap(Math.max(0, left)), next.maxHp, rules);
      if (combat.shieldAfter !== undefined) next.shield = combat.shieldAfter;
      effect.combat = scale === 1 ? combat : { ...combat, survivable: next.hp > 0 };
      if (scale !== 1) Object.assign(effect, { extraDamage: snap(damage - combat.damage), scale });
      break;
    }
    case "door": {
      // Key Efficiency makes each key the door takes cost less, on top of
      // a badge's scale, and a door card held makes its doors cost less
      // again (each its own factor), a key colour's tree its colour's key.
      if (rules.freeDoor) effect.free = true;
      const { keyScale, tollScale } = doorScales(tile, rules, scale);
      const cost = rules.freeDoor ? [] : doorCost(tile, player, keyScale, tollScale);
      if (cost === null) return { blocked: "locked" };
      for (const color of cost) next.keys[color] = snap(next.keys[color] - keyNeed(keyScale, color));
      const rule = doorRule(tile);
      // A Wooden Door broken without a key takes its durability in HP,
      // under the badge's scale and WOODEN DOOR's; DEF doesn't reduce it.
      if (rule.type === "wood" && !cost.length && !rules.freeDoor) next.hp = snap(next.hp - woodToll(rule, tollScale));
      // A Heart Door's toll, all but 1 HP, shrinks under a weaker scale and
      // never grows past it; Heart Door Resilience and HEART DOOR shrink it
      // by their percents.
      if (drainsHp(rule) && !rules.freeDoor) {
        const toll = snap((next.hp - HEART_DOOR_HP) * Math.min(1, scale) * doorDiscount(tile, rules.doorOff).toll * (rules.heartToll ?? 100) / 100);
        next.hp = Math.min(next.hp, snap(next.hp - toll));
      }
      effect.keysSpent = cost;
      const amounts = cost.map((color) => keyNeed(keyScale, color));
      if (amounts.some((a) => a !== amounts[0])) effect.keyAmounts = Object.fromEntries(cost.map((color, i) => [color, amounts[i]]));
      else if (amounts.length && amounts[0] !== 1) effect.keyAmount = amounts[0];
      // DOOR's Door Heal, GOLD DOOR's added for a door with a gold lock, after the drain, up to max HP.
      const heal = snap((rules.doorHeal ?? 0) + (rules.yellowLockHeal && goldLocked(tile) ? rules.yellowLockHeal : 0));
      if (heal && next.hp > 0 && next.hp < next.maxHp) {
        effect.healed = snap(Math.min(next.maxHp, next.hp + (next.maxHp * heal) / 100) - next.hp);
        next.hp = snap(next.hp + effect.healed);
      }
      break;
    }
    case "key": {
      const found = rules.keyFind?.[tile.color!] ?? 0, one = found ? snap((scaled(1) * (100 + found)) / 100) : scaled(1);
      const amount = snap((rules.doubleKey ? 2 * one : one) * (rules.yields?.[tile.color!] ?? 1));
      next.keys[tile.color!] = snap(next.keys[tile.color!] + amount);
      if (amount !== 1) effect.keyAmount = amount;
      // KEY's Key Heal up to max HP, then its Key Overheal up to the Overheal ceiling, the key's colour's tree's adding.
      const hp = next.hp, color = tile.color!;
      const heal = snap((rules.keyHeal ?? 0) + (rules[`${color}KeyHeal`] ?? 0)), overheal = snap((rules.keyOverheal ?? 0) + (rules[`${color}KeyOverheal`] ?? 0));
      if (heal) next.hp = healUpTo(next.hp, snap((next.maxHp * heal) / 100), next.maxHp);
      if (overheal) {
        const ceiling = hpCeiling(next.maxHp, rules);
        next.hp = healUpTo(next.hp, snap((ceiling * overheal) / 100), ceiling);
      }
      effect.healed = snap(next.hp - hp);
      break;
    }
    case "potion": {
      const heal = snap(scaled(potionRestores(tile, next.maxHp, rules)) * (rules.potionTwice ? 2 : 1) * (rules.yields?.potion ?? 1));
      effect.healed = snap(healUpTo(next.hp, heal, hpCeiling(next.maxHp, rules)) - next.hp);
      next.hp = snap(next.hp + effect.healed);
      break;
    }
    case "attack":
      next.attack = snap(next.attack + scaled(shardStat(tile, rules)) * (rules.yields?.attack ?? 1));
      break;
    case "defense":
      next.defense = snap(next.defense + scaled(shardStat(tile, rules)) * (rules.yields?.defense ?? 1));
      break;
    case "crate":
      effect.food = snap((rules.crateFood ?? CRATE_FOOD) * (rules.crateTimes ?? 1));
      next.food = snap((next.food ?? 0) + effect.food);
      break;
  }
  // Regen comes after the step's fight, door or pickup.
  next.hp = regenerate(next.hp, next.maxHp, rules);
  if (next.shield) next.shield = regenerateShield(next.shield, next.shieldMax ?? 0, rules);
  return effect;
}

/** `hp` after a won fight's victory heal under `rules` (a share of
 * `maxHp`, up to it); a fallen hero (0 HP) regains nothing. */
export const healAfterVictory = (hp: number, maxHp: number, rules: StepRules) =>
  rules.victoryHeal && hp > 0 && hp < maxHp ? snap(Math.min(maxHp, hp + (maxHp * rules.victoryHeal) / 100)) : hp;

/** `hp` after a step's Regen under `rules`, up to `maxHp`; a fallen hero
 * (0 HP) regains nothing. Regen below 0 (venom, enemies/venomous.ts) drains
 * HP instead, down to 1 at the least: venom never fells the hero. */
export const regenerate = (hp: number, maxHp: number, rules: StepRules) => {
  if (rules.regen < 0) return hp > 1 ? snap(Math.max(1, hp + rules.regen)) : hp;
  const top = regenCeiling(maxHp, rules);
  return rules.regen && hp > 0 && hp < top ? snap(Math.min(top, hp + rules.regen)) : hp;
};
/** The most HP Regen heals up to: max HP, or with Zenith Guard its share of
 * the way on to the Overheal ceiling. */
export const regenCeiling = (maxHp: number, rules: StepRules) =>
  rules.regenOverheal ? snap(maxHp + ((hpCeiling(maxHp, rules) - maxHp) * rules.regenOverheal) / 100) : maxHp;

/** A standing `shield` after a step's Shield Regen, its share of the step's
 * Regen (so venom cuts it too), up to `max`; one down regains nothing, one
 * above max keeps what it has, and Regen at or below 0 neither fills nor drains it. */
export const regenerateShield = (shield: number, max: number, rules: StepRules) =>
  rules.shieldRegen && rules.regen > 0 && shield > 0 && shield < max ? snap(Math.min(max, shield + (rules.regen * rules.shieldRegen) / 100)) : shield;

/** A fight the player would not survive. */
export const isLethal = (effect: StepEffect) => !!effect.combat && !effect.combat.survivable;
