import { tileTransform, type FrameContext } from "../render-frame.ts";
import { drawKit } from "../../sprites/kit.ts";
import { COMBAT_MARKS } from "../../sprites/combat.ts";
import { boardFont } from "../../sprites/font.ts";
import { drawStatusOutline } from "../../sprites/status-outline.ts";

/** How long the boot shown as a snare reaches the hero takes to fade out. */
export const SNARE_BOOT_MS = 250;

/** The latest snares taken (`Game.snareShown`): when they reached the hero
 * (performance time) and how many snares it then carried. */
export type ShownSnare = { at: number; count: number } | null;

/** The Snare icon's size, and where its boot starts after the minus. */
const ICON_W = 10, ICON_H = 8, BOOT_X = 3;

/** A snare reaching the hero (enemies/ensnaring.ts), in its tile space: the
 * Snare icon (a minus sign and a boot) over its head, fading out over
 * `SNARE_BOOT_MS`. Once the hero carries two or more, the minus carries the
 * count ("-2" and the boot). Only the latest is ever drawn, so a snare taken
 * while one fades starts it over. With `raised`, it sits above the venom
 * droplet drawn at the same moment. */
export function drawSnareBoot(f: FrameContext, snare: ShownSnare, raised = false) {
  const age = snare ? f.now - snare.at : -1;
  if (!snare || age < 0 || age >= SNARE_BOOT_MS) return;
  const c = f.c, y = raised ? -14 : -4;
  c.save();
  c.setTransform(tileTransform(f, f.playerX, f.playerY));
  c.globalAlpha = 1 - age / SNARE_BOOT_MS;
  if (snare.count <= 1) {
    if (!f.look.battery) drawStatusOutline(c, COMBAT_MARKS.ensnaring, "snare", f.now, !f.look.reduceMotion, { x: 12 - ICON_W / 2, y, w: ICON_W, h: ICON_H });
    drawKit(c, COMBAT_MARKS.ensnaring, 12 - ICON_W / 2, y, ICON_W, ICON_H);
    c.restore();
    return;
  }
  const text = `-${snare.count}`, bootW = ICON_W - BOOT_X;
  c.font = boardFont(f.look.styledSprites, 8);
  c.textAlign = "right";
  c.textBaseline = "middle";
  // The count and the boot, centred together over the hero.
  const width = c.measureText(text).width + 1 + bootW, bootX = Math.round(12 - width / 2 + width - bootW);
  c.lineWidth = 2;
  c.strokeStyle = "#000";
  c.fillStyle = "#e1bb78";
  c.strokeText(text, bootX - 1, y + 4);
  c.fillText(text, bootX - 1, y + 4);
  // The icon's boot alone: the minus is clipped away, the count standing in for it.
  c.beginPath();
  c.rect(bootX, y - 1, bootW + 1, ICON_H + 2);
  c.clip();
  if (!f.look.battery) drawStatusOutline(c, COMBAT_MARKS.ensnaring, "snare", f.now, !f.look.reduceMotion, { x: bootX - BOOT_X, y, w: ICON_W, h: ICON_H });
  drawKit(c, COMBAT_MARKS.ensnaring, bootX - BOOT_X, y, ICON_W, ICON_H);
  c.restore();
}
