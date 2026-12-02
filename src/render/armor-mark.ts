/** An Armored enemy's mark on the Game themes' boards (enemies/armored.ts): a
 * small steel shield at the right of its tile, on a black backing, between
 * where the themes put Ranged's mark and Fast's. Every theme draws it, through
 * `contentsFrom`. Classic's baked enemies wear `COMBAT_MARKS.armored` instead. */
const PIXELS = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [1, 3], [2, 3], [3, 3], [2, 4]] as const;
const STEEL = "#b8c2bb";

/** An Assassin's mark (enemies/assassin.ts): a small red X at the bottom
 * left of its tile, on a black backing, clear of the rank chevrons above it. */
const X_PIXELS = [[0, 0], [4, 0], [0, 1], [1, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [0, 3], [1, 3], [3, 3], [4, 3], [0, 4], [4, 4]] as const;
const ASSASSIN_RED = "#d0453b";

export function assassinMark(c: CanvasRenderingContext2D, x = 2, y = 17) {
  for (const [fill, grow] of [["#0b0a0e", 1], [ASSASSIN_RED, 0]] as const) {
    c.fillStyle = fill;
    for (const [dx, dy] of X_PIXELS) c.fillRect(x + dx - grow, y + dy - grow, 1 + 2 * grow, 1 + 2 * grow);
  }
}

/** A Venomous enemy's mark (enemies/venomous.ts): a small green droplet at
 * the bottom middle of its tile, on a black backing, between the Assassin's
 * X and the Armored shield. */
const DROP_PIXELS = [[2, 0], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [1, 4], [2, 4], [3, 4]] as const;
const VENOM_GREEN = "#668348";

export function venomMark(c: CanvasRenderingContext2D, x = 10, y = 18) {
  for (const [fill, grow] of [["#0b0a0e", 1], [VENOM_GREEN, 0]] as const) {
    c.fillStyle = fill;
    for (const [dx, dy] of DROP_PIXELS) c.fillRect(x + dx - grow, y + dy - grow, 1 + 2 * grow, 1 + 2 * grow);
  }
}

/** An Ensnaring enemy's mark (enemies/ensnaring.ts): a minus and a small
 * brown boot at the left of its tile, on a black backing, between the rank
 * chevrons and the Assassin's X. */
const BOOT_PIXELS = [[-3, 3], [-2, 3], [0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4]] as const;
const SNARE_BROWN = "#80603d";

export function snareMark(c: CanvasRenderingContext2D, x = 5, y = 10) {
  for (const [fill, grow] of [["#0b0a0e", 1], [SNARE_BROWN, 0]] as const) {
    c.fillStyle = fill;
    for (const [dx, dy] of BOOT_PIXELS) c.fillRect(x + dx - grow, y + dy - grow, 1 + 2 * grow, 1 + 2 * grow);
  }
}

export function armorMark(c: CanvasRenderingContext2D, x = 18, y = 12) {
  for (const [fill, grow] of [["#0b0a0e", 1], [STEEL, 0]] as const) {
    c.fillStyle = fill;
    for (const [dx, dy] of PIXELS) c.fillRect(x + dx - grow, y + dy - grow, 1 + 2 * grow, 1 + 2 * grow);
  }
}
