// The Forge: an idle smelter that turns each element's ore into its bar,
// the currency Equipment levels with. Orders wait in one queue; the first
// `workers` of them smelt at once, each on the wall clock from its own
// start, so time away smelts exactly what time present would have.
// Pure functions over the Equipment save, so tests drive them directly;
// the game's ForgeDesk wraps them with the clock.
import { intPow } from "../exact.ts";
import { isRecord, wholeIn } from "../save/decode.ts";
import { EQUIP_MATERIAL_IDS, type EquipMaterialId } from "./catalog.ts";

/** One smelting order: the ore it was paid in, and when it began smelting
 * (wall clock ms), absent while it waits its turn. */
export type ForgeOrder = { ore: EquipMaterialId; startedAt?: number };
/** What the save keeps of the Forge: its level, the queue, oldest first,
 * and the ores whose Auto is on. */
export type ForgeSave = { level: number; queue: ForgeOrder[]; auto: EquipMaterialId[] };
export const defaultForge = (): ForgeSave => ({ level: 1, queue: [], auto: [] });

/** The Forge's highest level. Shown nowhere but as MAX once reached. */
export const FORGE_MAX_LEVEL = 40;
/** The Brass Ingots that raise the Forge from `level` to the next:
 * floor((level − 1) + 1.5^(level − 1)), or null at the highest level.
 * `intPow` keeps the price the same in every engine. */
export const forgeLevelCost = (level: number) =>
  level >= FORGE_MAX_LEVEL ? null : Math.floor(level - 1 + intPow(1.5, level - 1));

/** How the furnace works: queue slots, orders smelted at once, seconds an
 * order takes, the ore an order costs and the bars it makes, and whether
 * Auto-queue is open. */
export type ForgeStats = { slots: number; workers: number; seconds: number; ore: number; bars: number; auto: boolean };
export const FORGE_BASE: ForgeStats = { slots: 20, workers: 1, seconds: 600, ore: 10, bars: 1, auto: false };
// TODO: the furnace upgrades (more slots, faster smelting, better ratios,
// Auto-queue) raise these too; some will need a Forge level.
/** The furnace at Forge level `level`: a worker for each level. */
export const forgeStats = (level = 1): ForgeStats => ({ ...FORGE_BASE, workers: FORGE_BASE.workers + level - 1 });

/** The Forge's rows, in the order the screen shows them, each element's
 * name, its bar's name and the colour its orders glow in the queue. */
export const FORGE_ORES: readonly EquipMaterialId[] = ["whetstone", "hobnails", "padding", "rivets"];
export const ELEMENT_NAMES: Record<EquipMaterialId, string> = { whetstone: "Fire", hobnails: "Water", padding: "Air", rivets: "Earth" };
export const BAR_NAMES: Record<EquipMaterialId, string> = { whetstone: "Fire Bar", hobnails: "Water Bar", padding: "Air Bar", rivets: "Earth Bar" };

/** What the Forge needs of the Equipment save. */
export type ForgeHeld = { materials: Record<EquipMaterialId, number>; bars: Record<EquipMaterialId, number>; forge: ForgeSave };
/** Bars made, by ore. */
export type BarsMade = Partial<Record<EquipMaterialId, number>>;

const orderMs = (stats: ForgeStats) => stats.seconds * 1000;
/** The orders of `ore` in the queue. */
export const queuedOf = (f: ForgeSave, ore: EquipMaterialId) => f.queue.filter((o) => o.ore === ore).length;
/** Whether one more order of `ore` can be queued now: a free slot and its ore. */
export const canQueue = (e: ForgeHeld, ore: EquipMaterialId, stats = forgeStats()) =>
  e.forge.queue.length < stats.slots && e.materials[ore] >= stats.ore;
/** How many more orders of `ore` could be queued now. */
export const queueRoom = (e: ForgeHeld, ore: EquipMaterialId, stats = forgeStats()) =>
  Math.max(0, Math.min(stats.slots - e.forge.queue.length, Math.floor(e.materials[ore] / stats.ore)));

/** Starts every order in a working place that is still waiting, at `at`. */
function startWaiting(f: ForgeSave, at: number, stats: ForgeStats) {
  for (const order of f.queue.slice(0, stats.workers)) order.startedAt ??= at;
}

/** Queues up to `count` orders of `ore` at `now`, paying each one's ore at
 * once; an idle furnace starts on it then. Returns the orders queued. */
export function queueOrders(e: ForgeHeld, ore: EquipMaterialId, count: number, now: number, stats = forgeStats()) {
  const n = Math.min(count, queueRoom(e, ore, stats));
  for (let i = 0; i < n; i++) {
    e.materials[ore] -= stats.ore;
    e.forge.queue.push({ ore });
  }
  startWaiting(e.forge, now, stats);
  return n;
}

/** Turns Auto on or off for `ore`. */
export function setAuto(f: ForgeSave, ore: EquipMaterialId, on: boolean) {
  f.auto = FORGE_ORES.filter((o) => (o === ore ? on : f.auto.includes(o)));
}

/** Queues what Auto asks for at `at`: one order at a time for each ore whose
 * Auto is on, in turn, while there is room and ore. Nothing while Auto-queue
 * is closed. */
function autoQueue(e: ForgeHeld, at: number, stats: ForgeStats) {
  if (!stats.auto) return;
  for (let added = true; added; ) {
    added = false;
    for (const ore of e.forge.auto) if (queueOrders(e, ore, 1, at, stats)) added = true;
  }
}

/** How far the order in working place `i` has smelted at `now` (0 to 1),
 * or null when the place is idle. */
export function progressOf(f: ForgeSave, i: number, now: number, stats = forgeStats()) {
  const order = f.queue[i];
  if (i >= stats.workers || order?.startedAt === undefined) return null;
  return Math.min(1, Math.max(0, (now - order.startedAt) / orderMs(stats)));
}
/** The ms left on the order in working place `i` at `now`, or null when idle. */
export function msLeft(f: ForgeSave, i: number, now: number, stats = forgeStats()) {
  const order = f.queue[i];
  if (i >= stats.workers || order?.startedAt === undefined) return null;
  return Math.max(0, order.startedAt + orderMs(stats) - now);
}

/** Completes every order whose time is up by `now`, earliest first: its
 * bars are banked, the queue moves up, and the next order starts the
 * moment the last finished (Auto filling the queue then too). Returns the
 * bars made. */
export function settleForge(e: ForgeHeld, now: number, stats = forgeStats()): BarsMade {
  const made: BarsMade = {}, ms = orderMs(stats);
  // A working place left waiting (a save from elsewhere) starts now.
  startWaiting(e.forge, now, stats);
  autoQueue(e, now, stats);
  for (;;) {
    let next = -1;
    e.forge.queue.slice(0, stats.workers).forEach((o, i) => {
      if (o.startedAt !== undefined && o.startedAt + ms <= now && (next < 0 || o.startedAt < e.forge.queue[next].startedAt!)) next = i;
    });
    if (next < 0) break;
    const [done] = e.forge.queue.splice(next, 1), at = done.startedAt! + ms;
    e.bars[done.ore] += stats.bars;
    made[done.ore] = (made[done.ore] ?? 0) + stats.bars;
    startWaiting(e.forge, at, stats);
    autoQueue(e, at, stats);
  }
  return made;
}

/** The saved Forge: its level (1 when missing or out of range), orders of
 * known ores up to the slots, a start only on an order in a working place
 * (one missing it starts at the next settle), and Auto on known ores. */
export function decodeForge(raw: unknown): ForgeSave {
  const f = defaultForge();
  if (!isRecord(raw)) return f;
  if (wholeIn(raw.level, 1, FORGE_MAX_LEVEL)) f.level = raw.level;
  const stats = forgeStats(f.level);
  const ore = (v: unknown): v is EquipMaterialId => EQUIP_MATERIAL_IDS.includes(v as EquipMaterialId);
  if (Array.isArray(raw.queue))
    for (const o of raw.queue.slice(0, stats.slots)) {
      if (!isRecord(o) || !ore(o.ore)) continue;
      const working = f.queue.length < stats.workers;
      f.queue.push({ ore: o.ore, ...(working && wholeIn(o.startedAt, 0, Number.MAX_SAFE_INTEGER) ? { startedAt: o.startedAt } : {}) });
    }
  if (Array.isArray(raw.auto)) f.auto = FORGE_ORES.filter((o) => (raw.auto as unknown[]).includes(o));
  return f;
}
