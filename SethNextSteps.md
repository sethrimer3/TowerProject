# Seth's next steps

> **AI agents:** this is a temporary to-do list.
> Check off each box in the same change that finishes it.
> When every box below is checked, delete this file (and say so in that change's DEVLOG line).
> Items marked **Ask Seth first** are open-ended: ask Seth to decide before you start on them.

Who does what: **Codex makes every sprite** (Part 1).
**Claude does everything else**: code, systems, mechanics, settings, docs and tests (Part 2), including wiring in Codex's sprites once they land.

## Part 1: Sprites and graphics (Codex)

### Art rules for every sprite below

- Outlines are orthogonal only: no diagonal corner pixels, on anything.
- Use colours from our palette.
- Put new PNGs in `public/assets/style/`, loose; `npm run sprites:atlas` packs them later.

### Enemy trading cards (Sprites Lab, Enemy Cards tab)

The cards are built in `src/ui/enemy-cards.ts` with CSS placeholders today: open Settings, Dev, Developer Sprites Lab, Enemy Cards, and pick "… at every tier" to see one card in all nine tiers.
Each tier is a metal: F Stone, E Copper, D Silver, C Gold, B Platinum, A Diamond, S Holo Diamond, SS Prismatic, SSS Celestial (`CARD_TIERS` in `src/enemy-cards.ts`).

- [ ] **Tier letters**: a pixel-art letter for each tier, `card-tier-F.png` … `card-tier-SSS.png` (SS and SSS drawn as one sprite each), about 14 pixels tall, in that tier's metal, with a 1-pixel black outline.
  They sit in the middle of the diagonal sash in each card's top right corner, replacing the font letter there now.
- [ ] **Tier sash**: the diagonal band across the card's top right corner, `card-sash-<metal>.png` for each of the nine metals, about 28 × 28 pixels, its diagonal edges drawn as pixel stairs.
  It replaces the stepped CSS band (`sashPolygon`).
- [ ] **Card frame**: a 9-slice frame for the whole card, `card-frame-<metal>.png` for each metal, with rounded pixel corners (two or three stair steps) and an ornament on each edge.
  One pattern for all nine; only the colours change, and the higher metals may add gems or engraving.
- [ ] **Part frames**: one 9-slice frame, `card-panel-frame-<metal>.png` per metal, used round the name bar, the art box, the type line, the rules box and the three stat boxes, in the same pattern as the card frame.
- [ ] **Twinkle**: a 5 × 5 plus-shaped sparkle in 3 or 4 frames (`card-twinkle.png`, a horizontal strip), shown on Diamond cards and up.
- [ ] **Holographic foil texture** (optional): a tileable 32 × 32 foil pattern (`card-foil.png`) for the S, SS and SSS cards' shimmer.

## Part 2: Systems (Claude)

- [ ] Wire in each Part 1 sprite as it lands, replacing its CSS placeholder, and check the Enemy Cards tab at every tier.
- [ ] **Ask Seth first**: where players see the cards outside the Sprites Lab (a Codex page, a collection screen), and which enemies get cards (all 180 roster species, or a chosen set).
- [ ] **Ask Seth first**: other milestones that raise a card's tier besides kills (the kill thresholds now are 100, 1,000, 10,000, 50,000, 250,000, 1M, 5M and 25M).
