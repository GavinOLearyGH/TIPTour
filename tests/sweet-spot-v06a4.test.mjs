import test from 'node:test';import assert from 'node:assert/strict';
import * as m from '../sweet-spot/model.mjs';
import * as d from '../sweet-spot/director.mjs';
import * as s from '../sweet-spot/storage.mjs';
import * as old from '../season-rhythm/model.mjs';
import * as od from '../season-rhythm/director.mjs';
import {exercise,outcome} from '../sweet-spot/facilities.mjs';
import {exercise as oldExercise,outcome as oldOutcome} from '../broadcast/facilities.mjs';
import {strikeZones,zoneSpans,inputTime,STRIKE_VERSION} from '../sweet-spot/precision.mjs';
import {play,grade,ZONES,start} from '../rhythm/model.mjs';
import {eventCourse} from '../season-rhythm/world.mjs';
const golfer=()=>m.createGolfer('Gav','sweet-spot-unit');
const action=r=>r.phase==='opportunity'?['release',.12]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
function finish(c,engine=m,dr=d){
 let r=engine.currentRound(c),actions=[];while(r.phase!=='finished'){const a=action(r);actions.push(a);r=dr.applyAction(r,a);assert.ok(actions.length<200)}
 c={...c,round:{...c.round,actions:[...c.round.actions,...actions]}};assert.deepEqual(engine.currentRound(c),r);return engine.recordRound(c);
}
test('earned skill narrows gold/green, and the drawn, graded, and physical strike share boundaries',()=>{
 const c=golfer();
 for(const skill of ['drive','approach','touch','putt']){
  const startZ=strikeZones(c.skills,skill),mid=strikeZones({...c.skills,[skill]:(c.skills[skill]+90)/2},skill),max=strikeZones({...c.skills,[skill]:90},skill);
  assert.deepEqual(startZ,{gold:.08,green:.20,amber:.66});assert.equal(mid.gold,.09);assert.equal(max.gold,.10);assert.equal(max.green,.22);assert.equal(strikeZones({...c.skills,[skill]:900},skill).gold,.10);
  assert.equal(grade(.08,startZ),'gold');assert.equal(grade(-.08001,startZ),'green');assert.equal(grade(.20,startZ),'green');assert.equal(grade(.20001,startZ),'amber');assert.equal(grade(.12),'gold');
  assert.match(zoneSpans(startZ),/class="zone gold" style="width:8%"/);
 }
 const h=eventCourse(m.activeEvent(c),c.seed)[0];
 for(const scenario of ['tee','approach','bunker','putt']){
  const state=start(h,scenario),p=d.careerPrepare(h,state,m.profile(c)),prior=od.careerPrepare(h,state,old.profile(old.createGolfer(c.name,c.seed)));
  assert.equal(p.cycle,prior.cycle);assert.equal(p.zones.gold,.08);
  assert.deepEqual(play(h,state,0,p.zones),play(h,state,0));assert.equal(play(h,state,.12,p.zones).last.quality,'green');
  assert.notDeepEqual(play(h,state,.12,p.zones).last.finish,play(h,state,.12).last.finish);
 }
 assert.equal(inputTime({timeStamp:110},120),110);assert.equal(inputTime({timeStamp:9999999999},120),120);
});
test('new manual releases use precision; field cards, automatic strokes, and resume rules remain pinned',()=>{
 const c=m.beginEvent(golfer()),r0=m.currentRound(c),previous=old.currentRound(old.beginEvent(old.createGolfer(c.name,c.seed)));
 assert.deepEqual(r0.field,previous.field);
 let r=r0;while(r.phase!=='finished'){
  const a=action(r),before=r;r=d.applyAction(r,a);
  if(r.shots.length>before.shots.length){
   const shot=r.shots.at(-1),h=before.course[before.index],zones=shot.source==='manual'?d.careerPrepare(h,shot.before,before.profile).zones:ZONES;
   assert.deepEqual(shot.after,play(h,shot.before,shot.impact,zones));
  }
  if(a==='resume'){assert.equal(r.phase,'broadcast');assert.equal(r.shots.length,before.shots.length);assert.throws(()=>d.applyAction(r,'resume'))}
 }
 assert.equal(r.director.version,d.DIRECTOR_VERSION);
 assert.ok(r.shots.some(q=>q.source==='manual'&&q.after.last.quality==='green'));
 assert.equal(finish(c).result.directorVersion,'3.2.0');s.decode(JSON.stringify(finish(c)));
});
test('migrated active old tournament and training are exact; future sessions use new rules',()=>{
 let c=old.beginEvent(old.createGolfer('Gav','migration'));let r=old.currentRound(c);
 while(r.phase!=='settled'){c=old.roundAction(c,action(r));r=old.currentRound(c)}
 const raw=JSON.stringify(c),db=new Map([[old.SAVE_KEY,raw],['another','keep']]),store={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
 const copy=s.importLegacy(store).career;assert.deepEqual(m.currentRound(copy),r);assert.deepEqual(finish(copy).result,finish(c,old,od).result);assert.equal(db.get(old.SAVE_KEY),raw);assert.equal(db.get('another'),'keep');
 let t=old.beginTraining(old.createGolfer('Gav','training-migrate'),'practice','putt');t=old.trainingRelease(t,.12);const migrated=m.migrate(t);assert.deepEqual(m.trainingSummary(migrated),old.trainingSummary(t));assert.deepEqual(outcome(migrated,0,.12),oldOutcome(t,0,.12));
 for(const skill of ['drive','approach','touch','putt']){
  let n=m.beginTraining(golfer(),'practice',skill);assert.equal(n.training.strikeVersion,STRIKE_VERSION);
  const prior=old.beginTraining(old.createGolfer(n.name,n.seed),'practice',skill);
  for(let i=0;i<3;i++){
   const e=exercise(n,i);assert.equal(e.spec.cycle,oldExercise(prior,i).spec.cycle);assert.equal(e.spec.zones.gold,.08);assert.equal(outcome(n,i,.12).resolved.last.quality,'green');
   n=m.trainingRelease(n,i===0?0:i===1?.12:.7);if(i<2)n=m.reviewTraining(n);
  }
  const summary=m.trainingSummary(n);assert.deepEqual(summary.shots.map(q=>q.points),n.training.releases.map((x,i)=>outcome(n,i,x).points));s.decode(JSON.stringify(n));const next=m.completeTraining(n);s.decode(JSON.stringify(next));assert.equal(next.period.sessions.at(-1).performance.points,summary.points);
 }
});
