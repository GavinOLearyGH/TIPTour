import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../practice-standard/model.mjs';
import * as old from '../career-director/model.mjs';
import * as s from '../practice-standard/storage.mjs';
import * as os from '../career-director/storage.mjs';
import * as oldDrills from '../career-director/facilities.mjs';
import {exercise,outcome,DRILLS} from '../practice-standard/facilities.mjs';
import {grade} from '../rhythm/model.mjs';
import * as d from '../career-director/director.mjs';
const fresh=seed=>m.createGolfer('Gav',seed??'practice-standard-unit');
const makeStore=entries=>{const map=new Map(entries);return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
function playSession(c,qualities,api=m){
 for(let i=0;i<3;i++){
  const z=exercise(c,i).spec.zones,impact=qualities[i]==='gold'?0:qualities[i]==='green'?(z.gold+z.green)/2:qualities[i]==='amber'?(z.green+z.amber)/2:1;
  c=api.trainingRelease(c,impact);if(i<2)c=api.reviewTraining(c);
 }return c;
}
test('all twelve drills, all three balls, both signs and exact zone boundaries use gold-only scoring and unchanged physics',()=>{
 const seen=new Set();
 for(const skill of ['drive','approach','touch','putt']){
  for(let j=0;j<100&&DRILLS.filter(x=>x.skill===skill&&!seen.has(x.id)).length;j++){
   const c=m.beginTraining(fresh(skill+'-'+j),'practice',skill),id=c.ground.active.drill;
   if(seen.has(id))continue;seen.add(id);
   for(let i=0;i<3;i++){
    const p=exercise(c,i).spec;
    assert.deepEqual(exercise(c,i),oldDrills.exercise(m.project(c),i));
    for(const sign of [-1,1])for(const x of [0,p.zones.gold,p.zones.gold+1e-7,p.zones.green,p.zones.green+1e-7,p.zones.amber,1]){
     const impact=x*sign,prior=oldDrills.outcome(m.project(c),i,impact),now=outcome(c,i,impact);
     assert.deepEqual({...now,points:prior.points},prior);assert.equal(now.points,grade(impact,p.zones)==='gold'?3:0);
    }
   }
  }
 }
 assert.equal(seen.size,12);
});
test('zero through three golds produce zero through full proportional development, with same costs and session limits',()=>{
 const gains=[];
 for(let n=0;n<=3;n++){
  const start=m.beginTraining(fresh(),'practice','approach'),c=playSession(start,Array.from({length:3},(_,i)=>i<n?'gold':'green')),sum=m.trainingSummary(c),previous=old.trainingSummary(m.project(c));
  assert.equal(sum.golds,n);assert.equal(sum.points,n*3);assert.equal(sum.energy,previous.energy);assert.equal(sum.cost,previous.cost);assert.equal(sum.gain,Math.round(Math.min(90-start.skills.approach,previous.max*n/3*previous.factor)*100)/100);
  const next=m.completeTraining(c);gains.push(sum.gain);
  assert.equal(next.skills.approach,Math.round((start.skills.approach+sum.gain)*100)/100);
  assert.equal(next.energy,start.energy-16);assert.equal(next.credits,start.credits);
  assert.equal(next.developmentSeason.sessions,start.developmentSeason.sessions+1);assert.equal(next.period.sessions.length,1);assert.equal(next.ground.history.at(-1).points,n*3);assert.equal(next.period.sessions.at(-1).performance.standard,m.PRACTICE_RULE);assert.equal(next.ground.history.at(-1).standard,m.PRACTICE_RULE);
  s.decode(JSON.stringify(next));assert.throws(()=>m.completeTraining(next));
 }
 assert.equal(gains[0],0);assert.ok(gains[1]>0&&gains[2]>gains[1]&&gains[3]>gains[2]);
});
test('coaching and specialist multipliers never give failed sessions skill gain; coursecraft remains simulated',()=>{
 const start=m.startPlan({...fresh(),coach:80,credits:1000}),skill=m.currentPlan(start).focus;
 for(const q of ['green','amber','red','gold']){
  const c=playSession(m.beginTraining(start,'coach',skill),[q,q,q]),sum=m.trainingSummary(c),next=m.completeTraining(c);
  assert.equal(next.energy,start.energy-12);assert.equal(next.credits,start.credits-m.coachingCost(start));assert.equal(next.coach,84);
  assert.equal(m.currentPlan(next).uses.length,1);
  assert.equal(sum.gain,q==='gold'?Math.round(Math.min(90-c.skills[skill],sum.baseGain*1.4)*100)/100:0);
  if(q!=='gold'){assert.equal(next.skills[skill],start.skills[skill]);assert.equal(sum.extra,0)}
  s.decode(JSON.stringify(next));
 }
 assert.deepEqual(m.project(m.develop(start,'practice','craft')),old.develop(m.project(start),'practice','craft'));
});
test('new release copies active V0.6F training and keeps original scoring until it finishes',()=>{
 const oldStart=old.beginTraining(old.createGolfer('Gav','old-training'),'practice','putt'),oldPartial=old.trainingRelease(oldStart,.1),raw=JSON.stringify(oldPartial),store=makeStore([[old.SAVE_KEY,raw],['unrelated','keep']]);
 let {career:c}=s.importLegacy(store);assert.deepEqual(m.project(c),oldPartial);assert.equal(m.goldScoring(c),false);
 let p=oldPartial;c=m.reviewTraining(c);p=old.reviewTraining(p);
 for(let i=1;i<3;i++){c=m.trainingRelease(c,.1);p=old.trainingRelease(p,.1);if(i===1){c=m.reviewTraining(c);p=old.reviewTraining(p)}}
 assert.deepEqual(m.trainingSummary(c),old.trainingSummary(p));assert.deepEqual(outcome(c,0,.1),oldDrills.outcome(p,0,.1));
 c=m.completeTraining(c);p=old.completeTraining(p);assert.deepEqual(m.project(c),p);assert.equal(m.goldScoring(c),true);assert.equal(c.period.sessions[0].performance.standard,undefined);
 c=playSession(m.beginTraining(c,'practice','putt'),['green','green','green']);c=m.completeTraining(c);assert.equal(c.period.sessions[1].gain,0);s.commit(store,c,store.getItem(m.SAVE_KEY));assert.equal(store.getItem(old.SAVE_KEY),raw);assert.equal(store.getItem('unrelated'),'keep');
});
test('a copied active tournament and all result, return and subsequent season steps match V0.6F at equal state',()=>{
 let p=old.beginEvent(old.createGolfer('Gav','old-round')),c=m.migrate(p);
 function round(){
  let r=old.currentRound(p);
  while(r.phase!=='finished'){
   const a=r.phase==='opportunity'?['release',.07]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
   p=old.roundAction(p,a);c=m.roundAction(c,a);r=d.applyAction(r,a);
   assert.deepEqual(m.currentRound(c),r);
  }
  p=old.recordRound(p);c=m.recordRound(c);assert.deepEqual(m.project(c),p);p=old.returnHome(p);c=m.returnHome(c);assert.deepEqual(m.project(c),p);
 }
 round();
 while(p.phase!=='season'){p=old.beginEvent(p);c=m.beginEvent(c);round()}
 let tier=old.nextInvitation(p)||p.tier;
 c=m.nextSeason(c,tier);p=old.nextSeason(p,tier);assert.deepEqual(m.project(c),p);s.decode(JSON.stringify(c));
});
test('new result validation rejects invented partial points and growth with zero gold; stale save writes rejected',()=>{
 const c=m.completeTraining(playSession(m.beginTraining(fresh(),'practice','touch'),['green','amber','red'])),raw=JSON.stringify(c);
 for(const change of [x=>x.practiceStandard.inheritedTraining=true,x=>x.period.sessions[0].gain=.5,x=>{x.period.sessions[0].performance.shots[0]=1;x.period.sessions[0].performance.points=1;x.ground.history[0].points=1},x=>x.ground.history[0].standard='bad']){
  const p=JSON.parse(raw);change(p);assert.throws(()=>s.decode(JSON.stringify(p)));
 }
 const store=makeStore([[m.SAVE_KEY,raw]]);assert.throws(()=>s.commit(store,c,'stale'));assert.equal(store.getItem(m.SAVE_KEY),raw);
});
