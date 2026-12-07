import type { Tile } from "../entities.ts";
import { CARD_TIERS, cardTier, enemyCards, nextCardTier, type CardTier, type CardTierId, type EnemyCard } from "../enemy-cards.ts";
import { paintEnemy } from "../render/tile-painters.ts";
import { kitEnemy, kitImage } from "../sprites/kit.ts";
import { shortStat } from "./hud.ts";

/** Screen pixels a world pixel takes in a card's art box. */
const ZOOM = 6;
/** The art box, in world pixels: a 24-pixel tile with room round it. */
const ART_W = 34, ART_H = 28, TILE = 24;

/** The art box's backdrop for each profile, top to bottom. */
const BACKDROP = { attackHeavy: ["#3b1a1d", "#140a0c"], balanced: ["#2e2a1c", "#100e09"], defenseHeavy: ["#1a2738", "#090d14"] } as const;

/** The sash's box, in CSS pixels, and the size of its stair steps. Steps
 * keep the diagonal band's edges orthogonal, as pixel art. */
const SASH = 112, STEP = 4;

/** A CSS polygon for the diagonal band between `y − x = from` and
 * `y − x = to` across the sash's box (its top right corner at −SASH), cut
 * into `STEP`-pixel stairs. */
export function sashPolygon(from: number, to: number) {
  const rows: [x0: number, x1: number, y: number][] = [];
  for (let y = 0; y < SASH; y += STEP) {
    const mid = y + STEP / 2;
    const x0 = Math.max(0, Math.round((mid - to) / STEP) * STEP), x1 = Math.min(SASH, Math.round((mid - from) / STEP) * STEP);
    if (x1 > x0) rows.push([x0, x1, y]);
  }
  const left = rows.flatMap(([x0, , y]) => [`${x0}px ${y}px`, `${x0}px ${y + STEP}px`]);
  const right = rows.slice().reverse().flatMap(([, x1, y]) => [`${x1}px ${y + STEP}px`, `${x1}px ${y}px`]);
  return `polygon(${[...left, ...right].join(", ")})`;
}
/** The sash's three layers: a black line, the tier's metal, the dark band. */
const SASH_LINE = sashPolygon(-98, -30), SASH_EDGE = sashPolygon(-94, -34), SASH_BAND = sashPolygon(-86, -42);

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

/** Where a Diamond card's twinkles sit, in percent of the card, and when
 * each starts (seconds into its loop). Fixed, so every card twinkles alike. */
const TWINKLES = [[14, 22, 0], [82, 30, 0.7], [70, 58, 1.4], [22, 64, 2.1], [52, 12, 2.8], [88, 82, 0.35], [8, 90, 1.75]] as const;

/** Each effect's first tier, by its place in `CARD_TIERS`. */
const FROM = { sheen: 4, twinkles: 5, artFoil: 6, cardFoil: 7 } as const;

/** The line under the stats: the kills toward the next tier, or that it is
 * the last. */
function progress(kills: number, tier: CardTier) {
  const next = nextCardTier(tier), n = (v: number) => v.toLocaleString("en-US");
  if (!next) return `<p class="ec-progress"><span>${n(kills)} kills · top tier</span><i style="--p:100%"></i></p>`;
  const share = Math.max(0, Math.min(100, ((kills - tier.kills) / (next.kills - tier.kills)) * 100));
  return `<p class="ec-progress"><span>${n(kills)} / ${n(next.kills)} kills to ${next.id}</span><i style="--p:${share.toFixed(1)}%"></i></p>`;
}

/** One card's face at `tier`, `kills` of its species felled. */
function cardHtml(card: EnemyCard, i: number, total: number, tier: CardTier, kills: number) {
  const rank = CARD_TIERS.indexOf(tier);
  const rules = card.traitName ? [`<b>${card.traitName}.</b> ${card.rules[0]}`, ...card.rules.slice(1)] : card.rules;
  return `<div class="ec-slot tier-${tier.id}">
    <article class="enemy-card ${card.profile} tier-${tier.id}" data-enemy-card="${card.id}" data-tier="${tier.id}" aria-label="${card.name}, tier ${tier.id}, ${tier.metal}">
      <div class="ec-rim"><div class="ec-body">
        <header class="ec-frame ec-name"><h3>${card.name}</h3></header>
        <div class="ec-frame ec-art"><canvas data-card-art="${i}" width="${ART_W * ZOOM}" height="${ART_H * ZOOM}" role="img" aria-label="${card.name}"></canvas>${rank >= FROM.artFoil ? `<i class="ec-foil"></i>` : ""}</div>
        <p class="ec-frame ec-type"><span>${card.type}</span><small>${tier.metal}</small></p>
        <div class="ec-frame ec-text">
          ${rules.map(r => `<p>${r}</p>`).join("")}
          <p class="enemy-card-flavor">${card.flavor}</p>
        </div>
        <dl class="enemy-card-stats">
          <div class="ec-frame atk"><dt>ATK</dt><dd>${shortStat(card.stats.attack)}</dd></div>
          <div class="ec-frame def"><dt>DEF</dt><dd>${shortStat(card.stats.defense)}</dd></div>
          <div class="ec-frame hp"><dt>HP</dt><dd>${shortStat(card.stats.hp)}</dd></div>
        </dl>
        ${progress(kills, tier)}
        <footer><span>${card.where}</span><span>${String(i + 1).padStart(3, "0")}/${String(total).padStart(3, "0")}</span></footer>
      </div></div>
      <div class="ec-sash" aria-hidden="true"><i class="ec-sash-line" style="clip-path:${SASH_LINE}"></i><i class="ec-sash-edge" style="clip-path:${SASH_EDGE}"></i><i class="ec-sash-band" style="clip-path:${SASH_BAND}"></i><b class="len-${tier.id.length}">${tier.id}</b></div>
      ${rank >= FROM.sheen ? `<i class="ec-sheen"></i>` : ""}
      ${rank >= FROM.cardFoil ? `<i class="ec-foil ec-foil-card"></i>` : ""}
      ${rank >= FROM.twinkles ? `<i class="ec-twinkles">${TWINKLES.map(([x, y, d]) => `<b style="left:${x}%;top:${y}%;animation-delay:${d}s"></b>`).join("")}</i>` : ""}
    </article></div>`;
}

/** The lab's view: every card, or one card's id to show it at every tier. */
let view = "deck", shown: "kills" | CardTierId = "kills";

const option = (value: string, label: string, selected: string) =>
  `<option value="${value}" ${value === selected ? "selected" : ""}>${label}</option>`;

/** The Enemy Cards tab: a few roster enemies as trading cards, each with the
 * board's own art, its stats where it is first met, its trait, a line of its
 * story, and the tier its species' kills have reached. The lab can show
 * them at any tier, or one card at every tier. */
export function renderEnemyCards(root: HTMLElement, kills: Readonly<Record<string, number>>, reduceMotion: boolean, back: () => void) {
  const cards = enemyCards();
  const ladder = cards.findIndex(c => c.id === view);
  const faces = ladder < 0
    ? cards.map((card, i) => {
      const k = kills[card.species] ?? 0, tier = shown === "kills" ? cardTier(k) : CARD_TIERS.find(t => t.id === shown)!;
      return { card, i, tier, kills: shown === "kills" ? k : tier.kills };
    })
    : CARD_TIERS.map(tier => ({ card: cards[ladder]!, i: ladder, tier, kills: tier.kills as number }));
  root.innerHTML = `<div class="enemy-cards${reduceMotion ? " still" : ""}">
    <p class="hint">A few enemies as trading cards. Each card's stats are the real ones, read on the floor named at its foot. Its tier rises from F to SSS as you fell more of its species.</p>
    <div class="enemy-lab-filters">
      <label>Show <select id="enemy-cards-view">${option("deck", "Every card", ladder < 0 ? "deck" : view)}${cards.map(c => option(c.id, `${c.name} at every tier`, view)).join("")}</select></label>
      <label>Tier <select id="enemy-cards-tier" ${ladder < 0 ? "" : "disabled"}>${option("kills", "From your kills", shown)}${CARD_TIERS.map(t => option(t.id, `${t.id} · ${t.metal}`, shown)).join("")}</select></label>
    </div>
    <div class="enemy-card-deck">${faces.map(f => cardHtml(f.card, f.i, cards.length, f.tier, f.kills)).join("")}</div>
  </div>`;

  // Foil follows the pointer across a card.
  for (const el of root.querySelectorAll<HTMLElement>(".enemy-card")) {
    el.onpointermove = e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
    };
  }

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
  const rerender = () => { cancelAnimationFrame(frame); renderEnemyCards(root, kills, reduceMotion, back); };
  root.querySelector<HTMLSelectElement>("#enemy-cards-view")!.onchange = e => { view = (e.target as HTMLSelectElement).value; rerender(); };
  root.querySelector<HTMLSelectElement>("#enemy-cards-tier")!.onchange = e => { shown = (e.target as HTMLSelectElement).value as typeof shown; rerender(); };
  root.onkeydown = e => {
    if (e.key === "Escape") { e.preventDefault(); cancelAnimationFrame(frame); back(); }
  };
}
