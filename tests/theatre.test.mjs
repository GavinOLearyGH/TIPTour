import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as e from '../impact/engine.mjs';
import {flightSample} from '../impact/map.mjs';
import {targetFromPlan} from '../impact/shots.mjs';
import {prepareShot,shotFromPull} from '../arena/controls.mjs';
import {makeCamera,perspective} from '../theatre/camera.mjs';
import {broadcastScore,closestToPin,outcome,positionImproved,theatreDuration} from '../theatre/presentation.mjs';
function first(seed='theatre-test',profile='club'){
 let st=e.newTournament({seed,profile});while(st.phase!=='opportunity')st=e.tick(st);return st;
}
test('score strip reports only recorded cards and current live position, hole and par',()=>{
 let st=e.newTournament({seed:'theatre-score',profile:'club'});assert.deepEqual(broadcastScore(st),{thru:'0/9',score:'E',position:'—',par:e.HOLES[0].par,hole:e.HOLES[0].name});
 while(st.cards.length<1){if(st.phase==='opportunity'){const a=prepareShot(e.HOLES[st.hole.index],st.hole.ball,st.profile),q=shotFromPull(a.plan,a.spec,a.spec.targetDepth,0);st=e.playOpportunity(st,q.plan,q.timing,q.input)}else st=e.tick(st)}
 const s=e.summary(st),r=e.leaderboard(st).find(r=>r.id==='player');assert.equal(broadcastScore(st).thru,'1/9');assert.equal(broadcastScore(st).score,e.scoreLabel(s.strokes,s.par));assert.equal(broadcastScore(st).position,e.placeLabel(r));assert.equal(positionImproved(st,st),false);
});
test('true scoring celebrations, penalty and contact classification are independent',()=>{
 const st=first(),h=e.HOLES[st.hole.index],a=prepareShot(h,st.hole.ball,st.profile);
 const shot={club:a.club.id,power:a.plan.power,timing:0,holed:true,penalty:0,lie:'green',remaining:0,groundPath:[h.pin]};
 const describe=(r,strokes,pickedUp=false)=>outcome(st,{shot:r,next:{...st,hole:{...st.hole,strokes,pickedUp},events:[{text:'Actual shot.'}]}},a);
 assert.equal(describe(shot,1).category,'ace');assert.equal(describe(shot,1).tone,'celebration');
 assert.equal(describe(shot,h.par-1).category,h.par===2?'ace':'birdie');
 assert.equal(describe(shot,h.par).category,'par');assert.equal(describe(shot,h.par+1).tone,'recovery');
 assert.equal(describe(shot,1,true).category,'pickup');assert.notEqual(describe(shot,1,true).tone,'celebration');
 const bad=describe({...shot,holed:false,penalty:1,landingLie:'water',lie:'rough',remaining:35},2);
 assert.equal(bad.category,'penalty');assert.equal(bad.contact,'Perfect timing');assert.equal(bad.tone,'recovery');
 assert.match(describe(shot,h.par-1).line,/Projected score/);
 assert.equal(closestToPin([{x:-2,y:.2},{x:2,y:.2}],{x:0,y:0}),.2);assert.equal(closestToPin([],h.pin),Infinity);
 const near=describe({...shot,club:'putter',holed:false,remaining:1,groundPath:[{x:h.pin.x-2,y:h.pin.y+.1},{x:h.pin.x+1,y:h.pin.y+.1}]},3);
 assert.equal(near.category,'near-miss');assert.equal(near.contact,'Putt');assert.equal(near.tone,'tension');
});
test('camera follows actual sampled flight and roll across seeded rounds, fitting ball, target, landing and raster',()=>{
 const seen=new Set();let shots=0;
 for(let i=0;i<16;i++){
  let st=e.newTournament({seed:'theatre-camera-'+i,profile:e.PROFILES[i%3].id});
  while(st.phase!=='finished'){
   if(st.phase!=='opportunity'){st=e.tick(st);continue}
   const h=e.HOLES[st.hole.index],ball=st.hole.ball,a=prepareShot(h,ball,st.profile),q=shotFromPull(a.plan,a.spec,i%2?a.spec.targetDepth:.52*a.spec.targetDepth,i%2?0:.83);
   const next=e.playOpportunity(st,q.plan,q.timing,q.input),shot=next.hole.shots.at(-1),target=targetFromPlan(ball,st.profile,a.lie,q.plan),kind=perspective(h,ball,q.plan.club);seen.add(kind);shots++;
   const snapshot=JSON.stringify(next);
   for(const [w,ht] of [[305,95],[368,275],[415,360],[420,225]]){
    const cam=makeCamera(h,ball,target,w,ht,kind,shot),ready=cam.frame(0);
    const check=(p,when)=>assert.ok(p.x>=-1&&p.x<=w+1&&p.y>=-1&&p.y<=ht+1,JSON.stringify({kind,w,ht,p,when,ball,target,landing:shot.landing}));
    check(ready.project(ball),'setup ball');check(ready.project(target),'setup target');
    for(let j=0;j<=40;j++){const t=j/40,f=cam.frame(t),s=flightSample(shot,t),p=f.project(s.point),crop=cam.crop(f);
     check({x:p.x,y:p.y-s.z*f.heightScale},t);
     assert.ok(crop.x>=-.5&&crop.y>=-.5&&crop.x+crop.width<=cam.raster.width+.5&&crop.y+crop.height<=cam.raster.height+.5,JSON.stringify({crop,raster:cam.raster.width,ht:cam.raster.height,t}));
    }
    check(cam.frame(1).project(shot.landing),'actual landing');
    if(shot.holed)check(cam.frame(1).project(h.pin),'holed');
   }
   const info=outcome(st,{next,shot},a);assert.ok(info.title&&info.line&&info.contact);if(info.tone==='celebration')assert.ok(shot.holed&&next.hole.strokes<h.par&&!next.hole.pickedUp);
   assert.ok(theatreDuration(shot)>=e.flightDurations(shot).duration);
   assert.equal(JSON.stringify(next),snapshot,'presentation mutated deterministic state');st=next;
  }
 }
 assert.ok(shots>=80);assert.deepEqual([...seen].sort(),['approach','green','short','tee']);
});
test('theatre reuses exact arena controls and impact engine without storage or ecosystem activity',()=>{
 for(const f of ['index.html','app.mjs','camera.mjs','presentation.mjs','scene.mjs','style.css'])assert.doesNotMatch(readFileSync(new URL('../theatre/'+f,import.meta.url),'utf8'),/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|src\/career|dailyTouch|activityStatus/);
 const app=readFileSync(new URL('../theatre/app.mjs',import.meta.url),'utf8'),old=readFileSync(new URL('../arena/app.mjs',import.meta.url),'utf8');
 assert.match(app,/\.\.\/arena\/controls\.mjs/);assert.match(app,/\.\.\/impact\/engine\.mjs/);
 // Directly compare the pull handling, clock, keyboard, and release functions.
 assert.equal(app.slice(app.indexOf('function tickClock('),app.indexOf('function execute(q)')),old.slice(old.indexOf('function tickClock('),old.indexOf('function execute(q)')));
 assert.equal(app.slice(app.indexOf("main.addEventListener('pointerdown'"),app.indexOf("main.addEventListener('click'")),old.slice(old.indexOf("main.addEventListener('pointerdown'"),old.indexOf("main.addEventListener('click'")));
});
