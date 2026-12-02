/** The three appearances available to every profile. */
export const HERO_SKINS = [
  ["classic", "Original"],
  ["woman", "Woman"],
  ["androgynous", "Androgynous"],
] as const;
export type HeroSkin = typeof HERO_SKINS[number][0];

type Direction = "down" | "up" | "left" | "right";
const heroSuffix = (skin: HeroSkin, direction: Direction) =>
  skin === "classic" ? direction : `${skin}-${direction}`;

export const heroBodyId = (skin: HeroSkin, direction: Direction) => `hero-${heroSuffix(skin, direction)}`;
export const heroIdleId = (skin: HeroSkin, direction: Direction) => `ambient-hero-${heroSuffix(skin, direction)}`;
export const heroPortraitId = (skin: HeroSkin) => `hero-portrait-${skin}`;
