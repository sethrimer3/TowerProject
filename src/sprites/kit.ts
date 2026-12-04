import { rosterEntry } from "../enemies/roster.ts";
import type { Enemy } from "../entities.ts";
import type { DESERT_SPRITES } from "./desert.ts";
import { atlasIcon, atlasRegion, atlasSlice, drawAtlas, prepareUiAtlas, type AtlasCanvas } from "./ui-atlas.ts";
/** The shared PNG kit. Images load once, keep nearest-neighbor sampling,
 * and notify cached render layers through a revision when they arrive. */
export type SpriteImage = HTMLImageElement | AtlasCanvas;
const BASE = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/";
export const ICON_SPRITES = [
  "gold", "silver", "gem", "shard", "cell", "medal",
  "sword", "shield", "heart", "key-yellow", "key-blue", "key-red",
  "potion-blue", "potion-red", "chest-wood", "chest-silver", "chest-gold", "chest-open",
  "stairs", "torch", "scroll", "hourglass", "book", "cog",
  "trophy", "ticket", "mail", "gift", "mission", "event",
  "helmet", "chestplate", "gloves", "boots", "ring", "amulet",
] as const;
export const WORLD_SPRITES = [
  "hero-up", "hero-right", "hero-down", "hero-left", "skeleton", "slime",
  "goblin", "orc", "knight", "mage", "bat", "dragon",
  "troll", "golem", "wraith", "demon", "crystal", "spore",
  "tower", "cave", "blacksmith", "hall",
  "archer", "crate", "barrel", "shrine", "door-wood", "door-steel",
] as const;
export const CONTROL_SPRITES = ["undo", "redo", "play", "pause", "arrow-up", "arrow-down", "arrow-left", "arrow-right", "ad-screen", "settings-cog", "close", "check", "target", "focus", "ignore", "bomb"] as const;
export const SPELL_ICON_SPRITES = ["phoenix-spark", "gem-golden", "gem-stellar", "respec-training", "respec-arcana", "status-shock", "status-dilation-guard"] as const;
export const DETAIL_SPRITES = [
  "hammer", "merge", "lock", "pointer", "relic-rare", "relic-epic", "cart", "deck",
  "fern", "mushrooms", "tuft", "sprout", "pebbles", "web",
  "crate-broken", "barrel-broken",
  "crate-8", "crate-9", "crate-10", "crate-11", "barrel-7", "barrel-8", "barrel-9",
] as const;
export const NAMED_ENEMY_SPRITES = ["amethyst-golem", "armored-knight", "assassin", "bat", "berserker", "blackstone-colossus", "celestial-guardian", "coral-knight", "crystal-savant", "cultist", "demon", "dragon-whelp", "drowned-marauder", "gargoyle", "goblin", "golem", "mage", "obsidian-revenant", "ogre", "orc", "shadow-stalker", "skeleton", "slime", "spore-colossus", "sporeling", "starfire-adept", "stone-warden", "temple-wraith", "thief", "troll"] as const;
/** A compact blue spark and a larger brass/ivory flash on equal native canvases. */
export const INSPIRATION_SPRITE = "inspiration", BREAKTHROUGH_SPRITE = "breakthrough";
/** A brass crown set with garnets and sapphires: VIP Points (tools/prepare-shop-sprites.mjs). */
export const VIP_SPRITE = "vip";
/** A golden star: Champion Status (tools/prepare-shop-sprites.mjs). */
export const CHAMPION_STAR_SPRITE = "champion-star";
/** A golden ticket bearing a crimson star: One Piece Tickets (tools/prepare-shop-sprites.mjs). */
export const ONE_PIECE_SPRITE = "one-piece";
/** A faceted ruby: Rubies, the currency cards ascend with (tools/prepare-shop-sprites.mjs). */
export const RUBY_SPRITE = "ruby";
export const CURRENCY_ICON_SPRITES = [INSPIRATION_SPRITE,BREAKTHROUGH_SPRITE,VIP_SPRITE,CHAMPION_STAR_SPRITE,ONE_PIECE_SPRITE,RUBY_SPRITE] as const;
export type KitSprite = typeof ICON_SPRITES[number] | typeof WORLD_SPRITES[number] | typeof CONTROL_SPRITES[number] | typeof DETAIL_SPRITES[number] | typeof CURRENCY_ICON_SPRITES[number] | typeof SPELL_ICON_SPRITES[number] | keyof typeof DESERT_SPRITES;
export const kitUrl = (id: string) => `${BASE}assets/style/${id}.png`;
/** A sprite as a bare picture with `className`: its atlas region, or the loose file in public/. */
export const kitPicture = (id: string, className: string) =>
  atlasIcon(`assets/style/${id}.png`, className) ?? `<img class="${className}" src="${kitUrl(id)}" alt="">`;
/** Native PNG controls have one art source across UI themes. */
export function pngIcon(id: string, className: string, alt = "") {
  return `<span class="sprite-icon sprite-ready ${className}" aria-hidden="true">${atlasIcon(`assets/style/${id}.png`, "sprite-native") ?? `<img class="sprite-native" src="${kitUrl(id)}" alt="${alt}">`}</span>`;
}
const images = new Map<string, HTMLImageElement>();
let revision = 0;
const listeners = new Set<() => void>();
export const onSpritesLoaded = (listener: () => void) => { listeners.add(listener); };
export const spriteRevision = () => revision;
export function kitImage(id: string) {
  if (atlasRegion(`assets/style/${id}.png`)) return atlasSlice(`assets/style/${id}.png`);
  if (typeof Image === "undefined") return null;
  let image = images.get(id);
  if (!image) {
    image = new Image();
    image.onload = () => { revision++; listeners.forEach(listener => listener()); };
    image.src = kitUrl(id);
    images.set(id, image);
  }
  return image.complete && image.naturalWidth ? image : null;
}

/** Startup shares the exact decoded images used by canvas drawing. */
export async function preloadKitImage(id: string) {
  if (atlasRegion(`assets/style/${id}.png`)) {
    await prepareUiAtlas();
    if (!atlasSlice(`assets/style/${id}.png`)) throw new Error(`Missing atlas region: ${id}`);
    return;
  }
  kitImage(id);
  const image = images.get(id);
  if (!image) throw new Error(`Cannot load sprite: ${id}`);
  await image.decode();
}
export function drawKit(c: CanvasRenderingContext2D, id: string, x = 0, y = 0, w = 24, h = w) {
  if (atlasRegion(`assets/style/${id}.png`)) return drawAtlas(c, `assets/style/${id}.png`, x, y, w, h);
  const image = kitImage(id);
  if (!image) return false;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(image, x, y, w, h);
  c.restore();
  return true;
}

/** Every UI theme shares decoded PNG subjects; live overlays stay independent.
 * The unused art argument preserves existing callers without emitting a fallback. */
export function kitIcon(id: string, _themeArt: string, className: string, overlay = "") {
  return `<span class="sprite-icon sprite-ready ${className}" aria-hidden="true">${atlasIcon(`assets/style/${id}.png`, "sprite-replacement") ?? `<img class="sprite-replacement" src="${kitUrl(id)}" alt="">`}${overlay}</span>`;
}

/** A themed enemy keeps its roster identity while sharing material ramps.
 * The named silhouettes cover every existing Tower and Delve enemy. */
export function kitEnemy(enemy: string | Enemy, legacy = false): string {
  if (typeof enemy !== "string") {
    const entry = rosterEntry(enemy, legacy);
    if (entry) return entry.id;
  }
  const n = (typeof enemy === "string" ? enemy : enemy.name).toLowerCase();
  // The Iron Knight and the Rogue wear the art drawn for them under their old names.
  if (n === "rogue") return "enemy-assassin";
  if (n === "iron knight") return "enemy-armored-knight";
  const slug = n.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if ((NAMED_ENEMY_SPRITES as readonly string[]).includes(slug)) return `enemy-${slug}`;
  if (/slime/.test(n)) return "slime";
  if (/bat|gargoyle/.test(n)) return "bat";
  if (/skeleton|revenant/.test(n)) return "skeleton";
  if (/dragon/.test(n)) return "dragon";
  if (/spore/.test(n)) return "spore";
  if (/crystal|amethyst/.test(n)) return "crystal";
  if (/golem|colossus|warden|guardian/.test(n)) return "golem";
  if (/wraith|shadow/.test(n)) return "wraith";
  if (/demon/.test(n)) return "demon";
  if (/mage|cultist|adept/.test(n)) return "mage";
  if (/troll|ogre/.test(n)) return "troll";
  if (/orc|berserker|marauder/.test(n)) return "orc";
  if (/knight/.test(n)) return "knight";
  return "goblin";
}
