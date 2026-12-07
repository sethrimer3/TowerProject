import { renderTilesetLab } from "./tileset-lab.ts";
import { renderArcanaLab } from "./arcana-lab.ts";
import { renderEnemyLab } from "./enemy-lab.ts";
import { renderEnemyCards } from "./enemy-cards.ts";
import { controlIcon } from "./control-icon.ts";
import { drawKit, kitImage } from "../sprites/kit.ts";
import { SPRITE_ASSETS } from "../sprites/assets.ts";
import { STATUS_COLORS, STATUS_ICONS, STATUS_PULSE_MS, drawStatusOutline, statusIconIn, useHalfPixelStatusIcons, type StatusKind } from "../sprites/status-outline.ts";

/** The Developer Sprites Lab's tabs, in order. */
export const SPRITES_LAB_TABS = [
  { id: "tilesets", name: "Tilesets" },
  { id: "arcana", name: "Arcana Effects" },
  { id: "enemies", name: "Enemies" },
  { id: "cards", name: "Enemy Cards" },
  { id: "status", name: "Status Effects" },
  { id: "codex", name: "Codex Art" },
] as const;
export type SpritesLabTab = (typeof SPRITES_LAB_TABS)[number]["id"];

/** The status effects in the lab's order, each with its name and the size its
 * icon is drawn on the board, in world pixels (24 a tile). */
export const STATUS_LAB_ROWS: readonly { kind: StatusKind; name: string; w: number; h: number; variant?: string }[] = [
  { kind: "burn", name: "Burning", w: 8, h: 8 },
  { kind: "stun", name: "Stunned", w: 11, h: 8 },
  { kind: "shock", name: "Shocked", w: 8, h: 8 },
  { kind: "poison", name: "Venom", w: 7, h: 9 },
  { kind: "snare", name: "Snared", w: 10, h: 8 },
  { kind: "snare", name: "Snared (trap variant)", w: 10, h: 8, variant: "combat-snare-trap" },
];

/** How many screen pixels one world pixel takes in the Status Effects tab. */
const STATUS_ZOOM = 8;
/** The cell each icon sits in, in world pixels. */
const STATUS_CELL = 16;

let tab: SpritesLabTab = "tilesets";
/** The Status Effects tab's own icon set (true for 0.5-pixel), first taken
 * from the Dev setting, then kept until reload. */
let labHalf: boolean | undefined;

const hex = (rgb: readonly number[]) => `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;

/** Draw every status icon on its canvas at time `now`, each with its
 * breathing outline; whether every icon's art has loaded. */
export function drawStatusLab(root: HTMLElement, now: number, animate: boolean, half = false) {
  let ready = true;
  for (const row of STATUS_LAB_ROWS) {
    const canvas = root.querySelector<HTMLCanvasElement>(`canvas[data-status="${row.variant ?? row.kind}"]`);
    const c = canvas?.getContext("2d");
    if (!canvas || !c) continue;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = false;
    c.fillStyle = "#3a3f4a";
    c.fillRect(0, 0, canvas.width, canvas.height);
    const id = statusIconIn(row.variant ?? STATUS_ICONS[row.kind], half);
    if (!kitImage(id)) { ready = false; continue; }
    c.scale(STATUS_ZOOM, STATUS_ZOOM);
    const x = Math.round((STATUS_CELL - row.w) / 2), y = Math.round((STATUS_CELL - row.h) / 2);
    drawStatusOutline(c, id, row.kind, now, animate, { x, y, w: row.w, h: row.h });
    drawKit(c, id, x, y, row.w, row.h);
  }
  return ready;
}

/** The Status Effects tab: every status effect's icon, large, breathing with
 * its coloured outline on the board's one clock, and its colour. */
function renderStatusLab(root: HTMLElement, reduceMotion: boolean, halfPixels: boolean, back: () => void) {
  labHalf ??= halfPixels;
  const size = STATUS_CELL * STATUS_ZOOM;
  root.innerHTML = `<div class="status-lab">
    <p class="hint">Every status effect's icon wears an outline in its colour, one art pixel wide: half a pixel round the 0.5-pixel icons. They all breathe together, from a light tint to almost black, once every ${STATUS_PULSE_MS / 1000} seconds.</p>
    <div class="status-lab-sets" role="group" aria-label="Icon set"><button id="status-lab-full">1-pixel</button><button id="status-lab-half">0.5-pixel</button></div>
    <p class="hint">This switch is for the lab only. The board uses the Dev setting “0.5-pixel status effect icons”.</p>
    <div class="status-lab-grid">${STATUS_LAB_ROWS.map((row) => {
      const color = hex(STATUS_COLORS[row.kind]);
      return `<figure class="status-lab-cell"><canvas data-status="${row.variant ?? row.kind}" width="${size}" height="${size}" role="img" aria-label="${row.name}"></canvas>` +
        `<figcaption><b>${row.name}</b><span><i class="status-lab-swatch" style="background:${color}"></i>${color}</span></figcaption></figure>`;
    }).join("")}</div></div>`;
  const animate = !reduceMotion && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let frame = 0, painted = -1;
  const full = root.querySelector<HTMLButtonElement>("#status-lab-full")!, half = root.querySelector<HTMLButtonElement>("#status-lab-half")!;
  const showSet = () => {
    for (const [b, on] of [[full, !labHalf], [half, !!labHalf]] as const) { b.setAttribute("aria-pressed", String(on)); b.classList.toggle("active", on); }
  };
  const pick = (on: boolean) => {
    labHalf = on; showSet(); painted = -1;
    if (!frame) frame = requestAnimationFrame(tick);
  };
  full.onclick = () => pick(false); half.onclick = () => pick(true);
  showSet();
  const tick = (now: number) => {
    frame = 0;
    if (!root.querySelector(".status-lab") || !root.getClientRects().length) return;
    // Repaint only when the breath reaches a new shade, about 15 times a second.
    const step = Math.floor(now / (1000 / 15));
    let ready = true;
    if (step !== painted) { ready = drawStatusLab(root, now, animate, !!labHalf); painted = step; }
    if (animate || !ready) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  root.onkeydown = (e) => {
    if (e.key === "Escape") { e.preventDefault(); cancelAnimationFrame(frame); back(); }
  };
}

/** Native previews of Codex artwork. */
function renderCodexArt(root: HTMLElement, back: () => void) {
  const art = SPRITE_ASSETS.map(path => path.split("/").at(-1)!.replace(/\.png$/, ""));
  const groups = [
    ["Enemy marks", ["combat-assassin", "combat-venom", "combat-snare"]],
    ["Assassin prototype", ["combat-assassin-body"]],
    ...["Venomous", "Ensnaring", "Assassin"].map(name =>
      [`${name} variants`, art.filter(id => id.startsWith(`combat-${name.toLowerCase()}-body-`))] as const),
    ["Catacomb ingots", art.filter(id => id.startsWith("catacomb-ingot-"))],
    ["Forge", ["fire", "water", "air", "earth"].flatMap(id => [`equip-${id}`, `equip-bar-${id}`])],
    ...["Prairie", "Savanna", "Bamboo Forest", "Rocky Ruins", "Mountains", "Swamp", "Jungle"].map(name =>
      [name, art.filter(id => id.startsWith(`biome-${name.toLowerCase().replaceAll(" ", "-")}-`))] as const),
  ] as const;
  root.innerHTML = groups.map(([name, ids]) => `<section><h3>${name}</h3><div class="status-lab-grid">${ids.map(id =>
    `<figure class="status-lab-cell"><canvas data-codex-art="${id}" width="128" height="128" role="img" aria-label="${id}"></canvas><figcaption>${id}</figcaption></figure>`).join("")}</div></section>`).join("");
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>("canvas[data-codex-art]")) {
    const id = canvas.dataset.codexArt!, image = kitImage(id), c = canvas.getContext("2d");
    if (!image || !c) continue;
    const zoom = Math.min(8, Math.floor(canvas.width / Math.max(image.width, image.height)));
    const w = image.width * zoom, h = image.height * zoom;
    drawKit(c, id, Math.floor((canvas.width - w) / 2), Math.floor((canvas.height - h) / 2), w, h);
  }
  root.onkeydown = e => {
    if (e.key === "Escape") { e.preventDefault(); back(); }
  };
}

/** The Developer Sprites Lab (the Settings page's Dev menu): the Tileset Lab, the Arcana
 * Effects Lab, every enemy, the enemy trading cards, the status effects and the Codex artwork. */
export function renderSpritesLab(root: HTMLElement, settings: { reduceMotion: boolean; statusHalfPixels: boolean }, back: () => void, kills: Readonly<Record<string, number>> = {}) {
  root.innerHTML = `<button class="back" id="sprites-lab-back">${controlIcon("back")} Dev</button>
    <div class="page-title"><small>DEVELOPMENT SHOWCASE</small><h2>Developer Sprites Lab</h2></div>
    <div class="sprites-lab-tabs" role="tablist" aria-label="Sprites Lab sections">${SPRITES_LAB_TABS.map((t) =>
      `<button role="tab" id="sprites-lab-tab-${t.id}" data-tab="${t.id}" aria-controls="sprites-lab-body">${t.name}</button>`).join("")}</div>
    <div id="sprites-lab-body" role="tabpanel"></div>`;
  const body = root.querySelector<HTMLElement>("#sprites-lab-body")!;
  const show = (next: SpritesLabTab) => {
    tab = next;
    useHalfPixelStatusIcons(settings.statusHalfPixels);
    for (const b of root.querySelectorAll<HTMLButtonElement>(".sprites-lab-tabs [role=tab]")) {
      const on = b.dataset.tab === next;
      b.setAttribute("aria-selected", String(on));
      b.classList.toggle("active", on);
    }
    body.onkeydown = null;
    body.setAttribute("aria-labelledby", `sprites-lab-tab-${next}`);
    if (next === "tilesets") renderTilesetLab(body, back);
    else if (next === "arcana") renderArcanaLab(body, settings.reduceMotion, back);
    else if (next === "enemies") renderEnemyLab(body, back);
    else if (next === "cards") renderEnemyCards(body, kills, settings.reduceMotion, back);
    else if (next === "status") renderStatusLab(body, settings.reduceMotion, settings.statusHalfPixels, back);
    else renderCodexArt(body, back);
  };
  for (const b of root.querySelectorAll<HTMLButtonElement>(".sprites-lab-tabs [role=tab]")) b.onclick = () => show(b.dataset.tab as SpritesLabTab);
  root.querySelector<HTMLButtonElement>("#sprites-lab-back")!.onclick = () => {
    // Emptying the tab lets its animation see it has closed.
    body.innerHTML = "";
    back();
  };
  show(tab);
}
