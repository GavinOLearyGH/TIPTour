import test from 'node:test';
import {HOLES as baseline} from '../playground/course.mjs';
import assert from 'node:assert/strict';
import {HOLES,lieAt,distance,v} from '../rhythm/course.mjs';
import {PROFILES,PRESSURES,SCENARIOS,ZONES,RHYTHMS,MIN_CYCLE,goldCrossingMs,PULL_ARM,armed,start,prepare,play,grade,strikePosition,timingCycle,pickUp} from '../rhythm/model.mjs';
import {makeCamera} from '../rhythm/scene.mjs';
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
   assert.equal(prepare(h,s).cycle,p.cycle);assert.ok(p.cycle>=MIN_CYCLE);assert.equal(strikePosition(0,p.cycle),-1);assert.ok(Math.abs(strikePosition(p.cycle/4,p.cycle))<1e-12);assert.equal(strikePosition(p.cycle/2,p.cycle),1);assert.ok(Math.abs(strikePosition(p.cycle*3/4,p.cycle))<1e-12);assert.equal(strikePosition(p.cycle,p.cycle),-1);
   for(let t=1;t+1<p.cycle/2;t+=10)assert.ok(strikePosition(t+1,p.cycle)>strikePosition(t,p.cycle));
  }
  for(const profile of Object.keys(PROFILES)){assert.ok(cycles[profile+'-practice']>cycles[profile+'-competition']);assert.ok(cycles[profile+'-competition']>cycles[profile+'-championship'])}
  assert.ok(cycles['professional-competition']>cycles['amateur-competition']);
  assert.ok(cycles['professional-championship']<cycles['professional-competition']);assert.ok(cycles['professional-practice']/cycles['amateur-practice']>1.30);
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

test('TIPDaily 1400ms cosine reference and continuous turnarounds, independent of display rate',()=>{
 // Numeric checkpoints from the reviewed source release 0.3.0-8fab16d21f.
 for(const [t,expected] of [[0,-1],[175,-Math.SQRT1_2],[350,0],[525,Math.SQRT1_2],[700,1],[875,Math.SQRT1_2],[1050,0],[1225,-Math.SQRT1_2],[1400,-1]])assert.ok(Math.abs(strikePosition(t,1400)-expected)<1e-12);
 assert.ok(strikePosition(351,1400)-strikePosition(349,1400)>15*(strikePosition(2,1400)-strikePosition(0,1400)));
 for(const cycle of [880,1400,2050])assert.ok(Math.abs(strikePosition(cycle/4+goldCrossingMs(cycle)/2,cycle)-ZONES.gold)<1e-12);
});
test('actual recovery requires faster timing; short scoring putts regain controlled rhythm',()=>{
 for(const h of HOLES)for(const profile of Object.keys(PROFILES))for(const pressure of Object.keys(PRESSURES)){
  const a=prepare(h,start(h,'approach',profile,pressure)),b=prepare(h,start(h,'bunker',profile,pressure)),p=start(h,'putt',profile,pressure);
  assert.equal(a.kind,'approach');assert.equal(b.kind,'bunker');assert.ok(b.cycle<a.cycle);
  const short=prepare(h,play(h,p,0)),long=prepare(h,p);assert.equal(short.kind,'short-putt');assert.ok(short.cycle>long.cycle);
 }
 assert.equal(RHYTHMS.chip.rate,1.17);assert.equal(RHYTHMS.bunker.rate,1.32);
});
test('new organic bunker geometry preserves starts and all other actual playable surfaces',()=>{
 for(const [i,h] of HOLES.entries()){
  const old=baseline[i];for(const k of ['tee','pin','practice','green','fairways','waters','bounds','yards','par'])assert.deepEqual(h[k],old[k]);
  assert.notDeepEqual(h.bunkers,old.bunkers);assert.equal(lieAt(h,h.practice.bunker),'bunker');
 }
});
test('full hole camera contains real bounds including tee, pin and flag headroom',()=>{
 for(const h of HOLES)for(const [w,ht] of [[298,220],[368,354],[430,510],[425,220]]){
  const c=makeCamera(h,h.tee,h.pin,w,ht,{overview:true});
  for(const q of [v(h.bounds.minX,h.bounds.minY),v(h.bounds.maxX,h.bounds.maxY),h.tee,h.pin]){
   const p=c.project(q);assert.ok(p.x>=0&&p.x<=w&&p.y>=0&&p.y<=ht);
  }
  assert.ok(c.project(h.pin).y>=25);
 }
});
test('recovery contact has actual carry and rollout consequences rather than merely a label',()=>{
 for(const h of HOLES){
  const s=start(h,'bunker'),gold=play(h,s,0).last,heavy=play(h,s,-.98).last,thin=play(h,s,.98).last;
  assert.ok(heavy.carry<gold.carry*.7);
  assert.ok(thin.rollDistance>gold.rollDistance);
  assert.ok(heavy.remaining>gold.remaining&&thin.remaining>gold.remaining);
  assert.equal(heavy.contact,'Heavy contact');assert.equal(thin.contact,'Thin contact');
 }
});
