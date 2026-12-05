import { isRecord } from "../save/decode.ts";
import { random, stream } from "../random.ts";
import { decodeTimedFields, defaultTimedDrop, spotOf, type FloorSpot, type TimedDrop } from "../economy/timed-drop.ts";
import { SCARAB_MISSED_FLOORS } from "./catalog.ts";

/** A Golden Scarab lying on a floor; a Stellar Scarab (SCARAB's Stellar
 * Scarab chance) drops a Stellar Gem too when claimed. */
export type ScarabSpot = FloorSpot & { stellar?: true };

/** Golden Scarabs: a timed find (`economy/timed-drop.ts`) like the floor
 * Gem, on a cooldown of its own (15 minutes before Golden Scarab Cooldown
 * and SCARAB's Spawn Rate); claimed, each gives a boost (`boosts.ts`),
 * picked from the saved stream `rng` so a reload never picks again. One
 * appears at a time (`out`), and SCARAB's Double and Triple Chance bring
 * one or two more onto its floor (`more`), each claimed on its own. */
export type ScarabDrop = TimedDrop<ScarabSpot> & {
  /** The scarabs lying beside `out` on its floor. */
  more: ScarabSpot[];
  /** The saved stream the boosts are picked from: seeded once from
   * `stream("scarabs")`; absent before the first pick. */
  rng?: number;
};

export const defaultScarabDrop = (): ScarabDrop => ({ ...defaultTimedDrop(), more: [] });

/** A saved scarab's place, a Stellar Scarab's kind kept. */
function scarabSpotOf(raw: unknown): ScarabSpot | null {
  const spot = spotOf(raw);
  return spot && isRecord(raw) && raw.stellar === true ? { ...spot, stellar: true } : spot;
}

/** A saved ScarabDrop, field by field; anything malformed starts afresh. */
export function decodeScarabDrop(raw: unknown): ScarabDrop {
  const d = defaultScarabDrop();
  if (!isRecord(raw)) return d;
  decodeTimedFields(raw, d, SCARAB_MISSED_FLOORS);
  d.out = scarabSpotOf(raw.out);
  const out = d.out;
  // Those beside it lie on its floor, two at most.
  if (out && Array.isArray(raw.more)) d.more = raw.more.map(scarabSpotOf).filter((s): s is ScarabSpot => !!s && s.mode === out.mode && s.seed === out.seed && s.floor === out.floor).slice(0, 2);
  if (typeof raw.rng === "number" && Number.isInteger(raw.rng) && raw.rng >= 0 && raw.rng < 4294967296) d.rng = raw.rng;
  return d;
}

/** How far mulberry32's state moves each draw (`random.ts`). */
const STEP = 0x6d2b79f5;

/** The next draw in [0, 1) from the scarabs' saved stream, moving it on. */
export function scarabDraw(drop: ScarabDrop) {
  const state = drop.rng ?? Math.floor(stream("scarabs")() * 4294967296), value = random(state)();
  drop.rng = (state + STEP) >>> 0;
  return value;
}
