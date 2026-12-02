# Enemy schedule

How many enemies a Tower floor holds and how strong they are, by tower and floor. It is the counterpart of the door and key schedule (`docs/DOOR_AND_KEY_SCHEDULE.md`): one steady ramp, every floor a little harder than the one below and every tower harder than the one before.

Enemy stats are already scheduled: the enemy curves (`src/enemies/curves.ts`) give each strength and profile its HP, ATK and DEF on every floor, and the tier multiplies them. This schedule decides only who stands on a floor: how many enemies, which strengths, and which profiles.

The Delve follows the same schedule by equivalent floor, each delve following the tower of its number.

Notation: `t` is the tower number (1–9), `f` the floor counted from 1, and `⌊x⌋` rounds down. The code counts floors from 0 (`depth = f − 1`).

## 1. Where things stand

Before the schedule, no single number decided the enemies. Strengths came from many tables: the main and stairs gate tables, patterns' guards and rings, forks, the furnisher's niches, and the Delve's corridor guards (a fixed mix, `guardStrengths`, now gone). The only floor rule was `STRENGTH_FROM_FLOOR`: no strong enemy below floor 11 and no elite below 41, the same in every tower.

The census (section 5) showed the result was flat. From floor 1 to floor 1,200, in every tower, a Tower floor holds about 9.5 enemies: about 33% weak, 40% normal, 25% strong and 3–4% elite, plus a boss on every tenth floor. A Delve area holds about 6.3 enemies per equivalent floor in much the same mix. Floors get harder only through the stat curves and the tier's ×3.

## 2. The schedules

All the numbers live in `src/enemies/schedule.ts` (`ENEMY_SCHEDULE`), as whole percents, one function per schedule, so every engine rolls the same and a change is a one-line edit.

**First floors.** These come earlier each tower. Tower I keeps today's floors, so its early-floor promise holds: no enemy on floors 1 to 10 but the boss beats a new hero in one fight. `STRENGTH_FROM_FLOOR` reads Tower I's values from here.

| Strength | First floor (`enemyFirstFloor`) | Tower I | Tower V | Tower IX |
|---|---|---|---|---|
| Weak, normal | 1 | 1 | 1 | 1 |
| Strong | `11 − (t−1)` | 11 | 7 | 3 |
| Elite | `41 − 4(t−1)` | 41 | 25 | 9 |

**Strength mix.** Each strength's share of a floor's enemies, bosses left out (`enemyShare`). Normal enemies take what is left, never less than 35%.

| Strength | Share |
|---|---|
| Weak | `40 − 3(t−1) − 4·⌊(f−1)/100⌋`, never below 0 |
| Strong | From its first floor: `20 + 2·⌊(f − first)/100⌋`, up to 45 |
| Elite | From its first floor: `3 + ⌊(f − first)/50⌋`, up to 20 |
| Normal | `100 −` the others |

Weak enemies are gone from floor 1,001 in Tower I (floor 401 in Tower IX). In Tower I, strong enemies reach 45% on floor 1,311 and elites 20% on floor 891.

**Count.** A floor's enemies in percent of what its generation places, the **baseline** (`enemyCountPercent`): `100 + ⌊f/30⌋`, up to 300. That is one point every 30 floors, three times the baseline from floor 6,000, the same in every tower. The baseline is whatever the floor's patterns, gates and rooms place: about 9.5 a Tower floor and 6.3 a Delve equivalent floor, as measured in section 1.

Example values (weak / normal / strong / elite, then the count):

| | Floor 1 | Floor 101 | Floor 501 | Floor 1000 | Floor 3000 | Floor 6000 |
|---|---|---|---|---|---|---|
| Tower I | 40 / 60 / 0 / 0, 100% | 36 / 40 / 20 / 4, 103% | 20 / 40 / 28 / 12, 116% | 4 / 38 / 38 / 20, 133% | 0 / 35 / 45 / 20, 200% | 0 / 35 / 45 / 20, 300% |
| Tower V | 28 / 72 / 0 / 0, 100% | 24 / 52 / 20 / 4, 103% | 8 / 52 / 28 / 12, 116% | 0 / 42 / 38 / 20, 133% | 0 / 35 / 45 / 20, 200% | 0 / 35 / 45 / 20, 300% |
| Tower IX | 16 / 84 / 0 / 0, 100% | 12 / 64 / 20 / 4, 103% | 0 / 60 / 28 / 12, 116% | 0 / 42 / 38 / 20, 133% | 0 / 35 / 45 / 20, 200% | 0 / 35 / 45 / 20, 300% |

Strong and elite shares grow by floors since their first floor, so later towers trade their weak enemies for normal ones on the same floor, and meet strong and elite enemies sooner.

**Profiles.** Every strength may wear every profile (attack-heavy, balanced, defense-heavy; bosses stay balanced). Each profile's share of a floor's enemies, whatever their strength (`profileShare`):

| Profile | Share |
|---|---|
| Balanced | `60 − 3(t−1) − 2·⌊(f−1)/100⌋`, never below 20 |
| Attack-heavy | Half the rest, rounded down |
| Defense-heavy | The rest |

Floor 1 is 20 / 60 / 20 (attack / balanced / defense) in Tower I and 32 / 36 / 32 in Tower IX. Balanced reaches its floor of 20%, 40 / 20 / 40, on floor 2,001 in Tower I and floor 801 in Tower IX. Lopsided enemies make the hero's balance of ATK and DEF matter more on later floors and towers.

**Rosters.** A profile names a Tower enemy: each ten-floor zone's roster has one enemy per profile (`TOWER_ZONE_ENEMIES`), repeating every hundred floors. Tower `t` starts the cycle `t − 1` zones along (`towerZoneIndex`), so Tower II opens with Bat, Slime and Stone Warden, and each tower's first floors meet other enemies. The Delve's names stay by population.

These rules stay as they are:
- Bosses (each section's last floor, the Delve's milestone shafts) and Greater Bosses stand where their floors put them, outside the shares and the count.
- Tower I's potion gates on floors 1–10 stay, and floor 1's way to the stairs stays open.
- Stats come from the enemy curves. A shifted mix makes floors harder on top of them, on purpose. If the player's powers fall short, the curves are lowered, not the schedule.

## 3. The enemy stage

The last step of a Tower floor's generation (`src/tower/enemy-stage.ts`, `placeEnemies`), after embedding and the boss, before the rare unguarded loot. It draws from its own random stream, seeded from the floor's, so nothing before it draws differently. It doesn't replace the tables: they keep asking for "weak" or "strong" as relative roles, so a key room's guard is still among the weakest enemies on its floor. The rules shared with the Delve live in `src/enemies/stage.ts`.

1. **Count.** The floor's **baseline** is the enemies it holds outside fork lanes and bosses. The stage adds `baseline × (count − 100%)` more, the fraction placed at its chance (`extraEnemies`). Extras stand where the floor's own enemies do, not out of the way: on any plain floor tile, drawn at random, so on and around the main paths and in the rooms. Never on the way in, the tile just inside, the tile beside the stairs (the stairs guard's or the boss's) or a fork's lane. Where no tile is left, the enemy is owed. The graph records what the stage found, added and owed as `enemyCount`.
2. **Re-rank.** Take the floor's enemies, extras among them, in order of the strength they asked for (an extra asks for one drawn from the shares, `drawStrength`), ties broken by a random key drawn for each first (never inside a sort). Deal the shares' strengths out from weakest to strongest (`rankStrengths`): the enemy at rank `i` of `n` takes the strength whose share covers `(i + offset)/n` of the floor, one offset drawn per floor. Each strength's count is then within one of its share and right on average. The profiles are dealt the same way over the same enemies, in a random order (`dealProfiles`), so each profile's count is within one of its share, whatever the strengths. Every enemy is then made anew for the floor at its strength and profile (`enemyTile`).
3. **Left alone:** bosses and Greater Bosses, and the enemies in fork lanes. Forks are priced so no lane is cheaper in every way, and re-ranking one lane's enemy would break that. A lane's enemy wears the profile its fork names, or one drawn evenly. Their enemies (about 1.5 a floor, mostly weak and normal) stay outside the shares, so the census's found shares sit a point or two off the wanted ones.

Strong and elite enemies stand only from each tower's own first floors (`strengthOnFloor` reads `enemyFirstFloor` for the floor's tower), which also holds for fork lanes and the tables' asks. Floors 1–29 add no extras, so the first floors' rules (floor 1's open way, floors 2–5's keys) hold.

The More Enemies badge adds its percent of the floor's generated enemies, the extras among them.

**The Delve** runs the same stage as its area's last (`placeEnemies` in `src/delve/labyrinth.ts`), after the door, wood and key stages, on its own stream, so none of them draws differently. Each of the area's ten equivalent floors, by tile depth, counts its own baseline and extras and is dealt its own shares from the tower of the delve's number. Extras never stand on the way in or beside it, within two tiles of the milestone gate or its boss, or in a fork's lane. Corridor guards now ask for "normal" (pockets' gates still ask their own strengths), so the ranking alone decides theirs. An enemy whose strength holds keeps its population (its name) and takes its dealt profile's stats; one whose strength changes is made anew (`gateTile`). The region records the area's sums as `enemyCount`. `gateTile` passes the tier to `strengthOnFloor`, so fork lanes and the tables' asks wait for each delve's own first floors too.

## 4. What pays for it

- **Loot follows the enemies.** Each kill pays Gold, Silver and XP by its strength and floor, so more and stronger enemies pay more on later floors. That trains more levels in a run (Silver's run training, XP's training points) and buys higher research levels.
- **Player powers to come:** ways to handle crowds, beside what the game already has (Dash, Ignore, Target, Skip, Deprioritize, crits, Revive).
- **The stat curves** are the last resort, lowered if the rest isn't enough.

## 5. Census

The Tower and Delve censuses (`docs/DOOR_AND_KEY_SCHEDULE.md` section 5 for the options) print an **Enemies** table per tower or delve, per floor by band:

| Column | Meaning |
|---|---|
| enemies | Every enemy but bosses: the ones the schedule shares out |
| count want% | The schedule's count, in percent of the baseline |
| weak, normal, strong, elite | Enemies of that strength a floor |
| weak% … elite% | Their share of the enemies |
| weak want% … elite want% | The share the schedule asks for |
| boss | Bosses a floor (0.10: one each tenth floor) |
| weight | The floor's fighting, each enemy priced on the forks' scale (`GATE_VALUE`: weak 0.75, normal 1.5, strong 2.5, elite 4, boss 6) |
| atk%, bal%, def% | The shared-out enemies' profiles, fork lanes' among them |
| atk want% … def want% | The profile shares the schedule asks for |

Potions, shards and treasure chests follow in an **Items** table.

Two more columns show the stage's work: *baseline*, the enemies it found (fork lanes and bosses left out), and *dropped*, the extras it found no tile for. Each found share should sit within a point or two of its want (fork lanes' enemies make the gap), and *enemies* should be about *baseline × count want%* plus the fork lanes' enemies.

With the stage, Tower I (`--towers 1 --floors 1-6000 --band 1000 --seeds 3 --stride 41`): no extra is ever dropped, and at floors 5,001–6,000 a floor holds about 21.8 enemies (a baseline of 7.2 at 283%, and the fork lanes'), 1 / 37 / 43 / 19% against 0 / 35 / 45 / 20%, weighing 52 against about 15 today.

With the stage, Delve I and IX (`delve:report -- --census --tiers 1,9 --floors 1-1000 --band 200 --seeds 10`): every found share is within a point of its want but the fork lanes' weak enemies (about 1% in Delve IX), nothing is dropped, and a floor holds about 6.5 enemies at floors 1–200 (a baseline of 6.0) and 6.8 at 801–1,000 (5.0 at 130%; the door stage turns more guards into doors as its quotas rise). At floors 5,001–6,000 of Delve I (`--seeds 6`): 14.5 enemies a floor (a baseline of 4.9 at 291%), 1 / 35 / 45 / 20%, weighing 36, with nothing dropped.

With profiles dealt (`--towers 1,9 --floors 1-1200 --band 400 --seeds 4 --stride 7`), Tower I's floors 801–1,200 hold 31 / 38 / 31% attack / balanced / defense against 30 / 41 / 30%, and Tower IX's 41 / 19 / 40% against 40 / 20 / 40%. Fork lanes' enemies (about 1.5 a floor) draw their profiles evenly, which pulls a Tower's balanced share a few points toward a third. The Delve's are within a point or two (Delve I, floors 1–300: 21 / 58 / 21% against 21 / 58 / 21%).

First measurement, before the stage (`--towers 1,9 --floors 1-1200 --band 200 --seeds 4 --stride 7`):

| Floors | Tower I: enemies, weak% / normal% / strong% / elite%, weight | wanted | Tower IX: found | wanted |
|---|---|---|---|---|
| 1–200 | 9.70, 33 / 42 / 22 / 3, 15.6 | 38 / 39 / 20 / 3 | 9.69, 33 / 40 / 24 / 3 | 14 / 62 / 20 / 4 |
| 601–800 | 9.29, 30 / 41 / 25 / 4, 15.8 | 14 / 37 / 33 / 16 | 9.12, 29 / 42 / 25 / 3 | 0 / 51 / 33 / 16 |
| 1001–1200 | 8.68, 30 / 40 / 26 / 4, 14.9 | 0 / 39 / 41 / 20 | 8.84, 32 / 38 / 26 / 3 | 0 / 39 / 41 / 20 |

## 6. Future work: enemy traits

Abilities an enemy may carry beyond its stats, the enemies' counterpart of blue, red and Heart Doors. They are meant for Tournament leagues and future towers, each with knobs for its chance to appear (or to trigger) by floor, tower area or league. Candidates, each mirroring a power the hero has:

- **Piercing:** ignores a share of the hero's DEF.
- **Enraged:** its ATK climbs faster than the usual 1% a round.

Each would go through `combat.ts` and `resolveStep`, so previews, the planners, Automove and `crit-forecast.ts` agree with the fight played, and would wear a mark on its art. They are not scheduled yet.

### Fast (built)

The first trait, the old candidate **Swift**, built to give a hero fresh from a tower's floor-100 boss something to feel on the next tower's first floors (`src/enemies/fast.ts`).
A hero strong enough for that boss fells the next tower's first enemies in one strike, before they swing, so their ATK doesn't matter; past them, until about floor 60, their ATK stays below the hero's DEF.
Raising every early enemy's ATK would not reach the first of those, and raising their HP too would make the whole early tower harder; a Fast enemy strikes first, so it lands a blow even when the hero fells it in one strike, and it alone carries a raised ATK.

- **Who:** from Tower II and Delve II up, any enemy but a boss or Greater Boss, More Enemies' extras among them.
- **Share** (`fastShare`, thousandths of a percent): 12% on Tower II's floor 1, growing 1.5% every 200 floors (a little each floor) without end (30% on floor 2,401); each tower after starts three quarters of a point higher (12.75% in Tower III, 17.25% in Tower IX). The Delve counts its equivalent floor.
- **Roll:** one `tileRandom` number per run seed, floor and tile (`FAST_SALT`), drawn after the tier's factor (`fastCells`, beside `tierCells` in `RoomWorld` and the Delve's `World`), so nothing else in generation draws differently.
- **ATK:** at least the **carry** (`fastCarry`): `FAST_CARRY` (1.75) times the tier below's floor-100 normal, balanced enemy's ATK, in the tier's own units: 700 in Tower II (the Tower I floor-100 boss's ATK); Towers III, IV and V carry set values instead (`FAST_CARRY_AT`): 1,000, 2,000 and 4,000 rather than 3,500, 14,000 and 42,000. The Delve's caves carry the same. Every Fast enemy below it strikes with it, whatever its strength or profile; past the floor where the curve outgrows it (about 73 in Tower II), Fast changes no stats. HP and DEF are untouched.
- **Fights:** it strikes first, then the fight goes on as ever; its ATK rises after its own strikes. Thorns answer its opening strike, the shroud takes it first, Revive may catch it, and Lifesteal heals only from the hero's strikes. A fight against it is never an Instakill, so Mug pays nothing more.
- **Pay:** 1 Gold more than its strength's (`FAST_GOLD`), before Gold Bonus and the tier's bonus.
- **Look:** "Fast" before its strength and name (*Fast Elite Goblin*), and a fast-forward mark at the tile's top right.

Tune it with `FAST_CARRY`, `FAST_CARRY_AT` and `fastShare`.
`tests/fast-enemies.test.ts` covers it.

### Ranged (built)

A Ranged enemy (`src/enemies/ranged.ts`) shoots the hero from a distance, so a hero who outclasses its fight still pays to walk past it, and the Archer (Tower III's floor 10 Goal) gets to shoot first.

- **Who:** any enemy but a boss or Greater Boss, from Tower III and Delve III up, on its own roll, so an enemy may be both Fast and Ranged.
- **Share** (`rangedShare`): a point and a half under Fast's, growing as it does: 11.25% on Tower III's floor 1, 29.25% on floor 2,401.
- **Roll:** one `tileRandom` number per run seed, floor and tile (`RANGED_SALT`), after the Fast roll (`rangedCells`); it changes no stats.
- **Shots:** from five sixths of the hero's Attack Range (2.5 tiles to its 3), Euclidean, walls and doors no obstacle, every 10 turns (`foeShotCost`: a turn less every 500 floors, at least 1; a Fast one charges twice as fast, `foeGain`, so every 5), its ATK less DEF, cut by parries, less the whole shroud.
- **Pay:** 1 Gold more (`RANGED_GOLD`), 2 more for one both Fast and Ranged.
- **Look:** "Ranged" after "Fast" and before its strength (*Fast Ranged Elite Goblin*), and an arrow at the tile's top right, the Fast mark moving below it.

`tests/ranged.test.ts` covers it.

### Flying (built)

A Flying enemy (`src/enemies/flying.ts`) hovers over the floor: it can't be fought, only shot, so the Archer's arrows, and the FLYING ENEMY card (Tower V's floor 10 Goal) that stands the hero in reach of one, earn their keep.

- **Who:** any enemy but a boss, Greater Boss or Shielded enemy, from Tower V and Delve V up, on its own roll.
- **Share** (`flyingShare`): the Ranged share (12.75% on Tower V's floor 1).
- **Roll:** one `tileRandom` number per run seed, floor and tile (`FLYING_SALT`), after the tier's factor and before the Fast and Ranged rolls (`flyingCells`), which then pass it by; its tile becomes open floor carrying it (`Tile.flyer`). It changes no stats.
- **Shots:** as a Ranged enemy's.
- **Aggroed:** an arrow that wounds it makes it Aggroed: it steps toward the hero along open floor each time a shot's worth of turns has charged (`aggroTurn`, `stride`), every Aggroed enemy by one shared walk to the hero (`walkToHero`).
- **Pay:** as a Ranged enemy (`RANGED_GOLD`), its loot keyed to the tile it was made on (`home`) however far it moves.
- **Look:** "Flying" before the rest of its name (*Flying Elite Goblin*), a wing at the tile's top right, drawn over the board a little above its tile, half see-through over the hero.

`tests/flying.test.ts` covers it.

### Armored (built)

An Armored enemy (`src/enemies/armored.ts`) has twice its DEF, so a hero who has kept pace pays for a longer fight and one who has fallen behind meets a wall before the rest of the floor stops it.

- **Who:** any enemy but a boss or Greater Boss, from Tower VI and Delve VI up, on its own roll, so it may be Fast, Ranged, Flying or Shielded as well. A boss stands on the only way up, where a DEF past the hero's ATK would end the climb.
- **Share** (`armoredShare`): the Flying share of the tower below: 12.75% on Tower VI's floor 1, growing 1.5% every 200 floors, and three quarters of a point more each tower after.
- **Roll:** one `tileRandom` number per run seed, floor and tile (`ARMORED_SALT`), straight after the tier's factor and before the Flying, Fast and Ranged rolls (`armoredCells`), which carry it along.
- **DEF:** `ARMORED_DEF` (2) times its DEF, whatever its strength, profile and tier, which puts a defense-heavy one's DEF above half its ATK (the rule `tests/enemy-curves.test.ts` holds the curves to, before attributes). HP and ATK are untouched.
- **Against it:** Piercing's 50% cap cancels it exactly. Armor Break takes its share of the DEF before Armored (`defenseBroken`), so a hit never breaks more for it and it never makes a fight shorter; with any rank it can still be fought. Bombs ignore DEF.
- **Pay:** 1 Gold more (`ARMORED_GOLD`), beside the other attributes'.
- **Look:** "Armored" before its strength (*Flying Fast Armored Elite Goblin*), and a steel shield: at the tile's bottom right on Classic (`COMBAT_MARKS.armored`), at its right on every Game theme (`armorMark`, between where they put Ranged's mark and Fast's).

A DEF multiple is worth a fixed number of floors of the curve: 18 below floor 100, 34 on floors 100 to 200, 74 on floors 200 to 300 and 117 past that, each moving the floor where the hero's ATK stops getting through that much earlier.
A hero with equal ranks in ATK, DEF and Max HP sized to clear each Tower VI floor keeps at least 2.06 times the hardest enemy's DEF in ATK (floor 89), and an Armored fight costs it up to about 1.3 times a plain one.

Tune it with `ARMORED_DEF` and `armoredShare`.
`tests/armored.test.ts` covers it.

### Assassin (built)

An Assassin (`src/enemies/assassin.ts`) may land critical strikes, so a fight that looks safe may not be, and the risk grows the higher the hero climbs.

- **Who:** any enemy but a boss or Greater Boss, from Tower VII and Delve VII up, on its own roll, so it may carry any other attribute as well.
- **Share** (`assassinShare`): the Armored share of the tower below: 12.75% on Tower VII's floor 1, growing as Armored does.
- **Roll:** one `tileRandom` number per run seed, floor and tile (`ASSASSIN_SALT`), straight after the Armored roll and before the Flying, Fast and Ranged rolls (`assassinCells`), which carry it along.
- **Crits** (`assassinCrit`, by the equivalent floor): each of its strikes in a fight, and each of its shots if it is Ranged or Flying, is critical with 10% chance, 10% more every 1,000 floors (20% on floor 1,000), and a critical strike multiplies its damage past the hero's DEF by ×2, ×1 more every 1,000 floors (×3 on floor 1,000, ×4 on 2,000). Past 100% a strike lands that many crits for certain and rolls for one more, as the hero's do. The parry cuts the crit's damage, then the shroud and the Aether Shield take what they can of it. Ranged shots never crit.
- **Prediction:** predictions leave its crits out, as they leave out the hero's chance crits, so a fight predicted won may be lost. Every Assassin fight is played out, with Revive, Angel Wings and Phoenix Spark ready.
- **Pay:** 1 Gold more (`ASSASSIN_GOLD`), beside the other attributes'.
- **Look:** "Assassin" after "Armored" and before its strength (*Armored Assassin Elite Goblin*), and a red X at the tile's bottom left (`COMBAT_MARKS.assassin` on Classic, `assassinMark` on every Game theme). Its critical strikes on the hero glow as the hero's critical hits do.

The legacy roster's "Assassin" becomes "Rogue", keeping its art, so no enemy reads "Assassin Assassin".
Tune it with `assassinShare` and `assassinCrit`.
`tests/assassin.test.ts` covers it.
Tower VII's floor 40 Goal (`assassinResearch`) opens Assassin Critical Chance and Assassin Critical Factor in the Archives, 75 levels each: each level takes 1% off its chance, or off what its multiplier adds past ×1 (`assassinCritCut`, read by `FightPlayback.foeCritRolls` and the inspect panel).

### Venomous (built)

A Venomous enemy (`src/enemies/venomous.ts`) poisons the hero with every hit, so a long climb through them wears the hero's Regen down.

- **Who:** any enemy but a boss or Greater Boss, from Tower VIII and Delve VIII up, on its own roll, so it may carry any other attribute as well.
- **Share** (`venomousShare`): the Assassin share of the tower below, growing as it does.
- **Roll:** one `tileRandom` number per run seed, floor and tile (`VENOMOUS_SALT`), straight after the Assassin roll and before the Flying, Fast and Ranged rolls (`venomousCells`), which carry it along.
- **Venom** (`venomPercent`, by the equivalent floor): each enemy strike in a fight and each shot that reaches the hero, whatever HP it takes (a Phoenix Spark's aside), adds a stack taking 1% of the hero's Regen, 1% more every 1,000 floors (2% on floor 1,000), for 200 turns (`VENOM_TURNS`). Stacks add up: five of 1% leave 95% of Regen. Past 100% Regen turns into a loss each turn, down to 1 HP at the least. Shield Regen is its share of the venomed Regen, and stops at none.
- **Pay:** 1 Gold more (`VENOMOUS_GOLD`), beside the other attributes'.
- **Look:** "Venomous" after "Assassin" and before its strength (*Assassin Venomous Elite Goblin*), and a green droplet at the tile's bottom middle (`COMBAT_MARKS.venomous` on Classic, `venomMark` on every Game theme). A stack taken shows a droplet over the hero, fading over 0.25 s, with the stack count beside it once there are two or more.
- **Research:** Tower VIII's floor 40 Goal (`venomResearch`) opens Venomous Effect and Venomous Duration in the Archives, 75 levels each: each level takes 1% off a new stack's percent or turns.

Tune it with `venomousShare`, `venomPercent` and `VENOM_TURNS`.
`tests/venomous.test.ts` covers it, and `tests/threat-research.test.ts` the research.

### Ensnaring (built)

An Ensnaring enemy (`src/enemies/ensnaring.ts`) may snare the hero with each hit, so a climb through them slows the hero's Dash.

- **Who:** any enemy but a boss or Greater Boss, from Tower IX and Delve IX up, on its own roll, so it may carry any other attribute as well.
- **Share** (`ensnaringShare`): the Venomous share of the tower below, growing as it does.
- **Roll:** one `tileRandom` number per run seed, floor and tile (`ENSNARING_SALT`), straight after the Venomous roll and before the Flying, Fast and Ranged rolls (`ensnaringCells`), which carry it along.
- **Snare** (`snareChance`, by the equivalent floor): each enemy strike in a fight and each shot that reaches the hero, whatever HP it takes (a Phoenix Spark's aside), has a 10% chance, 1% more every 100 floors (20% on floor 1,000), to snare the hero, a roll of its own stream each (`stream("snares")`). A snare takes 1 tile (`SNARE_TILES`) off the hero's Dash for 200 turns (`SNARE_TURNS`). Snares add up, down to no Dash at all: Dash research, gear, Champion Status and the Dash badge all count, End Rush's own tiles never. A shorter Dash starts fewer Dash Combos.
- **Pay:** 1 Gold more (`ENSNARING_GOLD`), beside the other attributes'.
- **Look:** "Ensnaring" after "Venomous" and before its strength (*Venomous Ensnaring Elite Goblin*), and the Snare icon, a minus sign and a brown boot (`COMBAT_MARKS.ensnaring` at the right middle on Classic, the left middle under a Fast and Ranged enemy's marks; `snareMark` at the left middle on every Game theme). A snare taken shows the Snare icon over the hero, fading over 0.25 s, the minus carrying the count once there are two or more (*-2* and the boot).
- **Research:** Tower IX's floor 40 Goal (`snareResearch`) opens Snare Chance and Snare Duration in the Archives, 75 levels each: each level takes 1% off each hit's chance or each new snare's turns.

Tune it with `ensnaringShare`, `snareChance` and `SNARE_TURNS`.
`tests/ensnaring.test.ts` covers it, and `tests/threat-research.test.ts` the research.

### Shielded (built)

A Shielded enemy (`src/enemies/shielded.ts`) guards the enemies round it, so the way up asks the hero either to fight through a bubble at a cut or to fell the Shielded enemy first.

- **Who:** from Tower IV and Delve IV up, at most one a floor: when the floor rolls one, the enemy but a boss or Greater Boss nearest the way up by walking (the Tower's stairs; in the Delve the deepest on the equivalent floor, then the farthest walked), ties to the lowest row and column.
- **Share** (`shieldShare`, thousandths of a percent, per floor rather than per enemy): 1% a tier (4% in Tower IV), and 1% more every 250 floors (a little each floor) to floor 4,000: 20% on Tower IV's floor 4,000, 21% on Tower V's.
- **Bubble:** a radius of a tile, half a tile more every 1,000 floors, 3 from floor 4,000 (`bubbleReach`, `inBubble`, whole numbers: (dx² + dy²) × 4,000,000 against (2,000 + floor)²), Euclidean from tile centre to tile centre. The orthogonal neighbours are in from floor 1, the diagonals from 829, two tiles straight out from 2,000, a knight's move from 2,473, two diagonally from 3,657, three straight out from 4,000.
- **Guard:** while the Shielded enemy stands, the hero's strikes and arrows on every enemy in its bubble, itself and any boss included, do `SHIELD_CUT` (60%) less after DEF, as a parry cuts the enemy's (`guarded` in `combat.ts`). DEF is untouched, so an enemy the hero's ATK gets past stays one it can hurt. Thorns are not cut. The board sets the `guard` as it reads the tile (`guardedTile`), so felling the Shielded enemy ends the bubble at once.
- **Extras:** when no other enemy stands in the bubble, the floor adds standard enemies in front of it (`extraShare`, thousandths of a percent: none on Tower IV's floor 1, 5% more a tier after, 0.05% more a floor, without end; each whole 100% is one certain extra, the rest the chance of one more). Each is a copy of the floor's normal enemy nearest the Shielded one (else a normal, balanced enemy from the floor's curve), on the bubble's open floor tile nearer the way in with the lowest roll, else the nearest open floor tile behind it on the way back to the way in. They stand before the Fast and Ranged rolls, so they may be either.
- **Rolls:** `tileRandom` numbers of the run seed and floor (`SHIELD_SALT`, `EXTRA_SALT`) and, for where an extra stands, the tile (`PLACE_SALT`), so nothing else in generation draws differently; but extras move what stands where, so this bumped `TOWER_LAYOUT_VERSION` to 25 and the Delve's `LAYOUT_VERSION` to 27.
- **Pay:** 1 Gold more (`SHIELDED_GOLD`), beside Fast's and Ranged's.
- **Look:** "Shielded" after "Fast" and "Ranged" and before its strength (*Shielded Elite Goblin*), and its bubble: a glowing green ring of its radius round its tile, drawn over every board and above the dark (`render/shield-art.ts`). No mark on the tile. The inspect panel notes the guard on each enemy in a bubble.

Tune it with `shieldShare`, `extraShare`, `bubbleReach` and `SHIELD_CUT`.
`tests/shielded.test.ts` covers it.

## 7. Build order

1. **Schedule and census** (done): `src/enemies/schedule.ts`, this document, the census's Enemies table. No floor changes.
2. **The enemy stage, Tower** (done): count, then re-rank, and strong and elite first floors by tower. `TOWER_LAYOUT_VERSION` 22.
3. **The enemy stage, Delve** (done), by equivalent floor, replacing `guardStrengths`' fixed mix. `LAYOUT_VERSION` 25.
4. **Profiles** (done): every strength may wear every profile, with scheduled shares, and rosters by tower. `TOWER_LAYOUT_VERSION` 23, `LAYOUT_VERSION` 26.
5. **Traits** (section 6), one at a time. Fast (done): no layout bump, since nothing moves. Ranged (done): the same. Shielded (done): `TOWER_LAYOUT_VERSION` 25, `LAYOUT_VERSION` 27, since its extras move what stands where. Armored (done): no layout bump, since nothing moves. Assassin (done): the same.
