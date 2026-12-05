import { kitImage } from "./kit.ts";

export const BLACKSMITH_FIRE_MS = 170;
export const BLACKSMITH_WIND_MS = 7200;
export const BLACKSMITH_SMOKE_MS = 7800;

/** Where the forge's fire shows in the Blacksmith's window, in its 48-pixel art. */
const FIRE = { x: 24, y: 29, size: 6 } as const;

/** The forge's fire alone, as `drawBlacksmithMotion` draws it (at night,
 * lit again over the dark with a warm glow round the window). */
export function drawBlacksmithFire(c: CanvasRenderingContext2D, x: number, y: number, now: number, animate: boolean) {
  const fire = kitImage("blacksmith-fire");
  c.save();
  c.translate(x, y);
  c.scale(1.5, 1.5);
  const cx = FIRE.x + FIRE.size / 2, cy = FIRE.y + FIRE.size / 2;
  c.globalCompositeOperation = "lighter";
  const glow = c.createRadialGradient(cx, cy, 0, cx, cy, 16);
  glow.addColorStop(0, "rgba(255,170,70,0.5)");
  glow.addColorStop(0.45, "rgba(255,120,40,0.18)");
  glow.addColorStop(1, "rgba(255,110,30,0)");
  c.fillStyle = glow;
  c.fillRect(cx - 16, cy - 16, 32, 32);
  c.globalCompositeOperation = "source-over";
  if (fire) {
    c.imageSmoothingEnabled = false;
    const frame = animate ? Math.floor(now / BLACKSMITH_FIRE_MS) % 4 : 0;
    c.drawImage(fire, frame * FIRE.size, 0, FIRE.size, FIRE.size, FIRE.x, FIRE.y, FIRE.size, FIRE.size);
  }
  c.restore();
}

/** Draw only native texels: the sign's top stays hung while lower rows sway. */
export function drawBlacksmithMotion(c: CanvasRenderingContext2D, x: number, y: number, now: number) {
  const base = kitImage("blacksmith-base"), sign = kitImage("blacksmith-sign");
  const fire = kitImage("blacksmith-fire"), smoke = kitImage("blacksmith-smoke");
  if (!base || !sign || !fire || !smoke) return false;
  c.save();
  c.translate(x, y);
  c.scale(1.5, 1.5);
  c.imageSmoothingEnabled = false;
  const alpha = c.globalAlpha;
  // Three staggered puffs rise from the chimney and disappear into the air.
  for (let i = 0; i < 3; i++) {
    const t = ((now + i * BLACKSMITH_SMOKE_MS / 3) % BLACKSMITH_SMOKE_MS) / BLACKSMITH_SMOKE_MS;
    const frame = Math.min(3, Math.floor(t * 4));
    c.globalAlpha = alpha * .065 * Math.sin(t * Math.PI);
    c.drawImage(smoke, frame * 16, 0, 16, 12,
      24 + Math.round(t * 7 + Math.sin(t * Math.PI) * 2), 1 - Math.round(t * 18), 16, 12);
  }
  c.globalAlpha = alpha;
  c.drawImage(base, 0, 0, 48, 48);
  const frame = Math.floor(now / BLACKSMITH_FIRE_MS) % 4;
  c.drawImage(fire, frame * FIRE.size, 0, FIRE.size, FIRE.size, FIRE.x, FIRE.y, FIRE.size, FIRE.size);
  const wind = Math.sin(now / BLACKSMITH_WIND_MS * Math.PI * 2) * 1.5;
  for (let row = 0; row < 13; row++) {
    const offset = Math.round(wind * row / 12);
    c.drawImage(sign, 1, row + 1, 11, 1, 33 + offset, 20 + row, 11, 1);
  }
  c.restore();
  return true;
}
