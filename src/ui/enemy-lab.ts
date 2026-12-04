import type { EnemyProfile, EnemyStrength, Tile } from "../entities.ts";
import { ATTRIBUTE_BODY_LAB, ENEMY_LAB_ATTRIBUTES, ENEMY_LAB_PROFILES, ENEMY_LAB_RANKS, enemyLabRows } from "../enemy-lab.ts";
import { attributeRow, paintEnemy, paintRingedSprite } from "../render/tile-painters.ts";
import { RANK_CHEVRONS } from "../render/rank-chevrons.ts";
import { COMBAT_MARKS } from "../sprites/combat.ts";
import { drawKit, kitEnemy, kitImage } from "../sprites/kit.ts";

/** Screen pixels a world pixel takes in the Enemies tab. */
const ZOOM = 3;
/** An enemy's cell, in world pixels: its tile and the room its glow takes. */
const CELL = 30, MARGIN = 3;
/** Cells drawn a frame, so a long grid never stalls the page. */
const PER_FRAME = 40;

type View = "roster" | "legacy";
let view: View = "roster", profile: EnemyProfile | "all" = "all", rank: EnemyStrength | "all" = "all";

const option = (value: string, label: string, selected: string) =>
  `<option value="${value}" ${value === selected ? "selected" : ""}>${label}</option>`;

/** A cell's canvas, cleared to the lab's floor colour, scaled to world pixels
 * with the tile's top left at the origin. */
function prepare(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.fillStyle = "#3a3f4a";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(ZOOM, 0, 0, ZOOM, MARGIN * ZOOM, MARGIN * ZOOM);
  return c;
}

/** One of the newer attributes' bodies, with its rank's rings and chevrons
 * and its attribute's mark, as an enemy wearing it would look. */
function paintBody(c: CanvasRenderingContext2D, id: string, attribute: string, strength: EnemyStrength) {
  paintRingedSprite(c, id, strength);
  const chevrons = RANK_CHEVRONS[strength];
  for (let i = 0; i < chevrons.count; i++) drawKit(c, chevrons.down ? COMBAT_MARKS.rankDown : COMBAT_MARKS.rankUp, 0, i * 4, 7, 6);
  for (const mark of attributeRow({ [attribute]: true } as Parameters<typeof attributeRow>[0])) drawKit(c, mark.id, mark.x, mark.y, mark.w, mark.h);
}

const figure = (attrs: string, label: string, title: string) =>
  `<figure class="enemy-lab-cell"><canvas ${attrs} width="${CELL * ZOOM}" height="${CELL * ZOOM}" role="img" aria-label="${title}"></canvas>` +
  `<figcaption><b>${label}</b><span>${title}</span></figcaption></figure>`;

/** The Enemies tab: every enemy as the board draws it, plain and with each
 * attribute, in each profile and at each rank, with the name the game gives
 * it; then the bodies drawn for the newer attributes. */
export function renderEnemyLab(root: HTMLElement, back: () => void) {
  const legacy = view === "legacy";
  const rows = enemyLabRows(view, profile, rank);
  const bodyRank = rank === "all" ? "normal" : rank;
  root.innerHTML = `<div class="enemy-lab">
    <p class="hint">Every enemy as the board draws it: plain, then with each attribute, in each profile and rank. The name under each is what the game calls it.</p>
    <div class="enemy-lab-filters">
      <label>Enemies <select id="enemy-lab-view">${option("roster", "Roster", view)}${option("legacy", "Legacy Enemies", view)}</select></label>
      <label>Profile <select id="enemy-lab-profile">${option("all", "All profiles", profile)}${ENEMY_LAB_PROFILES.map(p => option(p.id, p.name, profile)).join("")}</select></label>
      <label>Rank <select id="enemy-lab-rank">${option("all", "All ranks", rank)}${ENEMY_LAB_RANKS.map(r => option(r.id, r.name, rank)).join("")}</select></label>
    </div>
    ${rows.map((row, r) => `<section class="enemy-lab-row"><h3>${row.heading}</h3><div class="enemy-lab-strip">${row.cells.map((cell, i) =>
      figure(`data-enemy-row="${r}" data-enemy-cell="${i}"`, ENEMY_LAB_ATTRIBUTES[i]!.name, cell.title)).join("")}</div></section>`).join("")}
    <section class="enemy-lab-row"><h3>Attribute sprites · ${ENEMY_LAB_RANKS.find(r => r.id === bodyRank)!.name}</h3><div class="enemy-lab-strip">${ATTRIBUTE_BODY_LAB.map(body =>
      figure(`data-enemy-body="${body.id}"`, body.name, ENEMY_LAB_ATTRIBUTES.find(a => a.id === body.attribute)!.name)).join("")}</div></section>
  </div>`;

  const jobs: { canvas: HTMLCanvasElement; ready: () => boolean; draw: (c: CanvasRenderingContext2D) => void }[] = [];
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>("canvas[data-enemy-row]")) {
    const enemy = rows[Number(canvas.dataset.enemyRow)]!.cells[Number(canvas.dataset.enemyCell)]!.enemy;
    const tile: Tile = { kind: "enemy", enemy };
    jobs.push({ canvas, ready: () => !!kitImage(kitEnemy(enemy, legacy)), draw: c => paintEnemy(c, tile, legacy) });
  }
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>("canvas[data-enemy-body]")) {
    const body = ATTRIBUTE_BODY_LAB.find(b => b.id === canvas.dataset.enemyBody)!;
    jobs.push({ canvas, ready: () => !!kitImage(body.id), draw: c => paintBody(c, body.id, body.attribute, bodyRank) });
  }
  // Draw a few cells a frame; a cell whose art hasn't loaded waits its turn again.
  let frame = 0, tries = 0;
  const tick = () => {
    frame = 0;
    if (!root.querySelector(".enemy-lab")) return;
    const waiting: typeof jobs = [];
    for (const job of jobs.splice(0, PER_FRAME)) {
      const c = prepare(job.canvas);
      if (!c) continue;
      if (!job.ready() && tries < 600) waiting.push(job);
      job.draw(c);
    }
    jobs.push(...waiting);
    if (waiting.length) tries++;
    if (jobs.length) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  const rerender = () => { cancelAnimationFrame(frame); renderEnemyLab(root, back); };
  root.querySelector<HTMLSelectElement>("#enemy-lab-view")!.onchange = e => { view = (e.target as HTMLSelectElement).value as View; if (view === "legacy" && rank === "all") rank = "normal"; rerender(); };
  root.querySelector<HTMLSelectElement>("#enemy-lab-profile")!.onchange = e => { profile = (e.target as HTMLSelectElement).value as EnemyProfile | "all"; rerender(); };
  root.querySelector<HTMLSelectElement>("#enemy-lab-rank")!.onchange = e => { rank = (e.target as HTMLSelectElement).value as EnemyStrength | "all"; rerender(); };
  root.onkeydown = e => {
    if (e.key === "Escape") { e.preventDefault(); cancelAnimationFrame(frame); back(); }
  };
}
