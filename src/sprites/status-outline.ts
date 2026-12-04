import { drawPixelOutline, type OutlineSpot } from "./pixel-outline.ts";

/** The status effects whose board icons wear a coloured outline. */
export type StatusKind = "burn" | "poison" | "shock" | "stun" | "snare";

/** Each status effect's colour, as RGB: its outline breathes from a lighter
 * tint of it down to a near-black shade of it. */
export const STATUS_COLORS: Record<StatusKind, readonly [number, number, number]> = {
  burn: [255, 136, 24],
  poison: [86, 214, 72],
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
  // A 0.5-pixel icon's outline is half a pixel wide, fitted to its finer art.
  return drawPixelOutline(c, id, [color, color, color], { density: isHalfPixelIcon(id) ? 2 : 1, ...spot });
}

/** Each status effect's board icon (the sprite id of its 1-pixel set). */
export const STATUS_ICONS: Record<StatusKind, string> = {
  burn: "familiar-burn",
  poison: "combat-venom",
  shock: "status-shock",
  stun: "familiar-stun",
  snare: "combat-snare",
};

/** The 0.5-pixel set: each 1-pixel icon's id beside its finer twin, drawn at
 * the same size with pixels half as wide. */
export const HALF_PIXEL_STATUS_ICONS: Readonly<Record<string, string>> = {
  "familiar-burn": "familiar-burn-half",
  "familiar-stun": "familiar-stun-half",
  "status-shock": "status-shock-half",
  "combat-venom": "combat-venom-half",
  "combat-snare": "combat-snare-half",
  "combat-snare-trap": "combat-snare-trap-half",
};

let halfPixels = false;
/** Whether status icons draw from the 0.5-pixel set (the Dev setting
 * `statusHalfPixels`, applied by the renderer each frame). */
export function useHalfPixelStatusIcons(on: boolean) {
  halfPixels = on;
}
/** The sprite to draw for status icon `id`, from the set chosen. */
export const statusIcon = (id: string) => (halfPixels ? HALF_PIXEL_STATUS_ICONS[id] ?? id : id);

/** Whether `id` is one of the 0.5-pixel set's icons. */
export const isHalfPixelIcon = (id: string) => Object.values(HALF_PIXEL_STATUS_ICONS).includes(id);
/** The sprite for status icon `id` in the set chosen by `half`, whatever the
 * board's setting (the lab's own switch). */
export const statusIconIn = (id: string, half: boolean) => (half ? HALF_PIXEL_STATUS_ICONS[id] ?? id : id);
