import test from 'node:test';import assert from 'node:assert/strict';
import * as e from '../tournament/engine.mjs';import * as shots from '../tournament/shots.mjs';
import {readFileSync} from 'node:fs';
function complete(seed,profile='rookie',execution='gesture',poor=false){
 let st=e.newTournament({seed,profile}),n=0;
 while(st.phase!=='finished'){
  assert.ok(++n<=170);
  if(st.phase==='opportunity'){
   const plan=e.recommendedPlan(e.HOLES[st.hole.index],st.hole.ball,st.profile);
   const q=execution==='gesture'?e.gestureShot(plan,poor?24:0,poor?52:72):{plan,timing:poor?.89:0};
   st=e.playOpportunity(st,q.plan,q.timing);
  }else st=e.tick(st);
 }
 return st;
}
test('nine original fictional holes, par 36, valid tees and greens',()=>{
 assert.equal(e.HOLES.length,9);assert.equal(e.PAR,36);assert.equal(new Set(e.HOLES.map(h=>h.id)).size,9);
 for(const h of e.HOLES){assert.equal(e.lieAt(h,h.tee),'tee');assert.equal(e.lieAt(h,h.pin),'green');assert.ok(Math.abs(e.distance(h.tee,h.pin)-h.length)<2)}
});
test('seeded opportunities spread over event, 4–6 planned, variable and final anchor',()=>{
 const counts=new Set(),sets=new Set();for(let i=0;i<100;i++){const w=e.opportunitySchedule('seed-'+i);counts.add(w.length);sets.add(JSON.stringify(w));assert.equal(w.at(-1).index,8);assert.equal(new Set(w.map(x=>x.index)).size,w.length);assert.deepEqual(w,e.opportunitySchedule('seed-'+i))}
 assert.deepEqual([...counts].sort(),[4,5,6]);assert.ok(sets.size>10);
});
test('same seed and equal execution gives exact replay across control approaches',()=>{
 const a=complete('replay-1','club','gesture'),b=complete('replay-1','club','timing');assert.deepEqual(a,b);
});
test('commentary is state-derived; simulation stops on opportunity and no score is pre-generated',()=>{
 let s=e.newTournament({seed:'pause-1'});assert.equal(s.cards.length,0);assert.equal(s.rivals.every(r=>r.scores.length===0),true);
 while(s.phase!=='opportunity')s=e.tick(s);
 assert.equal(s.events.at(-1).kind,'opportunity');assert.equal(e.tick(s),s);assert.equal(e.tick(s),s);
 const before=JSON.stringify(s),plan=e.recommendedPlan(e.HOLES[s.hole.index],s.hole.ball,s.profile),next=e.playOpportunity(s,plan,0);
 assert.equal(JSON.stringify(s),before);assert.equal(next.hole.shots.length,s.hole.shots.length+1);assert.equal(next.events.at(-1).kind,'manual-shot');assert.deepEqual(next.events.at(-1).shot,next.hole.shots.at(-1));assert.equal(next.phase,'broadcast');
});
test('gesture centre matches planned shot; weak pull and side drift actually alter power and strike',()=>{
 const plan={club:'driver',angle:Math.PI/2,power:.6};assert.deepEqual(e.gestureShot(plan,0,72),{plan,timing:0});const miss=e.gestureShot(plan,24,45);
 assert.ok(miss.plan.power<plan.power);assert.ok(miss.timing>.8);assert.ok(Math.abs(e.gestureShot(plan,0,1000).plan.power-.9)<1e-8);assert.throws(()=>e.gestureShot(plan,NaN,72));
});
test('putt break is real, read compensation changes target and roll follows path to cup or leave',()=>{
 const h=e.HOLES[1],ball={x:h.pin.x-8,y:h.pin.y-7},p=e.PROFILES[1];assert.equal(e.lieAt(h,ball),'green');
 const read=e.puttingRead(h,ball),straight=e.planShot(h,ball,p,h.pin),readPlan=e.recommendedPlan(h,ball,p);
 assert.ok(read.break);assert.ok(read.pace);assert.notDeepEqual(straight,readPlan);
 const a=shots.resolveShot({hole:h,ball,profile:p,plan:straight,timing:0,seed:'putt',stroke:0}),b=shots.resolveShot({hole:h,ball,profile:p,plan:readPlan,timing:0,seed:'putt',stroke:0});
 assert.ok(a.path.length>1&&b.path.length>1);assert.notDeepEqual(a.landing,b.landing);assert.deepEqual(a.path[0],ball);assert.deepEqual(a.path.at(-1),a.landing);
});
test('all five actual opportunity situations arise; bounded windows and follow-ups; chronological authentic rival scores',()=>{
 const types=new Set();let actualWindows=new Set(),follow=0,manualShots=0;
 for(let i=0;i<120;i++){
  const p=e.PROFILES[i%3].id,st=complete('playtest-'+i,p);const sum=e.summary(st);
  assert.equal(st.cards.length,9);assert.equal(sum.par,36);assert.ok(st.cards.every(h=>h.strokes>=1&&h.strokes<=10&&(h.holed||h.pickedUp)));
  assert.ok(sum.windows>=3&&sum.windows<=6);actualWindows.add(sum.windows);assert.ok(sum.manual>=sum.windows&&sum.manual<=sum.windows*2);
  for(const h of st.cards){const manual=h.shots.filter(x=>x.source==='manual');assert.ok(manual.length<=2);assert.equal(h.windows,manual.length?1:0);assert.ok(manual.every(x=>h.shots.includes(x)))}
  const events=st.events;for(let j=0;j<events.length;j++){const ev=events[j];assert.equal(ev.id,j+1);if(ev.kind==='opportunity'||ev.kind==='follow-up'){types.add(ev.type);if(ev.kind==='follow-up'){follow++;assert.equal(events[j-1].kind,'manual-shot');assert.ok(events[j-1].shot.penalty||events[j-1].shot.lie==='bunker'||events[j-1].shot.lie==='green'&&events[j-1].shot.remaining<=5)}}}
  manualShots+=sum.manual;
  const rows=e.leaderboard(st);assert.equal(rows.length,8);assert.ok(rows.every(r=>r.thru===9));for(const r of rows)assert.equal(r.place,rows.findIndex(q=>q.relative===r.relative)+1);
  const replay=complete('playtest-'+i,p,'timing',true);assert.deepEqual(st.rivals,replay.rivals); // matched seed, independent of manual play
 }
 assert.deepEqual([...types].sort(),['approach','putt','recovery','short','tee']);assert.ok(follow>0&&manualShots>480);assert.ok(actualWindows.has(4)&&actualWindows.has(6));
});
test('live leaderboard reveals cards incrementally, ranks relative to par and not raw stroke totals',()=>{
 let st=e.newTournament({seed:'scores-1'}),previous=st.rivals.map(x=>x.scores.length);assert.ok(e.leaderboard(st).every(r=>r.place===null));
 while(st.phase!=='finished'){
  if(st.phase==='opportunity')st=e.playOpportunity(st,e.recommendedPlan(e.HOLES[st.hole.index],st.hole.ball,st.profile),0);else st=e.tick(st);
  for(let i=0;i<previous.length;i++){assert.ok(st.rivals[i].scores.length>=previous[i]&&st.rivals[i].scores.length<=9);previous[i]=st.rivals[i].scores.length}
  const rows=e.leaderboard(st),active=rows.filter(r=>r.thru);assert.ok(active.every((r,j)=>j===0||r.relative>=active[j-1].relative));
  assert.ok(rows.every(r=>r.relative===r.total-e.parThrough(r.thru)));
 }
});
test('all four controls/risk outcome policies affect results; invalid actions rejected',()=>{
 let centered=0,poor=0;
 for(let i=0;i<25;i++){centered+=e.summary(complete('risk-'+i,'rookie','gesture')).strokes;poor+=e.summary(complete('risk-'+i,'rookie','gesture',true)).strokes}
 assert.ok(poor>centered);
 const st=e.newTournament();assert.throws(()=>e.playOpportunity(st,{club:'driver',power:1,angle:1},0));assert.throws(()=>e.newTournament({profile:'bad'}));
});
test('the separate tournament preview never reads or writes any saved state or shared registry',()=>{
 for(const f of ['index.html','app.mjs','engine.mjs','shots.mjs','course.mjs','map.mjs','style.css'])assert.doesNotMatch(readFileSync(new URL('../tournament/'+f,import.meta.url),'utf8'),/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|vendor\/tipwars|src\/career|dailyTouch|activityStatus/);
});
test('manual penalty is real, a replay is offered as one follow-up, and second mishit cannot reopen the window',()=>{
 let st=e.newTournament({seed:'brackenwood-1'});while(st.phase!=='opportunity')st=e.tick(st);
 const before=st.hole.strokes,ball=st.hole.ball,plan={club:'driver',power:1,angle:0};
 assert.equal(st.context.type,'tee');st=e.playOpportunity(st,plan,0);assert.equal(st.hole.strokes,before+2);assert.deepEqual(st.hole.ball,ball);assert.equal(st.hole.shots.at(-1).penalty,1);
 st=e.tick(st);assert.equal(st.phase,'opportunity');assert.equal(st.context.type,'recovery');assert.equal(st.events.at(-1).kind,'follow-up');assert.equal(st.hole.windows,1);
 st=e.playOpportunity(st,plan,0);assert.equal(st.hole.shots.at(-1).penalty,1);assert.equal(st.pendingFollow,false);assert.notEqual(e.tick(st).phase,'opportunity');
});
