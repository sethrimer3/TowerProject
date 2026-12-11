/** The Codex (docs/agents/codex.md): the player's reference to the game,
 * a category a tab. This module holds what each category shows, as plain
 * data read from the save and the game's own catalogs; `ui/codex-page.ts`
 * draws it. What the player hasn't reached shows as ??? (`hidden`), and a
 * category not yet open can't be chosen; Access to Everything shows all.
 *
 * A future major game experience that doesn't break down into a category
 * of its own gets a topic in `GENERAL_TOPICS`. */
import { BAR_NAMES, FORGE_ORES } from "../equipment/forge.ts";
import type { Save } from "../save/shape.ts";
import { seesAll } from "../access.ts";
import { CARDS, CARD_IDS, deckCards, type CardId } from "../cards/cards.ts";
import { levelIn, nextAscension, powersShownTo, readyToAscend } from "../cards/levels.ts";
import { CARD_RARITY_NAMES, rarityAt } from "../cards/rarity.ts";
import { BADGES, BADGE_IDS, badgeDef, badgeValue, levelProgress, ownedLevel, type BadgeId } from "../cards/badges.ts";
import { TREES, skillAvailable, skillHidden, treeOpen, type TreeId } from "../progression/skill-trees.ts";
import { UPGRADES, cost, type UpgradeId } from "../progression/upgrades.ts";
import { upgradeText, researchOpen, trainedBoost, trainingPoints, trainingShown } from "../progression/loadout.ts";
import { whole } from "../whole.ts";
import { TRAINING, TRAINING_GROUPS, type TrainingGroup } from "../progression/training.ts";
import { ARCANA, ARCANUM_IDS, arcanaOpen, levelsOf, valuesAt, type ArcanumId } from "../arcana/arcana.ts";
import { CATEGORIES, CATEGORY_IDS, EQUIP_MATERIALS, EQUIP_MATERIAL_IDS, STARTER_CATEGORIES, uniquesOf, type CategoryId } from "../equipment/catalog.ts";
import { ROSTER_STRENGTHS, ROSTER_PROFILES } from "../enemies/roster.ts";
import { traitOdds, type Trait } from "../enemies/odds.ts";
import { enemyShare } from "../enemies/schedule.ts";
import { TIERS } from "../tiers.ts";
import { goalCheck, goalUnlocked } from "../goals.ts";
import { levelForXp } from "../progression/xp.ts";
import { TRIALS, TRIAL_IDS } from "../proving-grounds/catalog.ts";
import { BOONS, BOON_IDS, boonLabel, shrinesOpen, type BoonDef } from "../shrines.ts";
import { ENVIRONMENTS, ENVIRONMENT_IDS, type EnvironmentId } from "../environments.ts";
import { RESEARCH, RESEARCH_IDS, describe, researchBoost, researchLevel, researched, status } from "../progression/archives.ts";
import { firstLevelOf } from "../cards/rarity.ts";
import { FAMILIARS, FAMILIAR_IDS, statAt, statValue } from "../familiars/catalog.ts";
import { isChampion } from "../shop/champion.ts";
import { ARCANUM_BRIEFS, CARD_BRIEFS, FAMILIAR_BRIEFS, PROFILE_BRIEFS, STRENGTH_BRIEFS, TRAIT_BRIEFS, UNDEAD_BRIEFS } from "./briefs.ts";
import { catacombsOpen } from "../catacombs/open.ts";
import { INGOTS, SPIRIT_RARITIES, UNDEAD, UNDEAD_IDS } from "../catacombs/catalog.ts";
import type { EnemyStrength } from "../entities.ts";

/** The doors the Codex pictures, each as its coloured tile. */
export type CodexDoor = "yellow" | "blue" | "red" | "wood" | "triune" | "heart";
/** What an entry's icon is, for the page to draw: a kind and its id. */
export type CodexIcon =
  | { kind: "kit" | "ui" | "item" | "currency" | "mark" | "card" | "badge" | "skill" | "arcanum" | "equip" | "equipCategory" | "material" | "bar" | "strength" | "trait" | "training" | "boon" | "research" | "trial" | "environment" | "familiar" | "undead"; id: string }
  | { kind: "door"; id: CodexDoor }
  | null;
/** Where a link leads: a page, and what to open on it. */
export type CodexTarget =
  | { page: "shop"; offer?: string }
  | { page: "goals" | "tournament" | "missions" | "events" | "relics" | "shrines" }
  | { page: "deck"; card?: CardId }
  | { page: "upgrades"; tree: TreeId; skill?: UpgradeId }
  | { page: "research"; tab: "training" | "archives" }
  | { page: "gear"; screen: "equipment" | "arcana" };
/** A button to another page: its words, where it leads, and whether it can
 * be followed now (a forest-only page can't from inside a climb). */
export type CodexLink = { label: string; to: CodexTarget; open: boolean; note?: string; rubies?: number; gems?: number };
/** One entry: its icon, name and brief; `hidden` draws it as ???. `facts`
 * are its details as label and value rows, `lines` free lines, shown
 * when the entry is expanded (`expand`); `card` asks the page for that
 * card's powers at its level too, up to rarity rank `upTo`. A single stat
 * or rank is `status`, after the name, with nothing to expand. `beside`
 * is a second icon, `tips` a list under the brief and `closing` the line
 * after it. */
export type CodexEntry = {
  id: string;
  icon: CodexIcon;
  name: string;
  brief: string;
  hidden?: boolean;
  facts?: readonly (readonly [string, string])[];
  lines?: readonly string[];
  card?: { id: CardId; level: number; upTo: number };
  status?: string;
  beside?: CodexIcon;
  tips?: readonly string[];
  closing?: string;
  link?: CodexLink;
  /** Called out (a card ready to ascend). */
  ready?: boolean;
  /** Newly revealed and not yet read: the page puts a dot on it (a hint not yet expanded). */
  fresh?: boolean;
};
/** A collapsible group of entries; `table` draws them as rows of the run's
 * enemy table instead of a list, and `prose` is a passage of paragraphs in
 * their place (the Story's chapters). */
export type CodexSection = { id: string; title: string; entries: CodexEntry[]; hint?: string; collapsed?: boolean; table?: boolean; prose?: readonly string[] };
export type CodexCategoryId =
  | "general" | "hints" | "story" | "currencies" | "elements" | "cards" | "badges" | "inspiration" | "breakthrough" | "training"
  | "arcana" | "familiars" | "equipment" | "enemies" | "combat" | "shrines" | "environments" | "catacombs" | "archives";
/** A category; `fresh` puts a dot on its tab: open, though a new profile's
 * isn't, and not yet shown (the Hints, a hint revealed since they last were). */
export type CodexCategory = { id: CodexCategoryId; name: string; icon: CodexIcon; open: boolean; summary: string; links: CodexLink[]; sections: CodexSection[]; fresh?: boolean };
/** The categories a new profile opens: they never wear a new category's dot. */
export const FRESH_OPEN = ["general", "currencies", "elements", "cards", "enemies", "combat"] as const satisfies readonly CodexCategoryId[];
/** A category a new profile doesn't open. */
type LaterCategoryId = Exclude<CodexCategoryId, (typeof FRESH_OPEN)[number]>;

/** What the Codex reads: the save, whether a climb is under way (forest-only
 * pages can't open from it), and the run's arcana, lent ones too. */
export type CodexSource = {
  save: Save;
  inside: boolean;
  tournament: boolean;
  events: boolean;
  held: readonly ArcanumId[];
  /** The Silver the climb under way holds. */
  silver?: number;
};

const HIDDEN = "???";
const capitalized = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const n = (v: number) => Math.round(v).toLocaleString("en-US");
const hidden = (id: string, icon: CodexIcon = null): CodexEntry => ({ id, icon, name: HIDDEN, brief: "", hidden: true });
/** Entries shown as themselves when `known`, as ??? otherwise (all with Access to Everything). */
const shownIf = (src: CodexSource, known: boolean, entry: CodexEntry): CodexEntry =>
  known || seesAll(src.save) ? entry : hidden(entry.id);
/** A link to a page only the forest opens. */
const forestLink = (src: CodexSource, label: string, to: CodexTarget, extra: Partial<CodexLink> = {}): CodexLink =>
  ({ label, to, open: !src.inside, ...(src.inside ? { note: "Open it from the forest." } : {}), ...extra });
const anywhereLink = (label: string, to: CodexTarget): CodexLink => ({ label, to, open: true });

/** The highest floor completed in tower `tier`. */
function towerBest(save: Save, tier: number) {
  const slice = save.tower;
  return tier === slice.tier ? slice.best : slice.tierRecords[tier]?.best ?? 0;
}
/** Whether any tower opened has climbed past floor `floor(tier)`. */
const towerReached = (save: Save, floor: (tier: number) => number) => {
  for (let t = 1; t <= save.tower.tiersOpen; t++) if (towerBest(save, t) >= floor(t)) return true;
  return false;
};

/** When each category a new profile doesn't open opens, Access to
 * Everything aside: cheap enough for the HUD to ask on every refresh
 * (`codexNews`), and what each category's own `open` reads. */
export const LATER_OPENS: Record<LaterCategoryId, (src: CodexSource) => boolean> = {
  hints: (src) => HINTS.some((h) => h.open(src.save)),
  story: (src) => storyChapters(src).some(([told]) => told),
  badges: ({ save: s }) => s.upgrades.cardBadges > 0,
  inspiration: ({ save: s }) => s.profile.earned.inspiration > 0,
  breakthrough: ({ save: s }) => treeOpen(TREES.find((t) => t.id === "breakthrough")!, s.upgrades),
  training: ({ save: s }) => researchOpen(s),
  arcana: (src) => arcanaOpen(src.save) || src.held.length > 0,
  familiars: (src) => src.events || Object.keys(src.save.familiars).length > 0,
  equipment: ({ save: s }) => s.equipment.unlocked,
  shrines: ({ save: s }) => shrinesOpen(s),
  environments: (src) => Object.values(environmentsKnown(src)).some(Boolean),
  catacombs: ({ save: s }) => catacombsOpen(s),
  archives: ({ save: s }) => s.upgrades.archives > 0,
};
/** Whether later category `id` is open: reached, or Access to Everything. */
const opens = (src: CodexSource, id: LaterCategoryId) => LATER_OPENS[id](src) || seesAll(src.save);

/** Whether category `id` wears its dot: opened since a new profile, and not
 * yet shown (the Hints, a hint revealed since they last were; the Story, a
 * chapter told since it last was). Never with
 * Access to Everything. */
function fresh(src: CodexSource, id: CodexCategoryId) {
  const s = src.save;
  if (seesAll(s) || (FRESH_OPEN as readonly string[]).includes(id) || !LATER_OPENS[id as LaterCategoryId](src)) return false;
  return !s.codex.seen.includes(id) || (id === "hints" && hintsRevealed(s).some((h) => !s.codex.hints.told.includes(h)))
    || (id === "story" && storyTold(src).some((c) => !s.codex.chapters.includes(c)));
}

/** Whether anything in the Codex wears a dot: a category opened and not yet
 * shown, or a hint not yet read. The menu's Codex button, and the hamburger
 * holding it, wear a dot while so. */
export function codexNews(src: CodexSource) {
  const s = src.save;
  if (seesAll(s)) return false;
  return hintsRevealed(s).some((h) => !s.codex.hints.read.includes(h)) || (Object.keys(LATER_OPENS) as LaterCategoryId[]).some((id) => fresh(src, id));
}

// —— General ——————————————————————————————————————————————————————————

/** A General topic: shown once `open`, ??? before. */
type Topic = { id: string; icon: CodexIcon; name: string; text: string; tips?: readonly string[]; closing?: string; open: (src: CodexSource) => boolean; link?: (src: CodexSource) => CodexLink };
const always = () => true;
/** The game's broad ideas, in the order the Codex tells them. Add each new
 * major game experience here. */
export const GENERAL_TOPICS: readonly Topic[] = [
  { id: "tower", icon: { kind: "kit", id: "tower" }, name: "The Tower", open: always,
    text: "Climb as high as you can to gain inspiration and resources: Gold, Gems, Equipment, and upgrade Materials." },
  { id: "floors", icon: { kind: "kit", id: "stairs" }, name: "Tower Floors", open: always,
    text: "Each floor is a self-contained area and a unique challenge. Each floor contains enemies, loot, and power-ups to help you keep climbing." },
  { id: "cards", icon: { kind: "kit", id: "deck" }, name: "Cards", open: (s) => s.save.upgrades.combatStance > 0,
    text: "Deck out your hero build with cards, which determine and prioritize how your hero approaches each floor. Cards enable your hero to target specific floor elements. Cards gain XP the more they are used, and they level up at specific XP values. Cards become more powerful at higher levels and can initially increase to level 10.",
    link: (s) => forestLink(s, "Deck", { page: "deck" }) },
  { id: "ascension", icon: { kind: "currency", id: "rubies" }, name: "Card Ascension", open: (s) => s.save.upgrades.breakthrough > 0 || s.save.profile.earned.rubies > 0,
    text: "Unlock ways to break through your card level limits. Once a card is ready to grow beyond its tenth level, spend rubies gained from boss enemies to ascend your cards to a higher rarity version. Higher card rarities become more powerful and even unlock exclusive new abilities!" },
  { id: "keys", icon: { kind: "item", id: "key_yellow" }, name: "Keys and Doors", open: always,
    text: "Pick up keys to unlock doors. Make sure you have enough keys, or your hero might eventually become blocked by a door they can't open." },
  { id: "goals", icon: { kind: "kit", id: "trophy" }, name: "Tower Goals", open: always,
    text: "Reach goal checkpoints to unlock bonuses. Climb high enough to unlock new towers!",
    link: (s) => forestLink(s, "Goals", { page: "goals" }) },
  { id: "towers", icon: { kind: "kit", id: "tower" }, name: "New Towers", open: (s) => s.save.tower.tiersOpen > 1,
    text: "New towers provide a higher level of challenge and greater rewards. Enemies, gold, and loot scale with each new tower. New enemies, game elements, and exclusive goal rewards become available." },
  { id: "delve", icon: { kind: "kit", id: "cave" }, name: "The Delve", open: (s) => s.tournament,
    text: "While the Delve is open, take the forest sign to its cave, the way into an endless labyrinth where you race other players to get deepest. Climb the leagues for Arcanite and prizes.",
    link: () => anywhereLink("Delve", { page: "tournament" }) },
  { id: "proving", icon: { kind: "trial", id: "light-elemental" }, name: "Proving Grounds", open: (s) => levelForXp(s.save.xp) >= 10,
    text: "Sail from the fisherman's dock by the lake to face legendary guardians in tactical trials. Each boss gets harder every time you beat it, and pays Trial Points you keep." },
  { id: "missions", icon: { kind: "kit", id: "mission" }, name: "Missions", open: always,
    text: "Daily and weekly missions pay Gold, Medals and Training Points. Check back each day.",
    link: () => anywhereLink("Missions", { page: "missions" }) },
  { id: "events", icon: { kind: "kit", id: "event" }, name: "Carnival", open: (s) => s.events,
    text: "Each Carnival brings missions that give special rewards. Don't miss them!",
    link: () => anywhereLink("Carnival", { page: "events" }) },
  { id: "relics", icon: { kind: "kit", id: "relic-epic" }, name: "Relics", open: (s) => s.events || s.save.relics.length > 0,
    text: "Unique artifacts that permanently boost your hero's stats. Seek them out; some even provide new powers! Each Carnival offers limited access relics, so watch carefully for these.",
    link: (s) => forestLink(s, "Relics", { page: "relics" }) },
  { id: "shop", icon: { kind: "kit", id: "cart" }, name: "Shop", open: always,
    text: "Get free gems and buy powerful game unlocks to speed your ascent to being the most powerful.",
    link: () => anywhereLink("Shop", { page: "shop" }) },
  { id: "dailyGems", icon: { kind: "currency", id: "gems" }, name: "Free Daily Gems", open: always,
    text: "Enjoy free gems daily at your convenience.",
    link: () => anywhereLink("Free Gems", { page: "shop", offer: "dailyGems" }) },
  { id: "progress", icon: { kind: "kit", id: "ui-codex-help" }, name: "How to progress", open: always,
    text: "Stuck? Here are some general tips:",
    tips: [
      "Keep upgrading your hero to reach higher floors. There are multiple ways to do this that you might not have unlocked yet, such as Training, Research, Card and Equipment upgrades, and powerful Arcana.",
      "The higher you climb, the more resources you gain.",
      "Do more tower runs to gain gold, gems, and XP for permanent progression.",
      "Try to reach the next tower goal for a new ability or bonus.",
      "Think of how to rearrange your deck to become more powerful in a run or avoid obstacles that are thwarting your progress.",
      "Powerful shop offers are also available to speed your progress if you choose to take this route.",
    ],
    closing: "We want to make the best game possible for you to enjoy, and we appreciate your support and feedback!" },
];

function general(src: CodexSource): CodexCategory {
  const entries = GENERAL_TOPICS.map((t): CodexEntry => {
    const open = t.open(src) || seesAll(src.save);
    return open ? { id: t.id, icon: t.icon, name: t.name, brief: t.text, tips: t.tips, closing: t.closing, ...(t.link ? { link: t.link(src) } : {}) } : hidden(t.id);
  });
  return { id: "general", name: "General", icon: { kind: "ui", id: "tower" }, open: true, links: [],
    summary: "The big ideas of the game, and where to find them.", sections: [{ id: "topics", title: "Topics", entries }] };
}

// —— Hints ———————————————————————————————————————————————————————————

/** A hint: its name, its text (shown once expanded), and when it is revealed. */
type Hint = { id: string; name: string; text: string; open: (save: Save) => boolean };
/** The hints, in the order the Codex lists them. */
export const HINTS: readonly Hint[] = [
  { id: "checkpointClears", name: "Checkpoint Clears", open: (s) => s.tower.tiersOpen > 1,
    text: "Clearing all enemies from one tower checkpoint to the next earns you a bonus Inspiration point! Clear status is marked on tower checkpoints on the Goals screen." },
  { id: "checkpointMastery", name: "Checkpoint Mastery", open: (s) => goalUnlocked(s, "warp"),
    text: "Completing the floors from one tower checkpoint to the next without taking any damage unlocks the warp to the next checkpoint. Start your climbs from unlocked warp points on the Goals screen by clicking them." },
];
/** The hints revealed: Checkpoint Clears once Tower II is open, Checkpoint
 * Mastery once Unlock Warp is claimed; all of them with Access to Everything. */
export const hintsRevealed = (save: Save) => HINTS.filter((h) => h.open(save) || seesAll(save)).map((h) => h.id);

/** Tips revealed as the game opens up: only those revealed are listed, each
 * collapsed to its name, with a dot until it is first expanded. */
function hints(src: CodexSource): CodexCategory {
  const s = src.save, shown = new Set(hintsRevealed(s)), all = seesAll(s);
  const entries = HINTS.filter((h) => shown.has(h.id)).map((h): CodexEntry => ({
    id: h.id, icon: { kind: "kit", id: "ui-codex-help" }, name: h.name, brief: "", lines: [h.text],
    ...(!all && !s.codex.hints.read.includes(h.id) ? { fresh: true } : {}),
  }));
  return { id: "hints", name: "Hints", icon: { kind: "kit", id: "ui-codex-help" }, open: opens(src, "hints"), links: [],
    summary: "Tips for the climb, revealed as the game opens up.", sections: [{ id: "hints", title: "Hints", entries }] };
}

// —— Story ———————————————————————————————————————————————————————————

/** The Story's Intro, told once the first Tower climb has ended. */
export const STORY_INTRO: readonly string[] = [
  "This is a land of magical adventure and dangerous dungeons. Dungeons that descend deep into the earth and mighty towers that stretch high into the sky.",
  "They have been present since the earliest history books, and nobody has reached the top of one of the towers, nor have they seen the bottom of one of the dungeons.",
  "They are full of magic, treasure, and unspeakable danger. Adventurers climb the towers and descend into the depths in search of magic and wonders, which become more potent the further they go.",
  "Our story begins with one young adventurer, turned to delving to support their house and improve their fortune.",
  "The family invested in a single magic card, imbuing the adventurer with the power to enter and climb the stairs of the towers without restrictions.",
  "While young and inexperienced, the adventurer desired to grow stronger. They dreamed of bringing greatness, glory, and honor to their house through their dedicated effort and skill.",
  "In an unprecedented stroke of luck, the adventurer obtained the Chrono Anchor, a unique divine gift. Looking at the tower, they still wonder if that moment was just a vision or a dream.",
];

/** The adventurer's own thoughts, in italics as the Story always sets them. */
const thought = (text: string) => `<em>${text}</em>`;

/** The Story's Cards chapter, told once the Auto-Climb skill is owned. */
export const STORY_CARDS: readonly string[] = [
  "The adventurer felt the magic of the tower and the cards were somehow interconnected.",
  "They knew that a Stairs card is required to enter a tower, otherwise they would end up searching all around the base of the tower and never find a way in.",
  "Similarly, they had now experienced how possession of a Door card is required to locate the inner doors. Without it, they had looked around the inside of the tower in vain, not finding access to any rooms.",
  "A Key card is required to find keys to open doors, and an Enemy card reveals monsters guarding the tower chambers.",
  "The adventurer wondered what other cards existed, that could help them in their climb.",
];

/** The Story's Training chapter, told once the Trainers skill is owned. */
export const STORY_TRAINING: readonly string[] = [
  "Grateful to have family support, the adventurer scraped together some money to hire a personal trainer. Now it's time to try using the Chrono Anchor for more than just climbing.",
  thought("\"I appreciate not dying, but I've just started exploring this tower. The more time I can put into training, the more prepared I'll be going into my next climb!\""),
  "As the adventurer thought about it, they realized it might make even more sense to hire multiple trainers to get stronger in multiple ways at the same time.",
  thought("\"I'll bet I've just scratched the surface of what the Chrono Anchor can do.\""),
];

/** The Story's Archives chapter, told once the Archives skill is owned. */
export const STORY_ARCHIVES: readonly string[] = [
  "Arriving late in the day, the adventurer peered into the dimness of the vast Royal Archives. Hooded monks moved everywhere, searching for texts or squinting at ancient tomes by candlelight.",
  thought("\"There must be millennia of lore housed here. There must be thousands, no, millions of records! It will take me forever to find anything useful.\""),
  `The adventurer hummed thoughtfully to themself, tapping their chin. ${thought("\"Hmm... there must be a better way, if I use my brains as well as my brawn. Maybe I could hire someone to help me find what I'm looking for.\"")}`,
  "They peered out again across the immense vaulted space.",
  thought("\"Maybe multiple someones.\""),
];

/** The Story's Tower II chapter, told once Tower II has been entered. */
export const STORY_TOWER_TWO: readonly string[] = [
  "After defeating the boss on the 100th floor of the tower, the adventurer found a scroll, remarkably well preserved.",
  "Unrolling the lengthy parchment, the adventurer was intrigued to see a map, leading to another tower. Cryptic markings suggested greater danger and rewards.",
  "The adventurer noted the tower was situated in another part of the kingdom, near a remote settlement a ways into the Deep Sands.",
  "Sending a missive to inform their house of the information, the adventurer paid fare to board with a caravan travelling at first light.",
];

/** The Story's Warp chapter, told once Unlock Warp (Tower II's Goals) is claimed. */
export const STORY_WARP: readonly string[] = [
  "As the adventurer climbed the desert tower, an amazing hidden power was revealed to them. They received a spirit key that resonated with their soul.",
  "Intuitively, they were now able to invoke the key's power to instantly transport themselves to the towers they had previously entered and climbed.",
  "Now they would only need to travel to each new tower once to access it instantly at any point in the future!",
  "Though the Chrono Anchor was progressively unlocking surprising new ways to control the flow of time, the Warp capability made it effortless to attempt progress in both towers at once.",
  "Indeed, warping to checkpoint floors could save so much time over entering at the ground floor!",
  "Maybe there were other faraway towers that the adventurer could locate and then access in the same way?",
];

/** The Story's Soul Strengthening chapter, told once the Soul Shield skill is owned. */
export const STORY_SOUL: readonly string[] = [
  "Building off the inspiration gleaned in the towers, and with solid physical training under their belt, the adventurer felt emboldened to visit the old masters.",
  "The adventurer appealed to the masters' respect for dedication to personal discipline and ambition for power, tempered by humility and a desire for true enlightenment, as a balanced path that emulated the way.",
  "The adventurer was invited to begin a new, even more demanding training regimen. The masters promised that applying a sharper focus to personal training and spiritual cultivation was key to reaching greater heights.",
  "They took the masters' words and training seriously, determined to earn their respect by travelling this path with them. After training for months under their tutelage, the adventurer began to demonstrate some proficiency in these esoteric arts.",
  "It was only at that point that the masters hinted that deeper strengthening of the self was possible. Through deep meditation and cultivation of the heart and spirit, profound insights could be unlocked that supported new personal attainments of the soul.",
  "Through soul tempering, both physical and spiritual constitution could be melded into a gestalt state. The adventurer understood that this approach could be the secret to surviving the more perilous floors of the tower, and they dug into their training with ever greater fervor.",
];

/** The Story's Catacombs chapter, told once the Catacombs open. */
export const STORY_CATACOMBS: readonly string[] = [
  "Having gained some courage, the adventurer began to imagine what further riches lay in the dark places under the tower.",
  "A forbidding mausoleum provided access to sprawling catacombs carved deep into the earth.",
  "Though few mortals dared tread these halls of the undead, as standard gear was useless against these unholy beings of spirit, the adventurer was undeterred.",
  "Armed with some basic spells of spiritual warding, they dared to brave the unhallowed depths.",
  "Perchance, they would recover more ancient lore, enhance their powers of spirit, and who knows what else would prove useful?",
];

/** The Story's Blacksmith chapter, told once Equipment is unlocked. */
export const STORY_BLACKSMITH: readonly string[] = [
  "While the adventurer considered they were making steady progress climbing the tower with the divine help of the Chrono Anchor, they felt the quality of their equipment was lacking.",
  "They sought out the local blacksmith, who had set up shop in the shadow of the Tower.",
  "The ringing of metal on metal greeted them as they approached the establishment, and they were hit by a wall of heat and steam as they entered.",
  "\"Yep, I service all sorts here,\" crowed the blacksmith, a burly, barrel-chested fellow.",
  "\"Some are poor fools who aren't prepared for what awaits them on a climb. Make sure you gear up right proper, so the same fate doesn't await you, aye? Maybe you can reclaim some o' their gear and bring it back to me to rework. I've had some good experience crafting epic-level equipment that have served their owners well. What, you think you'll need better gear than that? Well, first, show me the gold, and that you're a survivor and not a fool, and then we'll talk further.\"",
];

/** The Story's Delve chapter, told once the Delve is unlocked. */
export const STORY_TOURNAMENT: readonly string[] = [
  "After reviewing provisions to obtain for the climb at the general store, the adventurer was hailed by a royal messenger, who shared a proclamation of a Royal Delve, sponsored by the Upper Houses to raise champions for the kingdom.",
  "While the adventurer was interested in the rewards a Royal Delve promised, they were surprised to learn that it was not the kind of contest they envisioned.",
  "True to its name, it involved a descent into a vast and ancient cave network, where would-be champions proved their mettle by delving the furthest into these dangerous nether regions.",
  "It was said that these caverns housed even more dangerous denizens than the tower, with questionable spoils to be found.",
  "However, power and rewards bestowed by the Upper Houses would be ample, for those whose preparation, skill, and might matched their courage.",
];

/** The Story's Starlit Carnival chapter, told once the Carnival is unlocked. */
export const STORY_CARNIVAL: readonly string[] = [
  "Now that the adventurer was feeling established, they visited the travelling Starlit Carnival.",
  "Commencing a new event each fortnight, a troupe of street performers, vendors, and fortune tellers attracted huge throngs.",
  "Hopeful entrants participated in challenges for special prizes. Rare and special equipment from far off corners of the land was presented for sale.",
  "Strongmen and tightrope walkers impressed with feats of strength and agility. Jugglers, mimes, and mystics played to the crowd.",
  "Musicians and illusionists mesmerized with lilting tunes and flashy images. Firebreathers and showy magicians drew oohs and aahs.",
  "But what drew the adventurer most to the Carnival was the mysterious menagerie, exhibiting dangerous and exotic beasts.",
  "If they could earn some merit, they might be able to claim a brand new hatchling as their own.",
];

/** The Story's chapters in order, each with whether it is told: the Intro
 * once the first Tower climb has ended (`tutorials.chamber`), Cards once the
 * Auto-Climb skill is owned, Training once the Trainers skill is owned, the Archives once the Archives skill is,
 * the Tournament once it is unlocked, the Starlit Carnival once its goal
 * (Tower I, floor 70) unlocks it, Tower II once it has been entered
 * (`tutorials.towerTwo`, or a floor climbed there), Warp once Unlock Warp
 * is claimed, the Blacksmith once Equipment is unlocked, Soul Strengthening
 * once the Soul Shield skill is owned, and the Catacombs once they open. */
function storyChapters(src: CodexSource): [boolean, CodexSection][] {
  const s = src.save;
  const chapter = (id: string, title: string, prose: readonly string[]): CodexSection => ({ id, title, entries: [], prose });
  return [
    [s.tutorials.chamber, chapter("intro", "Intro", STORY_INTRO)],
    [s.upgrades.autoClimb > 0, chapter("cards", "Cards", STORY_CARDS)],
    [s.upgrades.trainers > 0, chapter("training", "Training", STORY_TRAINING)],
    [s.upgrades.archives > 0, chapter("archives", "Archives", STORY_ARCHIVES)],
    [src.tournament, chapter("tournament", "Delve", STORY_TOURNAMENT)],
    [goalUnlocked(s, "events"), chapter("carnival", "Starlit Carnival", STORY_CARNIVAL)],
    [s.tutorials.towerTwo || towerBest(s, 2) > 0, chapter("towerTwo", "Tower II", STORY_TOWER_TWO)],
    [goalUnlocked(s, "warp"), chapter("warp", "Warp", STORY_WARP)],
    [s.equipment.unlocked, chapter("blacksmith", "Blacksmith", STORY_BLACKSMITH)],
    [s.upgrades.soulShield > 0, chapter("soul", "Soul Strengthening", STORY_SOUL)],
    [catacombsOpen(s), chapter("catacombs", "Catacombs", STORY_CATACOMBS)],
  ];
}

/** The ids of the Story's chapters told so far. */
export const storyTold = (src: CodexSource) => storyChapters(src).filter(([told]) => told).map(([, section]) => section.id);

/** The story so far, a chapter a collapsible section, each told once what
 * it tells of is reached (`storyChapters`). Any chapter told opens the tab,
 * which wears a Lore Fragment's clay tablet. */
function story(src: CodexSource): CodexCategory {
  const all = seesAll(src.save);
  const sections = storyChapters(src).filter(([told]) => told || all).map(([, section]) => section);
  return { id: "story", name: "Story", icon: { kind: "kit", id: "cell" }, open: opens(src, "story"), links: [],
    summary: "The tale of the tower, and of the adventurer who climbs it.",
    sections };
}

// —— Currencies ———————————————————————————————————————————————————————

function currencies(src: CodexSource): CodexCategory {
  const s = src.save, have = (v: number) => `(Have ${n(whole(v))})`;
  const row = (open: boolean, id: string, name: string, brief: string, v?: number): CodexEntry =>
    shownIf(src, open, { id, icon: { kind: "currency", id }, name, brief, ...(v === undefined ? {} : { status: have(v) }) });
  const entries = [
    row(true, "gold", "Gold", "Earned everywhere. Pays for training, research and upgrades.", s.gold),
    row(true, "gems", "Gems", "Premium currency. Used to purchase equipment and rush upgrades.", s.gems),
    row(true, "silver", "Silver", "Found in a climb and spent only inside it, on climb training.", src.inside ? src.silver : undefined),
    shownIf(src, true, { id: "food", icon: { kind: "kit", id: "ui-food" }, name: "Food", brief: "Found in crates. Kept like keys, and gone when the climb ends." }),
    row(true, "training", "Training Points", "Earned as your hero levels up. Buy Training ranks.", trainingPoints(s).left),
    row(true, "inspiration", "Inspiration", "Earned by beating your best climb. Unlocks Inspiration skills.", s.tower.inspiration),
    row(s.upgrades.breakthrough > 0, "breakthrough", "Breakthrough", "One for each Goal reward claimed. Unlocks Breakthrough skills.", s.breakthrough),
    row(s.profile.earned.rubies > 0 || s.upgrades.breakthrough > 0, "rubies", "Rubies", "Dropped by bosses. Ascend your cards to higher rarities.", s.rubies),
    row(s.profile.earned.arcanite > 0 || s.arcanite > 0, "arcanite", "Arcanite", "Rare crystals that buy and strengthen Arcana.", s.arcanite),
    row(s.profile.earned.medals > 0 || src.events, "medals", "Medals", "Paid by missions. Spent in Carnival stores.", s.medals),
    row(s.profile.earned.cells > 0, "cells", "Lore Fragments", "Dropped by Greater Bosses and found in the Catacombs. Speed up research.", s.cells),
    ...SPIRIT_RARITIES.map((r) => row(catacombsOpen(s), `spirit-${r}`, `${capitalized(r)} Spirit`, "Dropped by the Catacombs' undead, by rarity.", s.catacombs.spirit[r])),
    ...INGOTS.map((i) => row(catacombsOpen(s), `ingot-${i}`, `${capitalized(i)} Ingots`, "Found in the Catacombs' treasure rooms.", s.catacombs.ingots[i])),
    row(src.tournament, "tickets", "Delve Tickets", "Each enters the Delve once.", s.tournament.tickets),
    row(s.equipment.unlocked, "equip-tickets", "Equipment Tickets", "Each pays for one equipment pull.", s.equipment.tickets),
    row(isChampion(s), "vip", "VIP Points", "Earned with every Shop purchase.", s.vip),
    ...EQUIP_MATERIAL_IDS.map((m) => shownIf(src, s.equipment.unlocked,
      { id: `material-${m}`, icon: { kind: "material", id: m }, name: EQUIP_MATERIALS[m].name, brief: EQUIP_MATERIALS[m].description, status: have(s.equipment.materials[m]) })),
    ...FORGE_ORES.map((m) => shownIf(src, s.equipment.unlocked,
      { id: `bar-${m}`, icon: { kind: "bar", id: m }, name: BAR_NAMES[m], brief: `Smelted from ${EQUIP_MATERIALS[m].name} at the Forge. Pays for leveling Equipment.`, status: have(s.equipment.bars[m]) })),
  ];
  return { id: "currencies", name: "Currencies", icon: { kind: "currency", id: "gold" }, open: true, links: [],
    summary: "What you earn, and what each currency is for.", sections: [{ id: "held", title: "Currencies", entries }] };
}

// —— Tower elements ———————————————————————————————————————————————————

/** The first floor of tower `tier` each later door colour shows on (docs/gameplay/floors.md). */
const BLUE_FROM = (tier: number) => 51 - 5 * (tier - 1), RED_FROM = (tier: number) => 101 - 10 * (tier - 1), HEART_FROM = (tier: number) => 201 - 10 * (tier - 1);

function elements(src: CodexSource): CodexCategory {
  const s = src.save, blue = towerReached(s, BLUE_FROM), red = towerReached(s, RED_FROM), heart = towerReached(s, HEART_FROM);
  const e = (known: boolean, id: string, icon: CodexIcon, name: string, brief: string, beside?: CodexIcon) =>
    shownIf(src, known, { id, icon, name, brief, ...(beside ? { beside } : {}) });
  const door = (id: CodexDoor): CodexIcon => ({ kind: "door", id });
  // The Greater Boss stays a secret until the Torch card can put every torch out.
  const torches = s.upgrades.cardTorch > 0 || seesAll(s) ? "Light the floor. Put them all out to call a Greater Boss." : "Light the floor.";
  const entries = [
    e(true, "stairs", { kind: "kit", id: "stairs" }, "Stairs", "The way up. Climb them to finish the floor."),
    e(true, "goldKey", { kind: "item", id: "key_yellow" }, "Gold Keys and Doors", "Each Gold Key opens one Gold Door.", door("yellow")),
    e(blue, "blueKey", { kind: "item", id: "key_blue" }, "Blue Keys and Doors", "Each Blue Key opens one Blue Door.", door("blue")),
    e(red, "redKey", { kind: "item", id: "key_red" }, "Red Keys and Doors", "Each Red Key opens one Red Door.", door("red")),
    e(true, "woodenDoor", door("wood"), "Wooden Doors", "Take any one key, or break them down by spending some HP."),
    // Pictured as a Triune Door, so shown once red keys are known.
    e(red, "multiDoor", door("triune"), "Multi Doors", "Some doors require multiple key types to open."),
    e(true, "potion", { kind: "item", id: "potion_flat" }, "Health Potions", "Restore HP. Some heal a share of your max HP."),
    e(true, "attack", { kind: "item", id: "upgrade_attack" }, "ATK Shards", "Raise your ATK for the rest of the climb."),
    e(true, "defense", { kind: "item", id: "upgrade_defense" }, "DEF Shards", "Raise your DEF for the rest of the climb."),
    e(true, "chest", { kind: "item", id: "chest_treasure" }, "Treasure Chests", "Hold Gold, and sometimes supplies or equipment."),
    e(true, "crate", { kind: "item", id: "crate" }, "Crates", "Step on one to open it for Food. The CRATE card adds more to each."),
    e(true, "torch", { kind: "kit", id: "torch" }, "Torches", torches),
    e(true, "gem", { kind: "currency", id: "gems" }, "Gems", "Sometimes they appear on the floor. Tap to collect them quickly, before the hero moves on."),
    // Known once the first has been claimed (its boost picked).
    e(s.scarab.rng !== undefined, "scarab", { kind: "kit", id: "scarab" }, "Golden Scarabs", "Every so often one appears on the floor. Tap it for a boost to your progress for a while: more Gold or XP, faster research or training, and more."),
    e(heart, "heartDoor", door("heart"), "Heart Doors", "Need no key, but drain your HP to 1."),
  ];
  return { id: "elements", name: "Tower Elements", icon: { kind: "kit", id: "stairs" }, open: true, links: [],
    summary: "What you'll find on the floors of the Tower.", sections: [{ id: "elements", title: "On the floors", entries }] };
}

// —— Cards ————————————————————————————————————————————————————————————

function cards(src: CodexSource): CodexCategory {
  const s = src.save, owned = new Set(deckCards(s.upgrades, s.goals));
  const deck = CARD_IDS.filter((id) => owned.has(id)).map((id): CodexEntry => {
    const lvl = levelIn(s, id), next = nextAscension(s, id), ready = readyToAscend(s, id);
    const facts: [string, string][] = [
      ["Level", `${lvl.level} (${CARD_RARITY_NAMES[rarityAt(lvl.level)]})`],
      lvl.needed ? ["XP", `${n(Math.min(lvl.into, lvl.needed))} / ${n(lvl.needed)}`] : ["XP", "Max"],
    ];
    if (lvl.needed && !lvl.capped) facts.push(["XP to next level", n(lvl.needed - lvl.into)]);
    if (lvl.capped && lvl.needed && !ready) facts.push(["Level cap", "Ascend to level further"]);
    const entry: CodexEntry = { id, icon: { kind: "card", id }, name: CARDS[id].name, brief: CARD_BRIEFS[id], facts, card: { id, level: lvl.level, upTo: powersShownTo(s, id) } };
    if (ready && next) {
      entry.ready = true;
      entry.link = forestLink(src, `Ascend to ${CARD_RARITY_NAMES[next.rarity]}`, { page: "deck", card: id }, { rubies: next.rubies, gems: next.gems });
    }
    return entry;
  });
  const others = CARD_IDS.filter((id) => !owned.has(id)).map((id) =>
    seesAll(s) ? { id, icon: { kind: "card", id } as CodexIcon, name: CARDS[id].name, brief: CARD_BRIEFS[id] } : hidden(id));
  return {
    id: "cards", name: "Card Deck", icon: { kind: "kit", id: "deck" }, open: true,
    summary: "Arrange your deck and tap on cards during a climb to direct your hero. Cards can target game elements in the tower, such as enemies, health potions, doors, keys, and loot. The hero needs an open path to target a card element.",
    links: [forestLink(src, "Deck", { page: "deck" })],
    sections: [
      { id: "deck", title: "Your deck", entries: deck },
      ...(others.length ? [{ id: "more", title: "Still to find", entries: others, collapsed: true }] : []),
    ],
  };
}

// —— Badges ———————————————————————————————————————————————————————————

function badges(src: CodexSource): CodexCategory {
  const s = src.save, m = s.badges;
  const entry = (id: BadgeId): CodexEntry => {
    const def = BADGES[id], level = ownedLevel(m, id), pick = m.owned[id]?.pick ?? 0, copies = m.owned[id]?.copies ?? 0;
    const base = { id, icon: { kind: "badge", id } as CodexIcon, name: def.name };
    if (!level) return { ...base, brief: def.text(badgeValue(id, 1)) };
    const progress = levelProgress(copies);
    const facts: [string, string][] = [["Level", `${level}`], ["Copies to next level", progress ? `${progress.have} / ${progress.need}` : "Max"]];
    if (progress) facts.push(["Next level", def.text(badgeValue(id, level + 1, pick))]);
    return { ...base, brief: def.text(badgeValue(id, level, pick)), facts };
  };
  const pooled = (id: BadgeId) => { const unlock = badgeDef(id).unlock; return !unlock || s.upgrades[unlock] > 0; };
  const owned = BADGE_IDS.filter((id) => ownedLevel(m, id) > 0).map(entry);
  const drawable = BADGE_IDS.filter((id) => !ownedLevel(m, id) && pooled(id)).map(entry);
  const locked = BADGE_IDS.filter((id) => !ownedLevel(m, id) && !pooled(id)).map((id) => seesAll(s) ? entry(id) : hidden(id));
  return {
    id: "badges", name: "Card Badges", icon: { kind: "kit", id: "badge-star" }, open: opens(src, "badges"),
    summary: "Buy and place badges on your cards to grant them special powers, such as managing how they are triggered and what effect they produce.",
    links: [forestLink(src, "Deck", { page: "deck" })],
    sections: [
      { id: "owned", title: "Owned", entries: owned, hint: "None yet: draw badges on the Deck page." },
      ...(drawable.length ? [{ id: "drawable", title: "Still to draw", entries: drawable }] : []),
      ...(locked.length ? [{ id: "locked", title: "Not yet discovered", entries: locked, collapsed: true }] : []),
    ],
  };
}

// —— Skill trees ——————————————————————————————————————————————————————

/** What reaching skill `id` costs from here: it and every skill above it
 * not yet owned, each at its next rank's price (a skill needs all it
 * requires). */
export function costToReach(id: UpgradeId, levels: Record<UpgradeId, number>) {
  const nodes = new Map(TREES.flatMap((t) => t.nodes).map((node) => [node.id, node]));
  const needed = new Set<UpgradeId>(), walk = [id];
  while (walk.length) {
    const next = walk.pop()!;
    if (needed.has(next) || levels[next] > 0) continue;
    needed.add(next);
    walk.push(...(nodes.get(next)?.requires ?? []));
  }
  return [...needed].reduce((sum, skill) => sum + cost(skill, levels[skill]), 0);
}

function skillTree(src: CodexSource, treeId: "inspiration" | "breakthrough"): CodexCategory {
  const s = src.save, tree = TREES.find((t) => t.id === treeId)!, levels = s.upgrades, all = seesAll(s), goals = goalCheck(s);
  const currency = tree.currency === "inspiration" ? "Inspiration" : "Breakthrough";
  const entry = (id: UpgradeId, status?: string): CodexEntry =>
    ({ id, icon: { kind: "skill", id }, name: UPGRADES.find((u) => u.id === id)!.name, brief: `${upgradeText(id)}.`, ...(status ? { status } : {}),
      link: forestLink(src, "Show in tree", { page: "upgrades", tree: treeId, skill: id }) });
  const owned: CodexEntry[] = [], open: CodexEntry[] = [], locked: CodexEntry[] = [], unseen: CodexEntry[] = [];
  for (const node of tree.nodes) {
    const level = levels[node.id], reach = () => `(Cost to reach ${n(costToReach(node.id, levels))} ${currency})`;
    // Both trees' skills are bought once each, so none has a rank to show.
    if (level > 0) owned.push(entry(node.id));
    else if (skillHidden(node.id, levels, goals)) unseen.push(all ? entry(node.id, reach()) : hidden(node.id));
    else if (skillAvailable(node.id, levels, goals)) open.push(entry(node.id, `(Cost ${n(cost(node.id, level))} ${currency})`));
    else locked.push(entry(node.id, reach()));
  }
  const name = tree.name;
  return {
    id: treeId, name, icon: { kind: "ui", id: treeId },
    open: opens(src, treeId),
    summary: treeId === "inspiration"
      ? "Gain inspiration points by reaching higher floors. Use the points to unlock new abilities."
      : "Gain a Breakthrough point for each Goal reward you claim. Use them to break through your limits.",
    links: [forestLink(src, `${name} tree`, { page: "upgrades", tree: treeId })],
    sections: [
      { id: "owned", title: "Owned", entries: owned, hint: "None yet." },
      { id: "available", title: "Available", entries: open, hint: "None right now." },
      { id: "locked", title: "Locked", entries: locked, collapsed: true, hint: "None." },
      { id: "hidden", title: "Hidden", entries: unseen, collapsed: true, hint: "None." },
    ],
  };
}

// —— Training —————————————————————————————————————————————————————————

const TRAINING_GROUP_ICONS: Record<TrainingGroup, CodexIcon> = { offense: { kind: "training", id: "offense" }, defense: { kind: "training", id: "defense" }, utility: { kind: "training", id: "utility" } };

/** How Training is used, for a new player: what Gold and Gems do, batches,
 * auto-continue, stopping, and the free points. */
const TRAINING_HOW: CodexEntry[] = [
  { id: "points", icon: { kind: "currency", id: "training" }, name: "Free training", brief: "Training points from levelling up and weekly mission rewards buy ranks instantly, for free. Spend them first!" },
  { id: "gold", icon: { kind: "currency", id: "gold" }, name: "Train with Gold", brief: "Once you have Trainers, hire one with Gems, then pay Gold to train a stat over time. Every finished rank is permanent." },
  { id: "batch", icon: { kind: "mark", id: "clock" }, name: "Train more at once", brief: "Training several ranks together goes faster than one at a time." },
  { id: "rush", icon: { kind: "currency", id: "gems" }, name: "Rush with Gems", brief: "Tap the Gem button next to a countdown to finish training instantly." },
  { id: "repeat", icon: { kind: "mark", id: "repeat" }, name: "Auto-continue", brief: "Tick the box with this icon to start the next rank as soon as one finishes, while you have the Gold." },
  { id: "stop", icon: { kind: "mark", id: "stop" }, name: "Stop any time", brief: "Tap a countdown to stop it. You get your Gold back, and the time spent is saved for later." },
];
/** How the Archives are used, likewise. */
const ARCHIVES_HOW: CodexEntry[] = [
  { id: "gold", icon: { kind: "currency", id: "gold" }, name: "Research with Gold", brief: "Each level of a project costs Gold and takes time. An archivist works on one project at a time." },
  { id: "rush", icon: { kind: "currency", id: "gems" }, name: "Rush with Gems", brief: "Tap Rush to finish research instantly." },
  { id: "repeat", icon: { kind: "mark", id: "repeat" }, name: "Auto-continue", brief: "Tick the box with this icon to start the next level as soon as one completes, while you have the Gold." },
  { id: "switch", icon: { kind: "mark", id: "stop" }, name: "Switch projects", brief: "Switch a busy archivist to another project. You get your Gold back, and the progress is saved for later." },
  { id: "archivists", icon: { kind: "kit", id: "book" }, name: "More archivists", brief: "Hire more archivists with Gems to research several projects at once." },
  { id: "cells", icon: { kind: "currency", id: "cells" }, name: "Speed Ups", brief: "Spend Lore, dropped by Greater Bosses, to make research go faster." },
];

/** Whether the Archives offer Buy Quantity research yet, which is what lets
 * Training batch ranks. */
const batchesOpen = (s: Save) => seesAll(s) || (s.upgrades.archives > 0 && status(s, "buyQuantity") !== "locked");

/** An entry's rank, with what it adds once there is one. */
const rankText = (rank: number, boost: () => string) => (rank ? `Rank ${n(rank)} (${boost()})` : "Rank 0");

function training(src: CodexSource): CodexCategory {
  const s = src.save;
  const sections = (Object.keys(TRAINING_GROUPS) as TrainingGroup[]).map((group): CodexSection => ({
    id: group, title: TRAINING_GROUPS[group],
    entries: TRAINING.filter((row) => row.group === group && trainingShown(row, s)).map((row) =>
      ({ id: row.id, icon: TRAINING_GROUP_ICONS[group], name: row.name, brief: row.description, status: rankText(s.training[row.id], () => trainedBoost(s, row.id)) })),
    hint: "None open yet.",
  }));
  return {
    id: "training", name: "Training", icon: { kind: "kit", id: "hourglass" }, open: LATER_OPENS.training(src),
    summary: "Pay gold to spend time training. Permanently increase your hero's power level when starting a climb.",
    links: [anywhereLink("Training", { page: "research", tab: "training" })],
    sections: [{ id: "how", title: "How it works", entries: TRAINING_HOW.map((e) => e.id === "batch" && !batchesOpen(s) ? { ...e, brief: "Unlock by accessing the Archives." } : e) }, ...sections],
  };
}

// —— Arcana ———————————————————————————————————————————————————————————

function arcana(src: CodexSource): CodexCategory {
  const s = src.save, known = new Set([...s.codex.arcana, ...src.held, ...s.arcana.offer]);
  const entries = ARCANUM_IDS.map((id): CodexEntry => {
    const def = ARCANA[id], owned = !!s.arcana.owned[id], lent = !owned && src.held.includes(id);
    if (!known.has(id) && !owned && !seesAll(s)) return hidden(id, null);
    const entry: CodexEntry = { id, icon: { kind: "arcanum", id }, name: def.name, brief: ARCANUM_BRIEFS[id] };
    if (owned) {
      const levels = levelsOf(s.arcana, id), values = valuesAt(id, levels);
      entry.facts = def.attributes.map((a, i) => [`${a.name} (level ${levels[i]})`, a.shown(values[i]!)] as const);
      entry.lines = [def.summary(values)];
    } else entry.lines = [lent ? "Lent to this climb by a Shrine boon." : "Not owned yet."];
    return entry;
  });
  return {
    id: "arcana", name: "Arcana", icon: { kind: "arcanum", id: "overseer" }, open: opens(src, "arcana"),
    summary: "Arcane powers, bought with Arcanite, that act on their own in every climb. Raise their attributes to make them stronger.",
    links: [forestLink(src, "Arcana", { page: "gear", screen: "arcana" })],
    sections: [{ id: "arcana", title: "Arcana", entries }],
  };
}

// —— Familiars ————————————————————————————————————————————————————————

function familiars(src: CodexSource): CodexCategory {
  const s = src.save, open = opens(src, "familiars");
  const entries = FAMILIAR_IDS.map((id): CodexEntry => {
    if (!open) return hidden(id);
    const { name, summary } = FAMILIARS[id], owned = s.familiars[id];
    const entry: CodexEntry = { id, icon: { kind: "familiar", id }, name, brief: FAMILIAR_BRIEFS[id], lines: owned ? [summary] : [summary, "Not hatched yet."] };
    if (owned) entry.facts = owned.levels.map((level, slot) => [`${statAt(id, slot).name} (level ${level})`, statAt(id, slot).shown(statValue(id, slot, level))] as const);
    return entry;
  });
  return {
    id: "familiars", name: "Familiars", icon: { kind: "familiar", id: "dragon" }, open,
    summary: "Young beasts hatched from eggs for Medals. They follow you into every climb and act by themselves. Spend more Medals to help them grow.",
    links: src.events ? [anywhereLink("Familiars", { page: "events" })] : [],
    sections: [{ id: "familiars", title: "Familiars", entries }],
  };
}

// —— Equipment ————————————————————————————————————————————————————————

function equipment(src: CodexSource): CodexCategory {
  const s = src.save, found = new Set(s.codex.uniques), all = seesAll(s);
  const shownCategories = CATEGORY_IDS.filter((c) => STARTER_CATEGORIES.includes(c) || s.equipment.categories.includes(c) || uniquesOf(c).some((d) => found.has(d.id)) || all);
  const sections = shownCategories.map((c: CategoryId): CodexSection => ({
    id: c, title: CATEGORIES[c].plural, hint: CATEGORIES[c].role,
    entries: uniquesOf(c).map((d) => found.has(d.id) || all ? { id: d.id, icon: { kind: "equip", id: d.id } as CodexIcon, name: d.name, brief: `${d.identity}.` } : hidden(d.id, { kind: "equipCategory", id: c })),
  }));
  return {
    id: "equipment", name: "Equipment", icon: { kind: "equipCategory", id: "weapon" }, open: opens(src, "equipment"),
    summary: "Buy and discover equipment to strengthen and protect your hero. Spend materials to permanently upgrade your equipment. Find unique pieces that provide special powers!",
    links: [forestLink(src, "Equipment", { page: "gear", screen: "equipment" })],
    sections,
  };
}

// —— Enemies ——————————————————————————————————————————————————————————

/** Floors sampled to tell whether a tower can roll an enemy kind at all. */
const SAMPLE_FLOORS = [0, 10, 20, 40, 60, 100, 200, 400, 700, 1000, 2000, 4000, 7000, 9999];
/** The strengths and attributes the towers opened can roll: an enemy kind
 * counts as discovered once the player reaches a tower that features it
 * (a Greater Boss once one has been beaten, so its secret keeps). */
export function enemiesKnown(save: Save): { strengths: Set<EnemyStrength>; traits: Set<Trait> } {
  const strengths = new Set<EnemyStrength>(["normal", "boss"]), traits = new Set<Trait>();
  for (let tier = 1; tier <= Math.min(save.tower.tiersOpen, TIERS); tier++)
    for (const floor of SAMPLE_FLOORS) {
      for (const k of ["weak", "strong", "elite"] as const) if (enemyShare(k, floor, tier) > 0) strengths.add(k);
      for (const t of traitOdds(tier, floor)) traits.add(t.trait);
    }
  if (save.profile.earned.cells > 0) strengths.add("greaterBoss");
  return { strengths, traits };
}

const TRAITS: readonly Trait[] = ["fast", "ranged", "shielded", "flying", "armored", "assassin", "venomous", "ensnaring", "aggroed"];
const STRENGTH_NAMES: Record<EnemyStrength, string> = { weak: "Weak", normal: "Base", strong: "Strong", elite: "Elite", boss: "Boss", greaterBoss: "Greater Boss" };
const TRAIT_NAMES: Record<Trait, string> = { fast: "Fast", ranged: "Ranged", shielded: "Shielded", flying: "Flying", armored: "Armored", assassin: "Assassin", venomous: "Venomous", ensnaring: "Ensnaring", aggroed: "Aggroed" };

/** How a fight plays out and how its damage is counted (combat.ts), in the player's words. */
const FIGHT_BASICS: CodexEntry[] = [
  { id: "order", icon: { kind: "kit", id: "sword" }, name: "Taking turns", brief: "Step into an enemy to fight it. You strike first, then it strikes back, round after round, until one of you falls." },
  { id: "damage", icon: { kind: "kit", id: "shield" }, name: "Damage", brief: "Each strike deals the striker's ATK minus the target's DEF, never less than 0. A critical hit multiplies what gets past DEF. A fight's damage to you is every strike the enemy lands before it falls." },
  { id: "rising", icon: { kind: "kit", id: "heart" }, name: "Rising ATK", brief: "After every round the enemy's ATK rises by 1%, so even high DEF can't hold one off forever." },
  { id: "forecast", icon: { kind: "kit", id: "scroll" }, name: "Before you fight", brief: "Tap an enemy to see its HP, ATK and DEF, and how much damage it would deal you." },
];
const FIGHT_STATS: CodexEntry[] = [
  { id: "hp", icon: { kind: "kit", id: "heart" }, name: "HP", brief: "How much damage you can take. At 0 your climb ends, unless something saves you." },
  { id: "atk", icon: { kind: "kit", id: "sword" }, name: "ATK", brief: "The damage you deal. More ATK ends fights in fewer rounds, so enemies strike you fewer times." },
  { id: "def", icon: { kind: "kit", id: "shield" }, name: "DEF", brief: "Taken off every enemy strike. Enough DEF makes weak enemies almost harmless." },
  { id: "enemy", icon: { kind: "strength", id: "normal" }, name: "Enemy HP, ATK and DEF", brief: "The same three stats on the other side. They grow as you climb and with each new tower." },
];
const FIGHT_TIPS: CodexEntry[] = [
  { id: "scratch", icon: { kind: "kit", id: "sword" }, name: "Can't hurt it?", brief: "Your ATK must beat its DEF. Raise ATK, or wear its DEF down with Armor Break." },
  { id: "tough", icon: { kind: "strength", id: "boss" }, name: "Bosses and tough enemies", brief: "Lots of HP means a long fight: ATK and critical hits shorten it most." },
  { id: "hard", icon: { kind: "trait", id: "fast" }, name: "Hard hitters", brief: "Brutes and Fast enemies hit hard: DEF cuts every blow, and Shroud blocks the first damage of each fight." },
  { id: "many", icon: { kind: "item", id: "potion_flat" }, name: "Long climbs", brief: "Many fights wear you down. Max HP, Regen, Lifesteal and potions keep you going." },
  { id: "shooters", icon: { kind: "trait", id: "ranged" }, name: "Shooters", brief: "Ranged and Flying enemies hit you from a distance. Max HP and Regen soak it up, and the Archer's arrows hit back." },
];

function enemies(src: CodexSource): CodexCategory {
  const s = src.save, known = enemiesKnown(s), all = seesAll(s);
  const strengths = ROSTER_STRENGTHS.map((k) => known.strengths.has(k) || all
    ? { id: k, icon: { kind: "strength", id: k } as CodexIcon, name: `${STRENGTH_NAMES[k]} Enemy`, brief: STRENGTH_BRIEFS[k] } : hidden(k));
  const traits = TRAITS.map((t) => known.traits.has(t) || all
    ? { id: t, icon: { kind: "trait", id: t } as CodexIcon, name: `${TRAIT_NAMES[t]} Enemy`, brief: TRAIT_BRIEFS[t] } : hidden(t));
  const builds = ROSTER_PROFILES.map((p) => ({ id: p, icon: null, name: PROFILE_BRIEFS[p].name, brief: PROFILE_BRIEFS[p].brief }));
  const trialOpen = levelForXp(s.xp) >= 10;
  const trials = TRIAL_IDS.map((id) => {
    const progress = s.trialAccess.progress[id];
    return progress || (trialOpen && id === TRIAL_IDS[0]) || all
      ? { id, icon: { kind: "trial", id } as CodexIcon, name: TRIALS[id].name, brief: `Proving Grounds trial ${TRIALS[id].number}.`, status: `(Highest difficulty beaten ${n(progress?.cleared ?? 0)})` }
      : hidden(id);
  });
  return {
    id: "enemies", name: "Enemies", icon: { kind: "strength", id: "boss" }, open: true,
    summary: "Enemies guard loot and the way up the tower. They get more powerful the higher you climb, so prepare yourself!",
    links: [],
    sections: [
      { id: "fights", title: "How fights work", entries: FIGHT_BASICS },
      { id: "stats", title: "Stats that win fights", entries: FIGHT_STATS },
      { id: "tips", title: "Which stats help most", entries: FIGHT_TIPS, collapsed: true },
      { id: "strengths", title: "By power", entries: strengths, table: true },
      { id: "traits", title: "By attribute", entries: traits, table: true, hint: "Enemies with attributes appear from Tower II on." },
      { id: "builds", title: "By build", entries: builds },
      ...(trialOpen || all || TRIAL_IDS.some((id) => s.trialAccess.progress[id]) ? [{ id: "trials", title: "Proving Grounds bosses", entries: trials }] : []),
    ],
  };
}

// —— Combat ———————————————————————————————————————————————————————————

/** Combat's terms, each opened by its skill. */
const COMBAT_TERMS: readonly { skill: UpgradeId; name: string; brief: string }[] = [
  { skill: "critical", name: "Critical Hits", brief: "Some strikes deal extra damage." },
  { skill: "superCritical", name: "Super Critical", brief: "A critical hit may become far stronger still." },
  { skill: "armorBreak", name: "Armor Break", brief: "Each hit wears down the enemy's DEF." },
  { skill: "bombs", name: "Bombs", brief: "Carried into every climb, to blast an enemy away." },
  { skill: "shroud", name: "Shroud", brief: "Blocks the first damage of every fight." },
  { skill: "regen", name: "Regen", brief: "Regain HP with every step." },
  { skill: "lifesteal", name: "Lifesteal", brief: "Heal for part of the damage you deal." },
  { skill: "thorns", name: "Thorns", brief: "Enemies hurt themselves when they strike you." },
  { skill: "parry", name: "Parry", brief: "A chance to turn aside an enemy's strike." },
  { skill: "revive", name: "Revive", brief: "A chance to rise again at full HP when felled." },
  { skill: "overheal", name: "Overheal", brief: "Lets your HP rise above your max HP." },
  { skill: "heroShield", name: "Soul Shield", brief: "A shield that takes hits before your HP, and regrows." },
  { skill: "phoenixSpark", name: "Phoenix Spark", brief: "Shrugs off a hit that would defeat you." },
  { skill: "dashCombo", name: "Dash Combo", brief: "Chain fights quickly for extra ATK." },
  { skill: "ignore", name: "Ignore", brief: "Mark a tile no card will step on." },
  { skill: "target", name: "Target", brief: "Send your hero to any tile you tap." },
  { skill: "dash", name: "Dash", brief: "Dash across empty tiles in a single step." },
];

function combat(src: CodexSource): CodexCategory {
  const s = src.save;
  const entries = [
    { id: "fights", icon: { kind: "kit", id: "sword" } as CodexIcon, name: "Fights", brief: "You and an enemy trade blows until one falls. The Enemies tab tells how." },
    ...COMBAT_TERMS.map((t) => shownIf(src, s.upgrades[t.skill] > 0, { id: t.skill, icon: { kind: "skill", id: t.skill }, name: t.name, brief: t.brief })),
  ];
  return { id: "combat", name: "Combat", icon: { kind: "kit", id: "sword" }, open: true, links: [],
    summary: "How fights work, and the powers that turn them your way.", sections: [{ id: "terms", title: "Combat", entries }] };
}

// —— Shrines ——————————————————————————————————————————————————————————

const BOON_KINDS: readonly [BoonDef["kind"], string][] = [["standard", "Standard boons"], ["tradeoff", "Trade-off boons"], ["spell", "Spell boons"], ["augment", "Augment boons"]];

function shrines(src: CodexSource): CodexCategory {
  const s = src.save;
  return {
    id: "shrines", name: "Shrines", icon: { kind: "kit", id: "shrine" }, open: opens(src, "shrines"),
    summary: "As you climb, Shrines offer a choice of boons that strengthen your hero for the rest of the climb.",
    links: [forestLink(src, "Shrine Boons", { page: "shrines" })],
    sections: BOON_KINDS.map(([kind, title]) => ({
      id: kind, title, collapsed: kind !== "standard",
      entries: BOON_IDS.filter((id) => BOONS[id].kind === kind).map((id) => ({ id, icon: { kind: "boon", id } as CodexIcon, name: BOONS[id].name, brief: boonLabel(id, s) })),
    })),
  };
}

// —— Environments —————————————————————————————————————————————————————

const ENVIRONMENT_BRIEFS: Record<EnvironmentId, string> = {
  treasure: "Its shards and potions are treasure chests instead.",
  golden: "Multiplies all Gold and Silver found on it.",
  stellar: "Multiplies all Gold and Silver found on it ten times.",
};

/** Which floor environments the player has come across. */
function environmentsKnown(src: CodexSource): Record<EnvironmentId, boolean> {
  const s = src.save, bloom = !!s.arcana.owned.aurumBloom || src.held.includes("aurumBloom");
  return {
    treasure: levelIn(s, "chest").level >= firstLevelOf("epic"),
    golden: bloom || researched(s.archives, "goldenFloorChance") > 0,
    stellar: bloom,
  };
}

function environments(src: CodexSource): CodexCategory {
  const s = src.save, known = environmentsKnown(src);
  const entries = ENVIRONMENT_IDS.map((id) => shownIf(src, known[id], { id, icon: { kind: "environment", id }, name: ENVIRONMENTS[id].name, brief: ENVIRONMENT_BRIEFS[id] }));
  return { id: "environments", name: "Environments", icon: { kind: "currency", id: "gold" }, open: opens(src, "environments"), links: [],
    summary: "Some floors have an environment, a rule for the whole floor that changes what it holds or pays.", sections: [{ id: "environments", title: "Environments", entries }] };
}

// —— Catacombs ————————————————————————————————————————————————————————

/** How the Catacombs work, in a line each. */
const CATACOMBS_HOW: CodexEntry[] = [
  { id: "halls", icon: { kind: "kit", id: "catacomb-stairs-down" }, name: "Halls", brief: "Each hall is a corridor of undead, a Lore tablet and stairs down." },
  { id: "magic", icon: { kind: "kit", id: "catacomb-menu-skills" }, name: "Magic skills", brief: "Spend magic skill points on Might, Weaving, Resonance, Focus and Fortune." },
  { id: "turns", icon: { kind: "kit", id: "hourglass" }, name: "Turns and the bank", brief: "A turn a second. Time away is banked, and haste spends it." },
  { id: "treasure", icon: { kind: "kit", id: "catacomb-ingot-ui-brass" }, name: "Treasure rooms", brief: "Every 5th hall and more hold Ingots, worth more each time." },
  { id: "drops", icon: { kind: "kit", id: "catacomb-buff-loot" }, name: "Drops", brief: "Drop marks are a crystal (MXP), pouch (Loot), boot (Speed) or heart (MHP). Beating the undead pays its drops." },
  { id: "crosshairs", icon: { kind: "kit", id: "shield" }, name: "Crosshairs and potions", brief: "Unlock Ability opens potions with Spirit Potion and crosshairs with Zap. Tap a crosshair for a free hit, or a potion for 10 MHP. Neither spends a turn." },
  { id: "abilities", icon: { kind: "kit", id: "book" }, name: "Abilities", brief: "Spirit unlocks three spells. Each recharges over turns, or casts itself on Auto." },
];

/** The Catacombs (docs/CATACOMBS.md): how they work, and each undead,
 * shown once a hall it can appear on has been reached in any Catacomb. */
function catacombs(src: CodexSource): CodexCategory {
  const s = src.save, c = s.catacombs, all = seesAll(s), open = catacombsOpen(s);
  const deepest = Math.max(0, ...Object.values(c.best));
  const entries = UNDEAD_IDS.map((id): CodexEntry => {
    const u = UNDEAD[id], known = u.from !== null && deepest >= u.from;
    if (!known && !all) return hidden(id);
    return { id, icon: { kind: "undead", id }, name: u.name, brief: UNDEAD_BRIEFS[id], facts: [
      ["Rarity", capitalized(u.rarity)], ["MHP", n(u.mhp)], ["MAtk", n(u.matk)], ["MDef", n(u.mdef)], ["MXP", n(u.mxp)],
      ["First hall", u.from === null ? "Not yet" : n(u.from)],
    ] };
  });
  return { id: "catacombs", name: "Catacombs", icon: { kind: "kit", id: "catacomb-menu-catacombs" }, open: opens(src, "catacombs"), links: [],
    summary: "An endless crypt under the forest. The Magician fights undead there, even while you play elsewhere. Stats are Catacomb I's: each higher number multiplies them.",
    sections: [{ id: "how", title: "How it works", entries: CATACOMBS_HOW }, { id: "undead", title: "Undead", entries }] };
}

// —— Archives —————————————————————————————————————————————————————————

function archives(src: CodexSource): CodexCategory {
  const s = src.save, all = seesAll(s), done: CodexEntry[] = [], open: CodexEntry[] = [], locked: CodexEntry[] = [];
  for (const id of RESEARCH_IDS) {
    const level = researchLevel(s.archives, id), state = status(s, id);
    const entry: CodexEntry = { id, icon: { kind: "research", id }, name: RESEARCH[id].name, brief: describe(s.archives, id), status: rankText(level, () => researchBoost(s.archives, id)) };
    if (level > 0) done.push(entry);
    else if (state === "locked") locked.push(all ? entry : hidden(id));
    else open.push(entry);
  }
  return {
    id: "archives", name: "Archives", icon: { kind: "kit", id: "book" }, open: opens(src, "archives"),
    summary: "Pay Gold for archivists to research lasting improvements over time.",
    links: [anywhereLink("Archives", { page: "research", tab: "archives" })],
    sections: [
      { id: "how", title: "How it works", entries: ARCHIVES_HOW },
      { id: "researched", title: "Researched", entries: done, hint: "None yet." },
      { id: "available", title: "Available", entries: open, hint: "None right now." },
      { id: "locked", title: "Locked", entries: locked, collapsed: true, hint: "None." },
    ],
  };
}

/** Every category, in the order the Codex's tabs list them. */
export function codexCategories(src: CodexSource): CodexCategory[] {
  const categories = [
    general(src), hints(src), story(src), currencies(src), elements(src), cards(src), badges(src), skillTree(src, "inspiration"), skillTree(src, "breakthrough"),
    training(src), arcana(src), familiars(src), equipment(src), enemies(src), combat(src), shrines(src), environments(src), catacombs(src), archives(src),
  ];
  for (const c of categories) if (fresh(src, c.id)) c.fresh = true;
  return categories;
}
