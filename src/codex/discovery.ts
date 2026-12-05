import { ARCANUM_IDS, isArcanum, type ArcanumId } from "../arcana/arcana.ts";
import { itemDef } from "../equipment/catalog.ts";
import type { EquipmentSave } from "../equipment/inventory.ts";
import type { ArcanaSave } from "../arcana/arcana.ts";
import { isRecord } from "../save/decode.ts";

/** What the Codex remembers the player has come across that the rest of
 * the save forgets: every arcanum ever offered, owned or lent for a climb,
 * and every Unique piece of equipment ever owned (a merged or salvaged one
 * leaves the inventory). Kept between runs; Erase All clears it.
 * `seen` lists the categories shown, so a newly opened one wears a dot until
 * it is; `hints.told` the hints revealed when the Hints were last shown (one
 * since puts the dot back on their tab), and `hints.read` those expanded;
 * `chapters` the Story's chapters told when the Story was last shown (one
 * told since puts the dot back on its tab). */
export type CodexSave = { arcana: ArcanumId[]; uniques: string[]; seen: string[]; hints: { told: string[]; read: string[] }; chapters: string[] };
export const defaultCodex = (): CodexSave => ({ arcana: [], uniques: [], seen: [], hints: { told: [], read: [] }, chapters: [] });

/** Adds each of `ids` missing from `list`; whether any was. */
function addAll(list: string[], ids: readonly string[]) {
  let changed = false;
  for (const id of ids)
    if (!list.includes(id)) {
      list.push(id);
      changed = true;
    }
  return changed;
}

/** Category `id` shown, with `hints` (the hints revealed) when it is the
 * Hints, and `chapters` (the chapters told) when it is the Story: its tab's
 * dot goes. Whether the save changed. */
export function noteShown(codex: CodexSave, id: string, hints: readonly string[], chapters: readonly string[] = []) {
  const seen = addAll(codex.seen, [id]);
  return (id === "hints" && addAll(codex.hints.told, hints)) || (id === "story" && addAll(codex.chapters, chapters)) || seen;
}

/** Hint `id` expanded: its dot goes. Whether the save changed. */
export const noteHintRead = (codex: CodexSave, id: string) => addAll(codex.hints.read, [id]);

/** The arcana and Uniques the player can see now: those owned, the
 * arcana on offer, and the arcana the climb holds (`held`, lent ones too). */
export function noteDiscoveries(
  codex: CodexSave,
  save: { arcana: Pick<ArcanaSave, "owned" | "offer">; equipment: Pick<EquipmentSave, "items" | "maxed"> },
  held: readonly ArcanumId[] = [],
) {
  let changed = false;
  const seen = new Set(codex.arcana);
  for (const id of [...ARCANUM_IDS.filter((a) => save.arcana.owned[a]), ...save.arcana.offer, ...held])
    if (!seen.has(id)) {
      seen.add(id);
      changed = true;
    }
  if (changed) codex.arcana = ARCANUM_IDS.filter((id) => seen.has(id));
  const found = new Set(codex.uniques);
  for (const def of [...save.equipment.items.map((i) => i.def), ...save.equipment.maxed])
    if (itemDef(def)?.class === "unique" && !found.has(def)) {
      found.add(def);
      codex.uniques.push(def);
      changed = true;
    }
  return changed;
}

/** Reads the save's Codex: known arcana in catalog order and known Uniques, each once. */
export function decodeCodex(raw: unknown): CodexSave {
  if (!isRecord(raw)) return defaultCodex();
  const arcana = Array.isArray(raw.arcana) ? raw.arcana.filter(isArcanum) : [];
  const uniques = Array.isArray(raw.uniques) ? raw.uniques.filter((d): d is string => typeof d === "string" && itemDef(d)?.class === "unique") : [];
  const ids = (v: unknown) => Array.isArray(v) ? [...new Set(v.filter((d): d is string => typeof d === "string"))] : [];
  const hints = isRecord(raw.hints) ? raw.hints : {};
  return { arcana: ARCANUM_IDS.filter((id) => arcana.includes(id)), uniques: [...new Set(uniques)], seen: ids(raw.seen), hints: { told: ids(hints.told), read: ids(hints.read) }, chapters: ids(raw.chapters) };
}
