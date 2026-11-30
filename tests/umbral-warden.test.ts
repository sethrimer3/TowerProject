import {test} from "node:test";
import assert from "node:assert/strict";
import {startTrial,trialStep,decodeTrial,type TrialMode,type TrialState} from "../src/proving-grounds/trial.ts";
import {autoplayTrial,trialBoard} from "../src/proving-grounds/autoplay.ts";
import {enclosed,constellation,laserCells,laserInterval,umbralDefense,umbralHp,LASER_WARNING,GLIMMER_RADIUS,type UmbralState} from "../src/proving-grounds/umbral.ts";
import {effectiveBossDef} from "../src/proving-grounds/boss-variants.ts";
import {settleTrialVictory} from "../src/proving-grounds/progression.ts";
import {defaults} from "../src/save/save.ts";

const HERO={maxHp:1000,attack:10,defense:2};
function arena(mode:TrialMode="manual",hand:string[]=[],level=1,seed=12) {
  const s=startTrial(HERO,mode,hand as never,seed,level,"umbral-warden");
  for(let i=0;i<4;i++)trialStep(s,0,1,mode==="cards"?"cards":"manual");
  assert.equal(s.room,"arena");
  return s;
}
const u=(s:TrialState)=>s.umbral as UmbralState;
/** Walks the hero along cardinal moves, holding lasers off so nothing cuts the thread. */
function walk(s:TrialState,moves:[number,number][]) {
  for(const [dx,dy] of moves){u(s).aim=null;const out=trialStep(s,dx,dy);assert.ok(out.changed);}
}
const repeat=(n:number,move:[number,number])=>Array.from({length:n},()=>move);

test("the Warden starts with huge DEF, scaled HP, and a ring of eight Glimmers around it",()=> {
  const s=arena();
  assert.equal(u(s).def,umbralDefense(10,1));assert.equal(u(s).def,40);
  assert.equal(s.bossMaxHp,umbralHp(10,1));assert.equal(effectiveBossDef(s),40);
  assert.equal(u(s).glimmers.length,8);
  for(const p of u(s).glimmers)assert.equal(Math.max(Math.abs(p.x-12),Math.abs(p.y-12)),GLIMMER_RADIUS);
  assert.deepEqual(u(s).trail,[{x:12,y:2}]);
  assert.equal(startTrial(HERO,"manual",[],1,21,"umbral-warden").umbral!.def,50);
});

test("a loop of steps claims the floor it encloses as Ember, once",()=> {
  const s=arena();s.player.x=4;s.player.y=6;u(s).trail=[{x:4,y:6}];
  // A 4×4 loop encloses a 2×2 room.
  walk(s,[...repeat(3,[1,0]),...repeat(3,[0,1]),...repeat(3,[-1,0]),...repeat(3,[0,-1])]);
  assert.equal(u(s).ember,4);assert.equal(Object.keys(u(s).claimed).length,4);
  assert.deepEqual(u(s).trail,[{x:4,y:6}]);assert.equal(u(s).lastLoop?.bound,false);
  // Walking the same loop again claims nothing new.
  walk(s,[...repeat(3,[1,0]),...repeat(3,[0,1]),...repeat(3,[-1,0]),...repeat(3,[0,-1])]);
  assert.equal(u(s).ember,4);
  // Backtracking encloses nothing and only shortens the thread.
  walk(s,[[1,0],[-1,0]]);assert.deepEqual(u(s).trail,[{x:4,y:6}]);assert.equal(u(s).ember,4);
});

test("a loop around the Warden counts twice",()=> {
  const s=arena();s.player.x=9;s.player.y=9;u(s).trail=[{x:9,y:9}];u(s).glimmers=[];
  walk(s,[...repeat(6,[1,0]),...repeat(6,[0,1]),...repeat(6,[-1,0]),...repeat(6,[0,-1])]);
  assert.equal(u(s).lastLoop?.bound,true);assert.equal(u(s).ember,25*2);
});

test("enclosure ignores walls and stray tails; the constellation closes the Glimmers' ring",()=> {
  assert.equal(enclosed([{x:5,y:5},{x:6,y:5}]).length,0);
  const square=constellation([{x:8,y:8},{x:16,y:8},{x:16,y:16},{x:8,y:16}]);
  assert.equal(enclosed(square).length,49);
});

test("striking without enough Ember glances off; Ember makes the blow land and is spent",()=> {
  const s=arena();s.player.x=12;s.player.y=11;s.umbral!.trail=[{x:12,y:11}];
  const hp=s.bossHp,before={...s.elemental};
  const glance=trialStep(s,0,1);
  assert.match(glance.message,/glances/);assert.equal(s.bossHp,hp);
  assert.ok(s.player.hp<1000);assert.notDeepEqual({x:s.elemental.x,y:s.elemental.y},before);
  assert.equal(s.elemental.incorporeal,false);assert.equal(u(s).glimmers.length>0,true);
  // 50 Ember: ATK ×6 = 60 against DEF 40.
  u(s).ember=50;u(s).claimed={"5,5":1};
  s.player.x=s.elemental.x;s.player.y=s.elemental.y-1;
  trialStep(s,0,1);
  assert.equal(s.bossHp,hp-20);assert.equal(u(s).ember,0);assert.deepEqual(u(s).claimed,{});
});

test("lasers aim at the hero's row a few turns ahead, then burn it and cut the thread",()=> {
  const s=arena();const interval=laserInterval(1);
  while(s.steps<interval-LASER_WARNING-1)trialStep(s,0,0);
  assert.equal(u(s).aim,null);
  trialStep(s,0,0);assert.deepEqual(u(s).aim,{axis:"row",index:2,step:interval-LASER_WARNING});
  // Step off the row, then wait for the shot.
  trialStep(s,0,1);u(s).trail=[{x:12,y:2},{x:12,y:3}];
  while(s.steps<interval)trialStep(s,0,0);
  assert.equal(u(s).laser?.hit,false);assert.equal(u(s).laser?.cut,true);
  assert.deepEqual(u(s).trail,[{x:12,y:3}]);assert.equal(s.player.hp,1000);
  for(const p of laserCells({axis:"row",index:2}))assert.equal(u(s).scars[`${p.x},${p.y}`],interval);
  // The next aims at the column; standing in it costs a tenth of max HP.
  while(!u(s).aim)trialStep(s,0,0);
  assert.equal(u(s).aim!.axis,"col");
  while(u(s).aim)trialStep(s,0,0);
  assert.equal(u(s).laser?.hit,true);assert.equal(s.player.hp,900);
});

test("Glimmers read as gold keys to the cards, so card order decides the fight",()=> {
  const s=arena("cards",["yellowKey","bossEnemy"]);
  const g=u(s).glimmers[0];
  assert.equal(trialBoard(s).tile(g.x,g.y).kind,"key");
  assert.equal(trialBoard(s).tile(12,12).kind,"enemy");
  const play=(hand:string[])=> {
    const t=arena("cards",hand);
    for(let i=0;i<800 && t.status==="active" && t.playing;i++)autoplayTrial(t);
    return t;
  };
  const right=play(["yellowKey","bossEnemy"]),wrong=play(["bossEnemy","yellowKey"]);
  assert.equal(right.status,"won");assert.ok(right.umbral!.loops>0);
  assert.equal(wrong.status,"lost");assert.equal(wrong.bossHp,wrong.bossMaxHp);
  const save=defaults();
  assert.equal(settleTrialVictory(save,right).points,1);
  assert.equal(save.trialAccess.progress["umbral-warden"]?.cleared,1);
});

test("attempts round-trip through decoding, and broken ones are rejected",()=> {
  const s=arena("cards",["yellowKey","bossEnemy"]);
  for(let i=0;i<40;i++)autoplayTrial(s);
  assert.deepEqual(decodeTrial(JSON.parse(JSON.stringify(s))),s);
  const staging=startTrial(HERO,"manual",[],3,1,"umbral-warden");
  assert.deepEqual(decodeTrial(JSON.parse(JSON.stringify(staging))),staging);
  const bad=JSON.parse(JSON.stringify(s));bad.umbral.trail.push({x:0,y:0});assert.equal(decodeTrial(bad),undefined);
  const missing=JSON.parse(JSON.stringify(s));delete missing.umbral;assert.equal(decodeTrial(missing),undefined);
  const early=JSON.parse(JSON.stringify(staging));early.umbral.ember=5;assert.equal(decodeTrial(early),undefined);
});
