/** A run in either mode (`RunCore`, `TowerRun`, `DelveRun`), Automove's memory beside it, and the fall. */
import type { MiracleRun, TranceRun } from "./cards/class-powers.ts";
import type { ShrineRun } from "./shrines.ts";
import type { CardId, CardLink } from "./cards/cards.ts";
import type { RunBadges } from "./cards/badges.ts";
import type { CardLevels, CrystalBoosts } from "./cards/powers.ts";
import type { PROVISION_BOOSTS, UsedProvision } from "./economy/provisions.ts";
import type { TrainingId } from "./progression/training.ts";
import type { LevelSkips } from "./enemies/level-skips.ts";
import type { RunNotes } from "./run-notes.ts";
import type { TournamentRun } from "./tournament/run.ts";
import type { Volleys } from "./enemies/ranged.ts";
import type { VenomStack } from "./enemies/venomous.ts";
import type { SnareStack } from "./enemies/ensnaring.ts";
import type { LifespringRun } from "./arcana/lifespring.ts";
import type { DilationRun } from "./arcana/time-dilation.ts";
import type { PhantasmRun } from "./arcana/phantasm.ts";
import type { FrostRun } from "./arcana/necrotic-frost.ts";
import type { VoidwellRun } from "./arcana/voidwell.ts";
import type { GearRun } from "./equipment/powers.ts";
import type { FamiliarsRun } from "./familiars/save.ts";
import type { ChestOdds, DoorOdds, Player, Tile } from "./entities.ts";
/** A stat a provision boosts for a while. */
export type Boosted = (typeof PROVISION_BOOSTS)[keyof typeof PROVISION_BOOSTS];
/** What a run holds in either mode. */
export type RunCore = {
  outside?: boolean;
  /** The lake west of Tower I; omitted for the ordinary clearing. */
  forestArea?: "lake";
  layoutVersion?: number;
  seed: number;
  player: Player;
  height: number;
  maxHeight?: number;
  kills: number;
  treasures: number;
  changes: Record<string, Tile>;
  floor: number;
  /** The ATK/DEF/max HP the run started with (its loadout), shifted by any
   * gear change since. */
  loadout?: { attack: number; defense: number; maxHp: number; shroud?: number; regen?: number; lifesteal?: number; thorns?: number; parry?: number; armorBreak?: number; shieldThorns?: number; bossAttack?: number; pierce?: number };
  /** The hand as it was ordered when the run went inside: the cards that
   * move the hero for the rest of the run. */
  hand?: CardId[];
  /** The Manual hand as it was when the run went inside: cards held for
   * their bonuses, badges and trees, that act only when pressed. Pressed,
   * one is found at its slot past the hand's (`Game.held`). */
  manual?: CardId[];
  /** The hand's links (Card Groups) as they were when the run went inside. */
  links?: CardLink[];
  /** Silver held: earned from enemies and spent inside this run only. */
  silver?: number;
  /** When the Level-up Boost ends (wall clock ms; economy/level-boost.ts):
   * a level reached inside the run multiplies its Gold until then. */
  levelBoostUntil?: number;
  /** XP earned from kills this run, for the run's end dialog. */
  xp?: number;
  /** The run's notes (run-notes.ts): its start, steps, keys, doors,
   * pickups and Silver found. */
  notes?: RunNotes;
  /** Ignore and Target uses spent this run. What is left is what a run
   * gets now less these, so a count research level completed mid-run counts
   * at once. */
  ignoreUsed?: number;
  targetUsed?: number;
  /** Bombs thrown this run: a run has one for each Bomb provision owned,
   * so what is left is those less these. */
  bombsUsed?: number;
  /** Provisions used this run (Traveler's elixir, Vanguard Banner, Aegis charm):
   * a run has one use for each owned, so what is left is those less
   * these. */
  provisionsUsed?: Partial<Record<UsedProvision, number>>;
  /** The Vanguard Banner's and Aegis charm's boosts going on: the ATK or DEF
   * each added to the hero and the turns it has left. */
  boosts?: Partial<Record<Boosted, { amount: number; turns: number }>>;
  /** The floor (`MODES[mode].floorOf`, from 0) the Gold Key provisions
   * last handed the run their keys on: the next come `PROVISION_KEY_FLOORS`
   * floors on. */
  keyFloor?: number;
  /** Phoenix Spark charges spent this run. A run has as many as the
   * loadout's `sparks`, and one spent never comes back, so what is left is
   * those less these. */
  sparksUsed?: number;
  /** New floors counted toward each charge's next regained use (Ignore
   * More, Target More; run-charges.ts), while it is below full. */
  regain?: Partial<Record<"ignore" | "target", number>>;
  /** The tiles Ignore marked on floor `floor` (points): no card's path, or
   * Target's, steps on them for the rest of that floor. */
  ignored?: { floor: number; tiles: string[] };
  /** The tile (a point) Target sends the hero to, until it gets there or
   * has no path left. */
  targeted?: string;
  /** The chance each potion on this run's floors is a percent potion, in
   * hundredths of a percent, from Recovery and Find Potion training when it
   * went inside (none without). Fixed for the run, so its floors never
   * change under it. */
  percentPotions?: number;
  /** The chances, in percent, of each treasure chest being a Supply or an
   * Equipment Chest (the CHEST card's, raised by Supply and Equipment
   * Chest chance), fixed as the run went inside, so its floors' chests are
   * what they were generated as; none without. */
  chestOdds?: ChestOdds;
  /** DOOR's tree's chances of remaking its floors' doors (`DoorOdds`),
   * fixed as the run went inside, so its floors never change under it;
   * none without. */
  doorOdds?: DoorOdds;
  /** CHEST's tree's percent chance each of its floors is a Treasure Floor,
   * fixed as the run went inside; none without. */
  treasureFloor?: number;
  /** Golden Floor Chance research's percent chance each of its floors is a
   * Golden Floor (environments.ts), with the relics' and gifts', fixed as
   * the run went inside; none without. */
  goldenFloor?: number;
  /** The card the player pressed, ahead of the others, until it reaches
   * its target or has no path to one; no other card can be pressed
   * meanwhile. */
  focused?: CardId;
  /** Training ranks bought with Silver this run, on top of the hero's own:
   * they last only for this run. */
  training?: Partial<Record<TrainingId, number>>;
  /** Times each card that acts in place (cards/cards.ts `IN_PLACE`) has acted this
   * run: a siphon's nth use took n training levels, lost only for this run. */
  cardUses?: Partial<Record<CardId, number>>;
  /** Which numbered tower (or delve) the run climbs, from 2 up (tiers.ts);
   * absent for the first. */
  tier?: number;
  /** A run only Access to Everything let the player begin (src/access.ts):
   * in a tier not opened, or warped to a checkpoint not earned. It raises
   * no record and pays no milestone (`Game.recordProgress`), so the
   * profile's progress stays as it was; absent for every other run. */
  preview?: true;
  /** The turns Overseer's beams have turned this run (arcana/overseer.ts),
   * absent before the first. */
  beamTurns?: number;
  /** Lifespring's cooldown, waves, HP Pool and Health Bonus (arcana/lifespring.ts),
   * absent before its first turn. */
  lifespring?: LifespringRun;
  /** Time Dilation's cooldown and field (arcana/time-dilation.ts); absent
   * before its first turn. */
  timeDilation?: DilationRun;
  /** Phantasm's cooldown, turning and ghosts (arcana/phantasm.ts); absent
   * before its first turn. */
  phantasm?: PhantasmRun;
  /** Necrotic Frost's cooldown and fields (arcana/necrotic-frost.ts);
   * absent before its first turn. */
  necroticFrost?: FrostRun;
  /** Voidwell's cooldown and vortex (arcana/voidwell.ts); absent before its
   * first turn. */
  voidwell?: VoidwellRun;
  /** Each familiar's place on its path, cooldown and effect (familiars/save.ts);
   * absent until one has moved. */
  familiars?: FamiliarsRun;
  /** Ranged enemies' and the Archer's cooldowns, and the turns taken
   * inside (enemies/ranged.ts); absent until the first shot is due. */
  volleys?: Volleys;
  /** The venom stacks on the hero (enemies/venomous.ts), each cutting its
   * Regen for the turns it has left; absent while there are none. */
  venom?: VenomStack[];
  /** The snares on the hero (enemies/ensnaring.ts), each cutting its Dash
   * for the turns it has left; absent while there are none. */
  snare?: SnareStack[];
  /** The card badges on the hand's cards as the run went inside
   * (cards/badges.ts), each card's top slot first, fixed for the run. */
  badges?: RunBadges;
  /** The levels of the hand's cards (cards/levels.ts), copied as the run
   * went inside and raised as a held card levels up, so their powers
   * (cards/powers.ts) count from the moment they rise; a card at level 0
   * is left out. What shapes the floors is fixed as the run goes inside
   * instead (`doorOdds`, `treasureFloor`, `percentPotions`). */
  handLevels?: CardLevels;
  /** The Mana Crystals working on the hand's cards in a Tower climb
   * (crystals/crystals.ts), as their powers read them: kept in step with
   * `save.cardCrystals` by `Game.syncCrystals`. */
  crystalBoosts?: CrystalBoosts;
  /** The floor each cooling-down badge (Stairward, Skip Open Nodes) last
   * worked on: it works again on that floor, or once enough floors pass. */
  badgeFloors?: Partial<Record<"stairward" | "skipOpen", number>>;
  /** The doors and monsters Skip Open Nodes passed over on floor `floor`
   * (points), skipped and marked for the rest of that floor. */
  skipped?: { floor: number; tiles: string[] };
  /** Deprioritize on floor `floor`: how many targets it has marked there,
   * and the tiles still marked with a ? or, once the hand was stuck, a !
   * (points); stepping on one clears its mark. */
  marks?: { floor: number; made: number; tiles: string[]; bangs: string[] };
  /** How many of Skip's rolls this run has drawn from its stream, which
   * starts from the run seed. */
  skipRolls?: number;
  /** How many of each Free Upgrade group's rolls this run has drawn from
   * its stream, which starts from the run seed (progression/free-training.ts). */
  freeRolls?: Partial<Record<"offense" | "defense" | "utility", number>>;
  /** The broken shield's regrow: the turns left and the turns it began with
   * (hero-shield.ts); absent while the shield stands. */
  shieldRegrow?: { left: number; of: number };
  /** Each Enemy Level Skip kind's skips, draws and chance added up
   * (enemies/level-skips.ts), absent until it first draws. A floor passed
   * again draws the same. */
  levelSkips?: LevelSkips;
  /** How many enemies the run has spawned onto its floors
   * (`Game.spawnEnemy`), each numbered by the count before it; absent with
   * none. */
  spawns?: number;
  /** Goldback's combo: the multiplier its activations have tallied for the
   * next Gold the run finds (each adds its value), used up by that Gold;
   * absent with none. */
  goldCombo?: number;
  /** The Max HP badge's boosts this run, in percent of max HP, summed:
   * the hero's max HP is 1 + this / 100 times what it would be without
   * them (`badgeFactor`); absent with none. */
  maxHpBoost?: number;
  /** The equivalent floor Angel Wings (HEALER's power) last raised the
   * hero on, spending its charge until Heavenly Mercy's floors pass (for the
   * rest of the run without it); absent until it has. */
  wingsSpentAt?: number;
  /** Angelic Guard's invincibility after Angel Wings: the turns it has
   * left; absent while there is none. */
  guard?: number;
  /** HEALER's Luck Potion (its Tap): the turns it has left; absent while
   * none is working. */
  luck?: { left: number; of: number };
  /** ARCHER's Charged Quiver (its Tap), loaded for the next arrow; absent
   * while none is. */
  quiver?: true;
  /** PALADIN's Miracle charges spent and recharging (cards/class-powers.ts);
   * absent while every charge is ready, as each run begins. */
  miracle?: MiracleRun;
  /** BARBARIAN's Battle Trance working: the turns it has left; absent while none is. */
  trance?: TranceRun;
  /** The equivalent floor Battle Trance last began on, spent until Pact's
   * floors pass (for the rest of the run without it); absent until it has. */
  tranceSpentAt?: number;
  /** BARBARIAN's Funeral Pyre: the turns its raised Berserker cap has left. */
  pyre?: number;
  /** The damage enemies have dealt the hero this run before DEF, the shroud
   * and shields, while BARBARIAN's Berserker counts it; absent at none. */
  received?: number;
  /** PALADIN's Smite Evil: the turns counted toward its next smite. */
  smiteTimer?: number;
  /** MERCHANT's Stellar Touch: the percent chance each of its floors is a
   * Stellar Floor, fixed as the run went inside; none without. */
  stellarFloor?: number;
  /** The Dash Combo going on (`Game.comboTurn`): the Combo the next fight
   * would have (`next`) and the turns since the last fight (`idle`); absent
   * with none. */
  combo?: { next: number; idle: number };
  /** What the worn Uniques' powers keep for the run (equipment/powers.ts):
   * Super Crits owed, Retribution, Free Upgrade rolls won on the floor,
   * pickups counted, bosses rushed; absent with none. */
  gear?: GearRun;
};
/** A Tower ascent. */
export type TowerRun = RunCore & {
  /** Whether the hero has taken fight damage in this area (the ten floors
   * from the current section's first): whether it can still be mastered. */
  damaged: boolean;
  /** Whether the hero has climbed past a floor of this area with an enemy
   * still on it: whether the area can still be cleared (absent: none). */
  enemiesLeft?: boolean;
  /** The heights of the floors where a Greater Boss has appeared this run
   * (tower/greater-boss.ts), each once. */
  summoned?: number[];
  /** The height the run began on, when a Warp began it above the first
   * floor (absent: floor 1); Retry starts the next run there. */
  start?: number;
  /** The run's boons (shrines.ts): absent until Shrines are researched and
   * the first is earned. */
  shrine?: ShrineRun;
  /** The hero stands in the builders' room on floor 999999 (divine.ts,
   * tower/divine-room.ts), through the Divine Portal on floor 2; the run's
   * `height` stays floor 2's, whose start it returns to. */
  divine?: true;
};
/** A Delve descent. */
export type DelveRun = RunCore & {
  /** Milestone gates crossed: the area the labyrinth is sealed below. */
  milestone: number;
  /** The highest row the hero has stood on this run (absent: the row it
   * stands on). The STAIRS card climbs only to rows above it. */
  top?: number;
  /** A tournament run's tournament, seeds and chance streams
   * (tournament/run.ts); absent for every other run. */
  tournament?: TournamentRun;
};
/** What Delve Automove has seen of the descent in the labyrinth, and how
 * often the player has stood on each tile. It is kept beside the run, not
 * in it. */
export type AutomoveMemory = { known: Record<string, true>; visited: Record<string, number> };
export type Run = TowerRun | DelveRun;
/** Every card a run holds: its hand's, then its Manual hand's. */
export const heldCards = (run: Pick<RunCore, "hand" | "manual">): CardId[] => [...(run.hand ?? []), ...(run.manual ?? [])];
/** A hero fallen in a fight, waiting for the player to accept defeat: the
 * enemy that won it. */
export type Fall = { by: string };
