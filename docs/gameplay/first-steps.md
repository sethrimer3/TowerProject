# First steps

A new profile opens on a black screen headed *Welcome to Tower Delve!*, asking you to select your hero avatar.
Original, Woman and Androgynous each stand in a box with the name below.
Tap a box to choose it: its hero slowly turns round, breathing, and the others fade a little.
Then press **Select**, and the screen fades into the game on the Tower's first floor.
Change the appearance anytime under **Hero skin** in Settings → Visuals.
Your choice is cosmetic and follows you through the Tower, Delve, outdoors and the Proving Grounds.
Alternate Game Themes keep their own board art.

## Interface sprites

The game uses matching pixel-art controls, icons, cards, heroes, enemies, pickups, terrain, buildings and dungeon decorations by default.
A loading screen, a little tower room building itself under the loading text, waits for the artwork and fonts before the game appears; if loading fails, use Retry after checking your connection.
Settings → Visuals offers **Animations** and **Square doors** as independent checkboxes; both start off and remember your choices.
Animations enables subtle potion bubbles, occasional key shines and a small idle motion after the hero stops.
Torches always burn with a live, flickering pixel-art fire; Reduce motion holds it still.
In Classic dungeons, walls and closed doors block torchlight and cast shadows; opening a door lets the light through.
Items, monsters, the hero, mushrooms, wooden crates, barrels, small standing plants and torch stands cast shadows only from torches that can reach them.
Broken crates stop casting shadows, and a torch's flame never casts its own shadow.
Larger flying crate and barrel fragments cast faint torch shadows for a moment as they scatter, fading away within about half a second.
In the forest, it also makes the Blacksmith’s window fire flicker, its hanging sign sway slowly and faint pixel smoke rise from the chimney.
Reduce motion keeps the Blacksmith still.
The skull and crossbones shown when the hero falls also uses matching PNG art, with a short animation while Animations is on.
Reduce motion keeps these frames still; movement and combat stop the hero's idle motion.
Outside, cloud shadows drift across the ground, trees, buildings and hero, shifting over taller surfaces.
Soft shafts of sunlight shine through the moving cloud gaps, with fainter rays during rain and storms.
They descend steeply with softly fading edges and low opacity so the pixel art remains clear.
Weather preserves the artwork's colors: passing shadows darken locally and sunlight follows the shafts, without a full-screen gray or yellow filter.
The one exception is a calm evening, when a warm sunset glow of gold and rose lies over the clearing and the lake.
From 10 pm to 6 am on your own clock it is always night outside, as a hint of the hour.
The whole scene dims under a silvery moonlight, still clear enough to find your way.
The Blacksmith's forge and the Mausoleum's sconces burn as bright as by day against the dark.
A night is calm, windy or rainy, as days are.
Reduce motion keeps the cloud shadows still too.
World pickups and chests have thin gold pixel outlines, the hero and staircase sprites have blue outlines, and doors have black outlines.
Square doors uses tile-filling rectangular doors with the same key and HP requirements as before.
**Pixel-perfect scaling** (off by default) draws every art pixel on the board the same size, a little crisper on high-density phone screens, with the camera and hero moving a whole pixel at a time.
**Display FPS** (off by default) shows at the screen's top right how many frames were drawn in the last second and how long the slowest of them took.
Under Dev Mode, **Debug mode** shows live rendering stats under it: frame rates, frame times, draw calls, pieces in view, shadows and particles.
Its buttons export the full report as a JSON file, copy it, or start counting again.
Tower I sprite floors mix large slabs and smaller bricks with connected joints across neighboring tiles.
Tower II has warm limestone walls and rectangular paving; Tower III has cool basalt walls and octagonal paving with small square insets.
Each of these two towers keeps its own single floor-and-wall tileset throughout the climb while the Classic Game theme is selected.
Choose another owned UI or Game theme in Settings to change its appearance.
The default Medieval and Classic interface looks use the sprites; other UI themes override them.
Their HUD, buttons, panels and game viewport share continuous, evenly sized pixel borders.
Enable **LEGACY BORDERS** in Settings → Visuals to use the previous ornate borders; your choice saves immediately.
The game viewport keeps a matching frame with either choice.
Other Game themes override world sprites independently, and returning to Classic restores them.
small navigation and close marks, slider tracks and handles, reward stars, and the Gold-bonus and enemy-odds popup frames share the pixel-art look.
Sliders still work with pointer or keyboard input and show their values as live text.
The default interface uses custom pixel lettering, with button frames that leave room for text and icons. On phones, ad controls stack and Training values sit above their purchase buttons.
The Classic board kit also uses pixel lettering for damage, rewards and other annotations, plus matching Target, Ignore, skipped and blocked tile marks. Torch lighting follows the active sprite shapes.
With environmental decoration enabled, the Classic sprite kit also gives pools, vine leaves, flowers and glowing mushrooms matching PNG artwork, preserving their locations, water movement and interactions.
Moss uses continuous world-space pixel detail across tile edges, and Classic sprites retain native pixel detail at every board size.
Moss grows under doors too, so an opened doorway shows the moss that was beneath it.
Tower II's halls are dry sandstone: sand drifts against the walls instead of moss, and fallen stone, broken pottery, old urns, dry scrub and bones lie about.
The hero leaves faint footprints wherever it walks over the sand.
Plants, flowers and vine leaves near a tile's edge spill onto the next tile whole, rather than being cut off at the seam.
In the Classic Game theme, a door that opens splits down its middle, and its halves slide apart and fade out in about a quarter of a second.
In the forest, the Classic sprite kit shows the enormous lower bases of the Tower and Delve mountain extending beyond the top of the view.
Oak, birch and pine crowns span several tiles above smaller trees, bushes, ferns, rocks, logs, stumps, flowers and mushrooms, with paths, entrances, building yards and the mode sign kept clear.
The whole 20-column Tower clearing is walkable wherever grass or dirt is clear of trees, rocks and buildings, including the path and grass on the right.
Walk onto a left or right edge tile to enter the adjacent unlocked tower's clearing, or use the side arrow.
Tower I's west path leads to a quiet lake with a wooden dock and a fisherman, available before Tower II opens.
Walk onto the dock to visit the fisherman.
He asks you to come back at character level 10; from level 10 onward, he takes you out to sea to choose a trial.
Close the dialogue with Farewell or Escape; it does not repeat while you continue along the dock, but he greets you again after you leave it and return.
Follow the path east to return to Tower I, or use the right arrow.
Reloading at the lake or on the dock restores your location.
Tower II stands far from the forest, in the Sunken Sands: open sand round a sandstone tower half buried in drifts, with the caravan that brought you resting by the west road, a ruined gate over the path, a sunken temple, an obelisk, columns, a giant stone head, an old well and dunes.
The first time you travel there from Tower I, you see the caravan's journey: forest gives way to scrub and dunes over a starry night.
A tap skips it, and it never plays again.
Its ground has rolling dunes: by day they cast short shadows down and to the right, and on an evening the low sun throws long shadows east from every ruin and the tower.
It never rains there; the weather is sunny, a long evening, or cloudy, when nothing casts a shadow.
Its nights are calm or windy.
Towers III to IX each stand in their own land, gentlest first: a prairie, a savanna, a bamboo forest, rocky ruins, mountains, a swamp and a jungle.
Each keeps the forest's paths and buildings, with its own ground, plants and landmarks in place of the trees.
Your hero leaves footprints on the sand, though not on the old road; the wind fills each one in over about a minute.
The new screen pauses for 0.1 seconds before your hero walks in from the opposite side; movement waits until the walk finishes.
Fast transitions shorten the walk, while Instant transitions and Reduce motion keep the pause and place the hero directly on its landing tile.
Grass still moves around the hero; turning environmental decoration off hides that grass and extra floor plants while keeping the forest's trees and rocks.
Inside the Tower, the Classic sprite kit uses fitted stone floors and joined masonry walls with visible tops and south-facing wall faces.
In the Delve, rough stone and packed earth form adjoining patches of floors and walls, with stepped soil edges and matching biome colors.
Walls have six variations of their tops and south-facing faces, with fitted masonry, broad fractured bedrock or packed earth, plus matching diagonal corner pieces.
Earth and stone interlock at their edges and diagonal joins on both floors and exposed walls.
Walls keep a broad textured edge and recede through connected shades of stone or earth into the shared black interior.
The shading follows room boundaries continuously across tiles and around corners, while south-facing wall faces keep their visible height.
Occasional chipped joints, rock fractures and embedded roots or earth layers span adjoining wall tiles, chosen to fit the surrounding edges while leaving most surfaces quiet.
Tower masonry also has repaired mortar joints, shallow spalled flakes and worn chisel marks that fit broad edges, thin strips and sheltered faces.
These interior tiles remain with environmental decoration off; torchlight follows the selected floor's seams, and movement, doors and map layouts stay the same.

## The HUD

Health, combat stats and keys fill the upper part of the player panel.
The portrait sits below them beside the limited-use inventory, with your level and XP bar underneath the hero.
Once Shrines are researched, the separate Shrine progress bar appears below XP and still opens your boon choices or collected boons.
On narrow phones, inventory controls wrap and the Menu, Shop and play/pause buttons keep room for their labels.

## The first runs

A new game starts inside its first Tower run with a hand of one card, **Stairs**.
Erasing everything from Settings starts the game again the same way: the welcome and its choice of hero avatar, then a new climb on the Tower's first floor.
Until the Inspiration tree's **Auto-Climb** is owned, the hand moves only when you press a card: the hero heads for that card's target, and once it gets there the hand waits for your next press (see Pressing a card in hand-and-cards.md).
A note over the board, headed *Welcome, adventurer!* and then *Tap the Stairs card to climb*, says each card sends the hero toward what it names, while a hand points at Stairs; play and the speed arrows stay closed until Stairs is pressed, and the hero then walks at 2 steps a second.
Floor 1's stairs always stand open, so Stairs climbs it, paying the run's first Inspiration; floor 2's stairs are behind a gold door Stairs can't open.

### The Divine Portal

On floor 2 of that first climb a golden portal swirls a few steps from the way in, sparks circling its rim: the **Divine Portal**.
Tapping it says *Divine Portal* and *A unique opportunity.*, and the hero walks to it; nothing else on the floor can be reached, and the climb can't be ended yet (the End Climb buttons stay hidden).
Stepping in plays the warp's sound, the floor fades, and the hero arrives on floor **999999**: a quiet room walled round its edge, a torch lit in each corner, and a sparkling golden chest in the middle.
Tapping the chest says *Divine Relic* and *A unique opportunity, granted by the builders themselves.*; in this room the hero walks wherever you tap, and the only sound is the relic's hum, louder the nearer the chest.
Opening the chest gives the **Chrono Anchor**: it rises to the middle of the screen in golden light with its name, *A unique, one-in-a-trillion artifact, enabling you to loop through time.* and *Tap anywhere to dismiss.*
Once dismissed, a second portal opens at the top of the room; tapped, it says *Divine Portal* and *Return to source.*, and stepping in brings the hero back to floor 2's entrance, the floor starting again.
The portal never appears again, and the Chrono Anchor stays in the Relics page's gold **Divine** section for good.
Holding it is what lets a climb end and begin again, keeping what was earned.

The first time no card can take the hero further (back on floor 2 with the Chrono Anchor), a note says the Inspiration the run earned unlocks new abilities and to press **End Climb**, which pulses slowly until it is pressed.
Ending that first climb also opens the Codex's **Story** tab, its Intro telling the tale so far.
Back in the forest the story comes first, in four notes over the board, each tap showing the next while the time loop's infinity symbol draws further across their header, closing on the last.
Until the last note is tapped, nothing else on the screen can be pressed.
Only one lesson shows at a time, each waiting for the one before it to finish, and the forest's *Tap Enter* hint stays hidden while one shows.
In the forest a note then says to spend the Inspiration, a hand pointing at the **Upgrades** tab, while **Door & Key** can be bought.
On the Inspiration tree a note asks you to unlock Door & Key, a hand pointing at it; once it is bought, the note says Door and Key have joined your hand, that in a run they collect keys and open doors, that each door costs 1 key, that with no key some HP can break down a Wooden Door, that the tower's other items become accessible later as you unlock their cards, and to press the Tower button to go back, a hand pointing at it until you press it.
Back in the forest a note says *Tap Enter to start climbing the tower.*, a hand pointing at **Enter**; pressing Enter dismisses it, as tapping the note or entering does.
In that run a note asks you to press Key and Door, a hand pointing at each, until you press one of them.
Ten steps into that run's first floor, a hero slower than 3 steps a second is paused once, a hand pointing at the › beside play, until you press it to walk at 3 ([Play, pause and speed](hand-and-cards.md#play-pause-and-speed)).
When the hand is stuck again with an enemy in the way, while **Enemy** isn't owned and you hold the Inspiration it costs, a note says an enemy blocks the way, that the Enemy card on the Inspiration tree lets you fight it, and to press End Run, which pulses again; the forest, the Inspiration tree and Enter then lead you to Enemy and back as they did for Door & Key.
Reaching floor 4 of a climb while Enemy is owned and **Auto-Climb** isn't, the hero stops and a note says you can end the climb now to unlock Auto-Climb: end it from the menu, then spend its Inspiration on Auto-Climb on the Inspiration tree.
The climb stays paused until you tap the note, which dismisses it for good (ending the climb does too).
In the first run inside after **Auto-Climb** is bought, a note says Auto-Climb moves the hero for you: it heads for the target of the first card in your hand with an open path to it, and pressing a card goes for that card's target first; the hand plays on under it, and tapping the note or pressing a card dismisses it.
Once the **Archives** skill is bought, in the Tower's forest a note says research is unlocked and to press the **Research** tab, a hand pointing at it and a red dot on it; until you open the Research page, nothing else in the forest can be pressed.
On the Research page a hand then points at its **Archives** tab, and nothing else on the screen can be pressed until you press it.
The Archives tab then shows a note: pay the archivist Gold to research permanent upgrades, and Gems rush research and hire more archivists to research more at once.
Until that note is tapped, which ends the lesson, the other tabs can't be pressed.
The first time training points can be spent, in the forest a note says that after levelling up you can spend points to increase your stats, a hand pointing at the **Research** tab.
On its Training tab a note says *Spend training points to upgrade your stats.*, with a hand on each training-points button you can press, until you tap the note, which ends the lesson.
Once **Trainers** is bought, the forest says to press the **Research** tab to hire your first trainer, a hand pointing at it and a red dot on it.
On its Training tab a note headed *A gift from your family!* says *Here's 50 Gems and 100 Gold to get you started.* (the currencies as their icons), with a **Claim** button that pays them, the only thing to press there until it is pressed.
A hand then points at the button that hires a trainer for 50 Gems, and nothing else can be pressed until it is; after a reload the forest holds you to the Research tab until then.
A note then praises you for hiring a trainer for your hero: the more they train, the stronger they get and the higher they can climb, so start training and hire more trainers as soon as you can.
Tapping it ends the lesson (the training points' note waits until then).
Hiring that trainer also reveals [Arcana](arcana.md) on the Gear tab.
When a Tower Goal is ready to claim, the Tower's forest says Tower Goals are ready to claim, every ten floors climbed paying a Goal reward, a hand pointing at the **Goals** button, until you open the Goals page.
While the Delve is open, the forest's next note says to follow the path down and enter its cave, the hand pointing at the sign at the foot of the forest path, until the Delve is opened.

## The tab bar and the forest sign

The tab bar along the bottom is one strip of icons, the open page's lit: the board (its icon the Tower's or the Delve's, whichever is active), Upgrades, Deck, Gear, Research and Shop.
Tower and Delve share the one board button: a large sign stands at the foot of each forest's path, the other place's icon beside a down arrow, and tapping it or walking the hero down onto the path's last tile goes to the other forest.
The Delve is open only while its competition is open for entry, twice a week once it is unlocked: only then does the Tower's forest show its sign, and the Delve's cave is the way in (`docs/TOURNAMENT.md`).
The Delve's forest always shows its sign back to the Tower's, and its **To Tower** button (where the Tower's forest has Goals) goes there too.
Its **Enter** button wears the cave, and tapping anywhere in the cave's dark mouth walks the hero to the entrance, as tapping the Tower's arch does.
The Delve's forest is the cave alone: the Blacksmith, the Tournament Hall and the Mausoleum stand only in the Tower's.
If Delve entry closes while the Delve's forest shows, the game goes back to the Tower's forest at once and says *Delve entry has closed*, until a click.
A forest run's hero starts partway up the path.
The dirt path has patches of packed earth, gravel, pebbles, cracks, scuffs and fallen leaves, with grass along its edges; these details do not change where the hero can walk.
Reloading mid-Delve-run opens the Delve where it was.

## Rating the game

Once a new tower opens, a Play Store button stands over the forest's top-left corner every time the hero is in the forest, until it is tapped.
Tapped, it asks *Enjoying the game? Post a review!* under five stars: **Review** opens the game's Play Store page to rate it, **Later** (or closing the dialog) brings the button back once the next tower opens, and **Never** stops it showing.
After Review or Never the button never shows again.

## Moving by hand

In the forest before a run, a tap on an open tile walks straight to it, and a tap anywhere in the Tower's arch walks to the entrance under it, beginning a climb.
The line under the forest says *Tap Enter or the tower entrance to begin a climb.* (in the Delve's forest, *Tap Enter or the cave entrance to begin a delve.*), as does the status line when a run ends.
With Dev mode on, swipes and the keyboard arrows / WASD also step the hero one tile in any cardinal direction, in the forest or inside a run.
Monsters on manual routes are fought even when lethal.
Missing keys stop movement at the necessary door, with a fading red X; unreachable wall targets get the same feedback at the tapped spot.
Routing prefers an available detour over a door for which no key is held.
Inside a run, where the hand moves the hero, a tap on a tile highlights it and shows what's there (a monster's stats, an item, a door's keys); it leaves the hand playing.
The highlight is three fine gold lines that trace round the tile from 12 o'clock, clockwise, each at its own pace, pale at the front and settling to gold, then glowing softly.
Settings → Legacy highlight and path brings back the old glowing box, which Battery saver always uses.
With Dev mode on, the hero can also walk by hand inside a run: a second tap on the highlighted tile walks there, fighting monsters and collecting items along the route.
A pickup's box shows what it gives with every bonus counted, as its icon and +N (a key's keys, a potion's full heal, a shard's ATK or DEF), and a lit torch's says Torch.
Pressing play clears the highlight.
On a plain floor or wall tile the highlight and its box fade away on their own, shown for 2 seconds and gone over the next.
A potion's box also says how much HP it restores (a percent potion its share of max HP too).

## Tab dots

While a Deck lesson is waiting, its tab carries a red dot.
After a card levels up or joins the deck, the Deck tab carries one with a number until you open it: the new cards and the cards ready to ascend with the Rubies and Gems to pay (see Card levels in hand-and-cards.md).
The Upgrades tab carries one too, once the first run that earns Inspiration is over, until you open it; and whenever a run that earned Inspiration ends, the Upgrades tab and the Inspiration tab on that page carry one in the forest while you hold enough Inspiration to buy a skill there, until you look at the Inspiration tree (likewise a Tower Goal claimed, which pays a Breakthrough point, once the Breakthrough tree is open, for the Breakthrough tab); and so does the Gear tab once a first provision opens, until you open it.

The game loads its sprites from two shared atlases, which keeps downloads small.

### Developer Sprites Lab

**Settings → Dev → Developer Sprites Lab** gathers the game's art previews in five tabs. Choose Tilesets, Arcana Effects, Enemies, Status Effects or Codex Art.
None of them change your run, your themes or your save.

### Preview experimental tilesets

Open the Sprites Lab's **Tilesets** tab to compare three experimental designs with all nine current Tower tilesets, the additional Tower I palettes, and all ten Delve palettes.
Every slide shows the same example room, hero and props; the preview never changes your run or equipped theme.
Use the left/right buttons or arrow keys to move between slides, and Home/End to jump to the first/last.
Copy example name gives you an ID such as **EXP-A: Iron Citadel** to share through Discord or text.
There are no in-game votes; Back or Escape returns to the Dev menu.

### Compare Arcana effects

Open the Sprites Lab's **Arcana Effects** tab to compare the current effects with pixel-art proposals for all nine Arcana, plus eight research effect examples.
Before and After show the same room and animation time, beside each other on desktop and stacked on phones.
Use the arrows to browse, Pause to hold the animation, the timeline to inspect a frame, and Restart to replay from the beginning.
Short impact flashes play at one-third speed on both sides to make them easier to compare.
Reduce motion starts the examples paused; you can still choose Play or inspect frames with the timeline.
Aurum Bloom currently has no dedicated animation; its After example proposes a new gold-petal burst.
These examples leave your active run and equipped effects unchanged, and require no purchases or unlocks.
Copy example name gives you a stable ID and name to share through Discord or text; Back or Escape returns to the Dev menu.

The Arcana Effects Lab research slides cover Phantasm Stun, Necrotic Freeze, Voidwell Damage, Extra Voidwell, Overseer Zap and Thunderbolt Expansion.
Each keeps the current field or reused impact in Before and shows proposed status markers, damage pulses, twin pixel vortices, targeting marks or splash rings in After.
Research previews use the same pause, replay, scrub and copy controls and never enable research or alter combat.

Ricochet Shock and Time Dilation Damage Reduction also have comparison slides, bringing the lab to seventeen examples.

### See every enemy

The Sprites Lab's **Enemies** tab shows every enemy as the board draws it, with the name the game gives it.
Each enemy appears plain, then with each attribute: Armored, Assassin, Ensnaring, Fast, Flying, Ranged, Venomous, Shielded and Aggroed.
Pick the Roster or the Legacy Enemies, and filter by profile (attack-heavy, balanced or defense-heavy) and rank (Weak to Greater Boss).
Assassin, Ensnaring and Venomous each have their own species in every profile and rank.

### See every status effect

The Sprites Lab's **Status Effects** tab shows each status effect's icon up close, with the coloured outline it wears on the board, breathing slowly light to dark.
Its 1-pixel and 0.5-pixel buttons switch between the two icon sets there; the 0.5-pixel icons wear a half-pixel outline.
Their new lightning and hourglass-shield feedback is used in Classic; the remaining proposals stay experimental.
With Classic artwork, Golden and Stellar Gems have distinct sprites, Stellar Gems twinkle, and Phoenix Spark shows a small phoenix animation.
Reduce motion freezes these effects; the Animations setting also controls the Phoenix, shock and protection motion.
Epic through Ancestral equipment has distinct rarity borders, and the two Respec skills have separate icons.

### See the original enemy concepts and biome art

Open **Codex Art** to compare the original Venomous, Ensnaring and Assassin prototypes.
The tab also shows the original Assassin prototype, attribute marks and equipment art.
Compare the new ground, plants, rocks and landmarks for Prairie, Savanna, Bamboo Forest, Rocky Ruins, Mountains, Swamp and Jungle in the same tab.
