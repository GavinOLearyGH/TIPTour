import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../development/model.mjs';
import * as old from '../connection/model.mjs';
import * as storage from '../development/storage.mjs';
import {exercise,outcome} from '../development/facilities.mjs';
import {play,ZONES,strikePosition} from '../rhythm/model.mjs';
import {applyAction} from '../connection/round.mjs';
import {career,finish} from '../scripts/connection-playtest.mjs';
function oldRoundActions(c){let r=old.currentRound(old.beginEvent(c));const actions=[];while(r.phase!=='finished'){const a=r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';actions.push(a);r=applyAction(r,a)}return actions}
const fresh=()=>m.createGolfer('Gav','development-proof');
const encode=c=>storage.decode(JSON.stringify(c));
const memory=()=>{const s=new Map;return {getItem:k=>s.get(k)??null,setItem:(k,v)=>s.set(k,v),removeItem:k=>s.delete(k)}};
function practice(c,action,skill,impacts=[0,0,0]){
 c=m.beginTraining(c,action,skill);
 for(let i=0;i<3;i++){c=encode(m.trainingRelease(c,impacts[i]));if(i<2)c=encode(m.reviewTraining(c))}
 return encode(m.completeTraining(c));
}
test('all 12 authored balls use exact stroke physics; good contact beats both directions of red',()=>{
 for(const skill of Object.keys(m.FACILITIES)){
  const c=m.beginTraining(fresh(),'practice',skill);
  for(let i=0;i<3;i++){
   const {hole,state,spec}=exercise(c,i),gold=outcome(c,i,0);
   assert.equal(gold.points,3,skill+' '+i);assert.equal(spec.window,ZONES.gold);
   assert.ok(Math.abs(strikePosition(spec.cycle/4,spec.cycle))<1e-10);
   for(const impact of [-.95,-.5,0,.5,.95]){
    const x=outcome(c,i,impact);assert.deepEqual(x.resolved,play(hole,state,impact));if(Math.abs(impact)>.9)assert.ok(x.points<gold.points);
   }
  }
 }
});
test('cadence responds to actual competency, with fixed zones and faster recovery',()=>{
 const a=fresh(),b={...a,skills:{drive:85,approach:85,touch:85,putt:85,craft:85}};
 for(const skill of Object.keys(m.FACILITIES)){
  const low=m.beginTraining(a,'practice',skill),high=m.beginTraining(b,'practice',skill);
  for(let i=0;i<3;i++){const x=exercise(low,i).spec,y=exercise(high,i).spec;assert.ok(y.cycle>x.cycle);assert.equal(x.window,y.window)}
 }
 const t=m.beginTraining(a,'practice','touch');assert.equal(exercise(t,2).spec.kind,'bunker');assert.ok(exercise(t,2).spec.cycle<exercise(t,0).spec.cycle);
});
test('performances improve only selected ability; economy, reserve and ceilings preserved',()=>{
 for(const skill of Object.keys(m.FACILITIES))for(const action of ['practice','coach']){
  const c=fresh(),max=old.develop(c,action,skill),good=practice(c,action,skill),poor=practice(c,action,skill,[-.95,.95,-.95]);
  assert.equal(good.skills[skill],max.skills[skill]);assert.ok(poor.skills[skill]<good.skills[skill]);assert.ok(poor.skills[skill]>=c.skills[skill]);assert.equal(good.energy,max.energy);assert.equal(good.credits,max.credits);assert.equal(good.coach,max.coach);assert.deepEqual(good.results,c.results);
  for(const k of Object.keys(c.skills).filter(x=>x!==skill))assert.equal(good.skills[k],c.skills[k]);assert.equal(good.period.sessions.at(-1).performance.points,9);
 }
 const c=fresh(),near={...c,skills:{...c.skills,drive:89.99}};assert.equal(practice(near,'practice','drive').skills.drive,90);
 const a=practice(c,'practice','drive'),b=practice(a,'practice','drive'),d=practice(b,'practice','drive');assert.ok(d.period.sessions.at(-1).gain<a.period.sessions.at(-1).gain);
 assert.throws(()=>m.beginTraining({...c,energy:30},'practice','drive'));assert.throws(()=>m.beginTraining({...c,credits:49},'coach','drive'));assert.throws(()=>m.develop(c,'practice','drive'));assert.ok(m.develop(c,'practice','craft').skills.craft>c.skills.craft);
});
test('pending session survives storage, no free retries or double settlement',()=>{
 const c=fresh(),db=memory(),raw=storage.commit(db,c,null);
 let t=m.beginTraining(c,'practice','putt');assert.deepEqual(m.cancelTraining(t),c);
 t=m.trainingRelease(t,0);const pending=storage.commit(db,t,raw);
 assert.deepEqual(storage.read(db).career,t);assert.throws(()=>m.trainingRelease(t,0));assert.throws(()=>m.cancelTraining(t));assert.throws(()=>m.completeTraining(t));assert.throws(()=>m.beginEvent(t));assert.throws(()=>storage.commit(db,t,raw));
 t=m.reviewTraining(t);t=m.trainingRelease(t,.9);t=m.reviewTraining(t);t=m.trainingRelease(t,0);const done=m.completeTraining(t);storage.commit(db,done,pending);assert.throws(()=>m.completeTraining(done));assert.equal(done.energy,c.energy-16);assert.equal(done.period.sessions.length,1);assert.equal(done.training,null);
});
test('explicit copy preserves entire season, active round, result and source bytes, deterministic round parity',()=>{
 const season=career('migration',0,1).c;
 const regional=old.nextSeason(season,season.seasons.at(-1).promoted?'regional':season.tier),round=old.roundAction(old.beginEvent(regional),'advance'),result=finish(regional,0);
 for(const prior of [season,regional,round,result]){
  const db=memory(),bytes=JSON.stringify(prior);db.setItem(old.SAVE_KEY,bytes);assert.equal(storage.read(db).status,'empty');
  const {career:c}=storage.importLegacy(db);assert.deepEqual(c,m.migrate(prior));assert.equal(db.getItem(old.SAVE_KEY),bytes);assert.throws(()=>storage.importLegacy(db));assert.deepEqual(storage.read(db).career,c);
  if(c.phase==='round')assert.deepEqual(m.currentRound(c),old.currentRound(prior));
  if(c.phase==='home'){const expected=finish(prior,0);let actual=m.beginEvent(c);for(const action of oldRoundActions(prior))actual=m.roundAction(actual,action);assert.deepEqual(m.recordRound(actual).results,expected.results)}
 }
});
test('two seasons with playable training and official round progression retain growth',()=>{
 let c=fresh();for(let s=0;s<2;s++){for(let i=0;i<8;i++){
  const skill=Object.keys(m.FACILITIES)[i%4];
  if(m.available(c,'practice',skill))c=practice(c,'practice',skill);
  if(m.available(c,'rest'))c=m.recover(c);
  const actions=oldRoundActions(c);c=m.beginEvent(c);for(const action of actions)c=m.roundAction(c,action);c=encode(m.returnHome(m.recordRound(c)));
 }if(s===0)c=m.nextSeason(c,c.seasons.at(-1).promoted?'regional':c.tier)}
 assert.equal(c.results.length,16);assert.equal(c.seasons.length,2);assert.ok(m.ability(c)>m.ability(fresh()));
});
