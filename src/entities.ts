/** The board's pieces: its tiles, the enemies, torches and hero on them, and where they stand. This module imports nothing, so anything can use it. */
export type KeyColor = "yellow" | "blue" | "red";
export type Kind =
  | "wall"
  | "floor"
  | "enemy"
  | "key"
  | "door"
  | "potion"
  | "attack"
  | "defense"
  | "reward"
  | "treasure"
  | "crate"
  | "openedChest"
  | "stairs"
  | "oneway";
/** How hard a generator asked an enemy to be. Strong and elite enemies wear
 * a brighter glow and rank chevrons, and weak ones a chevron pointing down,
 * so the player can tell them apart. A
 * boss guards the way up at the end of every ten floors, and a Greater
 * Boss appears on a Tower floor whose every torch is put out. */
export type EnemyStrength = "weak" | "normal" | "strong" | "elite" | "boss" | "greaterBoss";
/** Which of an enemy's stats lead (enemies/curves.ts scales each). */
export type EnemyProfile = "attackHeavy" | "balanced" | "defenseHeavy";
export type Enemy = {
  name: string;
  hp: number;
  attack: number;
  defense: number;
  tier: number;
  strength: EnemyStrength;
  /** Which of its stats lead (`enemies/curves.ts`), as generation made it;
   * absent on enemies made outside generation. */
  profile?: EnemyProfile;
  /** A Fast enemy (enemies/fast.ts) strikes first in every fight. */
  fast?: true;
  /** A Ranged enemy (enemies/ranged.ts) shoots the hero from a distance. */
  ranged?: true;
  /** An Armored enemy (enemies/armored.ts): its `defense` is already multiplied. */
  armored?: true;
  /** An Assassin (enemies/assassin.ts): each of its strikes in a fight is
   * critical with `chance` percent, multiplying its damage past DEF by `factor`. */
  assassin?: { chance: number; factor: number };
  /** A Venomous enemy (enemies/venomous.ts): each of its hits on the hero
   * adds a venom stack taking this percent of the hero's Regen. */
  venomous?: number;
  /** An Ensnaring enemy (enemies/ensnaring.ts): each of its hits on the hero
   * has this percent chance to snare it, cutting its Dash by a tile a while. */
  ensnaring?: number;
  /** A Flying enemy (enemies/flying.ts) hovers over a floor tile (`Tile.flyer`):
   * it shoots the hero as a Ranged one does, and the hero can only shoot
   * it, walking under it as over open floor. */
  flying?: true;
  /** An Aggroed enemy (enemies/flying.ts) closes on the hero, a step each time its
   * `stride` charge (whole charge units, as a Ranged enemy's cooldown) is
   * full; a Flying enemy becomes one once an arrow wounds it. */
  aggro?: true;
  stride?: number;
  /** Where an enemy that has moved (an Aggroed one) stood as the board made
   * it, by `point`: its loot is keyed there (`RunPurse.killKey`), wherever
   * it falls. */
  home?: string;
  /** A Shielded enemy (enemies/shielded.ts) casts a bubble that cuts the hero's
   * damage to every enemy within it. */
  shielded?: true;
  /** The percent a Shielded enemy's bubble cuts the hero's damage to this
   * one by, after DEF; set by the board as it reads the tile, never saved. */
  guard?: number;
  /** The HP an enemy the hero's arrows have wounded had before them (its
   * HP plus the tile's wound), which its thorns are a share of; set by the
   * board as it reads the tile (`wounded` in enemies/ranged.ts), never saved. */
  fullHp?: number;
  /** The percent of its DEF the hero's arrows have taken off it (Armor Break,
   * the tile's `broken`), over 100 when that takes it below 0; set by the board
   * as it reads the tile (`wounded` in enemies/ranged.ts), never saved. */
  broken?: number;
  /** Lifespring (arcana/lifespring.ts) has touched it: the Effect Waves that
   * have hit it, 0 for the field alone; set by the board as it reads the tile's
   * `sprung`, never saved. */
  sprung?: number;
  /** Necrotic Frost (arcana/necrotic-frost.ts) has touched it, the Necro attribute:
   * each field's ticks on it; set by the board as it reads the tile's `necro`, never saved. */
  necro?: Record<string, number>;
  /** The Thunderbolt bolts that have hit it (Thunderbolt Amplifier, arcana/arcana.ts);
   * set by the board as it reads the tile's `bolted`, never saved. */
  bolted?: number;
  /** The turns left of a Phantasm ghost's stun (Phantasm Stun, arcana/phantasm.ts): it
   * doesn't move or shoot, its cooldowns stand still, and a fight skips that many of
   * its strikes; set by the board as it reads the tile's `stun`, never saved. */
  stun?: number;
  /** Ricochet Shock (arcana/arcana.ts) has shocked it: the hero's ATK on it is
   * multiplied by Shock Multiplier (`Player.shock`); set by the board as it reads
   * the tile's `shocked`, never saved. */
  shocked?: true;
  /** The Fire Dragon has set it burning and is on (familiars/marks.ts): its ATK,
   * as read here, is already cut by Damage Reduction; set by the board as it
   * reads the tile's `burn`, never saved. */
  burned?: true;
  /** The percent the Lightning Slime's linger slows it by, counted once a stun
   * is over; set by the board as it reads the tile's `linger`, never saved. */
  linger?: number;
  /** What the hero's damage on it is multiplied by, in the Hunting Wolf's area
   * as the board reads the tile, by a hero carrying `Player.tags`; never saved. */
  tagged?: number;
  /** It stands in Voidwell's vortex (arcana/voidwell.ts): it doesn't move or shoot, and
   * a Fast one doesn't strike first; set by the board as it reads the tile, never saved. */
  stunned?: true;
  /** Amber Prison has weakened and slowed it (equipment/powers.ts), in percent;
   * set by the board as it reads the tile's `amber`, never saved. */
  amber?: number;
  /** An enemy spawned onto the floor during the run (`Game.spawnEnemy`):
   * its number among the run's spawns, which keys its loot apart from the
   * tile's (`RunPurse.killKey`); absent on enemies the floor was made with. */
  spawn?: number;
};
/** An area reward chest's metal: gold for an area mastered, silver for one
 * cleared (tower/area-ledger.ts). */
export type ChestTier = "silver" | "gold";
/** A treasure chest's kind: a plain one pays only Gold; a Supply Chest adds
 * upgrade materials and an Equipment Chest a Standard piece, both only ever
 * from the CHEST card held. Fixed as the floor is generated (board.ts
 * `withChest`). */
export type ChestKind = "plain" | "supply" | "equipment";
/** A run's chances, in percent, of each treasure chest being a Supply or
 * an Equipment Chest, fixed as it goes inside. */
export type ChestOdds = { supply: number; equipment: number };
/** A run's chances, in percent, of DOOR's and GOLD DOOR's trees remaking
 * the doors of its floors as they are generated: each colour door a Wooden
 * Door instead (`skeleton`, Skeleton Key), each door of two or three
 * colours without its rarest lock (`lockPick`, Lock Pick), and each Wooden
 * or Steel Door a Gold Door (`transmute`, Gold Door Transmute), each Heart
 * Door taking no keys a Wooden Door (`wood`, Wooden Door Transmute), and
 * each door taking keys and draining HP without its drain (`heartPick`,
 * Heart Lock Pick); each of the last three none when absent. */
export type DoorOdds = { skeleton: number; lockPick: number; transmute?: number; wood?: number; heartPick?: number; toWood?: number };
/** Declarative lock rules. `color` remains on Tile for legacy single-key
 * doors and keys; new doors use this rule so every gameplay system shares
 * the same requirements and consumption behavior. */
export type DoorRule =
  /** `heart`: it also drains the hero's HP to 1, as a Heart Door does. */
  | { type: "keys"; keys: KeyColor[]; mode: "all" | "any"; heart?: true }
  | { type: "fullHp" }
  /** A Wooden Door: any one key opens it; a hero with none breaks it down
   * for `durability` HP, which DEF doesn't reduce (doors.ts). `gold`: the
   * Gold it pays, where a Gold Door was made one (WOODEN DOOR's Transmute
   * Gold to Wood), instead of a Wooden Door's own. */
  | { type: "wood"; durability: number; gold?: number };
/** `wound`: the HP the hero's arrows have taken off the enemy standing
 * here (enemies/ranged.ts); the board reads its HP that much lower. `broken`:
 * the percent of that enemy's DEF they have taken off it (Armor Break). `flyer`: the
 * Flying enemy hovering over this open floor tile (enemies/flying.ts), which the
 * hero walks under; its wound is the tile's `wound`. `bolted`: the Thunderbolt
 * bolts that have hit the enemy here, which Thunderbolt Amplifier reads. `stun`:
 * the turns left of a stun on the enemy here (Phantasm Stun, Necrotic Freeze). `frosted`:
 * the Necrotic Frost fields the enemy here stood in as the last turn ended, which
 * Necrotic Freeze reads to tell an entry from a stay.
 * `shocked`: Ricochet Shock has shocked the enemy here. */
/** The colour a potion is drawn in: a regular potion red, like the HP bar
 * it fills, and a percent potion (whose tile is marked `color: "red"`, the
 * mark generation and saves keep) blue, like the Overheal bar. */
export const potionShade = (t: Pick<Tile, "color">): "red" | "blue" => (t.color === "red" ? "blue" : "red");
export type Tile = { kind: Kind; amount?: number; color?: KeyColor; door?: DoorRule; enemy?: Enemy; flyer?: Enemy; tier?: ChestTier; wound?: number; broken?: number; sprung?: number; necro?: Record<string, number>; amber?: number; bolted?: number; shocked?: true; stun?: number; frosted?: number[]; burn?: number; linger?: { turns: number; slow: number }; chest?: Exclude<ChestKind, "plain"> };
/** Whether `enemy` is held where it stands this turn, by Voidwell's vortex or a Phantasm stun: it doesn't move or shoot. */
export const isStunned = (enemy: Pick<Enemy, "stunned" | "stun">) => !!enemy.stunned || !!enemy.stun;
export type Point = { x: number; y: number };
/** A stationary wall-mounted light source, anchored to a walkable floor
 * tile adjacent to a wall. Its visibility polygon is computed once (on
 * creation) and cached; rendering only clips a radial gradient to it. */
export type Torch = {
  x: number;
  y: number;
  lightRadius: number;
  baseIntensity: number;
  active: boolean;
  visibilityPolygon?: Point[];
};
/** A percent the hero carries against some enemies, by the card (or card
 * tree) covering them (cards/foe-cards.ts's `FoeKey`). */
export type ByFoe = Partial<Record<"bossEnemy" | "nonBossEnemy" | "monster" | "torch" | "archer", number>>;
export type Player = {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  /** The damage the shroud blocks at the start of every fight (none when
   * absent). */
  shroud?: number;
  /** The HP regained with every step in a run (Regen; none when absent). */
  regen?: number;
  /** The percent of the damage each of the hero's strikes deals that is
   * restored to it as HP (Lifesteal; none when absent). */
  lifesteal?: number;
  /** The percent of an enemy's max HP each of its strikes costs it (Thorn
   * Damage; none when absent), half against a boss or Greater Boss. */
  thorns?: number;
  /** The percent every enemy strike's damage is cut by, parried (Parry %);
   * none when absent. */
  parry?: number;
  /** The percent of an enemy's original DEF each of the hero's hits takes off
   * it before its damage (Armor Break); none when absent. */
  armorBreak?: number;
  /** The percent of Thorns a strike on the shield costs an enemy (Shield
   * Thorns research); none when absent. */
  shieldThorns?: number;
  /** The Aether Shield's HP now, which takes the damage of enemy strikes and
   * shots before HP does; absent without the Shield, 0 while it regrows. */
  shield?: number;
  /** The most HP the shield holds, as last worked out (`syncShield`). */
  shieldMax?: number;
  /** The percent of every enemy strike HEAL's card tree parries, added to
   * Parry %; absent without it. */
  cardParry?: number;
  /** The percent more ATK the hero strikes bosses with (equipment; none
   * when absent). */
  bossAttack?: number;
  /** ATK UP's Power Strike, charged by an ATK shard: the hero's next fight
   * strikes with twice its ATK; absent while not charged. */
  powerStrike?: true;
  /** The percent more ATK a Dash Combo gives the fight being taken. Only the
   * copy of the hero a fight is taken with carries it (`Game.fighter`), so
   * previews and planners never count it. */
  comboAttack?: number;
  /** What Overseer's beams multiply the ATK of the fight being taken by, when
   * its enemy stands in one. Like `comboAttack`, only the copy of the hero a
   * fight is taken with carries it (`Game.fighterAt`). */
  beamAttack?: number;
  /** What Shock Multiplier multiplies the hero's ATK by on a shocked enemy
   * (`attackAgainst`), once Ricochet Shock is researched. Only the copies of the
   * hero that strike carry it (`Game.striker`, `Game.fighterAt`), so previews and
   * planners count the plain hero, the worst case. */
  shock?: number;
  /** The percent Time Dilation's and Necrotic Frost's fields slow the enemy of the fight being taken
   * by (`slowedAct` skipping its strikes). Like `beamAttack`, only the copy of the
   * hero a fight is taken with carries it (`Game.fighterAt`). */
  slowdown?: number;
  /** The percent Time Dilation's Damage Reduction cuts every enemy strike and
   * shot on the hero by, after Parry and DEF, before the shroud (`strikeCut`),
   * while its field stands. Like `shock`, only the copies of the hero that
   * fight and are shot carry it (`Game.fighterAt`, `Game.striker`), so previews
   * and planners count the plain hero, the worst case. */
  dilationGuard?: number;
  /** What every strike's damage past DEF is multiplied by in a prediction: the
   * critical applications certain to land (`atWorst`) or assumed (the crit
   * forecast). Only those copies of the hero carry it; a fight rolls its own. */
  hitFactor?: number;
  /** What an arcanum's strikes are multiplied by past DEF: the crits' average
   * (`arcanumCrit`), as Arcanum Damage never rolls a crit. Like `shock`, only
   * the copies of the hero that strike carry it (`Game.striker`). */
  arcaneCrit?: number;
  /** A Hunting Wolf is hatched, so an enemy's `tagged` multiplies this hero's
   * damage (`taggedDamage`). Like `shock`, only the copies of the hero that
   * strike carry it; previews and planners count the plain hero, the worst case. */
  tags?: true;
  /** Mirror Vault's Retribution (equipment/powers.ts): the damage the fight's
   * first strike takes off its enemy after its own, as much as is left of it
   * (`bout`); absent unless it is worn. Like `beamAttack`, only the copy of
   * the hero a fight is taken with carries it (`Game.fighterAt`). */
  retribution?: number;
  /** Amber Prison's percent (equipment/powers.ts): what each strike that
   * doesn't kill cuts its enemy's damage and speed by, up to `AMBER_MOST`;
   * absent unless it is worn. Only the copy a fight is taken with carries it. */
  amber?: number;
  /** The percent of a boss's or a Greater Boss's max HP (`takedown`: ATK
   * UP's Takedown, TORCH's Greater Takedown) and ATK (`tangle`: DEF UP's
   * Tangle, TORCH's Greater Tangle) taken off as a fight with it begins, by
   * strength; absent without them. */
  takedown?: Partial<Record<"boss" | "greaterBoss", number>>;
  tangle?: Partial<Record<"boss" | "greaterBoss", number>>;
  /** The percent more ATK the hero strikes the enemies each enemy card of
   * the run's hand covers with (cards/foe-cards.ts), by card, its tree's and
   * ENEMY's and TORCH's from their card trees; absent without one. */
  foeAttack?: ByFoe;
  /** RANGER's Vendetta: the percent more ATK for each buff of the enemy
   * struck (enemies/buffs.ts), added to the cards' factor; absent without it. */
  vendetta?: number;
  /** BARBARIAN's Berserker: the damage enemies have dealt the hero this run
   * before DEF, the shroud and shields (`received`), and its cap times ATK;
   * absent without it. */
  berserk?: { received: number; cap: number };
  /** BARBARIAN's Battle Trance working: what ATK is multiplied by. */
  trance?: number;
  /** BARBARIAN's Stoneskin: the percent more shroud the run's kills have given. */
  killShroud?: number;
  /** ROGUE's Phantom: percentage points above `PARRY_CAP`. */
  parryCapUp?: number;
  /** PALADIN's Holy Ground: this one hit meets no DEF. Only a strike sets it. */
  ignoreDef?: true;
  /** PALADIN's Critical Fury and Leadership Aura: what the arcana's hits
   * (Critical Fury) and Thunderbolt's, Phantasm's, Necrotic Frost's and the
   * Familiars' (Leadership Aura) are multiplied by past DEF. */
  fury?: number;
  leadership?: number;
  /** A Luck Potion (HEALER's Tap) is working: a strike or shot that would
   * fell the hero leaves it at 1 HP instead. Only the fights and shots
   * played read it, never a prediction. */
  lucky?: true;
  /** Angelic Guard's invincibility after Angel Wings: no enemy strike or
   * shot hurts the hero (`strikeCut`), which every prediction counts. */
  invincible?: true;
  /** The percent more DEF and shroud the hero holds against the enemies a
   * card tree covers (an enemy card's its own, ENEMY's every enemy, TORCH's
   * the Greater Boss), by card; absent without one. HEAL's tree's shroud,
   * against every enemy, goes under ENEMY's key. */
  foeDefense?: ByFoe;
  foeShroud?: ByFoe;
  /** The percent more Crit % chance and Crit x factor the hero strikes the
   * enemies an enemy card's tree covers with, and the percent of max HP
   * Lifesteal may heal it above it in fights with them, by card; absent
   * without one. */
  foeCritChance?: ByFoe;
  foeCritFactor?: ByFoe;
  foeStealOverheal?: ByFoe;
  /** The percent of an enemy's DEF the hero's strikes ignore (equipment's
   * Piercing; none when absent). */
  pierce?: number;
  /** The percent of max HP Lifesteal may heal the hero above it (ENEMY's
   * Lifesteal Overheal; none when absent). */
  stealOverheal?: number;
  /** The percent of max HP above it Revive returns the hero with (relics;
   * none when absent). */
  reviveOverheal?: number;
  /** The percent a boss's or Greater Boss's ATK is cut by in every fight
   * and shot (relics; none when absent). */
  bossAttackCut?: number;
  /** The percent of the hero's shroud added to its DEF against every
   * enemy strike (relics; none when absent), of `fullShroud` when a fight
   * resumes with only the shroud left in `shroud`. */
  shroudGuard?: number;
  fullShroud?: number;
  /** The percent more shroud the hero holds against every enemy for the
   * rest of the run, grown by each Heart Door's drain paid (HEART DOOR's
   * Shroud Growth); absent without it. */
  doorShroud?: number;
  keys: Record<KeyColor, number>;
  /** Optional secret inventory counters stay absent from legacy saves until
   * the corresponding item has actually been found. */
  skeletonKeys?: number;
  /** Food: taken from crates, kept like keys for the run only; absent
   * until the run's first crate. Fractions build up (CRATE's Stockpile). */
  food?: number;
};
export type Mode = "tower" | "delve";
export const point = (x: number, y: number) => `${x},${y}`;
