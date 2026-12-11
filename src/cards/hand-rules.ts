import { BADGES, badgeOn, badgesOn, badgeValue, type RunBadge } from "./badges.ts";
import type { Board } from "../board.ts";
import { keyWord, type DoorDiscounts } from "../doors.ts";
import { keyCount } from "../whole.ts";
import { CARD_IDS, SMELTS, TRADERS, isSmelt, isTrader, linkedToNext, walkAll, type CardId, type CardRules, type HandAt, type SmeltCard, type TraderCard } from "./cards.ts";
import type { KeyColor, Mode } from "../entities.ts";
import type { Run } from "../runs.ts";
import type { Save } from "../save/shape.ts";
import { snap } from "../exact.ts";
import { point } from "../entities.ts";
import { MODES, type ModeProfile } from "../modes.ts";
import { drawAt } from "../random.ts";
import { levelsOf, smeltStat, tradeStat, powerBonus, runPowers } from "./powers.ts";

/** Mixed into the run seed to start Skip's stream of rolls. */
const SKIP_SALT = 0x5c1b7;

/** What the hand rules read from the game, each time (an erase replaces
 * the save, and a new run or a mode change the run): the save, the active run
 * and its board, the mode, the hand, Key Efficiency's cost and the door
 * cards' discounts. */
export interface HandHost {
  readonly save: Save;
  readonly run: Run;
  readonly world: Board;
  readonly mode: Mode;
  readonly hand: readonly CardId[];
  readonly keyCost: number;
  /** The percent less each kind of door costs (`HandAt.doorOff`). */
  readonly doorOff?: DoorDiscounts;
  /** The most HP the hero may hold: max HP, raised by Overheal. */
  readonly hpCeiling: number;
  /** Overheal now, in thousandths of max HP (`Game.overheal`). */
  readonly overheal: number;
  /** The Gems lying on the hero's floor: GEM's targets. */
  readonly gemFinder: { readonly gems: readonly { x: number; y: number }[] };
  /** The Golden Scarabs lying on the hero's floor: SCARAB's targets. */
  readonly scarabFinder: { readonly scarabs: readonly { x: number; y: number }[] };
  /** The key colours no lock here takes (a trial's): a trader of one can't act. */
  readonly keyless?: ReadonlySet<KeyColor>;
}

/** What the hand's cards may do now (the hand rules): their badges' rules
 * and the marks and cooldowns they keep by floor, Skip's stream of rolls,
 * the tiles Ignore marked, and whether a card that acts in place can act.
 * It is where the hand plans from (`HandAt`): `planHand`, `planTarget` and
 * `explainStuck` take it. Everything it keeps lives in the run, so
 * reloads keep it; inside the forest no badge has a rule. */
export class HandRules implements HandAt {
  constructor(private readonly host: HandHost) {}

  get world() {
    return this.host.world;
  }
  get run() {
    return this.host.run;
  }
  get keyCost() {
    return this.host.keyCost;
  }
  get doorOff() {
    return this.host.doorOff;
  }
  /** The most HP the smelts and badge heals may heal to: max HP, raised by Overheal. */
  get hpCeiling() {
    return this.host.hpCeiling;
  }
  get overheal() {
    return this.host.overheal;
  }
  /** The tiles Gems lie on, GEM's targets (`HandAt.gems`). */
  get gems(): ReadonlySet<string> {
    return new Set(this.host.gemFinder.gems.map((g) => point(g.x, g.y)));
  }
  /** The tiles Golden Scarabs lie on, SCARAB's targets (`HandAt.scarabs`). */
  get scarabs(): ReadonlySet<string> {
    return new Set(this.host.scarabFinder.scarabs.map((s) => point(s.x, s.y)));
  }
  /** For each card of the hand, whether it is linked to the next (Card
   * Groups): the run's links, or in the forest the saved ones. */
  get links(): readonly boolean[] {
    const run = this.run;
    return linkedToNext(this.host.hand, run.hand ? run.links ?? [] : this.host.save.cardLinks);
  }
  /** The floor card badges count by: the Tower floor, or the Delve's
   * equivalent floor where the hero stands. */
  get floor() {
    const rules: ModeProfile = MODES[this.host.mode];
    return rules.equivalentFloor(rules.progressAt(this.run, this.run.player.y));
  }

  /** What card `card`'s badges change about planning it (`planHand`
   * asks), each badge's rules together: a gate closes it while its
   * condition fails (any one closed closes it), and Stairward and Skip Open
   * Nodes count only on floors they aren't cooling down on. */
  cardRules(card: CardId): CardRules | undefined {
    if (this.run.outside) return undefined;
    let rules: CardRules | undefined;
    for (const badge of badgesOn(this.run.badges, card)) {
      const r = this.badgeRules(card, badge);
      if (!r) continue;
      const closed = rules?.closed || r.closed;
      rules = { ...rules, ...r };
      if (closed) rules.closed = true;
    }
    return rules;
  }
  /** What one of card `card`'s badges changes about planning it. */
  private badgeRules(card: CardId, badge: RunBadge): CardRules | undefined {
    const v = badgeValue(badge.id, badge.level, badge.pick), p = this.run.player;
    switch (badge.id) {
      case "hpGate": return { closed: !(p.hp < snap((p.maxHp * v) / 100)) };
      case "yellowGate": return { closed: !(p.keys.yellow < v) };
      case "blueGate": return { closed: !(p.keys.blue < v) };
      case "redGate": return { closed: !(p.keys.red < v) };
      case "yellowAtLeast": return { closed: !(p.keys.yellow >= v) };
      case "blueAtLeast": return { closed: !(p.keys.blue >= v) };
      case "redAtLeast": return { closed: !(p.keys.red >= v) };
      case "stairward": return this.cooled("stairward", v) ? { stairward: true } : undefined;
      case "skipOpen": return this.cooled("skipOpen", v) ? { skipOpen: { skipped: new Set(this.skipMarks), skip: (x, y) => this.skipTile(x, y) } } : undefined;
      case "charge": return { charge: v };
      case "effective": case "dampen": return { scale: this.scaleOf(card) };
      case "deprioritize": {
        const m = this.floorMarks;
        if (m.bangs.length) return { bang: new Set(m.bangs) };
        return m.made < v ? { deprioritize: (x, y) => this.markTile(x, y) } : { closed: true };
      }
      default: return undefined;
    }
  }
  /** Whether card `id`'s committed path is dropped because its gate badge
   * (HP <, GK ≥, …) no longer holds: walking on, Regen may have lifted HP
   * past an HP < limit. A focused card ignores its gate. */
  gateShut(id: CardId) {
    if (id === this.run.focused || !badgesOn(this.run.badges, id).some((b) => BADGES[b.id].kind === "gate")) return false;
    return !!this.cardRules(id)?.closed;
  }
  /** What card `card`'s Effective or Dampen multiplies its target's effect
   * by when it activates: 1 with neither. */
  scaleOf(card: CardId) {
    const badge = badgesOn(this.run.badges, card).find((b) => BADGES[b.id].kind === "scale");
    if (!badge || this.run.outside) return 1;
    const v = badgeValue(badge.id, badge.level, badge.pick);
    return (100 + (badge.id === "effective" ? v : -v)) / 100;
  }

  /** STAIRS' tree's Stair Skip chance, in percent: its stairs climb two
   * floors as Skip on STAIRS does. */
  private get stairSkip() {
    return runPowers(this.run).stairSkip;
  }
  /** Whether Skip on card `card` (or, on STAIRS, its tree's Stair Skip)
   * rolls for its target at (x, y): never for a boss, the Delve's STAIRS
   * card's climb (no stairs) or a torch (no tile to vanish). */
  rollsSkip(card: CardId, x: number, y: number) {
    if (this.run.outside || card === "torch") return false;
    if (!badgeOn(this.run.badges, card, "skip") && !(card === "stairs" && this.stairSkip > 0)) return false;
    const t = this.world.tile(x, y);
    if (t.kind === "enemy" && (t.enemy!.strength === "boss" || t.enemy!.strength === "greaterBoss")) return false;
    return card !== "stairs" || t.kind === "stairs";
  }
  /** Whether Skip's next roll falls under card `card`'s chance (its Skip
   * badge's and, on STAIRS, Stair Skip's, added): the next number of its
   * own stream, started from the run seed (the floors' seed), so a run of
   * the same seed played the same way skips the same targets. The roll
   * isn't spent until `skipRolled`. */
  skipHits(card: CardId) {
    const badge = badgeOn(this.run.badges, card, "skip");
    const chance = (badge ? badgeValue(badge.id, badge.level, badge.pick) : 0) + (card === "stairs" ? this.stairSkip : 0);
    return drawAt(this.run.seed ^ SKIP_SALT, this.run.skipRolls ?? 0) < chance / 100;
  }
  /** Skip's roll is spent: the stream moves on (`run.skipRolls` counts
   * those drawn). */
  skipRolled() {
    this.run.skipRolls = (this.run.skipRolls ?? 0) + 1;
  }

  /** Deprioritize's marks on this floor: none yet on a floor it hasn't
   * marked. */
  private get floorMarks() {
    const m = this.run.marks, floor = this.floor;
    return m && !this.run.outside && m.floor === floor ? m : { floor, made: 0, tiles: [] as string[], bangs: [] as string[] };
  }
  /** Deprioritize passes over (x, y): marked ? for the rest of the floor. */
  private markTile(x: number, y: number) {
    const m = (this.run.marks = this.floorMarks), k = `${x},${y}`;
    if (!m.tiles.includes(k)) m.tiles.push(k);
    m.made++;
  }
  /** The tiles marked ? on this floor, which no card's path crosses
   * (`planHand` reads it). */
  get marked(): ReadonlySet<string> {
    return new Set(this.floorMarks.tiles);
  }
  /** The ? and ! marks on this floor, for the board. */
  get badgeMarks() {
    const m = this.floorMarks;
    return { asked: m.tiles, bangs: m.bangs };
  }
  /** The hand is stuck: the ? nearest the hero by walk becomes !, which
   * Deprioritize's card heads for. False with none left to raise. */
  raiseBang() {
    const m = this.floorMarks;
    if (!m.tiles.length) return false;
    const away = walkAll(this, this.run.player, m.tiles);
    const far = (t: string) => away.get(t) ?? Infinity;
    const k = m.tiles.reduce((best, t) => (far(t) < far(best) ? t : best));
    this.run.marks = { ...m, tiles: m.tiles.filter((t) => t !== k), bangs: [...m.bangs, k] };
    return true;
  }
  /** Stepping on a marked tile clears its mark. */
  unmark(x: number, y: number) {
    const m = this.run.marks, k = `${x},${y}`;
    if (!m || (!m.tiles.includes(k) && !m.bangs.includes(k))) return;
    this.run.marks = { ...m, tiles: m.tiles.filter((t) => t !== k), bangs: m.bangs.filter((t) => t !== k) };
  }
  /** Whether card `id` rests greyed out for the rest of the floor:
   * Deprioritize with every mark made and no ! to head for. */
  cardResting(id: CardId) {
    const badge = badgeOn(this.run.badges, id, "deprioritize");
    if (!badge || this.run.outside) return false;
    const m = this.floorMarks;
    return !m.bangs.length && m.made >= badgeValue(badge.id, badge.level, badge.pick);
  }

  /** Whether a cooling-down badge works on this floor: never used, used
   * on this floor already, or `every` floors on from the last it worked on. */
  private cooled(kind: "stairward" | "skipOpen", every: number) {
    const last = this.run.badgeFloors?.[kind], floor = this.floor;
    return last === undefined || last === floor || floor - last >= every;
  }
  /** A cooling-down badge works on this floor: it rests from here. */
  private markUsed(kind: "stairward" | "skipOpen") {
    (this.run.badgeFloors ??= {})[kind] = this.floor;
  }
  /** A new plan for card `id` under Stairward counts as its use. */
  coolDown(id: CardId) {
    if (badgeOn(this.run.badges, id, "stairward") && this.cardRules(id)?.stairward) this.markUsed("stairward");
  }
  /** The doors and monsters Skip Open Nodes passed over on this floor, as
   * points, for the planner and the board's marks. */
  get skipMarks(): string[] {
    const skipped = this.run.skipped;
    return skipped && !this.run.outside && skipped.floor === this.floor ? skipped.tiles : [];
  }
  /** Skip Open Nodes passes over (x, y) for the rest of the floor. */
  private skipTile(x: number, y: number) {
    const floor = this.floor;
    if (this.run.skipped?.floor !== floor) this.run.skipped = { floor, tiles: [] };
    const k = `${x},${y}`;
    if (!this.run.skipped.tiles.includes(k)) this.run.skipped.tiles.push(k);
    this.markUsed("skipOpen");
  }

  /** The tiles Ignore marked on this floor, which no card's path nor
   * Target's crosses (`planHand` reads it). */
  get ignored(): ReadonlySet<string> {
    const m = this.run.ignored;
    return new Set(m && !this.run.outside && m.floor === this.floor ? m.tiles : []);
  }
  /** Ignore marks (x, y) for the rest of the floor; false for a tile it
   * can't take: a wall, the hero's own, or one already ignored. */
  ignore(x: number, y: number) {
    const p = this.run.player, k = `${x},${y}`;
    if (this.world.tile(x, y).kind === "wall" || (p.x === x && p.y === y) || this.ignored.has(k)) return false;
    const floor = this.floor;
    if (this.run.ignored?.floor !== floor) this.run.ignored = { floor, tiles: [] };
    this.run.ignored.tiles.push(k);
    return true;
  }

  /** Whether a card that acts in place can act now (`planHand` asks),
   * inside a run only: a trader (GK -> BK, BK -> RK) while the keys
   * it trades are held (`tradeCost`), and a smelt (Smelt GK, BK, RK) while
   * the key it takes is held (`smeltCost`) and its whole heal would land
   * under the Overheal ceiling. A trader is refused whose key no lock here
   * takes (a trial's, `HandHost.keyless`). */
  canAct(card: CardId) {
    if (this.run.outside) return false;
    const p = this.run.player;
    if (isTrader(card)) return !this.host.keyless?.has(TRADERS[card].to) && p.keys[TRADERS[card].from] >= this.tradeCost(card);
    if (isSmelt(card)) return p.keys[SMELTS[card].color] >= this.smeltCost(card) && snap(this.hpCeiling - p.hp) >= this.smeltHeal(card);
    return false;
  }
  /** Why card `card`, one that acts in place, can't act now (`canAct`), in
   * the player's words: no lock here for a trade's key, the keys a trade or
   * smelt still needs, or HP too high for a smelt's whole heal; "" when it can. */
  refusal(card: CardId) {
    if (this.canAct(card)) return "";
    const p = this.run.player;
    const needs = (color: KeyColor, n: number, act: string) =>
      `Needs ${n === 1 ? `a ${keyWord(color)}` : `${keyCount(n)} ${keyWord(color)}s`} to ${act}.`;
    if (isTrader(card)) {
      const { from, to } = TRADERS[card];
      return this.host.keyless?.has(to) ? `No lock here takes a ${keyWord(to)}.` : needs(from, this.tradeCost(card), "trade");
    }
    if (isSmelt(card)) {
      const { color } = SMELTS[card], cost = this.smeltCost(card);
      return p.keys[color] < cost ? needs(color, cost, "smelt") : "HP is too high to smelt.";
    }
    return "";
  }
  /** Times card `card`, one that acts in place, has acted this run. */
  cardUses(card: CardId) {
    return this.run.cardUses?.[card] ?? 0;
  }
  /** What the cards' powers give the hand's cards that act in place: by
   * the run's copy of their levels inside it and by the save's in the forest
   * (what the next run goes in with). */
  private get inPlaceTree() {
    return (this.run.outside ? powerBonus(levelsOf(this.host.save, CARD_IDS)) : runPowers(this.run));
  }
  /** The keys trader `card` takes a trade: its 3, less its tree's Efficiency. */
  tradeCost(card: TraderCard) {
    const { keys, to } = TRADERS[card], off = Math.min(100, tradeStat(this.inPlaceTree, to, "TradeCost"));
    return snap((keys * (100 - off)) / 100);
  }
  /** The key smelt `card` takes a smelt: 1, less its tree's Efficiency. */
  smeltCost(card: SmeltCard) {
    return snap((100 - Math.min(100, smeltStat(this.inPlaceTree, SMELTS[card].color, "SmeltCost"))) / 100);
  }
  /** Smelt `card`'s percent of max HP healed: its 10%, 30% or 90%, and its tree's Smelt Heal. */
  smeltPercent(card: SmeltCard) {
    return snap(SMELTS[card].percent + smeltStat(this.inPlaceTree, SMELTS[card].color, "SmeltHeal"));
  }
  /** Smelt `card`'s Gold before Gold Bonus: its 2, 4 or 8, and its tree's Smelt Gold. */
  smeltGold(card: SmeltCard) {
    return snap(SMELTS[card].gold + smeltStat(this.inPlaceTree, SMELTS[card].color, "SmeltGold"));
  }
  /** Smelt `card`'s heal: its percent (`smeltPercent`) of max HP. */
  smeltHeal(card: SmeltCard) {
    return snap((this.run.player.maxHp * this.smeltPercent(card)) / 100);
  }
}
