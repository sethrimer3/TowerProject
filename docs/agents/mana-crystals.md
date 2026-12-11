# Mana Crystals

Mana Crystals (`src/crystals/crystals.ts`, `ForgeDesk`'s crystal commands, `Game`'s, `ui/forge-panel.ts`'s Mana Crystals section, `ui/crystal-boost.ts`) are a currency the Forge converts from Mana and Gems, one denomination a card rarity, spent on a hand card in a Tower climb to boost its XP and powers for a number of turns.
The player rules are `docs/gameplay/mana-crystals.md`.

## Catalog

`CRYSTALS` holds each crystal's conversion price (`mana`, `gems`), its card XP percent (`xp`), its power boost percent (`effect`) and its turns.
`CRYSTAL_IDS` is the card rarities in use, base to mythic (`CARD_RARITIES`); `divine` is a placeholder in `CrystalId` and `CRYSTALS`, drawn but never made, held or spent.
Each crystal's sprite is `public/assets/style/crystal-<id>.png`, 16 × 16, drawn by `tools/prepare-crystal-sprites.mjs` (white for base, then red to indigo, violet for Divine); `crystalIcon(id)` in `ui/dom.ts` shows one.

## Unlocking

The Breakthrough skill `manaCrystals` (3 points, at (70, 163) between Badges and Training Respec, which now requires it) reveals the Forge Upgrade `manaCrystals` (`FurnaceReveal`'s `{ skill: "manaCrystals" }`; `furnaceRevealed`'s `crystals` argument, `ForgeDesk.upgradeRevealed`).
Its 7 levels open a crystal each, base first (`CRYSTAL_UNLOCK_MANA` × the level); `crystalUnlocked` and `unlockedCrystals` read `CrystalLevels.unlocked`.
Its first level reveals `crystalConversion`, `crystalXp`, `crystalBoost` and `crystalDuration` (`crystalUpgrade` in `furnace.ts`); `crystalLevels(upgrades)` gathers the five levels as `CrystalLevels`, and `conversionYield`, `crystalXp`, `crystalEffect` and `crystalTurns` apply them.
`ForgeDesk.crystalsOpen` (the Forge open, the skill owned, Mana Crystals at level 1 or more) shows the Forge's section and makes `Game.crystalsLive` possible.

## Held crystals and converting

`save.equipment.forge.crystals` (`CrystalsHeld`, fractions, absent while empty; `decodeCrystalsHeld` in `decodeForge`) holds them.
`ForgeDesk.convert(id, count)` pays `mana` and `gems` a conversion and adds `count × conversionYield` (snapped); `conversionsAfforded(id, gemsAside)` is how many the Mana (and the Gems, unless set aside) pay for.
The panel's rows (`crystalsHtml`, `.forge-crystals`, folding like Smelting, `crystalsClosed`) dim a button while the Mana is short and, short of Gems alone, redden the Gem price and open `askForGems` on a press, per the Gem purchase rule; under 460 px the buttons sit two by two (+1 and +10 left) and the costs one over the other.
Amounts show floored, shortened from 10,000 (`shortAmount`).

## Boosts on cards

`save.cardCrystals` (`CardCrystals`: each card's `{ rarity, turns }`, `decodeCardCrystals` with the known card ids, kept across climbs) is the truth; `run.crystalBoosts` (`CrystalBoosts` in `cards/powers.ts`: each held card's `{ rank, percent }`) is the run's copy for its powers, set by `Game.syncCrystals` (in `loadMode` and `dealHand`, and after a spend or a crystal running out) and dropped from Delve runs (`TOWER_FIELDS`).
`Game.crystalsLive` is a Tower climb inside, not a Proving Grounds attempt (`trialRun`), with `crystalsOpen`; nothing about crystals works otherwise (the Delve, the forest, trials, the Catacombs).
`powerBonus(levels, boosts)` boosts each power whose rarity rank is at most the card's crystal's: a percent stat's whole factor multiplied by the crystal's, (100 + p)(100 + c)/100 − 100 (`crystalBoosted`), a `FLAT_STATS` stat that percent more of itself; caps apply where the stat is read, as before.
Every run reader goes through `runPowers(run)` (`powerBonus(run.handLevels, run.crystalBoosts)`), and `runExtras`, `runFoeCut` and `powerHeroFactor` take the run's boosts too; what `dealHand` fixes for the run (door odds, Treasure Floor, percent potions, Max HP's factor) is read as the run goes in.
`Game.spendCrystals(card, rarity, count)` checks `spendRefusal` (`locked`, `level`: the card's level must reach the rarity, `cardReaches`; `held`; `higher`: a higher crystal working), takes the crystals, sets `boostAfter` (the same crystal adds its turns, a higher one replaces the lower's) and sets the hero's powers again (`applyHandPowers`).
`Game.tickCrystals` in `playTurn` counts down each held card's crystal a turn (`tickCrystals`), dropping it at 0.
`Game.gainCardXp` multiplies a held boosted card's XP by its crystal's (`boostedXp`), after the relic and Golden Scarab factors.

## The hand and the pop-up

`renderHand` (ui/hud.ts) adds `.crystal-tap` (`crystalTapHtml`) at each hand card's top centre while `crystalsLive`, positioned absolutely so the hand's height never changes; `renderCrystalTap` shows the working crystal and its turns (`.crystal-turns`), and the card's tip gains a line for it.
It is bare in every theme (the Sprites exclusion lists and Medieval's bare override).
main.ts's `#hand` click opens `openCrystalBoost` for a press on it, never pressing the card.
The pop-up (`.crystal-boost` over `.crystal-boost-backdrop`, which takes every tap outside it so none goes through) lists `boostRows` (each open crystal the card has levels in), refreshes as the state changes, and animates a spend: the held count runs down while up to 8 crystals fly in an arc to the turns, which count up as each lands (none under Reduce motion).

## Tests

`tests/mana-crystals.test.ts` covers the catalog, the skill's place, the Forge Upgrades and reveals, converting, the power boost rules, the spend rules, a climb's boost, XP and countdown carried to the next climb, and where crystals don't work.
`tests/furnace.test.ts` pins the Forge Upgrades' order, `tests/skill-trees.test.ts` Training Respec's new requirement.
