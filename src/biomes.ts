/** Biomes: the land each Tower stands in, which sets the look of its outside
 * (and, as their art arrives, its floors). Towers III to IX run from the
 * least extreme biome to the most dangerous. */

/** Every biome, from the mildest to the most extreme. */
export const BIOMES = [
  { id: "forest", name: "Forest" },
  { id: "desert", name: "Sunken Sands" },
  { id: "prairie", name: "Prairie" },
  { id: "savanna", name: "Savanna" },
  { id: "bambooForest", name: "Bamboo Forest" },
  { id: "rockyRuins", name: "Rocky Ruins" },
  { id: "mountainous", name: "Mountains" },
  { id: "swamp", name: "Swamp" },
  { id: "jungle", name: "Jungle" },
] as const;
export type BiomeId = (typeof BIOMES)[number]["id"];

/** Which biome each Tower stands in, by its number.
 * To move a biome to another Tower, change the number beside it here:
 * nothing else names a Tower's biome. */
export const TOWER_BIOMES: Readonly<Record<number, BiomeId>> = {
  1: "forest",
  2: "desert",
  3: "prairie",
  4: "savanna",
  5: "bambooForest",
  6: "rockyRuins",
  7: "mountainous",
  8: "swamp",
  9: "jungle",
};

/** The biome Tower `tier` stands in (a Tower past the table's end, the forest). */
export const towerBiome = (tier: number): BiomeId => TOWER_BIOMES[tier] ?? "forest";

/** The first Tower standing in biome `id`, or none. */
export function biomeTier(id: BiomeId) {
  const found = Object.entries(TOWER_BIOMES).find(([, biome]) => biome === id);
  return found ? Number(found[0]) : undefined;
}

/** The outside art a biome draws with today: the Sunken Sands' own, and the
 * forest clearing for every biome whose art hasn't been made yet. */
export const outsideArt = (id: BiomeId): "forest" | "desert" => (id === "desert" ? "desert" : "forest");
