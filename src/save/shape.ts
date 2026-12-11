/** The shape of the save: each mode's slice (`ModeSave`) and everything kept between runs (`Save`). save/save.ts loads and decodes it. */
import type { CardCrystals } from "../crystals/crystals.ts";
import type { ChampionSave } from "../shop/champion.ts";
import type { GiftSave } from "../economy/gifts.ts";
import type { CatacombSave } from "../catacombs/state.ts";
import type { ReviewSave } from "../review-prompt.ts";
import type { TrainingJob, TrainingPaid } from "../progression/training-jobs.ts";
import type { TierRecord } from "../tiers.ts";
import type { ThemeId } from "../theme-collection.ts";
import type { ArchivesSave } from "../progression/archives.ts";
import type { ShrinesSave } from "../shrines.ts";
import type { ArcanaRun, ArcanaSave } from "../arcana/arcana.ts";
import type { CardId, CardLink } from "../cards/cards.ts";
import type { BadgesSave } from "../cards/badges.ts";
import type { CardAscensions } from "../cards/levels.ts";
import type { GoldItemId } from "../economy/provisions.ts";
import type { TrainingGroup, TrainingId } from "../progression/training.ts";
import type { UpgradeId } from "../progression/upgrades.ts";
import type { EquipmentSave } from "../equipment/inventory.ts";
import type { GemDrop } from "../economy/gems.ts";
import type { RunFinds } from "../run-notes.ts";
import type { Settings } from "./settings.ts";
import type { EntitlementId } from "../shop/entitlements.ts";
import type { ShopSave } from "../shop/ledger.ts";
import type { GoalsSave } from "../goals.ts";
import type { TournamentSave } from "../tournament/progress.ts";
import type { MailSave } from "../mail/progress.ts";
import type { MissionsSave } from "../missions/progress.ts";
import type { EventsSave } from "../events/progress.ts";
import type { FamiliarsSave } from "../familiars/save.ts";
import type { Profile } from "./profile.ts";
import type { OfflineSave } from "../offline-gold.ts";
import type { TowerRun, DelveRun, AutomoveMemory, Run, Fall } from "../runs.ts";
export type ModeSave<R extends Run = Run> = {
  /** Set while the run's hero lies fallen (a run inside at 0 HP). */
  fall: Fall | null;
  best: number;
  reached: number;
  run: R | null;
  /** Keys of `${seed}:${x},${y}` (delve) or `${seed}:${height}:${x},${y}`
   * (tower) for every enemy kill / treasure chest that has already paid out
   * persistent rewards, kept outside `run` so it blocks the same physical
   * kill/chest from paying out twice. */
  lootedTiles: Record<string, true>;
  /** Gold picked up during the current run, kept outside `run` like
   * `lootedTiles`. */
  runGold: number;
  /** The Gold the current run found while the Gold ad's boost lasted,
   * before the boost (it banked `GOLD_BOOST_FACTOR` times this), or null
   * while the boost hasn't run during the run; for the run's end dialog. */
  runBoostGold: number | null;
  /** The mode's currency (the Tower's Inspiration; the Delve pays none)
   * earned during the current run, from milestones and areas cleared, kept
   * beside `runGold`. */
  runCurrency: number;
  /** What the current run found for good (materials,
   * Lore, Gems, equipment), for its notes (run-notes.ts), kept beside
   * `runGold`. */
  runFinds: RunFinds;
  /** What the current run has done with its arcana (arcana/arcana.ts), kept
   * beside `runGold`. */
  runArcana: ArcanaRun;
  /** Whether the current run has climbed past the tier's record (`reached`
   * as the run began), for the run's end dialog. */
  runRecord: boolean;
  /** The numbered tower (or delve) selected: the slice's records (`best`,
   * and `reached`) are this tier's. */
  tier: number;
  /** The highest tier opened, from 1 to `TIERS`: the Tower's, which the
   * Delve's caves follow. */
  tiersOpen: number;
  /** The other tiers' records, by tier, while another is selected. */
  tierRecords: Record<string, TierRecord>;
};
/** The skill trees a run's currency calls the player back to. */
export type NoticeTree = "inspiration" | "breakthrough";
export type Save = {
  trialAccess: import("../proving-grounds/access.ts").TrialAccess;
  /** A separate encounter; ordinary mode runs remain untouched. */
  provingGrounds?: import("../proving-grounds/trial.ts").TrialState;
  version: 4;
  tower: ModeSave<TowerRun> & {
    inspiration: number;
  };
  delve: ModeSave<DelveRun> & { memory: AutomoveMemory };
  /** The premium currency, kept between runs like Gold (economy/gems.ts). */
  /** Breakthrough points: one for each Tower Goal claimed (goals.ts),
   * spent on the Breakthrough tree. */
  breakthrough: number;
  gems: number;
  /** Arcanite: a limited currency, kept between runs, spent on Arcana; bought
   * in the Shop's limited packs and won in tournaments. */
  arcanite: number;
  /** The part of an Arcanite relics' Arcanite earned has added toward the
   * next (economy/relic-effects.ts `relicArcanite`), from 0 to below 1. */
  arcaniteCarry: number;
  /** Rubies: kept between runs, dropped by bosses and Greater Bosses, and
   * spent ascending cards (cards/levels.ts). */
  rubies: number;
  /** The Arcana bought, and the choice waiting (arcana/arcana.ts). */
  arcana: ArcanaSave;
  /** The familiars hatched, with their levels and switches (familiars/save.ts). */
  familiars: FamiliarsSave;
  /** What the Codex remembers the player has come across: arcana seen and
   * Uniques owned (codex/discovery.ts). */
  codex: import("../codex/discovery.ts").CodexSave;
  /** Medals: a limited currency, kept between runs, paid by the weekly
   * mission rewards (missions/catalog.ts) and Events' missions
   * (events/catalog.ts), spent in events' Stores (events/store.ts). */
  medals: number;
  /** VIP Points: paid by every real-money Shop purchase, a fixed amount
   * for its price (shop/offers.ts `Price`), kept by Erase All; nothing
   * spends them yet. */
  vip: number;
  /** Champion Status's own state (shop/champion.ts): the Daily Training
   * Points' last claim and the One Piece Tickets; kept by Erase All. */
  champion: ChampionSave;
  /** Lore: dropped by Greater Bosses, kept between runs with their
   * fractions (a badge's scale can change a drop), spent on the Archives'
   * Speed Ups (progression/speed-ups.ts). */
  cells: number;
  /** Where the Gems found on floors and the ad button's stand: never part
   * of a run. */
  gemDrop: GemDrop;
  /** Where the Golden Scarabs stand, a timed find like the floor Gem, and
   * the saved stream their boosts are picked from (`boosts/scarabs.ts`). */
  scarab: import("../boosts/scarabs.ts").ScarabDrop;
  /** The boosts running, each's end (`boosts/boosts.ts`): kept with the
   * profile, so they run on between runs and while the game is closed. */
  boosts: import("../boosts/boosts.ts").BoostsSave;
  /** When the Gold ad's boost (Gold found ×1.5) runs out, as a wall-clock
   * timestamp (ms): `economy/gold-boost.ts`. */
  goldBoostUntil: number;
  /** The ad series: ads watched toward its prizes, those claimed, and the
   * Gold boost and Ad-Disable discount they give (`ads/series.ts`). */
  ads: import("../ads/series.ts").AdsSave;
  gold: number;
  provisions: Record<GoldItemId, number>;
  xp: number;
  /** Training points earned beyond the hero's levels: one for each weekly
   * mission reward claimed (missions/catalog.ts). */
  bonusTrainingPoints: number;
  /** Ranks of each stat trained, with training points (earned per level)
   * or by a trainer for Gold. */
  training: Record<TrainingId, number>;
  /** What each stat's ranks were paid with, which a reset returns: the
   * training points spent, the Gold, and the trainers' time (ms). Ranks
   * bought with Dev free purchases paid nothing. */
  trainingPaid: Record<TrainingId, TrainingPaid>;
  /** Ranks of each stat trainers have finished: the trainers' own schedule
   * (Gold and time), apart from ranks bought with training points. */
  trainerRanks: Record<TrainingId, number>;
  /** Ranks being trained by a trainer now (their Gold is paid), each done
   * when the wall clock reaches it. */
  trainingJobs: TrainingJob[];
  /** Stats whose trainer starts the next rank as soon as one is done, when
   * the Gold is there (the Training tab's auto-continue boxes). */
  trainingAuto: TrainingId[];
  /** Auto-Train's switches, kept from run to run: the rows bought with
   * the run's Silver as each floor begins, and the Training groups switched
   * on (a row counts only while its group is on too). */
  runAutoTrain: TrainingId[];
  runAutoTrainGroups: TrainingGroup[];
  /** Each stat's time credit: training time (ms) given back when its rank
   * in training was stopped (by hand, or bought with points) or the stat
   * reset, taken off that stat's next ranks until it is used up. */
  trainingCredit: Record<TrainingId, number>;
  /** The time bank: training time (ms) a Gem reset returned, taken off any
   * stat's next ranks (after that stat's own time credit) until used up. */
  trainingBank: number;
  /** When the training boost (ranks in training go twice as fast) runs
   * out, as a wall-clock timestamp (ms). */
  trainingBoostUntil: number;
  /** Trainers bought with Gems: each lets one more stat train at once. */
  trainers: number;
  upgrades: Record<UpgradeId, number>;
  settings: Settings;
  /** Equipment, opened by Tower II's floor 60 Goal: the pieces owned, what each mode's
   * hero wears, the upgrade materials, and the Gem pulls' pity
   * (equipment/inventory.ts). */
  equipment: EquipmentSave;
  /** The active hand: the cards that move the hero inside a run, in
   * priority order. Set up before a run; a new profile starts with the
   * base hand. */
  hand: CardId[];
  /** The hand's Card Groups: links between cards side by side in it, each
   * dropped once either card moves out of place (cards/cards.ts). */
  cardLinks: CardLink[];
  /** Each card's XP toward its levels (cards/levels.ts), gained in runs;
   * a card with none is left out. */
  cardXp: Partial<Record<CardId, number>>;
  /** How many times each card has ascended, raising its max level ten
   * each time (cards/levels.ts); a card that never has is left out. */
  cardAscension: CardAscensions;
  /** The Mana Crystal working on each card and its turns left
   * (crystals/crystals.ts), kept from one Tower climb to the next; a card
   * without one is left out. */
  cardCrystals: CardCrystals;
  /** Hand slots bought with Gems (after Larger Hand's). */
  handSlots: number;
  /** The Manual hand (Manual Hand): cards the next run holds, as the hand
   * does, but that act only when pressed. Never STAIRS, and never a card
   * the hand holds. */
  manualHand: CardId[];
  /** Manual hand slots bought with Gems (after its first). */
  manualSlots: number;
  /** The card badges owned, which card holds each, and where their
   * draws' stream stands (cards/badges.ts). */
  badges: BadgesSave;
  /** Tutorials the player has finished: on the Deck page `deck`,
   * reordering the hand; `removeCard`, taking a card out of it; `addCard`,
   * the note on adding cards from the deck; `upgrades`, opening the
   * Upgrades page once the first Inspiration is earned; `gear`, opening
   * the Gear page once the Gear skill is owned; `onTheJob`, opening and
   * closing a Training group under the hand in the first run after On the
   * Job; `speed`, speeding the hand up on the second floor; `climb`, the
   * first run's note, done once the STAIRS card is pressed; `keys`, DOOR
   * or KEY pressed after the note pointing at them; `stuck`, End Run
   * pressed after the first stuck run's note; `enemy`, set while the note
   * that an enemy blocks the way has sent the player to buy Enemy, until a
   * run goes inside; and in the forest `enter`, the note to try
   * again once Door & Key is owned, dismissed (or a run entered), `delve`, opening the Delve
   * once a tournament opens it, `chamber`, the first Tower run
   * ended, after which a new floor's "A new chamber opens." no longer
   * rises over the board, and once the Archives skill is owned, `research`, opening the Research page, led there
   * from the Tower's forest, then `archives`, its note on the Archives tab
   * dismissed; `goals`, opening the Goals page, led there from the Tower's
   * forest once a reward waits; and `autoClimbHint`, the note on floor 4
   * before Auto-Climb is owned, dismissed (or the climb ended); and
   * `story`, the forest's story told through, after the first climb. */
  tutorials: { story: boolean; arcana: boolean; deck: boolean; removeCard: boolean; addCard: boolean; upgrades: boolean; gear: boolean; onTheJob: boolean; speed: boolean; climb: boolean; keys: boolean; autoClimb: boolean; stuck: boolean; enemy: boolean; enter: boolean; training: boolean; delve: boolean; chamber: boolean; research: boolean; archives: boolean; goals: boolean; autoClimbHint: boolean; trainerGift: boolean; trainers: boolean; towerTwo: boolean; caravan: boolean; elixir: boolean };
  /** The top speed the run's speed arrows reached for good (Movement Speed
   * skills and research, not a run's boons) when the › arrow was last
   * pointed out: once it rises past this, a run points at › again. */
  speedTaught: number;
  /** Per tree: its currency earned since the tree was last shown (a Tower
   * run's Inspiration, ended; a Goal's Breakthrough point, claimed), so its
   * tab (and the Upgrades tab) wear a dot in the forest while a skill there
   * can be bought. */
  treeNotices: Record<NoticeTree, boolean>;
  /** What the HUD's dots were last dismissed at: the hero's `level` and the
   * Archives' `archives` events (levels completed plus archivists hired)
   * when the Research page was last opened, which the run's Research
   * button compares; the hero's `training` level when the Research page's
   * Training tab last showed, which that tab's dot compares; the deck's
   * `cards` and the levels of all its cards summed (`cardLevels`) when the
   * Deck page was last opened, which the Deck tab compares; and the cards
   * the player has `met` on the Deck page (pressed for details, moved,
   * added to the hand or given a badge), the rest wearing NEW there. */
  seen: { level: number; training: number; archives: number; cards: CardId[]; cardLevels: number; met: CardId[] };
  /** The Archives' archivists, completed research and its history
   * (progression/archives.ts). */
  archives: ArchivesSave;
  /** Permanent perks bought in the Shop (shop/entitlements.ts). Erasing
   * progress keeps them: they were paid for. */
  entitlements: EntitlementId[];
  /** The Shop's purchase counts, transaction history and last confirmed
   * server time (shop/ledger.ts); what was bought lives with its owner. */
  shop: ShopSave;
  /** The Goals screen's checkpoint rewards claimed in each tower, and the
   * premium ones (goals.ts). */
  goals: GoalsSave;
  /** The Tournament's Tickets, league, and what the player last heard of
   * each tournament entered (tournament/progress.ts). */
  tournament: TournamentSave;
  /** Mail the server pushed: the inbox it last reported, what was read,
   * removed and claimed here (mail/progress.ts). */
  mail: MailSave;
  /** The daily missions given, the week's tally and rewards claimed, and
   * what has counted toward them (missions/progress.ts). */
  missions: MissionsSave;
  /** The running Event's missions and what has counted toward them, and
   * the events boosted (events/progress.ts). */
  events: EventsSave;
  /** The relics owned, by id (economy/relics.ts), each once, kept between runs. */
  relics: string[];
  /** The Divine Relics owned (divine.ts), each once, kept between runs. */
  divineRelics: import("../divine.ts").DivineRelicId[];
  /** The gifts received, how many of each, and their saved stream (economy/gifts.ts), kept between runs. */
  gifts: GiftSave;
  /** The Catacombs: the run under way and its number, best halls, the spawn
   * stream, the clock and bank, MXP and magic skill points, Spirit and
   * Ingots (catacombs/state.ts), kept between runs but for the run. */
  catacombs: CatacombSave;
  /** The Review Prompt's button: when it was last pressed, and whether it is done with (review-prompt.ts). */
  review: ReviewSave;
  /** The Shrine Boons page's choices, kept between runs (shrines.ts). */
  shrines: ShrinesSave;
  /** The UI and Game themes owned (theme-collection.ts), each once, in
   * catalog order, bought in events' Stores. Each pays Gold for good. */
  themes: ThemeId[];
  /** The bonus tracks owned (events/music.ts), each once. Each pays Gold
   * for good. */
  music: string[];
  /** The player profile: when it was made and its lifetime tallies, the
   * currencies earned and Training and research done (save/profile.ts). */
  profile: Profile;
  /** The latest Tower climbs' Gold and time, when the app was last open,
   * and the Offline Gold owed (offline-gold.ts). */
  offline: OfflineSave;
};
