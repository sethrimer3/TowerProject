import { tally, tallying } from "./counters.ts";

/** The 2D canvas calls debug mode counts each frame, on every canvas: the
 * ones that put pixels down, the state saves, and the reads and gradients
 * that cost the most. */
const COUNTED = [
  "drawImage", "fillRect", "strokeRect", "clearRect", "fill", "stroke", "fillText", "strokeText", "putImageData",
  "getImageData", "createLinearGradient", "createRadialGradient", "createPattern", "save", "restore", "clip",
] as const;
/** The calls among them that draw: their sum is the frame's draw calls. */
export const DRAWING: ReadonlySet<string> = new Set(["drawImage", "fillRect", "strokeRect", "clearRect", "fill", "stroke", "fillText", "strokeText", "putImageData"]);

let installed = false;

/** Wraps the counted canvas methods once, the first time debug mode turns
 * on, so each call tallies `canvas.<name>` while debug mode counts. Off,
 * each call costs one more function call and a test. Also counts canvases
 * given a 2D context (`canvas.contexts`), a sign of caches being remade. */
export function installCanvasProbe() {
  if (installed || typeof CanvasRenderingContext2D === "undefined") return;
  installed = true;
  const proto = CanvasRenderingContext2D.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
  for (const name of COUNTED) {
    const original = proto[name];
    if (typeof original !== "function") continue;
    const key = `canvas.${name}`;
    proto[name] = function (this: unknown, ...args: unknown[]) {
      if (tallying()) tally(key);
      return original.apply(this, args);
    };
  }
  if (typeof HTMLCanvasElement !== "undefined") {
    const canvas = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
    const getContext = canvas.getContext;
    canvas.getContext = function (this: HTMLCanvasElement & { __probed?: true }, ...args: unknown[]) {
      if (!this.__probed) { this.__probed = true; tally("canvas.contexts"); probedCanvases++; }
      return getContext.apply(this, args);
    };
  }
}

/** Canvases given a context since the probe went in. */
let probedCanvases = 0;
export const canvasesSeen = () => probedCanvases;
