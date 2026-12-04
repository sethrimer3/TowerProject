# Sprite atlases

Every startup sprite is drawn from one of two atlases; there is no setting to turn them off.
The build ships the atlases and only those sprites not packed yet, never the packed originals.

## Where the files live

`public/assets/atlases/ui.png` packs UI and shared small sprites: icons, Equipment, card faces, controls, interface frames, ornaments and theme components.
`public/assets/atlases/world.png` packs everything else at startup: terrain sheets, actor animation strips and theme previews.
Each has a readable `.json` coordinate map beside it and runtime data in `src/sprites/ui-atlas-data.ts` and `src/sprites/world-atlas-data.ts`.

A packed sprite's original PNG moves out of `public/` into `assets/legacy-sprites/`, which keeps the same folders (`style/`, `ui/frames/`, `themes/`).
The archive is kept in the repository as the atlases' source, but Vite never copies it into `dist/`, so it is never deployed.
The art libraries and review sheets in `assets/legacy-sprites/additions/`, `enemy-roster/` and `relics/` are archived there too.
`tools/sprite-sources.mjs` knows both places: `spriteFile(path)` gives the file to read for a game path such as `assets/style/gold.png`, preferring a loose copy in `public/`.
Tests use `spriteUrl` from `tests/sprite-file.ts` the same way.

## Adding or changing a sprite

A generator writes its PNG into `public/assets/...` as before.
Until it is packed, that loose file ships as its own image: the game preloads it, `kitImage`, `pngIcon` and `drawKit` load it directly, and a stylesheet can still use `url("../../public/assets/...")`.
A loose file also wins over a packed copy of the same path, so redrawn art shows before it is repacked (`LOOSE_SPRITES` in `src/sprites/assets.ts`).

`npm run sprites:atlas` packs and archives:
it refreshes the inventory, runs `tools/build-ui-atlas.mjs` and `tools/build-world-atlas.mjs`, then `tools/archive-sprites.mjs` moves every loose sprite the atlases now carry into the archive and rewrites stylesheet `url()`s for it to its CSS variable.
`npm run build` only refreshes the inventory (`npm run sprites:manifest`); it never repacks, so the committed atlases are what ships.

## Packing

The packer reads native RGB, indexed and RGBA PNGs, sorts by dimensions and path, and packs shelf rows with two transparent pixels of padding.
It copies RGBA bytes exactly, without trimming, rotation, resizing or palette changes.
Newer art is appended after existing artwork, so old source rectangles keep their place.
`tools/ui-atlas-png.mjs` supplies lossless PNG decoding/encoding using Node's built-in zlib; ImageMagick is not required.
An image-content revision in the atlas URL keeps a stale cached atlas from meeting a new coordinate map.

The large `death-infinity` animation sheet belongs to the UI atlas despite exceeding icon dimensions, keeping a short interface animation from expanding the terrain atlas.
It is packed after ordinary sprites so adding this interlude preserves their existing atlas coordinates and exact sampled pixels.

## Runtime

`src/sprites/ui-atlas.ts` decodes both atlases once each behind the loading screen.
DOM icons use CSS regions of the atlas, and `drawKit` draws source rectangles directly from it.
Canvas consumers that need a standalone source receive a memoized canvas crop, not a fetched original image.
Stylesheets name a packed sprite by a CSS variable, `var(--sprite-style-gold, none)` for `assets/style/gold.png` (`cssVariable` in `tools/sprite-sources.mjs`).
At startup each variable used in `src/styles/` is set on `<html>` to an in-memory blob cut from the atlas, so nine-slices and repeating backgrounds request no original file.
The interface-loading scan skips packed URLs.
A fully packed startup inventory reports completed progress without dividing by zero.
A failed atlas stays behind the loading barrier and its Retry behavior.

## Saves

The retired `experimentalAtlas` setting is dropped from old saves when they decode.
A profile stored by the old recovery button before choosing a hero still counts as new.

## Tests

`tests/ui-atlas.test.ts` checks exact archived pixels, transparent gutters and non-overlap, that the atlases carry every archived sprite exactly once, that every stylesheet variable is set at startup and that no stylesheet points at an archived file, and that the retired setting is dropped.
`tests/sprite-preload.test.ts` checks the startup inventory against both folders.
`node tests/ui-atlas.mjs` checks in a browser that both atlases load without any original image request, before and after navigation, and that an icon and terrain and animation sheets match the archived pixels.
After `npm run build`, `node --experimental-transform-types tests/ui-atlas-production.mjs` checks atlas loading under the production `/TowerProject/` path.
