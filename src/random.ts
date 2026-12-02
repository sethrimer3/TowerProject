/** A seeded random stream (mulberry32): each call returns the next number
 * in [0, 1). The same seed always gives the same stream, which is what
 * makes worlds, decor and replays deterministic. */
export function random(seed: number) {
  let n = seed >>> 0;
  return () => {
    n += 0x6d2b79f5;
    let t = n;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How far mulberry32's state moves each draw: the stream's `n`th number
 * is the first of the stream started `n` steps on. */
const STREAM_STEP = 0x6d2b79f5;
/** The number after the first `n` of the stream `random(seed)`, drawn
 * without the ones before it, so a run can keep just a count of its draws. */
export const drawAt = (seed: number, n: number) => random((seed + Math.imul(n, STREAM_STEP)) >>> 0)();

/** A fixed number in [0, 1) for tile (x, y) under `seed`, with no stream
 * to consume. */
export function tileRandom(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** The game's independent random streams, one per purpose, so drawing from
 * one never shifts another: `game` for what decides play outside the world
 * itself (new run seeds, enemy drops, treasure loot), `effects` for what
 * only shows (particles and the like), `badges` for the card badges
 * a Gem purchase draws (seeding the stream saved with the profile, which
 * draws carry on from: cards/badges.ts), `equipment` for Gem equipment pulls
 * (seeding their saved stream the same way: equipment/acquire.ts), `missions` for
 * the daily missions given (seeding theirs: game/mission-desk.ts), `events`
 * for the missions the Events' stand-in draws (game/event-desk.ts), `gemBank`
 * for the GEM card's half bank slot, rolled each time the bank is claimed (game/gem-finder.ts), `arcana` for the seed of the Arcana choices' saved stream (arcana/arcana.ts), `champion` for Champion Status's chances (the Daily Training Points' multiplier, the ad Gem button's jackpot: shop/champion.ts), `gifts` for the seed of the gifts' saved stream (economy/gifts.ts), `scarabs` for the seed of the Golden Scarabs' saved stream, which picks their boosts (boosts/scarabs.ts), `catacombs` for the seed of the Catacombs' saved spawn stream, and `catacombDrops`, `catacombCrits`, `crosshairs` and `potions` for the seeds of their saved drop, MCrit, crosshair and potion streams (catacombs/state.ts), and `snares` for whether each Ensnaring enemy's hit snares the hero (`Game.ensnare`, enemies/ensnaring.ts). Worlds don't use these: each board
 * is a pure function of its run seed (`random`, `tileRandom`). A new purpose,
 * such as a chance-based effect or a minigame, gets its own name here. */
export type StreamName = "game" | "effects" | "badges" | "equipment" | "missions" | "events" | "gemBank" | "arcana" | "champion" | "gifts" | "scarabs" | "catacombs" | "catacombDrops" | "catacombCrits" | "crosshairs" | "potions" | "snares";
const STREAMS: StreamName[] = ["game", "effects", "badges", "equipment", "missions", "events", "gemBank", "arcana", "champion", "gifts", "scarabs", "catacombs", "catacombDrops", "catacombCrits", "crosshairs", "potions", "snares"];
let streams = seeded(startSeed("game"));

/** The start-up seed of the named set of streams: the one a test pinned
 * (`globalThis.__pinnedSeeds`), so no seed depends on which module happened
 * to draw first, or else a fresh one from Math.random. */
function startSeed(name: string) {
  return (globalThis as { __pinnedSeeds?: Record<string, number> }).__pinnedSeeds?.[name] ?? Math.floor(Math.random() * 4294967296);
}

/** Every stream started afresh from one seed: each stream's own seed comes
 * from it and the stream's place in the list, never from another's use. */
function seeded(seed: number) {
  return Object.fromEntries(STREAMS.map((name, i) => [name, random(seed ^ Math.imul(i + 1, 0x9e3779b9))])) as Record<StreamName, () => number>;
}

/** Draws from the named stream as it stands at each draw. */
export const stream = (name: StreamName) => () => streams[name]();

/** Runs `body` with the named stream replaced by `rng` (tests), then
 * restores it. */
export function withStream<T>(name: StreamName, rng: () => number, body: () => T): T {
  const saved = streams[name];
  streams = { ...streams, [name]: rng };
  try { return body(); } finally { streams = { ...streams, [name]: saved }; }
}
