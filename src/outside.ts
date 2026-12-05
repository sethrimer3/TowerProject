import { bakeBlueTorchLight, paintBlueTorchPool, type BakedLight } from "./render/torch-light.ts";
import { paintLitTorch } from "./render/torch-fire.ts";
import { boardFont } from "./sprites/font.ts";
import type { Mode, Tile } from "./entities.ts";
import type { Board } from "./board.ts";
import { tileRandom } from "./random.ts";
import { MODES } from "./modes.ts";
import { drawKit } from "./sprites/kit.ts";
import { drawForestLandmark, drawForestSprite } from "./sprites/forest.ts";
import { drawBlacksmithFire, drawBlacksmithMotion } from "./sprites/blacksmith.ts";
import type { BiomeId } from "./biomes.ts";
import { biomeArt, drawBiomeGround } from "./sprites/biome-art.ts";

export const OUTSIDE_SIZE = 20;
/** The gold trial square sits on open grass beside the Tower path. */
export const PROVING_GROUNDS = { dx: 2, y: 4 } as const;
export const ENTRANCE_Y = 12;
/** How long the view takes to close in on the entrance's arch once the
 * hero has gone in (`Game.walkIn`). */
export const ENTRANCE_ZOOM_MS = 1000;
/** The row a run's hero starts the forest on: the crossroads partway up
 * the path, where it widens (`onPath`). */
export const OUTSIDE_START_Y = 7;
export type Weather = "cloudy" | "sunny" | "evening" | "rain" | "storm" | "night" | "windyNight" | "rainyNight";
/** A run's weather from its roll: cloudy 40%, sunny 20%, a calm evening
 * 10% (its sunset carved from what was sunny), rain 20% and a storm 10%. */
export function weatherForRoll(roll: number): Weather {
  return roll < 0.4 ? "cloudy" : roll < 0.6 ? "sunny" : roll < 0.7 ? "evening" : roll < 0.9 ? "rain" : "storm";
}
/** A night's weather from the same roll: calm 60%, windy 25% and rain 15%
 * (windy in its place where no rain falls, `rain` false). */
export function nightForRoll(roll: number, rain = true): Weather {
  return roll < 0.6 ? "night" : roll < 0.85 || !rain ? "windyNight" : "rainyNight";
}
/** The weathers of a night, which dim the whole scene under moonlight. */
const NIGHTS: ReadonlySet<Weather> = new Set(["night", "windyNight", "rainyNight"]);
export const isNight = (weather: Weather) => NIGHTS.has(weather);
/** Whether `ms` falls between 10 pm and 6 am local time, when the outside
 * always shows a night's weather. */
export function nightHour(ms: number) {
  const hour = new Date(ms).getHours();
  return hour >= 22 || hour < 6;
}
/** A clearing's weather from its seed, a night's at night. */
export const outsideWeather = (seed: number, night = false) => (night ? nightForRoll : weatherForRoll)(tileRandom(81, 37, seed));
/** A tile of the forest clearing: its cell, the run seed, and the entrance
 * column the dirt path runs along. */
export type ForestSpot = { x: number; y: number; seed: number; center: number; roads?: Roads; biome?: BiomeId };

/** The roads the clearing's crossroads has laid: to the buildings in it,
 * each built once what opens it is (Equipment's Blacksmith, the
 * Tournament's Hall), and out to the forest's edge toward the previous and
 * next opened tier (`prev`, `next`), the way the forest's tier arrows lead.
 * No road leads to the Mausoleum (`mausoleum`), which is tapped, but its
 * yard still takes the trees and grass off its tiles. */
export type Roads = { blacksmith: boolean; hall: boolean; prev: boolean; next: boolean; mausoleum?: boolean };

/** The dirt path up to the entrance, widening every fifth row; its
 * crossroads (the row the hero starts on) goes on to a building's door
 * once the building stands, or on out of the clearing (`roads`). */
export const onPath = ({ x, y, center, roads }: ForestSpot) => {
  if (Math.abs(x - center) <= (y % 5 === 2 ? 1 : 0)) return true;
  if (!roads || y !== OUTSIDE_START_Y) return false;
  // Each door is in the middle column of its building, on the row in front.
  if (x < center) return roads.prev || (roads.blacksmith && x >= center + BLACKSMITH.dx + 1);
  return roads.next || (roads.hall && x <= center + TOURNAMENT_HALL.dx + 1);
};

/** Where the Blacksmith stands once Equipment is open: up and to the left
 * of the path, by the entrance column `center`. It takes `BLACKSMITH`'s
 * tiles (walls under its walls and roof), and the trees around them make
 * way for a small yard (`yard`). */
export const BLACKSMITH = { dx: -6, width: 3, y: 8, height: 3 } as const;
const YARD = { dx: BLACKSMITH.dx - 1, width: BLACKSMITH.width + 2, y: BLACKSMITH.y - 1, height: BLACKSMITH.height + 1 };
const within = (r: { dx: number; width: number; y: number; height: number }, center: number, x: number, y: number) =>
  x >= center + r.dx && x < center + r.dx + r.width && y >= r.y && y < r.y + r.height;
/** Whether (x, y) is one of the Blacksmith's tiles, by the entrance column. */
export const onBlacksmith = (center: number, x: number, y: number) => within(BLACKSMITH, center, x, y);
/** Where the Tournament Hall stands once the Tournament is open: the
 * Blacksmith's mirror across the path, up and to the right, in a yard of
 * its own (`HALL_YARD`). */
export const TOURNAMENT_HALL = { dx: 4, width: 3, y: 8, height: 3 } as const;
const HALL_YARD = { dx: TOURNAMENT_HALL.dx - 1, width: TOURNAMENT_HALL.width + 2, y: TOURNAMENT_HALL.y - 1, height: TOURNAMENT_HALL.height + 1 };
/** Whether (x, y) is one of the Tournament Hall's tiles, by the entrance column. */
export const onTournamentHall = (center: number, x: number, y: number) => within(TOURNAMENT_HALL, center, x, y);
/** Where the Mausoleum stands once the Catacombs are open (catacombs/open.ts):
 * in the clearing's lower-right corner, by the entrance column, in a yard of
 * its own (`MAUSOLEUM_YARD`), like the Blacksmith and the Tournament Hall.
 * Only the Tower's forest has it. */
export const MAUSOLEUM = { dx: 7, width: 3, y: 1, height: 3 } as const;
const MAUSOLEUM_YARD = { dx: MAUSOLEUM.dx - 1, width: MAUSOLEUM.width + 2, y: MAUSOLEUM.y - 1, height: MAUSOLEUM.height + 1 };
/** Whether (x, y) is one of the Mausoleum's tiles, by the entrance column. */
export const onMausoleum = (center: number, x: number, y: number) => within(MAUSOLEUM, center, x, y);
/** The Tower's arched doorway, by the entrance column: the entrance tile
 * and the tiles either side, up to the top of the arch. */
export const TOWER_ARCH = { dx: -1, width: 3, y: ENTRANCE_Y, height: 5 } as const;
/** The Delve cave's dark mouth, by the entrance column: the entrance tile
 * and the tiles either side, up to the top of the opening. */
export const CAVE_MOUTH = { dx: -1, width: 3, y: ENTRANCE_Y, height: 5 } as const;

/** The roads `world` has laid (none unless it is the clearing). */
export const roadsOf = (world: unknown): Roads | undefined =>
  world instanceof OutsideWorld ? { blacksmith: world.blacksmith, hall: world.hall, prev: world.prevRoad, next: world.nextRoad, mausoleum: world.mausoleum } : undefined;

export class OutsideWorld implements Board {
  width: number;
  floor = 0;
  entranceX: number;
  /** The biome the clearing stands in (biomes.ts): its art replaces the
   * forest's ground and trees, over the same layout. */
  biome: BiomeId = "forest";
  /** `blacksmith`: Equipment is open, so its Blacksmith stands in the
   * clearing; `hall`: the Tournament is, so its Hall does; `prevRoad`,
   * `nextRoad`: a tier before or after this one is open, so the crossroads
   * runs on through the trees to the left or right edge; `mausoleum`: the
   * Catacombs are, so the Mausoleum stands. The buildings stand in the
   * Tower's forest only: the Delve's is the cave alone. */
  constructor(public seed: number, public mode: Mode, public blacksmith = false, public hall = false, public prevRoad = false, public nextRoad = false, public mausoleum = false) {
    const tower = mode === "tower";
    this.blacksmith = blacksmith && tower;
    this.hall = hall && tower;
    this.mausoleum = mausoleum && tower;
    // The Tower dungeon is 17 columns wide; its visible clearing needs all 20.
    this.width = Math.max(OUTSIDE_SIZE, MODES[mode].width);
    this.entranceX = MODES[mode].entranceX;
  }
  tile(x: number, y: number): Tile {
    // Roads continue beyond the clearing for visual continuity; movement
    // stays bounded and connected edge tiles switch screens in Game.land.
    if (y === OUTSIDE_START_Y && (x < this.entranceX ? this.prevRoad : this.nextRoad)) return { kind: "floor" };
    if (!this.inside(x, y)) return { kind: "wall" };
    if (x === this.entranceX && y === ENTRANCE_Y) return { kind: "stairs" };
    if (this.blacksmith && within(YARD, this.entranceX, x, y)) return { kind: onBlacksmith(this.entranceX, x, y) ? "wall" : "floor" };
    if (this.hall && within(HALL_YARD, this.entranceX, x, y)) return { kind: onTournamentHall(this.entranceX, x, y) ? "wall" : "floor" };
    if (this.mausoleum && within(MAUSOLEUM_YARD, this.entranceX, x, y)) return { kind: onMausoleum(this.entranceX, x, y) ? "wall" : "floor" };
    return this.wooded(x, y) ? { kind: "wall" } : { kind: "floor" };
  }
  isProvingGrounds(_x: number, _y: number) {
    return false;
  }
  /** Whether (x, y) is the Blacksmith, which a tap opens. */
  isBlacksmith(x: number, y: number) {
    return this.blacksmith && onBlacksmith(this.entranceX, x, y);
  }
  /** Whether (x, y) is the Tournament Hall, which a tap opens. */
  isTournamentHall(x: number, y: number) {
    return this.hall && onTournamentHall(this.entranceX, x, y);
  }
  /** Whether (x, y) is the Mausoleum, which a tap enters the Catacombs by. */
  isMausoleum(x: number, y: number) {
    return this.mausoleum && onMausoleum(this.entranceX, x, y);
  }
  /** Whether (x, y) is in the Tower's arch or the Delve cave's mouth, which
   * a tap walks the hero through, to the entrance. */
  isArch(x: number, y: number) {
    return within(this.mode === "tower" ? TOWER_ARCH : CAVE_MOUTH, this.entranceX, x, y);
  }
  /** Whether (x, y) is the foot of the path, under the sign to the other
   * mode's forest: stepping onto it goes there (`Game.swapForest`). */
  atExit(x: number, y: number) {
    return x === this.entranceX && y === 0;
  }
  step(x: number, y: number, dx: number, dy: number) {
    const xx = x + dx, yy = y + dy;
    return this.inside(xx, yy) ? { x: xx, y: yy } : null;
  }
  clear() {}
  private inside(x: number, y: number) {
    return x >= 0 && x < this.width && y >= 0 && y < OUTSIDE_SIZE;
  }
  /** Trees and rocks above the entrance, a scattering away from the path,
   * and the Delve's dense outer woodland. */
  protected wooded(x: number, y: number) {
    const d = Math.abs(x - this.entranceX);
    return y >= ENTRANCE_Y || (this.mode === "delve" && d >= 9) || (d > 2 && tileRandom(x, y, this.seed) < 0.26);
  }
}

/** The forest uses the same preloaded native pixel density in every Game theme. */
export function drawForestTile(c: CanvasRenderingContext2D, t: Tile, s: ForestSpot) {
  // A biome's ground everywhere off the path (the woods' floor too); the path stays dirt.
  const art = biomeArt(s.biome);
  if (art && !onPath(s) && drawBiomeGround(c, art, s.x, s.y)) return true;
  return drawForestSprite(c, onPath(s) ? "forest-path" : t.kind === "wall" ? "forest-litter" : "forest-grass", 0, 0);
}

export function drawEntrance(c: CanvasRenderingContext2D, mode: Mode, center: number, numeral = "", bonus?: { text: string; coin: CanvasImageSource | null }, styled = false, desert = false) {
  const x = center * 24 + 12, base = (OUTSIDE_SIZE - 1 - ENTRANCE_Y) * 24;
  c.save();
  const landmark = drawForestLandmark(c, mode === "tower", x, base + 24, desert);
  // Over a landmark, the numeral and Gold bonus stand in the same rows near
  // the top in both modes, clear of the tower's door and the cave's mouth.
  const y = landmark ? (bonus ? 46 : 22) : base - (mode === "tower" ? 66 : 76);
  if (numeral) {
    drawTierNumeral(c, numeral, x, bonus ? y - 24 : y, styled);
    if (bonus) drawGoldBonus(c, bonus.text, bonus.coin, x, y, styled);
  }
  c.restore();
}

/** The Gold coin, ×, and the multiplier, centred on (x, y), in gold. */
function drawGoldBonus(c: CanvasRenderingContext2D, text: string, coin: CanvasImageSource | null, x: number, y: number, styled = false) {
  const size = 14, gap = 3, width = size + gap + text.length * 8, left = x - width / 2;
  if (coin) { c.save(); c.imageSmoothingEnabled = false; c.drawImage(coin, left, y - size / 2, size, size); c.restore(); }
  c.font = boardFont(styled, 14);
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.shadowColor = "#ffc94a";
  c.shadowBlur = 8;
  c.fillStyle = "#ffe9a8";
  c.fillText(text, left + size + gap, y + 1);
}

/** The tier's number, glowing gold. */
function drawTierNumeral(c: CanvasRenderingContext2D, numeral: string, x: number, y: number, styled = false) {
  c.font = boardFont(styled, 22);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.shadowColor = "#ffc94a";
  c.shadowBlur = 14;
  c.fillStyle = "#ffe9a8";
  c.fillText(numeral, x, y);
  c.shadowBlur = 4;
  c.fillStyle = "#fff6d8";
  c.fillText(numeral, x, y);
}

/** Forest buildings retain their original footprints and interaction yards. */
export function drawBlacksmith(c: CanvasRenderingContext2D, center: number, _styled = true, now = 0, animate = false) {
  const x = (center + BLACKSMITH.dx) * 24, y = (OUTSIDE_SIZE - BLACKSMITH.y - BLACKSMITH.height) * 24;
  if (animate && drawBlacksmithMotion(c, x, y, now)) return;
  drawKit(c, "blacksmith", x, y, BLACKSMITH.width * 24, BLACKSMITH.height * 24);
}
export function drawTournamentHall(c: CanvasRenderingContext2D, center: number, _styled = true) {
  drawKit(c, "hall", (center + TOURNAMENT_HALL.dx) * 24,
    (OUTSIDE_SIZE - TOURNAMENT_HALL.y - TOURNAMENT_HALL.height) * 24, TOURNAMENT_HALL.width * 24, TOURNAMENT_HALL.height * 24);
}

let mausoleumLight: BakedLight | null = null;

/** The native Mausoleum occupies the existing three-by-three forest footprint. */
export function drawMausoleum(c: CanvasRenderingContext2D, center: number, now: number, still: boolean) {
  const x = (center + MAUSOLEUM.dx) * 24, y = (OUTSIDE_SIZE - MAUSOLEUM.y - MAUSOLEUM.height) * 24;
  drawKit(c, "forest-mausoleum", x, y, 72, 72);
  const sconces = [18, 54] as const;
  mausoleumLight ??= bakeBlueTorchLight(0, 0, 2.8, () => false);
  if (mausoleumLight) {
    const half = mausoleumLight.field.tiles * 12;
    for (const column of sconces)
      paintBlueTorchPool(c, mausoleumLight, x + column - half, y + 37 - half, { x: column, y }, now, still, .33);
  }
  drawMausoleumSconces(c, x, y, now, still);
}

/** The Mausoleum's two blue sconces, its top left at (`x`, `y`). */
function drawMausoleumSconces(c: CanvasRenderingContext2D, x: number, y: number, now: number, still: boolean) {
  for (const column of [18, 54]) {
    c.save();
    c.translate(x + column - 9, y + 30);
    c.scale(0.75, 0.75);
    paintLitTorch(c, column, y, now, still, "blue");
    c.restore();
  }
}

/** At night, the clearing's fires lit again over the dark, as bright as by
 * day: the Blacksmith's forge in its window and the Mausoleum's sconces,
 * each with a glow round it. In the clearing's art pixels, as the
 * buildings are drawn. */
export function drawNightLights(c: CanvasRenderingContext2D, world: OutsideWorld, now: number, animate: boolean, still: boolean) {
  const center = world.entranceX;
  if (world.blacksmith)
    drawBlacksmithFire(c, (center + BLACKSMITH.dx) * 24, (OUTSIDE_SIZE - BLACKSMITH.y - BLACKSMITH.height) * 24, now, animate);
  if (world.mausoleum) {
    const x = (center + MAUSOLEUM.dx) * 24, y = (OUTSIDE_SIZE - MAUSOLEUM.y - MAUSOLEUM.height) * 24;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const column of [18, 54]) {
      const glow = c.createRadialGradient(x + column, y + 34, 0, x + column, y + 34, 20);
      glow.addColorStop(0, "rgba(110,170,255,0.32)");
      glow.addColorStop(1, "rgba(80,140,255,0)");
      c.fillStyle = glow;
      c.fillRect(x + column - 20, y + 14, 40, 40);
    }
    c.restore();
    drawMausoleumSconces(c, x, y, now, still);
  }
}

export function drawProvingGrounds(c: CanvasRenderingContext2D, center: number) {
  const x = (center + PROVING_GROUNDS.dx) * 24, y = (OUTSIDE_SIZE - 1 - PROVING_GROUNDS.y) * 24;
  c.save(); c.translate(x, y);
  c.fillStyle = "#b88a2544"; c.fillRect(1, 1, 22, 22);
  c.fillStyle = "#6c4a1d"; c.fillRect(1, 1, 22, 2); c.fillRect(1, 1, 2, 22);
  c.fillStyle = "#e8bc57"; c.fillRect(2, 2, 20, 1); c.fillRect(2, 21, 20, 1); c.fillRect(2, 2, 1, 20); c.fillRect(21, 2, 1, 20);
  c.fillStyle = "#fff0a1";
  for (const [xx, yy] of [[2,2],[20,2],[2,20],[20,20]]) c.fillRect(xx, yy, 2, 2);
  c.fillRect(10, 9, 4, 6); c.fillRect(9, 10, 6, 4);
  c.fillStyle = "#d69b39";
  for (const [xx, yy] of [[11,5],[11,17],[5,11],[17,11],[6,6],[16,6],[6,16],[16,16]]) c.fillRect(xx, yy, 2, 2);
  c.restore();
}
