import test from 'node:test';
import assert from 'node:assert/strict';
import {HOLES,holeById,lieAt,inside,distance,v,shotTarget} from '../playground/course.mjs';
import {start,prepare,play,depthForFraction,powerForDepth,strikePosition,newClock,advanceClock,CANCEL_DEPTH,pickUp} from '../playground/physics.mjs';
import {makeCamera} from '../playground/scene.mjs';
test('three authored original par profiles and practice positions share real surface geometry',()=>{
 assert.deepEqual(HOLES.map(h=>h.par),[4,3,5]);
 assert.deepEqual(HOLES.map(h=>h.biome),['Parkland','Links','Desert']);
 for(const h of HOLES){assert.equal(holeById(h.id),h);assert.equal(lieAt(h,h.tee),'tee');assert.equal(lieAt(h,h.pin),'green');assert.equal(lieAt(h,h.practice.approach),'fairway');assert.equal(lieAt(h,h.practice.bunker),'bunker');assert.equal(lieAt(h,h.practice.putt),'green');assert.ok(inside(h.pin,h.green));assert.ok(h.fairways.length>0);assert.ok(h.bunkers.length>=3);assert.ok(!inside(v(1000,1000),h.green))}
 assert.equal(lieAt(HOLES[0],v(69,150)),'water');assert.equal(lieAt(HOLES[1],v(90,130)),'water');assert.equal(lieAt(HOLES[2],v(0,258)),'waste');
});
test('familiar pull curve and oscillating timer run for every club including putter',()=>{
 for(const h of HOLES)for(const scenario of ['tee','approach','bunker','putt']){
  const p=prepare(h,start(h,scenario));
  assert.equal(powerForDepth(p,0),0);assert.equal(powerForDepth(p,1),1);assert.ok(powerForDepth(p,.6)>powerForDepth(p,.2));
  assert.equal(strikePosition(0,p.cycle),-1);assert.ok(Math.abs(strikePosition(p.cycle/4,p.cycle))<1e-8);assert.equal(strikePosition(p.cycle/2,p.cycle),1);assert.ok(Math.abs(strikePosition(p.cycle*3/4,p.cycle))<1e-8);
  let clock=newClock(100);clock=advanceClock(clock,100+p.cycle/4);clock=advanceClock(clock,100+p.cycle/2);assert.equal(clock.elapsed,p.cycle/2);
  for(const f of [.1,.35,.8,1])assert.ok(Math.abs(powerForDepth(p,depthForFraction(f,p.putting))-f)<1e-8);
 }
});
test('all four starting positions resolve deterministically, depth and timing matter',()=>{
 for(const h of HOLES)for(const scenario of ['tee','approach','bunker','putt']){
  const s=start(h,scenario),p=prepare(h,s),clean=play(h,s,.65,0),early=play(h,s,.65,-.85),late=play(h,s,.65,.85),short=play(h,s,.3,0);
  assert.deepEqual(clean,play(h,s,.65,0));assert.equal(s.strokes,0);assert.equal(clean.last.contact,'Pure strike');assert.equal(early.last.contact,'Early release');assert.equal(late.last.contact,'Late release');
  assert.ok(distance(early.last.finish,late.last.finish)>.05);assert.ok(distance(short.last.finish,clean.last.finish)>.05);
  assert.ok(clean.strokes===1||clean.strokes===2);assert.equal(clean.last.lie,lieAt(h,clean.last.finish));assert.ok(Number.isFinite(clean.last.remaining));
  assert.equal(p.putting,scenario==='putt');
 }
});
test('cancellation, penalty, recovery and completion are real state transitions',()=>{
 const h=HOLES[0],s=start(h);assert.throws(()=>play(h,s,CANCEL_DEPTH/2,0));assert.throws(()=>play(h,s,NaN,0));
 // Find a genuine water/out penalty by exploring the allowed release range.
 let penalty;
 for(const hole of HOLES)for(const scenario of ['tee','approach']){for(let d=.1;d<=1;d+=.05)for(let i=-1;i<=1;i+=.2){const t=start(hole,scenario),r=play(hole,t,d,i);if(r.last.penalty){penalty={t,r};break}}}
 assert.ok(penalty);assert.equal(penalty.r.strokes,2);assert.deepEqual(penalty.r.ball,penalty.t.ball);
 assert.throws(()=>play(h,pickUp(s),.5,0));
 const bunker=play(h,start(h,'bunker'),.55,0);assert.equal(bunker.last.from.x,h.practice.bunker.x);
});
function best(h,s){
 const p=prepare(h,s);let choice;
 // Test oracle samples legal gestures; no assistance is supplied to the player.
 for(let i=3;i<=100;i++)for(const timing of [0,-.06,.06]){
  const r=play(h,s,i/100,timing),rank=r.last.remaining+r.last.penalty*500+(r.holed?-1000:0);
  if(!choice||rank<choice.rank)choice={r,rank};
 }return choice.r;
}
test('each full test hole can be holed out using only shared power and timing inputs',()=>{
 for(const h of HOLES){let s=start(h);for(let i=0;i<9&&!s.holed;i++)s=best(h,s);
  assert.ok(s.holed,h.name+' failed to finish');assert.ok(s.strokes<=h.par+2);assert.deepEqual(s.ball,h.pin);assert.throws(()=>play(h,s,.5,0));
 }
});
test('each practice position permits completing the hole with same controls',()=>{
 for(const h of HOLES)for(const practice of ['approach','bunker','putt']){
  let s=start(h,practice);for(let i=0;i<7&&!s.holed;i++)s=best(h,s);assert.ok(s.holed,h.name+' '+practice);assert.ok(s.strokes<=7);
 }
});
test('green slope and wind affect the ball and putts can overshoot rather than snapping',()=>{
 const h=HOLES[1],s=start(h,'putt'),neutral={...h,slope:v(0,0)},a=play(h,s,.8,0),b=play(neutral,s,.8,0);
 assert.ok(!a.holed);assert.ok(a.last.remaining>1);assert.ok(distance(a.last.finish,b.last.finish)>.1);
 const tee=start(h),windless={...h,wind:v(0,0)};assert.ok(distance(play(h,tee,.8,0).last.finish,play(windless,tee,.8,0).last.finish)>.1);
});
test('camera projects prepared ball and target inside playable area in portrait and landscape',()=>{
 for(const h of HOLES)for(const scenario of ['tee','approach','bunker','putt'])for(const [w,ht] of [[298,230],[368,390],[430,550],[420,240]]){
  const s=start(h,scenario),sp=prepare(h,s),c=makeCamera(h,s.ball,sp.target,w,ht,{putting:sp.putting});
  for(const p of [s.ball,sp.target]){const q=c.project(p);assert.ok(q.x>=0&&q.x<=w&&q.y>=0&&q.y<=ht);}
  assert.ok(c.project(s.ball).y>=c.project(sp.target).y);
 }
});
