// The Forge: an idle smelter that turns each element's ore into its bar,
// the currency Equipment levels with. Orders wait in one queue; the first
// `workers` of them smelt at once, each on the wall clock from its own
// start, so time away smelts exactly what time present would have.
// Pure functions over the Equipment save, so tests drive them directly;
// the game's ForgeDesk wraps them with the clock.
import { decodeCrystalsHeld, type CrystalsHeld } from "../crystals/crystals.ts";
import { intPow } from "../exact.ts";
import { isRecord, wholeIn } from "../save/decode.ts";
import { EQUIP_MATERIAL_IDS, elementOf, type EquipMaterialId } from "./catalog.ts";
import { FORGE_CAPACITY_STEP, FURNACE_UPGRADES, autoQueueOres, furnaceCap, furnaceLevel, manaCapacity, manaOn, manaRate, type FurnaceLevels } from "./furnace.ts";

/** One smelting order: the ore it was paid in, and when it began smelting
 * (wall clock ms), absent while it waits its turn. */
export type ForgeOrder = { ore: EquipMaterialId; startedAt?: number };
/** What the save keeps of the Forge: its level, the queue, oldest first,
 * the ores whose Auto is on, the Forge Upgrades' levels, the Mana held,
 * the wall clock (ms) Mana was last counted to, once the Mana Forge
 * stands, and whether Hide Completed Upgrades is checked. */
/** `crystals`: the Mana Crystals held (crystals/crystals.ts), fractions,
 * absent while none are. `crystalsClosed`: the Mana Crystals section folded away. */
export type ForgeSave = { level: number; queue: ForgeOrder[]; auto: EquipMaterialId[]; upgrades: FurnaceLevels; mana: number; manaAt?: number; hideDone?: boolean; crystals?: CrystalsHeld };
export const defaultForge = (): ForgeSave => ({ level: 1, queue: [], auto: [], upgrades: {}, mana: 0 });

/** The Forge's highest level. Shown nowhere but as MAX once reached. */
export const FORGE_MAX_LEVEL = 40;
/** The Brass Ingots that raise the Forge from `level` to the next:
 * floor((level − 1) + 1.5^(level − 1)), or null at the highest level.
 * `intPow` keeps the price the same in every engine. */
export const forgeLevelCost = (level: number) =>
  level >= FORGE_MAX_LEVEL ? null : Math.floor(level - 1 + intPow(1.5, level - 1));

/** How the furnace works: queue slots, orders smelted at once, seconds an
 * order takes, the ore an order costs and the bars it makes, and the ores
 * whose Auto-Queue is open. */
export type ForgeStats = { slots: number; workers: number; seconds: number; ore: number; bars: number; auto: readonly EquipMaterialId[] };
export const FORGE_BASE: ForgeStats = { slots: 20, workers: 1, seconds: 600, ore: 10, bars: 1, auto: [] };
// TODO: more Forge Upgrades (faster smelting, better ratios) raise these
// too; some will need a Forge level.
/** The furnace at Forge level `level` with Forge Upgrades `upgrades`: a
 * worker for each level, a queue slot for each level of Forge Work Queue
 * Capacity, and Auto for each ore whose Ore Auto-Queue is owned. */
export const forgeStats = (level = 1, upgrades: FurnaceLevels = {}): ForgeStats => ({
  ...FORGE_BASE,
  slots: FORGE_BASE.slots + FORGE_CAPACITY_STEP * furnaceLevel(upgrades, "forgeCapacity"),
  workers: FORGE_BASE.workers + level - 1,
  auto: autoQueueOres(upgrades),
});

/** The Forge's rows, in the order the screen shows them, each element's
 * name, its bar's name and the colour its orders glow in the queue. */
export const FORGE_ORES: readonly EquipMaterialId[] = ["fire", "water", "air", "earth"];
export const ELEMENT_NAMES: Record<EquipMaterialId, string> = { fire: "Fire", water: "Water", air: "Air", earth: "Earth" };
export const BAR_NAMES: Record<EquipMaterialId, string> = { fire: "Fire Bar", water: "Water Bar", air: "Air Bar", earth: "Earth Bar" };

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

/** The ores Auto queues: on, and their Ore Auto-Queue owned. */
export const autoOres = (f: ForgeSave, stats: ForgeStats) => f.auto.filter((o) => stats.auto.includes(o));
/** Queues what Auto asks for at `at`: one order at a time for each ore whose
 * Auto is on and open, in turn, while there is room and ore. */
function autoQueue(e: ForgeHeld, at: number, stats: ForgeStats) {
  const ores = autoOres(e.forge, stats);
  for (let added = ores.length > 0; added; ) {
    added = false;
    for (const ore of ores) if (queueOrders(e, ore, 1, at, stats)) added = true;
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

/** The working places with an order smelting at `at`. */
const busyAt = (f: ForgeSave, at: number, stats: ForgeStats) =>
  f.queue.slice(0, stats.workers).filter((o) => o.startedAt !== undefined && o.startedAt <= at).length;

/** Counts the Mana the idle workers made from `f.manaAt` to `to`: each
 * whole second the wall clock ticks over, every idle worker makes
 * `manaRate`, so all of them make it together, on the second, in time away
 * as in time present, though no tick after `until` (time away past the
 * offline limit) counts. Nothing past `manaCapacity`: the rest is lost. */
function countMana(f: ForgeSave, to: number, stats: ForgeStats, until: number) {
  if (!manaOn(f.upgrades)) return;
  const from = f.manaAt ?? to;
  f.manaAt = Math.max(from, to);
  if (to <= from) return;
  const ticks = Math.floor(Math.min(to, until) / 1000) - Math.floor(Math.min(from, until) / 1000), idle = stats.workers - busyAt(f, from, stats);
  const cap = manaCapacity(stats.workers, f.upgrades);
  if (ticks > 0 && idle > 0 && f.mana < cap) f.mana = Math.min(cap, f.mana + ticks * idle * manaRate(f.upgrades));
}
/** Whether the Forge's Mana is at its capacity. */
export const manaFull = (f: ForgeSave, stats = forgeStats()) => f.mana >= manaCapacity(stats.workers, f.upgrades);

/** Completes every order whose time is up by `now`, earliest first: its
 * bars are banked, the queue moves up, and the next order starts the
 * moment the last finished (Auto filling the queue then too). The idle
 * workers' Mana is counted between them, for at most `manaMs` since it was
 * last counted (time away, by the offline limit). Returns the bars made. */
export function settleForge(e: ForgeHeld, now: number, stats = forgeStats(), manaMs = Infinity): BarsMade {
  const made: BarsMade = {}, ms = orderMs(stats), until = (e.forge.manaAt ?? now) + manaMs;
  // A working place left waiting (a save from elsewhere) starts now.
  startWaiting(e.forge, now, stats);
  autoQueue(e, now, stats);
  for (;;) {
    let next = -1;
    e.forge.queue.slice(0, stats.workers).forEach((o, i) => {
      if (o.startedAt !== undefined && o.startedAt + ms <= now && (next < 0 || o.startedAt < e.forge.queue[next].startedAt!)) next = i;
    });
    if (next < 0) break;
    const at = e.forge.queue[next].startedAt! + ms;
    countMana(e.forge, at, stats, until);
    const [done] = e.forge.queue.splice(next, 1);
    e.bars[done.ore] += stats.bars;
    made[done.ore] = (made[done.ore] ?? 0) + stats.bars;
    startWaiting(e.forge, at, stats);
    autoQueue(e, at, stats);
  }
  countMana(e.forge, now, stats, until);
  return made;
}

/** The saved Forge: its level (1 when missing or out of range), each
 * upgrade's level up to its cap, orders of known ores up to the slots, a
 * start only on an order in a working place (one missing it starts at the
 * next settle), and Auto on known ores. */
export function decodeForge(raw: unknown): ForgeSave {
  const f = defaultForge();
  if (!isRecord(raw)) return f;
  if (wholeIn(raw.level, 1, FORGE_MAX_LEVEL)) f.level = raw.level;
  // The upgrades first: Forge Work Queue Capacity sets how many orders the
  // queue keeps. A level past a lowered cap comes down to it.
  if (isRecord(raw.upgrades))
    for (const u of FURNACE_UPGRADES) {
      const level = (raw.upgrades as Record<string, unknown>)[u.id];
      if (wholeIn(level, 1, Number.MAX_SAFE_INTEGER)) f.upgrades[u.id] = Math.min(level, furnaceCap(u.id));
    }
  const stats = forgeStats(f.level, f.upgrades);
  if (Array.isArray(raw.queue))
    for (const o of raw.queue.slice(0, stats.slots)) {
      const ore = isRecord(o) ? elementOf(o.ore) : undefined;
      if (!isRecord(o) || !ore) continue;
      const working = f.queue.length < stats.workers;
      f.queue.push({ ore, ...(working && wholeIn(o.startedAt, 0, Number.MAX_SAFE_INTEGER) ? { startedAt: o.startedAt } : {}) });
    }
  if (Array.isArray(raw.auto)) f.auto = FORGE_ORES.filter((o) => (raw.auto as unknown[]).some((a) => elementOf(a) === o));
  if (typeof raw.mana === "number" && Number.isFinite(raw.mana) && raw.mana > 0) f.mana = Math.min(raw.mana, manaCapacity(stats.workers, f.upgrades));
  if (manaOn(f.upgrades) && wholeIn(raw.manaAt, 0, Number.MAX_SAFE_INTEGER)) f.manaAt = raw.manaAt;
  if (raw.hideDone === true) f.hideDone = true;
  const crystals = decodeCrystalsHeld(raw.crystals);
  if (Object.keys(crystals).length) f.crystals = crystals;
  return f;
}
