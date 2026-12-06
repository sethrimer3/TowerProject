import type { Board } from "../board.ts";
import { CARDS, IN_PLACE, planHand, type CardId, type CardPlan } from "../cards/cards.ts";
import type { Tile } from "../entities.ts";
import {TRIALS} from "./catalog.ts";
import {keymasterDoorAt,mimicDamage} from "./keymaster.ts";
import {umbralCounter} from "./umbral.ts";
import { crateShut } from "./arena-crates.ts";
import type { TowerRun } from "../runs.ts";
import { ARENA_POTIONS, ARENA_SIZE, bossMinionAt, bossPartAt, effectiveBossDef, floorPickupAt, trialFloor, trialHeld, key, trialStep, type TrialState } from "./trial.ts";

/** Expose the encounter to the normal Tower card planner. Replan each turn
 * because slime targets can move. The ordinary Game/run is never mutated. */
export function trialBoard(s: TrialState): Board {
  return {
    width: s.room === "staging" ? 9 : ARENA_SIZE, floor: s.keymaster && s.room==="arena"?0:1,
    tile(x,y): Tile {
      if (!trialFloor(s,x,y)) return {kind:"wall"};
      if (s.room === "staging") return {kind:x===4 && y===6 ? "stairs" : "floor"};
      if(s.keymaster) {
        const k=s.keymaster,door=keymasterDoorAt(x,y);
        if(door>=0 && !k.doors.some(d=>d.door===door))return {kind:"door",color:"yellow"};
        const mimic=k.mimics.find(p=>p.x===x && p.y===y);
        if(mimic)return {kind:"enemy",enemy:{name:"Mimic",hp:k.useKeys && k.keys>0?1:mimic.hp,attack:k.useKeys && k.keys>0?0:mimicDamage(s),defense:0,tier:1,strength:"strong"}};
        if((s.elemental.incorporeal || x!==s.elemental.x || y!==s.elemental.y) && k.drops.some(p=>p.x===x && p.y===y))return {kind:"key",color:"yellow"};
      }
      if (s.bossVariant) {
        const v = s.bossVariant;
        if (x === s.elemental.x && y === s.elemental.y && s.bossHp > 0) {
          return {
            kind: "enemy",
            enemy: {
              name: TRIALS[s.trialId].name,
              hp: s.bossHp,
              attack: v.bossAtk,
              defense: Math.min(effectiveBossDef(s), Math.max(0, s.player.attack - 1)),
              tier: 1,
              strength: "boss",
            },
          };
        }
        const part = bossPartAt(v, x, y);
        if (part) {
          return {
            kind: "enemy",
            enemy: {
              name: part.name,
              hp: part.hp,
              attack: part.attack,
              defense: Math.min(part.defense, Math.max(0, s.player.attack - 1)),
              tier: 1,
              strength: "elite",
            },
          };
        }
        const minion = bossMinionAt(v, x, y);
        if (minion) {
          return {
            kind: "enemy",
            enemy: {
              name: minion.name,
              hp: minion.hp,
              attack: minion.attack,
              defense: Math.min(minion.defense, Math.max(0, s.player.attack - 1)),
              tier: 1,
              strength: "weak",
            },
          };
        }
        const item = floorPickupAt(v, x, y);
        if (item) {
          if (item.kind === "attack") return { kind: "attack", amount: item.amount };
          if (item.kind === "defense") return { kind: "defense", amount: item.amount };
          if (item.kind === "potion") return { kind: "potion" };
          return { kind: "treasure" };
        }
      }
      const boss = !s.elemental.incorporeal && x===s.elemental.x && y===s.elemental.y;
      // The Warden's Glimmers read as gold keys, so a key card walks their ring.
      if (!boss && s.umbral?.glimmers.some(p=>p.x===x && p.y===y)) return {kind:"key",color:"yellow"};
      if (boss || s.slimes.some(p=>p.x===x && p.y===y)) return { kind:"enemy", enemy: {
        name:boss ? TRIALS[s.trialId].name : "Light Slime", hp:boss ? s.bossHp : 1,
        attack:0,defense:0,tier:1,strength:boss ? "boss" : "weak",
      }};
      if (ARENA_POTIONS.some(p=>p.x===x && p.y===y) && !s.consumed.includes(key({x,y}))) return {kind:"potion"};
      // A crate still shut is a run's crate, so a CRATE card heads for it.
      if (s.room==="arena" && !s.umbral && crateShut(s,{x,y})) return {kind:"crate"};
      return {kind:"floor"};
    },
    step(x,y,dx,dy) { return trialFloor(s,x+dx,y+dy) ? {x:x+dx,y:y+dy} : null; },
    clear() {},
    typicalEnemy() { return {name:TRIALS[s.trialId].name,hp:s.bossHp,attack:s.umbral?umbralCounter(s):Math.max(1,Math.ceil(s.player.maxHp*.04)),defense:s.umbral?.def??0,tier:1,strength:"boss"}; },
  };
}

/** Selects a card slot in the trial hand to break off combat and redirect targeting. */
export function focusTrialCard(s: TrialState, slot: number | null): boolean {
  if (s.mode === "manual" || s.status !== "active") return false;
  if (slot !== null && (!Number.isInteger(slot) || slot < 0 || slot >= s.hand.length)) return false;
  if (s.bossVariant) {
    s.bossVariant.focusedCard = s.bossVariant.focusedCard === slot ? null : slot;
  }
  if (slot !== null) s.playing = true;
  return true;
}

/** A Manual hand card pressed (`slot` in the cards held, past the hand's):
 * it leads the hero to its closest target ahead of the hand, once, as a
 * run's does, and the hand plays on. Refused in a trial without cards, for
 * a slot that isn't a Manual card's, and for a card with no path to a
 * target. */
export function pressTrialCard(s: TrialState, slot: number, inPlace?: TrialInPlace): boolean {
  if (s.mode === "manual" || s.status !== "active") return false;
  const held = trialHeld(s);
  if (!Number.isInteger(slot) || slot < s.hand.length || slot >= held.length) return false;
  if (!leads(planHand(trialPosition(s, inPlace), held, "tower", slot), held)) return false;
  s.pressed = slot;
  s.playing = true;
  return true;
}

/** How a trial's cards that act in place (the trades and smelts) work: whether
 * one can act now, and acting it (card `slot` of the cards held), which
 * answers the status line's words. `TrialSession.inPlace` gives them; without
 * them the trial's planning leaves those cards out. */
export type TrialInPlace = { canAct(card: CardId): boolean; act(slot: number): string };
/** Whether `plan` leads anywhere: a step to take, or a card acting in place. */
const leads = (plan: CardPlan | null, held: readonly CardId[]): plan is CardPlan => !!plan && (plan.path.length > 0 || IN_PLACE.has(held[plan.card]!));

export function trialPlan(s: TrialState, inPlace?: TrialInPlace) {
  if (s.mode === "manual" || s.status !== "active") return null;
  const pos = trialPosition(s, inPlace);
  // A Manual card pressed leads until it arrives, or can no longer reach a target.
  if (s.pressed !== undefined) {
    const pressedPlan = planHand(pos, trialHeld(s), "tower", s.pressed);
    if (leads(pressedPlan, trialHeld(s))) return pressedPlan;
    delete s.pressed;
  }
  const focused = s.bossVariant?.focusedCard ?? null;
  if (focused !== null && focused >= 0 && focused < s.hand.length) {
    const focusedPlan = planHand(pos, s.hand, "tower", focused);
    if (focusedPlan) return focusedPlan;
    if (s.bossVariant) s.bossVariant.focusedCard = null;
  }
  return planHand(pos,s.hand,"tower");
}
export function trialPosition(s:TrialState,inPlace?:Pick<TrialInPlace,"canAct">) {
  const run: TowerRun = { seed:s.seed, player:{...s.player, keys:{yellow:s.keymaster?.keys??0,blue:0,red:0}},
    height:1,kills:0,treasures:0,changes:{},floor:1,damaged:false };
  return {world:trialBoard(s),run,...(inPlace?{canAct:(card:CardId)=>inPlace.canAct(card)}:{})};
}

export function autoplayTrial(s: TrialState, plan=trialPlan(s), inPlace?: TrialInPlace) {
  if (s.mode === "manual" || !s.playing || s.status !== "active") return { changed:false,message:"",fired:false };
  // A card that acts in place takes the turn without a step, as a run's does (Game.actInPlace).
  if (plan && !plan.path.length && inPlace && IN_PLACE.has(trialHeld(s)[plan.card]!)) {
    const acted=inPlace.act(plan.card);
    if (plan.card === s.pressed) delete s.pressed;
    const outcome=trialStep(s,0,0,"cards");
    return {...outcome,changed:true,message:outcome.message || acted};
  }
  const next = plan?.path[0];
  if (!next && s.room==="arena" && s.elemental.incorporeal) {
    const outcome=trialStep(s,0,0,"cards");
    return {...outcome,message:outcome.message || `${TRIALS[s.trialId].name} is incorporeal. Waiting for reformation.`};
  }
  if (!next) {
    s.playing = false;
    return {changed:true,message:"No card can act. Change your equipped hand in the forest, then retry this trial.",fired:false};
  }
  const outcome = trialStep(s,next.dx,next.dy,"cards");
  // A Manual card's press ends with the step that reaches its target.
  if (outcome.changed && plan!.card === s.pressed && plan!.path.length === 1) delete s.pressed;
  return {...outcome,message:outcome.message || `${CARDS[trialHeld(s)[plan!.card]].name} leads the way.`};
}
