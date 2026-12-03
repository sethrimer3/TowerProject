import { drawPixelOutline, type OutlineSpot } from "./pixel-outline.ts";

/** The status effects whose board icons wear a coloured outline. */
export type StatusKind = "bleed" | "burn" | "poison" | "frost" | "shock" | "stun" | "snare";

/** Each status effect's colour, as RGB: its outline breathes from a lighter
 * tint of it down to a near-black shade of it. Bleed and frost have no icon
 * on the board yet; their colours wait for one. */
export const STATUS_COLORS: Record<StatusKind, readonly [number, number, number]> = {
  bleed: [226, 38, 48],
  burn: [255, 136, 24],
  poison: [86, 214, 72],
  frost: [128, 210, 255],
  shock: [255, 226, 64],
  stun: [196, 140, 255],
  snare: [214, 160, 92],
};

/** One slow breath of every status outline, in milliseconds. */
export const STATUS_PULSE_MS = 2400;
/** The breath is drawn in this many shades, so each icon's tinted outline is
 * cached rather than built every frame. */
export const STATUS_PULSE_STEPS = 16;

/** How far into the dark the outlines are at `now` (0 the light tint, 1 the
 * near-black shade): one clock for every status, so they all breathe
 * together. Without motion they hold at the light tint. */
export function statusPulse(now: number, animate: boolean) {
  if (!animate) return 0;
  const phase = (((now % STATUS_PULSE_MS) + STATUS_PULSE_MS) % STATUS_PULSE_MS) / STATUS_PULSE_MS;
  const eased = (1 - Math.cos(phase * Math.PI * 2)) / 2;
  return Math.round(eased * (STATUS_PULSE_STEPS - 1)) / (STATUS_PULSE_STEPS - 1);
}

/** A status's outline colour at `pulse` (0 to 1): from its colour mixed
 * halfway to white, to its colour at an eighth of its brightness. */
export function statusOutlineColor(kind: StatusKind, pulse: number): [number, number, number] {
  const base = STATUS_COLORS[kind];
  return base.map((v) => {
    const light = v + (255 - v) * 0.5, dark = v * 0.12;
    return Math.round(light + (dark - light) * pulse);
  }) as [number, number, number];
}

/** The one-pixel orthogonal outline round status icon `id`, in `kind`'s
 * colour at this moment of the shared breath. Call it just before drawing
 * the icon itself, at the same spot. */
export function drawStatusOutline(c: CanvasRenderingContext2D, id: string, kind: StatusKind, now: number, animate: boolean, spot: OutlineSpot = {}) {
  const color = statusOutlineColor(kind, statusPulse(now, animate));
  return drawPixelOutline(c, id, [color, color, color], spot);
}
