import test from 'node:test';
import assert from 'node:assert/strict';
import * as e from '../lab/engine.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const seed='brackenwood-01';
function complete(mode,profile,seed,timing=0){
 let s=e.newRound({mode,profile,seed}),steps=0;
 while(s.phase!=='finished'){
  assert.ok(++steps<=36);
  if(s.phase==='recap')s=e.nextHole(s);
  else s=e.playShot(s,e.defaultPlan(e.HOLES[s.hole.index],s.hole.ball,s.profile),timing);
 }
 return s;
}
test('three original holes, par 12, sensible tee/pin geometry',()=>{
 assert.deepEqual(e.HOLES.map(h=>h.par),[4,3,5]);assert.equal(e.PAR,12);
 for(const h of e.HOLES){assert.equal(e.lieAt(h,h.tee),'tee');assert.equal(e.lieAt(h,h.pin),'green');assert.ok(Math.abs(e.distance(h.tee,h.pin)-h.length)<2)}
});
test('same seed, profile, decisions and timing deterministically replay, input state unchanged',()=>{
 const a=e.newRound({mode:'full',profile:'rookie',seed}),before=JSON.stringify(a),plan=e.defaultPlan(e.HOLES[0],a.hole.ball,a.profile);
 assert.deepEqual(e.playShot(a,plan,0),e.playShot(a,plan,0));assert.equal(JSON.stringify(a),before);
 assert.deepEqual(complete('moments','club',seed),complete('moments','club',seed));
});
test('aim, power, and player timing materially change the very next shot',()=>{
 const h=e.HOLES[0],p=e.PROFILES[0],plan=e.defaultPlan(h,h.tee,p);
 const shot=(p,timing)=>e.resolveShot({hole:h,ball:h.tee,profile:e.PROFILES[0],plan:p,timing,seed,stroke:0});
 const pure=shot(plan,0),miss=shot(plan,.98),aim=shot({...plan,angle:plan.angle+.5},0),power=shot({...plan,power:plan.power*.5},0);
 assert.equal(pure.quality,'Pure strike');assert.equal(miss.quality,'Mishit');assert.ok(e.distance(pure.landing,miss.landing)>10);assert.ok(e.distance(pure.landing,aim.landing)>10);assert.ok(e.distance(pure.landing,power.landing)>20);
});
test('higher ability increases reach and timing window; lies constrain available clubs and distance',()=>{
 const driver=e.CLUBS[0];assert.ok(e.clubRange(driver,e.PROFILES[2],'tee')>e.clubRange(driver,e.PROFILES[0],'tee'));assert.ok(e.sweetSpot(e.PROFILES[2],driver)>e.sweetSpot(e.PROFILES[0],driver));
 assert.deepEqual(e.availableClubs('green').map(c=>c.id),['putter']);assert.deepEqual(e.availableClubs('bunker').map(c=>c.id),['wedge','chip']);
 assert.ok(e.clubRange(e.CLUBS[3],e.PROFILES[0],'bunker')<e.clubRange(e.CLUBS[3],e.PROFILES[0],'fairway'));
});
test('water/out penalties count strokes, retain playable prior lie, maximum-score cap terminates',()=>{
 let s=e.newRound({mode:'full',profile:'rookie',seed});
 const p={club:'driver',angle:0,power:1};
 s=e.playShot(s,p,0);assert.equal(s.hole.shots[0].landingLie,'out');assert.equal(s.hole.strokes,2);assert.deepEqual(s.hole.ball,e.HOLES[0].tee);
 for(let k=0;k<4;k++)s=e.playShot(s,p,0);
 assert.equal(s.phase,'recap');assert.equal(s.hole.strokes,10);assert.ok(s.hole.pickedUp);assert.throws(()=>e.playShot(s,p,0));
 const h=e.HOLES[1],target={x:24,y:108};
 let result=e.resolveShot({hole:h,ball:h.tee,profile:e.PROFILES[2],plan:e.planShot(h,h.tee,e.PROFILES[2],target),timing:0,seed,stroke:0});
 assert.equal(result.landingLie,'water');assert.equal(result.penalty,1);assert.deepEqual(result.ball,h.tee);
});
test('two modes share field and stroke model, featured mode gives exactly three manual shots',()=>{
 for(let i=0;i<100;i++)for(const p of e.PROFILES){
  const seed='check-'+i;
  const a=complete('full',p.id,seed),b=complete('moments',p.id,seed);
  assert.deepEqual(a.rivals,b.rivals);
  assert.equal(e.roundSummary(a).auto,0);assert.equal(e.roundSummary(b).manual,3);assert.ok(e.roundSummary(b).auto>=3);
  for(const s of [a,b]){
   assert.equal(s.cards.length,3);assert.ok(s.cards.every(h=>h.strokes>=1&&h.strokes<=10&&(h.holed||h.pickedUp)));
   assert.equal(e.roundSummary(s).par,12);
   const board=e.leaderboard(s);assert.equal(board.length,6);assert.ok(board.every((r,j)=>j===0||r.total>=board[j-1].total));
   for(const r of board)assert.equal(r.place,board.findIndex(x=>x.total===r.total)+1);
  }
 }
});
test('lab is independent of career, storage, upstream engine, networking, registry',()=>{
 const files=['index.html','app.mjs','engine.mjs','course.mjs','map.mjs','lab.css'];
 for(const f of files){const raw=readFileSync(new URL('../lab/'+f,import.meta.url),'utf8');assert.doesNotMatch(raw,/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|vendor\/tipwars|src\/career|dailyTouch|activityStatus/)}
});
test('invalid round, shot or transition is rejected',()=>{
 assert.throws(()=>e.newRound({mode:'missing'}));assert.throws(()=>e.newRound({mode:'full',profile:'missing'}));
 const s=e.newRound({mode:'full'});assert.throws(()=>e.nextHole(s));assert.throws(()=>e.playShot(s,{club:'putter',angle:0,power:1},0));assert.throws(()=>e.playShot(s,{club:'driver',angle:0,power:1},2));
});
