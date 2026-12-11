# Saves

How the save loads and decodes, adding save state, settings rows, and the save golden.

**Saves.** `src/save/save.ts` loads defensively: `defaults()` defines every field, and loading must tolerate missing or old fields.
When adding save state, add it to `defaults()`, the `Save` type in `save/shape.ts`, and a small decoder called from `decode()` (per-version steps live in `VERSION_STEPS`).
Every decoder (the save's and each module's own, such as `decodeArchives`, `decodeGemDrop`, `decodeGoals`, `decodeShop`) reads fields through the shared readers in `src/save/decode.ts` (`isRecord`, `finite`, `whole`, `wholeIn`, `time`, `count`, `fraction`, and `dropInvalid` for a run's optional fields).
Each card's XP (`save.cardXp`, `decodeCardXp` in `cards/levels.ts`: known cards, whole, at most `MAX_CARD_XP`) is outside the run, as `xp` is.
Each card's Mana Crystal (`save.cardCrystals`, `decodeCardCrystals`: known cards, a crystal rarity in use and whole turns) is too; a Tower run's `crystalBoosts` is only its copy, checked against the run's hand and dropped from Delve runs (docs/agents/mana-crystals.md).
Each card's ascensions (`save.cardAscension`, `decodeCardAscension` in `cards/levels.ts`: known cards, each a whole 1 to 5) and the Rubies held (`save.rubies`) decode beside its XP; a run's copy of its hand's levels (`run.handLevels`) is dropped unless each card is in its hand at a whole level from 1 to 60. Saves from before card powers lose their trees and card buys, unconverted.
Each mode's run has its own decoder (`decodeTowerRun`, `decodeDelveRun`), which checks the player's column against that mode's board width and drops the other mode's fields.
Unsupported versions reset safely.
A save without `tutorials.trainerGift` that has the Trainers skill counts its once-free first trainer into `trainers` and skips the trainers lesson (`beforeTrainerGift`, to drop in a later save version).
Old saves needn't convert while the game is a prototype, but a simple rename gets a conversion so a player keeps what they bought: a small function run in `decode()` on the raw save before it decodes, carrying a `TODO` to remove it in a future save version, rather than a migration.
An enemy in `run.changes` may carry no wound or mark (`validWounded`): a hit of no damage writes it as it was, and a stun or linger wears off to it, so never require a mark or a spawn number there; `tests/marks-reload.test.ts` covers it.
`save.familiars` and `run.familiars` decode in `src/familiars/save.ts`, the tile marks `burn` and `linger` by `validFamiliarMarks` (familiars.md).
`save.catacombs` (`decodeCatacombs` in `src/catacombs/save.ts`, its defaults `defaultCatacombs` in `catacombs/state.ts`) holds the Catacombs; the profile file keeps it in its `towers` section without the run (catacombs.md).
`save.speedTaught` is the top speed (`topSpeed`: Movement Speed's research and skill, no boons) when › was last pressed; `Game.remindsSpeed` points at › again while `topSpeed` is above it, and a save without it decodes at the `topSpeed` it reaches, so no reminder is owed.
`save.divineRelics` (`decodeDivineRelics` in `src/divine.ts`: known ids, each once) holds the Divine Relics; a save whose first Tower climb has ended (`tutorials.chamber`) decodes holding the Chrono Anchor, and a Tower run's `divine` flag survives only on an inside Tower I run (docs/agents/divine.md).
**The player profile** (`src/save/profile.ts`, `save.profile`) keeps lifetime tallies as they happen: `createdAt` (0 in `defaults()`; `stampProfile` sets it from the clock in `main.ts` on start-up and in `Game.eraseAll`, so `decode` stays deterministic), `earned` per currency in `LIFETIME_CURRENCIES` (Gold, Silver, Gems, Arcanite, Lore, Medals, Inspiration, Breakthrough, Tickets, Trial Points), and the counts `trainingLevels`, `researchLevels`, `trainingGold`, `researchGold` and `floorsClimbed` (`Game.advanceTowerRoom` tallies each floor the climb goes up, the floor Skip on STAIRS passes included).
It also keeps `kills`, each roster entry's lifetime kills by its `RosterEntry.id` (`countKill`, from `Finds.kill`), which raise the enemy cards' tiers; `decodeProfile` drops unknown ids and counts that aren't whole.
Every gain calls `earn` where the currency is credited: `RunPurse` (Gold, Silver, Interest, Lore), `CURRENCIES[…].credit` (the Shop, Mail, Goals, the Tournament's prizes), the mission and event desks and `boostEvent` (Medals), `GemFinder`, `MODES.tower.pays.credit` and the area ledger (Inspiration), `claimGoal` (Breakthrough), the Tickets' grants (Mail, `TournamentDesk`), and `settleTrialVictory` (Trial Points); a new way to gain a currency must call it too.
`decodeProfile` reads it, and `backfillProfile` raises each tally to at least what the save proves (currencies held, Training ranks and their Gold, research levels, the Tower floors up to its best), so a save from before the profile starts from there.
`tests/profile.test.ts` covers it.
`save.offline` (`decodeOffline` in `src/offline-gold.ts`: when the app was last seen open, the latest ten Tower climbs' Gold and time, the time offline during the climb under way and the Offline Gold owed) sits in the profile file's `profile` section; see economy-and-online.md.
**The profile file** (`src/profile-file.ts`) is the save with no run in progress, as pretty JSON headed by `format` (`PROFILE_FORMAT`), `version` and `exportedAt`, its fields grouped by `PROFILE_SECTIONS`.
`exportProfile` keeps each mode's records, tiers and currency (`KEPT_SLICE`, plus the Tower's Inspiration; Breakthrough is `save.breakthrough`, in the currencies section) and clears `gemDrop`'s Gem on a floor and runs reached; the run, history, fall, looted tiles, the run's tallies, Automove memory and `provingGrounds` stay out.
`importProfile` refuses a file of another format or a version `decodableVersion` rejects, flattens the sections and runs them through `decode`, so whatever the file leaves out takes its default; `Game.replaceSave` puts it in place and starts outside the Tower.
A new save field goes in a section (or `UNSECTIONED`); `tests/profile-file.test.ts` fails until it does, and checks a round trip comes back byte for byte.
**Run Notes** (`src/run-notes.ts`) are counted on every run, researched or not, in two places.
What belongs to the run is in it, `run.notes` (`RunNotes`: `startedAt`, the wall clock as the run went inside, set by `enterFromOutside`, or by `newRun` for a run begun inside; steps, keys by colour, doors by `doorName`, potions, ATK and DEF shards, Silver found), counted by `Game` (`take`), `Finds` (`door`, `notePickup`) and `noteKey` in `run-notes.ts` (which also counts the keys Blue Trader, the siphon Taps and Find Gold Key give) and `RunPurse` (`noteSilver`); `notesOf` gives none in the forest.
What the run finds for good sits beside the run in the mode's slice, `runFinds` (`RunFinds`: materials by id, Supply Chests' materials and salvage, Lore, Gems, equipment pieces kept), counted where `RunPurse` and `GemFinder` pay them and reset by `newRun`, like `runGold`.
The run decoder drops malformed notes (`validNotes`) and `decodeFinds` reads the finds; kills, chests, XP, Gold and the run's currency come from what the run already kept.
`tests/run-notes.test.ts` covers them.
Player settings are the exception: each is one row in `SETTINGS` (`src/save/settings.ts`: its default, the values a save may hold, and its control on the Settings page), from which the `Settings` type, the defaults and the decoder all come, so every setting is always present and readers never re-default it.
`heroSkin` defaults to Male (`classic`) on existing saves and is included in profile exports.
`loadProfile` distinguishes a new profile from an old save, including a new profile that the retired atlas recovery button stored before a hero was chosen.
On first launch the app waits to save or start the game loop until the player chooses a hero, so reloading before the choice brings it back.
`legacyEnemies` defaults false and restores the former ordinary Tower/Delve enemy names and Classic sprites when enabled; it changes presentation only, so existing maps, combat, progression and drops need no migration.
`legacyHighlight` defaults false and shows the tapped tile's old glowing box in place of its traced outline; adding it moved the save-decode corpus.
Rows are in saved key order; the page lists its own order.
A `range` row keeps whole numbers unless its `step` is under 1, when a saved value is kept to that step (`phantasmAlpha`).
Pixel art is the default; the old `uiSprites` and `spritesOff` fields are ignored and dropped by the settings decoder.
`spriteAnimations` and `squareDoors` default false, decode as booleans and preserve their independent preferences from old saves.
Their controls are always visible; non-default Game themes still provide their own rendering.
`tests/settings.test.ts` checks every row round-trips and defaults bad values.
`tests/save.test.ts` pins `decode()` behaviour with a corpus of mutated saves hashed against `tests/fixtures/save-decode.golden.json`; if a decode change is intended, regenerate it with `UPDATE_GOLDEN=1 node --experimental-transform-types --import ./tests/pin-random.ts --test tests/save.test.ts` and review which cases changed.

The optional `save.provingGrounds` holds an isolated trial attempt (layout version, control mode, copied hand and autoplay state, seed, room, hero stats, boss HP, turn count, jumping slimes, consumed potions and scorch timestamps), decoded defensively by `decodeTrial`; old saves omit it and ordinary mode runs remain separate.

Unversioned Proving Grounds attempts from the 50×50 layout restart safely in the version 2 staging room with their copied stats; `decodeTrial` validates the new mode, hand and slime state.

Proving Grounds version 2 also saves the elemental's position/ghost phase and teleport origin/turn, plus the most recent laser origin/axis/turn.
Attempts predating those additive fields retain their progress with a corporeal center boss; a reload preserves an existing ghost phase but skips replaying its visual flight.

Trial `displayHand` stores the equipped faces shown in the normal hand bar, including disabled cards in manual mode.
Trial `purchases` stores bounded Silver and known integer training ranks; their effects are already included in the saved trial hero, so resume restores ranks without applying them twice.
`save.trialAccess` defaults to `{day:0,spent:0,points:0,progress:{}}` and decodes UTC day index, 0–2 spent daily keys, a bounded integer Trial Points balance and per-boss progress without consulting the clock.
Known trial IDs only are accepted; each progress record has `cleared` in 0–10,000 and deduplicated, sorted `claimed` difficulty receipts in 1–10,000.
Valid receipts raise `cleared` to at least their highest difficulty; a legacy selected `level` is ignored rather than treated as a victory.
The Trial Points lifetime tally backfills to at least the held wallet, and first-clear settlement updates both tally and wallet.
These default/profile fields intentionally change the save-decode corpus.
Only runtime entry/menu checks refill the allowance on a later UTC day; it is outside the attempt and cannot be reset by retry, leaving or reloading.
Attempts also save a known `trialId` (legacy attempts default to `light-elemental`); `hybrid` accepts both input sources and keeps its hand and autoplay state.
Trials save a fixed `level` (legacy attempts default to 1), and each beam may include its fired ray `count` (absent means the legacy two rays).
Slime hop times validate against either the three-turn hop cadence or the level's release cadence; old IDs remain valid while new releases use their arena turn as ID.
Trial `destroyed` maps known edge crate/torch coordinates to their first destruction turn, bounded by the attempt's current turn; unknown positions and invalid turns are dropped, malformed containers rejected, and older attempts receive an empty map.
Destruction stays inside the optional attempt; decoding a save without a trial never creates an attempt.

Keymaster attempts add `keymaster`: an encounter-only golden key inventory, Use keys preference, hit/spawn counters, counted key piles anywhere on the arena floor, up to six unique mimics with current/max HP, and up to four door flights with elapsed milliseconds and impact receipts.
`decodeKeymaster` rejects malformed counts, actor collisions, invalid positions and contradictory flight/impact flags; `decodeTrial` accepts the moving Keymaster's position, ghost phase and teleport history but still rejects lasers, slimes and scars on this boss.
An elapsed flight at 1,100 ms may remain unspent while waiting for an incorporeal Keymaster; a spent receipt requires that elapsed time.
Mimics can share a tile with an uncollected key pile, but never with one another or the boss.
Existing center-boss saves retain their progress, keys and receipts while gaining retreat and pursuit; movement cadence comes from the existing arena turn count.
An opened cardinal door is a valid saved hero position, including row or column 0; closed wall cells remain invalid.
Light Elemental attempts retain their old shape, and save-decode golden hashes remain unchanged.
Both known trial IDs decode independent clear/reward records under `trialAccess.progress`.

Keymaster payloads now record `layout:2` for the scattered wall cover.
Attempts without the marker validate against the previous open arena, then move newly blocked actors, key piles and teleport origins to nearest legal floor without discarding stats, training, turns, keys or door receipts.
Current-layout wall occupants and unknown layout markers are rejected; migrated attempts round-trip without moving again, and ordinary mode layouts and Light Elemental saves are unchanged.

Defend and its obsolete top-level metal inventory have been retired.
The decoder ignores old `defend` and `materials` fields while retaining all supported Tower, Delve, Equipment, trial, currency and progression state; current saves and exported profiles omit them.
Older profile files may still contain the removed section, which imports ignore without parsing its city data.

Equipment stores `categories` alongside its four base material balances.
`decodeEquipment` always opens the five starter types and retains valid explicit unlocks and owned categories, preserving legacy loadouts without inventing future gates.
Legacy Leather, Silk, Buckles, Moonstone and Amber balances split into their two recipe inputs, assigning any odd remainder to the first input and capping safely; subsequent saves omit the obsolete keys.
The four ores are saved under their elements' ids (`fire`, `earth`, `air`, `water`); `elementOf` reads the ids they had before (balances, bars, the Forge's orders and Auto, missions) until those saves are retired.
Saved missions using a removed material keep their progress and reward amount, converted by `baseMaterial` to a base resource.
A piece saves its rarity, Stars (Ancestral only), level from 0 and its substat slots; decoding keeps Stars only on Ancestral pieces, clamps the level to the piece's cap, keeps a slot for each level opened, and drops a substat its category's pool no longer holds (its Refinement kept), clamping its rarity between the substat's lowest and the piece's.
A run already in progress keeps the equipment stats it started with until a change to what is worn shifts it by the difference (`changeLoadout`); nothing converts it.

Outside Tower runs accept player columns 0–19, matching the full forest view; dungeon runs retain their 17-column validation.
Forest arrivals are not serialized: the saved player occupies a safe, walkable landing tile throughout the 100ms pause and entrance animation.
The forest has no persistent tile edits, so expanding its bounds needs no dungeon layout-version change or reset of existing runs.
`run.forestArea: "lake"` keeps the lake location within the existing outside Tower I run; travelling west and back preserves its seed, health, tier and progression.
The optional marker is accepted only outside Tower I and removed from Delve runs, unknown values and dungeon runs; old saves without it retain the ordinary clearing.
The dock greeting request is transient and does not replay on reload, including a save on the dock.

The retired `experimentalAtlas` setting is no longer a row, so `decodeSettings` drops it from old saves; the atlases are always on.

Monolith `savedBoss.maxHp` optionally anchors the HP scale across attempts, including part HP, preserving knockouts when hero ATK changes.
Older records without it use the next attempt’s scale, then write it on settlement.
The ocean voyage is transient; reload returns to the saved dock location or resumes an existing attempt.

`legacyBorders` defaults false and retains the previous shared PNG border artwork and metrics when enabled in Settings → Visuals.
It is applied immediately by `applyUiTheme`, persists across reload/profile import, and resets to the continuous borders with other settings.
