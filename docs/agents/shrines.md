# Shrines

Shrines and their boons (`src/shrines.ts`, `src/game/shrine-desk.ts`), their research, and their UI.

**What they are.**
Once the Archives' Unlock Shrines is researched (opened by Tower II's floor 150 Goal), a Tower run earns a **boon** every so many floors and the player picks each from an **offer**.
A boon lasts the rest of the run.
The Delve has none: `ShrineDesk.open`, `Game.boons` and `RunPurse.boons` all test the mode.

**The schedule** (`boonsEarned`, `nextBoonFloor`, `floorsFor`).
The boons a run has earned are worked out from its highest floor reached (by number, `maxHeight + 1`) and its picks, never counted as it climbs, so a floor never earns one twice.
Boon k is earned on the floor that is the sum of the first k intervals; each interval is `floor((base − Floors Required research) × (10,000 − floorReq) / 10,000)`, at least 1, where `base` is 200 for boons 1–20, 250 to 30, 300 to 40, then 350 (`baseFloors`), and `floorReq` is the Boon Floor Requirement boons' total in hundredths of a percent (whole numbers, so the schedule is exact).
The schedule is recomputed every time, so a Boon Floor Requirement boon can earn several boons at once.
Unspent = earned − picked (`ShrineDesk.unspent`).

**Boons** (`BOONS`): standard boons (several copies each), trade-offs (one copy each), the spell boon that lends an arcanum and the augment boons that strengthen one (docs/agents/arcana.md).
A standard boon's total with n copies is `(1 + value × n) × (1 + SBB/100)` for a multiplier, `value × n × (1 + SBB/100)` for an addition, nothing with no copy (`standardTotal`; SBB is Standard Boon Bonus research).
A trade-off's benefit is scaled by `t = 1 + Improve Trade-off Boons%` (`1 + 0.5t` for ×1.50 ATK, `1 − 0.5t` for −50% enemy HP), its cost never; Fast Enemies Strike Second is `fixed`.
Copies of one standard boon add, but boons of different types multiply on purpose (an exception to the rule that a kind of source sums its bonuses, AGENTS.md): `boonEffects` multiplies each trade-off's benefit and cost onto the standard boons' totals and each other (5 ATK copies' ×1.75 with ×1.50 ATK make ×2.625; −70% and −60% max HP make ×0.12).
`boonEffects(picked, owner)` folds them into one `BoonEffects`.
Bounce Shot, Orbs and the ranged enemies' trade-off wait for what they act on.

**Where effects apply.**
- Hero stats (ATK, max HP, shroud, Regen, Lifesteal, Parry %) are stored in the run, so `ShrineDesk.sync` rescales them from the factors the run last applied (`run.shrine.applied`) to the factors its boons give now (`rescaleHero`; HP keeps its share of max HP).
  Parry % is the hero's own times its factor (the Lifesteal trade-off's 0.3) plus the Parry % boon's `parryBonus`, up to `PARRY_CAP`.
  It runs on every pick and whenever research completes (`DeskHost.researchDone`, called by `ResearchDesk.settle`).
  Anything the hero gains or loses mid-run is multiplied by the same factor (`boonFactor`): every loadout change, run training and siphons (`shiftHero` in `progression/hero-stats.ts`, which also applies the Max HP badge's own multiplier, `badgeFactor`), and ATK shards (`Game.stepRules.shardAttack`).
- Enemies: `RoomWorld.foes` (from `run.shrine.applied.foes`) passes every tile, changes included (a Greater Boss is summoned into `run.changes`), through `foeTile`: HP and ATK scaled, boss HP on top, a boss striking first (`fast`), and a Fast enemy striking second (`fast` dropped) with ATK ×2.5.
  `RoomWorld.typicalEnemy`, the HUD's normal enemy, goes through it too (`withBoons`), so the HUD shows the floor's normal enemy as the boons leave it.
  `Game.boonsChanged` sets it on the board and drops the hand's plan.
- Economy: `RunPurse` (Gold banked, Silver found, kill Silver, Silver / Floor, Interest's rate); the Gold multipliers' Shrine Boons line (`GoldContext.shrine`, from `Game.goldContext` and `RunPurse`); Free Up Chance (`rollFreeTraining`'s `boonChance`); Max Play Speed (`Game.maxSpeed`, scaled by SBB, so it may be fractional; a pick that raises it carries a hand set at the old top speed to the new one, `ShrineDesk.pick` calling `Game.maxSpeedRose`).

**The run's picks.**
A pick (and the offer's draws) is kept in the run (`ShrineDesk.share`), and `sync` rescales its hero, as Training bought mid-run is.

**Offers** (`rollOffer`).
Each slot is a trade-off, a standard boon or the spell boon by weights 15, 65 and 20 (the last only while an arcanum is left to lend), and an augment boon, while one can be picked, takes 15 of the standard boons' 65, so the spell boon's and trade-offs' odds don't move; each is drawn from boons with copies left, not banned and not already offered; a kind with none left gives way to the others.
With no augment boon open, the draws are what they always were.
The draws come from `drawAt(seed ^ SHRINE_SALT, run.shrine.rolls++)`, so a replay offers the same.
The offer waiting is kept in `run.shrine.offer` until a pick.
Size: 2 plus Boon Option Quantity (`offerSize`).
The run's first offer starts with the First Boon Choice when researched, set and not banned (`firstChoice`).
Auto Pick (`ShrineDesk.autoPick`, on after a pick, a new Tower floor, research completing and turning it on) takes the best ranked boon offered (`ranked`: the ranking less banned ones, cut to Auto Pick Ranking's level), else the top one, so ranking overrides the First Boon Choice.

**Saves.**
`save.shrines` (`ShrinesSave`, `decodeShrines`): Auto Pick on or off, the First Boon Choice, the banned boons (only the first `boonBans` count, `bans`) and the ranking.
`TowerRun.shrine` (`ShrineRun`) is kept whole or dropped (`validShrineRun`), since a part left out would leave the hero scaled by boons it no longer has.

**Research** (`progression/archives.ts`, category `shrines`; each needs Unlock Shrines, and its Goal):
Unlock Shrines (Tower II F150, 1.5M Gold, 4,999 min), Floors Required (−1 floor a level, 100 levels), Standard Boon Bonus (+1% a level, 25 levels, hand-set Gold table), First Boon Choice (Tower II F250), Improve Trade-off Boons (Tower II F400, +1% a level, 10 levels), Auto Pick Boons (Tower IV F50), Boon Option Quantity (Tower IV F80, 2 levels), Ban Boons (Tower V F40, 8 levels), Auto Pick Ranking (Tower VI F10, after Auto Pick Boons, 32 levels).
Their tables are hard-coded (no `Math.pow` at load).
Goals run every ten floors to 100, every 50 to 300, then 400 to 4,500 (`CHECKPOINT_FLOORS`).

**UI.**
The Shrine bar (`#shrine-bar`, a button under the XP bar in the portrait, from `renderShrine` in `ui/hud.ts`) fills from the latest boon's floor to the next's (`ShrineDesk.progress`, from `lastBoonFloor` and `nextBoonFloor`), the floors left centred under it (`#shrine-next`, `floorsToNext`), and on its left end a diamond (`#shrine-diamond`) holds the boons waiting, lit while any wait and flashing (`.flash`) as the count rises.
Its rules in `style.css` are written strong enough to beat the UI themes' blanket button and element rules; its track is an `.xp-track`, so it wears each theme's bar frame, its fill blue-purple (`--shrine-fill`) to stand apart from the XP bar, and each theme recolours the fill, the diamond and the count through the `--shrine-*` custom properties at the end of its stylesheet, keeping the fill apart from its own XP bar's.
The bar opens `ui/shrine-dialog.ts`: the offer (again while more wait), or the boons taken in a scrolling table, and the Auto Pick toggle once researched.
The forest's menu has Shrine Boons (`#shrines-button`) once Shrines are researched, opening `ui/shrines-page.ts` (`ShrinesPage`, tab `shrines`): First Boon Choice, bans and the ranking (dragged by its grips or moved by arrows, the rows counted lit, banned ones last in red), each shown once researched; the desk refuses changes inside a run.

With the optional shared PNG kit active, `ui/boon-icon.ts` and `sprites/boons.ts` supply one native 24-pixel subject per boon in offers, taken rows, first-choice preview, bans and ranking.
Augment boons have no PNG: `boonIcon` gives each its arcanum's picture (`ARCANUM_ICONS`), shown under every theme.
Their rows are green in every list (`.augment`: an offer, the taken table, bans and ranking), a banned one red like any other, and a ranked one a brighter green.
Those rules use two ids and colour the row's words themselves, so they beat every theme's blanket rules (Shiro and Kuro colour each element), and under Sprites they drop the PNG frame.
`tests/arcana-boons.mjs` checks them under every UI theme, with review images in `test-results/arcana-boons/`.
The twenty subjects and four control symbols are exported from `assets/game-sprites/shrines.png` by `tools/prepare-shrine-sprites.mjs`; choices and rows reuse the normal, danger and selected kit frames.
The count diamond and bar fill use matching PNGs, retaining live counts and progress; other UI themes, Sprites off and failed symbol requests keep the text-only interface.
`tests/shrine-sprites-browser.mjs` checks offers, picks, save/reload, first choice, bans, grip/arrow reordering and theme/fallback behavior in actual phone and desktop layouts.
`tests/ui-golden.mjs` includes Shrine management, offers and taken-boon fixtures after the existing fixtures to preserve their seeds.

**Tests.** `tests/shrines.test.ts`.
