import { drawKit } from "../../sprites/kit.ts";
import { tileTransform, type FrameContext } from "../render-frame.ts";
import { drawGemSparkle, drawTwinkles } from "./gem-art.ts";

/** The Golden Scarab's sprite (`tools/prepare-scarab-sprites.mjs`). */
export const SCARAB_SPRITE = "scarab";

/** The Golden Scarab lying at (x, y): the kit's brass beetle on a soft
 * golden glow that breathes, bobbing gently over its tile like a Gem
 * (held still with motion reduced); a plain golden oval until the sprite
 * has loaded. Drawn at its native 24-pixel tile size. A Stellar Scarab
 * (`stellar`) glows starlight blue, twinkling round like a Stellar Gem. */
export function drawScarab(f: FrameContext, x: number, y: number, stellar = false) {
  const still = f.look.reduceMotion, c = f.c, breath = still ? 0.5 : 0.5 + 0.5 * Math.sin(f.now / 520);
  c.save();
  c.setTransform(tileTransform(f, x, y));
  if (!still) c.translate(0, Math.round(Math.sin(f.now / 450 + 1)));
  const glow = c.createRadialGradient(12, 12, 0, 12, 12, 13);
  const tint = stellar ? "170, 210, 255" : "255, 214, 110";
  glow.addColorStop(0, `rgba(${tint}, ${0.35 + 0.25 * breath})`);
  glow.addColorStop(1, `rgba(${tint}, 0)`);
  c.fillStyle = glow;
  c.fillRect(-2, -2, 28, 28);
  if (!drawKit(c, SCARAB_SPRITE)) {
    c.fillStyle = "#e1bb78";
    c.beginPath();
    c.ellipse(12, 13, 6, 7, 0, 0, Math.PI * 2);
    c.fill();
  }
  if (stellar) drawTwinkles(c, f.now, still);
  c.restore();
}

/** The sparkle a claimed scarab vanishes in, `age` ms after: a golden Gem's. */
export const drawScarabSparkle = (f: FrameContext, x: number, y: number, age: number) => drawGemSparkle(f, x, y, age, "golden");
