import { decodeCardCrystals } from "../crystals/crystals.ts";
import { decodeTrial } from "../proving-grounds/trial.ts";
import { defaultTrialAccess, decodeTrialAccess } from "../proving-grounds/access.ts";
import { TRAINER_GEMS, trainingSlots, type TrainingJob, type TrainingPaid } from "../progression/training-jobs.ts";
import { count, dropInvalid, finite, fraction, isRecord, wholeIn } from "./decode.ts";
import { TIERS } from "../tiers.ts";
import { GOLD_SHOP, PROVISION_BOOST_MAX_TURNS, USED_PROVISIONS } from "../economy/provisions.ts";
import { VENOM_TURNS } from "../enemies/venomous.ts";
import { SNARE_TURNS } from "../enemies/ensnaring.ts";
import { SAVE_KEY, TOWER_WIDTH, WIDTH } from "../config.ts";
import { OUTSIDE_SIZE } from "../outside.ts";
import { TRAINING, TRAINING_GROUPS, amountAt, trainingCeiling, trainingDef, type TrainingGroup } from "../progression/training.ts";
import { LEVEL_SKIP_SURE } from "../enemies/level-skips.ts";
import { UPGRADES, type UpgradeId } from "../progression/upgrades.ts";
import type { AutomoveMemory, DelveRun, Fall, Run, TowerRun } from "../runs.ts";
import type { ModeSave, Save } from "./shape.ts";
import { decodeEquipment, defaultEquipment } from "../equipment/inventory.ts";
import { decodeSettings, defaultSettings } from "./settings.ts";
import { BASE_HAND, CARD_IDS, HAND_SLOT_GEMS, IN_PLACE, MAX_HAND_SLOTS, MAX_MANUAL_SLOTS, deckCards, handSlots, keptLinks, manualSlots, type CardId, type CardLink } from "../cards/cards.ts";
import { decodeGemDrop, defaultGemDrop } from "../economy/gems.ts";
import { decodeScarabDrop, defaultScarabDrop } from "../boosts/scarabs.ts";
import { decodeBoosts } from "../boosts/boosts.ts";
import { decodeAds, defaultAds } from "../ads/series.ts";
import { RESEARCH_TARGETS, decodeArchives, defaultArchives, researched } from "../progression/archives.ts";
import { adsOff, BOOST_FOREVER, decodeEntitlements, permanentBoost, premiumArchivists } from "../shop/entitlements.ts";
import { settlePerks } from "../shop/perks.ts";
import { decodeChampion, defaultChampion } from "../shop/champion.ts";
import { decodeShop, defaultShop } from "../shop/ledger.ts";
import { decodeGoals, defaultGoals } from "../goals.ts";
import { decodeTournament, defaultTournament } from "../tournament/progress.ts";
import { decodeMail, defaultMail } from "../mail/progress.ts";
import { decodeMissions, defaultMissions } from "../missions/progress.ts";
import { decodeEvents, defaultEvents } from "../events/progress.ts";
import { decodeRelics } from "../economy/relics.ts";
import { decodeDivineRelics, hasAnchor } from "../divine.ts";
import { decodeGifts, defaultGifts } from "../economy/gifts.ts";
import { defaultCatacombs } from "../catacombs/state.ts";
import { decodeCatacombs } from "../catacombs/save.ts";
import { decodeReview, defaultReview } from "../review-prompt.ts";
import { decodeMusic } from "../events/music.ts";
import { decodeShrines, defaultShrines, validShrineRun } from "../shrines.ts";
import { decodeThemes, defaultThemes } from "../theme-collection.ts";
import { isTournamentRun } from "../tournament/run.ts";
import { decodeBadges, defaultBadges, validRunBadges } from "../cards/badges.ts";
import { decodeCodex, defaultCodex } from "../codex/discovery.ts";
import { backfillProfile, decodeProfile, defaultProfile } from "./profile.ts";
import { decodeOffline, defaultOffline } from "../offline-gold.ts";
import { decodeFinds, defaultFinds, validNotes } from "../run-notes.ts";
import { isFoeKey } from "../cards/foe-cards.ts";
import { MAX_CARD_LEVEL, decodeCardAscension, decodeCardXp, totalCardLevels } from "../cards/levels.ts";

import { decodeArcana, decodeArcanaRun, defaultArcana, defaultArcanaRun } from "../arcana/arcana.ts";
import { validLifespring } from "../arcana/lifespring.ts";
import { AMBER_MOST, validGearRun } from "../equipment/powers.ts";
import { validDilation } from "../arcana/time-dilation.ts";
import { validPhantasm } from "../arcana/phantasm.ts";
import { validFrost, validFrosted, validNecro } from "../arcana/necrotic-frost.ts";
import { validVoidwell } from "../arcana/voidwell.ts";
import { validFamiliarMarks } from "../familiars/marks.ts";
import { decodeFamiliars, defaultFamiliars, validFamiliarsRun } from "../familiars/save.ts";

export function defaults(): Save {
  return {
    version: 4,
    tower: { run: null, fall: null, best: 0, reached: 0, inspiration: 0, lootedTiles: {}, runGold: 0, runFinds: defaultFinds(), runArcana: defaultArcanaRun(), runBoostGold: null, runCurrency: 0, runRecord: false, tier: 1, tiersOpen: 1, tierRecords: {} },
    delve: { run: null, fall: null, best: 0, reached: 0, lootedTiles: {}, runGold: 0, runFinds: defaultFinds(), runArcana: defaultArcanaRun(), runBoostGold: null, runCurrency: 0, runRecord: false, memory: { known: {}, visited: {} }, tier: 1, tiersOpen: 1, tierRecords: {} },
    breakthrough: 0,
    gems: 0,
    arcanite: 0,
    arcaniteCarry: 0,
    rubies: 0,
    arcana: defaultArcana(),
    familiars: defaultFamiliars(),
    codex: defaultCodex(),
    medals: 0,
    vip: 0,
    champion: defaultChampion(),
    cells: 0,
    gemDrop: defaultGemDrop(),
    scarab: defaultScarabDrop(),
    boosts: {},
    goldBoostUntil: 0,
    ads: defaultAds(),
    gold: 0,
    provisions: Object.fromEntries(
      GOLD_SHOP.map((g) => [g.id, 0]),
    ) as Save["provisions"],
    xp: 0,
    bonusTrainingPoints: 0,
    training: Object.fromEntries(TRAINING.map((t) => [t.id, 0])) as Save["training"],
    trainingPaid: Object.fromEntries(TRAINING.map((t) => [t.id, { points: 0, gold: 0, ms: 0 }])) as Save["trainingPaid"],
    trainerRanks: Object.fromEntries(TRAINING.map((t) => [t.id, 0])) as Save["trainerRanks"],
    trainingJobs: [],
    trainingAuto: [],
    runAutoTrain: [],
    runAutoTrainGroups: [],
    trainingBank: 0,
    trainingCredit: Object.fromEntries(TRAINING.map((t) => [t.id, 0])) as Save["trainingCredit"],
    trainingBoostUntil: 0,
    trainers: 0,
    upgrades: Object.fromEntries(
      UPGRADES.map((u) => [u.id, 0]),
    ) as Save["upgrades"],
    settings: defaultSettings(),
    equipment: defaultEquipment(),
    hand: [...BASE_HAND],
    cardLinks: [],
    cardXp: {},
    cardAscension: {},
    cardCrystals: {},
    handSlots: 0,
    manualHand: [],
    manualSlots: 0,
    badges: defaultBadges(),
    tutorials: { story: false, arcana: false, deck: false, removeCard: false, addCard: false, upgrades: false, gear: false, onTheJob: false, speed: false, climb: false, keys: false, autoClimb: false, stuck: false, enemy: false, enter: false, training: false, delve: false, chamber: false, research: false, archives: false, goals: false, autoClimbHint: false, trainerGift: false, trainers: false, towerTwo: false, caravan: false, elixir: false },
    // A new hero has been shown the top speed it starts with.
    speedTaught: RESEARCH_TARGETS.moveSpeed.base,
    treeNotices: { inspiration: false, breakthrough: false },
    seen: { level: 0, training: 0, archives: 0, cards: [...BASE_HAND], cardLevels: 0, met: [...BASE_HAND] },
    archives: defaultArchives(),
    entitlements: [],
    shop: defaultShop(),
    goals: defaultGoals(),
    tournament: defaultTournament(),
    mail: defaultMail(),
    missions: defaultMissions(),
    events: defaultEvents(),
    relics: [],
    divineRelics: [],
    gifts: defaultGifts(),
    catacombs: defaultCatacombs(),
    review: defaultReview(),
    shrines: defaultShrines(),
    themes: defaultThemes(),
    music: [],
    profile: defaultProfile(),
    offline: defaultOffline(),
    trialAccess: defaultTrialAccess(),
  };
}
const CHEST_TIERS = ["silver", "gold"] as const;
const KEY_COLORS = ["yellow", "blue", "red"] as const;
const POINT_KEY = /^\d+,\d+$/;
/** Every key is an `x,y` point and every value passes `valid`. */
const pointMap = (m: any, valid: (v: any) => boolean) =>
  isRecord(m) && Object.entries(m).every(([k, v]) => POINT_KEY.test(k) && valid(v));

// --- Runs ---
const ENEMY_STRENGTHS = ["weak", "normal", "strong", "elite", "boss", "greaterBoss"];
const validEnemy = (e: any) =>
  isRecord(e) && ENEMY_STRENGTHS.includes(e.strength) && typeof e.name === "string" &&
  finite(e.hp) && e.hp > 0 && finite(e.attack) && e.attack >= 0 && finite(e.defense) && e.defense >= 0 && finite(e.tier) &&
  (e.spawn === undefined || wholeIn(e.spawn, 0, 1e9));
/** What the hero's arrows have taken off an enemy's DEF (Armor Break), if anything. */
const validBroken = (v: any) => v.broken === undefined || (finite(v.broken) && v.broken > 0);
/** What Lifespring, Necrotic Frost, Thunderbolt, Phantasm, Necrotic Freeze and Ricochet Shock have marked an enemy's tile with, if anything. */
const validMarks = (v: any) => (v.sprung === undefined || wholeIn(v.sprung, 0, 1e9)) && (v.necro === undefined || validNecro(v.necro)) && (v.amber === undefined || (finite(v.amber) && v.amber > 0 && v.amber <= AMBER_MOST)) && (v.bolted === undefined || wholeIn(v.bolted, 1, 1e9)) && (v.stun === undefined || wholeIn(v.stun, 1, 1e3)) && (v.frosted === undefined || validFrosted(v.frosted)) && (v.shocked === undefined || v.shocked === true) && validFamiliarMarks(v);
/** Whether a tile holds none of what the hero's arrows and the arcana leave on an enemy. */
const unmarked = (v: any) => v.wound === undefined && v.broken === undefined && v.sprung === undefined && v.necro === undefined && v.amber === undefined && v.bolted === undefined && v.stun === undefined && v.frosted === undefined && v.shocked === undefined && v.burn === undefined && v.linger === undefined;
/** An enemy in the changes: the generated or spawned enemy (`Game.spawnEnemy`),
 * kept with any wound and marks on it. It may carry none: a hit that did no
 * damage writes it as it was, and a stun or linger leaves it so as it wears off. */
const validWounded = (v: any) => (v.wound === undefined || (finite(v.wound) && v.wound > 0)) && validBroken(v) && validMarks(v) && validEnemy(v.enemy);
/** Open floor, maybe with a Flying enemy over it (enemies/flying.ts), generated
 * or moved there, kept with its wound. */
const validFloor = (v: any) => v.flyer === undefined ? unmarked(v) : validEnemy(v.flyer) && (v.wound === undefined || (finite(v.wound) && v.wound > 0)) && validBroken(v) && validMarks(v);
const validChange = (v: any) =>
  (v?.kind === "floor" && validFloor(v)) || v?.kind === "wall" ||
  (v?.kind === "enemy" && validWounded(v)) ||
  (v?.kind === "openedChest" && (v.tier === undefined || CHEST_TIERS.includes(v.tier))) ||
  (v?.kind === "reward" && CHEST_TIERS.includes(v.tier));
const validChanges = (m: any) => pointMap(m, validChange);
/** Outside runs only exist in the forest clearing below the first floor. */
const validOutside = (r: any) =>
  (r.outside === undefined || typeof r.outside === "boolean") &&
  (!r.outside || (r.height === 0 && r.player?.y < 12 && r.floor === 0));
const validCounters = (r: any) =>
  Number.isInteger(r.seed) && finite(r.height) && finite(r.floor) && r.floor <= r.player?.y &&
  finite(r.kills) && finite(r.treasures);
/** The most HP a hero may hold, as a multiple of its max HP: all of
 * Overheal's ranks. */
const OVERHEAL_MOST = amountAt(trainingDef("overheal"), trainingDef("overheal").max) / 1000;
const validPlayer = (p: any, width: number) =>
  !!p &&
  Number.isInteger(p.x) && p.x >= 0 && p.x < width &&
  Number.isInteger(p.y) && finite(p.y) &&
  finite(p.hp) && p.hp >= 0 && finite(p.maxHp) && p.hp <= p.maxHp * OVERHEAL_MOST &&
  finite(p.attack) && finite(p.defense) && (p.shroud === undefined || (finite(p.shroud) && p.shroud >= 0)) &&
  (p.regen === undefined || (finite(p.regen) && p.regen >= 0)) &&
  (p.lifesteal === undefined || (finite(p.lifesteal) && p.lifesteal >= 0)) &&
  (p.thorns === undefined || (finite(p.thorns) && p.thorns >= 0)) &&
  (p.parry === undefined || (finite(p.parry) && p.parry >= 0 && p.parry <= 100)) &&
  (p.armorBreak === undefined || (finite(p.armorBreak) && p.armorBreak >= 0)) &&
  [p.shield, p.shieldMax, p.shieldThorns].every((n) => n === undefined || (finite(n) && n >= 0)) &&
  (p.cardParry === undefined || (finite(p.cardParry) && p.cardParry >= 0 && p.cardParry <= 100)) &&
  (p.bossAttack === undefined || (finite(p.bossAttack) && p.bossAttack >= 0)) &&
  (p.pierce === undefined || (finite(p.pierce) && p.pierce >= 0 && p.pierce <= 100)) &&
  (p.stealOverheal === undefined || (finite(p.stealOverheal) && p.stealOverheal >= 0)) &&
  (p.doorShroud === undefined || (finite(p.doorShroud) && p.doorShroud >= 0)) &&
  (p.food === undefined || (finite(p.food) && p.food >= 0)) &&
  [p.reviveOverheal, p.bossAttackCut, p.shroudGuard].every((n) => n === undefined || (finite(n) && n >= 0 && n <= 100)) &&
  (p.powerStrike === undefined || p.powerStrike === true) &&
  [p.takedown, p.tangle].every((cuts) => cuts === undefined || (isRecord(cuts) && Object.entries(cuts).every(([k, n]) => (k === "boss" || k === "greaterBoss") && finite(n) && n >= 0))) &&
  [p.foeAttack, p.foeDefense, p.foeShroud, p.foeCritChance, p.foeCritFactor, p.foeStealOverheal].every((m) => m === undefined || (isRecord(m) && Object.entries(m).every(([id, v]) => isFoeKey(id) && finite(v) && (v as number) >= 0))) &&
  KEY_COLORS.every((k) => finite(p.keys?.[k]));
/** Checks every run passes, whatever its mode; `width` is the mode's board. */
const validCore = (r: any, width: number) =>
  !!r && validOutside(r) && validCounters(r) && validPlayer(r.player, r.outside ? Math.max(width, OUTSIDE_SIZE) : width) && validChanges(r.changes);
const validDelveState = (r: any) => Number.isInteger(r.milestone) && finite(r.milestone);
const TOWER_FIELDS = ["forestArea", "damaged", "enemiesLeft", "summoned", "start", "shrine", "divine", "crystalBoosts"];
const DELVE_FIELDS = ["milestone", "tournament"];
/** Training ranks bought in a run: known rows, each a whole number of
 * ranks, no more than the row reaches in a run with every Limit Break. */
const validRunTraining = (t: any) =>
  isRecord(t) && Object.entries(t).every(([id, n]) => {
    const row = TRAINING.find((r) => r.id === id);
    return !!row && wholeIn(n, 0, trainingCeiling(row));
  });
/** A run's hand: known cards, each once, no more than a hand can hold,
 * STAIRS among them. */
const validHand = (h: any) =>
  Array.isArray(h) && h.length <= MAX_HAND_SLOTS && new Set(h).size === h.length &&
  h.every((id) => CARD_IDS.includes(id)) && h.includes("stairs");
/** A Manual hand: known cards, each once, no more than it can hold, never
 * STAIRS. */
const validManual = (h: any) =>
  Array.isArray(h) && h.length <= MAX_MANUAL_SLOTS && new Set(h).size === h.length &&
  h.every((id) => CARD_IDS.includes(id) && id !== "stairs");
/** Whether a run's hand or Manual hand holds `card`. */
const holds = (r: any, card: unknown) => !!r.hand?.includes(card) || !!r.manual?.includes(card);
/** A run's optional fields, each dropped when malformed. */
const RUN_FIELD_CHECKS = {
  hand: validHand,
  // The hand is checked first: the Manual hand's cards are never in it.
  manual: (v: any, r: any) => validManual(v) && v.length > 0 && v.every((id: CardId) => !r.hand?.includes(id)),
  silver: (v: unknown) => finite(v),
  xp: (v: unknown) => wholeIn(v, 0, 1e9),
  levelBoostUntil: (v: unknown) => finite(v, 1e15) && v > 0,
  ignoreUsed: (v: unknown) => wholeIn(v, 0, 99),
  targetUsed: (v: unknown) => wholeIn(v, 0, 99),
  bombsUsed: (v: unknown) => wholeIn(v, 0, 999),
  provisionsUsed: (v: unknown) => isRecord(v) && Object.entries(v).every(([k, n]) => (USED_PROVISIONS as readonly string[]).includes(k) && wholeIn(n, 1, 999)),
  boosts: (v: unknown) => isRecord(v) && Object.entries(v).every(([k, b]: [string, any]) => (k === "attack" || k === "defense") && isRecord(b) && finite(b.amount) && b.amount >= 0 && wholeIn(b.turns, 1, PROVISION_BOOST_MAX_TURNS)),
  keyFloor: (v: unknown) => wholeIn(v, 0, 1e9),
  venom: (v: unknown) => Array.isArray(v) && v.length > 0 && v.length <= 1000 && v.every((s: any) => isRecord(s) && finite(s.percent) && s.percent > 0 && wholeIn(s.turns, 1, VENOM_TURNS) && wholeIn(s.count, 1, 1e6)),
  snare: (v: unknown) => Array.isArray(v) && v.length > 0 && v.length <= 1000 && v.every((s: any) => isRecord(s) && wholeIn(s.turns, 1, SNARE_TURNS) && wholeIn(s.count, 1, 1e6)),
  sparksUsed: (v: unknown) => wholeIn(v, 0, 99),
  regain: (v: unknown) => isRecord(v) && Object.entries(v).every(([k, n]) => ["ignore", "target"].includes(k) && wholeIn(n, 1, 1e6)),
  ignored: (v: any) => isRecord(v) && wholeIn(v.floor, 0, 1e6) && Array.isArray(v.tiles) && v.tiles.every((t: unknown) => typeof t === "string" && POINT_KEY.test(t)),
  targeted: (v: unknown) => typeof v === "string" && POINT_KEY.test(v),
  // The hands are checked first: a pressed card must be in one.
  focused: (v: unknown, r: any) => holds(r, v),
  training: validRunTraining,
  cardUses: (v: unknown) => isRecord(v) && Object.entries(v).every(([id, n]) => IN_PLACE.has(id as CardId) && wholeIn(n, 1, 1e6)),
  tier: (v: unknown) => wholeIn(v, 2, TIERS),
  preview: (v: unknown) => v === true,
  forestArea: (v: unknown, r: any) => v === "lake" && r.outside === true && (r.tier ?? 1) === 1,
  // HEAL's tree raises the trained chance, up to every potion.
  percentPotions: (v: unknown) => wholeIn(v, 1, 10_000),
  chestOdds: (v: any) => isRecord(v) && Object.keys(v).length === 2 && [v.supply, v.equipment].every((n) => finite(n) && n >= 0 && n <= 100) && v.supply + v.equipment > 0,
  treasureFloor: (v: unknown) => finite(v) && v > 0 && v <= 100,
  goldenFloor: (v: unknown) => finite(v) && v > 0 && v <= 100,
  doorOdds: (v: any) => isRecord(v) && "skeleton" in v && "lockPick" in v
    && Object.entries(v).every(([k, n]) => ["skeleton", "lockPick", "transmute", "wood", "heartPick", "toWood"].includes(k) && finite(n) && n >= 0 && n <= 100)
    && Object.values(v).some((n) => (n as number) > 0),
  // The hands are checked first: every card holding a badge must be in one.
  badges: (v: unknown, r: any) => validRunBadges(v) && Object.keys(v as object).every((card) => holds(r, card)),
  // The hands are checked first: every card with a level copied must be in one.
  handLevels: (v: unknown, r: any) => isRecord(v) && Object.entries(v).every(([card, n]) => holds(r, card) && wholeIn(n, 1, MAX_CARD_LEVEL)),
  // The hand is checked first: each link joins cards side by side in it.
  links: (v: unknown, r: any) => Array.isArray(v) && v.length > 0 && keptLinks(r.hand ?? [], links(v)).length === v.length,
  badgeFloors: (v: unknown) => isRecord(v) && Object.entries(v).every(([k, n]) => (k === "stairward" || k === "skipOpen") && wholeIn(n, 0, 1e6)),
  skipRolls: (v: unknown) => wholeIn(v, 1, 1e9),
  freeRolls: (v: unknown) => isRecord(v) && Object.entries(v).every(([k, n]) => ["offense", "defense", "utility"].includes(k) && wholeIn(n, 1, 1e9)),
  levelSkips: (v: unknown) => isRecord(v) && Object.entries(v).every(([k, s]: [string, any]) => ["hp", "combat"].includes(k) && isRecord(s) && wholeIn(s.skips, 0, 1e9) && wholeIn(s.draws, 1, 1e9) && wholeIn(s.tally, -1e12, LEVEL_SKIP_SURE)),
  shieldRegrow: (v: unknown) => isRecord(v) && wholeIn(v.left, 1, 1e6) && wholeIn(v.of, 1, 1e6),
  goldCombo: (v: unknown) => wholeIn(v, 1, 1e9),
  maxHpBoost: (v: unknown) => finite(v) && v > 0 && v <= 1e9,
  spawns: (v: unknown) => wholeIn(v, 1, 1e9),
  wingsSpentAt: (v: unknown) => wholeIn(v, 0, 1e9),
  guard: (v: unknown) => wholeIn(v, 1, 1e6),
  luck: (v: any) => isRecord(v) && wholeIn(v.of, 1, 1e6) && wholeIn(v.left, 1, v.of),
  quiver: (v: unknown) => v === true,
  miracle: (v: any) => isRecord(v) && wholeIn(v.spent, 1, 99) && finite(v.wait) && v.wait > 0 && v.wait <= 1e6,
  trance: (v: any) => isRecord(v) && wholeIn(v.left, 1, 1e6),
  tranceSpentAt: (v: unknown) => wholeIn(v, 0, 1e9),
  pyre: (v: unknown) => wholeIn(v, 1, 1e6),
  received: (v: unknown) => finite(v) && v > 0,
  smiteTimer: (v: unknown) => wholeIn(v, 1, 1e6),
  stellarFloor: (v: unknown) => finite(v) && v > 0 && v <= 100,
  beamTurns: (v: unknown) => wholeIn(v, 1, 1e12),
  lifespring: validLifespring,
  timeDilation: validDilation,
  phantasm: validPhantasm,
  necroticFrost: validFrost,
  voidwell: validVoidwell,
  familiars: validFamiliarsRun,
  // Kinetic Mallet keeps a combo going up to 4 turns more.
  combo: (v: any) => isRecord(v) && wholeIn(v.next, 1, 1e9) && wholeIn(v.idle, 0, 5),
  gear: validGearRun,
  volleys: (v: any) => isRecord(v) && wholeIn(v.turn, 0, 1e12) && (v.hero === undefined || wholeIn(v.hero, 0, 1e6)) &&
    (v.waited === undefined || wholeIn(v.waited, 1, 1e12)) && (v.rapid === undefined || wholeIn(v.rapid, 1, 1e4)) &&
    (v.foes === undefined || pointMap(v.foes, (n) => wholeIn(n, 0, 1e6))),
  notes: validNotes,
  marks: (v: any) => isRecord(v) && wholeIn(v.floor, 0, 1e6) && wholeIn(v.made, 0, 1e6) &&
    [v.tiles, v.bangs].every((list) => Array.isArray(list) && list.every((t: unknown) => typeof t === "string" && POINT_KEY.test(t))),
  skipped: (v: any) => isRecord(v) && wholeIn(v.floor, 0, 1e6) && Array.isArray(v.tiles) && v.tiles.every((t: unknown) => typeof t === "string" && POINT_KEY.test(t)),
};
/** Drops fields a run of this mode doesn't keep: the other mode's, an
 * older run's chest list, Automove memory and Focus (chests stand in
 * `changes` now, and the memory beside the run), and malformed optional
 * fields. */
function without<R>(r: any, fields: string[]): R {
  for (const k of ["rewards", "known", "visited", "focus", "focusUsed", ...fields]) delete r[k];
  dropInvalid(r, RUN_FIELD_CHECKS);
  return r;
}
/** Validate an untrusted Tower run; null unless it has the shape a
 * TowerRun needs. */
function decodeTowerRun(r: any): TowerRun | null {
  if (!validCore(r, TOWER_WIDTH)) return null;
  // Older runs have no damage history; do not assume a perfect attempt.
  r.damaged = r.damaged !== false;
  dropInvalid(r, { summoned: (v: unknown) => Array.isArray(v) && v.every(Number.isInteger), start: (v: unknown) => Number.isInteger(v) && (v as number) > 0, shrine: validShrineRun, enemiesLeft: (v: unknown) => v === true,
    crystalBoosts: (v: unknown) => isRecord(v) && Object.entries(v).every(([card, b]) => holds(r, card) && isRecord(b) && wholeIn(b.rank, 0, 6) && finite(b.percent, 1e6) && b.percent > 0), divine: (v: unknown) => v === true && !r.outside && (r.tier ?? 1) === 1 });
  return without(r, [...DELVE_FIELDS, "keysSpent", "floors"]);
}
/** Validate an untrusted Delve run; null unless it has the shape a
 * DelveRun needs. */
function decodeDelveRun(r: any): DelveRun | null {
  if (!validCore(r, WIDTH) || !validDelveState(r)) return null;
  dropInvalid(r, { top: Number.isInteger, tournament: isTournamentRun });
  return without(r, TOWER_FIELDS);
}

// --- Mode slices ---
type DecodedMode<R extends Run> = Pick<ModeSave<R>, "run" | "fall" | "lootedTiles" | "runGold" | "runBoostGold" | "runCurrency" | "runRecord" | "runFinds" | "runArcana">;
type RunDecoder<R extends Run> = (raw: any) => R | null;
/** A fall is kept only beside a run whose hero lies fallen. */
function decodeFall(raw: any, run: Run): Fall | null {
  if (run.outside || run.player.hp > 0) return null;
  return { by: typeof raw?.by === "string" ? raw.by : "" };
}
/** Automove's memory, each half kept only when every entry is well formed. */
function decodeMemory(raw: any): AutomoveMemory {
  return {
    known: pointMap(raw?.known, (v) => v === true) ? raw.known : {},
    visited: pointMap(raw?.visited, (v) => finite(v)) ? raw.visited : {},
  };
}
function decodeLootedTiles(raw: any): Record<string, true> {
  const lootedTiles: Record<string, true> = {};
  if (isRecord(raw))
    for (const key of Object.keys(raw))
      if (/^-?\d+:(-?\d+:)?-?\d+,-?\d+(:\w+)?$/.test(key)) lootedTiles[key] = true;
  return lootedTiles;
}
function decodeMode<R extends Run>(s: any, decodeRun: RunDecoder<R>): DecodedMode<R> {
  const run = decodeRun(s?.run);
  return {
    run,
    fall: run ? decodeFall(s.fall, run) : null,
    lootedTiles: decodeLootedTiles(s?.lootedTiles),
    runGold: run ? fraction(s.runGold, 0) : 0,
    runBoostGold: run && s.runBoostGold !== null && s.runBoostGold !== undefined ? fraction(s.runBoostGold, 0) : null,
    runCurrency: run ? count(s.runCurrency, 0) : 0,
    runRecord: !!run && s.runRecord === true,
    runFinds: run ? decodeFinds(s.runFinds) : defaultFinds(),
    runArcana: run ? decodeArcanaRun(s.runArcana) : defaultArcanaRun(),
  };
}
function applyMode<R extends Run>(slice: ModeSave<R>, decoded: DecodedMode<R>) {
  slice.run = decoded.run;
  slice.fall = decoded.fall;
  slice.lootedTiles = decoded.lootedTiles;
  slice.runGold = decoded.runGold;
  slice.runBoostGold = decoded.runBoostGold;
  slice.runCurrency = decoded.runCurrency;
  slice.runRecord = decoded.runRecord;
  slice.runFinds = decoded.runFinds;
  slice.runArcana = decoded.runArcana;
}

// --- Settings, currencies and records ---
function decodeUpgrades(raw: any, d: Save) {
  for (const u of UPGRADES) d.upgrades[u.id] = count(raw?.[u.id], d.upgrades[u.id], u.max);
  // TODO: remove once saves from before the rename are gone (Into the depths).
  d.upgrades.breakthrough ||= count(raw?.delve, 0, 1);
  // TODO: remove once saves from before the rename are gone (Rehearsed steps became Phoenix Spark).
  d.upgrades.phoenixSpark ||= count(raw?.inspirationUndos, 0, 1);
  // TODO: remove once saves from before the rename are gone (the Vanguard Banner's skill was whetstoneProvision).
  d.upgrades.bannerProvision ||= count(raw?.whetstoneProvision, 0, 1);
  // TODO: remove once saves from before the rename are gone (Aether Shield became Soul Shield).
  d.upgrades.soulShield ||= count(raw?.aetherShield, 0, 1);
  // A save from before the first skills (Door & Key, Enemy, Auto-Climb) that
  // owns Combat Stance, which now follows them, owns them too, so its hand
  // keeps DOOR, KEY and ENEMY and plays by itself. TODO: drop in a later save version.
  if (d.upgrades.combatStance) for (const id of ["cardDoorKey", "cardEnemy", "autoClimb"] as const) d.upgrades[id] = Math.max(1, d.upgrades[id]);
  // Path to Wealth and Physician took Pathfinder's and Bombs' places, and now
  // reveal skills a save may own already. TODO: drop in a later save version.
  d.upgrades.pathToWealth ||= Math.min(1, count(raw?.pathfinder, 0, 1) + d.upgrades.pocketMoney);
  d.upgrades.physician ||= Math.min(1, d.upgrades.greaterHeal + d.upgrades.cardBadges + d.upgrades.findYellowKey);
  // More Wealth and the Masteries now reveal skills a save may own already.
  // TODO: drop in a later save version.
  d.upgrades.moreWealth ||= Math.min(1, d.upgrades.interest + d.upgrades.maxInterest + d.upgrades.mug);
  d.upgrades.cardMastery ||= Math.min(1, d.upgrades.keyToHp + d.upgrades.merchant + d.upgrades.keyLessBadges + d.upgrades.keyAtLeastBadges);
  d.upgrades.doorMastery ||= Math.min(1, d.upgrades.cardWoodenDoor + d.upgrades.cardYellowDoor + d.upgrades.heartDoorResilience + d.upgrades.cardHeartDoor);

}
function decodeProgress(s: any, d: Save) {
  d.gold = fraction(s.gold, d.gold);
  d.gems = count(s.gems, d.gems);
  // TODO: drop `ascensionShards` in a later save version (renamed Arcanite).
  d.arcanite = count(s.arcanite ?? s.ascensionShards, d.arcanite);
  d.arcaniteCarry = typeof s.arcaniteCarry === "number" && s.arcaniteCarry >= 0 && s.arcaniteCarry < 1 ? s.arcaniteCarry : 0;
  d.rubies = count(s.rubies, d.rubies);
  d.medals = count(s.medals, d.medals);
  d.vip = count(s.vip, d.vip);
  d.champion = decodeChampion(s.champion);
  d.cells = fraction(s.cells, d.cells);
  d.gemDrop = decodeGemDrop(s.gemDrop);
  d.scarab = decodeScarabDrop(s.scarab);
  d.boosts = decodeBoosts(s.boosts);
  d.goldBoostUntil = count(s.goldBoostUntil, 0, Number.MAX_SAFE_INTEGER);
  d.ads = decodeAds(s.ads);
  for (const g of GOLD_SHOP) d.provisions[g.id] = count(s.provisions?.[g.id], d.provisions[g.id], 999);
  d.xp = count(s.xp, d.xp);
  d.bonusTrainingPoints = count(s.bonusTrainingPoints, d.bonusTrainingPoints);
  decodeTraining(s, d);
  decodeModeRecords(s.tower ?? {}, s.delve ?? {}, d, s);
  applyMode(d.tower, decodeMode(s.tower, decodeTowerRun));
  applyMode(d.delve, decodeMode(s.delve, decodeDelveRun));
  d.delve.memory = decodeMemory(s.delve?.memory);
}
// TODO: drop `beforeTrainerGift` and its uses in a later save version (the
// first trainer used to come free with the skill and wasn't counted).
/** Whether the save is from before the first trainer was hired for Gems,
 * with trainers already at work. */
const beforeTrainerGift = (s: any, d: Save) =>
  typeof s.tutorials?.trainerGift !== "boolean" && (d.upgrades.trainers > 0 || s.trainers > 0);
/** The trainers hired, such a save's free first one counted among them. */
function savedTrainers(s: any, d: Save) {
  const old = beforeTrainerGift(s, d) ? 1 : 0;
  return old + count(s.trainers, 0, TRAINER_GEMS.length - old);
}
/** The hero's Training: ranks, what they were paid with, the ranks trainers
 * finished (their own schedule), the trainers and
 * their jobs, each stat's time credit, the time bank and the boost. */
function decodeTraining(s: any, d: Save) {
  for (const t of TRAINING) d.training[t.id] = count(s.training?.[t.id], d.training[t.id], trainingCeiling(t));
  for (const t of TRAINING) d.trainingPaid[t.id] = decodePaid(s.trainingPaid?.[t.id], t.cost * d.training[t.id]);
  for (const t of TRAINING) d.trainerRanks[t.id] = count(s.trainerRanks?.[t.id], 0, d.training[t.id]);
  d.trainers = savedTrainers(s, d);
  d.trainingJobs = decodeTrainingJobs(s.trainingJobs, trainingSlots(d));
  d.trainingAuto = TRAINING.filter((t) => Array.isArray(s.trainingAuto) && s.trainingAuto.includes(t.id)).map((t) => t.id);
  d.runAutoTrain = TRAINING.filter((t) => Array.isArray(s.runAutoTrain) && s.runAutoTrain.includes(t.id)).map((t) => t.id);
  d.runAutoTrainGroups = (Object.keys(TRAINING_GROUPS) as TrainingGroup[]).filter((g) => Array.isArray(s.runAutoTrainGroups) && s.runAutoTrainGroups.includes(g));
  // Times in ms: credit can run to months, and the boost's end is a timestamp.
  for (const t of TRAINING) d.trainingCredit[t.id] = count(s.trainingCredit?.[t.id], 0, Number.MAX_SAFE_INTEGER);
  d.trainingBank = count(s.trainingBank, 0, Number.MAX_SAFE_INTEGER);
  d.trainingBoostUntil = count(s.trainingBoostUntil, d.trainingBoostUntil, Number.MAX_SAFE_INTEGER);
}
/** Each mode's currency and best. */
function decodeModeRecords(tower: any, delve: any, d: Save, s: any) {
  d.tower.inspiration = count(tower.inspiration, d.tower.inspiration);
  d.tower.best = count(tower.best, d.tower.best);
  // TODO: remove once saves from before the rename are gone (held in the Delve's slice as `courage`).
  d.breakthrough = count(s.breakthrough ?? delve.courage, d.breakthrough);
  d.delve.best = count(delve.best, d.delve.best);
}
/** What a stat's ranks were paid with; a save from before this was kept
 * paid for them all in points (`points`). */
function decodePaid(raw: any, points: number): TrainingPaid {
  if (!raw || typeof raw !== "object") return { points, gold: 0, ms: 0 };
  return { points: count(raw.points, 0), gold: count(raw.gold, 0, Number.MAX_SAFE_INTEGER), ms: count(raw.ms, 0, Number.MAX_SAFE_INTEGER) };
}
/** The ranks in training: only well-formed jobs for distinct rows, up to the slots. */
function decodeTrainingJobs(raw: any, slots: number): TrainingJob[] {
  const jobs: TrainingJob[] = [];
  if (!Array.isArray(raw)) return jobs;
  for (const j of raw) {
    const fits = jobs.length < slots && !jobs.some((o) => o.id === j?.id);
    if (fits && validJob(j)) jobs.push(decodeJob(j));
  }
  return jobs;
}
/** A job for a known row, completing no earlier than it started. */
const validJob = (j: any) =>
  TRAINING.some((t) => t.id === j?.id) && Number.isFinite(j.startedAt) && Number.isFinite(j.completesAt) && j.completesAt >= j.startedAt;
const decodeJob = (j: any): TrainingJob => ({
  id: j.id, startedAt: j.startedAt, completesAt: j.completesAt,
  gold: count(j.gold, 0, Number.MAX_SAFE_INTEGER), ms: count(j.ms, j.completesAt - j.startedAt, Number.MAX_SAFE_INTEGER),
  ranks: Math.max(1, count(j.ranks, 1, 1000)), speed: Math.max(1, count(j.speed, 1, 10)), used: count(j.used, 0, Number.MAX_SAFE_INTEGER),
});
/** Each mode's floor reached, never above its best. */
function decodeReached(s: any, d: Save) {
  for (const mode of ["tower", "delve"] as const) {
    d[mode].reached = count(s?.[mode]?.reached, d[mode].reached);
    d[mode].best = Math.max(d[mode].best, d[mode].reached);
  }
}
/** Each mode's tiers: the highest opened (the Tower's, which the Delve's
 * caves follow), the one selected (its records are the slice's), and the
 * others' records. With Access to Everything on, any tier may be the one
 * selected, and keeps its records, as the player may visit every one. */
function decodeTiers(s: any, d: Save) {
  const open = Math.max(1, count(s?.tower?.tiersOpen, 1, TIERS));
  const reachable = d.settings.accessAll ? TIERS : open;
  for (const mode of ["tower", "delve"] as const) {
    const raw = s?.[mode], slice = d[mode];
    slice.tiersOpen = open;
    slice.tier = Math.max(1, Math.min(reachable, count(raw?.tier, 1)));
    if (isRecord(raw?.tierRecords)) decodeTierRecords(raw.tierRecords, slice, reachable);
  }
}
type TieredSlice = Pick<ModeSave, "tier" | "tierRecords">;
/** The records of each tier reachable but not selected. */
function decodeTierRecords(raw: Record<string, any>, slice: TieredSlice, reachable: number) {
  for (const [key, r] of Object.entries(raw)) {
    if (!isOtherTier(key, slice, reachable) || !isRecord(r)) continue;
    const reached = count(r.reached, 0);
    slice.tierRecords[key] = { best: Math.max(reached, count(r.best, 0)), reached };
  }
}
/** Whether `key` names a reachable tier other than the one selected. */
const isOtherTier = (key: string, slice: TieredSlice, reachable: number) =>
  /^[1-9]$/.test(key) && Number(key) <= reachable && Number(key) !== slice.tier;
type VersionStep = (s: any, d: Save) => void;
/** What each save version carries beyond upgrades and settings. A Map, so
 * lookups match versions strictly (no "3" or prototype keys). */
const VERSION_STEPS = new Map<unknown, VersionStep[]>([
  [3, [decodeProgress]],
  [4, [decodeProgress]],
]);
/** Whether `decode` reads saves of `version`. */
export const decodableVersion = (version: unknown) => VERSION_STEPS.has(version);
/** The saved hand's cards the player owns, in order, each once and no
 * more than the hand holds (`slots`), or the base hand when the save has
 * none or lost its STAIRS card, which every hand must hold. */
/** The well-formed links of `raw`: pairs of card ids. */
function links(raw: unknown): CardLink[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((l): l is CardLink => Array.isArray(l) && l.length === 2 && l.every((id) => CARD_IDS.includes(id)));
}
function decodeHand(raw: any, owned: CardId[], slots: number): CardId[] {
  if (!Array.isArray(raw)) return [...BASE_HAND];
  const hand = [...new Set(raw.filter((id): id is CardId => owned.includes(id)))].slice(0, slots);
  return validHand(hand) ? hand : [...BASE_HAND];
}
/** The saved Manual hand's cards the player owns and the hand doesn't
 * hold (`owned`), in order, each once and no more than it holds. */
function decodeManual(raw: any, owned: CardId[], slots: number): CardId[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((id): id is CardId => owned.includes(id) && id !== "stairs"))].slice(0, slots);
}
/** The dots' dismissals; a save without them has seen, and met, the deck
 * it holds and its cards' levels. */
function decodeSeen(s: any, d: Save): Save["seen"] {
  const held = deckCards(d.upgrades, d.goals), known = (raw: unknown) => Array.isArray(raw) ? CARD_IDS.filter((id) => raw.includes(id)) : held;
  const cardLevels = s?.cardLevels === undefined ? totalCardLevels(d) : count(s.cardLevels, 0);
  return { level: count(s?.level, 0), training: count(s?.training, 0), archives: count(s?.archives, 0), cards: known(s?.cards), cardLevels, met: known(s?.met) };
}
/** The top speed the run's speed arrows reach for good: Movement Speed's
 * research and skill, without a run's boons. */
export function topSpeed(save: Pick<Save, "archives" | "upgrades">) {
  return researched(save.archives, "moveSpeed") + save.upgrades.speedUp;
}
/** A save from before the class cards: ANGEL WINGS (card and skill) is
 * HEALER, FLYING ENEMY (card and Goal) RANGER, GK, BK and RK SIPHON (cards and
 * skills) MERCHANT, ROGUE and BARBARIAN, and a run's spent Angel Wings spent
 * on floor 0. TODO: remove once saves from before the rename are gone. */
const renamedCards = (raw: string | null) =>
  raw?.replaceAll('"angelWings"', '"healer"').replaceAll('"flyingEnemyCard"', '"rangerCard"').replaceAll('"flyingEnemy"', '"ranger"').replaceAll('"wingsSpent":true', '"wingsSpentAt":0')
    .replaceAll('"keySiphon"', '"merchant"').replaceAll('"blueSiphon"', '"rogue"').replaceAll('"redSiphon"', '"barbarian"') ?? null;
export function decode(raw: string | null): Save {
  const d = defaults();
  try {
    // TODO: remove once saves from before the class cards are gone (ANGEL WINGS became HEALER, FLYING ENEMY RANGER).
    const s = JSON.parse(renamedCards(raw) ?? "null") ?? {};
    // First: the Shop's perks add archivists and trainers.
    d.entitlements = decodeEntitlements(s.entitlements);
    decodeUpgrades(s.upgrades, d);
    d.archives = decodeArchives(s.archives, premiumArchivists(d));
    d.settings = decodeSettings(s.settings);
    for (const step of VERSION_STEPS.get(s.version) ?? []) step(s, d);
    d.equipment = decodeEquipment(s.equipment);
    d.shop = decodeShop(s.shop);
    d.goals = decodeGoals(s.goals);
    d.tournament = decodeTournament(s.tournament);
    d.mail = decodeMail(s.mail);
    d.missions = decodeMissions(s.missions);
    d.events = decodeEvents(s.events);
    d.relics = decodeRelics(s.relics);
    d.divineRelics = decodeDivineRelics(s.divineRelics);
    d.gifts = decodeGifts(s.gifts);
    d.catacombs = decodeCatacombs(s.catacombs);
    settlePerks(d);
    d.review = decodeReview(s.review);
    d.shrines = decodeShrines(s.shrines);
    d.arcana = decodeArcana(s.arcana);
    d.familiars = decodeFamiliars(s.familiars);
    d.codex = decodeCodex(s.codex);
    d.themes = decodeThemes(s.themes);
    d.music = decodeMusic(s.music);
    const trial = decodeTrial(s.provingGrounds);
    d.trialAccess = decodeTrialAccess(s.trialAccess);
    if (trial) d.provingGrounds = trial;
    // The boost runs for good only while a pack that grants it is owned.
    if (permanentBoost(d)) d.trainingBoostUntil = BOOST_FOREVER;
    else if (d.trainingBoostUntil === BOOST_FOREVER) d.trainingBoostUntil = 0;
    // With Ad-Disable there is no Gold ad, so no time stored by one.
    if (adsOff(d)) d.goldBoostUntil = 0;
    decodeReached(s, d);
    decodeTiers(s, d);
    // Slots bought with Gems count only with Larger Hand, which opens them.
    if (d.upgrades.largerHand) d.handSlots = count(s.handSlots, 0, HAND_SLOT_GEMS.length);
    d.hand = decodeHand(s.hand, deckCards(d.upgrades, d.goals), handSlots(d));
    d.cardLinks = keptLinks(d.hand, links(s.cardLinks));
    if (d.upgrades.manualHand) {
      d.manualSlots = count(s.manualSlots, 0, HAND_SLOT_GEMS.length);
      d.manualHand = decodeManual(s.manualHand, deckCards(d.upgrades, d.goals).filter((id) => !d.hand.includes(id)), manualSlots(d));
    }
    d.cardXp = decodeCardXp(s.cardXp);
    d.cardAscension = decodeCardAscension(s.cardAscension);
    d.cardCrystals = decodeCardCrystals(s.cardCrystals, CARD_IDS);
    d.badges = decodeBadges(s.badges, d.upgrades, researched(d.archives, "badgeSlots"), d.goals);
    for (const k of ["story", "arcana", "deck", "removeCard", "addCard", "upgrades", "gear", "onTheJob", "speed", "climb", "keys", "autoClimb", "stuck", "enemy", "enter", "training", "delve", "chamber", "research", "archives", "goals", "autoClimbHint", "trainerGift", "trainers", "towerTwo", "caravan", "elixir"] as const) d.tutorials[k] = s.tutorials?.[k] === true;
    // A player whose first climb ended before the Divine Portal has looped through time already: they hold the Chrono Anchor.
    if (d.tutorials.chamber && !hasAnchor(d)) d.divineRelics = decodeDivineRelics([...d.divineRelics, "chronoAnchor"]);
    // A player who already has a trainer from before the gift needs no lesson on hiring one.
    if (beforeTrainerGift(s, d)) d.tutorials.trainerGift = d.tutorials.trainers = true;
    // A player who has already researched in the Archives needs no lesson on them.
    if (d.archives.history.length || d.archives.slots.some((slot) => slot.job)) d.tutorials.research = d.tutorials.archives = true;
    // Nor one who has already claimed a Goal its lesson.
    if (Object.values(d.goals.claimed).some((floors) => floors.length)) d.tutorials.goals = true;
    // A save from before the reminder has been shown the speed it reaches now.
    d.speedTaught = typeof s.speedTaught === "number" ? count(s.speedTaught, 0) : topSpeed(d);
    for (const k of ["inspiration", "breakthrough"] as const) d.treeNotices[k] = s.treeNotices?.[k] === true;
    // TODO: remove once saves from before the rename are gone.
    d.treeNotices.breakthrough ||= s.treeNotices?.courage === true;
    d.seen = decodeSeen(s.seen, d);
    d.profile = decodeProfile(s.profile);
    backfillProfile(d);
    d.offline = decodeOffline(s.offline);
  } catch {}
  return d;
}
export function load(): Save {
  return loadProfile().save;
}
/** What the retired atlas switch's recovery stored for a profile that had not
 * chosen a hero yet: still a new profile. TODO: drop in a future save version. */
const FIRST_PROFILE_WITHOUT_ATLAS = JSON.stringify({ settings: { experimentalAtlas: false }, heroChoicePending: true });
/** An absent save needs a hero choice. A legacy save keeps the original hero. */
export function loadProfile(): { save: Save; isNew: boolean } {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return { save: decode(raw), isNew: raw === null || raw === FIRST_PROFILE_WITHOUT_ATLAS };
  } catch {
    return { save: defaults(), isNew: true };
  }
}
export function persist(save: Save): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
