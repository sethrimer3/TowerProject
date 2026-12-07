import { doorName, doorRule, drainsHp, keyWord, pickupGold } from "../doors.ts";
import type { HandBonus } from "../cards/cards.ts";
import { compounded, doorStat, foeStat, keyStat, type PowerBonus } from "../cards/powers.ts";
import type { ChestKind, Enemy, Mode, Tile, KeyColor } from "../entities.ts";
import { RARITY_TIERS } from "../equipment/balance.ts";
import { EQUIP_MATERIALS, itemDef } from "../equipment/catalog.ts";
import { snap } from "../exact.ts";
import { boostMaxHp } from "../progression/hero-stats.ts";
import type { EventMissionType } from "../events/catalog.ts";
import type { MissionType } from "../missions/catalog.ts";
import { MODES, type ModeProfile } from "../modes.ts";
import { noteKey, notesOf, tallyIn } from "../run-notes.ts";
import type { Drop, GainArt } from "../shown.ts";
import { HEART_DOOR_HP, hpCeiling, potionRestores, shardStat, type StepEffect, type StepRules } from "../step-effects.ts";
import { healUpTo } from "../combat.ts";
import { researched } from "../progression/archives.ts";
import { enemyStat, foodAmount, keyCount, wholeChange } from "../whole.ts";
import type { DeskHost } from "./desk.ts";
import type { ChestRoll, EquipmentLoot, RunPurse } from "./run-purse.ts";
import type { CardId } from "../cards/cards.ts";
import { FOOD_COLOR } from "../crates.ts";
import { countKill } from "../save/profile.ts";
import { rosterEntry } from "../enemies/roster.ts";
/** A crate's own rolls (`Game.crateRoll`): how many times over it pays, and whether it holds materials and a piece. */
export type CrateRoll = { times: number; supply: boolean; equipment: boolean };

/** What the run's finds read from the game and report back to it: the
 * purse they are paid through, the step rules a shard's stat is read by,
 * the missions and Event they count toward, and the gains, XP and heals
 * the board and HUD show. */
export interface FindsHost extends DeskHost {
  readonly mode: Mode;
  readonly purse: RunPurse;
  readonly stepRules: StepRules;
  /** What the cards of the run's hand give while held: a key's Gold, a
   * chest's chances of Supplies or Equipment. */
  readonly handBonus: HandBonus;
  /** What the card trees of the run's hand give: a key's, door's or
   * shard's Gold. */
  readonly powerBonus: PowerBonus;
  /** What Lifespring raises the kill of an enemy it touched by, paying its Health Bonus. */
  readonly arcana: { lifespringKill(enemy: Enemy): { gold: number; cells: number } | undefined };
  /** What Overseer Gold Bonus multiplies the Gold of a kill at `at` by: 1 outside Overseer's beams. */
  spotlightGold(at: { x: number; y: number }): number;
  /** What Voidwell Gold Bonus multiplies the Gold of a kill at `at` by: 1 outside a vortex. */
  voidwellGold(at: { x: number; y: number }): number;
  falconGold(at: { x: number; y: number }): number;
  /** A treasure chest's own rolls at (x, y): CHEST's Double and Triple, TORCH's Chest Lore. */
  chestRoll(x: number, y: number): ChestRoll;
  /** A crate's own rolls at (x, y): Double and Triple Crate's times over, Ore and Equipment Crate. */
  crateRoll(x: number, y: number): CrateRoll;
  /** The cards both hands hold. */
  readonly held: readonly CardId[];
  gainCardXp(id: CardId, xp: number): void;
  readonly missions: { record(type: MissionType, amount?: number, key?: string): void };
  readonly events: { record(type: EventMissionType, amount?: number, key?: string): void };
  gain(x: number, y: number, text: string, art?: GainArt | null, drop?: Drop, kind?: "door"): void;
  gainXp(enemy: Enemy, floor: number, scale?: number): void;
  /** Records a heal of `n` HP, already applied, rising at `at` (where the hero stands, unless given). */
  recordHeal(n: number, at?: { x: number; y: number }): void;
  /** The GEM card's Gems from a boss's kill and a chest's opening. */
  readonly gemFinder: { bossDrop(enemy: Enemy, at: { x: number; y: number }, killKey: string): void; chestDrop(x: number, y: number): void; crateDrop(x: number, y: number, chance: number, times: number): void };
}

/** The percent potion Boss Potion Drop gives. */
const BOSS_POTION: Tile = { kind: "potion", color: "red" };

/** What the run finds as it plays: a kill, an item taken, a chest or a door
 * opened. Each is paid through the purse (`RunPurse`, which gates Gold so
 * it is never paid twice), rises off the board as gains, counts toward the
 * missions, the Event and the run's notes, and is named on the status line.
 * The game decides when (a fight won, an arrow's kill, a step landed). */
/** A gain's words for `n` Rubies found. */
export const rubiesText = (n: number) => `+${n} ${n === 1 ? "Ruby" : "Rubies"}`;

export class Finds {
  constructor(private readonly host: FindsHost) {}

  /** Pays a kill at `at` (a fight won, or an arrow's): counted, its XP,
   * Silver, Gold, a Greater Boss's Lore, and what the enemy cards' trees
   * find with it (Lore, drops toward Equipment, Instakill Vigor's max HP).
   * Returns what it found, as the status line names it. `killCrit` says
   * whether the blow that felled it was critical; a shot or arcanum's kill
   * is one blow, so its crits are. */
  kill(enemy: Enemy, at: { x: number; y: number }, scale: number, instakill: boolean, crits?: number, killCrit = !!crits) {
    const { run, mode } = this.host, rules: ModeProfile = MODES[mode];
    run.kills++;
    const purse = this.host.purse, killKey = purse.killKey(enemy, at.x, at.y), key = `${mode}:${killKey}`;
    this.countKill(enemy, key);
    // The enemy cards' tiers count each roster species' kills for good.
    const species = rosterEntry(enemy);
    if (species) countKill(this.host.save, species.id);
    // GEM's Boss Gem Drop.
    this.host.gemFinder.bossDrop(enemy, at, killKey);
    const floor = rules.equivalentFloor(rules.progressAt(run, at.y));
    this.host.gainXp(enemy, floor, scale);
    // The gifts' ×3 and ×5 Drop Chance multiply everything the kill drops.
    const drops = purse.dropMultiplier(at.x, at.y);
    if (drops > 1) this.host.gain(at.x, at.y, `×${drops} drops!`, null);
    // Silver belongs to the run, so it isn't gated like Gold.
    const silver = purse.killSilver(enemy, floor, snap(scale * drops), at);
    const { gold, cells, rubies, equipment } = purse.enemyLoot(enemy, at.x, at.y, scale, instakill, this.host.arcana.lifespringKill(enemy), snap(this.host.spotlightGold(at) * this.host.voidwellGold(at) * this.host.falconGold(at)), drops);
    const cellsFound = cells ? [cellsText(cells)] : [], found = equipment.flatMap(equipmentGains), healed = this.bossPotion(enemy);
    for (const piece of equipment) {
      if (piece.item || piece.salvaged) this.host.events.record("equipment", 1, key);
      if (piece.item) this.host.save[mode].runFinds.equipment++;
    }
    // Gold, Silver and the rest, stacked a row each over the tile.
    this.drops(at, [
      ...(gold ? [{ text: `+${wholeChange(gold)} Gold`, art: { coin: "gold" as const } }] : []),
      { text: `+${wholeChange(silver)} Silver`, art: { coin: "silver" } },
      ...cellsFound.map((text) => ({ text, art: { cell: true as const } })),
      ...(rubies ? [{ text: rubiesText(rubies), art: { ruby: true as const } }] : []),
      ...found,
      ...(healed ? [{ text: `+${wholeChange(healed)} HP`, art: { tile: { ...BOSS_POTION } } }] : []),
    ]);
    if (healed) this.host.recordHeal(healed, at);
    // A weak enemy card's Instakill Vigor boosts max HP for the run, as HEAL's Potion Vigor does.
    const vigor = instakill ? foeStat(this.host.powerBonus, enemy, "InstakillMaxHp") : 0;
    if (vigor) {
      boostMaxHp(run, vigor);
      this.host.gain(at.x, at.y, `+${vigor}% max HP`, { heart: true, raised: true });
    }
    if (crits) this.host.events.record("crits", crits, key);
    // ROGUE's Critical Gold: a kill whose felling blow is a critical hit may pay 1 Gold more.
    const critGold = killCrit ? purse.critGold(enemy, at.x, at.y) : 0;
    if (critGold) this.host.gain(at.x, at.y, `Critical Gold +${wholeChange(critGold)}`, { coin: "gold" });
    return [...coinsText(gold, silver), ...cellsFound, ...found.map((g) => g.text), ...(healed ? [`Boss Potion +${wholeChange(healed)} HP`] : [])];
  }
  /** Boss Potion Drop, once researched: a boss's kill (a Greater Boss's
   * aside) gives the hero a percent potion, drunk at once wherever it
   * stands, healing as one picked up would (Potion %, HEAL's tree and
   * equipment's potion yield), up to the Overheal ceiling. Returns the HP healed. */
  private bossPotion(enemy: Enemy) {
    const p = this.host.run.player, rules = this.host.stepRules;
    if (enemy.strength !== "boss" || p.hp <= 0 || !researched(this.host.save.archives, "bossPotion")) return 0;
    const heal = snap(potionRestores(BOSS_POTION, p.maxHp, rules) * (rules.yields?.potion ?? 1));
    const healed = snap(healUpTo(p.hp, heal, hpCeiling(p.maxHp, rules)) - p.hp);
    p.hp = snap(p.hp + healed);
    return healed;
  }
  /** A kill counts toward the missions and the Event for its strength, once
   * a `key` (the mode and the kill's loot key). */
  private countKill(enemy: Enemy, key: string) {
    const s = enemy.strength;
    const type: MissionType & EventMissionType = s === "boss" || s === "greaterBoss" ? "bosses" : s === "strong" ? "strong" : s === "elite" ? "elite" : "basic";
    this.host.missions.record(type, 1, key);
    this.host.events.record(type, 1, key);
  }
  /** Pickup rewards and treasure payouts; stats were already applied. */
  pickup(t: Tile, x: number, y: number, outcome: StepEffect) {
    const { missions, events } = this.host, text = pickupText(t, outcome, this.host.stepRules);
    this.notePickup(t, outcome);
    if (text) {
      // A potion raises no sprite, only its heal, a blue +N over the hero
      // (`recordHeal`), so it never covers what rises with it.
      if (t.kind === "crate") this.host.gain(x, y, text, { kit: "ui-food", color: FOOD_COLOR });
      else if (t.kind !== "potion") this.host.gain(x, y, text, { tile: { ...t } });
      // A key card held pays its Gold on top of the key's own, and KEY's
      // tree raises it; ATK UP's and DEF UP's trees raise a shard's.
      const tree = this.host.powerBonus;
      if (t.kind === "key") this.pickupGold(t, { x, y }, this.host.handBonus.keys[t.color!]?.gold, compounded(tree.keyGold, keyStat(tree, t.color!, "KeyGold")));
      else this.pickupGold(t, { x, y }, 0, t.kind === "attack" ? tree.attackShardGold : t.kind === "defense" ? tree.defenseShardGold : 0);
      if (t.kind === "potion") this.host.recordHeal(outcome.healed);
      // KEY's Key Heal and Key Overheal rise as a blue +N, as a potion's heal does.
      if (t.kind === "key" && outcome.healed) this.host.recordHeal(outcome.healed);
      // HEAL's tree finds Silver with each potion, KEY's with each key, and ATK UP's and DEF UP's with each shard.
      const silverFound = t.kind === "potion" ? tree.potionSilver : t.kind === "key" ? snap(tree.keySilver + keyStat(tree, t.color!, "KeySilver"))
        : t.kind === "attack" ? tree.attackShardSilver : t.kind === "defense" ? tree.defenseShardSilver : 0;
      if (silverFound) {
        const silver = this.host.purse.silverAt(silverFound, x, y);
        if (silver) this.host.gain(x, y, `+${wholeChange(silver)} Silver`, { coin: "silver" }, true);
      }
      if (t.kind === "potion") missions.record("potions", 1, this.missionKey({ x, y }));
      if (t.kind === "potion") events.record("potions", 1, this.missionKey({ x, y }));
      if (t.kind === "key" && t.color !== "yellow") missions.record(t.color === "blue" ? "blueKeys" : "redKeys", 1, this.missionKey({ x, y }));
      this.host.message = text;
    }
    if (t.kind === "treasure") this.treasure(x, y, t.chest ?? "plain");
    if (t.kind === "crate") this.crate(x, y);
  }
  /** A crate opened at (x, y), its Food already taken: CRATE's XP
   * while either hand holds it, and what its powers add (Treasure Crate's
   * Gold, Ore and Equipment Crate's finds, Gem Crate's Gem), each times
   * over by Double and Triple Crate, whose multiplier flashes over it.
   * A Proving Grounds arena's crates pay through it too (`TrialSession`). */
  crate(x: number, y: number) {
    const host = this.host, tree = host.powerBonus, roll = host.crateRoll(x, y);
    if (host.held.includes("crate")) host.gainCardXp("crate", 1);
    host.gemFinder.crateDrop(x, y, tree.crateGem, roll.times);
    const loot = host.purse.crate(x, y, tree.crateGold, roll.supply, roll.equipment, roll.times);
    if (roll.times > 1) host.gain(x, y, `×${roll.times}`, { multiplier: roll.times }, true);
    if (!loot) return;
    const found = loot.pieces.flatMap(equipmentGains);
    for (const piece of loot.pieces) {
      if (piece.item || piece.salvaged) host.events.record("equipment", 1, this.missionKey({ x, y }));
      if (piece.item) host.save[host.mode].runFinds.equipment++;
    }
    this.drops({ x, y }, [...(loot.gold ? [{ text: `+${wholeChange(loot.gold)} Gold`, art: { coin: "gold" as const } }] : []), ...found]);
    const more = [...(loot.gold ? [`+${wholeChange(loot.gold)} Gold`] : []), ...found.map((g) => g.text)];
    if (more.length) host.message = [host.message, ...more].filter(Boolean).join(" · ");
  }
  /** Gold Bonus's Gold for taking `t` (a torch when null) off the floor at
   * `at`, or opening it (a door), `more` added to its Pickup Gold and the
   * whole raised by `percent` (a card tree's), rising in a row of its own
   * with the item's gains (a door's last key or HP) where it has some. */
  pickupGold(t: Tile | null, at: { x: number; y: number }, more = 0, percent = 0) {
    const gold = this.host.purse.pickupGold(at.x, at.y, snap(pickupGold(t) + (more ?? 0)), percent);
    if (gold) this.host.gain(at.x, at.y, `+${wholeChange(gold)} Gold`, { coin: "gold" }, true);
  }
  /** A pickup counted in the run's notes: a key (by colour, under a
   * badge's scale), a potion, or an ATK or DEF shard. */
  private notePickup(t: Tile, outcome: StepEffect) {
    const run = this.host.run, notes = notesOf(run);
    if (!notes) return;
    if (t.kind === "key") noteKey(run, t.color!, outcome.keyAmount ?? 1);
    else if (t.kind === "potion") notes.potions++;
    else if (t.kind === "attack") notes.attackShards++;
    else if (t.kind === "defense") notes.defenseShards++;
  }
  /** A treasure chest: counted, and paid once per physical chest (reopening
   * can't pay it again). It may be a Supply or Equipment Chest
   * (`kind`, fixed as its floor was generated under the run's `chestOdds`). */
  treasure(x: number, y: number, kind: ChestKind) {
    const host = this.host, roll = host.chestRoll(x, y);
    host.run.treasures++;
    // GEM's Gems in Chests.
    host.gemFinder.chestDrop(x, y);
    host.events.record("chests", 1, this.missionKey({ x, y }));
    // CHEST's tree finds Silver with each chest, as HEAL's does with each potion.
    const silverFound = host.powerBonus.chestSilver, silver = silverFound ? host.purse.silverAt(snap(silverFound * roll.multiplier), x, y) : 0;
    const loot = host.purse.treasure(x, y, kind, roll);
    if (!loot) {
      if (silver) host.gain(x, y, `+${wholeChange(silver)} Silver`, { coin: "silver" });
      return;
    }
    const pieces = [loot.equipment, ...loot.more], found = pieces.flatMap(equipmentGains);
    for (const piece of pieces) {
      if (piece?.item || piece?.salvaged) host.events.record("equipment", 1, this.missionKey({ x, y }));
      if (piece?.item) host.save[host.mode].runFinds.equipment++;
    }
    const cells = loot.cells ? [{ text: cellsText(loot.cells), art: { cell: true as const } }] : [];
    // The Gold at the tile, its Silver, Lore and what a Supply or Equipment Chest holds below it, rising together.
    this.drops({ x, y }, [{ text: `+${wholeChange(loot.gold)} Gold`, art: { coin: "gold" } }, ...(silver ? [{ text: `+${wholeChange(silver)} Silver`, art: { coin: "silver" as const } }] : []), ...cells, ...found]);
    // Double and Triple flash their multiplier over the chest.
    if (roll.multiplier > 1) host.gain(x, y, `×${roll.multiplier}`, { multiplier: roll.multiplier }, true);
    const named = loot.kind === "supply" ? ["Supply Chest"] : loot.kind === "equipment" ? ["Equipment Chest"] : [];
    host.message = [...named, ...(roll.multiplier > 1 ? [`×${roll.multiplier}`] : []), `+${wholeChange(loot.gold)} Gold`, ...(silver ? [`+${wholeChange(silver)} Silver`] : []), ...cells.map((c) => c.text), ...found.map((g) => g.text)].join(" · ");
  }
  /** Each key the door took rises from it with a minus sign; a door that
   * takes HP (a Heart Door, down to 1, or a Wooden Door broken without a
   * key) raises a heart with the HP it took (a toll, not damage: it never
   * costs an area's mastery), `drained` before DOOR's Door Heal, which
   * rises after it. A door DOOR's Secret Knock opened takes nothing. */
  door(t: Tile, outcome: StepEffect, drained: number, at: { x: number; y: number }) {
    const host = this.host, keysSpent = outcome.keysSpent, amount = outcome.keyAmount ?? 1, n = keysSpent.length, rule = doorRule(t), notes = notesOf(host.run);
    if (notes) tallyIn(notes.doors, doorName(t));
    const each = (color: KeyColor) => outcome.keyAmounts?.[color] ?? amount;
    for (const color of keysSpent) host.gain(at.x, at.y, `−${keyCount(each(color))} ${keyWord(color)}`, { tile: { kind: "key", color }, spent: true }, undefined, "door");
    if (!outcome.free && (!n || (drainsHp(rule) && drained > 0))) host.gain(at.x, at.y, `−${wholeChange(drained)} HP`, { heart: true }, undefined, "door");
    // DOOR's Door Heal rises from the door as a blue +N, with the door's Gold.
    if (outcome.healed) host.recordHeal(outcome.healed, at);
    // DOOR's tree raises a door's Gold, and finds Silver with it; the door cards' add to both for their doors.
    const tree = host.powerBonus;
    this.pickupGold(t, at, 0, doorStat(tree, t, "Gold"));
    const doorSilver = doorStat(tree, t, "Silver");
    if (doorSilver) {
      const silver = host.purse.silverAt(doorSilver, at.x, at.y);
      if (silver) host.gain(at.x, at.y, `+${wholeChange(silver)} Silver`, { coin: "silver" }, true);
    }
    const total = snap(keysSpent.reduce((sum, color) => sum + each(color), 0));
    const spent = total === n ? `${n} key${n === 1 ? "" : "s"} spent` : `${keyCount(total)} keys spent`;
    if (outcome.free) host.message = `${doorName(t)} opened · Secret Knock`;
    else if (rule.type === "wood" && !n) host.message = `${doorName(t)} broken down · −${wholeChange(drained)} HP`;
    else host.message = `${doorName(t)} opened${n ? ` · ${spent}` : ""}${drainsHp(rule) ? (host.run.player.hp > HEART_DOOR_HP ? " · HP drained" : " · HP drained to 1") : ""}`;
  }
  /** Raises the Gold and Silver just found from `at`, each only when some
   * was; a kill always shows its Silver. */
  coins(at: { x: number; y: number }, gold: number, silver: number, alwaysSilver = true) {
    if (gold) this.host.gain(at.x, at.y, `+${wholeChange(gold)} Gold`, { coin: "gold" });
    if (silver || alwaysSilver) this.host.gain(at.x, at.y, `+${wholeChange(silver)} Silver`, { coin: "silver" });
  }
  /** Queues `drops` (a kill's or a chest's) to rise from `at` together,
   * stacked a row apart from row `top` down. */
  private drops(at: { x: number; y: number }, drops: { text: string; art: GainArt }[], top = 0) {
    drops.forEach(({ text, art }, i) => this.host.gain(at.x, at.y, text, art, true));
  }
  /** What a kill or pickup at `at` counts as for the missions: the mode
   * and its loot key, so a tile never counts twice. */
  private missionKey(at: { x: number; y: number }) {
    const { mode, run } = this.host;
    const rules: ModeProfile = MODES[mode];
    return `${mode}:${rules.lootKey(run, at.x, at.y)}`;
  }
}

/** Lore found, as "+3 Lore" (to two decimals when a badge's scale left
 * a fraction). */
const cellsText = (cells: number) => `+${keyCount(cells)} Lore`;
/** What a chest gave toward Equipment: the status line's words for each, and
 * the icon that rises off the board for it (a material with its count, or
 * the piece itself). */
function equipmentGains(loot: EquipmentLoot | null): { text: string; art: GainArt }[] {
  if (!loot) return [];
  const gains: { text: string; art: GainArt }[] = [];
  if (loot.materials) gains.push({ text: `+${loot.materials.quantity} ${EQUIP_MATERIALS[loot.materials.id].name}`, art: { equipMaterial: loot.materials.id, quantity: loot.materials.quantity } });
  if (loot.item) gains.push({ text: `${RARITY_TIERS[loot.item.rarity].name} ${itemDef(loot.item.def)!.name}!`, art: { equipPiece: loot.item.def, rarity: loot.item.rarity } });
  if (loot.salvaged) gains.push({ text: `${loot.salvaged.auto ? "Auto-salvaged" : "Inventory full"} · +${loot.salvaged.quantity} ${EQUIP_MATERIALS[loot.salvaged.id].name}`, art: { equipMaterial: loot.salvaged.id, quantity: loot.salvaged.quantity } });
  return gains;
}
/** A kill's Gold (when it paid any) and Silver, as the status line names them. */
const coinsText = (gold: number, silver: number) => [...(gold ? [`+${wholeChange(gold)} Gold`] : []), `+${wholeChange(silver)} Silver`];
/** What picking up `t` shows: the key, the HP a potion healed, or the
 * shard's stat under `rules`; null for anything else. */
function pickupText(t: Tile, outcome: StepEffect, rules: StepRules) {
  switch (t.kind) {
    case "key": return `+${keyCount(outcome.keyAmount ?? 1)} ${keyWord(t.color ?? "yellow")}`;
    case "potion": return `+${wholeChange(outcome.healed)} HP`;
    case "attack": return `+${enemyStat(shardStat(t, rules))} attack`;
    case "defense": return `+${enemyStat(shardStat(t, rules))} defense`;
    case "crate": return `+${foodAmount(outcome.food ?? 0)} Food`;
    default: return null;
  }
}
