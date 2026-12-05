import { VIEWPORT_TILES } from "../config.ts";
import type { Board } from "../board.ts";
import type { Mode } from "../entities.ts";
import type { Run } from "../runs.ts";
import { MODES } from "../modes.ts";
import { random } from "../random.ts";
import { gemSpot } from "../economy/gems.ts";
import { collectedDrop, isNewFloor, reachTimedFloor, spotOn, type FloorAt } from "../economy/timed-drop.ts";
import { SCARAB_MISSED_FLOORS, type BoostId } from "../boosts/catalog.ts";
import { scarabDraw, type ScarabSpot } from "../boosts/scarabs.ts";
import { addBoost, boostDuration, boostStrength, rollBoost, scarabCooldown } from "../boosts/boosts.ts";
import { repaceResearch, researchPace } from "../progression/archives.ts";
import type { GainArt, GameCue } from "../shown.ts";
import type { CardId } from "../cards/cards.ts";
import { scarabCardBonus } from "../cards/scarab-card.ts";
import type { GemKind } from "../economy/gems.ts";
import { EQUIP_MATERIAL_IDS, EQUIP_MATERIALS, type EquipMaterialId } from "../equipment/catalog.ts";
import { BAR_NAMES } from "../equipment/forge.ts";
import type { DeskHost } from "./desk.ts";

/** What the scarab finder reads from the game: the board the hero stands
 * on, the Gems lying on it (a scarab never shares their tiles), and what
 * to tell when a boost starts. */
export interface ScarabHost extends DeskHost {
  readonly mode: Mode;
  readonly run: Run;
  readonly world: Board;
  /** Inside a run the hero is still standing in. */
  readonly playing: boolean;
  /** The tiles the Gems on the board lie on. */
  readonly gemTiles: readonly { x: number; y: number }[];
  /** The cards the run's hands hold: SCARAB gains its XP from each scarab while held. */
  readonly held: readonly CardId[];
  /** Pays a Stellar Scarab's Stellar Gem, as one found on the floor. */
  readonly gemFinder: { award(kind: GemKind, x: number, y: number): number };
  cue(cue: GameCue): void;
  gain(x: number, y: number, text: string, art: GainArt | null): void;
  gainCardXp(id: CardId, xp: number): void;
  /** Boost `id` is about to get more time (`start` adds it): the game
   * retimes what it speeds up (ranks in training). */
  boostStarting(id: BoostId, start: () => void): void;
}

/** A Golden Scarab claimed: the boost it gave, its value then and the
 * time it added, and the tile it lay on, for the board's drop animation. */
export type ScarabClaim = { id: BoostId; value: number; ms: number; x: number; y: number };

/** Ore SCARAB's Ore Drop gives a scarab claimed, of one element. */
export const SCARAB_ORE = 5;

/** Salts the run seed for where a Golden Scarab lies on a floor. */
const SCARAB_SALT = 0x5ca7ab;
/** A floor's part of a roll's seed (as the Gems' rolls take it). */
const floorPart = (floor: number) => Math.imul(floor + 1, 0x9e3779b1);

/** Golden Scarabs on the floors (`save.scarab`, never part of a run): one
 * appears on a floor new to the run once its cooldown is over, out of the
 * way like the floor Gem, and gives a boost when the hero walks onto it or
 * it is tapped. */
export class ScarabFinder {
  /** Where and when (performance.now()) the latest scarab was claimed, for the board's sparkle. */
  sparkle: { x: number; y: number; at: number } | null = null;
  /** Scarabs claimed and not yet shown: the HUD takes them for the drop animation. */
  claims: ScarabClaim[] = [];

  constructor(private readonly host: ScarabHost) {}

  /** The floor a scarab belongs to: the Tower floor the hero stands on, or
   * in the Delve the furthest equivalent floor reached (as a Gem's). */
  private get at(): FloorAt {
    const { mode, run } = this.host;
    return { mode, seed: run.seed, floor: mode === "tower" ? run.height : MODES[mode].equivalentFloor(run.maxHeight ?? run.height) };
  }

  /** The scarabs lying on the floor the board shows: none, or the one
   * out and those beside it. */
  get scarabs(): readonly ScarabSpot[] {
    const drop = this.host.save.scarab, out = this.host.run.outside ? null : spotOn(drop, this.at);
    return out ? [out, ...drop.more] : [];
  }

  /** The scarab lying at (x, y) on the floor the board shows, if any. */
  private spotAt(x: number, y: number) {
    return this.scarabs.find((s) => s.x === x && s.y === y) ?? null;
  }

  /** Whether a scarab lies at (x, y) on the floor the board shows. */
  scarabAt(x: number, y: number) {
    return !!this.spotAt(x, y);
  }

  /** The hero stands somewhere new inside a run: it claims a scarab on its
   * tile, a scarab left on another floor is missed (another owed
   * `SCARAB_MISSED_FLOORS` new floors on), and on a new floor (once the
   * cooldown is over) one may appear, after the Gems are laid. */
  step() {
    const { run, save, playing } = this.host;
    if (!playing) return;
    const p = run.player, under = this.spotAt(p.x, p.y);
    if (under) this.claim(under);
    // The very first scarab waits out a whole cooldown from the first floor reached.
    if (!save.scarab.readyAt) save.scarab.readyAt = this.host.clock() + scarabCooldown(save);
    const at = this.at, fresh = isNewFloor(save.scarab, at);
    const lays = reachTimedFloor(save.scarab, at, this.host.clock(), SCARAB_MISSED_FLOORS) && fresh;
    // Those beside a scarab missed are missed with it.
    if (!save.scarab.out) save.scarab.more = [];
    if (lays) this.lay(at);
  }

  /** The scarab of floor `at`, out of the way where the hero can walk to
   * it, never on a Gem's tile; where it lies is fixed for the run and floor.
   * SCARAB's Triple Chance brings two more, else its Double Chance one, and
   * each may be a Stellar Scarab, each its own roll from the saved stream
   * (drawn only while the card gives the chance). */
  private lay(at: FloorAt) {
    const { run, world, save } = this.host, view = Math.floor(VIEWPORT_TILES / 2), y = run.player.y;
    const rows = this.host.mode === "tower" ? { minY: 0, maxY: Infinity } : { minY: y - view, maxY: y + view };
    const card = scarabCardBonus(save), roll = (chance: number) => chance > 0 && scarabDraw(save.scarab) * 100 < chance;
    const triple = roll(card.scarabTriple), count = triple ? 3 : roll(card.scarabDouble) ? 2 : 1;
    const rng = random(run.seed ^ SCARAB_SALT ^ floorPart(at.floor)), laid: ScarabSpot[] = [];
    for (let n = 0; n < count; n++) {
      const spot = gemSpot(world, run.player, rows, rng, [...this.host.gemTiles, ...laid]);
      if (!spot) break;
      laid.push({ ...at, ...spot, ...(roll(card.stellarScarab) ? { stellar: true as const } : {}) });
    }
    save.scarab.out = laid[0] ?? null;
    save.scarab.more = laid.slice(1);
  }

  /** Claims the scarab at (x, y), tapped from anywhere: what it gave, or
   * null when none lies there. */
  collectAt(x: number, y: number) {
    const spot = this.spotAt(x, y);
    return spot && this.host.playing ? this.claim(spot) : null;
  }

  /** Claims scarab `spot`: a boost picked among those open now, from the
   * scarabs' saved stream, gets its time on top of any left, and the next
   * waits out the cooldown from now; a scarab beside it stays to be
   * claimed. A Stellar Scarab pays a Stellar Gem too, and SCARAB adds its
   * drops and, held, gains 1 XP. */
  private claim(spot: ScarabSpot): ScarabClaim | null {
    const { save } = this.host, now = this.host.clock(), drop = save.scarab, kept = drop.out;
    const rest = drop.more.filter((s) => s !== spot);
    collectedDrop(drop, now, scarabCooldown(save));
    // The one out claimed, a scarab beside it takes its place.
    drop.out = spot === kept ? rest.shift() ?? null : kept;
    drop.more = rest;
    const out = spot;
    this.sparkle = { x: out.x, y: out.y, at: performance.now() };
    this.host.cue(out.stellar ? "gemStellar" : "gemGolden");
    this.drops(out);
    const id = rollBoost(save, () => scarabDraw(save.scarab));
    if (!id) return null;
    const ms = boostDuration(save), research = researchPace(save);
    this.host.boostStarting(id, () => addBoost(save, id, ms, now));
    // Research under way speeds up from now, keeping its share done.
    if (id === "research") repaceResearch(save, research, now);
    const claim = { id, value: boostStrength(save, id), ms, x: out.x, y: out.y };
    this.claims.push(claim);
    return claim;
  }

  /** What a scarab claimed at `spot` drops besides its boost: a Stellar
   * Scarab's Stellar Gem, SCARAB's Ore Drop (5 of an ore picked evenly)
   * and Bar Drop (a bar picked evenly), each its own roll from the saved
   * stream, and SCARAB's XP while held. */
  private drops(spot: ScarabSpot) {
    const { save } = this.host, card = scarabCardBonus(save), { x, y } = spot;
    if (spot.stellar) this.host.gemFinder.award("stellar", x, y);
    const draw = () => scarabDraw(save.scarab);
    const pick = (): EquipMaterialId => EQUIP_MATERIAL_IDS[Math.min(EQUIP_MATERIAL_IDS.length - 1, Math.floor(draw() * EQUIP_MATERIAL_IDS.length))]!;
    if (card.scarabOre > 0 && draw() * 100 < card.scarabOre) {
      const m = pick();
      save.equipment.materials[m] += SCARAB_ORE;
      this.host.gain(x, y, `+${SCARAB_ORE} ${EQUIP_MATERIALS[m].name}`, { equipMaterial: m, quantity: SCARAB_ORE });
    }
    if (card.scarabBar > 0 && draw() * 100 < card.scarabBar) {
      const m = pick();
      save.equipment.bars[m] += 1;
      this.host.gain(x, y, `+1 ${BAR_NAMES[m]}`, { kit: `equip-bar-${m}`, color: "#f3e3b0" });
    }
    if (this.host.held.includes("scarab")) this.host.gainCardXp("scarab", 1);
  }
}
