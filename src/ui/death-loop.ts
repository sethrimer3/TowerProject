import { play } from '../sound.ts';
import { infinityPixels, infinityPixelAt, infinityPixelLight, traceInfinityTrail, type InfinityPixel, type PixelPoint } from './infinity-pixels.ts';
import { kitImage } from '../sprites/kit.ts';

export const DEATH_LOOP = { width: 96, height: 40, columns: 8, frames: 48, fadeIn: 450, lead: 180, draw: 1700, hold: 360, burst: 260, pull: 900, fade: 1160 } as const;

/** Trace, hold, scatter, then absorb into the hero as the world appears. */
export function deathLoopFrame(elapsed: number, reduced = false) {
  const fadeIn = reduced ? 80 : DEATH_LOOP.fadeIn;
  const start = fadeIn + (reduced ? 0 : DEATH_LOOP.lead);
  const drawn = reduced ? 0 : DEATH_LOOP.draw;
  const revealAt = start + drawn + (reduced ? 240 : DEATH_LOOP.hold);
  const burst = reduced ? 0 : DEATH_LOOP.burst;
  const fade = reduced ? 160 : DEATH_LOOP.fade;
  const burstProgress = Math.max(0, Math.min(1, (elapsed - revealAt) / (burst || 1)));
  const pullProgress = Math.max(0, Math.min(1, (elapsed - revealAt - burst) / (reduced ? fade : DEATH_LOOP.pull)));
  const progress = reduced ? 1 : Math.max(0, Math.min(1, (elapsed - start) / drawn));
  return {
    frame: elapsed < start ? 0 : Math.floor(progress * (DEATH_LOOP.frames - 1)),
    phase: elapsed < fadeIn ? 'fade-in' : elapsed < start ? 'black' : elapsed < start + drawn ? 'drawing' : elapsed < revealAt ? 'hold' : !reduced && elapsed < revealAt + burst ? 'burst' : 'absorb',
    /** The symbol is complete and still (the hold): the return is committed
     * now, under full black with nothing moving, so the forest's first,
     * costly frames are drawn before anything can be seen to stutter. */
    settled: elapsed >= start + drawn,
    reveal: elapsed >= revealAt,
    burst: burstProgress,
    pull: pullProgress,
    opacity: elapsed < fadeIn ? Math.max(0, elapsed / fadeIn) : 1 - pullProgress,
    done: elapsed >= revealAt + fade,
  };
}

/** Draws frame `frame` of the infinity trace on a 96×40 canvas; false while
 * its art is not yet loaded. */
export function drawLoopFrame(ctx: CanvasRenderingContext2D, frame: number) {
  ctx.clearRect(0, 0, DEATH_LOOP.width, DEATH_LOOP.height);
  ctx.imageSmoothingEnabled = false;
  const image = kitImage('death-infinity');
  if (!image) return false;
  ctx.drawImage(image, frame % DEATH_LOOP.columns * DEATH_LOOP.width, Math.floor(frame / DEATH_LOOP.columns) * DEATH_LOOP.height, DEATH_LOOP.width, DEATH_LOOP.height, 0, 0, DEATH_LOOP.width, DEATH_LOOP.height);
  return true;
}

const playing = new WeakSet<HTMLDialogElement>();

/** Use the shared modal so gameplay, keyboard input and automation wait too.
 * The return is committed once, under black, before the new world fades in. */
export function playDeathLoop(modal: HTMLDialogElement, reduced: boolean, returnToWorld: () => void, destination?: () => PixelPoint) {
  if (playing.has(modal)) return;
  playing.add(modal);
  play('timeLoop');
  const content = modal.innerHTML;
  const attributes = ['class', 'style', 'aria-label', 'aria-labelledby'].map(name => [name, modal.getAttribute(name)] as const);
  const previousFocus = document.activeElement as HTMLElement | null;
  modal.classList.add('death-loop');
  modal.style.opacity = '0';
  modal.setAttribute('aria-label', 'The loop begins again');
  modal.removeAttribute('aria-labelledby');
  modal.innerHTML = `<div class="death-loop-curtain" aria-hidden="true"></div><canvas class="death-loop-symbol" width="96" height="40" role="img" aria-label="A pale infinity symbol draws itself. The loop begins again."></canvas><canvas class="death-loop-pixels" aria-hidden="true"></canvas>`;
  const canvas = modal.querySelector<HTMLCanvasElement>('.death-loop-symbol')!, ctx = canvas.getContext('2d');
  const curtain = modal.querySelector<HTMLElement>('.death-loop-curtain')!;
  const cloud = modal.querySelector<HTMLCanvasElement>('.death-loop-pixels')!, cloudCtx = cloud.getContext('2d');
  let pixels: InfinityPixel[] | null = null;
  /** Where the symbol sits on the cloud, measured once as the hold begins. */
  let layout: { box: DOMRect; origin: PixelPoint; scale: number } | null = null;
  let raf = 0, returned = false, closed = false, shownPhase = '', shownFrame = -1;
  const begin = performance.now();
  const reveal = () => { if (!returned) { returned = true; returnToWorld(); } };
  /** Everything costly, done once while the complete symbol holds still on
   * black: reading its texels back, sizing the full-screen cloud, measuring,
   * and returning to the world (whose first frames build its caches). */
  const settle = () => {
    if (ctx && cloudCtx && !reduced && !pixels) {
      pixels = infinityPixels(ctx.getImageData(0, 0, DEATH_LOOP.width, DEATH_LOOP.height).data, DEATH_LOOP.width);
      const box = modal.getBoundingClientRect(), symbol = canvas.getBoundingClientRect();
      const width = Math.round(box.width), height = Math.round(box.height);
      if (cloud.width !== width || cloud.height !== height) { cloud.width = width; cloud.height = height; }
      layout = { box, origin: { x: symbol.left - box.left, y: symbol.top - box.top }, scale: symbol.width / DEATH_LOOP.width };
      cloud.dataset.particles = String(pixels.length);
    }
    reveal();
  };
  const finish = () => {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    try { reveal(); } finally {
      modal.removeEventListener('cancel', skip);
      modal.removeEventListener('pointerdown', skip);
      modal.removeEventListener('keydown', key);
      modal.removeEventListener('close', onClose);
      if (modal.open) modal.close();
      modal.innerHTML = content;
      for (const [name, value] of attributes) if (value === null) modal.removeAttribute(name); else modal.setAttribute(name, value);
      delete modal.dataset.deathLoopPhase;
      playing.delete(modal);
      if (previousFocus?.isConnected && previousFocus.getClientRects().length) previousFocus.focus({ preventScroll: true });
    }
  };
  // A queued close from the preceding summary can arrive after this modal reopens.
  function onClose() { if (!modal.open) finish(); }
  function skip(event: Event) { event.preventDefault(); event.stopPropagation(); finish(); }
  function key(event: KeyboardEvent) { if (event.key === 'Enter' || event.key === ' ') skip(event); }
  modal.addEventListener('cancel', skip);
  modal.addEventListener('pointerdown', skip);
  modal.addEventListener('keydown', key);
  modal.addEventListener('close', onClose);
  modal.showModal();
  const draw = (now: number) => {
    if (closed) return;
    const state = deathLoopFrame(now - begin, reduced);
    // Attributes change only when their value does, so a frame restyles nothing it needn't.
    if (state.phase !== shownPhase) modal.dataset.deathLoopPhase = shownPhase = state.phase;
    if (state.frame !== shownFrame) canvas.dataset.frame = String(state.frame);
    // The symbol redraws only when its frame changes (or its art was not yet loaded).
    if (ctx && !pixels && state.frame !== shownFrame && drawLoopFrame(ctx, state.frame)) shownFrame = state.frame;
    if (state.settled && !returned) settle();
    if (state.reveal) {
      if (pixels && layout && cloudCtx) {
        // Read the hero's place before this frame writes any style, so it costs no forced restyle.
        const { box, origin, scale } = layout;
        const at = destination?.() ?? boardMiddle(box);
        drawCloud(cloudCtx, cloud, pixels, origin, scale, { x: at.x - box.left, y: at.y - box.top }, now - begin, state);
        canvas.style.visibility = 'hidden';
      } else if (reduced) canvas.style.opacity = String(state.opacity);
      modal.style.opacity = '1';
      curtain.style.opacity = String(state.opacity);
    } else {
      modal.style.opacity = String(state.opacity);
      curtain.style.opacity = '1';
    }
    if (state.done || !ctx) finish();
    else raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
}

/** The middle of the board, or of `box` without one: where the pixels go
 * when no hero point is given. */
function boardMiddle(box: DOMRect): PixelPoint {
  const board = document.getElementById('world')?.getBoundingClientRect();
  return board ? { x: board.left + board.width / 2, y: board.top + board.height / 2 } : { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** How finely a pixel's fade is stepped, so pixels at one step share a fill. */
const ALPHA_STEPS = 32;

/** The scattered pixels' frame on the full-screen cloud: each pixel's trail,
 * its two square halos and its head. Every rect of one layer and one fade
 * step goes into a single path filled once, so a frame is a few dozen fills
 * rather than tens of thousands of separately drawn rects (what made the
 * forest's return stutter on phones); heads draw over every trail and halo. */
function drawCloud(c: CanvasRenderingContext2D, cloud: HTMLCanvasElement, pixels: readonly InfinityPixel[], origin: PixelPoint, scale: number,
  target: PixelPoint, elapsed: number, state: ReturnType<typeof deathLoopFrame>) {
  cloud.dataset.targetX = String(target.x); cloud.dataset.targetY = String(target.y);
  c.clearRect(0, 0, cloud.width, cloud.height);
  const light = infinityPixelLight(state.pull), trailWidth = Math.max(1, Math.round(scale / 3));
  const history = [48, 32, 16].map(ago => deathLoopFrame(elapsed - ago));
  // Layers in drawing order: the three trail segments, oldest first, the two halos, the head.
  const layers = [0.14, 0.28, 0.42, light.glow * 0.12, light.glow * 0.25, 1];
  const paths = layers.map(() => new Array<Path2D | undefined>(ALPHA_STEPS + 1));
  const pathOf = (layer: number, step: number) => paths[layer][step] ??= new Path2D();
  for (const pixel of pixels) {
    const point = infinityPixelAt(pixel, origin, scale, target, state.burst, state.pull);
    const step = Math.round(point.alpha * ALPHA_STEPS);
    if (!step) continue;
    const trail = history.map(past => infinityPixelAt(pixel, origin, scale, target, past.burst, past.pull));
    // The fading tail follows the same curved path, trailing 48ms behind the head.
    for (let i = 0; i < trail.length; i++) traceInfinityTrail(pathOf(i, step), [trail[i], trail[i + 1] ?? point], trailWidth);
    if (light.glow > 0) {
      pathOf(3, step).rect(Math.round(point.x - scale * 1.5), Math.round(point.y - scale * 1.5), scale * 3, scale * 3);
      pathOf(4, step).rect(Math.round(point.x - scale), Math.round(point.y - scale), scale * 2, scale * 2);
    }
    pathOf(5, step).rect(Math.round(point.x - scale / 2), Math.round(point.y - scale / 2), scale, scale);
  }
  c.fillStyle = light.color;
  for (let layer = 0; layer < layers.length; layer++) for (let step = 1; step <= ALPHA_STEPS; step++) {
    const path = paths[layer][step];
    if (!path) continue;
    c.globalAlpha = step / ALPHA_STEPS * layers[layer];
    c.fill(path);
  }
  c.globalAlpha = 1;
}
