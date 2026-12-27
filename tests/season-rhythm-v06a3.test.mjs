import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../season-rhythm/model.mjs';
import * as d from '../season-rhythm/director.mjs';
import * as s from '../season-rhythm/storage.mjs';
import * as w from '../season-rhythm/world.mjs';
import * as sc from '../season-rhythm/scoring.mjs';
import * as old from '../tournament-director/model.mjs';
import * as od from '../tournament-director/director.mjs';
import {eventCourse as oldCourse} from '../collection/world.mjs';
import {start,play,ZONES,MIN_CYCLE} from '../rhythm/model.mjs';
import {lieAt} from '../collection/course.mjs';
import {previewFiles} from '../scripts/build-preview.mjs';
const nextAction=r=>r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
function finish(c,engine=m,dr=d){
 if(c.phase==='home')c=engine.beginEvent(c);
 let r=engine.currentRound(c),actions=[];
 while(r.phase!=='finished'){const a=nextAction(r);actions.push(a);r=dr.applyAction(r,a);assert.ok(actions.length<200)}
 c={...c,round:{...c.round,actions:[...c.round.actions,...actions]}};assert.deepEqual(engine.currentRound(c),r);return engine.recordRound(c)
}
const golfer=()=>m.createGolfer('Gav','season-rhythm-unit');
test('new calendars use all 27 active holes, all three closing pars and eight distinct venues; old calendar stays pinned',()=>{
 assert.equal(w.CLUB_CALENDAR.length,8);assert.equal(w.REGIONAL_CALENDAR.length,12);assert.equal(new Set(w.CLUB_CALENDAR.map(e=>e.location)).size,8);
 assert.equal(new Set(w.CLUB_CALENDAR.map(e=>e.holeIds.map(id=>w.HOLE_LIBRARY[id].par).join())).size,8);
 assert.deepEqual(new Set(w.CLUB_CALENDAR.map(e=>w.HOLE_LIBRARY[e.holeIds.at(-1)].par)),new Set([3,4,5]));
 assert.equal(new Set([...w.CLUB_CALENDAR,...w.REGIONAL_CALENDAR].flatMap(e=>e.holeIds)).size,27);
 for(const e of [...w.CLUB_CALENDAR,...w.REGIONAL_CALENDAR])for(const id of e.holeIds)assert.ok(w.locationById(e.location).holes.includes(id));
 const source=old.createGolfer('Gav','old');const copy=m.migrate(source);assert.deepEqual(m.calendarFor(copy),old.calendarFor(source));assert.deepEqual({...copy,version:source.version},source);
 assert.equal(w.CLUB_CALENDAR.at(-1).prestige,'championship');
});
test('course geometry respects dry tee, green and safe gold outcomes; old geometry and normalized swing remain identical',()=>{
 let bad=0,good=0,cycles=new Set,misses=0;
 for(const e of [...w.CLUB_CALENDAR,...w.REGIONAL_CALENDAR])for(let i=0;i<12;i++)for(const h of w.eventCourse(e,'geometry-'+i)){
  assert.equal(lieAt(h,h.tee),'tee');assert.equal(lieAt(h,h.pin),'green');
  for(const q of h.green)assert.notEqual(lieAt(h,q),'water');
  const p=m.profile(golfer()),state=start(h),spec=d.careerPrepare(h,state,p);assert.equal(spec.window,ZONES.gold);assert.ok(spec.cycle>=MIN_CYCLE);cycles.add(spec.cycle);
  let s=state;while(!s.holed&&s.strokes<10){s=play(h,s,0);good+=s.last.penalty}
  for(const impact of [-.95,.95,-.8,.8]){const a=play(h,state,impact);bad+=a.last.penalty;misses++}
 }
 assert.equal(good,0);assert.ok(bad>0&&bad<misses*.3);assert.ok(cycles.size>10);
 const e=old.calendarFor(old.createGolfer('Gav','old'))[0];assert.deepEqual(w.eventCourse(e,'old'),oldCourse(e,'old'));const h=w.eventCourse(e,'old')[0];assert.deepEqual(d.careerPrepare(h,start(h),m.profile(golfer())),od.careerPrepare(h,start(h),m.profile(golfer())));
});
test('season-scoped effective ability rewards training and avoids overvaluing freshness; past profile untouched',()=>{
 const c=golfer(),fresh=m.profile({...c,energy:100}),rest=m.profile({...c,energy:80}),tired=m.profile({...c,energy:40}),trained=m.profile({...c,energy:80,skills:{...c.skills,drive:c.skills.drive+5}});
 assert.deepEqual(fresh,rest);assert.ok(tired.drive<rest.drive);assert.ok(trained.drive-rest.drive>5);assert.equal(trained.putt,rest.putt);
 const source=old.createGolfer('Gav','profile');assert.deepEqual(m.profile(m.migrate(source)),old.profile(source));
});
test('shared first places award tied points, but do not satisfy new two-win qualification route; old rules preserved',()=>{
 const c=golfer(),result=(tied,season,index)=>({season,index,place:1,tied,board:[{id:'player',name:'You',place:1,tied,points:25,total:12},{id:'r1',name:'One',place:1,tied:true,points:100,total:10},{id:'r2',name:'Two',place:1,tied:true,points:90,total:11},{id:'r3',name:'Three',place:1,tied:true,points:80,total:11} ]});
 const shared={...c,results:[result(true,1,0),result(true,1,1)]};assert.equal(sc.outrightWins(shared),0);assert.equal(sc.qualifies(shared),false);
 const solo={...c,results:[result(false,1,0),result(false,1,1)]};assert.equal(sc.qualifies(solo),true);
 const legacy=m.migrate(old.createGolfer('Gav','legacy'));assert.equal(sc.qualifies({...legacy,results:shared.results}),true);
 const final=w.CLUB_CALENDAR.at(-1),t=sc.tables(final);assert.equal(t.points[0],125);assert.equal(t.credits[0],98);assert.equal(sc.award([{place:1},{place:1}],{place:1},t.points),109);
});
test('challenge uses only revealed cards and season finale commentary uses real prior points',()=>{
 const c=golfer(),event=w.CLUB_CALENDAR[1],profile=m.profile(c);
 let r=d.newRound('challenge',profile,event,true,{challenge:true,finale:false});
 r={...r,index:2,card:[5,4],hole:{...start(r.course[2],'putt'),strokes:3},field:r.field.map((f,i)=>({...f,card:i<2?[5,4,3]:[5,4,9],thru:i<2?3:2}))};
 const p={...d.careerPrepare(r.course[2],r.hole,profile),putting:true,pinDistance:3};
 const ctx=d.momentContext(r,p);assert.equal(ctx.stake,'challenge');
 assert.deepEqual(d.momentContext({...r,field:r.field.map(f=>f.thru===3?f:{...f,card:[...f.card.slice(0,2),1]})},p),ctx);
 const final=w.CLUB_CALENDAR.at(-1),stakes={finale:true,season:{rank:4,points:250,leaderPoints:310,titleGap:60,qualificationGap:12,tier:'local',outright:0,previous:[],newRules:true,maxPoints:125}};
 const end=d.newRound('final',profile,final,true,stakes);assert.match(end.events.map(e=>e.text).join(' '),/60 points off.*12 points away.*25% more/);
});
test('migration preserves active V0.6A.2 exact round/result and training, advances to new calendar only at season boundary',()=>{
 let c=old.beginEvent(old.createGolfer('Gav','old-round')),r=old.currentRound(c);
 while(r.phase!=='opportunity'){c=old.roundAction(c,nextAction(r));r=old.currentRound(c)}
 const raw=JSON.stringify(c),db=new Map([[old.SAVE_KEY,raw],['other','keep']]),store={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
 let copy=s.importLegacy(store).career;assert.deepEqual(m.currentRound(copy),r);assert.equal(db.get(old.SAVE_KEY),raw);assert.equal(db.get('other'),'keep');
 const completed=finish(copy);assert.deepEqual(completed.result,finish(c,old,od).result);
 copy=m.returnHome(completed);assert.equal(m.calendarFor(copy)[0].worldVersion,w.COLLECTION_WORLD);const training=m.beginTraining(copy,'practice','drive');assert.deepEqual(s.decode(JSON.stringify(training)),training);
 while(copy.phase==='home')copy=m.returnHome(finish(copy));
 s.decode(JSON.stringify(copy));const next=m.nextSeason(copy,copy.seasons.at(-1).promoted?'regional':'local');assert.equal(next.worldVersion,w.SEASON_WORLD);assert.deepEqual(next.results,copy.results);assert.deepEqual(s.decode(JSON.stringify(next)),next);
});
test('full season earns actual final points, round replay and history validate; all previous previews retained',()=>{
 let c=golfer();while(c.phase==='home'){c=finish(c);s.decode(JSON.stringify(c));c=m.returnHome(c);s.decode(JSON.stringify(c))}
 assert.equal(c.results.length,8);assert.equal(c.seasons[0].outrightWins,sc.outrightWins(c));assert.equal(c.seasons[0].promoted,sc.qualifies(c));const final=c.results.at(-1);assert.ok(final.board.some(r=>r.points>75));
 const bad=structuredClone(c);bad.results[7].board[0].points++;assert.throws(()=>s.decode(JSON.stringify(bad)));
 assert.ok(previewFiles.includes('season-rhythm/index.html')&&previewFiles.includes('tournament-director/index.html'));
});
