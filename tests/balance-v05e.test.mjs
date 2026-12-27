import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../balance/model.mjs';
import * as d from '../balance/director.mjs';
import * as old from '../development/model.mjs';
import * as base from '../connection/model.mjs';
import * as oldRound from '../connection/round.mjs';
import * as storage from '../balance/storage.mjs';
import {exercise,outcome,LIBRARY_VERSION} from '../balance/facilities.mjs';
import {eventAt} from '../connection/world.mjs';
import {play,ZONES} from '../rhythm/model.mjs';
import {career,finish} from '../scripts/connection-playtest.mjs';
const fresh=()=>m.createGolfer('Gav','balance-proof');
const decode=c=>storage.decode(JSON.stringify(c));
const memory=()=>{const s=new Map();return {getItem:k=>s.get(k)??null,setItem:(k,v)=>s.set(k,v),removeItem:k=>s.delete(k)}};
function train(c,skill='drive',action='practice',impact=0){
 c=m.beginTraining(c,action,skill);
 for(let i=0;i<3;i++){c=m.trainingRelease(c,impact);if(i<2)c=m.reviewTraining(c)}
 return m.completeTraining(c);
}
function playRound(c,impacts=[0],verify=false){
 c=m.beginEvent(c);let r=m.currentRound(c),actions=[];
 while(r.phase!=='finished'){
  const a=r.phase==='opportunity'?['release',impacts[(r.moments-1)%impacts.length]]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
  r=d.applyAction(r,a);actions.push(a);
 }
 c={...c,round:{...c.round,actions}};
 if(verify){assert.deepEqual(m.currentRound(decode(c)),r);assert.throws(()=>m.recordRound(m.beginEvent(fresh())))}
 return {career:m.recordRound(c),round:r,actions};
}
test('all 36 original and variant practice balls use the pinned physics, gold is rewarded and lies remain accurate',()=>{
 const c=fresh();
 for(const skill of Object.keys(m.FACILITIES))for(let v=0;v<3;v++){
  const t=m.beginTraining(c,'practice',skill);t.training.recipe=[v,v,v];
  for(let i=0;i<3;i++){
   const {hole,state,spec}=exercise(t,i),gold=outcome(t,i,0);assert.equal(spec.window,ZONES.gold);assert.equal(gold.points,3,skill+' '+v+' '+i);
   for(const impact of [-.95,0,.95]){const o=outcome(t,i,impact);assert.deepEqual(o.resolved,play(hole,state,impact));if(impact)assert.ok(o.points<gold.points)}
  }
 }
});
test('recipes are reproducible, varied and resume exactly; one session charge and season counter only',()=>{
 const c=fresh(),t=m.beginTraining(c,'practice','putt'),recipes=new Set;
 for(let i=0;i<32;i++)recipes.add(m.beginTraining({...c,seed:'recipe-'+i},'practice','putt').training.recipe.join(','));
 assert.ok(recipes.size>=8,recipes.size);assert.deepEqual(t,m.beginTraining(c,'practice','putt'));assert.equal(t.training.libraryVersion,LIBRARY_VERSION);
 const mid=decode(m.trainingRelease(t,0));assert.deepEqual(mid,{...t,training:{...t.training,releases:[0]}});assert.throws(()=>m.trainingRelease(mid,0));assert.throws(()=>m.cancelTraining(mid));
 const db=memory(),raw=storage.commit(db,mid,null);assert.deepEqual(storage.read(db).career,mid);assert.throws(()=>storage.commit(db,mid,null));
 const malformed={...t,training:{...t.training,recipe:[1,2,3]}};assert.throws(()=>decode(malformed));
 const end=train(c);assert.equal(end.energy,c.energy-16);assert.equal(end.developmentSeason.sessions,1);assert.equal(end.period.sessions.length,1);assert.throws(()=>m.completeTraining(end));assert.deepEqual(m.cancelTraining(t),c);
});
test('soft seasonal taper and energy trade-off preserve baseline gains early and make overtraining less efficient',()=>{
 const c=fresh(),early=train(c),middle=train({...c,developmentSeason:{season:1,sessions:8}}),late=train({...c,developmentSeason:{season:1,sessions:12}});
 assert.equal(early.skills.drive,old.completeTraining([0,1,2].reduce((t,i)=>{t=old.trainingRelease(t,0);return i===2?t:old.reviewTraining(t)},old.beginTraining(c,'practice','drive'))).skills.drive);
 assert.ok(early.skills.drive>middle.skills.drive&&middle.skills.drive>late.skills.drive&&late.skills.drive>c.skills.drive);
 assert.equal(m.develop(c,'practice','craft').developmentSeason.sessions,1);
 assert.equal(m.recover({...c,energy:60}).energy,84);assert.equal(m.REST_GAIN,24);
 const prepared=m.recover(early);const event=playRound(prepared).career;assert.equal(event.energy,c.energy-4);assert.equal(event.developmentSeason.sessions,1);
 assert.equal(m.developmentFactor(7),1);assert.equal(m.developmentFactor(8),.5);assert.equal(m.developmentFactor(12),.18);
 assert.ok(8*m.developmentFactor(0)+4*m.developmentFactor(8)+6*m.developmentFactor(12)<12);
});
test('director moments arise from real lies and strokes, vary within a venue, preserve shot physics and deterministic replay',()=>{
 const signatures=new Set,oldSignatures=new Set,types=new Set;let opening=0,skip=0,min=9,max=0;
 for(let i=0;i<96;i++){
  const c={...fresh(),seed:'director-proof-'+i,event:i%8},x=playRound(c,[i%3===0?.95:0],i===0),r=x.round,offers=r.director.offers;
  signatures.add(offers.map(x=>x.hole+':'+x.kind).join('|'));opening+=Number(offers[0].hole===1&&offers[0].stroke===1);skip+=Number(new Set(offers.map(x=>x.hole)).size<3);
  min=Math.min(min,offers.length);max=Math.max(max,offers.length);assert.equal(offers.length,r.shots.filter(x=>x.source==='manual').length);assert.ok(offers.length<=r.director.budget&&offers.length>=2);
  for(const [j,s] of r.shots.filter(x=>x.source==='manual').entries()){const o=offers[j],h=r.course[o.hole-1],p=d.careerPrepare(h,s.before,r.profile);assert.equal(o.stroke,s.before.strokes+1);assert.equal(o.kind,p.kind);types.add(o.type)}
  for(const s of r.shots)assert.deepEqual(s.after,play(r.course.find(h=>h.id===s.hole),s.before,s.impact));
  assert.equal(x.career.result.score,d.board(r).find(x=>x.id==='player').score);assert.equal(x.career.credits,c.credits+x.career.result.credits);
  let prev=oldRound.newRound(m.roundSeed(c),m.profile(c),m.activeEvent(c));const kinds=[];
  while(prev.phase!=='finished'){if(prev.phase==='opportunity')kinds.push((prev.index+1)+':'+oldRound.careerPrepare(prev.course[prev.index],prev.hole,prev.profile).kind);prev=oldRound.applyAction(prev,prev.phase==='opportunity'?['release',i%3===0?.95:0]:prev.phase==='settled'?'resume':prev.phase==='between'?'next':'advance')}
  oldSignatures.add(kinds.join('|'));
 }
 assert.ok(opening>25&&opening<75);assert.ok(skip>20);assert.ok(signatures.size>oldSignatures.size*1.5);assert.ok(types.has('recovery')&&types.has('birdie-putt')&&types.has('par-putt'));assert.equal(min,2);assert.ok(max<=4);
 console.log('Director sample:',{events:96,distinct:signatures.size,oldDistinct:oldSignatures.size,opening,commentaryOnlyHoles:skip,min,max});
});
test('unplayed director round has identical original simulation and rivals',()=>{
 const c=fresh(),event=eventAt(7,'regional'),seed='parity',profile=m.profile(c);let r=d.newRound(seed,profile,event,false);
 const prior=oldRound.autoRound(seed,profile,event);
 while(r.phase!=='finished')r=d.applyAction(r,r.phase==='between'?'next':'advance');
 const {director,...rest}=r;assert.deepEqual(rest,prior);
});
test('migrate existing phase and in-flight round/three-ball session explicitly; source bytes are preserved',()=>{
 const c=old.createGolfer('Gav','migration-proof'),db=memory();
 const starting=old.beginTraining(c,'practice','touch'),partial=old.trainingRelease(starting,0),round=old.roundAction(old.beginEvent(c),'advance');
 const season=old.migrate(career('balance-migration',0,1).c),result=old.migrate(finish(base.createGolfer('Gav','legacy-result'),0));
 for(const previous of [c,partial,round,season,result]){
  const store=memory(),raw=JSON.stringify(previous);store.setItem(old.SAVE_KEY,raw);
  const migrated=storage.importLegacy(store).career;assert.deepEqual(migrated,m.migrate(previous));assert.equal(store.getItem(old.SAVE_KEY),raw);assert.throws(()=>storage.importLegacy(store));assert.deepEqual(storage.read(store).career,migrated);
  if(previous.phase==='round')assert.deepEqual(m.currentRound(migrated),old.currentRound(previous));
  if(previous.phase==='training')assert.deepEqual(m.trainingSummary(migrated),old.trainingSummary(previous));
 }
});
