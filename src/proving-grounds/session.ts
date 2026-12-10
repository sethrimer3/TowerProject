import { defaultArcanaRun, ownedArcana } from "../arcana/arcana.ts";
import { fieldReach } from "../arcana/time-dilation.ts";
import type { TrainingId } from "../progression/training.ts";
import { Game } from "../state.ts";
import { random } from "../random.ts";
import type { TowerRun } from "../runs.ts";
import { trialBoard } from "./autoplay.ts";
import { trialHeld, type TrialState } from "./trial.ts";
import { levelsOf } from "../cards/powers.ts";
import type { TapResult } from "../cards/class-taps.ts";
import type { Gain, GameCue } from "../shown.ts";
import { snap } from "../exact.ts";
import { foodAmount } from "../whole.ts";
import { TRANCE_TURNS } from "../cards/class-powers.ts";
import { trialVolley } from "./trial-arrows.ts";
import { powerOf } from "../equipment/powers.ts";
import { bankRetribution, type TrialUniques } from "./trial-spells.ts";
import { crownRush, foeAt } from "./trial-arcana.ts";
import { trialBomb } from "./trial-blow.ts";
import { countKills, foeKeys } from "./trial-guard.ts";
import { trialStep } from "./trial.ts";
import { regrowNow } from "../hero-shield.ts";
import { ranksInRun } from "../progression/run-training.ts";
import { giftFactor } from "../economy/gift-effects.ts";
import type { UsedProvision } from "../economy/provisions.ts";
import { startingHero } from "../game/hero-sync.ts";

/** The hero's stats that change a trial blow or what strikes it back (trial-blow.ts). */
const FIGHT_STATS=["lifesteal","thorns","parry","cardParry","armorBreak","bossAttack","pierce","foeAttack","foeCritChance","foeCritFactor","vendetta","dilationGuard","invincible","takedown","tangle"] as const;
export const TRIAL_TRAINING: ReadonlySet<TrainingId>=new Set(["attack","defense","hp"]);

/** The ordinary HUD and run-training bar read a real, isolated Game.
 * Only copied hero stats, trial Silver and trial training return to the attempt,
 * with the Food, Luck Potion and Elixirs a Tap changes (`tap`).
 * Its run holds the attempt's hand and Manual hand at their levels, so their
 * powers and Taps work as a run's: an arena crate pays through it (`payCrates`),
 * into the player's own Gold, Gems, Equipment, card XP and lifetime record,
 * and an Archer's arrows fly after each turn (`volley`), with the worn Uniques' arrow powers. */
export class TrialSession {
  readonly game: Game;
  /** Where the hero began the turn being taken: where the last ended. */
  private turnFrom: {steps: number; room: TrialState["room"]; x: number; y: number; hp: number};
  /** The Aether Shield's capacity, as the attempt began. */
  private shieldMax=0;
  constructor(private base: Game, readonly state: TrialState) {
    this.turnFrom={steps:state.steps,room:state.room,x:state.player.x,y:state.player.y,hp:state.player.hp};
    const save=structuredClone(base.save);
    delete save.provingGrounds;
    // Every arcanum but Aurum Bloom works here: it raises floors a trial doesn't have.
    delete save.arcana.owned.aurumBloom;
    // Familiars stay out of trials, which have their own combat.
    save.familiars={};
    // Nor do the Catacombs: no run, so no Catacomb button.
    save.catacombs.run=null;
    save.arcana.offer=[];
    if(ownedArcana(save.arcana).length)state.arcana ??= {run:defaultArcanaRun(),beamTurns:0};
    save.tower.runArcana=state.arcana?.run??defaultArcanaRun();
    save.delve.run=null;
    const game=this.game=new Game(save,random(state.seed));
    // Smite Evil never strikes in a trial.
    game.trialRun=true;
    state.displayHand ??= [...(state.mode!=="manual"?state.hand:base.hand)];
    state.purchases ??= {silver:base.startingSilver,training:{}};
    game.save.settings=base.save.settings;
    // Trials use their own turn controls and do not repeat Tower lessons.
    for(const key of Object.keys(game.save.tutorials)) game.save.tutorials[key as keyof typeof game.save.tutorials]=true;
    const levels=levelsOf(game.save,trialHeld(state));
    // The hero fights with what a run's does: its Lifesteal, Thorns, Parry %, Armor Break, boss ATK, Piercing and Regen, and its Aether Shield's capacity.
    const {lifesteal,thorns,parry,armorBreak,bossAttack,pierce,regen,shieldMax}=startingHero(save,"tower").player;
    const fights={...(lifesteal?{lifesteal}:{}),...(thorns?{thorns}:{}),...(parry?{parry}:{}),...(armorBreak?{armorBreak}:{}),...(bossAttack?{bossAttack}:{}),...(pierce?{pierce}:{}),...(regen?{regen}:{})};
    this.shieldMax=shieldMax??0;
    const run: TowerRun={seed:state.seed,player:{...fights,...state.player,keys:{yellow:state.keymaster?.keys??0,blue:0,red:0}},
      height:1,maxHeight:1,floor:1,kills:0,treasures:0,changes:{},damaged:false,
      hand:[...state.hand],...(state.manual?.length?{manual:[...state.manual]}:{}),...(Object.keys(levels).length?{handLevels:levels}:{}),
      silver:state.purchases.silver,training:{...state.purchases.training},
      loadout:{attack:state.player.attack,defense:state.player.defense,maxHp:state.player.maxHp}};
    game.run=run; game.save.tower.run=run; game.world=trialBoard(state);
    // The hand's powers by enemy: its cards' ATK, DEF, crits and parry against what they cover.
    game.readyHandPowers();
    // What a crate or a Tap pays is the player's own: the real save's
    // Equipment (and its ore), card XP and lifetime record; Gold and Gems are
    // copied back as they're paid (`settle`).
    game.save.equipment=base.save.equipment;game.save.cardXp=base.save.cardXp;game.save.profile=base.save.profile;
    const train=game.trainInRun.bind(game);
    game.trainInRun=(...args)=> {
      if(state.status!=="active" || !TRIAL_TRAINING.has(args[0]) || !train(...args)) return false;
      this.capture();return true;
    };
    this.sync();
  }
  sync() {
    const {game,state}=this;
    Object.assign(game.run.player,state.player);
    game.run.player.keys.yellow=state.keymaster?.keys??0;
    // The arena crates' Food shows beside the keys, as a run's does.
    if(state.food)game.run.player.food=state.food;else delete game.run.player.food;
    // A Luck Potion working, and the Elixirs the attempt's Taps spent of the uses it carries.
    if(state.luck)game.run.luck={...state.luck};else delete game.run.luck;
    // PALADIN's Miracle charges and BARBARIAN's Battle Trance, kept on the attempt (trial-luck.ts).
    if(state.miracle)game.run.miracle={...state.miracle};else delete game.run.miracle;
    const charges=game.miracleCharges,tree=game.powerBonus;
    const trance=game.held.includes("barbarian") && tree.tranceAttack>0?{turns:TRANCE_TURNS+tree.tranceTurns,factor:snap(1+tree.tranceAttack)}:undefined;
    if(charges || trance)state.ward={charges,cooldown:game.miracleCooldown,...(trance?{trance}:{})};else delete state.ward;
    // The worn Uniques' powers on the hero's hits and arrows.
    // The shroud's pool and the shield, as the HUD shows them.
    const shown=game.run.player;
    if(state.shroud)shown.shroud=state.shroud;else delete shown.shroud;
    if(this.shieldMax){shown.shield=state.shield??0;shown.shieldMax=this.shieldMax;}else{delete shown.shield;delete shown.shieldMax;}
    if(state.shieldRegrow)game.run.shieldRegrow={...state.shieldRegrow};else delete game.run.shieldRegrow;
    // The supplies used and the boosts going on, as a run keeps them.
    game.run.provisionsUsed={heal:state.elixirs??0,edge:state.supplies?.edge??0,guard:state.supplies?.guard??0};
    if(state.supplies?.bomb)game.run.bombsUsed=state.supplies.bomb;else delete game.run.bombsUsed;
    if(state.boosts)game.run.boosts=structuredClone(state.boosts);else delete game.run.boosts;
    const rules=game.stepRules;
    // What regains and guards the hero (trial-guard.ts): Regen, Shield Regen, the shield's regrow and Berserker.
    // The shroud's bonuses: the card trees' percents by foe, and Stoneskin's a kill.
    const foeShroud=state.shroud!==undefined?game.run.player.foeShroud:undefined,stoneskin=state.shroud!==undefined?tree.stoneskin:0;
    if(rules.regen || this.shieldMax || tree.berserker>0 || foeShroud || stoneskin)state.guard={rules:{regen:rules.regen,...(rules.shieldRegen?{shieldRegen:rules.shieldRegen}:{}),...(rules.regenOverheal?{regenOverheal:rules.regenOverheal}:{}),...(rules.overheal?{overheal:rules.overheal}:{})},
      ...(this.shieldMax?{shieldMax:this.shieldMax,regrow:regrowNow(game.save,ranksInRun(game.save,game.run),"tower")}:{}),...(tree.berserker>0?{berserk:tree.berserker}:{}),
      ...(foeShroud?{foeShroud}:{}),...(stoneskin?{stoneskin}:{})};
    else delete state.guard;
    const worn=game.worn,ghosts=powerOf(worn,"lichKingsCrown","ghosts"),potionCut=powerOf(worn,"chronoStrider","potionCut");
    const uniques: TrialUniques={...Object.fromEntries(Object.entries({reaper:powerOf(worn,"soulReaper","chance"),hoard:powerOf(worn,"hoarderGreaves","factor"),defiance:powerOf(worn,"challengersDefiance","factor"),amber:powerOf(worn,"amberPrison","perHit"),mirror:powerOf(worn,"mirrorVault","factor")}).filter(([,v])=>v>0)),
      ...(ghosts?{crown:{ghosts,boost:game.arcana.ghostBoost(),reach:game.lifespringReach,crit:game.arcana.critAverage}}:{}),...(potionCut?{potionCut}:{})};
    if(Object.keys(uniques).length)state.uniques=uniques;else delete state.uniques;
    // What the hero's blows strike with: its crits (Raptor Blade's Super Crits among them) and Holy Ground (trial-blow.ts).
    const crit=game.crit,chain=powerOf(worn,"raptorBlade","chain"),holyPierce=game.holyPierce,backstab=game.backstab,powerStrike=tree.powerStrike;
    // Absent when nothing would change a blow from the trial's ATK less DEF.
    const hero=game.striker;
    if(crit || chain || holyPierce || backstab || powerStrike || FIGHT_STATS.some(k=>hero[k]))state.melee={hero,...(crit?{crit}:{}),...(chain?{chain}:{}),...(holyPierce?{holyPierce}:{}),...(backstab?{backstab}:{}),...(powerStrike?{powerStrike}:{})};
    else delete state.melee;
    // A siphon's key is refused where no lock takes it: only the Keymaster's doors take keys, Gold Keys.
    game.keyless=new Set(state.keymaster?["blue","red"]:["yellow","blue","red"]);
    game.run.provisionsUsed={...game.run.provisionsUsed,heal:state.elixirs??0};
    // The Archer's clock, and Charged Quiver loaded (trial-arrows.ts).
    if(state.volleys)game.run.volleys={...state.volleys};else delete game.run.volleys;
    if(state.quiver)game.run.quiver=true;else delete game.run.quiver;
    game.run.silver=state.purchases!.silver;
    game.run.training={...state.purchases!.training};
    game.auto=state.mode!=="manual" && state.playing && state.status==="active";
    game.handStuck=false;game.world=trialBoard(state);
    if(state.arcana) {
      game.run.beamTurns=state.arcana.beamTurns;
      const desk=game.arcana,beams=desk.beams;
      const spring=desk.lifespringRule();
      if(spring)game.run.lifespring=state.arcana.lifespring??={};
      const dilation=desk.timeDilationRule();
      if(dilation)game.run.timeDilation=state.arcana.dilation??={};
      const phantasm=desk.phantasmRule();
      if(phantasm)game.run.phantasm=state.arcana.phantasm??={};
      const necroticFrost=desk.frostRule();
      if(necroticFrost)game.run.necroticFrost=state.arcana.frost??={};
      const voidwell=desk.voidwellRule();
      if(voidwell)game.run.voidwell=state.arcana.voidwell??={};
      state.arcana.spells={crit:desk.critAverage,ricochet:desk.ricochet(),shock:desk.shock?.factor,thunderbolt:desk.thunderbolt(),zap:desk.zapRule(),lifespring:spring&&{hp:spring.hp,waves:spring.waves,turns:spring.turns,reach:game.lifespringReach,amplify:spring.effects.amplify},timeDilation:dilation&&{duration:dilation.duration,slow:dilation.slow,turns:dilation.turns,reach:fieldReach(game.lifespringReach,dilation.effects)},phantasm,necroticFrost,voidwell:voidwell&&{...voidwell,reach:game.lifespringReach},beams:beams&&{count:beams.count,width:beams.width,bonus:beams.bonus},overseer:desk.held.some(h=>h.id==="overseer")};
    }
    game.save.gemDrop={...this.base.save.gemDrop};game.save.goldBoostUntil=this.base.save.goldBoostUntil;
    // The boosts running count in a trial too; no Golden Scarab turns up in one.
    game.save.boosts=this.base.save.boosts;game.save.scarab={...this.base.save.scarab,out:null,more:[],readyAt:Number.MAX_SAFE_INTEGER};
    for(const key of ["gold","gems","arcanite","medals"] as const) game.save[key]=this.base.save[key];
  }
  /** Pays the crates the hero opened since (`state.toPay`), each as a run's
   * crate pays: its Food (`Game.crateFoodAt`) to the attempt, and what the
   * CRATE card's powers add (Gold, ore, Gems, its XP, Double and Triple
   * Crate) to the player (`Finds.crate`). Returns the line the status shows
   * and what rises off the board; null with none to pay. */
  payCrates() {
    const {game,state}=this;
    if(!state.toPay?.length)return null;
    this.sync();
    game.gains.length=0;game.cues.length=0;
    const lines: string[]=[];
    for(const k of state.toPay) {
      const [x,y]=k.split(",").map(Number),food=game.crateFoodAt(x,y);
      state.food=snap((state.food??0)+food);game.run.player.food=state.food;
      game.message=`+${foodAmount(food)} Food`;
      game.finds.crate(x,y);
      lines.push(game.message);
    }
    delete state.toPay;
    return {message:lines.join(" · "),...this.settle()};
  }
  /** Taps the class card in slot `slot` of the cards held, as a run does
   * (`Game.tapClass`): its cost paid from the attempt's Food or Elixirs, and
   * its effect (a Luck Potion, Charged Quiver loaded) kept on the attempt. */
  tap(slot: number): TapResult {
    const {game,state}=this;
    this.sync();
    game.gains.length=0;game.cues.length=0;
    const result=game.tapClass(slot);
    if(result!=="tapped" && result!=="lasting")return result;
    const run=game.run,food=run.player.food??0,elixirs=run.provisionsUsed?.heal??0;
    if(food)state.food=food;else delete state.food;
    if(run.luck)state.luck={...run.luck};else delete state.luck;
    if(elixirs)state.elixirs=elixirs;else delete state.elixirs;
    if(run.miracle)state.miracle={...run.miracle};else delete state.miracle;
    if(run.quiver)state.quiver=true;else delete state.quiver;
    // MERCHANT's Gold Key opens the Keymaster's doors.
    if(state.keymaster)state.keymaster.keys=run.player.keys.yellow;
    return result;
  }
  /** Card `slot` of the cards held, one that acts in place (a trade or
   * smelt), acts as a run's does (`Game.actInPlace`): the Gold Keys it takes
   * written back to the Keymaster's, and its heal and Silver to the attempt.
   * Answers the line it leaves in the status. */
  actInPlace(slot: number) {
    const {game,state}=this;
    this.sync();
    game.gains.length=0;game.cues.length=0;
    game.actInPlace(slot);
    this.capture();
    if(state.keymaster)state.keymaster.keys=game.run.player.keys.yellow;
    return game.message;
  }
  /** The Archer's arrows for the turn just taken (`trialVolley`), as a run's
   * fly once its turn ends: from where the hero began it, under the hero's
   * own arrow rules and Overseer's beams. Nothing for no new turn, or one
   * that came up from staging. Returns the status's line ("" for none). */
  volley() {
    const {game,state}=this,was=this.turnFrom;
    this.turnFrom={steps:state.steps,room:state.room,x:state.player.x,y:state.player.y,hp:state.player.hp};
    if(state.steps===was.steps)return "";
    this.sync();
    // Mirror Vault: the turn's HP lost banks as Retribution for the next hit or arrow.
    bankRetribution(state,Math.max(0,was.hp-state.player.hp));
    const beams=game.arcana.beams;
    // The foes the arrows and the Crown's ghosts fell count for Stoneskin.
    const foes=foeKeys(state);
    const shot=trialVolley(state,{...game.archerTurn,...(beams?{beams}:{})},was.room===state.room?{x:was.x,y:was.y}:undefined);
    // Lich King's Crown's ghosts rush the boss once it first comes in shot range.
    const message=crownRush(state)||shot;
    countKills(state,foes);
    this.turnFrom={steps:state.steps,room:state.room,x:state.player.x,y:state.player.y,hp:state.player.hp};
    return message;
  }
  /** Supply `id` used at a press, as a run's (`Game.useProvision`): the
   * Traveler's elixir fills HP, a Vanguard Banner or Aegis charm raises ATK or
   * DEF for its turns (`TrialState.boosts`, counted down by `tickGuard`). It
   * takes no turn. The uses come from what a run carries. */
  useProvision(id: UsedProvision) {
    const {game,state}=this;
    if(state.status!=="active" || state.room!=="arena")return {result:"unavailable" as const,gains:[],cues:[]};
    this.sync();
    game.gains.length=0;game.cues.length=0;
    const result=game.useProvision(id);
    if(result!=="used")return {result,gains:[],cues:[]};
    const run=game.run,p=run.player,used=run.provisionsUsed?.[id]??0;
    Object.assign(state.player,{hp:p.hp,attack:p.attack,defense:p.defense});
    if(id==="heal")state.elixirs=used;
    else {
      state.supplies={...state.supplies,[id]:used};
      if(run.boosts)state.boosts=structuredClone(run.boosts);
    }
    return {result,message:game.message,...this.settle()};
  }
  /** A Bomb thrown at (x, y), as a run's (`trialBomb`): the foe there takes it,
   * and the throw is a turn of its own. Undefined for no foe or no Bomb left. */
  bomb(x: number, y: number) {
    const {game,state}=this;
    this.sync();
    if(state.status!=="active" || state.room!=="arena" || game.bombsLeft<1 || !foeAt(state,x,y))return undefined;
    state.supplies={...state.supplies,bomb:(state.supplies?.bomb??0)+1};
    game.armed=null;
    const foes=foeKeys(state),line=trialBomb(state,{x,y},giftFactor(game.save,"provisions"));
    countKills(state,foes);
    const outcome=state.status==="active"?trialStep(state,0,0,"supply"):{changed:true,message:"",fired:false};
    return {...outcome,message:outcome.message||line};
  }
  /** Hands what the session's Game paid back to the player's own: its Gold,
   * Gems and their fraction, and the card level-ups to show. Returns what
   * rose and sounded meanwhile, for the trial's board to raise. */
  settle(): {gains: Gain[]; cues: GameCue[]} {
    const base=this.base.save,own=this.game.save;
    base.gold=own.gold;base.gems=own.gems;base.gemDrop.fraction=own.gemDrop.fraction;
    this.base.cardLevelUps.push(...this.game.cardLevelUps.splice(0));
    return {gains:this.game.gains.splice(0),cues:this.game.cues.splice(0).map(c=>c.cue)};
  }
  capture() {
    const p=this.game.run.player;
    Object.assign(this.state.player,{x:p.x,y:p.y,hp:p.hp,maxHp:p.maxHp,attack:p.attack,defense:p.defense});
    this.state.purchases={silver:this.game.silver,training:{...this.game.run.training}};
  }
}
