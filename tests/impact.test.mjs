import test from 'node:test';import assert from 'node:assert/strict';
import * as e from '../impact/engine.mjs';import * as s from '../impact/shots.mjs';import {flightSample} from '../impact/map.mjs';import {shotComment,rivalNews} from '../impact/commentary.mjs';
import {readFileSync} from 'node:fs';
import {HOLES as baseline} from '../tournament/course.mjs';
const p=e.PROFILES[0],h=e.HOLES[0];
function run(seed,profile='rookie',mode='gesture',poor=false){
 let st=e.newTournament({seed,profile}),steps=0;
 while(st.phase!=='finished'){
  assert.ok(++steps<=205);
  if(st.phase==='opportunity'){
   const hole=e.HOLES[st.hole.index],plan=e.recommendedPlan(hole,st.hole.ball,st.profile),spec=e.swingSpec(hole,st.hole.ball,st.profile,plan),q=e.executeInput(plan,spec,poor?spec.target*.78:spec.target,poor?.83:0,mode==='gesture'&&poor?.4:0);
   st=e.playOpportunity(st,q.plan,q.timing,q.input)
  }else st=e.tick(st);
 }
 return st;
}
test('same fictional nine-hole course and profiles; V0.2B is a read-only dependency',()=>{
 assert.equal(e.PAR,36);assert.equal(e.HOLES.length,9);assert.equal(e.HOLES,baseline);assert.equal(e.MODEL_VERSION,'0.2C.0');
});
test('power targets differ by club, target and stroke range, centered input is actual planned power',()=>{
 const first=e.recommendedPlan(h,h.tee,p),far=e.recommendedPlan(h,h.tee,p,'flag');
 const a=e.swingSpec(h,h.tee,p,first),b=e.swingSpec(h,h.tee,p,far);assert.notEqual(a.target,b.target);
 const q=e.executeInput(first,a,a.target,0);assert.ok(Math.abs(q.plan.power-first.power)<1e-8);assert.equal(q.timing,0);
 const short=e.chooseClub(h,h.tee,p,first,'iron');assert.equal(short.club,'iron');assert.ok(short.power<=1);assert.ok(e.nominalTotal(h.tee,p,h,short)<e.nominalTotal(h.tee,p,h,first));
});
test('independent power, lateral face and impact inputs are consequential; sweep is one pass, not cyclic',()=>{
 const plan=e.recommendedPlan(h,h.tee,p),spec=e.swingSpec(h,h.tee,p,plan),arg={hole:h,ball:h.tee,profile:p,seed:'swing-test',stroke:0};
 const resolve=(frac,impact,face=0)=>{const q=e.executeInput(plan,spec,frac,impact,face);return s.resolveShot({...arg,plan:q.plan,timing:q.timing})};
 const good=resolve(spec.target,0),weak=resolve(spec.target*.6,0),late=resolve(spec.target,.9),side=resolve(spec.target,0,.9);
 assert.equal(good.quality,'Pure strike');assert.notEqual(late.quality,'Pure strike');assert.ok(e.distance(good.landing,weak.landing)>15);assert.ok(e.distance(good.landing,late.landing)>10);assert.ok(e.distance(good.landing,side.landing)>5);
 assert.equal(e.impactAt(0,1000),-1);assert.equal(e.impactAt(500,1000),0);assert.equal(e.impactAt(9000,1000),1);
 assert.equal(e.powerAt(5000,spec),1);
});
test('overdrive restricted to a driver tee shot, with a smaller impact window',()=>{
 const spec=e.swingSpec(h,h.tee,p,e.recommendedPlan(h,h.tee,p));assert.ok(spec.overdrive);assert.equal(spec.maxPower,1.12);
 assert.ok(e.impactWindow(p,e.CLUBS[0],'tee',1.12)<e.impactWindow(p,e.CLUBS[0],'tee',1));
 const plan={club:'driver',angle:Math.PI/2,power:1.12},shot=s.resolveShot({hole:h,ball:h.tee,profile:p,plan,timing:0,seed:'over',stroke:0});assert.ok(shot.overdrive);
 assert.throws(()=>s.resolveShot({hole:h,ball:{x:0,y:50},profile:p,plan,timing:0,seed:'over',stroke:0}));
});
test('putt, chip, recovery and drive ranges and swing rhythm vary; better skill widens impact tolerance',()=>{
 const puttBall={x:h.pin.x,y:h.pin.y-2},putt=e.recommendedPlan(h,puttBall,p),spec=e.swingSpec(h,puttBall,p,putt);
 assert.equal(spec.kind,'putt');assert.ok(spec.maxPower<1);assert.ok(spec.target>.1);assert.ok(spec.downswing>e.swingSpec(h,h.tee,p,e.recommendedPlan(h,h.tee,p)).downswing);
 assert.ok(e.impactWindow(e.PROFILES[2],e.CLUBS[0],'tee',1)>e.impactWindow(p,e.CLUBS[0],'tee',1));
 const chipBall={x:0,y:270},cp=e.recommendedPlan(h,chipBall,p);assert.equal(e.swingSpec(h,chipBall,p,cp).kind,'touch');
 const sand=h.bunkers[0],bp=e.recommendedPlan(h,{x:sand.x,y:sand.y},p);assert.equal(e.swingSpec(h,{x:sand.x,y:sand.y},p,bp).kind,'recovery');
});
test('carry point, ground path, bounce and roll resolve the actual endpoint; putt rolls to actual cup or leave',()=>{
 const plan=e.recommendedPlan(h,h.tee,p),shot=s.resolveShot({hole:h,ball:h.tee,profile:p,plan,timing:0,seed:'flight-1',stroke:0});
 assert.ok(shot.carryDistance>0);assert.ok(shot.rollDistance>=0);assert.deepEqual(shot.groundPath[0],shot.carryPoint);assert.deepEqual(shot.groundPath.at(-1),shot.landing);
 assert.deepEqual(flightSample(shot,0).point,shot.from);assert.deepEqual(flightSample(shot,1).point,shot.landing);assert.equal(flightSample(shot,.67).phase,'bounce');assert.equal(flightSample(shot,.95).phase,'roll');
 const ball={x:h.pin.x-3,y:h.pin.y-4},pp=e.recommendedPlan(h,ball,p),r=s.resolveShot({hole:h,ball,profile:p,plan:pp,timing:0,seed:'roll',stroke:0});
 assert.equal(r.carryDistance,0);assert.ok(r.rollDistance>0);assert.deepEqual(flightSample(r,1).point,r.landing);assert.equal(flightSample(r,.1).phase,'roll');
});
test('actual hazardous carry or roll applies one penalty and previous playable lie',()=>{
 const plan={club:'driver',angle:0,power:1},r=s.resolveShot({hole:h,ball:h.tee,profile:p,plan,timing:0,seed:'pen',stroke:0});
 assert.equal(r.penalty,1);assert.equal(r.landingLie,'out');assert.deepEqual(r.ball,h.tee);assert.equal(r.rollDistance,0);
 const synthetic={...h,water:[{x:0,y:167,rx:10,ry:4}],bunkers:[],wind:{x:0,y:0},tee:{x:0,y:0},fairway:[[-40,0],[40,0],[40,300],[-40,300]]};
 let found=false;for(let i=0;i<50;i++){const rr=s.resolveShot({hole:synthetic,ball:synthetic.tee,profile:p,plan:{club:'driver',angle:Math.PI/2,power:.9},timing:0,seed:'roll-water-'+i,stroke:0});if(rr.carryLie!=='water'&&rr.landingLie==='water'){assert.equal(rr.penalty,1);assert.ok(rr.rollDistance>0);found=true;break}}assert.ok(found,'roll must meet water in tested seed range');
});
test('centred equivalent power and impact control paths are exact same tournament; poor execution affects scoring',()=>{
 assert.deepEqual(run('same-seed','club','gesture'),run('same-seed','club','timing'));
 let good=0,bad=0;for(let i=0;i<20;i++){good+=e.summary(run('bad-'+i)).strokes;bad+=e.summary(run('bad-'+i,'rookie','gesture',true)).strokes}assert.ok(bad>good);
});
test('complete 120 matched rounds, deterministic rivals, real shot and rival commentary, all five contexts',()=>{
 const types=new Set();let newsCount=0,followCount=0;
 for(let i=0;i<60;i++){
  const profile=e.PROFILES[i%3].id,a=run('impact-'+i,profile),b=run('impact-'+i,profile,'timing',true);
  assert.deepEqual(a.rivals,b.rivals);assert.equal(a.cards.length,9);
  for(const st of [a,b]){
   const sum=e.summary(st);assert.ok(sum.windows>=3&&sum.windows<=6);assert.ok(sum.manual>=sum.windows&&sum.manual<=sum.windows*2);assert.equal(sum.par,36);assert.ok(st.cards.every(h=>h.strokes<=10&&(h.pickedUp||h.holed)));
   for(const ev of st.events){
    if(ev.kind==='opportunity'||ev.kind==='follow-up')types.add(ev.type);
    if(ev.kind==='follow-up')followCount++;
    if(ev.kind==='rival-news'){newsCount++;const rival=st.rivals.find(r=>r.id===ev.rivalId);assert.ok(rival);if(ev.cardHole)assert.equal(rival.scores[ev.cardHole-1],ev.strokes);assert.equal(rival.scores.slice(0,ev.thru).reduce((n,q)=>n+q,0)-e.parThrough(ev.thru),ev.relative)}
    if(ev.kind==='manual-shot'){assert.ok(ev.shot.input);assert.ok(ev.shot.groundPath);assert.ok(ev.text.length>8)}
   }
  }
 }
 assert.deepEqual([...types].sort(),['approach','putt','recovery','short','tee']);assert.ok(newsCount>100&&followCount>20);
});
test('opportunity stakes come from actual live cards; commentary halts and shot mutation happens only on execution',()=>{
 let st=e.newTournament();while(st.phase!=='opportunity')st=e.tick(st);assert.equal(e.tick(st),st);const before=JSON.stringify(st);const rows=e.leaderboard(st),player=rows.find(r=>r.id==='player'),leader=rows.find(r=>r.thru);assert.equal(st.context.distance,e.distance(st.hole.ball,e.HOLES[st.hole.index].pin));if(player.thru&&leader)assert.ok(st.context.stakes.length>0);
 const plan=e.recommendedPlan(e.HOLES[st.hole.index],st.hole.ball,st.profile),spec=e.swingSpec(e.HOLES[st.hole.index],st.hole.ball,st.profile,plan),q=e.executeInput(plan,spec,spec.target,0),next=e.playOpportunity(st,q.plan,q.timing,q.input);
 assert.equal(JSON.stringify(st),before);assert.equal(next.events.at(-1).kind,'manual-shot');assert.deepEqual(next.events.at(-1).shot,next.hole.shots.at(-1));
});
test('missed putt commentary never says the putt finds the green; independent lab never touches storage or network',()=>{
 const ball={x:h.pin.x-4,y:h.pin.y-3},text=shotComment(h,{club:'putter',from:ball,landing:{x:h.pin.x-2,y:h.pin.y-2},remaining:2.8,lie:'green'},false,3);assert.match(text,/putt/);assert.doesNotMatch(text,/finds the green/);
 for(const f of ['index.html','app.mjs','engine.mjs','shots.mjs','commentary.mjs','map.mjs','feedback.mjs','style.css'])assert.doesNotMatch(readFileSync(new URL('../impact/'+f,import.meta.url),'utf8'),/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|vendor\/tipwars|src\/career|dailyTouch|activityStatus/);
});
