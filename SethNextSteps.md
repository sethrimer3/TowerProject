# Seth's next steps

> **AI agents:** this is a temporary to-do list from a team meeting.
> Check off each box in the same change that finishes it.
> When every box below is checked, delete this file (and say so in that change's DEVLOG line).
> Items marked **Ask Seth first** are open-ended: ask Seth to decide before you start on them.

Already done and left out on purpose: the Assassin, Venomous and Ensnaring enemy attributes (Towers VII to IX), the old Assassin's retheme as the Rogue, the Equipment Forge tab (ore to bars), the equipment material retheme, the Equipment UI cleanup, and the stub tile icons for the new attributes.

Who does what: **Codex makes every sprite** (Part 1).
**Claude does everything else**: code, systems, mechanics, settings, docs and tests (Part 2), including wiring in Codex's sprites once they land.

## Part 1: Sprites and graphics (Codex)

### Art rules for every sprite below

- Outlines are orthogonal only: no diagonal corner pixels, on anything.
- No half-pixel art on small props (crates, barrels, plants and the like).
  The one exception is the 0.5-pixel status effect icons below, which Seth asked for.
- Use colours from our palette.
- Status effect icons are drawn without an outline of their own: the game adds a coloured breathing outline round them (`src/sprites/status-outline.ts`).

### Enemy attribute icons

- [x] Replace the stub tile marks for the new attributes with finished icons: Assassin (`combat-assassin.png`), Venomous (`combat-venom.png`) and Ensnaring (`combat-snare.png`), drawn on enemy tiles in `src/render/tile-painters.ts`.
  The Assassin icon is a dagger dripping a drop of blood.
  Every attribute's icon sits in one row along the foot of the enemy's tile, alphabetical left to right (`ATTRIBUTE_ROW`), so keep each icon small (about 7 to 10 pixels wide, 8 or 9 tall) and readable beside the others.
- [x] Replace the "minus and foot" movement debuff stub (the Ensnaring icon, also shown over the hero when a snare lands, `src/render/effects/snare-boot.ts`) with a finished movement debuff icon.
  The tethered boot is used in play and the Status Effects tab also previews a jaw trap.

### Status effect icons in two sizes

The status effects shown on the board today: burning (`familiar-burn.png`), stunned (`familiar-stun.png`), shocked (`status-shock.png`), venom (`combat-venom.png` over the hero) and snared (`combat-snare.png` over the hero).

- [x] A **1-pixel** version of every status effect icon: one art pixel is one of the board's pixels (a tile is 24 of them), the same size as every other sprite on the board.
- [x] A **0.5-pixel** version of every status effect icon: the same icon at the same size on the board, drawn with pixels half as wide (48 to a tile), for finer detail.
- The finished pairs keep the existing ids and add a `-half` suffix for the finer PNGs, listed in `HALF_PIXEL_STATUS_ICONS` and selected by the existing Dev setting.

### Enemy sprites for the new attributes (optional, for fun)

An enemy with one of these attributes does not have to change sprite.
These are extras.

- [ ] Venomous: a serpent sprite.
  **Ask Seth first:** confirm a serpent, and whether it replaces the enemy's own sprite or is used only sometimes.
- [ ] Ensnaring: a creature sprite.
  **Ask Seth first:** which creature (nothing chosen yet).
- [x] Assassin: a base Assassin enemy sprite, the way Flying enemies get their own variants.
  The Rogue stays its own enemy and keeps the old Assassin art (`enemy-assassin.png`), so this is new art.

### Catacomb ingot stamps

- [x] Stamp each Catacomb ingot icon (the single bars, `catacomb-ingot-*.png` and `catacomb-ingot-ui-*.png`) with an oval indent on its top showing its rank: Brass I, Iron II, Steel III and Nickel a star.

### Equipment Forge art

- [x] Replace the stub Fire, Water, Air and Earth Bar sprites (`BAR_ROWS` in `src/ui/equipment-icons.ts`, `equip-bar-*.png`) with side-view bars, each stamped with its element's symbol and in that element's primary palette colours.
  They must look clearly different from the Catacomb ingots.
- [x] Polish the four ore symbols (`MATERIAL_ROWS`, `equip-whetstone/hobnails/padding/rivets.png`).
  Keep them abstract glyphs, not lumps of metal; they work now and only need to look better.

### Biome art for Towers III to IX

Each Tower's biome is set in `TOWER_BIOMES` (`src/biomes.ts`), mildest to most extreme: III Prairie, IV Savanna, V Bamboo Forest, VI Rocky Ruins, VII Mountains, VIII Swamp, IX Jungle.

- [x] Outside art for each of those biomes (ground, props, landmarks), in the style of Tower I's forest and Tower II's Sunken Sands (`docs/agents/desert.md`).
  Until a biome has its art, its Tower's outside draws the forest clearing.

## Part 2: Systems and mechanics (Claude)

### Status effects

- [x] Give every status effect's board icon a one-pixel orthogonal outline in its own colour (bright orange fire, green poison, and so on), all breathing together slowly from a lighter tint to a near-black shade.
- [x] A Dev setting that switches the status effect icons between the 1-pixel and 0.5-pixel sets (Codex's art in Part 1; until it lands, both settings show today's icons).
  When the 0.5-pixel art lands, add each pair to `HALF_PIXEL_STATUS_ICONS` in `src/sprites/status-outline.ts` and the PNGs to the sprite inventory (`npm run sprites:manifest`).
- [x] Merge the Tileset Lab and the Arcana Effects Lab into one Developer Sprites Lab, each in its own tab.
- [x] Add a Status Effects tab to the Developer Sprites Lab showing every status effect icon animated with its breathing outline.

### Enemy attributes

- [x] Show every attribute's icon in one row along the foot of the enemy's tile, alphabetical left to right, in the Classic art, the Game themes and Battery saver.
- [ ] Wire in Codex's attribute sprites (serpent, Ensnaring creature, base Assassin) once they exist: an enemy with the attribute may wear its sprite, keeping its stats.
  The icons in the row already show every attribute, so the sprite is only for fun.
  **Ask Seth first:** how often an attributed enemy wears the attribute's sprite, and which sprite an enemy with several attributes wears.

### Biomes for Towers III to IX

- [x] Give each Tower a biome, mildest to most extreme, in one table (`TOWER_BIOMES` in `src/biomes.ts`): moving a biome to another Tower is changing its number there.
- [ ] Build each biome's outside as Codex's art lands (Part 1), following the Sunken Sands (`DesertWorld`, `docs/agents/desert.md`): its layout, ground and props, and `outsideArt` in `src/biomes.ts` pointing at it.
  **Ask Seth first:** whether a biome also changes its Tower's floors, and what each biome should include (Seth keeps the plan in the team's Google Sheet).
