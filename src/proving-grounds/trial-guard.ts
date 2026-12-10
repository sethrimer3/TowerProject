/** What stands between a trial's hero and harm, and what it regains, as in a
 * run (docs/agents/proving-grounds.md): every hit on the hero goes through
 * `hurt`, where the shroud (one pool for the whole attempt, worn down until
 * spent) and then the Aether Shield take it before HP, and Berserker counts
 * it; each turn taken (`tickGuard`) Regen heals, Shield Regen refills the
 * shield, a broken shield regrows, and the supplies' boosts count down.
 * `TrialSession.sync` fills `TrialState.guard` from its Game; the pools are
 * the attempt's, saved with it. */
import { snap } from "../exact.ts";
import { regenerate, regenerateShield, type StepRules } from "../step-effects.ts";
import { finite, isRecord, wholeIn } from "../save/decode.ts";
import type { TrialState } from "./trial.ts";
import type { ByFoe, Enemy } from "../entities.ts";
import { foeAttack } from "../cards/foe-cards.ts";
import { arrowFoeAt } from "./trial-arrows.ts";
import { allFoeKeys, foeSpot } from "./trial-arcana.ts";

/** What the hero regains and how its shield behaves, as its session's Game
 * gives them (`Game.stepRules`: Regen, Shield Regen and the Overheal ceilings
 * Regen heals into; the shield's capacity and regrow turns; BARBARIAN's
 * Berserker cap), and the shroud's bonuses: the card trees' percents by foe
 * (`Player.foeShroud`) and Stoneskin's percent a kill; never saved. */
export type TrialGuard = { rules: Pick<StepRules, "regen" | "shieldRegen" | "regenOverheal" | "overheal">; shieldMax?: number; regrow?: number; berserk?: number; foeShroud?: ByFoe; stoneskin?: number };
/** A supply boost going on: the ATK or DEF it added, and its turns left. */
export type TrialBoost = { amount: number; turns: number };

/** The foe `key` as the card trees see it: where it stands, else the boss or a plain foe. */
function foeEnemy(s: TrialState, key: string): Enemy {
  const at = foeSpot(s, key), foe = at && arrowFoeAt(s, at.x, at.y);
  return foe?.enemy ?? { name: key, hp: 1, attack: 0, defense: 0, tier: 1, strength: key === "boss" ? "boss" : "normal" };
}
/** What the shroud is worth against the foe `key` (`facing` in a run): the
 * card trees' percents covering it, and Stoneskin's for each kill, added. */
export function shroudFactor(s: TrialState, key: string) {
  const g = s.guard;
  if (!g?.foeShroud && !g?.stoneskin) return 1;
  return snap((100 + (g.foeShroud ? foeAttack(g.foeShroud, foeEnemy(s, key)) : 0) + snap((g.stoneskin ?? 0) * (s.kills ?? 0))) / 100);
}

/** `damage` the foe `key` (the boss for its lasers, bolts and pulses) strikes
 * the hero with: the shroud takes what it can, worth what its bonuses make it
 * against that foe (`shroudFactor`), and spends that much of the attempt's one
 * pool; then the Aether Shield (a shield spent starts to regrow), then HP,
 * never below 0. Nothing while Battle Trance keeps the hero invincible.
 * Berserker counts all of it, before the shroud and shield, as in a run.
 * Returns the HP lost. */
export function hurt(s: TrialState, damage: number, key = "boss") {
  if (damage <= 0 || s.trance) return 0;
  if (s.guard?.berserk) s.received = snap((s.received ?? 0) + damage);
  let left = damage;
  if (s.shroud) {
    const factor = shroudFactor(s, key), shroud = Math.min(snap(s.shroud * factor), left);
    left = snap(left - shroud);
    s.shroud = Math.max(0, snap(s.shroud - shroud / factor));
  }
  const shield = Math.min(s.shield ?? 0, left);
  if (shield > 0) {
    left = snap(left - shield);
    s.shield = snap(s.shield! - shield);
    if (!s.shield && s.guard?.regrow) s.shieldRegrow = { left: s.guard.regrow, of: s.guard.regrow };
  }
  const lost = Math.min(s.player.hp, left);
  s.player.hp = snap(s.player.hp - lost);
  return lost;
}

/** The foes standing but the boss, by key: what `countKills` compares. */
export const foeKeys = (s: TrialState) => (s.guard?.stoneskin ? allFoeKeys(s).filter((k) => k !== "boss") : []);
/** The foes in `before` (`foeKeys`) gone now count as the hero's kills, for Stoneskin. */
export function countKills(s: TrialState, before: readonly string[]) {
  if (!before.length) return;
  const now = new Set(allFoeKeys(s)), gone = before.filter((k) => !now.has(k)).length;
  if (gone) s.kills = (s.kills ?? 0) + gone;
}

/** A turn taken: Regen heals, into Overheal as its ceiling allows, Shield Regen refills the shield as
 * it heals, a broken shield regrows full once its turns are up, and each
 * supply boost counts down, taking its ATK or DEF back off once it runs out. */
export function tickGuard(s: TrialState) {
  const g = s.guard, p = s.player;
  if (g && s.status === "active" && p.hp > 0) {
    // Regen heals into Overheal as far as Zenith Guard lets it, as in a run.
    p.hp = Math.max(p.hp, regenerate(p.hp, p.maxHp, { potionHeal: 100, percentPotion: 0, ...g.rules } as StepRules));
    if (s.shield && g.shieldMax) s.shield = regenerateShield(s.shield, g.shieldMax, { potionHeal: 100, percentPotion: 0, ...g.rules } as StepRules);
    if (s.shieldRegrow) {
      if (s.shieldRegrow.left > 1) s.shieldRegrow = { ...s.shieldRegrow, left: s.shieldRegrow.left - 1 };
      else {
        delete s.shieldRegrow;
        if (g.shieldMax) s.shield = g.shieldMax;
      }
    }
  }
  const boosts = s.boosts;
  if (!boosts) return;
  for (const stat of ["attack", "defense"] as const) {
    const boost = boosts[stat];
    if (!boost) continue;
    if (boost.turns > 1) boosts[stat] = { ...boost, turns: boost.turns - 1 };
    else {
      p[stat] = snap(Math.max(0, p[stat] - boost.amount));
      delete boosts[stat];
    }
  }
  if (!Object.keys(boosts).length) delete s.boosts;
}

const boost = (raw: unknown) => isRecord(raw) && finite(raw.amount, 1e100) && (raw.amount as number) >= 0 && wholeIn(raw.turns, 1, 1e6);
/** The saved guard of an attempt (its shroud and shield left, the shield's
 * regrow, Berserker's count, the boosts and the supplies used), as kept;
 * undefined for a bad value (the attempt is refused). */
export function decodeGuard(raw: Record<string, unknown>): Pick<TrialState, "shroud" | "shield" | "shieldRegrow" | "received" | "boosts" | "supplies" | "kills"> | undefined {
  const { shroud, shield, shieldRegrow: regrow, received, boosts, supplies, kills } = raw;
  if (kills !== undefined && !wholeIn(kills, 1, 1e9)) return undefined;
  const amount = (v: unknown) => v === undefined || (finite(v, 1e100) && (v as number) >= 0);
  if (!amount(shroud) || !amount(shield) || !amount(received)) return undefined;
  if (regrow !== undefined && (!isRecord(regrow) || !wholeIn(regrow.of, 1, 1e6) || !wholeIn(regrow.left, 1, regrow.of as number))) return undefined;
  if (boosts !== undefined && (!isRecord(boosts) || Object.keys(boosts).some((k) => k !== "attack" && k !== "defense") || !Object.values(boosts).every(boost))) return undefined;
  if (supplies !== undefined && (!isRecord(supplies) || Object.entries(supplies).some(([k, v]) => !["edge", "guard", "bomb"].includes(k) || !wholeIn(v, 1, 1e6)))) return undefined;
  const r = regrow as { left: number; of: number } | undefined, b = boosts as TrialState["boosts"];
  return {
    ...(shroud !== undefined ? { shroud: shroud as number } : {}), ...(shield !== undefined ? { shield: shield as number } : {}), ...(r ? { shieldRegrow: { left: r.left, of: r.of } } : {}),
    ...(received ? { received: received as number } : {}), ...(kills ? { kills: kills as number } : {}),
    ...(b && Object.keys(b).length ? { boosts: Object.fromEntries(Object.entries(b).map(([k, v]) => [k, { amount: v!.amount, turns: v!.turns }])) } : {}),
    ...(supplies && Object.keys(supplies).length ? { supplies: { ...(supplies as Record<string, number>) } } : {}),
  };
}
