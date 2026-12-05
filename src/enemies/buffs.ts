import type { Enemy } from "../entities.ts";

/** An enemy's buffs: the traits that make it more than an ordinary enemy of
 * its strength (Fast, Ranged, Flying, Shielded, Armored, Assassin, Venomous,
 * Ensnaring). Aggroed is a state, not a buff, and a Shielded enemy's bubble
 * is the Shielded enemy's buff, not its neighbours'. */
const BUFFS = ["fast", "ranged", "flying", "shielded", "armored", "assassin", "venomous", "ensnaring"] as const satisfies readonly (keyof Enemy)[];

/** How many buffs `enemy` has (the RANGER card's powers read it). */
export const enemyBuffs = (enemy: Enemy) => BUFFS.reduce((n, buff) => (enemy[buff] ? n + 1 : n), 0);
