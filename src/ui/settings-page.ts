import { renderSpritesLab } from "./sprites-lab.ts";
import { controlIcon } from "./control-icon.ts";
import { applyUiTheme } from "./medieval.ts";
import { renderThemeMenu, themeMenuTitle, wornName } from "./theme-menu.ts";
import type { ThemeKind } from "../theme-collection.ts";
import { SETTINGS, type SettingKey, type Settings } from "../save/settings.ts";
import type { Save } from "../save/shape.ts";
import type { AppContext, PageGame } from "./app.ts";
import type { BoardOverlay } from "./board-overlay.ts";
import { el } from "./dom.ts";
import { goalUnlocked, TOWER_UNLOCK_FLOOR } from "../goals.ts";
import { arcanaReached } from "../arcana/arcana.ts";
import { researched } from "../progression/archives.ts";
import { showStats } from "./stats-dialog.ts";
import { showDevlog } from "./devlog-dialog.ts";
import { showHelp } from "./dialogs.ts";
import { exportProfile, importProfile } from "../profile-file.ts";
import { debugStats } from "../debug/debug-stats.ts";
import { seesAll } from "../access.ts";
import { levelIn } from "../cards/levels.ts";
import { firstLevelOf } from "../cards/rarity.ts";

/** The settings on the main page, in order (what isn't a look, a sound,
 * a board value or a dev tool); each control comes from its row in SETTINGS. */
const PAGE = ["infoDisplay", "hand", "autoLandscape"] as const satisfies readonly SettingKey[];
/** The Visuals menu's settings after its themes, hero skin and Visual
 * quality block, in order: how the board and the page look and move. */
const VISUALS = [
  "heroSkin",
  "legacyBorders", "legacyEnemies", "legacyHighlight", "spriteAnimations", "squareDoors", "transition", "fightAnimation", "showPath", "brightness", "pixelPerfect", "showFps", "batterySaver", "batteryWhite", "reduceMotion",
  "cinematic", "cinematicIdle", "cinematicGems",
] as const satisfies readonly SettingKey[];
/** The details the Visual quality slider turns on in order, the cheapest
 * to draw first, so each step up costs more than the one before: the
 * forest's rain and lightning, its cloud shadows, the decor, the decor
 * pools' reflections (nothing without decor), and the torches' light and
 * shadows, a new floor's heaviest work. Each also has its own checkbox. */
export const VISUAL_DETAILS = ["weatherEffects", "cloudShadows", "decorOff", "waterReflections", "torchLight"] as const satisfies readonly SettingKey[];
type VisualDetail = (typeof VISUAL_DETAILS)[number];
/** Whether detail `key` is drawn (decor's setting says when it isn't). */
const detailOn = (s: Settings, key: VisualDetail) => (key === "decorOff" ? !s.decorOff : s[key]);
/** The Visual quality slider's place: how many details are on, when they
 * are the first ones in order; null (Custom) when the boxes skip one. */
export function visualQuality(s: Settings): number | null {
  const on = VISUAL_DETAILS.map((key) => detailOn(s, key)), level = on.indexOf(false);
  if (level === -1) return on.length;
  return on.slice(level).some(Boolean) ? null : level;
}
/** Sets the slider's place: the first `level` details on, the rest off. */
export function setVisualQuality(s: Settings, level: number) {
  VISUAL_DETAILS.forEach((key, i) => {
    if (key === "decorOff") s.decorOff = i >= level;
    else s[key] = i < level;
  });
}
/** The slider's value as words. */
const qualityName = (level: number | null) =>
  level === null ? "Custom" : level === 0 ? "Low" : level === VISUAL_DETAILS.length ? "High" : `${level} of ${VISUAL_DETAILS.length}`;
/** The Sounds section's settings, in order: Master Sound, then (indented
 * under it, while it is on) a toggle per kind of sound, with the weather's
 * under Ambience, and last the Gem bank's chime, which answers only to
 * itself. */
const SOUNDS = ["sound", "soundNotifications", "soundUi", "soundEvents", "soundAmbience", "weatherSound", "soundMusic", "gemBankChime"] as const satisfies readonly SettingKey[];
/** The settings indented under each one that shows them only while it is
 * on (`.setting-group`): every such grouping is drawn this way. */
const UNDER: Partial<Record<SettingKey, readonly SettingKey[]>> = {
  sound: ["soundNotifications", "soundUi", "soundEvents", "soundAmbience", "soundMusic"],
  soundAmbience: ["weatherSound"],
  batterySaver: ["batteryWhite"],
  cinematic: ["cinematicIdle", "cinematicGems"],
};
/** The hints drawn under a setting's control. */
const HINTS: Partial<Record<PageKey, string>> = {
  squareDoors: "Pixel art is the default. Other UI and Game themes use their own art.",
};
/** The dev section's settings, shown under Dev Mode while it is on. */
const DEV = ["devMode", "freePurchases", "accessAll", "debugStats", "statusHalfPixels"] as const satisfies readonly SettingKey[];
/** The Toggles menu's sections, in order, each a collapsible group of what
 * the board shows in a run: Fights (what a fight shows), Debuffs (the marks
 * an enemy's hit leaves), Loot (what the floor's tiles and the enemies'
 * drops give and take), then Arcana and Familiars (how the board shows what
 * they do), those two closed until opened. A section none of whose rows
 * shows yet is left out. */
const TOGGLE_SECTIONS = [
  { id: "fight-toggles", title: "Fights", open: true, keys: ["hitNumbers", "enemyBars", "damageVisual"] },
  { id: "debuff-toggles", title: "Debuffs", open: true, keys: ["venomDebuffs", "snareDebuffs"] },
  {
    id: "loot-toggles", title: "Loot", open: true,
    keys: ["attackGains", "defenseGains", "hpGains", "keyGains", "doorGains", "goldGains", "silverGains", "xpGains", "comboGains", "itemLabels"],
  },
  {
    id: "arcana-toggles", title: "Arcana", open: false,
    keys: ["ricochetAnimation", "thunderboltAnimation", "lifespringDamage", "phantasmDamage", "phantasmAlpha", "necroDamage", "voidwellDamage"],
  },
  { id: "familiar-toggles", title: "Familiars", open: false, keys: ["dragonDamage"] },
] as const satisfies readonly { id: string; title: string; open: boolean; keys: readonly SettingKey[] }[];
type ToggleKey = (typeof TOGGLE_SECTIONS)[number]["keys"][number];
type PageKey = (typeof PAGE)[number] | (typeof VISUALS)[number] | VisualDetail | (typeof SOUNDS)[number] | ToggleKey | (typeof DEV)[number] | "devTools";

/** Whether tower `tier` is open: the tower below's floor 100 Goal claimed. */
const towerOpen = (save: Save, tier: number) => !!save.goals.claimed[tier - 1]?.includes(TOWER_UNLOCK_FLOOR);
const phantasmUnlocked = (save: Save) => !!save.arcana.owned.phantasm || !!save.tower.run?.shrine?.arcana?.includes("phantasm");
/** Settings that stay off the page until the upgrade (or the setting)
 * behind them is on. */
const SHOWN: Partial<Record<PageKey, (save: Save) => boolean>> = {
  fightAnimation: (save) => !!save.upgrades.instantCombat,
  // Once the tower whose enemies first carry it is open.
  venomDebuffs: (save) => towerOpen(save, 8),
  snareDebuffs: (save) => towerOpen(save, 9),
  damageVisual: (save) => goalUnlocked(save, "damageVisual"),
  itemLabels: (save) => goalUnlocked(save, "damageVisual"),
  ricochetAnimation: arcanaReached,
  thunderboltAnimation: arcanaReached,
  // Once it is unlocked: bought, or lent to the climb by a Shrine.
  lifespringDamage: (save) => !!save.arcana.owned.lifespring || !!save.tower.run?.shrine?.arcana?.includes("lifespring"),
  phantasmDamage: phantasmUnlocked,
  phantasmAlpha: phantasmUnlocked,
  necroDamage: (save) => !!save.arcana.owned.necroticFrost || !!save.tower.run?.shrine?.arcana?.includes("necroticFrost"),
  // Once Voidwell Damage has a level: only then does Voidwell strike.
  voidwellDamage: (save) => researched(save.archives, "voidwellDamage") > 0,
  dragonDamage: (save) => !!save.familiars.dragon,
  showPath: (save) => !!save.upgrades.autoClimb,
  cinematicIdle: (save) => save.settings.cinematic,
  batteryWhite: (save) => save.settings.batterySaver,
  weatherSound: (save) => save.settings.sound && save.settings.soundAmbience,
  soundNotifications: (save) => save.settings.sound,
  soundUi: (save) => save.settings.sound,
  soundEvents: (save) => save.settings.sound,
  soundAmbience: (save) => save.settings.sound,
  soundMusic: (save) => save.settings.sound,
  cinematicGems: (save) => save.settings.cinematic,
  // Once the GEM card's Gem Bank holds a level.
  gemBankChime: (save) => levelIn(save, "gem").level >= firstLevelOf("epic"),
};
/** Those shown only while another setting is on: Access to Everything
 * leaves them to it, opening only those an unlock holds back. */
const UNDER_SETTING: ReadonlySet<PageKey> = new Set(["cinematicIdle", "cinematicGems", "batteryWhite", "weatherSound", "soundNotifications", "soundUi", "soundEvents", "soundAmbience", "soundMusic"]);
const shownOf = (keys: readonly PageKey[], save: Save) =>
  keys.filter((key) => (seesAll(save) && !UNDER_SETTING.has(key)) || (SHOWN[key]?.(save) ?? true));

/** What a change does once written, beyond saving. */
const AFTER: Partial<Record<PageKey, (ctx: AppContext, overlay: BoardOverlay, s: Settings) => void>> = {
  heroSkin: (ctx) => ctx.update(),
  // The slider follows the boxes.
  ...Object.fromEntries(VISUAL_DETAILS.map((key) => [key, (ctx: AppContext) => { ctx.save(); ctx.update(); ctx.renderPage(); }])),
  legacyBorders: (ctx) => { applyUiTheme(ctx.game.save); ctx.save(); ctx.update(); },
  reduceMotion: (ctx) => applyUiTheme(ctx.game.save),
  autoLandscape: (ctx) => { applyUiTheme(ctx.game.save); ctx.save(); ctx.update(); },
  hand: (ctx) => { applyUiTheme(ctx.game.save); ctx.save(); ctx.update(); },
  // Battery saver dresses the page in black and white, and its board and hand redraw.
  // (and its white's slider shows only while it is on).
  batterySaver: (ctx) => { applyUiTheme(ctx.game.save); ctx.save(); ctx.update(); ctx.renderPage(); },
  batteryWhite: (ctx) => { applyUiTheme(ctx.game.save); ctx.save(); ctx.update(); },
  // The board silences the weather itself once its sound is off, and the
  // ambience each bed once its kind is. Weather sounds shows only under
  // Ambience, and the five kinds only while Master Sound is on.
  sound: (ctx) => { ctx.save(); ctx.update(); ctx.renderPage(); },
  weatherSound: (ctx) => ctx.update(),
  soundAmbience: (ctx) => { ctx.save(); ctx.update(); ctx.renderPage(); },
  soundMusic: (ctx) => ctx.update(),
  infoDisplay: (ctx, overlay, s) => {
    if (s.infoDisplay === "status" || s.infoDisplay === "none") overlay.hideInspect();
    ctx.save();
    ctx.update();
  },
  // Its two options show only while it is on.
  cinematic: (ctx) => {
    ctx.save();
    ctx.renderPage();
  },
  // Its section shows only while it is on, and turning it off turns off
  // what is in it.
  devTools: (ctx, _, s) => {
    if (!s.devTools) {
      ctx.game.setDevMode(false);
      s.freePurchases = false;
      ctx.game.setAccessAll(false);
      s.debugStats = false;
      s.statusHalfPixels = false;
      applyUiTheme(ctx.game.save);
    }
    ctx.save();
    ctx.update();
    ctx.renderPage();
  },
  // Its Export, Copy and Reset buttons show only while it is on.
  debugStats: (ctx) => {
    ctx.save();
    ctx.renderPage();
  },
  // Turning it on fills the purse.
  devMode: (ctx, _, s) => {
    ctx.game.setDevMode(s.devMode);
    ctx.save();
    ctx.update();
    ctx.renderPage();
  },
  // Opens (or closes again) everything to see; a theme worn only through it
  // comes off with it.
  accessAll: (ctx, _, s) => {
    ctx.game.setAccessAll(s.accessAll);
    applyUiTheme(ctx.game.save);
    ctx.save();
    ctx.update();
    ctx.renderPage();
  },
};

const options = (choices: readonly (readonly [string | number, string])[], selected: string | number) =>
  choices.map(([value, label]) => `<option value="${value}" ${selected === value ? "selected" : ""}>${label}</option>`).join("");

/** One setting's control, showing its current value. */
function control(key: PageKey, game: PageGame): string {
  const row = SETTINGS[key], value = game.save.settings[key];
  switch (row.kind) {
    case "toggle": {
      const checked = "invert" in row.page ? !value : value;
      return `<label class="setting">${row.page.label}<input type="checkbox" id="${row.page.id}" ${checked ? "checked" : ""}></label>`;
    }
    case "choice":
      return `<label class="setting">${row.page.label}<select id="${row.page.id}">${options(row.choices, value as string | number)}</select></label>`;
    case "range":
      return `<label class="setting">${row.page.label}<span class="range-setting"><input type="range" id="${row.page.id}" min="${row.min}" max="${row.max}" step="${row.step}" value="${value}" aria-label="${row.page.aria}"><output id="${row.page.id}-value">${value}</output></span></label>`;
  }
}

/** The menu open over the Settings page, if any: kept while the page
 * redraws, closed by its Back (to the menu it opened from, `PARENT`). */
type Menu = ThemeKind | "visuals" | "sounds" | "toggles" | "dev" | "spritesLab";
let menu: Menu | null = null;
/** Settings arrived at from another page opens on its main page. */
export function openSettings() {
  menu = null;
}
/** The menu each nested menu's Back returns to. */
const PARENT: Partial<Record<Menu, Menu>> = { ui: "visuals", game: "visuals", spritesLab: "dev" };
const back = (ctx: AppContext) => {
  menu = (menu && PARENT[menu]) ?? null;
  ctx.renderPage();
};
/** A button opening a menu of the page. */
const menuButton = (id: string, label: string, extra = "") =>
  `<button class="setting menu-open" id="${id}">${label}<b>${extra}${controlIcon("forward")}</b></button>`;
/** A menu's Back and title. */
const menuHead = (id: string, to: string, title: string) =>
  `<button class="back" id="${id}">${controlIcon("back")} ${to}</button><div class="page-title"><h2>${title}</h2></div>`;
/** Which of the Toggles menu's sections are open, kept while the page redraws. */
const togglesOpen: Record<string, boolean> = Object.fromEntries(TOGGLE_SECTIONS.map((section) => [section.id, section.open]));

/** The buttons that open each kind's theme menu, naming the look worn. */
const themeButtons = (game: PageGame) =>
  `<div class="theme-buttons">${(["ui", "game"] as const).map((kind) =>
    `<button class="setting theme-open" id="${kind}-themes" data-kind="${kind}">${themeMenuTitle(kind)}<b>${wornName(game.save, kind)} ${controlIcon("forward")}</b></button>`).join("")}</div>`;

/** The Settings page: a way back to the board, the Stats dialog, the theme
 * menus, display and control options, and erase. */
export function renderSettingsPage(ctx: AppContext, overlay: BoardOverlay) {
  const { game } = ctx;
  if (menu === "spritesLab") {
    renderSpritesLab(el("settings"), game.save.settings, () => back(ctx), game.save.profile.kills);
    return;
  }
  if (menu === "visuals") return renderVisuals(ctx, overlay);
  if (menu === "sounds") {
    el("settings").innerHTML = menuHead("sounds-back", "Settings", "Sounds") + grouped(SOUNDS, game);
    el("sounds-back").onclick = () => back(ctx);
    bindControls(ctx, overlay, shownOf(SOUNDS, game.save));
    return;
  }
  if (menu === "dev") {
    el("settings").innerHTML = menuHead("dev-back", "Settings", "Dev") +
      menuButton("sprites-lab-open", "Developer Sprites Lab") +
      control("devTools", game) +
      (game.save.settings.devTools ? `<div class="setting-group dev-section">${DEV.map((key) => control(key, game)).join("")}${game.save.settings.debugStats ? debugButtons : ""}${profileButtons}</div>` : "");
    el("dev-back").onclick = () => back(ctx);
    el("sprites-lab-open").onclick = () => { menu = "spritesLab"; ctx.renderPage(); };
    bindControls(ctx, overlay, ["devTools"]);
    if (game.save.settings.devTools) {
      bindControls(ctx, overlay, DEV);
      bindProfileButtons(ctx);
      if (game.save.settings.debugStats) bindDebugButtons();
    }
    return;
  }
  if (menu === "toggles") {
    const sections = TOGGLE_SECTIONS.map((section) => ({ ...section, shown: shownOf(section.keys, game.save) })).filter((section) => section.shown.length);
    el("settings").innerHTML =
      `<button class="back" id="toggles-back">${controlIcon("back")} Settings</button><div class="page-title"><h2>Toggles</h2></div>` +
      sections.map(({ id, title, shown }) =>
        `<details class="toggle-group" id="${id}"${togglesOpen[id] ? " open" : ""}><summary>${title}</summary>${shown.map((key) => control(key, game)).join("")}</details>`).join("");
    for (const { id } of sections) {
      const group = el(id) as HTMLDetailsElement;
      group.ontoggle = () => { togglesOpen[id] = group.open; };
    }
    el("toggles-back").onclick = () => back(ctx);
    bindControls(ctx, overlay, sections.flatMap((section) => section.shown));
    return;
  }
  if (menu) {
    renderThemeMenu(el("settings"), game, menu, () => back(ctx), () => {
      applyUiTheme(game.save);
      ctx.save();
      ctx.update();
      ctx.renderPage();
    });
    return;
  }
  el("settings").innerHTML =
    `<button class="back" id="settings-back">${controlIcon("back")} Back</button><div class="page-title"><h2>Settings</h2></div><button class="wide" id="stats-open">Stats</button><button class="wide" id="devlog-open">DEVLOG</button>` +
    menuButton("visuals-open", "Visuals") + menuButton("sounds-open", "Sounds") + menuButton("toggles-open", "Toggles") +
    grouped(PAGE, game) +
    `<p class="hint">Automation pauses outside the board tabs and while the browser is hidden. Progress saves after each action.</p>` +
    menuButton("dev-open", "Dev", game.save.settings.devTools ? "On " : "") +
    `<button class="wide danger" id="erase">Erase all progress</button><p class="seed">RUN SEED · ${game.run.seed}</p>`;
  bindSettings(ctx, overlay);
}

/** The Visuals menu: the theme menus, then the Visual quality slider over
 * its details' checkboxes (listed down the page, the cheapest first), then
 * every other look and motion setting. */
function renderVisuals(ctx: AppContext, overlay: BoardOverlay) {
  const { game } = ctx, s = game.save.settings, level = visualQuality(s), max = VISUAL_DETAILS.length;
  const ticks = Array.from({ length: max + 1 }, (_, i) => `<option value="${i}"></option>`).join("");
  el("settings").innerHTML = menuHead("visuals-back", "Settings", "Visuals") + themeButtons(game) +
    `<section class="visual-quality"><label class="setting">Visual quality<span class="range-setting"><input type="range" id="visual-quality" min="0" max="${max}" step="1" value="${level ?? VISUAL_DETAILS.filter((key) => detailOn(s, key)).length}" list="visual-quality-ticks" aria-label="Visual quality"${level === null ? ` class="custom"` : ""}><output id="visual-quality-value">${qualityName(level)}</output></span></label>` +
    `<datalist id="visual-quality-ticks">${ticks}</datalist>` +
    `<p class="hint">Each step up turns on the next detail below. The lower ones cost the most to draw. Turn them off if the game stutters on a new floor.</p>` +
    `<div class="setting-group visual-details">${VISUAL_DETAILS.map((key) => control(key, game)).join("")}</div></section>` +
    grouped(VISUALS, game);
  el("visuals-back").onclick = () => back(ctx);
  document.querySelectorAll<HTMLButtonElement>(".theme-open").forEach((b) => {
    b.onclick = () => {
      menu = b.dataset.kind as ThemeKind;
      ctx.renderPage();
    };
  });
  const slider = el("visual-quality") as HTMLInputElement;
  // Live while dragging: the boxes follow, and the board draws each step.
  slider.oninput = () => {
    setVisualQuality(game.save.settings, Number(slider.value));
    for (const key of VISUAL_DETAILS) (el(SETTINGS[key].page.id) as HTMLInputElement).checked = detailOn(game.save.settings, key);
    slider.classList.remove("custom");
    el("visual-quality-value").textContent = qualityName(Number(slider.value));
  };
  slider.onchange = () => {
    ctx.save();
    ctx.update();
  };
  bindControls(ctx, overlay, [...VISUAL_DETAILS, ...shownOf(VISUALS, game.save)]);
}

/** The controls of `keys` shown now, each setting in `UNDER` followed by
 * those it shows, indented in a `.setting-group` (nested as deep as they go). */
function grouped(keys: readonly PageKey[], game: PageGame): string {
  const shown = shownOf(keys, game.save), inner = new Set(Object.values(UNDER).flat());
  const draw = (key: PageKey): string => {
    const under = shown.filter((k) => UNDER[key as SettingKey]?.includes(k as SettingKey));
    return control(key, game) + (HINTS[key] ? `<p class="hint">${HINTS[key]}</p>` : "") + (under.length ? `<div class="setting-group">${under.map(draw).join("")}</div>` : "");
  };
  return shown.filter((k) => !inner.has(k as SettingKey)).map(draw).join("");
}

/** The dev section's profile file buttons: download everything kept
 * between runs, or load such a file over the whole save. */
const profileButtons =
  `<button class="wide" id="profile-export">Export profile</button><button class="wide" id="profile-import">Import profile</button><input type="file" id="profile-file" accept=".json,application/json,text/plain" hidden><p class="hint">A text file of everything kept between runs; a run in progress isn't in it. Importing replaces this profile and its runs.</p>`;

/** Debug mode's buttons: download or copy the stats gathered since it
 * turned on (or since Reset), as JSON. */
const debugButtons =
  `<div class="debug-buttons"><button class="wide" id="debug-export">Export debug stats</button><button class="wide" id="debug-copy">Copy debug stats</button><button class="wide" id="debug-reset">Reset debug stats</button></div><p class="hint" id="debug-hint">Frame rates, frame times, draw calls and what the board draws, since Debug mode turned on.</p>`;

/** Downloads `text` as a file named `name`. */
function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoked once the download has taken the file.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function bindDebugButtons() {
  const text = () => JSON.stringify(debugStats.report(), null, 2);
  const hint = (said: string) => { el("debug-hint").textContent = said; };
  el("debug-export").onclick = () => download(text(), `tower-delve-debug-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.json`);
  el("debug-copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(text());
      hint("Copied to the clipboard.");
    } catch {
      hint("This browser won't copy here. Use Export instead.");
    }
  };
  el("debug-reset").onclick = () => {
    debugStats.reset();
    hint("Stats reset. Counting afresh.");
  };
}

function bindProfileButtons(ctx: AppContext) {
  const { game } = ctx;
  el("profile-export").onclick = () => {
    const now = game.clock();
    download(exportProfile(game.save, now), `tower-delve-profile-${new Date(now).toISOString().slice(0, 10)}.json`);
  };
  const input = el("profile-file") as HTMLInputElement;
  el("profile-import").onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const read = importProfile(await file.text());
    if ("error" in read) return showHelp(ctx, "Import profile", "Can't import", `<p>${read.error}</p>`);
    ctx.confirm(
      {
        title: "Replace your profile?",
        body: `Everything here, both current runs included, is replaced by ${file.name}.`,
        label: "Import",
        cancel: "Keep this profile",
      },
      () => {
        game.replaceSave(read.save);
        applyUiTheme(game.save);
        ctx.save();
        ctx.navigate("tower");
      },
    );
  };
}

function bindSettings(ctx: AppContext, overlay: BoardOverlay) {
  const { game } = ctx;
  el("settings-back").onclick = () => ctx.navigate(game.mode);
  el("stats-open").onclick = () => showStats(ctx);
  el("devlog-open").onclick = () => showDevlog(ctx);
  for (const open of ["visuals", "sounds", "toggles", "dev"] as const)
    el(`${open}-open`).onclick = () => {
      menu = open;
      ctx.renderPage();
    };
  bindControls(ctx, overlay, shownOf(PAGE, game.save));
  el("erase").onclick = () =>
    ctx.confirm(
      {
        title: "Erase your legacy?",
        body: "All currencies, upgrades, records, and both current runs will be permanently erased.",
        label: "Erase everything",
        cancel: "Keep everything",
      },
      () => {
        game.eraseAll();
        applyUiTheme(game.save);
        ctx.save();
        ctx.navigate("tower");
        // A fresh start greets the player again, from the choice of hero.
        ctx.welcomeHero?.();
      },
    );
}

/** Writes each of `keys`' controls' changes to its setting. */
function bindControls(ctx: AppContext, overlay: BoardOverlay, keys: readonly PageKey[]) {
  const { game } = ctx;
  // Read live: erasing progress replaces the whole save.
  const s = () => game.save.settings;
  for (const key of keys) {
    const row = SETTINGS[key], input = el(row.page.id) as HTMLInputElement & HTMLSelectElement;
    const changed = () => (AFTER[key] ?? (() => ctx.save()))(ctx, overlay, s());
    const set = (value: unknown) => { (s() as Record<SettingKey, unknown>)[key] = value; };
    switch (row.kind) {
      case "toggle":
        input.onchange = () => {
          const on = "invert" in row.page ? !input.checked : input.checked;
          set(on);
          changed();
        };
        break;
      case "choice":
        input.onchange = () => {
          set(row.choices.find(([c]) => String(c) === input.value)?.[0]);
          changed();
        };
        break;
      case "range":
        // Live preview while dragging; the renderer reads the setting each frame.
        input.oninput = () => {
          set(Number(input.value));
          el(`${row.page.id}-value`).textContent = String(s()[key]);
        };
        input.onchange = changed;
        break;
    }
  }
}
