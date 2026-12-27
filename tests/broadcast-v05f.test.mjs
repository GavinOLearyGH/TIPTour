import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../broadcast/model.mjs';
import * as d from '../broadcast/director.mjs';
import * as old from '../balance/model.mjs';
import * as oldDirector from '../balance/director.mjs';
import * as round from '../connection/round.mjs';
import * as storage from '../broadcast/storage.mjs';
import * as practice from '../broadcast/facilities.mjs';
import * as priorPractice from '../balance/facilities.mjs';
import {play,ZONES} from '../rhythm/model.mjs';
import {career} from '../scripts/connection-playtest.mjs';
const fresh=()=>m.createGolfer('Gav','live-proof');
const mem=()=>{const s=new Map;return {getItem:k=>s.get(k)??null,setItem:(k,v)=>s.set(k,v),removeItem:k=>s.delete(k)}};
function finish(c,impact=0){
 c=m.beginEvent(c);let r=m.currentRound(c),actions=[],independent=0,closing=0;
 const initial=r.field.map(f=>f.card);
 while(r.phase!=='finished'){
  const a=r.phase==='opportunity'?['release',impact]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
  const next=d.applyAction(r,a);actions.push(a);
  assert.ok(actions.length<=200);
  assert.deepEqual(next.field.map(f=>f.card),initial);
  const posted=next.field.filter((f,i)=>f.thru!==r.field[i].thru);
  if(posted.length){
   assert.equal(a,'advance');assert.equal(next.shots.length,r.shots.length);assert.deepEqual(next.card,r.card);
   assert.ok(posted.every(f=>f.thru===r.field.find(x=>x.id===f.id).thru+1));
   assert.deepEqual(next.events.slice(r.events.length).find(e=>e.kind==='field-score').posts.map(x=>x.id).sort(),posted.map(x=>x.id).sort());independent++;
   if(r.director.closing)closing++;
  }
  r=next;
 }
 c={...c,round:{...c.round,actions}};
 assert.ok(r.field.every(f=>f.thru===r.course.length));assert.equal(r.card.length,r.course.length);
 assert.ok(r.moments>=r.director.minimum&&r.moments<=4);
 assert.equal(r.moments,r.shots.filter(s=>s.source==='manual').length);
 for(const s of r.shots)assert.deepEqual(s.after,play(r.course.find(h=>h.id===s.hole),s.before,s.impact));
 for(const [i,s] of r.shots.filter(s=>s.source==='manual').entries()){
  const o=r.director.offers[i];assert.equal(o.stroke,s.before.strokes+1);assert.equal(o.kind,d.careerPrepare(r.course[o.hole-1],s.before,r.profile).kind);
 }
 const recorded=m.recordRound(c);const me=d.board(r).find(x=>x.id==='player');
 assert.equal(recorded.result.score,me.score);assert.equal(recorded.result.place,me.place);assert.equal(recorded.energy,Math.max(15,c.energy-12));assert.equal(recorded.credits,c.credits+recorded.result.credits);
 return {c,r,recorded,independent,closing};
}
test('live director diversifies shot timing, allows quiet rounds, posts real field scores independent of player strokes',()=>{
 const sequences=new Set,types=new Set,counts={};let opener=0,quietFinal=0,independent=0,closing=0;
 for(let i=0;i<160;i++){
  const c={...fresh(),seed:'sample-'+i,event:i%8},x=finish(c,i%3===0?.95:0),r=x.r;
  sequences.add(r.director.offers.map(o=>o.hole+':'+o.stroke+':'+o.type).join('|'));
  for(const o of r.director.offers)types.add(o.type);
  counts[r.moments]=(counts[r.moments]??0)+1;
  opener+=Number(r.director.offers.some(o=>o.hole===1&&o.stroke===1));quietFinal+=Number(!r.director.offers.some(o=>o.hole===r.course.length));independent+=x.independent;closing+=x.closing;
  if(i===0){assert.deepEqual(m.currentRound(storage.decode(JSON.stringify(x.c))),r);assert.deepEqual(finish(c,.95).r,r);assert.throws(()=>m.recordRound(m.beginEvent(c)))}
 }
 assert.ok(sequences.size>80&&opener>40&&opener<120&&quietFinal>20&&independent>1000);assert.ok(counts[1]>0&&counts[4]>0);assert.ok(types.has('recovery')&&types.has('birdie-putt')&&types.has('par-putt'));
 console.log('Live director sample', {events:160,counts,distinct:sequences.size,openingDrive:opener,noFinalMoment:quietFinal,independentFieldBeats:independent,clubhouseBeats:closing});
});
test('live broadcast pace varies, quick pace remains available, and automatic round remains identical',()=>{
 const c=fresh(),seed='parity',e=m.activeEvent(c),p=m.profile(c);
 let r=d.newRound(seed,p,e,false);while(r.phase!=='finished')r=d.applyAction(r,r.phase==='between'?'next':'advance');
 assert.deepEqual(r,round.autoRound(seed,p,e));
 const x=finish(c),delays=new Set;let current=m.beginEvent(c);
 for(const a of x.c.round.actions){const q=m.currentRound(current);if(q.phase==='broadcast'||q.phase==='between'){const delay=d.broadcastDelay(q);assert.ok(delay>=1040&&delay<=1770);assert.ok(Math.abs(d.broadcastDelay(q,true)-delay*.4)<=1);delays.add(delay)}current=m.roundAction(current,a)}
 assert.ok(delays.size>5);
});
test('every practice variant has faster tempo only; normalized impact, scoring, cost and development unchanged',()=>{
 for(const skill of Object.keys(m.FACILITIES))for(let v=0;v<3;v++){
  const t=m.beginTraining(fresh(),'practice',skill);t.training.recipe=[v,v,v];
  for(let i=0;i<3;i++){
   const a=practice.exercise(t,i),b=priorPractice.exercise(t,i);
   assert.equal(a.spec.cycle,Math.max(720,Math.round(b.spec.cycle*.8)));assert.ok(a.spec.cycle<b.spec.cycle);
   assert.equal(a.spec.window,ZONES.gold);assert.deepEqual(a,{...b,spec:{...b.spec,cycle:a.spec.cycle}});
   for(const impact of [-.95,0,.95])assert.deepEqual(practice.outcome(t,i,impact),priorPractice.outcome(t,i,impact));
  }
 }
 for(const action of ['practice','coach']){
  const c=fresh(),before={...c,version:old.VERSION};let a=m.beginTraining(c,action,'drive'),b=old.beginTraining(before,action,'drive');
  for(let i=0;i<3;i++){a=m.trainingRelease(a,[0,.95,0][i]);b=old.trainingRelease(b,[0,.95,0][i]);if(i<2){a=m.reviewTraining(a);b=old.reviewTraining(b)}}
  assert.deepEqual(m.completeTraining(a),{...old.completeTraining(b),version:m.VERSION});assert.throws(()=>m.completeTraining(m.completeTraining(a)));
 }
});
test('explicit copy preserves V0.5E season history, regional development count, active round and training tempo',()=>{
 const completed=old.migrate(career('live-migration',0,1).c);
 const regional=old.nextSeason(completed,completed.seasons.at(-1).promoted?'regional':completed.tier);
 const prior={...regional,developmentSeason:{season:regional.season,sessions:5},credits:119,energy:85,name:'Gav'};
 const sessions=[completed,prior,old.trainingRelease(old.beginTraining(prior,'practice','putt'),0),old.roundAction(old.beginEvent(prior),'advance')];
 for(const c of sessions){
  const store=mem(),raw=JSON.stringify(c);store.setItem(old.SAVE_KEY,raw);
  const imported=storage.importLegacy(store).career;assert.deepEqual(imported,{...c,version:m.VERSION});assert.equal(store.getItem(old.SAVE_KEY),raw);assert.deepEqual(storage.read(store).career,imported);assert.throws(()=>storage.importLegacy(store));
  if(c.phase==='round')assert.deepEqual(m.currentRound(imported),old.currentRound(c));
  if(c.phase==='training')assert.deepEqual(practice.exercise(imported,0),priorPractice.exercise(c,0));
 }
 assert.throws(()=>storage.decode(JSON.stringify({...m.beginEvent(fresh()),round:{eventId:m.activeEvent(fresh()).id,directorVersion:'2.0.0',actions:[['release',0]]}})));
});
