import type { UpgradeId, Currency } from "./upgrades.ts";
import type { GoalUnlock } from "../goals.ts";
export type TreeId = "wayfinding" | "inspiration" | "breakthrough" | "legacy" | "wisdom" | "renown";
/** A node with `reveal` stays hidden, with every node that requires it,
 * until that upgrade is owned, and one with `revealGoal` until that Goal
 * unlock is claimed: unseen, it can't be read or bought. */
export type SkillNode = { id: UpgradeId; icon: string; x: number; y: number; requires: UpgradeId[]; reveal?: UpgradeId; revealGoal?: GoalUnlock };
/** Whether a Goal unlock is claimed (`goalUnlocked` in goals.ts, bound to
 * the save), for the nodes a Goal reveals; none is, when not given. */
export type GoalCheck = (unlock: GoalUnlock) => boolean;
const noGoals: GoalCheck = () => false;
/** A skill tree. Node positions are percentages of the tree's view: x of
 * its width, y of its height, so a tree taller than one screen (`height`,
 * in the same units, 100 by default) scrolls. In a tree of `unlocks`, each
 * skill is bought once (more of it comes from other panels, such as the
 * Archives), so its page shows no ranks. A tree's `gate` is the upgrade
 * that opens it (none: open from the start; null: nothing opens it yet, so
 * only Dev mode shows it, and its skills can't be bought). */
export type SkillTree = { id: TreeId; name: string; currency: Currency; gate?: UpgradeId | null; description: string; height?: number; unlocks?: boolean; nodes: SkillNode[] };
export const TREES: SkillTree[] = [
  { id: "inspiration", name: "Inspiration", currency: "inspiration", description: "Earn Inspiration by beating your best Tower climb.", height: 552, unlocks: true, nodes: [
    // A new game's first skills down the middle: Door & Key, Enemy, then
    // Auto-Climb, each a row above the next.
    { id: "cardDoorKey", icon: "⚿", x: 50, y: 12, requires: [] },
    { id: "cardEnemy", icon: "☠", x: 50, y: 30, requires: ["cardDoorKey"] },
    { id: "autoClimb", icon: "»", x: 50, y: 48, requires: ["cardEnemy"] },
    { id: "speedUp", icon: "»", x: 70, y: 48, requires: ["autoClimb"] },
    // The hand's skills, down to Breakthrough: Buildout, Trainers, Larger
    // Hand, Shroud, Critical (with Critical Prediction, then Bombs with Super
    // Critical and Armor Break under it, to its left and Faster Trainers to its right). ATK
    // Up branches left off Trainers, with DEF Up to its left, each with its
    // provision (Vanguard Banner, Aegis Charm) under it, so more can follow
    // down those two columns, and On the Job
    // right off Trainers, with Regen below it and Heal and the Traveler's
    // Elixir under that. The skills after Trainers stay hidden until it is
    // owned, so a new game's first skills run in one line.
    { id: "combatStance", icon: "▤", x: 50, y: 66, requires: ["autoClimb"] },
    { id: "buildout", icon: "⚔", x: 50, y: 84, requires: ["combatStance"] },
    { id: "trainers", icon: "⚔", x: 50, y: 102, requires: ["buildout"] },
    { id: "largerHand", icon: "▦", x: 50, y: 120, requires: ["trainers"], reveal: "trainers" },
    { id: "shroud", icon: "◈", x: 50, y: 138, requires: ["largerHand"] },
    { id: "critical", icon: "✸", x: 50, y: 156, requires: ["shroud"] },
    { id: "critPrediction", icon: "✸", x: 30, y: 156, requires: ["critical"] },
    { id: "bombs", icon: "✹", x: 10, y: 156, requires: ["critPrediction"] },
    { id: "superCritical", icon: "✸", x: 10, y: 174, requires: ["bombs"] },
    { id: "armorBreak", icon: "⛨", x: 10, y: 192, requires: ["superCritical"] },
    { id: "fasterTrainers", icon: "»", x: 70, y: 156, requires: ["critical"] },
    { id: "onTheJob", icon: "¤", x: 80, y: 102, requires: ["trainers"], reveal: "trainers" },
    { id: "regen", icon: "♥", x: 80, y: 120, requires: ["onTheJob"] },
    { id: "cardHeal", icon: "♥", x: 70, y: 138, requires: ["regen"] },
    { id: "elixirProvision", icon: "⚗", x: 90, y: 138, requires: ["regen"] },
    { id: "breakthrough", icon: "▼", x: 50, y: 174, requires: ["critical"] },
    { id: "cardAtkUp", icon: "⚔", x: 30, y: 102, requires: ["trainers"], reveal: "trainers" },
    { id: "bannerProvision", icon: "⚑", x: 30, y: 120, requires: ["cardAtkUp"] },
    { id: "cardDefUp", icon: "⛨", x: 10, y: 102, requires: ["cardAtkUp"] },
    { id: "aegisProvision", icon: "⛨", x: 10, y: 120, requires: ["cardDefUp"] },
    // The Archives under Breakthrough, and the rest of the tree under them,
    // stay hidden until Quest for Knowledge (in the Breakthrough tree) is
    // owned. Research needs the Archives, so the skills that open it come
    // after them: Pocket Money (then Spare Change, Wishing Well, Free
    // Training and Interest below it) and Greater Heal either side of the
    // core path down the middle (Lifesteal, Buy Quantity, Thorns, then Torch,
    // low enough that the paths it leads to clear Pocket Money's side).
    // Recovery and Regen Research (then Parry, then Revive) stand under Greater Heal.
    // Gold Key stands down and right of Buy Quantity, with Blue Key and Red Key
    // under it.
    // Pocket Money's side waits on Path to Wealth, and Greater Heal's on Physician,
    // both in the Breakthrough tree.
    { id: "archives", icon: "▥", x: 50, y: 196, requires: ["breakthrough"], reveal: "questForKnowledge" },
    { id: "pocketMoney", icon: "¤", x: 20, y: 214, requires: ["archives"], reveal: "pathToWealth" },
    { id: "lifesteal", icon: "♥", x: 50, y: 232, requires: ["archives"] },
    { id: "buyQuantity", icon: "×", x: 50, y: 268, requires: ["lifesteal"] },
    { id: "cardYellowKey", icon: "⚿", x: 70, y: 286, requires: ["buyQuantity"] },
    { id: "cardBlueKey", icon: "⚿", x: 70, y: 304, requires: ["cardYellowKey"] },
    { id: "cardRedKey", icon: "⚿", x: 70, y: 322, requires: ["cardBlueKey"] },
    { id: "thorns", icon: "✥", x: 50, y: 322, requires: ["buyQuantity"] },
    // Arcana Research between Thorns and Torch, revealing the Breakthrough
    // tree's Arcana research under Extra Trainer, with Limit Break to its
    // right after it, revealing the Breakthrough tree's Limit Breaks.
    { id: "arcanaResearch", icon: "✧", x: 50, y: 349, requires: ["thorns"] },
    { id: "limitBreaks", icon: "⇑", x: 70, y: 349, requires: ["arcanaResearch"] },
    { id: "cardTorch", icon: "☼", x: 50, y: 376, requires: ["arcanaResearch"] },
    // Reveal Catacombs left of Torch, after it, hidden until Tower VI's
    // floor 20 Goal (Catacombs) is claimed.
    { id: "catacombs", icon: "✝", x: 30, y: 376, requires: ["cardTorch"], revealGoal: "catacombs" },
    // The Shield path splits off Torch to the right, revealed by Aether Shield
    // (in the Breakthrough tree): Shield, with Shield Thorns under it, then
    // Regrow Shield to its right, with Shield Regen under that.
    { id: "heroShield", icon: "◯", x: 70, y: 376, requires: ["cardTorch"], reveal: "aetherShield" },
    { id: "shieldThorns", icon: "✥", x: 70, y: 394, requires: ["heroShield"] },
    { id: "regrowShield", icon: "↻", x: 90, y: 376, requires: ["heroShield"] },
    { id: "shieldRegen", icon: "♥", x: 90, y: 394, requires: ["regrowShield"] },
    { id: "spareChange", icon: "¤", x: 20, y: 232, requires: ["pocketMoney"] },
    { id: "wealthy", icon: "¤", x: 10, y: 250, requires: ["spareChange"] },
    { id: "loot", icon: "☠", x: 30, y: 250, requires: ["spareChange"] },
    { id: "wishingWell", icon: "◎", x: 20, y: 268, requires: ["spareChange"] },
    { id: "freeTraining", icon: "↑", x: 20, y: 286, requires: ["wishingWell"] },
    // Interest under Free Training (More Wealth, in the Breakthrough tree,
    // reveals it), Max Interest and Mug either side under it, Chest under
    // them, and Floor Skip Reward under Chest. Enemy HP and Combat
    // Level Skips straight down under Floor Skip Reward, revealed by Enemy
    // Level Skips (in the Breakthrough tree).
    { id: "interest", icon: "¤", x: 20, y: 304, requires: ["freeTraining"], reveal: "moreWealth" },
    { id: "maxInterest", icon: "¤", x: 10, y: 322, requires: ["interest"] },
    { id: "mug", icon: "☠", x: 30, y: 322, requires: ["interest"] },
    { id: "cardChest", icon: "▣", x: 20, y: 340, requires: ["interest"] },
    { id: "floorSkipReward", icon: "↷", x: 10, y: 358, requires: ["cardChest"] },
    { id: "enemyHpLevelSkips", icon: "↷", x: 10, y: 376, requires: ["floorSkipReward"], reveal: "enemyLevelSkips" },
    { id: "enemyCombatLevelSkips", icon: "↷", x: 10, y: 394, requires: ["enemyHpLevelSkips"] },
    // Under Enemy Combat Level Skips (Beast Mastery): Boss Enemy, then Non-Boss Enemy.
    { id: "cardBossEnemy", icon: "☠", x: 10, y: 412, requires: ["enemyCombatLevelSkips"], reveal: "beastMastery" },
    { id: "cardNonBossEnemy", icon: "☠", x: 10, y: 430, requires: ["cardBossEnemy"] },
    { id: "greaterHeal", icon: "✚", x: 80, y: 214, requires: ["archives"], reveal: "physician" },
    { id: "recovery", icon: "✦", x: 70, y: 232, requires: ["greaterHeal"] },
    { id: "findPotion", icon: "⚗", x: 70, y: 250, requires: ["recovery"] },
    { id: "regenResearch", icon: "♥", x: 90, y: 232, requires: ["greaterHeal"] },
    { id: "parry", icon: "⇋", x: 90, y: 250, requires: ["regenResearch"] },
    // Revive, Healer and Avenging Angel straight down, revealed by Life
    // (in the Breakthrough tree).
    { id: "revive", icon: "☼", x: 90, y: 268, requires: ["parry"], reveal: "life" },
    { id: "healer", icon: "⚚", x: 90, y: 286, requires: ["revive"] },
    { id: "avengingAngel", icon: "⚔", x: 90, y: 304, requires: ["healer"] },
    // Torch leads three ways, each revealed by a Mastery in the Breakthrough
    // tree. Down the middle (Door Mastery): Wooden Door, two rows under
    // Torch, then Gold Door, Heart Door Resilience and Heart Door below it.
    { id: "cardWoodenDoor", icon: "⚿", x: 50, y: 412, requires: ["cardTorch"], reveal: "doorMastery" },
    { id: "cardYellowDoor", icon: "⚿", x: 50, y: 466, requires: ["cardWoodenDoor"] },
    { id: "heartDoorResilience", icon: "♥", x: 50, y: 484, requires: ["cardYellowDoor"] },
    { id: "cardHeartDoor", icon: "♥", x: 50, y: 502, requires: ["heartDoorResilience"] },
    // A class card to the right of each door card: Rogue after Wooden Door,
    // Barbarian after Gold Door, Paladin after Heart Door.
    { id: "rogue", icon: "⚔", x: 70, y: 412, requires: ["cardWoodenDoor"] },
    { id: "barbarian", icon: "⚔", x: 70, y: 466, requires: ["cardYellowDoor"] },
    { id: "paladin", icon: "✚", x: 70, y: 502, requires: ["cardHeartDoor"] },
    // Crate down to the right, after Heart Door.
    { id: "cardCrate", icon: "▣", x: 70, y: 520, requires: ["cardHeartDoor"] },
    // Down to the left: Find Gold Key and Key Efficiency (Key Mastery), then
    // (Card Mastery) Merchant, with Smelt Gold Key, then GK -> BK, Smelt Blue
    // Key, BK -> RK and Smelt Red Key, down its left, and Key < Badges and
    // Key ≥ Badges under it.
    { id: "findYellowKey", icon: "⚿", x: 30, y: 394, requires: ["cardTorch"], reveal: "keyMastery" },
    { id: "keyEfficiency", icon: "⚿", x: 30, y: 412, requires: ["findYellowKey"], reveal: "keyMastery" },
    { id: "merchant", icon: "¤", x: 30, y: 430, requires: ["keyEfficiency"], reveal: "cardMastery" },
    { id: "keyToHp", icon: "♥", x: 10, y: 448, requires: ["merchant"] },
    { id: "blueTrader", icon: "⚿", x: 10, y: 466, requires: ["keyToHp"] },
    { id: "smeltBlue", icon: "♥", x: 10, y: 484, requires: ["blueTrader"] },
    { id: "redTrader", icon: "⚿", x: 10, y: 502, requires: ["smeltBlue"] },
    { id: "smeltRed", icon: "♥", x: 10, y: 520, requires: ["redTrader"] },
    { id: "keyLessBadges", icon: "⚿", x: 30, y: 448, requires: ["merchant"] },
    { id: "keyAtLeastBadges", icon: "⚿", x: 30, y: 466, requires: ["keyLessBadges"] },
  ] },
  { id: "breakthrough", name: "Breakthrough", currency: "breakthrough", gate: "breakthrough", description: "Earn a Breakthrough point for each Tower Goal you claim.", height: 562, unlocks: true, nodes: [
    // Quest for Knowledge first: it reveals the Inspiration tree's Archives
    // and everything under them (but Pocket Money's and Greater Heal's sides,
    // which Path to Wealth and Physician reveal, and the paths More Wealth
    // and the Masteries reveal).
    { id: "questForKnowledge", icon: "▥", x: 50, y: 10, requires: ["breakthrough"] },
    { id: "moveSpeed", icon: "»", x: 50, y: 34, requires: ["questForKnowledge"] },
    { id: "instantCombat", icon: "↯", x: 18, y: 34, requires: ["moveSpeed"] },
    { id: "extraKey", icon: "⚿", x: 82, y: 34, requires: ["moveSpeed"] },
    // Card Ascension - Uncommon left of Path to Wealth, with Rare under it,
    // after it; Epic, Legendary and Mythic follow further down.
    { id: "ascendUncommon", icon: "⇧", x: 10, y: 58, requires: ["moveSpeed"] },
    { id: "ascendRare", icon: "⇧", x: 10, y: 85, requires: ["ascendUncommon"] },
    { id: "pathToWealth", icon: "¤", x: 30, y: 58, requires: ["moveSpeed"] },
    { id: "physician", icon: "✚", x: 50, y: 58, requires: ["moveSpeed"] },
    { id: "dash", icon: "⇶", x: 82, y: 58, requires: ["moveSpeed"] },
    // Dash's own skills down the right edge: End Rush, Dash Regen, then Dash
    // Badge. Dash Combo splits off down and left of Dash.
    { id: "dashCombo", icon: "⇶", x: 70, y: 85, requires: ["dash"] },
    { id: "endRush", icon: "⇶", x: 90, y: 85, requires: ["dash"] },
    { id: "dashRegen", icon: "⇶", x: 90, y: 111, requires: ["endRush"] },
    { id: "dashBadge", icon: "◪", x: 90, y: 137, requires: ["dashRegen", "cardBadges"] },
    // Golden Floors under More Wealth (under Path to Wealth), then two ways
    // down from it: Advanced Training down and left, with Esoteric Training,
    // Aether Shield (what reveals the Inspiration tree's Shield path),
    // Phoenix Spark, Echoes of Time (its charges) and Card Ascension -
    // Legendary straight under it, one a row, and Offline Gold
    // straight down, with Gem Card under it, Golden Scarab Research under
    // that and Scarab Card under that, above Ricochet Shock Research; the two
    // Scarab skills stay hidden until Gem Card is owned.
    { id: "moreWealth", icon: "¤", x: 30, y: 85, requires: ["pathToWealth"] },
    { id: "goldenFloors", icon: "¤", x: 30, y: 111, requires: ["moreWealth"] },
    { id: "offlineGold", icon: "¤", x: 30, y: 137, requires: ["goldenFloors"] },
    { id: "gemCard", icon: "◆", x: 30, y: 163, requires: ["offlineGold"] },
    { id: "goldenScarab", icon: "✶", x: 30, y: 189, requires: ["gemCard"], reveal: "gemCard" },
    { id: "scarabCard", icon: "✶", x: 30, y: 213, requires: ["goldenScarab"], reveal: "gemCard" },
    { id: "advancedTraining", icon: "⇑", x: 10, y: 137, requires: ["goldenFloors"] },
    { id: "esotericTraining", icon: "⇑", x: 10, y: 163, requires: ["advancedTraining"] },
    { id: "aetherShield", icon: "◯", x: 10, y: 189, requires: ["esotericTraining"] },
    { id: "phoenixSpark", icon: "✦", x: 10, y: 213, requires: ["aetherShield"] },
    { id: "undos", icon: "↺", x: 10, y: 237, requires: ["phoenixSpark"] },
    // The run's charges under Card Ascension - Legendary, a row clear of it
    // and of Phantasm Research: Ignore, with
    // Target to its right, each with the skill that regains it below.
    { id: "ascendLegendary", icon: "⇧", x: 10, y: 261, requires: ["undos"] },
    { id: "ignore", icon: "⊘", x: 10, y: 309, requires: ["ascendLegendary"] },
    { id: "target", icon: "⌖", x: 30, y: 309, requires: ["ignore"] },
    { id: "ignoreMore", icon: "⊘", x: 10, y: 333, requires: ["ignore"] },
    { id: "targetMore", icon: "⌖", x: 30, y: 333, requires: ["target"] },
    // Overheal, Life (which reveals Revive and the Angel skills, with
    // Auto-Train to its right) and Enemy
    // Level Skips (which reveals its two skills under Floor Skip Reward) under
    // Physician; Badges stand right of Enemy Level Skips, after it, Training
    // Respec two rows under Badges (Mana Crystals between them) with Arcana Respec to its right, and Key Mastery
    // under Training Respec. Beast Mastery splits off right of Key Mastery,
    // Card Mastery straight under it, with Manual Hand, the second hand,
    // right of Card Mastery. Card, Beast and Door Mastery reveal the
    // Inspiration tree's three paths under Torch.
    { id: "overheal", icon: "♥", x: 50, y: 85, requires: ["physician"] },
    { id: "life", icon: "✚", x: 50, y: 111, requires: ["overheal"] },
    // Auto-Train right of Life: the run's Training bought each floor.
    { id: "autoTrain", icon: "⇧", x: 70, y: 111, requires: ["life"] },
    { id: "enemyLevelSkips", icon: "↷", x: 50, y: 137, requires: ["life"] },
    { id: "cardBadges", icon: "◪", x: 70, y: 137, requires: ["enemyLevelSkips"] },
    // Card Ascension - Epic under Enemy Level Skips, after it.
    { id: "ascendEpic", icon: "⇧", x: 50, y: 163, requires: ["enemyLevelSkips"] },
    // Mana Crystals under Badges, between it and Training Respec.
    { id: "manaCrystals", icon: "◆", x: 70, y: 163, requires: ["cardBadges"] },
    { id: "trainingRespec", icon: "↺", x: 70, y: 189, requires: ["manaCrystals"] },
    { id: "arcanaRespec", icon: "✧", x: 90, y: 189, requires: ["trainingRespec"] },
    { id: "keyMastery", icon: "⚿", x: 70, y: 213, requires: ["trainingRespec"] },
    { id: "beastMastery", icon: "☠", x: 90, y: 213, requires: ["keyMastery"] },
    { id: "cardMastery", icon: "▤", x: 70, y: 237, requires: ["keyMastery"] },
    { id: "manualHand", icon: "⇄", x: 90, y: 237, requires: ["cardMastery"] },
    // Door Mastery left of Key Mastery, after it, which reveals the
    // Inspiration tree's door path under Torch. Extra Trainer down and left
    // of Key Mastery, with Ricochet Shock Research to its left after it.
    // Then the Arcana's research below Extra Trainer: Lifespring Research,
    // with Thunderbolt Research left of it and Necrotic Frost Research right
    // of it (both also after Extra Trainer) and Time Dilation Research right
    // of Necrotic Frost Research, after it, Phantasm Research down and left
    // of it, Overseer Zap down and right of it and Overseer Gold Bonus right
    // of that, then Aurum Bloom Research, with Voidwell Research down and
    // right of it and Extra Voidwell right of that. All the Arcana's research
    // after Extra Trainer stays hidden until the Inspiration tree's Arcana
    // Research is owned.
    { id: "doorMastery", icon: "⚿", x: 50, y: 213, requires: ["keyMastery"] },
    { id: "extraTrainer", icon: "⚔", x: 50, y: 237, requires: ["keyMastery"] },
    { id: "ricochetShockResearch", icon: "↯", x: 30, y: 237, requires: ["extraTrainer"], reveal: "arcanaResearch" },
    { id: "lifespringResearch", icon: "✚", x: 50, y: 261, requires: ["extraTrainer"], reveal: "arcanaResearch" },
    { id: "thunderboltResearch", icon: "↯", x: 30, y: 261, requires: ["extraTrainer"], reveal: "arcanaResearch" },
    { id: "necroticFrostResearch", icon: "❄", x: 70, y: 261, requires: ["extraTrainer"], reveal: "arcanaResearch" },
    { id: "timeDilationResearch", icon: "⧗", x: 90, y: 261, requires: ["necroticFrostResearch"] },
    { id: "phantasmResearch", icon: "☁", x: 30, y: 285, requires: ["lifespringResearch"] },
    { id: "overseerZapResearch", icon: "↯", x: 70, y: 285, requires: ["lifespringResearch"] },
    { id: "overseerGoldResearch", icon: "¤", x: 90, y: 285, requires: ["overseerZapResearch"] },
    { id: "aurumBloomResearch", icon: "¤", x: 50, y: 285, requires: ["lifespringResearch"] },
    { id: "voidwellResearch", icon: "◎", x: 70, y: 309, requires: ["aurumBloomResearch"] },
    { id: "extraVoidwellResearch", icon: "◎", x: 90, y: 309, requires: ["voidwellResearch"] },
    // Limit Break 1 to 10 straight down under Aurum Bloom Research, a row
    // clear of it, each requiring the one before, Enemy Level Skip Limit
    // Break split off right of the first, and Shield Limit Break off the
    // second, all hidden until the Inspiration tree's Limit Break is owned.
    { id: "limitBreak1", icon: "⇑", x: 50, y: 333, requires: ["aurumBloomResearch"], reveal: "limitBreaks" },
    { id: "enemyLevelSkipLimitBreak", icon: "⇑", x: 70, y: 333, requires: ["limitBreak1"], reveal: "enemyLevelSkips" },
    { id: "limitBreak2", icon: "⇑", x: 50, y: 357, requires: ["limitBreak1"] },
    { id: "shieldLimitBreak", icon: "⇑", x: 70, y: 357, requires: ["limitBreak2"], reveal: "aetherShield" },
    { id: "limitBreak3", icon: "⇑", x: 50, y: 381, requires: ["limitBreak2"] },
    // Card Ascension - Mythic right of Limit Break 3, after it.
    { id: "ascendMythic", icon: "⇧", x: 70, y: 381, requires: ["limitBreak3"] },
    { id: "limitBreak4", icon: "⇑", x: 50, y: 405, requires: ["limitBreak3"] },
    // Charge Shot Limit Break right of Limit Break 4, after it.
    { id: "chargeShotLimitBreak", icon: "⇑", x: 70, y: 405, requires: ["limitBreak4"] },
    { id: "limitBreak5", icon: "⇑", x: 50, y: 429, requires: ["limitBreak4"] },
    { id: "limitBreak6", icon: "⇑", x: 50, y: 453, requires: ["limitBreak5"] },
    { id: "limitBreak7", icon: "⇑", x: 50, y: 477, requires: ["limitBreak6"] },
    { id: "limitBreak8", icon: "⇑", x: 50, y: 501, requires: ["limitBreak7"] },
    { id: "limitBreak9", icon: "⇑", x: 50, y: 525, requires: ["limitBreak8"] },
    { id: "limitBreak10", icon: "⇑", x: 50, y: 549, requires: ["limitBreak9"] },
  ] },
  { id: "wayfinding", name: "Wayfinding", currency: "breakthrough", gate: null, description: "Teach Delve Automove to explore, compare routes and preserve resources.", nodes: [
    { id: "aiMemory", icon: "◇", x: 50, y: 20, requires: [] },
    { id: "aiEvaluation", icon: "⚖", x: 25, y: 52, requires: ["aiMemory"] },
    { id: "aiLookahead", icon: "✧", x: 75, y: 78, requires: ["aiMemory"] },
  ] },
  { id: "legacy", name: "Legacy", currency: "breakthrough", gate: "legacy", description: "Spend Breakthrough on heirlooms carried into every new climb.", nodes: [
    { id: "quality", icon: "♜", x: 50, y: 15, requires: ["legacy"] },
    { id: "yellow", icon: "⚿", x: 23, y: 40, requires: ["quality"] },
    { id: "blue", icon: "⚿", x: 77, y: 65, requires: ["yellow"] },
    { id: "red", icon: "⚿", x: 50, y: 87, requires: ["blue"] },
  ] },
  { id: "wisdom", name: "Wisdom", currency: "inspiration", gate: "legacy", description: "A path awaiting its final purpose.", nodes: [
    { id: "wisdomFocus", icon: "◈", x: 50, y: 20, requires: ["legacy"] },
    { id: "wisdomMemory", icon: "◇", x: 28, y: 52, requires: ["wisdomFocus"] },
    { id: "wisdomSight", icon: "✧", x: 72, y: 78, requires: ["wisdomMemory"] },
  ] },
  { id: "renown", name: "Renown", currency: "breakthrough", gate: "legacy", description: "A path awaiting its final purpose.", nodes: [
    { id: "renownBanner", icon: "⚑", x: 50, y: 18, requires: ["legacy"] },
    { id: "renownOath", icon: "◆", x: 72, y: 50, requires: ["renownBanner"] },
    { id: "renownCrown", icon: "♛", x: 38, y: 80, requires: ["renownOath"] },
  ] },
];
export function skillAvailable(id: UpgradeId, levels: Record<UpgradeId, number>, goals: GoalCheck = noGoals) {
  const tree = TREES.find(t => t.nodes.some(n => n.id === id));
  const node = tree?.nodes.find(n => n.id === id);
  return !!node && treeOpen(tree!, levels) && !skillHidden(id, levels, goals) && node.requires.every(key => levels[key] > 0);
}
/** Whether skill `id` is hidden: its node waits on a `reveal` not yet owned
 * or a `revealGoal` not yet claimed, or requires a node that is hidden. */
export function skillHidden(id: UpgradeId, levels: Record<UpgradeId, number>, goals: GoalCheck = noGoals): boolean {
  const node = TREES.flatMap(t => t.nodes).find(n => n.id === id);
  if (!node) return false;
  return (node.reveal !== undefined && !(levels[node.reveal] > 0)) || (node.revealGoal !== undefined && !goals(node.revealGoal))
    || node.requires.some(key => skillHidden(key, levels, goals));
}
/** Whether `tree`'s gate is owned (or it has none). */
export function treeOpen(tree: SkillTree, levels: Record<UpgradeId, number>) {
  return tree.gate === undefined || (tree.gate !== null && levels[tree.gate] > 0);
}
/** How tall `tree` is, in view heights × 100. */
export const treeHeight = (tree: SkillTree) => tree.height ?? 100;
/** The least distance across, in percent of the width, between two of
 * `tree`'s nodes in one row (100 when no row holds two): how wide a node's
 * name may be. */
export function columnGap(tree: SkillTree) {
  let gap = 100;
  for (const a of tree.nodes) for (const b of tree.nodes)
    if (a !== b && a.y === b.y) gap = Math.min(gap, Math.abs(a.x - b.x));
  return gap;
}
/** `tree`'s nodes placed on its map: y as a percentage of the map's height. */
export const mapNodes = (tree: SkillTree): SkillNode[] =>
  tree.nodes.map((n) => ({ ...n, y: (n.y * 100) / treeHeight(tree) }));
