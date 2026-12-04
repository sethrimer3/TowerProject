import type { BiomeId } from "../biomes.ts";
import { drawKit, kitImage } from "./kit.ts";

/** A biome's outside art, drawn over the forest clearing's layout: the
 * 96 px `ground` panel the open ground and the woods' floor sample a tile
 * at a time, the `tall` things standing where the forest has tree crowns,
 * the `landmark` standing among them now and then, and the `small` things
 * scattered where the forest has shrubs, rocks and flowers. `tint` is the
 * ground's mean colour, which the board frame takes on (ui/frame-tint.ts). */
export type BiomeArt = {
  ground: string;
  tall: readonly string[];
  landmark: string;
  small: readonly string[];
  tint: string;
};

/** Native sizes of the biome sprites, in board pixels (24 a tile). */
export const BIOME_GROUND_SIZE = 96;
export const BIOME_TALL_SIZE = 72;
export const BIOME_LANDMARK_SIZE = 96;
export const BIOME_SMALL_SIZE = 24;

/** Each biome with outside art of its own (the forest and the Sunken Sands
 * draw theirs elsewhere). */
export const BIOME_ART: Partial<Record<BiomeId, BiomeArt>> = {
  prairie: { ground: "biome-prairie-ground", tall: ["biome-prairie-grass"], landmark: "biome-prairie-standing-stone", small: ["biome-prairie-bluestem"], tint: "#648047" },
  savanna: { ground: "biome-savanna-ground", tall: ["biome-savanna-acacia"], landmark: "biome-savanna-red-rock-arch", small: ["biome-savanna-dry-grass"], tint: "#af8751" },
  bambooForest: { ground: "biome-bamboo-forest-ground", tall: ["biome-bamboo-forest-bamboo"], landmark: "biome-bamboo-forest-bamboo-gate", small: ["biome-bamboo-forest-bamboo-shoots"], tint: "#2c412e" },
  rockyRuins: { ground: "biome-rocky-ruins-ground", tall: ["biome-rocky-ruins-broken-pillar"], landmark: "biome-rocky-ruins-ruined-arch", small: ["biome-rocky-ruins-rubble"], tint: "#5f6d78" },
  mountainous: { ground: "biome-mountains-ground", tall: ["biome-mountains-fir"], landmark: "biome-mountains-mountain-crag", small: ["biome-mountains-snow-rock"], tint: "#84989d" },
  swamp: { ground: "biome-swamp-ground", tall: ["biome-swamp-cypress"], landmark: "biome-swamp-bog-islet", small: ["biome-swamp-lily-pads"], tint: "#3b6172" },
  jungle: { ground: "biome-jungle-ground", tall: ["biome-jungle-palm"], landmark: "biome-jungle-jungle-shrine", small: ["biome-jungle-broad-leaves"], tint: "#2d422e" },
};

/** Biome `id`'s outside art, or none for the forest and the Sunken Sands. */
export const biomeArt = (id: BiomeId | undefined) => (id ? BIOME_ART[id] : undefined);

/** Every one of a biome's sprites, for checking they have all loaded. */
export const biomeSprites = (art: BiomeArt) => [art.ground, ...art.tall, art.landmark, ...art.small];

/** Whether all of a biome's art has loaded: until then its Tower's outside
 * keeps the forest clearing's art whole, never half of each. */
export const biomeArtReady = (art: BiomeArt) => biomeSprites(art).every((id) => !!kitImage(id));

/** Tile (x, y)'s 24 px share of a biome's ground panel, in tile space: the
 * panel repeats every four tiles each way, so neighbouring tiles join up. */
export function drawBiomeGround(c: CanvasRenderingContext2D, art: BiomeArt, x: number, y: number) {
  const image = kitImage(art.ground);
  if (!image) return false;
  const tiles = BIOME_GROUND_SIZE / 24, sx = (((x % tiles) + tiles) % tiles) * 24, sy = (((-y % tiles) + tiles) % tiles) * 24;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(image, sx, sy, 24, 24, 0, 0, 24, 24);
  c.restore();
  return true;
}

/** A biome sprite at its native size. */
export const drawBiomeSprite = (c: CanvasRenderingContext2D, id: string, x: number, y: number, w: number, h: number) => drawKit(c, id, x, y, w, h);
