import { paintShockStatus, paintDilationGuard } from "../sprites/spell-art.ts";
import { useHalfPixelStatusIcons } from "../sprites/status-outline.ts";
import { boardFont } from "../sprites/font.ts";
import { FISHERMAN, LakeWorld } from "../lakeside.ts";
import { drawLakeGround, drawLakeObjects } from "./lakeside.ts";
import { DesertScene } from "./desert.ts";
import { DesertWorld } from "../desert.ts";
import { forestArrivalPose } from "../forest-arrival.ts";
import { drawBoardMark } from "../sprites/board-marks.ts";
import { CHUNK, DOOR_OPEN_MS, TOWER_HEIGHT, VIEWPORT_TILES } from "../config.ts";
import { drawFlyers } from "./flyer-art.ts";
import type { Game, WalkIn } from "../state.ts";
import type { Tile, Torch } from "../entities.ts";
import { TIER_BONUS_TENTHS, tierNumeral } from "../tiers.ts";
import { LEAGUE_INFO } from "../tournament/leagues.ts";
import { factorText } from "../economy/gold-multipliers.ts";
import { BLACKSMITH, drawBlacksmith, drawEntrance, drawMausoleum, drawNightLights, drawTournamentHall, ENTRANCE_ZOOM_MS, isNight, OutsideWorld, OUTSIDE_SIZE, roadsOf } from "../outside.ts";
import { DecorLayer, type DecorFrame, type MirroredSprites } from "./decor/decor-render.ts";
import { torchShadowCaster } from "./entity-lighting.ts";
import { OutsideGrass } from "./decor/outside-grass.ts";
import { ForestFoliage } from "./decor/forest-foliage.ts";
import { forestSpritesReady } from "../sprites/forest.ts";
import { biomeArt, biomeArtReady } from "../sprites/biome-art.ts";
import { TileLayerCache } from "./tile-cache.ts";
import { OutdoorWeather } from "./weather.ts";
import { BoardSounds, type HeardHero } from "./board-sounds.ts";
import { play } from "../sound.ts";
import { ambience, surroundingLevels, type Surroundings } from "../ambience.ts";
import { CloudShadows } from "./cloud-shadows.ts";
import { MODES } from "../modes.ts";
import { torchAnimationFrame } from "../sprites/options.ts";
import { drawWallOutline, towerTileset } from "../sprites/dungeon.ts";
import { archedDoorsInWalls, paintEnemyShadow, paintHero, paintTile, paintTorch, type BoardLook } from "./tile-painters.ts";
import type { AtmosphereConfig } from "./lighting-pass.ts";
import { DungeonLight, withinOpenTiles, type LitBoard } from "./dungeon-light.ts";
import { drawThemedBoard, themedBoardOf } from "./boards/themed-boards.ts";
import { batteryLight } from "../battery-light.ts";
import { BATTERY_BOARD, BATTERY_FOREST, BATTERY_GRID, batteryLabel, dimWhite, drawBatteryRoute, monochrome } from "./boards/battery-board.ts";
import { RoutePath } from "./route-path.ts";
import { BoardPopups, goldCoin, lunges } from "./board-popups.ts";
import { DamagePredictions, drawDamageLabels } from "./effects/damage-labels.ts";
import { BossFlash } from "./effects/boss-flash.ts";
import { goalUnlocked } from "../goals.ts";
import { DEFEAT_MS, drawStruckDown } from "./effects/struck-down.ts";
import { drawPhoenixSpark, SPARK_MS } from "./effects/phoenix-spark.ts";
import { AREA_BURST_MS, drawAreaBurst, preloadAreaBurst, drawLevelUp, drawRevive, drawWingedRevive, drawWarpLoot, LEVEL_UP_MS, POINTS_MS, REVIVE_MS, WARP_LOOT_MS } from "./effects/level-up.ts";
import { drawPoof, POOF_MS } from "./effects/poof.ts";
import { drawDoorsOpening } from "./effects/door-open.ts";
import { drawLifespring } from "./effects/lifespring.ts";
import { drawDilationField } from "./effects/time-dilation.ts";
import { drawPhantasms } from "./effects/phantasm.ts";
import { drawFrostFields } from "./effects/necrotic-frost.ts";
import { FamiliarLayer, drawEnemyStates } from "./effects/familiars.ts";
import { drawVortex } from "./effects/voidwell.ts";
import { drawDivinePortal, drawPortalFade, drawRelicSparkles } from "./effects/divine.ts";
import { DIVINE_CHEST } from "../tower/divine-room.ts";
import { PORTAL_FADE_MS } from "../divine.ts";
import { drawOverseerBeams } from "./effects/overseer-beams.ts";
import { drawSmite, SMITE_MS } from "./effects/smite.ts";
import { drawExplosion, EXPLOSION_MS } from "./effects/explosion.ts";
import { drawBoostGlow } from "./effects/boost-glow.ts";
import { drawShieldBubble, SHIELD_FORM_MS, SHIELD_POP_MS } from "./effects/shield-bubble.ts";
import { drawVenomDrop, VENOM_DROP_MS } from "./effects/venom-drop.ts";
import { drawSnareBoot, SNARE_BOOT_MS } from "./effects/snare-boot.ts";
import { POSITION_HALOS_ENABLED } from "./lighting.ts";
import { drawStellarStars } from "./stellar-stars.ts";
import { drawHeroLight, drawStairsLights } from "./effects/position-lights.ts";
import type { Boosted } from "../runs.ts";
import { drawGem, drawGemSparkle, GEM_SPARKLE_MS } from "./effects/gem-art.ts";
import { drawScarab, drawScarabSparkle } from "./effects/scarab-art.ts";
import { DashEchoes } from "./effects/dash-echoes.ts";
import { drawVolley, ShotsInFlight } from "./volley-art.ts";
import { volleyOver } from "../volley.ts";
import { drawShields } from "./shield-art.ts";
import { drawChestMarks } from "./chest-marks.ts";
import type { Dash, ShownTurn } from "../shown.ts";
import { contentsAt, darknessOf, forEachViewTile, tileTransform, toTileSpace, type FrameContext } from "./render-frame.ts";
import { ART_PX, artPixelScale, onArtGrid } from "./pixel-scale.ts";
import { artScreenPixels, stepZoom, zoomForScale, zoomLook, anchorOffset, clampOffset, zoomSteps } from "./dev-zoom.ts";
import { gameLook } from "../theme-collection.ts";
import { usesGameSprites } from "../sprites/style.ts";
import { spriteRevision } from "../sprites/kit.ts";
import { HeroIdleAnimation, pickupAnimationFrame } from "../sprites/animations.ts";
import { FAST_GLIDE_SECONDS, FollowCamera, GLIDE_SECONDS, pointsAhead, type CameraView } from "./camera.ts";
import { tiersReachable } from "../access.ts";
import { tally, tallying } from "../debug/counters.ts";

export { ATMOSPHERE_CONFIG, type AtmosphereConfig } from "./lighting-pass.ts";

/** How long the glow behind the hero lasts after it reaches a new floor (ms). */
const ARRIVAL_GLOW_MS = 700;

/** Columns the ground and decor caches may cover (Delve wraps around). */
const CACHE_COLUMNS: [number, number] = [-64, 191];

/** Names the board the hero stands on: the mode, the run, outside or in,
 * and the Tower floor. */
export function boardKey(game: Game) {
  const { mode, run } = game;
  return `${mode}:${run.seed}:${run.outside ? "out" : mode === "tower" ? run.height : "in"}`;
}

/** Draws the Tower/Delve board: owns the camera (which glides after the
 * hero), and runs each frame as an ordered list of passes over one
 * FrameContext. Tile art lives in render/tile-painters.ts, the golden route line
 * in render/route-path.ts, and the dungeon's light in render/dungeon-light.ts, which runs
 * the rest of a dungeon frame once the ground is down. */
export class Renderer {
  ctx: CanvasRenderingContext2D;
  bottom = 0;
  left = 5;
  size = 0;
  playerX = 15;
  playerY = 0;
  last = 0;
  seed = -1;
  outside = false;
  weather = new OutdoorWeather();
  /** Moss, vines, plants, crates, and pools dressing the dungeon floor. */
  decor = new DecorLayer();
  /** Wind-blown grass in the forest outside. */
  grass = new OutsideGrass();
  /** The stone (or forest floor) under everything, painted once and reused
   * until the view leaves it or the board changes. Art still loading is
   * retried for a few seconds. */
  groundCache = new TileLayerCache(4, 250, 8000);
  /** Doors seen opening, and the newest one's time: part of the ground's cache key. */
  private doorsOpened = 0;
  private lastDoorOpened = -Infinity;
  /** The decor's baked surface (moss and water), cached the same way
   * (retried every frame until all of it is planned). */
  decorCache = new TileLayerCache(2, 0);
  /** The decor's baked objects (vines, flowers, plants), a layer of their
   * own over every tile's surface (and under the crates and wall outlines),
   * so one spilling past its tile is never cut off by its neighbour. */
  decorObjectCache = new TileLayerCache(2, 0);
  /** The walls' one-pixel outlines, drawn over every sprite: they change
   * only with the walls, so they share the ground's key. */
  wallOutlineCache = new TileLayerCache(4, 0);
  /** This frame's ground key (drawGround), which the wall outlines share. */
  private groundKey = "";
  private worldIds = new WeakMap<object, number>();
  private nextWorldId = 1;
  private light = new DungeonLight();
  private heroIdle = new HeroIdleAnimation();
  private routePath = new RoutePath();
  private predictions = new DamagePredictions();
  private bossFlash = new BossFlash();
  private familiars = new FamiliarLayer();
  /** Damage numbers and rewards rising off their tiles. */
  popups = new BoardPopups();
  /** Blows, arrows, falls and Bombs heard as they land. */
  private sounds = new BoardSounds(play);
  /** The Tower floor the hero was last drawn on (seed and height), and when
   * it arrived on the one it stands on now. */
  private floorKey = "";
  private arrived = -Infinity;
  /** The latest dash drawn: a new one snaps the hero to where it landed. */
  private dashed: Dash | null = null;
  private echoes = new DashEchoes();
  /** The turns' shots still flying, and the enemies they felled still standing until they land. */
  private inFlight = new ShotsInFlight();
  /** The turn's step the hero last walked, and when its walk began. */
  private turnSeen: ShownTurn | null = null;
  private turnStart = 0;
  /** The Delve's camera, which trails the hero with a dead zone and momentum. */
  private camera = new FollowCamera();
  /** The enemy's lean into its strike this frame, drawn at its tile. */
  private enemyLunge = { x: 0, y: 0, dx: 0, dy: 0 };
  /** A golden path to preview for a highlighted-but-unconfirmed destination.
   * Drawn via the same line as an in-progress walk whenever no walk is
   * actually underway (game.route takes priority when both are set). */
  previewRoute: Array<{ x: number; y: number }> | null = null;
  /** Dev zoom (render/dev-zoom.ts): screen pixels an art pixel, 0 unzoomed,
   * and the scale the canvas wears now. */
  private devZoom = 0;
  private zoomScale = 1;
  /** Dev zoom's offset of the canvas in its frame, in CSS pixels. */
  private zoomX = 0;
  private zoomY = 0;
  /** The dungeon atmosphere (tint, vignette, torch haze), tunable per renderer. */
  get atmosphere(): AtmosphereConfig {
    return this.light.atmosphere;
  }
  set atmosphere(config: AtmosphereConfig) {
    this.light.atmosphere = config;
  }
  get density() {
    if (this.game.run.outside) return OUTSIDE_SIZE;
    return VIEWPORT_TILES;
  }
  constructor(
    public canvas: HTMLCanvasElement,
    public game: Game,
  ) {
    this.ctx = canvas.getContext("2d")!;
    preloadAreaBurst();
    this.playerX = game.run.player.x;
    this.playerY = game.run.player.y;
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => { if (document.hidden) this.weather.silence(); });
    }
  }
  /** Inside the Delve the camera trails the hero (render/camera.ts); the Tower and
   * the forest hold still. */
  private get followsHero() {
    return this.game.mode === "delve" && !this.game.run.outside;
  }
  private cameraView(n: number): CameraView {
    return { n, width: this.game.world.width };
  }
  /** Where the camera settles. */
  target(n: number) {
    const g = this.game;
    // A Tower room is one fixed, fully-enclosed challenge: the camera holds
    // still and shows the room rather than following the player around it.
    if (g.mode === "tower")
      return {
        bottom: Math.max(0, Math.floor((TOWER_HEIGHT - n) / 2)),
        left: Math.max(0, Math.floor((g.world.width - n) / 2)),
      };
    if (g.run.outside)
      return {
        bottom: Math.max(0, Math.floor((CHUNK - n) / 2)),
        left: Math.max(0, Math.floor((g.world.width - n) / 2)),
      };
    const view = this.cameraView(n);
    return { bottom: this.camera.restingBottom(view), left: this.camera.restingLeft(view) };
  }
  /** Client-pixel center of the returned hero at the new board's settled camera target. */
  heroClientPoint() {
    const box = this.canvas.getBoundingClientRect(), n = this.density, view = this.target(n), p = this.game.run.player;
    return { x: box.left + (p.x - view.left + 0.5) * box.width / n,
      y: box.top + (n - p.y + view.bottom - 0.5) * box.height / n };
  }
  /** The board the last frame drew (`boardKey`): a page may wait for it,
   * so nothing moves for a new floor before the floor itself shows. */
  drawnBoard = "";
  draw(now: number) {
    this.drawnBoard = boardKey(this.game);
    const f = this.beginFrame(now);
    // Battery saver, or the Battery Saver Game theme inside a run.
    if (f.look.battery || (!f.look.outside && gameLook(this.game.save) === "battery")) return this.drawBattery(f);
    const themed = f.look.themed;
    if (themed) drawThemedBoard(f, themed, this.enemyLunge, () => this.drawRoute(f), this.game.run.player, this.game.mode === "delve" ? this.game.world.width : 0, () => this.drawFloorFields(f));
    else {
      // Ground first; in the dungeon the light then runs the frame (relief,
      // decor, shadows, contents, torches, route, hero, frame) over it.
      this.drawGround(f);
      if (f.look.outside) this.drawOutside(f);
      else {
        this.light.draw(f, this.litBoard(f), this.game.save.settings.torchLight);
        // Flying enemies hover over it all, the hero included.
        withinOpenTiles(f, () => drawFlyers(f, this.game.run.player, this.game.mode === "delve" ? this.game.world.width : 0, (c, t, x, y) => this.tile(c, f, t, x, y, 1), false));
      }
    }
    this.echoes.draw(f, themed ? (c, facing) => themed.hero(c, facing) : (c) => paintHero(c, f.heroFacing, 0, true, f.look.heroSkin));
    if (!f.look.outside) drawBoostGlow(f, this.boosts);
    if (!f.look.outside) drawShieldBubble(f, { up: this.game.fights.shownShield(now) > 0, brokeAt: this.game.fights.shieldBrokeAt, formedAt: this.game.shieldFormedAt });
    if (!f.look.outside) this.drawDebuffs(f);
    this.drawOverlays(f);
    const walkIn = this.game.walkIn;
    if (walkIn?.stage === "gone" && f.look.outside) this.zoomIntoEntrance(f, walkIn);
  }
  /** Where the hero went in, closing in on it as if walking after it: the
   * frame drawn, scaled up about the arch's tile and drawn toward the
   * board's middle, until that one tile fills the board. */
  private zoomIntoEntrance(f: FrameContext, w: WalkIn) {
    const k = Math.min(1, Math.max(0, (f.now - w.since) / ENTRANCE_ZOOM_MS));
    const size = this.canvas.width, tile = f.s * f.dpr;
    if (!size || !tile) return;
    const copy = (this.zoomCanvas ??= document.createElement("canvas"));
    if (copy.width !== size) copy.width = copy.height = size;
    const cc = copy.getContext("2d")!;
    cc.clearRect(0, 0, size, size);
    cc.drawImage(this.canvas, 0, 0);
    // Scaled evenly in steps of size, easing in and out, the tile's centre
    // drawn toward the board's as it grows.
    const cx = (w.x - f.left + 0.5) * tile, cy = (f.n - 1 - (w.y - f.bottom) + 0.5) * tile;
    const end = size / tile, ease = k * k * (3 - 2 * k), scale = Math.pow(end, ease);
    const toward = end > 1 ? (scale - 1) / (end - 1) : 1;
    const x = cx + (size / 2 - cx) * toward, y = cy + (size / 2 - cy) * toward;
    const c = f.c;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = false;
    c.fillStyle = "#0b1017";
    c.fillRect(0, 0, size, size);
    c.drawImage(copy, cx - x / scale, cy - y / scale, size / scale, size / scale, 0, 0, size, size);
    c.restore();
  }
  private zoomCanvas: HTMLCanvasElement | undefined;
  /** Battery saver's frame: the board in white pixel art on black (forest
   * and dungeon alike, render/boards/battery-board.ts), then the feedback
   * that tells what is happening, turned grey. No light, decor, weather,
   * glows or entrance zoom. */
  private drawBattery(f: FrameContext) {
    const g = this.game, wrap = g.mode === "delve" ? g.world.width : 0;
    const board = f.look.outside && !(g.world instanceof LakeWorld) ? BATTERY_FOREST : BATTERY_BOARD;
    drawThemedBoard(f, board, this.enemyLunge, () => drawBatteryRoute(f, g.shownPath.length ? g.shownPath : this.previewRoute ?? [], g.run.player), g.run.player, wrap, () => this.drawFloorFields(f));
    this.echoes.draw(f, (c, facing) => BATTERY_BOARD.hero(c, facing));
    if (!f.look.outside) drawShieldBubble(f, { up: g.fights.shownShield(f.now) > 0, brokeAt: g.fights.shieldBrokeAt, formedAt: g.shieldFormedAt });
    if (!f.look.outside) this.drawDebuffs(f);
    this.drawOverlays(f, true);
    monochrome(f);
    // Battery saver's white at the brightness chosen: everything scaled
    // toward black by one fill.
    const white = f.look.battery ? batteryLight(g.save.settings.batteryWhite / 100, performance.now()) : 1;
    if (white < 1) dimWhite(f, white);
  }
  /** Voidwell's vortex, Time Dilation's and Necrotic Frost's fields and the familiars' areas on the floor, while any stands. */
  private drawFloorFields(f: FrameContext) {
    if (this.game.run.outside) return;
    drawVortex(f, this.game.vortex);
    drawDilationField(f, this.game.dilation);
    drawFrostFields(f, this.game.frostArea);
    this.familiars.drawAreas(f, this.game.familiarView);
  }
  /** Gameplay feedback drawn over every board (Battery saver leaves out
   * the lights on the stairs and hero, the boss's flash and the chests'
   * stars, which its own sprites show). */
  private drawOverlays(f: FrameContext, battery = false) {
    // The Divine Portal and the Divine Relic's sparkles shine above the darkness.
    const portal = this.game.divinePortal;
    if (portal) drawDivinePortal(f, portal);
    if (this.game.inDivineRoom && this.game.world.tile(DIVINE_CHEST.x, DIVINE_CHEST.y).kind === "reward") drawRelicSparkles(f, DIVINE_CHEST);
    // Overseer's beams lighten the board above the darkness, under everything marked on it.
    const beams = this.game.arcana.beams;
    if (beams) drawOverseerBeams(f, beams, this.game.turnClock);
    // Lifespring's rings and Effect Waves show above the darkness too.
    if (!this.game.run.outside) drawLifespring(f, this.game.lifespringField, this.game.springFx);
    // Phantasm's ghosts drift above the darkness too, as solid as the player has set.
    if (!this.game.run.outside) drawPhantasms(f, this.game.phantasms, this.game.ghostFx, this.game.turnClock, this.game.save.settings.phantasmAlpha, this.game.mode === "delve" ? this.game.world.width : 0);
    // A Shielded enemy's bubble shows above the darkness, under the labels.
    if (!this.game.run.outside) drawShields(f, this.game.world.shields?.() ?? [], this.game.mode === "delve" ? this.game.world.width : 0);
    // Supply and Equipment Chests show their kind, opened or not.
    if (!this.game.run.outside && !battery) drawChestMarks(f);
    // The way up and the hero's own tile are lit, the hero pulsing while it waits for a press.
    if (!this.game.run.outside && !battery) {
      if (this.game.mode === "tower") drawStairsLights(f);
      drawHeroLight(f, this.game.awaitsPress);
    }
    this.drawDamageLabels(f, battery);
    if (!this.game.run.outside && !battery) this.bossFlash.draw(f, this.game.run.seed, this.game.run.height, f.look.reduceMotion);
    this.drawSkipMarks(f);
    this.drawBadgeMarks(f);
    this.drawDoomMarks(f);
    this.drawShockMarks(f);
    if (!this.game.run.outside) drawEnemyStates(f, battery);
    if (!this.game.run.outside && f.look.styledSprites && this.game.dilationGuard > 0) {
      f.c.save(); toTileSpace(f.c, f, f.playerX, f.playerY);
      paintDilationGuard(f.c, f.now, !!f.look.spriteAnimations && !f.look.reduceMotion); f.c.restore();
    }
    this.drawChargeMarks(f);
    this.drawBlockedMark(f);
    // A Gem shines above the darkness, so it can be seen and tapped.
    const sparkle = this.game.gemFinder.sparkle;
    for (const gem of this.game.gemFinder.gems) drawGem(f, gem.x, gem.y, gem.kind);
    if (sparkle) drawGemSparkle(f, sparkle.x, sparkle.y, f.now - sparkle.at, sparkle.kind);
    // A Golden Scarab likewise, and the sparkle it vanishes in when claimed.
    const claimed = this.game.scarabFinder.sparkle;
    for (const scarab of this.game.scarabFinder.scarabs) drawScarab(f, scarab.x, scarab.y, !!scarab.stellar);
    if (claimed) drawScarabSparkle(f, claimed.x, claimed.y, f.now - claimed.at);
    // A Stellar Floor's stars pass over all that stands on it, under what rises off it.
    if (!this.game.run.outside && this.game.environments.stellarFloor) drawStellarStars(f, (x, y) => this.game.stellarAt(x, y));
    // Familiars pass over the floor, the hero and all that stands on it, under what rises off it.
    this.familiars.drawAbove(f, this.game.familiarView, battery);
    drawVolley(f, this.inFlight.volleys, this.game.mode === "delve" ? this.game.world.width : 0);
    this.popups.draw(f);
    this.drawEffectText(f);
    for (const at of this.game.fights.struckDown) drawStruckDown(f, f.now - at);
    for (const at of this.game.fights.sparkedAt) drawPhoenixSpark(f, f.now - at);
    for (const at of this.game.fights.revivedAt) (this.game.fights.wingedAt.includes(at) ? drawWingedRevive : drawRevive)(f, f.now - at);
    drawLevelUp(f, f.now - this.game.levelUpAt, this.game.levelUpPoints);
    for (const area of this.game.areaBursts) if (f.now >= area.at) drawAreaBurst(f, f.now - area.at, area.reward, area.inspiration);
    const loot = this.game.warpLooted;
    if (loot) drawWarpLoot(f, f.now - loot.at, loot.silver);
    const summoned = this.game.summoned;
    if (summoned) drawPoof(f, summoned.x, summoned.y, f.now - summoned.at);
    for (const smitten of this.game.smitten) drawSmite(f, smitten, f.now - smitten.at);
    const vanished = this.game.vanished;
    if (vanished) drawPoof(f, vanished.x, vanished.y, f.now - vanished.at);
    const bombed = this.game.bombed;
    if (bombed) drawExplosion(f, bombed.x, bombed.y, f.now - bombed.at);
    // Last of all, the floor fading through a Divine Portal.
    drawPortalFade(f, this.game.portalWarp, this.game.portalArrived);
  }
  /** The forest clearing: its contents, the entrance, the route, the hero
   * in its grass, and the weather. */
  private drawOutside(f: FrameContext) {
    if (this.game.world instanceof LakeWorld) {
      drawLakeObjects(f, this.decorOn);
      this.drawRoute(f);
      this.drawHeroOutside(f, true);
      this.drawWeather(f);
      return;
    }
    if (this.game.world instanceof DesertWorld) {
      const world = this.game.world;
      this.desert.prints.walk(world, f.playerX, f.playerY, f.now);
      this.drawEachContents(f, f.c);
      this.desert.draw(f, world, this.game.weather, "back");
      this.drawForestEntrance(f);
      this.drawRoute(f);
      this.drawHeroOutside(f, true);
      this.desert.draw(f, world, this.game.weather, "front");
      this.drawWeather(f);
      return;
    }
    this.drawEnemyShadows(f);
    this.drawEachContents(f, f.c);
    const world = this.game.world, art = world instanceof OutsideWorld ? biomeArt(world.biome) : undefined;
    const forest = f.look.styledSprites && world instanceof OutsideWorld && (art ? biomeArtReady(art) : forestSpritesReady());
    if (forest) {
      if (this.decorOn) this.drawForestGrass(f, "back");
      this.forestFoliage.draw(f.c, f, this.game.world as OutsideWorld, this.decorOn);
    }
    this.drawForestEntrance(f);
    this.drawRoute(f);
    this.drawHeroOutside(f, forest);
    this.drawWeather(f);
  }
  /** What the dungeon board draws between the light's steps. */
  private litBoard(f: FrameContext): LitBoard {
    const decor = this.decorOn ? this.decorFrame(f) : null;
    return {
      floor: () => this.drawDecorGround(f),
      shadowCasters: () => [
        ...(decor ? this.decor.shadowCasters(decor) : []),
        ...(this.game.world.torches ?? []).filter((t) => t.active && t.x >= f.left - 1 && t.x <= f.left + f.n && t.y >= f.bottom - 1 && t.y <= f.bottom + f.n).map(torchShadowCaster),
      ],
      glow: () => { if (decor) this.decor.drawGlow(f.c, decor, f.darkness); },
      underContents: () => { this.drawFloorFields(f); this.drawEnemyShadows(f); },
      contents: (ctx) => this.drawEachContents(f, ctx),
      torches: () => {
        // A door just opened splits apart over the floor it stood on, under the torches and hero.
        drawDoorsOpening(f, this.game.doorsOpening, (c, t, x, y) => this.tile(c, f, t, x, y, 1));
        for (const t of f.torches) this.drawTorchSprite(f.c, f, t);
      },
      route: () => this.drawRoute(f),
      wallOutlines: () => this.drawWallOutlines(f),
      // Only while the hero has just reached a new floor.
      halo: POSITION_HALOS_ENABLED && f.now - this.arrived < ARRIVAL_GLOW_MS ? (ctx) => this.drawArrivalGlow(ctx, f.now) : undefined,
      hero: (ctx) => paintHero(ctx, f.heroFacing, f.heroIdleFrame, true, f.look.heroSkin),
      foreground: () => {
        const bounds = decor && this.decor.foregroundBounds(decor);
        return bounds ? { bounds, draw: (ctx) => this.decor.drawForeground(ctx, decor!) } : null;
      },
      edge: () => this.drawFrameEdge(f),
    };
  }

  /** Sizes the canvas, moves the camera and hero toward their targets,
   * clears the board, and gathers what this frame shows. */
  private beginFrame(now: number): FrameContext {
    const g = this.game, n = this.density;
    this.snapOnNewBoard(n, now);
    const battery = g.save.settings.batterySaver, rect = this.canvas.getBoundingClientRect(), box = { width: rect.width / this.zoomScale };
    const zoom = this.zoomNow(box.width, n);
    const pixelPerfect = (g.save.settings.pixelPerfect || !!zoom) && !battery, nativePixels = !battery && (pixelPerfect || this.look().styledSprites);
    // Native sprites always get whole backing pixels per source texel,
    // including on small boards. Pixel-perfect additionally snaps motion
    // to the art grid and allows the higher density cap.
    const screen = Math.min(devicePixelRatio || 1, pixelPerfect ? 4 : 2),
      // Battery saver draws whole canvas pixels a pixel of its art at about
      // one canvas pixel a CSS pixel, a quarter of a phone's usual count.
      width = battery && box.width ? n * BATTERY_GRID * Math.max(1, Math.round(box.width / (n * BATTERY_GRID)))
        : zoom ? n * ART_PX * zoom.perArtPixel
        : nativePixels && box.width ? n * ART_PX * artPixelScale(box.width * screen, n) : Math.round(box.width * screen),
      // Zoomed, the frame is drawn in canvas pixels (one a CSS pixel), so the
      // light, glow and shadow layers made at the frame's width are as sharp
      // as the canvas, and their edges move by a canvas pixel, not a blurred
      // CSS one, as the torches flicker.
      dpr = zoom ? 1 : (nativePixels || battery) && box.width ? width / box.width : screen,
      drawn = zoom ? width : box.width;
    if (this.canvas.width !== width) {
      this.canvas.width = width;
      this.canvas.height = this.canvas.width;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // A tile's size as shown, which the overlays and taps follow.
    this.size = rect.width / n;
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0.016);
    this.last = now;
    this.follow(n, dt, now);
    this.inFlight.update(g.volley, now, g.mode === "delve" ? g.world.width : 0);
    this.popups.update({ run: g.run, gains: g.gains, fight: g.fights.shown, lastHeal: g.lastHeal, volley: g.volley, save: g.save }, now);
    this.sounds.update({ fight: g.fights.shown, volley: g.volley, struckDown: g.fights.struckDown, bombed: g.bombed, sparkedAt: g.fights.sparkedAt, revivedAt: g.fights.revivedAt,
      familiars: g.familiarFx, cues: g.cues.splice(0), hero: this.heardHero() }, now);
    // Battery saver plays no ambience, as it shows no weather.
    ambience.set("board", battery ? {} : surroundingLevels(this.surroundings()));
    const lunge = lunges(g.fights.encounter, now, g.save.settings.reduceMotion || battery);
    this.enemyLunge = { ...(g.fights.encounter?.to ?? { x: 0, y: 0 }), ...lunge.enemy };
    const c = this.ctx, s = drawn / n, outside = !!g.run.outside, settings = g.save.settings;
    c.fillStyle = battery ? "#000" : "#0b1017";
    c.fillRect(0, 0, drawn, drawn);
    const look = this.look(), p = g.run.player;
    const idle = look.styledSprites && look.spriteAnimations && !look.reduceMotion && !g.route.length && !g.fights.encounter && p.hp > 0
      && Math.abs(this.playerX - p.x) < .01 && Math.abs(this.playerY - p.y) < .01;
    const idleKey = `${g.run.seed}:${g.run.height}:${g.run.tier}:${outside}:${p.x},${p.y}:${g.facing.dx},${g.facing.dy}`;
    const heroIdleFrame = this.heroIdle.frame(now, !!idle, idleKey);
    const snap = (v: number) => (battery ? Math.round(v * BATTERY_GRID) / BATTERY_GRID : pixelPerfect ? onArtGrid(v) : v);
    const f: FrameContext = {
      c, now, dt, dpr, width: drawn, n, s, left: snap(this.left), bottom: snap(this.bottom),
      playerX: snap(this.playerX + lunge.hero.dx), playerY: snap(this.playerY + lunge.hero.dy), heroFacing: g.facing,
      world: this.inFlight.board(g.world), look, heroIdleFrame, darkness: darknessOf(g), torches: [], walls: [], glows: [],
      lunge: this.enemyLunge,
    };
    f.torches = outside ? [] : this.visibleTorches();
    f.walls = outside ? [] : this.visibleWallTiles();
    f.glows = outside || this.themed ? [] : this.light.glows(f);
    if (!outside && this.decorOn) {
      this.decor.sync(g.world, g.run.seed);
      this.decor.update({ dt, now, hx: this.playerX, hy: this.playerY, tileAt: this.tileAt, reduceMotion: f.look.reduceMotion });
      f.glows.push(...this.decor.glows(f, f.look.styledSprites));
    }
    this.placeZoom(box.width, zoom?.scale ?? 1);
    if (tallying()) this.tallyFrame(f, !outside && this.decorOn);
    return f;
  }

  /** Debug mode: counts what this frame shows (the board's pieces in view,
   * torches, lit walls, glows, decor particles, popups). */
  private tallyFrame(f: FrameContext, decor: boolean) {
    forEachViewTile(f, (x, y) => {
      const t = f.world.tile(x, y);
      if (t.kind !== "wall" && t.kind !== "floor") tally(`entities.${t.kind}`);
      if (t.flyer) tally("entities.flyer");
    });
    tally("torches", f.torches.length);
    tally("walls", f.walls.length);
    tally("glows", f.glows.length);
    tally("popups", this.popups.count);
    if (decor) {
      tally("particles.decor", this.decor.particles.length);
      tally("ripples", this.decor.ripples.length);
    }
  }

  /** Debug mode: the canvas, view, theme and cache sizes, read when the
   * overlay refreshes or the stats are exported. */
  debugInfo() {
    const rect = this.canvas.getBoundingClientRect(), s = this.game.save.settings;
    return {
      canvasBacking: `${this.canvas.width}x${this.canvas.height}`,
      canvasCss: `${Math.round(rect.width)}x${Math.round(rect.height)}`,
      backingPerCss: rect.width ? +(this.canvas.width / rect.width).toFixed(3) : 0,
      devicePixelRatio: typeof devicePixelRatio === "number" ? devicePixelRatio : 1,
      tilesAcross: this.density,
      tileCssPx: +this.size.toFixed(2),
      zoom: this.devZoom,
      zoomScale: +this.zoomScale.toFixed(3),
      uiTheme: s.uiTheme,
      gameTheme: gameLook(this.game.save),
      themedBoard: !!this.themed,
      styledSprites: usesGameSprites(this.game.save),
      decorOn: this.decorOn,
      pixelPerfect: s.pixelPerfect,
      batterySaver: s.batterySaver,
      cacheBuilds: { ground: this.groundCache.builds, decor: this.decorCache.builds, decorObjects: this.decorObjectCache.builds, wallOutlines: this.wallOutlineCache.builds },
      decorParticles: this.decor.particles.length,
      popups: this.popups.count,
      shadowCaches: this.light.debugInfo(),
    };
  }
  /** Dev zoom's steps for the board as it is laid out now, or null in
   * Battery saver (or in a test that turns it off). */
  private zoomBasis(width = this.canvas.getBoundingClientRect().width / this.zoomScale, n = this.density) {
    const s = this.game.save.settings;
    if (s.batterySaver || !width || (globalThis as { __noDevZoom?: boolean }).__noDevZoom) return null;
    return artScreenPixels(width, devicePixelRatio || 1, n);
  }
  /** This frame's dev zoom, its step kept within the board's own steps. */
  private zoomNow(width: number, n: number) {
    const a = this.zoomBasis(width, n);
    if (a === null || !this.devZoom) return (this.devZoom = 0), null;
    const { min, max } = zoomSteps(a);
    this.devZoom = this.devZoom < min ? 0 : Math.min(max, this.devZoom);
    return this.devZoom ? zoomLook(this.devZoom, a, n) : null;
  }
  /** A client point in CSS pixels from the board frame's inner corner, where the canvas sits unzoomed. */
  private framePoint(clientX: number, clientY: number) {
    const frame = this.canvas.parentElement, r = frame?.getBoundingClientRect();
    return r ? { x: clientX - r.left - frame!.clientLeft, y: clientY - r.top - frame!.clientTop } : { x: clientX, y: clientY };
  }
  /** Zooms to `level` keeping the board's point under `clientX, clientY` there. */
  private zoomAbout(level: number, a: number, clientX: number, clientY: number) {
    const from = this.devZoom ? this.devZoom / a : 1, to = level ? level / a : 1, p = this.framePoint(clientX, clientY);
    this.zoomX = anchorOffset(this.zoomX, p.x, from, to);
    this.zoomY = anchorOffset(this.zoomY, p.y, from, to);
    this.devZoom = level;
  }
  /** Dev zoom one step in (1) or out (-1) about the pointer, as the mouse wheel turns. */
  zoomStep(dir: 1 | -1, clientX: number, clientY: number) {
    const a = this.zoomBasis();
    if (a !== null) this.zoomAbout(stepZoom(this.devZoom, dir, a), a, clientX, clientY);
  }
  /** A setter for a pinch: the step nearest `scale` times the zoom it began
   * from, the board's point first under the fingers' midpoint kept under it
   * as they move (so two fingers pan too). */
  zoomPinch(startX: number, startY: number) {
    const a = this.zoomBasis();
    if (a === null) return null;
    const from = this.devZoom ? this.devZoom / a : 1, p = this.framePoint(startX, startY);
    const u = { x: (p.x - this.zoomX) / from, y: (p.y - this.zoomY) / from };
    return (scale: number, clientX: number, clientY: number) => {
      this.devZoom = zoomForScale(from * scale, a);
      const to = this.devZoom ? this.devZoom / a : 1, q = this.framePoint(clientX, clientY);
      this.zoomX = q.x - u.x * to;
      this.zoomY = q.y - u.y * to;
    };
  }
  /** Pans the zoomed board by a drag of `dx, dy` CSS pixels. */
  panBy(dx: number, dy: number) {
    this.zoomX += dx;
    this.zoomY += dy;
  }
  /** Whether the wheel and pinches zoom the board (outside Battery saver). */
  get zoomable() {
    return this.zoomBasis() !== null;
  }
  /** Whether the board is zoomed in, so a drag pans it. */
  get zoomed() {
    return this.devZoom > 0;
  }
  /** Scales and places the canvas for Dev zoom, inside its frame. */
  private placeZoom(width: number, scale: number) {
    const style = this.canvas.style;
    if (!style) return;
    this.canvas.parentElement?.classList.toggle("dev-zoom", scale !== 1);
    const dpr = devicePixelRatio || 1;
    this.zoomX = clampOffset(this.zoomX, width, scale, dpr);
    this.zoomY = clampOffset(this.zoomY, width, scale, dpr);
    if (scale === 1) {
      if (this.zoomScale !== 1) style.transform = style.transformOrigin = "";
      this.zoomScale = 1;
      return;
    }
    style.transformOrigin = "0 0";
    style.transform = `translate(${this.zoomX}px, ${this.zoomY}px) scale(${scale})`;
    this.zoomScale = scale;
  }
  /** A new run or a step outside resets the camera and hero onto their
   * targets; reaching another Tower floor snaps the hero onto its tile there,
   * with a glow behind it. */
  private snapOnNewBoard(n: number, now: number) {
    const g = this.game, p = g.run.player;
    const floor = g.mode === "tower" && !g.run.outside ? `${g.run.seed}|${g.run.height}` : "";
    if (floor !== this.floorKey) {
      this.echoes.clear();
      const sameRun = floor && this.floorKey.startsWith(`${g.run.seed}|`);
      this.floorKey = floor;
      if (sameRun) {
        this.playerX = p.x;
        this.playerY = p.y;
        this.arrived = now;
      }
    }
    if (this.seed !== g.run.seed || this.outside !== !!g.run.outside) {
      this.echoes.clear();
      this.outside = !!g.run.outside;
      this.weather.silence();
      this.seed = g.run.seed;
      this.playerX = p.x;
      this.playerY = p.y;
      this.camera.reset({ x: p.x + 0.5, y: p.y + 0.5 }, this.cameraView(n));
      const t = this.target(n);
      this.bottom = t.bottom;
      this.left = t.left;
    }
    if (Math.abs(p.x - this.playerX) > g.world.width / 2) this.playerX = p.x;
    // A dash is one step: the hero is there at once, its echoes left behind.
    if (g.dash !== this.dashed) {
      this.dashed = g.dash;
      if (g.dash) {
        this.echoes.add(g.dash, now);
        this.camera.leap();
      }
      this.playerX = p.x;
      this.playerY = p.y;
    }
  }
  /** Glides the drawn hero, then the camera, toward where they belong (or
   * snaps them, with motion reduced or transitions off). In the Delve the
   * camera trails where the hero is drawn (render/camera.ts); elsewhere it eases to
   * its fixed spot. */
  private follow(n: number, dt: number, now: number) {
    const settings = this.game.save.settings, snaps = settings.reduceMotion || settings.batterySaver || settings.transition === "instant";
    const fast = settings.transition === "fast", blend = snaps ? 1 : 1 - Math.exp(-dt * (fast ? 32 : 14));
    this.walkHero(blend, snaps, now);
    if (this.followsHero) {
      const view = this.cameraView(n);
      const ahead = pointsAhead(this.game.run.player, this.game.pathAhead);
      this.camera.update({ x: this.playerX + 0.5, y: this.playerY + 0.5 }, view, dt, fast ? FAST_GLIDE_SECONDS : GLIDE_SECONDS, snaps, ahead);
      this.left = this.camera.left(view);
      this.bottom = this.camera.bottom(view);
      return;
    }
    const target = this.target(n);
    this.bottom += (target.bottom - this.bottom) * blend;
    this.left += (target.left - this.left) * blend;
  }
  /** Moves the drawn hero toward its tile. Through a turn's step inside a
   * run (`Game.turnShown`) it walks the step at an even pace instead, so it
   * stands where the turn's shots leave from. */
  private walkHero(blend: number, snaps: boolean, now: number) {
    const arrival = this.game.forestArrival;
    if (arrival) {
      const pose = forestArrivalPose(arrival, now, this.game.forestArrivalWalkMs);
      this.playerX = pose.x;
      this.playerY = pose.y;
      return;
    }
    const turn = this.game.turnShown, p = this.heroSpot;
    // A turn stamped after the first frame showing it (a clock that frame doesn't keep) walks from that frame.
    if (turn !== this.turnSeen) {
      this.turnSeen = turn;
      this.turnStart = turn ? Math.min(turn.at, now) : 0;
    }
    const k = turn && !snaps && turn.to.x === p.x && turn.to.y === p.y ? (now - this.turnStart) / turn.ms : 1;
    if (turn && k < 1) {
      this.playerX = turn.from.x + (turn.to.x - turn.from.x) * Math.max(0, k);
      this.playerY = turn.from.y + (turn.to.y - turn.from.y) * Math.max(0, k);
      return;
    }
    this.playerX += (p.x - this.playerX) * blend;
    this.playerY += (p.y - this.playerY) * blend;
  }

  /** The ground rarely changes: draw it from a cache instead of tile by tile. */
  private drawGround(f: FrameContext) {
    const g = this.game;
    const anyWorld = g.world as { milestone?: number };
    if (!this.worldIds.has(g.world)) this.worldIds.set(g.world, this.nextWorldId++);
    // Walls run on through closed arched doors, so each door opened repaints the stone round it.
    for (const d of g.doorsOpening) if (d.at > this.lastDoorOpened) { this.lastDoorOpened = d.at; this.doorsOpened++; }
    const groundKey = [
      this.worldIds.get(g.world), g.run.seed, g.mode, g.run.height, g.run.outside ? 1 : 0, g.world.floor, anyWorld.milestone ?? 0, g.environments.goldenFloor ?? 0, g.world instanceof DesertWorld ? g.weather : "",
      // Without sprite art, floor under items is drawn differently, so edits matter.
      f.look.styledSprites ? `kit:${spriteRevision()}` : "", archedDoorsInWalls(f.look) ? `doors:${this.doorsOpened}` : "",
      ...(f.look.styledSprites && towerTileset(f.look.mode, f.look.tier) ? [`tower:${f.look.tier}`] : []),
    ].join("|");
    this.groundKey = groundKey;
    this.groundCache.draw(f.c, f, f.dpr, groundKey, f.now, CACHE_COLUMNS,
      (ctx, x, y) => g.world instanceof LakeWorld ? drawLakeGround(ctx, x, y)
        : g.world instanceof DesertWorld ? this.desert.drawGround(ctx, g.world, g.weather, x, y)
        : this.tile(ctx, f, g.world.tile(x, y), x, y, 0));
  }
  /** Decor over the stone (so pools and crates hide the bricks beneath
   * them), with the board's sprites mirrored in its water. */
  private drawDecorGround(f: FrameContext) {
    if (!this.decorOn || !this.decor.key) return;
    const key = this.decor.key + (f.look.styledSprites ? `:kit:${spriteRevision()}` : "");
    this.decorCache.draw(f.c, f, f.dpr, key, f.now, CACHE_COLUMNS, (ctx, x, y) => this.decor.bakeTile(ctx, x, y, f.look.styledSprites));
    this.decorObjectCache.draw(f.c, f, f.dpr, key, f.now, CACHE_COLUMNS, (ctx, x, y) => this.decor.bakeTile(ctx, x, y, f.look.styledSprites, "objects"));
    this.decor.drawGround(f.c, this.decorFrame(f), this.mirroredSprites(f));
  }
  /** The walls' one-pixel outlines, over the moss, flora and every sprite
   * (the light's last step before the board's frame): opaque, so drawn
   * once, from a cache. */
  private drawWallOutlines(f: FrameContext) {
    // A closed arched door is part of its wall, so the outline runs past it unbroken.
    const world = this.game.world, doors = archedDoorsInWalls(f.look);
    const wallAt = (x: number, y: number) => { const k = world.tile(x, y)?.kind; return k === "wall" || (doors && k === "door"); };
    this.wallOutlineCache.draw(f.c, f, f.dpr, this.groundKey, f.now, CACHE_COLUMNS, (ctx, x, y) => {
      if (!wallAt(x, y)) drawWallOutline(ctx, (wallAt(x, y + 1) ? 1 : 0) | (wallAt(x + 1, y) ? 2 : 0) | (wallAt(x, y - 1) ? 4 : 0) | (wallAt(x - 1, y) ? 8 : 0));
      return true;
    });
  }
  /** The tiles, torches and hero, for the water to mirror. */
  private mirroredSprites(f: FrameContext): MirroredSprites {
    const s = f.s, n = f.n;
    const animated = !!f.look.spriteAnimations && !f.look.reduceMotion;
    return {
      style: `${!!f.look.legacyEnemies}|${!!f.look.styledSprites}|${f.look.styledSprites ? spriteRevision() : 0}${f.look.squareDoors ? "|square" : ""}${f.look.spriteAnimations ? "|animated" : ""}${f.look.styledSprites && towerTileset(f.look.mode, f.look.tier) ? `|tower:${f.look.tier}` : ""}`,
      tile: (ctx, t, x, y, layer) => this.tile(ctx, f, t, x, y, layer),
      contentFrame: animated ? (t, x, y) => pickupAnimationFrame(t, x, y, f.now, f.look.seed) : undefined,
      torches: f.torches.map((t) => ({
        x: t.x, y: t.y, frame: torchAnimationFrame(t.x, t.y, f.now, f.look.reduceMotion),
        // The torch draws in screen space: map its tile back to 0..24.
        paint: (c) => {
          c.setTransform(24 / s, 0, 0, 24 / s, -(t.x - f.left) * 24, -(n - 1 - (t.y - f.bottom)) * 24);
          this.drawTorchSprite(c, f, t);
        },
      })),
      hero: { x: this.playerX, y: this.playerY,
        frame: f.look.heroSkin && f.look.heroSkin !== "classic"
          ? `${f.look.heroSkin}:${f.heroFacing.dx},${f.heroFacing.dy}:${f.heroIdleFrame}`
          : animated ? `${f.heroFacing.dx},${f.heroFacing.dy}:${f.heroIdleFrame}` : undefined,
        paint: (c) => paintHero(c, f.heroFacing, f.heroIdleFrame, true, f.look.heroSkin) },
    };
  }
  /** Each enemy's ground shadow, at the spot it is drawn (a lunge carries it). */
  private drawEnemyShadows(f: FrameContext) {
    forEachViewTile(f, (x, y) => {
      const t = f.world.tile(x, y);
      if (t.kind !== "enemy" || !t.enemy) return;
      const at = contentsAt(f, x, y);
      f.c.save();
      toTileSpace(f.c, f, at.x, at.y);
      paintEnemyShadow(f.c, t.enemy, f.look.legacyEnemies);
      tally("shadows.enemy");
      f.c.restore();
    });
  }
  /** Doors, stairs, items, and enemies, drawn onto `ctx`. */
  private drawEachContents(f: FrameContext, ctx: CanvasRenderingContext2D) {
    forEachViewTile(f, (x, y) => {
      const t = f.world.tile(x, y);
      if (t.kind === "wall" || t.kind === "floor") return;
      const at = contentsAt(f, x, y);
      ctx.save();
      toTileSpace(ctx, f, at.x, at.y);
      this.tile(ctx, f, t, x, y, 1);
      ctx.restore();
    });
  }
  private drawForestEntrance(f: FrameContext) {
    const c = f.c, g = this.game;
    c.save();
    c.translate(-f.left * f.s, (f.n - OUTSIDE_SIZE + f.bottom) * f.s);
    c.scale(f.s / 24, f.s / 24);
    // The Delve's cave is always its league's, the one its run plays.
    const delve = g.mode === "delve", tier = delve ? LEAGUE_INFO[g.delveLeague].cave : g.save.tower.tier;
    const tiers = delve || tiersReachable(g.save, "tower") > 1;
    drawEntrance(c, g.mode, MODES[g.mode].entranceX, tiers ? tierNumeral(tier) : "",
      tiers ? { text: factorText(TIER_BONUS_TENTHS[tier - 1]! / 10), coin: goldCoin() } : undefined, f.look.styledSprites, g.inDesert);
    if (g.world instanceof OutsideWorld && g.world.blacksmith) drawBlacksmith(c, g.world.entranceX, f.look.styledSprites,
      f.now, g.save.settings.spriteAnimations && !f.look.reduceMotion);
    if (g.world instanceof OutsideWorld && g.world.hall) drawTournamentHall(c, g.world.entranceX, f.look.styledSprites);
    if (g.world instanceof OutsideWorld && g.world.mausoleum) drawMausoleum(c, g.world.entranceX, f.now, f.look.reduceMotion);
    c.restore();
  }
  private drawRoute(f: FrameContext) {
    this.routePath.update(this.game.shownPath, this.previewRoute, this.game.run.player, f.dt);
    this.routePath.draw(f, this.game.moveRate, this.game.save.settings.legacyHighlight);
  }
  private forestFoliage = new ForestFoliage();
  private desert = new DesertScene();
  private cloudShadows = new CloudShadows();
  private drawForestGrass(f: FrameContext, layer: "back" | "front") {
    // A biome's own small plants stand in for the forest's grass.
    if (this.game.atLake || this.game.inDesert || f.look.biome) return;
    this.grass.draw(f.c, f, this.game.world, this.game.run.seed, MODES[this.game.mode].entranceX, this.game.weather, f.now, f.dt,
      this.playerX, this.playerY, f.look.reduceMotion, layer);
  }
  /** The hero between the forest grass behind it and the blades at its feet. */
  private drawHeroOutside(f: FrameContext, grassBehindFoliage = false) {
    const c = f.c, g = this.game;
    const m = tileTransform(f, f.playerX, f.playerY), walkIn = g.walkIn;
    if (this.decorOn && !grassBehindFoliage) this.drawForestGrass(f, "back");
    const arrival = g.forestArrival;
    if (walkIn?.stage !== "gone" && (!arrival || forestArrivalPose(arrival, f.now, g.forestArrivalWalkMs).visible)) {
      c.save();
      c.setTransform(m);
      // Walking in, the hero darkens as it steps into the arch.
      if (walkIn) c.filter = `brightness(${1 - 0.6 * Math.min(1, Math.max(0, f.playerY - (walkIn.y - 1)))})`;
      paintHero(c, f.heroFacing, f.heroIdleFrame, true, f.look.heroSkin);
      c.restore();
    }
    if (this.decorOn) this.drawForestGrass(f, "front");
  }
  /** Where the hero stands, for its footsteps: a Tower floor of its own
   * board (the Delve's labyrinth is one), and steps heard outside and,
   * inside, only before Auto-Climb, which would keep them going all climb. */
  private heardHero(): HeardHero {
    const g = this.game, p = g.run.player, outside = !!g.run.outside;
    const board = `${g.mode}:${g.run.seed}:${outside}:${g.atLake}:${g.inDivineRoom}:${g.mode === "tower" ? g.run.height : 0}`;
    return { x: p.x, y: p.y, board, footsteps: outside || !g.autoClimbs };
  }
  /** Back on the board after the run played on unseen behind another
   * screen (the Catacombs): the hero and camera stand where the run is now,
   * and what happened meanwhile neither rises nor sounds. */
  catchUp() {
    const g = this.game, p = this.heroSpot, n = this.density;
    this.playerX = p.x;
    this.playerY = p.y;
    this.turnSeen = g.turnShown;
    this.turnStart = -Infinity;
    this.dashed = g.dash;
    this.echoes.clear();
    if (this.followsHero) this.camera.reset({ x: p.x + 0.5, y: p.y + 0.5 }, this.cameraView(n));
    const t = this.target(n);
    this.bottom = t.bottom;
    this.left = t.left;
    g.gains.length = 0;
    g.cues.length = 0;
    this.popups.seen(g.lastHeal);
    this.sounds.restart();
  }
  /** Stills the board's lasting sounds while it isn't showing. */
  hush() {
    ambience.set("board", {});
  }
  /** Where the hero stands, for the ambience: inside, the forest clearing
   * (with the Blacksmith's forge, once it stands) or the lake. */
  private surroundings(): Surroundings {
    const g = this.game, w = g.world, p = g.run.player;
    const place = g.inDivineRoom ? "divine" : !(w instanceof OutsideWorld) ? "inside" : w instanceof LakeWorld ? "lake" : "forest";
    const forge = place === "forest" && (w as OutsideWorld).blacksmith ? { x: (w as OutsideWorld).entranceX + BLACKSMITH.dx + 1, y: BLACKSMITH.y + 1 } : undefined;
    return {
      place, weather: g.weather, weatherSound: g.save.settings.weatherSound, hero: { x: p.x, y: p.y },
      ...(forge ? { blacksmith: forge } : {}),
      ...(place === "lake" ? { fisherman: FISHERMAN } : {}),
      ...(place === "divine" ? { relic: DIVINE_CHEST } : {}),
    };
  }
  private drawWeather(f: FrameContext) {
    const g = this.game, weather = g.weather;
    this.weather.draw(f.c, f.width, g.run.seed, { weather, dt: f.dt, reduceMotion: g.save.settings.reduceMotion,
      active: !g.paused && !g.fallen && !document.hidden, sound: g.save.settings.weatherSound, precipitation: g.save.settings.weatherEffects }, seconds => {
        if (!(g.world instanceof OutsideWorld) || g.atLake || g.inDesert || g.save.settings.cloudShadows === false) return;
        const visible = g.walkIn?.stage !== "gone" && (!g.forestArrival || forestArrivalPose(g.forestArrival, f.now, g.forestArrivalWalkMs).visible);
        this.cloudShadows.draw(f, g.world, weather, this.decorOn, !!f.look.styledSprites && forestSpritesReady(), seconds, visible);
      });
    if (isNight(weather) && g.world instanceof OutsideWorld && !(g.world instanceof LakeWorld)) {
      // The clearing's fires shine as by day over the night's dark.
      const c = f.c;
      c.save();
      c.translate(-f.left * f.s, (f.n - OUTSIDE_SIZE + f.bottom) * f.s);
      c.scale(f.s / 24, f.s / 24);
      drawNightLights(c, g.world, f.now, g.save.settings.spriteAnimations && !f.look.reduceMotion, f.look.reduceMotion);
      c.restore();
    }
  }
  /** A white glow fading behind the hero just after it reaches a new floor,
   * drawn in its tile space. */
  private drawArrivalGlow(c: CanvasRenderingContext2D, now: number) {
    const left = 1 - (now - this.arrived) / ARRIVAL_GLOW_MS;
    if (left <= 0) return;
    const glow = c.createRadialGradient(12, 13, 0, 12, 13, 27);
    glow.addColorStop(0, `rgba(255, 255, 255, ${left})`);
    glow.addColorStop(0.5, `rgba(255, 255, 255, ${0.7 * left})`);
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    c.save();
    c.fillStyle = glow;
    c.fillRect(-15, -14, 54, 54);
    c.restore();
  }
  /** The dungeon board's thin stone frame. */
  private drawFrameEdge(f: FrameContext) {
    const c = f.c, w = f.width;
    c.fillStyle = "#606b79";
    c.fillRect(0, 0, w, 2);
    c.fillRect(0, w - 2, w, 2);
    c.fillRect(0, 0, 2, w);
    c.fillRect(w - 2, 0, 2, w);
  }
  /** Damage Visual: what each enemy in view would cost, and what each item
   * gives, once its goal is claimed and while each one's setting is on, a fight
   * coloured by its share of the hero's HP once Relative Damage Color is
   * claimed too; critical strikes count only with Critical Prediction. The
   * enemy being fought wears none while its fight plays out, but the latest
   * fight once over hides nothing: an enemy may appear where it ended (a
   * Greater Boss on a kill's tile by the stairs). */
  private drawDamageLabels(f: FrameContext, battery: boolean) {
    const g = this.game;
    const { damageVisual: enemies, itemLabels } = g.save.settings;
    if (g.run.outside || (!enemies && !itemLabels) || !goalUnlocked(g.save, "damageVisual")) return;
    const crit = g.save.upgrades.critPrediction ? g.crit : undefined;
    const items = itemLabels ? { rules: g.stepRules, chestGold: (x: number, y: number) => g.chestGold(x, y) } : undefined;
    drawDamageLabels(f, this.predictions, g.run.player, g.fights.encounter, goalUnlocked(g.save, "relativeDamageColor"), crit, items, enemies, battery ? batteryLabel : undefined);
  }
  /** A fading red cross where a step was refused. */
  /** Skip Open Nodes' marks: a violet X on each door or monster it passed
   * over on this floor. */
  private drawSkipMarks(f: FrameContext) {
    const marks = this.game.handRules.skipMarks;
    if (!marks.length) return;
    const c = f.c, s = f.s, r = s * 0.2;
    c.save();
    c.lineCap = "round";
    for (const k of marks) {
      const [wx, wy] = k.split(",").map(Number), x = (wx - f.left + 0.5) * s + s * 0.22, y = (f.n - 0.5 - (wy - f.bottom)) * s - s * 0.22;
      if (drawBoardMark(f, "skip", x, y)) continue;
      for (const [color, width] of [["#000c", Math.max(3, s * 0.12)], ["#d7a6ff", Math.max(1.5, s * 0.06)]] as const) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(x - r / 2, y - r / 2);
        c.lineTo(x + r / 2, y + r / 2);
        c.moveTo(x + r / 2, y - r / 2);
        c.lineTo(x - r / 2, y + r / 2);
        c.stroke();
      }
    }
    c.restore();
  }
  /** Deprioritize's marks: an amber ? on each tile it passed over on this
   * floor, and a red ! on each the stuck hand now heads for. */
  private drawBadgeMarks(f: FrameContext) {
    const { asked, bangs } = this.game.handRules.badgeMarks;
    if (!asked.length && !bangs.length) return;
    const c = f.c, s = f.s;
    c.save();
    c.font = boardFont(f.look.styledSprites, Math.max(10, Math.round(s * 0.42)), "bold", "Cinzel, serif");
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = Math.max(2, s * 0.08);
    c.strokeStyle = "#000c";
    for (const [marks, glyph, color] of [[asked, "?", "#ffb347"], [bangs, "!", "#ff5a5a"]] as const)
      for (const k of marks) {
        const [wx, wy] = k.split(",").map(Number), x = (wx - f.left + 0.5) * s + s * 0.22, y = (f.n - 0.5 - (wy - f.bottom)) * s - s * 0.22;
        c.strokeText(glyph, x, y);
        c.fillStyle = color;
        c.fillText(glyph, x, y);
      }
    c.restore();
  }
  /** Ricochet Shock's mark (docs/agents/arcana.md): a yellow lightning bolt,
   * outlined in black, in the top-left corner of each shocked enemy, the corner
   * the enemies' own marks and the other marks leave free, in every theme. */
  private drawShockMarks(f: FrameContext) {
    const shocked = this.game.shockedTiles;
    if (!shocked.length) return;
    const c = f.c, s = f.s, h = s * 0.13;
    if (f.look.styledSprites) {
      for (const p of shocked) {
        c.save(); toTileSpace(c, f, p.x, p.y);
        paintShockStatus(c, f.now, !!f.look.spriteAnimations && !f.look.reduceMotion, !f.look.reduceMotion); c.restore();
      }
      return;
    }
    // The bolt's outline, in units of `h` round its center: a jagged stroke from top right to bottom left.
    const BOLT = [[0.35, -1], [-0.55, 0.1], [0, 0.1], [-0.35, 1], [0.55, -0.15], [0, -0.15]] as const;
    c.save();
    c.lineJoin = "miter";
    for (const { x: wx, y: wy } of shocked) {
      const x = (wx - f.left) * s + s * 0.2, y = (f.n - 1 - (wy - f.bottom)) * s + s * 0.2;
      c.beginPath();
      BOLT.forEach(([dx, dy], i) => (i ? c.lineTo(x + dx * h, y + dy * h) : c.moveTo(x + dx * h, y + dy * h)));
      c.closePath();
      c.strokeStyle = "#000";
      c.lineWidth = Math.max(2, s * 0.07);
      c.stroke();
      c.fillStyle = "#ffe14a";
      c.fill();
    }
    c.restore();
  }
  /** Soul Reaper's mark (equipment/powers.ts): a red X, outlined in black, in
   * the bottom-left corner of each enemy marked for death, the corner the
   * enemies' own marks leave free, in every theme. */
  private drawDoomMarks(f: FrameContext) {
    const marked = this.game.doomedTiles;
    if (!marked.length) return;
    const c = f.c, s = f.s, r = s * 0.11;
    c.save();
    c.lineCap = "square";
    for (const { x: wx, y: wy } of marked) {
      const x = (wx - f.left) * s + s * 0.17, y = (f.n - 1 - (wy - f.bottom)) * s + s * 0.83;
      for (const [color, width] of [["#000", Math.max(3, s * 0.12)], ["#e8303a", Math.max(1.5, s * 0.06)]] as const) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(x - r, y - r);
        c.lineTo(x + r, y + r);
        c.moveTo(x + r, y - r);
        c.lineTo(x - r, y + r);
        c.stroke();
      }
    }
    c.restore();
  }
  /** Ignore's marks: a red ⊘ over each tile ignored on this floor; and
   * Target's: a blue ring and cross over the tile the hero heads for. */
  private drawChargeMarks(f: FrameContext) {
    const g = this.game, ignored = g.handRules.ignored, targeted = g.run.outside ? undefined : g.run.targeted;
    if (!ignored.size && !targeted) return;
    const c = f.c, s = f.s, r = s * 0.3;
    const centre = (k: string) => {
      const [wx, wy] = k.split(",").map(Number);
      return [(wx - f.left + 0.5) * s, (f.n - 0.5 - (wy - f.bottom)) * s] as const;
    };
    c.save();
    c.lineCap = "round";
    for (const k of ignored) {
      const [x, y] = centre(k);
      if (drawBoardMark(f, "ignore", x, y)) continue;
      for (const [color, width] of [["#000c", Math.max(3, s * 0.13)], ["#ff6a5a", Math.max(1.5, s * 0.07)]] as const) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.moveTo(x - r * 0.7, y + r * 0.7);
        c.lineTo(x + r * 0.7, y - r * 0.7);
        c.stroke();
      }
    }
    if (targeted) {
      const [x, y] = centre(targeted);
      if (drawBoardMark(f, "target", x, y)) { c.restore(); return; }
      for (const [color, width] of [["#000c", Math.max(3, s * 0.12)], ["#7ad8ff", Math.max(1.5, s * 0.06)]] as const) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          c.moveTo(x + dx * r * 0.6, y + dy * r * 0.6);
          c.lineTo(x + dx * r * 1.4, y + dy * r * 1.4);
        }
        c.stroke();
      }
    }
    c.restore();
  }
  private drawBlockedMark(f: FrameContext) {
    const g = this.game, c = f.c, s = f.s;
    if (g.blocked.until <= f.now) return;
    const x = (g.blocked.x - f.left + 0.5) * s,
      y = (f.n - 0.5 - (g.blocked.y - f.bottom)) * s,
      r = s * 0.28;
    c.save();
    c.globalAlpha = Math.min(1, (g.blocked.until - f.now) / 700);
    if (drawBoardMark(f, "blocked", x, y)) { c.restore(); return; }
    c.strokeStyle = "#ff5869";
    c.lineWidth = Math.max(2, s * 0.13);
    c.beginPath();
    c.moveTo(x - r, y - r);
    c.lineTo(x + r, y + r);
    c.moveTo(x + r, y - r);
    c.lineTo(x - r, y + r);
    c.stroke();
    c.restore();
  }
  /** Rising pickup/combat feedback text. */
  private drawEffectText(f: FrameContext) {
    const g = this.game, c = f.c, s = f.s;
    if (g.effect.until <= f.now) return;
    c.font = boardFont(f.look.styledSprites, Math.max(11, s * 0.6), 600);
    c.textAlign = "center";
    c.fillStyle = "#f3d69a";
    c.shadowColor = "#000";
    c.shadowBlur = 5;
    const offset = g.save.settings.reduceMotion
      ? 0
      : (1300 - (g.effect.until - f.now)) / 65;
    c.fillText(g.effect.text, f.width / 2, f.width * 0.2 - offset);
    c.shadowBlur = 0;
  }

  /** How the dungeon is drawn: Battery saver's board while it is on, else
   * the Game theme worn's, or null for Classic. */
  private get themed() {
    return this.game.save.settings.batterySaver ? BATTERY_BOARD : themedBoardOf(gameLook(this.game.save));
  }
  /** Decor waits for versions of its own in each Game theme, so a Game theme
   * other than Classic turns it off. */
  private get decorOn() {
    return !this.game.save.settings.decorOff && !this.themed;
  }
  private tileAt = (x: number, y: number) => this.game.world.tile(x, y);
  private decorFrame(f: FrameContext): DecorFrame {
    return { view: f, now: f.now, tileAt: this.tileAt, reduceMotion: f.look.reduceMotion, styledSprites: f.look.styledSprites, dpr: f.dpr,
      reflections: this.game.save.settings.waterReflections };
  }
  private look(): BoardLook {
    const g = this.game, battery = g.save.settings.batterySaver;
    useHalfPixelStatusIcons(g.save.settings.statusHalfPixels);
    return {
      mode: g.mode, tier: g.run.tier ?? 1, height: g.run.height, seed: g.run.seed, outside: !!g.run.outside, entranceX: MODES[g.mode].entranceX,
      roads: g.run.outside ? roadsOf(g.world) : undefined,
      biome: g.run.outside && g.world instanceof OutsideWorld && biomeArt(g.world.biome) ? g.world.biome : undefined,
      reduceMotion: g.save.settings.reduceMotion,
      styledSprites: !!g.run.outside || usesGameSprites(g.save),
      spriteAnimations: usesGameSprites(g.save) && g.save.settings.spriteAnimations,
      heroSkin: g.save.settings.heroSkin,
      legacyEnemies: g.save.settings.legacyEnemies,
      squareDoors: usesGameSprites(g.save) && g.save.settings.squareDoors,
      themed: battery ? BATTERY_BOARD : g.run.outside ? null : this.themed,
      battery,
      golden: g.environments.goldenFloor && !g.run.outside && !battery ? (x, y) => g.goldenAt(x, y) : undefined,
    };
  }
  /** Paints one tile in tile space (see paintTile); false while its ground
   * art is still loading. */
  private tile(c: CanvasRenderingContext2D, f: FrameContext, t: Tile, x: number, y: number, layer: 0 | 1) {
    return paintTile(c, this.game.world, t, x, y, f.now, layer, f.look);
  }
  private drawTorchSprite(c: CanvasRenderingContext2D, f: FrameContext, t: Torch) {
    c.save();
    toTileSpace(c, f, t.x, t.y);
    paintTorch(c, t, f.now, f.look.reduceMotion, f.look.spriteAnimations);
    c.restore();
  }

  /** True when nothing on the board is moving: the hero and camera have
   * settled, no route is being walked, no fight is playing out, no feedback
   * or popup is showing, no level-up is shining, and no decor
   * effect is playing. (Torches and grass still sway.) Used by Battery saver. */
  isIdle(now: number) {
    const g = this.game;
    return this.settled() && !g.walkIn && !g.forestArrival && !g.portalWarp && now - g.portalArrived > PORTAL_FADE_MS && !g.route.length && !g.fights.encounter && this.popups.idle(now) && !this.decor.busy && this.effectsOver(now);
  }
  /** Where the hero is drawn headed: its tile, or walking in through the
   * forest's entrance, up in its arch. */
  private get heroSpot() {
    const w = this.game.walkIn;
    return w && w.stage !== "steps" ? w : this.game.run.player;
  }
  /** The hero and the camera stand where they are headed. */
  private settled() {
    const p = this.heroSpot, t = this.target(this.density), near = (a: number, b: number) => Math.abs(a - b) < 0.01;
    return near(this.playerX, p.x) && near(this.playerY, p.y) && near(this.left, t.left) && near(this.bottom, t.bottom) && (!this.followsHero || this.camera.settled());
  }
  /** The boosts going on in the run, which glow round the hero. */
  private get boosts() {
    return Object.keys(this.game.run.boosts ?? {}) as Boosted[];
  }
  /** Every timed effect has played out: the arrival glow, a dash's echoes,
   * a blocked step, the feedback text, the level-up, skulls, Phoenix Sparks, revivals, an area
   * reward's burst, Warp Loot's, a Greater Boss's poof, Avenging Angel's smites, a Bomb's explosion, a Gem's
   * or Golden Scarab's sparkle, the turn's shots in flight, a boost's glow pulsing, and the shield popping or reforming. */
  private effectsOver(now: number) {
    const g = this.game, sparkle = g.gemFinder.sparkle, scarab = g.scarabFinder.sparkle;
    return (!POSITION_HALOS_ENABLED || now - this.arrived > ARRIVAL_GLOW_MS) && this.echoes.over(now) && g.blocked.until <= now && g.effect.until <= now &&
      now - g.levelUpAt >= LEVEL_UP_MS + POINTS_MS && g.fights.revivedAt.every((at) => now - at >= REVIVE_MS) && g.fights.struckDown.every((at) => now - at >= DEFEAT_MS) && g.fights.sparkedAt.every((at) => now - at >= SPARK_MS) &&
      g.areaBursts.every((b) => now - b.at >= AREA_BURST_MS) && (!g.warpLooted || now - g.warpLooted.at >= WARP_LOOT_MS) &&
      (!g.summoned || now - g.summoned.at >= POOF_MS) && g.smitten.every((s) => now - s.at >= SMITE_MS) && (!g.vanished || now - g.vanished.at >= POOF_MS) && (!g.bombed || now - g.bombed.at >= EXPLOSION_MS) &&
      g.doorsOpening.every((d) => now - d.at >= DOOR_OPEN_MS) &&
      
      (!sparkle || now - sparkle.at >= GEM_SPARKLE_MS) && (!scarab || now - scarab.at >= GEM_SPARKLE_MS) && (!g.volley || volleyOver(g.volley, now)) && this.inFlight.over(now) &&
      (!POSITION_HALOS_ENABLED || g.save.settings.reduceMotion || !this.boosts.length) &&
      this.familiars.over(now, g.familiarView, g.save.settings.reduceMotion) &&
      now - g.fights.shieldBrokeAt >= SHIELD_POP_MS && now - g.shieldFormedAt >= SHIELD_FORM_MS && (!this.venomShown || now - this.venomShown.at >= VENOM_DROP_MS) && (!this.snareShown || now - this.snareShown.at >= SNARE_BOOT_MS);
  }
  /** The venom stacks last taken, while the Venom Debuffs setting shows them. */
  private get venomShown() {
    return this.game.save.settings.venomDebuffs ? this.game.venomShown : null;
  }
  /** The snares last taken, while the Snare Debuffs setting shows them. */
  private get snareShown() {
    return this.game.save.settings.snareDebuffs ? this.game.snareShown : null;
  }
  /** The debuffs just taken over the hero: venom's droplet and the snare's
   * boot, the boot raised above the droplet while both show. */
  private drawDebuffs(f: FrameContext) {
    const venom = this.venomShown, age = venom ? f.now - venom.at : -1;
    drawVenomDrop(f, venom);
    drawSnareBoot(f, this.snareShown, age >= 0 && age < VENOM_DROP_MS);
  }
  /** Active torches roughly within the camera viewport, padded so a torch
   * whose center is just offscreen can still light visible ground. Cheap
   * per-frame culling; the expensive part (the visibility polygon) is
   * cached on the torch itself and computed only once. */
  private visibleTorches(): Torch[] {
    const list = this.game.world.torches;
    if (!list) return [];
    const n = this.density,
      pad = 8;
    return list.filter(
      (t) =>
        t.active &&
        t.x > this.left - pad &&
        t.x < this.left + n + pad &&
        t.y > this.bottom - pad &&
        t.y < this.bottom + n + pad,
    );
  }
  /** Wall and closed door tiles in view, in the same order as the tile passes, so the
   * darkness and shadow masks can exclude them. */
  private visibleWallTiles(): [number, number][] {
    const walls: [number, number][] = [];
    forEachViewTile({ n: this.density, left: this.left, bottom: this.bottom }, (x, y) => {
      // A closed door is part of the wall it stands in, and lit like it.
      const kind = this.game.world.tile(x, y)?.kind;
      if (kind === "wall" || kind === "door") walls.push([x, y]);
    });
    return walls;
  }
  static drawHero(c: CanvasRenderingContext2D) {
    paintHero(c);
  }
  position(clientX: number, clientY: number) {
    // The canvas's box as shown, so a tap lands right while Dev zoom scales it.
    const r = this.canvas.getBoundingClientRect(), size = r.width / this.density || this.size;
    return {
      x: Math.floor((clientX - r.left) / size + this.left),
      y: Math.floor(
        this.bottom +
          this.density -
          (clientY - r.top) / size,
      ),
    };
  }
}
