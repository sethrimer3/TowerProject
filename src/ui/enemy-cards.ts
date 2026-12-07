import type { Tile } from "../entities.ts";
import { enemyCards } from "../enemy-cards.ts";
import { paintEnemy } from "../render/tile-painters.ts";
import { kitEnemy, kitImage } from "../sprites/kit.ts";
import { shortStat } from "./hud.ts";

/** Screen pixels a world pixel takes in a card's art box. */
const ZOOM = 6;
/** The art box, in world pixels: a 24-pixel tile with room round it. */
const ART_W = 34, ART_H = 28, TILE = 24;

/** The art box's backdrop for each profile, top to bottom. */
const BACKDROP = { attackHeavy: ["#3b1a1d", "#140a0c"], balanced: ["#2e2a1c", "#100e09"], defenseHeavy: ["#1a2738", "#090d14"] } as const;

/** A card's art canvas, its backdrop drawn, scaled to world pixels with the
 * enemy's tile centred. */
function prepare(canvas: HTMLCanvasElement, profile: keyof typeof BACKDROP) {
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  const [top, bottom] = BACKDROP[profile];
  const g = c.createLinearGradient(0, 0, 0, canvas.height);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(ZOOM, 0, 0, ZOOM, ((ART_W - TILE) / 2) * ZOOM, ((ART_H - TILE) / 2) * ZOOM);
  return c;
}

const pips = (n: number, down: boolean) =>
  `<span class="enemy-card-pips" aria-label="${n} rank ${n === 1 ? "chevron" : "chevrons"}">${`<i class="${down ? "down" : ""}"></i>`.repeat(n)}</span>`;

/** The Enemy Cards tab: a few roster enemies as trading cards, each with the
 * board's own art, its stats where it is first met, its trait and a line of
 * its story. */
export function renderEnemyCards(root: HTMLElement, back: () => void) {
  const cards = enemyCards();
  root.innerHTML = `<div class="enemy-cards">
    <p class="hint">A few enemies as trading cards. Each card's stats are the real ones, read on the floor named at its foot.</p>
    <div class="enemy-card-deck">${cards.map((card, i) => `
      <article class="enemy-card ${card.profile}" data-enemy-card="${card.id}">
        <header><h3>${card.name}</h3>${pips(card.pips, card.enemy.strength === "weak")}</header>
        <canvas data-card-art="${i}" width="${ART_W * ZOOM}" height="${ART_H * ZOOM}" role="img" aria-label="${card.name}"></canvas>
        <p class="enemy-card-type">${card.type}</p>
        <div class="enemy-card-text">
          ${card.traitName ? `<p><b>${card.traitName}.</b> ${card.rules[0]}</p>${card.rules.slice(1).map(r => `<p>${r}</p>`).join("")}` : card.rules.map(r => `<p>${r}</p>`).join("")}
          <p class="enemy-card-flavor">${card.flavor}</p>
        </div>
        <footer>
          <dl class="enemy-card-stats">
            <div class="atk"><dt>ATK</dt><dd>${shortStat(card.stats.attack)}</dd></div>
            <div class="def"><dt>DEF</dt><dd>${shortStat(card.stats.defense)}</dd></div>
            <div class="hp"><dt>HP</dt><dd>${shortStat(card.stats.hp)}</dd></div>
          </dl>
          <small><span>${card.where}</span><span>${String(i + 1).padStart(3, "0")}/${String(cards.length).padStart(3, "0")}</span></small>
        </footer>
      </article>`).join("")}
    </div>
  </div>`;

  // Draw each card's art once its sprite has loaded.
  let frame = 0, tries = 0;
  const waiting = new Set(root.querySelectorAll<HTMLCanvasElement>("canvas[data-card-art]"));
  const tick = () => {
    frame = 0;
    if (!root.querySelector(".enemy-cards")) return;
    for (const canvas of [...waiting]) {
      const card = cards[Number(canvas.dataset.cardArt)]!;
      const c = prepare(canvas, card.profile);
      if (!c) { waiting.delete(canvas); continue; }
      const tile: Tile = { kind: "enemy", enemy: card.enemy };
      paintEnemy(c, tile, false);
      if (kitImage(kitEnemy(card.enemy)) || tries >= 600) waiting.delete(canvas);
    }
    tries++;
    if (waiting.size) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  root.onkeydown = e => {
    if (e.key === "Escape") { e.preventDefault(); cancelAnimationFrame(frame); back(); }
  };
}
