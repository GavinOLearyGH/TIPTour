import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../press-room/rotation-model.mjs';
import * as old from '../press-room/model.mjs';
import * as s from '../press-room/storage.mjs';
import * as d from '../press-room/director.mjs';
import {HOLE_LIBRARY as legacy,LOCATIONS as previous,lieAt} from '../collection/course.mjs';
import {NEW_HOLES,HOLE_LIBRARY,LOCATIONS,ROTATING_VENUES,locationById,courseNumber} from '../rotation/course.mjs';
import {chooseRoute,planRotation,applyRotation,validRoute,ROTATION_VERSION} from '../rotation/director.mjs';
import {schedule,seasonSchedule,eventCourse,eventForResult} from '../press-room/world.mjs';
import {tables,award} from '../career-ladder/scoring.mjs';
const finish=(c,impact=0)=>{
 c=m.beginEvent(c);let r=m.currentRound(c),actions=[];
 while(r.phase!=='finished'){const a=r.phase==='opportunity'?['release',impact]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';actions.push(a);assert.ok(actions.length<=200);r=d.applyAction(r,a)}
 c={...c,round:{...c.round,actions}};assert.deepEqual(m.currentRound(c),r);assert.ok(r.moments>=1&&r.moments<=4);
 const result=m.recordRound(c),p=d.board(r).find(x=>x.id==='player'),e=m.activeEvent(c);
 assert.deepEqual(result.result.card.map(x=>x.holeId),e.holeIds);assert.equal(result.result.points,award(d.board(r),p,tables(e).points));assert.equal(result.result.credits,award(d.board(r),p,tables(e).credits));assert.deepEqual(eventForResult(result.result).holeIds,e.holeIds);
 return result;
};
const finishSeason=c=>{while(c.phase==='home')c=m.returnHome(finish(c));return c};
test('two original par-36 nines; legacy objects unchanged; all 10 new holes have real, safe starting geometry',()=>{
 assert.equal(NEW_HOLES.length,10);assert.equal(Object.keys(HOLE_LIBRARY).length,Object.keys(legacy).length+10);
 for(const [id,h] of Object.entries(legacy))assert.equal(HOLE_LIBRARY[id],h);
 for(const l of previous)if(!ROTATING_VENUES.includes(l.id))assert.equal(locationById(l.id),l);
 for(const id of ROTATING_VENUES){const holes=locationById(id).holes.map(x=>HOLE_LIBRARY[x]);assert.equal(holes.length,9);assert.equal(holes.reduce((sum,h)=>sum+h.par,0),36);assert.deepEqual([3,4,5].map(p=>holes.filter(h=>h.par===p).length),[2,5,2]);assert.equal(courseNumber(id,holes[8].id),9)}
 assert.equal(new Set(NEW_HOLES.map(h=>JSON.stringify(h.fairways))).size,10);
 for(const h of NEW_HOLES){assert.equal(lieAt(h,h.tee),'tee');assert.equal(lieAt(h,h.pin),'green');assert.equal(lieAt(h,h.practice.approach),'fairway');assert.equal(lieAt(h,h.practice.bunker),'bunker');assert.equal(lieAt(h,h.practice.putt),'green');assert.ok(h.waypoints.every(w=>lieAt(h,w)==='fairway'));assert.ok(h.yards>=(h.par===3?125:h.par===4?300:475)&&h.yards<=(h.par===3?220:h.par===4?465:580));assert.ok(h.bunkers.length>=3);for(const water of h.waters){assert.ok(!water.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))}}
});
test('deterministic rotation across visits, tiers and seeds, with balanced unique routes and full coverage every three visits',()=>{
 for(const seed of ['a','b','c','d','e','f','g','h','i','j']){
  const all=[];
  for(let year=1;year<=25;year++){
   const tier=year<=4?'local':year<=10?'regional':'elite',worldVersion=tier==='local'?'1.3.0':'1.4.0',base=schedule(worldVersion,tier),rotation=planRotation(seed,base,all),events=applyRotation({rotation},base);
   assert.deepEqual(rotation,planRotation(seed,base,all));assert.equal(events.length,base.length);
   for(let j=0;j<events.length;j++){const e=events[j],b=base[j];if(ROTATING_VENUES.includes(e.location)){assert.ok(validRoute(e.location,e.holeIds));const {holeIds,rotationVersion,...meta}=e;const {holeIds:oldIds,...oldMeta}=b;assert.deepEqual(meta,oldMeta);assert.equal(rotationVersion,ROTATION_VERSION);assert.deepEqual(tables(e),tables(b));assert.deepEqual(eventCourse(e,seed),eventCourse(e,seed));assert.deepEqual(eventCourse(e,seed).map(h=>h.id),holeIds)}else assert.equal(e,b)}
   all.push(...events);
  }
  for(const v of ROTATING_VENUES){const events=all.filter(e=>e.location===v);const keys=events.map(e=>e.holeIds.slice().sort().join('|'));assert.ok(new Set(keys).size>=12);for(let i=0;i<events.length;i++){if(i>0)assert.notEqual(keys[i],keys[i-1]);if(i%3===2)assert.equal(new Set(events.slice(i-2,i+1).flatMap(e=>e.holeIds)).size,9)}}
 }
});
test('in-progress old season, round, practice and result stay byte-identical; rotation begins only next season',()=>{
 const initial=old.createGolfer('Gav','season-four');
 let c=initial;
 for(let i=1;i<4;i++){c=finishSeason(c);c=old.nextSeason(c,old.nextInvitation(c)||c.tier)}
 assert.equal(c.season,4);const before=JSON.stringify(c),keys=new Map([[m.SAVE_KEY,before],['other-product','keep']]),store={getItem:k=>keys.get(k)??null,setItem:(k,v)=>keys.set(k,v),removeItem:k=>keys.delete(k)};
 for(const p of [c,old.beginEvent(c),old.beginTraining(c,'practice','approach'),finish(c)]){
  const raw=JSON.stringify(p);keys.set(m.SAVE_KEY,raw);assert.deepEqual(s.read(store).career,p);assert.equal(keys.get(m.SAVE_KEY),raw);assert.equal(p.schedules.at(-1).rotation,undefined);
  if(p.phase==='round')assert.deepEqual(m.currentRound(s.read(store).career),old.currentRound(p));
 }
 const completed=finishSeason(c),oldNext=old.nextSeason(completed,old.nextInvitation(completed)||completed.tier),next=m.nextSeason(completed,oldNext.tier);
 assert.deepEqual(next.schedules.slice(0,-1),completed.schedules);assert.deepEqual(next.results,completed.results);assert.deepEqual(next.seasons,completed.seasons);assert.deepEqual({...next,schedules:oldNext.schedules},oldNext);
 assert.ok(next.schedules.at(-1).rotation);assert.equal(next.season,5);assert.deepEqual(s.decode(JSON.stringify(next)),next);
 assert.ok(m.calendarFor(next).some(e=>e.holeIds.some(id=>NEW_HOLES.some(h=>h.id===id))));
 assert.deepEqual(seasonSchedule(next,4),m.calendarFor(c));assert.equal(keys.get('other-product'),'keep');assert.equal(JSON.stringify(c),before);
});
test('rotated save rejects a swapped order, a foreign hole, changed version and a forged recorded card; resume is deterministic',()=>{
 const c=m.createGolfer('Gav','validate-rotation'),e=m.activeEvent(c);
 const raw=JSON.stringify(c);
 for(const edit of [p=>p.schedules[0].rotation.routes[e.id].reverse(),p=>p.schedules[0].rotation.routes[e.id][0]='desert',p=>p.schedules[0].rotation.version='9.0.0',p=>p.schedules[0].rotation.routes.fake=e.holeIds]){
  const p=JSON.parse(raw);edit(p);assert.throws(()=>s.decode(JSON.stringify(p)));
 }
 let playing=m.beginEvent(c),r=m.currentRound(playing);
 for(let j=0;j<6&&r.phase!=='finished';j++){const a=r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';playing=m.roundAction(playing,a);r=d.applyAction(r,a)}
 const loaded=s.decode(JSON.stringify(playing));assert.deepEqual(m.currentRound(loaded),r);
 const result=finish(c);assert.deepEqual(s.decode(JSON.stringify(result)),result);
 const fake=structuredClone(result);fake.results[0].card[0].holeId='desert';fake.result=fake.results[0];assert.throws(()=>s.decode(JSON.stringify(fake)));
});
