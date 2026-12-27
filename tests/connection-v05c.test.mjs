import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../connection/model.mjs';
import {decode,commit,read} from '../connection/storage.mjs';
import {careerPrepare,applyAction} from '../connection/round.mjs';
import {CALENDAR,LOCATIONS,eventCourse,HOLE_LIBRARY} from '../connection/world.mjs';
import {start,prepare,ZONES} from '../rhythm/model.mjs';
import {inside} from '../ropes/course.mjs';
import {career,finish} from '../scripts/connection-playtest.mjs';
test('versioned calendar references original authored holes and valid pins, no imaginary course',()=>{
 assert.equal(CALENDAR.length,8);assert.equal(LOCATIONS.length,3);
 for(const e of CALENDAR){assert.ok(e.week>=1&&e.week<=52);const holes=eventCourse(e,'verify');assert.equal(holes.length,3);for(const h of holes){assert.ok(inside(h.pin,h.green));assert.deepEqual(h.fairways,HOLE_LIBRARY[h.id].fairways);assert.deepEqual(h.bunkers,HOLE_LIBRARY[h.id].bunkers)}}
});
test('skill, equipment, fatigue and composure affect sweep period, not the strike zone',()=>{
 const c=m.createGolfer('Test','seed'),h=HOLE_LIBRARY.parkland,s=start(h),base=careerPrepare(h,s,m.profile(c)),strong=careerPrepare(h,s,m.profile({...c,skills:{...c.skills,drive:90,craft:75},energy:100})),tired=careerPrepare(h,s,m.profile({...c,energy:15})),gear=careerPrepare(h,s,m.profile({...c,bag:{...c.bag,driver:1}}));
 assert.ok(strong.cycle>base.cycle*1.25);assert.ok(tired.cycle<base.cycle);assert.ok(gear.cycle>base.cycle);
 assert.equal(base.window,ZONES.gold);assert.equal(strong.window,base.window);assert.deepEqual(strong.target,prepare(h,s).target);
});
test('restore round and preserve exact released contact; no duplicate result',()=>{
 let c=m.beginEvent(m.createGolfer('Test','restore')),r=m.currentRound(c);assert.throws(()=>m.develop(c,'practice','drive'));assert.throws(()=>m.recordRound(c));
 c=m.roundAction(c,'advance');assert.equal(m.currentRound(c).phase,'opportunity');
 c=m.roundAction(c,['release',.3]);assert.equal(m.currentRound(c).phase,'settled');assert.throws(()=>m.roundAction(c,['release',0]));assert.deepEqual(m.currentRound(decode(JSON.stringify(c))),m.currentRound(c));assert.equal(c.results.length,0);
});
test('full two season career earns actual scores; history remains valid',()=>{const x=career('two-season',0,2,true);assert.equal(x.events,16);assert.equal(x.c.seasons.length,2);assert.ok(x.c.results.every(r=>r.simulated===false&&r.card.length===3));assert.deepEqual(decode(JSON.stringify(x.c)),x.c)});
test('no legacy save access and optimistic write conflict',()=>{const values=new Map([['tiptour.golfer.v4a','OLD'],['other','untouched']]),store={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};const c=m.createGolfer('Test','fresh');assert.equal(read(store).status,'empty');const raw=commit(store,c,null);assert.throws(()=>commit(store,c,null));assert.equal(read(store).raw,raw);assert.equal(values.get('tiptour.golfer.v4a'),'OLD');assert.equal(values.get('other'),'untouched')});
test('bad releases cost strokes and calendar progresses only after settlement',()=>{let a=0,b=0;for(let i=0;i<5;i++){const c=m.createGolfer('Test','seed-'+i);a+=finish(c,0).result.score;b+=finish(c,.95).result.score}assert.ok(b>a)});
