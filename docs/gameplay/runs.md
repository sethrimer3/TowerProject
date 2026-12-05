# Runs

A run is one trip into a mode from its forest.
The game calls a Tower run a **climb** (End Climb, Climb Notes, "for the rest of the climb"), and the descriptions of skills, research, training, cards and gear, which apply in both modes, say climb too; Delve-only text keeps **run**, and the Delve's own words call its run a **delve** (End this delve?).

## Movement transitions

Movement transitions can be set to **Smooth** (default), **Fast**, or **Off (instant)** in Settings.
This controls camera and player interpolation on both axes, including Proving Grounds boss trials; Reduce motion overrides it with instant movement.
Trials use the Delve's follow camera with a dead zone and path look-ahead by default, keeping their view bounded around the arena with room for its controls.

## Phoenix Spark

There is no undo: a move, once made, stands.
**Phoenix Spark** (1 Breakthrough, in the Breakthrough tree, under Aether Shield, above Echoes of time) instead shrugs off a hit that would defeat the hero, by itself: the hit does nothing at all (no HP, shroud or Aether Shield lost), and the fight goes on.
It acts only once every revival has been tried and failed: Revive's roll first, then Angel Wings, then Phoenix Spark.
While a Luck Potion works, a defeating hit leaves the hero at 1 HP instead, and no charge is spent.
A monster's strike and a Ranged or Flying enemy's shot are both hits it can save the hero from.
As it acts, a skull inside a red "no" circle flashes over the hero's head for a second, the fight pausing meanwhile, and the status line names it.
Its charges are a limited resource, like Ignore and Target: each run has a number of them, shown beside the board, and one spent never comes back.
The skill gives one charge a run; each level of **Phoenix Spark Count** research in the Archives adds one: Phoenix Spark opens four levels of it and **Echoes of time** (Breakthrough, after Phoenix Spark) four more, either opening it first, up to 9 a run.
Each counts the moment it's bought or completed, in a run already under way too; a new run starts with them all.

## How a run ends

Every way a run ends goes through one dialog, which says what brought it up and shows the same totals of what the run obtained: the floor reached, the tower's highest floor (the same *Max Floor* the floor number's tip shows, this run included), and the Gold, the Inspiration (in the Tower) and the XP earned in this run, the first two with their icons, not the amounts held.
Pressing **End Climb** (End Run in the Delve) asks whether to end the climb (or, when no card in the hand can act, says so first), with **End Climb** and **Keep climbing** (End Run and Keep delving in the Delve).
When the hero falls in a fight, the run waits at 0 HP with the hand paused, a skull and crossbones burns in a red glow over the hero's head for two and a half seconds, and then the dialog, headed **Fallen in combat**, names the monster.
It must be answered: **Return to entrance** ends the run, pays what it still owes, and returns to the forest for the next run.
After the summary, the screen fades to black, a pale pixel infinity sign draws itself, bursts into pixels with thin trails that glow increasingly gold, and flows into the returned hero as the world fades back in, as if the delver has begun the loop again.
The pixels, glow and trails fade progressively during their approach, reaching zero opacity at the hero.
This also accompanies Start New Climb, confirming an early End Run, and leaving a trial early or after a knockout.
Tap, Enter, Space or Escape skips it; Reduce motion shows a brief still symbol.
Headed **Regroup and try again**, the dialog says the Tower (or Delve) will shift to a new layout for the next run and invites the player to look over and spend what this one earned.
The dialog comes back after a refresh until it is answered.
Rewards are credited as they are earned and never rolled back.
Ending a run with End Climb (End Run) returns to the forest through the same infinity sequence once confirmed.
Gold is banked the moment it is found and kept however the run ends: the stats show the Gold held, and the run's end dialog and the message after the run say how much the run found.

## Run Notes

Tower I's floor 250 Goal opens the Archives' **Note Taking** (one level, 100,000 Gold and 2 days).
Once it is researched, tapping the floor number during a run opens the run's notes, and the run plays on beneath them.
During a run, resting the pointer on the floor number, its label or its tower, or tapping them, shows the tower's highest floor reached under it (*Max Floor: 57*; in the Delve, *Max Depth*), this run's climb included.
Each level the hero reaches during a run starts a **Level-up Boost**: all Gold the run finds is multiplied by 3 for 10 minutes of play, a further level starting the 10 minutes over (it never stacks past ×3), and it ends with the run.
Its time counts down only while that run plays, never while the game is closed, the run is paused or you are in the other mode's run.
While it lasts, the [boost table](boosts.md) over the board's top-left corner shows it (an up arrow and the time left counting down, *9:59*), the Gold bonus under the floor counts it, and the *All Gold Bonuses* box lists it as *Level-up Boost*.
A Golden Scarab's Gold boost multiplies it rather than adding to it.
Below the floor number during a run, under a line, stand the ATK, DEF and HP of a normal enemy at the run's deepest floor or depth, as strong as the real ones there: the tower's or cave's factor, the Delve competition's raise and the Shrine boons that change enemies all count.
Large stats are shortened to three figures (1.21K, 12.3K, 123K).
Pressing them opens a box of every enemy the floor the hero stands on can roll, while the run plays on behind it; its X, or a press anywhere outside it, closes it, and it follows the hero onto each new floor.
Its first table lists each strength the floor can roll, weakest first, each name after the rank chevrons its enemies wear on the board, with its **Chance** (its share of the floor's enemies), and a balanced one's HP, ATK, DEF and the Gold its kill pays now (every Gold bonus and the hand's enemy cards counted), each column headed by its stat's icon.
Once **Damage Prediction** is claimed, a **DMG** column after the Gold shows the HP a fight with each strength's balanced enemy would cost, as the Damage Visual label on that enemy reads it (shortened, coloured alike).
The Boss row is always there, at 100% on a floor a boss guards (every tenth) and 0% on the rest; once a Greater Boss has appeared on the floor, a Greater Boss row follows it at 100%.
Its second table lists the attributes enemies there may carry, those that can't appear left out: Fast, Ranged, Flying, Armored, Assassin, Venomous and Ensnaring with the chance an enemy has each (a Flying roll comes first, so Fast and Ranged are of the rest), Shielded with the chance the floor holds one, and Aggroed at 0% wherever Flying enemies stand, since only an arrow's wound makes one.
Each attribute's name follows the mark its enemies wear on the board (Fast's double chevron, Ranged's arrow, Flying's wing, Armored's shield, Assassin's dagger, Venomous's green droplet, Ensnaring's tethered boot, Shielded's bubble); Aggroed has none.
Its Attack Speed (Ranged and Flying) and Move Speed (Aggroed) are shots and steps every 10 turns, as the Archer's Attack Speed counts.
Once any [Floor Environment](environments.md) has a chance, a last table lists each with its chance, marked in its This Floor column where the hero's floor has it; on a Golden Floor the first table's Gold counts its multiplier.
They list the tower, the floor reached and the current floor, the real time since the run went inside, the steps taken, chests opened, enemies defeated and XP earned, the keys obtained by colour and the doors opened by kind, the Gold, Silver and Inspiration (in the Tower) found, the materials found, and the potions, ATK and DEF shards, Gems, Lore and equipment picked up, each group under its heading.
They refresh as the run goes, and the X at their top right closes them.
The copy button beside the X puts them in the clipboard as text, to paste elsewhere.
They count what the run holds (steps, keys, doors, pickups and Silver) and what it found for good (Gold, materials, Lore, Gems and equipment).
Nor does it take back a provision used (an elixir, a Vanguard Banner, an Aegis charm): the use stays spent, the heal stays, and a boost keeps counting down its turns.
The run's end dialog has a Run Notes button at the end of its totals, which opens them over it.
The Settings page's Stats dialog has the same copy button.
The Settings page's **DEVLOG** button, under Stats, lists every change to the game, newest first, one short line each beside its day.
Among its lifetime tallies, **Floors climbed** counts every Tower floor the hero climbs to, by its stairs or passed by Skip on STAIRS, in every run (a floor climbed again in a later run counts again).
After it, **Recent Floors per Hour** gives the new floors of the latest climbs (the ones the Recent Gold per Hour reads) over their real time, to a tenth; **Rubies earned** counts every Ruby found.
Its tallies are rounded down, and shortened from a million (1.23M).

## Rewards and purchases

Rewards are credited as you climb (Inspiration for each Tower floor completed beyond your highest, paid as you climb its stairs, and 1 for each area cleared; past floor 100 a point takes 10 floors, past floor 1,000 100 floors, and past floor 10,000 they stop; the Delve's depth pays none, and only scores in the Delve's competition), so ending a run simply starts a fresh one.
A run still in the forest takes everything bought there at once (skills, training, gear, provisions and research); skills bought while another run is inside apply to that run from its next ascent; Wayfinder, Revive, and Phoenix Spark charges unlock immediately.
In the forest, Automove still avoids lethal fights; it and the hand pause off the board, in dialogs, and when hidden.
No offline progress is calculated.

## Controls inside a run

Inside a run, the row of tabs at the bottom (board, Upgrades, Deck, Gear, Research and Shop) is hidden and its space left empty: modes, gear and upgrades are chosen in the forest before a run, and a run ends back there.
The Settings button in the stats opens the Settings page at any time, with a Back button to the board.
The page keeps its own few settings (tile info, handedness, landscape layout) and opens four menus: **Visuals**, **Sounds**, **Toggles** and **Dev**, each with a Back button to the page.
**Visuals** holds the UI and Game themes, the hero skin and every look and motion setting.
Its **Visual quality** slider, from Low to High, turns on these details in order, each one more costly to draw than the one before it: **Rain and lightning**, **Cloud shadows**, **Environment decor**, **Water reflections** (in the decor's pools) and **Torch light and shadows**.
All are on at first.
Each has its own checkbox under the slider; one turned off out of order shows the slider as *Custom*.
Turning the lower ones off helps a slow phone draw a new floor without stuttering.
Inside a run, Settings, Research and End Climb (End Run in the Delve) wait in the menu the three-line button at the top right opens over the stats, and the Shop (whose Back returns to the run) stands under that button.
While one of these pages is open, the hand and the Training bar below it step aside so the page fills the screen; they come back with the board.
A menu left open in the forest folds away as the hero walks in, so a run always starts with it closed.

## Movement Speed and Dash

**Movement Speed** (1 Breakthrough, under Quest for Knowledge at the top of the Breakthrough tree) opens the Archives' **Movement Speed** research (six levels, priced and timed like Phoenix Spark Count's first six: 500 Gold and 8 hours, up to 8,000 Gold and 48 hours), each level letting the run's speed arrows go one step a second faster, up to 9, or 10 with the Movement Speed +1 skill.
**Movement Speed +1** (1 Inspiration, right of Auto-Climb) lets them go one step a second faster from the start: 4 rather than 3.
Shrine boons and equipment can raise the speed further, but nothing takes the hero past 15 steps a second, a speed every phone shows evenly.
**Dash** (1 Breakthrough, after Movement Speed, right of Physician) opens the Archives' **Dash** research: each of its 25 levels lets the hand's first step toward a new target dash across one more empty tile (or chest already opened) in the same step (one turn), stopping on the tile before anything else (an item, a door, a monster, the stairs, a torch or a Gem), except that a dash with a tile left ends on the item its card is heading for, taking it (scaled by an Effective or Dampen badge as usual; with a Skip badge it stops before the item, which Skip rolls for on its own step), and a dash with a tile left goes on into the monster its card is heading for, so the fight begins that same turn (with Skip it stops before the monster, as before an item); faint echoes of the hero appear on each tile it dashed off, and on the empty tile it landed on, one after another, and fade in the same order within half a second.
Level n costs 250 × n × 2^(n−1) Gold and takes 1.75 × n × 1.2^(n−1) hours (250 Gold and 1.75 hours first; about 105 billion Gold and 145 days at level 25).
A dashed turn regains HP by Regen once, on its first step, not on the tiles it dashes across.
**Dash Combo** (1 Breakthrough, down and left of Dash) rewards chaining fights.
A dash that lands beside an enemy, followed by a fight on the next turn, starts a combo at 1, and so does a dash that goes on into its fight that same turn.
Each fight in the combo strikes with +20% ATK per Combo (+20% at 1, +40% at 2), a factor of its own, up to +1000% at Combo 50.
A fight begun within two turns of the last one (right away, or after one step or dash) raises the Combo by 1, and it carries across floors; the Combo goes on rising past 50, though the ATK doesn't.
Two turns without a fight end it, and a run's end does too.
Only a dash starts a combo; a dash on a combo's last turn that lands beside an enemy starts a new one at 1.
While the Combo is 1 or more, the sword and **x Combo** show under the currencies in the run.
It counts only in the fight itself: Damage Visual, the inspect panel and the hand's plans leave it out, so a chained fight can end better than its label says, and can get past a DEF they call impervious.
Arrows and enemy shots don't count it.
**Dash Regen** (1 Breakthrough, below End Rush, above Dash Badge) opens the Archives' **Dash Regen** research: each of its 35 levels lets one more of a dash's first dashed tiles regain HP by Regen too.
It costs the same in all as Dash, about 201 billion Gold and 697 days, spread more gently: level n takes n × 1.6^(n−1) shares of the Gold and n × 1.12^(n−1) shares of the time (about 260 Gold and 1.4 hours first, 79 billion Gold and 97 days at level 35), so each level after the first is cheaper and quicker than Dash's.

## More controls

Instant Combat likewise adds **Animate fights** (see [Fights](fights.md#how-a-fight-plays-out)).
Once Auto-Climb is owned, the Settings page's Visuals menu adds **Path Line** (off at first: in a run, the golden line to the next target along the path of the card the hand chooses itself, as a pressed card's always shows; see [The hand](hand-and-cards.md#pressing-a-card)).
The **Toggles** button opens a menu of what the board shows during a run, each turned off on its own (what each pays is paid all the same), in sections you can fold away:
**Fights**: **Fight damage numbers** (the damage, shroud, thorns and Lifesteal numbers each strike raises), **Enemy HP bars** (the bar over an enemy as it is struck) and **Damage on enemies** (once Damage Visual is claimed; see [Towers](towers-areas-goals.md)).
**Debuffs**: **Venom Debuffs** and **Snare Debuffs** (once Tower VIII or Tower IX is open; see [Fights](fights.md)).
**Loot**: **ATK changes**, **DEF changes** and **HP changes** (a shard or potion picked up, a siphon, max HP raised, a heal), **Keys found**, **Door payments** (the keys and HP a door takes), **Gold found**, **Silver found**, **XP gained** (a badge's XP), **Gold combo** (Goldback's "×N Gold" as it grows) and **Item amounts** (once Damage Visual is claimed).
Below them, the **Arcana** and **Familiars** sections, closed until you open them, hold their own toggles ([Arcana](arcana.md), [Familiars](familiars.md)).
Materials, Lore, Gems and Free Training's levels always show.
The **Dev** menu near the bottom holds the Developer Sprites Lab and the **Dev Mode** toggle, which shows the testing tools under it while it is on, and turning it off turns them off; it grants nothing itself.
Its first, **Unlimited currency**, is the Dev mode these pages speak of: it fills the purse and shows it as ∞, and lets the hero walk by hand inside a run, but unlocks nothing.
**Free purchases** is a lighter tool for testing: it unlocks nothing, but every purchase (skills, Training, provisions, research and archivists) goes through whatever you have and costs nothing, and research completes the moment it starts.
**Access to Everything** lets you see everything without changing your progress, only while it is on: every tower, Warp to any Goals checkpoint, every UI and Game theme, every page and tab, every skill tree with its hidden skills, locked Archives research, every provision (those not unlocked marked Locked), every rarity's powers on each card, every Training row (those you can't train yet shown Locked, on the Training page and in a climb's Training groups), every Settings row and every Proving Grounds boss.
It owns and unlocks nothing: a climb in a tower not yet opened, or warped to a checkpoint not earned, is a preview that raises no record, pays no floor milestone and masters no area, and a Proving Grounds attempt you couldn't otherwise make (below level 10, or with no key) spends no key and records nothing.
Turning it off takes the forest back to your highest tower and the themes you don't own back to Classic.
Under them, **Export profile** downloads a text file (JSON, in sections: profile, settings, currencies, deck, upgrades, training, research, premium, gear, towers, goals, online) of everything kept between runs, headed by its save version; a run in progress and a Proving Grounds attempt aren't in it.
**Import profile** loads such a file over the whole profile, after a confirm: both current runs end, and anything the file leaves out starts afresh.
In the forest **Enter**, an arrow going into an arch, stands under Goals beside the tower's number: one press walks the hero to the entrance, and the run begins as the hero steps onto it.
Reaching the entrance's steps, the hero walks in: a turn later it steps up into the dark of the arch (or the cave's mouth), a turn after that it is gone inside, and the view closes in on that spot for a second, until it fills the board, before the first floor shows.
With Reduce Motion or Instant transitions, the floor shows as soon as the hero is gone.
Nothing else moves while the hero walks in.
Inside a run the button under Settings plays and pauses the hand.
