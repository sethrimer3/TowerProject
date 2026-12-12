# Test setup details

Browser test setup: the browser channel, seeded saves, fixed clocks, dev-server versus snapshot builds, and how the snapshot suites wait and record.

Browser tests default to installed Microsoft Edge; set `PLAYWRIGHT_CHANNEL=chrome` otherwise.
Screenshots go to `test-results/`.
They seed state by writing the `towerdelve.v1` save into localStorage, and set the page up first (`preparePage` in `tests/fixed-clock.mjs`): it fixes the clock at Monday noon GMT, as the UI suite starts, timers still running, so what depends on the date, such as the Tournament's phase and its free Ticket's celebration, is the same every day.
It also passes the welcome a new profile opens on (choosing the first hero, as `passWelcome` does, which `openMenu` in `tests/run-menu.mjs` calls too), so a test that starts a fresh game reaches the board; `tests/hero-skins.mjs` tests the welcome itself.
A test that launches its own Chromium spreads `browserTarget()` (`tests/browser-target.mjs`) into `chromium.launch`: `PLAYWRIGHT_EXECUTABLE_PATH`, else `/usr/bin/chromium` where it exists, else the installed Edge (`PLAYWRIGHT_CHANNEL`).
`test:browser` and `test:pointer` hit the dev server at `http://127.0.0.1:5173/` (or `TEST_URL`, for one on another port, such as one run from a separate worktree).
The snapshot suites `test:render` and `test:ui` instead build the app with `vite build --mode snapshot` (into `dist-snapshot/`: served from the root, so asset URLs match the dev server's, with the modules the suites import in the page at `/snapshot/render-scenes.js`, `save.js` and `state.js`), and each starts its own `vite preview` of it on the first free port from its own (render 4180, ui 4190; `tests/snapshot-preview.mjs`), so no file change can reload a page mid-run and several worktrees can run them at once.
The build writes a stamp of its source (`tests/snapshot-stamp.mjs`), and `startPreview` refuses a build whose stamp no longer matches the source, so a suite never checks or records a stale build (see `goldens.md`).
They pin the streams' start-up seeds (`__pinnedSeeds`) like the Node preload, wait for the page's HTML and a ready element rather than every image, and always close the browser and server and exit, pass or fail.
`test:snapshots` runs both at once, each output line tagged with its suite, and fails if either does; the UI suite takes each snapshot as soon as nothing is moving (no route being walked or fight playing out, from the app's `boardBusy()` debug hook; no finite CSS animation or transition running; no tile highlight fading out) and the HTML is the same on two checks in a row, each after two real animation frames (a busy machine can delay a frame, and the next frame may still change the HTML, such as a canvas it sizes), instead of waiting a fixed time after every step.
The render suite encodes PNGs only for frames that changed (every frame when recording), and draws a scene a second time, to catch nondeterminism, only when recording or when one of its frames no longer matches.
`ONLY=<key prefixes>` or `ONLY=failed` runs part of either suite (`tests/golden-filter.mjs`; see goldens.md).

`tests/catacombs.mjs` (in `test:browser`) runs without a fixed clock, since the Catacombs take their turns on the wall clock.
`npm run test:proving` uses the dev server to exercise both boss entries, the three-control picker, actual tile routes without arrow buttons, hybrid overrides and resume, automatic shared difficulty and one-time Trial Points equal to the cleared difficulty.
It also checks cards-only input authority, reloads, daily key exhaustion/refill, isolated purchases and protection of paused ordinary runs, with picker previews at 320/390/1024 pixels in `test-results/proving-grounds/`.

`tests/default-art-browser.mjs` starts its own Vite server and checks a delayed required sprite, hidden gameplay until decoding completes, a fully painted first board, a dropped image recovering by itself, a 429 rate limit on every request (the page included) being waited out before the reload, a failing one reloading twice before Retry, Retry staying on the loading screen while the host answers 429, Retry recovery, migration from both retired art flags, persistent independent options and UI/Game theme overrides.
It rejects any requests for the removed bitmap directories and checks every initial DOM image is loaded before reveal.
`tests/sprite-preload.test.ts` verifies the generated inventory covers all deployed images and contains real nonempty PNGs.
`node tests/terrain-shadows.mjs` starts its own Vite server and checks live closed/open door occlusion, hidden pickups, real crate/barrel/mushroom/torch hardware silhouettes and warm terrain-shadow cache reuse.
Its closed/open door review images go to `test-results/terrain-shadows/`; `tests/terrain-shadows.test.ts` covers geometry invalidation, overlapping lights, exact moving-object visibility, prop feet and broken crates without a browser.
Both shadow suites also check flying wood fragments fading out, landing and Reduce motion; the browser reads real shadow pixels and verifies silhouette reuse without persistent particle direction history.

The UI suite allows up to 30 seconds for initial artwork decoding before the HUD becomes visible.
The UI and render snapshot suites also accept `PLAYWRIGHT_EXECUTABLE_PATH` for an installed Chromium binary.
`node tests/trial-props.mjs` uses the dev server (or `TEST_URL`) for trial floor-edge props at 320/1024 pixels, an actual canvas-light measurement before/after a torch goes out, beam and slime destruction, reload persistence and isolation from the ordinary Tower run.
It loads seeded saved attempts and steps them with the real manual Wait button; screenshots go to `test-results/proving-grounds-props/`.
`node tests/trial-sprites.mjs` also uses the dev server and verifies real trial PNG draws, literal hero/stairs texels, an exact redraw after visiting Settings, UI themes leaving the board alone and destruction with the kit enabled.
It loads every sprite from its own file (`window.__spriteFiles`, `src/sprites/ui-atlas.ts`) so each draw can be named, rather than cut from the atlases.
A sprite in the atlases can't be delayed or failed alone by routing its file: the loader preloads every sprite before the game starts, so a held request stalls the boot, and the suites no longer check late or missing single sprites.
Pixel-exact comparisons of board frames pin every 2D canvas to the CPU (`willReadFrequently`, as `dungeon-sprites-browser`, `combat-sprites-browser` and `environment-sprites-browser` do): Chromium otherwise moves a canvas between GPU and CPU after readbacks, which changes blended glow pixels.
It captures Sprites-enabled 320/390/1024-pixel previews in `test-results/trial-sprites/`; trial prop review fixtures enable Sprites too.
The appended `spriteOptions` render scene captures square doors and animated torches without changing the existing scene seeds.
The dungeon suite's literal floor/relief checks read the connected Tower paving panel, while the Node suite checks positive/negative coordinate continuity and screen-row orientation across all fifteen frames.
`tests/tower-tier-sprites.test.ts` checks the four new Tower II/III atlas dimensions, fixed selection across biome boundaries, floor under contents, all sixteen wall joins, and exclusion from Delve and legacy rendering.
`tests/tower-tier-sprites-browser.mjs` starts its own server for literal connected floor reconstruction, correct relief texels, corner footprints, flat black cores, atomic late loading, failed-image fallback, real phone/desktop boards, saved tiers, theme gates and exact restoration on a reused renderer.
Its native material and board review images go to `test-results/tower-tiers/`; the appended `spriteTowerTwo` and `spriteTowerThree` scenes add ten board and drawing-call golden frames without moving earlier scene seeds.
`tests/sprite-animations.test.ts` checks native strip sizes, deterministic rare/staggered schedules, idle delay/reset behavior, painter gates and death-frame freezing.
`tests/sprite-animations-browser.mjs` checks literal hero alpha and fixed gear, original rest frames, bubble clipping, native motion, reflection-frame invalidation, route/settings/theme gates, reduced-motion restoration and the skull emitted by a real lethal fight.
It captures native/enlarged art and phone/desktop board/death review images in `test-results/sprite-animations/`; the appended `spriteAmbient` scene adds five golden frames while `spriteOptions` now includes ambient motion.


`tests/goals-hud-sprites-browser.mjs` starts its own Vite server for Tower/Delve PNG presentation, with native/2× review art and actual Goals, skill and HUD checks at phone/desktop widths.
It covers independent theme overrides, original-image fallback, live control counts and palette-correct Silver.

`tests/shrine-sprites-browser.mjs` starts its own Vite server for the Shrine PNG subjects, count/choice components and real offer/pick/management actions at phone and desktop widths, including save/reload, PNG grip dragging, independent theme overrides and failed-image fallback.
The UI golden's Shrine fixtures are appended after earlier fixtures so their seeded runs keep the same seeds.

`tests/badge-card-sprites-browser.mjs` checks card faces fill their Deck controls at 320, 390 and 1024 pixels without duplicate button or occupied-slot frames, retaining empty-slot frames, keyboard ordering, lesson dimming and upgrade-tree access.
It also exercises live badge levels, gate symbols, reveals, missing-image fallbacks and independent theme overrides.

`tests/equipment-sprites-browser.mjs` starts its own Vite server for Equipment's PNG frames and status marks, exercising leveling, both loadouts, selection, assembly, save/reload, actionable Gem shortages, missing-image fallback and independent theme overrides at phone/desktop widths.

`tests/ui-controls-sprites-browser.mjs` starts its own Vite server for real navigation and popup-close clicks on PNG images, native range inputs with keyboard/pointer and save/reload, focus, Overheal fills, reward art, fallbacks and independent theme overrides at phone/desktop widths.
It checks slider variables and actual PNG response loads rather than Chromium's unsupported computed styles for its internal thumb pseudo-element.

`tests/combat-sprites-browser.mjs` starts its own server for native/enlarged PNG art and real combat Renderer frames at phone/desktop widths, complete asset loading, independent theme overrides and exact off/on/off pixel restoration.
The appended `spriteCombat` render scene covers projectiles, shield boundaries, enemy and Target/Ignore/skip marks, live pixel lettering and opened/closed chest stars with the default pixel-art kit, without changing earlier scene seeds.

`tests/sprite-layout-browser.mjs` starts its own server and checks actual text/icon bounds inside HUD PNG borders at 320–1100 pixels, open menu controls, large HP/ATK/DEF/Shroud values, phone Training values/controls and actual Settings, Deck and Shop buttons.
It also checks a packed HUD with all seven limited-use items, large combat stats and both XP/Shrine progress tracks, asserting the portrait stays beside inventory under full-width vitals and play/pause labels remain whole with the default kit and alternate themes.
It checks the default pixel-art interface, local font loading, reload and independent theme overrides.

`tests/sprite-lighting-browser.mjs` compares baked lighting-mask alpha with the actual hero PNG, including facing changes, highlight clipping, a themed board's turning hero and exact toggle restoration before cache expiry.
`tests/sprite-font.test.ts` checks the bundled WOFF2, legacy font strings and font-ready invalidation; `tests/board-marks.test.ts` checks native placement and unloaded/off fallbacks. The render suite explicitly waits for Tower Pixel before capturing kit text.


`tests/archives-lesson-browser.mjs` starts its own Vite server and plays the Archives lesson at phone and desktop widths: the Research tab's dot and pointing hand in the Tower's forest with everything else held, the hand under the Research page's Archives tab, the note only once that tab shows, the other tabs held until the note is pressed, and a reload after.

`tests/environment-sprites-browser.mjs` starts its own server, defers one water PNG, and checks literal PNG texels against the real baked pool/depth/bank pixels, unchanged pool/moss coverage, vine leaves staying out of water and immediate cache refresh.
It reviews native/enlarged pieces and repeated materials, real phone/desktop dungeon frames, independent themes, decor opt-outs, exact off/on/off restoration, and palette-matched emitted light colors with unchanged light geometry.
`tests/environment-sprites.test.ts` checks native material/plant sizes, distinct variants and exact flower/cap draw anchors; the appended `spriteEnvironment` golden walks a real wet, overgrown room with the default pixel-art kit.

`tests/forest-sprites-browser.mjs` starts its own Vite server for native forest art, real Tower/Delve scenes at phone/desktop widths, independent theme gates, decoration/board opt-outs and exact off/on/off restoration.
It delays a crown PNG to verify the atomic ground/foliage switch, tests failed foliage and landmark images, and taps the real Blacksmith, Tournament Hall, mode sign and both entrances.
`tests/forest-sprites.test.ts` checks native sizes/anchors, seeded placement, unchanged tiles, all seventeen nature silhouettes, multi-tile crowns above understory, road/building/sign clearance and the decoration opt-out.
The appended `spriteForestTower` and `spriteForestDelve` scenes add ten browser and drawing-call golden frames without changing earlier scene seeds.

`tests/dungeon-sprites-browser.mjs` starts its own server for literal floor/relief PNG texels, transparent transition centers, native atlases and real Tower/Delve interiors at phone/desktop widths.
It changes sprite, board, decoration and independent theme settings on a reused Renderer, verifies exact legacy-pixel restoration and checks that drawing never changes tiles; its monotonically advancing warmup settles the Delve camera and older image caches before comparing frames.
`tests/dungeon-sprites.test.ts` checks atlas dimensions, contiguous stone/earth patches and all sixteen native wall-frame selections across six seeded variants, including the floor under items and doors.
It also checks seeded wall variation, two-ring wall depth and exact opening positions, continuous shade contours across positive/negative tile seams, monotonic straight-wall shading without isolated holes, diagonal locality, convex/concave corner eligibility, world-edge exclusions and material patches staying out of blocking walls.
The browser suite checks six distinct exposed north rims and south-facing facades, flat shared black cores, broad shaded wall bodies, literal native texels in every contour band and fully rendered adjoining Tower/Delve walls without repeated black cutouts or transparent seams.
It also verifies literal material blends, clear blend centers, six-pixel corner bounds and pixel-exact wall scaling at fractional sizes/offsets, then reviews the native sheets.
The appended `spriteDungeonMasonry` and `spriteDungeonCave` golden scenes cover real interior layouts; the existing `spriteCombat` and `spriteEnvironment` frames change only for the intended new ground/relief.

`tests/dungeon-details.test.ts` checks the different Tower/Delve detail atlas sizes, shared two-tile selections at negative coordinates, sparse spacing, all seven masonry variants by broad/thin/sheltered edge masks, and exclusions at missing cells, material joins, corners and deep solids.
`tests/dungeon-details-browser.mjs` starts its own Vite server to check literal detail PNG texels in both halves, clipped shade levels, protected coping, late-image refresh of warmed bakes and exact native-wall fallback after a detail image fails.
It reads each atlas's actual width to validate sparse alpha coverage, clear native gutters and matching shade silhouettes across every motif and biome, and captures `test-results/dungeon-sprites/contextual-details.png` for native/enlarged art and connected-room review.

`node tests/keymaster.mjs` uses the dev server for the second trial's three-control picker, dropped and collected golden keys, free/paid mimic fights, saved key reservation, four delayed door impacts and impact receipts across reloads.
It also verifies independent first-clear progression/rewards in all controls and ordinary-run inventory protection, with 320/390/1024-pixel previews in `test-results/keymaster/`.
The appended `keymaster` render job covers fifteen browser and drawing-call frames without moving existing scene seeds.

Keymaster browser checks also exercise saved ghost teleports, one-tile mimic pursuit and boss retreat on even turns, and ten-turn reformation between door hits.
The `keymaster` render job changes seven existing frames for moving actors/ghosts and appends seven phase/movement frames; the Light Elemental and all earlier jobs stay pinned.

`tests/trial-camera.test.ts` checks smooth trial hero/camera presentation, finite-room and native-pixel bounds, Fast/Off/Reduce motion, room changes and fractional-view click accuracy without mutating a trial.
`node tests/trial-camera.mjs` uses the dev server to exercise actual camera/hero interpolation, clicks mid-glide, live Movement transition/Reduce motion controls, reload persistence and card movement, with 320/390/1024-pixel previews in `test-results/trial-camera/`.
Trial browser tile helpers wait for the displayed room and camera settlement, then use the canvas's actual view rather than assuming the hero is centered.
The appended `trialCamera` render job adds eight frames, and only existing trial motion frames change; other board jobs and save/settings defaults remain unchanged.

`tests/keymaster-arena.test.ts` covers the connected wall clusters, open cardinal approaches, movement/planner authority, mimic detours, legal retreat/teleports and idempotent old-attempt relocation.
The Keymaster browser flow checks literal Tower II floor/cover texels on the live canvas without darkness, retains the Light Elemental's dark treatment, and captures the new room at phone/desktop widths.
Only Keymaster pixel frames change for the lit Tower II room and new geometry; subsequent trial-camera drawing-call hashes also change because the fake canvas IDs follow the new terrain bakes.

All remaining Node tests run through `npm test`; there are no separate city-defense or pointer suites.
The board render scenes retain historical seed gaps so removing dormant scenes does not change the Tower/Delve/trial fixtures.
The mode-tab browser flow checks the removed page stays absent even with Legacy owned and in Dev mode with Access to Everything, while old-save tests verify discarded city data cannot affect retained progress.

`node tests/upgrade-tabs.mjs` checks that only Inspiration and Breakthrough appear, including in Dev mode with Access to Everything and old saves with Legacy unlocked, with single-line text, unclipped icons/points, both selections and usable map space at phone/tablet/desktop and short landscape sizes.
It also checks normal balances and Classic, Medieval, Desktop and Terminal UI themes, with review images in `test-results/upgrade-tabs/`.

After `vite build --mode snapshot` (also built by `npm run test:ui`), `node tests/equipment-recipes.mjs` serves that built game and checks the five-slot plus on narrow phones, four resource balances, actual crafting and equipping, locked acquisition pools, a preserved Cape's position/paired recipe, and decoded native shield sprites.
Its screenshots are in `test-results/equipment-recipes/`; model coverage is in `tests/equipment-recipes.test.ts`.
Likewise `node tests/forge.mjs` checks the Gear tabs' icons and the Forge tab at phone widths: its four rows, +1, a held +1, Max, dimmed buttons, the queue's slots and the timer; its screenshots are in `test-results/forge/`, and the model's coverage in `tests/forge.test.ts`.
Shield pixel icons can be exported alone with `node --experimental-transform-types tools/prepare-game-sprites.mjs --equipment-only=shield,wardensShield,bulwarkShield,dawnShield`, leaving existing sprites untouched.
The UI golden tour and upgrade-tree browser checks wait for the startup artwork/font loader to finish before checking the HUD, allowing two minutes for that preload on a busy machine.
The UI golden tour allows 30 seconds for browser interactions so a busy renderer does not fail an otherwise visible control's layout check.

`node tests/deck-swipes.mjs` starts its own Vite server and checks real touch swipes, arrowed card details, second-tap trees, exclusive hand/reserve ownership, finite transfer/gap animations, full-hand refusal sound/shake, cancelled touches, keyboard equivalents, Manual hand, reduced motion and save/reload.
Its phone/desktop screenshots are in `test-results/deck-swipes/`.

`node tests/forest-travel.mjs` starts its own Vite server and tests actual clicks on the right-side path and grass, reload persistence, arrows and edge travel, the 100ms interval with no native hero draw, visible sprite motion, input locking and both entry directions at phone/desktop widths.
Its images are in `test-results/forest-travel/`; `tests/forest-travel.test.ts` covers safe landing rows, closed edges, route termination, repeated transitions and motion settings.
`node tests/lakeside.mjs` checks the lake's real west/east canvas routes and arrows, shared fisherman modal, dismissal, repeat visits, location reloads and unchanged tier at 390/1024 pixels, with review images in `test-results/lakeside/`.
`tests/lakeside.test.ts` covers water/fisherman collision, seed-independent connectivity, safe round trips, progression preservation and save-marker validation; the `lakeside` render scene pins the arrival, greeting, dock and Decoration-off frames.
The appended `forestTravel` drawing-call and pixel scenes pin both directions of the arrival and reduced motion.
`tests/cloud-shadows.test.ts` checks wrapping cloud continuity, seeded motion, height projection, transparent silhouette gaps, layering and the paused/reduced-motion clock.
`node tests/cloud-shadows.mjs` checks actual forest pixels at phone/desktop widths, raised versus flat surfaces, frozen time, cached height maps/readbacks, a bounded 96 × 96 overlay, camera movement and exclusion from dungeons, with review images in `test-results/cloud-shadows/`.
It also checks visible god rays, their bounded overlay and that screen-blended sunlight only brightens the scene; the cloud unit tests pin the shared, wrapping shaft field.
The ray checks enforce the low final opacity cap, while `tests/soft-field.test.ts` checks normalized feather layers, conserved/wrapping blur, clamped local fields and the steep shaft direction.
The cloud browser flow also tests a colored reference chart through every weather: sunny/cloudy preserve it exactly without localized lighting, rain/storm affect only their sparse streaks, and cloud-shadow buffers contain neutral RGB so they cannot add a blue-gray cast.
`tests/pixel-outlines.test.ts` checks one-pixel exterior geometry, closed holes, preserved translucent texels, hard palettes and upper-left lighting.
`node tests/pixel-outlines.mjs` checks actual outlined PNGs, every original texel, hero facings/idle, both door styles, physical mask exclusion and zero steady sprite readbacks, with native art and phone/desktop dungeon/trial previews in `test-results/pixel-outlines/`.

`node tests/trial-voyage.mjs` starts its own local Vite server and checks the level 9 rejection, level 10 departure, delayed menu, animated ocean/sail, repeat boarding, attempt entry, key spending and dock return at 390/1024 pixels.

`tests/tower-tier-sprites.test.ts` checks every dedicated Tower II–IX material, including palette membership, binary alpha, collision-corner silhouettes and black cores.
`node tests/tower-tier-sprites-browser.mjs` checks all eight sets at phone and desktop widths, literal floor panels, floor relief, tier switching, alternate themes, reloads and delayed/failed loads.
The appended `spriteTowerFour` through `spriteTowerNine` render scenes keep all older scene seeds fixed.

`tests/tileset-lab.test.ts` verifies the twelve-slide catalog, preview-only material selection, experimental PNG dimensions/palette/alpha and connected example-room geometry.
`node tests/tileset-lab.mjs` starts its own Vite server and checks all twelve distinct slides at phone/desktop widths, exact pixel restoration, arrow/keyboard wrapping, clipboard labels, return navigation and unchanged run/currency/settings saves.
Review screenshots are saved under `test-results/tileset-lab/`.

`tests/floor-seams.test.ts` checks all 21 playable and experimental floor panels for dark rectangular border strips, abnormal horizontal/vertical wrap jumps, opaque pixels and exact shared-palette membership.
The browser room and tileset slideshow suites cover reconstruction, negative coordinates and cached material switching with the same corrected floor PNGs.
