import test from 'node:test';
import assert from 'node:assert/strict';
import * as e from '../src/engine.mjs';
import {CALENDAR,PREP_DAYS,RIVALS,POINTS,PRIZES} from '../src/tour-calendar.mjs';
import {eventSeed,eventDetails,simulateOnEvent,rankTournament,standings} from '../src/tour-simulation.mjs';
import {newCareer,applyCommand,prepDay,encodeCareer,decodeCareer,careerSummary,TOUR_START_BONUS} from '../src/career.mjs';
import {readCareer,commitCareer,resetCareer} from '../src/career-storage.mjs';
import {CAREER_SAVE_KEY} from '../src/identity.mjs';
const start=(seed='test-career',profile='balanced')=>newCareer({name:'Alex O’Rowan',profile,seed});
const run=(c,cmd)=>applyCommand(c,cmd);
function prepare(c,ids=['range','short','job','rest','gym','mobility','nine']){
  for(let i=0;i<3;i++){
    const order=c.game.money<80?['job',...ids]:[...ids.slice((c.game.day+i)%ids.length),...ids.slice(0,(c.game.day+i)%ids.length)];
    const id=order.find(id=>!e.activityAvailability(c.game,id));if(!id)break;c=run(c,{type:'activity',id});
  }
  return run(c,{type:'advance'});
}
function finish(c){
  while(c.phase!=='season-complete'){
    if(c.phase==='result'){c=run(c,{type:'continue'});continue;}
    c=prepare(c);
  }
  return c;
}
class Storage{
  constructor(){this.data=new Map([['tipwars.v05.save','classic'],['tipwars.v17.week.2026-12-21','weekly'],['tipcore.activity.v1.tipwars','legacy']]);this.keys=[]}
  getItem(k){this.keys.push(k);return this.data.get(k)??null}
  setItem(k,v){this.keys.push(k);this.data.set(k,v)}
  removeItem(k){this.keys.push(k);this.data.delete(k)}
}
test('calendar has 8 fictional events with five fixed source course types and seeded forecasts',()=>{
  assert.equal(CALENDAR.length,8);assert.equal(PREP_DAYS,3);assert.equal(new Set(CALENDAR.map(x=>x.id)).size,8);
  assert.equal(new Set(CALENDAR.map(x=>x.type)).size,5);assert.equal(RIVALS.length+1,12);
  for(let i=0;i<8;i++){
    const d=eventDetails('same-seed',1,i);
    assert.equal(e.championshipIntelligence(d.seed,30,e.VERSION).id,CALENDAR[i].type);
    assert.deepEqual(d,eventDetails('same-seed',1,i));assert.notEqual(d.seed,eventSeed('same-seed',2,i));
  }
});
test('initial career retains all source profile differences at explicit Tour starting context',()=>{
  for(const p of e.STARTING_PROFILES){const c=start('init',p.id);assert.equal(c.game.version,'0.25.0');assert.equal(c.game.day,1);
    assert.deepEqual(c.game.stats,Object.fromEntries(Object.entries(p.stats).map(([k,v])=>[k,v+TOUR_START_BONUS])));}
  assert.throws(()=>newCareer({name:'<script>',profile:'balanced',seed:'bad'}));
  assert.throws(()=>newCareer({name:'Test',profile:'unknown',seed:'bad'}));
});
test('activity and decision transitions match the untouched engine and reject invalid commands',()=>{
  let c=start();const id=e.ACTIVITY_CATALOG.find(a=>!e.activityAvailability(c.game,a.id)).id,before=structuredClone(c);
  const next=run(c,{type:'activity',id});assert.deepEqual(next.game,e.performActivity(c.game,id));assert.deepEqual(c,before);
  const d=e.currentDecision(next.game),o=d.options.find(x=>!e.decisionAvailability(next.game,x.id));
  assert.deepEqual(run(next,{type:'decision',id:o.id}).game,e.resolveDecision(next.game,o.id));
  assert.throws(()=>run(c,{type:'activity',id:'invalid'}));assert.throws(()=>run(c,{type:'continue'}));
  assert.throws(()=>run(c,{type:'newSeason'}));assert.throws(()=>run(c,{type:'advance',money:999999}));
});
test('original simulator and opponent shared-condition wrapper match player scorecards exactly',()=>{
  let c=start();c=prepare(c);c=prepare(c);
  const g=c.game,key=eventSeed(c.seed,c.season,c.eventIndex);
  assert.deepEqual(simulateOnEvent(g,key),e.tournament.simulateWeatherChampionship({...g,seed:key}));
  const other=simulateOnEvent(g,key,key+'|rival');
  assert.deepEqual(other.roundConditions,simulateOnEvent(g,key).roundConditions);
  assert.equal(other.surface,simulateOnEvent(g,key).surface);
  assert.notDeepEqual(other.holes,simulateOnEvent(g,key).holes);
});
test('three prep days, tournament scoring and virtual payouts are atomic, deterministic, non-repeatable',()=>{
  let c=start();for(let i=0;i<2;i++){c=prepare(c);assert.equal(c.phase,'prepare');assert.equal(prepDay(c),i+2)}
  const money=c.game.money,playerExpected=e.tournament.simulateWeatherChampionship({...c.game,seed:eventSeed(c.seed,1,0)});
  const r=run(c,{type:'advance'});assert.deepEqual(r,run(c,{type:'advance'}));assert.equal(r.phase,'result');assert.equal(r.game.day,3);
  assert.deepEqual(r.results[0].player,playerExpected);
  const player=r.results[0].leaderboard.find(p=>p.id==='player');assert.equal(r.game.money,money+player.prize);
  assert.equal(player.score,player.first+player.second);assert.equal(r.results[0].leaderboard.length,12);
  assert.equal(r.results[0].player.holes.length,36);assert.equal(r.results[0].player.holes.reduce((s,h)=>s+h.score,0),player.score);
  assert.throws(()=>run(r,{type:'advance'}));assert.throws(()=>run(r,{type:'activity',id:'range'}));
  assert.deepEqual(decodeCareer(encodeCareer(r)),r);const n=run(r,{type:'continue'});
  assert.equal(n.eventIndex,1);assert.equal(n.game.day,4);assert.equal(prepDay(n),1);assert.deepEqual(n.game,e.endDay(r.game));
});
test('tie payouts and points are equal, bounded and standings reconcile',()=>{
  const entries=Array.from({length:12},(_,i)=>({id:i?'r'+i:'player',name:'P'+i,score:i<2?145:145+i}));
  const b=rankTournament(entries);assert.equal(b[0].place,1);assert.equal(b[1].place,1);assert.equal(b[2].place,3);
  assert.equal(b[0].prize,Math.floor((PRIZES[0]+PRIZES[1])/2));assert.equal(b[0].points,Math.floor((POINTS[0]+POINTS[1])/2));
  const c=finish(start('standings'));const rows=standings(c.results,c.name);
  for(const r of rows){assert.equal(r.events,8);assert.equal(r.points,c.results.reduce((s,e)=>s+e.leaderboard.find(p=>p.id===r.id).points,0));}
  assert.equal(rows.find(x=>x.id==='player').earnings,careerSummary(c).earnings);
});
test('complete two seasons, retain attributes, equipment, specialty/experience, and rebuild from saves',()=>{
  let c=start('carry');
  // Buy a specialty before normal play if available.
  if(!e.activityAvailability(c.game,'range','flight'))c=run(c,{type:'activity',id:'range',focus:'flight'});
  c=finish(c);assert.equal(c.results.length,8);assert.equal(c.game.day,24);assert.equal(c.phase,'season-complete');
  assert.deepEqual(decodeCareer(encodeCareer(c)),c);assert.throws(()=>run(c,{type:'continue'}));
  const next=run(c,{type:'newSeason'});assert.equal(next.season,2);assert.equal(next.game.day,1);assert.equal(next.results.length,0);assert.equal(next.archive.length,1);
  assert.deepEqual(next.game.stats,c.game.stats);assert.equal(next.game.equipment,c.game.equipment);assert.deepEqual(next.game.purchased,c.game.purchased);
  assert.deepEqual(e.specialists.specialtyLevels(next.game),e.specialists.specialtyLevels(c.game));assert.equal(e.courseExperience(next.game),e.courseExperience(c.game));
  assert.equal(next.game.money,Math.max(0,c.game.money+(next.game.market.event.money||0)));
  assert.equal(next.game.form,c.game.form);assert.equal(next.game.actions.at(-1).day,c.game.actions.at(-1).day-31);
  const end=finish(next);assert.equal(end.season,2);assert.equal(careerSummary(end).events,16);assert.deepEqual(decodeCareer(encodeCareer(end)),end);
});
test('save recovery rejects malformed and unknown schema without accessing TIPWars keys',()=>{
  const storage=new Storage();assert.equal(readCareer(storage).status,'empty');
  const c=start(),raw=commitCareer(storage,c,null);assert.deepEqual(readCareer(storage).career,c);
  assert.throws(()=>commitCareer(storage,c,null),/another tab/);
  assert.throws(()=>decodeCareer('{"schema":99}'));const v=JSON.parse(raw);v.commands=[{type:'continue'}];assert.throws(()=>decodeCareer(JSON.stringify(v)));
  storage.setItem(CAREER_SAVE_KEY,'{"broken":true}');const bad=readCareer(storage);assert.equal(bad.status,'invalid');assert.equal(storage.data.get(CAREER_SAVE_KEY),'{"broken":true}');
  resetCareer(storage,bad.raw);assert.equal(readCareer(storage).status,'empty');
  assert.deepEqual([...storage.data],[['tipwars.v05.save','classic'],['tipwars.v17.week.2026-12-21','weekly'],['tipcore.activity.v1.tipwars','legacy']]);
  assert.ok(storage.keys.every(k=>k===CAREER_SAVE_KEY));
});
test('storage failure is visible, no pretend success',()=>{
  assert.equal(readCareer({getItem(){throw Error('blocked')}}).status,'unavailable');
  assert.throws(()=>commitCareer({getItem:()=>null,setItem(){throw Error('quota')}},start(),null),/quota/);
  assert.throws(()=>commitCareer({getItem:()=>null,setItem(){}},start(),null),/verified/);
});
