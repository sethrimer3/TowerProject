# Tower Delve

An incremental dungeon RPG: the player climbs the Tower's puzzle floors and delves an endless labyrinth, earning lasting upgrades between runs.

## Language

### Tower clears

**Area**:
The ten floors of a Tower section, from its first floor to the checkpoint floor that ends it (floors 1 to 10, 11 to 20 …). Judged as the hero climbs onto the next area's first floor.
_Avoid_: zone, floor range

**Mastered area**:
An area climbed in one run without taking fight damage (a Heart Door's toll doesn't count). Mastering an area that ends at a checkpoint lets runs warp to that checkpoint, once Warp is owned.
_Avoid_: gold clear, perfect area

**Cleared area**:
An area whose every floor the hero left with no enemy on it; pays its floors' Inspiration again, on the milestone schedule.
_Avoid_: silver clear, cleared floor

**Area chest**:
A chest set in front of the hero on the first floor of the next area for each area reward just earned: gold for mastered, silver for cleared. The reward is already paid; opening it only shows it.
_Avoid_: clear chest, reward chest

**Crate**:
A pickup on open floor, two to four a floor from floor 6, which opens for Food when stepped on; the only crates on the board (scenery has barrels).
A Proving Grounds arena's edge crates are crates too: their Food is the attempt's, and what the CRATE card's powers find is the player's to keep.
_Avoid_: box, barrel

**Food**:
A run currency taken from crates and kept like keys, gone when the run ends.
_Avoid_: rations, supplies

**Charge cap**:
The most Charged Shot multiplies an arrow's ATK by: ×3, raised by Charge Shot Limit research to ×10.
_Avoid_: charge limit, max charge

**Area ledger**:
The lifetime record, by tower, of the areas mastered and cleared, so each pays exactly once however the run is revived, reloaded or replaced.
_Avoid_: tower log, reward log

### The player

**Player profile**:
The player's lifetime record, shown in the Settings page's Stats: when the profile was made, each currency ever earned (spending never lowers it), the Tower floors climbed, the Training levels gained, the research levels completed, and the Gold spent on each (less what came back). Erasing all progress starts a new one.
_Avoid_: account, statistics save

**DEVLOG**:
The list of every change to the game, newest first, one short line each beside the day it shipped, opened from the Settings page.
_Avoid_: changelog, patch notes, release notes

**Profile file**:
A text file of everything the player keeps between runs (no run in progress), in named sections, which the Settings page's Dev Mode section exports and imports to replace the whole profile.
_Avoid_: backup, save file (the stored save also holds the runs)

**Run Notes**:
A run's trivia, kept as it plays: the tower and floor reached, its real time, steps, kills, keys and doors by kind, chests, and what it found (Gold, Silver, Inspiration or Breakthrough, materials and other loot). Note Taking research opens them, from the floor number during a run or the run's end dialog, and they copy as text.
_Avoid_: run stats, run log

**Cinematic mode**:
Inside a run, the board alone on the screen, every control, stat and menu hidden, the hero playing on. A setting allows it; a pinch in (or two idle minutes, dimming the board) enters it, and a pinch out, three quick taps or the gear a tap shows leaves it. Never saved.
_Avoid_: fullscreen, zen mode, screensaver

**Ambience**:
The long loops playing under the sound effects where the hero is: the forest's wind and wind chimes, the Blacksmith's forge, and the lake's water and meditative music. Each is a bed.
_Avoid_: background music, soundscape

### Gems

**Gem Card**:
The Breakthrough skill that adds the GEM card to the deck. The card heads for Gems lying on the floor, gains XP only from Gems collected, and its tree's upgrades count while either hand holds it.

**Golden Gem**:
A Gem that appeared golden (the Gem card's Golden Gem chance), worth 5 Gems and 5 card XP.

**Stellar Gem**:
A Golden Gem that turned stellar (the Gem card's Stellar Gem Chance), worth 25 Gems and 25 card XP, twinkling where it lies.

**Gem Bank**:
The rewards the Gem button holds unclaimed, one more banked each cooldown until it is full; a claim takes them all and never resets the time tallied toward the next.
_Avoid_: stack, stockpile

### Equipment

**Equipment**:
The pieces a hero wears, one per open category, opened by claiming Tower II's floor 60 Goal.
Helmet, Shield, Chestplate, Sword and Boots start open; Gloves, Cape, Belt and Amulet await later unlocks.
Kept in one shared inventory between runs.
_Avoid_: gear (the Gear page and its provisions), items (pickups on the board)

**Loadout** (equipment):
The pieces one mode's hero wears; the Tower and the Delve each have their own, drawn from the shared inventory.
_Avoid_: build, set

**Standard piece**:
One of a category's plain pieces (three in each starting category), held by Equipment Chests, crafted, or brought by a Gem pull's Common to Rare.
_Avoid_: common item (Common is a rarity)

**Unique piece**:
One of a category's three named pieces with a power of its own, from a Gem pull's Epic or Legendary only.
_Avoid_: legendary, artifact

**Power**:
What a Unique piece does beyond its main effect and substats, stronger at each rarity from Epic up.
_Avoid_: ability, perk

**Marked for death**:
An enemy Soul Reaper has marked: the hero's first strike or arrow destroys it.

**Retribution**:
Mirror Vault's store of the damage the hero has taken, multiplied, struck back after a fight's first strike or an arrow.

**Upgrade material**:
One of four shared equipment resources, an ore for each element: Fire Ore, Earth Ore, Air Ore and Water Ore, held by Supply Chests and returned by dismantling.
Ore is spent only at the Forge, smelted into **Bars**: a piece's recipe uses one, two or all four elements, and leveling, crafting and Refinement go by the same inputs in bars. Salvage returns ore.
_Avoid_: crafting material, monster part

**Bar**:
An element's ore smelted at the **Forge**: Fire Bar, Water Bar, Air Bar and Earth Bar, the currency leveling a piece pays, a tenth of the ore its level would have cost (at least one).
_Avoid_: ingot (the Catacombs' own currency)

**Forge**:
The Gear page's tab between Provisions and Equipment, open with Equipment, where ore is smelted into **Bars**: each **order** pays its ore as it is queued, waits in the furnace's queue and smelts on the wall clock, whether the app is open or not.
_Avoid_: smelter, furnace (the furnace is the Forge's machine, named only by its upgrades)

**Forge Level**:
How far the Forge has been built up, from 1 to 40, bought with Brass **Ingots**: each level adds a **worker**, one more order smelting at once.
Some Forge Upgrades will need a minimum Forge Level.
_Avoid_: furnace level, tier

**Forge Upgrade**:
A permanent Forge bonus bought a level at a time on the Forge tab, each with a level cap that later unlocks may raise to its most, each revealed by a Goal or by an earlier upgrade's level and shown as "???" until then: the Mana Forge, Forge Work Queue Capacity, Mana Production, Forge Mana Capacity, the four Ore Auto-Queues and Equipment Rarity Cap so far.
The code calls them furnace upgrades.
_Avoid_: Furnace Upgrade (its old name), forge skill, forge research

**Ore Auto-Queue**:
A one-level Forge Upgrade for each element that opens its row's **Auto**, which queues that ore's orders by itself while the slots and the ore last.
_Avoid_: auto-smelt

**Equipment Rarity Cap**:
The Forge Upgrade, revealed by the Catacombs, whose eight levels each let a **Merge** reach one rarity or Star higher: Legendary at 1, Mythic at 2, Ancestral at 3, then each Ancestral Star.
_Avoid_: rarity limit, reforge cap

**Mana Crystal**:
A currency the Forge converts from Mana and Gems, one denomination a card rarity (Base to Mythic; Divine is planned).
Spent on a hand card in a Tower climb, it boosts the card's XP and its powers up to its rarity for a number of turns, kept across climbs.

**Mana**:
The Forge's own currency, shown as a blue star: once the **Mana Forge** stands, each **worker** not smelting makes 0.01 a second (more with Mana Production), counted together on each second of the wall clock, and in time away up to the offline limit.
The Forge holds at most its workers × 1000 × the Mana Capacity Multiplier (1, and 0.1 more for each level of Forge Mana Capacity); more is lost.
Mana pays Forge Upgrades and a **Merge** into Legendary or higher, or a Star.
_Avoid_: magic, energy, MP

**Mana Forge**:
The first Forge Upgrade, revealed by Tower IV's floor 20 Goal: 100 of each element's **Bars** and 10,000 Gold, bought once, which sets the idle workers making **Mana**.
_Avoid_: mana furnace

**Craft**:
Making a Common Standard piece by spending every upgrade material in its recipe.
_Avoid_: Reforge (raising rarity by consuming copies)

**Merge**:
Copies of a piece at one rarity becoming one of the next rarity (Uncommon or above; Common pieces never merge): three copies to make a Rare or an Epic, two and one more piece of the category to make a Legendary or a Mythic, two to make an Ancestral; the chosen target keeps its level. The Equipment screen calls it **Reforge** (Assemble before), and one into Legendary or higher, or a Star, also costs **Mana**.
_Avoid_: fuse, combine

**Dismantle**:
Breaking pieces into their upgrade material.
_Avoid_: salvage (used only for the amount returned, and in **Auto-salvage**: the player's toggle that dismantles Common chest pieces as they are found), destroy

**Pity**:
The count, per category and for pulls of all types apart, of Gem pulls since the last Epic or better; the 120th without one is an Epic Unique.

**Equipment Ticket**:
A currency that pays for one Gem pull in place of its Gems; opening Equipment gives ten, one of whose pulls is a sure Epic Unique.
_Avoid_: Ticket (the Tournament's entry), pull token

**Left out of draws**:
A Unique the player has removed from future Gem pulls (once a five-Star piece is owned; a piece's first five-Star copy does it at once), its share going to the rest.

**Star**:
A step past Ancestral, made by merging a Legendary copy into an Ancestral piece: each raises its level cap by 20 and its main effect by 4% of itself, up to five.
_Avoid_: ascension, awakening

**Main effect**:
The one bonus leveling a piece raises, set by its category: a Sword's ATK, a Shield's DEF, a Helmet's Arcanum Damage, Boots' Gold found, a Chestplate's max HP.
_Avoid_: base stat, intrinsic line (the per-piece lines it replaced)

**Efficiency** (Chestplate):
A worn Chestplate's second main effect: a percent the other worn pieces' main effects are raised by.

**Substat**:
A chosen bonus in one of a piece's slots, opened by its level, Uncommon to Ancestral but never rarer than the piece; its value comes from its rarity, never the piece's level.
Code and older docs call its slot an **effect slot**.
_Avoid_: affix, socket, prefix, suffix

**Refine**:
Paying to roll new candidates for an effect slot beside the effect it holds, which stays unless the player takes one.
_Avoid_: reroll (it never replaces on its own)

**Refinement**:
A slot's count of Refines, which only rises; its milestones guarantee a top-rarity candidate and earn Choices.
_Avoid_: pity (the Gem pulls' count)

**Choice**:
A Refinement milestone's reward: any substat of the slot's pool, at the piece's highest substat rarity, taken outright.

**Improve**:
Raising the effect a slot holds one rarity, up to the piece's own.

**Blacksmith**:
The forest building, standing once Equipment is open, that opens the Equipment screen.

### The climb

**Climb**:
A Tower run, one trip into the Tower from its forest, and its way through the floors, only ever up: a floor's stairs lead to the next, and a floor left behind is never returned to in the climb.
Player-facing text says climb (End Climb, Climb Notes), as do the descriptions of skills, research, training, cards and gear that apply in both modes; code and Delve-only text keep run, and the Delve's own words call its run a delve.
_Avoid_: ascent, descent, revisit

**Section**:
A run of ten Tower floors; the hero keeps every stat on entering it.
_Avoid_: stage, chapter

### Floor layout

**Gate**:
What it costs to pass from one part of a floor into the next: an enemy to fight or a door to open.
_Avoid_: barrier, lock (for enemies)

**Fork**:
Two or three lanes side by side leading into the same place, each costing about the same but in a different resource (HP against one kind of enemy or another, keys of a colour, full HP), so the player chooses what to spend rather than whether to pay.
_Avoid_: split path, branch (a branch is an optional side room)

**Stairs guard**:
What stands on the one tile in front of a floor's stairs: an enemy, a gold door, or nothing (a section's last floor puts its boss there).
_Avoid_: stairs gate (the gate is the stairs room's way in)

**Nook**:
A single tile cut into the wall beside a Delve corridor guard, reached only from the guard's tile, holding the guard's reward, so the way on passes it by and only a card that wants the reward fetches it.
_Avoid_: alcove, niche, side pocket (a pocket is a dead-end chamber)

**Lane**:
One way through a fork: one to three tiles of gates walked in order, sometimes with an item between them (a treasure, or a key that pays for the door after it).
_Avoid_: corridor, path

**Door run**:
Two or three of the same door in a row in one gate, each paid in turn: blue, red or Heart Doors placed by the door quota, or gold ones (Wooden or not) as a key sink, which the key supply plans one key for.
_Avoid_: double door, door chain

**Door quota**:
How many blue, red and Heart Doors a Tower floor holds, rolled from the door schedule for its tower and floor: none before each door's first floor, then a little more every ten floors. Only the door stage places them, so the schedule sets their number on every floor. A Delve area rolls one for each of its ten equivalent floors, from the schedule of the tower of its number. A door in a fork of k lanes counts 1/k toward it, since the hero opens one lane; each door of a door run counts.
_Avoid_: door rate (the rate is what the quota is rolled from), door budget

**Wooden Door**:
A door any one key opens (the cheapest held), or that a hero with no key breaks down by losing HP equal to its durability. DEF doesn't reduce that loss, and a hero who would fall can't break it. Common on early floors, fading as floors and towers rise.
_Avoid_: steel door (the door it replaced), breakable door

**Durability**:
The HP breaking a Wooden Door down takes: twice the ATK of the floor's normal enemy, so it grows with the floor and the tower.
_Avoid_: door HP, door strength

**Combined door**:
One door tile taking more than one thing: a key of each of two or three colours (Gold + Blue, Blue + Red, Triune), or a coloured door's keys and a Heart Door's drain to 1 HP (an Blue Heart Door). It counts toward the door quota of each colour, and of hearts, it takes.
_Avoid_: double door, multi-lock

**Enemy curve**:
How strong a normal, balanced enemy is on each floor of a tower or delve: HP and ATK set at a few anchor floors and grown smoothly between them, and DEF a share of ATK. Every enemy is that floor's curve times its strength and profile, so a boss placed on any floor takes that floor's value.
_Avoid_: power budget, enemy table, zone stats

**Normal enemy**:
The enemy a floor's or depth's enemy curve makes when it is neither weak, strong, elite nor a boss, and balanced, with every change the run makes to its enemies (the tower's or cave's factor, a tournament's raise, the Shrine boons). The HUD shows it under the floor; a Wooden Door's durability is measured against its ATK before the run's changes.
_Avoid_: average enemy, typical enemy

**Enemy strength**:
How hard the floor asked an enemy to be: weak, normal, strong or elite. Each strength multiplies its floor's enemy curve: strong enemies are the floor's own made tougher, elite ones come from the next zone (the Tower's curve ten floors on). The board shows it round the enemy (a dark red rim for normal, the same with one chevron pointing down for weak, bright red with one chevron for strong, bright red inside a gold rim with two chevrons for elite) and the inspect title and fight messages name weak, strong and elite (and a boss or Greater Boss) before the enemy's name.
_Avoid_: tier, rank, level

**Fast enemy**:
An enemy that strikes first in every fight, so it lands a blow even when the hero fells it in one strike. From the second tower and delve up, a share of the non-boss enemies are Fast (8% at first, growing with the floor and the tower), each striking with at least a share of the last tower's floor-100 enemy's ATK and paying 1 Gold more. Its name starts with "Fast" and its tile wears a fast-forward mark. FAST ENEMY's tree's First Strike may take its first strike away, so the hero strikes first.
_Avoid_: swift, quick, first strike enemy

**Ranged enemy**:
An enemy that shoots the hero from a distance, walls and doors no obstacle, without beginning a fight: the **tick** the hero comes within its reach (five sixths of the hero's Attack Range), then again each time its cooldown (10 turns, shorter further up) is ready. From the third tower and delve up, a share of the non-boss enemies are Ranged (a point under the Fast share), rolled apart from Fast, paying 1 Gold more. Its name starts with "Ranged" and its tile wears an arrow.
_Avoid_: archer enemy, shooter, sniper

**Flying enemy**:
An enemy that hovers over open floor: the hero walks under it and can't fight it, only shoot it with the Archer's arrows, and it shoots the hero as a **Ranged enemy** does (and pays as one). From the fifth tower and delve up, a share of the non-boss enemies fly (the Ranged share), never Fast, Ranged or Shielded as well. Its name starts with "Flying" and its tile wears a wing.
_Avoid_: flyer (in player-facing text), airborne enemy, bat

**Aggroed**:
Said of an enemy that closes in on the hero, a step along open floor each time it could shoot. A **Flying enemy** an arrow wounds becomes Aggroed.
_Avoid_: enraged, hunting, chasing

**Shielded enemy**:
An enemy that casts a **bubble** round itself: while it stands, the hero's strikes and arrows on every enemy within the bubble, itself included, do 60% less after DEF. From the fourth tower and delve up, a share of floors hold one (4% at first, growing with the floor and the tower), the non-boss enemy nearest the way up; alone in its bubble, it may bring standard enemies in front of it. The bubble's radius grows from a tile to three by floor 4,000. It pays 1 Gold more. Its name starts with "Shielded" and its bubble is a glowing green ring.
_Avoid_: shield enemy, guardian, aura

**Bubble**:
The circle round a Shielded enemy within which its guard cuts the hero's damage to enemies, measured from tile centre to tile centre.
_Avoid_: aura, shield radius, field

**Archer**:
The hero's class while the run's hand holds the **Archer card** (Tower III's floor 10 Goal adds it to the deck): the **tick** its arrow is ready, it shoots the closest enemy within its **Attack Range** (3 m, more with training) for one strike's damage, wounding it before any fight. **Attack Speed** sets how often (1 shot every 10 turns, more with training). **ATK / m** (training, Tower III's floor 50) multiplies an arrow's ATK by more for each **meter** to its target, and **Charged Shot** (research, floor 60) raises it for each turn a ready arrow waits unfired (ARCHER's tree's Charge Shot raises its percent, as its and RANGER's Shot Speed and Range raise Attack Speed and the arrows' Attack Range); **Multishot** (training, floor 70) gives a shot a chance to fire at several enemies in range at once, and **Rapid Fire** (training, floor 80) a chance to make its arrows come four times as fast for a few turns. Without the card no arrow flies and the Archer's training can't be raised with Silver in a run, though it trains between runs. The class's name, shown under the portrait, is the **class card** the hand holds (Archer, else Ranger, else Healer), Wayfarer or Pathfinder without one.
_Avoid_: ranger, bowman

**Meter**:
The unit distances are shown in on screen ("m"): one tile across. Attack Range and ATK / m are given in meters, as an arrow flies straight across; a Dash's and End Rush's reach stay in tiles, since they step along the grid.
_Avoid_: tiles (as a shown unit)

**Volley**:
A turn's shots inside a run, played out over the turn a **tick** at a time as the hero walks its step: each ready **Ranged enemy** or **Flying enemy** shoots the hero the tick it is within reach, closest first, after the **Archer**'s arrows of that tick; a shot lands the tick it fires, so an enemy an arrow fells shoots no more, and a shot that fells the hero ends the turn. Then each **Aggroed** enemy may step closer.
_Avoid_: barrage, salvo

**Tick**:
A hundredth of a turn, the moment within a turn a shot fires: cooldowns charge a tick at a time and start over from the tick their shot fired, and a shot fires the first tick its shooter is ready and its target in reach, partway through the hero's step perhaps.
_Avoid_: frame (a display frame is the screen's, not the turn's), sub-turn

**Wound**:
The HP the Archer's arrows have taken off an enemy that still stands; the enemy keeps it, so its fight starts that much shorter.
_Avoid_: damage taken, injury

**Enemy profile**:
Which of an enemy's stats lead: attack-heavy (more ATK, less DEF), balanced, or defense-heavy (more DEF, less ATK). Any strength may wear any profile; bosses are balanced. Each Tower zone gives the three profiles their legacy identities, with each tower starting one zone further along.

### Enemy species

An enemy's displayed identity in the default bestiary, chosen by its profile and highest-priority trait.
Its rank determines the version of the species' name and artwork.
_Avoid_: enemy type, class, archetype

**Enemy card**:
A trading card for one roster entry (a species at one rank, such as the Dread Vampire Bat): its art, real stats, trait rule and a line of lore. Shown in the Sprites Lab so far.

**Card tier**:
An enemy card's grade, F to SSS, raised by lifetime kills of its roster entry (10,000 takes D to C). Each tier is a metal, Stone up to Celestial, and higher tiers add sheen, twinkles and holographic foil.
_Avoid_: card rarity, card level

**Enemy schedule**:
How many enemies a floor should hold and the share of each strength and profile, by tower and floor: weak enemies fading, strong and elite ones coming earlier each tower and growing, balanced ones giving way to attack- and defense-heavy ones, and the count growing from the floor's **baseline** (what its patterns, gates and rooms place) to three times it by floor 6,000. Bosses stand outside it. The Delve follows the tower of its number by equivalent floor. It decides who stands on a floor; the enemy curve decides how strong each is.
_Avoid_: enemy budget, spawn rate, enemy quota

**Enemy trait**:
What an enemy may carry beyond its strength and profile, on its own roll: Fast, Ranged, Flying, Shielded, Armored, Assassin, Venomous and Ensnaring so far, with Piercing and Enraged among the candidates. One enemy may carry several.

**Armored enemy**:
An enemy with twice its DEF, from Tower VI and Delve VI on; never a boss or Greater Boss.

**Assassin**:
An enemy whose strikes in a fight may be critical, from Tower VII and Delve VII on; never a boss or Greater Boss.

**Venomous enemy**:
An enemy whose every hit on the hero, strike or shot, adds a venom stack, from Tower VIII and Delve VIII on; never a boss or Greater Boss.

**Venom stack**:
A debuff on the hero that cuts its Regen by a percent for a number of turns.
Stacks add up, so many can turn Regen into a loss each turn, which stops at 1 HP.

**Ensnaring enemy**:
An enemy whose every hit on the hero, strike or shot, may snare it, from Tower IX and Delve IX on; never a boss or Greater Boss.

**Snare**:
A debuff on the hero that takes a tile off its Dash for a number of turns.
Snares add up, down to no Dash at all; End Rush's own tiles stay.
_Avoid_: modifier, affix, enemy type (the profile and name already are)

### Fights

**Fight**:
What stepping into an enemy costs: rounds in which the hero strikes first and the enemy strikes back (a Fast enemy strikes once before the hero), until one of them falls. After every round the enemy's ATK rises by 1% (at least 1), so no DEF holds it off forever. How it ends is known before it starts, as the inspect panel shows.
_Avoid_: battle, combat round

**Strike**:
One attack in a fight: the hero's ATK less the enemy's DEF, or the enemy's ATK less the hero's DEF (never below zero).
_Avoid_: blow, hit (a hit is the damage one strike deals)

**Encounter**:
A fight being played out on the board, strike by strike, with its damage rising off whoever was struck and the HP it has cost so far shown in purple on the HP bar. The hero waits on the tile it came from, nothing counts until the fight is settled, and only then does the hero step onto the enemy's tile, or fall.
_Avoid_: combat animation, pending fight

**Summary round**:
A fight settled at once (Animate fights off, once Instant Combat is owned), shown afterwards as one strike each way: all the damage the hero dealt rising off the enemy and all it took rising off the hero. An enemy that falls shows nothing, since it plainly lost all its HP. A revival ends a round, and the next begins once the revival's fire is out.

**Fallen**:
The hero lost a fight: the run waits at 0 HP, the hand paused, until the player accepts defeat, which ends the run and returns to the forest.
_Avoid_: dead, game over

**Gain**:
A reward just picked up (an item's stats, keys, Gold, materials, a treasure chest's Gold), or what a door took (each key, or the HP a Heart Door drained to 1), shown rising from the tile it came from the moment it happens: as its sprite, or written out where it has none.
_Avoid_: popup, loot text

**Pickup Gold**:
The Gold every item a run takes off the floor pays (a potion, a shard, a key, a torch put out, a treasure chest or door opened, but no area reward chest): 1, but a key 1, 2 or 3 by its colour and a keyed door its colours added up (1 more if it also drains HP); Gold Bonus multiplies it as it does a kill's Gold and a treasure chest's.
_Avoid_: item Gold, floor Gold (that is Gold / Floor)

### The character

**Loadout**:
What the character starts a run with: ATK, DEF, max HP, shroud, Regen, keys and how many Phoenix Spark charges each run has. It comes from the baseline, the upgrades bought, the training bought and the equipped gear.
_Avoid_: base stats, starting stats

**Level**:
How much XP the character has gathered from kills over every run. A kill pays more for a stronger enemy and a higher floor, but each floor is worth a smaller share of a level than the one before. Each new level needs more XP than the last and earns training points; a level gives no stats by itself, nor changes what a training rank is worth.
_Avoid_: rank

**Training point**:
The currency each level earns (three a level), spent to buy ranks of training at once (a trainer can train them for Gold instead) in the character's stats (max HP, ATK, DEF, and the shroud once the Shroud skill is owned; Lifesteal once the Lifesteal skill is, Thorn Damage once Thorns is, Parry % once Parry is, Crit % and Crit x once Critical is, Armor Break once its skill is, Attack Range, Attack Speed and ATK / m once Tower III's floor 20, 30 and 50 Goals are claimed, Multishot Chance and Multishot Targets once its floor 70 Goal is, Rapid Fire Chance and Rapid Fire Duration once its floor 80 Goal is) and, with Recovery, Find Potion, Revive, Spare Change, Wishing Well, Wealthy, Loot, Free Training, Overheal, Enemy HP Level Skips and Enemy Combat Level Skips, in Potion %, Find Potion, Revive, Gold / Floor, Silver / Floor, Silver Bonus, Gold Bonus, the Free Offense, Defense and Utility Up rows and, with Overheal, Overheal, and with their skills, Enemy HP Level Skip and Enemy Combat Level Skip on the Training tab. A stat's ranks add up on its **rank curve**: each rank is worth more than the one before, whatever the character's level.
_Avoid_: skill point, stat point

**Trainer**:
Who trains a rank for Gold, over time, instead of training points, on each stat's own schedule (only ranks trainers finished raise its Gold and time). The Trainers skill hires the first, and each bought with Gems lets one more rank train at the same time.
_Avoid_: training slot, archivist (who does research)

**Training row**:
One thing training raises, bought by the rank with training points, a trainer's Gold, or a run's Silver. A **stat row** raises one of the character's stats (max HP, ATK, DEF …); a **value row** raises an amount of its own (a chance, a multiplier, a reach, the Gold a floor pays), from a base, and counts only once the skill it needs is owned.
_Avoid_: stat (for a value row), upgrade

**Time credit**:
Training time given back to a stat when its trainer's rank is stopped (by hand, or by buying the rank with training points): that stat's next ranks trainers train start that far along, until it is used up. Each stat keeps its own.
_Avoid_: banked time, refund time

**Time bank**:
Training time a Gem reset returns: all the time spent on the reset stat (its trainers' ranks, a rank in training, and its time credit). Any stat's next ranks trainers train use it, after that stat's own time credit, until it is used up.
_Avoid_: common credit, time pool

**Enemy Level Skip**:
A floor new to the run on which enemies' stats don't rise, of one of two kinds rolled apart: HP, or Combat (ATK and DEF). After N skips of a kind, enemies have those stats as N floors lower. Below a 10% chance, the chance adds up floor by floor and a skip comes by itself at 100%.
_Avoid_: floor skip (Skip on STAIRS climbs past a floor; this leaves the floor to play)

**Limit Break**:
One of ten Inspiration skills in a chain under Torch, 50 Inspiration each, each raising by 500 the most levels ATK, DEF, max HP, Regen and the shroud train to (the shroud by the first eight only): 1,000 levels without one, 6,000 with all ten (5,000 for the shroud).
_Avoid_: level cap upgrade, prestige

**Training boost**:
An hour of ranks in training going twice as fast, claimed from the Training tab (by an ad, to come), up to four hours banked.
_Avoid_: speedup, double time

**Revival**:
The hero rising at full HP from a strike that would have felled it, by the Revive skill's chance (0.5%, more with Revive training); the fight goes on.
_Avoid_: resurrection, second life

**Angel Wings**:
The **Healer** card's Uncommon power, whose charge, once a run (or once each Heavenly Mercy recharge) while either hand holds it, raises the hero with a share of its max HP from a strike or shot that would fell it and that Revive and a **Luck Potion** didn't save.

**Class card**:
A card that never moves the hero (Archer, Ranger, Healer, Paladin, Barbarian, Rogue, Merchant): its powers work while either hand holds it, it names the hero's class, and inside a run it has a **Tap**.

**Tap**:
A class card's special effect, set off by tapping the card inside a run (or a Proving Grounds attempt with cards), for a cost (an Elixir or Food): the Healer's Luck Potion, the Ranger's Recover, the Archer's Charged Quiver, the Merchant's, Rogue's and Barbarian's siphons (GK, BK and RK Siphon, a key for Food) and the Paladin's Consecrate. It gives the card XP and takes no turn.

**Luck Potion**:
The Healer's Tap: for its turns, a hit that would defeat the hero leaves it at 1 HP.

**Miracle**:
A charge the Paladin card gives (more with its Courage Aura and Devotion) that shrugs off one hit that would defeat the hero, after Revive and a Luck Potion. Spent charges recharge one after another over turns; Consecrate, the Paladin's Tap, speeds the one recharging.
_Avoid_: shield (the equipment slot), save

**Battle Trance**:
The Barbarian card's rare power: once a run (again after Pact's floors), a hit that would defeat the hero, and that a Miracle didn't, leaves it unharmed and invincible for its turns, its ATK multiplied.

**Berserker**:
The Barbarian card's uncommon power: ATK rises by a share of the damage enemies have dealt the hero in the run, counted before DEF, the shroud and shields, up to a cap times ATK (raised by Funeral Pyre for a few turns after Angel Wings).

**Smite Evil**:
The Paladin card's common power: every few turns, random enemies on the hero's floor, never a boss, fall at once and pay as kills. Not Avenging Angel's **Smite**.

**Buff** (of an enemy):
A trait that makes an enemy more than an ordinary one of its strength: Fast, Ranged, Flying, Shielded, Armored, Assassin, Venomous, Ensnaring. Aggroed is a state, not a buff. The Ranger's powers pay and strike harder for them.

**Smite**:
Avenging Angel's stroke as Angel Wings raises the hero: every enemy left on the floor of a rank its research has learned falls at once and pays as a kill.

**Percent potion**:
The striped potion drawn blue (a regular potion is red): it restores a regular potion's HP plus a share of max HP (1% with the Recovery skill, more with Potion % training). With Recovery owned, each potion a run finds may be one, by a chance fixed when the run goes inside (2%, more with Find Potion training, up to 20%); otherwise each is a regular potion.

**Overheal**:
HP held above max HP, which the Overheal skill allows: potions, the smelts and badge heals may heal up to the **Overheal ceiling**, max HP times the Overheal training row's value (×1 to ×16.5); other heals stop at max HP and never lower HP above it. The HUD shows it as a blue bar over the full red HP bar.
_Avoid_: overhealth, shield HP

**Lifesteal**:
The share of the damage each of the hero's strikes deals to an enemy that is restored to the hero as HP (up to max HP, or above it with ENEMY's Lifesteal Overheal and, against their enemies, the enemy cards' trees'), as the strike lands and before the enemy's reply. It starts at 0% and Lifesteal training raises it by 0.1% for the first rank, each later rank adding 0.001% less, to 4.84% at 80 ranks. Fight forecasts and Damage Visual count it.

**Thorns**:
What each enemy strike the hero lives through costs the enemy: a share of its max HP (1% a Thorn Damage rank, half against a boss or Greater Boss), which DEF doesn't reduce. A fight thorns end is no Instakill.
_Avoid_: reflect, recoil

**Parry**:
An enemy strike turned partly aside: once the hero has any Parry %, every enemy strike is parried, the damage it does after DEF cut by Parry % (trained and researched, at most 98%) before the shroud and Lifesteal's heals. Parries are certain, so every prediction counts them.
_Avoid_: dodge, block (the shroud blocks)

**Piercing**:
A share of the defender's DEF a strike ignores. The hero's comes from equipment (at most 50%); as an enemy trait it would ignore a share of the hero's DEF, the same effect turned against the hero, so both keep the one name.
_Avoid_: penetration, armor break, sunder

**Shroud**:
The damage a hero's shroud blocks in each fight: the enemy's strikes, after DEF, wear it away before any HP is lost, and it is whole again when the next fight starts. The Shroud skill gives the first point; Shroud training adds more.
_Avoid_: shield (the equipment slot), barrier

**GK Siphon**:
The Merchant card's Tap: 1 Food for a gold key. **BK Siphon** (the Rogue's, 2 Food for a blue key) and **RK Siphon** (the Barbarian's, 4 Food for a red key) are its twins; the three are the **siphons**.
_Avoid_: drain

**Key trade**:
A card that moves nowhere and trades keys it holds for something else: the traders **GK -> BK** (3 gold keys for a blue key) and **BK -> RK** (3 blue keys for a red key), and the **smelts**, **Smelt GK**, **Smelt BK** and **Smelt RK** (a gold, blue or red key for 10%, 30% or 90% of max HP, healing past max HP up to the Overheal ceiling, only while the whole heal fits under it). Skipped while it can't pay.

**Regen**:
The HP a hero regains with every step taken in a run, after whatever the step did, up to max HP. A Dash turn counts as one step, but for the first dashed tiles Dash Regen research lets regain HP too. The Regen skill opens Regen training, which gives it.
_Avoid_: regeneration, healing (a potion's)

**Provision**:
An item bought with Gold on the Gear page and kept for good: each one owned is a use every run carries (a heal, a boost, a Bomb) or, for the Gold Key, a gold key every 100 floors of a run; the next of its kind costs more. Each is opened by its own skill, none from the start.
_Avoid_: consumable, buff

### Progress

**Shrine**:
What grants a Tower run its boons, once Unlock Shrines is researched: one every so many floors reached (200 for the first twenty, then 250, 300 and 350, less research and boons). Not in the Delve.
_Avoid_: altar, perk shrine

**Boon**:
A bonus a Tower run picks at a shrine, lasting the rest of the run: a standard boon (several copies a run, strengthened by Standard Boon Bonus), a trade-off (once a run, a benefit at a cost), the spell boon that lends an arcanum, or an augment boon.
_Avoid_: perk, blessing

**Augment boon**:
A boon that strengthens one arcanum for the rest of the climb, offered once a run while the run holds that arcanum, bought or lent. Its rows are green.
_Avoid_: arcana boon, upgrade

**Offer**:
The boons a shrine lets the player choose one from: two, up to four with research; Auto Pick can choose instead.
_Avoid_: choice set, draft

**Equivalent floor**:
The one scale both modes' progress maps onto: a Tower floor counts as itself, and every ten Delve depth count as one. Loot tables are gated on it, and each new equivalent floor reached pays one of the mode's currency, up to 100; past that one every 10 to 1,000, one every 100 to 10,000, and none after.
_Avoid_: effective floor, tier

**Tier**:
One of the numbered towers (Tower I to IX), or of the delves' caves (Delve I to IX), that a run climbs. Claiming floor 100's checkpoint in a tower (once its boss is beaten) opens the next tower and the cave of the same number. Each has the same floors as the first with monsters stronger than the one before (×5 in Tower II, ×4 in III, ×3 after), pays more Gold, pays XP times the same factor as its monsters' stats, and keeps its own records, milestones and area rewards. Not to be confused with a monster's rank.
_Avoid_: new tower, prestige, world

**Inspiration**:
The Tower's currency: one for each floor completed beyond the highest completed before (paid as the hero climbs its stairs onto the floor above) and 10 for each area cleared, spent on upgrades in the skill trees.
_Avoid_: shards

**Hidden skill**:
A skill-tree node not yet revealed: it isn't drawn, can't be read or bought, and the line to it from the skill above fades away.
Another skill reveals it, and with it everything under it (Trainers reveals the Inspiration tree's paths after it; Quest for Knowledge, a Breakthrough skill, the Archives and the rest of the tree).
_Avoid_: locked skill (a locked skill shows, waiting on its requirements), secret skill

**Boss**:
The monster guarding the way up at the end of every ten floors: in front of the stairs on the Tower's 10th, 20th, … floors, and below each Delve milestone gate. It has several times a normal monster's HP and hits harder than any other monster on its floor, and must be beaten to climb on.
_Avoid_: area boss, guardian

**Greater Boss**:
The Tower floor's secret monster: once every torch on a floor is put out, it appears on the open floor nearest the stairs, once a floor each run. It has twice a boss's HP, ATK and DEF and pays twice a boss's rewards, but guards nothing.
_Avoid_: super boss, secret boss

**Spawned enemy**:
A monster that appears on a floor during a run rather than being made with it, like the Greater Boss. It pays its own rewards even on a tile where a monster already fell.
_Avoid_: summon, added enemy

**Level-up Boost**:
Gold ×3 for 10 minutes of play from each level the hero reaches inside a run, a further level starting the time over; it ends with the run. A run boost.
_Avoid_: level bonus, XP boost

**Golden Scarab**:
A find that turns up on a floor every 15 minutes of real time (less with Golden Scarab Cooldown research), out of the hero's way; claimed by walking onto it or tapping it, it starts a boost.
_Avoid_: beetle, bug

**Stellar Scarab**:
A rarer Golden Scarab (the SCARAB card's Stellar Scarab chance) that also drops a Stellar Gem when claimed.
_Avoid_: star scarab, lootbug

**Boost**:
A temporary speed-up of progress, never of the hero's strength: a Golden Scarab's (Gold, XP, Card XP, Research Speed, Training Speed, Game Speed, End Rush, Equipment Drops, Gem Bank Refill, Rubies, Lore), shown with the Level-up Boost and the Gold ad's in the boost table. More of a boost running adds its time. Research Speed, Training Speed and Gem Bank Refill count down in real time; the rest are run boosts.
_Avoid_: buff, power-up

**Run boost**:
A boost whose time counts down only while a run plays (the app open and in view, inside a run, the hand playing or a fight playing out): the Gold ad's boost, the Level-up Boost and every Golden Scarab boost but Research Speed, Training Speed and Gem Bank Refill. Time that doesn't count is held, never lost.
_Avoid_: paused boost, frozen boost

**Gold multiplier**:
A factor on every Gold banked: the tower's, the Gold ad's boost or Ad-Disable (one slot), the Ad Reward while it runs, the Level-up Boost while it lasts, a Golden Scarab's Gold boost while it runs, each coin pack, the Event Collection, the Gold Bonus relics, the equipment's Gold found and the run's Gold boons. The player sees them together as *All Gold Bonuses*; Gold Bonus training is none of them, since it raises only a kill's, a chest's, an item's and a floor's Gold.
_Avoid_: Gold bonus (the Training row)

**Silver**:
The currency of a single run: each monster beaten pays some, more on higher floors and for stronger monsters (and each new floor, with Wishing Well), and it is spent only inside that run, on run training. It is gone when the run ends.
_Avoid_: coins, run gold

**Run training**:
Training levels bought with Silver inside a run, on top of the hero's own, lasting only for that run. Opened by the Inspiration skill On the Job.
_Avoid_: drills, run upgrades, temporary training

**Auto-Train**:
Run training bought by itself as each floor begins, the cheapest next level first, from the rows and Training groups the player has switched on, until the Silver runs short. Opened by the Breakthrough skill of that name.
_Avoid_: auto-buy, auto-upgrade

**Free level**:
A level of run training given for nothing on a floor passed, by a Free Upgrade row (opened by the Inspiration skill Free Training): it costs no Silver but counts as bought, so the row's next Silver level costs a step more.
_Avoid_: bonus level, free upgrade

**Buy Quantity**:
How many Training ranks one press buys, with training points or with Silver in a run: x1, then x5, x10, x100 and Max (as many as what is held pays for) as its research opens them.
_Avoid_: bulk buy, multiplier

**Checkpoint**:
A Tower floor every ten (10, 20, … 100) on the Goals screen, each tower with its own. Completing it (climbing its stairs to the floor above) lets the player claim its reward, and its premium reward too with the Premium Pass for its set of three towers. Claims last between runs.
_Avoid_: milestone (the currency paid per floor completed), section

**Floor completed**:
A Tower floor whose stairs the hero has climbed, reaching the floor above. A tower's highest floor completed is 0 until its first floor is; the Goals screen and Inspiration both count floors completed.
_Avoid_: floor reached (for progress), height

**Warp**:
Beginning a new Tower run at once on the floor just above a checkpoint already completed, from the Goals screen, once that checkpoint's area and every one below it in the tower are mastered. Unlocked by claiming Tower I's floor 40 checkpoint; entering the tower from the forest always starts on floor 1.
_Avoid_: teleport, starting floor

**Route preview**:
The route to a tapped tile drawn on the board, with a Route totals box of what happens along it (HP lost, keys spent, items picked up). Switched off for now: a tap inside a run only highlights and inspects the tile.
_Avoid_: path preview

**Damage Prediction**:
The line a monster's inspect panel adds in a run once Tower I's floor 10 checkpoint is claimed: the HP the fight would cost and whether the hero survives it (Survivable, Harmless when it costs no HP, LETHAL, or Instakill when the hero's first strike fells it).
_Avoid_: combat preview

**Damage Visual**:
The cost of each fight drawn in the lower-left corner of every monster on the board, without inspecting it, once Tower I's floor 50 checkpoint is claimed: the HP Damage Prediction would show, shortened (1.2K), red when lethal (∞ when the hero can't hurt it), a gray 0 for an Instakill, a white 0 when the monster strikes but costs no HP, gold otherwise.
Items wear what they give, rounded down: a potion's HP in blue, a shard's ATK or DEF in white, a treasure chest's Gold in yellow, a crate's Food (to a tenth) in the apple's red.
_Avoid_: damage numbers, damage overlay

**Relative Damage Color**:
Tower II's floor 10 checkpoint unlock: Damage Visual's numbers coloured by the share of the hero's current HP each fight would cost, sliding from bright green below 1% through yellow at 10% and orange at 25% to red at 50% or more (an Instakill stays gray, a lethal fight red).
_Avoid_: damage gradient

**Critical hit**:
A hero strike whose damage past the enemy's DEF is multiplied by the **critical factor** (Crit x training and research, ×1.2 to start), so a crit never gets ATK past a DEF it can't pass. Each strike is critical with the **critical chance** (Crit % training and research, Critical skill): a fixed roll per run, floor, tile and strike, so taking a fight back and fighting it again lands the same crits. At 100% or more that many applications are certain and the rest rolls for one more; applications add to the strike's damage ((ATK − DEF) × (1 + n × (factor − 1))). Fights are forecast by expected damage: the damage line shows the mean and, in the inspect panel, the range 90% of fights fall in and the chance to survive; Survivable and LETHAL stay certain (worst and best case).
Predictions count critical strikes only once the Critical Prediction skill is owned; before it they show the fight without crits.

**Super Critical hit**:
A critical hit that rolls again and lands: its critical multiplier is multiplied by the **Super Critical factor** (SCrit x training and research).
The roll's chance is the **Super Critical chance** (SCrit % training and research, Super Critical skill).
Fights, arrows and Bombs can all land one.

**Aether Shield**:
A pool of **Shield HP** the hero carries once the Shield skill is owned, a percent of its max HP, taking enemy strikes and shots after the shroud and before HP.
It lasts from fight to fight, unlike the shroud, and when spent it **regrows**: after a count of turns it reforms full.
Not a **Shielded** enemy's bubble, the Equipment category Shield, or the DEF stat's shield icon.

**Armor Break**:
Each of the hero's hits, in a fight or from an arrow, first takes a share of the enemy's original DEF off it (Armor Break training and skill), whether or not it then does damage.
DEF can go below 0, where hits deal that much extra damage.
_Avoid_: DEF shred, armor pen
_Avoid_: crit strike, lucky hit

**Instakill**:
A fight the hero's first strike wins, so the monster never strikes back.
_Avoid_: one-shot

**Combat Forecast**:
The line a monster's inspect panel adds in a run once Tower I's floor 20 checkpoint is claimed: how many of the hero's hits defeat it, or Instakill for one.
_Avoid_: hit count, kill preview

**Attack Lore**:
The line a monster's inspect panel adds in a run once Tower I's floor 30 checkpoint is claimed: the fewest whole points of ATK more that would defeat it in one hit fewer.
_Avoid_: attack breakpoint

**Premium Pass**:
A one-time purchase that opens the premium checkpoint rewards in one set of three towers (I–III, IV–VI or VII–IX).
_Avoid_: battle pass, season pass

**VIP Points**:
A currency every real-money Shop purchase pays, a fixed amount for its price (16 for each dollar of its base price, whatever currency the store charges), kept for good, Erase All included. Shown as a brass crown, to a Champion only; nothing spends them: the total earned sets the Champion tier.
_Avoid_: loyalty points, VIP level

**Champion**:
A player who owns the Champion's Bundle, the Shop's top One-Time Offer (bought after Permanent Ad-Disable and the Special Gold Bundle): Champion Status gives its own perks and opens the Champion's Club.
_Avoid_: founder, VIP

**Champion's Club**:
The Shop's list of Champion tiers and what each gives, opened from the Champion Status banner.
_Avoid_: Founders Lounge, VIP club

**Champion tier**:
How far a Champion's VIP Points earned in all reach: the Base Tier with the bundle, Tiers 1 to 13 at set points, then one every 9,600. Each tier's bonus grows with every tier past it, up to its cap.
_Avoid_: VIP level, star rank

**Daily Training Points**:
A Champion's Training Points, claimed once each Shop day on the Training page, sometimes multiplied by the Champion tiers' chances.
_Avoid_: daily bonus

**One Piece Ticket**:
A ticket each Champion tier from 14 gives, claimed in the Champion's Club and redeemed on the Equipment page for a five-Star Unique of the player's choice.
_Avoid_: legendary ticket, free piece

**Offline Gems**:
A Champion's Gems for time away: a share of what the Recent Floors per Minute would have found.
_Avoid_: idle Gems

**Premium Offer**:
One of the Shop's one-time real-money offers shown one at a time, in order, under Premium Offers: each grants a perk (an archivist slot, a trainer, Gems) and a unique legendary relic. Once all are bought, the section thanks the player instead.
_Avoid_: premium pack, Value Pack (the Gold bundles are One-Time Offers)

**Breakthrough**:
The currency of new limits: one point for each Tower Goal reward claimed (a premium reward pays none), spent in the Breakthrough tree and the trees it opens. Also the Inspiration skill that opens that tree.
_Avoid_: courage, essence

**Combo**:
The count of fights chained by Dash Combo, begun by a dash that lands beside an enemy and raised by each fight within two turns of the last; each fight strikes with more ATK for it.
_Avoid_: streak, chain counter

**Archives**:
Research that lasts between runs, paid in Gold and real time, unlocked by the Archives skill.
_Avoid_: lab, research tree

**Research**:
One project in the Archives, researched a level at a time; each completed level changes the game for good, and the levels add up.
_Avoid_: tech, study

**Archivist**:
One research slot: it works on one research level at a time, and optionally auto-continues to the next. Its research can be rushed: completed at once for Gems (not the hand's Dash).
_Avoid_: lab slot, researcher

**Rush efficiency**:
How much cheaper rushing gets for good: 1.5% for each item maxed in its tab (a research project completed for the Archives' Rush, a Training stat at its most for finishing a rank), the Gems divided by 1 plus it and rounded up.
_Avoid_: rush discount

**Lore Fragment** (Lore):
A lasting currency, shown as a clay tablet, that only Greater Bosses drop (more on later towers); it buys Speed Ups. The Archives show it, and their Speed Up buttons, only once the player profile has earned some.
_Avoid_: Cell, Research Cell, energy, research points

**Speed Up**:
A while, bought with Lore, during which one archivist researches 1.5 to 4 times as fast; queued, it is bought again each time it ends while the Lore lasts. Not to be confused with Dash, which completes research at once for Gems.
_Avoid_: boost (the training boost), haste

**Research page**:
The page holding what grows with time: Training and, once that skill is owned, the Archives, a tab each. Inside a run it opens from the HUD with the run paused. Not to be confused with a single research project.
_Avoid_: lab page, training screen

### The hand

**Card**:
One way of moving the hero, toward one kind of target: the stairs, a potion, a door the hero holds the keys for, a key (of any colour, or of one), a monster, an ATK pickup, or a DEF pickup. A card can act when the hero can reach such a target on the current floor over open floor and items.
_Avoid_: skill (a skill is something the player uses), ability

**Card bonus**:
What a card gives for as long as the run's hand holds it, beside where it moves the hero, whichever card leads there: a key card's keys worth more and paying more Gold, the Chest card's chance of a Supply or Equipment Chest, an enemy card's ATK against and Gold from the enemies it heads for, or a door card's doors costing less (their keys, and the HP they drain or breaking them takes).
_Avoid_: perk, passive

**Supply Chest**:
A treasure chest that, through the Chest card's bonus, also holds Equipment upgrade materials (supplies) beside its Gold; marked by a light blue glow and one star, settled as its floor is made.

**Equipment Chest**:
A treasure chest that, through the Chest card's bonus, also holds a Standard piece of equipment, Common, Uncommon or Rare; marked by a purple glow and two stars, settled as its floor is made.

**Hand**:
The cards the player sets up before a run, in priority order, in four slots (five with Larger Hand, and more bought with Gems); it always holds the STAIRS card. Called the **Auto hand** beside the Manual hand. Inside a run the hand moves the hero, and the player can't: the first card that can act (or Card Group, as one) picks its closest target, and the hero follows the shortest path there a step at a time before the hand chooses again. The player can pause it. Each run keeps the hand as ordered when it went inside.
_Avoid_: loadout (what the character starts a run with)

**Manual hand**:
A second hand the Manual Hand skill opens, set up on the Deck page beside the Auto hand: one slot, more bought with Gems; never STAIRS, and never a card the Auto hand holds. A run holds its cards as it holds the hand's (their bonuses, badges and trees count), but the hand never plays them by itself: each acts only when the player presses it. A Proving Grounds attempt with cards holds it too.
_Avoid_: second hand, reserve

**Movement speed**:
How many steps a second the hand (and Automove in the forest) takes. The player sets it inside a run with the arrows beside play/pause, from 0 (paused) to 3; the Movement Speed +1 skill adds one, and Movement Speed research, which the Movement Speed skill opens, makes faster speeds available, up to 10; Shrine boons and equipment may add more, but nothing takes it past 15. A new hero starts at 2; the forest walks at least 3.
_Avoid_: Automove speed

**Dash**:
The hand's first step toward a new target carrying on along the path across empty floor in the same step, stopping on the tile before anything else. How many tiles it may cross comes from Dash research, once the Dash skill is owned, and adds up with End Rush research (on STAIRS only) and a Dash badge on the card.
_Avoid_: rush (the Archives' Gem button that completes research at once), sprint, leap

**Dash attack**:
A fight the hero steps into from the tile a Dash stopped on, the turn after it. ENEMY's Surprise Attack (and an enemy card's power's, against its enemies) may double the ATK of its first strike, and takes a Fast enemy's first strike away.

**Power Strike**:
ATK Up's legendary upgrade: an ATK shard taken may charge the hero's next fight, every strike of it dealing twice its ATK.

**Takedown** and **Tangle**:
A share of a boss's max HP (Takedown) or ATK (Tangle) taken as a fight with it begins, before the hero's first strike; Greater Takedown and Greater Tangle take a Greater Boss's, and Boss Enemy's tree's take both.

**Floor Environment**:
A rule a whole floor (in the Delve, an equivalent floor) may be given, at its own chance, rolled once for each floor; environments overlap, and a floor with none is a plain floor.

**Treasure Floor**:
A floor whose ATK and DEF shards and potions are all treasure chests, by Chest's upgrade, rolled once for each floor.

**Recent Gold per Hour** (RGPH):
The Gold the last ten Tower climbs found over the real time they took (less the time the app was closed), shown in the Stats dialog.
_Avoid_: gold rate, GPH

**Offline Gold**:
Gold paid on returning to the app for the time it was closed: the Recent Gold per Hour times the hours away, at most Offline Gold Duration, times Offline Gold Multiplier.
_Avoid_: idle gold, AFK gold

**Golden Floor**:
A Floor Environment, by Golden Floor Chance research and Aurum Bloom: all Gold and Silver found on it is multiplied by Golden Floor Multiplier, once for each find, and its ground (or, on a black or hueless Game theme, its walls) is gold.

**Stellar Floor**:
A Floor Environment, by Aurum Bloom: all Gold and Silver found on it is multiplied by 10, times a Golden Floor's multiplier on a floor that is both. Stars cycling through the rainbow pass over everything standing on it.

**Deck**:
All the player's cards: those in the hand and those waiting outside it. Also the page where the hand is ordered (with the Combat Stance skill) and its cards chosen from the deck (with Buildout).

**Card Group**:
Cards side by side in the hand that the player has linked on the Deck page (once Tower II's floor 90 Goal is claimed), so they share one priority: of the targets any of them would take, the hand heads for the closest. A link breaks when either card moves out of place.
_Avoid_: set, combo (Goldback's), stack

**Gem**:
The premium currency, kept between runs like Gold. Also the one lying on a run's floor now and then, collected by touching or tapping it.
_Avoid_: diamond, crystal, premium

**Arcanite**:
A limited currency, kept between runs, spent on Arcana; bought in the Shop's limited packs (each at most once every two weeks) and won in tournaments. Shown as a green crystal.
_Avoid_: shard (alone: an ATK or DEF shard is a pickup), Ascension Shard

**Arcanum** (plural **Arcana**):
A spell bought with Arcanite and kept for good, or lent to a climb by a Shrine boon, with three attributes to upgrade, set off by its own trigger in every run.
_Avoid_: ability, power

**Arcanum Damage**:
What a damaging arcanum strikes with: its multiplier and the equipment's times the hero's ATK and the average of its crits, never rolled.

**Aurum Bloom**:
An arcanum that raises the Golden Floor's bonus and chance and gives the Stellar Floor's chance, for as long as it is on.

**Beam**:
One of Overseer's spotlights from the hero, turning clockwise each turn. Hits from the hero's ATK on an enemy in a beam multiply by Overseer's Bonus.

**Thunderbolt**:
An arcanum on a cooldown: its bolts fall from the board's upper edge on random enemies of the floor, and those left over with too few enemies strike again a turn at a time, until used up or no enemy remains.

**Thunderbolt Amplifier**:
Research that has each Thunderbolt bolt hit on an enemy multiply the damage of later bolts on that same enemy, its factor a hit added up over every earlier hit.
_Avoid_: bolt stacks, thunder charge

**Ricochet Shock**:
Research that lets each Ricochet Shot strike **shock** the enemy it hits, by Shock Chance; every later hit from the hero's ATK on a shocked enemy is multiplied by Shock Multiplier, for the rest of the run.
_Avoid_: stun, static, paralyze

**Thunderbolt Expansion**:
Research that has each Thunderbolt bolt also strike the enemies within its radius of the target, with the same damage; that **splash** shows the strike on each, with no bolt of its own.
_Avoid_: bolt AOE, chain lightning

**Overseer Zap**:
Research that has Overseer's beams call down one Thunderbolt on a random enemy in them each time its cooldown runs out, as hard as Thunderbolt strikes times Overseer's Bonus.
_Avoid_: zap bolt, beam strike

**Overseer Gold Bonus**:
Research that multiplies the Gold of an enemy killed while it stands in Overseer's beams, whatever killed it; its factor is the **Spotlight Gold**.
_Avoid_: Overseer Coin Bonus, beam Gold, spotlight bounty

**Boss Potion Drop**:
Research that has each boss killed (not a Greater Boss) give the hero a percent potion, drunk at once wherever it stands.
_Avoid_: boss heal, boss flask

**Lifespring Research**:
The four Archives projects that raise what Lifespring's Effect Waves give: Lifespring Health (its Health Bonus's limit), Gold Bonus, Damage Amplifier and Lore Bonus.

**Aurum Bloom Research**:
The two Archives projects that raise Aurum Bloom: Aurum Bloom Bonus (adding to its Bonus) and Aurum Bloom Chance (adding to its Golden Chance).

**Voidwell Research**:
The two Archives projects that raise Voidwell: Voidwell Damage (a percent of total HP off each enemy in a vortex a turn) and Voidwell Gold Bonus (more Gold for enemies killed in one).

**Extra Voidwell**:
Research that has Voidwell open a second vortex, its **twin**, opposite the first across the hero.
_Avoid_: double vortex, second well

**Lifespring**:
An arcanum: on its cooldown, Effect Waves, then a field round the hero as wide as its shot range, spending an HP Pool on the enemies it touches.

**Effect Wave**:
One of Lifespring's rings, hitting every enemy on the floor at once for no damage and raising what the field and the enemy's fall do.

**HP Pool**:
What Lifespring's field has left to spend, added to by each activation as a multiple of ATK. It pays an enemy's remaining HP, divided by its Damage Amplification, through DEF.

**Time Dilation**:
An arcanum on a cooldown: a field round the hero as wide as its shot range, lasting a number of turns, in which enemies are slowed. A new field replaces the old one.

**Damage Reduction** (Time Dilation's):
Research that cuts the damage of every enemy strike and shot on the hero by a percent while a Time Dilation field stands, after DEF and Parry, before the shroud. It is not a parry.
_Avoid_: dilation armor, slow shield

**Phantasm**:
An arcanum on a cooldown: ghosts in an evenly spaced ring one tile round the hero, turning slowly. A ghost that touches an enemy's tile strikes everything in its blast and disappears; each activation fills the ring's gaps, up to its Quantity.

**Phantasm Drain Radius**:
Research that has a Phantasm ghost's strike also hit every enemy within its radius of each enemy tile the ghost touched.
_Avoid_: ghost AOE, ghost splash

**Phantasm Rotation Speed**:
Research that turns Phantasm's ring faster; a ghost strikes whatever it sweeps over between one turn and the next.

**Stun** (Phantasm, Necrotic Freeze):
What Phantasm Stun research leaves on an enemy a ghost's strike hits, and Necrotic Freeze on one entering a Necrotic Frost field: for its turns left it doesn't move or shoot, its cooldowns stand still, and a fight skips that many of its strikes; in a trial a stunned boss's schedule stands still too. Voidwell's vortex also stuns, but only while the enemy stands in it.
_Avoid_: daze, freeze (Necrotic Freeze names the research, not what it leaves)

**Frost Radius**:
Research that widens every Necrotic Frost field.

**Necrotic Freeze**:
Research that gives an enemy entering a Necrotic Frost field a chance to be stunned, rolled once each entry: staying in a field is no new entry, while leaving and coming back, entering another field, or a new field forming over it is. Necrotic Freeze Chance and Necrotic Freeze Time raise its chance and its stun's turns.
_Avoid_: frost stun, chill

**Necrotic Frost**:
An arcanum on a cooldown: a field round the hero, its center off the hero's at an angle rolled for it, moving with the hero for a number of turns. Fields stack. It slows what stands in it and leaves its effect on what it touches.

**Necro**:
The attribute of an enemy Necrotic Frost has touched, kept until it falls. Each field that touched it has put an effect on it, and every effect deals decay each turn, a step higher up its ramp, through DEF, wherever the enemy goes.
_Avoid_: poison, frostbite

**Decay**:
Necrotic Frost's damage: each step of an effect's ramp is the arcanum's Arcanum Damage, so the first tick is one step, the next two, and so on.

**Voidwell**:
An arcanum on a cooldown: a vortex opening out on the floor at the hero's shot range and a random angle, standing there for a number of turns, stunning what is in it, bosses aside.

**Vortex**:
What Voidwell opens: a circle on the floor, placed anywhere, whole tiles or not, with its edge at most a tile past the floor's as it opens. It lasts its turns, whatever floor the hero reaches.

**Stunned**:
What an enemy in a Vortex is: it doesn't move or shoot, a Fast enemy doesn't strike first and a Flying one comes down to be fought, though it still answers in a fight. A Shielded enemy's bubble still holds.
_Avoid_: frozen, held

**Slowdown**:
The percent Time Dilation or Necrotic Frost slows what is in its field by: it acts on the rest of its chances (strikes, steps), its shots charge and a boss's effects count down that much slower. 90% at most, the two together.

**Ricochet**:
Ricochet Shot's strike: an arrow's hit springing a white line to the closest other enemies on the floor. A ricochet never sets off another.

**Medal**:
A limited currency, kept between runs, earned from the weekly mission rewards and Events' missions, and spent in events' Stores. Shown as a gold disc on a red ribbon.
_Avoid_: badge (a card's token), trophy (the Tournament's)

**Press** (a card):
The player pressing one card of the hand inside a run, which puts it ahead of the others until the hero reaches its target or the card has no path to one; no other card can be pressed meanwhile. It costs nothing, and before Auto-Climb it is the only way the hand moves. In code it reuses the old Focus's names (`Game.focus`, `run.focused`).
_Avoid_: focus (the limited-use skill it replaced), priority, override

**Auto-Climb**:
The Inspiration skill after which the hand plays by itself, the first card in priority order that can act leading whenever no pressed card does. Before it, the hand waits for a press each time a card reaches its target.
_Avoid_: automove (the forest's walking), autoplay

**First skills**:
Door & Key, Enemy and Auto-Climb, the three 1-Inspiration skills at the top of the Inspiration tree that a new game's lessons lead to; Door & Key and Enemy deal their cards into the hand as well as the deck.

**Charge**:
One of a run's limited uses of Ignore or Target. Each regains a use every so many new floors climbed once its regain skill (Ignore More, Target More) is owned.
_Avoid_: token, mana

**Phoenix Spark**:
A charge that shrugs off one hit that would defeat the hero, doing nothing at all, once every revival (Revive, Angel Wings) has failed. A run has a limited number (the Phoenix Spark skill, Echoes of time and Phoenix Spark Count research set how many), and one spent never comes back during that run. There is no undo: a move, once made, stands.
_Avoid_: undo, rewind, extra life

**Hand rules**:
What the hand's cards may do now: their badges' rules and marks, Ignore's tiles, and whether a card that acts in place can act. The hand plans from them; the hand's turn applies what they decide.
_Avoid_: card logic, badge state

**Ignore**:
Marking a tile inside a run so the hero never steps on it for the rest of that floor.
_Avoid_: block, ban

**Target**:
Sending the hero inside a run to a tile the player taps, ahead of the hand, until it arrives.
_Avoid_: waypoint, goto

**Boost**:
A Vanguard Banner's or Aegis charm's raise of ATK or DEF by 20% for 50 turns of a run (more of both with its Archives research), the hero glowing red or blue while it lasts.
_Avoid_: buff

**Bomb**:
A limited use a run carries, one for each Bomb provision owned: thrown at an enemy's tile the player taps, it deals that enemy the hero's ATK.
_Avoid_: grenade, explosive

**Card level**:
How far a card has grown, from 0 to 60, by the card XP it gathers over every run; each level costs more than the one before. Shown on the card's top left from level 1. XP gathered at the max level waits for the levels ascending opens.
_Avoid_: card rank, card tier

**Max level**:
The highest level a card can reach before it must ascend again: the last of its card rarity's ten (10 for common, 20 for uncommon, … 60 for mythic).
_Avoid_: level cap (in player-facing text), card limit

**Card rarity**:
What a card's level makes it: base at 0, then common (1 to 10), uncommon, rare, epic, legendary and mythic (51 to 60), ten levels each. A card wears its rarity's frame and stars. Not a card badge's rarity.
_Avoid_: card tier, card grade

**Ascension**:
Raising a card to its next card rarity, paid once in Rubies, when it stands at its max level holding the XP for the next: it opens ten more levels and the rarity's card power. A card waiting for it is *ready to ascend*; one at level 60 is *MAX*.
_Avoid_: card upgrade, promotion, evolution

**Card power**:
A bonus a card gains as it levels, with nothing to spend: its base power rises with every level, and each card rarity from common to mythic holds one more, rising once with each of that rarity's ten levels. A card's powers count while either hand holds it, from the moment it levels up.
_Avoid_: card upgrade, card perk, card skill

**Ruby**:
A currency kept between runs, dropped by each boss and Greater Boss (the tier's number of them) and spent on ascensions.
_Avoid_: red gem, crystal

**Card XP**:
What raises a card's level: one each time the card activates in a run, or, for a card that never activates (Archer), one for each floor completed for the first time in the run while the hand holds it.


**New card**:
A card in the deck the player hasn't met on the Deck page yet (pressed for its details, moved, put in the hand or given a badge); it wears NEW there until then.
_Avoid_: unseen card (a card the Deck page hasn't shown is what the Deck tab's dot counts, and it clears on opening the page)

**Respec**:
An arcanum's respec (Arcana Respec) gives back all the Arcanite invested in it.

**Card badge**:
A token bought with Gems (drawn by rarity: common, rare or epic) and attached to one card, changing what the card does when it activates: paying something (HP, Silver, Gold, XP), gating it (it acts only while a condition holds), changing its target (Stairward, Skip Open Nodes, Charge, Deprioritize), scaling its target's effect (Effective, Dampen), making it vanish (Skip), or adding enemies to the floors (More Enemies, only on a monster card). A card holds one in each of its badge slots, and a badge sits on one card at a time. More copies of a badge raise its level, up to 7.
_Avoid_: rune, gem, charm, enchantment

**Badge slot**:
A place on a card for one card badge. Every card has one, and one more for each level of Badge Slots research. Badges that can't work together (a key colour's < and ≥ gates, such as GK < with GK ≥, or Effective with Dampen) can't share a card.
_Avoid_: socket

**Extra enemy**:
An enemy the More Enemies badge adds to a floor after it is generated: a copy of one of that floor's own enemies of the strength its card targets, standing out of the way (a corner of a room behind a gate first) and never cutting anything off while another tile is free. It fights and pays like any other.

**Deprioritize mark**:
A ? on a tile the Deprioritize badge passed over on this floor: no card's path crosses it while another way exists. When the hand is stuck, the nearest becomes a !, which the badge's card heads for. Stepping on the tile clears its mark.

**Floor Skipped**:
Skip on the STAIRS card in the Tower: the hero climbs two floors instead of one, never standing on the floor between.

**Warp Loot**:
The Silver a run starting above floor 1 (a Warp, or a Retry from one) goes inside with, beside Pocket Money: Warp Loot research's share of an estimate of what its skipped floors would have paid (their kills, Wishing Well and Interest).
_Avoid_: warp bonus, skip silver

**Interest**:
Silver added on each floor climbed for the first time in a run: Interest % research's share of the Silver held, at most Max Interest's limit (50 at first), then multiplied by Silver found, as all Silver is.
_Avoid_: dividend

**Floor Skip Reward**:
Gold paid for a floor skipped: Floor Skip Reward research's percent of the Gold the floor's battles, chests and items still held (each closed chest counted at its average, each item at its Pickup Gold). What it counts pays no Gold if met later.

**Activation**:
A card of the hand doing what it is for: its path's last step reaching its target, or a card that acts in place acting. Card badges pay on activation, and the card gains a card XP.
_Avoid_: trigger, proc

**Stuck hand**:
No card in the hand can act. The hand pauses and End Run lights up, and the run ends only when the player ends it; each thing the player does (an item used, a skill) checks the hand again, and it plays on once a card can act.
_Avoid_: deadlock

**Blocker**:
What a stuck hand can't get past: a door, monster, stairs up or ignored tile at the edge of the ground the hero can walk, with more ground beyond it. The run's end dialog names each, where it stands and why no card gets past it.
_Avoid_: obstacle, deadlock cause

### Notices

**Notice**:
A dot on a tab or button saying something new waits there for the player: a skill to buy, a card new to the deck, a level-up's points, a reward to claim. Showing the player what it points at clears it until the next thing new.
_Avoid_: badge (a card's), attention, alert, notification

**Review Prompt**:
The Play Store button over the forest's top-left corner, once a new tower opens, asking the player to rate the game: Review, Later (back once the next tower opens) or Never.
_Avoid_: rating popup, review nag

### Themes

**UI theme**:
A look for the page around the board: its panels, buttons and sounds. Classic is always available; Medieval is owned from the start; Neon, Terminal, Desktop, Glyph, Ember, Yang, Yin, Shiro, Kuro, Arcade, System, Orbit, Pixel, Doodle and Murk are bought in an event's Store for Medals.
_Avoid_: skin, style

**Game theme**:
A look for the board itself: its tiles, the hero, enemies and torches. Classic is always available; Neon, Terminal, Desktop, Glyph, Ember, Yang, Yin, Shiro, Kuro, Arcade, System, Kroz, Orbit, Pixel, Doodle and Murk are bought in an event's Store for Medals.
_Avoid_: tileset, board skin

**Owned theme**:
A UI or Game theme the player has bought in an event's Store, kept for good; each adds to the Event Collection's Gold, worn or not.
_Avoid_: skin, unlocked theme

### The Shop

**Shop**:
The page, opened from the cart button on the HUD, where Gems are claimed free each day or bought, and one-time packs are bought. It sells offers and hands what they grant to its owner; it keeps no items itself.
_Avoid_: store (the app store that takes real money)

**Offer**:
One thing on sale in the Shop: what it grants, how many, its price (Gems, Gold, free, real money, or only a link to the store), its rarity, and how often it can be bought.
_Avoid_: product, listing, deal

**Entitlement**:
A permanent perk bought once, such as a coin pack's Gold multiplier or Ad-Disable's permanent ×2 training. Erasing progress keeps it.
_Avoid_: unlock (a skill bought with Inspiration or Breakthrough), perk

**Ad series**:
The bar of prizes ads fill, shown in the *Ads Watch* dialog an ad button opens until Ad-Disable is owned: a prize every five ads, each claimed by pressing it, the bar starting again the week after its last prize is claimed.
_Avoid_: ad streak, ad pass

**Ad Reward**:
The ad series' Gold prize: a Gold multiplier of its own (×2 or ×3 for an hour or two), multiplying with every other, Ad-Disable and the coin packs included.
_Avoid_: Ad Boost (the Gold ad's ×1.5)

**Shop day**:
The day as the Shop counts it, from 00:00 to 00:00 GMT on the server's clock. A daily offer, such as the Daily Free Gems, can be claimed once each Shop day, and changing the device's clock never brings a new one.
_Avoid_: daily reset, local day

### The Tournament

**Tournament**:
A global competition, opened by Tower I's floor 60 Goal: entry is open all of each Wednesday and Saturday (GMT), and each entry is one Delve run whose depth is ranked against every other player in the same league.
Players see it as *the Delve*: every screen, message and help text names it so; *Tournament* stays the code's word.
_Avoid_: event, contest, season

**League**:
The bracket a player competes in: Copper, Silver, Gold, Platinum or Champion, each playing its own Delve cave (1, 3, 5, 7 or 9). The top 13% move up after each tournament; the bottom 20% move down, but never back into Copper or Silver.
_Avoid_: division, tier (a tier is a numbered tower or cave)

**Ticket**:
What entering a tournament costs, paid at the Delve's cave. Each tournament grants one; more come from an ad, then for Gems.
_Avoid_: pass (a Premium Pass is the Goals screen's), token

**Entry**:
One tournament run, paid for with a Ticket. A player may enter as often as they have Tickets; their best score counts.

**Tournament run**:
The Delve run an Entry plays: in the league's cave, from the layout and chances every entrant of the league shares, among enemies as strong as the next cave's, without its Fast or Ranged ones. It pays and counts toward the cave's records like any run, and when it ends the player returns to the forest they began from.
_Avoid_: tournament mode

**Score**:
The deepest depth a tournament run reached. Players with the same score share the lowest place among them.

**Prize level**:
One of the ten bands a league's prizes are paid by, from the top 3% of entrants to the bottom 20%.
_Avoid_: tier, rank

### Mail

**Mail**:
Messages the game server sends a player: an outage notice, or a Tournament prize left unclaimed. The server keeps them; the game shows what it last heard.
_Avoid_: inbox (the list itself), notification, news

**Message**:
One piece of Mail: a subject line, body text, and possibly items to claim. It shows for 7 days, or while its items wait to be claimed, up to 90. A message with items waiting can't be removed.
_Avoid_: letter, post

### Missions

**Daily mission**:
A small task the player is given, two every 8 hours (from 00:00 GMT), such as *Advance 10 floors*. The list holds up to eight, those completed and waiting to be claimed included, never two incomplete of a kind, and never one asking for something not yet unlocked. They never expire, and progress counts across runs. A completed one is claimed for Gems, Gold and an equipment material.
_Avoid_: quest, task, challenge, daily (alone)

**Reroll**:
Swapping an incomplete daily mission for a fresh one of a kind not on the list, for 5 Gems, once the Archives' Reroll Daily Mission is researched.
_Avoid_: refresh, skip, redraw

**Common Drop Chance**:
An Archives research (opened by Tower IV's floor 70 Goal) giving each boss killed its own chance, 0.1% a level up to 1%, to drop a Common piece of equipment, beside its usual drops.
_Avoid_: common drop rate, boss gear chance

**Weekly reward**:
One of seven prizes for every 5 daily missions claimed in the week (Monday 00:00 GMT to the next), up to 35: Gold, Gems, Medals and Arcanite. Each can be claimed once a week.
_Avoid_: weekly mission (nothing is asked beyond the daily missions), chest

### Events

**Event**:
A fortnight of missions, from a Monday 00:00 GMT to the next but one, the next beginning as it ends, opened by Tower I's floor 70 Goal. Its missions are released over its first eight days (seven, then two a day) and stay until it ends.
Players see it as the *Carnival*: every screen, Goal, message and help text names it so; *Event* stays the code's word.
_Avoid_: season, campaign, challenge (alone)

**Event mission**:
One of an event's missions, such as *Defeat 5,000 base enemies*, in three tiers of rising targets, each paying Medals (10, 15, 20) the moment it is done, with nothing to claim.
_Avoid_: daily mission (the 8-hourly ones), quest

**Event Booster**:
Shown to players as the *Carnival Booster*. A purchase for one event that doubles every Medal it pays, those already paid too, and opens its two premium relics.
_Avoid_: event pass, Premium Pass (the Goals' passes)

**Event theme**:
What an event is about, and its name, by the calendar: each year opens with New Year, the event holding 1 January, and runs through the same 26 themes in order, a year with a 27th event ending with the rare Blue Moon.
_Avoid_: season

**Event Store**:
Shown to players as the *Carnival Store*. An event's second tab, selling for Medals: Gems, Arcanite and each element's Bars (each dearer with every one bought, until the next event), its Epiphany, the UI theme and Game theme the event features, and the bonus tracks.
_Avoid_: shop (the Shop sells for Gems and money)

**Epiphany**:
The Event Store's skill point offers: 1 Inspiration for Gems (25, then 25 more with each bought that event) and 1 Breakthrough point for 100 Medals, once an event.
_Avoid_: shop (the Shop sells for Gems and money)

**Featured theme**:
A UI or Game theme an event's Store sells: a theme named as an event is featured only by that event; the rest take turns, one of each kind an event.

**Bonus track**:
A piece of music bought in any event's Store, joining the play sequence for good.

**Event Collection**:
The Gold multiplier for the themes and bonus tracks owned, their shares added: a UI theme 1%, a Game theme 2%, a track 0.8%. Classic gives none.

**Familiar**:
One of five young beasts (Fire Dragon, Lightning Slime, Hunting Wolf, Golden Falcon, Support Wisp) hatched and grown for Medals, which moves over the board in a climb and acts by itself.
_Avoid_: bot, pet, companion

**Hatch**:
Buying a familiar from its egg on the Events screen's Familiars tab, each dearer by how many are hatched.
_Avoid_: unlock, summon

**Burn**:
What the Fire Dragon leaves on an enemy it strikes: its damage again every turn until the enemy falls or the floor is left, and its ATK cut by Damage Reduction.
_Avoid_: decay (Necrotic Frost's)

**Linger**:
The Lightning Slime's slow on an enemy it stunned, for 3 turns once the stun is over.
_Avoid_: freeze (Necrotic Freeze's stun)

**Tag**:
Standing in the planted Hunting Wolf's range, where the hero's damage on an enemy is multiplied.
_Avoid_: shock (Ricochet Shock's), mark (alone)

**Relic**:
A unique keepsake won by reaching an event's Medal milestone (premium relics only with the Event Booster), or by claiming a tower's last Goal, each giving a permanent bonus, each owned at most once and kept for good. Spending Medals is never needed to win one. A free relic multiplies a Training row's value; a premium relic gives what training can't. Each event theme has its own four, and each tower two.

**Gift**:
A keepsake received from every weekly mission prize (and some Shop offers), each a small permanent bonus to one stat, by rarity from Common to Mythic. Unlike a relic, the same gift can be owned many times, each copy adding its bonus; the gifts' total is its own factor, multiplying the relics'.
_Avoid_: present, reward box (the weekly prize that holds it)

**Relic rarity**:
How rare a relic is: rare, epic or legendary. An event's first relic of each pair is rare and its second epic; a tower's last Goal gives an epic relic and, as its premium reward, a legendary one.
_Avoid_: trophy (the Tournament's), artifact, badge

**Lakeside**:
The quiet lake west of Tower I's forest clearing, reached by its west path or left arrow and left by the east path or right arrow.

**Biome**:
The land a Tower stands in, which sets the look of its outside: the forest for Tower I, the Sunken Sands for Tower II, then milder to more extreme for Towers III to IX.
_Avoid_: zone, region (the Delve's)

**Sunken Sands**:
Tower II's outside: open sand round its sandstone tower, with ruins and dunes where a forest has trees, in place of a forest clearing.
_Avoid_: desert clearing, sand forest

**Fisherman**:
The traveller seated on the lake's wooden dock, who greets the hero on stepping onto the dock: “Come back later, traveller...”

### The Catacombs

**Catacombs**:
An endless idle side area under the forest, one Catacomb a tower number, where the hero fights undead in real time, a turn a second, whatever screen shows.
_Avoid_: crypt, dungeon, third mode

**Hall**:
One level of a Catacomb: a pinched corridor of up to six undead, a Lore tile in its middle, stairs down at its end, and now and then treasure rooms. Halls count from 1.
_Avoid_: floor, room

**Magician**:
What the hero is called in the Catacombs, where only magic stats count.
_Avoid_: mage, wizard

**Magic stats** (MHP, MAtk, MDef):
The Magician's and the undead's own life, attack and defense; the hero's HP, ATK, DEF and what raises them count for nothing there.
_Avoid_: magical HP, spell power

**Magic level**:
The Magician's level, from MXP the undead pay; each level past the first gives one magic skill point, put into Magic skills and taken back at will.
_Avoid_: mage level, magic XP level

**Magic skill** (Skill, in the Catacombs):
One of the Magician's attributes (Might, Weaving, Resonance, Focus, Fortune), each raising three effects a point up to its cap; unrelated to the skill trees.
_Avoid_: stat box, talent

**MCrit**:
A Magician's critical strike: MCrit chance to land, its MAtk less MDef times the MCrit factor (×1.5 to start).
_Avoid_: magic crit, spell crit

**Armor Penetration**:
The share and then the flat amount of an undead's MDef the Magician's strikes ignore.
_Avoid_: pierce, armor break

**Drop** (MXP, Loot, Speed, MHP Drop):
A bonus an undead rolls as its hall is made, shown as a pip on it and paid when it is beaten.
_Avoid_: loot roll, bonus drop

**Crosshair**:
A mark that appears on an undead now and then, once **Zap** is unlocked; tapped, the undead takes a free hit without a turn passing. A **Gold Crosshair** hits three times as hard.
_Avoid_: target, weak spot

**Potion**:
A flask that appears on a hall's side tile now and then, once **Spirit Potion** is unlocked; tapped, it restores MHP; it is lost when the hall is left.
_Avoid_: health pickup, flask

**Ability**:
One of the Magician's three limited-use spells (Spell Surge, Renewing Rush, Arcane Barrage), unlocked with Spirit by Unlock Ability, each a charge that comes back a cooldown of turns after it is cast, its buff lasting the next few attacks.
_Avoid_: spell, skill, power

**Tap unlock** (Spirit Potion, Zap):
What Unlock Ability's first and third levels open: not a spell but the potions (Spirit Potion) or crosshairs (Zap) a watching player taps, each taught by a lesson over the hall.
_Avoid_: passive ability

**Spirit upgrade**:
A purchase in the Catacomb screen's Spirit menu, each level priced in one rarity of Spirit.
_Avoid_: Spirit card, Spirit shop

**Spirit**:
A lasting currency in seven rarities, common to ancestral; each undead drops one of its own rarity, and Spirit upgrades spend it.
_Avoid_: souls, essence

**Ingot**:
A lasting currency in four metals, Brass, Iron, Steel and Nickel, found in a hall's treasure rooms.
Brass Ingots raise the **Forge Level**.
_Avoid_: bar, ore

**Catacomb screen**:
The board's view of the Catacomb run under way, the climb behind it paused; Switch Back returns to the climb.
_Avoid_: Catacomb mode, Catacomb page

**Lore bonus**:
What a Catacomb's Lore tile multiplies its Lore by: the Gold bonus of the tower of the same number.
_Avoid_: Lore multiplier

**Turn bank**:
The seconds banked while the app was away, spent one a turn by haste to play the Catacombs faster.
_Avoid_: offline turns, time credit

**Haste**:
The Catacombs' ×1, ×5, ×10 or ×100 choice; above ×1 each extra turn spends a banked second, falling back to ×1 when the bank runs out.
_Avoid_: speed, fast-forward

### The Delve

**Forest sign**:
The sign at the foot of each forest's path while the Delve is open (a tournament open for entry), and always in the Delve's, showing the other place: tapped, or walked onto, it leads to the other mode's forest. It and the Delve forest's To Tower button are the only ways between the Tower and the Delve.
_Avoid_: Delve tab, mode switch

**Automove memory**:
What Delve Automove has seen of the labyrinth during this run, and how often the player has stood on each tile. It is forgotten when a run enters the labyrinth, when a milestone gate seals behind the player, and when the layout changes.
_Avoid_: known tiles, visit map

- **Proving Grounds**: trials entered through the golden square outside the Tower.
- **Trial level (difficulty)**: a Proving Grounds trial's difficulty, automatically the next after its highest completed difficulty, shared across control modes.
- **Trial Points**: a currency awarded once per trial difficulty, in an amount equal to that difficulty.
- **Trial key**: one entry or retry in any Proving Grounds trial; two are available each UTC day, unlimited in Dev mode.
- **Access to Everything**: the Dev setting that lets the player see every tower, floor, theme, page, skill and boss while it is on, unlocking and saving nothing.
- **Preview run**: a run (or Proving Grounds attempt) only Access to Everything let the player begin; it records no progress.
- **Light Elemental**: the Proving Grounds foe, which fires rotating light beams and creates light slimes more often at higher trial levels.
- **Light Slime**: a glowing creature released by the Light Elemental that hops to a random nearby tile every three player steps.

- **Incorporeal**: a trial boss's invincible ghost phase after a hit and teleport, during which cards do not count it as an enemy, lasting until the Light Elemental's next laser volley or the Keymaster's ten-turn reformation.

- **Keymaster**: the second Proving Grounds boss, which drops golden keys when struck, teleports into a ghost and retreats from the player while its tough chest mimics pursue.
- **Trial golden key**: a Keymaster encounter pickup spent on a mimic or cardinal door, separate from a daily trial entry key.
- **Door spirits**: red particles released once from a Keymaster door that converge on the boss and remove 20% of its maximum HP on arrival.
- **Umbral Warden**: the fifth Proving Grounds boss, in a chamber with no light, whose DEF only Ember can break.
- **Thread**: the Umbral Warden trial's glowing path of steps since the last closed loop; its lasers cut it.
- **Ember**: claimed tiles inside a closed loop of steps, each adding 10% ATK to the next blow on the Umbral Warden, spent when a blow lands.
- **Glimmer**: a gold light in a ring around the Umbral Warden; picking up a whole ring binds it into a loop, and cards see Glimmers as gold keys.
- **Magic Tower**: the third Proving Grounds boss, a high-HP arcane spire with per-turn regeneration that pops out Gold and Silver coins when struck and resolves one combat round per turn with no turn limit.
- **Monolith**: the fourth Proving Grounds boss, a massive-HP stone pillar fought under a per-run turn limit (raised by Archives research) that fires periodic shots and Arcane Pulses and saves inflicted damage across trial runs.
- **Boss part**: one of three auxiliary structures (`Blaster Turret`, `Regen Conduit`, `Ward Crystal`) in the `1b` and `2b` multi-part boss sub-variants; knocking a part out permanently disables its activity and removes it from the floor without regeneration.
- **Landscape layout**: the board beside the HUD, filling the screen's height, worn while the screen is wide enough and the setting allows it; the portrait layout stacks the HUD over the board.
- **Handedness**: which side the controls gather on, under the thumb; Left mirrors the layout.
- **Death loop**: the pale infinity symbol that draws on black when the delver returns after defeat or ends a run early.
- **Chrono Anchor**: the Divine Relic the weakest delver found on floor 999999, which sends their soul back in time; why each climb ends and begins again, and why upgrades and knowledge carry over.
- **Divine Relic**: a unique relic granted by the builders themselves, kept in the Relics page's gold Divine category; it gives no bonus but changes what the hero can do.
- **Divine Portal**: the golden vortex on floor 2 of the very first climb, leading to the builders' room, and the portal back from it ("Return to source").
- **Builders' room**: the narrative floor 999999, not generated as floors are: a walled room with a torch in each corner and the Divine Relic's chest in the middle.
- **Story**: the Codex category telling the tale so far, a chapter a section, starting with the Intro once the first climb ends.
- **Codex**: the in-game reference, opened from the menu, a category a tab; what the player hasn't reached shows as ???.
- **Hint**: a tip in the Codex's Hints category, revealed as the game opens up (Checkpoint Clears, Checkpoint Mastery); collapsed to its name, with a dot until first read.
- **Story**: the forest's first lesson after the first climb, telling the world's premise in notes tapped through.
