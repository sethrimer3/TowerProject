import { enemyStat, keyCount, popupStat, whole, wholeChange, wholeHp } from "../whole.ts";
import type { Enemy, Kind, Player, Tile } from "../entities.ts";
import { enemyTitle } from "../enemies/scaling.ts";
import type { Game, RouteEffects } from "../state.ts";
import { doorScales, POTION_HEAL, potionRestores, resolveStep, shardStat } from "../step-effects.ts";
import { attackForFewerHits, brokenAfter, defenseAgainst, defenseBroken, instakill, lifestealHeal, netDamage, strikeCut, predict, struckDamage, type CombatPrediction } from "../combat.ts";
import { forecast as critForecast, type CritForecast } from "../crit-forecast.ts";
import { arrowDamage, shotDamage } from "../enemies/ranged.ts";
import { goalUnlocked } from "../goals.ts";
import { chestReward, clearedInspiration } from "../tower/area-ledger.ts";
import { doorColor, doorDescription, doorName, doorRule, drainsHp, KEY_NAMES } from "../doors.ts";
import { MODES } from "../modes.ts";
import { litTorches } from "../board.ts";
import { point } from "../entities.ts";
import { itemSpriteId } from "../sprites/items.ts";
import { snap } from "../exact.ts";
import { goldIcon, itemSprite, uiSprite } from "./dom.ts";
import { researched, type ArchivesSave as Archives } from "../progression/archives.ts";
import { assassinCritCut } from "../enemies/assassin.ts";
import { addVenom, venomTotal } from "../enemies/venomous.ts";
import { cutSnareChance, snareTotal, snareTurns } from "../enemies/ensnaring.ts";
import type { Run } from "../runs.ts";

/** What the inspect panel says about one board tile. */
export type TileInfo = { color: string; title: string; body: string };
type Board = Pick<Game, "world" | "run" | "mode" | "stepRules" | "save" | "enemyGold" | "chestGold"> & { fights?: Pick<Game["fights"], "brokenAt"> } & Partial<Pick<Game, "atPortal" | "inDivineRoom">>;
/** The Divine Portal's and the Divine Relic's gold (divine.ts). */
const DIVINE_COLOR = "#ffd76a";
type Describe = (t: Tile, p: Player, g: Board, at: { x: number; y: number }) => Omit<TileInfo, "color">;

export const KIND_COLORS: Partial<Record<Kind, string>> = {
  wall: "#8d97a8",
  floor: "#8d97a8",
  enemy: "#df797e",
  key: "#eac16b",
  potion: "#e08fd0",
  attack: "#e2a15c",
  defense: "#6dbdf1",
  reward: "#f0cf7a",
  treasure: "#f0cf7a",
  stairs: "#c7cedb",
  oneway: "#c7cedb",
};

const stairs: Describe = (_t, _p, g) => {
  if (g.run.outside)
    return { title: "Stairs", body: MODES[g.mode].words.entrance };
  return { title: "Stairs Up", body: `Leads to Floor ${g.run.height + 2}` };
};

/** A fight's net cost as words: "N damage", or "N Healing" when Lifesteal
 * heals the hero more than the fight hurts it. */
const cost = (net: number | string) => (typeof net !== "number" ? `${net} damage` : net < 0 ? `${popupStat(-net)} Healing` : `${popupStat(net)} damage`);

/** Damage Prediction's line, once unlocked: what the fight costs and
 * whether the hero survives it; a fight one strike wins (the hero strikes
 * first) is an Instakill, and one that costs no HP (as shown) Harmless. */
function prediction(r: CombatPrediction, p: Player, g: Board, c: CritForecast | null) {
  if (!goalUnlocked(g.save, "damagePrediction")) return "";
  if (c) return critPrediction(c);
  const damage = Number.isFinite(r.damage) ? wholeChange(netDamage(p, r)) : "∞";
  const verdict = instakill(r) ? "Instakill" : !r.survivable ? "LETHAL" : damage === 0 ? "Harmless" : "Survivable";
  return `<br><strong class="${r.survivable ? "safe" : "danger"}">${cost(damage)} · ${verdict}</strong>`;
}

/** The range a fight's net cost lands in nine fights of ten, from `low` to
 * `high` (below 0 healing). */
function costRange(low: number, high: number) {
  if (high <= 0) return `${-high}–${-low} Healing`;
  if (low >= 0) return `${low}–${high} damage`;
  return `${-low} Healing to ${high} damage`;
}

/** The prediction line for a hero with critical strikes: the damage to
 * expect (~), then a verdict that is certain where the odds are: Survivable
 * when even the guaranteed crits alone survive it, LETHAL when even every
 * crit landing doesn't, and otherwise the chance to live; with the range
 * the damage lands in nine fights of ten. */
function critPrediction(c: CritForecast) {
  const percent = (n: number) => `${Math.min(99, Math.max(1, Math.round(n * 100)))}%`;
  const expected = wholeChange(c.expected), range = costRange(wholeChange(c.p10), wholeChange(c.p90));
  let verdict: string;
  if (instakill(c.worst)) verdict = "Instakill";
  else if (!c.worst.survivable && !c.best.survivable) verdict = "LETHAL";
  else if (!c.worst.survivable) verdict = `Risky · ${percent(c.survive)} to survive`;
  else verdict = expected === 0 && c.p90 === 0 ? "Harmless" : "Survivable";
  const chance = !instakill(c.worst) && c.instakill > 0 ? ` · ${percent(c.instakill)} Instakill` : "";
  const spread = c.p10 === c.p90 ? "" : `<br><small>Usually ${range}</small>`;
  return `<br><strong class="${c.worst.survivable ? "safe" : c.best.survivable ? "risky" : "danger"}">~${cost(expected)} · ${verdict}${chance}</strong>${spread}`;
}

/** What a pickup gives, as its item's icon and "+N" (`label` after it):
 * the amount a step onto it adds now, with every bonus counted, rather than
 * the stat before and after, which Regen and the rest soon outdate. */
const gain = (t: Tile, amount: string, label = "") =>
  `<span class="tile-gain">${itemSprite(itemSpriteId(t)!, "stat-sprite")} +${amount}${label}</span>`;

/** The Gold a chest holds, as the Gold icon and "+N Gold". */
const goldGain = (gold: number) =>
  `<span class="tile-gain">${goldIcon().replace('alt=""', 'alt="Gold"')} +${whole(gold).toLocaleString("en-US")} Gold</span>`;

/** Whether the board labels chests with their Gold (Renderer.drawDamageLabels'
 * item labels), so their boxes may say it too. */
const chestGoldShown = (g: Board) =>
  !g.run.outside && g.save.settings.itemLabels && goalUnlocked(g.save, "damageVisual");

const hits = (n: number) => (n === 1 ? "Instakill" : `${n.toLocaleString("en-US")} hits to defeat`);

/** The Goals' lines under a fight's prediction, once unlocked: Combat
 * Forecast's hits to defeat the enemy (an Instakill only when Damage
 * Prediction hasn't said so already), and Attack Lore's ATK more that
 * takes one hit fewer. */
function forecast(p: Player, e: Enemy, turns: number, g: Board, crits = false) {
  if (!turns || g.run.outside) return "";
  let lines = "";
  const said = turns === 1 && goalUnlocked(g.save, "damagePrediction");
  if (goalUnlocked(g.save, "combatForecast") && !said) lines += `<br><span class="forecast">${hits(turns)}${crits ? " without crits" : ""}</span>`;
  const more = goalUnlocked(g.save, "attackLore") ? attackForFewerHits(p, e) : null;
  if (more) lines += `<br><span class="forecast lore">+${more.toLocaleString("en-US")} ATK: ${turns === 2 ? "Instakill" : `${(turns - 1).toLocaleString("en-US")} hits`}</span>`;
  return lines;
}

/** The ATK or DEF a step onto shard `t` adds, research and boons counted. */
function shardGain(t: Tile, p: Player, g: Board, stat: "attack" | "defense") {
  const after = resolveStep(p, t, g.stepRules);
  return enemyStat(after.blocked ? shardStat(t, g.stepRules) : snap(after.player[stat] - p[stat]));
}

/** A stat's icon and value, kept on one line; the icon's alt names the
 * stat, so the status row's plain text still does. */
export const stat = (icon: string, label: string, value: string, extra = "") =>
  `<span class="enemy-stat">${icon.replace('alt=""', `alt="${label}"`)} ${value}${extra}</span>`;

/** An enemy's stats, one a line in the pop-up; the " · " between them is
 * hidden there, but keeps the status row's one line of plain text apart. */
export const statLines = (...stats: string[]) =>
  `<span class="enemy-stats">${stats.filter(Boolean).join(`<span class="stat-sep"> · </span><br>`)}</span>`;

/** What Armor Break has taken off `e`'s DEF so far (`broken`: a fight being
 * played out counted), to go after its DEF. */
const brokenStat = (e: Enemy, broken = e.broken ?? 0) => (broken ? ` (<span class="hit-heal">-${popupStat(snap(defenseBroken(e, broken)))}</span>)` : "");
/** Says what DEF below 0 does to the hero's next hit, the one the stat line
 * shows, once Armor Break takes it there: its DEF now, then for that hit, which
 * breaks it further first (unless the hero has no ranks to). */
function brokenLine(e: Enemy, p: Player, broken = e.broken ?? 0) {
  const now = defenseAgainst(p, e, broken), next = defenseAgainst(p, e, brokenAfter(p, e, broken)), extra = enemyStat(-next);
  if (next >= 0) return "";
  const says = next === now ? `your next hit deals ${extra} extra damage` : `${enemyStat(next)} on your next hit, for ${extra} extra damage`;
  return `<br><small>Armor broken: DEF ${enemyStat(now)}, ${says}</small>`;
}

/** The enemy's stat line: its HP with what each of the hero's strikes takes
 * off it, its ATK with what each of its strikes does to the hero (after DEF
 * and a parry; with Lifesteal, what each of the hero's strikes heals beside
 * it), its DEF, and the Gold killing it would bank. */
function enemyStats(e: Enemy, p: Player, r: CombatPrediction, gold: number, broken?: number) {
  const taken = struckDamage(e.attack, p.defense, strikeCut(p)), healed = p.lifesteal ? lifestealHeal(p, r.hit) : 0;
  const hurt = `<span class="hit-hurt">-${popupStat(taken)}/hit</span>`;
  const heal = healed ? ` <span class="hit-heal">+${popupStat(healed)}/hit</span>` : "";
  return statLines(
    stat(uiSprite("health", "stat-sprite"), "HP", popupStat(e.hp), ` (<span class="hit-hurt">-${popupStat(r.hit)}/hit</span>)`),
    stat(itemSprite("upgrade_attack", "stat-sprite"), "ATK", popupStat(e.attack), ` (${hurt}${heal})`),
    stat(itemSprite("upgrade_defense", "stat-sprite"), "DEF", popupStat(e.defense), brokenStat(e, broken)),
    gold ? stat(goldIcon(), "Gold", `<span class="hit-gold">${popupStat(gold)}</span>`) : "",
  );
}

/** What Necrotic Frost has left on an enemy (arcana/necrotic-frost.ts). */
const necroLine = (e: Enemy) => (e.necro ? "<br><small>Necro: it takes more decay every turn until it falls</small>" : "");

/** What Voidwell's vortex does to an enemy in it (arcana/voidwell.ts). */
const stunnedLine = (e: Enemy) =>
  (e.stunned ? "<br><small>Stunned: in the vortex it can't move, shoot or strike first, and a Flying enemy can be fought</small>" : "")
  + (e.stun ? `<br><small>Stunned ${e.stun === 1 ? "1 turn" : `${e.stun} turns`}: it can't move or shoot, and a fight skips its first ${e.stun === 1 ? "strike" : `${e.stun} strikes`}</small>` : "");

/** What familiars have left on an enemy (familiars/marks.ts). */
const familiarLines = (e: Enemy) =>
  (e.burned ? "<br><small>Burned: the Fire Dragon's flames strike it every turn, and its ATK is cut</small>" : "")
  + (e.linger ? `<br><small>Lingering: once no stun holds it, it acts ${e.linger}% slower</small>` : "")
  + (e.tagged ? `<br><small>Tagged: your damage on it is ×${Math.round(e.tagged * 1000) / 1000} in the Hunting Wolf's range</small>` : "");

/** A Flying enemy's panel (enemies/flying.ts): its HP with what one of the
 * hero's arrows takes off it before ATK / m and critical hits, its ATK with
 * what each of its shots does to the hero, its DEF, and the Gold killing it
 * would bank; then that only arrows reach it, and whether it is Aggroed. */
function flyerInfo(e: Enemy, p: Player, gold: number, archives?: Archives) {
  const shot = shotDamage(p, e).damage, arrow = Math.max(0, arrowDamage(p, e));
  const line = statLines(
    stat(uiSprite("health", "stat-sprite"), "HP", popupStat(e.hp), ` (<span class="hit-hurt">-${popupStat(arrow)}/hit</span>)`),
    stat(itemSprite("upgrade_attack", "stat-sprite"), "ATK", popupStat(e.attack), ` (<span class="hit-hurt">-${popupStat(shot)}/hit</span>)`),
    stat(itemSprite("upgrade_defense", "stat-sprite"), "DEF", popupStat(e.defense), brokenStat(e)),
    gold ? stat(goldIcon(), "Gold", `<span class="hit-gold">${popupStat(gold)}</span>`) : "",
  );
  const aggro = e.aggro ? "<br><small>Aggroed: it closes in on you as fast as it shoots</small>" : "";
  return `${line}${brokenLine(e, p)}<br><small>Flying: it shoots you from the air; only your arrows reach it, and you walk under it freely</small>${aggro}${archives ? venomLine(e, archives) + snareLine(e, archives) : ""}${necroLine(e)}${familiarLines(e)}`;
}

/** An Assassin's critical strikes (enemies/assassin.ts): the chance each of
 * its strikes has, the multiplier, and what a critical strike does to the
 * hero (after DEF and a parry), after the research that cuts them.
 * Predictions leave them out. */
function assassinLine(e: Enemy, p: Player, archives: Archives) {
  if (!e.assassin) return "";
  const a = assassinCritCut(e.assassin, { chance: researched(archives, "assassinCritChanceCut"), factor: researched(archives, "assassinCritFactorCut") });
  const crit = struckDamage(e.attack, p.defense, strikeCut(p), a.factor), round = (n: number) => Math.round(n * 100) / 100;
  return `<br><small>Assassin: each strike or shot has a ${round(a.chance)}% chance to be critical, ×${round(a.factor)} damage (<span class="hit-hurt">-${popupStat(crit)}/crit</span>). The prediction leaves its crits out.</small>`;
}

/** What a Venomous enemy's hits do to the hero's Regen (enemies/venomous.ts),
 * after the research that cuts them. */
function venomLine(e: Enemy, archives: Archives) {
  if (!e.venomous) return "";
  const [stack] = addVenom([], e.venomous, 1, { effect: researched(archives, "venomEffectCut"), duration: researched(archives, "venomDurationCut") });
  return stack ? `<br><small>Venomous: each hit, −${percentText(stack.percent)} Regen for ${stack.turns} turns</small>` : "";
}
/** What an Ensnaring enemy's hits may do to the hero's Dash
 * (enemies/ensnaring.ts), after the research that cuts them. */
function snareLine(e: Enemy, archives: Archives) {
  if (!e.ensnaring) return "";
  const cut = { chance: researched(archives, "snareChanceCut"), duration: researched(archives, "snareDurationCut") };
  return `<br><small>Ensnaring: each hit, a ${percentText(cutSnareChance(e.ensnaring, cut))} chance of −1 Dash tile for ${snareTurns(cut)} turns</small>`;
}
/** A percent to two decimals at most. */
const percentText = (n: number) => `${Math.round(n * 100) / 100}%`;

/** The hero's buffs and debuffs running, one row each with what it does all
 * told and the turns it has left (on average, for venom's many stacks). */
export function heroEffects(run: Pick<Run, "boosts" | "venom" | "snare">): string[] {
  const rows: string[] = [], turns = (n: number) => `${n} ${n === 1 ? "turn" : "turns"}`;
  const attack = run.boosts?.attack, defense = run.boosts?.defense;
  if (attack) rows.push(`Vanguard Banner: +${whole(attack.amount)} ATK · ${turns(attack.turns)}`);
  if (defense) rows.push(`Aegis charm: +${whole(defense.amount)} DEF · ${turns(defense.turns)}`);
  const venom = venomTotal(run.venom);
  if (venom.count) rows.push(`Venom${venom.count > 1 ? ` ×${venom.count}` : ""}: −${percentText(venom.percent)} Regen · ${turns(Math.round(venom.turns))}${venom.count > 1 ? " avg" : ""}`);
  const snare = snareTotal(run.snare);
  if (snare.count) rows.push(`Snare${snare.count > 1 ? ` ×${snare.count}` : ""}: −${snare.tiles} Dash ${snare.tiles === 1 ? "tile" : "tiles"} · ${turns(Math.round(snare.turns))}${snare.count > 1 ? " avg" : ""}`);
  return rows;
}

/** What a Shielded enemy's bubble does to an enemy standing in it (enemies/shielded.ts). */
const guardLine = (e: Enemy) => (e.guard ? `<br><small>Shielded: your strikes do ${e.guard}% less</small>` : "");

const DESCRIBE: Partial<Record<Kind, Describe>> = {
  enemy: (t, p, g, at) => {
    // Critical strikes count in the prediction only with Critical Prediction.
    const crit = g.save.upgrades.critPrediction ? g.stepRules.crit : undefined;
    const e = t.enemy!, r = predict(p, e), c = crit && !r.impervious ? critForecast(p, e, crit) : null;
    const gold = g.run.outside ? 0 : g.enemyGold(at.x, at.y, !r.impervious && instakill(r)), broken = g.fights?.brokenAt(at.x, at.y);
    // A fight being played out has its own next hit, from what it has broken so far.
    const next = broken === undefined ? r : predict(p, { ...e, broken });
    return {
      title: enemyTitle(e, g.save.settings.legacyEnemies),
      body: enemyStats(e, p, next, gold, broken) + brokenLine(e, p, broken) + assassinLine(e, p, g.save.archives) + venomLine(e, g.save.archives) + snareLine(e, g.save.archives) + guardLine(e) + stunnedLine(e) + necroLine(e) + familiarLines(e) + prediction(r, p, g, c) + forecast(p, e, r.impervious ? 0 : r.turns, g, !!crit),
    };
  },
  wall: () => ({ title: "Wall", body: "Impassable obstacle." }),
  door: (t, p, g) => {
    // The step's own rules decide what opening it takes, so Key Efficiency
    // and Heart Door Resilience show as they will be paid.
    const rule = doorRule(t), after = resolveStep(p, t, g.stepRules);
    const opened = after.blocked ? null : after;
    const hp = opened ? opened.player.hp : p.hp, hpChange = `HP ${wholeHp(p.hp)} → ${wholeHp(hp)}`;
    const keys = (spent: readonly (keyof Player["keys"])[]) =>
      spent.map((color) => `${KEY_NAMES[color]} key: ${keyCount(p.keys[color])} → ${keyCount(opened!.player.keys[color])}`).join(", ");
    let keyLine: string;
    if (rule.type === "fullHp") keyLine = `<br>${hpChange}`;
    else if (rule.type === "wood" && opened && !opened.keysSpent.length) keyLine = `<br>Break: ${hpChange}`;
    else if (rule.type === "wood" && !opened) keyLine = `<br>No key, and too weak to break it down`;
    else keyLine = `<br>${opened ? keys(opened.keysSpent) : "Locked: not enough keys"}${opened && drainsHp(rule) ? `<br>${hpChange}` : ""}`;
    const { keyScale, tollScale } = doorScales(t, g.stepRules);
    return { title: doorName(t), body: `<span>${doorDescription(t, keyScale, tollScale)}</span>${keyLine}` };
  },
  key: (t, p, g) => {
    const color = t.color!, name = KEY_NAMES[color], after = resolveStep(p, t, g.stepRules);
    const added = after.blocked ? 0 : after.player.keys[color] - p.keys[color];
    return { title: `${name} Key`, body: `<span>Unlocks ${name} doors</span><br>${gain(t, keyCount(snap(added)))}` };
  },
  potion: (t, p, g) => {
    // What it restores in full: the heal of a hero at 0 HP, up to max HP.
    const after = resolveStep({ ...p, hp: 0 }, t, g.stepRules), percent = t.color === "red";
    const total = wholeChange(potionRestores(t, p.maxHp, g.stepRules)), share = g.stepRules.percentPotion / 100;
    // A percent potion names its share of max HP beside its own HP.
    const restores = percent && share
      ? `Restores ${wholeChange(t.amount ?? POTION_HEAL).toLocaleString("en-US")} HP + ${share}% of max HP (${total.toLocaleString("en-US")} HP)`
      : `Restores ${total.toLocaleString("en-US")} HP`;
    // A run with percent potions says how many of its potions are.
    const chance = g.run.percentPotions ? `<br><small>${g.run.percentPotions / 100}% of this ${MODES[g.mode].words.run}'s potions are percent potions</small>` : "";
    return { title: percent ? "Percent Potion" : "Potion", body: `<span>${restores}</span><br>${gain(t, String(wholeChange(after.blocked ? 0 : after.healed)), " HP")}${chance}` };
  },
  stairs,
  floor: (_t, _p, g) => ({ title: "Floor", body: MODES[g.mode].words.floor }),
  attack: (t, p, g) => ({ title: "Attack Shard", body: `<span>Raises ATK for this ${MODES[g.mode].words.run}</span><br>${gain(t, shardGain(t, p, g, "attack"), " ATK")}` }),
  defense: (t, p, g) => ({ title: "Defense Shard", body: `<span>Raises DEF for this ${MODES[g.mode].words.run}</span><br>${gain(t, shardGain(t, p, g, "defense"), " DEF")}` }),
  treasure: (t, _p, g, at) => {
    const { title, says } = t.chest === "supply" ? { title: "Supply Chest", says: "Contains Gold and upgrade materials." }
      : t.chest === "equipment" ? { title: "Equipment Chest", says: "Contains Gold and a piece of equipment." }
      : { title: "Treasure", says: "Contains Gold." };
    const gold = chestGoldShown(g) ? g.chestGold(at.x, at.y) : 0;
    return { title, body: gold ? `<span>${says}</span><br>${goldGain(gold)}` : says };
  },
  reward: (t, _p, g) => chestReward(t.tier) === "mastered"
    ? { title: "Mastery Chest", body: "The area below was climbed without taking damage: the next checkpoint can be warped to." }
    : { title: "Clearing Chest", body: `Every enemy in the area below was defeated: +${clearedInspiration(g.run.height)} Inspiration, already yours.` },
};

const HERO_COLOR = "#c7cedb";

/** Title, colour and HTML body for the tile at (x, y), as seen by the player. */
export function tileInfo(g: Board, x: number, y: number): TileInfo {
  const t = g.world.tile(x, y);
  if (g.atPortal?.(x, y)) return { color: DIVINE_COLOR, title: "Divine Portal", body: g.inDivineRoom ? "Return to source." : "A unique opportunity." };
  if (g.inDivineRoom && t.kind === "reward") return { color: DIVINE_COLOR, title: "Divine Relic", body: "A unique opportunity, granted by the builders themselves." };
  if (g.inDivineRoom && t.kind === "floor" && litTorches(g.world).has(point(x, y))) return { color: "#f2b25c", title: "Torch", body: "The builders lit this torch. It never goes out." };
  // The hero's own tile tells what is running on it.
  const p = g.run.player;
  if (!g.run.outside && x === p.x && y === p.y) {
    const rows = heroEffects(g.run);
    return { color: HERO_COLOR, title: "Hero", body: rows.length ? rows.join("<br>") : "No active effects." };
  }
  const describe = DESCRIBE[t.kind];
  if (t.flyer) return { color: KIND_COLORS.enemy!, title: enemyTitle(t.flyer, g.save.settings.legacyEnemies), body: flyerInfo(t.flyer, g.run.player, g.run.outside ? 0 : g.enemyGold(x, y), g.save.archives) };
  if (t.kind === "door") return { color: doorColor(t), ...describe!(t, g.run.player, g, { x, y }) };
  // A floor tile holding a lit torch is the torch.
  if (t.kind === "floor" && litTorches(g.world).has(point(x, y)))
    return { color: "#f2b25c", title: "Torch", body: "A burning torch. Stepping here puts it out." };
  if (describe) return { color: KIND_COLORS[t.kind]!, ...describe(t, g.run.player, g, { x, y }) };
  return {
    color: KIND_COLORS[t.kind] ?? "#c7cedb",
    title: t.kind[0].toUpperCase() + t.kind.slice(1),
    body: "One-way passage.",
  };
}

/** The tile info as one line of plain text, for the status row. */
export const tileInfoLine = (d: TileInfo) =>
  `${d.title}: ${d.body.replace(/<img[^>]*alt="([^"]+)"[^>]*>/g, " $1 ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`;

/** One line per stat or key a previewed route would change. */
export function routeTotalLines(effects: RouteEffects): string[] {
  const lines: string[] = [];
  if (effects.hp[0] !== effects.hp[1]) lines.push(`HP (${wholeHp(effects.hp[0])} → ${wholeHp(effects.hp[1])})`);
  if (effects.attack[0] !== effects.attack[1]) lines.push(`Atk (+${whole(effects.attack[0])} → +${whole(effects.attack[1])})`);
  if (effects.defense[0] !== effects.defense[1]) lines.push(`Def (+${whole(effects.defense[0])} → +${whole(effects.defense[1])})`);
  for (const color of ["yellow", "blue", "red"] as const) {
    const change = effects.keys[color];
    if (change) lines.push(`${KEY_NAMES[color]} Key (${change[0]} → ${change[1]})`);
  }
  return lines;
}
