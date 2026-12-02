import { drawKit } from "../sprites/kit.ts";
import { DESERT_SPRITES } from "../sprites/desert.ts";

/** The scene's own pixel canvas, scaled up by whole pixels to fill the screen. */
const VIEW_W = 256, VIEW_H = 144;
export const JOURNEY_FADE_MS = 500;
/** How long the caravan rolls on, from the forest's edge to the dunes. */
export const JOURNEY_MS = 6000;
/** With motion reduced, a still of the caravan in the dunes, shown this long. */
export const JOURNEY_STILL_MS = 2500;
export const JOURNEY_CAPTION = "Many days on, the trees give way to sand.";
const STRIPS = ["journey-forest", "journey-scrub", "journey-dunes"] as const;
const STRIP_W = DESERT_SPRITES["journey-forest"][0], STRIP_H = DESERT_SPRITES["journey-forest"][1];
/** How far the land scrolls: from the forest strip's start to the dunes'. */
const TRAVEL = STRIP_W * STRIPS.length - VIEW_W;

type Rgb = [number, number, number];
/** The sky's top and horizon at dusk, at night and at dawn. */
const SKY: Record<"dusk" | "night" | "dawn", [Rgb, Rgb]> = {
  dusk: [[52, 40, 78], [224, 136, 80]],
  night: [[10, 14, 30], [30, 38, 66]],
  dawn: [[92, 128, 184], [240, 200, 144]],
};
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t)) as Rgb;
/** The sky at `p` (0 to 1) through the journey: dusk, a night, then dawn. */
export function skyAt(p: number): [Rgb, Rgb] {
  const [a, b, t] = p < .3 ? [SKY.dusk, SKY.night, p / .3] : p < .6 ? [SKY.night, SKY.night, 0] : [SKY.night, SKY.dawn, (p - .6) / .4];
  return [mix(a[0], b[0], t), mix(a[1], b[1], t)];
}
/** How bright the stars are at `p`: out by dusk's end, gone by full dawn. */
export const starsAt = (p: number) => p < .2 ? 0 : p < .3 ? (p - .2) / .1 : p < .65 ? 1 : p < .8 ? (.8 - p) / .15 : 0;
/** Where the land has scrolled to at `p`, in whole scene pixels. */
export const landAt = (p: number) => Math.round(TRAVEL * p);

/** The caravan's journey from Tower I's forest to the Sunken Sands, shown
 * once, the first time the hero crosses (`Game.caravanJourney`). A side-on
 * pixel scene over the board: the land scrolls from forest to scrub to
 * dunes under the caravan while the sky turns from dusk through a starry
 * night to dawn, with one line of caption. A tap or key skips it. All
 * motion runs on the clock, never game turns; Reduce motion shows a still
 * of the caravan in the dunes. */
export class CaravanJourney {
  readonly element = document.createElement("div");
  private canvas = document.createElement("canvas");
  private frame = 0;
  private started = performance.now();
  private leaving: number | null = null;
  private skip = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); this.close(); };
  constructor(private reduceMotion: boolean, private onDone: () => void = () => {}) {
    this.element.id = "caravan-journey";
    this.canvas.width = VIEW_W; this.canvas.height = VIEW_H;
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Your hero rides with a caravan for many days, from the forest through dry scrub to the desert dunes.");
    const caption = document.createElement("p");
    caption.className = "journey-caption";
    caption.textContent = JOURNEY_CAPTION;
    this.element.append(this.canvas, caption);
    document.body.append(this.element);
    this.element.addEventListener("pointerdown", this.skip);
    window.addEventListener("keydown", this.skip, true);
    this.frame = requestAnimationFrame(this.draw);
  }
  /** Fades out and ends the scene. */
  close() {
    if (this.leaving === null) this.leaving = performance.now();
  }
  private get length() { return this.reduceMotion ? JOURNEY_STILL_MS : JOURNEY_MS; }
  private draw = (now: number) => {
    const elapsed = now - this.started;
    if (this.leaving === null && elapsed >= this.length) this.leaving = now;
    const p = this.reduceMotion ? 1 : Math.min(1, elapsed / this.length);
    const c = this.canvas.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    paintJourney(c, p, now);
    const fadeIn = Math.min(1, elapsed / JOURNEY_FADE_MS), fadeOut = this.leaving === null ? 1 : Math.max(0, 1 - (now - this.leaving) / JOURNEY_FADE_MS);
    this.element.style.opacity = String(Math.min(fadeIn, fadeOut));
    this.element.dataset.phase = this.leaving !== null ? "leaving" : p < .3 ? "dusk" : p < .6 ? "night" : "dawn";
    if (this.leaving !== null && fadeOut === 0) { this.destroy(); this.onDone(); return; }
    this.frame = requestAnimationFrame(this.draw);
  };
  destroy() {
    cancelAnimationFrame(this.frame);
    this.element.remove();
    window.removeEventListener("keydown", this.skip, true);
  }
}

let landCanvas: HTMLCanvasElement | null = null;

/** One frame of the journey at `p` (0 to 1) on the scene's own canvas. */
export function paintJourney(c: CanvasRenderingContext2D, p: number, now: number) {
  // The sky in eight flat bands, top to the horizon: pixel art, not a gradient.
  const [top, horizon] = skyAt(p), ground = VIEW_H - STRIP_H, skyline = ground + 40;
  const bands = 8, bandH = Math.ceil(skyline / bands);
  c.fillStyle = `rgb(${horizon.join(",")})`;
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < bands; i++) {
    const [r, g, b] = mix(top, horizon, i / (bands - 1));
    c.fillStyle = `rgb(${r},${g},${b})`;
    c.fillRect(0, i * bandH, VIEW_W, bandH);
  }
  const stars = starsAt(p);
  if (stars > 0) for (let i = 0; i < 38; i++) {
    const x = (i * 97 + 13) % VIEW_W, y = (i * 53 + 7) % (ground - 6);
    const twinkle = (Math.floor(now / 400) + i) % 5 === 0 ? .5 : 1;
    c.fillStyle = `rgba(255,246,220,${stars * twinkle})`;
    c.fillRect(x, y, 1, 1);
  }
  // The land scrolls left under the caravan: forest, then scrub, then dunes.
  // At night it darkens with the sky, in one flat step over its own pixels.
  const land = (landCanvas ??= document.createElement("canvas"));
  land.width = VIEW_W; land.height = STRIP_H;
  const l = land.getContext("2d")!;
  l.clearRect(0, 0, VIEW_W, STRIP_H);
  const offset = landAt(p);
  STRIPS.forEach((id, i) => {
    const x = i * STRIP_W - offset;
    if (x < VIEW_W && x + STRIP_W > 0) drawKit(l, id, x, 0, STRIP_W, STRIP_H);
  });
  const dark = p < .25 || p > .75 ? 0 : p < .35 || p > .65 ? .25 : .45;
  if (dark) {
    l.globalCompositeOperation = "source-atop";
    l.fillStyle = `rgba(8,10,24,${dark})`; l.fillRect(0, 0, VIEW_W, STRIP_H);
    l.globalCompositeOperation = "source-over";
  }
  c.drawImage(land, 0, ground);
  const [cw, ch] = DESERT_SPRITES["journey-caravan-0"];
  const rolling = p < 1 ? Math.floor(now / 180) % 2 : 0;
  drawKit(c, `journey-caravan-${rolling}`, Math.round(VIEW_W * .42 - cw / 2), VIEW_H - ch - 3, cw, ch);
}
