/** A turn's volley (docs/agents/movement-and-combat.md): once a turn inside
 * a run is taken, its shots play out over it a tick (a hundredth of the
 * turn) at a time, the hero walking its step from the tile it left to the
 * one it took. Each tick the Archer, its arrow ready, shoots the closest
 * enemy in its range, then each Ranged enemy whose cooldown is ready and
 * that the hero is within reach of shoots the hero, closest first. A shot
 * lands the tick it fires, so an enemy an arrow fells shoots no more that
 * turn, and the shot that fells the hero ends it. A shot the hero lives
 * through costs its shooter the hero's thorns, which may fell it. The rules of one shot
 * live in enemies/ranged.ts; this module plays a whole turn of them, in order, on
 * the board, and says what happened. `Game` decides whether a turn has a
 * volley at all and applies the outcome (the hero's HP, kill pay, a fall). */
import type { GearTotals } from "./equipment/gear-rows.ts";
import type { Board } from "./board.ts";
import { isStunned, point, type ByFoe, type Enemy, type Player, type Tile } from "./entities.ts";
import type { Save } from "./save/shape.ts";
import { attackAgainst, taggedDamage, breaksArmor, critAgainst, critMultiplier, facing, guaranteedCrits, guarded, isBoss, landsSuperCrit, multiplied, shieldThorn, stealCeiling, thornDamage, type Ward } from "./combat.ts";
import { critRule } from "./progression/loadout.ts";
import { foeAttack } from "./cards/foe-cards.ts";
import { trainedAmount } from "./progression/training.ts";
import { researched } from "./progression/archives.ts";
import { archerClock, archerState, archerTick, arrowBoost, arrowDamage, arrowRange, charged, chargedShot, enemiesWithin, FOE_REACH, within as inRange, foeGain, foeOn, foeShotCost, foeTickGain, held, reachTicks, shoots, shotDamage, spent, TURN_TICKS, type InReach, type Volleys } from "./enemies/ranged.ts";
import { beamFactor, inBeams, type Beams } from "./arcana/overseer.ts";
import { boltTargets, ZAP_SALT } from "./arcana/arcana.ts";
import { fieldHit } from "./arcana/lifespring.ts";
import { slowedCharge, slowedTickGain, togetherSlow } from "./arcana/time-dilation.ts";
import { decayed, fieldsOn, freezes, frostSlowAt, type FrostArea, type FrostFreeze } from "./arcana/necrotic-frost.ts";
import { inVortex, type VortexZone } from "./arcana/voidwell.ts";
import { GHOST_RADIUS, ghostDirection, ghostOffset, ghostsOut, inBlast, loseGhost, outerDirection, OUTER_RADIUS, RING_RADIUS, stunFor, touchesTile, type GhostStrike, type PhantasmRun } from "./arcana/phantasm.ts";
import { tileRandom } from "./random.ts";
import { assassinCritCut } from "./enemies/assassin.ts";
import { snap } from "./exact.ts";

/** Salts the run seed for the Archer's critical rolls apart from a fight's. */
const ARROW_SALT = 0xa770e;
/** Seeds Holy Ground's rolls on arrows apart from their crits. */
const ARROW_PIERCE_SALT = 0x91e2d;
/** Salts the run seed for an Assassin's shots' critical rolls. */
const FOE_SHOT_CRIT_SALT = 0x5a0c7;
/** Salts an arrow's Super Critical roll apart from its critical one. */
const ARROW_SUPER_SALT = 0x5c218;
const MULTISHOT_SALT = 0x3a17c;
const RAPID_FIRE_SALT = 0x5f1d3;
/** Seeds Charged Quiver's bonus arrows apart from the multishot's. */
const QUIVER_SALT = 0x9c1a7;
const RICOCHET_SALT = 0x71c0c;
/** Salts the roll of a fight's Ricochet Shot apart from an arrow's. */
const FIGHT_RICOCHET_SALT = 0x71c0d;
/** Psionic Tempest's roll for a ricochet to strike its first target too. */
const TEMPEST_SALT = 0x71c0e;
/** Ricochet Shock's roll for a ricochet's strike to shock its enemy. */
const SHOCK_SALT = 0x5ac0c;

/** One shot of a turn's volley, as the board shows it: a Ranged enemy's
 * at the hero, or the Archer's arrow at an enemy, flying `from` → `to`
 * (the arrow from where the hero stood as it fired, mid-step perhaps; the
 * enemy's shot to the tile the hero's step ends on), the tick of the turn
 * it fired (`tick`, 1 to `TURN_TICKS`), and what it did when it landed: the
 * damage that got through (and the shroud's share, a critical arrow's
 * applications, the HP an arrow's Lifesteal restored, what the hero's
 * thorns cost an enemy's shooter), for an arrow (or a shot's thorns) the
 * enemy's HP before and after it out of its full HP, and the enemy it
 * felled (`fell`), which the board keeps showing until the shot lands. An
 * enemy's shot Phoenix Spark shrugged off (`sparked`) does nothing; an
 * Assassin's shot may be critical (`crit`, its applications).
 */
export type Shot = { by: "hero" | "enemy"; from: { x: number; y: number }; to: { x: number; y: number }; damage: number; tick: number; shrouded?: number; shielded?: number; shieldBroke?: true; sparked?: true; crit?: number; superCrit?: true; charge?: number; healed?: number; thorns?: number; before?: number; hp?: number; full?: number; fell?: Enemy; ricochet?: true; thunderbolt?: true; splash?: true; lifespring?: true; phantasm?: true; necro?: true; voidwell?: true; familiar?: true };
/** Where `shot`'s target stands: the hero's tile for an enemy's shot (whose
 * thorns cost the shooter, at `from`), the enemy's for an arrow. */
export const enemyOf = (shot: Shot) => (shot.by === "enemy" ? shot.from : shot.to);
/** A turn's shots, the turn shown from `at` (performance time) for `ms`:
 * each shot leaves its tick's share of the way through the turn and flies
 * `SHOT_FLIGHT` of a turn, so the last may land as the next turn begins. */
export type Volley = { at: number; ms: number; shots: Shot[] };
export const SHOT_FLIGHT = 0.5;
/** How long a ricochet's line flashes as it strikes, in ms. */
export const RICOCHET_FLASH_MS = 100;
/** How long a thunderbolt takes to fall to its target, however fast the turn,
 * and how long it and the jagged light round its target last once it strikes, in ms. */
export const THUNDERBOLT_FALL_MS = 90;
export const THUNDERBOLT_FLASH_MS = 240;
/** When `shot` of `volley` leaves its shooter, and when it lands: a ricochet
 * does both as the arrow it springs from lands; a thunderbolt falls from its
 * tick of the turn; Lifespring's field, Phantasm's ghosts and Necrotic Frost's decay strike at once. */
export const landsAt = (volley: Volley, shot: Shot) => volley.at + (volley.ms * shot.tick) / TURN_TICKS + (shot.lifespring || shot.phantasm || shot.necro || shot.voidwell || shot.familiar ? 0 : shot.thunderbolt ? THUNDERBOLT_FALL_MS : volley.ms * SHOT_FLIGHT);
export const leavesAt = (volley: Volley, shot: Shot) => landsAt(volley, shot) - (shot.ricochet || shot.lifespring || shot.phantasm || shot.necro || shot.voidwell || shot.familiar ? 0 : shot.thunderbolt ? THUNDERBOLT_FALL_MS : volley.ms * SHOT_FLIGHT);
/** Whether every shot of `volley` has landed, and its flashes ended, by `now`. */
export const volleyOver = (volley: Volley, now: number) => volley.shots.every((s) => now >= landsAt(volley, s) + (s.ricochet ? RICOCHET_FLASH_MS : s.thunderbolt ? THUNDERBOLT_FLASH_MS : 0));

/** What a turn's volley plays on: the board (its enemies wounded and
 * cleared as arrows land), whether its columns wrap (`wrap`, its width, or
 * 0), the equivalent floor (from 1) an enemy at (x, y) stands on, the hero
 * as the turn ends and the tile it began on (`from`; absent, it stood
 * still), the run's seed and volley state as the turn begins (`turn`
 * already counted), whether the hero is an Archer, the ranks and research
 * its arrows read (and the card trees' percents on Crit % and Crit x,
 * `cardCrit`), and the percent more Shot ATK and Attack Speed the
 * hand's cards give while held, and the percent more ATK their arrows
 * strike a boss or Greater Boss with (`handBonus` in cards/cards.ts), each with
 * the card trees' added, and the trees' percent more Attack Range for the
 * arrows (`range`) and Charged Shot (`charge`, and the enemy cards' by
 * card against theirs, `foeCharge`); none when absent. */
export type VolleyTurn = {
  board: Pick<Board, "tile" | "clear" | "wound" | "floorEnemies" | "markShock">;
  wrap: number;
  floorOf: (x: number, y: number) => number;
  hero: Player;
  from?: { x: number; y: number };
  seed: number;
  volleys: Volleys;
  archer: boolean;
  ranks: Pick<Save, "upgrades" | "training" | "archives"> & { gear?: GearTotals };
  cardCrit?: { chance: number; factor: number };
  handShot?: { attack: number; speed: number; boss?: number; range?: number; charge?: number; foeCharge?: ByFoe };
  /** Ricochet Shot, held and on (game/arcana-desk.ts): what its strikes multiply
   * the hero's ATK by, the enemies each reaches, and the percent chance;
   * with Ricochet Shock researched, the chance each strike shocks its enemy
   * (`shock`, hundredths of a percent). */
  ricochet?: { boost: number; rebounds: number; chance: number; self?: number; shock?: number };
  /** The worn Uniques' powers on the turn's arrows (equipment/powers.ts): whether
   * Soul Reaper has marked the enemy at (x, y) for death (an arrow destroys it),
   * what ATK is multiplied by against the enemy at (x, y) (Hoarder Greaves,
   * Challenger's Defiance), Amber Prison's percent per arrow that doesn't kill,
   * and Mirror Vault's Retribution, which the first arrow to leave its enemy
   * standing spends (what is left of it kept in `pool`). None when absent. */
  doomed?: (x: number, y: number) => boolean;
  attackAt?: (x: number, y: number) => number;
  amber?: number;
  retribution?: { pool: number };
  /** Overseer's beams, held and on, as the turn begins (arcana/overseer.ts). */
  beams?: Beams;
  /** Time Dilation's field, if one stands: the percent it slows the cooldowns of the
   * shooters in it by, and its reach round the hero, in hundredths of a tile. */
  dilation?: { slow: number; reach: number };
  /** Necrotic Frost's fields, if any stand: they slow the cooldowns of the shooters
   * in them, by how many fields reach each. */
  frost?: FrostArea;
  /** Phoenix Spark's charges left: each shrugs off a shot that would fell
   * the hero. None when absent. */
  sparks?: number;
  /** ARCHER's Charged Quiver, loaded (its Tap): the next arrow fires fully
   * charged, and `bonus` percent is the chance of a charged bonus arrow
   * (each full 100% a sure one). None when absent. */
  quiver?: { bonus: number };
  /** What research cuts from an Assassin's crits, in percent (`assassinCritCut`),
   * for a Ranged or Flying Assassin's shots. None when absent. */
  assassinCut?: { chance: number; factor: number };
  /** PALADIN's Miracle charges ready, BARBARIAN's Battle Trance ready, and
   * whether Berserker counts the shots' damage (`Game.ward`). None when absent. */
  ward?: Ward;
  /** ROGUE's Quicksilver: the percent every shooter's cooldown is slowed by,
   * beside the fields'. None when absent. */
  quicksilver?: number;
  /** PALADIN's Holy Ground: the percent chance each arrow meets no DEF. */
  holyPierce?: number;
};
/** The critical applications of the shot `shooter` (an Assassin, its crits
 * cut by research, `turn.assassinCut`) fires from `at` at `tick` of the
 * turn, with its factor: a fixed number per run, turn, tile and tick, so the
 * same shot crits alike. Undefined for a shot that isn't critical. */
function foeShotCrit(turn: VolleyTurn, shooter: Enemy, at: { x: number; y: number }, tick: number) {
  if (!shooter.assassin) return undefined;
  const rule = turn.assassinCut ? assassinCritCut(shooter.assassin, turn.assassinCut) : shooter.assassin;
  const sure = guaranteedCrits(rule.chance), rest = snap(rule.chance - 100 * sure);
  const roll = tileRandom(at.x, at.y, (turn.seed ^ FOE_SHOT_CRIT_SALT ^ Math.imul(turn.volleys.turn, 0x85ebca6b) ^ Math.imul(tick, 0xc2b2ae35)) | 0);
  const applications = sure + (roll * 100 < rest ? 1 : 0);
  return applications ? { applications, factor: rule.factor } : undefined;
}
/** An enemy an arrow felled, or the thorns of its own shot (`thorns`):
 * where, whether it fell to its first wound (an instakill), and the
 * arrow's critical applications. */
export type VolleyKill = { enemy: Enemy; at: { x: number; y: number }; instakill: boolean; crits: number; thorns?: true; ricochet?: true; thunderbolt?: true; lifespring?: true; phantasm?: true; necro?: true; voidwell?: true; familiar?: true };
/** What a turn's volley did: the run's volley state after it, the shots in
 * the order they fired, the hero's HP after them, whether a Ranged enemy's
 * shot got through (`hurt`), the enemy whose shot felled the hero (the
 * turn then ends at that tick), the Phoenix Spark charges its shots
 * spent (`sparked`), the enemies the arrows and thorns felled, in order,
 * and whether Charged Quiver's arrow flew (`quivered`). */
export type VolleyOutcome = { volleys: Volleys; shots: Shot[]; hp: number; shield?: number; hurt: boolean; fell?: Enemy; sparked?: number; miracled?: number; tranced?: true; received?: number; kills: VolleyKill[]; quivered?: true };

/** The hero's walk over the turn: the tile it starts from and its step;
 * none when it stood still or came farther than a step (a dash, a floor's
 * stairs), which counts as standing all turn on the tile it took. */
type Walk = { x: number; y: number; ux: number; uy: number };
/** A pair of ticks, first to last, both counted. */
type Span = { first: number; last: number };
/** An enemy the turn's shots may reach: its tile, its offset from where the
 * hero starts (`dx`, `dy`, round the wrap), and the ticks the hero is
 * within the Archer's reach of it (`arrows`) and within its own (`shots`). */
type Near = { x: number; y: number; dx: number; dy: number; arrows?: Span; shots?: Span };
/** A Ranged or Flying enemy the hero comes within reach of, its cooldown
 * running a tick at a time. */
type Shooter = { near: Near; key: string; charge: number | undefined; gain: number; cost: number };

/** A column difference the short way round a board `wrap` wide (0: none). */
export const shortWay = (dx: number, wrap: number) => (wrap && Math.abs(dx) > wrap / 2 ? dx - Math.sign(dx) * wrap : dx);
const within = (tick: number, span: Span | undefined) => !!span && tick >= span.first && tick <= span.last;

function walkOf({ hero, from, wrap }: Pick<VolleyTurn, "hero" | "from" | "wrap">): Walk {
  const still = { x: hero.x, y: hero.y, ux: 0, uy: 0 };
  if (!from) return still;
  const ux = shortWay(hero.x - from.x, wrap), uy = hero.y - from.y;
  return Math.abs(ux) > 1 || Math.abs(uy) > 1 ? still : { x: from.x, y: from.y, ux, uy };
}

/** Plays a turn's volley, tick by tick: the Archer's arrows, then the
 * Ranged enemies' shots, until one fells the hero. Edits the board's
 * enemies as its arrows and thorns wound and fell them; changes nothing
 * else it is given. */
export function volleyTurn(turn: VolleyTurn): VolleyOutcome {
  const { board, wrap, floorOf } = turn, hero = { ...turn.hero }, v: Volleys = { ...turn.volleys }, shots: Shot[] = [], kills: VolleyKill[] = [];
  const range = trainedAmount(turn.ranks, "attackRange"), reach = arrowRange(range, turn.handShot?.range), walk = walkOf(turn);
  /** The hero's squared distance to `n` at `tick`, in hundredths of a tile. */
  const distance = (n: Near, tick: number) => {
    const x = 100 * n.dx + walk.ux * tick, y = 100 * n.dy + walk.uy * tick;
    return x * x + y * y;
  };
  /** The percent the fields slow what stands `x`, `y` hundredths of a tile from the hero by. */
  const slowAt = (x: number, y: number) => {
    const { dilation, frost } = turn;
    const fields = togetherSlow(dilation && x * x + y * y <= dilation.reach * dilation.reach ? dilation.slow : 0, frost ? frostSlowAt(frost, x / 100, y / 100) : 0);
    return turn.quicksilver ? togetherSlow(fields, turn.quicksilver) : fields;
  };
  // Everything the turn's shots may reach, from anywhere along the step, found once.
  const near: Near[] = enemiesWithin(board, walk, reach + (walk.ux || walk.uy ? 150 : 0), wrap).map(({ x, y }) => {
    const dx = shortWay(walk.x - x, wrap), dy = walk.y - y;
    const arrows = reachTicks(dx, dy, walk.ux, walk.uy, reach * reach), shots = reachTicks(dx, dy, walk.ux, walk.uy, FOE_REACH.limit(range), FOE_REACH.scale);
    return { x, y, dx, dy, ...(arrows ? { arrows } : {}), ...(shots ? { shots } : {}) };
  });
  /** `n` as it stands at `tick`, if an enemy is still there. */
  const standing = (n: Near, tick: number): InReach | undefined => {
    const t = board.tile(n.x, n.y), enemy = t.kind === "enemy" && t.enemy ? t.enemy : t.flyer;
    return enemy ? { x: n.x, y: n.y, tile: t.enemy === enemy ? (t as InReach["tile"]) : { ...t, enemy }, d2: distance(n, tick) / 10_000 } : undefined;
  };
  const shooterAt = (x: number, y: number) => {
    const foe = foeOn(board.tile(x, y));
    return foe && shoots(foe) ? foe : undefined;
  };
  const byDistance = (a: InReach, b: InReach) => a.d2 - b.d2 || a.y - b.y || a.x - b.x;

  // Shooters the hero comes within reach of charge a tick at a time; the
  // rest charge a whole turn at once, and a charge whose tile no longer
  // holds a shooter is dropped.
  const foes: Record<string, number> = {}, shooters: Shooter[] = [], watched = new Set<string>();
  for (const n of near) {
    const foe = n.shots && shooterAt(n.x, n.y);
    if (!foe) continue;
    const key = `${n.x},${n.y}`;
    watched.add(key);
    shooters.push({ near: n, key, charge: v.foes?.[key], gain: foeTickGain(foe), cost: foeShotCost(floorOf(n.x, n.y)) });
  }
  for (const [key, charge] of Object.entries(v.foes ?? {})) {
    if (watched.has(key)) continue;
    const [x, y] = key.split(",").map(Number) as [number, number], foe = shooterAt(x, y);
    // Stunned in a vortex or by a ghost, its cooldown stands still.
    const still = foeOn(board.tile(x, y));
    if (still && isStunned(still)) {
      foes[key] = charge;
      continue;
    }
    const slow = togetherSlow(togetherSlow(slowAt(100 * shortWay(x - hero.x, wrap), 100 * (y - hero.y)), foe?.amber ?? 0), foe?.linger ?? 0);
    const kept = foe && held(charged(charge, slowedCharge(foeGain(foe), slow)), foeShotCost(floorOf(x, y)));
    if (kept !== undefined) foes[key] = kept;
  }

  /** What Overseer's beams multiply the hero's ATK by against (x, y) at `tick`, as the hero and beams stand then. */
  const beam = (x: number, y: number, tick: number) => {
    if (!turn.beams) return 1;
    const at = heroAt(walk, tick, wrap);
    return beamFactor(turn.beams, tick, shortWay(x - at.x, wrap), y - at.y);
  };
  const archer = turn.archer ? arrows(turn, hero, v, shots, kills, beam, (tick) => near.filter((n) => within(tick, n.arrows)).map((n) => standing(n, tick)).filter((e): e is InReach => !!e).sort(byDistance), (tick) => heroAt(walk, tick, wrap)) : undefined;
  let fell: Enemy | undefined, hurt = false, sparked = 0, miracled = 0, tranced = false, received = 0;
  for (let tick = 1; tick <= TURN_TICKS && !fell; tick++) {
    archer?.tick(tick);
    // Then each shooter whose cooldown is ready this tick, closest first.
    const firing: { s: Shooter; e: InReach }[] = [];
    for (const s of shooters) {
      if (s.charge !== undefined) {
        // In a field as the hero stands this tick, its cooldown runs slower.
        const charging = foeOn(board.tile(s.near.x, s.near.y));
        const slow = togetherSlow(togetherSlow(slowAt(-(100 * s.near.dx + walk.ux * tick), -(100 * s.near.dy + walk.uy * tick)), charging?.amber ?? 0), charging?.linger ?? 0);
        s.charge += slow ? slowedTickGain(s.gain, slow, tick) : s.gain;
        if (s.charge < s.cost) continue;
      }
      const e = within(tick, s.near.shots) ? standing(s.near, tick) : undefined;
      if (e && shoots(e.tile.enemy)) firing.push({ s, e });
      // Ready and waiting: it banks nothing more.
      else s.charge = undefined;
    }
    firing.sort((a, b) => byDistance(a.e, b.e));
    for (const { s, e } of firing) {
      if (fell) {
        s.charge = undefined;
        continue;
      }
      // Amber Prison weakens the shot.
      const shooter = e.tile.enemy, weak = shooter.amber ? { ...shooter, attack: snap((shooter.attack * (100 - shooter.amber)) / 100) } : shooter;
      // An Assassin's shot may be critical, as its strikes may.
      const crit = foeShotCrit(turn, shooter, e, tick);
      const { damage, shrouded, shielded = 0 } = shotDamage(hero, weak, crit ? critMultiplier(crit.factor, crit.applications) : 1), onShield = (hero.shield ?? 0) > 0;
      s.charge = spent(s.charge, s.cost);
      // BARBARIAN's Berserker counts the shot as it comes, before DEF, the shroud and shields.
      if (turn.ward?.tally && !hero.invincible) received = snap(received + multiplied(weak.attack, crit ? critMultiplier(crit.factor, crit.applications) : 1));
      // A Luck Potion (HEALER's Tap) leaves the hero standing at 1 HP.
      if (damage >= hero.hp && hero.lucky) {
        const taken = snap(Math.max(0, hero.hp - 1));
        hero.hp = Math.min(hero.hp, 1);
        if (onShield) hero.shield = snap(hero.shield! - shielded);
        shots.push({ by: "enemy", from: { x: e.x, y: e.y }, to: { x: hero.x, y: hero.y }, damage: taken, tick, ...(crit ? { crit: crit.applications } : {}), ...(shrouded ? { shrouded } : {}), ...(shielded ? { shielded } : {}) });
        if (taken > 0) hurt = true;
        continue;
      }
      // PALADIN's Miracle, then BARBARIAN's Battle Trance, shrug off a shot that would fell the hero;
      // the trance keeps the hero from harm for the rest of the turn.
      if (damage >= hero.hp && miracled < (turn.ward?.miracles ?? 0)) {
        miracled++;
        shots.push({ by: "enemy", from: { x: e.x, y: e.y }, to: { x: hero.x, y: hero.y }, damage: 0, tick, sparked: true });
        continue;
      }
      if (damage >= hero.hp && turn.ward?.trance && !tranced) {
        tranced = true;
        hero.invincible = true;
        hero.trance = snap((hero.trance ?? 1) * turn.ward.trance.factor);
        shots.push({ by: "enemy", from: { x: e.x, y: e.y }, to: { x: hero.x, y: hero.y }, damage: 0, tick, sparked: true });
        continue;
      }
      // Phoenix Spark shrugs off a shot that would fell the hero.
      if (damage >= hero.hp && sparked < (turn.sparks ?? 0)) {
        sparked++;
        shots.push({ by: "enemy", from: { x: e.x, y: e.y }, to: { x: hero.x, y: hero.y }, damage: 0, tick, sparked: true });
        continue;
      }
      hero.hp = snap(Math.max(0, hero.hp - damage));
      if (onShield) hero.shield = snap(hero.shield! - shielded);
      const shot: Shot = { by: "enemy", from: { x: e.x, y: e.y }, to: { x: hero.x, y: hero.y }, damage, tick, ...(crit ? { crit: crit.applications } : {}), ...(shrouded ? { shrouded } : {}), ...(shielded ? { shielded } : {}), ...(onShield && !hero.shield ? { shieldBroke: true as const } : {}) };
      shots.push(shot);
      if (damage > 0) hurt = true;
      if (!hero.hp) fell = e.tile.enemy;
      else {
        const kill = thornsOf(board, hero, e, shot, onShield);
        if (kill) kills.push(kill);
      }
    }
  }
  archer?.end();
  for (const s of shooters) if (s.charge !== undefined && shooterAt(s.near.x, s.near.y)) foes[s.key] = s.charge;
  if (Object.keys(foes).length) v.foes = foes;
  else delete v.foes;
  return { volleys: v, shots, hp: hero.hp, ...(hero.shield === undefined ? {} : { shield: hero.shield }), hurt, ...(fell ? { fell } : {}), ...(sparked ? { sparked } : {}), ...(miracled ? { miracled } : {}), ...(tranced ? { tranced: true as const } : {}), ...(received ? { received } : {}), kills, ...(archer?.quivered() ? { quivered: true as const } : {}) };
}

/** Thorns: a shot the hero lived through costs its shooter `e` the hero's
 * thorns, a share of its full HP (wounds and all), as a fight's strike
 * does; they wound it, or clear it from the board and return it as a kill.
 * Recorded on the `shot`, for the board's numbers and HP bar. */
function thornsOf(board: VolleyTurn["board"], hero: Player, { x, y, tile }: InReach, shot: Shot, onShield: boolean): VolleyKill | undefined {
  const enemy = tile.enemy, full = snap(enemy.hp + (tile.wound ?? 0)), thorn = thornDamage(hero, { ...enemy, fullHp: full }), thorns = onShield ? shieldThorn(hero, thorn) : thorn;
  if (!thorns) return undefined;
  const left = snap(Math.max(0, enemy.hp - thorns));
  Object.assign(shot, { thorns, before: enemy.hp, hp: left, full });
  if (left > 0) {
    board.wound?.(x, y, thorns);
    return undefined;
  }
  board.clear(x, y);
  shot.fell = enemy;
  return { enemy, at: { x, y }, instakill: false, crits: 0, thorns: true };
}

/** Where the hero stands at `tick` along its walk (between tiles mid-step),
 * its column round the wrap. */
function heroAt(w: Walk, tick: number, wrap: number) {
  const x = w.x + (w.ux * tick) / TURN_TICKS;
  return { x: wrap ? ((x % wrap) + wrap) % wrap : x, y: w.y + (w.uy * tick) / TURN_TICKS };
}

/** The Archer's turn, run a tick at a time (`archerTick`): each time its
 * arrow is ready it shoots the closest enemy within its range (`inReach`,
 * as it stands that tick) that an arrow can hurt, from where the hero
 * stands then (`at`), its ATK raised by ATK / m for the distance and by
 * Charged Shot for the turns it waited, up to its cap (`chargedShot`, Charge
 * Shot Limit raising the cap; the trees' Charge
 * Shot raising its percent, theirs against the enemy aimed at), and by the
 * hand's Shot ATK, and its boss bonus when it aims at a boss. A multishot fires
 * the same charge at up to Multishot Targets of the closest enemies it can
 * hurt, each arrow with the first's Charged Shot, its own ATK / m and its
 * own critical roll. A shot fired while Rapid Fire isn't may start it, for
 * Rapid Fire Duration from that moment, so the turn may fire more than
 * once. A ready arrow with no target waits for one, counting the turn
 * toward Charged Shot once that is researched. Overseer's beams multiply an
 * arrow's boost by where its target and the hero stand the tick it fires
 * (`beam`), so they too decide what it can hurt. `end` keeps the clock. */
function arrows(turn: VolleyTurn, p: Player, v: Volleys, shots: Shot[], kills: VolleyKill[], beam: (x: number, y: number, tick: number) => number, inReach: (tick: number) => InReach[], at: (tick: number) => { x: number; y: number }) {
  const { ranks } = turn, perTile = trainedAmount(ranks, "attackPerTile"), percent = (researched(ranks.archives, "chargedShotPercent") * (100 + (ranks.gear?.chargedShot ?? 0))) / 100, cap = researched(ranks.archives, "chargedShotCap") / 10;
  const shotAtk = turn.handShot?.attack ?? 0, bossAtk = turn.handShot?.boss ?? 0, base = trainedAmount(ranks, "attackSpeed");
  const speed = turn.handShot?.speed ? snap(base * (1 + turn.handShot.speed / 100)) : base;
  const charge = turn.handShot?.charge ?? 0, foeCharge = turn.handShot?.foeCharge;
  // The trees' Charge Shot, ARCHER's and the enemy cards' covering the target, one card factor.
  const charging = ({ tile }: InReach) => {
    const more = snap(charge + foeAttack(foeCharge, tile.enemy));
    return more ? snap((percent * (100 + more)) / 100) : percent;
  };
  // Charged Quiver (ARCHER's Tap): the next arrow fires at the cap's charge, whatever it waited.
  let loaded = !!turn.quiver, quivered = false;
  const full = snap((Math.max(cap, 1) - 1) * 100);
  const charged = (e: InReach) => (loaded ? full : chargedShot(charging(e), v.waited ?? 0, cap));
  const boost = (e: InReach, tick: number) => {
    const raised = arrowBoost(perTile, e.d2, charged(e)), factor = beam(e.x, e.y, tick) * (turn.attackAt?.(e.x, e.y) ?? 1);
    return factor === 1 ? raised : snap(raised * factor);
  };
  // The cards' Shot ATK adds to the enemy cards' ATK, one factor for the hand.
  const cards = ({ tile }: InReach) => shotAtk + (isBoss(tile.enemy) ? bossAtk : 0);
  // Armor Break wears down DEF whether or not the arrow does damage, so it can aim at any enemy.
  const hurts = (e: InReach, tick: number) => breaksArmor(p, e.tile.enemy) || arrowDamage(p, e.tile.enemy, 0, 1, boost(e, tick), cards(e)) > 0;
  // A fixed number per run, turn, shot of the turn (the first keeping the
  // turn's own roll) and the hero's tile, for `salt`.
  const shotRoll = (salt: number, shot: number) => tileRandom(p.x, p.y, (turn.seed ^ salt ^ Math.imul(v.turn, 0x85ebca6b) ^ Math.imul(shot, 0xc2b2ae35)) | 0);
  const multishot = (shot: number) => {
    const chance = trainedAmount(ranks, "multishotChance");
    return chance > 0 && shotRoll(MULTISHOT_SALT, shot) * 10_000 < chance;
  };
  const rapidFire = (shot: number) => {
    const chance = trainedAmount(ranks, "rapidFireChance");
    return chance > 0 && shotRoll(RAPID_FIRE_SALT, shot) * 10_000 < chance ? trainedAmount(ranks, "rapidFireDuration") : 0;
  };
  const crit = critRule(ranks, turn.cardCrit), clock = archerState({ charge: v.hero, rapid: v.rapid });
  let fired = 0;
  const shoot = (rapid: boolean, tick: number) => {
    const reach = inReach(tick), target = reach.find((e) => hurts(e, tick));
    if (!target) return false;
    const shot = fired++, from = at(tick);
    const targets = multishot(shot) ? reach.filter((e) => hurts(e, tick)).slice(0, trainedAmount(ranks, "multishotTargets")) : [target];
    for (const aimed of targets) {
      // A ricochet may have struck this target since it was aimed at.
      const t = turn.ricochet ? inPlace(turn.board, aimed) : aimed;
      if (!t) continue;
      const kill = arrow(turn, p, from, tick, t, crit, shot, boost(t, tick), cards(t), charged(t), shots);
      if (kill) kills.push(kill);
      ricochet(turn, p, t, tick, shot, shots, kills, beam);
    }
    if (loaded) {
      // Its bonus arrows: each full 100% a sure one, the rest a chance.
      const bonus = turn.quiver!.bonus, sure = Math.floor(bonus / 100), more = sure + (shotRoll(QUIVER_SALT, shot) * 100 < bonus - 100 * sure ? 1 : 0);
      for (let i = 0; i < more; i++) {
        const next = inReach(tick).find((e) => hurts(e, tick));
        if (!next) break;
        const extra = fired++, kill = arrow(turn, p, from, tick, next, crit, extra, boost(next, tick), cards(next), charged(next), shots);
        if (kill) kills.push(kill);
      }
      loaded = false;
      quivered = true;
    }
    delete v.waited;
    return rapid ? 0 : rapidFire(shot);
  };
  return {
    quivered: () => quivered,
    tick: (tick: number) => archerTick(clock, speed, tick, shoot),
    end() {
      const kept = archerClock(clock);
      if (kept.charge === undefined) delete v.hero;
      else v.hero = kept.charge;
      if (kept.rapid === undefined) delete v.rapid;
      else v.rapid = kept.rapid;
      if (clock.charge === undefined && percent > 0) v.waited = (v.waited ?? 0) + 1;
    },
  };
}

/** `e` as the board holds it now; none once it has fallen. */
function inPlace(board: VolleyTurn["board"], e: InReach): InReach | undefined {
  const tile = board.tile(e.x, e.y), enemy = foeOn(tile);
  return enemy ? { ...e, tile: tile.enemy === enemy ? (tile as InReach["tile"]) : { ...tile, enemy } } : undefined;
}

/** Ricochet Shot: an arrow that struck `origin`, whatever it did to it, may
 * spring on to the closest other enemies on the floor, however far, each a
 * line of Arcanum Damage (its crits averaged, none rolled) less that enemy's
 * DEF, with no Lifesteal and no Armor Break. The roll is fixed per run, turn,
 * shot and tile, so a replay agrees. Overseer's beams multiply a strike
 * on an enemy in them (`beam`). */
function ricochet({ board, seed, volleys, wrap, ricochet: rule }: VolleyTurn, p: Player, { x, y }: InReach, tick: number, shot: number, shots: Shot[], kills: VolleyKill[], beam: (x: number, y: number, tick: number) => number) {
  const salt = (seed ^ Math.imul(volleys.turn, 0x85ebca6b) ^ Math.imul(shot, 0xc2b2ae35)) | 0;
  if (!rule || tileRandom(x, y, (salt ^ RICOCHET_SALT) | 0) * 100 >= rule.chance) return;
  // Psionic Tempest: by its own roll, the enemy the arrow struck takes a strike too, if it stands.
  if (rule.self && tileRandom(x, y, (salt ^ TEMPEST_SALT) | 0) * 100 < rule.self) {
    arcaneStrike(board, p, { x, y }, snap(rule.boost * beam(x, y, tick)), { from: { x, y }, tick, ricochet: true }, shots, kills);
    shock(board, { x, y }, rule, salt);
  }
  rebound(board, wrap, p, { x, y }, rule, tick, beam, shots, kills, salt);
}

/** Ricochet Shock: a ricochet's strike on the enemy at `to`, if it still
 * stands, shocks it by its own roll (`rule.shock`, hundredths of a percent),
 * fixed per run, turn, shot and tile like the ricochet's (`salt`). It counts
 * from the next hit on, and stays with the enemy for the rest of the run. */
function shock(board: VolleyTurn["board"], to: { x: number; y: number }, rule: NonNullable<VolleyTurn["ricochet"]>, salt: number) {
  if (!rule.shock) return;
  const enemy = foeOn(board.tile(to.x, to.y));
  if (enemy && !enemy.shocked && tileRandom(to.x, to.y, (salt ^ SHOCK_SALT) | 0) * 10_000 < rule.shock) board.markShock?.(to.x, to.y);
}

/** Ricochet Shot off a fight the hero won at `at`, once however many strikes it
 * took: the roll is fixed per run, `floor` and tile, so a replay agrees.
 * Overseer's beams read as the turn begins, as the fight's did (the hero still
 * on the tile it left). Edits the board's enemies; returns the shots and kills. */
export function fightRicochet({ board, wrap, hero, seed, beams, ricochet: rule }: Pick<VolleyTurn, "board" | "wrap" | "hero" | "seed" | "beams" | "ricochet">, at: { x: number; y: number }, floor: number) {
  const shots: Shot[] = [], kills: VolleyKill[] = [];
  const salt = (seed ^ FIGHT_RICOCHET_SALT ^ Math.imul(floor, 0x9e3779b1)) | 0;
  if (rule && tileRandom(at.x, at.y, salt) * 100 < rule.chance)
    rebound(board, wrap, hero, at, rule, 1, (x, y) => beamFactor(beams, 0, shortWay(x - hero.x, wrap), y - hero.y), shots, kills, salt);
  return { shots, kills };
}

/** A ricochet off the enemy struck at (x, y): the `rebounds` closest others
 * take a strike, each of which may shock its enemy (`shock`, by `salt`). */
function rebound(board: VolleyTurn["board"], wrap: number, p: Player, { x, y }: { x: number; y: number }, rule: NonNullable<VolleyTurn["ricochet"]>, tick: number, beam: (x: number, y: number, tick: number) => number, shots: Shot[], kills: VolleyKill[], salt: number) {
  const d2 = (o: { x: number; y: number }) => {
    const dx = shortWay(o.x - x, wrap), dy = o.y - y;
    return dx * dx + dy * dy;
  };
  const targets = (board.floorEnemies?.(x, y) ?? []).filter((o) => o.x !== x || o.y !== y).sort((a, b) => d2(a) - d2(b) || a.y - b.y || a.x - b.x).slice(0, rule.rebounds);
  for (const to of targets) {
    arcaneStrike(board, p, to, snap(rule.boost * beam(to.x, to.y, tick)), { from: { x, y }, tick, ricochet: true }, shots, kills);
    shock(board, to, rule, salt);
  }
}

/** An arcanum's strike on the enemy at `to`, if one stands there: Arcanum Damage
 * (`boost`) as an arrow's less DEF, then multiplied by the crits' average
 * (`Player.arcaneCrit`, none rolled), with no Lifesteal and no Armor Break.
 * Marked as what struck it (`how`), its kill too. */
export function arcaneStrike(board: Pick<Board, "tile" | "clear" | "wound">, p: Player, to: { x: number; y: number }, boost: number, how: Pick<Shot, "from" | "tick" | "ricochet" | "thunderbolt" | "splash" | "phantasm" | "familiar">, shots: Shot[], kills: VolleyKill[]) {
  const tile = board.tile(to.x, to.y), enemy = foeOn(tile);
  if (!enemy) return;
  const { armorBreak: _, ...striker } = p;
  // PALADIN's Critical Fury (Ricochet Shot, Thunderbolt, Phantasm) and Leadership Aura (Thunderbolt, Phantasm, the Familiars) multiply what gets past DEF.
  const fury = how.familiar ? 1 : p.fury ?? 1, led = how.thunderbolt || how.phantasm || how.familiar ? p.leadership ?? 1 : 1;
  const damage = Math.max(0, multiplied(multiplied(arrowDamage(striker, enemy, 0, 1, boost), p.arcaneCrit ?? 1), snap(fury * led))), left = snap(Math.max(0, enemy.hp - damage));
  const landed: Shot = { by: "hero", ...how, to, damage, before: enemy.hp, hp: left, full: snap(enemy.hp + (tile.wound ?? 0)) };
  shots.push(landed);
  if (left > 0) board.wound?.(to.x, to.y, damage);
  else {
    board.clear(to.x, to.y);
    landed.fell = enemy;
    kills.push({ enemy, at: to, instakill: false, crits: 0, ...(how.ricochet ? { ricochet: true as const } : how.phantasm ? { phantasm: true as const } : how.familiar ? { familiar: true as const } : { thunderbolt: true as const }) });
  }
}

/** Lich King's Crown's ghosts rushing the boss at `to`: `ghosts` strikes,
 * each an arcanum's at `boost` (Phantasm's ATK Mult, its first level), with
 * Overseer's beam as the hero and they stand as the turn begins; they stop
 * once it falls. Edits the board's enemies; returns the shots and kills. */
export function ghostRush({ board, wrap, hero, beams }: Pick<VolleyTurn, "board" | "wrap" | "hero" | "beams">, to: { x: number; y: number }, ghosts: number, boost: number) {
  const shots: Shot[] = [], kills: VolleyKill[] = [], factor = beamFactor(beams, 0, shortWay(to.x - hero.x, wrap), to.y - hero.y);
  for (let i = 0; i < ghosts && !kills.length; i++) arcaneStrike(board, hero, to, snap(boost * factor), { from: to, tick: TURN_TICKS, phantasm: true }, shots, kills);
  return { shots, kills };
}

/** Whether an enemy `dx`, `dy` tiles from a bolt's target lies within
 * Thunderbolt Expansion's `radius` (tenths of a tile) of it, the target aside:
 * 1 tile reaches the four orthogonal tiles, 1.5 the diagonals, 2.5 a knight's move. */
export const inBoltSplash = (dx: number, dy: number, radius: number) => (dx || dy ? (dx * dx + dy * dy) * 100 <= radius * radius : false);
/** What Thunderbolt Amplifier multiplies a bolt by on an enemy `bolted` bolts
 * have hit before: `amplify` (in tenths, ×2.5 is 25) for each, added, as
 * Lifespring's Damage Amplification is (`springAmplify`); ×1 before any hit. */
export const boltAmplified = (amplify: number, bolted: number) => (amplify && bolted > 0 ? snap((amplify * bolted) / 10) : 1);

/** A turn's Thunderbolt: up to `bolts` random enemies of the floor the hero
 * stands on (`boltTargets`) take a bolt each, their ticks spread over the turn;
 * those left over strike next turn, unless no enemy remains to strike. Overseer's
 * beams multiply a bolt as the hero and they stand the tick it falls, and
 * Thunderbolt Amplifier (`amplify`) by the bolts that have hit its target
 * before, which the board counts (`markBolt`). Thunderbolt Expansion (`radius`)
 * strikes the floor's enemies round the target at the same boost, each through
 * its own DEF, a `splash` shot that draws no bolt and adds no hit to their count.
 * Edits the board's enemies; returns the shots, the kills and the bolts left. */
export function thunderbolts(turn: Pick<VolleyTurn, "wrap" | "hero" | "from" | "seed" | "beams"> & { board: VolleyTurn["board"] & Pick<Board, "markBolt"> }, rule: { boost: number; bolts: number; strike: number; amplify?: number; radius?: number }) {
  const { board, wrap, hero, seed, beams } = turn, walk = walkOf(turn), shots: Shot[] = [], kills: VolleyKill[] = [];
  const targets = boltTargets(board.floorEnemies?.(hero.x, hero.y) ?? [], rule.bolts, seed, rule.strike);
  targets.forEach(({ x, y }, i) => {
    const tick = 1 + Math.floor((i * (TURN_TICKS - 1)) / targets.length), at = heroAt(walk, tick, wrap);
    const factor = beamFactor(beams, tick, shortWay(x - at.x, wrap), y - at.y);
    const bolted = rule.amplify ? (foeOn(board.tile(x, y))?.bolted ?? 0) : 0;
    const boost = snap(rule.boost * factor * boltAmplified(rule.amplify ?? 0, bolted));
    const radius = rule.radius ?? 0;
    const splashed = radius ? (board.floorEnemies?.(hero.x, hero.y) ?? []).filter((e) => inBoltSplash(shortWay(e.x - x, wrap), e.y - y, radius)) : [];
    arcaneStrike(board, hero, { x, y }, boost, { from: { x, y }, tick, thunderbolt: true }, shots, kills);
    if (rule.amplify) board.markBolt?.(x, y);
    for (const e of splashed) arcaneStrike(board, hero, { x: e.x, y: e.y }, boost, { from: { x, y }, tick, thunderbolt: true, splash: true }, shots, kills);
  });
  const left = board.floorEnemies?.(hero.x, hero.y).length ? rule.bolts - targets.length : 0;
  return { shots, kills, left };
}

/** The tick Overseer Zap's bolt falls, half way through the turn. */
export const ZAP_TICK = TURN_TICKS / 2;
/** Overseer Zap: one bolt on a random enemy of the floor the hero stands on
 * that is in Overseer's beams at `ZAP_TICK` (`boltTargets`, fixed by the run and
 * `strike`), as Thunderbolt strikes, `boost` multiplied by the beams' Bonus.
 * None in the beams, none strikes. Edits the board's enemies; returns the shots and kills. */
export function overseerZap(turn: Pick<VolleyTurn, "board" | "wrap" | "hero" | "from" | "seed" | "beams">, rule: { boost: number; strike: number }) {
  const { board, wrap, hero, seed, beams } = turn, shots: Shot[] = [], kills: VolleyKill[] = [];
  if (!beams) return { shots, kills };
  const at = heroAt(walkOf(turn), ZAP_TICK, wrap);
  const inside = (board.floorEnemies?.(hero.x, hero.y) ?? []).filter(({ x, y }) => inBeams(beams, ZAP_TICK, shortWay(x - at.x, wrap), y - at.y));
  const [target] = boltTargets(inside, 1, seed, rule.strike, ZAP_SALT);
  if (target) arcaneStrike(board, hero, target, snap(rule.boost * beams.bonus), { from: { x: target.x, y: target.y }, tick: ZAP_TICK, thunderbolt: true }, shots, kills);
  return { shots, kills };
}

/** How far from a tile's center its corner lies, rounded up: the farthest a ghost can touch it from. */
const TILE_CORNER = 0.7072;

/** Phantasm's ghosts along the hero's walk, tick by tick from `first`: a ghost whose
 * body touches an enemy's tile is gone, and that enemy, any other whose tile it
 * touches, any within its blast of it and any within Phantasm Drain Radius (`drain`)
 * of a tile it touches take a strike of Arcanum Damage, walls or no walls. Overseer's beams multiply each as the hero and they stand that tick, and
 * Phantasm Stun (`stun`) stuns each one left standing for that many turns (`stunFor`).
 * The ticks sweep each ghost along the arc it turns that turn, however fast. Edits
 * the ghosts and the board's enemies; returns the shots, the kills and where each struck. */
export function ghostStrikes(turn: Pick<VolleyTurn, "wrap" | "hero" | "from" | "beams"> & { board: VolleyTurn["board"] & Pick<Board, "markStun"> }, rule: { boost: number; blast: number; spin: number; drain?: number; stun?: number }, s: PhantasmRun, first = 1) {
  const shots: Shot[] = [], kills: VolleyKill[] = [], struck: GhostStrike[] = [], { board, wrap, hero, beams } = turn;
  if (!ghostsOut(s).length) return { shots, kills, struck };
  const walk = walkOf(turn), step = walk.ux || walk.uy ? 1 : 0, ring = s.ring ?? s.ghosts?.length ?? 1, turns = (s.turns ?? 1) - 1;
  const reach = Math.ceil(100 * ((s.outer ? OUTER_RADIUS : RING_RADIUS) + step + Math.max(GHOST_RADIUS + TILE_CORNER + (rule.drain ?? 0), rule.blast)));
  let foes = enemiesWithin(board, walk, reach, wrap).map(({ x, y }) => ({ x, y, dx: shortWay(x - walk.x, wrap), dy: y - walk.y }));
  for (let tick = first; tick <= TURN_TICKS && foes.length && (s.ghosts || s.outer); tick++)
    for (const { slot, outer } of ghostsOut(s)) {
      const direction = outer ? outerDirection(turns, slot, rule.spin, tick) : ghostDirection(turns, slot, ring, rule.spin, tick);
      const radius = outer ? OUTER_RADIUS : RING_RADIUS, off = ghostOffset(direction, radius);
      const gx = (walk.ux * tick) / TURN_TICKS + off.x, gy = (walk.uy * tick) / TURN_TICKS + off.y;
      const touched = foes.filter((f) => touchesTile(f.dx - gx, f.dy - gy));
      if (!touched.length) continue;
      loseGhost(s, slot, outer);
      struck.push({ tick, x: walk.x + gx, y: walk.y + gy, direction, radius });
      const at = heroAt(walk, tick, wrap);
      const drain = rule.drain ?? 0, drained = (f: (typeof foes)[number]) => !!drain && touched.some((t) => inBlast(f.dx - t.dx, f.dy - t.dy, drain));
      for (const f of foes.filter((f) => touched.includes(f) || inBlast(f.dx - gx, f.dy - gy, rule.blast) || drained(f))) {
        arcaneStrike(board, hero, { x: f.x, y: f.y }, snap(rule.boost * beamFactor(beams, tick, shortWay(f.x - at.x, wrap), f.y - at.y)), { from: { x: f.x, y: f.y }, tick, phantasm: true }, shots, kills);
        const standing = rule.stun ? foeOn(board.tile(f.x, f.y)) : undefined, turns = standing ? stunFor(rule.stun!, standing.strength) : 0;
        if (turns) board.markStun?.(f.x, f.y, turns);
      }
      foes = foes.filter((f) => foeOn(board.tile(f.x, f.y)));
    }
  return { shots, kills, struck };
}

/** Lifespring's field, the hero at its center and `reach` (hundredths of a tile)
 * wide: the enemies in it, closest first, lose HP from `pool`, each at `rate` of its
 * Effect Waves' hits (a Shielded enemy's bubble cutting that), passing through
 * DEF, with no Lifesteal and no Armor Break, until the pool is spent. Given the tile
 * the hero stepped from (`entered`), only those it just came into range of, showing at
 * `tick`. Edits the board's enemies; returns the shots, the kills and what is left of the pool. */
export function lifespringContact({ board, wrap, hero }: { board: Pick<Board, "tile" | "clear" | "wound" | "markSpring">; wrap: number; hero: Player }, pool: number, reach: number, rate: (waves: number) => number, entered?: { x: number; y: number }, tick = TURN_TICKS) {
  const shots: Shot[] = [], kills: VolleyKill[] = [];
  let left = pool;
  for (const { x, y, tile } of enemiesWithin(board, hero, reach, wrap)) {
    if (!left) break;
    if (entered && inRange(shortWay(x - entered.x, wrap), y - entered.y, reach)) continue;
    // PALADIN's Critical Fury multiplies the field's hits.
    const enemy = tile.enemy, against = guarded(snap(taggedDamage(hero, enemy, rate(enemy.sprung ?? 0)) * (hero.fury ?? 1)), enemy);
    if (against <= 0) continue;
    const hit = fieldHit(left, enemy.hp, against), after = snap(Math.max(0, enemy.hp - hit.damage)), to = { x, y };
    left = hit.pool;
    const landed: Shot = { by: "hero", from: to, to, damage: hit.damage, tick, before: enemy.hp, hp: after, full: snap(enemy.hp + (tile.wound ?? 0)), lifespring: true };
    shots.push(landed);
    if (after > 0) {
      board.wound?.(x, y, hit.damage);
      board.markSpring?.(x, y, 0);
    } else {
      board.clear(x, y);
      landed.fell = enemy;
      kills.push({ enemy: { ...enemy, sprung: enemy.sprung ?? 0 }, at: to, instakill: false, crits: 0, lifespring: true });
    }
  }
  return { shots, kills, pool: left };
}

/** Necrotic Frost's decay as the turn ends: each enemy a field of `area` reaches gets
 * that field's effect, and every effect on an enemy ticks a step further, wherever it
 * stands now. Each step is `boost` of the hero's ATK against it, its Arcanum Damage, and
 * Overseer's beams multiply them as the hero and they stand, all through DEF (a Shielded
 * enemy's bubble still cutting it), with no Lifesteal and no Armor Break. An enemy takes
 * one shot however many effects are on it. With Necrotic Freeze (`freeze`), each field an
 * enemy left standing has entered since the last turn ended may stun it (`freezes`, drawing
 * `roll` once an entry), a longer stun on it kept, and the fields it stands in are kept on
 * its tile (`frosted`) to tell the next turn's entries. Edits the board's enemies; returns the shots and the kills. */
export function necroDecay({ board, wrap, hero, beams, changes }: Pick<VolleyTurn, "wrap" | "hero" | "beams"> & { board: Pick<Board, "tile" | "clear" | "wound" | "markNecro" | "markStun">; changes: Readonly<Record<string, Tile>> }, boost: number, area: FrostArea | undefined, freeze?: FrostFreeze & { roll: () => number }) {
  const shots: Shot[] = [], kills: VolleyKill[] = [], found = new Map<string, { x: number; y: number }>();
  if (area?.fields.length) for (const { x, y } of enemiesWithin(board, hero, area.radius + area.offset + 1, wrap)) found.set(point(x, y), { x, y });
  for (const k of Object.keys(changes)) {
    if (!changes[k]!.necro || found.has(k)) continue;
    const [x, y] = k.split(",").map(Number) as [number, number];
    found.set(k, { x, y });
  }
  for (const to of found.values()) {
    const { x, y } = to, tile = board.tile(x, y), enemy = foeOn(tile), dx = shortWay(x - hero.x, wrap), dy = y - hero.y;
    if (!enemy) continue;
    const touching = area ? fieldsOn(area, dx, dy) : [];
    if (!touching.length && !enemy.necro) continue;
    const { necro, units } = decayed(enemy.necro, touching);
    const damage = guarded(snap(attackAgainst(hero, enemy) * boost * (hero.arcaneCrit ?? 1) * (hero.fury ?? 1) * (hero.leadership ?? 1) * units * beamFactor(beams, TURN_TICKS, dx, dy)), enemy), left = snap(Math.max(0, enemy.hp - damage));
    const landed: Shot = { by: "hero", from: to, to, damage, tick: TURN_TICKS, before: enemy.hp, hp: left, full: snap(enemy.hp + (tile.wound ?? 0)), necro: true };
    if (damage > 0) shots.push(landed);
    if (left > 0) {
      if (damage > 0) board.wound?.(x, y, damage);
      board.markNecro?.(x, y, necro, freeze && touching);
      const turns = freeze && freezes(tile.frosted, touching, freeze, freeze.roll) ? stunFor(freeze.turns, enemy.strength) : 0;
      if (turns > (tile.stun ?? 0)) board.markStun?.(x, y, turns);
    } else {
      board.clear(x, y);
      landed.fell = enemy;
      kills.push({ enemy: { ...enemy, necro }, at: to, instakill: false, crits: 0, necro: true });
    }
  }
  return { shots, kills };
}

/** Voidwell Damage's turn (arcana.md): every enemy in the vortex, or its twin, a boss
 * or Greater Boss aside, loses `rate` hundredths of a percent of its total HP (its HP
 * now and its wounds), with no DEF, Shielded bubble, Lifesteal or Armor Break, so at 2%
 * 50 turns fell it, whatever it is. An enemy in both is struck once. Edits the board's
 * enemies; returns the shots and the kills. */
export function voidwellDamage({ board, wrap }: { board: Pick<Board, "tile" | "clear" | "wound">; wrap: number }, zone: VortexZone, rate: number) {
  const shots: Shot[] = [], kills: VolleyKill[] = [], seen = new Set<string>(), reach = Math.ceil(zone.radius);
  if (rate <= 0) return { shots, kills };
  for (const c of zone.twin ? [zone, zone.twin] : [zone])
    for (let y = Math.floor(c.y) - reach; y <= Math.ceil(c.y) + reach; y++)
      for (let across = Math.floor(c.x) - reach; across <= Math.ceil(c.x) + reach; across++) {
        const x = wrap ? ((across % wrap) + wrap) % wrap : across, k = point(x, y);
        if (seen.has(k)) continue;
        seen.add(k);
        const tile = board.tile(x, y), enemy = foeOn(tile);
        if (!enemy || isBoss(enemy) || !inVortex(zone, x, y)) continue;
        const full = snap(enemy.hp + (tile.wound ?? 0)), damage = snap((full * rate) / 10000), after = snap(enemy.hp - damage);
        // What rounding leaves of the last turn's share is no HP at all.
        const left = after > full * 1e-9 ? after : 0, to = { x, y };
        const landed: Shot = { by: "hero", from: to, to, damage: snap(enemy.hp - left), tick: TURN_TICKS, before: enemy.hp, hp: left, full, voidwell: true };
        shots.push(landed);
        if (left > 0) board.wound?.(x, y, landed.damage);
        else {
          board.clear(x, y);
          landed.fell = enemy;
          kills.push({ enemy, at: to, instakill: false, crits: 0, voidwell: true });
        }
      }
  return { shots, kills };
}

/** The Archer's arrow `shot` of the turn, fired from `from` at `tick`,
 * lands on its target: one strike's damage, its ATK multiplied by `boost`
 * and critical rolls counted, healing by Lifesteal; it wounds the enemy, or
 * clears it from the board and is returned as a kill. An arrow with a
 * `charge` (the percent Charged Shot added to its ATK) above 0 carries it,
 * for its glow and gold outline. */
function arrow({ board, seed, volleys, doomed, amber, retribution, holyPierce }: VolleyTurn, p: Player, from: { x: number; y: number }, tick: number, { x, y, tile }: InReach, crit: ReturnType<typeof critRule>, shot: number, boost: number, cards: number, charge: number, shots: Shot[]): VolleyKill | undefined {
  const enemy = tile.enemy;
  let applications = 0, superCrit = false;
  crit = critAgainst(crit, p, enemy);
  if (crit) {
    const sure = guaranteedCrits(crit.chance), rest = snap(crit.chance - 100 * sure);
    applications = sure + (tileRandom(x, y, (seed ^ ARROW_SALT ^ Math.imul(volleys.turn, 0x85ebca6b) ^ Math.imul(shot, 0xc2b2ae35)) | 0) * 100 < rest ? 1 : 0);
    superCrit = applications > 0 && landsSuperCrit(crit, tileRandom(x, y, (seed ^ ARROW_SALT ^ ARROW_SUPER_SALT ^ Math.imul(volleys.turn, 0x85ebca6b) ^ Math.imul(shot, 0xc2b2ae35)) | 0));
  }
  // PALADIN's Holy Ground: the arrow may meet no DEF, a fixed roll per run, turn and arrow.
  const pierced = !!holyPierce && tileRandom(x, y, (seed ^ ARROW_PIERCE_SALT ^ Math.imul(volleys.turn, 0x85ebca6b) ^ Math.imul(shot, 0xc2b2ae35)) | 0) * 100 < holyPierce;
  const struck = Math.max(0, arrowDamage(pierced ? { ...p, ignoreDef: true } : p, enemy, applications, crit?.factor ?? 1, boost, cards, superCrit ? crit!.superCrit!.factor : 1));
  // Soul Reaper's mark: an arrow that lands destroys the enemy.
  const own = doomed?.(x, y) ? Math.max(struck, enemy.hp) : struck, after = snap(Math.max(0, enemy.hp - own));
  // Mirror Vault: Retribution comes off after the arrow's own damage.
  const paid = retribution && retribution.pool > 0 && after > 0 ? Math.min(retribution.pool, after) : 0;
  if (paid) retribution!.pool = snap(retribution!.pool - paid);
  const damage = paid ? snap(own + paid) : own, left = snap(Math.max(0, enemy.hp - damage));
  const healed = p.lifesteal ? snap(Math.min(stealCeiling(facing(p, enemy)) - p.hp, (damage * p.lifesteal) / 100)) : 0;
  if (healed > 0) p.hp = snap(p.hp + healed);
  const landed: Shot = { by: "hero", from, to: { x, y }, damage, tick, ...(applications ? { crit: applications } : {}), ...(superCrit ? { superCrit: true as const } : {}), ...(charge > 0 ? { charge } : {}), ...(healed > 0 ? { healed } : {}),
    before: enemy.hp, hp: left, full: snap(enemy.hp + (tile.wound ?? 0)) };
  shots.push(landed);
  if (left > 0) {
    board.wound?.(x, y, damage, breaksArmor(p, enemy) ? p.armorBreak : 0, amber ?? 0);
    return undefined;
  }
  board.clear(x, y);
  landed.fell = enemy;
  // One arrow felling an enemy no arrow has struck is an instakill, as Mug pays it.
  return { enemy, at: { x, y }, instakill: !tile.wound && !tile.broken, crits: applications };
}
