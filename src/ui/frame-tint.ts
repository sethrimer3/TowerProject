/** The board frame's tint: the colour of the ground the hero stands on (its
 * tileset's mean floor colour, `FRAME_TINTS`), lifted to a light and a mid
 * shade for the frame's two inner lines, which CSS fades between
 * (`--frame-light`, `--frame-mid` on `#board-frame`, styles/ui-sprites.css). */
import type { Mode } from "../entities.ts";
import { FRAME_TINTS } from "../render/frame-tints.ts";
import { themeAt } from "../render/themes.ts";
import { towerTileset } from "../sprites/dungeon.ts";
import { outsideArt, towerBiome } from "../biomes.ts";
import { biomeArt } from "../sprites/biome-art.ts";

/** The Sunken Sands' open sand, Tower II's outside. */
export const DESERT_TINT = "#d2a865";

export type FrameSpot = {
  mode: Mode;
  outside: boolean;
  atLake: boolean;
  tier: number;
  height: number;
  seed: number;
  x: number;
  y: number;
};

/** The mean floor colour of the tileset at `spot`: the forest's grass or
 * the lake's water or the Sunken Sands outside, a numbered tower's own floor, Tower I's floor
 * tone for the height, or the Delve's stone for the region underfoot. */
export function frameBase(spot: FrameSpot): string {
  if (spot.outside) {
    if (spot.atLake) return FRAME_TINTS.lake;
    const biome = spot.mode === "tower" ? towerBiome(spot.tier) : "forest";
    return outsideArt(biome) === "desert" ? DESERT_TINT : biomeArt(biome)?.tint ?? FRAME_TINTS.forest;
  }
  const set = towerTileset(spot.mode, spot.tier);
  if (set) return FRAME_TINTS.towers[set]!;
  const tone = themeAt(spot.mode, spot.height, spot.x, spot.y, spot.seed).decor;
  return (spot.mode === "tower" ? FRAME_TINTS.towerOne : FRAME_TINTS.delve)[tone]!;
}

const hex = (v: number) => Math.round(Math.max(0, Math.min(255, v * 255))).toString(16).padStart(2, "0");

/** `color` at lightness `l` (0–1), its hue kept and its saturation raised a
 * little (to at most `maxS`), so every tileset reads at the same brightness
 * against the dark frame. */
export function atLightness(color: string, l: number, maxS = 0.55) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l0 = (max + min) / 2;
  const s0 = d === 0 ? 0 : d / (1 - Math.abs(2 * l0 - 1));
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const s = Math.min(maxS, s0 * 1.15), c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h % 2) - 1)), m = l - c / 2;
  const [r1, g1, b1] = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return `#${hex(r1 + m)}${hex(g1 + m)}${hex(b1 + m)}`;
}

/** The frame's two lines for `spot`: the light rim and the mid line inside it. */
export function frameShades(spot: FrameSpot) {
  const base = frameBase(spot);
  return { base, light: atLightness(base, 0.6), mid: atLightness(base, 0.42) };
}

/** Sets the frame's tint for where the game stands, only when it changes. */
export function renderFrameTint(frame: HTMLElement, spot: FrameSpot) {
  const { base, light, mid } = frameShades(spot);
  if (frame.dataset.tint === base) return;
  frame.dataset.tint = base;
  frame.style.setProperty("--frame-light", light);
  frame.style.setProperty("--frame-mid", mid);
}
