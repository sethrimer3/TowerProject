import {finite,isRecord,wholeIn} from "../save/decode.ts";
import {arenaFloor,wallEdge,ARENA_POTIONS,ARENA_SIZE,directions,key,same,type Spot} from "./arena.ts";
import {difficultyMultiplier} from "./catalog.ts";
import {teleportBoss} from "./boss-movement.ts";
import {spared} from "./trial-luck.ts";
import type {TrialState} from "./trial.ts";
import {bossTurn,foeActs,heroAttackOn,meleeLanded} from "./trial-spells.ts";
import {blowTaken,trialBlow} from "./trial-blow.ts";
import {hurt} from "./trial-guard.ts";
import {drankPotion} from "./trial-arcana.ts";

// Trial 5: the Umbral Warden, in a chamber with no light at all
// (docs/agents/proving-grounds.md). Every tile the hero walks keeps a glow;
// closing a loop of steps claims the dark it encloses as Ember, which raises
// the hero's ATK on the next blow that gets past the Warden's huge DEF.

/** Ember ATK each claimed tile adds: +10% of ATK. */
export const EMBER_PER_TILE = 0.1;
/** The Glimmer ring's distance from the Warden, in tiles on each axis. */
export const GLIMMER_RADIUS = 4;
/** A laser's hit, as a share of max HP. */
export const LASER_DAMAGE = 0.1;
/** Turns between a laser's aim and its shot. */
export const LASER_WARNING = 3;
export const laserInterval = (level:number) => Math.max(5,12-Math.floor(level/10));
/** The Warden's DEF: four times the hero's ATK on entry, and a twentieth more each difficulty. */
export const umbralDefense = (attack:number,level:number) => Math.ceil(attack*(4+(level-1)/20));
export const umbralHp = (attack:number,level:number) => Math.ceil(Math.max(150,attack*15)*difficultyMultiplier(level));
export const umbralCounter = (s:TrialState) => Math.max(1,Math.ceil(s.player.maxHp*.05*difficultyMultiplier(s.level))-Math.floor(s.player.defense*.15));

export type LaserLine = {axis:"row"|"col";index:number;step:number};
/** The last loop closed: the tiles it claimed (they fly to the hero as light), its outline, and its Ember. */
export type UmbralLoop = {step:number;tiles:string[];outline:string[];ember:number;bound:boolean;ring:boolean};
export type UmbralState = {
  def:number;
  /** Ember held: claimed tiles, the Warden's own loop's counted twice. */
  ember:number;
  /** Each tile walked, by the turn first stepped on. */
  visited:Record<string,number>;
  /** The open thread: the steps since the last loop closed or a laser cut it. */
  trail:Spot[];
  /** The tiles glowing red, by the turn claimed: the Ember not yet spent. */
  claimed:Record<string,number>;
  glimmers:Spot[];
  /** The ring's Glimmers in the order picked up. */
  collected:Spot[];
  rings:number;
  loops:number;
  lastLoop:UmbralLoop|null;
  aim:LaserLine|null;
  laser:(LaserLine & {hit:boolean;cut:boolean})|null;
  lasers:number;
  /** Laser burns, by the turn fired. */
  scars:Record<string,number>;
};

export const newUmbral=(attack:number,level:number):UmbralState=>({def:umbralDefense(attack,level),ember:0,visited:{},trail:[],claimed:{},glimmers:[],collected:[],rings:0,loops:0,lastLoop:null,aim:null,laser:null,lasers:0,scars:{}});
export const emberFactor=(u:UmbralState)=>1+u.ember*EMBER_PER_TILE;

/** The tiles a cardinal loop of cells encloses: a flood from outside the
 * square, walls and all, stops at the loop; only floor counts as claimed. */
export function enclosed(loop:readonly Spot[]):Spot[] {
  const W=ARENA_SIZE+2,barrier=new Uint8Array(W*W),reached=new Uint8Array(W*W);
  for(const p of loop)if(p.x>=0 && p.y>=0 && p.x<ARENA_SIZE && p.y<ARENA_SIZE)barrier[(p.y+1)*W+p.x+1]=1;
  const queue=[0];reached[0]=1;
  for(let i=0;i<queue.length;i++) {
    const at=queue[i],x=at%W,y=(at-x)/W;
    for(const [dx,dy] of directions) {
      const nx=x+dx,ny=y+dy,next=ny*W+nx;
      if(nx<0 || ny<0 || nx>=W || ny>=W || barrier[next] || reached[next])continue;
      reached[next]=1;queue.push(next);
    }
  }
  const out:Spot[]=[];
  for(let y=0;y<ARENA_SIZE;y++)for(let x=0;x<ARENA_SIZE;x++) {
    const at=(y+1)*W+x+1;
    if(!barrier[at] && !reached[at] && arenaFloor(x,y))out.push({x,y});
  }
  return out;
}

/** A cardinal path from `a` to `b`, along `a`'s row first, then `b`'s column. */
export function bend(a:Spot,b:Spot):Spot[] {
  const out:Spot[]=[];
  for(let x=a.x;x!==b.x;x+=Math.sign(b.x-a.x))out.push({x,y:a.y});
  for(let y=a.y;y!==b.y;y+=Math.sign(b.y-a.y))out.push({x:b.x,y});
  out.push({x:b.x,y:b.y});
  return out;
}
/** The outline the ring's Glimmers bind, in the order they were picked up. */
export const constellation=(points:readonly Spot[])=>points.flatMap((p,i)=>bend(p,points[(i+1)%points.length]));

const RING=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]] as const;
/** Eight Glimmers on a square around the Warden; a ring the walls clip moves in a tile. */
export function placeRing(s:TrialState) {
  const u=s.umbral!,c=s.elemental;
  const at=(r:number)=>RING.map(([dx,dy])=>({x:c.x+dx*r,y:c.y+dy*r})).filter(p=>
    arenaFloor(p.x,p.y) && !same(p,s.player) && !same(p,c) && !ARENA_POTIONS.some(q=>same(p,q)));
  const wide=at(GLIMMER_RADIUS),narrow=at(GLIMMER_RADIUS-1);
  u.glimmers=wide.length>=6 || wide.length>=narrow.length?wide:narrow;
  u.collected=[];u.rings++;
}

export function enterUmbral(s:TrialState) {
  const u=s.umbral!;
  u.visited[key(s.player)]=s.steps;u.trail=[{x:s.player.x,y:s.player.y}];
  placeRing(s);
  return {changed:true,message:"The chamber is utterly dark. Close loops of steps to claim Ember, then strike the Warden.",fired:false};
}

/** Claims what `loop` encloses. Tiles already glowing add nothing; a loop
 * around the Warden counts its tiles twice. Returns the tiles enclosed. */
function closeLoop(s:TrialState,loop:readonly Spot[],ring:boolean) {
  const u=s.umbral!,inner=enclosed(loop);
  if(!inner.length)return {inner:0,gain:0,bound:false};
  const fresh=inner.filter(p=>!Object.hasOwn(u.claimed,key(p)));
  const bound=s.bossHp>0 && inner.some(p=>same(p,s.elemental));
  const gain=fresh.length*(bound?2:1);
  for(const p of fresh)u.claimed[key(p)]=s.steps+1;
  u.ember+=gain;u.loops++;
  u.lastLoop={step:s.steps+1,tiles:fresh.map(key),outline:[...new Set(loop.map(key))],ember:gain,bound,ring};
  return {inner:inner.length,gain,bound};
}
const loopMessage=(u:UmbralState,{gain,bound}:{gain:number;bound:boolean},ring:boolean)=>gain===0
  ? "That dark already glows. Enclose new tiles for more Ember."
  : `${ring?"The Glimmers bind. ":""}${bound?"You encircle the Warden! Its loop counts twice. ":""}+${gain} Ember (ATK ×${emberFactor(u).toFixed(1)}).`;

/** The cells a laser crosses: its whole row or column, the walls at its ends too. */
export function laserCells(line:Pick<LaserLine,"axis"|"index">):Spot[] {
  const out:Spot[]=[];
  for(let i=0;i<ARENA_SIZE;i++) {
    const p=line.axis==="row"?{x:i,y:line.index}:{x:line.index,y:i};
    if(arenaFloor(p.x,p.y) || wallEdge(p.x,p.y))out.push(p);
  }
  return out;
}

function win(s:TrialState) {
  const u=s.umbral!;
  s.status="won";s.playing=false;u.aim=null;u.glimmers=[];
}

/** An Archer's arrow landing `damage` on the Warden (trial-arrows.ts), as
 * the hero's own blow does once it gets past DEF, with no answer: the Ember
 * is spent, and the Warden melts into the dark and a new ring forms.
 * Returns the line the status shows. */
export function arrowOnWarden(s:TrialState,damage:number) {
  const u=s.umbral!;
  s.bossHp=Math.max(0,s.bossHp-damage);u.ember=0;u.claimed={};
  if(s.bossHp===0){win(s);return "Trial complete. The Umbral Warden is unmade.";}
  teleportBoss(s,s.steps);s.elemental.incorporeal=false;
  placeRing(s);
  return `Your Ember-charged arrow strikes for ${Math.round(damage).toLocaleString("en-US")} damage. The Warden melts into the dark.`;
}

/** One accepted turn in the dark chamber. */
export function umbralStep(s:TrialState,x:number,y:number) {
  const u=s.umbral!,target={x,y};
  let message="";
  if(same(target,s.elemental) && s.bossHp>0) {
    const past=Math.max(0,trialBlow(s,s.elemental,"boss",emberFactor(u))),damage=past>0?meleeLanded(s,"boss",s.bossHp,past):0;
    // It answers from where it stood, before it melts away.
    const answers=foeActs(s,s.elemental,"boss");
    if(damage>0) {
      s.bossHp=Math.max(0,s.bossHp-damage);u.ember=0;u.claimed={};
      if(s.bossHp===0){win(s);return {changed:true,message:"Trial complete. The Umbral Warden is unmade.",fired:false};}
    }
    const counter=answers?blowTaken(s,"boss",umbralCounter(s)):0;
    hurt(s,counter);
    teleportBoss(s,s.steps+1);s.elemental.incorporeal=false;
    placeRing(s);
    message=damage>0
      ? `Your Ember erupts for ${Math.round(damage).toLocaleString("en-US")} damage. The Warden melts into the dark.${counter?` It deals ${counter} damage.`:""}`
      : `Your blow glances off its armor (DEF ${u.def.toLocaleString("en-US")}). Enclose more dark first.${counter?` It deals ${counter} damage.`:""}`;
  } else {
    s.player.x=x;s.player.y=y;
    const here=key(target);
    u.visited[here]??=s.steps+1;
    if(ARENA_POTIONS.some(p=>key(p)===here) && !s.consumed.includes(here)) {
      const healed=Math.max(0,Math.min(s.player.maxHp-s.player.hp,Math.ceil(s.player.maxHp*.35)));
      s.player.hp+=healed;s.consumed.push(here);drankPotion(s);if(healed)message=`Potion restores ${healed} HP.`;
    }
    // Waiting doesn't extend the thread.
    const last=u.trail[u.trail.length-1];
    if(!last || !same(last,target)) {
      const at=u.trail.findIndex(p=>same(p,target));
      if(at<0)u.trail.push(target);
      else {
        const loop=closeLoop(s,u.trail.slice(at),false);
        if(loop.inner){u.trail=[target];message=loopMessage(u,loop,false);}
        else u.trail=u.trail.slice(0,at+1);
      }
    }
    const glimmer=u.glimmers.findIndex(p=>same(p,target));
    if(glimmer>=0) {
      u.collected.push(...u.glimmers.splice(glimmer,1));
      if(!u.glimmers.length) {
        const loop=closeLoop(s,constellation(u.collected),true);
        message=loop.inner?loopMessage(u,loop,true):"The Glimmers fade without enclosing anything.";
      } else message=`Glimmer ${u.collected.length} of ${u.collected.length+u.glimmers.length}.`;
    }
  }
  s.steps++;
  const due=bossTurn(s,s.elemental),interval=laserInterval(s.level);
  let fired=false;
  if(s.player.hp>0) {
    if(u.aim && due(interval)) {
      const cells=laserCells(u.aim),on=(p:Spot)=>cells.some(q=>same(p,q));
      const hit=on(s.player);
      for(const p of cells)u.scars[key(p)]=s.steps;
      let cut=-1;u.trail.forEach((p,i)=>{if(on(p))cut=i;});
      if(cut>=0){u.trail=u.trail.slice(cut+1);if(!u.trail.length)u.trail=[{x:s.player.x,y:s.player.y}];}
      u.laser={...u.aim,step:s.steps,hit,cut:cut>=0};u.aim=null;u.lasers++;fired=true;
      if(hit) {
        const damage=Math.max(1,Math.ceil(s.player.maxHp*LASER_DAMAGE));
        hurt(s,damage);
        message=`The Warden's laser burns you for ${damage} damage!${cut>=0?" Your thread is cut.":""}`;
      } else message=cut>=0?"A laser slices through your thread of light.":message||"A laser sears across the chamber.";
    }
    if(!u.aim && due(interval,interval-LASER_WARNING)) {
      const axis=u.lasers%2===0?"row":"col";
      u.aim={axis,index:axis==="row"?s.player.y:s.player.x,step:s.steps};
      message||=`The Warden's eyes lock onto your ${axis==="row"?"row":"column"}. Laser in ${LASER_WARNING} turns.`;
    }
  }
  if(s.player.hp===0 && !spared(s)){s.status="lost";s.playing=false;u.aim=null;message="The dark swallows you. Your Tower progress is safe.";}
  return {changed:true,message,fired};
}

const spot=(p:unknown):p is Spot=>isRecord(p) && wholeIn(p.x,0,ARENA_SIZE-1) && wholeIn(p.y,0,ARENA_SIZE-1);
const floorSpot=(p:unknown):p is Spot=>spot(p) && arenaFloor(p.x,p.y);
const tileKey=(k:string,edge=false)=> {
  if(!/^\d{1,2},\d{1,2}$/.test(k))return false;
  const [x,y]=k.split(",").map(Number);
  return arenaFloor(x,y) || (edge && wallEdge(x,y));
};
function steps(raw:unknown,max:number,edge=false):Record<string,number>|undefined {
  if(!isRecord(raw) || Object.keys(raw).length>ARENA_SIZE*ARENA_SIZE)return;
  const out:Record<string,number>={};
  for(const [k,v] of Object.entries(raw)) {
    if(!tileKey(k,edge) || !wholeIn(v,0,max))return;
    out[k]=v;
  }
  return out;
}
function line(raw:unknown,max:number):LaserLine|undefined {
  if(!isRecord(raw) || (raw.axis!=="row" && raw.axis!=="col") || !wholeIn(raw.index,0,ARENA_SIZE-1) || !wholeIn(raw.step,1,max))return;
  return {axis:raw.axis,index:raw.index,step:raw.step};
}
export function decodeUmbral(raw:unknown,attempt:Record<string,any>):UmbralState|undefined {
  const n=attempt.steps;
  if(!isRecord(raw) || !finite(raw.def,1e100) || raw.def<=0 || !finite(raw.ember,1e12) || raw.ember<0
    || !wholeIn(raw.rings,0,1e9) || !wholeIn(raw.loops,0,1e9) || !wholeIn(raw.lasers,0,1e9)
    || !Array.isArray(raw.trail) || raw.trail.length>ARENA_SIZE*ARENA_SIZE || !raw.trail.every(floorSpot)
    || !Array.isArray(raw.glimmers) || raw.glimmers.length>RING.length || !raw.glimmers.every(floorSpot)
    || !Array.isArray(raw.collected) || raw.collected.length+raw.glimmers.length>RING.length || !raw.collected.every(floorSpot))return;
  const visited=steps(raw.visited,n),claimed=steps(raw.claimed,n),scars=steps(raw.scars,n,true);
  if(!visited || !claimed || !scars)return;
  const u:UmbralState={...newUmbral(1,1),def:raw.def,ember:raw.ember,rings:raw.rings,loops:raw.loops,lasers:raw.lasers,visited,claimed,scars,
    trail:raw.trail.map(p=>({x:p.x,y:p.y})),glimmers:raw.glimmers.map(p=>({x:p.x,y:p.y})),collected:raw.collected.map(p=>({x:p.x,y:p.y}))};
  if(raw.aim!==null){const aim=line(raw.aim,n);if(!aim)return;u.aim=aim;}
  if(raw.laser!==null) {
    const l=line(raw.laser,n);
    if(!l || !isRecord(raw.laser) || typeof raw.laser.hit!=="boolean" || typeof raw.laser.cut!=="boolean")return;
    u.laser={...l,hit:raw.laser.hit,cut:raw.laser.cut};
  }
  if(raw.lastLoop!==null) {
    const l=raw.lastLoop;
    if(!isRecord(l) || !wholeIn(l.step,1,n) || !finite(l.ember,1e12) || typeof l.bound!=="boolean" || typeof l.ring!=="boolean"
      || !Array.isArray(l.tiles) || l.tiles.length>ARENA_SIZE*ARENA_SIZE || !l.tiles.every((k:unknown)=>typeof k==="string" && tileKey(k))
      || !Array.isArray(l.outline) || l.outline.length>ARENA_SIZE*ARENA_SIZE || !l.outline.every((k:unknown)=>typeof k==="string" && /^\d{1,2},\d{1,2}$/.test(k)))return;
    u.lastLoop={step:l.step,tiles:[...l.tiles],outline:[...l.outline],ember:l.ember,bound:l.bound,ring:l.ring};
  }
  if(attempt.room==="staging" && (u.ember || u.trail.length || u.glimmers.length || u.collected.length || u.loops || u.lasers || u.aim || u.laser
    || Object.keys(u.visited).length || Object.keys(u.claimed).length || Object.keys(u.scars).length))return;
  if(attempt.room==="arena" && u.trail.length && !same(u.trail[u.trail.length-1],attempt.player))return;
  return u;
}
