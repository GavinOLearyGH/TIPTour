import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../regional/model.mjs';
import * as storage from '../regional/storage.mjs';
import * as d from '../regional/director.mjs';
import * as old from '../broadcast/model.mjs';
import * as oldD from '../broadcast/director.mjs';
import * as oldWorld from '../connection/world.mjs';
import * as oldRound from '../connection/round.mjs';
import {HOLE_LIBRARY,LOCATIONS,REGIONAL_CALENDAR,LEGACY_WORLD,REGIONAL_WORLD,eventCourse,calendarFor,seasonSchedule,eventForResult} from '../regional/world.mjs';
import {lieAt,distance,inside} from '../ropes/course.mjs';
import {play,start,prepare,ZONES} from '../rhythm/model.mjs';
import {exercise} from '../broadcast/facilities.mjs';
const fresh=()=>m.createGolfer('Gav','regional-smoke');
const decode=c=>storage.decode(JSON.stringify(c));
const memory=()=>{const s=new Map();return {getItem:k=>s.get(k)??null,setItem:(k,v)=>s.set(k,v),removeItem:k=>s.delete(k)}};
function playRound(c,impacts=[0],modern=true){
 const engine=modern?m:old,dr=modern?d:oldD;
 c=engine.beginEvent(c);let r=engine.currentRound(c),actions=[];
 while(r.phase!=='finished'){
  const a=r.phase==='opportunity'?['release',impacts[(r.moments-1)%impacts.length]]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
  r=dr.applyAction(r,a);actions.push(a);assert.ok(actions.length<=200);
 }
 c={...c,round:{...c.round,actions}};
 if(modern)assert.deepEqual(engine.currentRound(decode(c)),r);
 const result=engine.recordRound(c);if(modern)decode(result);
 return {result,r,actions};
}
function season(c,modern=true,impacts=[0]){
 const engine=modern?m:old;
 while(c.phase!=='season'){
  if(c.energy<76&&engine.available(c,'rest'))c=engine.recover(c);
  c=engine.returnHome(playRound(c,impacts,modern).result);if(modern)decode(c);
 }return c;
}
function regional(){const c=season(fresh());assert.ok(c.seasons.at(-1).promoted);return m.nextSeason(c,'regional')}
test('season calendar is versioned: 8 original club events, 12 regional stops, 3 venues, 12 unique career holes and reserved Redstone',()=>{
 assert.equal(calendarFor(fresh()).length,8);
 assert.deepEqual(calendarFor(fresh()).map(({worldVersion,...e})=>e),oldWorld.CALENDAR.map((_,i)=>oldWorld.eventAt(i,'local')));
 assert.equal(REGIONAL_CALENDAR.length,12);assert.equal(new Set(REGIONAL_CALENDAR.map(e=>e.id)).size,12);
 const dates=REGIONAL_CALENDAR.map(e=>e.week);assert.deepEqual([...dates].sort((a,b)=>a-b),dates);assert.equal(new Set(dates).size,12);
 const active=LOCATIONS.filter(l=>l.status==='career');assert.equal(active.length,3);
 assert.equal(new Set(active.flatMap(l=>l.holes)).size,12);
 assert.equal(LOCATIONS.find(l=>l.id==='redstone').status,'reserved');
 for(const loc of active){
  const events=REGIONAL_CALENDAR.filter(e=>e.location===loc.id);
  assert.equal(loc.holes.length,4);assert.equal(events.length,4);
  assert.equal(new Set(events.map(e=>[...e.holeIds].sort().join('|'))).size,4);
  assert.deepEqual(new Set(events.flatMap(e=>e.holeIds)),new Set(loc.holes));
  for(const e of events){assert.equal(e.holeIds.length,3);assert.equal(new Set(e.holeIds).size,3);assert.ok(e.holeIds.every(h=>loc.holes.includes(h)))}
 }
 assert.throws(()=>eventCourse({...REGIONAL_CALENDAR[0],holeIds:['desert','links','parkland']},'invalid'));
 assert.equal(REGIONAL_CALENDAR.filter(e=>e.pressure==='championship').length,2);
});
test('eight authored holes have valid geometry, lies, targets and playable gold outcomes under 40 seeded conditions each',()=>{
 const oldIds=Object.keys(oldWorld.HOLE_LIBRARY),newIds=Object.keys(HOLE_LIBRARY).filter(id=>!oldIds.includes(id));assert.equal(newIds.length,8);
 for(const id of oldIds)assert.deepEqual(HOLE_LIBRARY[id],oldWorld.HOLE_LIBRARY[id]);
 for(const id of newIds){
  const h=HOLE_LIBRARY[id],e=REGIONAL_CALENDAR.find(e=>e.holeIds.includes(id));
  assert.equal(lieAt(h,h.tee),'tee');assert.equal(lieAt(h,h.pin),'green');assert.ok(Math.abs(distance(h.pin,h.tee)-h.yards)<=4);
  assert.ok(h.waypoints.every(w=>lieAt(h,w)==='fairway'));assert.equal(lieAt(h,h.practice.approach),'fairway');assert.equal(lieAt(h,h.practice.bunker),'bunker');assert.equal(lieAt(h,h.practice.putt),'green');
  for(const p of [h.green,...h.fairways,...h.bunkers,...h.waters,...h.tees])assert.ok(p.length>10&&p.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)));
  for(let i=0;i<40;i++){
   const seed='gold'+i,course=eventCourse(e,seed),hole=course.find(x=>x.id===id);assert.deepEqual(eventCourse(e,seed),course);assert.ok(inside(hole.pin,hole.green));
   let s=start(hole,'tee','amateur',e.pressure);
   while(!s.holed&&s.strokes<10){const next=play(hole,s,0);assert.equal(next.last.penalty,0,id);assert.equal(next.last.quality,'gold');s=next}
   assert.ok(s.holed&&s.strokes<=hole.par+1,id);
  }
 }
});
test('full local and two twelve-event regional seasons preserve training, progression, scores and real field cards',()=>{
 let c=regional();const first=c.seasons[0];assert.equal(c.season,2);assert.equal(c.developmentSeason.sessions,0);assert.equal(c.worldVersion,REGIONAL_WORLD);
 let t=m.beginTraining(c,'practice','putt'),prior=old.beginTraining(c,'practice','putt');assert.deepEqual(t,prior);assert.deepEqual(exercise(t,0),exercise(prior,0));assert.equal(exercise(t,0).spec.window,ZONES.gold);
 for(let i=0;i<3;i++){t=m.trainingRelease(t,0);if(i<2)t=m.reviewTraining(t)}c=m.completeTraining(t);decode(c);assert.equal(c.developmentSeason.sessions,1);
 const before=c.skills.putt,venues=new Set,signatures=new Set;
 while(c.phase!=='season'){
  const event=m.activeEvent(c);if(c.energy<76&&m.available(c,'rest'))c=m.recover(c);
  const x=playRound(c,[0,.35,0]);
  assert.deepEqual(x.r.course.map(h=>h.id),event.holeIds);assert.ok(x.r.field.every(f=>f.thru===3));assert.ok(x.r.moments>=1&&x.r.moments<=4);
  for(const shot of x.r.shots)assert.deepEqual(shot.after,play(x.r.course.find(h=>h.id===shot.hole),shot.before,shot.impact));
  assert.equal(x.result.result.location,event.location);assert.equal(x.result.result.worldVersion,REGIONAL_WORLD);
  assert.equal(x.result.credits,c.credits+x.result.result.credits+(x.result.result.opportunity?.reward??0));
  venues.add(event.location);signatures.add(x.r.director.offers.map(o=>o.hole+':'+o.stroke+':'+o.type).join('|'));
  c=m.returnHome(x.result);decode(c);
 }
 assert.equal(c.results.length,20);assert.equal(venues.size,3);assert.ok(signatures.size>=8);assert.equal(c.skills.putt,before);assert.deepEqual(c.seasons[0],first);assert.equal(c.seasons[1].points,c.results.filter(r=>r.season===2).reduce((n,r)=>n+r.points,0));
 c=m.nextSeason(c);assert.equal(c.developmentSeason.sessions,0);assert.equal(m.calendarFor(c).length,12);assert.equal(c.skills.putt,before);
 c=season(c,true,[.35,.95,0]);assert.equal(c.results.length,32);assert.equal(c.seasons.length,3);decode(c);
 console.log('Regional career:',{seasons:c.schedules,venues:[...venues],momentSequences:signatures.size,results:c.results.length});
});
test('legacy V0.5F active rounds and training replay exactly; old started regional season stays at eight, following season switches to twelve',()=>{
 const original=season(old.createGolfer('Gav','regional-smoke'),false);assert.ok(original.seasons.at(-1).promoted);
 const r=old.nextSeason(original,'regional'),freshImport=m.migrate(r);assert.equal(m.calendarFor(freshImport).length,12);assert.deepEqual(freshImport.results,r.results);
 const playing=old.roundAction(old.beginEvent(r),'advance'),training=old.trainingRelease(old.beginTraining(r,'practice','drive'),0);
 for(const source of [original,playing,training,playRound(r,[0],false).result]){
  const db=memory(),raw=JSON.stringify(source);db.setItem(old.SAVE_KEY,raw);
  const copy=storage.importLegacy(db).career;assert.equal(db.getItem(old.SAVE_KEY),raw);assert.deepEqual(copy.results,source.results);assert.equal(copy.worldVersion,LEGACY_WORLD);assert.equal(m.calendarFor(copy).length,8);assert.deepEqual(storage.read(db).career,copy);assert.throws(()=>storage.importLegacy(db));
  if(source.phase==='round')assert.deepEqual(m.currentRound(copy),old.currentRound(source));
  if(source.phase==='training')assert.deepEqual(exercise(copy,0),exercise(source,0));
 }
 let mid=m.migrate(old.returnHome(playRound(r,[0],false).result));assert.equal(mid.event,1);assert.equal(m.calendarFor(mid).length,8);
 mid=season(mid);assert.equal(mid.results.length,16);assert.equal(mid.schedules[1].worldVersion,LEGACY_WORLD);
 const next=m.nextSeason(mid);assert.equal(m.calendarFor(next).length,12);assert.equal(next.schedules[2].worldVersion,REGIONAL_WORLD);decode(next);
});
test('regional round replay, invitation after event 8, and schedule tampering are validated',()=>{
 let c=regional();const x=playRound(c,[0]);const round=m.beginEvent(c),actions=x.actions.slice(0,4),inFlight={...round,round:{...round.round,actions}};
 assert.deepEqual(m.currentRound(decode(inFlight)),d.replay(m.roundSeed(c),m.profile(c),m.activeEvent(c),actions));
 assert.throws(()=>decode({...inFlight,round:{...inFlight.round,eventId:'event-1'}}));
 assert.throws(()=>decode({...x.result,results:[...x.result.results.slice(0,-1),{...x.result.result,location:'redstone'}]}));
 c=m.returnHome(x.result);
 while(c.event<9){if(c.energy<76&&m.available(c,'rest'))c=m.recover(c);c=m.returnHome(playRound(c,[0]).result)}
 assert.equal(m.activeEvent(c).id,'regional-10');assert.ok(m.recentForm(c).recent.length>0);
 const offer=m.offers(c).find(o=>o.kind==='invite');assert.ok(offer?.available);
 const next=m.decideOpportunity(c,offer.id,true);decode(next);assert.equal(next.results.length,c.results.length);assert.equal(next.event,c.event);assert.equal(next.opportunities.at(-1).status,'completed');
 assert.throws(()=>decode({...c,schedules:c.schedules.map(s=>({...s,worldVersion:LEGACY_WORLD})),worldVersion:LEGACY_WORLD}));
});
test('club season and V0.5F director, awards and shot timing remain exactly equal',()=>{
 let c=fresh(),p=old.createGolfer(c.name,c.seed);
 for(let i=0;i<8;i++){
  const a=playRound(c,[0,.95]),b=playRound(p,[0,.95],false);
  assert.deepEqual(a.r,b.r);assert.deepEqual(a.actions,b.actions);assert.deepEqual(a.result.result,b.result.result);
  assert.deepEqual(a.result.skills,b.result.skills);assert.equal(a.result.credits,b.result.credits);
  c=m.returnHome(a.result);p=old.returnHome(b.result);
 }
 assert.deepEqual(c.seasons,p.seasons);assert.deepEqual(c.results,p.results);
});
