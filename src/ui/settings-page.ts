import { renderTilesetLab } from "./tileset-lab.ts";
import { renderArcanaLab } from "./arcana-lab.ts";
import { uiAtlasEnabled } from "../sprites/ui-atlas.ts";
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

/** The settings on the page, in order; each control comes from its row in
 * SETTINGS. */
const PAGE = [
  "heroSkin",
  "experimentalAtlas", "legacyBorders", "legacyEnemies", "legacyHighlight", "spriteAnimations", "squareDoors", "transition", "fightAnimation", "venomDebuffs", "snareDebuffs", "showPath", "brightness", "decorOff", "pixelPerfect", "showFps", "autoLandscape", "hand", "batterySaver", "batteryWhite", "reduceMotion",
  "infoDisplay", "cinematic", "cinematicIdle", "cinematicGems",
] as const satisfies readonly SettingKey[];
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
  experimentalAtlas: "Loads artwork from sprite atlases. Changing this reloads the game.",
  squareDoors: "Pixel art is the default. Other UI and Game themes use their own art.",
};
/** The dev section's settings, shown under Dev Mode while it is on. */
const DEV = ["devMode", "freePurchases", "accessAll", "debugStats"] as const satisfies readonly SettingKey[];
/** The settings on the Toggles menu, in order: the values the board shows
 * in a run. */
const TOGGLES = [
  "attackGains", "defenseGains", "hpGains", "keyGains", "doorGains", "goldGains", "silverGains", "xpGains", "comboGains",
  "damageVisual", "itemLabels", "hitNumbers", "enemyBars",
] as const satisfies readonly SettingKey[];
/** The Toggles menu's Arcana group, below the rest, collapsed until opened: how
 * the board shows what the arcana do. */
const ARCANA_TOGGLES = [
  "ricochetAnimation", "thunderboltAnimation", "lifespringDamage", "phantasmDamage", "phantasmAlpha", "necroDamage", "voidwellDamage",
] as const satisfies readonly SettingKey[];
const FAMILIAR_TOGGLES = ["dragonDamage"] as const satisfies readonly SettingKey[];
type PageKey = (typeof PAGE)[number] | (typeof SOUNDS)[number] | (typeof TOGGLES)[number] | (typeof ARCANA_TOGGLES)[number] | (typeof FAMILIAR_TOGGLES)[number] | (typeof DEV)[number] | "devTools";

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
  experimentalAtlas: (ctx) => { ctx.save(); location.reload(); },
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

/** The menu open over the Settings page, if any (a theme menu, or the
 * Toggles): kept while the page redraws, closed by its Back. */
let menu: ThemeKind | "toggles" | "tilesets" | "arcanaEffects" | null = null;
/** Whether the Toggles menu's Arcana group is open, kept while the page redraws. */
let arcanaTogglesOpen = false;
/** Whether its Familiars group is, likewise. */
let familiarTogglesOpen = false;

/** The buttons that open each kind's theme menu, naming the look worn. */
const themeButtons = (game: PageGame) =>
  `<div class="theme-buttons">${(["ui", "game"] as const).map((kind) =>
    `<button class="setting theme-open" id="${kind}-themes" data-kind="${kind}">${themeMenuTitle(kind)}<b>${wornName(game.save, kind)} ${controlIcon("forward")}</b></button>`).join("")}</div>`;

/** The Settings page: a way back to the board, the Stats dialog, the theme
 * menus, display and control options, and erase. */
export function renderSettingsPage(ctx: AppContext, overlay: BoardOverlay) {
  const { game } = ctx;
  if (menu === "arcanaEffects") {
    renderArcanaLab(el("settings"), game.save.settings.reduceMotion, () => {menu=null;ctx.renderPage();});
    return;
  }
  if (menu === "tilesets") {
    renderTilesetLab(el("settings"),()=>{menu=null;ctx.renderPage();});
    return;
  }
  if (menu === "toggles") {
    const keys = shownOf(TOGGLES, game.save), arcana = shownOf(ARCANA_TOGGLES, game.save), familiars = shownOf(FAMILIAR_TOGGLES, game.save);
    el("settings").innerHTML =
      `<button class="back" id="toggles-back">${controlIcon("back")} Settings</button><div class="page-title"><h2>Toggles</h2></div>` +
      keys.map((key) => control(key, game)).join("") +
      (arcana.length ? `<details class="toggle-group" id="arcana-toggles"${arcanaTogglesOpen ? " open" : ""}><summary>Arcana</summary>${arcana.map((key) => control(key, game)).join("")}</details>` : "") +
      (familiars.length ? `<details class="toggle-group" id="familiar-toggles"${familiarTogglesOpen ? " open" : ""}><summary>Familiars</summary>${familiars.map((key) => control(key, game)).join("")}</details>` : "");
    const group = document.getElementById("arcana-toggles") as HTMLDetailsElement | null;
    if (group) group.ontoggle = () => { arcanaTogglesOpen = group.open; };
    const familiarGroup = document.getElementById("familiar-toggles") as HTMLDetailsElement | null;
    if (familiarGroup) familiarGroup.ontoggle = () => { familiarTogglesOpen = familiarGroup.open; };
    el("toggles-back").onclick = () => {
      menu = null;
      ctx.renderPage();
    };
    bindControls(ctx, overlay, [...keys, ...arcana, ...familiars]);
    return;
  }
  if (menu) {
    renderThemeMenu(el("settings"), game, menu, () => {
      menu = null;
      ctx.renderPage();
    }, () => {
      applyUiTheme(game.save);
      ctx.save();
      ctx.update();
      ctx.renderPage();
    });
    return;
  }
  el("settings").innerHTML =
    `<button class="back" id="settings-back">${controlIcon("back")} Back</button><div class="page-title"><h2>Settings</h2></div><button class="wide" id="stats-open">Stats</button><button class="wide" id="devlog-open">DEVLOG</button>` +
    `<h3 class="settings-visual-title">Visual Settings</h3>` + themeButtons(game) +
    `<button class="setting menu-open" id="tileset-lab-open">Tileset Lab<b>${controlIcon("forward")}</b></button>` +
    `<button class="setting menu-open" id="arcana-lab-open">Arcana Effects Lab<b>${controlIcon("forward")}</b></button>` +
    `<button class="setting menu-open" id="toggles-open">Toggles<b>${controlIcon("forward")}</b></button>` +
    grouped(PAGE, game) +
    `<h3 class="settings-visual-title">Sounds</h3>` + grouped(SOUNDS, game) +
    `<p class="hint">Automation pauses outside the board tabs and while the browser is hidden. Progress saves after each action.</p>` +
    control("devTools", game) +
    (game.save.settings.devTools ? `<div class="setting-group dev-section">${DEV.map((key) => control(key, game)).join("")}${game.save.settings.debugStats ? debugButtons : ""}${profileButtons}</div>` : "") +
    `<button class="wide danger" id="erase">Erase all progress</button><p class="seed">RUN SEED · ${game.run.seed}</p>`;
  bindSettings(ctx, overlay);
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
        if (uiAtlasEnabled() !== game.save.settings.experimentalAtlas) { location.reload(); return; }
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
  el("tileset-lab-open").onclick = () => {menu="tilesets";ctx.renderPage();};
  el("arcana-lab-open").onclick = () => {menu="arcanaEffects";ctx.renderPage();};
  document.querySelectorAll<HTMLButtonElement>(".theme-open").forEach((b) => {
    b.onclick = () => {
      menu = b.dataset.kind as ThemeKind;
      ctx.renderPage();
    };
  });
  el("toggles-open").onclick = () => {
    menu = "toggles";
    ctx.renderPage();
  };
  bindControls(ctx, overlay, [...shownOf(PAGE, game.save), ...shownOf(SOUNDS, game.save), "devTools"]);
  if (game.save.settings.devTools) {
    bindControls(ctx, overlay, DEV);
    bindProfileButtons(ctx);
    if (game.save.settings.debugStats) bindDebugButtons();
  }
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
        if (uiAtlasEnabled() !== game.save.settings.experimentalAtlas) { location.reload(); return; }
        ctx.navigate("tower");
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
