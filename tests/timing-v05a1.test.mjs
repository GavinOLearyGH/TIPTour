import test from 'node:test';
import assert from 'node:assert/strict';
import {HOLES,lieAt,distance,v} from '../playground/course.mjs';
import {PROFILES,PRESSURES,SCENARIOS,ZONES,PULL_ARM,armed,start,prepare,play,grade,strikePosition,timingCycle,pickUp} from '../timing/model.mjs';
import {makeCamera} from '../timing/scene.mjs';
test('fixed gold and outer zones across all profiles, pressures, shots and environments',()=>{
 for(const h of HOLES)for(const sc of Object.keys(SCENARIOS))for(const p of Object.keys(PROFILES))for(const q of Object.keys(PRESSURES)){
  const s=start(h,sc,p,q),spec=prepare(h,s);assert.equal(spec.window,ZONES.gold);
  for(const [x,g] of [[0,'gold'],[.15,'gold'],[-.16,'gold'],[.20,'green'],[-.35,'green'],[.40,'amber'],[.65,'amber'],[.67,'red'],[-1,'red']])assert.equal(grade(x),g);
 }
});
test('timing challenge stays smooth and deterministic, championship pressure matters for professionals',()=>{
 for(const h of HOLES)for(const sc of Object.keys(SCENARIOS)){
  const cycles={};
  for(const profile of Object.keys(PROFILES))for(const pressure of Object.keys(PRESSURES)){
   let s=start(h,sc,profile,pressure),p=prepare(h,s);cycles[profile+'-'+pressure]=p.cycle;
   assert.equal(prepare(h,s).cycle,p.cycle);assert.equal(strikePosition(0,p.cycle),-1);assert.equal(strikePosition(p.cycle/4,p.cycle),0);assert.equal(strikePosition(p.cycle/2,p.cycle),1);assert.equal(strikePosition(p.cycle*3/4,p.cycle),0);assert.equal(strikePosition(p.cycle,p.cycle),-1);
   for(let t=1;t+1<p.cycle/2;t+=10)assert.ok(strikePosition(t+1,p.cycle)>strikePosition(t,p.cycle));
  }
  for(const profile of Object.keys(PROFILES)){assert.ok(cycles[profile+'-practice']>cycles[profile+'-competition']);assert.ok(cycles[profile+'-competition']>cycles[profile+'-championship'])}
  assert.ok(cycles['professional-competition']>cycles['amateur-competition']);
  assert.ok(cycles['professional-championship']<cycles['amateur-practice']);
 }
});
test('profile consistency reduces rhythm variation across otherwise identical shot identities',()=>{
 const h=HOLES[0],samples=p=>Array.from({length:12},(_,strokes)=>timingCycle({...start(h,'tee',p,'competition'),strokes}));
 const spread=xs=>(Math.max(...xs)-Math.min(...xs))/((Math.max(...xs)+Math.min(...xs))/2);
 assert.ok(spread(samples('amateur'))>spread(samples('developing')));
 assert.ok(spread(samples('developing'))>spread(samples('professional')));
});
test('pull is a binary arming action, never power; profiles do not alter successful shot physics',()=>{
 assert.equal(armed(PULL_ARM-.001),false);assert.equal(armed(PULL_ARM),true);assert.equal(armed(1),true);assert.equal(armed(NaN),false);
 for(const h of HOLES)for(const sc of Object.keys(SCENARIOS)){
  const a=start(h,sc,'amateur','competition'),b=start(h,sc,'professional','championship');
  for(const t of [-.95,-.48,0,.13,.53,.98])assert.deepEqual(play(h,a,t).last,play(h,b,t).last);
 }
});
test('gold timing completes all three original full holes and all practice starts',()=>{
 for(const h of HOLES)for(const sc of Object.keys(SCENARIOS)){
  let s=start(h,sc);for(let i=0;i<9&&!s.holed;i++){
   const p=prepare(h,s),r=play(h,s,0);assert.equal(r.last.quality,'gold');assert.equal(r.last.penalty,0);
   if(p.goalType==='hole')assert.ok(r.holed);
   else if(p.goalType==='lag'){assert.ok(!r.holed);assert.ok(r.last.remaining<=1.5)}
   else if(p.goalType==='green')assert.equal(r.last.lie,'green');
   else if(p.goalType==='fairway')assert.equal(r.last.lie,'fairway');
   s=r;
  }
  assert.ok(s.holed,h.id+' '+sc+' failed');if(sc==='tee')assert.ok(s.strokes<=h.par+1);assert.deepEqual(s.ball,h.pin);
 }
});
test('signed errors alter actual trajectory and final lie, and timing misses cause authentic hazards',()=>{
 let penalties=0,greens=0;
 for(const h of HOLES)for(const sc of Object.keys(SCENARIOS)){
  const s=start(h,sc),gold=play(h,s,0),early=play(h,s,-.99),late=play(h,s,.99);
  assert.deepEqual(gold.ball,play(h,s,.1).ball);assert.ok(distance(early.last.finish,late.last.finish)>.1);
  for(let i=-20;i<=20;i++){const impact=i/20,r=play(h,s,impact);assert.equal(r.last.quality,grade(impact));assert.equal(r.last.lie,lieAt(h,r.last.finish));assert.ok(Number.isFinite(r.last.remaining));assert.deepEqual(r,play(h,s,impact));if(r.last.penalty){penalties++;assert.equal(r.strokes,2);assert.deepEqual(r.ball,s.ball)}else assert.equal(r.strokes,1);if(r.last.lie==='green')greens++}
 }
 assert.ok(penalties>0&&greens>0);
});
test('ordinary scoring putt gold drops, misses do not automatically drop; lag stays short',()=>{
 for(const h of HOLES){
  const putt=start(h,'putt'),first=play(h,putt,0);assert.equal(prepare(h,putt).goalType,'lag');assert.equal(first.holed,false);
  assert.equal(prepare(h,first).goalType,'hole');assert.equal(play(h,first,.15).holed,true);assert.equal(play(h,first,.95).holed,false);
  assert.throws(()=>play(h,first,NaN));assert.throws(()=>play(h,pickUp(first),0));
 }
});
test('all cameras fit ball and prepared target at representative mobile sizes',()=>{
 for(const h of HOLES)for(const sc of Object.keys(SCENARIOS))for(const [w,ht] of [[298,220],[368,400],[430,510],[425,220]]){
  const s=start(h,sc),p=prepare(h,s),c=makeCamera(h,s.ball,p.target,w,ht,{putting:p.putting});
  for(const q of [s.ball,p.target]){const r=c.project(q);assert.ok(r.x>=0&&r.x<=w&&r.y>=0&&r.y<=ht)}
 }
});
