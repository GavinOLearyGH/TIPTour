import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../training-ground/model.mjs';
import * as old from '../golfer-life/model.mjs';
import * as s from '../training-ground/storage.mjs';
import * as oldStore from '../golfer-life/storage.mjs';
import {exercise,outcome,DRILLS} from '../training-ground/drills.mjs';
import {exercise as legacyExercise} from '../golfer-life/facilities.mjs';
import {careerPrepare} from '../connection/round.mjs';
import {profile as practiceProfile} from '../connection/model.mjs';
import {strikeZones} from '../training-ground/precision.mjs';
import {TRAINING_CYCLE_FACTOR,TRAINING_MIN_CYCLE} from '../broadcast/facilities.mjs';
import {applyAction} from '../training-ground/director.mjs';
const fresh=()=>m.createGolfer('Gav','ground-regression');
const project=c=>{const {ground,...rest}=c;return {...rest,version:old.VERSION}};
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
function balls(model,c,impacts=[0,0,0]){for(let i=0;i<3;i++){c=model.trainingRelease(c,impacts[i]);if(i<2)c=model.reviewTraining(c)}return c}
test('all 324 authored drill situations are playable with exact pinned timing and earned objective scores',()=>{
 let count=0;
 for(const drill of DRILLS){
  let gold=0,bad=0;
  for(const tier of ['local','regional','elite'])for(let v=0;v<3;v++)for(let i=0;i<3;i++){
   const c=m.beginTraining(fresh(),'practice',drill.skill);c.tier=tier;c.ground.active={version:'1.0.0',skill:drill.skill,drill:drill.id,tier,variants:[v,v,v]};
   const e=exercise(c,i),raw=careerPrepare(e.hole,e.state,practiceProfile(c)),hit=outcome(c,i,0);
   assert.deepEqual(e.spec.zones,strikeZones(c.skills,drill.skill));assert.equal(e.spec.cycle,Math.max(TRAINING_MIN_CYCLE,Math.round(raw.cycle*TRAINING_CYCLE_FACTOR)));
   assert.equal(e.spec.lie,drill.skill==='drive'?'tee':drill.skill==='putt'?'green':drill.id==='the-escape'?'rough':drill.id==='sand-save'?'bunker':'fairway',drill.id);
   assert.equal(hit.resolved.last.penalty,0,drill.id);assert.equal(hit.points,3,JSON.stringify({id:drill.id,tier,i,v,hit:hit.points,miss:hit.miss,remaining:hit.remaining}));
   if(drill.id==='carry-challenge')assert.ok(hit.cleared);
   if(drill.id==='lag-challenge'){assert.equal(e.spec.kind,'lag-putt');assert.ok(e.spec.pinDistance>6)}
   gold+=hit.points*2;bad+=outcome(c,i,-1).points+outcome(c,i,1).points;count++;
  }
  assert.ok(bad<gold,drill.id+' must distinguish good and poor releases');
 }
 assert.equal(count,324);
});
test('director locks deterministic drills before play, rotates all three and charges only once',()=>{
 let c=fresh(),ids=[],store=memory(),raw=s.commit(store,c,null);
 for(let i=0;i<3;i++){
  const p=m.selectDrill(c,'drive');assert.deepEqual(p,m.selectDrill(c,'drive'));assert.ok(!ids.includes(p.drill));ids.push(p.drill);
  const active=m.beginTraining(c,'practice','drive');assert.deepEqual(active.ground.active,p);
  assert.deepEqual(m.selectDrill(m.cancelTraining(active),'drive'),p);
  raw=s.commit(store,active,raw);assert.deepEqual(s.read(store).career.ground.active,p);
  const tampered=structuredClone(active);tampered.ground.active.variants=[0,0,0];assert.throws(()=>s.decode(JSON.stringify(tampered)));
  const shots=balls(m,active),result=m.trainingSummary(shots);assert.equal(result.points,9);assert.equal(result.energy,16);
  const previous=c;c=m.completeTraining(shots);assert.equal(c.credits,previous.credits);assert.equal(c.energy,previous.energy-16);
  assert.equal(c.ground.history.at(-1).points,result.points);assert.equal(c.ground.history.at(-1).drill,p.drill);
  assert.throws(()=>m.completeTraining(c));raw=s.commit(store,c,raw);
 }
 assert.equal(ids.length,3);const bad=structuredClone(c);bad.ground.history[0].drill='unknown';assert.throws(()=>s.decode(JSON.stringify(bad)));
});
test('prior in-progress sessions and prior save bytes are exactly preserved',()=>{
 let p=old.createGolfer('Gav','ground-old');p=old.startPlan(p);p=old.beginTraining(p,'coach',old.currentPlan(p).focus);p=old.trainingRelease(p,.13);p=old.reviewTraining(p);
 const store=memory(),raw=oldStore.commit(store,p,null);store.setItem('unrelated','keep');
 let c=s.importLegacy(store).career;assert.deepEqual(project(c),p);assert.equal(c.ground.inheritedTraining,true);
 for(let i=1;i<3;i++){assert.deepEqual(exercise(c,i),legacyExercise(p,i));c=m.trainingRelease(c,0);p=old.trainingRelease(p,0);if(i===1){c=m.reviewTraining(c);p=old.reviewTraining(p)}}
 assert.deepEqual(m.trainingSummary(c),old.trainingSummary(p));c=m.completeTraining(c);p=old.completeTraining(p);assert.deepEqual(project(c),p);assert.deepEqual(c.ground.history,[]);assert.equal(store.getItem(oldStore.SAVE_KEY),raw);assert.equal(store.getItem('unrelated'),'keep');s.decode(JSON.stringify(c));
});
test('new specialist and coaching rewards use identical nine-point gain and cost formula',()=>{
 let p=old.startPlan({...old.createGolfer('Gav','ground-bonus'),coach:75}),c=m.migrate(p),skill=old.currentPlan(p).focus;
 p=balls(old,old.beginTraining(p,'coach',skill));c=balls(m,m.beginTraining(c,'coach',skill));
 const a=m.trainingSummary(c),b=old.trainingSummary(p);assert.equal(a.points,9);assert.equal(b.points,9);assert.equal(a.gain,b.gain);assert.equal(a.baseGain,b.baseGain);assert.equal(a.energy,b.energy);assert.equal(a.cost,b.cost);
 c=m.completeTraining(c);p=old.completeTraining(p);for(const field of ['skills','credits','energy','developmentSeason','life','period'])assert.deepEqual(c[field],p[field]);s.decode(JSON.stringify(c));
});
test('tournament round replay, five-line commentary and outcomes remain unchanged without training',()=>{
 let p=old.createGolfer('Gav','ground-parity'),c=m.migrate(p);p=old.beginEvent(p);c=m.beginEvent(c);assert.deepEqual(m.currentRound(c),old.currentRound(p));
 let r=m.currentRound(c);while(r.phase!=='finished'){const a=r.phase==='opportunity'?['release',.13]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';c=m.roundAction(c,a);p=old.roundAction(p,a);r=applyAction(r,a);assert.deepEqual(m.currentRound(c),r);assert.deepEqual(project(c),p)}
 c=m.returnHome(m.recordRound(c));p=old.returnHome(old.recordRound(p));assert.deepEqual(project(c),p);s.decode(JSON.stringify(c));
});
