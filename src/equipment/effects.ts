// What equipment does, worked out from what is worn now: never written into
// the hero's stats, so equipping, unequipping, reloading or switching mode
// can never count a bonus twice. Each effect kind is read in one place (see
// `EffectKind` in catalog.ts).
import type { Mode } from "../entities.ts";
import type { Save } from "../save/shape.ts";
import { snap } from "../exact.ts";
import { ARCANA_RAISES, EFFECTS, itemDef, type EffectKind } from "./catalog.ts";
import { isPower, powerOf, powerTier } from "./powers.ts";
import type { ArcanumId } from "../arcana/arcana.ts";
import { categoryOf, findItem, type EquipItem, type EquipmentSave } from "./inventory.ts";
import { efficiency, mainEffect, withEfficiency } from "./main-effect.ts";
import { slotValue } from "./slot-effects.ts";
import { slotEffects } from "./slots.ts";

export type EffectTotals = Record<EffectKind, number>;
const KINDS = Object.keys(EFFECTS) as EffectKind[];
export const noEffects = (): EffectTotals => Object.fromEntries(KINDS.map((k) => [k, 0])) as EffectTotals;

/** A piece's main effect as worn beside a Chestplate of `eff` efficiency
 * (its own Chestplate's efficiency never raises its own max HP). */
export function pieceMain(item: EquipItem, eff = 0) {
  const category = categoryOf(item), main = mainEffect({ category, rarity: item.rarity, level: item.level, stars: item.stars });
  if (!main) return null;
  return { kind: main.kind, value: category === "chestplate" ? main.value : withEfficiency(main.value, eff) };
}
/** A piece's efficiency, if it is a Chestplate. */
export const pieceEfficiency = (item: EquipItem) => efficiency({ category: categoryOf(item), rarity: item.rarity, level: item.level, stars: item.stars });

/** The pieces `mode`'s loadout wears. */
export const wornPieces = (e: EquipmentSave, mode: Mode) =>
  Object.values(e.equipped[mode]).map((id) => (id ? findItem(e, id) : undefined)).filter((i): i is EquipItem => !!i);

/** Everything `mode`'s loadout does, each kind summed: each piece's main
 * effect (the worn Chestplate's efficiency raising the others') and the
 * effects its open slots hold, each for that mode (a Tower-only one adds
 * nothing in the Delve). */
export function equipmentEffects(e: EquipmentSave, mode: Mode): EffectTotals {
  const totals = noEffects();
  if (!e.unlocked) return totals;
  const worn = wornPieces(e, mode), eff = worn.reduce((n, i) => n + pieceEfficiency(i), 0);
  for (const item of worn) {
    const main = pieceMain(item, eff);
    if (main) totals[main.kind] = snap(totals[main.kind] + main.value);
    for (const { def, rarity } of slotEffects(item))
      if (!def.mode || def.mode === mode) totals[def.kind] = snap(totals[def.kind] + slotValue(def, rarity));
    // A Unique's power: its tier, under its own id.
    if (itemDef(item.def)?.class === "unique" && isPower(item.def)) totals[item.def] = Math.max(totals[item.def], powerTier(item.rarity));
  }
  // Raptor Blade's Super Crit chance adds to the substats'.
  const raptor = powerOf(totals, "raptorBlade", "superCrit");
  if (raptor) totals.superCritChance = snap(totals.superCritChance + raptor);
  return totals;
}
/** The worn equipment's effects in `mode`, read from the save. */
export const wornEffects = (save: Pick<Save, "equipment">, mode: Mode) => equipmentEffects(save.equipment, mode);
/** What either mode's loadout gives of `kind`, the more of the two: for what
 * works between runs (trainers, research, Offline Gold), which belongs to
 * neither hero. */
export const bestWorn = (save: Pick<Save, "equipment">, kind: EffectKind) =>
  Math.max(wornEffects(save, "tower")[kind], wornEffects(save, "delve")[kind]);

/** An arcanum's attribute `values` as the worn Helmet substats raise them
 * (`ArcanaKind`): a percent of it (a turn count rounded to whole turns),
 * points of Slowdown, whole counts, or a cooldown cut by a percent (to a
 * whole turn, at least 1). */
export function arcanaWithGear<T extends readonly number[]>(worn: EffectTotals, id: ArcanumId, values: T): T {
  // Chrono Strider's Haste cuts every cooldown, its Golden Chance raises Aurum Bloom's.
  const haste = powerOf(worn, "chronoStrider", "haste"), golden = id === "aurumBloom" ? powerOf(worn, "chronoStrider", "golden") : 0;
  const raises = ARCANA_RAISES.filter((r) => r.id === id && (worn[r.kind] || (haste && r.raise === "cut")));
  if (!raises.length && !golden) return values;
  const out = [...values];
  if (golden) out[1] = snap(out[1]! + golden);
  for (const { index, kind, raise, name } of raises) {
    const n = snap(worn[kind] + (raise === "cut" ? haste : 0)), v = out[index]!;
    out[index] = raise === "count" ? v + Math.floor(n) : raise === "points" ? snap(v + n)
      : raise === "cut" ? Math.max(1, Math.round((v * (100 - Math.min(100, n))) / 100))
      : name.endsWith("Duration") ? Math.round((v * (100 + n)) / 100) : snap((v * (100 + n)) / 100);
  }
  return out as unknown as T;
}

/** `base` raised by `percent` (5 is +5%), on the snap grid. */
export const raised = (base: number, percent: number) => (percent ? snap((base * (100 + percent)) / 100) : base);

/** A number as the Equipment screen shows it: up to two decimals. */
export const shortNumber = (n: number) => String(Math.round(n * 100) / 100);
/** One effect as words: "+3.5 ATK", "+5% Gold found", "−10% max HP",
 * "1.5% of max HP healed after each victory". */
export function effectText(kind: EffectKind, value: number, mode?: Mode) {
  const { number, words } = effectParts(kind, value);
  return `${number} ${words}${mode ? ` (${mode === "tower" ? "Tower" : "Delve"} only)` : ""}`;
}
/** `effectText` in its two parts, for a table: the amount ("+3.5", "+5%")
 * and the words after it ("ATK", "Gold found"). */
export function effectParts(kind: EffectKind, value: number) {
  const t = EFFECTS[kind], sign = value < 0 ? "−" : t.lead ?? "+";
  return { number: `${sign}${shortNumber(Math.abs(value))}${t.percent ? "%" : ""}`, words: t.plural && Math.abs(value) !== 1 ? t.plural : t.words };
}
