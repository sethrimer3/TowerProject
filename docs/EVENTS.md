# Events

Status: **built, on a stand-in server** (`src/events/`, `src/economy/relics.ts`, `relic-catalog.ts`, `relic-effects.ts`, `game/event-desk.ts`, `ui/events-page.ts`, `ui/relics-page.ts`, `tests/events.test.ts`, `tests/event-store.test.ts`).
Events are fortnightly sets of challenges whose missions pay **Medals**; the Medals an event pays count toward its **relics**, unique keepsakes that each give a permanent bonus.
Events open by claiming Tower I's floor 70 Goal (the `events` `GoalUnlock`); nothing counts before then.
Players see an event as the **Carnival**: every screen, Goal, message and help text names it so (the Carnival Booster, the Carnival Store, the Carnival Collection); *event* stays the code's word.

## The schedule

- An event lasts **14 days**, from a Monday 00:00 GMT (`eventAt`, `eventStartsAt`, `eventEndsAt` in `events/catalog.ts`), and the next begins as it ends.
  The clock is the server's GMT time as estimated from the Shop's last confirmed time, as the daily missions' is.
- Its missions are released over its first **8 days**: **7** on the first day, then **2** more on each of the next 7, **21** in all (`releasedBy`, `nextReleaseAt`).
  The last 6 days bring none, leaving time to finish them.
- Missions stay until the event ends; a new event starts over with new missions (Medals already claimed are kept).
- A player who opens Events mid-event gets the missions released so far.

## Themes

Every event wears a theme, by the calendar (`events/themes.ts`), which names it.
Each year opens with **New Year**, the event holding 1 January, and the rest follow in this order, one an event, the same every year:

New Year, Blizzard, Lunar New Year, Heartbloom, Aurora, Spring Rain, Jester's Revel, Dragon's Hatchery, Cherry Blossom, Honeycomb, Fairy Ring, Sunken Kingdom, Midsummer, Ember, Sandstorm, Neon, Orbit, Tempest, Crystal Caverns, Autumn Wood, Spider's Lair, Haunted Keep, Arcade, Harvest Feast, Wizard's Tower, Longest Night.

- 26 fortnights make 364 days, so about one year in seven holds a 27th event: the rare **Blue Moon**, just before the next New Year, its relics twice as strong.
- A holiday's event holds its day in most years, a few days either side in the rest.
- The first public event is New Year 2027, from 28 December 2026; events before it count back through the cycle, so none is ever without a theme.

The 27 native 192 × 64 banner scenes are in `public/assets/style/event-banner-<themeId>.png`.
`tools/prepare-event-banners.py` draws them by calendar order and writes the source and review sheets in `assets/game-sprites/`.
The art uses the shared palette and the additional swatches in `assets/game-sprites/event-banner-palette.ppm`.
The scenes keep the middle quiet for the Carnival title, countdown and Medals.
The Events screen draws the running event's scene (`info.theme`) as its banner's background, pixelated and covering it, in a square-cornered frame, under the twinkling stars.

## Missions

Every mission has **3 tiers**, each a higher target paying more Medals: **10, 15 and 20** (`TIER_MEDALS`).
A tier done waits to be claimed: its mission's bar reads *Claim*, and each press pays one tier, the first not yet claimed, into `save.medals` (`EventDesk.claim`; each mission's `claimed` counts its tiers claimed), so a mission past two tiers is claimed twice, the bar showing the next tier ready between them.
Nothing is claimed for the player, before or on opening the Events screen.
Medals left unclaimed when the event ends come as Mail (`event:<id>`, sent as it ended, doubled if boosted), and count toward its relics as if claimed; until the event server sends it, the stand-in posts it to `save.mail.stub` as the next event starts (`TODO(server)`).
A save from before claims counts its tiers done as claimed, as they were paid.
Progress is a running tally across runs; three missions (`best`) keep the most reached at once instead: a floor, or a streak.

Every event opens with four fixed missions (`FIXED_MISSIONS`), in this order:

| Mission | Tiers | What counts |
|---|---|---|
| Log in on X days | 7, 10, 13 | each GMT day the game runs during the event, once |
| Claim the Shop's free Gems X times | 7, 10, 13 | each Daily Free Gems claim |
| Take part in X tournaments | 1, 2, 3 | each tournament entered, once a tournament |
| Buy X badges | 20, 40, 80 | each badge drawn; completes outright once every badge is owned and maxed |

The rest are drawn among (`DRAWN_MISSIONS`):

| Mission | Tiers | What counts |
|---|---|---|
| Defeat X base enemies | 5k, 20k, 90k | weak and normal kills, once a tile |
| Defeat X strong enemies | 1k, 5k, 20k | once a tile |
| Defeat X elite enemies | 500, 2.5k, 10k | once a tile |
| Defeat X bosses | 150, 500, 2,500 | bosses and Greater Bosses, once a tile |
| Reach floor X in any tower | 500, 1,000, 1,500 | the highest Tower floor reached (`best`) |
| Tap X floating Gems | 12, 24, 50 | each floor Gem collected, tapped or stepped on |
| Complete X Training upgrades | 50, 150, 400 | each rank bought with training points or finished by a trainer |
| Take no damage for X floors in a row | 100, 250, 500 | the run's floors climbed without fight damage in a row (`best`) |
| Obtain X Equipment pieces | 40, 80, 150 | Equipment Chests' pieces (auto-salvaged included) and Gem pulls; merging doesn't count |
| Obtain X Equipment by merging | 10, 20, 40 | each merge |
| Claim ad Gems X times | 10, 25, 60 | each ad Gems claim, with Ad-Disable too |
| Obtain X potions | 2k, 10k, 30k | once a tile |
| Obtain X chests | 200, 1k, 3k | treasure chests opened, once a tile |
| Land X critical hits | 2k, 40k, 3M | each critical strike of the hero's, several on one enemy counting |
| Get X free upgrades | 3k, 6k, 15k | each level Free Training gives |
| Earn max Interest X floors in a row | 60, 300, 500 | the run's floors in a row paying the most Interest (`best`) |

- **Once a tile:** kills and pickups are keyed by mode and loot key (`save.events.counted`), so a tile never counts twice.
- **Streaks** (`save.events.streaks`) belong to one run (mode and seed) and start over with the next.
  A fight costing HP breaks the floors without damage from the floor it was on.
  Floors count as each is climbed for the first time in the run, a floor Skip climbs past included; the Delve counts its equivalent floors.
- Tournament runs count like any other.

### The stand-in

The event server will say each event's name, banner, missions and the day each is released, and the relics its milestones give (`TODO(server)` at `stubEvent` in `events/catalog.ts`).
Until then:

- Each event is named by its theme on the calendar.
- Missions are drawn at random from the table above (`EventDesk.release`), each kind at most once an event, from a stream saved with the profile (`save.events.rng`, seeded once from `stream("events")`), so a reload never redraws them.
- Only what the player can work on now is drawn: strong and elite enemies once their first floor is reached (as the daily missions do), Equipment and merging once Equipment is open, critical hits with Critical, free upgrades with Free Training, max Interest with Interest.
  With 16 kinds to draw from and 17 places to fill, an event can't hold all 21 yet, and a player with fewer kinds open gets fewer; a place left empty fills as soon as a kind opens.
- Its milestones give its theme's relics (`STUB_MILESTONES`, `trackRelics`).

## Relics and the track

The Medals an event's missions have paid (the tiers claimed) count toward its relics (`relicMedals`); Medals carried over, or from the weekly mission rewards, never do.
Reaching a milestone wins its relic at once, without spending anything:

| Milestone | Relic |
|---|---|
| 350 Medals | Relic 1 (rare) |
| 550 Medals | Premium relic 1 (rare), Event Booster only |
| 700 Medals | Relic 2 (epic) |
| 1,100 Medals | Premium relic 2 (epic), Event Booster only |

Relics won are kept for good in `save.relics` (each owned at most once).
Each of the 126 current relics has its own pixel sprite matching its name and event theme or tower reward, shared by the collection, event track, Store, Goals and enlarged preview.
Each relic has a rarity (`RelicRarity`): an event's first relic of each pair, free and premium, is **rare** and its second **epic**; a Store relic is epic; **legendary** ones come from the towers (below).
Every event theme has four relics: two free and two premium, the second of each pair the stronger.
Their names, what each raises and by how much are all in one place, `economy/relic-catalog.ts` (`RELIC_SETS`), by theme and the year a set begins: a later year can bring a theme new relics by adding a set, the earlier ones staying owned.
Saves keep a relic's id (`<theme>.<year>.<place>`), so names, stats and amounts can be changed freely.
A theme can also sell relics in its event's Store (`STORE_RELICS`, none yet).

### Tower relics

Every tower's last Goal, at floor 4,500, gives two relics (`TOWER_RELICS` in `relic-catalog.ts`, ids `tower.<n>.epic` and `tower.<n>.legendary`): an epic one as its reward and a legendary one as its premium reward.
Each name starts with its tower (*T:I*, *T:II*, …), to remind the player which gave it.

| Tower | Epic | Legendary |
|---|---|---|
| I | Cosmos Sack: +2% Gold Bonus | Spatial Ring: +5% Gold Bonus |
| II | Cosmic Workbench: Archives research 2% faster | Chrono Gate: Archives research 5% faster |
| III | Delver's Cloak: +2% Critical Factor | Auric Lens: +5% Critical Factor |
| IV | Really Big Sword: +2% ATK | Axe of Duality: +5% ATK |
| V | Monster Steaks: +2% Max HP | Orb of All: +5% Max HP |
| VI | Death's Rival: +5% Shroud | Starcloak: +10% Shroud |
| VII | Weapon Aura: +5% ATK / m | Stomping Boots: +10% ATK / m |
| VIII | Lucky Blade: +5% Gold Bonus | Blueprint Engine: +10% Gold Bonus |
| IX | Godshard: +5% Max HP | Mighty Shorts: Parry +2% |

Each raises its stat as a free event relic does (below), except Gold Bonus, which multiplies all Gold banked, and research speed and Parry, which work as the premium effects of those names.

- **Free relics** (and the tower relics on a Training row) raise a Training row's value by their percent: the relics on one row add into one factor, which multiplies everything else on it, so +1% on a 50% stat makes it 50.5%, and a stat can go past what training alone reaches.
  It is the whole value that grows, a row read as a multiplier included (+1% makes Silver Bonus' ×1.5 into ×1.515), and a row not yet open counts as its ×1, so +3% Silver Bonus raises all Silver found by 3% from the start.
- **Gold Bonus relics** (free, premium or a tower's) multiply all Gold banked instead, their percents added into one factor, the *Relics* line of the All Gold Bonuses box (`gold` in `RELIC_SPECIALS`): +2% and +5% make ×1.07 on every Gold a run banks.
- **Premium relics** give what training can't: a stat past its cap (Super Critical Chance, Parry, Lifesteal, Multishot Targets), chances (Golden, Treasure and Stellar Floors, a chest's Double or Triple, a potion healing twice, a second free upgrade), cuts (Heart Doors' drain, Wooden Doors' toll, a boss's ATK, Training's cost) or more of something (Arcana, Overheal, Revive's HP, Interest's cap, research and trainer speed, materials, XP, Arcanite).
  Their texts and where each applies are in `economy/relic-effects.ts` (`RELIC_SPECIALS`); a boss's ATK cut and the shroud's share on later strikes count in every fight's prediction and its playback alike.

## The Event Booster

A Shop offer (`eventBoost`, $9.99, sku `event_booster`, sold on the Events page, not the Shop page) bought once each event (`boostRefusal`):

- Doubles every Medal the event pays, those already claimed too (`boostEvent` credits them again), and those claimed or mailed after.
- The doubled Medals count toward the relics.
- Opens the event's two premium relics.
- Gives 100 Gems and 5 [gifts](gameplay/currencies-and-shop.md#gifts) (`EVENT_BOOST_GEMS`, `EVENT_BOOST_GIFTS` in `shop/entitlements.ts`, granted with the item).
- Makes training ×1.25 as fast until the event ends (`EVENT_BOOST_TRAINING`), a factor of its own that multiplies every other training speed: `ShopDesk.buy` saves the event's end on the device's clock (`save.events.trainingUntil`, kept by Erase All and a new event), and `trainingPace` adds it as a window (`TrainingPace.event`).

Its offer lists each reward on a line of its own with its icon (`eventBoostPerks`, `ui/event-boost-offer.ts`), on the Events page and in the Familiars tab's offer.

The Familiars tab offers it too, when a press finds too few Medals.
It is real money: until the store is connected it is granted only in Dev mode or with free purchases.
The events boosted are kept by Erase All (`save.events.boosted`), since they were paid for.

## The Store

The Events screen has three tabs: **Missions** (the relic track, the booster and the missions), **Store**, which sells for Medals (`events/store.ts`), and **Familiars**, where Medals hatch and grow them ([Familiars](gameplay/familiars.md)).
The Store sells:

- **Currencies**: 150 Gems and 15 Arcanite on one row, 40 Medals each; then one box an element's Bars, 25 for 30 Medals (the 250 Ore they smelt from at the Forge's 10:1, without the wait).
  Each bought raises its price (25 Medals for Gems and Arcanite, 5 for Bars), until the next event starts every price over (`save.events.bought`).
- **Epiphany**, under the Currencies: 1 Inspiration for Gems, 25 for the first and 25 more for each bought that event, and 1 Breakthrough point for 100 Medals, once an event (`EPIPHANY_OFFERS`, counted in `save.events.bought` as `epiphany:<id>`, so a new event starts both over).
  A Gem price short of Gems turns red and, pressed, says how many more Gems it needs and offers the Shop; Breakthrough reads *Sold out* once bought.
- **Themes**: one UI theme (250 Medals) and one Game theme (450 Medals), each bought once for good, adding +1% and +2% to all Gold banked (the *Event Collection*).
  An event named as a theme features that theme, and no other event does; the others take turns, each kind on its own, one an event.
  A theme added later joins the turns from its `since` day on, leaving what earlier events featured as it was.
- **Music**: bonus tracks, sold in every event, each joining the play sequence for good and adding +0.8% to all Gold banked (`events/music.ts`).
  None yet: the section reads *Come back in the future for new songs!*
- Classic, each kind's free look, is every hero's from the start and pays nothing.
- A price short of Medals turns red; pressing it says the missions pay more.
- Each offer stands in a thin square-cornered box, framed like the other panels under the PNG kit.

## Screens

- **Events button** (`#events-button`, a pennant, `eventIcon` in `ui/dom.ts`): the time the event has left (*7d20h*), with a dot while a mission is new to the Events screen, has a tier to claim, or is finished and hasn't been seen moved under the rest (`EventDesk.waiting`).
  In the forest it stands in the actions column under the Tournament's; inside a run, in the run's menu.
- **Events screen** (`ui/events-page.ts`): an X back to the page that opened it; the currencies bar over it, as over the Upgrades page; the banner (*STARLIT CARNIVAL* over the event's name on the event's own banner scene, `event-banner-<theme>.png`, in a square-cornered frame, with stars twinkling at each side, `BANNER_STARS`, still under Reduce Motion) and the days and hours left; the Challenges (missions), Store and Menagerie (familiars) tabs (see The Store above), Challenges first each time the screen opens, holding the relic track (a bar filling with the Medals toward the relics, to the last milestone, and reading the Medals won, its free relics above and its Event Boost relics below, each row named on its left, each relic lit and checked once won, a premium one locked without the booster, and each pressed (not on a resting mouse) showing its name and bonus as the Relics screen does, without its golden rays and sparkles, and an Event Boost relic then a line under its bonus: *Get event boost to unlock.* in red until the Event Booster is bought, *Event boost relic unlocked* in green after, and until it is won the Medals still to earn for it, `boostNote`); the booster's offer, or that it is active; how many missions are out and when the next come; then the missions.
  Each mission shows what its next tier to claim asks, *X/3* (the tiers claimed) and the Medals that tier pays (doubled once boosted) at the right of its name, and its bar; new ones wear *NEW*.
  Once a tier is done, the mission's border and bar turn gold and the bar reads *Claim* followed by that tier's Medals and the Medal icon (shown there instead of beside the tier count); pressing it pays them, flying from the bar to the Medals in the banner, which count them as they land (`flyToPurse`), nothing to press away, and the mission already shows its next tier, *Claim* again if that one is done too.
  A mission whose third tier is claimed stays where it is for 2 seconds, then slides under the rest (`save.events.moved`).
- **Relics button** (`#relics-button`) in the forest's menu, once Events are open or a relic or Divine Relic is owned, opens the **Relics screen** (`ui/relics-page.ts`): a section for each rarity (Rare, Epic, Legendary), each with a grid of the relics of that rarity won, small (*None yet.* while it has none).
  After the rarities, the gold **Divine** section holds the Divine Relics (`src/divine.ts`, docs/agents/divine.md): unique gifts of the builders, with no bonus, each raised like a relic when pressed, its name, what it does and *Tap anywhere to dismiss.* under it.
  Above them, the **Gifts** section, closed until opened and kept open or closed (`save.gifts.expanded`): its heading the weekly prize's gift box, *Gifts* and, once any are received, their number, *(12)*; inside, *Memories of the gifts you've received. Their bonuses stack multiplicatively alongside unique relics.*, then the gifts owned, grouped and coloured by rarity, a row each: its icon, how many are owned (*3x*) and one gift's bonus.
  The ? adds the gifts' totals by stat under the relics'.
  Pressing one (never a mouse resting on it) raises it to the middle of the screen at full size, only its name and bonus written under it (`ui/relic-pop.ts`, shared with the Events screen's track and the Goals page).
  Golden rays and sparkles turn behind it only when the relic has just been won (`showRelic`'s `obtained`: a relic Goal claimed), never when one already owned or still to win is looked at.
  The **?** beside the title says that every relic's bonus stacks and that relics come from progress in the towers' Goals and in limited-time Events, over a table of the relics owned's bonuses totalled by stat, with how many relics give each (`relicTotals`).
  Access to Everything adds New Year's and Tower I's relics as placeholders, so the screen can be seen before any relic is won.

### The forest's menu

The hamburger now stands at the top of the forest's actions column too, holding Settings, Missions, Relics and Mail (while there is mail) in one row; the Tournament's and Events' buttons stand under it, always in sight.
Inside a run the menu holds Settings, Research, the Tournament's (once entered), Missions, Events and End Run.

## Future

- The event server: each event's missions, their release days, banner and relics.
- The bonus tracks, and the music that plays them.
