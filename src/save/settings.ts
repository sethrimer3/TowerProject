import type { SoundKind } from "../sound.ts";
import { HERO_SKINS } from "../sprites/hero-skins.ts";
/** A setting that is on or off. */
type Toggle = { kind: "toggle"; default: boolean; page?: { id: string; label: string; invert?: true } };
/** A setting that is one of a fixed list of values, each with its label. */
type Choice = { kind: "choice"; default: string | number; choices: readonly (readonly [string | number, string])[]; page?: { id: string; label: string } };
/** A number kept within `min`–`max`; out-of-range saved values are clamped
 * and rounded (to the whole number, or the `step` of one under 1), not rejected. */
type Range = { kind: "range"; default: number; min: number; max: number; step: number; page?: { id: string; label: string; aria: string } };
export type Setting = Toggle | Choice | Range;

/** Every player setting: its default, what a save may hold, and, when it has
 * a `page`, its control's id and label on the Settings page. The Settings
 * type, the defaults and the save decoder all come from this table, so a new
 * setting is one row here. Rows are in saved key order. */
export const SETTINGS = {
  legacyBorders: { kind: "toggle", default: false, page: { id: "legacy-borders", label: "LEGACY BORDERS" } },
  legacyEnemies: { kind: "toggle", default: false, page: { id: "legacy-enemies", label: "Legacy Enemies" } },
  /** The tapped tile's old glowing box and the route's old glowing line in
   * place of their traced looks (ui/board-overlay.ts, render/route-path.ts). */
  legacyHighlight: { kind: "toggle", default: false, page: { id: "legacy-highlight", label: "Legacy highlight and path" } },
  spriteAnimations: { kind: "toggle", default: false, page: { id: "sprite-animations", label: "Animations" } },
  heroSkin: { kind: "choice", default: "classic", choices: HERO_SKINS, page: { id: "hero-skin", label: "Hero skin" } },
  squareDoors: { kind: "toggle", default: false, page: { id: "square-doors", label: "Square doors" } },
  /** The Settings page's Sounds section: each kind of sound on or off on its
   * own (`SoundKind`, sound.ts, ambience.ts; `SOUND_SETTINGS`): what
   * finished while the player looked away (a Training rank, a mission, the
   * Gem bank), the UI's presses and pages, the run's events, the ambience's
   * beds (and, under it, the weather's wind, chimes and thunder) and the
   * lake's music. `sound` (Master Sound) is the section's master switch:
   * off, none of the five plays whatever they say, and they keep their
   * values for when it is back on. */
  sound: { kind: "toggle", default: true, page: { id: "sound-all", label: "Master Sound" } },
  soundNotifications: { kind: "toggle", default: true, page: { id: "sound-notifications", label: "Notifications" } },
  soundUi: { kind: "toggle", default: true, page: { id: "sound-ui", label: "UI" } },
  soundEvents: { kind: "toggle", default: true, page: { id: "sound-events", label: "In-run events" } },
  soundAmbience: { kind: "toggle", default: true, page: { id: "sound-ambience", label: "Ambience" } },
  weatherSound: { kind: "toggle", default: true, page: { id: "weather-sound", label: "Weather sounds" } },
  soundMusic: { kind: "toggle", default: true, page: { id: "sound-music", label: "Music" } },
  /** Hide the procedural environment dressing: moss, vines, plants, crates,
   * pools, and the forest's wind-blown grass. */
  decorOff: { kind: "toggle", default: false, page: { id: "decor", label: "Environment decor", invert: true } },
  /** The Visuals page's details, each its own cost to draw (with decor
   * above), listed cheapest first under the Visual quality slider
   * (`VISUAL_DETAILS`, ui/settings-page.ts): the forest's rain and
   * lightning (render/weather.ts), the clouds' drifting shadows
   * (render/cloud-shadows.ts), the decor pools' reflections
   * (decor-reflections.ts) and the dungeon's torch light, glow and cast
   * shadows (render/dungeon-light.ts), the costliest. */
  weatherEffects: { kind: "toggle", default: true, page: { id: "weather-effects", label: "Rain and lightning" } },
  cloudShadows: { kind: "toggle", default: true, page: { id: "cloud-shadows", label: "Cloud shadows" } },
  waterReflections: { kind: "toggle", default: true, page: { id: "water-reflections", label: "Water reflections" } },
  torchLight: { kind: "toggle", default: true, page: { id: "torch-light", label: "Torch light and shadows" } },
  /** Battery saver: the board drawn in simple white pixel art on pure black
   * (render/boards/battery-board.ts), the page in black and white without
   * animation or glow (battery.css), the hand's cards as white pixel icons,
   * and far fewer frames: about 15 a second while the board moves, 2 or 3
   * while it is still. Overrides the UI and Game themes while on. */
  batterySaver: { kind: "toggle", default: false, page: { id: "battery-saver", label: "Battery saver (black and white, fewer frames)" } },
  /** How bright Battery saver's white is, in percent: down to 5, barely
   * lighter than the black (shown on the page only while it is on). */
  batteryWhite: { kind: "range", default: 100, min: 5, max: 100, step: 5, page: { id: "battery-white", label: "Battery saver white", aria: "Battery saver white brightness" } },
  transition: {
    kind: "choice", default: "smooth", choices: [["smooth", "Smooth"], ["fast", "Fast"], ["instant", "Off (instant)"]],
    page: { id: "transition", label: "Movement transition" },
  },
  /** Steps a second, for the hand and Automove, set by the arrows beside the
   * run's play button (no row on the page): 0 (paused) up to 3, one more with
   * the Movement Speed +1 skill and one more per Movement Speed research
   * level, and boons may add more, up to 15 (`MAX_MOVE_RATE`); a new hero starts at 2, and the
   * forest walks at least 3 (`Game.stepsPerSecond`, `Game.changeSpeed`). */
  speed: { kind: "choice", default: 2, choices: Array.from({ length: 16 }, (_, n) => [n, `${n} steps / sec`] as const) },
  reduceMotion: { kind: "toggle", default: false, page: { id: "motion", label: "Reduce motion" } },
  /** Dungeon brightness, 20 (very dark) to 100 (default look). */
  brightness: { kind: "range", default: 100, min: 20, max: 100, step: 5, page: { id: "brightness", label: "Brightness", aria: "Dungeon brightness" } },
  /** Which tile-inspection surfaces appear on tap. */
  infoDisplay: {
    kind: "choice", default: "popup", choices: [["both", "Popup + status line"], ["popup", "Popup only"], ["status", "Status line only"], ["none", "Off"]],
    page: { id: "info-display", label: "Tile info display" },
  },
  /** The UI theme worn round the board (theme-collection.ts): Classic, or
   * Medieval (the keep's stone, oak, brass and parchment, with its
   * synthesized sounds), Neon (warm glowing laser lines on black),
   * Terminal (an old green-phosphor monitor), Desktop (an old windowed
   * desktop computer: grey bevelled windows on teal), Glyph (glowing
   * many-coloured ASCII cards on purple), Ember (warm glowing ASCII on a
   * maroon field of dim letters), Yang (ink on pale rice paper, spare and
   * still), Yin (pale ink on a dark stone ground), Shiro (flat black on
   * white, nothing more), Kuro (flat white on black), Arcade (an old
   * arcade cabinet's screen: pixel type in a blue maze's frames), System
   * (an old one-bit computer: black-framed white windows on a dithered grey
   * desktop), Orbit (a space-age starship's console: glass capsules on a
   * starfield), Pixel (chunky pixel-art panels with stepped corners and a
   * pressed-in bevel on a night sky of pixel stars), Doodle (a page drawn
   * with a mouse in a simple paint program: wobbly black outlines and flat
   * bright fills on white paper) or Murk (Doodle after dark: the same
   * wobbly outlines with muted fills on dusky paper under a scribbled moon)
   * or Battery Saver (Battery saver's first look: white on pure black, no
   * animation or glow, the hand's cards as white pixel icons)
   * once owned. Chosen on the Settings page's UI Themes menu, not a row of its
   * own; a new hero starts in Medieval. */
  uiTheme: { kind: "choice", default: "classic", choices: [["classic", "Classic"], ["medieval", "Medieval"], ["neon", "Neon"], ["terminal", "Terminal"], ["desktop", "Desktop"], ["glyph", "Glyph"], ["ember", "Ember"], ["yang", "Yang"], ["yin", "Yin"], ["shiro", "Shiro"], ["kuro", "Kuro"], ["arcade", "Arcade"], ["system", "System"], ["orbit", "Orbit"], ["pixel", "Pixel"], ["doodle", "Doodle"], ["murk", "Murk"], ["battery", "Battery Saver"]] },
  /** The Game theme the dungeon is drawn in: Classic, or Neon, Terminal
   * (a green-phosphor text dungeon), Desktop (an old desktop computer's
   * mine-sweeping field), Glyph (a many-coloured neon ASCII dungeon on
   * purple), Ember (warm glowing ASCII on maroon, enemies' red eyes), Yang
   * (a raked sand garden of ink strokes), Yin (the same garden by night),
   * Shiro (flat blocks and the simplest shapes on white), Kuro (the same
   * on black), Arcade (a pixel maze of crawlers and pellets), System (an old
   * one-bit paint program's dungeon of bricks, bombs and folders) Kroz (the
   * old Kroz games' bright text-mode characters) Orbit (a space station
   * adrift among the stars, its crew and creatures our own), Pixel (a
   * shaded, outlined pixel-art dungeon of flagstones, slate walls and little
   * creatures), Doodle (a dungeon drawn with a mouse in a simple paint
   * program, its hero a stick figure) or Murk (Doodle's dungeon after dark:
   * ghosts, bats, cobwebs and candles, its hero a glum stick figure in a
   * scarf) or Battery Saver (Battery saver's first board: simple white
   * pixel art on pure black) once owned. Chosen on the Game Themes menu. */
  gameTheme: { kind: "choice", default: "classic", choices: [["classic", "Classic"], ["neon", "Neon"], ["terminal", "Terminal"], ["desktop", "Desktop"], ["glyph", "Glyph"], ["ember", "Ember"], ["yang", "Yang"], ["yin", "Yin"], ["shiro", "Shiro"], ["kuro", "Kuro"], ["arcade", "Arcade"], ["system", "System"], ["kroz", "Kroz"], ["orbit", "Orbit"], ["pixel", "Pixel"], ["doodle", "Doodle"], ["murk", "Murk"], ["battery", "Battery Saver"]] },
  /** Dev Mode: shows the Settings page's dev section (Dev mode, free
   * purchases, the profile file's export and import). Unlocks and grants
   * nothing itself. */
  devTools: { kind: "toggle", default: false, page: { id: "dev-tools", label: "Dev Mode" } },
  /** Dev: unlimited currency (the purse filled, shown as ∞), with the dev
   * cheats (walking by hand inside a run, the store and Finish now skipped,
   * unlimited trial keys). Unlocks nothing: Access to Everything opens what
   * is locked. */
  devMode: { kind: "toggle", default: false, page: { id: "dev-mode", label: "Unlimited currency" } },
  /** Play each fight out strike by strike, damage rising off whoever was
   * struck, instead of settling it at once and showing it in summary. Only
   * Instant Combat shows it, so fights play out until then
   * (`Game.animatesFights`). */
  fightAnimation: { kind: "toggle", default: true, page: { id: "fight-animation", label: "Animate fights" } },
  /** Show the droplet that rises over the hero as a Venomous enemy's hit
   * poisons it (enemies/venomous.ts); the venom takes hold all the same. */
  venomDebuffs: { kind: "toggle", default: true, page: { id: "venom-debuffs", label: "Venom Debuffs" } },
  /** Show the boot that rises over the hero as an Ensnaring enemy's hit
   * snares it (enemies/ensnaring.ts); the snare takes hold all the same. */
  snareDebuffs: { kind: "toggle", default: true, page: { id: "snare-debuffs", label: "Snare Debuffs" } },
  /** Dev: every purchase is allowed and costs nothing, and research
   * completes the moment it starts. Unlocks and grants nothing itself. */
  freePurchases: { kind: "toggle", default: false, page: { id: "free-purchases", label: "Free purchases (instant research)" } },
  /** Dev: Access to Everything (`src/access.ts`): every tower, Warp to any
   * floor, every UI and Game theme, every page and skill tree with its
   * hidden skills, locked Archives projects and every Settings row, to look
   * at, only while it is on. Grants and saves nothing. */
  accessAll: { kind: "toggle", default: false, page: { id: "access-all", label: "Access to Everything (while on; unlocks nothing)" } },
  /** Dev: Debug mode (`src/debug/`): a live overlay of frame rates, frame
   * times, draw calls and what the board draws, with buttons to export or
   * copy the full report. Changes nothing in the game. */
  debugStats: { kind: "toggle", default: false, page: { id: "debug-stats", label: "Debug mode (live stats overlay)" } },
  /** Dev: status effect icons draw from their 0.5-pixel set (pixels half as
   * wide) in place of the 1-pixel set (`sprites/status-outline.ts`); an icon
   * not yet drawn in 0.5 pixels keeps its 1-pixel art. Changes nothing else. */
  statusHalfPixels: { kind: "toggle", default: false, page: { id: "status-half-pixels", label: "0.5-pixel status effect icons" } },
  /** How many Training ranks one press buys (`progression/buy-quantity.ts`): chosen
   * on the Training tab or the run's training bar once Buy Quantity is
   * owned, not on the Settings page. */
  buyQuantity: {
    kind: "choice", default: 1, choices: [[1, "x1"], [5, "x5"], [10, "x10"], [25, "x25"], [100, "x100"], ["max", "Max"]],
  },
  /** The same choice for the run's Silver training bar: each screen keeps
   * its own, so neither shares a value with the other. */
  runBuyQuantity: {
    kind: "choice", default: 1, choices: [[1, "x1"], [5, "x5"], [10, "x10"], [25, "x25"], [100, "x100"], ["max", "Max"]],
  },
  /** Draw on each enemy the HP its fight would cost, and on a Wooden Door
   * what breaking it would (`render/effects/damage-labels.ts`). Only Damage Visual, Tower
   * I's floor 50 goal, shows it. */
  damageVisual: { kind: "toggle", default: true, page: { id: "damage-visual", label: "Damage on enemies" } },
  /** The values rising off the board in a run, each kind turned off on its
   * own on the Settings page's Toggles menu once the player knows what the
   * floor's items give and take (`Game.gain`): ATK, DEF and HP as they
   * change (a shard or potion picked up, a siphon, max HP raised, a heal),
   * the keys found, what a door takes, and the Gold and Silver found. */
  attackGains: { kind: "toggle", default: true, page: { id: "attack-gains", label: "ATK changes" } },
  defenseGains: { kind: "toggle", default: true, page: { id: "defense-gains", label: "DEF changes" } },
  hpGains: { kind: "toggle", default: true, page: { id: "hp-gains", label: "HP changes" } },
  keyGains: { kind: "toggle", default: true, page: { id: "key-gains", label: "Keys found" } },
  doorGains: { kind: "toggle", default: true, page: { id: "door-gains", label: "Door payments" } },
  goldGains: { kind: "toggle", default: true, page: { id: "gold-gains", label: "Gold found" } },
  silverGains: { kind: "toggle", default: true, page: { id: "silver-gains", label: "Silver found" } },
  /** The numbers a fight raises as each strike lands: the damage dealt and
   * taken, the shroud's share, thorns and Lifesteal (`BoardPopups`). */
  hitNumbers: { kind: "toggle", default: true, page: { id: "hit-numbers", label: "Fight damage numbers" } },
  /** Show Ricochet Shot's line and damage (they strike all the same). */
  ricochetAnimation: { kind: "toggle", default: true, page: { id: "ricochet-animation", label: "Ricochet Shot damage animations" } },
  /** Show Thunderbolt's bolts, their light and their damage (they strike all the same). */
  thunderboltAnimation: { kind: "toggle", default: true, page: { id: "thunderbolt-animation", label: "Thunderbolt damage animations" } },
  /** Show the damage Lifespring's field deals on the enemies it touches (it deals it all the same). */
  lifespringDamage: { kind: "toggle", default: true, page: { id: "lifespring-damage", label: "Lifespring damage on enemies" } },
  /** Show the damage Phantasm's ghosts deal on the enemies they strike (they deal it all the same). */
  phantasmDamage: { kind: "toggle", default: true, page: { id: "phantasm-damage", label: "Phantasm damage on enemies" } },
  /** Show the decay Necrotic Frost deals on the Necro enemies (it deals it all the same). */
  necroDamage: { kind: "toggle", default: true, page: { id: "necro-damage", label: "Necrotic Frost damage on enemies" } },
  voidwellDamage: { kind: "toggle", default: true, page: { id: "voidwell-damage", label: "Voidwell damage on enemies" } },
  /** Show the damage the Fire Dragon's strike and burn deal (they deal it all the same). */
  dragonDamage: { kind: "toggle", default: true, page: { id: "dragon-damage", label: "Fire Dragon damage on enemies" } },
  /** How solid Phantasm's ghosts are drawn, 0 (not at all; they strike all the same) to 1. */
  phantasmAlpha: { kind: "range", default: 0.5, min: 0, max: 1, step: 0.05, page: { id: "phantasm-alpha", label: "Phantasm alpha", aria: "Phantasm alpha" } },
  /** The XP a badge pays, and the Gold combo's "×N Gold" as it grows
   * (`Game.gain`). */
  xpGains: { kind: "toggle", default: true, page: { id: "xp-gains", label: "XP gained" } },
  comboGains: { kind: "toggle", default: true, page: { id: "combo-gains", label: "Gold combo" } },
  /** An enemy's HP bar over it as it is struck, by the hero or an arrow
   * (`BoardPopups`). */
  enemyBars: { kind: "toggle", default: true, page: { id: "enemy-bars", label: "Enemy HP bars" } },
  /** Draw on each item what it gives (`itemLabel`): a potion's HP, a
   * shard's stat, a chest's Gold. Only Damage Visual shows it, as it does
   * the enemies' costs. */
  itemLabels: { kind: "toggle", default: true, page: { id: "item-labels", label: "Item amounts" } },
  /** Cinematic mode (`ui/cinematic.ts`): inside a run, pinching the board
   * in hides everything but the board; pinching out brings it back. */
  cinematic: { kind: "toggle", default: false, page: { id: "cinematic", label: "Cinematic mode (pinch the board in)" } },
  /** With Cinematic mode on: enter it, dimmed, after 2 minutes without input. */
  cinematicIdle: { kind: "toggle", default: false, page: { id: "cinematic-idle", label: "Cinematic mode after 2 minutes idle" } },
  /** With Cinematic mode on: keep the ad's Gem button while it shows. */
  cinematicGems: { kind: "toggle", default: false, page: { id: "cinematic-gems-setting", label: "Show the Gem button in cinematic mode" } },
  /** With the GEM card's Gem Bank: chime as the Gem button's bank fills,
   * to hear when to collect without watching. Its own switch: Master Sound
   * and Notifications leave it alone (`SoundKind` `gemBank`). */
  gemBankChime: { kind: "toggle", default: true, page: { id: "gem-bank-chime", label: "Notification chime when the Gem bank is full" } },
  /** Path Line, on the Settings page's Visuals menu once Auto-Climb is
   * owned: in a run, draw the golden line to the hand's next target along
   * the path of the card the hand chose itself, as it is drawn for a
   * pressed card's (`Game.shownPath`). */
  showPath: { kind: "toggle", default: false, page: { id: "show-path", label: "Path Line" } },
  /** Draw the board so each art pixel is a whole number of the screen's
   * pixels (render/pixel-scale.ts), at the screen's own density, showing a
   * little more or less than the usual view round the same middle. */
  pixelPerfect: { kind: "toggle", default: false, page: { id: "pixel-perfect", label: "Pixel-perfect scaling" } },
  /** Switch to the landscape layout whenever the window is wide enough (a
   * phone turned on its side, a wide desktop window), and back as it narrows
   * (`ui/layout.ts`); off keeps the portrait layout whatever the shape. */
  autoLandscape: { kind: "toggle", default: true, page: { id: "auto-landscape", label: "Landscape layout on wide screens" } },
  /** The hand the controls gather under: Left mirrors the layout, so the
   * HUD's buttons, and in landscape the tabs and hand, stand at the left. */
  hand: { kind: "choice", default: "right", choices: [["right", "Right"], ["left", "Left"]], page: { id: "handedness", label: "Handedness" } },
  /** A frames-per-second counter at the screen's top right, refreshed once a
   * second, with the longest gap between two frames in that second
   * (`ui/fps-meter.ts`). */
  showFps: { kind: "toggle", default: false, page: { id: "show-fps", label: "Display FPS" } },
} as const satisfies Record<string, Setting>;

export type SettingKey = keyof typeof SETTINGS;
/** The setting that turns each kind of sound on or off. */
export const SOUND_SETTINGS = {
  notifications: "soundNotifications", ui: "soundUi", events: "soundEvents", ambience: "soundAmbience", music: "soundMusic", gemBank: "gemBankChime",
} as const satisfies Record<SoundKind, SettingKey>;
type ValueOf<S> = S extends { kind: "toggle" } ? boolean
  : S extends { choices: readonly (readonly [infer V, string])[] } ? V
  : number;
export type Settings = { -readonly [K in SettingKey]: ValueOf<(typeof SETTINGS)[K]> };

const KEYS = Object.keys(SETTINGS) as SettingKey[];

export function defaultSettings(): Settings {
  return Object.fromEntries(KEYS.map((k) => [k, SETTINGS[k].default])) as Settings;
}

/** A saved value for `setting` if the save may hold it, otherwise undefined. */
export function settingValue(setting: Setting, v: unknown): boolean | string | number | undefined {
  switch (setting.kind) {
    case "toggle": return typeof v === "boolean" ? v : undefined;
    case "choice": return setting.choices.some(([c]) => c === v) ? v as string | number : undefined;
    case "range": {
      if (typeof v !== "number" || !Number.isFinite(v)) return undefined;
      const kept = Math.min(setting.max, Math.max(setting.min, v)), per = setting.step < 1 ? 1 / setting.step : 1;
      return Math.round(kept * per) / per;
    }
  }
}

/** Settings from a save: each value it may hold, the rest defaulted. */
export function decodeSettings(raw: any): Settings {
  const s = raw ?? {}, out = defaultSettings() as Record<SettingKey, unknown>;
  for (const k of KEYS) out[k] = settingValue(SETTINGS[k], s[k]) ?? out[k];
  // The dev section's settings are on only under Dev Mode.
  if (out.devMode || out.freePurchases || out.accessAll || out.debugStats || out.statusHalfPixels) out.devTools = true;
  return out as Settings;
}
