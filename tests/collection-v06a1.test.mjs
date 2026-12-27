import test from 'node:test';import assert from 'node:assert/strict';
import * as m from '../collection/model.mjs';import * as s from '../collection/storage.mjs';import * as d from '../collection/director.mjs';import * as old from '../regional/model.mjs';import * as oldD from '../regional/director.mjs';import * as older from '../broadcast/model.mjs';
import {HOLE_LIBRARY,LOCATIONS,CLUB_CALENDAR,REGIONAL_CALENDAR,BRIDGE_CALENDAR,COLLECTION_WORLD,BRIDGE_WORLD,eventCourse,calendarFor,seasonSchedule} from '../collection/world.mjs';import {HOLE_LIBRARY as priorHoles} from '../regional/course.mjs';
import {lieAt,distance,inside} from '../ropes/course.mjs';import {start,play} from '../rhythm/model.mjs';import {exercise} from '../broadcast/facilities.mjs';
const fresh=()=>m.createGolfer('Gav','collection-test'),decode=c=>s.decode(JSON.stringify(c));
function finish(c,engine=m,dr=d){if(c.phase!=='round')c=engine.beginEvent(c);let r=engine.currentRound(c),actions=[...c.round.actions];while(r.phase!=='finished'){const a=r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';r=dr.applyAction(r,a);actions.push(a);assert.ok(actions.length<=200)}c={...c,round:{...c.round,actions}};assert.deepEqual(engine.currentRound(c),r);return {c:engine.recordRound(c),r}}
test('eight opening events are eight distinct real venues; regional visits never exceed two per venue',()=>{
 const locations=LOCATIONS.filter(l=>l.status==='career');assert.equal(locations.length,8);assert.equal(new Set(locations.flatMap(l=>l.holes)).size,27);assert.equal(CLUB_CALENDAR.length,8);assert.equal(new Set(CLUB_CALENDAR.map(e=>e.location)).size,8);assert.equal(REGIONAL_CALENDAR.length,12);assert.equal(BRIDGE_CALENDAR.length,8);assert.equal(new Set(BRIDGE_CALENDAR.map(e=>e.location)).size,8);
 for(const cal of [CLUB_CALENDAR,REGIONAL_CALENDAR,BRIDGE_CALENDAR]){assert.equal(new Set(cal.map(e=>e.id)).size,cal.length);assert.ok(cal.every((e,i)=>!i||e.week>cal[i-1].week));for(const e of cal){assert.equal(e.holeIds.length,3);assert.equal(new Set(e.holeIds).size,3);assert.ok(e.holeIds.every(id=>locations.find(l=>l.id===e.location).holes.includes(id)));assert.ok(cal.filter(x=>x.location===e.location).length<=2);assert.deepEqual(eventCourse(e,'calendar').map(h=>h.id),e.holeIds)}}
 for(const [id,h] of Object.entries(priorHoles))assert.deepEqual(HOLE_LIBRARY[id],h);
 assert.throws(()=>eventCourse({...CLUB_CALENDAR[0],holeIds:CLUB_CALENDAR[1].holeIds},'invalid'));
});
test('15 authored holes: true playable surfaces, unique geometry, 600 seeded perfect timing rounds',()=>{
 const holes=Object.values(HOLE_LIBRARY).filter(h=>!priorHoles[h.id]);assert.equal(holes.length,15);assert.equal(new Set(holes.map(h=>JSON.stringify(h.fairways))).size,15);
 for(const h of holes){const e=CLUB_CALENDAR.find(e=>e.holeIds.includes(h.id));assert.equal(lieAt(h,h.tee),'tee');assert.equal(lieAt(h,h.pin),'green');assert.ok(Math.abs(distance(h.tee,h.pin)-h.yards)<=1);assert.ok(h.waypoints.every(w=>lieAt(h,w)==='fairway'));assert.equal(lieAt(h,h.practice.approach),'fairway');assert.equal(lieAt(h,h.practice.bunker),'bunker');assert.equal(lieAt(h,h.practice.putt),'green');
 for(const p of [h.green,...h.fairways,...h.bunkers,...h.waters,...h.tees])assert.ok(p.length>10&&p.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)));
 for(let i=0;i<40;i++){const seed='gold'+i,course=eventCourse(e,seed),hole=course.find(x=>x.id===h.id);assert.deepEqual(eventCourse(e,seed),course);assert.ok(inside(hole.pin,hole.green));let p=start(hole,'tee','amateur',e.pressure);while(!p.holed&&p.strokes<10){p=play(hole,p,0);assert.equal(p.last.penalty,0,h.id)}assert.ok(p.holed&&p.strokes<=h.par+1,h.id)}
 }
});
test('complete eight-event season, then regional calendar, every card and real shot tied to scheduled hole',()=>{
 let c=fresh();const visited=new Set(),sequences=new Set();for(let season=1;season<=2;season++){const expected=calendarFor(c).length;
 while(c.phase!=='season'){const e=m.activeEvent(c);if(c.energy<76&&m.available(c,'rest'))c=m.recover(c);const x=finish(c);assert.deepEqual(x.r.course.map(h=>h.id),e.holeIds);assert.ok(x.r.moments>=1&&x.r.moments<=4);assert.ok(x.r.field.every(f=>f.thru===3));assert.deepEqual(x.c.result.card.map(h=>h.holeId),e.holeIds);for(const shot of x.r.shots)assert.deepEqual(shot.after,play(x.r.course.find(h=>h.id===shot.hole),shot.before,shot.impact));visited.add(e.location);sequences.add(x.r.director.offers.map(o=>[o.hole,o.stroke,o.type].join(':')).join('|'));decode(x.c);c=m.returnHome(x.c);decode(c)}
 assert.equal(c.results.filter(r=>r.season===season).length,expected);if(season===1){assert.equal(visited.size,8);assert.ok(c.seasons.at(-1).promoted);c=m.nextSeason(c,'regional');assert.equal(calendarFor(c).length,12)}
 }assert.equal(c.results.length,20);assert.ok(sequences.size>=8)
});
test('explicit copy preserves old active round, result and training; upgrades only unstarted calendar slots',()=>{
 const base=old.createGolfer('Gav','copy-test'),played=old.returnHome(finish(base,old,oldD).c),active=old.roundAction(old.beginEvent(played),'advance'),training=old.trainingRelease(old.beginTraining(played,'practice','drive'),0),result=finish(played,old,oldD).c;
 for(const source of [base,played,active,training,result]){
  const db=new Map([[old.SAVE_KEY,JSON.stringify(source)],['another-product','unchanged']]),store={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};const copy=s.importLegacy(store).career;assert.deepEqual(copy.results,source.results);assert.equal(db.get(old.SAVE_KEY),JSON.stringify(source));assert.equal(db.get('another-product'),'unchanged');assert.deepEqual(s.read(store).career,copy);assert.equal(calendarFor(copy).length,8);
  const n=source.event+(['round','result'].includes(source.phase)?1:0);assert.deepEqual(calendarFor(copy).slice(0,n),old.calendarFor(source).slice(0,n));assert.deepEqual(calendarFor(copy).slice(n),CLUB_CALENDAR.slice(n));
  if(source.phase==='round'){assert.deepEqual(m.currentRound(copy),old.currentRound(source));const x=finish(copy);assert.deepEqual(x.c.result,finish(source,old,oldD).c.result);decode(x.c);const next=m.returnHome(x.c);assert.equal(m.activeEvent(next).location,'glenmere');decode(next)}
  if(source.phase==='training')assert.deepEqual(exercise(copy,0),exercise(source,0));
 }
});
test('older in-progress regional eight-event season keeps eight slots; history remains pinned across new seasons',()=>{
 let c=older.createGolfer('Gav','bridge-test');while(c.phase!=='season'){if(c.energy<76&&older.available(c,'rest'))c=older.recover(c);c=older.returnHome(finish(c,older,oldD).c)}assert.ok(c.seasons.at(-1).promoted);c=older.nextSeason(c,'regional');c=older.returnHome(finish(c,older,oldD).c);const copy=m.migrate(c);assert.equal(copy.worldVersion,BRIDGE_WORLD);assert.equal(calendarFor(copy).length,8);assert.equal(m.activeEvent(copy).location,'fernridge');assert.deepEqual(copy.results,c.results);assert.equal(seasonSchedule(copy,1).length,8);decode(copy);
});
