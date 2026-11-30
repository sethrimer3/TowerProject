import {sprite} from "../sprites/pixel-sprite.ts";
import {ARENA_SIZE,arenaFloor,type Spot} from "./arena.ts";
import {laserCells,type UmbralState} from "./umbral.ts";
import type {TrialState} from "./trial.ts";
import {TRIAL_TILE_SIZE} from "./camera.ts";

// Drawing only (docs/agents/proving-grounds.md): the Umbral Warden's chamber
// has no light of its own. A light map of one value a tile, scaled up smooth,
// lets the hero's steps, the claimed Ember, Glimmers, the Warden, its lasers
// and its heartbeat reveal the stone; coloured glows go on top, added.

const S = TRIAL_TILE_SIZE;
/** Tiles of map beyond the 25×25 square on each side, so the view's border stays dark. */
const PAD = 10;
const G = ARENA_SIZE + PAD * 2;
export const LASER_FLASH_MS = 700;
export const LOOP_FLIGHT_MS = 1100;
export const PULSE_MS = 2600;

// Every outline step is orthogonal: no outline pixel meets another only at a corner.
const WARDEN_ART = [
  "......oooo......",
  "....oooddooo....",
  "...oovmddmvoo...",
  "...ovmhhhhmvo...",
  "..oovhhhhhhvoo..",
  "..ovmhehhehmvo..",
  "..ovmhhhhhhmvo..",
  "..ovmmhhhhmmvo..",
  ".oovmmmhhmmmvoo.",
  ".ovmmdmmmmdmmvo.",
  ".ovmdddmmdddmvo.",
  "oovmdddddddddvoo",
  "ovmdddddddddddvo",
  "ovddddddddddddvo",
  "ovdddmddddmdddvo",
  "ovddmmddddmmddvo",
  "ovdmmddddddmmdvo",
  "oddddddddddddddo",
  "oddddddddddddddo",
  "oooooooooooooooo",
] as const;
const WARDEN_COLORS = {o:"#0b0612",d:"#1c1229",m:"#2f2245",v:"#7a55b8",h:"#040107",e:"#ff3b3b"};
export const GLIMMER_ART = [
  "..ooo..",
  "..oyo..",
  "ooowooo",
  "oywwwyo",
  "ooowooo",
  "..oyo..",
  "..ooo..",
] as const;
const GLIMMER_COLORS = {o:"#7a5a12",y:"#ffd76a",w:"#fffbe0"};

/** The Warden, its eyes flaring while a laser charges. */
export function drawUmbralWarden(c: CanvasRenderingContext2D, now: number, reduceMotion: boolean, charging: boolean) {
  const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 520));
  sprite(c, WARDEN_ART, charging ? {...WARDEN_COLORS, e:"#fff0d8"} : WARDEN_COLORS, 1, 12, 12 + bob);
}
export function drawGlimmer(c: CanvasRenderingContext2D) {
  sprite(c, GLIMMER_ART, GLIMMER_COLORS, 1, 12, 12);
}

/** A number from a tile and a salt, the same every frame. */
const hash = (a: number, b: number) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const parse = (k: string): Spot => { const [x, y] = k.split(",").map(Number); return {x, y}; };

type Frame = {
  c: CanvasRenderingContext2D; s: TrialState; now: number; reduceMotion: boolean; firedAt: number;
  px: (x: number) => number; py: (y: number) => number; hero: Spot; drawHero: () => void;
};

export class UmbralView {
  private dark = document.createElement("canvas");
  private glow = document.createElement("canvas");
  private staticKey = "";
  private staticLight = new Float32Array(G * G);
  private light = new Float32Array(G * G);
  private tint = new Float32Array(G * G * 4);
  private state: TrialState | null = null;
  private loopStep = -1;
  private loopAt = -Infinity;
  constructor() {
    this.dark.width = this.dark.height = this.glow.width = this.glow.height = G;
  }

  /** Adds a light of `strength` at tile (x, y) falling to nothing `radius` tiles out. */
  private add(map: Float32Array, x: number, y: number, strength: number, radius: number) {
    const r = Math.ceil(radius), cx = x + PAD, cy = ARENA_SIZE - 1 - y + PAD;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const i = Math.round(cx + dx), j = Math.round(cy + dy);
      if (i < 0 || j < 0 || i >= G || j >= G) continue;
      const d = Math.hypot(i - cx, j - cy);
      if (d >= radius) continue;
      const v = strength * (1 - d / radius), at = j * G + i;
      map[at] = 1 - (1 - map[at]) * (1 - v);
    }
  }
  private color(x: number, y: number, r: number, g: number, b: number, a: number) {
    const i = x + PAD, j = ARENA_SIZE - 1 - y + PAD;
    if (i < 0 || j < 0 || i >= G || j >= G) return;
    const at = (j * G + i) * 4;
    this.tint[at] += r * a; this.tint[at + 1] += g * a; this.tint[at + 2] += b * a; this.tint[at + 3] = Math.min(1, this.tint[at + 3] + a);
  }

  /** What lights the chamber between turns: steps, the thread, Ember, Glimmers, the Warden, laser burns. */
  private staticMap(s: TrialState, u: UmbralState) {
    const k = `${s.steps}:${s.status}:${s.bossHp}:${s.elemental.x},${s.elemental.y}:${u.glimmers.length}:${u.trail.length}:${Object.keys(u.claimed).length}`;
    if (k === this.staticKey) return this.staticLight;
    this.staticKey = k;
    const m = this.staticLight; m.fill(0);
    for (const t of Object.keys(u.visited)) { const p = parse(t); this.add(m, p.x, p.y, 0.4, 1.7); }
    for (const p of u.trail) this.add(m, p.x, p.y, 0.55, 1.9);
    for (const t of Object.keys(u.claimed)) { const p = parse(t); this.add(m, p.x, p.y, 0.5, 1.5); }
    for (const p of u.glimmers) this.add(m, p.x, p.y, 0.55, 2.2);
    for (const [t, step] of Object.entries(u.scars)) {
      const heat = Math.max(0, 1 - (s.steps - step) / 8), p = parse(t);
      if (heat > 0) this.add(m, p.x, p.y, heat * 0.45, 1.3);
    }
    if (s.status !== "won") this.add(m, s.elemental.x, s.elemental.y, 0.42, 2.4);
    // Wall faces catch light a little more than the floor beside them.
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const x = i - PAD, y = ARENA_SIZE - 1 - (j - PAD);
      if (!arenaFloor(x, y)) m[j * G + i] = Math.min(1, m[j * G + i] * 1.25);
    }
    return m;
  }

  draw(f: Frame) {
    const {c, s, now, reduceMotion, px, py, hero} = f, u = s.umbral!;
    if (this.state !== s) { this.state = s; this.loopStep = u.lastLoop?.step ?? -1; this.loopAt = -Infinity; }
    if ((u.lastLoop?.step ?? -1) !== this.loopStep) { this.loopStep = u.lastLoop?.step ?? -1; this.loopAt = now; }
    const flash = f.firedAt > 0 && u.laser ? Math.max(0, 1 - (now - f.firedAt) / LASER_FLASH_MS) : 0;
    const loopAge = now - this.loopAt;
    const active = s.status === "active";
    // The light map: what stands, the hero's own tile, a laser's flash and the Warden's heartbeat.
    this.light.set(this.staticMap(s, u));
    this.add(this.light, hero.x, hero.y, 0.95, 3.1);
    if (u.aim && active) for (const p of laserCells(u.aim)) this.add(this.light, p.x, p.y, 0.1 + (reduceMotion ? 0 : 0.06 * Math.sin(now / 90)), 1);
    if (flash > 0 && u.laser) for (const p of laserCells(u.laser)) this.add(this.light, p.x, p.y, flash, 2.2);
    if (u.lastLoop && loopAge < LOOP_FLIGHT_MS) for (const t of u.lastLoop.outline) { const p = parse(t); this.add(this.light, p.x, p.y, 0.6 * (1 - loopAge / LOOP_FLIGHT_MS), 1.6); }
    const pulse = active && !reduceMotion ? (now % PULSE_MS) / 1800 : 2;
    if (pulse < 1) {
      const radius = pulse * 9, fade = 1 - pulse;
      for (let y = 0; y < ARENA_SIZE; y++) for (let x = 0; x < ARENA_SIZE; x++) {
        const off = Math.abs(Math.hypot(x - s.elemental.x, y - s.elemental.y) - radius);
        if (off < 0.9) this.add(this.light, x, y, 0.22 * fade * (1 - off / 0.9), 1);
      }
    }
    const d = this.dark.getContext("2d")!, img = d.createImageData(G, G);
    for (let i = 0; i < G * G; i++) {
      img.data[i * 4] = 2; img.data[i * 4 + 1] = 3; img.data[i * 4 + 2] = 8;
      img.data[i * 4 + 3] = Math.round(255 * Math.max(0, 1 - this.light[i]));
    }
    d.putImageData(img, 0, 0);
    // Coloured glows: the thread cyan, past steps blue, Ember red, the hero's tile gold.
    this.tint.fill(0);
    const ember = 0.45 + (reduceMotion ? 0 : 0.12 * Math.sin(now / 260));
    for (const t of Object.keys(u.visited)) { const p = parse(t); this.color(p.x, p.y, 70, 120, 230, 0.16); }
    for (const p of u.trail) this.color(p.x, p.y, 80, 220, 255, 0.3);
    for (const t of Object.keys(u.claimed)) { const p = parse(t); this.color(p.x, p.y, 255, 38, 52, ember); }
    for (const p of u.glimmers) this.color(p.x, p.y, 255, 205, 90, 0.4);
    if (s.status !== "won") this.color(s.elemental.x, s.elemental.y, 150, 70, 255, 0.45);
    for (const [t, step] of Object.entries(u.scars)) {
      const heat = Math.max(0, 1 - (s.steps - step) / 8), p = parse(t);
      if (heat > 0) this.color(p.x, p.y, 255, 60, 90, heat * 0.4);
    }
    this.color(s.player.x, s.player.y, 255, 200, 90, 0.6);
    const g = this.glow.getContext("2d")!, tint = g.createImageData(G, G);
    for (let i = 0; i < G * G; i++) {
      const a = this.tint[i * 4 + 3];
      if (!a) continue;
      tint.data[i * 4] = Math.min(255, this.tint[i * 4] / a); tint.data[i * 4 + 1] = Math.min(255, this.tint[i * 4 + 1] / a); tint.data[i * 4 + 2] = Math.min(255, this.tint[i * 4 + 2] / a);
      tint.data[i * 4 + 3] = Math.round(255 * a);
    }
    g.putImageData(tint, 0, 0);
    const left = px(-PAD), top = py(ARENA_SIZE - 1 + PAD);
    c.save();
    c.imageSmoothingEnabled = true;
    c.drawImage(this.dark, left, top, G * S, G * S);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.55;
    c.drawImage(this.glow, left, top, G * S, G * S);
    c.restore();
    c.imageSmoothingEnabled = false;
    const tile = (p: Spot, draw: () => void) => { c.save(); c.translate(Math.round(px(p.x)), Math.round(py(p.y))); draw(); c.restore(); };
    c.save();
    c.globalCompositeOperation = "lighter";
    // Crisp accents over the soft glow: each step's tile, the thread joining them, the Ember.
    for (const t of Object.keys(u.visited)) tile(parse(t), () => { c.fillStyle = "rgba(90,140,255,0.08)"; c.fillRect(1, 1, S - 2, S - 2); });
    for (const t of Object.keys(u.claimed)) {
      const p = parse(t);
      tile(p, () => {
        c.fillStyle = `rgba(255,46,60,${0.12 + ember * 0.16})`; c.fillRect(1, 1, S - 2, S - 2);
        c.fillStyle = "rgba(255,150,90,0.55)";
        for (let i = 0; i < 3; i++) {
          const h = hash(p.x * 31 + i, p.y * 17 + 3), lift = reduceMotion ? 0 : (now / 40 + h * 24) % 24;
          c.fillRect(2 + Math.floor(h * 19), Math.round(22 - lift * 0.8), 1, 1);
        }
      });
    }
    if (u.trail.length > 1) {
      for (const [width, color] of [[6, "rgba(60,200,255,0.18)"], [2, "rgba(170,240,255,0.85)"]] as const) {
        c.strokeStyle = color; c.lineWidth = width; c.lineJoin = "round"; c.lineCap = "round"; c.beginPath();
        u.trail.forEach((p, i) => { const x = px(p.x) + S / 2, y = py(p.y) + S / 2; if (i) c.lineTo(x, y); else c.moveTo(x, y); });
        c.lineTo(px(hero.x) + S / 2, py(hero.y) + S / 2);
        c.stroke();
      }
    }
    // The hero's tile: gold, a different colour from the thread.
    tile(s.player, () => {
      c.fillStyle = "rgba(255,196,80,0.22)"; c.fillRect(1, 1, S - 2, S - 2);
      c.fillStyle = "rgba(255,226,140,0.9)";
      c.fillRect(1, 1, S - 2, 2); c.fillRect(1, S - 3, S - 2, 2); c.fillRect(1, 3, 2, S - 6); c.fillRect(S - 3, 3, 2, S - 6);
    });
    // Laser burns cool from white-hot to a dull red seam.
    for (const [t, step] of Object.entries(u.scars)) {
      const heat = Math.max(0, 1 - (s.steps - step) / 8);
      if (heat <= 0) continue;
      const line = u.laser && u.laser.step === step ? u.laser.axis : null;
      tile(parse(t), () => {
        c.fillStyle = `rgba(255,${70 + Math.round(heat * 120)},${90 + Math.round(heat * 60)},${0.25 + heat * 0.5})`;
        if (line === "col") c.fillRect(11, 0, 2, S); else c.fillRect(0, 11, S, 2);
      });
    }
    // The heartbeat: a violet ring from the Warden that brushes the walls as it passes.
    if (pulse < 1) {
      c.strokeStyle = `rgba(160,90,255,${0.35 * (1 - pulse)})`; c.lineWidth = 2;
      c.beginPath(); c.arc(px(s.elemental.x) + S / 2, py(s.elemental.y) + S / 2, pulse * 9 * S, 0, Math.PI * 2); c.stroke();
    }
    // A loop's outline flares red as it closes.
    if (u.lastLoop && loopAge < LOOP_FLIGHT_MS) {
      const a = 1 - loopAge / LOOP_FLIGHT_MS;
      for (const t of u.lastLoop.outline) tile(parse(t), () => { c.fillStyle = u.lastLoop!.ring ? `rgba(255,214,110,${0.55 * a})` : `rgba(255,70,80,${0.55 * a})`; c.fillRect(2, 2, S - 4, 2); c.fillRect(2, S - 4, S - 4, 2); c.fillRect(2, 4, 2, S - 8); c.fillRect(S - 4, 4, 2, S - 8); });
    }
    c.restore();
    // Glimmers twinkle in their own halo.
    for (const [i, p] of u.glimmers.entries()) {
      const tw = reduceMotion ? 1 : 0.75 + 0.25 * Math.sin(now / 200 + i * 1.7);
      c.save();
      c.globalCompositeOperation = "lighter";
      const gx = px(p.x) + S / 2, gy = py(p.y) + S / 2, halo = c.createRadialGradient(gx, gy, 0, gx, gy, S);
      halo.addColorStop(0, `rgba(255,214,110,${0.45 * tw})`); halo.addColorStop(1, "rgba(255,214,110,0)");
      c.fillStyle = halo; c.fillRect(gx - S, gy - S, S * 2, S * 2);
      c.restore();
      c.save(); c.globalAlpha = tw; tile(p, () => drawGlimmer(c)); c.restore();
    }
    // The Warden: barely there, a violet aura and two red eyes.
    if (s.status !== "won") {
      const bx = px(s.elemental.x) + S / 2, by = py(s.elemental.y) + S / 2;
      c.save(); c.globalCompositeOperation = "lighter";
      const aura = c.createRadialGradient(bx, by, 0, bx, by, S * 1.6);
      aura.addColorStop(0, "rgba(140,70,255,0.35)"); aura.addColorStop(1, "rgba(140,70,255,0)");
      c.fillStyle = aura; c.fillRect(bx - S * 2, by - S * 2, S * 4, S * 4);
      c.restore();
      c.save(); c.globalAlpha = 0.92; tile(s.elemental, () => drawUmbralWarden(c, now, reduceMotion, !!u.aim && active)); c.restore();
    }
    // A charging laser: a dotted red line and the wall eyes that will fire it.
    if (u.aim && active) this.drawLine(c, u.aim, px, py, now, reduceMotion, 0);
    if (flash > 0 && u.laser) this.drawLine(c, u.laser, px, py, now, reduceMotion, flash);
    // The claimed dark streams into the hero as light.
    if (u.lastLoop && !reduceMotion && loopAge >= 0 && loopAge < LOOP_FLIGHT_MS + 500) this.drawFlight(c, u, loopAge, px, py, hero);
    f.drawHero();
  }

  private drawLine(c: CanvasRenderingContext2D, line: {axis: "row" | "col"; index: number}, px: (x: number) => number, py: (y: number) => number, now: number, reduceMotion: boolean, flash: number) {
    const cells = laserCells(line);
    if (!cells.length) return;
    const a = cells[0], b = cells[cells.length - 1];
    const x0 = px(a.x) + S / 2, y0 = py(a.y) + S / 2, x1 = px(b.x) + S / 2, y1 = py(b.y) + S / 2;
    c.save();
    c.globalCompositeOperation = "lighter";
    if (flash > 0) {
      for (const [w, color] of [[16, `rgba(255,40,70,${0.25 * flash})`], [7, `rgba(255,90,110,${0.6 * flash})`], [2, `rgba(255,240,240,${flash})`]] as const) {
        c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      }
    } else {
      const blink = reduceMotion ? 0.7 : 0.45 + 0.35 * Math.sin(now / 90);
      c.strokeStyle = `rgba(255,50,70,${blink})`; c.lineWidth = 1; c.setLineDash([3, 5]);
      c.lineDashOffset = reduceMotion ? 0 : -now / 40;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    }
    // The wall eyes at both ends.
    c.setLineDash([]);
    for (const p of [a, b]) {
      c.fillStyle = flash > 0 ? `rgba(255,230,230,${flash})` : "rgba(255,60,70,0.9)";
      const ex = Math.round(px(p.x)), ey = Math.round(py(p.y));
      if (line.axis === "row") c.fillRect(ex + 9, ey + 8, 6, 8); else c.fillRect(ex + 8, ey + 9, 8, 6);
    }
    c.restore();
  }

  private drawFlight(c: CanvasRenderingContext2D, u: UmbralState, age: number, px: (x: number) => number, py: (y: number) => number, hero: Spot) {
    const tiles = u.lastLoop!.tiles, stride = Math.max(1, Math.ceil(tiles.length / 140));
    const hx = px(hero.x) + S / 2, hy = py(hero.y) + S / 2;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < tiles.length; i += stride) {
      const p = parse(tiles[i]), h1 = hash(p.x * 7 + i, p.y * 13), h2 = hash(p.y * 5 + i, p.x * 11 + 1);
      const delay = h1 * 450, t = Math.max(0, Math.min(1, (age - delay) / (LOOP_FLIGHT_MS - 450)));
      if (t <= 0 || t >= 1) continue;
      const sx = px(p.x) + 4 + h1 * 16, sy = py(p.y) + 4 + h2 * 16;
      // A curved path: out to a seeded bend, then into the hero.
      const mx = (sx + hx) / 2 + (h2 - 0.5) * S * 4, my = (sy + hy) / 2 + (h1 - 0.5) * S * 4;
      const at = (q: number) => { const e = q * q * (3 - 2 * q), r = 1 - e; return {x: r * r * sx + 2 * r * e * mx + e * e * hx, y: r * r * sy + 2 * r * e * my + e * e * hy}; };
      const now_ = at(t), tail = at(Math.max(0, t - 0.08));
      const green = Math.round(60 + t * 160);
      c.strokeStyle = `rgba(255,${green},70,${0.5 * (1 - t * 0.5)})`; c.lineWidth = 3;
      c.beginPath(); c.moveTo(tail.x, tail.y); c.lineTo(now_.x, now_.y); c.stroke();
      c.fillStyle = `rgba(255,${green},80,0.35)`;
      c.fillRect(Math.round(now_.x) - 3, Math.round(now_.y) - 3, 6, 6);
      c.fillStyle = `rgba(255,${Math.min(255, green + 60)},${140 + Math.round(t * 80)},1)`;
      c.fillRect(Math.round(now_.x) - 1, Math.round(now_.y) - 1, 3, 3);
    }
    // Where it lands, the hero flares.
    const land = Math.max(0, Math.min(1, (age - LOOP_FLIGHT_MS * 0.6) / 600));
    if (land > 0 && land < 1) {
      const r = S * (0.6 + land), g = c.createRadialGradient(hx, hy, 0, hx, hy, r);
      g.addColorStop(0, `rgba(255,180,90,${0.5 * (1 - land)})`); g.addColorStop(1, "rgba(255,80,60,0)");
      c.fillStyle = g; c.fillRect(hx - r, hy - r, r * 2, r * 2);
    }
    c.restore();
  }
}
