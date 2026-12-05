import { bestWorn } from "../equipment/effects.ts";
import { relicFactor, type RelicHolder } from "../economy/relic-effects.ts";
import { IGNORE_PER_RUN, REGAIN_FLOORS, TARGET_PER_RUN } from "../config.ts";
import { levelForXp } from "./xp.ts";
import type { UpgradeId } from "./upgrades.ts";
import type { Settings } from "../save/settings.ts";
import type { Save } from "../save/shape.ts";
import type { Profile } from "../save/profile.ts";
import { goalUnlocked, type GoalUnlock } from "../goals.ts";
import { finite as finiteIn, isRecord, wholeIn } from "../save/decode.ts";
import { intPow, snap } from "../exact.ts";
import { BUY_QUANTITIES, quantityLabel } from "./buy-quantity.ts";
import { smittenText } from "../angel.ts";
import { tally } from "../save/profile.ts";
import { carrySpeedUp, completionAt, decodeSpeedUp, endSpeedUp, type SpeedUp } from "./speed-ups.ts";
import { scaledBoost, type BoostId } from "../boosts/catalog.ts";
import { doneAfter, workBetween, type Pace } from "../boosts/pace.ts";

// The Archives: research that lasts between runs. An archivist takes one
// research project at a time; each level costs Gold and real time, and once
// done changes the game for good. What research does is data: each level's
// effect names a number the game reads through `researched`, so a new
// project needs a row here and, for a new kind of effect, one target.
//
// Every time here is a wall-clock timestamp (ms), passed in, so research
// runs on while the game is closed and tests set the clock.

/** The groups the research library can be filtered by. */
/** The research categories, in the order the library lists its groups. */
export const RESEARCH_CATEGORIES = {
  qualityOfLife: "Quality of life",
  progression: "Progression",
  abilities: "Abilities",
  offense: "Offense",
  defense: "Defense",
  economy: "Economy",
  equipment: "Equipment",
  shrines: "Shrines",
  arcana: "Arcana",
  familiars: "Familiars",
  special: "Special",
} as const;
export type ResearchCategory = keyof typeof RESEARCH_CATEGORIES;

const count = (n: number) => `${n}`;
const percent = (n: number) => `${n}%`;
/** A number kept in tenths of a percent (whole numbers, so sums stay exact) as a percent. */
const tenths = (n: number) => `${n / 10}%`;
/** A speed (0 = as fast as without research) as a percent of the base. */
const speed = (n: number) => `${Math.round(100 + n * 100)}%`;
/** A span of seconds as minutes and seconds, "14:58". */
const minutesSeconds = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
/** A span of minutes as hours and minutes, "02h:10m". */
export const hoursMinutes = (minutes: number) => {
  const m = Math.floor(minutes);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}h:${String(m % 60).padStart(2, "0")}m`;
};
/** Turns taken off a cooldown. */
const fewerTurns = (n: number) => (n ? `-${n} ${n === 1 ? "turn" : "turns"}` : "None");
/** A percent taken off. */
const cut = (n: number) => (n ? `−${n}%` : "0%");
/** A one-level unlock: open or not. */
const opened = (n: number) => (n ? "Open" : "Locked");
/** The numbers research can change, each with its name, the base the game
 * reads it from (before any research) and how a total of it reads. */
export const RESEARCH_TARGETS = {
  /** Ignore uses a run starts with. */
  ignorePerRun: { name: "Ignore Uses", base: IGNORE_PER_RUN, shown: count },
  /** New floors a run climbs to regain an Ignore use, once Ignore More is owned. */
  ignoreFloors: { name: "Floors per Ignore", base: REGAIN_FLOORS, shown: count },
  /** Target uses a run starts with. */
  targetPerRun: { name: "Target Uses", base: TARGET_PER_RUN, shown: count },
  /** New floors a run climbs to regain a Target use, once Target More is owned. */
  targetFloors: { name: "Floors per Target", base: REGAIN_FLOORS, shown: count },
  /** The run's speed arrows' most steps a second, once Movement Speed is owned. */
  moveSpeed: { name: "Steps / Sec", base: 3, shown: count },
  /** Phoenix Spark charges a run has, once the skill has given the first;
   * its base is the loadout's own charges, so the Archives page reads it there. */
  sparks: { name: "Phoenix Sparks per Run", base: 0, shown: count },
  /** The percent of its HP a potion restores, from 100 (red potions aside). */
  potionHeal: { name: "Potion Healing", base: 100, shown: percent },
  /** The percent of its Regen training a step regains, from 100. */
  regenPercent: { name: "Regen", base: 100, shown: percent },
  /** The percent of the ATK a run starts with that the hero has, from 100. */
  attackPercent: { name: "ATK", base: 100, shown: percent },
  /** The percent of the DEF a run starts with that the hero has, from 100. */
  defensePercent: { name: "DEF", base: 100, shown: percent },
  /** The percent of its ATK an ATK shard gives, from 100. */
  shardAttackPercent: { name: "Shard ATK", base: 100, shown: percent },
  /** The percent of its DEF a DEF shard gives, from 100. */
  shardDefensePercent: { name: "Shard DEF", base: 100, shown: percent },
  /** Parry % added to the trained Parry %, in tenths of a percent. */
  parryPercent: { name: "Parry %", base: 0, shown: tenths },
  /** The percent of its Shield HP training that the shield holds, from 100. */
  shieldHpPercent: { name: "Shield HP", base: 100, shown: percent },
  /** The turns taken off Regrow Shield's training. */
  regrowTurns: { name: "Regrow Turns", base: 0, shown: (n: number) => `−${n}` },
  /** The percent of its Regen a standing shield regains each step, from 0. */
  shieldRegenPercent: { name: "Shield Regen", base: 0, shown: percent },
  /** The percent of its Thorns a strike on the shield costs an enemy, from 0. */
  shieldThornsPercent: { name: "Shield Thorns", base: 0, shown: percent },
  /** The percent of the Crit % training's chance that the hero has, from 100. */
  critChancePercent: { name: "Critical Chance", base: 100, shown: percent },
  /** The percent of the Crit x training's factor that the hero has, from 100. */
  critFactorPercent: { name: "Critical Factor", base: 100, shown: percent },
  /** Super Critical chance added to the trained SCrit %, in tenths of a percent. */
  superCritChance: { name: "Super Critical Chance", base: 0, shown: tenths },
  /** The percent of the SCrit x training's factor that the hero has, from 100. */
  superCritFactorPercent: { name: "Super Critical Factor", base: 100, shown: percent },
  /** The percent cut from an Assassin's critical chance (enemies/assassin.ts), from 0. */
  assassinCritChanceCut: { name: "Assassin Critical Chance", base: 0, shown: cut },
  /** The percent cut from what an Assassin's critical multiplier adds past ×1, from 0. */
  assassinCritFactorCut: { name: "Assassin Critical Factor", base: 0, shown: cut },
  /** The percent cut from each new venom stack's Regen percent (enemies/venomous.ts), from 0. */
  venomEffectCut: { name: "Venomous Effect", base: 0, shown: cut },
  /** The percent cut from each new venom stack's turns, from 0. */
  venomDurationCut: { name: "Venomous Duration", base: 0, shown: cut },
  /** The percent cut from each Ensnaring hit's chance to snare (enemies/ensnaring.ts), from 0. */
  snareChanceCut: { name: "Snare Chance", base: 0, shown: cut },
  /** The percent cut from each new snare's turns, from 0. */
  snareDurationCut: { name: "Snare Duration", base: 0, shown: cut },
  /** The percent a turn the Archer's ready arrow waits unfired adds to its next arrow's ATK, from 0. */
  chargedShotPercent: { name: "Charge / Turn", base: 0, shown: (v: number) => `+${v}%` },
  /** The most Charged Shot multiplies an arrow's ATK by, in tenths, from 30 (×3). */
  chargedShotCap: { name: "Charge Cap", base: 30, shown: (n: number) => `×${n / 10}` },
  /** The percent of the max HP a run starts with that the hero has, from 100. */
  maxHpPercent: { name: "Max HP", base: 100, shown: percent },
  /** The percent of the shroud a run starts with that the hero has, from 100. */
  shroudPercent: { name: "Shroud", base: 100, shown: percent },
  /** The percent of its Gold / Floor a new floor pays, from 100. */
  floorGold: { name: "Gold per Floor", base: 100, shown: percent },
  /** The percent of its Silver / Floor a new floor pays, from 100. */
  floorSilver: { name: "Silver per Floor", base: 100, shown: percent },
  /** The percent of the Silver found that a run pays, from 100. */
  silverBonus: { name: "Silver Found", base: 100, shown: percent },
  /** The percent of its toll a Heart Door drains, from 100. */
  heartToll: { name: "Heart Door Toll", base: 100, shown: percent },
  /** The percent of the Gold a skipped floor's chests and battles held that
   * skipping it pays, from 0. */
  floorSkipGold: { name: "Floor Skip Gold", base: 0, shown: percent },
  /** The percent of its Gold a kill, or an item picked up or door opened,
   * pays, from 100. */
  goldBonus: { name: "Gold Bonus", base: 100, shown: percent },
  /** The chance, in tenths of a percent, each floor of a climb is a Golden
   * Floor, fixed as the climb goes inside, from 0. */
  goldenFloorChance: { name: "Golden Floor Chance", base: 0, shown: tenths },
  /** Golden Floor Multiplier: the factor on every Gold found on a Golden
   * Floor, in tenths, from ×2. */
  goldenFloorMultiplier: { name: "Golden Floor Multiplier", base: 20, shown: (n: number) => `×${n / 10}` },
  /** The share of the Recent Gold per Hour that each hour offline pays,
   * in tenths of a percent (offline-gold.ts), from 10%. */
  offlineGoldMultiplier: { name: "Offline Gold Multiplier", base: 100, shown: tenths },
  /** The most minutes offline that Offline Gold pays for, from 2 hours. */
  offlineGoldMinutes: { name: "Offline Gold Duration", base: 120, shown: hoursMinutes },
  /** The percent of its effect a Golden Scarab's boost gives, from 100
   * (boosts/catalog.ts: ×1.5 at 100%, ×4.5 at 300%). */
  scarabEffect: { name: "Golden Scarab Effect", base: 100, shown: percent },
  /** The percent of its 12 minutes a Golden Scarab's boost lasts, from 100. */
  scarabDuration: { name: "Golden Scarab Duration", base: 100, shown: percent },
  /** The seconds after one Golden Scarab is claimed before the next can appear, from 15 minutes. */
  scarabCooldown: { name: "Golden Scarab Cooldown", base: 900, shown: minutesSeconds },
  /** The chance, in tenths of a percent, that a new floor climbed hands
   * the hero a gold key. */
  yellowKeyChance: { name: "Gold Key Chance", base: 0, shown: tenths },
  /** How much of a key each key colour a door takes costs, in tenths of a
   * percent, from 1,000 (a whole key). */
  keyCost: { name: "Key Cost", base: 1000, shown: tenths },
  /** The share of the Silver held that a new floor climbed adds, in tenths
   * of a percent. */
  interestRate: { name: "Interest", base: 0, shown: tenths },
  /** The most Silver Interest pays a floor. */
  interestCap: { name: "Max Interest", base: 50, shown: count },
  /** The percent of its Gold a kill the hero's first strike makes pays, from 100. */
  instakillGold: { name: "Gold per Instakill", base: 100, shown: percent },
  /** Silver a run has in hand when it goes inside. */
  startingSilver: { name: "Starting Silver", base: 0, shown: count },
  /** The percent of the Silver its skipped floors would have paid that a Warp run starts with (economy/warp-loot.ts). */
  warpLoot: { name: "Warp Loot", base: 0, shown: percent },
  /** How fast trainers work: a rank of `d` takes d / (1 + speed). */
  trainingSpeed: { name: "Training Speed", base: 0, shown: speed },
  /** What a trainer's Gold is cut by, in tenths of a percent. */
  trainingDiscount: { name: "Training Discount", base: 0, shown: tenths },
  /** Tiles the hand's first step toward a new target may dash across, once Dash is owned. */
  dashTiles: { name: "Tiles Dashed", base: 0, shown: count },
  /** Tiles more STAIRS's dash toward the stairs may cross, once End Rush is owned. */
  endRushTiles: { name: "Tiles Rushed to the Stairs", base: 0, shown: count },
  /** How many of a Dash's dashed tiles regain HP by Regen, once Dash Regen is owned. */
  dashRegenSteps: { name: "Dashed Steps with Regen", base: 0, shown: count },
  /** The percent a Vanguard Banner raises ATK by, from 20 (`PROVISION_BOOST_PERCENT`). */
  vanguardBannerPercent: { name: "Vanguard Banner ATK", base: 20, shown: (n: number) => `+${n}%` },
  /** The turns a Vanguard Banner's boost lasts, from 50 (`PROVISION_BOOST_TURNS`). */
  vanguardBannerTurns: { name: "Vanguard Banner Turns", base: 50, shown: count },
  /** The percent an Aegis charm raises DEF by, from 20 (`PROVISION_BOOST_PERCENT`). */
  aegisCharmPercent: { name: "Aegis Charm DEF", base: 20, shown: (n: number) => `+${n}%` },
  /** The turns an Aegis charm's boost lasts, from 50 (`PROVISION_BOOST_TURNS`). */
  aegisCharmTurns: { name: "Aegis Charm Turns", base: 50, shown: count },
  /** The enemy ranks Angel Wings' rising smites (angel.ts), one more a level. */
  avengingAngel: { name: "Smites", base: 0, shown: smittenText },
  /** Buy quantities opened past x1: x5, x10, x100, then Max. */
  buyQuantity: { name: "Buy Quantity", base: 0, shown: (n: number) => quantityLabel(BUY_QUANTITIES[Math.min(n, BUY_QUANTITIES.length - 1)]!) },
  /** How fast archivists work: a level of `d` hours takes d / (1 + speed). */
  researchSpeed: { name: "Research Speed", base: 0, shown: speed },
  /** The percent of its Gold a research level costs, in tenths of a
   * percent, from 1,000 (the full price). */
  researchCost: { name: "Research Cost", base: 1000, shown: tenths },
  /** Whether Shrines grant boons in the Tower (shrines.ts). */
  shrines: { name: "Shrines", base: 0, shown: opened },
  /** Floors taken off each boon's base floors required. */
  shrineFloors: { name: "Floors Required", base: 0, shown: (n: number) => `${n ? "−" : ""}${-n}` },
  /** The percent standard boons are strengthened by. */
  standardBoonBonus: { name: "Standard Boon Bonus", base: 0, shown: percent },
  /** Whether a standard boon can be chosen to head a run's first offer. */
  firstBoonChoice: { name: "First Boon Choice", base: 0, shown: opened },
  /** The percent trade-off boons' benefits are strengthened by. */
  tradeoffBonus: { name: "Trade-off Boon Bonus", base: 0, shown: percent },
  /** Whether Auto Pick Boons can be turned on. */
  autoPickBoons: { name: "Auto Pick Boons", base: 0, shown: opened },
  /** Boons each offer gives to choose from. */
  boonOptions: { name: "Boon Choices", base: 2, shown: count },
  /** Boons that can be banned. */
  boonBans: { name: "Boons Banned", base: 0, shown: count },
  /** Boons Auto Pick can rank. */
  boonRanks: { name: "Boons Ranked", base: 0, shown: count },
  /** Whether the run's notes can be read (run-notes.ts): tap the floor number. */
  runNotes: { name: "Climb Notes", base: 0, shown: opened },
  /** Whether a daily mission can be rerolled for Gems (game/mission-desk.ts). */
  missionReroll: { name: "Mission Reroll", base: 0, shown: opened },
  /** What each earlier Thunderbolt hit on an enemy multiplies the next bolt's
   * damage to it by, added over the hits (ArcanaDesk.thunderbolt, `boltAmplified`),
   * in tenths: none untrained. */
  thunderboltAmplify: { name: "Amplification", base: 0, shown: (n: number) => (n ? `×${n / 10} a hit` : "None") },
  /** How far round its target a Thunderbolt's damage reaches (ArcanaDesk.thunderbolt),
   * in tenths of a tile: none untrained. */
  thunderboltExpansion: { name: "Strike Radius", base: 0, shown: (n: number) => (n ? `${n / 10} ${n === 10 ? "tile" : "tiles"}` : "None") },
  /** How far round each enemy a Phantasm ghost touches its strike's damage reaches
   * (`phantasmEffects`' `drain`), in tenths of a tile: none untrained. */
  phantasmBlast: { name: "Drain Radius", base: 0, shown: (n: number) => (n ? `${n / 10} ${n === 10 ? "tile" : "tiles"}` : "None") },
  /** How far Phantasm's ring turns each turn (`phantasmEffects`), in hundredths
   * of a degree: 1° untrained. */
  phantasmSpin: { name: "Rotation Speed", base: 100, shown: (n: number) => `${n / 100}° a turn` },
  /** The turns a Phantasm ghost's strike stuns what it hits (`phantasmEffects`;
   * half that, rounded down, on a Greater Boss): none untrained. */
  phantasmStun: { name: "Stun", base: 0, shown: (n: number) => (n ? `${n} ${n === 1 ? "turn" : "turns"}` : "None") },
  /** A Necrotic Frost field's radius (`frostEffects`), in tenths of a tile: 3 untrained. */
  frostRadius: { name: "Field Radius", base: 30, shown: (n: number) => `${n / 10} tiles` },
  /** Whether an enemy entering a Necrotic Frost field may be stunned (`frostEffects`' `freeze`). */
  necroFreeze: { name: "Necrotic Freeze", base: 0, shown: opened },
  /** The chance an enemy entering a Necrotic Frost field is stunned, in tenths of a
   * percent: 5% once Necrotic Freeze is researched. */
  necroFreezeChance: { name: "Freeze Chance", base: 50, shown: (n: number) => `${n / 10}%` },
  /** The turns Necrotic Freeze stuns an enemy for (half that, rounded down, on a Greater Boss): 1 untrained. */
  necroFreezeTurns: { name: "Freeze Time", base: 1, shown: (n: number) => `${n} ${n === 1 ? "turn" : "turns"}` },
  /** Whether Ricochet Shot's strikes may shock the enemies they hit (ArcanaDesk.shock). */
  ricochetShock: { name: "Ricochet Shock", base: 0, shown: (n: number) => (n ? "Unlocked" : "Locked") },
  /** The chance a Ricochet Shot strike shocks its enemy, once Ricochet Shock is
   * researched, in hundredths of a percent: 2.50% before Shock Chance's first level. */
  shockChance: { name: "Shock Chance", base: 250, shown: (n: number) => `${(n / 100).toFixed(2)}%` },
  /** What the hero's ATK is multiplied by on a shocked enemy, in hundredths: ×1.10
   * before Shock Multiplier's first level. */
  shockMultiplier: { name: "Shock Multiplier", base: 110, shown: (n: number) => `×${(n / 100).toFixed(2)}` },
  /** The turns research adds to Time Dilation's Duration (ArcanaDesk.timeDilationRule), before relics multiply it: none untrained. */
  dilationDuration: { name: "Duration", base: 0, shown: (n: number) => `+${n} ${n === 1 ? "turn" : "turns"}` },
  /** What research adds to Time Dilation's field past the hero's shot range (`fieldReach`), in tenths of a tile: none untrained. */
  dilationRange: { name: "Field Range", base: 0, shown: (n: number) => `+${n / 10} tiles` },
  /** Whether Time Dilation's field cuts the damage that strikes the hero (`Player.dilationGuard`). */
  dilationGuard: { name: "Damage Reduction", base: 0, shown: (n: number) => (n ? "Unlocked" : "Locked") },
  /** The percent Time Dilation's Damage Reduction cuts what strikes the hero by, in tenths
   * of a percent: 10% before Time Dilation Reduction %'s first level. */
  dilationGuardPercent: { name: "Reduction", base: 100, shown: (n: number) => `${(n / 10).toFixed(2)}%` },
  /** Turns between Overseer Zap's strikes (game/arcana-desk.ts), 20 less
   * one a level; no strike before the first level. */
  overseerZapTurns: { name: "Zap Cooldown", base: 20, shown: (n: number) => `${n} turns` },
  /** What the Gold of an enemy killed in Overseer's beams is multiplied by
   * (Game.spotlightGold), in tenths: ×1 before the first level, ×0.1 more a level. */
  overseerGold: { name: "Spotlight Gold", base: 10, shown: (n: number) => `×${n / 10}` },
  /** Whether each boss killed (a Greater Boss aside) gives the hero a percent
   * potion, drunk at once (Finds.bossPotion). */
  bossPotion: { name: "Boss Potion Drop", base: 0, shown: (n: number) => (n ? "On" : "Off") },
  /** The factor on max HP Lifespring's Health Bonus stops at
   * (`lifespringEffects`), in percent: 500 untrained, 25 more a level. */
  lifespringHealth: { name: "Health Bonus Limit", base: 500, shown: (n: number) => `${n}%` },
  /** Lifespring's Gold Bonus, in hundredths: ×1.5 untrained, ×0.05 more a level. */
  lifespringGold: { name: "Gold Bonus", base: 150, shown: (n: number) => `×${n / 100}` },
  /** Lifespring's Damage Amplification a wave, in tenths: ×5 untrained, ×1.5 more a level. */
  lifespringAmplify: { name: "Damage Amplification", base: 50, shown: (n: number) => `×${n / 10}` },
  /** Lifespring's Lore Bonus, in tenths: ×1 untrained (no Lore more), ×0.1 more a level. */
  lifespringCells: { name: "Lore Bonus", base: 10, shown: (n: number) => `×${n / 10}` },
  /** What Aurum Bloom's Bonus gains (ArcanaDesk.valuesOf), in hundredths: none untrained, ×0.15 more a level. */
  aurumBloomBonus: { name: "Bonus", base: 0, shown: (n: number) => `+${(n / 100).toFixed(2)}×` },
  /** What Aurum Bloom's Golden Chance gains (ArcanaDesk.valuesOf), in whole percent: none untrained, 1 more a level. */
  aurumBloomChance: { name: "Golden Chance", base: 0, shown: (n: number) => `+${n}%` },
  /** What Voidwell takes off each enemy in its vortex a turn (Game.voidwellDamage),
   * in hundredths of a percent of its total HP: none untrained, 0.2% more a level. */
  voidwellDamage: { name: "Damage", base: 0, shown: (n: number) => `${(n / 100).toFixed(2)}%` },
  /** What the Gold of an enemy killed in Voidwell's vortex is multiplied by
   * (Game.zoneGold), in tenths: ×1 before the first level, ×0.5 more a level. */
  voidwellGold: { name: "Gold Bonus", base: 10, shown: (n: number) => `×${n / 10}` },
  /** Whether Voidwell opens a second vortex opposite the first (ArcanaDesk.voidwellRule). */
  extraVoidwell: { name: "Extra Voidwell", base: 0, shown: (n: number) => (n ? "On" : "Off") },
  /** A boss's chance of a Common piece (RunPurse.killDrops), in tenths of a percent: none untrained. */
  commonDrop: { name: "Common Drop Chance", base: 0, shown: tenths },
  /** Upgrade materials each daily mission pays more (missionReward): none untrained. */
  missionMaterials: { name: "Mission Materials", base: 0, shown: (n: number) => `+${n}` },
  /** The turns research takes off each familiar's Cooldown (FamiliarDesk.values): none untrained, 1 a level. */
  dragonCooldown: { name: "Cooldown", base: 0, shown: fewerTurns },
  slimeCooldown: { name: "Cooldown", base: 0, shown: fewerTurns },
  falconCooldown: { name: "Cooldown", base: 0, shown: fewerTurns },
  wolfCooldown: { name: "Cooldown", base: 0, shown: fewerTurns },
  wispCooldown: { name: "Cooldown", base: 0, shown: fewerTurns },
  /** Badges each card can hold. */
  badgeSlots: { name: "Badge Slots", base: 1, shown: count },
  /** Turns allowed per Monolith boss trial run before the encounter ends. */
  trialTurns: { name: "Trial Turns", base: 100, shown: count },
} as const;
export type ResearchTarget = keyof typeof RESEARCH_TARGETS;

/** How an effect changes its target. Levels add up: every completed level's
 * effect applies, the adds summed, then the multipliers; a `set` replaces
 * the whole result with the latest level's value. */
export type ResearchEffect = { target: ResearchTarget; op: "add" | "multiply" | "set"; value: number };
/** What a research level costs and gives. */
export type ResearchLevel = { gold: number; hours: number; effect: ResearchEffect };
/** Something a research project needs before it can start: an owned skill,
 * another project's level, or the hero's level. */
export type ResearchRequirement =
  | { upgrade: UpgradeId }
  | { anyUpgrade: UpgradeId[] }
  | { research: string; level: number }
  | { playerLevel: number }
  | { goalUnlock: GoalUnlock };
export type ResearchDefinition = {
  name: string;
  /** Fixed text, or text read from the Archives as they stand (`describe`). */
  description: string | ((a: ArchivesSave) => string);
  categories: ResearchCategory[];
  requires: ResearchRequirement[];
  /** Level 1 first; the project's maximum level is its length. */
  levels: ResearchLevel[];
  /** When set, only `levels` of them are open for each of `upgrades`
   * owned (Phoenix Spark Count: 4 for each of Phoenix Spark and Echoes of time). */
  levelsPer?: { upgrades: UpgradeId[]; levels: number };
};

/** Phoenix Spark Count: +1 to `target` a level, for nine levels
 * (Movement Speed takes the first six; Heart Door Resilience, −5% a level,
 * ten, and Floor Skip Reward, +10% a level, eleven). Level 1 costs 500 Gold
 * and takes 8 hours; each level after takes 8 hours more, and costs 500 × n
 * Gold more than level n before it (500, 1000, 2000, 3500, …). */
const countLevels = (target: ResearchTarget, length = 9, value = 1) => Array.from({ length }, (_, i): ResearchLevel => ({
  gold: 500 * (1 + (i * (i + 1)) / 2),
  hours: 8 * (i + 1),
  effect: { target, op: "add", value },
}));

/** Potion HP (+20% potion healing a level), Regen (+3% of the HP Regen
 * training gives a step, a level), ATK (+2% a level), DEF and Max HP (+3%
 * a level), Shard ATK (+2% of what each ATK shard gives, a level), Shard DEF
 * (+3% of what each DEF shard gives, a level), Shroud (+4% a level, to
 * ×5), Gold / Floor (+5% of the Gold a new
 * floor pays a level) and Pocket Money (+5 starting Silver a level), for
 * 100 levels each. The first four
 * are quick, to draw players in (15 s for 10 Gold, 1 min for 25, 5 min for
 * 50, 10 min for 75); then the formula starts over from level 5, so the
 * seam is smooth: the m-th level after them (level 4 + m) takes m / 4 +
 * m² / 100 hours and costs 100 × m + m³ Gold, a linear start that grows
 * quadratic in time and cubic in Gold (docs/RESEARCH_CURVES.md): 15.6 min
 * and 101 Gold at level 5, about 4.8 days and 894,000 Gold at 100; about
 * 174 days and 22.2 million Gold in all.
 *
 * With `steep`, the Gold gains a quadratic term whose coefficient falls by
 * level, q(m) = Q × B / (m + B), rounded to whole Gold: much dearer early
 * and mid levels, the late ones less so. Gold / Floor, Silver / Floor,
 * Silver Bonus and Gold Bonus take `STEEP_INCOME` (Q 200, B 100: 7,608
 * Gold at level 10, 1.83 million at 100, 57.4 million in all), Key
 * Efficiency `STEEP_KEYS` (Q 400, B 50: 13,673 at 10, 2.16 million at 100,
 * 72.5 million in all). Their time is unchanged. Each also sets its own
 * first four prices, an even ratio from 10 Gold up to its level 5 (A: 25,
 * 55, 130 before 299; B: 25, 70, 185 before 493), so no step stands out. */
const POTION_HP_START: [gold: number, seconds: number][] = [[10, 15], [25, 60], [50, 300], [75, 600]];
type Steep = { q: number; bend: number; start: readonly number[] };
const STEEP_INCOME: Steep = { q: 200, bend: 100, start: [10, 25, 55, 130] };
const STEEP_KEYS: Steep = { q: 400, bend: 50, start: [10, 25, 70, 185] };
const hundredLevels = (target: ResearchTarget, value: number, steep?: Steep) => Array.from({ length: 100 }, (_, i): ResearchLevel => {
  const m = i + 1 - POTION_HP_START.length;
  const quadratic = steep ? Math.round((steep.q * steep.bend * m * m) / (m + steep.bend)) : 0;
  const [gold, seconds] = POTION_HP_START[i] ?? [100 * m + quadratic + m * m * m, 900 * m + 36 * m * m];
  return { gold: steep?.start[i] ?? gold, hours: seconds / 3600, effect: { target, op: "add", value } };
});

/** Crit % and Crit x research (+2% of the trained value a level, for 100
 * levels): level n costs 30 + 8 × (n − 1)³ Gold (30, 38, 94 … 10,700 at
 * level 12, 140,000 at 27, 1.6 million at 60, 7.8 million at 100; about 196
 * million in all), on Potion HP's hours. */
const critLevels = (target: ResearchTarget) => Array.from({ length: 100 }, (_, i): ResearchLevel => {
  const m = i + 1 - POTION_HP_START.length, seconds = POTION_HP_START[i]?.[1] ?? 900 * m + 36 * m * m;
  return { gold: 30 + 8 * i * i * i, hours: seconds / 3600, effect: { target, op: "add", value: 2 } };
});

/** Assassin Critical Chance and Factor research (1% off an Assassin's
 * chance, or off what its multiplier adds past ×1, a level, for 75 levels):
 * Critical Chance's hours at a hundred times its Gold, level n costing
 * 3,000 + 800 × (n − 1)³ (3,000, 3,800, 9,400 … 1.07 million at level 12,
 * 164 million at 60, 324 million at 75). With `times`, that Gold times more:
 * Venomous Effect and Duration ask three times as much, Snare Chance and
 * Duration six times (twice the venom research). */
const assassinCutLevels = (target: ResearchTarget, times = 1) => critLevels(target).slice(0, 75).map((level): ResearchLevel => ({
  ...level, gold: 100 * times * level.gold, effect: { target, op: "add", value: 1 },
}));

/** Super Critical Chance and Factor research: level n costs 200,000 + 11,936
 * × (n³ − 1) Gold, three significant figures (200,000 at level 1, 1.68
 * million at 5, 763 million at 40, 1.49 billion at 50), and takes 1,440 + 65 ×
 * (n² − 1) minutes (a day at level 1, 3,000 minutes at 5, 73 days at 40, 114
 * days at 50). */
const superCritLevels = (target: ResearchTarget, length: number, value: number) => Array.from({ length }, (_, i): ResearchLevel => {
  const n = i + 1;
  return { gold: neat(200_000 + 11_936 * (n * n * n - 1)), hours: (1440 + 65 * (n * n - 1)) / 60, effect: { target, op: "add", value } };
});

/** Shield HP research: +2% of the trained value a level for 50 levels. Level n
 * costs 1 + 0.2m + 0.0001m^3.3 billion Gold, m = n − 1, to the million, and
 * takes the minutes listed: worked out once, since prices never call inexact
 * `Math` functions. */
const SHIELD_HP_GOLD = [1000, 1200, 1401, 1604, 1810, 2020, 2237, 2461, 2696, 2941, 3200, 3473, 3764, 4074, 4406, 4761, 5141, 5549, 5988, 6459, 6965, 7508, 8092, 8717, 9387, 10104, 10871, 11691, 12565, 13498, 14490, 15546, 16668, 17859, 19121, 20457, 21871, 23365, 24941, 26604, 28355, 30198, 32136, 34172, 36309, 38550, 40897, 43355, 45926, 48614];
const SHIELD_HP_MINUTES = [333, 337, 346, 359, 379, 405, 434, 467, 505, 547, 594, 644, 699, 758, 821, 887, 958, 1033, 1111, 1194, 1280, 1370, 1463, 1561, 1662, 1767, 1875, 1987, 2103, 2223, 2346, 2472, 2602, 2736, 2873, 3014, 3158, 3306, 3457, 3612, 3770, 3931, 4096, 4264, 4436, 4611, 4790, 4972, 5157, 5346];
/** Regrow Shield research: 10 turns off a level for 20 levels, its Gold in
 * millions and its time in seconds. */
const REGROW_SHIELD_GOLD = [1600, 1910, 2230, 2610, 3040, 3555, 4158, 4862, 5686, 6650, 7705, 8928, 10345, 11987, 13890, 15785, 17939, 20387, 23169, 26330];
const REGROW_SHIELD_SECONDS = [49980, 70200, 98580, 138420, 194340, 272940, 334260, 401460, 482220, 579180, 695700, 835560, 1003620, 1205460, 1447860, 1739040, 2088780, 2508840, 3013380, 3619380];
/** Shield Regen and Shield Thorns research: +1% a level for the five levels
 * open so far, n billion Gold for level n and the seconds listed (Thorns'
 * each 3.6% steeper than the last, compounded). */
const SHIELD_REGEN_SECONDS = [99960, 120060, 141360, 167880, 207120];
const SHIELD_THORNS_SECONDS = [99960, 124382, 151721, 186672, 238595];
const shieldSkillLevels = (target: ResearchTarget, seconds: readonly number[]) => seconds.map((s, i): ResearchLevel => ({ gold: (i + 1) * 1e9, hours: s / 3600, effect: { target, op: "add", value: 1 } }));

/** Thunderbolt Amplifier research: what each earlier bolt hit on an enemy
 * multiplies the next bolt's damage to it by, added over the hits, in tenths:
 * ×2.5 at the first level, ×1.5 more each level after, for 25 levels, to ×38.5:
 * each level's Gold, and its time as days, hours and minutes. */
const THUNDERBOLT_AMPLIFY_GOLD = [
  500_000, 860_000, 1_450_000, 3_200_000, 8_200_000, 20_040_000, 44_130_000, 88_010_000, 161_560_000, 277_320_000,
  450_680_000, 700_140_000, 1_050_000_000, 1_520_000_000, 2_140_000_000, 2_950_000_000, 3_980_000_000, 5_270_000_000, 6_880_000_000, 8_840_000_000,
  11_220_000_000, 14_080_000_000, 17_480_000_000, 21_490_000_000, 26_190_000_000,
];
const THUNDERBOLT_AMPLIFY_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [0, 19, 59], [1, 4, 21], [1, 12, 53], [1, 21, 54], [2, 7, 49], [2, 19, 6], [3, 8, 17], [3, 23, 58], [4, 18, 49], [5, 17, 31],
  [6, 20, 49], [8, 5, 30], [9, 20, 23], [11, 18, 21], [14, 0, 18], [16, 15, 9], [19, 15, 54], [23, 3, 32], [27, 3, 6], [31, 15, 40],
  [36, 18, 19], [42, 12, 12], [48, 22, 27], [56, 2, 16], [64, 0, 50],
];
/** Thunderbolt Expansion research: the radius round a bolt's target that its
 * damage also reaches, in tenths of a tile: 1 tile at the first level (the four
 * orthogonal neighbours), half a tile more each level after, for 5 levels, to 3. */
const THUNDERBOLT_EXPANSION_GOLD = [900_000, 2_950_000, 12_130_000, 77_430_000, 301_670_000];
const THUNDERBOLT_EXPANSION_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [0, 22, 13], [1, 21, 46], [2, 21, 10], [3, 21, 42], [5, 13, 42],
];
/** Phantasm Drain Radius research: the radius round a ghost's strike that its
 * damage reaches, in tenths of a tile: 1 tile at the first level (the four
 * orthogonal neighbours), half a tile more each level after, for 7 levels, to 4;
 * Thunderbolt Expansion's Gold and times, and two levels more. */
const PHANTASM_BLAST_GOLD = [...THUNDERBOLT_EXPANSION_GOLD, 2_140_000_000, 6_880_000_000];
const PHANTASM_BLAST_TIMES: readonly [days: number, hours: number, minutes: number][] = [...THUNDERBOLT_EXPANSION_TIMES, [6, 20, 49], [8, 5, 30]];
/** Phantasm Rotation Speed research: half a degree more a turn a level, for 20
 * levels, from 1.5° to 11°; Thunderbolt Amplifier's first 20 times, the first a minute longer. */
const PHANTASM_SPIN_GOLD = [
  250_000, 560_000, 1_100_000, 2_800_000, 7_750_000, 19_540_000, 43_580_000, 87_410_000, 160_910_000, 276_620_000,
  449_930_000, 699_340_000, 1_050_000_000, 1_520_000_000, 2_140_000_000, 2_950_000_000, 3_980_000_000, 5_270_000_000, 6_880_000_000, 8_840_000_000,
];
const PHANTASM_SPIN_TIMES: readonly (readonly number[])[] = [[0, 20, 0], ...THUNDERBOLT_AMPLIFY_TIMES.slice(1, 20)];
/** Phantasm Stun research: a turn more of stun a level, for 3 levels. */
const PHANTASM_STUN_GOLD = [50_000_000, 250_000_000, 1_250_000_000];
const PHANTASM_STUN_TIMES: readonly [days: number, hours: number, minutes: number][] = [[3, 19, 5], [7, 5, 25], [13, 21, 19]];
/** Necrotic Frost's Frost Radius research: half a tile more a level, for 7 levels, from 3 tiles to 6.5. */
const FROST_RADIUS_GOLD = [2_450_000, 79_470_000, 701_120_000, 3_040_000_000, 9_150_000_000, 22_170_000_000, 44_290_000_000];
const FROST_RADIUS_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [3, 6, 54], [7, 12, 58], [16, 22, 30], [43, 12, 9], [87, 16, 40], [121, 7, 16], [167, 10, 41],
];
/** Necrotic Freeze Chance research: 2.5% more a level, for 30 levels, from 5% to 80%. */
const FREEZE_CHANCE_GOLD = [
  250_000, 285_000, 496_980, 1_450_000, 4_230_000, 10_500_000, 22_580_000, 43_470_000, 76_880_000, 127_310_000,
  200_030_000, 301_120_000, 437_550_000, 617_110_000, 848_510_000, 1_140_000_000, 1_510_000_000, 1_950_000_000, 2_500_000_000, 3_150_000_000,
  3_930_000_000, 4_850_000_000, 5_920_000_000, 7_170_000_000, 8_610_000_000, 10_260_000_000, 12_150_000_000, 14_290_000_000, 16_700_000_000, 19_420_000_000,
];
const FREEZE_CHANCE_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [0, 19, 59], [0, 23, 21], [1, 2, 53], [1, 6, 54], [1, 11, 49], [1, 18, 6], [2, 2, 17], [2, 12, 58], [3, 2, 49], [3, 20, 31],
  [4, 18, 49], [5, 22, 30], [7, 8, 23], [9, 1, 21], [11, 2, 18], [13, 12, 9], [16, 7, 54], [19, 14, 32], [23, 9, 6], [27, 16, 40],
  [32, 14, 19], [38, 3, 12], [44, 8, 27], [51, 7, 16], [59, 0, 50], [67, 14, 25], [77, 1, 17], [87, 10, 41], [98, 19, 58], [111, 6, 28],
];
/** Necrotic Freeze Time research: a turn more of stun a level, for 9 levels, from 1 turn to 10. */
const FREEZE_TURNS_GOLD = [896_980, 15_500_000, 267_310_000, 937_550_000, 2_640_000_000, 9_150_000_000, 14_920_000_000, 25_260_000_000, 61_420_000_000];
const FREEZE_TURNS_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [2, 2, 53], [3, 18, 6], [12, 20, 31], [18, 8, 23], [33, 12, 9], [67, 16, 40], [104, 8, 27], [157, 14, 25], [211, 6, 28],
];
/** Shock Chance research: 0.5% more chance for a Ricochet Shot strike to shock
 * its enemy a level, for 30 levels, from 2.50% to 17.50%; Shock Multiplier's 14
 * levels (×0.04 more a level, from ×1.10 to ×1.66) take the first 14 of the same
 * Gold and times: each level's Gold, and its time as days, hours and minutes. */
const SHOCK_GOLD = [
  250_000, 560_000, 1_100_000, 2_800_000, 7_750_000, 19_540_000, 43_580_000, 87_410_000, 160_910_000, 276_620_000,
  449_930_000, 699_340_000, 1_050_000_000, 1_520_000_000, 2_140_000_000, 2_950_000_000, 3_980_000_000, 5_270_000_000, 6_880_000_000, 8_840_000_000,
  11_220_000_000, 14_080_000_000, 17_480_000_000, 21_490_000_000, 26_190_000_000, 31_660_000_000, 37_990_000_000, 45_280_000_000, 53_620_000_000, 63_130_000_000,
];
const SHOCK_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [0, 20, 0], [1, 4, 21], [1, 12, 53], [1, 21, 54], [2, 7, 49], [2, 19, 6], [3, 8, 17], [3, 23, 58], [4, 18, 49], [5, 17, 31],
  [6, 20, 49], [8, 5, 30], [9, 20, 23], [11, 18, 21], [14, 0, 18], [16, 15, 9], [19, 15, 54], [23, 3, 32], [27, 3, 6], [31, 15, 40],
  [36, 18, 19], [42, 12, 12], [48, 22, 27], [56, 2, 16], [64, 0, 50], [72, 19, 25], [82, 11, 17], [93, 1, 41], [104, 15, 58], [117, 7, 28],
];
/** The Shock Multiplier's levels: the first 14 of Shock Chance's. */
const SHOCK_MULTIPLIER_LEVELS = 14;
/** A schedule whose first level adds `first` and every later one `value`. */
const scheduledFrom = (target: ResearchTarget, first: number, value: number, gold: readonly number[], times: readonly (readonly number[])[]) =>
  scheduled(target, value, gold, times).map((level, i) => (i ? level : { ...level, effect: { ...level.effect, value: first } }));
/** Overseer Zap research: one turn off its cooldown a level, for 18 levels,
 * from 20 turns (no strike before the first level) to 2: each level's Gold,
 * and its time as days, hours and minutes. */
const OVERSEER_ZAP_GOLD = [
  200_000_000, 200_313_514, 200_854_054, 202_551_351, 207_502_703, 219_286_486, 243_329_730, 287_156_757, 360_659_459,
  476_367_568, 649_686_486, 899_091_892, 1_246_380_469, 1_716_892_188, 2_339_679_844, 3_147_731_875, 4_178_160_938, 5_472_394_380,
];
const OVERSEER_ZAP_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [6, 16, 0], [7, 0, 21], [7, 8, 53], [7, 17, 54], [8, 3, 49], [8, 15, 6], [9, 4, 17], [9, 19, 58], [10, 14, 49],
  [11, 13, 31], [12, 16, 49], [14, 1, 30], [15, 16, 23], [17, 14, 21], [19, 20, 18], [22, 11, 9], [25, 11, 54], [28, 23, 32],
];
/** Overseer Gold Bonus research: ×0.1 more Gold a level for enemies killed in
 * Overseer's beams, for 20 levels, from ×1.1 to ×3: each level's Gold, and
 * its time as days, hours and minutes. */
const OVERSEER_GOLD_GOLD = [
  20_000_000, 21_410_000, 23_120_000, 26_630_000, 35_837_838, 58_248_649, 106_162_162, 197_870_270, 358_875_676, 623_091_892,
  1_030_000_000, 1_640_000_000, 2_520_000_000, 3_750_000_000, 5_410_000_000, 7_630_000_000, 10_520_000_000, 14_240_000_000, 18_940_000_000, 24_800_000_000,
];
const OVERSEER_GOLD_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [1, 15, 59], [2, 0, 21], [2, 8, 53], [2, 17, 54], [3, 3, 49], [3, 15, 6], [4, 4, 17], [4, 19, 58], [5, 14, 49], [6, 13, 31],
  [7, 16, 49], [9, 1, 30], [10, 16, 23], [12, 14, 21], [14, 20, 18], [17, 11, 9], [20, 11, 54], [23, 23, 32], [27, 23, 6], [32, 11, 40],
];
/** Lifespring Health research: +25% on the Health Bonus's limit a level, for
 * 30 levels, from 525% to 1,250%: each level's Gold, and its time as days,
 * hours, minutes and seconds. */
const LIFESPRING_HEALTH_GOLD = [
  250_000, 560_000, 1_100_000, 2_800_000, 7_750_000, 19_540_000, 43_580_000, 87_410_000, 160_910_000, 276_620_000,
  334_620_000, 347_440_000, 363_460_000, 383_110_000, 406_870_000, 435_210_000, 468_640_000, 507_670_000, 552_830_000, 604_680_000,
  663_770_000, 730_690_000, 806_040_000, 890_410_000, 984_430_000, 1_090_000_000, 1_200_000_000, 1_330_000_000, 1_470_000_000, 1_620_000_000,
];
const LIFESPRING_HEALTH_TIMES: readonly [days: number, hours: number, minutes: number, seconds: number][] = [
  [0, 19, 59, 59], [1, 4, 21, 9], [1, 12, 53, 11], [1, 21, 54, 33], [2, 7, 49, 19], [2, 19, 6, 5], [3, 8, 17, 16], [3, 23, 58, 44], [4, 18, 49, 30], [5, 17, 31, 29],
  [7, 4, 48, 55], [7, 14, 48, 11], [8, 1, 1, 58], [8, 11, 30, 53], [8, 22, 15, 35], [9, 9, 16, 39], [9, 20, 34, 39], [10, 8, 10, 10], [10, 20, 3, 42], [11, 8, 15, 49],
  [11, 20, 46, 59], [12, 9, 37, 43], [12, 22, 48, 31], [13, 12, 19, 49], [14, 2, 12, 6], [14, 16, 25, 49], [15, 7, 1, 25], [15, 21, 59, 19], [16, 13, 19, 57], [17, 5, 3, 44],
];
/** Lifespring Gold Bonus research: ×0.05 more a level, for 20 levels, from ×1.55 to ×2.5. */
const LIFESPRING_GOLD_GOLD = [
  250_000, 560_000, 1_100_000, 2_800_000, 7_750_000, 19_540_000, 43_580_000, 87_410_000, 160_910_000, 276_620_000,
  449_930_000, 699_340_000, 1_050_000_000, 1_520_000_000, 2_140_000_000, 2_950_000_000, 3_980_000_000, 5_270_000_000, 6_880_000_000, 8_840_000_000,
];
const LIFESPRING_GOLD_TIMES: readonly [days: number, hours: number, minutes: number, seconds: number][] = [
  [0, 20, 0, 0], [1, 4, 21, 9], [1, 12, 53, 11], [1, 21, 54, 33], [2, 7, 49, 19], [2, 19, 6, 5], [3, 8, 17, 16], [3, 23, 58, 44], [4, 18, 49, 30], [5, 17, 31, 29],
  [6, 20, 49, 19], [8, 5, 30, 9], [9, 20, 23, 37], [11, 18, 21, 37], [14, 0, 18, 17], [16, 15, 9, 51], [19, 15, 54, 39], [23, 3, 32, 57], [27, 3, 6, 55], [31, 15, 40, 37],
];
/** Lifespring Damage Amplifier research: ×1.5 more a wave a level, for 30 levels, from ×6.5 to ×50. */
const LIFESPRING_AMPLIFY_GOLD = [
  100_000_000_000, 150_000_000_000, 225_000_000_000, 337_500_000_000, 506_250_000_000,
  759_380_000_000, 1_140_000_000_000, 1_710_000_000_000, 2_560_000_000_000, 3_840_000_000_000,
  5_770_000_000_000, 8_650_000_000_000, 12_970_000_000_000, 19_460_000_000_000, 29_190_000_000_000,
  43_790_000_000_000, 65_680_000_000_000, 98_530_000_000_000, 147_790_000_000_000, 221_680_000_000_000,
  332_530_000_000_000, 498_790_000_000_000, 748_180_000_000_000, 1_120_000_000_000_000, 1_680_000_000_000_000,
  2_530_000_000_000_000, 3_790_000_000_000_000, 5_680_000_000_000_000, 8_520_000_000_000_000, 12_780_000_000_000_000,
];
const LIFESPRING_AMPLIFY_TIMES: readonly [days: number, hours: number, minutes: number, seconds: number][] = [
  [8, 8, 0, 0], [9, 8, 0, 0], [10, 10, 52, 48], [11, 16, 59, 8], [13, 2, 42, 13], [14, 16, 28, 6], [16, 10, 45, 52], [18, 10, 8, 10], [20, 15, 11, 33], [23, 2, 36, 56],
  [25, 21, 10, 10], [28, 23, 42, 35], [32, 11, 11, 42], [36, 8, 41, 54], [40, 17, 25, 20], [45, 14, 42, 47], [51, 2, 4, 43], [57, 5, 12, 29], [64, 1, 59, 35], [71, 18, 33, 8],
  [80, 9, 15, 31], [90, 0, 46, 11], [100, 20, 3, 43], [112, 22, 28, 10], [126, 11, 43, 33], [141, 16, 0, 47], [158, 16, 0, 52], [177, 16, 58, 34], [199, 0, 46, 25], [222, 21, 59, 11],
];
/** Lifespring Lore Bonus research: ×0.1 more Lore a level, for 20 levels, from ×1.1 to ×3. */
const LIFESPRING_CELLS_GOLD = [
  1_000_000_000, 1_500_000_000, 2_250_000_000, 3_380_000_000, 5_060_000_000, 7_590_000_000, 11_390_000_000, 17_090_000_000, 25_630_000_000, 38_440_000_000,
  57_670_000_000, 86_500_000_000, 129_750_000_000, 194_620_000_000, 291_930_000_000, 437_890_000_000, 656_840_000_000, 985_260_000_000, 1_480_000_000_000, 2_220_000_000_000,
];
const LIFESPRING_CELLS_TIMES: readonly [days: number, hours: number, minutes: number, seconds: number][] = [
  [3, 5, 46, 39], [3, 15, 6, 39], [4, 1, 33, 51], [4, 13, 16, 19], [5, 2, 23, 5], [5, 17, 4, 15], [6, 9, 31, 10], [7, 3, 56, 30], [8, 0, 34, 29], [8, 23, 41, 2],
  [10, 1, 33, 57], [11, 6, 33, 13], [12, 15, 1, 13], [14, 3, 22, 58], [15, 20, 6, 31], [17, 17, 43, 18], [19, 20, 48, 30], [22, 6, 1, 31], [24, 22, 6, 30], [27, 21, 52, 53],
];
/** Aurum Bloom Bonus research: ×0.15 more on Aurum Bloom's Bonus a level, for
 * 25 levels, to +3.75; Aurum Bloom Chance's 20 levels (+1% Golden Chance a
 * level) are its first 20 levels' Gold and times. */
const AURUM_BLOOM_GOLD = [
  1_000_000, 1_310_000, 1_850_000, 3_550_000, 8_500_000, 20_290_000, 44_330_000, 88_160_000, 161_660_000, 277_370_000,
  450_680_000, 700_090_000, 1_050_000_000, 1_520_000_000, 2_140_000_000, 2_950_000_000, 3_980_000_000, 5_270_000_000, 6_880_000_000, 8_840_000_000,
  11_220_000_000, 14_080_000_000, 17_480_000_000, 21_490_000_000, 26_190_000_000,
];
const AURUM_BLOOM_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [1, 16, 0], [2, 0, 21], [2, 8, 53], [2, 17, 54], [3, 3, 49], [3, 15, 6], [4, 4, 17], [4, 19, 58], [5, 14, 49], [6, 13, 31],
  [7, 16, 49], [9, 1, 30], [10, 16, 23], [12, 14, 21], [14, 20, 18], [17, 11, 9], [20, 11, 54], [23, 23, 32], [27, 23, 6], [32, 11, 40],
  [37, 14, 19], [43, 8, 12], [49, 18, 27], [56, 22, 16], [64, 20, 50],
];
/** Voidwell Damage research: 0.2% more of an enemy's total HP a turn a level,
 * for 10 levels, to 2%, so 50 turns fell any enemy it reaches. */
const VOIDWELL_DAMAGE_GOLD = [
  20_000_000, 20_810_000, 21_850_000, 24_050_000, 29_500_000, 41_790_000, 66_330_000, 110_660_000, 184_660_000, 300_870_000,
];
/** Voidwell Gold Bonus research: ×0.5 more Gold a level, for 20 levels, to ×11. */
const VOIDWELL_GOLD_GOLD = [
  20_000_000, 21_410_000, 23_120_000, 26_630_000, 35_837_838, 58_248_649, 106_162_162, 197_870_270, 358_875_676, 623_091_892,
  1_030_000_000, 1_640_000_000, 2_520_000_000, 3_750_000_000, 5_410_000_000, 7_630_000_000, 10_520_000_000, 14_240_000_000, 18_940_000_000, 24_800_000_000,
];
/** Both Voidwell projects' times; Voidwell Damage takes the first 10. */
const VOIDWELL_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [1, 15, 59], [2, 0, 21], [2, 8, 53], [2, 17, 54], [3, 3, 49], [3, 15, 6], [4, 4, 17], [4, 19, 58], [5, 14, 49], [6, 13, 31],
  [7, 16, 49], [9, 1, 30], [10, 16, 23], [12, 14, 21], [14, 20, 18], [17, 11, 9], [20, 11, 54], [23, 23, 32], [27, 23, 6], [32, 11, 40],
];
/** Common Drop Chance research: +0.1% a level on a boss's chance of a
 * Common piece, for 10 levels, to 1%. */
const COMMON_DROP_GOLD = [
  5_000_000, 40_000_000, 114_250_000, 282_700_000, 610_030_000, 1_170_000_000, 2_030_000_000, 3_290_000_000, 5_020_000_000, 7_320_000_000,
];
const COMMON_DROP_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [4, 4, 0], [4, 12, 21], [4, 20, 50], [5, 5, 39], [5, 14, 58], [6, 1, 1], [6, 12, 0], [7, 0, 10], [7, 13, 45], [8, 5, 0],
];
/** Daily Mission Materials research: one upgrade material more a daily
 * mission a level, for 50 levels, to 50. */
const MISSION_MATERIALS_GOLD = [
  1_200_000, 4_200_000, 25_200_000, 82_200_000, 192_300_000, 376_300_000, 649_300_000, 1_030_000_000, 1_500_000_000, 2_100_000_000,
  3_000_000_000, 3_900_000_000, 5_100_000_000, 6_500_000_000, 8_200_000_000, 10_100_000_000, 12_200_000_000, 14_700_000_000, 17_500_000_000, 20_500_000_000,
  24_000_000_000, 27_700_000_000, 31_900_000_000, 36_500_000_000, 41_400_000_000, 46_800_000_000, 52_700_000_000, 59_050_000_000, 65_800_000_000, 73_100_000_000,
  81_000_000_000, 89_300_000_000, 98_300_000_000, 107_800_000_000, 117_900_000_000, 128_600_000_000, 139_900_000_000, 151_900_000_000, 164_600_000_000, 177_900_000_000,
  192_000_000_000, 206_700_000_000, 222_200_000_000, 238_500_000_000, 255_500_000_000, 273_300_000_000, 292_010_000_000, 311_400_000_000, 331_700_000_000, 352_900_000_000,
];
const MISSION_MATERIALS_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [1, 9, 19], [1, 10, 11], [1, 11, 6], [1, 12, 6], [1, 13, 12], [1, 14, 25], [1, 15, 46], [1, 17, 14], [1, 18, 51], [1, 20, 37],
  [1, 22, 33], [2, 0, 38], [2, 2, 53], [2, 5, 20], [2, 7, 57], [2, 10, 45], [2, 13, 45], [2, 16, 57], [2, 20, 21], [2, 23, 57],
  [3, 3, 46], [3, 7, 48], [3, 12, 4], [3, 16, 33], [3, 21, 15], [4, 2, 12], [4, 7, 23], [4, 12, 48], [4, 18, 28], [5, 0, 23],
  [5, 6, 32], [5, 12, 58], [5, 19, 38], [6, 2, 34], [6, 9, 47], [6, 17, 15], [7, 0, 59], [7, 9, 0], [7, 17, 18], [8, 1, 52],
  [8, 10, 43], [8, 19, 52], [9, 5, 17], [9, 15, 1], [10, 1, 2], [10, 11, 20], [10, 21, 57], [11, 8, 52], [11, 20, 5], [12, 7, 36],
];
/** Each familiar's Cooldown research: 1 turn off a level, for 25 levels, all
 * five on this Gold and these times (about 1.81 trillion Gold and 577 days each). */
const FAMILIAR_GOLD = [
  30_000_000, 60_050_000, 91_600_000, 132_150_000, 201_200_000, 336_250_000, 598_800_000, 1_080_000_000, 1_910_000_000, 3_250_000_000,
  5_330_000_000, 8_410_000_000, 12_830_000_000, 18_980_000_000, 27_340_000_000, 38_450_000_000, 52_940_000_000, 71_530_000_000, 95_050_000_000, 124_400_000_000,
  160_630_000_000, 204_870_000_000, 258_370_000_000, 322_540_000_000, 398_880_000_000,
];
const FAMILIAR_TIMES: readonly [days: number, hours: number, minutes: number][] = [
  [1, 14, 53], [1, 23, 14], [2, 7, 47], [2, 16, 54], [3, 3, 4], [3, 14, 56], [4, 5, 11], [4, 22, 39], [5, 20, 13], [6, 22, 51],
  [8, 7, 37], [9, 23, 39], [12, 0, 6], [14, 10, 17], [17, 7, 29], [20, 17, 6], [24, 16, 35], [29, 7, 26], [34, 15, 14], [40, 17, 36],
  [47, 16, 12], [55, 12, 46], [64, 9, 5], [74, 6, 59], [85, 8, 22],
];
/** A schedule's level `i` of `target`, adding `value`, at its listed Gold and
 * days, hours and minutes (and seconds, where it lists them). */
const scheduled = (target: ResearchTarget, value: number, gold: readonly number[], times: readonly (readonly number[])[]) =>
  gold.map((g, i) => {
    const [days = 0, hours = 0, minutes = 0, seconds = 0] = times[i]!;
    return levelOf(target, value, g, (days * 24 + hours) * 60 + minutes + seconds / 60);
  });

/** Offline Gold Multiplier research (+0.5% of the Recent Gold per Hour a
 * level, 5 tenths, for 100 levels, from 10% to 60%): Critical Chance's Gold and hours. */
const offlineMultiplierLevels = () => critLevels("offlineGoldMultiplier").map((level): ResearchLevel => ({
  ...level, effect: { target: "offlineGoldMultiplier", op: "add", value: 5 },
}));

/** Offline Gold Duration research (+10 minutes a level, for 60 levels, from
 * 2 hours to 12): Offline Gold Multiplier's level n, its Gold and hours each
 * 1.02^(n − 1) times more (30 Gold and 15 seconds at level 1, about 6.3
 * million Gold and 64 hours at 60). */
const offlineDurationLevels = () => offlineMultiplierLevels().slice(0, 60).map((level, i): ResearchLevel => ({
  gold: Math.round(level.gold * intPow(1.02, i)),
  hours: level.hours * intPow(1.02, i),
  effect: { target: "offlineGoldMinutes", op: "add", value: 10 },
}));

/** Golden Scarab Effect research (+2% of a boost's effect a level, for
 * 100 levels, to 300%): Critical Chance's Gold and hours, as Offline Gold
 * Multiplier's. */
const scarabEffectLevels = () => critLevels("scarabEffect");

/** Golden Scarab Duration (+2% of a boost's time a level, for 100 levels)
 * and Cooldown (2 seconds off a level, for 90): Offline Gold Duration's
 * curve, Golden Scarab Effect's level n with its Gold and hours each
 * 1.02^(n − 1) times more, carried on past its 60 levels (about 55 million
 * Gold and 34 days at level 100). */
const scarabTimeLevels = (target: "scarabDuration" | "scarabCooldown", length: number, value: number) =>
  critLevels(target).slice(0, length).map((level, i): ResearchLevel => ({
    gold: Math.round(level.gold * intPow(1.02, i)),
    hours: level.hours * intPow(1.02, i),
    effect: { target, op: "add", value },
  }));

/** Charged Shot research (+1% of ATK a turn waited, a level, for 100
 * levels): Critical Factor's hours, at ten times its Gold: level n costs
 * 300 + 80 × (n − 1)³ (300, 380, 940 … 107,000 at level 12, 1.4 million at
 * 27, 16 million at 60, 78 million at 100; about 1.96 billion in all). */
const chargedShotLevels = () => critLevels("chargedShotPercent").map((level): ResearchLevel => ({
  ...level, gold: 10 * level.gold, effect: { target: "chargedShotPercent", op: "add", value: 1 },
}));

/** Parry % research: +0.2% Parry % a level (2 tenths), for 50 levels.
 * Level n costs 5,000 + 610 × (n⁴ − 1) + 7 × (n⁵ − 1) Gold, three
 * significant figures (5,000 at level 1, 10.1 million at 11, 96.8 million
 * at 19, 997 million at 33, 6 billion at 50; about 59.4 billion in all), and
 * takes n² + 55 × n − 3 minutes (53 at level 1, 111 at 2, 87.5 hours at 50;
 * about 78 days in all). */
const parryLevels = () => Array.from({ length: 50 }, (_, i): ResearchLevel => {
  const n = i + 1;
  return {
    gold: neat(5000 + 610 * (intPow(n, 4) - 1) + 7 * (intPow(n, 5) - 1)),
    hours: (n * n + 55 * n - 3) / 60,
    effect: { target: "parryPercent", op: "add", value: 2 },
  };
});

/** Faster Trainers (+2% training speed a level), for 100 levels. The n-th
 * level costs 250 × n + 2 × n³ Gold: a linear start that grows cubic (2.03
 * million Gold at level 100; about 52.3 million in all). It takes Research
 * Speed's time (`ARCHIVE_MINUTES`) or 1.75 × n + n² / 20 hours, whichever is
 * shorter: Research Speed's to level 27 (1 minute first, 82 hours at 27),
 * then the quadratic (88 hours at 28, 28 days at 100; about 2.9 years in
 * all), since a speed-up research is no slower to learn than Research Speed. */
const fasterTrainersLevels = () => Array.from({ length: 100 }, (_, i): ResearchLevel => ({
  gold: 250 * (i + 1) + 2 * intPow(i + 1, 3),
  hours: Math.min(ARCHIVE_MINUTES[i]! / 60, 1.75 * (i + 1) + ((i + 1) * (i + 1)) / 20),
  effect: { target: "trainingSpeed", op: "add", value: 0.02 },
}));

/** Training Discount: 0.5% off a trainer's Gold a level (5 tenths), for 99
 * levels. Level n costs 30 + 8 × m³ × 120 / (m + 120) Gold, m = n − 1,
 * rounded (30 at level 1, 9,784 at 12, 103,000 at 26, 1.05 million at 59,
 * 4.14 million at 99; 114 million in all): cubic, easing toward square.
 * Level 1 takes 30 seconds; level n after it C(n + 3, 3) − 4 minutes
 * (6, 16, 31, 52, 80, 116 …), tapered from level 8 on by 55 / (55 + d −
 * d² / 625), d = n − 7, rounded (13,554 at 50, 49 days at 99; about four
 * years in all). */
const trainingDiscountLevels = () => Array.from({ length: 99 }, (_, i): ResearchLevel => {
  const n = i + 1, m = n - 1, d = Math.max(0, n - 7);
  const minutes = n === 1 ? 0.5 : Math.round((((n + 1) * (n + 2) * (n + 3)) / 6 - 4) * 55 / (55 + d - (d * d) / 625));
  return { gold: 30 + Math.round((8 * m * m * m * 120) / (m + 120)), hours: minutes / 60, effect: { target: "trainingDiscount", op: "add", value: 5 } };
});

/** Dash: +1 tile dashed a level, for 25 levels. Each level starts from
 * 250 × n Gold and 1.75 × n hours and grows steeper: Gold
 * doubles each level and time grows 20% (250 Gold and 1.75 hours at level
 * 1, about 105 billion Gold and 145 days at 25; 201 billion and 697 days in
 * all), since a faster pace of play is worth the most. End Rush follows the
 * same schedule. */
const dashLevels = (target: ResearchTarget) => Array.from({ length: 25 }, (_, i): ResearchLevel => ({
  gold: 250 * (i + 1) * intPow(2, i),
  hours: 1.75 * (i + 1) * intPow(1.2, i),
  effect: { target, op: "add", value: 1 },
}));

/** Charge Shot Limit: +0.2 to Charged Shot's cap a level, for 35 levels
 * (×3 to ×10). Gold is Dash's a thousand times over (250,000 × n × 2^(n−1):
 * 250,000 at level 1, 1.3 billion at 10, 105 trillion at 25, 150
 * quadrillion at 35). Time is three times Dash's in all (2,092 days), spread
 * as Dash Regen's is, level n weighing n × 1.12^(n−1) (about 4.25 hours at
 * level 1 and 293 days at 35). */
const chargeShotLimitLevels = (): ResearchLevel[] => {
  const n = 35, dash = dashLevels("dashTiles"), hoursTotal = 3 * dash.reduce((a, l) => a + l.hours, 0);
  const weights = Array.from({ length: n }, (_, i) => (i + 1) * intPow(1.12, i)), sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w, i): ResearchLevel => ({
    gold: 1000 * 250 * (i + 1) * intPow(2, i),
    hours: (hoursTotal * w) / sum,
    effect: { target: "chargedShotCap", op: "add", value: 2 },
  }));
};

/** A boosting provision's research (the Vanguard Banner's and Aegis
 * charm's Multiplier, +10 points a level for 28 levels, and Duration, +10
 * turns a level for 25): Dash's Gold (250 × n × 2^(n−1)), its time growing
 * 18% a level rather than 20% (1.75 × n × 1.18^(n−1) hours: 1 hour 45
 * minutes at level 1, about 97 days at 25 and 178 days at 28; Gold about
 * 105 billion at 25 and 940 billion at 28). */
const boostLevels = (target: ResearchTarget, length: number) => Array.from({ length }, (_, i): ResearchLevel => ({
  gold: 250 * (i + 1) * intPow(2, i),
  hours: 1.75 * (i + 1) * intPow(1.18, i),
  effect: { target, op: "add", value: 10 },
}));

/** Dash Regen: +1 dashed step with Regen a level, for 35 levels, in all
 * exactly Dash's Gold and time, spread more gently: level n weighs
 * n × 1.6^(n−1) of the Gold and n × 1.12^(n−1) of the time (about 260 Gold
 * and 1.4 hours at level 1, 79 billion Gold and 97 days at 35), the Gold's
 * rounding left on the last level. */
const dashRegenLevels = (): ResearchLevel[] => {
  const dash = dashLevels("dashTiles"), n = 35;
  const share = (total: number, growth: number) => {
    const weights = Array.from({ length: n }, (_, i) => (i + 1) * intPow(growth, i));
    const sum = weights.reduce((a, b) => a + b, 0);
    return weights.map((w) => (total * w) / sum);
  };
  const goldTotal = dash.reduce((a, l) => a + l.gold, 0), hoursTotal = dash.reduce((a, l) => a + l.hours, 0);
  const gold = share(goldTotal, 1.6).map(Math.round), hours = share(hoursTotal, 1.12);
  gold[n - 1]! += goldTotal - gold.reduce((a, b) => a + b, 0);
  return gold.map((g, i) => ({ gold: g, hours: hours[i]!, effect: { target: "dashRegenSteps", op: "add", value: 1 } }));
};

/** Warp Loot: +2% a level, for 50 levels. Gold is Dash's for the first 25
 * levels (250 × n × 2^(n−1), 105 billion at 25), then 40% more each level
 * (about 470 trillion at 50; 1.6 quadrillion in all). Time is Dash's in all
 * (697 days), spread so level n weighs n × 1.095^(n−1): Dash's growth
 * stretched over twice the levels (26 minutes at level 1, 9.7 hours at 10,
 * 3.9 days at 25 and 76 days at 50). */
const warpLootLevels = (): ResearchLevel[] => {
  const n = 50, dash = dashLevels("dashTiles"), last = dash[dash.length - 1]!.gold;
  const hoursTotal = dash.reduce((a, l) => a + l.hours, 0);
  const weights = Array.from({ length: n }, (_, i) => (i + 1) * intPow(1.095, i)), sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w, i): ResearchLevel => ({
    gold: dash[i]?.gold ?? Math.round(last * intPow(1.4, i + 1 - dash.length)),
    hours: (hoursTotal * w) / sum,
    effect: { target: "warpLoot", op: "add", value: 2 },
  }));
};

/** Max Interest's limits by level, up from 50 Silver a floor. */
const INTEREST_CAPS = [100, 200, 350, 500, 750, 1000, 1500, 2000, 2750, 3750, 5000, 6500, 8250, 10000, 12500, 15000, 20000, 25000, 35000, 50000];
/** Max Interest: Phoenix Spark Count's schedule (500 × (1 + n(n+1)/2) Gold, 8 × n
 * hours) with its Gold raised 20% compounding a level, to the nearest 100
 * (500 Gold at level 1, about 3 million at 20 and 11.5 million in all). At
 * the full limit each level pays back its Gold in 10 floors at first and in
 * 100 to 370 floors from level 8 on, counting Silver as Gold. */
const maxInterestLevels = () => INTEREST_CAPS.map((value, i): ResearchLevel => ({
  gold: Math.round((500 * (1 + (i * (i + 1)) / 2) * intPow(1.2, i)) / 100) * 100,
  hours: 8 * (i + 1),
  effect: { target: "interestCap", op: "set", value },
}));

/** Buy Quantity: one level for each quantity past x1 (x5, x10, x25,
 * x100, Max), 1,000 to 100,000 Gold and 4 to 48 hours. */
const BUY_QUANTITY_LEVELS: [gold: number, hours: number][] = [[1000, 4], [5000, 12], [25000, 24], [50000, 36], [100000, 48]];

/** Avenging Angel: Buy Quantity's schedule at ten times the Gold, 10,000
 * to 1,000,000 Gold and 4 to 48 hours. */
const AVENGING_ANGEL_LEVELS = BUY_QUANTITY_LEVELS.map(([gold, hours]): ResearchLevel => ({ gold: gold * 10, hours, effect: { target: "avengingAngel", op: "add", value: 1 } }));

/** Ignore More and Target More: one floor fewer to regain a use a level,
 * for 90 levels (100 floors down to 10). Phoenix Spark Count's Gold (500 ×
 * (1 + n(n−1)/2) at level n), plus `cubic` × n³, raised `growth`
 * compounding a level, to the nearest 100 (Ignore More: ×1.05 a level,
 * 2.1 billion in all; Target More: ×1.1, 85.4 billion), and n² / 10
 * hours (6 minutes at level 1, 34 days at 90, about 2.8 years in all). */
const regainLevels = (target: ResearchTarget, growth: number, cubic = 0) => Array.from({ length: 90 }, (_, i): ResearchLevel => ({
  gold: Math.round(((500 * (1 + (i * (i + 1)) / 2) + cubic * intPow(i + 1, 3)) * intPow(growth, i)) / 100) * 100,
  hours: ((i + 1) * (i + 1)) / 10,
  effect: { target, op: "add", value: -1 },
}));
/** Ignore Count: +1 Ignore use a level, for nine levels (1 use up to 10).
 * Steeper than Phoenix Spark Count, less than Target Count: 100,000 Gold at level
 * 1, five times as much each level (39 billion at 9, 48.8 billion in all),
 * and 12 × n hours (540 in all). */
const ignoreCountLevels = () => Array.from({ length: 9 }, (_, i): ResearchLevel => ({
  gold: 100_000 * intPow(5, i),
  hours: 12 * (i + 1),
  effect: { target: "ignorePerRun", op: "add", value: 1 },
}));
/** Target Count: +1 Target use a level, for four levels (1 use up to 5),
 * ten times the Gold and twice the time each level. */
const TARGET_COUNT_LEVELS: [gold: number, hours: number][] = [[10_000_000, 24], [100_000_000, 48], [1_000_000_000, 96], [10_000_000_000, 192]];

/** Shrine research. Floors Required: −1 floor a level for 100 levels;
 * level n costs 100,000 + 120,000 × (n − 1) + 10,000 × (n − 1)(n − 2) Gold
 * (100k, 220k, 360k … 109 million at 100, about 3.84 billion in all) and
 * takes 99 + 102 × (n − 1) + 1.5 × (n − 1)(n − 2) minutes (99, 201, 306 …
 * 24,750 at 100, about 694 days in all). */
const shrineFloorLevels = () => Array.from({ length: 100 }, (_, i): ResearchLevel => ({
  gold: 100_000 + 120_000 * i + 10_000 * i * (i - 1),
  hours: (99 + 102 * i + (3 * i * (i - 1)) / 2) / 60,
  effect: { target: "shrineFloors", op: "add", value: -1 },
}));
/** Standard Boon Bonus: +1% a level for 25 levels. Its Gold climbs
 * steeply, then eases (about 1 billion at level 9, 10 billion at 14, 100
 * billion at 21; 1.08 trillion in all); its minutes are 99, 334, 579, 864,
 * then each step 40 longer than the last (16,089 at 25, 109 days in all). */
const STANDARD_BOON_GOLD = [
  100e3, 314e3, 987e3, 3.1e6, 9.75e6, 30.6e6, 96.2e6, 302e6, 950e6, 1.52e9, 2.44e9, 3.9e9, 6.25e9,
  10e9, 13.8e9, 19e9, 26.2e9, 36.2e9, 49.9e9, 68.9e9, 95e9, 122e9, 157e9, 202e9, 260e9,
];
/** `first` minutes, then each step `more` longer than the step before. */
function steps(first: readonly number[], length: number, more: number) {
  const out = [...first];
  while (out.length < length) out.push(2 * out.at(-1)! - out.at(-2)! + more);
  return out;
}
const STANDARD_BOON_MINUTES = steps([99, 334, 579, 864], 25, 40);
/** Improve Trade-off Boons: +1% a level for 10 levels, 600 million to 4.9
 * billion Gold, 1,499 minutes then 840 more a level. */
const TRADEOFF_GOLD = [600e6, 700e6, 800e6, 900e6, 1e9, 1.25e9, 1.6e9, 2.2e9, 3.2e9, 4.9e9];
/** Ban Boons: one ban more a level, for eight levels. */
const BAN_LEVELS: [gold: number, minutes: number][] = [
  [10e6, 3333], [100e6, 6666], [1e9, 13333], [10e9, 29999], [100e9, 59999], [1e12, 119999], [100e12, 239999], [1e15, 479999],
];
/** Auto Pick Ranking: one boon ranked more a level, for 32 levels. Its
 * Gold steepens fast, then eases (about 1 billion at level 11, 10 billion
 * at 18, 100 billion at 30; 837 billion in all); its minutes are 2,866,
 * then each step 22 longer than the last, from 335 (23,481 at 32, 255 days
 * in all). */
const RANKING_GOLD = [
  100e3, 180e3, 875e3, 4.46e6, 15.7e6, 31.1e6, 61.7e6, 123e6, 243e6, 483e6, 960e6, 1.35e9, 1.9e9, 2.68e9, 3.77e9, 5.3e9,
  7.46e9, 10.5e9, 12.7e9, 15.4e9, 18.7e9, 22.6e9, 27.4e9, 33.2e9, 40.2e9, 48.7e9, 59e9, 71.5e9, 86.7e9, 105e9, 121e9, 140e9,
];
const RANKING_MINUTES = steps([2866, 3201], 32, 22);
/** One level adding `value` to `target`, for `gold` and `minutes`. */
const levelOf = (target: ResearchTarget, value: number, gold: number, minutes: number): ResearchLevel =>
  ({ gold, hours: minutes / 60, effect: { target, op: "add", value } });
const SHRINES = { research: "unlockShrines", level: 1 } as const;

/** `n` rounded to three significant figures, so long schedules read neatly. */
function neat(n: number) {
  let unit = 1;
  while (n >= 1000 * unit) unit *= 10;
  return Math.round(n / unit) * unit;
}
/** A long research schedule, per docs/RESEARCH_CURVES.md: the hand-set
 * `first` levels, then C(n) × n^`power` to level `length`, three significant
 * figures. C rises smoothly from the last hand-set level's (first[k−1] / k^power)
 * to `end` at the last level, as C(n) = top − k / (n + `bend`): fastest just
 * after the hand-set levels, a larger `bend` straighter. */
function curve(first: readonly number[], power: number, length: number, end: number, bend: number) {
  const k0 = first.length, c0 = first[k0 - 1]! / intPow(k0, power);
  const k = ((end - c0) * (k0 + bend) * (length + bend)) / (length - k0), top = end + k / (length + bend);
  return Array.from({ length }, (_, i) => first[i] ?? neat((top - k / (i + 1 + bend)) * intPow(i + 1, power)));
}
/** Research Speed's and Research Cost Discount's Gold: the first ten levels
 * by hand (40 to 12,120), then about C × n³, C rising from 12.1 to 20 (20
 * million Gold at level 100). */
const ARCHIVE_GOLD = curve([40, 83, 211, 522, 1120, 2100, 3580, 5670, 8470, 12120], 3, 100, 20, 12);
/** Their minutes: the first ten by hand (1 to 391), then about C × n², C
 * rising from 3.9 to 14.4 (144,000 minutes, 100 days, at level 100, before
 * the Research Speed already done shortens it). */
const ARCHIVE_MINUTES = curve([1, 9, 23, 44, 73, 112, 162, 225, 301, 391], 2, 100, 14.4, 137);
/** Research Speed (+2% research speed a level) and Research Cost Discount
 * (0.3% off every research's Gold a level), for 100 levels each. */
const archiveLevels = (effect: ResearchEffect) =>
  ARCHIVE_GOLD.map((gold, i): ResearchLevel => ({ gold, hours: ARCHIVE_MINUTES[i]! / 60, effect }));

/** Golden Floor Chance (+0.5% a level, to 30% at 60) and Golden Floor
 * Multiplier (+×0.1 a level, to ×10 at 80): Gold for good on every climb,
 * so among the dearest research. Both open with the same ten levels by
 * hand (5,000 to 1.95 million Gold, 10 minutes to 9 hours 10), then C × n³
 * Gold, C rising to 11,600 (2.51 billion at Chance's level 60, about 34
 * billion in all) or 9,800 (5.02 billion at Multiplier's level 80, about 94
 * billion), and C × n² minutes, C rising to 12 (30 days at 60) or 9 (40
 * days at 80). */
const GOLDEN_GOLD = [5000, 15000, 40000, 90000, 180000, 330000, 560000, 900000, 1350000, 1950000];
const GOLDEN_MINUTES = [10, 30, 60, 100, 150, 210, 280, 360, 450, 550];
function goldenLevels(effect: ResearchEffect, length: number, goldEnd: number, minutesEnd: number) {
  const gold = curve(GOLDEN_GOLD, 3, length, goldEnd, 30), minutes = curve(GOLDEN_MINUTES, 2, length, minutesEnd, 40);
  return gold.map((g, i): ResearchLevel => ({ gold: g, hours: minutes[i]! / 60, effect }));
}

/** The research library, in the order the Archives list it. */
export const RESEARCH = {
  researchSpeed: {
    name: "Research Speed",
    description: "Archivist research takes less time.",
    categories: ["progression"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "researchSpeed" }],
    levels: archiveLevels({ target: "researchSpeed", op: "add", value: 0.02 }),
  },
  researchCostDiscount: {
    name: "Research Cost Discount",
    description: "Research costs less Gold.",
    categories: ["progression"],
    requires: [{ upgrade: "archives" }],
    levels: archiveLevels({ target: "researchCost", op: "add", value: -3 }),
  },
  potionHp: {
    name: "Potion HP",
    description: "Potions restore more HP.",
    categories: ["defense"],
    requires: [{ upgrade: "greaterHeal" }],
    levels: hundredLevels("potionHeal", 20),
  },
  regen: {
    name: "Regen",
    description: "Turns regain more HP.",
    categories: ["defense"],
    requires: [{ upgrade: "regenResearch" }],
    levels: hundredLevels("regenPercent", 3),
  },
  attack: {
    name: "ATK",
    description: "Start climbs with more ATK.",
    categories: ["offense"],
    requires: [{ upgrade: "archives" }],
    levels: hundredLevels("attackPercent", 2),
  },
  critChance: {
    name: "Critical Chance",
    description: "Your strikes is more likely to be a critical hit.",
    categories: ["offense"],
    requires: [{ upgrade: "critical" }],
    levels: critLevels("critChancePercent"),
  },
  critFactor: {
    name: "Critical Factor",
    description: "A critical hit multiplies your ATK by more.",
    categories: ["offense"],
    requires: [{ upgrade: "critical" }],
    levels: critLevels("critFactorPercent"),
  },
  superCritChance: {
    name: "Super Critical Chance",
    description: "Critical hits are more likely to be a Super Critical hit.",
    categories: ["offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "superCritical" }, { goalUnlock: "superCriticalResearch" }],
    levels: superCritLevels("superCritChance", 50, 1),
  },
  superCritFactor: {
    name: "Super Critical Factor",
    description: "Super Critical hits multiply a critical hit by more.",
    categories: ["offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "superCritical" }, { goalUnlock: "superCriticalResearch" }],
    levels: superCritLevels("superCritFactorPercent", 40, 2),
  },
  chargedShot: {
    name: "Charged Shot",
    description: "While a ready shot waits unfired, its ATK increases each turn.",
    categories: ["offense"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "chargedShot" }],
    levels: chargedShotLevels(),
  },
  chargeShotLimit: {
    name: "Charge Shot Limit",
    description: "Raise the most Charged Shot can multiply an arrow's ATK.",
    categories: ["offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "chargeShotLimitBreak" }],
    levels: chargeShotLimitLevels(),
  },
  shardAttack: {
    name: "Shard ATK",
    description: "ATK shards raise ATK by more.",
    categories: ["offense"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "shardAttack" }],
    levels: hundredLevels("shardAttackPercent", 2),
  },
  defense: {
    name: "DEF",
    description: "Start climbs with more DEF.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }],
    levels: hundredLevels("defensePercent", 3),
  },
  shardDefense: {
    name: "Shard DEF",
    description: "DEF shards raise DEF by more.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "shardDefense" }],
    levels: hundredLevels("shardDefensePercent", 3),
  },
  parry: {
    name: "Parry %",
    description: "Reduce more parried strike damage.",
    categories: ["defense"],
    requires: [{ upgrade: "parry" }, { goalUnlock: "parryPercent" }],
    levels: parryLevels(),
  },
  shieldHp: {
    name: "Shield HP",
    description: "Your shield holds more HP.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { upgrade: "heroShield" }, { goalUnlock: "aetherShield" }],
    levels: SHIELD_HP_GOLD.map((gold, i): ResearchLevel => ({ gold: gold * 1e6, hours: SHIELD_HP_MINUTES[i]! / 60, effect: { target: "shieldHpPercent", op: "add", value: 2 } })),
  },
  regrowShield: {
    name: "Regrow Shield",
    description: "Regrow a broken shield in fewer turns.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { upgrade: "regrowShield" }, { goalUnlock: "aetherShield" }],
    levels: REGROW_SHIELD_GOLD.map((gold, i): ResearchLevel => ({ gold: gold * 1e6, hours: REGROW_SHIELD_SECONDS[i]! / 3600, effect: { target: "regrowTurns", op: "add", value: 10 } })),
  },
  shieldRegen: {
    name: "Shield Regen",
    description: "Your shield regains HP from your Regen each turn.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { upgrade: "shieldRegen" }],
    levels: shieldSkillLevels("shieldRegenPercent", SHIELD_REGEN_SECONDS),
  },
  shieldThorns: {
    name: "Shield Thorns",
    description: "An enemy striking your shield takes a share of your Thorns damage.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { upgrade: "shieldThorns" }],
    levels: shieldSkillLevels("shieldThornsPercent", SHIELD_THORNS_SECONDS),
  },
  assassinCritChance: {
    name: "Assassin Critical Chance",
    description: "Assassins' strikes are less likely to be critical.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "assassinResearch" }],
    levels: assassinCutLevels("assassinCritChanceCut"),
  },
  assassinCritFactor: {
    name: "Assassin Critical Factor",
    description: "Assassins' critical strikes multiply their damage by less.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "assassinResearch" }],
    levels: assassinCutLevels("assassinCritFactorCut"),
  },
  venomEffect: {
    name: "Venomous Effect",
    description: "Each venom stack cuts your Regen by less.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "venomResearch" }],
    levels: assassinCutLevels("venomEffectCut", 3),
  },
  venomDuration: {
    name: "Venomous Duration",
    description: "Each venom stack wears off sooner.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "venomResearch" }],
    levels: assassinCutLevels("venomDurationCut", 3),
  },
  snareChance: {
    name: "Snare Chance",
    description: "Ensnaring enemies' hits are less likely to snare you.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "snareResearch" }],
    levels: assassinCutLevels("snareChanceCut", 6),
  },
  snareDuration: {
    name: "Snare Duration",
    description: "Each snare wears off sooner.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "snareResearch" }],
    levels: assassinCutLevels("snareDurationCut", 6),
  },
  maxHp: {
    name: "Max HP",
    description: "Start climbs with higher max HP.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }],
    levels: hundredLevels("maxHpPercent", 3),
  },
  shroud: {
    name: "Shroud",
    description: "Block more damage at the start of each fight.",
    categories: ["defense"],
    requires: [{ upgrade: "shroud" }],
    levels: hundredLevels("shroudPercent", 4),
  },
  avengingAngel: {
    name: "Avenging Angel",
    description: "When Angel Wings raises you, enemies left on the floor are cut down.",
    categories: ["defense"],
    requires: [{ upgrade: "avengingAngel" }],
    levels: AVENGING_ANGEL_LEVELS,
  },
  moveSpeed: {
    name: "Movement Speed",
    description: "Increase max game speed.",
    categories: ["qualityOfLife"],
    requires: [{ upgrade: "moveSpeed" }],
    levels: countLevels("moveSpeed", 6),
  },
  dash: {
    name: "Dash",
    description: "Dash across more empty tiles toward each target.",
    categories: ["abilities"],
    requires: [{ upgrade: "dash" }],
    levels: dashLevels("dashTiles"),
  },
  endRush: {
    name: "End Rush",
    description: "Cross more empty tiles at once to the stairs.",
    categories: ["abilities"],
    requires: [{ upgrade: "endRush" }],
    levels: dashLevels("endRushTiles"),
  },
  dashRegen: {
    name: "Dash Regen",
    description: "The first dashed steps regain HP by Regen.",
    categories: ["abilities"],
    requires: [{ upgrade: "dashRegen" }],
    levels: dashRegenLevels(),
  },
  vanguardBannerMultiplier: {
    name: "Vanguard Banner Multiplier",
    description: "Each Vanguard Banner raises ATK by 10 points more.",
    categories: ["offense"],
    requires: [{ upgrade: "whetstoneProvision" }],
    levels: boostLevels("vanguardBannerPercent", 28),
  },
  vanguardBannerDuration: {
    name: "Vanguard Banner Duration",
    description: "Each Vanguard Banner lasts 10 turns more.",
    categories: ["offense"],
    requires: [{ upgrade: "whetstoneProvision" }],
    levels: boostLevels("vanguardBannerTurns", 25),
  },
  aegisCharmMultiplier: {
    name: "Aegis Charm Multiplier",
    description: "Each Aegis charm raises DEF by 10 points more.",
    categories: ["defense"],
    requires: [{ upgrade: "aegisProvision" }],
    levels: boostLevels("aegisCharmPercent", 28),
  },
  aegisCharmDuration: {
    name: "Aegis Charm Duration",
    description: "Each Aegis charm lasts 10 turns more.",
    categories: ["defense"],
    requires: [{ upgrade: "aegisProvision" }],
    levels: boostLevels("aegisCharmTurns", 25),
  },
  sparkCount: {
    name: "Phoenix Spark Count",
    description: "Each run has one more Phoenix Spark charge.",
    categories: ["abilities"],
    requires: [{ anyUpgrade: ["phoenixSpark", "undos"] }],
    levels: countLevels("sparks", 8),
    levelsPer: { upgrades: ["phoenixSpark", "undos"], levels: 4 },
  },
  fasterTrainers: {
    name: "Faster Trainers",
    description: "Training takes less time.",
    categories: ["progression"],
    requires: [{ upgrade: "fasterTrainers" }],
    levels: fasterTrainersLevels(),
  },
  trainingDiscount: {
    name: "Training Discount",
    description: "Training costs less Gold.",
    categories: ["economy"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "trainingDiscount" }],
    levels: trainingDiscountLevels(),
  },
  buyQuantity: {
    name: "Buy Quantity",
    description: "Train more levels at once. Training many ranks speeds up training: ×2 at 5 ranks, ×3 at 10, ×5 at 25 and ×10 at 100.",
    categories: ["qualityOfLife"],
    requires: [{ upgrade: "buyQuantity" }],
    levels: BUY_QUANTITY_LEVELS.map(([gold, hours]): ResearchLevel => ({ gold, hours, effect: { target: "buyQuantity", op: "add", value: 1 } })),
  },
  noteTaking: {
    name: "Note Taking",
    description: "Tap the floor number to view stats for the current climb.",
    categories: ["qualityOfLife"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "noteTaking" }],
    // 100,000 Gold and 2 days.
    levels: [levelOf("runNotes", 1, 100_000, 2 * 24 * 60)],
  },
  rerollMission: {
    name: "Reroll Daily Mission",
    description: "Swap a daily mission for a different one, for 5 Gems.",
    categories: ["qualityOfLife"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "rerollMission" }],
    // 20,000,000 Gold and 1d 15h 59m.
    levels: [levelOf("missionReroll", 1, 20e6, 39 * 60 + 59)],
  },
  pocketMoney: {
    name: "Pocket Money",
    description: "Start climbs with more Silver.",
    categories: ["economy"],
    requires: [{ upgrade: "pocketMoney" }],
    levels: hundredLevels("startingSilver", 5),
  },
  floorGold: {
    name: "Gold / Floor",
    description: "Count the coins in the cracks: floors pay more Gold.",
    categories: ["economy"],
    requires: [{ upgrade: "spareChange" }],
    levels: hundredLevels("floorGold", 5, STEEP_INCOME),
  },
  floorSilver: {
    name: "Silver / Floor",
    description: "Floors give more Silver.",
    categories: ["economy"],
    requires: [{ upgrade: "wishingWell" }],
    levels: hundredLevels("floorSilver", 5, STEEP_INCOME),
  },
  silverBonus: {
    name: "Silver Bonus",
    description: "Silver drops give more.",
    categories: ["economy"],
    requires: [{ upgrade: "wealthy" }],
    levels: hundredLevels("silverBonus", 3, STEEP_INCOME),
  },
  goldBonus: {
    name: "Gold Bonus",
    description: "Drops and floors give more Gold, and Interest pays more.",
    categories: ["economy"],
    requires: [{ upgrade: "loot" }],
    levels: hundredLevels("goldBonus", 3, STEEP_INCOME),
  },
  goldenFloorChance: {
    name: "Golden Floor Chance",
    description: "More floors are Golden: Gold is multiplied by the Golden Floor Multiplier.",
    categories: ["economy"],
    requires: [{ upgrade: "goldenFloors" }],
    levels: goldenLevels({ target: "goldenFloorChance", op: "add", value: 5 }, 60, 11600, 12),
  },
  goldenFloorMultiplier: {
    name: "Golden Floor Multiplier",
    description: "Increase the Golden Floor multiplier.",
    categories: ["economy"],
    requires: [{ upgrade: "goldenFloors" }],
    levels: goldenLevels({ target: "goldenFloorMultiplier", op: "add", value: 1 }, 80, 9800, 9),
  },
  offlineGoldMultiplier: {
    name: "Offline Gold Multiplier",
    description: "Time away earns more of your Recent Gold per Hour.",
    categories: ["economy"],
    requires: [{ upgrade: "offlineGold" }],
    levels: offlineMultiplierLevels(),
  },
  offlineGoldDuration: {
    name: "Offline Gold Duration",
    description: "Offline Gold pays for a longer time away.",
    categories: ["economy"],
    requires: [{ upgrade: "offlineGold" }],
    levels: offlineDurationLevels(),
  },
  scarabEffect: {
    name: "Golden Scarab Effect",
    description: "Golden Scarab boosts are stronger.",
    categories: ["qualityOfLife"],
    requires: [{ upgrade: "goldenScarab" }],
    levels: scarabEffectLevels(),
  },
  scarabDuration: {
    name: "Golden Scarab Duration",
    description: "Golden Scarab boosts last longer.",
    categories: ["qualityOfLife"],
    requires: [{ upgrade: "goldenScarab" }],
    levels: scarabTimeLevels("scarabDuration", 100, 2),
  },
  scarabCooldown: {
    name: "Golden Scarab Cooldown",
    description: "Golden Scarabs appear more often.",
    categories: ["qualityOfLife"],
    requires: [{ upgrade: "goldenScarab" }],
    levels: scarabTimeLevels("scarabCooldown", 90, -2),
  },
  heartDoorResilience: {
    name: "Heart Door Resilience",
    description: "Heart Doors drain less HP.",
    categories: ["defense"],
    requires: [{ upgrade: "heartDoorResilience" }],
    levels: countLevels("heartToll", 10, -5),
  },
  floorSkipReward: {
    name: "Floor Skip Reward",
    description: "When Skip climbs past a floor, collect a share of the Gold it holds.",
    categories: ["economy"],
    requires: [{ upgrade: "floorSkipReward" }],
    levels: countLevels("floorSkipGold", 11, 10),
  },
  findYellowKey: {
    name: "Find Gold Key",
    description: "Chance to gain a gold key each floor.",
    categories: ["economy"],
    requires: [{ upgrade: "findYellowKey" }],
    levels: hundredLevels("yellowKeyChance", 4).slice(0, 50),
  },
  keyEfficiency: {
    name: "Key Efficiency",
    description: "Doors take fewer keys.",
    categories: ["economy"],
    requires: [{ upgrade: "keyEfficiency" }],
    levels: hundredLevels("keyCost", -5, STEEP_KEYS),
  },
  interest: {
    name: "Interest %",
    description: (a) => `Increase your Silver each floor, up to Max Interest (now ${researched(a, "interestCap").toLocaleString("en-US")} Silver).`,
    categories: ["economy"],
    requires: [{ upgrade: "interest" }],
    levels: hundredLevels("interestRate", 1),
  },
  maxInterest: {
    name: "Max Interest",
    description: "Increase the Interest limit per floor.",
    categories: ["economy"],
    requires: [{ upgrade: "maxInterest" }],
    levels: maxInterestLevels(),
  },
  warpLoot: {
    name: "Warp Loot",
    description: "Starting above floor 1 gains some Silver from skipped floors.",
    categories: ["economy"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "warpLoot" }],
    levels: warpLootLevels(),
  },
  thunderboltAmplify: {
    name: "Thunderbolt Amplifier",
    description: "Each thunderbolt hit on an enemy amplifies the damage of the next bolt to hit it.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "thunderboltResearch" }],
    levels: scheduledFrom("thunderboltAmplify", 25, 15, THUNDERBOLT_AMPLIFY_GOLD, THUNDERBOLT_AMPLIFY_TIMES),
  },
  thunderboltExpansion: {
    name: "Thunderbolt Expansion",
    description: "Thunderbolts also strike the enemies round their target with the same damage.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "thunderboltResearch" }],
    levels: scheduledFrom("thunderboltExpansion", 10, 5, THUNDERBOLT_EXPANSION_GOLD, THUNDERBOLT_EXPANSION_TIMES),
  },
  phantasmBlast: {
    name: "Phantasm Drain Radius",
    description: "A Phantasm ghost's strike also damages every enemy within its radius.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "phantasmResearch" }],
    levels: scheduledFrom("phantasmBlast", 10, 5, PHANTASM_BLAST_GOLD, PHANTASM_BLAST_TIMES),
  },
  phantasmSpin: {
    name: "Phantasm Rotation Speed",
    description: "Phantasm's ghosts circle the hero faster, striking whatever they sweep over.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "phantasmResearch" }],
    levels: scheduled("phantasmSpin", 50, PHANTASM_SPIN_GOLD, PHANTASM_SPIN_TIMES),
  },
  phantasmStun: {
    name: "Phantasm Stun",
    description: "Enemies hit by a Phantasm ghost are stunned. They can't move or shoot, and skip strikes in a fight.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "phantasmResearch" }],
    levels: scheduled("phantasmStun", 1, PHANTASM_STUN_GOLD, PHANTASM_STUN_TIMES),
  },
  frostRadius: {
    name: "Frost Radius",
    description: "Necrotic Frost's fields reach further.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "necroticFrostResearch" }],
    levels: scheduled("frostRadius", 5, FROST_RADIUS_GOLD, FROST_RADIUS_TIMES),
  },
  necroFreeze: {
    name: "Necrotic Freeze",
    description: "An enemy entering a Necrotic Frost field may be stunned: 5% for 1 turn, once each time it enters a field.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "necroticFrostResearch" }],
    levels: [levelOf("necroFreeze", 1, 700_000, 19 * 60 + 59)],
  },
  necroFreezeChance: {
    name: "Necrotic Freeze Chance",
    description: "Enemies entering a Necrotic Frost field are stunned more often.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "necroticFrostResearch" }, { research: "necroFreeze", level: 1 }],
    levels: scheduled("necroFreezeChance", 25, FREEZE_CHANCE_GOLD, FREEZE_CHANCE_TIMES),
  },
  necroFreezeTurns: {
    name: "Necrotic Freeze Time",
    description: "Enemies Necrotic Freeze stuns stay stunned longer.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "necroticFrostResearch" }, { research: "necroFreeze", level: 1 }],
    levels: scheduled("necroFreezeTurns", 1, FREEZE_TURNS_GOLD, FREEZE_TURNS_TIMES),
  },
  ricochetShock: {
    name: "Ricochet Shock",
    description: "Ricochet Shot may shock the enemies it hits, so they take more damage from every hit after.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "ricochetShockResearch" }],
    // 950,000 Gold and 0d 23h 53m.
    levels: [levelOf("ricochetShock", 1, 950_000, 23 * 60 + 53)],
  },
  shockChance: {
    name: "Shock Chance",
    description: "Raises the chance Ricochet Shot shocks the enemies it hits.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "ricochetShockResearch" }, { research: "ricochetShock", level: 1 }],
    levels: scheduled("shockChance", 50, SHOCK_GOLD, SHOCK_TIMES),
  },
  shockMultiplier: {
    name: "Shock Multiplier",
    description: "Raises what shocked enemies' damage taken is multiplied by.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "ricochetShockResearch" }, { research: "ricochetShock", level: 1 }],
    levels: scheduled("shockMultiplier", 4, SHOCK_GOLD.slice(0, SHOCK_MULTIPLIER_LEVELS), SHOCK_TIMES.slice(0, SHOCK_MULTIPLIER_LEVELS)),
  },
  dilationDuration: {
    name: "Time Dilation Duration",
    description: "Time Dilation's field lasts longer.",
    categories: ["arcana", "defense"],
    requires: [{ upgrade: "archives" }, { upgrade: "timeDilationResearch" }],
    // A turn more a level, for 30 levels: Necrotic Freeze Chance's Gold and times.
    levels: scheduled("dilationDuration", 1, FREEZE_CHANCE_GOLD, FREEZE_CHANCE_TIMES),
  },
  dilationRange: {
    name: "Time Dilation Range",
    description: "Time Dilation's field reaches further past the hero's shot range.",
    categories: ["arcana", "defense"],
    requires: [{ upgrade: "archives" }, { upgrade: "timeDilationResearch" }],
    // 0.3 tiles more a level, for 20 levels, to 6 tiles: Shock Chance's first 20 levels' Gold and times.
    levels: scheduled("dilationRange", 3, SHOCK_GOLD.slice(0, 20), SHOCK_TIMES.slice(0, 20)),
  },
  dilationGuard: {
    name: "Time Dilation Damage Reduction",
    description: "While Time Dilation's field stands, the damage that strikes the hero is cut by 10%, after Parry and DEF, before Shroud.",
    categories: ["arcana", "defense"],
    requires: [{ upgrade: "archives" }, { upgrade: "timeDilationResearch" }],
    // 750,000 Gold and 0d 16h 39m.
    levels: [levelOf("dilationGuard", 1, 750_000, 16 * 60 + 39)],
  },
  dilationGuardPercent: {
    name: "Time Dilation Reduction %",
    description: "Time Dilation's Damage Reduction cuts more of the damage that strikes the hero.",
    categories: ["arcana", "defense"],
    requires: [{ upgrade: "archives" }, { upgrade: "timeDilationResearch" }, { research: "dilationGuard", level: 1 }],
    // 0.5% more a level, for 30 levels, from 10% to 25%: Necrotic Freeze Chance's Gold and times.
    levels: scheduled("dilationGuardPercent", 5, FREEZE_CHANCE_GOLD, FREEZE_CHANCE_TIMES),
  },
  overseerZap: {
    name: "Overseer Zap",
    description: "Overseer's beams call down a Thunderbolt on an enemy every few turns.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "overseerZapResearch" }],
    levels: scheduled("overseerZapTurns", -1, OVERSEER_ZAP_GOLD, OVERSEER_ZAP_TIMES),
  },
  overseerGold: {
    name: "Overseer Gold Bonus",
    description: "Enemies killed in Overseer's spotlight drop more Gold, however they were killed.",
    categories: ["arcana", "economy"],
    requires: [{ upgrade: "archives" }, { upgrade: "overseerGoldResearch" }],
    levels: scheduled("overseerGold", 1, OVERSEER_GOLD_GOLD, OVERSEER_GOLD_TIMES),
  },
  lifespringHealth: {
    name: "Lifespring Health",
    description: "The Max HP bonus from enemies Lifespring touched rises higher before it stops.",
    categories: ["arcana", "defense"],
    requires: [{ upgrade: "archives" }, { upgrade: "lifespringResearch" }],
    levels: scheduled("lifespringHealth", 25, LIFESPRING_HEALTH_GOLD, LIFESPRING_HEALTH_TIMES),
  },
  lifespringGold: {
    name: "Lifespring Gold Bonus",
    description: "Enemies hit by Effect Waves or Lifespring's field drop more Gold.",
    categories: ["arcana", "economy"],
    requires: [{ upgrade: "archives" }, { upgrade: "lifespringResearch" }],
    levels: scheduled("lifespringGold", 5, LIFESPRING_GOLD_GOLD, LIFESPRING_GOLD_TIMES),
  },
  lifespringAmplify: {
    name: "Lifespring Damage Amplifier",
    description: "Each Effect Wave that hits an enemy raises the damage Lifespring's field does to it further.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "lifespringResearch" }],
    levels: scheduled("lifespringAmplify", 15, LIFESPRING_AMPLIFY_GOLD, LIFESPRING_AMPLIFY_TIMES),
  },
  lifespringCells: {
    name: "Lifespring Lore Bonus",
    description: "Enemies hit by Effect Waves or Lifespring's field drop more of their Lore.",
    categories: ["arcana", "economy"],
    requires: [{ upgrade: "archives" }, { upgrade: "lifespringResearch" }],
    levels: scheduled("lifespringCells", 1, LIFESPRING_CELLS_GOLD, LIFESPRING_CELLS_TIMES),
  },
  aurumBloomBonus: {
    name: "Aurum Bloom Bonus",
    description: "Aurum Bloom raises a Golden Floor's bonus further.",
    categories: ["arcana", "economy"],
    requires: [{ upgrade: "archives" }, { upgrade: "aurumBloomResearch" }],
    levels: scheduled("aurumBloomBonus", 15, AURUM_BLOOM_GOLD, AURUM_BLOOM_TIMES),
  },
  aurumBloomChance: {
    name: "Aurum Bloom Chance",
    description: "Aurum Bloom makes more floors Golden.",
    categories: ["arcana", "economy"],
    requires: [{ upgrade: "archives" }, { upgrade: "aurumBloomResearch" }],
    levels: scheduled("aurumBloomChance", 1, AURUM_BLOOM_GOLD.slice(0, 20), AURUM_BLOOM_TIMES.slice(0, 20)),
  },
  voidwellDamage: {
    name: "Voidwell Damage",
    description: "Each turn, Voidwell takes a percent of their total HP off the enemies in its vortex. Bosses and Greater Bosses are immune.",
    categories: ["arcana", "offense"],
    requires: [{ upgrade: "archives" }, { upgrade: "voidwellResearch" }],
    levels: scheduled("voidwellDamage", 20, VOIDWELL_DAMAGE_GOLD, VOIDWELL_TIMES.slice(0, 10)),
  },
  voidwellGold: {
    name: "Voidwell Gold Bonus",
    description: "Enemies killed in Voidwell's vortex drop more Gold, however they were killed, bosses included.",
    categories: ["arcana", "economy"],
    requires: [{ upgrade: "archives" }, { upgrade: "voidwellResearch" }],
    levels: scheduled("voidwellGold", 5, VOIDWELL_GOLD_GOLD, VOIDWELL_TIMES),
  },
  extraVoidwell: {
    name: "Extra Voidwell",
    description: "Voidwell opens a second vortex with each one, opposite it across you, with the same stats.",
    categories: ["arcana", "abilities"],
    requires: [{ upgrade: "archives" }, { upgrade: "extraVoidwellResearch" }],
    levels: scheduled("extraVoidwell", 1, [15_000_000_000], [[17, 8, 39]]),
  },
  dragonCooldown: {
    name: "Dragon Cooldown",
    description: "The Fire Dragon attacks again sooner.",
    categories: ["familiars"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "familiarResearch" }],
    levels: scheduled("dragonCooldown", 1, FAMILIAR_GOLD, FAMILIAR_TIMES),
  },
  slimeCooldown: {
    name: "Lightning Slime Cooldown",
    description: "The Lightning Slime stuns again sooner.",
    categories: ["familiars"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "familiarResearch" }],
    levels: scheduled("slimeCooldown", 1, FAMILIAR_GOLD, FAMILIAR_TIMES),
  },
  falconCooldown: {
    name: "Golden Falcon Cooldown",
    description: "The Golden Falcon's Gold multiplier comes round sooner.",
    categories: ["familiars"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "familiarResearch" }],
    levels: scheduled("falconCooldown", 1, FAMILIAR_GOLD, FAMILIAR_TIMES),
  },
  wolfCooldown: {
    name: "Hunting Wolf Cooldown",
    description: "The Hunting Wolf dashes out to tag enemies again sooner.",
    categories: ["familiars"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "familiarResearch" }],
    levels: scheduled("wolfCooldown", 1, FAMILIAR_GOLD, FAMILIAR_TIMES),
  },
  wispCooldown: {
    name: "Support Wisp Cooldown",
    description: "The Support Wisp boosts the other familiars again sooner.",
    categories: ["familiars"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "familiarResearch" }],
    levels: scheduled("wispCooldown", 1, FAMILIAR_GOLD, FAMILIAR_TIMES),
  },
  commonDrop: {
    name: "Common Drop Chance",
    description: "Each boss you defeat may drop a Common piece of equipment.",
    categories: ["equipment"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "dropResearch" }],
    levels: scheduled("commonDrop", 1, COMMON_DROP_GOLD, COMMON_DROP_TIMES),
  },
  missionMaterials: {
    name: "Daily Mission Materials",
    description: "Each daily mission pays more upgrade materials.",
    categories: ["equipment"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "dropResearch" }],
    levels: scheduled("missionMaterials", 1, MISSION_MATERIALS_GOLD, MISSION_MATERIALS_TIMES),
  },
  bossPotion: {
    name: "Boss Potion Drop",
    description: "Each boss you defeat drops a percent potion, which you drink on the spot.",
    categories: ["defense"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "bossPotion" }],
    levels: [levelOf("bossPotion", 1, 1e9, 11667)],
  },
  mug: {
    name: "Mug",
    description: "First strike kills pay more Gold.",
    categories: ["economy"],
    requires: [{ upgrade: "mug" }],
    levels: hundredLevels("instakillGold", 2),
  },
  ignoreCount: {
    name: "Ignore Count",
    description: "Start climbs with more Ignore uses.",
    categories: ["abilities"],
    requires: [{ upgrade: "ignore" }],
    levels: ignoreCountLevels(),
  },
  ignoreMore: {
    name: "Ignore More",
    description: "Regain an Ignore use in fewer floors.",
    categories: ["abilities"],
    requires: [{ upgrade: "ignoreMore" }],
    levels: regainLevels("ignoreFloors", 1.05),
  },
  targetCount: {
    name: "Target Count",
    description: "Start climbs with more Target uses.",
    categories: ["abilities"],
    requires: [{ upgrade: "target" }],
    levels: TARGET_COUNT_LEVELS.map(([gold, hours]): ResearchLevel => ({ gold, hours, effect: { target: "targetPerRun", op: "add", value: 1 } })),
  },
  targetMore: {
    name: "Target More",
    description: "Regain a Target use in fewer floors.",
    categories: ["abilities"],
    requires: [{ upgrade: "targetMore" }],
    levels: regainLevels("targetFloors", 1.1),
  },
  unlockShrines: {
    name: "Unlock Shrines",
    description: "Every so many floors climbed in the Tower grants a boon for the rest of the climb.",
    categories: ["shrines"],
    requires: [{ upgrade: "archives" }, { goalUnlock: "shrines" }],
    levels: [levelOf("shrines", 1, 1.5e6, 4999)],
  },
  shrineFloors: {
    name: "Floors Required",
    description: "Each shrine boon takes one floor fewer to reach.",
    categories: ["shrines"],
    requires: [SHRINES],
    levels: shrineFloorLevels(),
  },
  standardBoonBonus: {
    name: "Standard Boon Bonus",
    description: "Standard boons are stronger.",
    categories: ["shrines"],
    requires: [SHRINES],
    levels: STANDARD_BOON_GOLD.map((gold, i) => levelOf("standardBoonBonus", 1, gold, STANDARD_BOON_MINUTES[i]!)),
  },
  firstBoonChoice: {
    name: "First Boon Choice",
    description: "Select a standard boon to appear as a Shrine's first offer on a climb.",
    categories: ["shrines"],
    requires: [SHRINES, { goalUnlock: "firstBoonChoice" }],
    levels: [levelOf("firstBoonChoice", 1, 1e9, 6667)],
  },
  improveTradeoffs: {
    name: "Improve Trade-off Boons",
    description: "Increase the benefit of every trade-off boon. Its cost remains unchanged.",
    categories: ["shrines"],
    requires: [SHRINES, { goalUnlock: "improveTradeoffs" }],
    levels: TRADEOFF_GOLD.map((gold, i) => levelOf("tradeoffBonus", 1, gold, 1499 + 840 * i)),
  },
  autoPickBoons: {
    name: "Auto Pick Boons",
    description: "Automatically take the top boon offered. Turn on from the Shrine button.",
    categories: ["shrines"],
    requires: [SHRINES, { goalUnlock: "autoPickBoons" }],
    levels: [levelOf("autoPickBoons", 1, 100e6, 7166)],
  },
  boonOptions: {
    name: "Boon Option Quantity",
    description: "Shrines offer one more boon to choose from.",
    categories: ["shrines"],
    requires: [SHRINES, { goalUnlock: "boonOptions" }],
    levels: [levelOf("boonOptions", 1, 200e6, 7167), levelOf("boonOptions", 1, 2e9, 14667)],
  },
  banBoons: {
    name: "Ban Boons",
    description: "Ban boons from ever being offered. Set on the forest's Shrine Boons page.",
    categories: ["shrines"],
    requires: [SHRINES, { goalUnlock: "banBoons" }],
    levels: BAN_LEVELS.map(([gold, minutes]) => levelOf("boonBans", 1, gold, minutes)),
  },
  autoPickRanking: {
    name: "Auto Pick Ranking",
    description: "Select boons to pick first on the forest's Shrine Boons page.",
    categories: ["shrines"],
    requires: [{ research: "autoPickBoons", level: 1 }, { goalUnlock: "autoPickRanking" }],
    levels: RANKING_GOLD.map((gold, i) => levelOf("boonRanks", 1, gold, RANKING_MINUTES[i]!)),
  },
  badgeSlots: {
    name: "Badge Slots",
    description: "Cards can hold more badges.",
    categories: ["abilities"],
    requires: [{ upgrade: "archives" }, { upgrade: "cardBadges" }, { goalUnlock: "badgeSlots" }],
    // 1 billion Gold and 4 days, then 100 billion and 20 days.
    levels: [levelOf("badgeSlots", 1, 1e9, 4 * 24 * 60), levelOf("badgeSlots", 1, 100e9, 20 * 24 * 60)],
  },
  trialTurns: {
    name: "Trial Turns",
    description: "Get more turns to inflict damage on the boss in the Monolith trial.",
    categories: ["special"],
    requires: [{ upgrade: "archives" }, { playerLevel: 10 }],
    levels: countLevels("trialTurns", 20, 10),
  },
} satisfies Record<string, ResearchDefinition>;
export type ResearchId = keyof typeof RESEARCH;
export const RESEARCH_IDS = Object.keys(RESEARCH) as ResearchId[];
export const research = (id: ResearchId): ResearchDefinition => RESEARCH[id];
/** Project `id`'s description with the Archives as `a`. */
export const describe = (a: ArchivesSave, id: ResearchId) => {
  const d = research(id).description;
  return typeof d === "function" ? d(a) : d;
};

/** Archivist slots: the Archives start with `start`, and each further one,
 * up to `maximum`, is hired for the next price in Gems. */
export const ARCHIVISTS = { start: 1, maximum: 5, prices: [100, 400, 1400, 3000] } as const;
/** How many completions the history keeps, newest last. */
export const HISTORY_LIMIT = 200;

/** A research level being worked on: paid for, started at `startedAt`
 * (moved back by any progress kept from before), done at `completesAt`. */
export type ResearchJob = { research: ResearchId; level: number; startedAt: number; completesAt: number; paid: number };
/** One archivist: its job, if any, whether it starts the project's next
 * level on its own when this one completes, and its Speed Up, if one is
 * in progress (progression/speed-ups.ts). */
export type ArchivistSlot = { job?: ResearchJob; autoContinue: boolean; speedUp?: SpeedUp };
export type ResearchRecord = { at: number; research: ResearchId; level: number };
export type ArchivesSave = {
  /** The hired archivists. */
  slots: ArchivistSlot[];
  /** Each project's completed level. */
  levels: Partial<Record<ResearchId, number>>;
  /** Progress kept from a switched-out job, as the share (0–1) of the
   * project's next level already done. */
  progress: Partial<Record<ResearchId, number>>;
  /** Completed levels, oldest first. */
  history: ResearchRecord[];
};

export function defaultArchives(): ArchivesSave {
  return { slots: Array.from({ length: ARCHIVISTS.start }, () => ({ autoContinue: false })), levels: {}, progress: {}, history: [] };
}

/** What the Archives read from the rest of the profile (a `Save`), and
 * the Gold and Gems they spend. */
export type ArchivesOwner = RelicHolder & {
  archives: ArchivesSave;
  gold: number;
  /** Gems, which hire archivists. */
  gems: number;
  /** Lore, which buys Speed Ups. */
  cells: number;
  /** The lifetime tallies, which count research completed and the Gold
   * paid for it. */
  profile?: Profile;
  upgrades: Record<UpgradeId, number>;
  /** Goals claimed, for the unlocks they hold. */
  goals: Save["goals"];
  /** Lifetime XP, for the hero's level. */
  xp: number;
  /** Dev free purchases: research costs no Gold and takes no time, and
   * archivists are hired for nothing. */
  settings: Pick<Settings, "freePurchases">;
  /** The boosts running (boosts/boosts.ts), for a Research Speed boost. */
  boosts?: Partial<Record<BoostId, number>>;
};

export const researchLevel = (a: ArchivesSave, id: ResearchId) => a.levels[id] ?? 0;
/** Levels a project of `ESOTERIC_LENGTHS` levels keeps closed until Tower
 * VI's floor 150 Goal, Esoteric Research, is claimed. */
export const ESOTERIC_LEVELS = 50;
const ESOTERIC_LENGTHS: readonly number[] = [100, 150];
/** What decides how many of a project's levels are open: the skills owned
 * and the Goals claimed. */
export type LevelOwner = Pick<Save, "upgrades" | "goals">;
/** The most levels of `id` open to `owner`: all of them, or `levelsPer`
 * for each of its upgrades owned, and for a project of 100 or 150 levels,
 * `ESOTERIC_LEVELS` fewer until Esoteric Research is claimed. Without
 * `owner`, all. */
export function maxLevel(id: ResearchId, owner?: LevelOwner) {
  const def = research(id), per = def.levelsPer, length = def.levels.length;
  if (!owner) return length;
  const open = ESOTERIC_LENGTHS.includes(length) && !goalUnlocked(owner, "esotericResearch") ? length - ESOTERIC_LEVELS : length;
  return per ? Math.min(open, per.levels * per.upgrades.filter((u) => owner.upgrades[u] > 0).length) : open;
}
/** The level `id` would research next, or undefined once it is complete
 * (or, given its `owner`, once every level open to it is). */
export const nextLevel = (a: ArchivesSave, id: ResearchId, owner?: LevelOwner): ResearchLevel | undefined =>
  researchLevel(a, id) < maxLevel(id, owner) ? research(id).levels[researchLevel(a, id)] : undefined;

/** `base` (the base `RESEARCH_TARGETS` declares for `target`, unless given)
 * changed by every completed research level aimed at `target`. */
export function researched(a: ArchivesSave, target: ResearchTarget, base: number = RESEARCH_TARGETS[target].base) {
  let add = 0, multiply = 1, set: number | undefined;
  for (const id of RESEARCH_IDS) {
    for (const { effect } of research(id).levels.slice(0, researchLevel(a, id))) {
      if (effect.target !== target) continue;
      if (effect.op === "add") add += effect.value;
      else if (effect.op === "multiply") multiply *= effect.value;
      else set = effect.value;
    }
  }
  return set ?? (base + add) * multiply;
}
/** The one number of a shown research value, and the words round it. */
const SHOWN_AMOUNT = /^([^\da-z]*)(\d+(?:\.\d+)?)(\D*)$/i;
/** A shown value's units that take an s. */
const COUNTED_UNIT = /^( turn| tile)s?$/;
/** What `id`'s completed levels add to what it raises, as the Codex shows
 * it: "+6%", "−3", "+0.20×", or the value reached where that is no plain
 * amount ("Unlocked", "x25"). */
export function researchBoost(a: ArchivesSave, id: ResearchId) {
  const target: ResearchTarget = research(id).levels[0]!.effect.target, { shown } = RESEARCH_TARGETS[target];
  const without = { ...a, levels: { ...a.levels, [id]: 0 } }, reached = shown(researched(a, target));
  const from = SHOWN_AMOUNT.exec(shown(researched(without, target))), to = SHOWN_AMOUNT.exec(reached);
  const unit = (m: RegExpExecArray) => COUNTED_UNIT.exec(m[3]!)?.[1] ?? m[3]!;
  if (!from || !to || unit(from) !== unit(to)) return reached;
  const signed = ([, before, amount]: RegExpExecArray) => (/[-−]/.test(before!) ? -1 : 1) * Number(amount);
  const more = snap(signed(to) - signed(from)), places = Math.max(...[from, to].map((m) => m[2]!.split(".")[1]?.length ?? 0));
  return `${more < 0 ? "−" : "+"}${Math.abs(more).toFixed(places)}${to[1]!.includes("×") ? "×" : ""}${unit(to)}${COUNTED_UNIT.test(to[3]!) && Math.abs(more) !== 1 ? "s" : ""}`;
}
/** The Archives as they would be with `id`'s next level completed, to show
 * what it changes. */
export const withNextLevel = (a: ArchivesSave, id: ResearchId): ArchivesSave =>
  ({ ...a, levels: { ...a.levels, [id]: researchLevel(a, id) + 1 } });

/** How long `level` takes with the research speed the Archives have now,
 * in ms, the relics' and the worn Scholarship substats' (either loadout's,
 * the more) raising it. The definition keeps its own hours; a job under
 * way keeps the time it started with. */
export const duration = (a: ArchivesSave, level: ResearchLevel, owner?: RelicHolder & Partial<Pick<Save, "equipment">>) =>
  Math.round((level.hours * 3_600_000) / ((1 + researched(a, "researchSpeed")) * relicFactor(owner ?? {}, "researchSpeed") * (owner?.equipment ? (100 + bestWorn({ equipment: owner.equipment }, "researchSpeed")) / 100 : 1)));

/** The Gold `level` costs with the Research Cost Discount the Archives have
 * now. The definition keeps its own Gold. */
export const price = (a: ArchivesSave, level: ResearchLevel) =>
  Math.round((level.gold * researched(a, "researchCost")) / 1000);
/** The research speed's factor: a level of `d` hours takes d / factor. */
const speedFactor = (a: ArchivesSave) => 1 + researched(a, "researchSpeed");

const met = (o: ArchivesOwner, r: ResearchRequirement) =>
  "upgrade" in r ? o.upgrades[r.upgrade] > 0
  : "anyUpgrade" in r ? r.anyUpgrade.some((u) => o.upgrades[u] > 0)
  : "research" in r ? researchLevel(o.archives, r.research as ResearchId) >= r.level
  : "goalUnlock" in r ? goalUnlocked(o, r.goalUnlock)
  : levelForXp(o.xp) >= r.playerLevel;
/** The requirements `id` still waits on. */
export const missing = (o: ArchivesOwner, id: ResearchId) => research(id).requires.filter((r) => !met(o, r));

/** The slot working on `id`, or -1. */
export const activeSlot = (a: ArchivesSave, id: ResearchId) => a.slots.findIndex((s) => s.job?.research === id);

export type ResearchStatus = "locked" | "available" | "active" | "completed";
export function status(o: ArchivesOwner, id: ResearchId): ResearchStatus {
  if (activeSlot(o.archives, id) >= 0) return "active";
  if (missing(o, id).length) return "locked";
  return nextLevel(o.archives, id, o) ? "available" : "completed";
}

/** How many projects are completed (at their most levels open, each in a
 * gold box), which makes Rush cheaper (`finishGems`). */
export const researchCompleted = (o: ArchivesOwner) => RESEARCH_IDS.filter((id) => status(o, id) === "completed").length;

/** A job's share done at `now`, 0–1 (a clock set back reads as no progress). */
export const jobProgress = (job: ResearchJob, now: number) =>
  Math.min(1, Math.max(0, (now - job.startedAt) / Math.max(1, job.completesAt - job.startedAt)));

/** Why `id` can't start in `slot` now, or null when it can. */
export function cannotStart(o: ArchivesOwner, slot: number, id: ResearchId): string | null {
  const a = o.archives, level = nextLevel(a, id, o);
  if (!a.slots[slot] || a.slots[slot].job) return "That archivist is busy.";
  if (!level) return "Research complete.";
  if (activeSlot(a, id) >= 0) return "Already being researched.";
  if (missing(o, id).length) return "Locked.";
  if (!o.settings.freePurchases && o.gold < price(a, level)) return `Need ${price(a, level)} Gold.`;
  return null;
}

/** Pays for `id`'s next level and sets `slot` to work on it from `now`,
 * picking up any progress kept for it. False when it can't start. */
export function startResearch(o: ArchivesOwner, slot: number, id: ResearchId, now: number) {
  if (cannotStart(o, slot, id)) return false;
  begin(o, slot, id, now);
  return true;
}
function begin(o: ArchivesOwner, slot: number, id: ResearchId, now: number) {
  const a = o.archives, level = nextLevel(a, id)!, free = o.settings.freePurchases;
  const ms = free ? 0 : duration(a, level, o), paid = free ? 0 : price(a, level);
  const done = a.progress[id] ?? 0;
  delete a.progress[id];
  o.gold -= paid;
  tally(o, "researchGold", paid);
  let startedAt = now - Math.round(done * ms), completesAt = startedAt + ms;
  // A Research Speed boost running hastens the part still to do, the share done kept.
  const pace = researchPace(o);
  if (pace.windows.some((w) => w.until > now) && ms > 0) {
    completesAt = Math.round(doneAfter(completesAt - now, now, pace));
    startedAt = completesAt - Math.round((completesAt - now) / (1 - done));
  }
  a.slots[slot].job = { research: id, level: researchLevel(a, id) + 1, startedAt, completesAt, paid };
}

/** How fast research goes over the wall clock: a Golden Scarab's Research
 * Speed boost (×1.5, raised by Golden Scarab Effect) while it runs. */
export function researchPace(o: Pick<ArchivesOwner, "archives" | "boosts">): Pace {
  const until = o.boosts?.research ?? 0;
  return { rate: 1, windows: until > 0 ? [{ until, factor: scaledBoost("research", researched(o.archives, "scarabEffect")) }] : [] };
}

/** Research's pace changed at `now` from `before` (a Research Speed boost
 * claimed or lengthened): each job under way keeps its share done and the
 * research it has left, which is done at the new pace. */
export function repaceResearch(o: Pick<ArchivesOwner, "archives" | "boosts">, before: Pace, now: number) {
  const after = researchPace(o);
  for (const { job } of o.archives.slots) {
    if (!job || job.completesAt <= now) continue;
    const share = jobProgress(job, now), left = workBetween(now, job.completesAt, before);
    job.completesAt = Math.round(doneAfter(left, now, after));
    job.startedAt = share < 1 ? job.completesAt - Math.round((job.completesAt - now) / (1 - share)) : now;
  }
}

/** Stops `slot`'s job at `now`: its Gold comes back, and the share done is
 * kept for the project, so starting it again (and paying again) resumes
 * from there. */
export function cancelResearch(o: ArchivesOwner, slot: number, now: number) {
  const job = o.archives.slots[slot]?.job;
  if (!job) return false;
  const done = jobProgress(job, now);
  if (done > 0 && done < 1) o.archives.progress[job.research] = done;
  o.gold += job.paid;
  tally(o, "researchGold", -job.paid);
  o.archives.slots[slot].job = undefined;
  return true;
}

/** Why busy archivist `slot` can't switch from its job to `id`, or null
 * when it can: as for starting `id`, with the archivist idle and its job's
 * Gold back. An idle archivist answers as `cannotStart`. */
export function cannotSwitch(o: ArchivesOwner, slot: number, id: ResearchId): string | null {
  const job = o.archives.slots[slot]?.job;
  if (!job) return cannotStart(o, slot, id);
  if (job.research === id) return "Already being researched.";
  const slots = o.archives.slots.map((s, i) => (i === slot ? { ...s, job: undefined } : s));
  return cannotStart({ ...o, gold: o.gold + job.paid, archives: { ...o.archives, slots } }, slot, id);
}
/** Switches busy archivist `slot` to `id` at `now`: its job stops (the
 * Gold back, the share done kept, as `cancelResearch`), and `id`'s next
 * level starts. False, changing nothing, when it can't. */
export function switchResearch(o: ArchivesOwner, slot: number, id: ResearchId, now: number) {
  if (!o.archives.slots[slot]?.job || cannotSwitch(o, slot, id)) return false;
  cancelResearch(o, slot, now);
  begin(o, slot, id, now);
  return true;
}

/** Takes `ms` off `slot`'s job: the way to trade something scarce for
 * research time (nothing pays for it yet but Dev mode). */
export function hastenResearch(a: ArchivesSave, slot: number, ms: number) {
  const job = a.slots[slot]?.job;
  if (!job || !(ms > 0)) return false;
  job.startedAt -= ms;
  job.completesAt -= ms;
  return true;
}

/** A research speed change at `at`: every job under way keeps its share
 * done, and its whole time and the time left become `ratio` of what they
 * were. */
function hastenAll(a: ArchivesSave, ratio: number, at: number) {
  for (const { job } of a.slots) {
    if (!job || job.completesAt <= at) continue;
    const whole = job.completesAt - job.startedAt, share = jobProgress(job, at);
    const ms = Math.round(whole * ratio);
    job.startedAt = at - Math.round(share * ms);
    job.completesAt = job.startedAt + ms;
  }
}

/** Completes every job due by `now`, oldest first, recording each, and
 * ends (or, queued, buys again) each Speed Up that ran out, all in the
 * order they happened, each Speed Up's boost carried into its job's times
 * as it goes. An archivist set to auto-continue starts the project's next
 * level the moment the last completed, paying for it, so research done
 * while the game was closed carries on; without the Gold (or with nothing
 * left to research, or with Dev free purchases), it waits idle. Returns
 * what completed. */
export function settleArchives(o: ArchivesOwner, now: number): ResearchRecord[] {
  const a = o.archives, done: ResearchRecord[] = [];
  for (let event = nextEvent(a, now); event; event = nextEvent(a, now)) {
    const { i, at } = event;
    for (const s of a.slots) carrySpeedUp(s, at);
    if (!event.completes) {
      endSpeedUp(o, a.slots[i], at);
      continue;
    }
    const job = a.slots[i].job!;
    a.slots[i].job = undefined;
    const before = speedFactor(a);
    a.levels[job.research] = job.level;
    const after = speedFactor(a);
    if (after !== before) hastenAll(a, before / after, at);
    const record = { at, research: job.research, level: job.level };
    a.history.push(record);
    tally(o, "researchLevels", 1);
    done.push(record);
    // Free purchases' research takes no time, so auto-continue would run
    // through every level at once: each press buys one.
    if (a.slots[i].autoContinue && !o.settings.freePurchases && !cannotStart(o, i, job.research)) begin(o, i, job.research, at);
  }
  for (const s of a.slots) carrySpeedUp(s, now);
  if (a.history.length > HISTORY_LIMIT) a.history.splice(0, a.history.length - HISTORY_LIMIT);
  return done;
}

/** The earliest thing due by `now`: a job completing (`completes`) or a
 * busy archivist's Speed Up ending, in archivist `i`; a completion goes first at a tie,
 * then the lower archivist. */
function nextEvent(a: ArchivesSave, now: number) {
  let next: { i: number; at: number; completes: boolean } | undefined;
  const consider = (i: number, at: number, completes: boolean) => {
    if (at > now) return;
    if (!next || at < next.at || (at === next.at && completes && !next.completes)) next = { i, at, completes };
  };
  a.slots.forEach((s, i) => {
    if (s.job) consider(i, completionAt(s), true);
    // An idle archivist's Speed Up is paused: it can't end.
    if (s.job && s.speedUp) consider(i, s.speedUp.endsAt, false);
  });
  return next;
}

/** The Gems the next archivist costs, or undefined when all are hired;
 * `extra` slots (the Shop's: shop/entitlements.ts `premiumArchivists`)
 * come beside those Gems hire and don't count toward their prices. */
export const nextArchivistPrice = (a: ArchivesSave, extra = 0): number | undefined => ARCHIVISTS.prices[a.slots.length - ARCHIVISTS.start - extra];
/** Hires the next archivist for its Gems, with `extra` slots from the Shop. */
export function hireArchivist(o: ArchivesOwner, extra = 0) {
  const price = nextArchivistPrice(o.archives, extra);
  if (price === undefined) return false;
  if (!o.settings.freePurchases) {
    if (o.gems < price) return false;
    o.gems -= price;
  }
  o.archives.slots.push({ autoContinue: false });
  return true;
}

// --- Saves ---
/** A saved time (ms) or Gold amount. */
const finite = (n: unknown): n is number => finiteIn(n, 1e15);
const isResearch = (id: unknown): id is ResearchId => typeof id === "string" && RESEARCH_IDS.includes(id as ResearchId);
/** A level of research `id` that exists: 1 to its last. */
const isLevelOf = (id: ResearchId, n: unknown): n is number => wholeIn(n, 1, research(id).levels.length);

/** The saved Archives, each part kept when it is well formed: completed
 * levels within each project's maximum, a job only for the level after the
 * completed one and no project in two slots, and kept progress under 1. */
export function decodeArchives(raw: any, extra = 0): ArchivesSave {
  const a = defaultArchives();
  if (!isRecord(raw)) return a;
  // TODO: drop once saves made before Phoenix Spark are gone (Undo Count became Phoenix Spark Count).
  if (isRecord(raw.levels)) decodeLevels({ sparkCount: raw.levels.undoCount, ...raw.levels }, a);
  if (isRecord(raw.progress)) decodeKeptProgress(raw.progress, a);
  if (validSlotCount(raw.slots, extra)) a.slots = decodeSlots(raw.slots, a);
  if (Array.isArray(raw.history)) a.history = decodeHistory(raw.history);
  return a;
}

/** As many archivists' slots as can be hired, with `extra` from the Shop. */
const validSlotCount = (slots: unknown, extra: number): slots is any[] =>
  Array.isArray(slots) && slots.length >= ARCHIVISTS.start && slots.length <= ARCHIVISTS.maximum + extra;

function decodeLevels(levels: Record<string, any>, a: ArchivesSave) {
  for (const id of RESEARCH_IDS) if (isLevelOf(id, levels[id])) a.levels[id] = levels[id];
}

/** The share done of each stopped project, kept while it has a next level. */
function decodeKeptProgress(progress: Record<string, any>, a: ArchivesSave) {
  for (const id of RESEARCH_IDS) {
    const p = progress[id];
    if (isShare(p) && nextLevel(a, id)) a.progress[id] = p;
  }
}

/** A share of a level done: more than none, less than all. */
const isShare = (p: unknown): p is number => finite(p) && p > 0 && p < 1;

/** Each archivist's slot; a job is kept only for its project's next level,
 * and only in the first slot that holds that project. */
function decodeSlots(raw: any[], a: ArchivesSave): ArchivistSlot[] {
  const busy = new Set<ResearchId>();
  return raw.map((s: any): ArchivistSlot => {
    const slot: ArchivistSlot = { autoContinue: s?.autoContinue === true };
    const speedUp = decodeSpeedUp(s?.speedUp);
    if (speedUp) slot.speedUp = speedUp;
    const j = s?.job;
    if (validJob(j, a) && !busy.has(j.research)) {
      busy.add(j.research);
      slot.job = { research: j.research, level: j.level, startedAt: j.startedAt, completesAt: j.completesAt, paid: Math.floor(j.paid) };
    }
    return slot;
  });
}

/** A job researching the level after the one its project completed. */
const isNextJob = (j: any, a: ArchivesSave): j is ResearchJob =>
  isRecord(j) && isResearch(j.research) && j.level === researchLevel(a, j.research) + 1 && !!nextLevel(a, j.research);

/** A job that completes no earlier than it started, and its Gold paid. */
const validJobTimes = (j: any) => finite(j.startedAt) && finite(j.completesAt) && j.completesAt >= j.startedAt && finite(j.paid);
const validJob = (j: any, a: ArchivesSave): j is ResearchJob => isNextJob(j, a) && validJobTimes(j);

function decodeHistory(raw: any[]): ResearchRecord[] {
  return raw
    .filter((r: any) => isRecord(r) && finite(r.at) && isResearch(r.research) && isLevelOf(r.research, r.level))
    .slice(-HISTORY_LIMIT)
    .map((r: any) => ({ at: r.at, research: r.research, level: r.level }));
}
