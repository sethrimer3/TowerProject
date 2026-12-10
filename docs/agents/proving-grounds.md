# Proving Grounds

Trials are accessed through the fisherman at the lake west of Tower I, at character level 10 or higher.
`Game.land` stops the route on entering the dock and requests the fisherman; `ProvingGroundsDialog` checks lifetime XP before opening the voyage or starting any attempt.
Below level 10 the fisherman asks the hero to return at level 10.
`ui/trial-voyage.ts` owns a transient canvas ocean, centered wooden boat, fisherman at the tiller, hero, procedural sail mesh and water streaks drifting right.
Departure fades the dock to black over 600ms, reveals the ocean over 600ms, then waits 500ms before fading in the menu.
Closing the menu fades back to the dock; entering an attempt removes the voyage, and leaving that attempt disembarks too.
`Game.returnFromTrials` places the hero at (14,7), just inland of the dock facing east, so the next dock approach can board again.
The old forest square no longer draws or opens trials.
Only the selection menu uses the shared modal; the encounter itself uses `#world`, the normal HUD, `#hand` and `RunTrainingBar`.
`catalog.ts` defines one entry per boss, its trial number, difficulty multiplier and first-clear reward.
Selecting Trial 1: Light Elemental or Trial 2: Keymaster opens a picker for Without cards, Only with cards or With both; there is no difficulty selector.
`progression.ts` selects the highest cleared difficulty plus one (up to 10,000), shared by all three controls for that boss.
`access.ts` owns the shared two-key daily allowance (`day`, the UTC day index, and `spent`); `trialKeys` refills on a strictly later day, and `spendTrialKey` guards both entry and retry before replacing an attempt.
Unused keys do not bank; reload/resume does not charge, and Dev mode bypasses spending without changing the ordinary allowance.
With Access to Everything (`src/access.ts`) an attempt below hero level 10 or with no key left is a **preview** (`TrialState.preview`, `ProvingGroundsDialog.preview`): it spends no key, and `settleTrialVictory` and `saveTrialDamage` record nothing for it, so every boss can be seen without changing trial progress.
The controller's once-a-second `tick` refreshes an open list or finished encounter across midnight, so disabled entries/retries become available without a reload.
The three control options share one encounter and progression: `save.provingGrounds` stores the current attempt, while ordinary Tower and Delve runs, equipment, currencies and supplies remain untouched.
The player's current max HP, ATK and DEF are copied into the attempt, which starts at full HP; other normal-run combat systems do not apply, except the Arcana: every arcanum owned but Aurum Bloom works in a trial (arcana.md's **In a trial**).
Boss effects fall due by the boss clock (`bossTurn` in `trial-spells.ts`), which Time Dilation's and Necrotic Frost's fields hold back, and which otherwise is `steps`: the elemental's beams and slime releases, the Keymaster's mimic spawns and reformation, the variants' minion spawns, the Monolith's shots and pulses, and the Blaster Turret's bolts on a clock of its own, which Voidwell's vortex stops (the boss being immune to it).
A minion already struck by the hero is excluded from pursuit/contact combat for that turn, preventing a second round.
Slime hops, mimic, minion and Keymaster steps keep their schedules, each foe's turn skipped by `foeActs`, and so do counters and bites; a Phantasm stun (`state.arcana.stuns`, arcana.md) skips them all, and holds a stunned boss's or turret's clock.
While a clock lags, `decodeTrial` no longer requires a beam, scorch or hop to fall on its usual turn (`held`), and `nextBeamAxis` and the HUD's countdowns (`bossDueIn`, which may read fractions) count by the clock.
`session.ts` creates an isolated `Game` over a cloned profile and the live `trialBoard` so the shared HUD and run-training bar use their existing code.
`#trial-boss-meter` takes a grid row of its own over `.board-cell` (`html.trial-running #board.active`); in `#board`'s one row it left the board none.
Only trial stats, run-training ranks and trial Silver are copied back into the attempt; permanent currencies and the ordinary mode runs remain separate.
Settings remain shared so normal speed and display choices persist.
Leaving the trial or pressing Escape on its board discards the attempt and returns to the dock landing, and a reload resumes the saved attempt.

## Controls and cards

`TrialMode` is `cards`, `manual` or `hybrid`.
Cards-only snapshots the equipped hand and plays automatically; manual has no active cards, while hybrid retains autoplay and accepts player commands.
`autoplay.ts` adapts the staging room and arena into a `Board` and isolated `TowerRun` for the existing `planHand` planner, preserving card priority and enemy categories.
It replans each turn because slime targets and the elemental move; a corporeal elemental is a boss enemy, an incorporeal elemental is passable floor, and slimes are weak enemies.
Badges and supplies stay out of these encounters; the cards' powers, the Manual hand and Taps work as in a run (below), and a crate's finds are the player's.
`TrialSession`'s run holds the attempt's hand and Manual hand (`TrialState.manual`, copied by `startTrial`'s `manual` option outside Without cards) at their levels (`handLevels` from `levelsOf`), so its `Game` reads their powers as a run's does.
It shares the real save's `equipment`, `cardXp` and `profile`, and `settle` copies its Gold, Gems and their fraction back and hands its card level-ups to the base game.
`trialHeld` is the hand then the Manual hand, the slots a press names.
A Manual card pressed (`pressTrialCard`, refused in Without cards, for a hand slot, or with no path) sets `pressed`: `trialPlan` plans it first (`planHand`'s `only`), and `autoplayTrial` clears it with the step that reaches its target or once it can't plan; the hand's own plan never includes Manual cards.
The cards that act in place (trades and smelts) work as a run's: `ProvingGroundsDialog.inPlace` (a `TrialInPlace`) hands `trialPlan`, `pressTrialCard` and `advanceTrial` the session `Game`'s `HandRules.canAct` (`trialPosition`'s `canAct`), and `autoplayTrial` plays such a plan through `TrialSession.actInPlace` (`Game.actInPlace`, the same code a run's hand turn runs, its keys written back to `KeymasterState.keys` and its heal and Silver to the attempt) and a turn standing still; without the hooks they are left out.
A trial's session marks its `Game` a trial (`trialRun`: no Smite Evil) and gives it the key colours no lock takes (`keyless`: all but Gold Keys in the Keymaster's trial, every colour elsewhere), so the siphons' Taps make Gold Keys only there, written back to `KeymasterState.keys`.
PALADIN's Miracle charges and BARBARIAN's Battle Trance work in a trial too (`trial-luck.ts`): `TrialSession.sync` sets `TrialState.ward` (never saved) from the hand, `spared` spends a charge (`TrialState.miracle`) or the attempt's one trance (`trance`, `tranced`) after a Luck Potion, turning the fatal turn's HP back to what it began with (`stepHp`), `tickLuck` recharges and counts down, and `heroAttackOn` multiplies ATK by the trance's factor while it works.
`ProvingGroundsDialog.pressCard`, which main.ts's `#hand` handler calls in a trial, taps a class card (`TrialSession.tap` → `Game.tapClass`), leads with a Manual card, and switches the target for a hand card (`focusCard`); it answers `tapped`, `lasting`, `focused` or the refusal's words, which for a card that can't act are a run's (`Game.pressRefusal`).
`TrialSession.tap` copies the Food, the Luck Potion (`TrialState.luck`) and the Elixirs spent (`elixirs`, of `save.provisions.heal`) back to the attempt, and ARCHER's Charged Quiver back as `TrialState.quiver`; RANGER finds no venom or snares, so it refuses as `unable`.
**Archer arrows** (`trial-arrows.ts`): after each turn that took a step count, `ProvingGroundsDialog.apply` calls `TrialSession.volley`, which syncs and runs `trialVolley` with the session `Game`'s `archerTurn` (and the Overseer's beams), from the tile the turn began on in the same room.
`trialVolley` plays the run's own `volleyTurn` on a board adapter (`arrowFoeAt`: the boss, parts, minions, mimics and slimes with their real HP, ATK and DEF, the Warden's ATK times its Ember), so crits, card percents, ATK / m, Charged Shot, Multishot, Rapid Fire and Charged Quiver all work as on a climb; the clock is `TrialState.volleys` (saved, without `foes`), the turn's arrows `TrialState.arrows` (never saved).
Each arrow that lands is a strike the encounter answers as a melee hit, with no counter-hit: the Light Elemental and Warden take HP and teleport (the Warden spends its Ember), `arrowOnKeymaster` scatters keys and teleports, `arrowOnVariant` counts `damageThisRun` and pops coins, a slime disperses and a mimic or minion falls; incorporeal bosses are out of reach, and arrow kills pay nothing.
Ricochet Shot springs off each arrow in the order they flew (`arrowRicochets` in `trial-arcana.ts`, rolled by turn, arrow and tile apart from the step's own, sharing `ricochetOff` with the step's ricochet, Psionic Tempest and Ricochet Shock included); its strikes only wound, as every arcanum's in a trial, and carry `arrow` so they land with their arrow.
A foe Ricochet Shock has shocked (`arcana.shocked`) comes to the volley `shocked`, and the hero carries `spells.shock`, so `attackAgainst` multiplies the arrow; Battle Trance's factor raises its ATK as it does a blow's.
**Unique powers** (`trial-spells.ts`): `TrialSession.sync` sets `TrialState.uniques` (`TrialUniques`, by `powerOf` on the session `Game`'s `worn`, never saved), which the hero's melee hits and arrows read alike.
- Soul Reaper marks a foe but the boss by its key (`reaperMarked`, fixed for the attempt): a melee hit (`meleeLanded`) or arrow (`doomed`) destroys it.
- Hoarder Greaves multiplies ATK by the Gold Keys held, and Challenger's Defiance on every foe but the boss while it stands (`uniqueAttack`: `meleeAttackOn` for melee, `attackAt` for arrows); the arcana's strikes don't read them, as in a run.
- Amber Prison adds to `TrialState.amber` by foe key (`addAmber`) for each hit or arrow that leaves its foe standing, read by `foeActs` and `bossTurn` as a slow beside the fields' (kept in an arcana record begun for it when the attempt holds none) and by `amberCut` on each foe's counter or bite.
- Mirror Vault: `TrialSession.volley` banks each turn's HP lost, times its factor, in `TrialState.retribution` (`bankRetribution`, Archer or not), which the next melee hit or arrow to leave its foe standing spends; `decodeArrowMarks` keeps Amber and Retribution.
- Every encounter's melee hit goes through `trialBlow` and `meleeLanded`, and every blow back through `blowTaken`: the Light Elemental, the Keymaster and his mimics, the variants' boss, parts and minions, and the Warden.
- Lich King's Crown (`TrialUniques.crown`: its ghosts, `ghostBoost`, the shot range and the crits' average): `crownRush`, run by `TrialSession.volley` as each turn ends, strikes the boss once an attempt (`TrialState.crowned`, saved) as it first stands in shot range, as an arcanum (wound only).
- Chrono Strider's Haste reaches the arcana's cooldowns through the desk (`arcanaWithGear`), and each potion drunk (the arena's, the variants' floor potions) takes `TrialUniques.potionCut` turns off them (`drankPotion` in trial-arcana.ts, as the desk's `cutCooldowns`).
The other Uniques (Kinetic Mallet, Zenith Guard, Cradle of Life, Equilibrium Tether, Mobius Cipher, Jackpot Spurs) have nothing to act on in a trial.

**Blows** (`trial-blow.ts`): a melee hit is the run's single strike.
`TrialSession` gives the hero the loadout's fight stats (`startingHero`: Lifesteal, Thorns, Parry %, Armor Break, boss ATK, Piercing) and the hand's powers by enemy (`Game.readyHandPowers`), and `sync` sets `TrialState.melee` (`TrialMelee`: `Game.striker`, `Game.crit`, Raptor Blade's chain length, Holy Ground; never saved, absent while nothing would change a blow).
`trialBlow` takes the trial's ATK (`meleeAttackOn`, the Warden's Ember) through `heroHit` against the foe as `arrowFoeAt` gives it: boss ATK, the enemy cards' percents and Vendetta, DEF less Piercing and Armor Break (`TrialState.broken`, by key, saved), then crits rolled by attempt seed, turn and foe key, Super Crits, Raptor Blade's owed chain (`TrialState.chain`, saved) and Holy Ground; Lifesteal heals within max HP.
A critical blow is kept on `TrialState.blow` (never saved) for `TrialFx` to mark its number.
`blowTaken` cuts each foe's blow by Amber Prison, Tangle (the boss's), then `strikeCut` (Parry, Time Dilation's Damage Reduction, invincible), at least 1, and queues the foe's Thorns (`thorned`) but the boss's: trial bosses are immune to Thorns. `thornsTurn` deals them (wound only) once the encounter has played, before the arcana's turn, and keeps them on `thornHits` for the board.
A fight's openers come with the first blow at each foe (`TrialState.met`, saved): Backstab's points (`TrialMelee.backstab`), and on the boss Takedown's share of its full HP (added to the blow, at least 1 HP left) and Tangle (`TrialState.tangled`, saved).
An ATK shard may charge Power Strike (`chargePowerStrike`, `TrialMelee.powerStrike`'s chance; `TrialState.powerStrike`, saved), which doubles the next blow's ATK.
A trial has no dashes, so Dash Combo and Surprise Attack have nothing to open, and no Fast foes for First Strike.
Without `melee` (a bare `TrialState` in tests) a blow is the trial's ATK less DEF and a blow back only Amber's cut.

**The hero's guard** (`trial-guard.ts`): every hit on the hero goes through `hurt`.
The shroud (`TrialState.shroud`, from the hero's as `startTrial` begins the attempt) is one pool for the whole attempt, worn down until spent.
It is stored in base units: against a foe it is worth `shroudFactor` times as much (the hand's shroud by enemy, `foeAttack(foeShroud, enemy)`, plus Stoneskin's `stoneskin` per foe defeated, `TrialState.kills`), and absorbing spends the base share.
`hurt` takes the hitting foe's key for this; `trialStep`, the volley, the Crown and Bombs count kills with `foeKeys`/`countKills`, only while Stoneskin applies.
The relics' DEF from the shroud and the HEART DOOR's shroud don't apply.
The Aether Shield (`shield`, full at the start) takes what it leaves, and once broken regrows (`shieldRegrow`, `TrialGuard.regrow` turns).
Berserker counts every hit (`received`) before both, and `trialBlow` adds `berserkAttack` from it.
Nothing hurts while Battle Trance keeps the hero invincible.
Lifesteal heals into its Overheal (`stealCeiling`), on blows and arrows alike; nothing else lowers HP above max, so every other heal is held at zero or more, and a saved attempt allows HP up to 100 times max (`MOST_OVERHEAL`).
`tickGuard` runs each turn taken (`trialStep`): Regen heals into Overheal by `regenerate` (Zenith Guard's `regenOverheal` share of `overheal`), Shield Regen refills the shield, the regrow counts down, and the supply boosts count down.
`TrialSession.sync` sets `TrialState.guard` (`TrialGuard`: `Game.stepRules`' Regen, Overheal and Shield Regen, the shield's capacity and regrow, Berserker's cap, the shroud's `foeShroud` and `stoneskin`; never saved, absent while none) and shows the shroud and shield on the HUD.

**Supplies**: `TrialSession.useProvision` uses the Traveler's elixir, Vanguard Banner or Aegis charm through `Game.useProvision`, from the uses a run carries (`elixirs`, `supplies`, saved); the boosts are `TrialState.boosts` (saved), which `tickGuard` counts down.
The Bombs button readies a Bomb (`ProvingGroundsDialog.armBomb`, the session Game's `armed`); the next tap on a foe throws it (`TrialSession.bomb`, `trialBomb`): the hero's ATK times the gifts' Provisions, critical by the attempt's rolls, DEF no help, landing through `arrowHit`, then a turn of its own (`trialStep`'s `supply` input, any mode). `TrialState.bombed` (never saved) is what `TrialFx` raises with its blast.
Ignore, Target and the Gold Key provisions stay out of trials.
`render.ts` flies them with `paintArrow`, and `TrialFx` raises their numbers and `arrowHit`, keeping them out of the boss's melee diff.
`trial-luck.ts`'s `spared` keeps the attempt at 1 HP at each encounter's defeat check while `luck` lasts, and `trialStep` counts it down a turn at a time (`tickLuck`).
main.ts passes no trial hand to `renderHud` while the Manual tab is selected, so the session's Manual hand shows at its slots after the hand's.
The existing On the Job unlock and Silver prices govern ATK, DEF and Max HP purchases; unsupported training rows are filtered rather than accepting purchases with no encounter effect.
Trial Silver starts at `Game.startingSilver`, and purchases do not advance arena movement/hazard turns.
The normal HUD shows the trial hero and play/pause/speed controls, and the normal hand displays the copied equipped cards.
Manual trials retain those card faces with red X overlays and `aria-disabled`, while their actual planning hand remains empty.
Manual and hybrid players click a destination tile; `navigation.ts` uses `routeTo(trialPosition(state), x, y)` and replans each step, spending one turn per tile.
A route ends on arrival, a strike on the clicked enemy, a room transition or an ended attempt; routes are transient and reloads clear them.
The canvas maps clicks through `TrialRenderer.tileAt`, using the currently painted fractional 17×17 view, and draws a gold destination outline.
The controller caches camera look-ahead from the current manual route or card plan, invalidating on a turn, command, phase or play/pause change rather than replanning on every draw frame.
There are no movement-arrow buttons; Wait, the boss countdown and leave/retry actions sit over the shared canvas.
Arrow/WASD keyboard shortcuts remain available, and clicking the current tile or pressing Space waits.
Card autoplay follows the normal Movement Speed setting and advances at most one turn per visible frame, without catching up missed turns.
`advanceTrial` plans cards first, then overrides their proposed turn with a pending player route in hybrid mode; only one turn is spent.
Routes run at least four steps per second and work while hybrid cards are paused; autoplay resumes after the route if it was playing.
`FrameLoopHost.boardFrame` lets the trial own board drawing and turns before ordinary routes/automove run; normal board input is suppressed while the trial owns it.
While the elemental is incorporeal, a hand with no reachable target spends a wait turn instead of pausing, so the lasers can restore its body.
Otherwise a hand with no reachable target pauses with an explanation; a retry or new entry copies the equipped hand again.
All manual event handlers go through `trialStep`, whose `TrialInput` source/mode guard rejects manual actions in card trials and card actions in manual trials, while allowing both sources in hybrid mode.
Paused card and hybrid attempts remain paused across reloads.
Resume explicitly selects the saved Tower forest before attaching the encounter, so an older paused Delve cannot take over the trial or its exit.

## Progression and rewards

`save.trialAccess` stores `points` and a per-boss `progress` map alongside daily key usage.
Each progress record holds the highest `cleared` difficulty and sorted `claimed` difficulty receipts.
`settleTrialVictory` advances the shared record on any mode's victory and awards exactly N Trial Points for difficulty N if its receipt is absent.
The wallet, receipt and lifetime `earn(save, "trialPoints", N)` tally persist together; reloading or settling an old result pays nothing again and never lowers progress.
No Gold or Gems are paid; Trial Points have no spending use yet.
The list and picker show the boss's next difficulty, multiplier and reward; the HUD shows the current difficulty and multiplier.
A victory's Next difficulty or a defeat's Try again opens the control picker without spending a key; choosing a control starts and charges the attempt.
The highest cleared difficulty is never manually selectable, and finishing difficulty 10,000 disables further entries.

## Turns and persistence

`arena.ts` owns the shared hexagonal geometry and edge props; `trial.ts` dispatches the pure turn model after a shared 9×9 staging room.
`KEYMASTER_WALL_BLOCKS` defines six fixed square cover clusters, four 2×2 and two 3×3, inside the shared outline.
`keymasterArenaFloor` excludes them, and `trialFloor` adds the four Keymaster door cells; staging and Light Elemental geometry remain unchanged.
Player input, card/manual paths, mimic spawns and pursuit, key drops, retreat, teleport destinations and safe reformation all respect this same encounter geometry.
The Light Elemental starts at (12,12); stepping into its corporeal body strikes it, with a smaller return hit from its radiance.
Each nonlethal hit deterministically relocates it to a different free interior tile at least six Manhattan tiles from its former position, away from the hero, slimes and wall potions.
Its saved `elemental` holds its position, `incorporeal` flag and last teleport origin/turn; ghost tiles are walkable and cannot be damaged or targeted by cards.
The next laser volley restores corporeality, including when a hit and volley fall on the same turn.
If the hero occupies the ghost's tile then, `materialize` moves the boss into the nearest free tile before casting, preventing a solid overlap without moving the hero.
Every accepted move, strike or wait counts as one turn; blocked moves cost none, and staging moves do not advance arena hazards.
Every third arena turn existing light slimes hop within a two-tile square radius.
Independent releases happen every `max(2,20-2*floor(level/5))` arena turns, up to six slimes at once; spawned IDs are the turn of release, and a new slime immediately hops out from the elemental.
`ARENA_TORCHES`, `ARENA_CRATES` and `ARENA_POTIONS` occupy distinct cardinal wall-adjacent floor tiles, with a coordinate pattern keeping potions at their previous positions.
Standing torches remain passable floor props; they do not alter the card planner's board or block movement or rays.
Crates are a run's Food crates (`arena-crates.ts`): `openArenaCrate`, called where each encounter's step takes a potion (Light Elemental, Keymaster, Magic Tower and Monolith; the Umbral Warden has none), opens a crate still shut (`crateShut`: not in `opened`, not in `destroyed`) into `opened` and `toPay`.
`TrialSession.payCrates`, which the dialog calls after each turn and on resume, pays each as a run's crate: `Game.crateFoodAt` (Stockpile, Double and Triple Crate) into `TrialState.food`, and `Finds.crate` for CRATE's XP, Gold, ore, Equipment and Gems, then `settle`s them to the real save.
`trialBoard` shows a shut crate as `kind: "crate"`, so a CRATE card in the trial's hand heads for it.
`TrialSession.sync` copies the Food onto the session's hero, so the HUD shows it after the keys; `TrialFx` raises `+N Food` with the `chestCreak` cue, `TrialFx.raise` (through `TrialRenderer.raise`) the session's own gains and cues, and `TrialRenderer` draws nothing on an opened crate's tile.
A laser or slime breaks only a crate still shut (`breakProp` skips an opened one), and a broken crate holds nothing.
Slime landing tiles and every laser cell call `breakProp`, recording a prop's first destruction turn in `destroyed`.
Potions cannot be destroyed, and repeat hits do not reset a prop's destruction turn.
Hops and elemental teleports use the saved seed and turn through `tileRandom` (plus the slime ID or teleport origin), so reloads preserve their future destinations without consuming another system's RNG.
Slimes reserve their occupied tiles during a pulse, cannot land on walls, the boss or one another, and a landing on the hero deals 5% max HP before the slime disappears.
Walking into a slime disperses it and moves onto its tile.
Every tenth arena turn fires `min(8,1+floor(level/10))` rays from the elemental's current tile.
`beamHeadings` spreads them over eight compass headings via `floor(i*8/count)` offsets, then rotates the pattern one heading per volley.
The saved `beam` records its origin, first heading (`axis`), count and turn, keeping a recent flash anchored even if the boss teleports again.
Rendering, telegraphs, HUD directions, damage and scars use the same headings and ray cells.
Rays stop on the first wall and mark its surface as well as every floor tile crossed; a hit costs 25% max HP, while each wall-side potion restores 35% once.
Cracks persist for the attempt, their glow fading over 30 turns; victory removes the slimes and prevents further attacks, and defeat offers a fresh attempt or a safe exit.
Boss HP is `ceil(max(240,24*ATK)*(1+(level-1)/10))`; each level adds 10% of base HP while existing damage fractions remain unchanged.

`decodeTrial` bounds the hand, seed, elemental phase/position, teleport origin/turn, beam origin/axis/turn, slime positions/IDs/hop origins, potion keys and scorch timestamps, and rejects invalid mode/input state.
Trial layout version 2 restarts unversioned 50×50 attempts in manual staging with their copied stats, avoiding invalid positions after the shrink.
Existing version 2 attempts without the additive elemental/beam fields keep their progress and gain a corporeal boss at the original center plus their last center-origin volley.
The additive `displayHand` preserves visible cards even for manual attempts, while `purchases` holds trial Silver and known training ranks.
The additive `destroyed` map contains only known crate/torch floor coordinates with valid past turns; old attempts default to an empty map, keeping their progress and adding the new props intact.
The additive `opened` list keeps only known crates not also in `destroyed`, and is refused in staging and the Umbral Warden's attempt; `food` must be finite and 0 or more, and `toPay` keeps only crates in `opened`.
`manual` must be known cards (none in Without cards), `pressed` one of its slots in `trialHeld`, `luck` whole turns left within its whole, and `elixirs` whole.
Older attempts infer the displayed hand and start their isolated purchase balance on resume.
Attempts without a level resume at level 1, retain their saved HP and slimes, and keep a previously fired two-ray flash when its saved beam has no count.
Legacy four-axis beams normalize to the equivalent eight-heading axis on decode, so migrated attempts round-trip again after saving.
Attempts without `trialId` default to `light-elemental`; unknown IDs are rejected, and `hybrid` decodes with the same hand rules as `cards`.
The old selected `trialAccess.level` is ignored and cannot manufacture completed difficulties.

## Keymaster

Trial 2 uses `keymaster.ts` and an optional `TrialState.keymaster` payload; older Light Elemental saves gain no new encounter fields.
The Keymaster starts at the shared center with the same HP multiplier and direct-hit retaliation, but has no lasers or slimes.
`boss-movement.ts` shares the Light Elemental's deterministic teleport and safe reformation rules; a surviving Keymaster hit relocates it at least six Manhattan tiles away and makes it incorporeal.
Every ten arena turns it reforms and becomes vulnerable; an empty-target card hand waits through this phase rather than pausing.
Ghosts are passable floor, cannot be struck and do not count as card enemies; the saved position, phase and teleport history survive reloads.
On every even accepted arena turn, the Keymaster takes one legal cardinal step strictly farther from the player; if walls, actors or pickups block all such steps, it stays put.
Retreat also runs while incorporeal; turning corporeal relocates an occupied ghost safely before exposing it as an enemy.
Every hit scatters exactly three golden keys to three seeded choices of the 24 tiles on its three-tile square-radius ring; walls and positions leaving the arena are excluded, repeated drops stack and stepping onto a pile collects it.
These keys belong only to the encounter and are distinct from daily entry keys.
Two mimics appear on entry; another spawns every `max(2,8-floor(level/5))` turns, up to six alive.
Their HP is `ceil(max(30,6*ATK)*difficultyMultiplier(level))`; a surviving mimic counters for 6% max HP times that multiplier, less 20% of copied DEF, with minimum 1 damage.
Mimic spawns avoid the boss's three-tile key landing ring and occupied tiles.
Every even accepted arena turn, each existing mimic takes one cardinal step along a shortest route toward the player.
A reverse breadth-first map routes around walls, the boss and other mimics; ID order and reserved landing cells prevent stacking and make reloads deterministic.
A mimic reaching the player triggers the same combat or free-key defeat as bumping it; loss ends further contact actions that turn.
Pursuing mimics may stand over key piles, so the board exposes the enemy first and the pickup remains underneath.
Blocked player inputs and staging steps advance neither movement cadence.
Bumping one with Use keys on consumes one key for an immediate kill with no damage; Save keys retains keys and uses normal repeated attacks.
The toggle is saved, costs no turn and also governs card-controlled combat.
`trialBoard` exposes golden key piles, affordable gold doors and strong-enemy mimics to the ordinary cards, with the real key inventory copied into the planner and HUD.
The arena board uses floor bound 0 so routes and cards can reach the south door at row 0.
`KEYMASTER_DOORS` holds the north/east/south/west wall cells `(12,24)`, `(24,12)`, `(12,0)`, `(0,12)`; a locked door spends no turn without a key.
Opening consumes one golden key and stores one `DoorBurst` with a door index, elapsed milliseconds and an impact receipt.
`advanceKeymasterEffects` advances visible flights independently of player turns and card pause; at 1,100 ms a burst removes exactly one fifth of boss max HP once if the boss is corporeal.
Arrivals during invincibility gather at the moving ghost and keep their unspent impact until reformation.
A nonlethal door impact also scatters keys and triggers a ghost teleport; simultaneous pending impacts therefore wait their turn instead of bypassing invincibility.
The controller pauses flights behind an open modal and caps frame deltas at 100 ms, preventing a hidden-tab catch-up.
Opening and impact saves preserve the receipt; intermediate elapsed time is included in any normal attempt save, and reloading a pending flight resumes its remaining duration.
A door impact can win and settle ordinary per-trial rewards without spending another player turn.
Decoding bounds inventories, arena-sized counted key piles, six unique mimics and four unique door bursts.
The encounter payload records `keymaster.layout:2`; unknown layout revisions are rejected, and current-layout actors and keys cannot occupy cover.
Attempts without that marker validate against the old open chamber before `migrateKeymasterLayout` relocates only newly blocked occupants to nearest legal floor with deterministic row/column tie breaks.
Actor reservations prevent collisions, key piles merge when necessary, and a blocked teleport origin relocates too; HP, turn count, keys, training, progress and door receipts are retained.
The migration marks the new layout so reloads are idempotent and never change ordinary Tower/Delve layouts.
It accepts moving boss/ghost/teleport state and fully arrived but unspent bursts, while rejecting invalid positions, contradictory impact receipts and Light Elemental laser/slime hazards.
Key piles may overlap actors; teleport and reformation prefer clear tiles but fall back to item tiles if a crowded room would otherwise prevent safe relocation.
Progress and reward receipts remain independent per trial ID while sharing the same daily entry allowance and points wallet.

## Rendering and tests

`trial-fx.ts` (`TrialFx`) raises what a run's board raises, through the run's own `BoardPopups` over the trial's view: a trial saves turns, not what they showed, so it reads each new turn against the last (`observe`) and raises each round's strike and answer (and shots), a mimic's strike, the Light Elemental's or Keymaster's hit (what its HP lost past the spells, its radiance's answer a moment later), each foe's HP bar as it is struck (a run's arrow bar: draining, held, fading, behind the Enemy HP bars setting; the boss, mimics, parts and minions draw no bars of their own), each spell's number as it lands (a Thunderbolt's after it falls), the hero's damage a round didn't already raise, heals, and each shard, potion, coin and key rising from its tile, with a run's sounds (`punch`, `bodyFall` for a foe beaten and the boss's defeat, `arrowHit`, `lightningZap`, the shards', `potion`, `key`, `stoneSteps` up the staging room's stairs, and a footstep, `step` or `run`, for each tile a manual or paused walk takes).
It also holds the strike being drawn (`lean`): the hero leans into each strike and the foe into its answer, as far and as long as a run's (0.3 tiles over 200 ms), none under Reduce motion.
`TrialRenderer` draws it over the board; `drawCombatRoundOverlay` keeps only the coins' arcs and the shots, and coins, on the floor or in flight, are a run's Gold and Silver sprites (`drawCoin`, `coinImage`).
`elemental-art.ts` owns the elemental body, ghost palette and teleport particles; `render.ts` reuses Classic stone, hero, potion and torch art, adds pixel Light Elemental and light slime sprites, and follows the drawn player over 17×17 tiles through `camera.ts`'s `TrialCamera`.
The same Movement transition setting as Delve enables Smooth by default, with Fast, Off and Reduce motion honored live.
Smooth/Fast reuse the Delve's dead zone, critically damped spring, edge margin and eight-step look-ahead; arena bounds allow a four-tile border around 25×25 to keep the player clear of overlaid controls, and staging is centered because it fits entirely inside the view.
Off and Reduce motion retain instant centered movement.
`TrialCamera` changes no logical turn, hero stats or enemy state; room changes and reloads reset its transient position.
The controller passes `usesGameSprites(save)` and Animations into every trial frame, so the live Sprites setting, board-art opt-out and independent Game theme gate agree with the normal Tower renderer.
With the kit enabled, shared `paintTile` draws connected native paving and wall contours over the trial geometry, `paintContents` draws stairs and potions, and `paintHero`/`paintTorch` select the same PNGs and ambient animation options as the main board.
Shared world painters also supply procedural gold pickup contours, blue hero/stair contours and black door contours, preserving the original sprite texels and independent trial lighting.
Kit crates draw at their native 24-pixel size, and broken crates retain their native 12-pixel pieces; legacy procedural crates and other old art remain complete off/loading/failure fallbacks.
Hero facing follows trial movement; its optional idle cycle uses `HeroIdleAnimation` and honors Reduce motion.
The Keymaster selects `BoardLook.tier:2` in both staging and arena, reusing Tower II's native limestone and connected rectangular paving.
Its arena skips the darkness mask entirely, keeping the floor, wall cover, pickups and hero fully visible while retaining ghost teleports and red door spirits.
The trial repaints every frame, so late images and settings changes do not need a separate cache invalidation path.
Edge crates reuse `drawCrates` and its splintered-board wreckage; floor torches have small iron stands and leave charred fragments when broken.
Both torch painting and its darkness-mask light source read the same persisted destruction state, so an extinguished torch cannot keep illuminating the room or return on reload.
The Light Elemental arena has no ambient floor light: torches, glowing enemies and smoldering cracks reveal it.
The hero's small foothold light is temporarily disabled by the shared `POSITION_HALOS_ENABLED` switch; the hero alone is painted above the darkness so the player remains visible without a floor halo.
Slime hops interpolate for 260 ms on native pixel coordinates; Reduce motion displays their new tiles immediately.
Animation state is presentation only and resets on reload; saved destinations remain authoritative.
A teleport breaks the literal body texels into staggered curved paths with fading trails, then crossfades them into a translucent cyan body over 1,100 ms.
Its animation clock is independent of player turns, and subsequent turns do not reset it; Reduce motion skips the flight and bobbing while preserving the ghost silhouette.
Beam flashes last 900 ms, while visible cracks and their turn-based glow survive reloads.
`tests/proving-grounds.test.ts` covers topology, entry, timing, slime collisions and deterministic reloads, mode input authority, real card priorities, combat, migration and separation from ordinary runs.
`tests/trial-session.test.ts` covers the isolated HUD/training Game, real stat purchases, persistence, unsupported rows and protection of the original run.
`tests/trial-levels.test.ts` covers HP scaling, every beam/spawn breakpoint and cap, ray damage, independent hopping, deterministic reloads, UTC refill, clock rollback and Dev bypass.
`tests/trial-crates.test.ts` covers opening crates in each arena, their Food through a reload, paying once after one, CRATE's powers and rewards, broken and opened crates, decoding and a CRATE card's plan.
`tests/trial-hand.test.ts` covers the Manual hand's copy, a press leading once, the Luck Potion's cost, turns and fatal hit, Recover's refusal, Charged Quiver loading, and decoding; `tests/trial-arrows.test.ts` covers the arrows in each encounter, the Warden's DEF and Ember, Charged Quiver's full charge, Shock, Ricochet off an arrow, each Unique's arrow power and decoding; `tests/trial-uniques.test.ts` covers the Uniques on melee hits and Mirror Vault's banking; `tests/trial-blows.test.ts` covers the blows' crits, Super Crits and Raptor Blade, boss ATK, Piercing, Armor Break, Lifesteal, Parry and Thorns (bosses immune), and the session's crits, Lich King's Crown and Chrono Strider; `tests/trial-guard.test.ts` covers the openers, Power Strike, Berserker, the shroud's pool, the Aether Shield and its regrow, Regen and Shield Regen, the elixir, the Banner, Bombs and Chrono Strider's potion cut.
`tests/trial-props.test.ts` checks floor-edge placement, unique prop tiles, every breakable's laser contact, deterministic slime landings (including on the hero), persistence, fresh retries and defensive decoding.
`node tests/trial-props.mjs` uses the dev server to check 320/1024-pixel edge layouts, actual torch-light loss, beam/slime destruction of both types, reloads and protection of the ordinary Tower run.
Its review fixtures enable Sprites, matching the current game art instead of silently capturing the older fallback.
`node tests/trial-sprites.mjs` checks actual trial PNG draws, native hero/stair texels, delayed-image recovery, exact live off/on restoration, board opt-out, hero facing, independent UI/Game theme gates, 320/390/1024-pixel previews and destroyed-prop PNGs.
`tests/trial-navigation.test.ts` covers real routes, per-step hazards, staging transitions, clicked enemy strikes, hybrid priority/resume and paused-card input.
`tests/trial-progression.test.ts` covers shared automatic difficulty, difficulty-weighted Trial Points, receipts across reloads/modes, cap, losses and legacy access decoding.
`npm run test:proving` exercises the three-control picker, arrow-free tile movement, hybrid priority/resume, cards-only input rejection, shared progression, one-time weighted Trial Points, keys/refill, purchases and isolated runs at 320/390/1024 pixels.
The render goldens include staging, elemental, beam, glow, wall-scar, slime-hop, dissolution, light trails, reformation, ghost/reduced-motion and restored-corporeal laser frames.
Five appended sprite-kit frames cover staging, intact edge props, beam damage, extinguished torches and the board-art opt-out; the earlier legacy trial frames remain unchanged.

The appended `manualDestination` render frame covers the gold tile-click marker without changing earlier trial frames.

`keymaster-art.ts` supplies native 24-pixel brass/slate boss and chest-mimic silhouettes with upper-left highlights.
Golden keys and locked doors reuse the current content painters; red doorway pixels follow the elemental transit's staggered curved flight and fading tails, converging into the boss.
Reduce motion uses fewer particles and straight paths without changing the mechanical delay.
Fifteen `keymaster` render frames cover staging, actors, drops, doors, red streams, queued spirits, pixel dissolution/trails, ghost/reduced-motion, pursuit and reformation.
The Light Elemental and other render jobs remain unchanged.
`tests/keymaster.test.ts` checks exact drops, combat choices, all cardinal doors, arrival receipts, deterministic spawns, card categories, south-door routing, decoding and independent progression.
`node tests/keymaster.mjs` checks the real Trial 2 picker, all three controls, actual movement/combat/door damage, reloads, rewards, run isolation and native 320/390/1024-pixel previews.

`tests/keymaster-movement.test.ts` covers teleport immunity and saved ghosts, ten-turn reformation, every-two-turn retreat/pursuit, contact combat, obstacle reservations, wall limits, moving key-drop origins across every floor tile, queued door impacts and crowded-room reformation.

`tests/trial-camera.test.ts` covers default smoothing, dead-zone behavior, native-pixel/room bounds, Fast versus Instant/Reduce motion, room resets, fractional click coordinates and path framing without game-state mutation.
`node tests/trial-camera.mjs` exercises real interpolated movement and clicks during a glide, live Settings controls and saved preferences, card autoplay and 320/390/1024-pixel layouts.

`tests/keymaster-arena.test.ts` checks connected cover geometry, clear doors and edge props, blocked-turn authority, manual detours, mimic pursuit, retreat, teleport/reformation and old-layout migration.
The Keymaster browser flow compares actual floor and cover texels against Tower II tiles to prove the darkness mask is absent, verifies Tower I remains distinct, and captures the lit room at 320/390/1024 pixels.

## Magic Tower and Monolith (Boss Variants 1 & 2, 1b & 2b)

`catalog.ts` adds Trial 3: Magic Tower (`"magic-tower"`) and Trial 4: Monolith (`"monolith"`).
`boss-variants.ts` and `boss-variants-art.ts` implement both encounters and their selectable multi-part sub-variants (`1b` and `2b`, stored in `TrialProgress.multiPart`).
In both encounters, attacking the boss, a boss part or a boss minion resolves **one round of combat per turn** instead of fighting to the death in a single turn.
Boss, part and minion ATK remain constant and never increase with each hit on the player.
Each combat round records a `CombatRound` (`lastRound`) with the hero's lunge coordinates, damage dealt and taken, popped coins and ranged shots so `TrialRenderer` animates each round on the board.
Players in `cards` or `hybrid` mode can click any `.hand-card` in `#hand` (`ProvingGroundsDialog.focusCard` → `focusTrialCard`) to break off combat at any turn and redirect `trialPlan` to another target (such as an ATK/DEF shard, potion, coin drop, minion, part or boss).
**Magic Tower (Variant 1)** has ~30× player ATK HP (`max(300, 30 * ATK) * difficultyMultiplier(level)`), a per-turn `bossRegen` stat, and no turn limit (`turnLimit: 0`).
Every hit on the Magic Tower pops out Gold and Silver coins (`popCoinsOnBossHit`), crediting trial Silver immediately and scattering coin pickups onto nearby floor tiles so the player can raise stat levels mid-encounter via `RunTrainingBar` to surpass the boss's regeneration threshold.
**Monolith (Variant 2)** has ~150× player ATK HP (`max(1500, 150 * ATK) * difficultyMultiplier(level)`) and a per-run turn limit (`turnLimit`, base `MONOLITH_DEFAULT_TURNS = 100`, increased by +10 per level of the `trialTurns` Archives research project in `src/progression/archives.ts`).
The Monolith fires periodic shots every `MONOLITH_SHOT_INTERVAL` (3) turns and an Arcane Pulse special attack every `MONOLITH_SPECIAL_INTERVAL` (8) turns.
An Monolith run ends when the boss is defeated (`status: "won"`), turns run out (`status: "lost"`, `outOfTurns: true`), or the hero is knocked out (`status: "lost"`).
When an Monolith run ends before the boss is defeated, `saveTrialDamage` (`progression.ts`) saves `SavedBossProgress` (`level`, `damage`, `partDamage`) on `save.trialAccess.progress.monolith`, and the next attempt at that difficulty starts with that damage already subtracted from the boss and its parts; `settleTrialVictory` clears `savedBoss` on victory.
In the `1b` and `2b` **multi-part boss** configurations (`multiPart: true`), three parts (`Blaster Turret` at `(9,12)`, `Regen Conduit` at `(15,12)`, and `Ward Crystal` at `(12,15)`) stand around the boss as `"elite"` enemies on `trialBoard`.
While alive, `Blaster Turret` fires periodic bolts, `Regen Conduit` increases `effectiveBossRegen`, and `Ward Crystal` increases `effectiveBossDef` and dampens player DEF against the boss.
When a part reaches 0 HP, it stops its activity, disappears from `activeBossParts` and `trialBoard`, and its HP cannot be regenerated.
While any trial is active, `ProvingGroundsDialog` renders `#trial-boss-meter` directly above `.board-cell` inside `#board`: a boss icon on the left, a progress bar with 10%–90% tick marks and a centered shortened HP readout (`shortAmount`), and `"Damage this run: X"` (`trialDamageThisRun`) and `"DPT: Y"` (`trialDpt`) indicators next to the bar.
`tests/boss-variants.test.ts` covers single-round combat, constant boss ATK, card focus switching, Magic Tower regeneration and coin drops, Monolith turn limits, `trialTurns` research, periodic shots/pulses, saved damage across runs, and multi-part boss knockout rules.

## Variant persistence and coins

Monolith progress stores its original `maxHp` alongside damage and part damage, so later hero ATK increases cannot restore boss HP or revive defeated parts.
Legacy records without max HP adopt the current scale once, then preserve it on the next settlement.
Switching temporarily to the standard boss preserves saved part damage.
Magic Tower Gold is counted only on collection and exchanges one for one into the trial Silver balance for stat training; it never changes permanent Gold.
The immediate Silver award on a hit remains, in addition to collectible Silver.
`tests/boss-variants.test.ts` checks one-round minions, Gold spending balance and persistence across character upgrades.
`node tests/trial-voyage.mjs` checks level gating, timing, live motion, repeat boarding, attempt entry and return at phone and desktop widths.

Leaving an active attempt early, or a lost attempt whose player has zero HP, plays the shared infinity transition with a fade to black, a pixel burst, and particles drawn into the returned hero as the dock fades back in.
A victory or turn limit with HP remaining does not play it; the existing damage settlement and daily trial allowance are preserved.

## Umbral Warden (Trial 5)

`catalog.ts` adds Trial 5: Umbral Warden (`"umbral-warden"`); `umbral.ts` holds its rules and an optional `TrialState.umbral` payload, and `umbral-art.ts` (`UmbralView`) draws it.
The arena is the Light Elemental's hexagon with no torches or crates (potions stay), and nothing lights it but the encounter.
`UmbralState` keeps the Warden's `def` (`umbralDefense`: `ceil(ATK*(4+(level-1)/20))` on entry), `ember`, every tile `visited` (by its first turn), the open `trail` (thread), the `claimed` tiles, the ring's `glimmers` and `collected`, the `lastLoop` (for the stream of light), the laser's `aim`, last `laser` and `scars`.
HP is `umbralHp`: `ceil(max(150,15*ATK)*difficultyMultiplier(level))`.
A step onto a tile already on the thread closes `trail.slice(at)`; `enclosed` floods the 27×27 square from outside, the loop as barrier, and counts the floor it can't reach.
Only tiles not already `claimed` add Ember, doubled when the Warden's tile is inside (`bound`); the thread restarts at the hero, and a loop enclosing nothing only shortens it.
Picking up a ring's last Glimmer closes `constellation(collected)`: `bend` joins each Glimmer to the next along its row, then the next one's column, so lasers can't break a card hand's ring.
`placeRing` puts eight Glimmers on a square `GLIMMER_RADIUS` (4) out from the Warden, or 3 when walls clip the wider ring more, skipping the hero, the Warden and potions.
Stepping into the Warden strikes with `heroAttackOn*emberFactor` (1 + 10% a claimed tile) less `def`; at or under DEF it does nothing and the Ember stays, otherwise the Ember and `claimed` are spent.
Either way it counters (`umbralCounter`, 5% max HP × the difficulty multiplier less 15% of DEF, held by `foeActs`), `teleportBoss`es (kept corporeal) and places a fresh ring.
`effectiveBossDef` returns `def`, so the arcana strike through it too.
Lasers run on the boss clock every `laserInterval` (12 less one per 10 levels, at least 5): `LASER_WARNING` (3) turns ahead, `aim` takes the hero's row, then column, alternately; the shot (`fired`, so the dialog's flash clock starts) covers `laserCells` wall to wall, costs 10% max HP on the hero, scars every cell and cuts the thread after the last crossed tile.
`trialBoard` exposes Glimmers as gold keys and the Warden as the boss enemy, so `[Gold Key, Boss Enemy]` wins level 1 and `[Boss Enemy, Gold Key]` never lands a blow.
`decodeUmbral` bounds every list and map to the arena, requires the thread to end on the hero, and an empty payload in staging; `decodeTrial` rejects beams, slimes, scorches or props beside it.
`UmbralView` builds a light map of one value a tile (45×45, a ten-tile dark border), combining steps, the thread, Ember, Glimmers, the Warden, cooling scars, the hero's tile, the aimed line, a laser's flash, a closed loop's outline and the 2.6-second heartbeat ring, then scales it up smoothly as the darkness; a colour map of the same size is added on top.
Crisp accents follow: blue visited tiles, red claimed tiles with rising embers, the cyan thread line, the gold hero tile, laser seams, the Glimmer sprite and halo, the Warden sprite (eyes white while a laser charges), the dotted aim line with its wall eyes, the beam's flash, and the claimed tiles streaming into the hero on a seeded curve for 1.1 seconds after a loop closes (none under Reduce motion or on reload).
The Warden and Glimmer sprites keep orthogonal outlines.
`tests/umbral-warden.test.ts` covers DEF/HP, loops and repeats, the doubled loop, enclosure and the constellation, glancing and landing blows, laser aim/shot/cut, card order deciding the fight, rewards and decoding.
