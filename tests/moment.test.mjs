import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as e from '../impact/engine.mjs';
import {flightSample} from '../impact/map.mjs';
import {targetFromPlan} from '../impact/shots.mjs';
import {prepareShot,shotFromPull} from '../arena/controls.mjs';
import {makeCamera,perspective,stageProjection} from '../moment/camera.mjs';
import {momentSetup,momentInput,puttLine,puttMiss,clampAim,aimLabel} from '../moment/putting.mjs';
const near=(a,b,msg='')=>assert.ok(Math.abs(a-b)<1e-7,msg||a+' != '+b);
test('perspective warp is invertible, narrows distance and shares a single coordinate system',()=>{
 for(const kind of ['tee','approach','short','green']){
  const s=stageProjection(390,250,kind);for(let i=0;i<=100;i++){const v=i/100;near(s.inverse(s.depth(v)),v);assert.ok(s.widthFactor(v)>0&&s.widthFactor(v)<=1);if(i)assert.ok(s.depth(v)>s.depth((i-1)/100))}
  assert.ok(s.widthFactor(.1)<s.widthFactor(.9));assert.ok(s.warp({x:0,y:0}).x>0);near(s.warp({x:195,y:250}).y,250)
 }
});
test('manual putts start at the cup, aim left/right and vary pace using the preserved resolver',()=>{
 const p=e.PROFILES[1];let n=0;
 for(const h of e.HOLES){
  const b={x:h.pin.x,y:h.pin.y-8};if(e.lieAt(h,b)!=='green')continue;
  const a=momentSetup(h,b,p),old=prepareShot(h,b,p);assert.equal(a.spec.putting,true);near(a.plan.angle,Math.PI/2);assert.deepEqual(a.spec,old.spec);
  const l=momentSetup(h,b,p,-6),r=momentSetup(h,b,p,6);
  assert.ok(l.plan.angle>a.plan.angle&&r.plan.angle<a.plan.angle);
  assert.ok(puttLine(h,b,-6).x<h.pin.x&&puttLine(h,b,6).x>h.pin.x);
  const q=momentInput(l,.5,-.9),q2=momentInput(l,.9,.9),qr=momentInput(r,.5,0);assert.equal(q.timing,0);assert.equal(q2.timing,0);assert.ok(q2.plan.power>q.plan.power);
  assert.deepEqual(q,shotFromPull(l.plan,l.spec,.5,-.9));assert.notEqual(q.plan.angle,qr.plan.angle);
  n++;
 }
 assert.ok(n>=7);assert.equal(clampAim(80),18);assert.equal(clampAim(-80),-18);assert.equal(aimLabel(0),'At cup');assert.equal(aimLabel(-4),'4° left');
});
test('real seeded rounds: full swings byte-equivalent, manual lines affect putt outcomes, camera fits actual trajectory',()=>{
 let shots=0,changedPutts=0,putts=0,shortShots=0;const seen=new Set();
 for(let i=0;i<16;i++){
  let st=e.newTournament({seed:'moment-camera-'+i,profile:e.PROFILES[i%3].id});
  while(st.phase!=='finished'){
   if(st.phase!=='opportunity'){st=e.tick(st);continue}
   const h=e.HOLES[st.hole.index],ball=st.hole.ball,old=prepareShot(h,ball,st.profile),a=momentSetup(h,ball,st.profile,0);
   const depth=old.spec.putting?Math.max(.03,Math.min(.99,e.distance(ball,h.pin)/(old.spec.range*old.spec.maxPower))):i%2?old.spec.targetDepth:.65*old.spec.targetDepth,impact=i%2?0:.65;
   const q=momentInput(a,depth,impact);
   if(!a.spec.putting){assert.deepEqual(a,old);assert.deepEqual(q,shotFromPull(old.plan,old.spec,depth,impact));const baseline=shotFromPull(old.plan,old.spec,depth,impact);assert.deepEqual(e.playOpportunity(st,q.plan,q.timing,q.input),e.playOpportunity(st,baseline.plan,baseline.timing,baseline.input))}
   const next=e.playOpportunity(st,q.plan,q.timing,q.input),shot=next.hole.shots.at(-1),target=a.spec.putting?h.pin:targetFromPlan(ball,st.profile,a.lie,a.plan),kind=perspective(h,ball,a.plan.club);seen.add(kind);shots++;
   if(a.spec.putting){
    putts++;const l=momentInput(momentSetup(h,ball,st.profile,-12),depth,0),r=momentInput(momentSetup(h,ball,st.profile,12),depth,0);
    const sl=e.playOpportunity(st,l.plan,l.timing,l.input).hole.shots.at(-1),sr=e.playOpportunity(st,r.plan,r.timing,r.input).hole.shots.at(-1);
    if(JSON.stringify(sl.landing)!==JSON.stringify(sr.landing))changedPutts++;
    const slower=momentInput(a,depth*.6,0),ss=e.playOpportunity(st,slower.plan,slower.timing,slower.input).hole.shots.at(-1);
    if(ss.rollDistance<shot.rollDistance)shortShots++;
   }
   const snapshot=JSON.stringify(next);
   for(const [w,ht] of [[305,95],[368,275],[415,360],[420,225]]){
    const cam=makeCamera(h,ball,target,w,ht,kind,shot);
    const check=(p,when)=>assert.ok(p.x>=-1&&p.x<=w+1&&p.y>=-1&&p.y<=ht+1,JSON.stringify({kind,w,ht,p,when,ball,target,landing:shot.landing}));
    check(cam.frame(0).project(ball),'setup ball');check(cam.frame(0).project(target),'setup target');
    for(let j=0;j<=40;j++){const t=j/40,f=cam.frame(t),s=flightSample(shot,t),p=f.project(s.point),crop=cam.crop(f);
     check({x:p.x,y:p.y-f.height(s.point,s.z)},t);
     const width=crop.width/cam.stage.far;assert.ok(crop.x-(width-crop.width)/2>=-1&&crop.x+(width+crop.width)/2<=cam.raster.width+1,'perspective raster coverage');
     assert.ok(crop.y>=-.5&&crop.y+crop.height<=cam.raster.height+.5,'raster height');
    }
    check(cam.frame(1).project(shot.landing),'actual landing');if(shot.holed)check(cam.frame(1).project(h.pin),'actual cup');
   }
   assert.equal(JSON.stringify(next),snapshot);st=next;
  }
 }
 assert.ok(shots>=80&&putts>=20&&changedPutts>=putts*.65&&shortShots>=putts*.6,JSON.stringify({shots,putts,changedPutts,shortShots}));
 assert.deepEqual([...seen].sort(),['approach','green','short','tee']);
 console.log('Moment playtest:',{shots,putts,changedPutts,shortShots});
});
test('observed putt miss is factual and separate from an ideal pace recommendation',()=>{
 const h={pin:{x:0,y:10}},shot={from:{x:0,y:0},landing:{x:-1,y:9},holed:false,penalty:0};
 assert.equal(puttMiss(h,shot),'Finished 3 ft short · 3 ft left.');assert.equal(puttMiss(h,{...shot,holed:true}),'');assert.equal(puttMiss(h,{...shot,penalty:1}),'');
});
test('moment is storage-free and depends on unchanged Arena controls and Impact engine',()=>{
 for(const f of ['index.html','app.mjs','camera.mjs','putting.mjs','scene.mjs','style.css'])assert.doesNotMatch(readFileSync(new URL('../moment/'+f,import.meta.url),'utf8'),/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|src\/career|dailyTouch|activityStatus/);
 const app=readFileSync(new URL('../moment/app.mjs',import.meta.url),'utf8'),old=readFileSync(new URL('../theatre/app.mjs',import.meta.url),'utf8');
 assert.match(app,/\.\.\/arena\/controls\.mjs/);assert.match(app,/\.\.\/impact\/engine\.mjs/);
 for(const [start,end] of [['function tickClock(','function updateMeter('],['function drawTick(','function lock('],['function pullDown(','function execute(q)'],["main.addEventListener('pointerdown'","main.addEventListener('click'"]])assert.equal(app.slice(app.indexOf(start),app.indexOf(end)),old.slice(old.indexOf(start),old.indexOf(end)));
});
