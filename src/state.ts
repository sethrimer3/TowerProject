import { giftAmount, giftFactor } from "./economy/gift-effects.ts";
import { CRATE_FOOD } from "./crates.ts";
import { DesertWorld, DESERT_TIER, weatherOutside } from "./desert.ts";
import { outsideArt, towerBiome } from "./biomes.ts";
import { LakeWorld, FISHERMAN_DIALOGUE, onDock } from "./lakeside.ts";
import { CHAMPION_XP, championValue, extraStellarFloor, isChampion } from "./shop/champion.ts";
import { entrance, floorFor } from "./delve/labyrinth.ts";
import { chooseStep } from "./automation.ts";
import { cost } from "./progression/upgrades.ts";
import { CARDS, IN_PLACE, cardText, classOf, deckCards, explainStuck, handBonus, keptLinks, planHand, planTarget, shootsWith, stillOpen, wingedWith, type CardId, type CardPlan, type HandBonus, type StuckReport } from "./cards/cards.ts";
import { addCardXp, cardMaxLevel, levelIn, PASSIVE_CARDS } from "./cards/levels.ts";
import { CLASS_TAPS, CONSECRATE_TURNS, TAP_KEYS, hasTap, isSiphonTap, luckTurns, quiverBonus, tapHtml, type ClassTap, type TapResult } from "./cards/class-taps.ts";
import { PYRE_TURNS, TRANCE_TURNS, berserkAttack, miracleBars, miracleCooldown, miraclesReady, rechargeMiracles, smiteEvery, spendMiracles } from "./cards/class-powers.ts";
import { KEY_COLORS, wingsRecharge, tranceRecharge, compounded, doorStat, foeCardStat, foeStat, foeStats, keyStat, freeUpChances, freeUpFactors, levelsOf, runFoeCut, powerBonus, powerFactor, powerOverheal, type FoeTreeCard, type PowerBonus, runPowers } from "./cards/powers.ts";
import { aggroTurn } from "./enemies/flying.ts";
import { arrowRange, foeOn, stunWorn, TURN_TICKS, within as inShotRange } from "./enemies/ranged.ts";
import { badgeOn, badgeValue, runBadges } from "./cards/badges.ts";
import { BOOST_FOREVER, permanentBoost } from "./shop/entitlements.ts";
import { settlePerks } from "./shop/perks.ts";
import { noteGoldBoost } from "./economy/gold-boost.ts";
import { startLevelBoost } from "./economy/level-boost.ts";
import { canWarp, claimGoal, goalUnlocked, goalsWaiting, warpEarned } from "./goals.ts";
import { fieldReach, togetherSlow } from "./arcana/time-dilation.ts";
import { frostArea, frostSlowAt } from "./arcana/necrotic-frost.ts";
import { inVortex, placeVortices, stepVoidwell, voidwellRoll, type VortexZone } from "./arcana/voidwell.ts";
import type { GhostStrike } from "./arcana/phantasm.ts";
import { fightRicochet, ghostStrikes, landsAt, lifespringContact, necroDecay, overseerZap, shortWay, thunderbolts, voidwellDamage, volleyTurn, type Shot, type Volley, type VolleyTurn } from "./volley.ts";
import { missGem } from "./economy/gems.ts";
import { DelvePlan } from "./delve/automove.ts";
import { defaults, topSpeed } from "./save/save.ts";
import { stampProfile, tally } from "./save/profile.ts";
import { defaultFinds, newNotes, noteKey, notesOf } from "./run-notes.ts";
import { stream, tileRandom } from "./random.ts";
import { freeLevelRow, freeTrainingLines, rollFreeTraining, type FreeGroup } from "./progression/free-training.ts";
import { doorBlockedMessage, doorName, doorRule, drainsHp, KEY_ORDER, keyWord, pickupGold, type DoorDiscounts } from "./doors.ts";
import type { SettingKey } from "./save/settings.ts";
import { routeTo, type Step } from "./pathfinding.ts";
import { DOOR_OPEN_MS, MAX_MOVE_RATE, TOWER_START_X, TOWER_SECTION } from "./config.ts";
import { xpForKill, levelForXp } from "./progression/xp.ts";
import { TRAINING_PER_LEVEL, isStatRow, trainedAmount, type TrainingId, type StatTrainingRow } from "./progression/training.ts";
import { PROVISION_BOOSTS, PROVISION_KEY_FLOORS, provisionBoost, type UsedProvision } from "./economy/provisions.ts";
import type { Save, ModeSave } from "./save/shape.ts";
import type {
  Boosted,
  Run,
  RunCore,
  TowerRun,
  DelveRun,
} from "./runs.ts";
import type {
  Tile,
  Enemy,
  Mode,
  Player,
  ChestTier,
  ChestOdds,
  KeyColor,
} from "./entities.ts";
import { isStunned, point } from "./entities.ts";
import { DIVINE_FLOOR, DIVINE_RELICS, PORTAL_FADE_MS, PORTAL_HEIGHT, decodeDivineRelics, endLocked, hasAnchor, portalOpen, portalSpot, type DivineRelicId } from "./divine.ts";
import { DIVINE_ARRIVAL, DIVINE_RETURN } from "./tower/divine-room.ts";
import { ENTRY } from "./tower/embedder.ts";
import { World, LAYOUT_VERSION } from "./delve/world.ts";
import { RoomWorld, TOWER_LAYOUT_VERSION } from "./tower/room-world.ts";
import { chestKindAt, litTorches, type Board } from "./board.ts";
import { COMBO_LIMIT, COMBO_PERCENT, COMBO_TURNS, critAgainst, critMultiplier, guaranteedCrits, healUpTo, instakill, landsSuperCrit, shockedAttack, squaredUp, taggedDamage, strikesFirst, type CritRule, type Ward, type Wings } from "./combat.ts";
import { smites, type Smitten } from "./angel.ts";
import { HEART_DOOR_HP, hpCeiling, isLethal, resolveStep, type StepBlocked, type StepEffect, type StepRules, shardStat } from "./step-effects.ts";
import { ENTRANCE_Y, ENTRANCE_ZOOM_MS, nightHour, OUTSIDE_START_Y, OutsideWorld } from "./outside.ts";
import { FOREST_ARRIVAL_PAUSE_MS, FOREST_ARRIVAL_WALK_MS, type ForestArrival } from "./forest-arrival.ts";
import { AREA_BURST_MS, AreaLedger, chestReward, clearedInspiration, type AreaReward } from "./tower/area-ledger.ts";
import { TowerClimb } from "./tower/climb.ts";
import { callsGreaterBoss, greaterBoss, greaterBossSpot } from "./tower/greater-boss.ts";
import { strengthOdds, traitOdds, type OddsSource } from "./enemies/odds.ts";
import { STEPS_PER_FLOOR } from "./enemies/curves.ts";
import { switchTier, tierNumeral, tierRewardText, tierXp } from "./tiers.ts";
import { seesAll, tiersReachable } from "./access.ts";
import type { GoldContext } from "./economy/gold-multipliers.ts";
import { shiftHero } from "./progression/hero-stats.ts";
import { enemyTitle } from "./enemies/scaling.ts";
import { snap } from "./exact.ts";
import type { CardRarity } from "./cards/rarity.ts";
import { boostAfter, boostedXp, crystalPowers, heldOf, spendRefusal, spendable, tickCrystals } from "./crystals/crystals.ts";
import { relicAmount, relicCut, relicFactor } from "./economy/relic-effects.ts";
import { enemyStat, keyCount, whole, wholeChange } from "./whole.ts";
import { MODES, milestones, type ModeProfile } from "./modes.ts";
import { autoTrainPicks, ranksInRun, runTrainingBulk, runTrainingOffer, type RunTrainingOffer } from "./progression/run-training.ts";
import type { BuyQuantity } from "./progression/buy-quantity.ts";
import { critRule, loadout, provisionsOpen, rankShift, trainingPoints, trainingWaiting, type TrainingView } from "./progression/loadout.ts";
import { researched } from "./progression/archives.ts";
import { arrive, recordClimb, type OfflineGrant } from "./offline-gold.ts";
import { CURRENCIES } from "./shop/currency.ts";
import { ENVIRONMENTS, floorChances, hasEnvironment, possibleEnvironments, type EnvironmentId } from "./environments.ts";
import { chargesLeft, chargesPerRun, climbFloor, spendCharge, type Charge } from "./run-charges.ts";
import { TrainingDesk } from "./game/training-desk.ts";
import { ShopDesk } from "./game/shop-desk.ts";
import { SkillDesk } from "./game/skill-desk.ts";
import { ThemeDesk } from "./game/theme-desk.ts";
import { ResearchDesk } from "./game/research-desk.ts";
import { DeckEditor } from "./game/deck-editor.ts";
import { GearDesk } from "./game/gear-desk.ts";
import { GemFinder } from "./game/gem-finder.ts";
import { ScarabFinder } from "./game/scarab-finder.ts";
import { boostFactor, boostPlus } from "./boosts/boosts.ts";
import { HELD_GAP_MS, holdRunBoosts } from "./boosts/hold.ts";
import type { BoostId } from "./boosts/catalog.ts";
import { BadgeDesk } from "./game/badge-desk.ts";
import { CardDesk } from "./game/card-desk.ts";
import { AdDesk } from "./game/ad-desk.ts";
import { HandRules } from "./cards/hand-rules.ts";
import { RunPurse, type EquipmentLoot } from "./game/run-purse.ts";
import { EquipmentDesk } from "./game/equipment-desk.ts";
import { ForgeDesk } from "./game/forge-desk.ts";
import { TournamentDesk } from "./game/tournament-desk.ts";
import { MailDesk } from "./game/mail-desk.ts";
import { MissionDesk } from "./game/mission-desk.ts";
import { EventDesk } from "./game/event-desk.ts";
import { FamiliarDesk } from "./game/familiar-desk.ts";
import { endFamiliarsTurn, falconArea, inArea, stepFamiliars, wolfArea, type Burst, type Room } from "./familiars/rules.ts";
import { lingerWorn, type FamiliarSight } from "./familiars/marks.ts";
import { burnTicks, dragonStrike, slimeStrike } from "./familiars/strikes.ts";
import type { FamiliarView } from "./render/effects/familiars.ts";
import { ROOM_MIDDLE } from "./familiars/paths.ts";
import { FAMILIAR_IDS } from "./familiars/catalog.ts";
import { ShrineDesk } from "./game/shrine-desk.ts";
import { ArcanaDesk } from "./game/arcana-desk.ts";
import { arcanaOpen, arcanumBoost, defaultArcanaRun, type ArcanumId } from "./arcana/arcana.ts";
import type { Beams } from "./arcana/overseer.ts";
import { beamFactor, inBeams } from "./arcana/overseer.ts";
import { NoticeDesk } from "./game/notice-desk.ts";
import { boonFactor, runBoons, weakened } from "./shrines.ts";
import { LEVEL_SKIP_KINDS, LEVEL_SKIP_ROWS, boostedSkip, rollLevelSkip } from "./enemies/level-skips.ts";
import { startRegrow, syncShield, tickRegrow } from "./hero-shield.ts";
import type { MissionType } from "./missions/catalog.ts";
import type { EventMissionType } from "./events/catalog.ts";
import { LEAGUE_INFO, type League } from "./tournament/leagues.ts";
import { runStream, tournamentScore, type TournamentRun } from "./tournament/run.ts";
import type { TournamentInfo } from "./tournament/server.ts";
import { raised, wornEffects } from "./equipment/effects.ts";
import { hoardFactor, jackpotFactor, powerOf, TETHER_ROWS, yieldFactor, type GearRun, type YieldKind } from "./equipment/powers.ts";
import type { Played } from "./game/fight-playback.ts";
import { heroHit, isBoss, replies } from "./combat.ts";
import { addVenom, tickVenom, venomedRegen, venomTotal } from "./enemies/venomous.ts";
import { addSnares, snaredDash, snaresLanded, snareTotal, tickSnares } from "./enemies/ensnaring.ts";
import { bearing } from "./exact.ts";
import { ghostRush } from "./volley.ts";
import { RARITY_TIERS, type EquipRarity } from "./equipment/balance.ts";
import { EQUIP_MATERIALS, EQUIP_MATERIAL_IDS, itemDef, type EquipMaterialId } from "./equipment/catalog.ts";
import { readyForestRuns, startingHero } from "./game/hero-sync.ts";
import { CatacombDesk } from "./game/catacomb-desk.ts";
import { catacombsOpen } from "./catacombs/open.ts";
import { warpLootSilver } from "./economy/warp-loot.ts";
import { CardActivation } from "./game/card-activation.ts";
import { Finds, rubiesText } from "./game/finds.ts";
import { FightPlayback } from "./game/fight-playback.ts";
import type { Coin, Dash, Drop, Facing, Gain, GainArt, GainStrike, GameCue, Heal, ShownClock, ShownTurn } from "./shown.ts";
/** How a new run starts: out in the forest or at the entrance, and from
 * which seed (rolled from the game's randomness when left out). */
export type RunStart = { outside?: boolean; seed?: number; height?: number };
/** A lesson shown on the board (`Game.boardLesson`). */
export type BoardLesson = "story" | "climb" | "keys" | "autoClimbHint" | "autoClimb" | "stuck" | "enemy" | "upgrades" | "enter" | "trainingPoints" | "delve" | "provisions" | "research" | "trainers" | "hire" | "goals" | "arcana" | "elixir";
/** The first skills the lessons lead to on the Inspiration tree, in order. */
export type IntroSkill = "cardDoorKey" | "cardEnemy";
export type RouteEffects = {
  hp: [number, number];
  attack: [number, number];
  defense: [number, number];
  keys: Partial<Record<KeyColor, [number, number]>>;
};
/** The gains a Settings row can turn off: ATK, DEF and HP changed, keys
 * found, what a door takes, Gold and Silver found, what a fight costs
 * past its strikes, XP gained and the Gold combo. */
/** What a board tap can be readied for: Ignore, Target or a Bomb. */
export type Armed = "ignore" | "target" | "bomb";
export type GainKind = "attack" | "defense" | "hp" | "key" | "door" | "hit" | "xp" | "combo" | Coin;
const GAIN_SETTINGS = {
  attack: "attackGains", defense: "defenseGains", hp: "hpGains", key: "keyGains", door: "doorGains", hit: "hitNumbers",
  xp: "xpGains", combo: "comboGains", gold: "goldGains", silver: "silverGains",
} as const satisfies Record<GainKind, SettingKey>;
/** The kind of gain `art` raises, if a Settings row covers it: a coin, a
 * heart, or an ATK or DEF shard, potion or key's sprite. */
function kindOf(art: GainArt | null): GainKind | null {
  if (!art) return null;
  if ("coin" in art) return art.coin;
  if ("heart" in art) return "hp";
  if (!("tile" in art)) return null;
  const kind = art.tile.kind;
  return kind === "attack" || kind === "defense" || kind === "key" ? kind : kind === "potion" ? "hp" : null;
}
/** Rewards kept for the board to show; older ones are dropped unseen. */
const MAX_GAINS = 12;
/** The forest's Automove walks at least this many steps a second, however
 * slow the run's arrows were last set. */
const FOREST_SPEED = 3;
export { MAX_MOVE_RATE };
/** The speed the speed lesson teaches: one press of › from a new hero's 2. */
const LESSON_SPEED = 3;
/** The steps a run takes on the Tower's first floor before the speed
 * lesson comes. */
const LESSON_STEPS = 10;
/** The height (floor 4) at which the `autoClimbHint` lesson stops a climb
 * before Auto-Climb is owned. */
const AUTO_CLIMB_HINT_HEIGHT = 3;
/** How long a turn inside a run shows, at most (ms): the hero's step and
 * its shots leaving through it, shorter at higher speeds. */
const TURN_MS = 220;
/** Salts the run seed for Find Gold Key's roll on each new floor. */
const YELLOW_KEY_SALT = 0x6e11a;
/** What the status line calls a hit Phoenix Spark shrugged off. */
const PHOENIX_SPARK = "Phoenix Spark";
/** Salts the run seed for Soul Reaper's marks. */
const REAPER_SALT = 0x50a1e;
/** Salt a Bomb's critical and Super Critical rolls. */
const BOMB_SALT = 0xb0b1c, BOMB_SUPER_SALT = 0xb0b5c;
/** Salt the run seed for the traders' and smelts' Floor Key rolls on each new floor. */
const FLOOR_KEY_SALT: Record<KeyColor, number> = { yellow: 0x9f10e, blue: 0xb1f10, red: 0x4ef10 };
/** The salt STAIRS' Ruby Chance rolls each new floor with. */
const FLOOR_RUBY_SALT = 0x7b1e5;
/** Salts the run seed for MERCHANT's Ore rolls. */
const FLOOR_ORE_SALT = 0x0e3b7;
/** A step resolved and about to be taken: the tile stepped onto, what it
 * does, where it is, and for a fight the hero's critical strikes in it as
 * played (`crits`), the Phoenix Spark charges it spent (`sparked`) and whether it
 * began with ENEMY's Surprise Attack (`surprise`) or a Fast enemy lost its
 * first strike to FAST ENEMY's First Strike (`firstStrike`). */
type TakenStep = { tile: Tile; outcome: StepEffect; dest: { x: number; y: number }; crits?: number; killCrit?: true; winged?: boolean; sparked?: number; miracled?: number; tranced?: boolean; received?: number; played?: Played; surprise?: true; firstStrike?: true; card: CardStep };
/** How the hand's turn takes a step: Effective or Dampen on a card's last
 * step (`scale`, what its target's effect is multiplied by; 1 on every
 * other step), Skip on STAIRS succeeding (`floorSkip`: the climb goes up
 * two floors), and a Dash holding the turn open across its tiles (`hold`,
 * so its shots come once it stops). */
export type CardStep = { scale?: number; floorSkip?: boolean; hold?: boolean };
/** Tiles that stay on the board after being stepped on. */
const PERMANENT_TILES = new Set<Tile["kind"]>(["floor", "stairs", "oneway", "openedChest"]);
/** What DOOR's Secret Knock, Door Chest and the chest's kind roll a door
 * by, KEY's Locksmith, Master Key, Key Chest and its kind a key, and
 * ENEMY's Surprise Attack and FAST ENEMY's First Strike an enemy. */
const POTION_TWICE_SALT = 0x907ce, SECRET_KNOCK_SALT = 0x3a57e, DOOR_CHEST_SALT = 0xd00c4, DOOR_CHEST_KIND_SALT = 0xd0c4d, DOUBLE_KEY_SALT = 0xd0b1e, MASTER_KEY_SALT = 0x3a5e7,
  KEY_CHEST_SALT = 0x6c4e5, KEY_CHEST_KIND_SALT = 0x6c4d1, SURPRISE_SALT = 0x5a7c1, FIRST_STRIKE_SALT = 0xf1257, POWER_STRIKE_SALT = 0x907e5,
  CHEST_DOUBLE_SALT = 0xc4e02, CHEST_TRIPLE_SALT = 0xc4e03, CHEST_CELLS_SALT = 0xc4ec1, DRUID_KEY_SALT = 0xd401d,
  CRATE_DOUBLE_SALT = 0xc7a02, CRATE_TRIPLE_SALT = 0xc7a03, CRATE_SUPPLY_SALT = 0xc7a5e, CRATE_EQUIPMENT_SALT = 0xc7ae9;
/** What each key colour's own Master Key (GOLD, BLUE and RED KEY's trees) rolls a key of it by. */
const COLOR_MASTER_KEY_SALT: Record<KeyColor, number> = { yellow: 0x7e113, blue: 0xb1a57, red: 0x7ea57 };
/** Each key colour as its Master Key's message names it. */
const KEY_WORDS: Record<KeyColor, string> = { yellow: "Gold", blue: "Blue", red: "Red" };
/** The targets a Dash may end on, a tile of it left: items to take. */
const DASH_ONTO = new Set<Tile["kind"]>(["key", "potion", "attack", "defense", "treasure", "crate", "reward"]);
/** The walk in's stage (see `Game.walkIn`): on the steps, in the arch
 * (`x`, `y`, the tile above them), or gone inside since `since`. */
export type WalkIn = { x: number; y: number; stage: "steps" | "arch" | "gone"; since: number; then: () => void };
export class Game {
  provingGroundsRequested = false;
  fishermanRequested = false;
  /** The caravan's journey from Tower I to the Sunken Sands is due to play
   * (the first crossing only); the UI shows it and clears this. Not saved. */
  caravanJourney = false;
  /** The lake belongs to Tower I, without selecting a numbered tier. */
  /** Whether the hero is out in the Sunken Sands, Tower II's desert. */
  get inDesert() { return this.mode === "tower" && !!this.run.outside && !this.atLake && outsideArt(towerBiome(this.slice.tier)) === "desert"; }
  get atLake() { return this.mode === "tower" && !!this.run.outside && this.run.forestArea === "lake"; }
  /** The outside's weather now: its seed's, and from 10 pm to 6 am local
   * time (`nightHour`, by the game's clock) a night's. */
  get weather() { return weatherOutside(this.run.seed, this.inDesert, nightHour(this.clock())); }
  /** The Delve's cave entrance, entered from its forest: a tournament run
   * asked for (`enter`, which waits on the server, so `main.ts` begins it),
   * or a Ticket wanted first (`ticket`). Taken by whoever acts on it. */
  tournamentRequested: "enter" | "ticket" | null = null;
  /** Whether reaching the forest's entrance plays the walk in (the browser
   * game) or goes in at once. */
  animatesEntrance = false;
  /** The walk in through the forest's entrance, once the hero stands on its
   * steps: a turn later up into the dark of the arch, a turn after that gone
   * inside, then, once the view has closed in on the arch
   * (`ENTRANCE_ZOOM_MS`), what entering does (`then`). Never saved: the hero
   * stays on the steps until it is done. */
  walkIn: WalkIn | null = null;
  /** While the walk in's `then` runs: the way in already sounded, as the
   * hero vanished, so entering doesn't sound it again. */
  private entrySounded = false;
  forestArrival: ForestArrival | null = null;
  mode: Mode = "tower";
  private shownBoard!: Board;
  get world(): Board {
    return this.shownBoard;
  }
  /** Every board reads its enemies through the run's vortex. */
  set world(board: Board) {
    this.shownBoard = board;
    board.vortex = () => this.vortex;
    board.familiars = () => this.familiarSight;
  }
  run!: Run;
  route: Step[] = [];
  blocked = { x: 0, y: 0, until: 0 };
  /** Inside a run, whether the hand moves the hero (the play/pause
   * button); in the forest, whether Automove walks. */
  auto = false;
  /** The card moving the hero and the path it committed to, until the
   * hero reaches its target. */
  cardPlan: CardPlan | null = null;
  /** The rest of the path Target committed to, until the hero arrives or
   * the path can't be followed (`stillOpen`); never saved. */
  private targetPath: Step[] | null = null;
  /** The steps the hero is about to take, nearest first: a walk tapped,
   * Target's path, or the hand's card's; empty with none planned. The
   * Delve's camera looks along it. */
  get pathAhead(): readonly Step[] {
    return this.route.length ? this.route : this.targetPath ?? this.cardPlan?.path ?? [];
  }
  /** The steps the board's golden line follows, nearest first: a walk
   * tapped, or the hand's card's path while it heads for a pressed card's
   * target, or, with the Path Line setting and Auto-Climb, for the target
   * the hand chose itself; empty otherwise. */
  get shownPath(): readonly Step[] {
    if (this.route.length) return this.route;
    const plan = this.cardPlan;
    if (!plan || this.run.outside) return [];
    return this.run.focused || (this.autoClimbs && this.save.settings.showPath) ? plan.path : [];
  }
  /** The hand's card that made the latest step, to show it glowing. */
  activeCard: number | null = null;
  /** No card in the hand can act: the hand pauses, and the run ends only
   * when the player ends it. Each thing the player does (an item used, a
   * skill) checks the hand again, and it plays on once a card can act. */
  handStuck = false;
  /** While the hand is stuck: whether an enemy no card takes blocks the
   * way, before Enemy is owned (the `enemy` lesson). Never saved. */
  private enemyBlocks = false;
  paused = false;
  /** While a page covers the board inside a run: whether the hand played
   * and its speed, brought back by `resumeFromPage`. Never saved. */
  private heldPlay: { auto: boolean; speed: number } | null = null;
  message = "";
  effect = { text: "", x: 0, y: 0, until: 0 };
  /** Rewards picked up since the board last took them, oldest first. */
  gains: Gain[] = [];
  /** The sounds the game's own events asked for since the board last took
   * them, oldest first, each with when it happened (`performance.now()`):
   * `BoardSounds` plays them. */
  cues: { cue: GameCue; at: number }[] = [];
  /** The free levels Free Training gave last, as the board announces them
   * ("+1 ATK"), and when (`performance.now()`). */
  freeTrained: { lines: string[]; at: number } | null = null;
  /** Each card level reached since the board last took them, oldest
   * first, for the hand's level-up animation. */
  cardLevelUps: { card: CardId; level: number }[] = [];
  /** The latest turn's shots (enemies/ranged.ts), for the board to fly and land;
   * a new run or a mode switch clears it. */
  volley: Volley | null = null;
  /** When Lifespring's latest Effect Waves fired and its field last formed, for the board to draw. */
  springFx: { waves: number[]; formedAt: number } = { waves: [], formedAt: -Infinity };
  /** Phantasm's latest strikes, for the board to show: where each ghost was, and when it struck. */
  ghostFx: (GhostStrike & { at: number })[] = [];
  /** The latest turn's step inside a run, for the board to walk the hero
   * along as its shots leave; null when it came no single step. */
  turnShown: ShownTurn | null = null;
  /** The clock of the latest turn, however far it came, which Overseer's beams turn by as drawn. */
  turnClock: ShownClock | null = null;
  /** Where the hero stood, and on which floor, as the turn being taken
   * began: its shots fly along the step from there. */
  private turnFrom: { x: number; y: number; height: number } | null = null;
  /** Where the hero began the turn now ending, which the familiars' room
   * goes by until the turn is over. */
  private endingFrom: { x: number; y: number } | null = null;
  /** The tiles the Dragon set alight in the turn now ending: they tick from the next. */
  private lit = new Set<string>();
  /** What the Dragon and Slime last set off, and when, for the board to draw; never saved. */
  familiarFx: { bursts: Burst[]; at: number } | null = null;
  /** The last potion that healed, picked up or crafted: the HP it healed
   * from and to, where the hero stood, and a number that grows with each, so
   * the HP bar can fill up to it and the board raise the HP healed. */
  lastHeal: Heal | null = null;
  /** When the hero last reached a new level (performance.now()), for the
   * board's level-up burst. */
  levelUpAt = -Infinity;
  /** When the Aether Shield last reformed (performance.now()), for the board's
   * growing bubble and sparkles. */
  shieldFormedAt = -Infinity;
  /** The latest venom stacks taken (enemies/venomous.ts): when they reached
   * the hero (performance.now()) and how many stacks it then carried, for the
   * board's fading droplet. A newer one replaces it. */
  venomShown: { at: number; count: number } | null = null;
  /** The latest snares taken (enemies/ensnaring.ts): when they reached the
   * hero (performance.now()) and how many snares it then carried, for the
   * board's fading boot. A newer one replaces it. */
  snareShown: { at: number; count: number } | null = null;
  /** The training points the latest level-up earned, which the board
   * raises over the hero once its burst is over. */
  levelUpPoints = 0;
  /** The area rewards whose chests were opened, each with when its golden
   * burst starts (performance.now()): a chest opened while another's burst
   * plays waits for it to end. */
  areaBursts: { reward: AreaReward; inspiration: number; at: number }[] = [];
  /** The Silver Warp Loot added to the run as it went inside, and when
   * (performance.now()), for the board's burst over the hero; null when
   * it added under 1. Cleared by a new run. */
  warpLooted: { silver: number; at: number } | null = null;
  /** When Equipment opened (performance.now()), for the
   * board's burst. */
  /** Where a Greater Boss last appeared, and when (performance.now()), for
   * the board's poof. */
  summoned: { x: number; y: number; at: number } | null = null;
  /** The Divine Portal's warp under way (divine.ts): the floor fading out
   * since `at` (performance time), then the hero arriving in the builders'
   * room or (`back`) at floor 2's start. Never saved: a reload leaves the
   * hero on the portal, which a tap enters again. */
  portalWarp: { at: number; to: "divine" | "back" } | null = null;
  /** When a Divine Portal warp last arrived (performance time), for the board's fade back in. */
  portalArrived = -Infinity;
  /** A Divine Relic just taken from the builders' chest, waiting for its
   * celebration to be dismissed (`dismissDivineReveal`); the portal back
   * opens once it is. Never saved. */
  divineReveal: { relic: DivineRelicId; at: number } | null = null;
  /** Whether the route walked is the tap that heads for the Divine Portal,
   * which the hero then enters; walked over on another way, it does nothing. */
  private portalBound = false;
  /** Floor 2's portal tile, worked out once a run (`divinePortal`). */
  private portalCache: { seed: number; at: { x: number; y: number } | null } | null = null;
  /** The enemies Avenging Angel last smote, for the board's slashes and
   * poofs. */
  smitten: Smitten[] = [];
  /** The doors opened lately, each as it stood, where, and when
   * (performance.now()), for the board's doors splitting open. */
  doorsOpening: { x: number; y: number; tile: Tile; at: number }[] = [];
  /** Where the last Bomb went off and when (performance time), for its explosion. */
  bombed: { x: number; y: number; at: number } | null = null;
  /** Where Skip last made a card's target vanish, and when
   * (performance.now()), for the board's poof. */
  vanished: { x: number; y: number; at: number } | null = null;
  /** The latest dash: the tiles the hero dashed off, in order, and when
   * (performance.now()), for the board's fading echoes of the hero. */
  dash: Dash | null = null;
  /** Where the latest Dash stopped, short of something, until the next
   * step: a fight stepped into from there is a dash attack, which ENEMY's
   * Surprise Attack may double the first strike of. */
  private dashedTo: { x: number; y: number } | null = null;
  /** Whether the turn under way has dashed, or won a fight, for `comboTurn`. */
  private turnDashed = false;
  private turnFought = false;
  /** The ricochets of this turn's fights, struck already, for its volley to show. */
  private sprung: Shot[] = [];
  /** The last step the hero took (into a fight too): the way it faces,
   * for a board whose hero turns. Right until it first steps. */
  facing: Facing = { dx: 1, dy: 0 };
  /** Delve Automove's committed route and last weighed decisions. */
  readonly delvePlan = new DelvePlan();
  /** The Training tab's commands. */
  readonly training = new TrainingDesk(this);
  /** The Archives' commands. */
  readonly research = new ResearchDesk(this);
  /** The Deck page's commands over the next run's hand. */
  readonly deck = new DeckEditor(this);
  /** The Gear page's commands: buying provisions. */
  readonly gear = new GearDesk(this);
  /** The Gem on the board, collecting it, and the ad's Gems. */
  readonly gemFinder = new GemFinder(this);
  /** The Golden Scarab on the board and claiming it, which starts a boost. */
  readonly scarabFinder = new ScarabFinder(this);
  /** The Equipment screen's commands: leveling, merging, dismantling,
   * equipping and Gem pulls. */
  readonly equipment = new EquipmentDesk(this);
  /** The Forge's commands: queuing smelting orders, Auto, and settling
   * the orders the clock has finished. */
  readonly forge = new ForgeDesk(this);
  /** The Tournament's commands: the server's reports, Tickets, standings
   * and prizes. */
  readonly tournament = new TournamentDesk(this);
  /** Mail the server pushed: the inbox, reading, removing and claiming. */
  readonly mail = new MailDesk(this);
  /** The daily and weekly missions: giving them, counting toward them and
   * paying them. */
  readonly missions = new MissionDesk(this);
  /** Events: the fortnight's missions, counting toward them and paying
   * their Medals. */
  readonly events = new EventDesk(this);
  /** Familiars: hatched and grown for Medals, switched on and off. */
  readonly familiars = new FamiliarDesk(this, this.events);
  /** The Shop's command: buying an offer. */
  readonly shop = new ShopDesk(this, this.training, this.events);
  /** The skill trees' command: buying a skill. */
  readonly skills = new SkillDesk(this);
  /** The Catacombs' commands: entering one (game/catacomb-desk.ts). */
  readonly catacombs = new CatacombDesk(this);
  /** The Themes page's commands. */
  readonly themes = new ThemeDesk(this);
  /** The Deck page's card badges: drawing them with Gems and attaching
   * them to cards. */
  readonly badges = new BadgeDesk(this);
  /** The Deck page's card ascensions, paid in Rubies. */
  readonly cards = new CardDesk(this);
  readonly ads = new AdDesk(this);
  /** What the hand's cards may do now: their badges' rules and marks,
   * Ignore's tiles and the cards that act in place; where the hand plans
   * from. */
  readonly handRules = new HandRules(this);
  /** What a card does as it activates, and what its badges pay. */
  /** What the run finds: kills, items, chests and doors, paid, raised and
   * counted. */
  readonly finds = new Finds(this);
  readonly activation = new CardActivation(this);
  /** How fights are played and shown: the Revive and critical rolls, the
   * fight the board shows and an Encounter playing out. */
  readonly fights = new FightPlayback<TakenStep>(this, (step, revived) => this.take(step, revived));
  /** The Shrines' commands: a Tower run's boons and the Shrine Boons page's
   * choices. */
  readonly shrine = new ShrineDesk(this);
  readonly arcana = new ArcanaDesk(this);
  /** The Notices: which tabs and buttons wear a dot, and what the player
   * has been shown. */
  readonly notices = new NoticeDesk(this);
  /** `rng` is the game's randomness: new run seeds, enemy drops,
   * treasure loot and Necrotic Freeze's rolls all draw from it (the `game` stream unless given), so a
   * seeded stream replays a game and no visual effect can shift it. */
  constructor(public save: Save, private rng: () => number = stream("game")) {
    // A Delve run left inside (the page reloaded mid-run) opens where it
    // was: no tab leads to the Delve, only the forest's sign.
    const inside = (run: Run | null) => !!run && !run.outside;
    if (inside(save.delve.run) && !inside(save.tower.run)) this.mode = "delve";
    this.loadMode();
  }
  /** Dev: whether every purchase is allowed and costs nothing (and research
   * takes no time). */
  get free() {
    return this.save.settings.freePurchases;
  }
  /** Phoenix Spark's charges a run has in all: spent ones never come back. */
  get sparks() {
    return loadout(this.save, this.mode).sparks;
  }
  /** Phoenix Spark's charges the run has left to spend (in the forest, all
   * the next run will have: only a run inside spends them). */
  get sparksLeft() {
    return Math.max(0, this.sparks - (this.run.sparksUsed ?? 0));
  }
  /** Unlimited currency: fills the purse (Gold, Gems, Inspiration,
   * Breakthrough and Equipment's materials), and the HUD shows it as ∞
   * while it is on. Unlocks nothing (Access to Everything opens what is
   * locked, `setAccessAll`); turning it off leaves the purse as it is. */
  setDevMode(on: boolean) {
    this.save.settings.devMode = on;
    if (!on) return;
    this.save.gold = 999_999_999;
    this.save.gems = 999_999_999;
    this.save.tower.inspiration = 999_999_999;
    this.save.breakthrough = 999_999_999;
    for (const id of EQUIP_MATERIAL_IDS) this.save.equipment.materials[id] = this.save.equipment.bars[id] = 999_999_999;
  }
  /** Access to Everything (`src/access.ts`): every tower, floor, theme and
   * locked page to see while it is on, granting nothing. The forest is
   * rebuilt for its roads and buildings, and turning it off takes the
   * Tower's forest (the one with tier arrows) back to the highest tower
   * opened, if it stood beyond, and drops the empty records the towers
   * looked at left behind (a preview records none). */
  setAccessAll(on: boolean) {
    this.save.settings.accessAll = on;
    if (!on) {
      const tower = this.save.tower;
      if (this.mode === "tower" && this.run.outside && tower.tier > tower.tiersOpen) {
        this.forestArrival = null;
        this.selectTier(tower.tiersOpen);
      }
      for (const slice of [this.save.tower, this.save.delve])
        for (const key of Object.keys(slice.tierRecords)) if (Number(key) > slice.tiersOpen) delete slice.tierRecords[key];
    }
    if (this.run.outside) this.world = this.buildWorld();
  }
  /** Makes `next` the active mode. A mode with no run yet starts one inside
   * (a new game's first), or in its forest when `outside`. The player
   * reaches the Delve only by the forest's sign (`canSwapForest`). */
  switchMode(next: Mode, outside = false) {
    if (next === this.mode) return;
    this.fights.finish();
    this.armed = null;
    this.tournamentRequested = null;
    this.mode = next;
    if (next === "delve") this.save.tutorials.delve = true;
    this.loadMode(outside);
  }
  /** Whether the Delve can be entered: only while a tournament is open for
   * entry, once the Tournament is unlocked. Its cave is the tournament's
   * way in. */
  get delveOpen() {
    return this.tournament.unlocked && this.tournament.phase === "open";
  }
  /** Whether the forest's sign leads to the other mode's forest: in the
   * forest, from the Delve's always, and from the Tower's while the Delve
   * is open. */
  get canSwapForest() {
    return !!this.run.outside && !this.atLake && !this.fallen && (this.mode === "delve" || this.delveOpen);
  }
  /** The Tournament button: to the Delve's forest, whose cave enters the
   * open tournament. False where it can't go (no tournament open, or a run
   * inside). */
  toDelveForest() {
    if (this.mode === "delve") return !!this.run.outside && this.delveOpen;
    return this.delveOpen && this.canBeginTournament && this.swapForest();
  }
  /** Once tournament entry closes, a player in the Delve's forest is led
   * back to the Tower's at once, since its cave can no longer be entered.
   * Returns whether they were. */
  leaveClosedDelve() {
    if (this.mode !== "delve" || !this.run.outside || this.fallen || this.delveOpen) return false;
    this.toForestStart();
    this.switchMode("tower", true);
    if (this.run.outside) this.toForestStart();
    this.auto = false;
    this.cancelRoute();
    return true;
  }
  /** The forest's sign, tapped or walked onto: down the path to the other
   * mode's forest. The hero leaves this forest at its start, and arrives at
   * the other's. */
  swapForest() {
    if (!this.canSwapForest) return false;
    this.toForestStart();
    this.switchMode(this.mode === "tower" ? "delve" : "tower", true);
    if (!this.run.outside) return true;
    this.toForestStart();
    this.message = this.mode === "tower" ? "The path leads back to the Tower." : "The path leads down to the Delve.";
    return true;
  }
  /** Puts the hero on the forest's start tile, partway up the path. */
  private toForestStart() {
    const p = this.run.player;
    p.x = this.rules.entranceX;
    p.y = OUTSIDE_START_Y;
  }
  /** The lesson waiting on the board. Inside a Tower run: in a new game's
   * first run, `climb`, which holds the hand until the STAIRS card is
   * pressed; once no card can act, `stuck` the first time, saying the
   * run's Inspiration buys what gets past, until End Run is pressed, and
   * `enemy` while an enemy blocks the way with Enemy not yet owned and its
   * Inspiration held; then `keys`, the first time the hand holds DOOR and
   * KEY, until one of them is pressed; `autoClimbHint`, on reaching floor 4
   * before Auto-Climb is owned, which holds the hero still (`lessonHolds`)
   * and says ending the climb unlocks it, until its note is tapped or the
   * climb ends; `elixir`, in the first climb entered from the forest
   * since a Traveler's elixir was bought (`elixirLessonDue`), which holds
   * the hero still and points at the elixir's button until its note is
   * tapped or the elixir pressed; and `autoClimb`, the first run
   * inside once Auto-Climb is owned, saying the hero heads for the first
   * card's target with an open path and a pressed card goes first, until
   * its note is tapped or a card pressed. In the Tower's forest: `story`,
   * once the first climb has pressed STAIRS and until Door & Key is owned,
   * the world's premise told in notes tapped through, before every other
   * lesson there; `upgrades`,
   * to the Upgrades tab while the next first skill (`introSkill`) can be
   * bought; `enter`, to Enter, once Door & Key is owned until Enter is
   * pressed or a run goes inside from the forest (and again once Enemy is bought after its
   * lesson); `goals`, to the Goals button while a Goal waits to be claimed,
   * until the Goals page is opened; `research`, once the Archives skill is owned, to the Research
   * tab, until the Research page is opened (`archivesLesson` then waits on
   * its note there); in either forest, before all but the story, `hire`, while the
   * trainers lesson leaves only the first trainer to hire (`TrainingDesk.mustHire`),
   * and after the Archives', `trainers`, while its gift waits on the Research page;
   * then, in either forest, `trainingPoints`, the first time training
   * points can be spent, which leads to the Research tab until the
   * Training tab's note is dismissed (`trainingLesson`); then, in the Tower's
   * forest while a tournament opens the Delve, `delve`, until the Delve is
   * opened; and in either forest, `provisions` (`provisionsLesson`), then
   * `arcana` (`arcanaLesson`), which waits for every other lesson. Inside,
   * every lesson after `climb` waits while the speed lesson shows, so only
   * one lesson shows at a time. */
  get boardLesson(): BoardLesson | null {
    if (this.atLake) return null;
    const tower = this.mode === "tower", t = this.save.tutorials, owned = this.save.upgrades;
    if (!this.run.outside) {
      if (!tower || this.fallen) return null;
      if (!t.climb) return "climb";
      if (this.inDivineRoom) return null;
      // One lesson at a time: the speed lesson's hand and line come first.
      if (this.teachesSpeed) return null;
      if (this.elixirLessonDue && !t.elixir && this.provisionsLeft("heal") > 0) return "elixir";
      // Until the first climb can end, nothing points at End Climb.
      const locked = this.endLocked;
      if (this.handStuck && !t.stuck && !locked) return "stuck";
      if (this.handStuck && this.enemyBlocks && !owned.cardEnemy && this.affords("cardEnemy") && !locked) return "enemy";
      if (!t.keys && this.hand.includes("door") && this.hand.includes("key")) return "keys";
      if (owned.cardEnemy && !owned.autoClimb && !t.autoClimbHint && this.run.height >= AUTO_CLIMB_HINT_HEIGHT) return "autoClimbHint";
      return owned.autoClimb && !t.autoClimb ? "autoClimb" : null;
    }
    if (this.storyWaits) return "story";
    if (this.training.mustHire) return "hire";
    if (tower && this.introSkill) return "upgrades";
    if (tower && ((!t.enter && owned.cardDoorKey) || (t.enemy && owned.cardEnemy))) return "enter";
    if (tower && !t.goals && goalsWaiting(this.save)) return "goals";
    if (tower && owned.archives && !t.research && !t.archives) return "research";
    if (this.training.lesson === "gift") return "trainers";
    if (!t.training && trainingWaiting(this.save)) return "trainingPoints";
    if (tower && this.delveOpen && !t.delve) return "delve";
    if (this.provisionsLesson) return "provisions";
    return this.arcanaLesson ? "arcana" : null;
  }
  /** Whether the `story` lesson waits to be told in the Tower's forest: once
   * the first climb has pressed STAIRS, before Door & Key is bought (a player
   * past that has begun without it). Every other lesson waits for it. */
  get storyWaits() {
    const t = this.save.tutorials;
    return this.mode === "tower" && !!this.run.outside && !this.atLake && t.climb && !t.story && !this.save.upgrades.cardDoorKey;
  }
  /** Whether the Arcana lesson waits: in the forest, once Arcana has
   * opened, a hand on the Gear tab until the Arcana tab shows (which sets
   * `save.tutorials.arcana`, `notices.shown("arcana")`). */
  get arcanaLesson() {
    return !!this.run.outside && !this.save.tutorials.arcana && arcanaOpen(this.save);
  }
  /** Whether the provisions lesson waits: in the forest, once a first
   * provision is open, a hand on the Gear tab until it is pressed (which
   * sets `save.tutorials.gear`, `notices.shown("gear")`). */
  get provisionsLesson() {
    return this.run.outside && !this.save.tutorials.gear && provisionsOpen(this.save);
  }
  /** The first skill the lessons lead to on the Inspiration tree while it
   * can be bought: Door & Key, and once the `enemy` lesson has sent the
   * player back, Enemy. */
  get introSkill(): IntroSkill | null {
    const owned = this.save.upgrades;
    if (!owned.cardDoorKey) return this.affords("cardDoorKey") ? "cardDoorKey" : null;
    return this.save.tutorials.enemy && !owned.cardEnemy && this.affords("cardEnemy") ? "cardEnemy" : null;
  }
  /** The first skill just bought whose lesson leads back to the entrance:
   * Door & Key until a run goes inside, Enemy likewise after its lesson. */
  get introBought(): IntroSkill | null {
    const owned = this.save.upgrades, t = this.save.tutorials;
    if (t.enemy && owned.cardEnemy) return "cardEnemy";
    return owned.cardDoorKey && !t.enter ? "cardDoorKey" : null;
  }
  /** Whether the Inspiration held pays for skill `id`'s first rank. */
  private affords(id: IntroSkill) {
    return this.free || this.save.tower.inspiration >= cost(id, 0);
  }
  /** End Run pressed: it ends the `stuck` lesson, and the `enemy` lesson's
   * press sends the forest's lessons on to Enemy. */
  endRunPressed() {
    const lesson = this.boardLesson;
    if (lesson === "stuck") this.save.tutorials.stuck = true;
    if (lesson === "enemy") this.save.tutorials.enemy = true;
    if (lesson === "autoClimbHint") this.save.tutorials.autoClimbHint = true;
  }
  /** Whether the waiting lesson holds the hero still: `autoClimbHint`
   * and `elixir` pause the route walked until their notes are dismissed. */
  get lessonHolds() {
    const lesson = this.boardLesson;
    return lesson === "autoClimbHint" || lesson === "elixir";
  }
  /** Whether this climb was entered from the forest with a Traveler's
   * elixir owned and its lesson not yet taught: the `elixir` lesson then
   * shows, so an elixir bought mid-climb waits for the next climb. Not
   * saved: a climb reloaded part way waits for the next one too. */
  private elixirLessonDue = false;
  /** Whether the Archives lesson waits on the Research page: the page opened
   * since the Archives skill was bought (`research`, the board lesson that
   * leads there), until its note on the Archives tab is dismissed. */
  get archivesLesson() {
    const t = this.save.tutorials;
    return !!this.save.upgrades.archives && t.research && !t.archives;
  }
  /** Dismisses the Archives lesson's note, ending the lesson. */
  finishArchivesLesson() {
    if (!this.archivesLesson) return false;
    this.save.tutorials.archives = true;
    return true;
  }
  /** Whether the training lesson's note waits on the Training tab: once
   * training points have been earned, until the note is dismissed. */
  get trainingLesson() {
    return !this.save.tutorials.training && trainingPoints(this.save).earned > 0;
  }
  /** Dismisses the training lesson's note, ending the lesson. */
  finishTrainingLesson() {
    if (!this.trainingLesson) return false;
    this.save.tutorials.training = true;
    return true;
  }
  /** Dismisses the `story` (its last note tapped), `enter`, `autoClimbHint`,
   * `autoClimb` and `elixir` lessons (the others wait on what they ask for). */
  dismissLesson() {
    const lesson = this.boardLesson;
    if (lesson === "story" || lesson === "autoClimb" || lesson === "autoClimbHint" || lesson === "elixir") {
      this.save.tutorials[lesson] = true;
      return true;
    }
    if (lesson !== "enter") return false;
    this.save.tutorials.enter = true;
    this.save.tutorials.enemy = false;
    return true;
  }
  /** Whether the first run's lesson holds the hand until STAIRS is pressed. */
  private get teachesClimb() {
    return this.boardLesson === "climb";
  }
  loadMode(outside = false) {
    const run = this.slice.run;
    if (!run) this.newRun({ outside });
    else {
      if (!run.outside) this.upgradeLayout();
      this.adoptRun(run);
    }
    this.syncCrystals();
    this.recordProgress();
    if (!this.run.outside && this.handStartsPlaying && !this.fallen) this.playHand();
    else this.auto = false;
    this.stopPlay();
  }
  /** Stops the play under way, for a run restored, loaded or begun: the
   * route walked, a fight or volley playing out, the hand's plan and a
   * refused step's mark (which would stand on the wrong tile of a new
   * board). */
  private stopPlay() {
    this.walkIn = null;
    this.portalWarp = null;
    this.portalBound = false;
    this.forestArrival = null;
    this.fishermanRequested = false;
    this.route = [];
    this.fights.clear();
    this.volley = null;
    this.springFx = { waves: [], formedAt: -Infinity };
    this.ghostFx = [];
    this.turnShown = null;
    this.turnClock = null;
    this.familiarFx = null;
    this.dropHandPlan();
    this.blocked = { x: 0, y: 0, until: 0 };
  }
  /** Makes `run` the live run of this mode and rebuilds its board. */
  private adoptRun(run: Run) {
    this.run = run;
    this.slice.run = run;
    this.world = this.buildWorld();
  }
  /** The live run's board, regenerated from its seed and changes. */
  private buildWorld(): Board {
    const r = this.run;
    return r.outside ? this.forestWorld(r.seed) : this.rules.board(r);
  }
  /** The forest clearing for `seed`: its buildings stand once they are
   * open, and its roads lead off toward the tiers on either side once
   * those are (as the tier arrows do). */
  private forestWorld(seed: number) {
    const { tier } = this.slice, all = seesAll(this.save);
    if (this.atLake) return new LakeWorld(seed);
    const World = this.mode === "tower" && outsideArt(towerBiome(tier)) === "desert" ? DesertWorld : OutsideWorld;
    const world = new World(seed, this.mode, this.save.equipment.unlocked || all, goalUnlocked(this.save, "tournament") || all, this.mode === "tower" || tier > 1, tier < tiersReachable(this.save, this.mode), catacombsOpen(this.save));
    // A Tower's clearing stands in its biome, drawn in that biome's art; the Delve's is the forest.
    if (this.mode === "tower") world.biome = towerBiome(tier);
    return world;
  }
  /** Map edits saved under an older layout can't be applied to the new one:
   * they are dropped, and progress, stats and inventory are kept. */
  private upgradeLayout() {
    if (this.slice.run!.layoutVersion === this.rules.layoutVersion) return;
    if (this.mode === "delve") this.reshapeDelve(this.save.delve.run!);
    else this.reshapeTower(this.save.tower.run!);
  }
  /** Returns the player to their section's entrance on the new labyrinth. */
  private reshapeDelve(run: DelveRun) {
    run.layoutVersion = LAYOUT_VERSION;
    run.changes = {};
    run.milestone = Math.floor(run.height / 100);
    Object.assign(run.player, entrance(run.seed, run.milestone));
    run.floor = floorFor(run.seed, run.milestone);
    this.forgetLabyrinth();
    this.message =
      "The tower has reshaped. Progress kept; returned to this section’s entrance.";
  }
  /** The floor's geometry changed: stand at its entrance. */
  private reshapeTower(run: TowerRun) {
    run.layoutVersion = TOWER_LAYOUT_VERSION;
    run.changes = {};
    run.player.x = TOWER_START_X;
    run.player.y = 0;
  }
  /** Pays what the run still owes; returns whether it set a new record. */
  private payout(): boolean {
    const record = this.run.height > this.slice.reached;
    this.recordProgress();
    this.purse.gold(this.rules.endGold(this.run));
    return record;
  }
  /** Accepts the hero's defeat: the run ends and pays out, and the next one
   * waits in the forest. */
  acceptDefeat() {
    if (!this.fallen) return false;
    this.finalizeRun("Fallen in combat");
    return true;
  }
  /** The height Retry starts a new run on: the one this Tower run began on
   * (above floor 1 after a Warp). Null where Retry isn't offered: outside
   * a run, in the Delve, and in a tournament. */
  get retryHeight() {
    return this.mode === "tower" && !this.run.outside ? this.towerRun.start ?? 0 : null;
  }
  /** Ends the run (accepting defeat when fallen), then at once starts a new
   * one, with a new seed, on the floor this one began on. */
  retry(reason: string) {
    const height = this.retryHeight;
    if (height === null) return false;
    this.finish(reason);
    this.newRun({ outside: true, height });
    this.enterFromOutside();
    this.message = height ? `Retrying from floor ${height + 1}` : "Retrying from floor 1";
    return true;
  }
  private reject(x: number, y: number, message: string) {
    this.route = [];
    this.blocked = { x, y, until: performance.now() + 1000 };
    this.message = message;
  }
  previewRoute(x: number, y: number): Step[] | null {
    return routeTo(this, x, y);
  }
  /** Simulates walking a multi-tile route without mutating state, so the UI
   * can preview cumulative HP/ATK/DEF/key changes before the player commits
   * to the walk. Stops early at a lethal fight or a door it can't afford. */
  previewRouteEffects(route: Step[]): RouteEffects | null {
    if (route.length < 2) return null;
    const start = this.run.player;
    let end = start;
    for (const step of route) {
      const outcome = resolveStep(end, this.world.tile(step.x, step.y), this.stepRules);
      if (outcome.blocked) break;
      end = outcome.player;
      if (end.hp <= 0) break;
    }
    const result: RouteEffects = {
      hp: [start.hp, end.hp],
      attack: [start.attack, end.attack],
      defense: [start.defense, end.defense],
      keys: {},
    };
    for (const color of KEY_ORDER)
      if (end.keys[color] !== start.keys[color]) result.keys[color] = [start.keys[color], end.keys[color]];
    return result;
  }
  /** Whether play waits: paused, fallen, or a fight playing out. */
  private get busy() {
    return this.paused || this.fallen || !!this.fights.encounter || !!this.walkIn || !!this.forestArrival || !!this.portalWarp;
  }
  walkTo(x: number, y: number) {
    if (this.busy) return;
    const toPortal = this.atPortal(x, y);
    if (!this.manualMoves && !toPortal && !this.inDivineRoom) {
      this.handMovesNote();
      return;
    }
    this.auto = false;
    // A tap on the Tower's arch heads for the entrance under it.
    if (this.run.outside && this.world instanceof OutsideWorld && this.world.isArch(x, y)) {
      x = this.rules.entranceX;
      y = ENTRANCE_Y;
    }
    const route = routeTo(this, x, y);
    if (!route) {
      this.reject(x, y, "No route to that space.");
      return;
    }
    this.route = route;
    this.portalBound = toPortal;
    this.message = route.length ? "Walking to destination." : "Already here.";
    // A hero already standing on the portal (back from a reload mid-warp) steps in.
    if (toPortal && !route.length) this.enterPortal();
  }
  /** Whether the hero stands in the builders' room on floor 999999 (divine.ts). */
  get inDivineRoom() {
    return this.mode === "tower" && !this.run.outside && !!(this.run as TowerRun).divine;
  }
  /** The Divine Portal standing on the board, if one does: on Tower I's floor
   * 2 while it can still open (`portalOpen`), and in the builders' room the
   * portal back, once its relic is held and its celebration dismissed. */
  get divinePortal(): { x: number; y: number } | null {
    if (this.mode !== "tower" || this.run.outside) return null;
    const run = this.towerRun;
    if (run.divine) return hasAnchor(this.save) && !this.divineReveal ? DIVINE_RETURN : null;
    const world = this.world;
    if (run.height !== PORTAL_HEIGHT || (run.tier ?? 1) !== 1 || !portalOpen(this.save) || !(world instanceof RoomWorld)) return null;
    if (this.portalCache?.seed !== run.seed) {
      // Read from the floor as generated, so the spot never moves as the floor changes.
      const avoid = new Set([point(TOWER_START_X, 0), point(...ENTRY), ...world.torches.map((t) => point(t.x, t.y))]);
      this.portalCache = { seed: run.seed, at: portalSpot((x, y) => world.cells.get(point(x, y)) ?? { kind: "wall" }, avoid) };
    }
    return this.portalCache.at;
  }
  /** Whether (x, y) is the Divine Portal's tile. */
  atPortal(x: number, y: number) {
    const portal = this.divinePortal;
    return !!portal && portal.x === x && portal.y === y;
  }
  /** Whether the first climb can't be ended yet (divine.ts): until the Chrono
   * Anchor is held and the hero is back on floor 2. The End Climb buttons
   * hide, and the lessons that point at them wait. */
  get endLocked() {
    return this.mode === "tower" && !this.run.outside && endLocked(this.save, this.inDivineRoom);
  }
  /** The hero steps into the Divine Portal: the warp's sound, and the floor
   * fades (`portalWarpFrame`). */
  private enterPortal() {
    const back = this.inDivineRoom;
    this.route = [];
    this.portalBound = false;
    this.auto = false;
    this.dropHandPlan();
    this.cue("warp");
    this.portalWarp = { at: performance.now(), to: back ? "back" : "divine" };
    this.message = back ? "Return to source." : "The Divine Portal draws you in.";
  }
  /** The Divine Portal's warp at `now`: once the floor has faded out
   * (`PORTAL_FADE_MS`; at once with motion reduced or transitions off), the
   * hero arrives (`completePortalWarp`). Whether it did. */
  portalWarpFrame(now: number) {
    const w = this.portalWarp, settings = this.save.settings;
    if (!w) return false;
    if (!settings.reduceMotion && settings.transition !== "instant" && now - w.at < PORTAL_FADE_MS) return false;
    this.completePortalWarp(now);
    return true;
  }
  /** Ends the Divine Portal's warp: the hero arrives in the builders' room on
   * floor 999999, at the middle of its lowest row, or back at floor 2's
   * start with the floor as it was generated (its changes dropped either
   * way); back on floor 2, the hand plays on. */
  completePortalWarp(now = performance.now()) {
    const w = this.portalWarp;
    if (!w) return;
    const run = this.towerRun;
    this.stopPlay();
    run.changes = {};
    if (w.to === "divine") {
      run.divine = true;
      Object.assign(run.player, DIVINE_ARRIVAL);
      this.message = `Floor ${DIVINE_FLOOR.toLocaleString("en-US")}.`;
    } else {
      delete run.divine;
      Object.assign(run.player, { x: TOWER_START_X, y: 0 });
      this.message = "Back on floor 2.";
    }
    this.facing = { dx: 0, dy: 1 };
    this.handStuck = false;
    this.world = this.buildWorld();
    this.portalArrived = now;
    if (w.to === "back" && this.handStartsPlaying) this.playHand();
  }
  /** The builders' chest opened: the Divine Relic is the hero's for good,
   * and its celebration waits to be dismissed. */
  private openDivineChest(x: number, y: number) {
    const relic: DivineRelicId = "chronoAnchor";
    this.cue("chestCreak");
    this.cue("divineRelic");
    this.run.changes[point(x, y)] = { kind: "openedChest", tier: "gold" };
    this.save.divineRelics = decodeDivineRelics([...this.save.divineRelics, relic]);
    this.divineReveal = { relic, at: performance.now() };
    this.message = `${DIVINE_RELICS[relic].name} obtained.`;
  }
  /** The Divine Relic's celebration dismissed: the portal back opens. */
  dismissDivineReveal() {
    this.divineReveal = null;
  }
  /** Whether the player may move the hero themselves: in the forest, or
   * with Dev mode on. Inside a run the hand moves the hero. */
  get manualMoves() {
    return !!this.run.outside || this.save.settings.devMode;
  }
  /** Inside a run the hand plays from the start, except in Dev mode, where
   * it waits so the player can walk by hand. */
  private get handStartsPlaying() {
    // The browser UI suite starts it paused too, so no snapshot races a card's step.
    return !this.save.settings.devMode && !(globalThis as { __handStartsPaused?: boolean }).__handStartsPaused;
  }
  /** A step the player takes themselves: it drops any queued route and Automove. */
  stepManually(dx: number, dy: number) {
    if (this.fights.encounter) return false;
    if (!this.manualMoves) return this.handMovesNote();
    this.route = [];
    this.auto = false;
    return this.move(dx, dy, true);
  }
  cancelRoute() {
    this.route = [];
    this.portalBound = false;
  }
  private handMovesNote(): false {
    this.message = `The hand moves you inside a ${MODES[this.mode].words.run}.`;
    return false;
  }
  /** Plays or pauses the hand inside a run. */
  toggleAuto() {
    if (this.run.outside) return;
    // The speed lesson keeps the hand paused until the arrow is pressed,
    // and the first run's until its note is dismissed.
    if (this.teachesSpeed) {
      this.message = "Tap › to speed up.";
      return;
    }
    if (this.teachesClimb) {
      this.message = "Tap the Stairs card to begin.";
      return;
    }
    // The builders' room has nothing for the hand: the hero walks where it is tapped.
    if (this.inDivineRoom) {
      this.message = "Tap where to walk.";
      return;
    }
    this.route = [];
    if (this.auto) this.auto = false;
    else this.playHand();
    // Pausing keeps the path and the card that led it: playing on follows
    // it from where the hero stands. A stuck hand looks again.
    if (this.auto) this.handStuck = false;
    this.message = this.auto ? "The hand takes over." : "Paused · the hand waits.";
  }
  /** Pauses a playing hand while Pathfinder previews a tapped tile's route;
   * true when it paused it, so `resumeAfterPreview` plays it on. */
  pauseForPreview() {
    if (!this.playing || !this.auto) return false;
    this.toggleAuto();
    return !this.auto;
  }
  /** Plays on a hand `pauseForPreview` paused, once the preview is gone,
   * unless the run has ended, a page holds it paused, or it plays already. */
  resumeAfterPreview() {
    if (!this.playing || this.heldPlay || this.auto) return;
    this.toggleAuto();
  }
  /** Pauses the hand while a page covers the board inside a run (the
   * Research page), keeping whether it played and its speed for
   * `resumeFromPage`. */
  pauseForPage() {
    if (this.run.outside || this.heldPlay) return;
    this.heldPlay = { auto: this.auto, speed: this.save.settings.speed };
    this.route = [];
    this.auto = false;
  }
  /** Back on the board: the hand plays or waits, at the speed, as it did
   * when the page opened. */
  resumeFromPage() {
    const held = this.heldPlay;
    this.heldPlay = null;
    if (!held || this.run.outside || this.fallen) return;
    this.save.settings.speed = held.speed;
    this.auto = held.auto;
  }
  /** Sets the hand playing: at 1 step a second if the speed arrows slowed
   * it to 0, and never while the speed or first run's lesson waits. */
  private playHand() {
    if (this.teachesSpeed || this.teachesClimb || this.inDivineRoom) {
      this.auto = false;
      return;
    }
    if (this.save.settings.speed <= 0) this.save.settings.speed = 1;
    this.auto = true;
  }
  /** The run's speed arrows: one step a second slower or faster, from 0 to
   * `maxSpeed`. Slowing to 0 pauses the hand, and speeding up from 0 plays
   * it; in the speed lesson, reaching its speed ends the lesson and plays
   * the hand on. Returns whether the speed changed. */
  changeSpeed(by: -1 | 1) {
    if (this.run.outside || this.teachesClimb || (by < 0 && this.teachesSpeed)) return false;
    const from = this.stepsPerSecond, to = Math.max(0, Math.min(this.maxSpeed, from + by));
    if (to === from) return false;
    const lesson = this.teachesSpeed;
    this.save.settings.speed = to;
    // Pressing › answers the reminder that the top speed rose.
    if (by > 0) this.save.speedTaught = Math.max(this.save.speedTaught, topSpeed(this.save));
    if (to === 0) {
      this.route = [];
      this.auto = false;
      this.message = "Paused · the hand waits.";
    } else if (lesson && !this.teachesSpeed) {
      this.save.tutorials.speed = true;
      this.playHand();
      this.handStuck = false;
    } else if (from === 0) this.playHand();
    return true;
  }
  /** Whether the speed lesson waits: ten steps into the Tower's first
   * floor, once Door & Key is owned, slower than its speed, until the
   * player has once sped up to it. */
  get teachesSpeed() {
    return !this.save.tutorials.speed && this.save.settings.speed < LESSON_SPEED && this.speedLessonDue;
  }
  /** Whether a run points at › again: the speed lesson is done, and the
   * top speed has risen for good (a Movement Speed skill or research)
   * since › was last pressed, with the hero still slower than it. */
  get remindsSpeed() {
    return this.save.tutorials.speed && !this.run.outside && !this.fallen && !this.inDivineRoom
      && topSpeed(this.save) > this.save.speedTaught && this.stepsPerSecond < this.maxSpeed;
  }
  /** Whether the run has come to the speed lesson: inside the Tower, on its
   * first floor, with Door & Key owned and ten steps taken. */
  private get speedLessonDue() {
    const run = this.run;
    return this.mode === "tower" && !run.outside && run.height === 0 && !!this.save.upgrades.cardDoorKey && (run.notes?.steps ?? 0) >= LESSON_STEPS;
  }
  /** The tenth step on the first floor starts the speed lesson, pausing
   * the hand, or, already that fast, passes it by for good. */
  private startSpeedLesson() {
    if (this.save.tutorials.speed || !this.speedLessonDue) return;
    if (this.save.settings.speed >= LESSON_SPEED) {
      this.save.tutorials.speed = true;
      this.save.speedTaught = topSpeed(this.save);
    } else {
      this.auto = false;
      this.message = "Tap › beside play to move faster.";
    }
  }
  /** The forest's Enter button: the hero walks to the entrance, and the
   * run begins as it steps onto it. It ends the `enter` lesson. */
  headForEntrance() {
    if (!this.run.outside || this.atLake) return false;
    if (this.boardLesson === "enter") this.dismissLesson();
    this.walkTo(this.rules.entranceX, ENTRANCE_Y);
    return true;
  }
  /** Goes straight in through the forest's entrance, starting the run, as
   * walking onto it does. */
  enterRun() {
    if (!this.run.outside || this.atLake) return false;
    this.throughEntrance();
    return true;
  }
  /** Through the forest's entrance: into the Tower, or in the Delve, a
   * tournament run asked for, which spends a Ticket (or, with none held,
   * the way to get one). */
  private throughEntrance() {
    if (this.atLake) return;
    if (this.mode === "tower") return this.walkInThen(() => this.enterFromOutside());
    this.auto = false;
    this.cancelRoute();
    this.tournamentRequested = this.save.tournament.tickets > 0 ? "enter" : "ticket";
  }
  /** From the entrance's steps, walks the hero in before `then` (the run
   * begun), when the entrance plays its walk in. */
  private walkInThen(then: () => void) {
    if (!this.animatesEntrance) return then();
    const p = this.run.player;
    this.auto = false;
    this.cancelRoute();
    this.walkIn = { x: p.x, y: p.y + 1, stage: "steps", since: 0, then };
  }
  /** The walk in's next turn, at `now`: up into the arch, then gone, then,
   * once the view has closed in (at once with motion reduced or
   * transitions off), in. Whether it moved on. */
  walkInTurn(now: number) {
    const w = this.walkIn, settings = this.save.settings;
    if (!w) return false;
    if (w.stage === "steps") w.stage = "arch";
    else if (w.stage === "arch") {
      w.stage = "gone";
      w.since = now;
      // The way in sounds as the hero vanishes into it and the view closes in.
      this.cue(this.mode === "tower" ? "enterTower" : "enterDelve");
    } else if (settings.reduceMotion || settings.transition === "instant" || now - w.since >= ENTRANCE_ZOOM_MS) {
      this.walkIn = null;
      this.entrySounded = true;
      try {
        w.then();
      } finally {
        this.entrySounded = false;
      }
    } else return false;
    return true;
  }
  /** One turn of automatic movement: the hand's step inside a run, or
   * Automove's in the forest. */
  autoTurn() {
    if (!this.run.outside) return this.handTurn();
    const step = chooseStep(this);
    if (step) {
      this.move(step.dx, step.dy, false);
      this.message = step.label;
    } else this.message = `Waiting · no safe route. Explore or end this ${MODES[this.mode].words.run}.`;
  }
  /** One step by the hand: follow the committed path, or, with none, the
   * first card in priority order that can reach a target. When none can,
   * the hero waits and the End Run button lights up. */
  private handTurn() {
    const target = this.targetTurn();
    if (target === true) return;
    this.dropGatedPlan();
    const fresh = !this.cardPlan;
    const next = this.nextHandPlan(), lost = next.lost;
    let plan = next.plan;
    // Before Auto-Climb the hand waits for the player to press a card.
    if (!plan && !this.autoClimbs) return this.awaitCard(lost);
    // Stuck with tiles marked ?: the nearest becomes ! for Deprioritize's card.
    while (!plan && this.handRules.raiseBang()) plan = planHand(this.handRules, this.hand, this.mode);
    this.markStuck(!plan);
    if (!plan) return this.handWaits();
    this.activeCard = plan.card;
    const id = this.held[plan.card];
    this.message = lost ? `${CARDS[lost].name} has no path to a target · ${CARDS[id].name} leads.`
      : target === "lost" ? `Target lost · no path to the tile · ${CARDS[id].name} leads.` : this.cardMessage(id);
    if (fresh) this.handRules.coolDown(id);
    // A card that acts in place takes the turn without a step.
    if (!plan.path.length) {
      this.cardPlan = null;
      return this.actInPlace(plan.card);
    }
    const goal = plan.path[plan.path.length - 1], key = this.rules.lootKey(this.run, goal.x, goal.y);
    const step = plan.path.shift()!, p = this.run.player, from = { x: p.x, y: p.y };
    this.cardPlan = plan.path.length ? plan : null;
    const dash = this.dashFor(id), dashes = fresh && dash > 0 && this.dashable(step.x, step.y);
    // The card's last step onto its target: Skip may make it vanish (or, on
    // the Tower's stairs, climb two floors), and Effective or Dampen scale it.
    const last = !this.cardPlan, rolls = last && this.handRules.rollsSkip(id, step.x, step.y), skips = rolls && this.handRules.skipHits(id);
    if (skips && this.world.tile(step.x, step.y).kind !== "stairs" && !this.gemFinder.gemAt(step.x, step.y)) {
      this.vanish(step.x, step.y);
      if (id === this.run.focused) this.run.focused = undefined;
      return;
    }
    // A dash is one turn: its shots come once it stops.
    const moved = this.move(step.dx, step.dy, true, true, { scale: last ? this.handRules.scaleOf(id) : 1, floorSkip: skips, hold: dashes });
    // The board changes only as the hero moves, so a refused step means the
    // plan is stale: drop it and let the next turn choose again.
    if (!moved) {
      this.turnFrom = null;
      return void (this.cardPlan = null);
    }
    const dashed = dashes ? this.dashOn(plan, id, { ...from, dx: step.dx, dy: step.dy }, dash) : { moved: true, fights: false };
    // A dash into its enemy ends its turn as that fight's step does.
    if (dashes && !dashed.fights) this.endTurn();
    if (!dashed.moved) return;
    if (this.cardPlan) return;
    // The card's last step reaches its target: a press on it is done, and
    // it activates (once a fight into its target has played out).
    if (id === this.run.focused) this.run.focused = undefined;
    const fight = this.fights.encounter;
    // A roll counts once the step is taken (after a fight, once it settles).
    if (!fight) {
      if (rolls) this.handRules.skipRolled();
      return this.activation.activate(plan.card, key);
    }
    const settle = fight.settle;
    fight.settle = () => {
      settle();
      if (rolls) this.handRules.skipRolled();
      this.activation.activate(plan.card, key);
    };
  }
  /** Skip: the card's target at (x, y) vanishes in a puff, without effect. */
  private vanish(x: number, y: number) {
    const t = this.world.tile(x, y);
    this.handRules.skipRolled();
    this.world.clear(x, y);
    this.vanished = { x, y, at: performance.now() };
    this.message = `Skip · ${t.kind === "enemy" ? this.enemyTitle(t.enemy!) : SKIPPED_NAMES[t.kind] ?? "the target"} vanished`;
  }
  /** Dash: the first step toward a new target, onto an empty tile, goes on
   * along the path in the same step across up to `tiles` more empty tiles
   * (`dashFor` the card `id`), stopping on the tile before anything else,
   * unless that is the card's target item and a tile of the dash is left:
   * then it ends on the item, taking it (Effective or Dampen scaling it as
   * on any card's last step; with Skip, which may make it vanish, it stops
   * before it, so the item's own step rolls), or a target enemy and a tile
   * left: then it steps into the fight that same turn. One turn.
   * Dashed steps skip Regen but for the first `dashRegenSteps`.
   * `moved` is false when a step was refused, leaving the target unreached;
   * `fights` when the dash went into its enemy, whose step ends the turn. */
  private dashOn(plan: CardPlan, id: CardId, from: Dash["tiles"][number], dash: number) {
    const p = this.run.player, tiles = [from];
    let moved = true, left = dash;
    const regenerating = this.dashRegenSteps, regen = () => dash - left < regenerating;
    for (; left > 0 && plan.path.length && this.dashable(plan.path[0].x, plan.path[0].y); left--) {
      const at = { x: p.x, y: p.y }, next = plan.path.shift()!;
      if (!this.move(next.dx, next.dy, true, regen(), { hold: true })) {
        plan.path = [];
        moved = false;
        break;
      }
      tiles.push({ ...at, dx: next.dx, dy: next.dy });
    }
    const target = plan.path.length === 1 ? plan.path[0] : null;
    let onItem = false;
    if (moved && left > 0 && target && DASH_ONTO.has(this.world.tile(target.x, target.y).kind) && !this.handRules.rollsSkip(id, target.x, target.y)) {
      const at = { x: p.x, y: p.y };
      plan.path.shift();
      moved = this.move(target.dx, target.dy, true, regen(), { scale: this.handRules.scaleOf(id), hold: true });
      if (moved) {
        tiles.push({ ...at, dx: target.dx, dy: target.dy });
        onItem = true;
      }
    }
    this.cardPlan = plan.path.length ? plan : null;
    const last = tiles[tiles.length - 1], end = onItem ? undefined : { x: p.x, y: p.y, dx: last.dx, dy: last.dy };
    if (tiles.length > 1) this.dash = { tiles, end, at: performance.now() };
    if (tiles.length > 1 && end) this.dashedTo = { x: end.x, y: end.y };
    if (tiles.length > 1) this.turnDashed = true;
    // A tile of the dash left and the card's target an enemy: the fight
    // begins this same turn (Surprise Attack rolling as on the turn after a
    // dash, and a Dash Combo starting before it), and it ends the turn, once
    // it settles, as any step into an enemy does. With Skip it waits, so the
    // enemy's own step rolls.
    if (moved && !onItem && left > 0 && target && this.world.tile(target.x, target.y).kind === "enemy" && !this.handRules.rollsSkip(id, target.x, target.y)) {
      if (tiles.length > 1 && !this.run.combo && this.save.upgrades.dashCombo) this.run.combo = { next: 1, idle: 1 };
      plan.path.shift();
      this.cardPlan = null;
      // Refused (or lost), the fight ends nothing: the dash's turn ends here.
      if (!this.move(target.dx, target.dy, true, regen(), { scale: this.handRules.scaleOf(id) })) {
        this.endTurn();
        return { moved: false, fights: true };
      }
      return { moved: true, fights: true };
    }
    return { moved, fights: false };
  }
  /** The hero as it takes a fight: with a Dash Combo going on, a copy
   * carrying its ATK, up to `COMBO_LIMIT`'s worth, which only the fight reads
   * (`squaredUp`). */
  get fighter(): Player {
    const p = this.run.player, combo = this.run.combo, lucky = this.lucky;
    return combo || lucky ? { ...p, ...(combo ? { comboAttack: snap((Math.min(combo.next, COMBO_LIMIT) * COMBO_PERCENT * (100 + this.worn.comboAttack)) / 100) } : {}), ...(lucky ? { lucky: true as const } : {}) } : p;
  }
  /** Whether a Luck Potion (HEALER's Tap) is working: only the fights and
   * shots played read it (`Player.lucky`), never a prediction. */
  private get lucky() {
    return !this.run.outside && !!this.run.luck;
  }
  /** The hero as it strikes (arrows, Bombs and the arcana): with Ricochet Shock
   * researched, a copy carrying Shock Multiplier (`Player.shock`), which
   * `attackAgainst` reads on a shocked enemy, and with crits, the arcana's
   * average of them (`Player.arcaneCrit`). Previews and planners take the
   * plain hero, the worst case. */
  get striker(): Player {
    const shock = this.arcana.shock, guard = this.dilationGuard, tags = !!this.save.familiars.wolf, crit = this.arcana.critAverage, lucky = this.lucky;
    return shock || guard || tags || crit !== 1 || lucky ? { ...this.run.player, ...(shock ? { shock: shock.factor } : {}), ...(guard ? { dilationGuard: guard } : {}), ...(tags ? { tags: true as const } : {}), ...(crit !== 1 ? { arcaneCrit: crit } : {}), ...(lucky ? { lucky: true as const } : {}) } : this.run.player;
  }
  /** The percent Time Dilation's Damage Reduction cuts what strikes the hero by
   * (`Player.dilationGuard`): while its field stands, once researched; else 0. */
  get dilationGuard() {
    const guard = this.arcana.timeDilationRule()?.guard;
    return guard && this.run.timeDilation?.left ? guard : 0;
  }
  /** The enemies of the floor the hero stands on that Ricochet Shock has
   * shocked, for the board to mark. */
  get shockedTiles(): { x: number; y: number }[] {
    if (this.run.outside) return [];
    const p = this.run.player;
    return (this.world.floorEnemies?.(p.x, p.y) ?? []).filter(({ x, y }) => foeOn(this.world.tile(x, y))?.shocked);
  }
  /** The hero as it takes the fight at `to`, the step's tile: with Overseer's
   * beams as the turn begins on that tile, a copy carrying their ATK as well,
   * Shock Multiplier's once Ricochet Shock is researched, and Time Dilation's
   * Damage Reduction while its field stands. With familiars it carries the
   * Wolf's `tags` and the linger on `enemy` (the one fought, else the tile's). */
  fighterAt(to: { x: number; y: number }, enemy?: Enemy): Player {
    const linger = this.save.familiars.slime ? (enemy ?? foeOn(this.world.tile(to.x, to.y)))?.linger ?? 0 : 0, tags = !!this.save.familiars.wolf;
    const factor = this.beamFactorAt(to), slow = togetherSlow(this.slowdownAt(to, false), linger), worn = this.worn, shock = this.arcana.shock?.factor, guard = this.dilationGuard;
    // The Uniques' powers: Hoarder Greaves' and Challenger's Defiance's ATK, Mirror Vault's Retribution, Amber Prison's percent.
    const gear = this.gearAttackAt(to.x, to.y), mirror = powerOf(worn, "mirrorVault", "factor"), amber = powerOf(worn, "amberPrison", "perHit");
    if (factor === 1 && !slow && gear === 1 && !mirror && !amber && !shock && !guard && !tags) return this.fighter;
    const hero = this.fighter;
    return { ...hero, ...(gear === 1 ? {} : { attack: snap(hero.attack * gear) }), ...(factor === 1 ? {} : { beamAttack: factor }), ...(slow ? { slowdown: slow } : {}), ...(shock ? { shock } : {}), ...(guard ? { dilationGuard: guard } : {}), ...(tags ? { tags: true as const } : {}),
      ...(mirror ? { retribution: this.run.gear?.retribution ?? 0 } : {}), ...(amber ? { amber } : {}) };
  }
  /** What the worn Uniques multiply ATK by against the enemy at (x, y):
   * Hoarder Greaves' by the keys held, and Challenger's Defiance's while a
   * boss (not a Greater Boss) stands on the hero's floor and this one isn't a boss. */
  private gearAttackAt(x: number, y: number) {
    const worn = this.worn, keys = this.run.player.keys;
    const hoard = hoardFactor(powerOf(worn, "hoarderGreaves", "factor"), snap(keys.yellow + keys.blue + keys.red));
    const defiance = powerOf(worn, "challengersDefiance", "factor"), foe = defiance ? foeOn(this.world.tile(x, y)) : undefined;
    const defied = !!foe && !isBoss(foe) && this.floorBosses.some((b) => b.enemy.strength === "boss");
    return defied ? snap(hoard * defiance) : hoard;
  }
  /** The bosses and Greater Bosses on the floor the hero stands on. */
  private get floorBosses() {
    const p = this.run.player;
    return (this.world.floorEnemies?.(p.x, p.y) ?? []).flatMap(({ x, y }) => {
      const enemy = foeOn(this.world.tile(x, y));
      return enemy && isBoss(enemy) ? [{ x, y, enemy }] : [];
    });
  }
  /** Where Challenger's Defiance turns Overseer's first beam, while it is worn
   * and a boss stands on the hero's floor: at the closest one, in hundredths
   * of a degree clockwise from straight up the board. */
  get bossAim(): number | undefined {
    if (!powerOf(this.worn, "challengersDefiance", "factor")) return undefined;
    const p = this.run.player;
    const near = this.floorBosses.map((b) => ({ dx: shortWay(b.x - p.x, this.wrap), dy: b.y - p.y })).filter((d) => d.dx || d.dy)
      .sort((a, b) => a.dx * a.dx + a.dy * a.dy - (b.dx * b.dx + b.dy * b.dy) || a.dy - b.dy || a.dx - b.dx)[0];
    return near ? Math.round(bearing(near.dx, near.dy) * 100) % 36_000 : undefined;
  }
  /** Whether Soul Reaper has marked the enemy at (x, y) for death: a fixed
   * roll per run, floor and the tile the enemy was made on, so a replay
   * marks the same; never a boss. */
  /** The enemies Soul Reaper has marked for death on the hero's floor, for the
   * board's X; none unless it is worn, or outside. */
  get doomedTiles(): { x: number; y: number }[] {
    if (this.run.outside || !powerOf(this.worn, "soulReaper", "chance")) return [];
    const p = this.run.player;
    return (this.world.floorEnemies?.(p.x, p.y) ?? []).filter(({ x, y }) => this.doomedAt(x, y));
  }
  doomedAt(x: number, y: number) {
    const chance = powerOf(this.worn, "soulReaper", "chance"), enemy = chance ? foeOn(this.world.tile(x, y)) : undefined;
    if (!enemy || isBoss(enemy)) return false;
    const [hx, hy] = enemy.home ? enemy.home.split(",").map(Number) as [number, number] : [x, y];
    return tileRandom(hx, hy, (this.run.seed ^ REAPER_SALT ^ Math.imul(this.floorOf(x, y), 0x9e3779b1) ^ Math.imul(enemy.spawn ?? 0, 0x85ebca6b)) | 0) * 100 < chance;
  }
  /** Raptor Blade's chain for the fight about to be taken, while it is worn. */
  /** What research cuts from an Assassin's crits, in percent: Assassin
   * Critical Chance and Assassin Critical Factor (`assassinCritCut`). */
  get assassinCut() {
    return { chance: researched(this.save.archives, "assassinCritChanceCut"), factor: researched(this.save.archives, "assassinCritFactorCut") };
  }
  /** `hits` hits of the Venomous `enemy` reached the hero at `at`
   * (performance time): a venom stack each, cut by Venomous Effect and
   * Duration research, shown as a droplet over the hero. */
  private poison(enemy: Enemy | undefined, hits: number, at = performance.now()) {
    if (!enemy?.venomous || hits <= 0) return;
    const archives = this.save.archives;
    const venom = addVenom(this.run.venom, enemy.venomous, hits, { effect: researched(archives, "venomEffectCut"), duration: researched(archives, "venomDurationCut") });
    if (!venom.length) return;
    this.run.venom = venom;
    this.venomShown = { at, count: venomTotal(venom).count };
  }
  /** The venom stacks a turn later (`tickVenom`). */
  private tickVenom() {
    const venom = this.run.venom;
    if (!venom) return;
    const left = tickVenom(venom);
    if (left.length) this.run.venom = left;
    else delete this.run.venom;
  }
  /** `hits` hits of the Ensnaring `enemy` reached the hero at `at`
   * (performance time): each may snare it, by the enemy's chance cut by Snare
   * Chance research, for turns cut by Snare Duration research. Snares
   * taken show as a boot over the hero. Each hit rolls on the `snares` stream. */
  private ensnare(enemy: Enemy | undefined, hits: number, at = performance.now()) {
    if (!enemy?.ensnaring || hits <= 0) return;
    const archives = this.save.archives, cut = { chance: researched(archives, "snareChanceCut"), duration: researched(archives, "snareDurationCut") };
    const landed = snaresLanded(enemy.ensnaring, hits, cut, stream("snares"));
    if (!landed) return;
    const snare = addSnares(this.run.snare, landed, cut);
    if (!snare.length) return;
    this.run.snare = snare;
    this.snareShown = { at, count: snareTotal(snare).count };
  }
  /** A turn taken counts down the Luck Potion, Angelic Guard, a Battle
   * Trance and Funeral Pyre working, recharges the Miracle charges a turn's
   * worth, and counts Smite Evil toward its next smite. */
  private tickTaps() {
    const run = this.run;
    if (run.luck) {
      if (run.luck.left > 1) run.luck = { ...run.luck, left: run.luck.left - 1 };
      else delete run.luck;
    }
    if (run.guard) this.guardFor(run.guard - 1);
    if (run.trance) this.tranceFor(run.trance.left - 1);
    if (run.pyre) {
      if (run.pyre > 1) run.pyre--;
      else delete run.pyre;
    }
    if (run.miracle) {
      const miracle = rechargeMiracles(run.miracle, 1, this.miracleCooldown);
      if (miracle) run.miracle = miracle;
      else delete run.miracle;
    }
    this.smiteTurn();
    this.syncClassHero();
  }
  /** BARBARIAN's Battle Trance keeps the hero invincible, its ATK multiplied,
   * for `turns` more turns; none at 0. */
  private tranceFor(turns: number) {
    const run = this.run;
    if (turns > 0) run.trance = { left: turns };
    else delete run.trance;
    this.syncClassHero();
  }
  /** What the class cards' lasting powers give the hero as they stand:
   * Battle Trance's ATK and invincibility (beside Angelic Guard's), Berserker's
   * ATK from the damage taken (its cap raised under Funeral Pyre) and Stoneskin's
   * shroud from the run's kills. */
  private syncClassHero() {
    const run = this.run, p = run.player, tree = this.powerBonus, inside = !run.outside;
    if (inside && run.trance) {
      p.trance = snap(1 + tree.tranceAttack);
      p.invincible = true;
    } else {
      delete p.trance;
      if (!run.guard) delete p.invincible;
    }
    const cap = run.pyre && tree.funeralPyre > 0 ? snap(tree.berserker + tree.funeralPyre) : tree.berserker;
    if (inside && cap > 0 && run.received) p.berserk = { received: run.received, cap };
    else delete p.berserk;
    const shroud = inside && tree.stoneskin ? snap(tree.stoneskin * run.kills) : 0;
    if (shroud) p.killShroud = shroud;
    else delete p.killShroud;
  }
  /** What a fight or a volley spent of the ward: `miracles` Miracle charges,
   * a Battle Trance begun (`tranced`), and the damage Berserker counts
   * (`received`). Returns the status line's words for it. */
  private settleWard(miracles: number, tranced: boolean, received: number) {
    const run = this.run, words: string[] = [];
    if (received) run.received = snap((run.received ?? 0) + received);
    if (miracles) {
      const miracle = spendMiracles(run.miracle, miracles, this.miracleCooldown);
      if (miracle) run.miracle = miracle;
      words.push(miracles > 1 ? `Miracle ×${miracles}` : "Miracle");
    }
    if (tranced) {
      run.tranceSpentAt = this.wingsFloor;
      const turns = TRANCE_TURNS + this.powerBonus.tranceTurns;
      this.tranceFor(turns);
      words.push(`Battle Trance · invincible for ${turns} turns`);
    }
    this.syncClassHero();
    return words;
  }
  /** PALADIN's Miracle charges in all: one while the hand holds the card, and
   * Courage Aura's and Devotion's; none without it, or outside a run. */
  get miracleCharges() {
    return this.run.outside || !this.held.includes("paladin") ? 0 : 1 + this.powerBonus.miracleCharges;
  }
  /** The turns a Miracle charge takes to recharge now. */
  get miracleCooldown() {
    return miracleCooldown(this.powerBonus.miracleCut);
  }
  /** Each Miracle charge's bar on the PALADIN card, from 0 to 1; null without any. */
  get miracleBars() {
    const charges = this.miracleCharges;
    return charges ? miracleBars(this.run.miracle, charges, this.miracleCooldown) : null;
  }
  /** The Miracle charges ready, of how many, and the turns until the next is back (0 with all ready). */
  get miracleStatus() {
    const charges = this.miracleCharges;
    return charges ? { ready: miraclesReady(this.run.miracle, charges), charges, wait: this.run.miracle?.wait ?? 0 } : null;
  }
  /** Whether BARBARIAN's Battle Trance is ready: inside a run, the hand holds
   * it at its rare level or past, none is working, and the run hasn't spent
   * it, or Pact's floors have passed since. */
  get tranceReady() {
    return !this.run.outside && !this.run.trance && this.held.includes("barbarian") && this.powerBonus.tranceAttack > 0 && this.tranceRechargeIn === 0;
  }
  /** The floors until Battle Trance is ready again: 0 while it is, null when it is spent for the run (no Pact). */
  get tranceRechargeIn(): number | null {
    const at = this.run.tranceSpentAt;
    if (at === undefined || this.run.outside) return 0;
    const recharge = tranceRecharge(this.powerBonus.tranceRecharge);
    return recharge === undefined ? null : Math.max(0, at + recharge - this.wingsFloor);
  }
  /** What the fights and shots ward the hero with now: the Miracle charges
   * ready, Battle Trance if ready, and whether Berserker counts the blows. */
  get ward(): Ward | undefined {
    const miracles = miraclesReady(this.run.miracle, this.miracleCharges), trance = this.tranceReady, tally = !this.run.outside && this.held.includes("barbarian") && this.powerBonus.berserker > 0;
    if (!miracles && !trance && !tally) return undefined;
    return { ...(miracles ? { miracles } : {}), ...(trance ? { trance: { factor: snap(1 + this.powerBonus.tranceAttack) } } : {}), ...(tally ? { tally: true } : {}) };
  }
  /** BARBARIAN's Berserker as it stands: the damage taken, the ATK it adds and its cap; null without it. */
  get berserkStatus() {
    const p = this.run.player, b = p.berserk, tree = this.powerBonus, cap = this.run.pyre && tree.funeralPyre > 0 ? snap(tree.berserker + tree.funeralPyre) : tree.berserker;
    if (this.run.outside || cap <= 0) return null;
    const received = b?.received ?? 0;
    return { received, attack: berserkAttack(received, p.attack, cap), cap };
  }
  /** ROGUE's Backstab and PALADIN's Holy Ground, for the fights' rolls. */
  get backstab() {
    return this.run.outside ? 0 : this.powerBonus.backstab;
  }
  get holyPierce() {
    return this.run.outside ? 0 : Math.min(100, this.powerBonus.holyPierce);
  }
  /** PALADIN's Smite Evil, a turn on: every `smiteEvery` turns, its level's
   * enemies on the hero's floor, bosses aside, chosen at random, are smitten:
   * each paid as a kill, slashed and gone in a poof. Never in a trial. */
  private smiteTurn() {
    const run = this.run, level = this.powerBonus.smite;
    if (run.outside || !level || !this.held.includes("paladin") || this.trialRun) {
      delete run.smiteTimer;
      return;
    }
    const every = smiteEvery(level), timer = (run.smiteTimer ?? 0) + 1;
    if (timer < every) {
      run.smiteTimer = timer;
      return;
    }
    delete run.smiteTimer;
    const p = run.player, now = performance.now();
    const foes = (this.world.floorEnemies?.(p.x, p.y) ?? []).filter((at) => {
      const t = this.world.tile(at.x, at.y), enemy = t.kind === "enemy" ? t.enemy : t.flyer;
      return !!enemy && !isBoss(enemy);
    }).map((at) => ({ at, key: this.rng() })).sort((a, b) => a.key - b.key || a.at.y - b.at.y || a.at.x - b.at.x).slice(0, level).map((f) => f.at);
    let smote = 0;
    for (const at of foes) {
      const t = this.world.tile(at.x, at.y), enemy = t.kind === "enemy" ? t.enemy : t.flyer;
      if (!enemy) continue;
      this.world.clear(at.x, at.y);
      this.finds.kill(enemy, at, 1, false);
      this.smitten.push({ ...at, enemy, at: now });
      smote++;
    }
    if (smote) this.message = `Smite Evil · ${smote} ${smote === 1 ? "enemy" : "enemies"} smitten`;
  }
  /** Whether this game is a Proving Grounds trial's session (`TrialSession`), where Smite Evil never strikes. */
  trialRun = false;
  /** Angelic Guard keeps the hero invincible for `turns` more turns
   * (`Player.invincible`, which every prediction counts); none at 0. */
  private guardFor(turns: number) {
    const run = this.run;
    if (turns > 0) {
      run.guard = turns;
      run.player.invincible = true;
    } else {
      delete run.guard;
      // A Battle Trance still working keeps the hero invincible.
      if (!run.trance) delete run.player.invincible;
    }
  }
  /** Whether class card `id`'s lasting Tap is working: HEALER's Luck Potion,
   * or ARCHER's Charged Quiver loaded. */
  tapActive(id: CardId) {
    if (this.run.outside) return false;
    return id === "healer" ? !!this.run.luck : id === "archer" ? !!this.run.quiver : id === "barbarian" ? !!this.run.trance : false;
  }
  /** The turns class card `id`'s working Tap has left, for the countdown on
   * the card; undefined for one without a duration. */
  tapTurnsLeft(id: CardId) {
    if (this.run.outside) return undefined;
    return id === "healer" ? this.run.luck?.left : id === "barbarian" ? this.run.trance?.left : undefined;
  }
  /** Taps the class card in slot `slot` of the cards held (`held`): pays its
   * cost (an Elixir or a Food) and sets off its effect, and the card gains
   * its Tap's XP. HEALER's Luck Potion keeps fatal hits at 1 HP for its
   * turns, RANGER's Recover clears venom and snares, and ARCHER's Charged
   * Quiver loads a fully charged arrow. Refused outside a run, while its
   * effect is still working or has nothing to do, and when the run can't
   * pay. It is no turn of its own. */
  tapClass(slot: number): TapResult {
    const id = this.held[slot];
    if (!id || !hasTap(id)) return "unable";
    if (this.run.outside || this.fallen) return "outside";
    const run = this.run, p = run.player, tap: ClassTap = CLASS_TAPS[id], amount = tap.amount ?? 1;
    if (this.tapUnable(id)) return "unable";
    if (tap.cost === "elixir" ? this.provisionsLeft("heal") < amount : (p.food ?? 0) < amount) return "cantPay";
    this.fights.finish();
    if (this.fallen) return "outside";
    if (tap.cost === "elixir") {
      run.provisionsUsed = { ...run.provisionsUsed, heal: (run.provisionsUsed?.heal ?? 0) + amount };
      this.countProvisionsUsed();
    } else p.food = snap((p.food ?? 0) - amount);
    const level = run.handLevels?.[id] ?? 0;
    if (id === "healer") {
      const turns = luckTurns(level);
      run.luck = { left: turns, of: turns };
      this.message = `${tap.name} · survive fatal hits with 1 HP for ${turns} turns`;
      this.cue("elixir");
    } else if (id === "ranger") {
      delete run.venom;
      delete run.snare;
      this.message = `${tap.name} · debuffs cleared`;
      this.cue("provision");
    } else if (isSiphonTap(id)) {
      // MERCHANT's, ROGUE's and BARBARIAN's siphons: a key of their colour.
      const color = TAP_KEYS[id];
      p.keys[color] = snap(p.keys[color] + 1);
      noteKey(run, color, 1);
      this.gain(p.x, p.y, `+1 ${keyWord(color)}`, { tile: { kind: "key", color } });
      this.message = `${tap.name} · +1 ${keyWord(color)}`;
      this.cue("provision");
      this.afterPlayerAction();
    } else if (id === "paladin") {
      // Consecrate: the Miracle charge recharging comes back sooner, what is left over running on into the next.
      const miracle = rechargeMiracles(run.miracle, CONSECRATE_TURNS, this.miracleCooldown);
      if (miracle) run.miracle = miracle;
      else delete run.miracle;
      this.message = `${tap.name} · Miracle ${CONSECRATE_TURNS} turns sooner`;
      this.cue("provision");
    } else {
      run.quiver = true;
      this.message = `${tap.name} · next arrow fully charged`;
      this.cue("provision");
    }
    this.gainCardXp(id, tap.xp);
    return tap.lasting ? "lasting" : "tapped";
  }
  /** Whether class card `id`'s Tap has nothing to do now: its effect already
   * working, no debuffs to clear, every Miracle charge ready, or a trial
   * without locks for a siphon's key (`keyless`). */
  private tapUnable(id: CardId) {
    const run = this.run;
    if (id === "healer") return !!run.luck;
    if (id === "archer") return !!run.quiver;
    if (id === "ranger") return !run.venom && !run.snare;
    if (id === "paladin") return !this.miracleCharges || !run.miracle;
    if (isSiphonTap(id)) return this.keyless.has(TAP_KEYS[id]);
    return false;
  }
  /** The key colours no lock here takes (a trial's, `TrialSession`): a siphon of one is refused. */
  keyless: ReadonlySet<KeyColor> = new Set();
  /** The snares a turn later (`tickSnares`). */
  private tickSnares() {
    const snare = this.run.snare;
    if (!snare) return;
    const left = tickSnares(snare);
    if (left.length) this.run.snare = left;
    else delete this.run.snare;
  }
  get superChain() {
    const length = powerOf(this.worn, "raptorBlade", "chain");
    return length ? { length, carried: this.run.gear?.chain ?? 0 } : undefined;
  }
  /** What a won fight leaves the powers: Raptor Blade's Super Crits still
   * owed, and Mirror Vault's Retribution, less what the first strike spent
   * and more the damage taken, multiplied. */
  private afterFight(played: Played | undefined) {
    if (!played) return;
    if (this.superChain) this.setGearRun("chain", played.chain || undefined);
    const mirror = powerOf(this.worn, "mirrorVault", "factor");
    if (mirror) this.setGearRun("retribution", snap(Math.max(0, (this.run.gear?.retribution ?? 0) - played.retributed) + played.taken * mirror) || undefined);
  }
  /** Lich King's Crown's ghosts, as a turn ends: each boss on the hero's floor
   * that has come in shot range, once, takes them; pays what they fell and
   * returns their shots. */
  private crownGhosts(beams: Beams | undefined) {
    const ghosts = powerOf(this.worn, "lichKingsCrown", "ghosts");
    if (!ghosts || this.run.outside) return [];
    const p = this.run.player, reach = this.lifespringReach, rushed = this.run.gear?.rushed ?? [], shots: Shot[] = [];
    for (const { x, y, enemy } of this.floorBosses) {
      const key = `${enemy.home ?? `${x},${y}`}${enemy.spawn === undefined ? "" : `:${enemy.spawn}`}`;
      if (rushed.includes(key) || !inShotRange(shortWay(x - p.x, this.wrap), y - p.y, reach)) continue;
      rushed.push(key);
      const out = ghostRush({ board: this.world, wrap: this.wrap, hero: this.striker, ...(beams ? { beams } : {}) }, { x, y }, ghosts, this.arcana.ghostBoost());
      shots.push(...out.shots);
      for (const { enemy: fell, at } of out.kills) this.message = [`Lich King's Crown · ${enemyTitle(fell)} defeated`, ...this.finds.kill(fell, at, 1, false, 0)].join(" · ");
    }
    if (shots.length) this.setGearRun("rushed", [...rushed]);
    return shots;
  }
  /** What Overseer's beams, as the turn begins, multiply ATK by against `to`. */
  private beamFactorAt(to: { x: number; y: number }) {
    const p = this.run.player;
    return beamFactor(this.arcana.beams, 0, shortWay(to.x - p.x, this.wrap), to.y - p.y);
  }
  /** What Overseer Gold Bonus multiplies the Gold of a kill at `at` by:
   * its research's factor while `at` lies in Overseer's beams as the turn
   * begins (the same test as their ATK), however the enemy was killed, else 1.
   * Read when the kill is paid, so a level finished mid-run counts at once. */
  spotlightGold(at: { x: number; y: number }) {
    const tenths = researched(this.save.archives, "overseerGold"), beams = this.arcana.beams;
    if (tenths === 10 || !beams) return 1;
    const p = this.run.player;
    return inBeams(beams, 0, shortWay(at.x - p.x, this.wrap), at.y - p.y) ? tenths / 10 : 1;
  }
  /** The Dash Combo the meter shows: the next fight's while a fight plays
   * out (it is that fight's), otherwise the last fight's, so 0 until a fight
   * has begun. */
  get comboShown() {
    const combo = this.run.combo;
    return !combo ? 0 : this.fights.encounter ? combo.next : combo.next - 1;
  }
  /** Whether an enemy stands on a tile next to the hero. */
  private get besideEnemy() {
    const p = this.run.player;
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const to = this.world.step(p.x, p.y, dx, dy);
      return !!to && this.world.tile(to.x, to.y).kind === "enemy";
    });
  }
  /** Dash Combo at a turn's end. A turn with no fight counts toward the
   * `COMBO_TURNS` that end the combo, and a dash that lands beside an enemy,
   * with no combo going on, starts one: the next turn's fight would be its
   * first, and it counts as the first of the turns without one. */
  private comboTurn(fought: boolean, dashed: boolean) {
    const run = this.run;
    if (fought) return;
    if (run.combo) {
      const idle = run.combo.idle + 1;
      // Kinetic Mallet keeps it going longer.
      if (idle < COMBO_TURNS + powerOf(this.worn, "kineticMallet", "turns")) run.combo = { ...run.combo, idle };
      else delete run.combo;
    }
    if (dashed && !run.combo && this.save.upgrades.dashCombo && this.besideEnemy) run.combo = { next: 1, idle: 1 };
  }
  /** Tiles the hand's first step toward a new target may dash across: none
   * without the Dash skill, and one more a Dash research level; worn
   * Equipment's and Champion Status's count with or without it. */
  get dashTiles() {
    return (this.save.upgrades.dash ? researched(this.save.archives, "dashTiles") : 0) + this.worn.dashTiles + championValue(this.save, "dash");
  }
  /** How many of a Dash's dashed steps regain HP by Regen: none without the
   * Dash Regen skill, and one more a Dash Regen research level. */
  get dashRegenSteps() {
    return this.save.upgrades.dashRegen ? researched(this.save.archives, "dashRegenSteps") : 0;
  }
  /** Tiles card `id`'s first step toward a new target may dash across:
   * `dashTiles`, End Rush's research on STAIRS (toward the stairs, or the
   * Delve's climb), and its Dash badge's value. They add up, the snares on
   * the hero (enemies/ensnaring.ts) taking theirs off all but End Rush's,
   * down to none. */
  dashFor(id: CardId) {
    // A Golden Scarab's End Rush boost adds its tiles while it runs.
    // ROGUE's End Rush adds its tiles too.
    const end = id === "stairs" ? (this.save.upgrades.endRush ? researched(this.save.archives, "endRushTiles") : 0) + this.worn.endRushTiles + championValue(this.save, "endRush") + boostPlus(this.save, "endRush", this.clock()) + (this.run.outside ? 0 : this.powerBonus.endRush) : 0;
    const badge = badgeOn(this.run.badges, id, "dash");
    return snaredDash(this.dashTiles + (badge ? badgeValue("dash", badge.level) : 0), this.run.snare) + end;
  }
  /** Whether a dash may cross (x, y): empty floor (`emptyAt`), or a chest
   * already opened. */
  private dashable(x: number, y: number) {
    return this.emptyAt(x, y) || (this.world.tile(x, y).kind === "openedChest" && this.emptyAt(x, y, true));
  }
  /** Whether (x, y) is empty floor a dash may cross: nothing on it, no torch
   * and no Gem (with `anyKind`, only those last two). */
  private emptyAt(x: number, y: number, anyKind = false) {
    return (anyKind || this.world.tile(x, y).kind === "floor") && !this.gemFinder.gemAt(x, y) && !this.scarabFinder.scarabAt(x, y) &&
      !this.world.torches?.some((t) => t.active && t.x === x && t.y === y);
  }
  /** Drops the committed path when its card's gate badge no longer holds
   * (`HandRules.gateShut`), so the hand chooses a card again. */
  private dropGatedPlan() {
    const plan = this.cardPlan;
    if (plan && this.handRules.gateShut(this.held[plan.card])) this.cardPlan = null;
  }
  /** The path the hand follows this turn: the one committed, else the
   * pressed card's while it has a path to a target (`lost` once it has
   * none), else, with Auto-Climb, the first card's in priority order that
   * can act. */
  private nextHandPlan(): { plan: CardPlan | null; lost: CardId | null } {
    if (this.cardPlan) return { plan: this.cardPlan, lost: null };
    const focused = this.run.focused;
    if (focused) {
      const plan = planHand(this.handRules, this.held, this.mode, this.held.indexOf(focused));
      if (plan) return { plan, lost: null };
      this.run.focused = undefined;
    }
    return { plan: this.autoClimbs ? planHand(this.handRules, this.hand, this.mode) : null, lost: focused ?? null };
  }
  /** Whether the hand plays on by itself once a card reaches its target
   * (Auto-Climb), rather than waiting for the player to press the next. */
  get autoClimbs() {
    return !!this.save.upgrades.autoClimb;
  }
  /** Before Auto-Climb, inside a run: the hero stands waiting for a card
   * to be pressed, with nothing to follow (the board pulses a glow round it
   * until a press sets it moving). */
  get awaitsPress() {
    return this.playing && !this.autoClimbs && !this.auto && !this.handStuck && !this.route.length && !this.targetPath && !this.cardPlan;
  }
  /** Before Auto-Climb, with no card pressed: the hand pauses for the
   * player to press one, or, when none can act, is stuck. */
  private awaitCard(lost: CardId | null) {
    let plan = planHand(this.handRules, this.hand, this.mode);
    while (!plan && this.handRules.raiseBang()) plan = planHand(this.handRules, this.hand, this.mode);
    this.markStuck(!plan);
    if (!plan) return this.handWaits();
    this.cardPlan = null;
    this.activeCard = null;
    this.auto = false;
    this.message = lost ? `${CARDS[lost].name} has no path to a target · tap another card.` : "Tap a card in your hand to choose the next move.";
  }
  /** No card can act: the hand pauses and End Run lights up. */
  private handWaits() {
    this.cardPlan = null;
    this.activeCard = null;
    this.auto = false;
    this.enemyBlocks = !this.save.upgrades.cardEnemy && this.stuckReport().blockers.some((b) => b.tile.kind === "enemy" && b.why === "noCard");
    // The first climb can't end yet: the Divine Portal is the way on.
    this.message = this.endLocked && this.divinePortal ? "No card can move · a Divine Portal shimmers nearby. Tap it."
      : `No card can move · end the ${MODES[this.mode].words.run}, or use an item or skill.`;
  }
  /** What stops the hand while no card can act (`explainStuck`): the run's
   * end dialog shows it. */
  stuckReport(): StuckReport {
    return explainStuck(this.handRules, this.hand);
  }
  /** The status line for card `id` leading the hand. */
  private cardMessage(id: CardId) {
    return `${CARDS[id].name} · ${this.cardText(id)}`;
  }
  /** What card `id` does, as the player is told now (`cardText`): a
   * trader's keys a trade and a smelt's key and heal by its tree
   * (`HandRules.tradeCost`, `smeltCost`, `smeltPercent`). */
  cardText(id: CardId) {
    return cardText(id, this.tournament.unlocked, this.handRules);
  }
  /** Class card `id`'s Tap row as HTML (`tapHtml`), at its level now: the
   * run's inside a run, else the save's; "" for a card without one. */
  tapHtml(id: CardId) {
    return tapHtml(id, this.run.outside ? levelIn(this.save, id).level : this.run.handLevels?.[id] ?? 0);
  }
  /** After something the player does inside a run (an item used, a skill),
   * a stuck hand checks its cards again and plays on if one can act. */
  private afterPlayerAction() {
    if (!this.handStuck || !this.playing) return;
    const plan = planHand(this.handRules, this.hand, this.mode);
    if (!plan) return;
    this.handStuck = false;
    // Before Auto-Climb the hand waits for a card to be pressed.
    if (!this.autoClimbs) {
      this.message = "Tap a card in your hand to choose the next move.";
      return;
    }
    this.cardPlan = plan;
    this.playHand();
  }
  /** A run going inside keeps the hand as it was ordered on the way in,
   * gets its Pocket Money Silver and, above floor 1, its
   * Warp Loot Silver, and fixes its chance of percent potions. */
  private dealHand() {
    noteGoldBoost(this.save, this.slice, this.clock());
    this.run.hand = [...this.save.hand];
    const manual = this.save.upgrades.manualHand ? this.save.manualHand : [];
    if (manual.length) this.run.manual = [...manual];
    else delete this.run.manual;
    const links = keptLinks(this.run.hand, this.save.cardLinks);
    if (links.length) this.run.links = links;
    else delete this.run.links;
    // The Manual hand's cards are held as the hand's are: their badges,
    // trees and bonuses count, though they act only when pressed.
    const held = this.held;
    const badges = this.save.upgrades.cardBadges ? runBadges(this.save.badges, held, this.badges.slots) : {};
    if (Object.keys(badges).length) this.run.badges = badges;
    const levels = levelsOf(this.save, held);
    if (Object.keys(levels).length) this.run.handLevels = levels;
    else delete this.run.handLevels;
    this.syncCrystals();
    const tree = runPowers(this.run);
    const pocket = this.startingSilver, loot = this.warpLoot(pocket);
    if (pocket || loot) this.run.silver = snap(pocket + loot);
    this.warpLooted = loot >= 1 ? { silver: loot, at: performance.now() } : null;
    // HEAL's tree raises the chance, up to every potion; whole hundredths
    // of a percent, so the floors come out the same in every engine.
    const chance = Math.min(10_000, Math.floor(trainedAmount(this.save, "findPotion") * powerFactor(tree, "percentPotions")));
    if (chance) this.run.percentPotions = chance;
    else delete this.run.percentPotions;
    const odds = this.chestOddsFor(held, tree);
    if (odds) this.run.chestOdds = odds;
    else delete this.run.chestOdds;
    // DOOR's Skeleton Key and Lock Pick, GOLD DOOR's Transmute, HEART and WOODEN DOOR's
    // Wooden Door Transmute, HEART DOOR's Heart Lock Pick and WOODEN DOOR's Transmute Gold to Wood
    // remake the run's doors as each floor is generated: fixed for the run, so a card levelling inside never changes them.
    if (tree.skeletonKey || tree.lockPick || tree.yellowTransmute || tree.woodTransmute || tree.heartLockPick || tree.yellowToWood)
      this.run.doorOdds = { skeleton: Math.min(100, tree.skeletonKey), lockPick: Math.min(100, tree.lockPick), ...(tree.yellowTransmute ? { transmute: Math.min(100, tree.yellowTransmute) } : {}),
        ...(tree.woodTransmute ? { wood: Math.min(100, tree.woodTransmute) } : {}), ...(tree.heartLockPick ? { heartPick: Math.min(100, tree.heartLockPick) } : {}),
        ...(tree.yellowToWood ? { toWood: Math.min(100, tree.yellowToWood) } : {}) };
    else delete this.run.doorOdds;
    // CHEST's Treasure Floor (and relics) makes a floor's shards and potions chests as it is generated.
    const treasure = snap(tree.treasureFloor + relicAmount(this.save, "treasureFloor"));
    if (treasure) this.run.treasureFloor = Math.min(100, treasure);
    else delete this.run.treasureFloor;
    // Golden Floor Chance research (once Golden Floors are owned), relics and gifts make floors Golden Floors, fixed for the run.
    const research = this.save.upgrades.goldenFloors ? researched(this.save.archives, "goldenFloorChance") / 10 : 0;
    // MERCHANT's Golden Touch and Stellar Touch add theirs.
    const golden = Math.min(100, snap(research + relicAmount(this.save, "goldenFloor") + giftAmount(this.save, "goldenFloor") + tree.goldenFloor));
    if (golden) this.run.goldenFloor = golden;
    else delete this.run.goldenFloor;
    if (tree.stellarFloor) this.run.stellarFloor = Math.min(100, tree.stellarFloor);
    else delete this.run.stellarFloor;
    this.applyHandPowers(tree);
    const p = this.run.player;
    // A Power Strike charged on an earlier run doesn't carry over.
    delete p.powerStrike;
    // GOLD KEY's Max HP raises the hero's for the run, as the Max HP badge's does (`heroFactor`).
    const maxHp = powerFactor(tree, "maxHp");
    if (maxHp !== 1) {
      p.maxHp = snap(p.maxHp * maxHp);
      p.hp = snap(p.hp * maxHp);
      if (this.run.loadout) this.run.loadout.maxHp = snap(this.run.loadout.maxHp * maxHp);
    }
    for (const k of ["ignoreUsed", "targetUsed", "regain", "ignored", "targeted", "focused"] as const) delete this.run[k];
  }
  /** Sets what the hand's powers (`tree`) give the hero by enemy: its ATK,
   * DEF, shroud, crits and Lifesteal Overheal against the enemies each enemy
   * card covers, HEAL's and DEF UP's parry, and the boss cuts (Takedown,
   * Tangle), with the relics' that sit beside them. As the run goes inside,
   * and again as a held card levels up, so a power counts at once. */
  private applyHandPowers(tree: PowerBonus) {
    // The hero strikes the enemies each enemy card covers harder (its tree
    // harder still), and with the enemy cards', ENEMY's and TORCH's trees
    // holds more DEF and shroud against theirs, HEAL's more shroud against
    // every enemy and a parry of its own; the enemy cards' trees raise its
    // crits and Lifesteal's ceiling against theirs (combat.ts reads them).
    const held = this.held, p = this.run.player, foes: NonNullable<Player["foeAttack"]> = Object.fromEntries(Object.entries(handBonus(held).foe).map(([id, b]) => [id, b.attack]));
    for (const [card, n] of Object.entries(foeStats(tree, "Attack")) as [FoeTreeCard, number][]) foes[card] = snap((foes[card] ?? 0) + n);
    if (tree.foeAttack) foes.monster = tree.foeAttack;
    if (tree.bossAttack) foes.torch = tree.bossAttack;
    const defense = { ...foeStats(tree, "Defense"), ...(tree.foeDefense ? { monster: tree.foeDefense } : {}), ...(tree.bossDefense ? { torch: tree.bossDefense } : {}) };
    const shroud = { ...foeStats(tree, "Shroud"), ...(tree.shroud ? { monster: tree.shroud } : {}), ...(tree.bossShroud ? { torch: tree.bossShroud } : {}) };
    for (const [k, v] of [["foeAttack", foes], ["foeDefense", defense], ["foeShroud", shroud], ["foeCritChance", foeStats(tree, "CritChance")],
      ["foeCritFactor", this.bossCrits(foeStats(tree, "CritFactor"))], ["foeStealOverheal", foeStats(tree, "StealOverheal")]] as const) {
      if (Object.keys(v).length) (p as Record<string, unknown>)[k] = v;
      else delete p[k];
    }
    if (tree.parry) p.cardParry = tree.parry;
    else delete p.cardParry;
    // RANGER's Vendetta: ATK for each buff of the enemy struck.
    if (tree.vendetta) p.vendetta = tree.vendetta;
    else delete p.vendetta;
    // ROGUE's Soulsteal: Lifesteal heals into its share of the Overheal ceiling's height above max HP.
    const soul = tree.soulsteal ? snap((tree.soulsteal * Math.max(0, (this.hpCeiling / Math.max(1, p.maxHp) - 1) * 100)) / 100) : 0;
    const stealOverheal = snap(tree.stealOverheal + relicAmount(this.save, "lifestealOverheal") + soul);
    if (stealOverheal) p.stealOverheal = stealOverheal;
    else delete p.stealOverheal;
    // ROGUE's Phantom raises the Parry % cap.
    if (tree.parryCap) p.parryCapUp = tree.parryCap;
    else delete p.parryCapUp;
    // PALADIN's Critical Fury (an arcanum hit's crit chance at Crit x, averaged) and Leadership Aura.
    const crit = this.crit, fury = tree.critFury && crit ? snap(1 + (Math.min(100, tree.critFury) * (crit.factor - 1)) / 100) : 1;
    if (fury !== 1) p.fury = fury;
    else delete p.fury;
    if (tree.leadership) p.leadership = snap(1 + tree.leadership / 100);
    else delete p.leadership;
    this.syncClassHero();
    const reviveOverheal = relicAmount(this.save, "reviveHp");
    if (reviveOverheal) p.reviveOverheal = reviveOverheal;
    else delete p.reviveOverheal;
    // Relics' boss ATK cut and shroud guard (combat.ts's `lessened`, `facing`).
    for (const [k, effect] of [["bossAttackCut", "bossAttackCut"], ["shroudGuard", "shroudGuard"]] as const) {
      const n = relicAmount(this.save, effect);
      if (n) p[k] = n;
      else delete p[k];
    }
    // ATK UP's and DEF UP's Takedown and Tangle cut a boss as a fight with it
    // begins, TORCH's a Greater Boss, and BOSS ENEMY's both (combat.ts's `squaredUp`).
    const cuts = (boss: number, greaterBoss: number, both: number) => ({ ...(boss + both ? { boss: snap(boss + both) } : {}), ...(greaterBoss + both ? { greaterBoss: snap(greaterBoss + both) } : {}) });
    for (const [k, v] of [["takedown", cuts(tree.takedown, tree.greaterTakedown, foeCardStat(tree, "bossEnemy", "Takedown"))],
      ["tangle", cuts(tree.tangle, tree.greaterTangle, foeCardStat(tree, "bossEnemy", "Tangle"))]] as const) {
      if (Object.keys(v).length) p[k] = v;
      else delete p[k];
    }
  }
  /** A run's chances of Supply and Equipment Chests with `hand`: the
   * hand's (the CHEST card's, and the points its tree adds, `tree`), raised
   * by the worn Supply and Equipment Chest chance; none before Equipment
   * opens or without a card that gives one. */
  private chestOddsFor(hand: readonly CardId[], tree: PowerBonus): ChestOdds | undefined {
    const { chest } = handBonus(hand);
    if (!this.save.equipment.unlocked || !(chest.supply + chest.equipment)) return undefined;
    const find = wornEffects(this.save, this.mode).chestFind;
    return { supply: raised(snap(chest.supply + tree.supplyChance), find), equipment: raised(snap(chest.equipment + tree.equipmentChance), find) };
  }
  /** What the card trees of the run's hand give (`powerBonus`): none in the
   * forest. */
  get powerBonus(): PowerBonus {
    return (this.run.outside ? powerBonus(undefined) : runPowers(this.run));
  }
  /** The fastest speed the run's arrows reach: 3 steps a second, one more
   * with the Movement Speed +1 skill and one more a Movement Speed research
   * level, with the boons' Max Play Speed, never past `MAX_MOVE_RATE`. */
  get maxSpeed() {
    return Math.min(MAX_MOVE_RATE, researched(this.save.archives, "moveSpeed") + this.save.upgrades.speedUp + (this.boons?.playSpeed ?? 0));
  }
  /** A boon raised `maxSpeed` from `was`: a hand set at the top speed
   * (`settings.speed` at or past `was`) takes the new one at once. */
  maxSpeedRose(was: number) {
    if (this.save.settings.speed >= was) this.save.settings.speed = this.maxSpeed;
  }
  /** What the Tower run's boons change now, or null (none picked, or the
   * Delve). */
  get boons() {
    return this.mode === "tower" && !this.run.outside ? runBoons(this.run as TowerRun, this.save) : null;
  }
  /** What the Gold multipliers read now (`economy/gold-multipliers.ts`): the
   * Shrine Boons line is the boons' Gold factor inside a Tower run once
   * Shrines are open (1 with none), else none; the Golden Floor line, once
   * Golden Floors or Aurum Bloom is owned, and the Stellar Floor line, once
   * Aurum Bloom is, the multiplier on the Gold found on the hero's floor (1
   * off one). */
  get goldContext(): GoldContext {
    const p = this.run.player, purse = this.purse, floor = this.run.outside ? 0 : this.floorOf(p.x, p.y);
    const bloom = this.arcana.owned.includes("aurumBloom") || !!this.arcana.aurumBloom();
    const golden = this.save.upgrades.goldenFloors || bloom || this.run.goldenFloor ? (floor ? purse.golden(floor) : 1) : undefined;
    const stellar = bloom || extraStellarFloor(this.save) > 0 || this.run.stellarFloor ? (floor ? purse.stellar(floor) : 1) : undefined;
    const jackpot = jackpotFactor(this.worn, this.run.gear);
    return { save: this.save, mode: this.mode, tier: this.tier, now: this.clock(), shrine: this.shrine.open ? this.boons?.gold ?? 1 : undefined, golden, stellar, ...(jackpot === undefined ? {} : { jackpot }), ...(this.run.levelBoostUntil === undefined ? {} : { levelBoostUntil: this.run.levelBoostUntil }) };
  }
  /** The run's environment chances as they stand: what it fixed going inside, Aurum Bloom's while it holds it on, and the relics' and Champion Status's Stellar Floor chance. */
  get environments() {
    return floorChances(this.run, this.arcana.aurumBloom(), extraStellarFloor(this.save));
  }
  /** Whether the tile at (x, y) stands on a Golden Floor, as the board draws it. */
  goldenAt(x: number, y: number) {
    return this.environmentAt("golden", x, y);
  }
  /** Whether the tile at (x, y) stands on a Stellar Floor, as the board draws it. */
  stellarAt(x: number, y: number) {
    return this.environmentAt("stellar", x, y);
  }
  /** Whether the tile at (x, y) stands on a floor with environment `id`. A
   * Delve wall has no floor of its own: it has it beside the open ground of one. */
  private environmentAt(id: EnvironmentId, x: number, y: number): boolean {
    const run = this.environments;
    if (this.run.outside || !ENVIRONMENTS[id].chance(run)) return false;
    const world = this.world, on = (xx: number, yy: number) => hasEnvironment(run, id, this.floorOf(xx, yy));
    if (!(world instanceof World) || world.tile(x, y).kind !== "wall") return on(x, y);
    return [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => world.tile(x + dx!, y + dy!).kind !== "wall" && on(x + dx!, y + dy!));
  }
  /** The environments the run may give a floor, each with its chance and
   * whether the hero's floor has it (the enemy stats box's), or none in
   * the forest or while every chance is none. */
  get floorEnvironments() {
    if (this.run.outside) return [];
    const p = this.run.player, floor = this.floorOf(p.x, p.y), run = this.environments;
    return possibleEnvironments(run).map((e) => ({ ...e, here: hasEnvironment(run, e.id, floor) }));
  }
  /** The run's boons changed its hero or enemies (`ShrineDesk.sync`): the
   * floor's enemies are read afresh and the hand plans again. */
  boonsChanged() {
    if (this.world instanceof RoomWorld) this.world.foes = weakened((this.run as TowerRun).shrine?.applied?.foes, runFoeCut(this.run));
    this.dropHandPlan();
  }
  /** Research completed: what it changes about the run's boons applies at
   * once, and Auto Pick takes any boons it earned. */
  researchDone() {
    this.shrine.sync();
    this.autoPickBoons();
  }
  /** Auto Pick takes the boons waiting, sounding once however many it took. */
  private autoPickBoons() {
    const unspent = this.shrine.unspent;
    this.shrine.autoPick();
    if (this.shrine.unspent < unspent) this.cue("shrineBoon");
  }
  /** Whether fights play out strike by strike: always, until Instant
   * Combat opens the Animate fights setting to turn it off. */
  get animatesFights() {
    return !this.save.upgrades.instantCombat || this.save.settings.fightAnimation;
  }
  /** Steps a second the hand and Automove take: the speed the run's arrows
   * set (0 only while the hand is paused), no faster than research allows;
   * the forest walks at least `FOREST_SPEED`. */
  get stepsPerSecond() {
    const speed = Math.min(this.save.settings.speed, this.maxSpeed);
    return this.run.outside ? Math.max(speed, FOREST_SPEED) : speed;
  }
  /** Steps a second the hero actually takes: `stepsPerSecond`, raised by
   * the movement speed the equipment worn gives, and a Golden Scarab's Game
   * Speed boost's steps while it runs and the hero isn't paused, never past
   * `MAX_MOVE_RATE`. */
  get moveRate() {
    const steps = this.stepsPerSecond, boost = steps > 0 ? boostPlus(this.save, "speed", this.clock()) : 0;
    return Math.min(MAX_MOVE_RATE, raised(steps, this.worn.moveSpeed) + boost);
  }
  /** What the equipment this mode's hero wears does now. */
  get worn() {
    return wornEffects(this.save, this.mode);
  }
  /** Sets (or, with undefined, clears) one of the run's `GearRun` fields. */
  private setGearRun<K extends keyof GearRun>(key: K, value: GearRun[K] | undefined) {
    const gear: GearRun = { ...this.run.gear };
    if (value === undefined) delete gear[key];
    else gear[key] = value;
    if (Object.keys(gear).length) this.run.gear = gear;
    else delete this.run.gear;
  }
  /** What each kind of pickup yields more now: Mobius Cipher's factor
   * from those already picked up this run (while it is worn), times the
   * gifts' Potions, Shards and Keys; none when every one is 1. */
  private get pickupYields() {
    const per = powerOf(this.worn, "mobiusCipher", "perPickup"), picked = this.run.gear?.yields;
    // The gifts' Potions, Shards and Keys are factors of their own on the same pickups.
    const gifts = { potion: giftFactor(this.save, "potions"), attack: giftFactor(this.save, "shards"), defense: giftFactor(this.save, "shards"), key: giftFactor(this.save, "keys") };
    const yields: Partial<Record<"potion" | "attack" | "defense" | KeyColor, number>> = {};
    for (const k of ["potion", "attack", "defense", ...KEY_ORDER] as const) {
      const cipher = per && picked?.[k] ? yieldFactor(per, picked[k]) : 1, gift = k === "potion" || k === "attack" || k === "defense" ? gifts[k] : gifts.key;
      if (cipher !== 1 || gift !== 1) yields[k] = snap(cipher * gift);
    }
    return Object.keys(yields).length ? yields : undefined;
  }
  /** What the powers make of a pickup just taken: Mobius Cipher counts it
   * for its kind, and Chrono Strider's potion speeds the arcana. */
  private pickedUp(t: Tile) {
    const worn = this.worn, kind: YieldKind | undefined = t.kind === "potion" ? "potion" : t.kind === "treasure" ? "chestGold" : t.kind === "attack" || t.kind === "defense" ? t.kind : t.kind === "key" ? t.color : undefined;
    if (kind && powerOf(worn, "mobiusCipher", "perPickup")) {
      const yields = { ...this.run.gear?.yields };
      yields[kind] = (yields[kind] ?? 0) + 1;
      this.setGearRun("yields", yields);
    }
    const cut = t.kind === "potion" ? powerOf(worn, "chronoStrider", "potionCut") : 0;
    if (cut) this.arcana.cutCooldowns(cut);
  }
  /** What research changes about stepping now: the step rules every move,
   * preview, inspect box and planner resolves with. */
  get stepRules(): StepRules {
    // Regen research raises the HP each step regains by its percent, and HEAL's tree by its own.
    const tree = this.powerBonus;
    // Venom on the hero cuts it by its stacks' percent, past nothing into a loss.
    const regen = this.run.outside || !this.run.player.regen ? 0
      : venomedRegen(snap((this.run.player.regen * researched(this.save.archives, "regenPercent") * powerFactor(tree, "regen")) / 100), this.run.venom);
    const worn = this.worn, potionHeal = raised(researched(this.save.archives, "potionHeal"), worn.potionHeal);
    const crit = this.crit, keys = this.handBonus.keys;
    // KEY's tree adds to every colour's percent, the key cards' adding to their own; each colour's own tree multiplies its keys'.
    const found = KEY_ORDER.flatMap((color) => {
      const n = compounded((keys[color]?.percent ?? 0) + tree.keyFind, keyStat(tree, color, "KeyFind"));
      return n ? [[color, n] as const] : [];
    });
    const keyFind = found.length ? { keyFind: Object.fromEntries(found) } : {};
    // Cradle of Life multiplies Shield Regen, Zenith Guard lets Regen into Overheal, Mobius Cipher raises pickups.
    const cradle = powerOf(worn, "cradleOfLife", "factor") || 1, zenith = powerOf(worn, "zenithGuard", "share"), yields = this.pickupYields;
    const overheal = this.overheal, shieldRegen = snap(raised(researched(this.save.archives, "shieldRegenPercent"), worn.shieldRegenPct) * cradle);
    return { potionHeal, percentPotion: trainedAmount(this.trainingNow, "potion"), regen, ...(overheal > 1000 ? { overheal } : {}), ...(shieldRegen ? { shieldRegen } : {}),
      ...(zenith && overheal > 1000 ? { regenOverheal: zenith } : {}), ...(yields ? { yields } : {}),
      heartToll: snap(researched(this.save.archives, "heartToll") * relicCut(this.save, "heartDoor")), ...(relicAmount(this.save, "woodenDoor") ? { woodToll: snap(100 * relicCut(this.save, "woodenDoor")) } : {}), keyCost: this.keyCost, ...keyFind, ...(this.doorOff ? { doorOff: this.doorOff } : {}),
      ...(tree.doorHeal ? { doorHeal: tree.doorHeal } : {}), ...(tree.yellowLockHeal ? { yellowLockHeal: tree.yellowLockHeal } : {}), ...(tree.keyHeal ? { keyHeal: tree.keyHeal } : {}), ...(tree.keyOverheal ? { keyOverheal: tree.keyOverheal } : {}),
      ...Object.fromEntries(KEY_ORDER.flatMap((color) => (["KeyHeal", "KeyOverheal"] as const).flatMap((part) => (keyStat(tree, color, part) ? [[`${color}${part}`, keyStat(tree, color, part)]] : [])))),
      shardAttack: researched(this.save.archives, "shardAttackPercent") * boonFactor(this.run, "attack") * powerFactor(tree, "attackShard"),
      shardDefense: researched(this.save.archives, "shardDefensePercent") * powerFactor(tree, "defenseShard"),
      ...(tree.potionHeal ? { potionCard: tree.potionHeal } : {}), ...(tree.crateFood ? { crateFood: snap(CRATE_FOOD + tree.crateFood) } : {}),
      ...(worn.victoryHeal ? { victoryHeal: worn.victoryHeal } : {}), ...(crit ? { crit } : {}) };
  }
  /** How far potions, the smelt cards and badge heals may heal above max HP now,
   * as a multiple of max HP in thousandths (Overheal training, the run's
   * Silver ranks counting, 1,000 until Overheal is owned), with the card
   * trees' Overheal Max added, skill or not. */
  get overheal() {
    // Relics raise the ceiling by their percent of max HP.
    return snap(powerOverheal(trainedAmount(this.trainingNow, "overheal"), this.powerBonus) + relicAmount(this.save, "overheal") * 10);
  }
  /** The most HP the hero may hold now: max HP, raised by Overheal. */
  get hpCeiling() {
    return hpCeiling(this.run.player.maxHp, { overheal: this.overheal });
  }
  /** Revive's chance now (its training, the run's Silver ranks counting),
   * in hundredths of a percent, TORCH's tree's percent added. */
  get reviveChance() {
    return snap(trainedAmount(this.trainingNow, "revive") + this.powerBonus.reviveChance * 100);
  }
  /** Whether Angel Wings' charge is ready: inside a run, a hand holds the
   * HEALER card at its uncommon level or past (its Angel Wings power), and
   * the run hasn't spent it, or Heavenly Mercy's floors have passed since. */
  get wingsReady() {
    return !this.run.outside && wingedWith(this.held) && this.powerBonus.wingsHeal > 0 && this.wingsRechargeIn === 0;
  }
  /** The floors (equivalent floors, in the Delve) until Angel Wings is ready
   * again: 0 while it is, null when it is spent for the run (no Heavenly
   * Mercy). */
  get wingsRechargeIn(): number | null {
    const at = this.run.wingsSpentAt;
    if (at === undefined || this.run.outside) return 0;
    const recharge = wingsRecharge(this.powerBonus.wingsRecharge);
    return recharge === undefined ? null : Math.max(0, at + recharge - this.wingsFloor);
  }
  /** The equivalent floor Angel Wings' recharge counts by: the highest the run has reached. */
  private get wingsFloor() {
    return this.rules.equivalentFloor(Math.max(this.run.height, this.run.maxHeight ?? 0));
  }
  /** Angel Wings' charge against `enemy`, while it is ready: whether its
   * raising smites `enemy` too, by Avenging Angel's research now, the HP it
   * raises the hero to (Angel Wings' percent of max HP and Soul Healing's),
   * Angelic Guard, and the shield Divine Favor brings back. */
  wingsFor(enemy: Enemy): Wings | undefined {
    if (!this.wingsReady) return undefined;
    const tree = this.powerBonus, p = this.run.player;
    return { smites: smites(researched(this.save.archives, "avengingAngel"), enemy), heal: this.wingsHeal,
      ...(tree.wingsGuard > 0 ? { guard: true } : {}), ...(tree.wingsShield > 0 && p.shieldMax ? { shield: snap((p.shieldMax * Math.min(100, tree.wingsShield)) / 100) } : {}) };
  }
  /** The HP Angel Wings raises the hero to: its percent of max HP, and Soul Healing's past it. */
  private get wingsHeal() {
    const tree = this.powerBonus;
    return Math.max(1, snap((this.run.player.maxHp * (tree.wingsHeal + tree.wingsOverheal)) / 100));
  }
  /** The hero's critical strikes now (Critical, Crit % and Crit x training
   * and research, the run's Silver ranks counting), read when a fight is
   * taken or shown; none in the forest. */
  get crit(): CritRule | undefined {
    return this.run.outside ? undefined : critRule({ ...this.trainingNow, archives: this.save.archives }, this.cardCrit);
  }
  /** ENEMY's tree's percents on Crit % and Crit x, for fights and arrows. */
  private get cardCrit() {
    const tree = this.powerBonus;
    return { chance: tree.critChance, factor: tree.critFactor };
  }
  /** How much of a key each key a door takes costs, in tenths of a percent
   * (Key Efficiency research): what steps pay and the door cards plan by. */
  get keyCost() {
    return researched(this.save.archives, "keyCost");
  }
  /** The percent less each kind of door costs, from the door cards the run's
   * hand holds and the DOOR, KEY, HEART DOOR and WOODEN DOOR trees: what
   * steps pay and the door cards plan by; undefined with none. */
  get doorOff() {
    const doors: DoorDiscounts = { ...this.handBonus.doors }, tree = this.powerBonus;
    if (tree.heartLockCost) doors.heart = snap((doors.heart ?? 0) + tree.heartLockCost);
    if (tree.woodKeyCost) doors.woodKeys = tree.woodKeyCost;
    if (tree.woodDurability) doors.woodToll = tree.woodDurability;
    if (tree.doorCost) doors.all = tree.doorCost;
    if (tree.plainDoorCost) doors.plain = tree.plainDoorCost;
    if (tree.heartDoorCost) doors.hearts = tree.heartDoorCost;
    for (const color of KEY_ORDER) if (keyStat(tree, color, "DoorCost")) doors[`${color}Key`] = keyStat(tree, color, "DoorCost");
    // The worn Key Efficiency substats cut each colour's keys again, a kind of their own.
    const worn = this.worn;
    for (const color of KEY_ORDER) if (worn[`${color}KeyCut`]) doors[`${color}Gear`] = worn[`${color}KeyCut`];
    return Object.keys(doors).length ? doors : undefined;
  }
  /** Where the Training tab reads its rows' values: this mode's hero, and
   * the run while one is inside (`TrainingView`). */
  get trainingView(): TrainingView {
    return this.run.outside ? { mode: this.mode } : { mode: this.mode, run: this.run };
  }
  /** The upgrades owned and the Training ranks that count now: the hero's
   * own, and those this run bought with Silver; and what the mode's hero
   * wears, which raises some rows (equipment/gear-rows.ts). */
  private get trainingNow() {
    return { upgrades: this.save.upgrades, training: ranksInRun(this.save, this.run), relics: this.save.relics, gifts: this.save.gifts, gear: this.worn };
  }
  /** Silver spent on run training since the page loaded, so the purse's
   * Silver rate counts only what was found (not saved). */
  silverSpent = 0;
  /** Silver held this run. */
  get silver() {
    return this.run.silver ?? 0;
  }
  /** The Silver Warp Loot research adds to a Tower run going inside above
   * floor 1 (a Warp, or a Retry from one), holding `pocket` Silver: its
   * percent of the Silver the floors below would have paid (economy/warp-loot.ts). */
  private warpLoot(pocket: number) {
    const start = this.mode === "tower" ? this.towerRun.start ?? 0 : 0;
    return start ? warpLootSilver(this.save, this.run.tier ?? 1, start, pocket) : 0;
  }
  /** The Silver a run starts with as it goes inside: Pocket Money research
   * and worn Equipment's. */
  get startingSilver() {
    return snap(researched(this.save.archives, "startingSilver") + this.worn.startSilver);
  }
  /** Uses of charge `c` (Ignore, Target) left: this run's inside
   * one, or in the forest what the next run will start with. */
  chargesLeft(c: Charge) {
    return this.run.outside ? chargesPerRun(this.save, c) : chargesLeft(this.save, this.run, c);
  }
  /** Bombs left: this run's (one for each Bomb provision owned, less
   * those thrown), or in the forest what the next run will carry. */
  get bombsLeft() {
    const owned = this.save.provisions.bomb;
    return this.run.outside ? owned : Math.max(0, owned - (this.run.bombsUsed ?? 0));
  }
  /** Uses of provision `id` (Traveler's elixir, Vanguard Banner, Aegis charm)
   * left: this run's (one for each owned, less those used), or in the
   * forest what the next run will carry. */
  provisionsLeft(id: UsedProvision) {
    const owned = this.save.provisions[id];
    return this.run.outside ? owned : Math.max(0, owned - (this.run.provisionsUsed?.[id] ?? 0));
  }
  /** The boost provision `id` has going on (what it added, the turns it
   * has left); none for the elixir, or with none going on. */
  boostOf(id: UsedProvision) {
    return id === "heal" ? undefined : this.run.boosts?.[PROVISION_BOOSTS[id]];
  }
  /** Inside a run, once the Gold Key provisions have handed it keys: the
   * floors (equivalent floors, in the Delve) until they hand it the next. */
  get keyFloorsLeft(): number | null {
    const run = this.run, at = run.keyFloor;
    if (run.outside || !this.save.provisions.yellowKey || at === undefined) return null;
    const floor = this.rules.equivalentFloor(Math.max(run.height, run.maxHeight ?? 0));
    return Math.max(1, at + PROVISION_KEY_FLOORS - floor);
  }
  /** Uses provision `id` at once, after any fight still playing out: the
   * Traveler's elixir fills HP to max HP, and past it by the gifts'
   * Provisions percent (`full`, and kept, when HP is there already), and a
   * Vanguard Banner or Aegis charm raises ATK or DEF by the percent, for the
   * turns, its research gives now (`provisionBoost`), raised by the gifts'
   * Provisions (`active`, and kept, while one is going on). It is no turn of its own. */
  useProvision(id: UsedProvision): "used" | "full" | "active" | "spent" | "unavailable" {
    if (!this.save.provisions[id] || this.run.outside || this.fallen) return "unavailable";
    if (this.provisionsLeft(id) < 1) return "spent";
    // A press of the elixir answers its lesson, as a tap on the note does.
    if (id === "heal" && this.boardLesson === "elixir") this.save.tutorials.elixir = true;
    this.fights.finish();
    if (this.fallen) return "unavailable";
    const run = this.run, p = run.player;
    const more = giftFactor(this.save, "provisions");
    if (id === "heal") {
      const full = snap(p.maxHp * more);
      if (p.hp >= full) return "full";
      const healed = snap(full - p.hp);
      p.hp = full;
      this.recordHeal(healed);
      this.message = "Traveler's elixir · HP full";
      this.cue("elixir");
    } else {
      const stat = PROVISION_BOOSTS[id];
      if (this.run.boosts?.[stat]) return "active";
      const boost = provisionBoost(this.save.archives, id), percent = snap(boost.percent * more), turns = boost.turns;
      const amount = snap((p[stat] * percent) / 100), word = stat === "attack" ? "ATK" : "DEF";
      p[stat] = snap(p[stat] + amount);
      run.boosts = { ...run.boosts, [stat]: { amount, turns } };
      this.gain(p.x, p.y, `+${wholeChange(amount)} ${word}`, { tile: { kind: stat } });
      this.message = `${id === "edge" ? "Vanguard Banner" : "Aegis charm"} · +${percent}% ${word} for ${turns} turns`;
      this.cue("provision");
    }
    run.provisionsUsed = { ...run.provisionsUsed, [id]: (run.provisionsUsed?.[id] ?? 0) + 1 };
    this.countProvisionsUsed();
    // The hand plans again, with the hero as it is now.
    this.cardPlan = null;
    this.afterPlayerAction();
    return "used";
  }
  /** Counts the provisions the run has used, Bombs thrown too, toward the
   * missions: the run's most counts. */
  private countProvisionsUsed() {
    const run = this.run, used = Object.values(run.provisionsUsed ?? {}).reduce((n, k) => n + (k ?? 0), 0);
    this.missions.mark("provisions", this.mode, run.seed, used + (run.bombsUsed ?? 0));
  }
  /** A turn taken counts down the boosts going on; one run out takes the
   * ATK or DEF it added back off the hero. */
  private tickBoosts() {
    const run = this.run, boosts = run.boosts;
    if (!boosts) return;
    for (const stat of Object.keys(boosts) as Boosted[]) {
      const boost = boosts[stat]!;
      if (--boost.turns > 0) continue;
      run.player[stat] = snap(Math.max(0, run.player[stat] - boost.amount));
      delete boosts[stat];
    }
    if (!Object.keys(boosts).length) delete run.boosts;
  }
  /** The Gold Key provisions on floor `floor` (from 0, `MODES[mode].floorOf`)
   * reached: a gold key for each owned, on the floor the run goes inside
   * on and then on the first floor `PROVISION_KEY_FLOORS` or more past the
   * last that gave them, so a floor climbed past still counts. They come
   * as a floor begins. */
  private provisionKeys(floor: number) {
    const owned = this.save.provisions.yellowKey, run = this.run;
    if (!owned || (run.keyFloor !== undefined && floor < run.keyFloor + PROVISION_KEY_FLOORS)) return;
    run.keyFloor = floor;
    // The gifts' Provisions make each one worth more than a key: 1.01 keys at +1%.
    const p = run.player, keys = snap(owned * giftFactor(this.save, "provisions"));
    p.keys.yellow = snap(p.keys.yellow + keys);
    noteKey(run, "yellow", keys);
    this.gain(p.x, p.y, `+${wholeChange(keys)} gold key${keys === 1 ? "" : "s"}`, { tile: { kind: "key", color: "yellow" } });
  }
  /** Whether the hero has `c` at all: Ignore's or Target's skill, or a Bomb provision. */
  private owns(c: Armed) {
    return c === "bomb" ? this.save.provisions.bomb > 0 : !!this.save.upgrades[c];
  }
  /** Uses of `c` left. */
  private armedLeft(c: Armed) {
    return c === "bomb" ? this.bombsLeft : this.chargesLeft(c);
  }
  /** Ignore, Target or a Bomb waiting for the board tap that says where. */
  armed: Armed | null = null;
  /** Readies Ignore, Target or a Bomb (or, armed already, puts it away):
   * the next board tap marks, targets or bombs that tile. */
  arm(c: Armed): "armed" | "disarmed" | "unavailable" | "spent" {
    if (!this.owns(c) || this.run.outside || this.fallen) return "unavailable";
    if (this.armed === c) {
      this.armed = null;
      this.message = this.auto ? "The hand takes over." : "Paused · the hand waits.";
      return "disarmed";
    }
    if (this.armedLeft(c) < 1) return "spent";
    this.armed = c;
    this.message = c === "ignore" ? "Ignore · tap a tile the hero won't step on." : c === "target" ? "Target · tap a tile to send the hero there." : "Bomb · tap an enemy to bomb it.";
    return "armed";
  }
  /** The board tap Ignore, Target or a Bomb was armed for, on (x, y):
   * Ignore marks the tile for the rest of the floor, Target sends the hero
   * there, and a Bomb goes off on the enemy there. A tile it can't take (a
   * wall, the hero's own, one already ignored, for Target one out of
   * reach, for a Bomb one with no enemy) costs nothing and keeps it armed. */
  useArmed(x: number, y: number): "used" | "invalid" | "noPath" | "unavailable" {
    const c = this.armed;
    if (!c || !this.owns(c) || this.run.outside || this.fallen || this.armedLeft(c) < 1) {
      this.armed = null;
      return "unavailable";
    }
    return c === "ignore" ? this.ignoreTile(x, y) : c === "target" ? this.targetTile(x, y) : this.bombTile(x, y);
  }
  /** A Bomb going off on (x, y): the enemy there (or a Flying one over it)
   * takes the hero's ATK, multiplied by Overseer's beams if it lies in one,
   * critical and Super Critical rolls counted, its DEF no help, and falls to it as to an arrow, paid as a kill. A tile with no enemy takes no Bomb. The throw is a turn
   * of its own. A fight still playing out counts first. */
  private bombTile(x: number, y: number): "used" | "invalid" | "unavailable" {
    this.fights.finish();
    if (this.fallen) {
      this.armed = null;
      return "unavailable";
    }
    const enemy = foeOn(this.world.tile(x, y));
    if (!enemy) return "invalid";
    this.run.bombsUsed = (this.run.bombsUsed ?? 0) + 1;
    this.countProvisionsUsed();
    this.armed = null;
    this.bombed = { x, y, at: performance.now() };
    const { damage, applications, superCrit } = this.bombStrike(x, y, enemy);
    this.gain(x, y, `−${wholeChange(Math.min(damage, enemy.hp))}${superCrit ? "!" : ""}`, null, undefined, "hit", superCrit ? "superCrit" : applications ? "crit" : undefined);
    if (enemy.hp > damage) {
      this.world.wound?.(x, y, damage);
      this.message = `Bomb · ${this.enemyTitle(enemy)} −${wholeChange(damage)} HP`;
    } else {
      this.world.clear(x, y);
      this.message = [`Bomb · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, { x, y }, 1, false, applications ? 1 : 0)].join(" · ");
    }
    // The hand plans again, round what the Bomb left.
    this.cardPlan = null;
    this.afterPlayerAction();
    return "used";
  }
  /** What the Bomb just thrown at `enemy` on (x, y) deals: its rolls are a
   * fixed number per run, tile and Bomb, so a replay lands the same. */
  private bombStrike(x: number, y: number, enemy: Enemy) {
    const { player, seed, bombsUsed } = this.run, crit = critAgainst(this.crit, player, enemy), striker = this.striker, attack = snap(taggedDamage(striker, enemy, shockedAttack(striker, enemy, player.attack)) * this.beamFactorAt({ x, y }) * giftFactor(this.save, "provisions"));
    if (!crit) return { damage: attack, applications: 0, superCrit: false };
    const rolls = (seed ^ BOMB_SALT ^ Math.imul(bombsUsed ?? 0, 0x85ebca6b)) | 0;
    const sure = guaranteedCrits(crit.chance), rest = snap(crit.chance - 100 * sure);
    const applications = sure + (tileRandom(x, y, rolls) * 100 < rest ? 1 : 0);
    const superCrit = applications > 0 && landsSuperCrit(crit, tileRandom(x, y, (rolls ^ BOMB_SUPER_SALT) | 0));
    return { damage: snap(attack * critMultiplier(crit.factor, applications) * (superCrit ? crit.superCrit!.factor : 1)), applications, superCrit };
  }
  private ignoreTile(x: number, y: number): "used" | "invalid" {
    if (!this.handRules.ignore(x, y)) return "invalid";
    spendCharge(this.run, "ignore");
    this.armed = null;
    // The hand plans again, round the tile, and a stuck hand looks again.
    this.cardPlan = null;
    this.targetPath = null;
    this.message = "Ignore · the hero won't step there on this floor.";
    this.afterPlayerAction();
    return "used";
  }
  private targetTile(x: number, y: number): "used" | "noPath" {
    const path = planTarget(this.handRules, x, y);
    if (!path) return "noPath";
    this.targetPath = path;
    spendCharge(this.run, "target");
    this.armed = null;
    this.run.targeted = `${x},${y}`;
    this.route = [];
    this.cardPlan = null;
    this.activeCard = null;
    this.handStuck = false;
    this.playHand();
    this.message = "Target · the hero heads for the tile.";
    return "used";
  }
  /** Target's turn: one step along the way to its tile, the last onto it,
   * following the path it committed to and planning again only when that
   * can't be followed. "lost" when the tile is out of reach now (Target is
   * lost, and the hand leads this turn), false when there is none. */
  private targetTurn(): boolean | "lost" {
    const k = this.run.targeted;
    if (!k) return false;
    const [x, y] = k.split(",").map(Number);
    const path = this.targetPath?.length && stillOpen(this.handRules, this.targetPath) ? this.targetPath : planTarget(this.handRules, x, y);
    this.targetPath = null;
    if (!path) {
      this.run.targeted = undefined;
      this.message = "Target lost · no path to the tile.";
      return "lost";
    }
    this.cardPlan = null;
    this.activeCard = null;
    const step = path[0], last = path.length === 1;
    const moved = this.move(step.dx, step.dy, true);
    if (moved && !last) this.targetPath = path.slice(1);
    if (last || !moved) {
      this.run.targeted = undefined;
      if (!moved) this.message = "Target · the way is barred · the hand leads.";
    } else this.message = "Target · the hero heads for the tile.";
    return true;
  }
  /** A new floor climbed for the first time in the run: Ignore More and
   * Target More count it, and each charge regained shows. */
  private regainCharges(at: { x: number; y: number }) {
    for (const c of climbFloor(this.save, this.run)) this.gain(at.x, at.y, `+1 ${c === "ignore" ? "Ignore" : "Target"}`);
  }
  /** Card `slot` of `held`, one that acts in place (a trade or smelt), acts
   * where the hero stands: the turn a run's hand plays it, and a trial's
   * (`TrialSession.actInPlace`). A press on it is done. */
  actInPlace(slot: number) {
    const id = this.held[slot], p = this.run.player;
    const key = `${this.rules.lootKey(this.run, p.x, p.y)}:${id}${this.handRules.cardUses(id)}`;
    this.activation.actInPlace(id, this.handRules.scaleOf(id));
    if (id === this.run.focused) this.run.focused = undefined;
    this.activation.activate(slot, key);
  }
  /** What a press on card `id` that has nothing to do says over it, in a run
   * and a trial alike: a card that acts in place names what it lacks
   * (`HandRules.refusal`), any other that no path reaches a target. */
  pressRefusal(id: CardId) {
    return (IN_PLACE.has(id) && this.handRules.refusal(id)) || "No open path exists.";
  }
  /** A hand card pressed inside a run (the slot `card` of `held`, so past
   * the hand's slots a Manual hand card): it leads the
   * hero to its closest target, ahead of the others (`run.focused`), and
   * the hand plays on to it. Refused while an earlier press still heads
   * for its target (`busy`), and for a card with no path to a target
   * (`noPath`), which costs nothing. The first run's lesson waits on
   * STAIRS, the `keys` lesson ends once DOOR or KEY is pressed, and the
   * `autoClimb` lesson once any card is. */
  focus(card: number): "focused" | "unavailable" | "busy" | "noPath" {
    const id = this.held[card];
    if (this.run.outside || this.fallen || !id) return "unavailable";
    if (this.run.focused) return "busy";
    if ((this.teachesClimb && id !== "stairs") || this.lessonHolds) return "unavailable";
    const plan = planHand(this.handRules, this.held, this.mode, card);
    if (!plan) return "noPath";
    const lesson = this.boardLesson;
    if (lesson === "climb") this.save.tutorials.climb = true;
    if (lesson === "keys" && (id === "door" || id === "key")) this.save.tutorials.keys = true;
    if (lesson === "autoClimb") this.save.tutorials.autoClimb = true;
    this.run.focused = id;
    this.route = [];
    // During a fight, the path is found again once the hero has stepped in.
    this.cardPlan = this.fights.encounter ? null : plan;
    this.activeCard = card;
    this.handStuck = false;
    this.playHand();
    this.message = this.cardMessage(id);
    return "focused";
  }
  /** Forgets the hand's committed path and which card glows. */
  private dropHandPlan() {
    this.cardPlan = null;
    this.targetPath = null;
    this.activeCard = null;
    this.handStuck = false;
  }
  /** Erases all progress and starts again as a new save does: inside a
   * Tower climb, on its first floor. */
  eraseAll() {
    // What was bought in the Shop, and its record, outlast the progress, as
    // does Mail, which is the server's (and so what was claimed from it),
    // and the Event Boosters bought.
    // VIP Points, paid by purchases, stay too, with Champion Status's claims,
    // and the perks bought are given again.
    const { entitlements, shop, mail, events, vip, champion } = this.save;
    this.save = { ...defaults(), entitlements, shop, mail, vip, champion };
    this.save.events.boosted = events.boosted;
    this.save.events.trainingUntil = events.trainingUntil;
    settlePerks(this.save);
    if (permanentBoost(this.save)) this.save.trainingBoostUntil = BOOST_FOREVER;
    stampProfile(this.save, this.clock());
    this.mode = "tower";
    this.loadMode();
  }
  /** Replaces the whole save with `save` (an imported profile, which holds
   * no run) and starts again outside the Tower. */
  replaceSave(save: Save) {
    this.save = save;
    stampProfile(this.save, this.clock());
    this.mode = "tower";
    this.newRun({ outside: true });
  }
  routeStep() {
    const step = this.route.shift();
    if (!step) return false;
    const result = this.move(step.dx, step.dy, true);
    if (!result) this.route = [];
    return result;
  }
  /** Starts a new run in this mode, rolling its seed unless `start` gives
   * one, on the first floor unless it gives a `height` (a Warp). */
  newRun({ outside = false, seed = Math.floor(this.rng() * 2 ** 32), height = 0 }: RunStart = {}) {
    // A Gem the last run left lying on a floor is missed (the GEM card's gone for good).
    if (this.save.gemDrop.out?.mode === this.mode) missGem(this.save.gemDrop);
    this.save.gemDrop.extra = this.save.gemDrop.extra.filter((gem) => gem.mode !== this.mode);
    this.armed = null;
    this.heldPlay = null;
    this.elixirLessonDue = false;
    this.slice.fall = null;
    this.slice.runGold = 0;
    this.slice.runBoostGold = null;
    this.slice.runCurrency = 0;
    this.slice.runRecord = false;
    this.slice.runFinds = defaultFinds();
    this.slice.runArcana = defaultArcanaRun();
    if (this.mode === "tower") this.save.offline.climbAway = 0;
    this.warpLooted = null;
    this.stopPlay();
    const { player, loadout } = startingHero(this.save, this.mode);
    const core: RunCore = {
      layoutVersion: this.rules.layoutVersion,
      seed,
      height,
      maxHeight: height,
      kills: 0,
      treasures: 0,
      changes: {},
      floor: 0,
      player,
      ...(this.slice.tier > 1 ? { tier: this.slice.tier } : {}),
      // A run begun inside (a mode switched to) starts its notes now; one
      // in the forest starts them as it goes in.
      ...(outside ? {} : { notes: newNotes(this.clock()) }),
    };
    this.run = this.mode === "tower"
      ? { damaged: false, ...core, ...(height > 0 ? { start: height } : {}) }
      : { ...core, milestone: 0 };
    this.run.loadout = loadout;
    // The board is built once below: the forest's, or the run's once its
    // hand is dealt (generating a floor is slow).
    if (outside) {
      this.run.outside = true;
      this.toForestStart();
      this.world = this.forestWorld(seed);
      this.message = this.rules.words.begin;
    } else {
      this.forgetLabyrinth();
      this.dealHand();
      // The hand's badges may add enemies to its floors (More Enemies).
      this.world = this.rules.board(this.run);
    }
    this.slice.run = this.run;
    if (!outside && this.handStartsPlaying) this.playHand();
    else this.auto = false;
    this.dropHandPlan();
    this.paused = false;
  }
  /** Whether a tournament run can begin now: the Tournament open to the
   * player, in a forest, and no run of either mode inside (its cave, in the
   * Delve's forest, begins it). */
  get canBeginTournament() {
    const inside = (run: Run | null) => !!run && !run.outside;
    return this.tournament.unlocked && !!this.run.outside && !inside(this.save.tower.run) && !inside(this.save.delve.run);
  }
  /** Begins a run in tournament `info`, entered on the server as `entry`:
   * spends a Ticket, and goes straight into the league's Delve cave, its
   * records the cave's, its layout and chances from the league's shared
   * seeds, its enemies as strong as the next cave's. False (nothing spent) when it can't begin or
   * no Ticket is held. */
  beginTournament(info: TournamentInfo, entry: string) {
    if (!this.canBeginTournament || !this.tournament.enter(info.id, entry)) return false;
    const back = { mode: this.mode, tier: this.save.delve.tier }, cave = LEAGUE_INFO[info.league].cave;
    this.switchMode("delve", true);
    if (this.slice.tier !== cave) switchTier(this.slice, cave);
    const begin = () => {
      this.newRun({ outside: true, seed: info.seeds.layout });
      const run: TournamentRun = { id: info.id, league: info.league, entry, seeds: { ...info.seeds }, drawn: { game: 0, equipment: 0 }, back };
      this.delveRun.tournament = run;
      this.events.record("tournaments", 1, String(info.id));
      this.enterFromOutside();
      this.message = `Delve · ${LEAGUE_INFO[info.league].name} League`;
    };
    // Begun from the cave's steps, the hero walks in first.
    const p = this.run.player;
    if (this.run.outside && this.world instanceof OutsideWorld && p.x === this.rules.entranceX && p.y === ENTRANCE_Y) this.walkInThen(begin);
    else begin();
    return true;
  }
  /** Claims a Goals checkpoint's reward (or its premium one) in `tower`
   * once reached; returns it, or null when it isn't ready. */
  claimGoal(tower: number, floor: number, premium: boolean) {
    const reward = claimGoal(this.save, tower, floor, premium);
    if (reward) readyForestRuns(this.save);
    // Its Breakthrough point calls the player to the Breakthrough tree.
    if (reward && !premium) this.save.treeNotices.breakthrough = true;
    // Equipment's Blacksmith, the Tournament's Hall, and the road out to a newly opened tower, open in the forest at once.
    const reshapes = reward?.kind === "tower" || (reward?.kind === "unlock" && (reward.unlock === "equipment" || reward.unlock === "tournament"));
    if (reshapes && this.run.outside) this.world = this.buildWorld();
    // The running Event's first missions come at once.
    if (reward?.kind === "unlock" && reward.unlock === "events") this.events.refresh();
    return reward;
  }
  /** Whether a Tower run in the forest may warp to the checkpoint at `floor`. */
  private canWarpTo(tower: number, floor: number) {
    return this.mode === "tower" && !!this.run.outside && canWarp(this.save, tower, floor);
  }
  /** Warp: from the forest, begins a new Tower run in `tower` at once on
   * the floor after the checkpoint at `floor` (the first of the next ten),
   * once Warp is owned and that checkpoint reached, or anywhere with Access
   * to Everything, as a preview run (`RunCore.preview`). */
  warp(tower: number, floor: number) {
    if (!this.canWarpTo(tower, floor)) return false;
    const earned = warpEarned(this.save, tower, floor);
    if (tower !== this.slice.tier) this.selectTier(tower);
    this.newRun({ outside: true, height: floor });
    if (!earned) this.run.preview = true;
    this.enterFromOutside();
    this.cues = this.cues.filter((c) => c.cue !== "enterTower" && c.cue !== "enterDelve");
    this.cue("warp");
    this.message = `Warped to floor ${floor + 1}`;
    return true;
  }
  private feedback(text: string, ms = 1300) {
    this.message = text;
    this.effect = {
      text,
      x: this.run.player.x,
      y: this.run.player.y,
      until: performance.now() + ms,
    };
  }
  /** Asks the board for the sound of one of the game's events. */
  cue(cue: GameCue) {
    this.cues.push({ cue, at: performance.now() });
    if (this.cues.length > MAX_GAINS) this.cues.shift();
  }
  /** Whether the hand is stuck, sounding as it becomes so. */
  private markStuck(stuck: boolean) {
    if (stuck && !this.handStuck) this.cue("runStuck");
    this.handStuck = stuck;
  }
  /** Queues a reward to rise from (x, y), unless the Settings turn off
   * gains of its `kind` (by default, the kind its art raises). */
  gain(x: number, y: number, text: string, art: GainArt | null = null, drop?: Drop, kind: GainKind | null = kindOf(art), strike?: GainStrike) {
    if (kind && !this.save.settings[GAIN_SETTINGS[kind]]) return;
    this.gains.push({ x, y, text, art, ...(drop ? { drop } : {}), ...(strike ? { strike } : {}) });
    if (this.gains.length > MAX_GAINS) this.gains.shift();
  }
  /** Pays the XP for beating `enemy` on equivalent floor `floor`, counting
   * it toward the run's total too. */
  gainXp(enemy: Enemy, floor: number, scale = 1) {
    // Worn Equipment's XP Gain and the card trees' (ENEMY's, and the enemy cards' covering it, added up), each its own factor.
    const bonus = this.powerBonus, xp = tierXp(this.tier, xpForKill(enemy.strength, floor)), gain = this.worn.xpGain, tree = snap(bonus.killXp + foeStat(bonus, enemy, "KillXp"));
    // Relics' XP is its own factor too, and so are the gifts' and Champion Status's.
    const relic = relicAmount(this.save, "xp"), gift = giftAmount(this.save, "xp"), champion = isChampion(this.save) ? CHAMPION_XP : 0;
    const raisedXp = gain || tree || relic || gift || champion ? Math.round((xp * (100 + gain) * (100 + tree) * (100 + relic) * (100 + gift) * (100 + champion)) / 10_000_000_000) : xp;
    this.addXp(scale === 1 ? raisedXp : Math.round(raisedXp * scale));
  }
  /** Adds `xp` to the hero's and the run's, raising the level-up burst
   * when it reaches a new level, and inside a run starting its Level-up
   * Boost's time over (Gold ×3 for 10 minutes). */
  addXp(xp: number) {
    // A Golden Scarab's XP boost raises all the hero's XP while it runs, a factor of its own.
    const boost = boostFactor(this.save, "xp", this.clock());
    if (boost !== 1) xp = Math.round(xp * boost);
    const level = levelForXp(this.save.xp);
    this.save.xp += xp;
    this.run.xp = (this.run.xp ?? 0) + xp;
    const reached = levelForXp(this.save.xp);
    if (reached > level) {
      this.levelUpAt = performance.now();
      this.cue("heroLevelUp");
      this.levelUpPoints = TRAINING_PER_LEVEL * (reached - level);
      if (!this.run.outside) startLevelBoost(this.run, this.clock());
    }
  }
  /** Card `id` gains `xp` toward its levels, each level it reaches queued
   * for the hand's animation. */
  gainCardXp(id: CardId, xp: number) {
    // A Golden Scarab's Card XP boost is a factor of its own beside the relics'.
    const more = relicAmount(this.save, "cardXp"), relic = more ? Math.round((xp * (100 + more)) / 100) : xp;
    const boost = boostFactor(this.save, "cardXp", this.clock()), scarab = boost === 1 ? relic : Math.round(relic * boost);
    // A Mana Crystal working on the card in a Tower climb: its XP bonus, a factor of its own.
    const gained = this.crystalsLive && this.held.includes(id) ? boostedXp(scarab, this.save.cardCrystals[id], this.forge.crystalLevels) : scarab;
    const levels = addCardXp(this.save.cardXp, id, gained, cardMaxLevel(this.save.cardAscension, id));
    if (levels.length) this.cardLevelled(id, levels);
  }
  /** Card `id` reached `levels` (lowest first, by XP or by ascending): each
   * queued for the hand's animation, and while a run holds the card inside,
   * its new level copied to the run and the hero's powers by enemy set
   * again, so its powers count from now. What shapes the floors stays as
   * the run went in. */
  cardLevelled(id: CardId, levels: number[]) {
    for (const level of levels) this.cardLevelUps.push({ card: id, level });
    if (!levels.length || this.run.outside || !this.held.includes(id)) return;
    (this.run.handLevels ??= {})[id] = levelIn(this.save, id).level;
    this.applyHandPowers(runPowers(this.run));
  }
  /** The hand's powers by enemy set on the hero again (`applyHandPowers`), as
   * a run's are when it goes in: a Proving Grounds attempt's hero takes them so. */
  readyHandPowers() {
    this.applyHandPowers(runPowers(this.run));
  }
  // --- Mana Crystals (crystals/crystals.ts) ---

  /** Whether Mana Crystals work now: a Tower climb inside (not the Delve,
   * nor a Proving Grounds attempt), Mana Crystals made at the Forge. */
  get crystalsLive() {
    return this.mode === "tower" && !this.run.outside && !this.trialRun && this.forge.crystalsOpen;
  }
  /** The run's copy of the crystals working on its held cards, for their
   * powers: set from `save.cardCrystals` while they work, absent otherwise. */
  private syncCrystals() {
    const powers = this.crystalsLive ? crystalPowers(this.save.cardCrystals, this.held, this.forge.crystalLevels) : {};
    if (Object.keys(powers).length) this.run.crystalBoosts = powers;
    else delete this.run.crystalBoosts;
  }
  /** Why `count` crystals of `rarity` can't go on held card `id` now, or
   * null when they can. */
  crystalRefusal(id: CardId, rarity: CardRarity, count: number) {
    if (!this.crystalsLive || !this.held.includes(id)) return "locked" as const;
    return spendRefusal({ id: rarity, count, level: this.run.handLevels?.[id] ?? 0, held: this.forge.crystals, boost: this.save.cardCrystals[id], levels: this.forge.crystalLevels });
  }
  /** The most crystals of `rarity` that can go on held card `id` now. */
  crystalMax(id: CardId, rarity: CardRarity) {
    return this.crystalRefusal(id, rarity, 1) ? 0 : spendable(this.forge.crystals, rarity);
  }
  /** Spends `count` crystals of `rarity` on held card `id`: the same crystal
   * adds its turns, a higher one replaces a lower one's. Its powers count at
   * once; its turns count down from the next turn. Whether they were spent. */
  spendCrystals(id: CardId, rarity: CardRarity, count: number) {
    if (this.crystalRefusal(id, rarity, count)) return false;
    const held = this.save.equipment.forge.crystals ??= {};
    held[rarity] = snap(heldOf(held, rarity) - count);
    if (held[rarity]! <= 0) delete held[rarity];
    this.save.cardCrystals[id] = boostAfter(this.save.cardCrystals[id], rarity, count, this.forge.crystalLevels);
    this.crystalsChanged();
    return true;
  }
  /** The crystals' powers set on the run and the hero again. */
  private crystalsChanged() {
    this.syncCrystals();
    this.applyHandPowers(runPowers(this.run));
  }
  /** A turn taken in a Tower climb: each held card's crystal a turn less,
   * one run out gone, its powers back as they were. */
  private tickCrystals() {
    if (!this.crystalsLive) return;
    const before = Object.keys(this.save.cardCrystals).length;
    this.save.cardCrystals = tickCrystals(this.save.cardCrystals, this.held);
    if (Object.keys(this.save.cardCrystals).length !== before) this.crystalsChanged();
  }
  /** `floors` new floors completed: each card of the hand that never
   * activates (`PASSIVE_CARDS`), or of the Manual hand, gains one XP a floor. */
  private passiveCardXp(floors: number) {
    if (floors <= 0) return;
    for (const id of this.held) if (PASSIVE_CARDS.has(id)) this.gainCardXp(id, floors);
  }
  /** The single path that ends the current run, whether the player
   * accepts defeat or ends it: pays out exactly once and starts the next run
   * in the forest. */
  private finalizeRun(reason: string) {
    const record = this.payout(), gold = this.slice.runGold;
    // A Tower climb's Gold and real time (less the time offline) count
    // toward the Recent Gold per Hour.
    const notes = this.run.notes;
    if (this.mode === "tower" && !this.run.outside && notes) recordClimb(this.save.offline, gold, this.clock() - notes.startedAt - this.save.offline.climbAway, notes.floors ?? 0);
    // A new floor's "A new chamber opens." teaches only the first Tower run.
    if (this.mode === "tower") this.save.tutorials.chamber = true;
    this.forestSeeds.clear();
    // A run that earned its currency sends the player to spend it.
    if (this.slice.runCurrency > 0) this.save.treeNotices.inspiration = true;
    this.route = [];
    const tournament = this.tournamentRun;
    if (tournament) this.tournament.recordScore(tournament.id, tournamentScore(this.run));
    // A tournament run's cave gives way to the tier the player had selected.
    if (tournament && tournament.back.tier !== this.slice.tier) switchTier(this.slice, tournament.back.tier);
    this.newRun({ outside: true });
    if (tournament) this.switchMode(tournament.back.mode, true);
    this.auto = false;
    this.dropHandPlan();
    this.message = `${reason}${record ? " · a new record" : ""}${whole(gold) ? ` · ${whole(gold)} Gold kept` : ""}. ${this.rules.words.begin}`;
  }
  /** The hero fell in a fight: the run waits at 0 HP, the hand paused, for
   * the player to accept defeat. */
  private fallIn(enemy: Enemy) {
    this.run.player.hp = 0;
    this.fights.strikeDown();
    this.slice.fall = { by: this.enemyTitle(enemy) };
    this.route = [];
    this.auto = false;
    this.dropHandPlan();
    this.message = `Fallen in combat against ${this.enemyTitle(enemy)}.`;
  }
  /** Inside a run the hero is still standing in: not in the forest, not
   * fallen. */
  get playing() {
    return !this.run.outside && !this.fallen;
  }
  /** The tiles the Gems on the board lie on, which a Golden Scarab keeps off. */
  get gemTiles() {
    return this.gemFinder.gems;
  }
  /** Boost `id` gets more time (`start` adds it): ranks in training move
   * to the faster pace when it is Training Speed's. */
  boostStarting(id: BoostId, start: () => void) {
    if (id !== "training") return start();
    const before = this.training.pace;
    start();
    this.training.repace(before);
  }
  /** The hero fell in the fight just taken: the run waits at 0 HP, the hand
   * paused, until the player accepts defeat. */
  get fallen() {
    return !this.run.outside && this.run.player.hp <= 0;
  }
  /** A single orthogonal step while play is live. */
  private canStep(dx: number, dy: number) {
    return !this.busy && Math.abs(dx) + Math.abs(dy) === 1;
  }
  /** One step by (dx, dy); `regen` false for the tiles a Dash crosses after
   * its first step (past its first `dashRegenSteps`), so a dashed turn
   * regains HP once (and once more for each of those). The hand's turn says
   * how a card takes it (`card`). */
  move(dx: number, dy: number, force = true, regen = true, card: CardStep = {}) {
    if (!this.canStep(dx, dy)) return false;
    const p = this.run.player,
      dest = this.world.step(p.x, p.y, dx, dy);
    if (!dest) {
      this.reject(p.x, p.y, "That edge is closed.");
      return false;
    }
    const t = this.world.tile(dest.x, dest.y);
    // FAST ENEMY's First Strike: a Fast enemy may lose its first strike, by
    // the enemy tile's roll, so the hero strikes first (`met` fights it so).
    const firstStrike = t.kind === "enemy" && strikesFirst(t.enemy!) && this.tileRolls(dest.x, dest.y, FIRST_STRIKE_SALT, foeStat(this.powerBonus, t.enemy!, "FirstStrike"));
    let met: Tile = firstStrike ? { ...t, enemy: (({ fast: _, ...caught }) => caught)(t.enemy!) } : t;
    // The step is resolved once, before anything is taken, so a wall, lock,
    // impervious enemy, or (automation's) declined lethal fight never
    // damages the player, alters the enemy, or ends the run.
    const rules: StepRules = { ...this.stepRules, ...(regen ? {} : { regen: 0 }), ...(card.scale !== undefined && card.scale !== 1 ? { scale: card.scale } : {}) };
    // A fight is taken with a Dash Combo's ATK and Overseer's beams; previews and planners go without.
    const hero = t.kind === "enemy" ? this.fighterAt(dest) : p;
    // Soul Reaper's mark: the hero's first hit destroys it (an impervious enemy stays so).
    if (t.kind === "enemy" && this.doomedAt(dest.x, dest.y)) {
      const hit = heroHit(hero, met.enemy!);
      if (hit > 0) met = { ...met, enemy: { ...met.enemy!, hp: Math.min(met.enemy!.hp, hit) } };
    }
    const resolved = resolveStep(hero, met, rules);
    if (resolved.blocked) return this.rejectStep(resolved, t, dest.x, dest.y);
    // DOOR's Secret Knock: a door the hero can open may open for nothing;
    // KEY's Locksmith: a key may be two.
    const lucky = this.luckyStep(t, dest.x, dest.y);
    const outcome = lucky ? resolveStep(hero, met, { ...rules, ...lucky }) as StepEffect : resolved;
    if (!force && isLethal(outcome)) {
      this.feedback("Lethal encounter. Inspect the enemy before proceeding.");
      return false;
    }
    const step: TakenStep = { tile: t, outcome, dest, card };
    this.facing = { dx, dy };
    // ENEMY's Surprise Attack, and the enemy cards' covering the enemy, added
    // into one chance: the fight a Dash stopped before, by the enemy tile's roll.
    const dashed = this.dashedTo;
    this.dashedTo = null;
    const surprise = t.kind === "enemy" && !!dashed && dashed.x === p.x && dashed.y === p.y
      && this.tileRolls(dest.x, dest.y, SURPRISE_SALT, snap(this.powerBonus.surpriseAttack + foeStat(this.powerBonus, t.enemy!, "SurpriseAttack")));
    if (surprise) step.surprise = true;
    if (firstStrike) step.firstStrike = true;
    return t.kind === "enemy" ? this.fights.fight(step, met.enemy!, surprise) : this.take(step);
  }
  /** Takes a resolved step: in through its door or fight, then onto the tile. */
  private take(step: TakenStep, revived = 0) {
    if (!this.enter(step, revived)) {
      this.turnFrom = null;
      return false;
    }
    const notes = notesOf(this.run);
    if (notes) notes.steps++;
    this.land(step.tile, step.dest.x, step.dest.y, step.outcome, step.card.floorSkip);
    this.startSpeedLesson();
    // GEM's last step onto a Gem: a badge's Effective or Dampen scales what it pays.
    this.gemFinder.step(step.card.scale ?? 1);
    this.scarabFinder.step();
    if (!step.card.hold) this.endTurn();
    return true;
  }
  /** Commits a resolved step: stats, and the door or fight on the way in.
   * Returns false when the player fell. */
  private enter({ tile: t, outcome, dest, crits, killCrit, winged, sparked, miracled, tranced, received, surprise, firstStrike, played }: TakenStep, revived: number) {
    this.turnFrom ??= this.standing();
    // A door's Door Heal comes after its drain, which is shown as it was.
    const drained = snap(this.run.player.hp - outcome.player.hp + (t.kind === "door" ? outcome.healed : 0));
    this.applyStats(outcome.player);
    startRegrow(this.save, this.run, this.mode);
    if (t.kind === "door") this.finds.door(t, outcome, drained, dest);
    if (t.kind !== "enemy") return true;
    const extra = outcome.extraDamage ?? 0, p = this.run.player, openers = fightOpeners(p, t.enemy!, !!surprise, !!firstStrike);
    // The fight used up ATK UP's Power Strike.
    delete p.powerStrike;
    // Effective's added damage rises off the hero; Dampen's given back heals.
    if (extra > 0 && p.hp > 0) this.gain(p.x, p.y, `−${wholeChange(extra)} HP`, { heart: true }, undefined, "hit");
    else if (extra < 0) this.recordHeal(-extra);
    const angel = winged ? this.spendWings(dest) : [];
    if (sparked) this.spendSparks(sparked);
    // PALADIN's Miracle and BARBARIAN's Battle Trance, and the blows Berserker counts.
    const warded = this.settleWard(miracled ?? 0, !!tranced, received ?? 0);
    const won = this.winFight({ enemy: t.enemy!, damage: snap(outcome.combat!.damage + extra), at: dest, revived, scale: outcome.scale, instakill: instakill(outcome.combat!), crits, killCrit: !!killCrit, openers });
    const saved = [...warded, ...angel, ...(sparked ? [PHOENIX_SPARK] : [])];
    if (won && saved.length) this.message = [...saved, this.message].join(" · ");
    if (won) {
      this.turnFought = true;
      if (this.run.combo) this.run.combo = { next: this.run.combo.next + 1, idle: 0 };
      this.afterFight(played);
      // Each enemy strike that reached the hero poisons it, whatever it took.
      const hits = played ? played.hits : replies(outcome.combat!);
      this.poison(t.enemy, hits);
      this.ensnare(t.enemy, hits);
      this.springRicochet(dest);
    }
    return won;
  }
  /** Ricochet Shot off the fight just won at `at` (arcana.md), before the hero
   * steps onto its tile: pays what it fells and keeps its shots for the turn's end. */
  private springRicochet(at: { x: number; y: number }) {
    const beams = this.arcana.beams;
    const out = fightRicochet({ board: this.world, wrap: this.wrap, hero: this.striker, seed: this.run.seed, ricochet: this.arcana.ricochet(), ...(beams ? { beams } : {}) }, at, this.mode === "tower" ? this.run.height + 1 : 0);
    this.sprung.push(...out.shots);
    for (const { enemy, at: fell, instakill, crits } of out.kills)
      this.message = [`Ricochet · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, fell, 1, instakill, crits)].join(" · ");
  }
  /** Angel Wings raised the hero: its charge is spent for the run, and
   * Avenging Angel smites every enemy of the ranks its research has
   * learned left on the hero's floor (but the one fought at `fighting`,
   * which its fight settles), each paid as a kill, slashed and gone in a
   * poof. Returns the status line's words for it. */
  private spendWings(fighting?: { x: number; y: number }) {
    this.run.wingsSpentAt = this.wingsFloor;
    // Angelic Guard: invincible for its turns; Divine Favor's shield stands, its regrow over.
    const tree = this.powerBonus, p0 = this.run.player;
    if (tree.wingsGuard > 0) this.guardFor(tree.wingsGuard);
    if (tree.wingsShield > 0 && (p0.shield ?? 0) > 0) delete this.run.shieldRegrow;
    // BARBARIAN's Funeral Pyre: Berserker's cap soars for its turns.
    if (tree.funeralPyre > 0 && this.held.includes("barbarian")) {
      this.run.pyre = PYRE_TURNS;
      this.syncClassHero();
    }
    const level = researched(this.save.archives, "avengingAngel"), p = this.run.player, now = performance.now();
    let smote = 0;
    if (level) for (const at of this.world.floorEnemies?.(p.x, p.y) ?? []) {
      if (fighting && at.x === fighting.x && at.y === fighting.y) continue;
      const t = this.world.tile(at.x, at.y), enemy = t.kind === "enemy" ? t.enemy : t.flyer;
      if (!enemy || !smites(level, enemy)) continue;
      this.world.clear(at.x, at.y);
      this.finds.kill(enemy, at, 1, false);
      this.smitten.push({ ...at, enemy, at: now });
      smote++;
    }
    return ["Angel Wings", ...(tree.wingsGuard > 0 ? [`invincible for ${tree.wingsGuard} turns`] : []), ...(smote ? [`Avenging Angel · ${smote} ${smote === 1 ? "enemy" : "enemies"} smitten`] : [])];
  }
  /** Phoenix Spark shrugged off `n` hits that would have felled the hero:
   * its charges are spent for the run. */
  private spendSparks(n: number) {
    this.run.sparksUsed = (this.run.sparksUsed ?? 0) + n;
  }
  /** Where the hero stands now, and on which floor. */
  private standing() {
    const p = this.run.player;
    return { x: p.x, y: p.y, height: this.run.height };
  }
  /** Disembark just beyond the dock, allowing the next dock tap to board again. */
  returnFromTrials() {
    this.auto = false;
    this.cancelRoute();
    if (this.atLake) {
      Object.assign(this.run.player, { x: 14, y: 7 });
      this.facing = { dx: 1, dy: 0 };
      this.message = "Back at the docks.";
    }
  }
  /** Moves the player onto the tile and applies what standing there does. */
  private land(t: Tile, x: number, y: number, outcome: StepEffect, floorSkip = false) {
    const p = this.run.player;
    const previousX = p.x, previousY = p.y;
    p.x = x;
    p.y = y;
    this.handRules.unmark(x, y);
    // Walking into a torch destroys it immediately: light, collision and
    // sprite all disappear the same frame since rendering only ever draws
    // active torches from this same list.
    const torch = this.world.breakTorchAt?.(x, y);
    if (this.run.outside) {
      if (t.kind === "stairs") this.throughEntrance();
      else if (this.world instanceof OutsideWorld && this.world.isProvingGrounds(x, y)) {
        this.auto = false;
        this.cancelRoute();
        this.provingGroundsRequested = true;
      }
      else if (this.atLake && onDock(x, y) && !onDock(previousX, previousY)) {
        this.auto = false;
        this.cancelRoute();
        this.message = FISHERMAN_DIALOGUE;
        this.fishermanRequested = true;
      }
      else if (this.world instanceof OutsideWorld && this.world.atExit(x, y)) this.swapForest();
      else if (this.mode === "tower" && this.world instanceof OutsideWorld) {
        if (x === 0 && x < previousX) this.travelForest(-1, y);
        else if (x === this.world.width - 1 && x > previousX) this.travelForest(1, y);
      }
      return;
    }
    if (torch) this.putOutTorch(x, y);
    if (this.atPortal(x, y) && (this.portalBound || this.inDivineRoom)) return this.enterPortal();
    if (t.kind === "reward" && this.inDivineRoom) return this.openDivineChest(x, y);
    if (t.kind === "reward") {
      this.cue("chestCreak");
      this.run.changes[`${x},${y}`] = { kind: "openedChest", tier: t.tier };
      this.openAreaChest(t.tier);
      return;
    }
    this.finds.pickup(t, x, y, outcome);
    const heard = pickupCue(t);
    if (heard) this.cue(heard);
    this.pickedUp(t);
    this.consumeTile(t, x, y);
    if (t.kind === "attack") this.chargePowerStrike(x, y);
    if (t.kind === "door") this.doorOpened(x, y, t, !!outcome.free);
    if (t.kind === "key") this.keyChest(x, y, t.color!);
    if (t.kind === "key") this.masterKey(x, y, t.color!);
    if (t.kind !== "stairs") this.callGreaterBoss();
    this.afterStep(t, x, y, floorSkip);
  }
  /** A Tower floor's secret: with every torch on it out, a Greater Boss
   * appears on the open floor nearest the stairs, once a floor a run. It is
   * checked on every step. */
  private callGreaterBoss() {
    const world = this.world;
    if (this.mode !== "tower" || !(world instanceof RoomWorld)) return;
    const run = this.towerRun;
    if (!callsGreaterBoss(world, run.summoned)) return;
    const at = greaterBossSpot(world, [run.player, ...this.gemFinder.gems, ...this.scarabFinder.scarabs]);
    if (!at) return;
    run.summoned = [...(run.summoned ?? []), world.room];
    this.spawnEnemy(at, greaterBoss(world));
    this.summoned = { ...at, at: performance.now() };
  }
  /** Puts `tile`'s enemy on the floor at `at` mid-run, numbered among the
   * run's spawns (`run.spawns`), so its kill pays its own loot and counts
   * toward missions even where an enemy already fell (`RunPurse.killKey`).
   * Every enemy made during a run, rather than with its floor, comes here. */
  private spawnEnemy(at: { x: number; y: number }, tile: Tile) {
    const spawn = this.run.spawns ?? 0;
    this.run.spawns = spawn + 1;
    this.run.changes[`${at.x},${at.y}`] = { ...tile, enemy: { ...tile.enemy!, spawn } };
  }
  /** Mode-specific progress once the player stands on the new tile,
   * stepped onto from `from`; `floorSkip` as `advanceTowerRoom` takes it. */
  private afterStep(t: Tile, x: number, y: number, floorSkip = false) {
    if (this.mode === "delve") this.afterDelveStep(t, x, y);
    else if (t.kind === "stairs") this.advanceTowerRoom(floorSkip);
  }
  private rejectStep(outcome: StepBlocked, t: Tile, x: number, y: number): false {
    if (outcome.blocked === "wall") this.reject(x, y, "A wall blocks the way.");
    else if (outcome.blocked === "locked") this.reject(x, y, doorBlockedMessage(t));
    else {
      this.reject(x, y, `Impervious: needs ${outcome.combat.requiredAttack} more ATK`);
    }
    return false;
  }
  /** Copies resolved stats onto the live player, keeping its object identity. */
  private applyStats(next: Player) {
    const p = this.run.player;
    p.hp = next.hp;
    p.attack = next.attack;
    p.defense = next.defense;
    if (next.shield !== undefined) p.shield = next.shield;
    if (next.food !== undefined) p.food = next.food;
    Object.assign(p.keys, next.keys);
  }
  /** Marks the Tower area as no longer mastered; the Delve has no areas. */
  private markDamaged() {
    if (this.mode === "tower") this.towerRun.damaged = true;
  }
  /** Settles a fight whose damage is already applied. Returns false when
   * the player fell. */
  private winFight(fight: FightEnd) {
    const { enemy, at } = fight;
    if (fight.damage > 0) this.markDamaged();
    if (fight.damage > 0) this.events.hurt(this.mode, this.run.seed);
    if (this.run.player.hp <= 0) {
      this.fallIn(enemy);
      return false;
    }
    this.message = [fightText(fight, this.save.settings.legacyEnemies), ...this.finds.kill(enemy, at, fight.scale ?? 1, !!fight.instakill, fight.crits, !!fight.killCrit)].join(" · ");
    return true;
  }
  /** The end of a turn inside a run (a step, or a whole dash): its shots
   * play out over it as the hero walks its step (volley.ts): the Archer,
   * its arrow ready, shoots the closest enemy in its range, and each Ranged
   * enemy whose cooldown is ready shoots the hero once it is within reach,
   * in the order they fire. Nothing before the third tier unless the hero
   * is an Archer; a turn that climbs to another floor leaves its shooters
   * behind. */
  private endTurn() {
    const from = this.turnFrom, counts = !!from && !this.run.outside && !this.fallen;
    this.endingFrom = from;
    this.playTurn();
    // However the turn ended, the familiars move on last, so all of it read them where they began it.
    if (counts) this.endFamiliars();
    this.endingFrom = null;
  }
  /** A turn's end, all but the familiars moving on. */
  private playTurn() {
    const from = this.turnFrom, sprung = this.sprung;
    this.turnFrom = null;
    this.sprung = [];
    const archer = this.isArcher, fought = this.turnFought, dashed = this.turnDashed;
    this.turnFought = this.turnDashed = false;
    if (!from || this.run.outside || this.fallen) return;
    this.comboTurn(fought, dashed);
    this.tickBoosts();
    this.tickVenom();
    this.tickSnares();
    this.tickTaps();
    this.tickCrystals();
    syncShield(this.save, this.run, this.mode);
    if (tickRegrow(this.run)) this.shieldFormedAt = performance.now();
    const beams = this.arcana.beams;
    const fired = this.arcana.turn();
    const p = this.run.player, sameFloor = this.mode !== "tower" || from.height === this.run.height;
    const at = performance.now(), ms = Math.min(TURN_MS, 800 / Math.max(1, this.stepsPerSecond));
    this.turnClock = { at, ms };
    // The board walks a single step at an even pace; anything else it snaps.
    this.turnShown = sameFloor && Math.abs(p.x - from.x) + Math.abs(p.y - from.y) === 1 ? { at, ms, from: { x: from.x, y: from.y }, to: { x: p.x, y: p.y } } : null;
    this.lifespringTurn(at);
    this.arcana.timeDilationTurn();
    this.arcana.phantasmTurn();
    this.arcana.frostTurn();
    this.voidwellTurn();
    const scorched = this.familiarsTurn(beams, at, sameFloor ? from : p);
    const dilation = this.dilation, frost = this.frostArea;
    // Thunderbolt and Overseer Zap strike first, so what they fell shoots no more this turn, then the ghosts along the hero's step.
    const struck = [...scorched, ...(sameFloor ? sprung : []), ...this.strikeBolts(fired, beams, sameFloor ? from : undefined), ...this.strikeZap(beams, sameFloor ? from : undefined), ...this.strikeGhosts(beams, at, ms, sameFloor ? from : undefined)];
    if ((this.tier < 3 && !archer) || !sameFloor) {
      this.showVolley(struck, at, ms);
      if (sameFloor) this.showVolley(this.crownGhosts(beams), at, ms, true);
      this.wearStuns();
      this.showVolley(this.lifespringContact(), at, ms, true);
      this.showVolley(this.decayNecro(beams), at, ms, true);
      this.showVolley(this.burnTurn(beams), at, ms, true);
      this.showVolley(this.voidwellStrike(), at, ms, true);
      return;
    }
    // What the hero's step brought into range meets the field before any arrow.
    const met = this.lifespringContact(from, 1);
    const v = this.run.volleys ?? { turn: 0 }, retribution = { pool: this.run.gear?.retribution ?? 0 };
    const out = volleyTurn({ board: this.world, wrap: this.wrap, floorOf: (x, y) => this.floorOf(x, y), from, seed: this.run.seed,
      volleys: { ...v, turn: v.turn + 1 }, sparks: this.wingsReady ? 0 : this.sparksLeft, assassinCut: this.assassinCut, ...this.archerTurn, archer, ricochet: this.arcana.ricochet(), ...(beams ? { beams } : {}), ...(dilation ? { dilation } : {}), ...(frost ? { frost } : {}), ...this.volleyPowers(retribution) });
    this.run.volleys = out.volleys;
    // Charged Quiver's arrow has flown.
    if (out.quivered) delete this.run.quiver;
    // Mirror Vault: what the arrows spent of Retribution goes, the shots' damage comes in, multiplied.
    const mirror = powerOf(this.worn, "mirrorVault", "factor");
    if (mirror) {
      const taken = out.shots.reduce((n, s) => (s.by === "enemy" ? snap(n + s.damage + (s.shielded ?? 0)) : n), 0);
      this.setGearRun("retribution", snap(retribution.pool + taken * mirror) || undefined);
    }
    p.hp = out.hp;
    if (out.shield !== undefined) p.shield = out.shield;
    startRegrow(this.save, this.run, this.mode);
    // A Venomous shooter's shots poison the hero as they land, as its strikes do.
    for (const s of out.shots) {
      if (s.by !== "enemy" || s.sparked || out.fell) continue;
      const t = this.world.tile(s.from.x, s.from.y), shooter = t.kind === "enemy" ? t.enemy : t.flyer, lands = landsAt({ at, ms, shots: out.shots }, s);
      this.poison(shooter, 1, lands);
      this.ensnare(shooter, 1, lands);
    }
    if (out.hurt) {
      this.markDamaged();
      this.events.hurt(this.mode, this.run.seed);
      const taken = out.shots.reduce((sum, s) => (s.by === "enemy" ? snap(sum + s.damage) : sum), 0);
      if (!out.fell) this.message = `Shot · −${wholeChange(taken)} HP`;
    }
    for (const { enemy, at, instakill, crits, thorns, ricochet } of out.kills)
      this.message = [`${thorns ? "Thorns" : ricochet ? "Ricochet" : "Arrow"} · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, at, 1, instakill, crits ? 1 : 0)].join(" · ");
    this.showVolley([...struck, ...met, ...out.shots], at, ms);
    // Phoenix Spark shrugged off the shots that would have felled the hero.
    if (out.sparked) {
      this.spendSparks(out.sparked);
      this.fights.spark();
      this.message = [PHOENIX_SPARK, this.message].join(" · ");
    }
    // PALADIN's Miracle and BARBARIAN's Battle Trance shrugged off the shots that would have felled the hero.
    const warded = this.settleWard(out.miracled ?? 0, !!out.tranced, out.received ?? 0);
    if (warded.length) {
      this.fights.spark();
      this.message = [...warded, this.message].join(" · ");
    }
    // Angel Wings raises the hero from a shot that would fell it, as from a strike.
    if (out.fell && this.wingsReady) {
      const wings = this.wingsFor(out.fell)!;
      p.hp = wings.heal;
      if (wings.shield !== undefined && wings.shield > (p.shield ?? 0)) p.shield = wings.shield;
      this.fights.raise();
      this.message = this.spendWings().join(" · ");
    } else if (out.fell) {
      this.fallIn(out.fell);
      this.message = `Shot down by ${this.enemyTitle(out.fell)}.`;
      return;
    }
    // Then the Aggroed enemies close in (enemies/flying.ts), their cooldowns with them.
    const moved = aggroTurn({ board: this.world, changes: this.run.changes, hero: p, floorOf: (x, y) => this.floorOf(x, y), lit: litTorches(this.world), foes: this.run.volleys.foes, ...(dilation || frost || this.save.familiars.slime || powerOf(this.worn, "amberPrison", "perHit") || this.quicksilver ? { slowAt: (x: number, y: number) => { const foe = foeOn(this.world.tile(x, y)); return togetherSlow(togetherSlow(this.slowdownAt({ x, y }), foe?.amber ?? 0), foe?.linger ?? 0); } } : {}), stunnedAt: (x: number, y: number) => { const foe = foeOn(this.world.tile(x, y)); return !!foe && isStunned(foe); } });
    if (moved.steps.length) {
      // An enemy lit this turn may have stepped: it still first ticks the next.
      for (const { from: was, to } of moved.steps) if (this.lit.delete(point(was.x, was.y))) this.lit.add(point(to.x, to.y));
      if (moved.foes && Object.keys(moved.foes).length) this.run.volleys.foes = moved.foes;
      else delete this.run.volleys.foes;
    }
    // The enemies stunned have sat out this turn: each stun a turn shorter.
    this.wearStuns();
    this.showVolley(this.crownGhosts(beams), at, ms, true);
    // What stepped up to the ring meets it now, the hero's step over.
    this.showVolley(this.strikeGhosts(beams, at, ms, undefined, TURN_TICKS), at, ms, true);
    this.showVolley(this.lifespringContact(), at, ms, true);
    this.showVolley(this.decayNecro(beams), at, ms, true);
    this.showVolley(this.burnTurn(beams), at, ms, true);
    this.showVolley(this.voidwellStrike(), at, ms, true);
  }
  /** The room the familiars move round (docs/agents/familiars.md): a Tower
   * floor's, or in the Delve one of its size round the hero, as the turn began. */
  get familiarRoom(): Room {
    const at = this.mode === "tower" ? ROOM_MIDDLE : this.endingFrom ?? this.turnFrom ?? this.run.player;
    return { middle: { x: at.x, y: at.y }, wrap: this.wrap, seed: this.run.seed };
  }
  /** The familiars' turn before anything strikes: their cooldowns, then what
   * they set off where they began it, the Slime before the Dragon. Pays what
   * the Dragon fells and returns its shots. */
  private familiarsTurn(beams: Beams | undefined, at: number, from: { x: number; y: number }): Shot[] {
    this.lit.clear();
    const working = this.familiars.working;
    if (!working) return [];
    const casts = this.run.familiars?.wolf?.casts ?? 0;
    const bursts = stepFamiliars((this.run.familiars ??= {}), working, this.familiarRoom), shots: Shot[] = [];
    // The Wolf sets off on its charge.
    if ((this.run.familiars.wolf?.casts ?? 0) > casts) this.cue("wolfCharge");
    if (!bursts.length) return shots;
    this.familiarFx = { bursts, at };
    for (const burst of bursts) {
      if (burst.id === "slime") {
        slimeStrike(this.world, burst, working.slime!);
        continue;
      }
      const out = dragonStrike({ board: this.world, wrap: this.wrap, hero: this.striker, ...(beams ? { beams } : {}) }, burst, this.dragonDamage(working.dragon!.damage), from);
      shots.push(...out.shots);
      this.lit = out.lit;
      for (const { enemy, at: tile } of out.kills) this.message = [`Fire Dragon · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, tile, 1, false, 0)].join(" · ");
    }
    return shots;
  }
  /** What the Dragon multiplies the hero's ATK by: its Damage (in tenths) as
   * Arcanum Damage is worked out, the crits averaged past DEF (`striker`). */
  private dragonDamage(tenths: number) {
    return arcanumBoost(tenths / 10);
  }
  /** The burns as the turn ends, while the Dragon is on: pays what they fell and returns their shots. */
  private burnTurn(beams: Beams | undefined): Shot[] {
    const dragon = this.familiars.stats("dragon");
    if (!dragon) return [];
    const out = burnTicks({ board: this.world, wrap: this.wrap, hero: this.striker, ...(beams ? { beams } : {}) }, this.run.changes, this.dragonDamage(dragon.damage), this.lit);
    for (const { enemy, at } of out.kills) this.message = [`Burn · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, at, 1, false, 0)].join(" · ");
    return out.shots;
  }
  /** What the board reads enemies through (familiars/marks.ts). Asked for
   * every enemy tile read, so it reads no research. */
  private get familiarSight(): FamiliarSight | undefined {
    const { dragon, slime, wolf } = this.save.familiars, run = this.run;
    if ((!dragon && !slime && !wolf) || run.outside) return undefined;
    const burning = dragon && this.familiars.stats("dragon"), planted = wolf && run.familiars?.wolf?.left ? this.familiars.stats("wolf") : undefined;
    return {
      ...(burning ? { cut: burning.reduction } : {}),
      ...(slime && !slime.off ? { lingers: true } : {}),
      ...(planted ? { tag: wolfArea(run.familiars, { wolf: planted, wisp: this.familiars.stats("wisp") }, this.familiarRoom) } : {}),
    };
  }
  /** What the Golden Falcon multiplies the Gold of a kill at `at` by: its
   * Bonus, and the Wisp's on it, while its effect stands and `at` lies in its
   * range as the turn began, however the enemy fell; else 1. */
  falconGold(at: { x: number; y: number }) {
    const run = this.run.familiars, falcon = run?.falcon?.left ? this.familiars.stats("falcon") : undefined;
    if (!falcon) return 1;
    const area = falconArea(run, { falcon, wisp: this.familiars.stats("wisp") }, this.familiarRoom);
    return area && inArea(area, at.x, at.y) ? area.factor : 1;
  }
  /** What the board draws of familiars: those hatched and on, in a run; asked
   * each frame, so it reads no research. */
  get familiarView(): FamiliarView | undefined {
    if (this.run.outside) return undefined;
    let values: Record<string, object> | null = null;
    for (const id of FAMILIAR_IDS) {
      const stats = this.familiars.stats(id);
      if (stats) (values ??= {})[id] = stats;
    }
    if (!values) return undefined;
    return { run: this.run.familiars ?? {}, values: values as FamiliarView["values"], room: this.familiarRoom, fx: this.familiarFx, clock: this.turnClock };
  }
  /** The familiars' turn over: each moves on, its effect a turn shorter. */
  private endFamiliars() {
    const working = this.familiars.working;
    if (working && this.run.familiars) endFamiliarsTurn(this.run.familiars, working);
  }
  /** Lifespring's turn, before anything strikes (arcana.md): its cooldown, and an
   * Effect Wave hitting every enemy of the floor at once, or its field forming. */
  private lifespringTurn(at: number) {
    const step = this.arcana.lifespringTurn(), p = this.run.player;
    if (step?.wave) {
      const broke = this.arcana.lifespringRule()!.effects.defense;
      for (const { x, y } of this.world.floorEnemies?.(p.x, p.y) ?? []) this.world.markSpring?.(x, y, 1, broke);
      this.springFx.waves = [...this.springFx.waves.slice(-3), at];
    }
    if (step?.formed) this.springFx.formedAt = at;
  }
  /** How far Lifespring's field reaches, in hundredths of a tile: the hero's shot
   * range, Attack Range's first rank until the Archer's training raises it. */
  get lifespringReach() {
    return arrowRange(trainedAmount(this.trainingNow, "attackRange"), this.handShot.range);
  }
  /** Time Dilation's field while one stands: the percent it slows what is in it
   * by, and its reach in hundredths of a tile, which is the hero's shot range. */
  get dilation() {
    const rule = this.arcana.timeDilationRule();
    return rule && this.run.timeDilation?.left ? { slow: rule.slow, reach: fieldReach(this.lifespringReach, rule.effects) } : undefined;
  }
  /** Necrotic Frost's fields as they lie from the hero, while any stands and it is on. */
  get frostArea() {
    const rule = this.arcana.frostRule(), fields = this.run.necroticFrost?.fields;
    return rule && fields?.length ? frostArea(fields, rule.effects) : undefined;
  }
  /** The percent the fields slow what stands at `at` by, and ROGUE's Quicksilver beside them for its shots and steps (`quick`), not its strikes. */
  private slowdownAt(at: { x: number; y: number }, quick = true) {
    const field = this.dilation, frost = this.frostArea, p = this.run.player, dx = shortWay(at.x - p.x, this.wrap), dy = at.y - p.y;
    const fields = togetherSlow(field && inShotRange(dx, dy, field.reach) ? field.slow : 0, frost ? frostSlowAt(frost, dx, dy) : 0);
    // ROGUE's Quicksilver slows every enemy, wherever it stands.
    return quick && this.quicksilver ? togetherSlow(fields, this.quicksilver) : fields;
  }
  /** ROGUE's Quicksilver: the percent it slows enemies' shots and steps by, inside a run; 0 without it. */
  get quicksilver() {
    return this.run.outside || !this.held.includes("rogue") ? 0 : Math.min(90, this.powerBonus.quicksilver);
  }
  /** The class cards' part of a turn's volley: the ward, Quicksilver and Holy Ground. */
  /** The Archer's own part of a turn's volley (`VolleyTurn`): the hero as it
   * strikes, whether it is an Archer, the ranks and research its arrows read,
   * the cards' crits and Shot bonuses, Charged Quiver loaded, and the class
   * cards' ward, Quicksilver and Holy Ground. A Proving Grounds attempt's
   * arrows read it too (`TrialSession.volley`). */
  get archerTurn() {
    return { hero: this.striker, archer: this.isArcher, ranks: { ...this.trainingNow, archives: this.save.archives }, cardCrit: this.cardCrit, handShot: this.handShot,
      ...(this.run.quiver ? { quiver: { bonus: quiverBonus(this.run.handLevels?.archer ?? 0) } } : {}), ...this.classVolley };
  }
  private get classVolley() {
    const ward = this.ward, quicksilver = this.quicksilver, holyPierce = this.holyPierce;
    return { ...(ward ? { ward } : {}), ...(quicksilver ? { quicksilver } : {}), ...(holyPierce ? { holyPierce } : {}) };
  }
  /** Voidwell's turn (arcana.md): its vortex's turns and its cooldown, opening a new one out on the floor. */
  /** Phantasm Stun's countdown, once the stunned enemies have sat out a turn: each stun on
   * the run's tiles a turn shorter, gone at none. One set after this, as the turn ends,
   * holds its enemy through the whole of its next turn. */
  private wearStuns() {
    const changes = this.run.changes;
    // Linger first, so the turn a stun ends on uses up none of it.
    if (this.familiars.isOn("slime"))
      for (const k of Object.keys(changes)) {
        if (!changes[k]!.linger) continue;
        const [x, y] = k.split(",").map(Number) as [number, number], foe = foeOn(this.world.tile(x, y));
        if (!foe || !isStunned(foe)) changes[k] = lingerWorn(changes[k]!);
      }
    for (const k of Object.keys(changes)) if (changes[k]!.stun) changes[k] = stunWorn(changes[k]!);
  }
  private voidwellTurn() {
    const rule = this.arcana.voidwellRule(), p = this.run.player;
    if (!rule) return;
    stepVoidwell((this.run.voidwell ??= {}), rule, (cast) => placeVortices({
      hero: p, distance: this.lifespringReach / 100, radius: rule.radius, roll: voidwellRoll(this.run.seed, cast), twin: rule.twin,
      bounds: this.world.floorBounds?.(p.x, p.y) ?? { left: p.x, right: p.x, bottom: p.y, top: p.y },
    }));
  }
  /** Voidwell's vortex while one stands and it is on, on whatever floor the hero has reached. */
  get vortex(): VortexZone | undefined {
    const v = this.run.voidwell?.vortex;
    if (!v) return undefined;
    const rule = this.arcana.voidwellRule();
    if (!rule) return undefined;
    return { x: v.x, y: v.y, radius: rule.radius, wrap: this.wrap, ...(v.twin ? { twin: v.twin } : {}) };
  }
  /** Voidwell Damage as the turn ends (arcana.md), read from the Archives as it strikes,
   * so a level finished mid-run counts at once: pays what it fells and returns its shots. */
  private voidwellStrike() {
    const zone = this.vortex, rate = researched(this.save.archives, "voidwellDamage");
    if (!zone || !rate) return [];
    const out = voidwellDamage({ board: this.world, wrap: this.wrap }, zone, rate);
    for (const { enemy, at: tile } of out.kills) this.message = [`Voidwell · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, tile, 1, false, 0)].join(" · ");
    return out.shots;
  }
  /** What Voidwell Gold Bonus multiplies the Gold of a kill at `at` by: its research's
   * factor while `at` lies in a vortex, however the enemy was killed, bosses
   * included, else 1. Read when the kill is paid. */
  voidwellGold(at: { x: number; y: number }) {
    const tenths = researched(this.save.archives, "voidwellGold"), zone = tenths === 10 ? undefined : this.vortex;
    return zone && inVortex(zone, at.x, at.y) ? tenths / 10 : 1;
  }
  /** Necrotic Frost's decay as the turn ends (arcana.md): pays what it fells and returns its shots. */
  private decayNecro(beams: Beams | undefined) {
    const rule = this.arcana.frostRule();
    if (!rule) return [];
    const out = necroDecay({ board: this.world, wrap: this.wrap, hero: this.striker, changes: this.run.changes, ...(beams ? { beams } : {}) }, rule.boost, this.frostArea, rule.freeze && { ...rule.freeze, roll: this.rng });
    for (const { enemy, at: tile } of out.kills) this.message = [`Necrotic Frost · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, tile, 1, false, 0)].join(" · ");
    return out.shots;
  }
  /** Lifespring's field as the board shows it, while it is on and its pool holds. */
  get lifespringField() {
    const field = this.arcana.lifespringField;
    return field && { ...field, reach: this.lifespringReach };
  }
  /** Lifespring's field: at the end of the turn, once every shot has flown and
   * every enemy has stepped, all it touches; before the arrows (`entered`, the
   * tile the hero stepped from; `tick`), only what the step brought into range.
   * It pays from the pool, and its kills pay; returns its shots to show. */
  private lifespringContact(entered?: { x: number; y: number }, tick?: number) {
    const s = this.run.lifespring;
    if (!s?.pool || !this.arcana.lifespringRule()) return [];
    const out = lifespringContact({ board: this.world, wrap: this.wrap, hero: this.striker }, s.pool, this.lifespringReach, (waves) => this.arcana.lifespringRate(waves), entered, tick);
    if (out.pool) s.pool = out.pool;
    else delete s.pool;
    for (const { enemy, at: tile } of out.kills) this.message = [`Lifespring · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, tile, 1, false, 0)].join(" · ");
    return out.shots;
  }
  /** Phantasm's ghosts as the board shows them, while any are out and it is on. */
  get phantasms() {
    const rule = this.arcana.phantasmRule(), s = this.run.phantasm;
    if (!rule || !(s?.ghosts?.length || s?.outer?.length)) return undefined;
    return { ghosts: s.ghosts ?? [], ring: s.ring ?? s.ghosts?.length ?? 1, turns: s.turns ?? 1, spin: rule.spin, ...(s.outer ? { outer: s.outer } : {}) };
  }
  /** Phantasm's ghosts on what they touch from tick `first` (arcana.md), the hero
   * walking from `from`: pays what they fell and returns their shots. */
  private strikeGhosts(beams: Beams | undefined, at: number, ms: number, from: { x: number; y: number } | undefined, first?: number) {
    const rule = this.arcana.phantasmRule(), s = this.run.phantasm;
    if (!rule || !(s?.ghosts?.length || s?.outer?.length)) return [];
    const out = ghostStrikes({ board: this.world, wrap: this.wrap, hero: this.striker, ...(from ? { from } : {}), ...(beams ? { beams } : {}) }, rule, s, first);
    for (const { enemy, at: tile } of out.kills) this.message = [`Phantasm · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, tile, 1, false, 0)].join(" · ");
    if (out.struck.length) this.ghostFx = [...this.ghostFx.slice(-11), ...out.struck.map((g) => ({ ...g, at: at + (ms * g.tick) / TURN_TICKS }))];
    return out.shots;
  }
  /** Thunderbolt's bolts of this turn (arcana.md), `fired` being the cooldowns
   * that just ran out: pays what they fell and returns their shots. */
  /** Overseer Zap's turn: its cooldown on, and its bolt once ready, if an enemy stands in the beams. */
  private strikeZap(beams: Beams | undefined, from: { x: number; y: number } | undefined) {
    const rule = this.arcana.chargeZap();
    if (!rule) return [];
    const out = overseerZap({ board: this.world, wrap: this.wrap, hero: this.striker, ...(from ? { from } : {}), seed: this.run.seed, ...(beams ? { beams } : {}) }, rule);
    this.arcana.settleZap(out.shots.length > 0);
    for (const { enemy, at, instakill, crits } of out.kills)
      this.message = [`Overseer Zap · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, at, 1, instakill, crits)].join(" · ");
    return out.shots;
  }
  private strikeBolts(fired: readonly ArcanumId[], beams: Beams | undefined, from: { x: number; y: number } | undefined) {
    const rule = this.arcana.chargeBolts(fired);
    if (!rule) return [];
    const out = thunderbolts({ board: this.world, wrap: this.wrap, hero: this.striker, ...(from ? { from } : {}), seed: this.run.seed, ...(beams ? { beams } : {}) }, rule);
    this.arcana.settleBolts(out.left);
    for (const { enemy, at, instakill, crits } of out.kills)
      this.message = [`Thunderbolt · ${this.enemyTitle(enemy)} defeated`, ...this.finds.kill(enemy, at, 1, instakill, crits)].join(" · ");
    return out.shots;
  }
  /** What the hand gives the Archer's arrows (`VolleyTurn.handShot`): the
   * cards' Shot ATK, Attack Speed and boss bonus (`handBonus`), each with
   * the card trees' added, and the trees' Range and Charge Shot, the enemy
   * cards' Charge Shot by card. */
  private get handShot(): NonNullable<VolleyTurn["handShot"]> {
    const shot = this.handBonus.shot, tree = this.powerBonus, foeCharge = foeStats(tree, "ChargeShot");
    return { attack: snap(shot.attack + tree.shotAttack), speed: snap(shot.speed + tree.shotSpeed), boss: snap(shot.boss + tree.bossShotAttack),
      ...(tree.shotRange ? { range: tree.shotRange } : {}), ...(tree.chargeShot ? { charge: tree.chargeShot } : {}), ...(Object.keys(foeCharge).length ? { foeCharge } : {}) };
  }
  /** Board columns wrap in the Delve. */
  private get wrap() {
    return this.mode === "delve" ? this.world.width : 0;
  }
  /** The equivalent floor (from 1) an enemy at (x, y) stands on, as its rolls read it. */
  private floorOf(x: number, y: number) {
    const world = this.world;
    return world instanceof World ? Math.floor(world.depth(x, y) / 10) + 1 : this.run.height + 1;
  }
  /** The board flies the turn's shots, each leaving as far into the turn
   * shown from `at` for `ms` as it fired; those the Toggles hide don't show.
   * `more`: they join what this turn already shows. */
  private showVolley(all: Shot[], at: number, ms: number, more = false) {
    const { ricochetAnimation, thunderboltAnimation, lifespringDamage, phantasmDamage, necroDamage, voidwellDamage, dragonDamage } = this.save.settings;
    const shots = all.filter((s) => (!s.ricochet || ricochetAnimation) && (!s.thunderbolt || thunderboltAnimation) && (!s.lifespring || lifespringDamage) && (!s.phantasm || phantasmDamage) && (!s.necro || necroDamage) && (!s.voidwell || voidwellDamage) && (!s.familiar || dragonDamage));
    if (!shots.length) return;
    this.volley = { at, ms, shots: more && this.volley?.at === at ? [...this.volley.shots, ...shots] : shots };
    const broke = shots.find((s) => s.shieldBroke);
    if (broke) this.fights.shieldBrokeAt = landsAt(this.volley, broke);
  }
  /** A desk's command counted toward the missions (Training, badges), and
   * the Event's alike. */
  missionDone(type: MissionType, amount: number) {
    this.missions.record(type, amount);
    if (type === "train") this.events.record("training", amount);
    if (type === "badge") this.events.record("badges", amount);
  }
  /** A desk's command counted toward the Event's missions alone (Gems,
   * Equipment pulls and merges). */
  eventDone(type: EventMissionType, amount: number) {
    this.events.record(type, amount);
  }
  /** The Gold killing the enemy at (x, y) would bank now (`instakill`:
   * the hero's first strike ending it), or 0 once its tile is looted. */
  enemyGold(x: number, y: number, instakill = false) {
    const e = foeOn(this.world.tile(x, y));
    return e ? this.purse.killGoldPreview(e, x, y, instakill, snap(this.spotlightGold({ x, y }) * this.voidwellGold({ x, y }) * this.falconGold({ x, y }))) : 0;
  }
  /** What the floor the hero stands on can roll (`enemies/odds.ts`): each
   * strength's chance, stats and Gold, and each trait's chance, for the
   * enemy stats box; null in the forest. */
  get enemyOdds() {
    const world = this.world, p = this.run.player;
    if (this.run.outside || !world.typicalEnemy) return null;
    const floor = this.floorOf(p.x, p.y) - 1, depth = floor * STEPS_PER_FLOOR[this.mode], purse = this.purse;
    const greaterBoss = this.mode === "tower" && !!this.towerRun.summoned?.includes(this.run.height);
    const source: OddsSource = { tier: this.tier, floor, enemy: (s) => world.typicalEnemy!(depth, s), gold: (e) => purse.killGoldOf(e), greaterBoss };
    return { floor, strengths: strengthOdds(source), traits: traitOdds(this.tier, floor) };
  }
  /** The Gold opening the treasure chest at (x, y) would bank now, on
   * average, or 0 once its tile is looted. */
  chestGold(x: number, y: number) {
    return this.world.tile(x, y).kind === "treasure" ? this.purse.treasureGoldPreview(x, y) : 0;
  }
  /** What the run finds is paid through its purse. It is built afresh on
   * each use, so it always pays into the save, mode and run of now: an erase,
   * a mode switch and a new run each replace one. */
  get purse() {
    // A tournament run's chances come from the seeds its league shares.
    const t = this.tournamentRun, floorOf = (x: number, y: number) => this.floorOf(x, y), bloom = this.arcana.aurumBloom();
    return t
      ? new RunPurse(this.save, this.mode, this.run, runStream(t, "game"), this.clock(), runStream(t, "equipment"), floorOf, bloom)
      : new RunPurse(this.save, this.mode, this.run, this.rng, this.clock(), this.rng, floorOf, bloom);
  }
  /** The numbered tower (or delve) the run climbs. */
  get tier() {
    return this.run.tier ?? 1;
  }
  /** Chooses which opened tier the next run climbs, from the forest: the
   * mode's records become that tier's and a fresh run waits outside it. */
  selectTier(tier: number) {
    if (!this.canSelectTier(tier)) return false;
    // Each tower's forest keeps its seed, and so its weather, until a run begins.
    this.forestSeeds.set(this.forestKey(this.slice.tier), this.run.seed);
    switchTier(this.slice, tier);
    this.newRun({ outside: true, seed: this.forestSeeds.get(this.forestKey(tier)) });
    this.message = `${this.rules.words.tierName} ${tierNumeral(tier)} · ${tierRewardText(tier)}`;
    return true;
  }
  /** Which neighbor is connected: the lake west of Tower I, Tower I east
   * of the lake, or an adjacent opened tower. */
  canTravelForest(direction: -1 | 1) {
    return this.mode === "tower" && !!this.run.outside && !this.busy &&
      (this.atLake ? direction === 1 : direction === -1 || this.slice.tier < tiersReachable(this.save, this.mode));
  }
  /** Arrows and walking onto a side edge share the arrival animation.
   * Prefer the same row, falling back to connected grass near the crossing. */
  travelForest(direction: -1 | 1, row = OUTSIDE_START_Y) {
    if (!this.canTravelForest(direction)) return false;
    if (this.atLake) {
      delete this.run.forestArea;
      this.world = this.buildWorld();
      this.message = "The path leads back to Tower I.";
    } else if (this.slice.tier === 1 && direction === -1) {
      this.run.forestArea = "lake";
      this.world = this.buildWorld();
      this.message = "A quiet lake lies beyond the trees.";
    } else if (!this.selectTier(this.slice.tier + direction)) return false;
    else if (this.slice.tier === DESERT_TIER && direction === 1) {
      this.message = "Many days on, the trees give way to sand.";
      // The caravan's journey plays the first time only (`tutorials.caravan`).
      if (!this.save.tutorials.caravan) { this.save.tutorials.caravan = true; this.caravanJourney = true; }
    }
    else if (this.slice.tier === DESERT_TIER - 1 && direction === -1) this.message = "Many days on, the sand gives way to trees.";
    const world = this.world as OutsideWorld;
    const edge = direction === 1 ? 0 : world.width - 1;
    const x = edge + direction;
    // Validate connectivity from the crossing in either area.
    this.run.player.x = this.atLake ? 18 : this.rules.entranceX;
    this.run.player.y = OUTSIDE_START_Y;
    const rows = Array.from({ length: ENTRANCE_Y }, (_, y) => y).sort((a, b) => Math.abs(a - row) - Math.abs(b - row) || a - b);
    // The fresh run still starts at the crossroads. A route from there
    // rules out clear-looking grass pockets surrounded by trees.
    const y = rows.find(y => world.tile(edge, y).kind === "floor" &&
      world.tile(x, y).kind === "floor" && routeTo(this, x, y) !== null) ?? OUTSIDE_START_Y;
    this.run.player.x = x;
    this.run.player.y = y;
    this.facing = { dx: direction, dy: 0 };
    this.auto = false;
    this.cancelRoute();
    this.forestArrival = { from: { x: edge - direction, y }, to: { x, y }, started: null };
    return true;
  }
  get forestArrivalWalkMs() {
    const settings = this.save.settings;
    return settings.reduceMotion || settings.transition === "instant" ? 0 : settings.transition === "fast" ? FOREST_ARRIVAL_WALK_MS / 2 : FOREST_ARRIVAL_WALK_MS;
  }
  /** Start the pause at the new screen's first painted frame. */
  forestArrivalFrame(now: number) {
    const arrival = this.forestArrival;
    if (!arrival) return false;
    if (arrival.started === null) arrival.started = now;
    if (now - arrival.started < FOREST_ARRIVAL_PAUSE_MS + this.forestArrivalWalkMs) return false;
    this.forestArrival = null;
    return true;
  }
  /** Whether the forest may switch to `tier`: opened (or any, with Access
   * to Everything), and not the one selected. */
  private canSelectTier(tier: number) {
    const slice = this.slice;
    return !!this.run.outside && !this.forestArrival && tier !== slice.tier && tier >= 1 && tier <= tiersReachable(this.save, this.mode);
  }
  /** The forests' seeds, by mode and tier, kept while the player looks
   * between them: the weather comes from the seed, so each stays as it was
   * until a run begins or ends. */
  private forestSeeds = new Map<string, number>();
  private forestKey = (tier: number) => `${this.mode}:${tier}`;
  private enterFromOutside() {
    this.forestSeeds.clear();
    // A tier not opened is entered only with Access to Everything: a preview run.
    if ((this.run.tier ?? 1) > this.slice.tiersOpen) this.run.preview = true;
    syncShield(this.save, this.run, this.mode);
    const p = this.run.player;
    this.run.outside = false;
    if (!this.entrySounded) this.cue(this.mode === "tower" ? "enterTower" : "enterDelve");
    this.run.notes = newNotes(this.clock());
    if (this.mode === "tower") this.save.offline.climbAway = 0;
    if (this.mode === "tower" && (this.run.tier ?? 1) >= 2 && !this.run.preview) this.save.tutorials.towerTwo = true;
    this.save.tutorials.enter = true;
    this.save.tutorials.enemy = false;
    this.elixirLessonDue = this.mode === "tower" && this.save.provisions.heal > 0 && !this.save.tutorials.elixir;
    this.dealHand();
    p.x = this.rules.entranceX;
    p.y = 0;
    this.world = this.rules.board(this.run);
    this.forgetLabyrinth();
    this.provisionKeys(this.rules.equivalentFloor(this.run.height));
    this.route = [];
    // Inside, the hand takes over from the player (or Automove).
    if (this.handStartsPlaying) this.playHand();
    else this.auto = false;
    this.dropHandPlan();
    this.feedback(this.rules.words.enter);
    this.gemFinder.step();
    this.scarabFinder.step();
    this.autoTrain();
  }
  /** Whether the door or key at (x, y) on this floor rolls under `chance`
   * percent (DOOR's Secret Knock and Door Chest, KEY's Locksmith and Master
   * Key): by its tile's fixed number, each roll its own `salt`, so a
   * replay rolls the same. */
  private tileRolls(x: number, y: number, salt: number, chance: number) {
    return !!chance && tileRandom(x, y, this.floorSeed ^ salt) * 100 < chance;
  }
  /** What the doors and keys of this floor roll by: the run's seed, and in the Tower the floor's. */
  private get floorSeed() {
    return this.run.seed ^ Math.imul((this.world instanceof RoomWorld ? this.world.room : 0) + 1, 0x9e3779b1);
  }
  /** ATK UP's Power Strike: the ATK shard just taken at (x, y) may charge
   * the hero's next fight, by its tile's fixed number. */
  private chargePowerStrike(x: number, y: number) {
    const p = this.run.player;
    if (p.powerStrike || !this.tileRolls(x, y, POWER_STRIKE_SALT, this.powerBonus.powerStrike)) return;
    p.powerStrike = true;
    this.message = `${this.message ? `${this.message} · ` : ""}Power Strike charged`;
  }
  /** A treasure chest's own rolls at (x, y), by its tile's fixed numbers:
   * CHEST's Double and Triple (both: six times over), and TORCH's Chest Lore. */
  chestRoll(x: number, y: number) {
    const tree = this.powerBonus;
    const multiplier = (this.tileRolls(x, y, CHEST_DOUBLE_SALT, snap(tree.chestDouble + relicAmount(this.save, "chestDouble"))) ? 2 : 1)
      * (this.tileRolls(x, y, CHEST_TRIPLE_SALT, snap(tree.chestTriple + relicAmount(this.save, "chestTriple"))) ? 3 : 1);
    return { multiplier, cells: this.tileRolls(x, y, CHEST_CELLS_SALT, tree.chestCells) };
  }
  /** The Food the crate at (x, y) holds: `CRATE_FOOD`, more by CRATE's
   * Stockpile, times over by Double and Triple Crate (`crateRoll`), as a
   * step onto it pays (step-effects.ts). */
  crateFoodAt(x: number, y: number) {
    return snap((this.stepRules.crateFood ?? CRATE_FOOD) * this.crateRoll(x, y).times);
  }
  /** A crate's own rolls at (x, y), by its tile's fixed numbers: CRATE's
   * Double and Triple Crate (both: six times over), Ore Crate and
   * Equipment Crate. */
  crateRoll(x: number, y: number) {
    const tree = this.powerBonus;
    const times = (this.tileRolls(x, y, CRATE_DOUBLE_SALT, tree.crateDouble) ? 2 : 1) * (this.tileRolls(x, y, CRATE_TRIPLE_SALT, tree.crateTriple) ? 3 : 1);
    return { times, supply: this.tileRolls(x, y, CRATE_SUPPLY_SALT, tree.crateSupply), equipment: this.tileRolls(x, y, CRATE_EQUIPMENT_SALT, tree.crateEquipment) };
  }
  /** What the door `t` just opened at (x, y) may leave: DOOR's Door Chest
   * an opened treasure chest where it stood, paid as a treasure chest is (a
   * Supply or Equipment Chest at the run's odds), the door cards' chances
   * added for their doors; WOODEN DOOR's Druidic Talent a gold key from a
   * Wooden Door; and, for a drain paid (not on a door opened for nothing,
   * `free`), HEART DOOR's Shroud Growth more shroud for the run. */
  private doorOpened(x: number, y: number, t: Tile, free: boolean) {
    const tree = this.powerBonus, p = this.run.player, rule = doorRule(t), now = performance.now();
    this.doorsOpening = [...this.doorsOpening.filter((d) => now - d.at < DOOR_OPEN_MS), { x, y, tile: { ...t }, at: now }];
    this.leaveChest(x, y, DOOR_CHEST_SALT, DOOR_CHEST_KIND_SALT, doorStat(tree, t, "Chest"));
    if (rule.type === "wood" && this.tileRolls(x, y, DRUID_KEY_SALT, tree.druidKey)) {
      p.keys.yellow = snap(p.keys.yellow + 1);
      this.gain(x, y, "+1 gold key", { tile: { kind: "key", color: "yellow" } }, true);
      this.message = `${this.message ? `${this.message} · ` : ""}Druidic Talent`;
    }
    if (tree.heartShroud && !free && drainsHp(rule)) p.doorShroud = snap((p.doorShroud ?? 0) + tree.heartShroud);
  }
  /** KEY's Key Chest: the key just picked up at (x, y) may leave an opened
   * treasure chest where it lay, as Door Chest leaves one, by its `color`'s
   * own tree's chance too, added to it. */
  private keyChest(x: number, y: number, color: KeyColor) {
    const tree = this.powerBonus;
    this.leaveChest(x, y, KEY_CHEST_SALT, KEY_CHEST_KIND_SALT, snap(tree.keyChest + keyStat(tree, color, "KeyChest")));
  }
  /** An opened treasure chest left at (x, y) when its tile rolls under
   * `chance` by `salt`, its kind rolled by `kindSalt`, and paid. */
  private leaveChest(x: number, y: number, salt: number, kindSalt: number, chance: number) {
    if (!this.tileRolls(x, y, salt, chance)) return;
    this.run.changes[`${x},${y}`] = { kind: "openedChest" };
    this.finds.treasure(x, y, chestKindAt({ kind: "treasure" }, x, y, this.floorSeed ^ kindSalt, this.run.chestOdds));
  }
  /** The enemy cards' trees' Crit Factor percents by the enemies they cover,
   * with relics' added for bosses and Greater Bosses (BOSS ENEMY's cover). */
  private bossCrits<T extends Partial<Record<string, number>>>(factors: T): T {
    const more = relicAmount(this.save, "bossCrit");
    return more ? { ...factors, bossEnemy: snap((factors.bossEnemy ?? 0) + more) } : factors;
  }
  /** The rules a step's lucky roll adds, or null: DOOR's Secret Knock (the
   * door cards' Gold Knock, Heart Knock and Wooden Lock Pick added, for
   * their doors) opens a door for nothing, KEY's Locksmith makes a key two,
   * and a relic's chance makes a potion heal twice. */
  private luckyStep(t: Tile, x: number, y: number): Partial<StepRules> | null {
    const tree = this.powerBonus;
    if (t.kind === "door" && this.tileRolls(x, y, SECRET_KNOCK_SALT, doorStat(tree, t, "Knock"))) return { freeDoor: true };
    // The key's colour's own Locksmith adds to KEY's, one roll.
    if (t.kind === "key" && this.tileRolls(x, y, DOUBLE_KEY_SALT, snap(tree.doubleKey + keyStat(tree, t.color!, "DoubleKey")))) return { doubleKey: true };
    if (t.kind === "potion" && this.tileRolls(x, y, POTION_TWICE_SALT, relicAmount(this.save, "potionDouble"))) return { potionTwice: true };
    // CRATE's Double and Triple Crate multiply its Food too.
    if (t.kind === "crate") {
      const { times } = this.crateRoll(x, y);
      return times > 1 ? { crateTimes: times } : null;
    }
    return null;
  }
  /** KEY's Master Key: the key just picked up at (x, y) may open every door
   * on its floor at once, for nothing, each paying as a door Secret Knock
   * opened does: its Gold, DOOR's Door Silver and Door Heal, and its Door
   * Chest and Druidic Talent rolls. */
  private masterKey(x: number, y: number, color: KeyColor) {
    const tree = this.powerBonus, every = this.tileRolls(x, y, MASTER_KEY_SALT, tree.masterKey);
    // The key's colour's own Master Key (Master Gold Key…), its own roll, opens the doors with a lock of its colour.
    const mine = !every && this.tileRolls(x, y, COLOR_MASTER_KEY_SALT[color], keyStat(tree, color, "MasterKey"));
    if (!every && !mine) return;
    const all = this.world.floorDoors?.(x, y) ?? [], rules: StepRules = { ...this.stepRules, regen: 0, freeDoor: true };
    const doors = every ? all : all.filter((d) => lockedBy(this.world.tile(d.x, d.y), color));
    for (const d of doors) {
      const t = this.world.tile(d.x, d.y), outcome = resolveStep(this.run.player, t, rules);
      if (outcome.blocked) continue;
      this.applyStats(outcome.player);
      this.finds.door(t, outcome, 0, d);
      this.world.clear(d.x, d.y);
      this.doorOpened(d.x, d.y, t, true);
    }
    if (doors.length) this.message = `${every ? "Master Key" : `Master ${KEY_WORDS[color]} Key`} · ${doors.length} door${doors.length === 1 ? "" : "s"} opened`;
  }
  /** Removes what the step used up: chests stay behind opened, fixtures stay. */
  private consumeTile(t: Tile, x: number, y: number) {
    if (t.kind === "treasure") this.run.changes[`${x},${y}`] = { kind: "openedChest" };
    else if (!PERMANENT_TILES.has(t.kind)) this.world.clear(x, y);
  }
  /** Clears Automove's memory when the labyrinth behind it is gone: a Delve
   * run entering it, a sealed milestone gate, or a reshaped layout. */
  private forgetLabyrinth() {
    if (this.mode === "delve") this.save.delve.memory = { known: {}, visited: {} };
  }
  private afterDelveStep(t: Tile, x: number, y: number) {
    const world = this.world;
    if (!(world instanceof World)) return;
    // The world keeps the run's milestone and floor itself.
    const crossed = t.kind === "oneway" && world.cross(x, y);
    if (crossed) {
      this.forgetLabyrinth();
      this.route = [];
      this.feedback(`Depth ${world.milestone * 100} · the passage seals behind you.`);
      this.cue("delveGate");
    }
    const visited = this.save.delve.memory.visited;
    visited[`${x},${y}`] = (visited[`${x},${y}`] ?? 0) + 1;
    const run = this.delveRun;
    run.top = Math.max(run.top ?? y, y);
    const floorBefore = this.rules.equivalentFloor(run.maxHeight ?? 0);
    run.height = Math.max(run.height, world.depth(x, y));
    run.maxHeight = Math.max(run.maxHeight ?? 0, run.height);
    this.payDelveFloors(floorBefore, { x, y });
    world.maintain(y);
    this.recordProgress();
    // A milestone gate begins the Delve's next floor, with the Silver it paid.
    if (crossed) this.autoTrain();
  }
  /** Each new equivalent floor past `floorBefore` is the Delve's floor
   * climbed (Spare Change, Wishing Well), keyed off the labyrinth's columns
   * (x = -1) so it pays once a run. */
  private payDelveFloors(floorBefore: number, at: { x: number; y: number }) {
    const purse = this.purse, last = this.rules.equivalentFloor(this.run.maxHeight ?? 0);
    this.missions.record("floors", last - floorBefore);
    let gold = 0, silver = 0;
    for (let f = floorBefore + 1; f <= last; f++) {
      gold += purse.floorGold(purse.floorKey(-1, f), f + 1);
      silver += purse.floorSilver(f + 1);
      const interest = purse.interest(f + 1);
      silver += interest;
      this.events.climbed(this.mode, this.run.seed, interest > 0 && interest >= purse.maxInterest(f + 1));
      this.findYellowKey(f, at);
      this.findFloorKeys(f, at);
      this.findFloorRubies(f, at);
      this.findFloorOre(f, at);
      this.provisionKeys(f);
      this.regainCharges(at);
      this.floorHeal();
    }
    this.rollLevelSkips(last - floorBefore);
    this.freeTrain(last - floorBefore);
    this.passiveCardXp(last - floorBefore);
    this.finds.coins(at, gold, silver, false);
  }
  /** Enemy Level Skips for `floors` floors new to the run, one after another,
   * each kind at the chance its row gives now, the worn substats' points
   * added, then raised by STAIRS' Enemy Skip percent, up to
   * `LEVEL_SKIP_BOOST_CAP` (a chance already past it stays). */
  private rollLevelSkips(floors: number) {
    const worn = this.worn, gear = { hp: worn.hpSkipChance, combat: worn.combatSkipChance }, boost = this.powerBonus.levelSkipBoost;
    for (let f = 0; f < floors; f++)
      for (const kind of LEVEL_SKIP_KINDS) rollLevelSkip(this.run, kind, boostedSkip(snap(trainedAmount(this.trainingNow, LEVEL_SKIP_ROWS[kind]) + gear[kind] * 100), boost));
  }
  /** What each Free Upgrade group's chance gains, in hundredths of a percent:
   * the card trees' and the worn substats' (each group's own, and Windfall's
   * for all three), added up; undefined with none. */
  private get freeChances() {
    const trees = freeUpChances(this.powerBonus) ?? {}, worn = this.worn;
    const gear = { offense: worn.freeOffenseChance, defense: worn.freeDefenseChance, utility: worn.freeUtilityChance };
    const chances = Object.fromEntries((["offense", "defense", "utility"] as const).flatMap((group) => {
      const n = snap((trees[group] ?? 0) + (gear[group] + worn.freeUpChance) * 100);
      return n ? [[group, n]] : [];
    }));
    return Object.keys(chances).length ? chances : undefined;
  }
  /** Free Training for `floors` floors passed, one after another: the
   * levels each floor's rolls give (`rollFreeTraining`) join the run's
   * training as Silver ranks would, costing nothing, and are announced
   * together (`freeTrained`). */
  private freeTrain(floors: number) {
    const given: TrainingId[] = [];
    for (let f = 0; f < floors; f++) {
      // Jackpot Spurs counts the rolls won on the floor the climb comes to.
      const won = { rolls: 0 };
      for (const id of rollFreeTraining(this.save, this.run, this.boons?.freeUp ?? 0, freeUpFactors(this.powerBonus), this.freeChances, won)) {
        this.giveFreeLevel(id);
        given.push(id);
      }
      if (f === floors - 1) this.setGearRun("frees", won.rolls || undefined);
    }
    if (given.length) this.freeTrained = { lines: freeTrainingLines(given), at: performance.now() };
    this.events.record("freeUpgrades", given.length);
  }
  /** Free levels from a trade or a smelt (the traders' Free Utility, the
   * smelts' Free Defense, Offense and Upgrades), each of a group, its pick
   * choosing its row (`freeLevelRow`): they join the run's training as a
   * floor's do, announced the same way. They count toward no Event. */
  trainFree(levels: readonly (readonly [FreeGroup, number])[]) {
    const given: TrainingId[] = [];
    for (const [group, pick] of levels) {
      const id = freeLevelRow(this.save, this.run, group, pick);
      if (!id) continue;
      this.giveFreeLevel(id);
      given.push(id);
    }
    if (given.length) this.freeTrained = { lines: freeTrainingLines(given), at: performance.now() };
  }
  /** Training row `id` gains a free level for the run, as a Silver rank would, costing nothing. */
  private giveFreeLevel(id: TrainingId) {
    const offer = runTrainingOffer(this.save, this.run, id);
    this.run.training = { ...this.run.training, [id]: offer.bought + 1 };
    this.applyRunTraining(offer);
  }
  /** Find Gold Key: on floor `floor` climbed for the first time in the
   * run, a gold key under the research's chance. The roll is a fixed
   * number per run seed and floor, so a replay finds the same keys, and
   * more research only ever adds some. */
  private findYellowKey(floor: number, at: { x: number; y: number }) {
    const chance = researched(this.save.archives, "yellowKeyChance");
    if (!chance || tileRandom(-1, floor, (this.run.seed ^ YELLOW_KEY_SALT) | 0) * 1000 >= chance) return;
    const keys = this.run.player.keys;
    keys.yellow = snap(keys.yellow + 1);
    noteKey(this.run, "yellow", 1);
    this.gain(at.x, at.y, "+1 gold key", { tile: { kind: "key", color: "yellow" } });
  }
  /** A torch put out at (x, y): its Pickup Gold, with TORCH's Torch Loot
   * Gold added before the bonuses and the relics' percent, and Torch Loot's
   * Silver. */
  private putOutTorch(x: number, y: number) {
    const bonus = this.powerBonus;
    this.finds.pickupGold(null, { x, y }, bonus.torchGold, relicAmount(this.save, "torchGold"));
    const silver = bonus.torchSilver ? this.purse.silverAt(bonus.torchSilver, x, y) : 0;
    if (silver) this.gain(x, y, `+${wholeChange(silver)} Silver`, { coin: "silver" }, true);
  }
  /** STAIRS' Ruby Chance: on floor `floor` climbed for the first time in
   * the run, the tier's Rubies under its chance, a fixed number per run
   * seed and floor, as Floor Key's. */
  private findFloorRubies(floor: number, at: { x: number; y: number }) {
    const chance = this.powerBonus.floorRuby;
    if (!chance || tileRandom(-2, floor, (this.run.seed ^ FLOOR_RUBY_SALT) | 0) * 100 >= chance) return;
    const rubies = this.purse.bankRubies(this.purse.floorRubies);
    this.gain(at.x, at.y, rubiesText(rubies), { ruby: true });
  }
  /** MERCHANT's Ore: on floor `floor` climbed for the first time in the run,
   * one random elemental ore under its chance, a fixed roll per run seed and
   * floor, the ore drawn on Equipment's stream. */
  private findFloorOre(floor: number, at: { x: number; y: number }) {
    const chance = this.powerBonus.floorOre;
    if (!chance || !this.save.equipment.unlocked || tileRandom(-3, floor, (this.run.seed ^ FLOOR_ORE_SALT) | 0) * 100 >= chance) return;
    const id = this.purse.floorOre();
    this.gain(at.x, at.y, `+1 ${EQUIP_MATERIALS[id].name}`, null);
  }
  /** The traders' and smelts' Floor Key (Extra Gold, Blue and Red Key): on
   * floor `floor` climbed for the first time in the run, a key of each
   * colour under its chance, a fixed number per run seed, floor and colour,
   * as Find Gold Key's. */
  private findFloorKeys(floor: number, at: { x: number; y: number }) {
    for (const color of KEY_COLORS) {
      const chance = keyStat(this.powerBonus, color, "FloorKey");
      if (!chance || tileRandom(-1, floor, (this.run.seed ^ FLOOR_KEY_SALT[color]) | 0) * 100 >= chance) continue;
      const keys = this.run.player.keys;
      keys[color] = snap(keys[color] + 1);
      noteKey(this.run, color, 1);
      this.gain(at.x, at.y, `+1 ${keyWord(color)}`, { tile: { kind: "key", color } });
    }
  }
  /** The hero takes the stairs; `floorSkip` (Skip on STAIRS) climbs past
   * the next floor too. */
  advanceTowerRoom(floorSkip = false) {
    const purse = this.purse, p = this.run.player;
    // Keyed by the stairs taken, so it pays once a run; the floor reached
    // is the one above.
    const gold = purse.floorGold(purse.floorKey(p.x, p.y), this.run.height + 2);
    const highest = this.run.maxHeight ?? this.run.height, from = this.run.height;
    // Skip on STAIRS climbs past the next floor, which pays nothing; an area
    // climbed past is still judged as its section ends.
    // The floor stood on is the board already built; generating a floor is slow.
    const left = this.world instanceof RoomWorld ? this.world : undefined;
    const skipped = floorSkip ? this.climb.up(left) : null;
    // Floor Skip Reward pays a share of the Gold the floor passed held.
    const skipGold = skipped ? purse.skippedFloorGold(skipped.board) : 0;
    const passed = skipped?.sectionStart ? new AreaLedger(this.save).enter(this.towerRun, skipped.board) : [];
    const { board, sectionStart } = this.climb.up(skipped?.board ?? left);
    tally(this.save, "floorsClimbed", this.run.height - from);
    // Only a floor new to the run pays Silver: the run's own highest floor
    // gates it.
    let silver = 0;
    if (this.run.height > highest) {
      // Each floor new to the run counts toward a charge's regain, a floor
      // climbed past by Skip too.
      for (let f = highest; f < this.run.height; f++) this.regainCharges(p);
      this.missions.record("floors", this.run.height - highest);
      // The climb's new floors, for Offline Gems' Recent Floors per Minute.
      if (this.run.notes) this.run.notes.floors = (this.run.notes.floors ?? 0) + this.run.height - highest;
      this.run.maxHeight = this.run.height;
      const reached = this.run.height + 1;
      silver = purse.floorSilver(reached);
      const interest = purse.interest(reached);
      silver += interest;
      // A floor Skip climbs past counts toward the streaks too, on the climb's Interest.
      for (let f = highest; f < this.run.height; f++) this.events.climbed(this.mode, this.run.seed, interest > 0 && interest >= purse.maxInterest(reached));
      this.events.best("floor", this.run.height + 1);
      this.findYellowKey(this.run.height, p);
      this.findFloorKeys(this.run.height, p);
      this.findFloorRubies(this.run.height, p);
      this.findFloorOre(this.run.height, p);
      this.provisionKeys(this.run.height);
      this.floorHeal();
      this.rollLevelSkips(this.run.height - highest);
      this.freeTrain(this.run.height - highest);
      this.passiveCardXp(this.run.height - highest);
    }
    // The new floor was built before its rolls.
    board.levelSkips = this.run.levelSkips;
    this.enterTowerFloor(board);
    this.cue("stoneSteps");
    if (this.floorBosses.length) this.cue("bossAppears");
    // A new floor may earn a boon, which Auto Pick takes at once.
    this.autoPickBoons();
    // The hero keeps every stat into a new section.
    const earned = sectionStart ? new AreaLedger(this.save).enter(this.towerRun, board) : [];
    if (skipped) this.feedback(passed.length ? `Floor Skipped · floors ${this.run.height - TOWER_SECTION}–${this.run.height - 1} ${passed.join(" and ")}` : "Floor Skipped", 1000);
    else if (earned.length) this.feedback(`Floors ${this.run.height - TOWER_SECTION + 1}–${this.run.height} ${earned.join(" and ")} · Reward Granted`);
    // After the first Tower run a plain new floor only says so on the status line.
    else if (this.save.tutorials.chamber) this.message = "A new chamber opens.";
    else this.feedback("A new chamber opens.");
    this.finds.coins(p, snap(gold + skipGold), silver, false);
    this.autoTrain();
  }
  /** Stands on the floor the climb just reached. */
  private enterTowerFloor(board: RoomWorld) {
    this.recordProgress();
    this.world = board;
  }
  private get climb() {
    return new TowerClimb(this.towerRun);
  }
  /** Raises the mode's records to the floor reached, paying its milestones;
   * nothing in the forest or on a preview run (`RunCore.preview`). */
  recordProgress() {
    if (this.run.outside || this.run.preview) return 0;
    const slice = this.slice;
    const reached = Math.max(slice.reached, this.run.height);
    const earned = milestones(this.rules, slice.reached, reached);
    if (reached > slice.reached) slice.runRecord = true;
    slice.reached = reached;
    slice.best = Math.max(slice.best, reached);
    if (earned) this.rules.pays!.credit(this.save, earned);
    slice.runCurrency += earned;
    return earned;
  }
  /** Whether (x, y) is the forest Blacksmith's building, which opens the
   * Equipment screen when tapped. */
  atBlacksmith(x: number, y: number) {
    return this.run.outside && this.world instanceof OutsideWorld && this.world.isBlacksmith(x, y);
  }
  /** Whether (x, y) is the forest's Mausoleum, which enters the Catacombs
   * when tapped (`catacombs.enter`). */
  atMausoleum(x: number, y: number) {
    return this.run.outside && this.world instanceof OutsideWorld && this.world.isMausoleum(x, y);
  }
  /** Rebuilds the forest when what stands in it has changed (a skill bought
   * that opens a building); a run inside is left alone. */
  reshapeForest() {
    if (this.run.outside) this.world = this.buildWorld();
  }
  /** Whether (x, y) is the forest's Tournament Hall, which opens the
   * Tournament page when tapped. */
  atTournamentHall(x: number, y: number) {
    return this.run.outside && this.world instanceof OutsideWorld && this.world.isTournamentHall(x, y);
  }
  /** The heals on a floor reached for the first time in the run, each a
   * share of max HP and shown like a potion's: equipment's (`floorHeal`, up
   * to max HP), then STAIRS' tree's (up to the Overheal ceiling). */
  private floorHeal() {
    const p = this.run.player;
    const heal = (pct: number, ceiling: number) => {
      if (!pct || p.hp <= 0) return;
      const n = snap(healUpTo(p.hp, (p.maxHp * pct) / 100, ceiling) - p.hp);
      if (!n) return;
      p.hp = snap(p.hp + n);
      this.recordHeal(n);
    };
    heal(this.worn.floorHeal, p.maxHp);
    heal(this.powerBonus.floorHeal, this.hpCeiling);
  }
  /** How the current mode differs from the other. */
  private get rules(): ModeProfile {
    return MODES[this.mode];
  }
  /** The current mode's save slice: its run and records. */
  private get slice(): ModeSave {
    return this.save[this.mode];
  }
  /** The live run as a Tower ascent; only Tower code asks for it. */
  get towerRun(): TowerRun {
    if (this.mode !== "tower") throw new Error("Not a Tower run");
    return this.run as TowerRun;
  }
  /** The live run as a Delve descent; only Delve code asks for it. */
  get delveRun(): DelveRun {
    if (this.mode !== "delve") throw new Error("Not a Delve run");
    return this.run as DelveRun;
  }
  /** The live run's tournament, when it is a tournament run (only a Delve
   * run can be). */
  get tournamentRun(): TournamentRun | undefined {
    return this.mode === "delve" ? this.delveRun.tournament : undefined;
  }
  /** The league whose cave the Delve plays: the tournament run's, or, in
   * the Delve's forest, the player's, whose cave the run it enters will
   * play (`beginTournament`), whichever cave is selected. */
  get delveLeague(): League {
    return this.tournamentRun?.league ?? this.save.tournament.league;
  }
  /** An area reward chest opened: its reward was paid when earned, so it
   * only shows it, with the board's golden burst. The chest stands on the
   * floor after the area's last, whose height is that last floor. */
  private openAreaChest(tier: ChestTier | undefined) {
    const reward = chestReward(tier), now = performance.now();
    const inspiration = reward === "cleared" ? clearedInspiration(this.run.height) : 0;
    const playing = this.areaBursts.filter((b) => now - b.at < AREA_BURST_MS), last = playing.at(-1);
    this.areaBursts = [...playing, { reward, inspiration, at: last ? Math.max(now, last.at + AREA_BURST_MS) : now }];
    this.message = reward === "mastered" ? "Area mastered · checkpoint warp claimed" : `Enemies cleared · +${inspiration} Inspiration`;
  }
  /** Ends the run (the End Run button), or, fallen, accepts defeat. */
  finish(reason: string) {
    this.fights.finish();
    if (this.fallen) this.acceptDefeat();
    else this.finalizeRun(reason);
  }
  /** Inside a run, the hand it went in with; in the forest, the hand the
   * next run will take, as the Deck orders it. */
  get hand(): readonly CardId[] {
    return this.run.hand ?? this.save.hand;
  }
  /** The Manual hand (Manual Hand): inside a run, the one it went in with;
   * in the forest, the next run's. Its cards act only when pressed. */
  get manualHand(): readonly CardId[] {
    return this.run.hand ? this.run.manual ?? [] : this.save.upgrades.manualHand ? this.save.manualHand : [];
  }
  /** Every card held: the hand's, then the Manual hand's. A card's slot in
   * it is the one a press and the hand's plan name, the hand's slots first,
   * so a Manual card's comes after them. */
  get held(): readonly CardId[] {
    const manual = this.manualHand;
    return manual.length ? [...this.hand, ...manual] : this.hand;
  }
  /** Whether the hero is an Archer: a hand (in the forest, the next run's)
   * holds the ARCHER card (`shootsWith`). Its arrows fly only inside a
   * run. */
  get isArcher() {
    return shootsWith(this.held);
  }
  /** The hero's class by the class cards held (`classOf`): the HUD names it. */
  get heroClass() {
    return classOf(this.held);
  }
  /** What the cards held in the run give (`handBonus`), the Manual hand's
   * too: none in the forest. */
  get handBonus(): HandBonus {
    return handBonus(this.run.outside ? [] : this.held);
  }
  /** Whether a run's Training can be bought with Silver inside it: On the
   * Job owned, or with Access to Everything. */
  get trainsOnTheJob() {
    return !!this.save.upgrades.onTheJob || seesAll(this.save);
  }
  /** Buys ranks of Training `id` for this run with its Silver, one or as
   * many as Buy Quantity `quantity` takes (`runTrainingBulk`): they count
   * from the next turn on, until the run ends. Bought while a fight plays out, they
   * count in that fight from its next strike (`fights.retrain`). Refused
   * before On the Job is owned, during a fight shown in summary rounds, for
   * a row whose upgrade isn't owned or at its highest, or without the
   * Silver for them all. */
  trainInRun(id: TrainingId, quantity: BuyQuantity = 1) {
    if (!this.mayTrainInRun) return false;
    const first = runTrainingOffer(this.save, this.run, id);
    if (!first.open || first.maxed) return false;
    const bulk = runTrainingBulk(this.save, this.run, id, quantity, this.free ? Infinity : this.silver);
    if (!bulk.affordable) return false;
    const hpGain = this.takeRunRanks(id, bulk.count, bulk.cost);
    // A fight playing out goes on with the stats (or Revive) bought.
    if (isStatRow(first.row) || id === "revive") this.fights.retrain(hpGain);
    this.message = `${first.row.name} trained for this ${MODES[this.mode].words.run} · level ${first.level + bulk.count}`;
    this.afterPlayerAction();
    return true;
  }
  /** Pays `cost` Silver (none with Dev free purchases) for `count` ranks
   * of `id` for the run and applies them; returns the max HP they added. */
  private takeRunRanks(id: TrainingId, count: number, cost: number) {
    if (!this.free) {
      this.run.silver = snap(this.silver - cost);
      this.silverSpent = snap(this.silverSpent + cost);
    }
    let hpGain = 0;
    for (let i = 0; i < count; i++) {
      const offer = runTrainingOffer(this.save, this.run, id);
      this.run.training = { ...this.run.training, [id]: offer.bought + 1 };
      hpGain = snap(hpGain + this.applyRunTraining(offer));
    }
    // The run's most bought counts.
    const bought = Object.values(this.run.training ?? {}).reduce((n, k) => n + (k ?? 0), 0);
    this.missions.mark("runTraining", this.mode, this.run.seed, bought);
    syncShield(this.save, this.run, this.mode);
    return hpGain;
  }
  /** Auto-Train as a floor begins (a run going inside, each Tower floor,
   * each Delve milestone gate): buys the cheapest next rank of the rows
   * switched on, one after another, until the Silver runs short. It is part
   * of arriving, before the floor's first turn. Not with Dev free purchases, which would buy every row to
   * its highest. */
  private autoTrain() {
    if (!this.save.upgrades.autoTrain || this.free || !this.mayTrainInRun) return;
    const picks = autoTrainPicks(this.save, this.run, this.silver);
    // The floor's own news keeps the status line: the cards show the ranks.
    for (const { id, price } of picks) this.takeRunRanks(id, 1, price);
  }
  /** What a rank bought for the run changes now: a stat, or the chance of
   * percent potions. Returns the max HP it added. */
  private applyRunTraining({ row, level }: RunTrainingOffer) {
    // Equilibrium Tether: every rank adds to the tethered rows' pool, which they share, instead of raising its own.
    const tethered = this.tetherShift();
    if (tethered !== undefined && (TETHER_ROWS as readonly string[]).includes(row.id)) return tethered;
    if (isStatRow(row)) return snap(this.raiseRunStat(row, level) + (tethered ?? 0));
    if (tethered !== undefined) {
      if (row.id === "findPotion") this.raisePercentPotions();
      return tethered;
    }
    if (row.id === "findPotion") this.raisePercentPotions();
    return 0;
  }
  /** Equilibrium Tether, while worn, for the rank just trained in the run:
   * ATK, DEF, max HP and Regen move from the rank the pool gave them before it
   * to the rank it gives them now. Returns the max HP it added; undefined
   * unless it is worn. */
  private tetherShift() {
    const worn = this.worn, per = powerOf(worn, "equilibriumTether", "perRank");
    if (!per) return undefined;
    const ranks = Object.values(this.run.training ?? {}).reduce((n, k) => n + (k ?? 0), 0);
    const from = loadout(this.save, this.mode, worn, per * (ranks - 1)), to = loadout(this.save, this.mode, worn, per * ranks);
    const shift = { attack: snap(to.attack - from.attack), defense: snap(to.defense - from.defense), maxHp: snap(to.maxHp - from.maxHp), regen: snap(to.regen - from.regen) };
    return shiftHero(this.run, shift, this.overheal).maxHp ?? 0;
  }
  /** What the worn Uniques give the turn's arrows (`VolleyTurn`): Soul Reaper's
   * marks, Hoarder Greaves' and Challenger's Defiance's ATK, Amber Prison's
   * percent and Mirror Vault's Retribution. */
  private volleyPowers(retribution: { pool: number }): Partial<VolleyTurn> {
    const worn = this.worn, amber = powerOf(worn, "amberPrison", "perHit");
    return {
      ...(powerOf(worn, "soulReaper", "chance") ? { doomed: (x: number, y: number) => this.doomedAt(x, y) } : {}),
      ...(powerOf(worn, "hoarderGreaves", "factor") || powerOf(worn, "challengersDefiance", "factor") ? { attackAt: (x: number, y: number) => this.gearAttackAt(x, y) } : {}),
      ...(amber ? { amber } : {}),
      ...(powerOf(worn, "mirrorVault", "factor") ? { retribution } : {}),
    };
  }
  /** Whether Training can be bought for the run now: On the Job owned,
   * inside a run, and no fight shown in summary rounds. */
  private get mayTrainInRun() {
    return this.trainsOnTheJob && this.playing && !this.fights.encounter?.summary;
  }
  /** A stat row's rank bought for the run: the hero and the run's loadout
   * gain what the rank from `level` adds (`rankShift`). Returns the max HP
   * it added. */
  private raiseRunStat(row: StatTrainingRow, level: number) {
    return shiftHero(this.run, { [row.stat]: rankShift(this.save, this.mode, row, level, level + 1) }, this.overheal).maxHp ?? 0;
  }
  /** Find Potion bought for the run: its chance of percent potions rises,
   * and the floor stood on shows its new percent potions at once. */
  private raisePercentPotions() {
    const chance = trainedAmount(this.trainingNow, "findPotion");
    this.run.percentPotions = chance;
    if (this.world instanceof RoomWorld) this.world.percentPotions = chance;
  }
  /** The app has started: the time since it was last open is time
   * offline, which owes Offline Gold once the skill is owned. Returns the
   * grant owed, if any. */
  arriveOffline(): OfflineGrant | null {
    const tower = this.save.tower.run, now = this.clock();
    // The app was closed: the run boosts didn't count down meanwhile.
    if (this.save.offline.seenAt) holdRunBoosts(this.save, this.save.offline.seenAt, now);
    this.boostsAt = now;
    return arrive(this.save, now, !!tower && !tower.outside);
  }
  /** When `holdBoosts` last looked (wall clock ms); 0 before it has. */
  private boostsAt = 0;
  /** Each frame: the time since the last counted toward the run boosts
   * only while the run played all through it (`playing`, as the frame loop
   * judges it); otherwise, or across a gap the app wasn't running, they
   * are held (`boosts/hold.ts`). */
  holdBoosts(playing: boolean) {
    const now = this.clock(), from = this.boostsAt || now;
    this.boostsAt = now;
    holdRunBoosts(this.save, from, now, playing && now - from <= HELD_GAP_MS ? this.mode : undefined);
  }
  /** Banks the Offline Gold owed; returns the Gold. */
  claimOfflineGold() {
    const grant = this.save.offline.grant;
    this.save.offline.grant = null;
    if (grant && grant.gold > 0) CURRENCIES.gold.credit(this.save, grant.gold);
    if (grant && grant.gems > 0) CURRENCIES.gems.credit(this.save, grant.gems);
    return grant?.gold ?? 0;
  }
  private enemyTitle(enemy: Enemy) { return enemyTitle(enemy, this.save.settings.legacyEnemies); }
  /** The wall clock the Archives' research runs on (ms); tests set it. */
  clock: () => number = () => Date.now();
  /** Records a potion's heal of `n` HP, already applied, rising at `at`:
   * where the hero stands, unless given (a boss's potion, where it fell). */
  recordHeal(n: number, at: { x: number; y: number } = this.run.player) {
    if (n <= 0) return;
    const p = this.run.player;
    this.lastHeal = { from: p.hp - n, to: p.hp, x: at.x, y: at.y, id: (this.lastHeal?.id ?? 0) + 1 };
  }
}

/** A fight the hero won: the enemy beaten at `at`, the HP it cost, and
 * how many times the hero revived in it. */
/** A fight won: `instakill` when the hero's first strike ended it (Mug). */
type FightEnd = { enemy: Enemy; damage: number; at: { x: number; y: number }; revived: number; scale?: number; instakill?: boolean; crits?: number; killCrit?: boolean; openers?: string[] };

/** How Skip's message names what vanished, by tile kind. */
const SKIPPED_NAMES: Partial<Record<Tile["kind"], string>> = { door: "The door", key: "The key", potion: "The potion", attack: "The ATK shard", defense: "The DEF shard", treasure: "The chest", crate: "The crate", reward: "The chest" };

/** The sound of stepping onto `t`, if it is a pickup, a chest or a door: a
 * door by the keys it takes (one, two, or three and more). */
export function pickupCue(t: Tile): GameCue | null {
  switch (t.kind) {
    case "attack": return "attackShard";
    case "defense": return "defenseShard";
    case "potion": return "potion";
    case "key": return "key";
    case "treasure": case "crate": return "chestCreak";
    case "door": {
      const rule = doorRule(t), keys = rule.type === "keys" && rule.mode === "all" ? rule.keys.length : 1;
      return keys >= 3 ? "door3" : keys === 2 ? "door2" : "door1";
    }
    default: return null;
  }
}

/** Whether the door `t` has a lock of `color` among its locks. */
function lockedBy(t: Tile, color: KeyColor) {
  const rule = doorRule(t);
  return rule.type === "keys" && rule.keys.includes(color);
}

/** How the status line opens on a fight won. */
function fightText(fight: FightEnd, legacy = false): string {
  return [...(fight.openers ?? []), wonText(fight, legacy)].join(" · ");
}
/** What opened a fight of `player` against `enemy`, as the status line
 * names it: ENEMY's Surprise Attack (`surprise`), FAST ENEMY's First
 * Strike (`firstStrike`), ATK UP's Power Strike,
 * and a boss's Takedown and Tangle (Greater, against a Greater Boss). */
function fightOpeners(player: Player, enemy: Enemy, surprise: boolean, firstStrike: boolean) {
  const cut = squaredUp(player, enemy).opening, greater = enemy.strength === "greaterBoss" ? "Greater " : "";
  return [
    ...(surprise ? ["Surprise Attack"] : []),
    ...(firstStrike ? ["First Strike"] : []),
    ...(player.powerStrike ? ["Power Strike"] : []),
    ...(cut?.takedown ? [`${greater}Takedown`] : []),
    ...(cut?.tangle ? [`${greater}Tangle`] : []),
  ];
}
function wonText({ enemy, damage, revived }: FightEnd, legacy = false) {
  if (revived) return `Revived · ${enemyTitle(enemy, legacy)} defeated`;
  return damage ? `−${wholeChange(damage)} HP · ${enemyTitle(enemy, legacy)} defeated` : "Unscathed victory";
}

