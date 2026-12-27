import test from 'node:test';import assert from 'node:assert/strict';
import * as m from '../career-ladder/model.mjs';
import * as d from '../career-ladder/director.mjs';
import * as s from '../career-ladder/storage.mjs';
import * as w from '../career-ladder/world.mjs';
import * as old from '../sweet-spot/model.mjs';
import * as oldD from '../sweet-spot/director.mjs';
import * as ow from '../season-rhythm/world.mjs';
import {exercise} from '../career-ladder/facilities.mjs';
import {play,ZONES} from '../rhythm/model.mjs';
const action=r=>r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
function finish(c,engine=m,dir=d){
 let r=engine.currentRound(c),actions=[...c.round.actions];
 while(r.phase!=='finished'){const a=action(r),before=r;r=dir.applyAction(r,a);actions.push(a);assert.ok(actions.length<=200);
  if(r.shots.length>before.shots.length){const q=r.shots.at(-1),h=before.course[before.index];assert.deepEqual(q.after,play(h,q.before,q.impact,q.source==='manual'?dir.careerPrepare(h,q.before,before.profile).zones:ZONES))}
 }
 c={...c,round:{...c.round,actions}};assert.deepEqual(engine.currentRound(c),r);return engine.recordRound(c);
}
function season(c,engine=m,dir=d){
 for(let i=0;i<engine.calendarFor(c).length;i++){if(engine.available(c,'rest'))c=engine.recover(c);c=finish(engine.beginEvent(c),engine,dir);c=engine.returnHome(c);}
 return c;
}
test('ladder calendars retain the 8 and 12 schedules; Elite uses original authored routes, distinct names and a stronger field',()=>{
 assert.equal(w.TIERS.length,5);assert.deepEqual(w.playableTiers,['local','regional','elite']);
 assert.equal(w.ELITE_CALENDAR.length,12);assert.equal(new Set(w.ELITE_CALENDAR.map(e=>e.location)).size,8);assert.equal(new Set(w.ELITE_CALENDAR.map(e=>e.name)).size,12);
 assert.deepEqual(w.LADDER_REGIONAL_CALENDAR.map(({worldVersion,...e})=>e),ow.REGIONAL_CALENDAR.map(({worldVersion,...e})=>e));
 for(const e of w.ELITE_CALENDAR){const adapter=w.engineEvent(e);assert.equal(adapter.tier,'regional');assert.deepEqual(w.eventCourse(e,'test'),ow.eventCourse(adapter,'test'));assert.equal(e.holeIds.length,3);}
 const prof=m.profile(m.createGolfer('Gav','test'));let elite=0,regional=0;
 for(let n=0;n<48;n++){
  const e=w.ELITE_CALENDAR[n%12],source=w.engineEvent(e),b=ow.REGIONAL_CALENDAR.find(x=>x.id===source.id),r=d.newRound('field'+n,prof,e,true),q=oldD.newRound('field'+n,prof,{...source,field:b.field},true);
  assert.deepEqual(r.course,q.course);assert.deepEqual(r.field.map(f=>f.name),w.ELITE_FIELD);
  assert.ok(!q.field.some(f=>w.ELITE_FIELD.includes(f.name)));assert.ok(r.events.some(f=>f.text.includes(w.ELITE_FIELD[0])));
  elite+=r.field.flatMap(f=>f.card).reduce((a,b)=>a+b,0);regional+=q.field.flatMap(f=>f.card).reduce((a,b)=>a+b,0);
 }
 assert.ok(elite<regional,'Elite field should score better across matched routes and seeds');
});
test('club and regional progression earned, active round replay, real elite records and season continuation',()=>{
 let c=m.createGolfer('Gav','ladder-test');assert.throws(()=>m.nextSeason(c,'elite'));
 c=season(c);assert.equal(m.nextInvitation(c),'regional');assert.throws(()=>m.nextSeason(c,'elite'));const savedClub=JSON.stringify(c.results);
 let r=m.nextSeason(c,'regional');assert.equal(r.worldVersion,w.LADDER_WORLD);assert.equal(JSON.stringify(r.results),savedClub);
 r=season(r);s.decode(JSON.stringify(r));assert.equal(m.nextInvitation(r),'elite');
 assert.throws(()=>m.nextSeason(r,'development'));assert.throws(()=>m.nextSeason(r,'local'));
 const stay=m.nextSeason(r,'regional');assert.equal(stay.tier,'regional');assert.equal(m.nextInvitation(stay),null);
 c=m.nextSeason(r,'elite');assert.equal(m.calendarFor(c).length,12);assert.equal(m.ability(c),m.ability(r));assert.equal(c.credits,r.credits);
 assert.equal(m.recentForm(c).label,'Unrated');assert.equal(m.competitors(c).length,0);
 c=m.beginEvent(c);let x=m.currentRound(c);while(x.phase!=='settled'){c=m.roundAction(c,action(x));x=m.currentRound(c)}
 assert.equal(x.director.version,d.DIRECTOR_VERSION);assert.deepEqual(m.currentRound(s.decode(JSON.stringify(c))),x);
 c=finish(c);assert.deepEqual(c.result.card.map(x=>x.holeId),m.activeEvent(c).holeIds);assert.equal(c.result.tier,'elite');assert.equal(m.competitors(c).length,7);s.decode(JSON.stringify(c));
 const broken=structuredClone(c);broken.results.at(-1).board.find(f=>f.id==='r1').name='Fabricated';broken.result=broken.results.at(-1);assert.throws(()=>s.decode(JSON.stringify(broken)));
 c=m.returnHome(c);assert.equal(m.recentForm(c).recent.length,1);assert.ok(m.competitors(c,'regional').length);
 for(let i=1;i<12;i++){if(m.available(c,'rest'))c=m.recover(c);c=m.returnHome(finish(m.beginEvent(c)))}
 s.decode(JSON.stringify(c));assert.equal(c.phase,'season');assert.equal(m.nextInvitation(c),null);assert.equal(m.nextSeason(c).tier,'elite');assert.throws(()=>m.nextSeason(c,'development'));
});
test('existing active and completed schedules are preserved and no retroactive Elite invitation is fabricated',()=>{
 let c=old.beginEvent(old.createGolfer('Gav','ladder-import')),r=old.currentRound(c);
 while(r.phase!=='settled'){c=old.roundAction(c,action(r));r=old.currentRound(c)}
 const raw=JSON.stringify(c),db=new Map([[old.SAVE_KEY,raw],['other','keep']]),store={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
 const copy=s.importLegacy(store).career;assert.deepEqual(m.currentRound(copy),r);assert.deepEqual(finish(copy).result,finish(c,old,oldD).result);assert.equal(db.get(old.SAVE_KEY),raw);assert.equal(db.get('other'),'keep');
 let prev=season(old.createGolfer('Gav','ladder-test'),old,oldD);assert.equal(prev.seasons.at(-1).promoted,true);prev=old.nextSeason(prev,'regional');prev=season(prev,old,oldD);
 const migrated=m.migrate(prev);s.decode(JSON.stringify(migrated));assert.equal(m.nextInvitation(migrated),null);assert.throws(()=>m.nextSeason(migrated,'elite'));const next=m.nextSeason(migrated,'regional');assert.equal(next.worldVersion,w.LADDER_WORLD);assert.deepEqual(next.results,prev.results);
 let t=old.beginTraining(old.createGolfer('Gav','training'),'practice','putt');t=old.trainingRelease(t,.12);const mt=m.migrate(t);assert.deepEqual(m.trainingSummary(mt),old.trainingSummary(t));assert.deepEqual(exercise(mt,0),exercise(t,0));s.decode(JSON.stringify(mt));
});
