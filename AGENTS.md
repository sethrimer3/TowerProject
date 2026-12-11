# AGENTS.md

This file provides guidance to AI coding agents (Claude Code, Codex, etc.) when working with code in this repository.

## Project

Tower Delve: a mobile-first incremental dungeon RPG in TypeScript + Vite. No backend, no game engine, no framework. Canvas draws the board; the DOM (built as HTML template strings in `src/ui/`) provides controls, stats, and pages. All state persists in `localStorage`.

## Commands

Requires Node 22.18+ (CI uses 24). Tests and tools run `.ts` files directly via `node --experimental-transform-types` (no build step; the experimental warning is expected).

```sh
npm run dev            # Vite on 127.0.0.1:5173 (PORT env overrides)
npm run build          # refresh the sprite inventory, tsc --noEmit && vite build -> dist/ (never repacks the atlases)
npm run sprites:atlas  # losslessly pack all sprites into two atlases, then move packed originals to assets/legacy-sprites/ (kept, never deployed)
npm test               # all tests/*.test.ts via node:test (local sample; CI=1 for CI's full size)
node --experimental-transform-types --import ./tests/pin-random.ts --test tests/cards.test.ts                           # one file
node --experimental-transform-types --import ./tests/pin-random.ts --test --test-name-pattern="gold formula" tests/*.test.ts  # one test
npm run test:browser   # Playwright suites (tests/*.mjs); needs `npm run dev` running in another terminal
npm run test:render    # board screenshot hashes vs tests/fixtures/render.golden.json (builds and serves its own copy; no dev server)
npm run test:ui        # page/HUD/dialog HTML hashes vs tests/fixtures/ui.golden.json (builds and serves its own copy; no dev server)
npm run test:snapshots # both of the above side by side on one build (tests/snapshot-suites.mjs): the wall time of the slower one
ONLY=rich.goals,floor. npm run test:ui  # only those key prefixes; ONLY=failed reruns last failures; with UPDATE_GOLDEN=1 records just them (docs/agents/goldens.md)
npm run test:compare-runs -- ui        # each browser golden run keeps its own folder (test-results/<suite>-runs/); list what differs between the baseline and the latest run
npm run test:proving   # Proving Grounds browser flow (needs npm run dev)
```

- `npm test` runs the broad property checks on a smaller sample and skips the slowest (`tests/test-size.ts`: `FULL`, `ciOnly`); CI sets `CI`, so it runs them in full.
  Set `CI=1` to run the full suite locally.
  The files run in parallel, so one slow file sets the suite's time: give a new slow test its own file.
- Every Node test process preloads `tests/pin-random.ts`, which swaps `Math.random` for a fixed-seed stream before any game module loads, and pins the random streams' start-up seeds by name (`globalThis.__pinnedSeeds`, read by `src/random.ts`), so they and anything a test leaves to chance are the same on every run, whichever module a test file loads first: a failure always reproduces.
  Run single files with the same `--import` (as above).
  A test that needs other randomness passes its own stream (`new Game(save, rng)`, `newRun({ seed })`, `withStream`).
- Browser tests run in installed Microsoft Edge by default (`PLAYWRIGHT_CHANNEL=chrome` otherwise); `test:browser` needs the dev server, while the snapshot suites build and serve their own copy.
  Their setup (seeded saves, fixed clocks, snapshot builds, how they wait and record) is in `docs/agents/testing.md`.
- Source imports use explicit `.ts` extensions (`allowImportingTsExtensions`) — required so Node can run them directly. Keep this in new imports.
- `tsconfig` only includes `src/`; tests and tools are not type-checked by `npm run build`.
- CI (`.github/workflows/static.yml`) runs `npm test` and `npm run build` on push to `main`, then deploys `dist/` to GitHub Pages. Vite `base: "./"` keeps asset paths relative — asset URLs must not be root-absolute (a test enforces this).

## Architecture

`src/bootstrap.ts` waits for decoded artwork and fonts behind the loading screen before `main.ts` paints and starts gameplay; a failure reloads the page by itself twice, each once a `HEAD` request finds the host serving the page again, then offers Retry, and `npm run sprites:manifest` maintains the complete preload inventory.
Every startup sprite is drawn from the two sprite atlases (`public/assets/atlases/`); a packed original lives in `assets/legacy-sprites/`, kept but never built or deployed, and only sprites not packed yet ship as their own files (docs/art/ui-atlas.md).

**Modes.** The modes are `tower` and `delve` (unlocked by upgrade).
Tower and Delve share the tab bar's one board button (`data-tab="board"`, wearing the active mode's art); the only way between them is the **forest sign** (`Game.swapForest`: in the Tower's forest while the Delve is open, which is only while a tournament is open for entry (`Game.delveOpen`), and always in the Delve's, tapped, `#forest-sign`, which `BoardOverlay.placeSign` keeps over the path, or walked onto, the path's foot, `OutsideWorld.atExit`), which leaves the hero at the forest's start tile and arrives at the other's (`switchMode(next, outside)` starts a mode with no run in its forest).
A `Game` built on a save whose Delve run is inside and Tower run isn't opens in the Delve, so a reload mid-run returns to it.
In the Delve's forest the To Tower button (`#section-pick`, Goals in the Tower's) takes the same path back.
`tests/forest-swap.test.ts` covers the sign, the paused run behind a page, and training bought mid-run reaching the run.
Tower and Delve share one `Game` (`src/state.ts`: movement, pickups, doors, run lifecycle, purchases) and `Renderer` (`src/render/rendering.ts`).
`game.mode` selects which `save[mode]` slice (run, fall, bests, looted tiles) is active.
Each slice holds its own mode's run type (`runs.ts`), both built on `RunCore`: a `TowerRun` adds whether the hero has taken fight damage in the current area (`damaged`) and whether it has climbed past an enemy left in it (`enemiesLeft`), and a `DelveRun` adds the milestone gates crossed (`milestone`).
The board's pieces (`Tile`, `Enemy`, `Player`, `point`) live in `entities.ts`, which imports nothing, and the save's shape (`Save`, `ModeSave`) in `save/shape.ts`.
Automove's memory (`known`, `visited`) sits beside the Delve run in `save.delve.memory`.
`Game.run` is either one; Tower-only and Delve-only code reads `game.towerRun` or `game.delveRun`, which throw in the other mode.
A run may also be `outside` (`src/outside.ts`), the forest clearing before entering.
How Tower and Delve differ lives in one profile per mode, `MODES[mode]` (`src/modes.ts`): the currency the mode pays and its balance, how progress maps to an equivalent floor (`milestones` pays the currency by `milestonePoints`: one per new one to 100, one per 10 to 1,000, one per 100 to 10,000, then none), the entrance column, layout version and board built from a run, end-of-run gold, loot keys, and the words the game uses for the mode.
`Game`, the HUD, dialogs and pages ask the profile instead of branching on the mode; features only the Tower has (area rewards, sections, deadlock) still test `mode === "tower"`, and drawing picks its art from `BoardLook`.
`tests/modes.test.ts` covers the profiles.

**World generation is deterministic from the run seed** (`random(seed)` in `src/random.ts`, a seeded stream, beside `tileRandom`, a fixed number per tile; decor and themes use the same two).
A run starts from `Game.newRun({ outside, seed })`, which rolls the seed when none is given.
Everything else `Game` leaves to chance (new run seeds, enemy drops, treasure loot) draws from the `rng` passed to its constructor (the `game` stream by default), so a test or tool replays a game by passing a seeded stream instead of patching globals.
Randomness outside the world comes from named streams, one per purpose, so drawing from one never shifts another: `stream("game")`, `stream("effects")` (visual effects such as the Upgrades page's particles), and `stream("badges")`, `stream("equipment")`, `stream("missions")`, `stream("events")` and `stream("arcana")` (each seeding, once, the saved stream badge draws, Equipment's Gem pulls, the daily missions given, the Events' stand-in missions and the Arcana choices carry on), `stream("gemBank")` (the GEM card's half Gem Bank reward, rolled at each claim), `stream("champion")` (Champion Status's chances: the Daily Training Points' multiplier and the ad Gem button's jackpot), `stream("snares")` (whether each Ensnaring enemy's hit snares the hero) and `stream("gifts")` (seeding, once, the saved stream gifts are rolled from) in `src/random.ts`.
Each seeds itself once at start-up from `Math.random` and its name (unless a test pinned that start-up seed: `globalThis.__pinnedSeeds`); nothing else calls `Math.random`, and a new purpose (a minigame, a chance-based effect) gets its own stream.
Tests swap one in with `withStream`.
`tests/random-streams.test.ts` checks that drawing from one stream leaves the others alone and that only the start-up seeds call `Math.random`.
Every board (Tower floor, Delve labyrinth, the forest outside) implements `Board` (`src/board.ts`, which also holds the `reachable` flood fill; it wraps round only when given a width).
Player edits (consumed pickups, opened doors) are stored as diffs (`run.changes`) against regenerated terrain rather than saving the map.
Changing generation output breaks existing saves' map state, so bump the mode's layout version (`LAYOUT_VERSION` in `delve/world.ts`, `TOWER_LAYOUT_VERSION` in `tower/room-world.ts`); migration keeps progression, stats, and inventory, clears map edits, and relocates the player to their section entrance.

**Generation invariants** (break these and tests or saves break):
- Tower geometry is always validated, and the economy never is.
  `geometryProblems()` requires one connected walkable component containing the entrance, an open tile just inside, and exactly one staircase on the outer wall.
  Doors and enemies count as passable, so scarce or unwinnable key/HP economies are allowed on purpose.
  Failed embeddings retry with progressively simpler graphs (12 attempts), then fall back to a minimal start-hall → stairs floor.
- Rare unguarded loot: every plain floor tile reachable from the entrance without passing an enemy gets exactly one `rollUnguardedLoot` roll (`UNGUARDED_LOOT_CHANCE` = 1/1000, in `config.ts`), which yields a key, attack, defense, or treasure pickup.
  The puzzle graph's own keys never depend on these rolls.
- Generation and anything saved or played by (Tower floors, Delve regions, torch spots, enemy stats, prices) must come out the same in every JavaScript engine, since a save made in one browser, or before a browser update, is regenerated in the next.
  Two things the language leaves to each engine are therefore off limits there: randomness drawn inside a `sort` comparator (how often an engine compares is its own business, so draw each item's random key first and sort on it), and the inexact `Math` functions (`pow`/`**`, `exp`, `log`, trig, `hypot`, whose last bit can differ).
  Use `+ - * /`, `Math.sqrt` (exact everywhere) and `intPow` from `src/exact.ts`.
  Drawing may use `Math` freely.
  `tests/engine-independence.test.ts` rebuilds all of it under a different stable sort and requires identical output, requires that it calls none of those `Math` functions, and scans the generation modules for `**`.
- Decor (`render/decor/decor.ts`) is planned per tile from board + seed and is presentation only: it must never alter tiles.
  `planTile` runs one planner per layer (moss, water, vines, standing things) in a fixed order, since later layers read earlier ones.
  `tests/decor-plan.test.ts` hashes every tile's plan over real Tower floors and Delve chunks against `tests/fixtures/decor-plan.golden.json`, so a refactor that reorders the planners' random draws fails it; regenerate with `UPDATE_GOLDEN=1` only for an intended decor change.

## Topic docs

Each area's modules, rules and tests live in a topic doc in `docs/agents/`.
Read the area's doc before changing code there or answering questions about it; read every doc a change spans.

- `tower-generation.md`: Tower floor generation (`src/tower/`): the pipeline, doors and keys, forks, embedding, the enemy schedule and stage, bosses, early floors.
- `delve.md`: the Delve labyrinth and its Automove (`src/delve/`).
- `movement-and-combat.md`: steps and `resolveStep`, fights and encounters, falling, Revive, crits, Lifesteal, kill pay, run training, Buy Quantity, gains.
- `hand-and-automation.md`: the planners, Tower automation, the hand and cards, card levels, powers, ascension and Rubies, card badges, Focus, Ignore and Target, Dash, play/pause, deadlock.
- `tiers-goals-areas.md`: tiers, Goals and Warp, Tower floor transitions, area rewards.
- `progression.md`: enemy curves and stats, the loadout, fractions, XP and Training, the Archives, free purchases, skill trees, Equipment.
- `economy-and-online.md`: Gems, the Shop, Gold bonuses, Spare Change and Wishing Well, the Tournament, Mail, Missions, Events and relics.
- `rendering.md`: board drawing, lighting, decor, popups, the forest and weather, the render goldens, the Medieval and Neon themes.
- `lakeside.md`: the lake west of Tower I, its dock and fisherman, travel, dialogue, saved location and native sprites.
- `desert.md`: the Sunken Sands, Tower II's outside: its layout, baked height-shaded ground, cast shadows, footprints, weather and sprites.
- `sound.md`: the recordings (`sound-files.ts`), cues (`sound.ts`), the board's and the game's sounds (`render/board-sounds.ts`, `Game.cue`), the ambience (`ambience.ts`), the Sound effects setting and theme overrides.
- `ui.md`: `main.ts`, pages, the HUD, dialogs, the desks and `Game`'s UI commands, board lessons, the frame loop, the UI golden.
- `proving-grounds.md`: the forest trial entrance, tactical Light Elemental and Keymaster encounters, rendering and persistence.
- `saves.md`: loading and decoding the save, adding save state, settings rows.
- `shrines.md`: Shrines and boons (`src/shrines.ts`): the schedule, offers, boon math, where effects apply, their research and UI.
- `arcana.md`: Arcana (`src/arcana/`, `game/arcana-desk.ts`): the catalog and triggers, buying, Arcanum Damage, Ricochet Shot, Aurum Bloom, Overseer, Thunderbolt, Lifespring, Time Dilation, Phantasm, Necrotic Frost, Voidwell, the run's toggles, the Shrine boons, their UI and how they work in a trial.
- `boosts.md`: Golden Scarabs and boosts (`src/boosts/`, `game/scarab-finder.ts`, `economy/timed-drop.ts`): the SCARAB card, the catalog, where each boost applies, the shared find timer, rate windows for training and research, the boost table and its research.
- `environments.md`: Floor Environments (`src/environments.ts`): Treasure, Golden and Stellar Floors, their rolls, their Gold and Silver, drawing and the enemy stats box's table.
- `familiars.md`: Familiars (`src/familiars/`, `game/familiar-desk.ts`): the catalog and prices, paths, the turn, burn, linger, the tag and the Falcon's Gold, their tab, reveal and drawing.
- `divine.md`: the first climb's Divine Portal (`src/divine.ts`), the builders' room on floor 999999 (`tower/divine-room.ts`), the Chrono Anchor, the End Climb lock and the Divine Relics.
- `catacombs.md`: the Catacombs (`src/catacombs/`, the Catacomb screen and its menus): the undead and halls, turns, Magic levels, the clock and bank, the Mausoleum, the save, the Codex; the plan is `docs/CATACOMBS.md`.
- `mana-crystals.md`: Mana Crystals (`src/crystals/`, the Forge's Mana Crystals section, `ui/crystal-boost.ts`): the catalog, unlocking, converting, boosts on cards, the hand's button and pop-up.
- `codex.md`: the Codex (`src/codex/`, `ui/codex-page.ts`): its categories as data, briefs, discovery (`save.codex`), links and its tests.
- `goldens.md`: which goldens a change moves, the browser goldens, recording them.
- `testing.md`: browser test setup.

## Conventions

- Deliver completed changes on `main`: merge the latest remote changes, run the relevant checks, and push to `origin/main`.
  The user has requested this as the default delivery workflow.
- Keep this file and the topic docs current.
  When a change adds, renames, or removes modules, alters architecture or generation invariants, changes commands/scripts or test setup, or changes save rules, update the topic doc for its area in the same change, and this file only for what every task needs (commands, the core architecture, invariants, conventions).
  A new area gets its own topic doc and a line in the list above naming what it covers.
  Keep `docs/project/how-its-built.md`'s short overview accurate as well.
- The README is an index: the player-facing rules live in `docs/gameplay/`, one topic a page, indexed by its Gameplay reference; the project docs (`docs/project/`) and the design notes (`docs/*.md`, `docs/art/`) are indexed below it.
  It stays slim (`tests/readme-index.test.ts` caps its size, requires every such page in an index, and checks their links); a new section belongs in a page it links to, not in the README.
  A change to what the player sees or does updates that topic's page in the same change; a new topic gets its own page and a row in the index.
  `CLAUDE.md` only imports this file; don't add content there.
- Every change adds a line to the DEVLOG (`DEVLOG` in `src/devlog.ts`), the list of changes the Settings page's DEVLOG button opens.
  Add it at the top of the list, dated the day the change ships (`YYYY-MM-DD`), as one short sentence of at most 120 characters in the player's words (what changed for them, not which module moved), with no `<`, `>` or `&`.
  A change spread over several commits adds one line; a refactor, test or docs change the player can't see adds a short line too (*Faster floor generation.*, *Tidier code behind the Shop.*).
  `tests/devlog.test.ts` checks the order, the dates and the length.
- Write one sentence per line (a paragraph's lines render joined), and start a new line for each new fact, so diffs and merges stay local; don't re-join lines into long paragraphs.
- Player-facing text (help, tutorials, the Codex, tooltips, messages, the DEVLOG) follows `docs/project/voice.md`: one idea a sentence, no em dashes, none of its stock phrases.
- `CONTEXT.md` is the domain glossary (terms only, no implementation). Use its words in code, comments and docs, and add a term there when a change names a new domain concept.

- Percent bonuses from the same kind of source (cards, badges, equipment, themes, research levels, copies of one standard boon) add into one factor, and the kinds' factors multiply: sum(cards) × sum(badges) × sum(equipment) × ….
  Only two exceptions multiply within their kind, on purpose: the Gold bundles (each its own Gold and training factor, as the Shop says) and Shrine boons of different types (a trade-off's benefit and cost multiply each other and the standard boons' totals).
  Anything else that should compound says so where it is defined.
- Damage is ATK less DEF first, then the damage bonuses: a bonus to ATK or MAtk (training, cards, boss and enemy-kind ATK, Shot ATK, Dash Combo, Power Strike, Overseer's beams, Shock Multiplier, the Hunting Wolf's tag, an arcanum's ATK Mult, Spell Surge's MAtk) raises ATK before DEF comes off, and a bonus to damage (critical hits and Super Criticals, the arcana's crit average, MCrits, Gold Crosshairs, Arcane Barrage's share) multiplies only what gets past DEF.
  So ATK at or under DEF does nothing without Piercing, Armor Break or Armor Penetration, however it crits.
  A multiplier is either kind; what decides is whether it is named and shown as ATK or as damage.
  Bombs and Necrotic Frost's decay ignore DEF, on purpose.
- Gem purchases (anything paid in Gems: hand slots, trainers, archivists, finishing training, resets) always look active and prominent, never `disabled` or greyed out for lack of Gems.
  A button short of Gems gets the `short` class, which turns only its price red, and a press while short opens `askForGems(ctx, price)` (`ui/dialogs.ts`), which says how many more Gems the price needs and offers the Shop (on the Shop page itself, a Gem-priced offer short of Gems points to the Gem packs instead).
  Only a purchase that can't happen at all (sold out, all hired, locked) may look unavailable.
  Arcanite purchases follow the same rule with `askForArcanite`, except that an arcanum's upgrade button fades its border while short (docs/agents/arcana.md).
- A confirmation that spends a currency shows the price on its button as the currency's icon and the amount (`· ${gemIcon()} <b>2</b>`, likewise `goldIcon()` and the rest), not the currency's name in text; the button's `aria-label` names the currency, for screen readers.
- The default PNG kit uses the original bundled Tower Pixel (`assets/fonts/TowerPixel/`, editable matrices in `tools/prepare-pixel-font.py`) for interface text and Classic board annotations, gated independently by UI/Game theme. Otherwise all text uses the bundled Cinzel font (`assets/fonts/Cinzel/`), except under the Terminal, Glyph and Ember UI themes, which use the bundled VT323 (`assets/fonts/VT323/`), the Desktop UI theme, which uses the bundled W95FA (`assets/fonts/W95FA/`), and the Yang and Yin UI themes, which use the bundled Cormorant Garamond (`assets/fonts/CormorantGaramond/`), the Shiro, Kuro and Battery Saver UI themes, which use the bundled Inter (`assets/fonts/Inter/`), the Arcade UI theme, which uses the bundled VT323 with Press Start 2P (`assets/fonts/PressStart2P/`) for titles, the System UI theme, which uses the bundled Pixelify Sans (`assets/fonts/PixelifySans/`), the Orbit UI theme, which uses the bundled Exo 2 (`assets/fonts/Exo2/`) with Orbitron (`assets/fonts/Orbitron/`) for titles, the Pixel UI theme, which uses the bundled Tiny5 (`assets/fonts/Tiny5/`) with Silkscreen (`assets/fonts/Silkscreen/`) for titles, the Doodle UI theme, which uses the bundled Comic Neue (`assets/fonts/ComicNeue/`), and the Murk UI theme, which uses the bundled Patrick Hand (`assets/fonts/PatrickHand/`); no remote fonts (browser test checks this).
- There is no undo: a move, once made, stands.
  Phoenix Spark (`bout`'s `sparks`, `volleyTurn`'s `sparks`) is the only second chance, a limited-use charge that shrugs off a hit that would defeat the hero once Revive and Angel Wings have failed; see `docs/agents/movement-and-combat.md`.
  `docs/gameplay/runs.md` is the spec for this player-facing behavior.
- `test-gen.ts` at the root is a scratch experiment, not part of the build or tests.

### Tests and goldens

Most tests are characterization goldens (`tests/fixtures/*.golden.json`) that pin current output.
A refactor leaves every golden matching; an intended change to art, content, rules, UI or the save re-records the goldens it moves, in the same commit, naming them and why in the message.
Read `docs/agents/goldens.md` before re-recording or when a golden fails: which goldens each kind of change moves, when to run the browser goldens, and how to record them.

While iterating, run only the tests for the area you touched, then `npm test` once before committing (after pushing, don't wait on CI):

| Area | Tests (`node --experimental-transform-types --import ./tests/pin-random.ts --test …`) |
|---|---|
| Tower generation (`src/tower/`) | `tests/tower-*.test.ts tests/world-boards.test.ts tests/decor-plan.test.ts` |
| Delve labyrinth (`src/delve/labyrinth.ts`, `world.ts`) | `tests/delve.test.ts tests/delve-labyrinth.test.ts tests/delve-nooks.test.ts tests/delve-schedule.test.ts tests/door-runs.test.ts tests/world-boards.test.ts tests/decor-plan.test.ts` |
| Automove and the hand (`automation.ts`, `delve/automove.ts`, `pathfinding.ts`, `cards/cards.ts`) | `tests/cards.test.ts tests/card-levels.test.ts tests/card-trees.test.ts tests/card-powers.test.ts tests/game-commands.test.ts tests/planners.test.ts tests/tower-automation.test.ts tests/tower-overhaul.test.ts tests/delve-automove.test.ts` (and `CI=1 … tests/delve-ai-tiers.test.ts`) |
| Movement, steps, run lifecycle (`state.ts`, `step-effects.ts`, `crates.ts`, `tower/climb.ts`, `tower/area-ledger.ts`) | `tests/crates.test.ts tests/step-*.test.ts tests/spark-clear-trace.test.ts tests/game*.test.ts tests/movement.test.ts tests/doors.test.ts tests/tower-climb.test.ts tests/area-ledger.test.ts tests/fight-playback.test.ts tests/thorns-parry.test.ts tests/aether-shield.test.ts tests/phoenix-spark.test.ts` |
| Economy (`progression/upgrades.ts`, `progression/training.ts`, `progression/xp.ts`, `economy/kill-pay.ts`, `economy/prices.ts`, `economy/provisions.ts`, `progression/loadout.ts`, gear, skill trees, `progression/archives.ts`, `modes.ts`) | `tests/archives.test.ts tests/loadout.test.ts tests/progression.test.ts tests/loot.test.ts tests/skill-trees.test.ts tests/modes.test.ts tests/step-trace.test.ts tests/level-skips.test.ts tests/esoteric.test.ts` |
| Goals, Missions and Events (`goals.ts`, `src/missions/`, `src/events/`) | `tests/goals.test.ts tests/missions.test.ts tests/events.test.ts tests/shop.test.ts` |
| Shop and Champion Status (`src/shop/`, `offline-gold.ts`) | `tests/shop.test.ts tests/shop-premium.test.ts tests/champion.test.ts tests/offline-gold.test.ts tests/gold-multipliers.test.ts tests/save.test.ts` |
| Golden Scarabs and boosts (`src/boosts/`, `game/scarab-finder.ts`, `economy/timed-drop.ts`, `cards/scarab-card.ts`) | `tests/boosts.test.ts tests/scarab-card.test.ts tests/boost-hold.test.ts tests/gems.test.ts tests/gold-multipliers.test.ts tests/archives.test.ts tests/save.test.ts` |
| Shrines (`shrines.ts`, `game/shrine-desk.ts`) | `tests/shrines.test.ts tests/goals.test.ts tests/archives.test.ts tests/save.test.ts` |
| Arcana (`arcana/`, `game/arcana-desk.ts`, `volley.ts`, `proving-grounds/trial-arcana.ts`) | `tests/arcana.test.ts tests/arcana-boons.test.ts tests/overseer.test.ts tests/thunderbolt.test.ts tests/thunderbolt-research.test.ts tests/ricochet-shock.test.ts tests/lifespring.test.ts tests/time-dilation.test.ts tests/phantasm.test.ts tests/phantasm-research.test.ts tests/necrotic-frost.test.ts tests/necrotic-frost-research.test.ts tests/voidwell.test.ts tests/volley.test.ts tests/shrines.test.ts tests/save.test.ts` |
| Familiars (`familiars/`, `game/familiar-desk.ts`) | `tests/familiar*.test.ts tests/marks-reload.test.ts tests/engine-independence.test.ts tests/save.test.ts` |
| Mana Crystals (`src/crystals/`, `ui/crystal-boost.ts`) | `tests/mana-crystals.test.ts tests/furnace.test.ts tests/forge.test.ts tests/card-powers.test.ts tests/skill-trees.test.ts tests/save.test.ts` |
| Saves and settings | `tests/save.test.ts tests/settings.test.ts` |
| Divine Portal and Relics (`divine.ts`, `tower/divine-room.ts`) | `tests/divine.test.ts tests/game-commands.test.ts tests/codex.test.ts tests/save.test.ts tests/sounds.test.ts` |
| Board drawing, camera, lighting, decor art | `tests/render-calls.test.ts tests/camera.test.ts tests/lighting-passes.test.ts tests/art-modules.test.ts tests/decor.test.ts tests/themed-boards.test.ts` |
| Outside and weather | `tests/outside*.test.ts tests/outdoor-art.test.ts tests/torch-light.test.ts tests/desert.test.ts tests/frame-tint.test.ts` |
| Catacombs (`src/catacombs/`, `game/catacomb-desk.ts`, `ui/catacomb-*.ts`, `render/catacomb-board.ts`) | `tests/catacombs-*.test.ts tests/board-fx.test.ts tests/engine-independence.test.ts tests/random-streams.test.ts tests/codex.test.ts tests/save.test.ts` (and `node tests/catacombs.mjs` with the dev server) |
| Sound and ambience (`sound.ts`, `sound-files.ts`, `ambience.ts`, `render/board-sounds.ts`) | `tests/sounds.test.ts tests/board-fx.test.ts tests/outdoor-art.test.ts tests/settings.test.ts tests/save.test.ts` |

## Agent docs

- Issues live in GitHub Issues on `sethrimer3/TowerProject`, managed with the `gh` CLI; see `docs/agents/issue-tracker.md`.
- Triage uses the five default labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`); see `docs/agents/triage-labels.md`.
- Domain docs are single-context: one `CONTEXT.md` and `docs/adr/` at the repo root, both created only when needed; see `docs/agents/domain.md`.
