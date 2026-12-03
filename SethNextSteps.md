# Seth's next steps

> **AI agents:** this is a temporary to-do list from a team meeting.
> Check off each box in the same change that finishes it.
> When every box below is checked, delete this file (and say so in that change's DEVLOG line).
> Items marked **Ask Seth first** are open-ended: ask Seth to decide before you start on them.

Already done and left out on purpose: the Assassin, Venomous and Ensnaring enemy attributes (Towers VII to IX), the old Assassin's retheme as the Rogue, the Equipment Forge tab (ore to bars), the equipment material retheme, the Equipment UI cleanup, and the stub tile icons for the new attributes.

## Art rules for every sprite below

- Outlines are orthogonal only: no diagonal corner pixels, on anything.
- No half-pixel art on small pieces (props, icons, items).
- Use colours from our palette, and follow `docs/agents/rendering.md` and `docs/agents/goldens.md` (the render and UI goldens will move).

## Enemy attribute icons

- [ ] Replace the stub tile marks for the new attributes with finished icons: Assassin (`combat-assassin.png`), Venomous (`combat-venom.png`) and Ensnaring (`combat-snare.png`), drawn on enemy tiles in `src/render/tile-painters.ts`.
- [ ] Replace the "minus and foot" movement debuff stub (the Ensnaring icon, also shown over the hero when a snare lands, `src/render/effects/snare-boot.ts`) with a finished movement debuff icon.

## Enemy sprites for the new attributes (optional, for fun)

An enemy with one of these attributes does not have to change sprite. These are extras.

- [ ] Venomous: a serpent sprite. **Ask Seth first:** confirm a serpent, and whether it replaces the enemy's own sprite or is used only sometimes.
- [ ] Ensnaring: a creature sprite. **Ask Seth first:** which creature (nothing chosen yet).
- [ ] Assassin: use the old Assassin art (`enemy-assassin.png`, which the Rogue wears now through `kitEnemy` in `src/sprites/kit.ts`) as a base Assassin enemy sprite, the way Flying enemies get their own variants.
  **Ask Seth first:** whether the Rogue enemy should be removed or keep this art, and whether the Rogue needs new art if it stays.

## Catacomb ingot stamps

- [ ] Stamp each Catacomb ingot icon (the single bars, `catacomb-ingot-*.png` and `catacomb-ingot-ui-*.png`) with an oval indent on its top showing its rank: Roman numeral I, II and III, then a star, for copper, iron, steel and nickel in that order.
  **Ask Seth first:** the game's first ingot is Brass, not copper. Confirm that "copper" means Brass (Brass I, Iron II, Steel III, Nickel star), or whether Brass should become Copper.

## Equipment Forge art

- [ ] Replace the stub Fire, Water, Air and Earth Bar sprites (`BAR_ROWS` in `src/ui/equipment-icons.ts`, `equip-bar-*.png`) with side-view bars, each stamped with its element's symbol and in that element's primary palette colours.
  They must look clearly different from the Catacomb ingots.
- [ ] Polish the four ore symbols (`MATERIAL_ROWS`, `equip-whetstone/hobnails/padding/rivets.png`).
  Keep them abstract glyphs, not lumps of metal; they work now and only need to look better.

## Biomes for Towers III to IX

- [ ] Give Towers III to IX their own biome look, chosen from: Rocky Ruins, Prairie, Mountainous, Savanna, Bamboo Forest, Jungle, Swamp.
  **Ask Seth first:** which biome goes with which tower, whether that covers both the outside area and the floors, and what each should include.
  Seth keeps the plan in the team's Google Sheet; ask for the details there before starting.
  Tower I's forest and Tower II's Sunken Sands (`docs/agents/desert.md`) are the pattern to follow.
