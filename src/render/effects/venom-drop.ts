import { tileTransform, type FrameContext } from "../render-frame.ts";
import { drawKit } from "../../sprites/kit.ts";
import { COMBAT_MARKS } from "../../sprites/combat.ts";
import { boardFont } from "../../sprites/font.ts";
import { drawStatusOutline, statusIcon } from "../../sprites/status-outline.ts";

/** How long the droplet shown as venom reaches the hero takes to fade out. */
export const VENOM_DROP_MS = 250;

/** The latest venom stacks taken (`Game.venomShown`): when they reached the
 * hero (performance time) and how many stacks it then carried. */
export type ShownVenom = { at: number; count: number } | null;

/** A venom stack reaching the hero (enemies/venomous.ts), in its tile space: a
 * small green droplet over its head that fades out over `VENOM_DROP_MS`, the
 * count of stacks beside it once there is more than one. Only the latest is
 * ever drawn, so a stack taken while one fades starts the droplet over. */
export function drawVenomDrop(f: FrameContext, venom: ShownVenom) {
  const age = venom ? f.now - venom.at : -1;
  if (!venom || age < 0 || age >= VENOM_DROP_MS) return;
  const c = f.c;
  c.save();
  c.setTransform(tileTransform(f, f.playerX, f.playerY));
  c.globalAlpha = 1 - age / VENOM_DROP_MS;
  const x = venom.count > 1 ? 6 : 8.5, y = -5;
  const icon = statusIcon(COMBAT_MARKS.venomous);
  if (!f.look.battery) drawStatusOutline(c, icon, "poison", f.now, !f.look.reduceMotion, { x, y, w: 7, h: 9 });
  drawKit(c, icon, x, y, 7, 9);
  if (venom.count > 1) {
    c.font = boardFont(f.look.styledSprites, 8);
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.lineWidth = 2;
    c.strokeStyle = "#000";
    c.fillStyle = "#9fd17a";
    const text = `${venom.count}`;
    c.strokeText(text, x + 8, y + 5);
    c.fillText(text, x + 8, y + 5);
  }
  c.restore();
}
