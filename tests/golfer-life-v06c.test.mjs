import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../golfer-life/model.mjs';
import * as prior from '../career-ladder/model.mjs';
import * as s from '../golfer-life/storage.mjs';
import * as oldStore from '../career-ladder/storage.mjs';
import * as d from '../golfer-life/director.mjs';
import {commentaryEntries} from '../golfer-life/commentary.mjs';
import {exercise} from '../golfer-life/facilities.mjs';
import {contextualize} from '../golfer-life/career-director.mjs';
const fresh=()=>m.createGolfer('Gav','life-regression');
const project=c=>{const {life,...rest}=c;return {...rest,version:prior.VERSION}};
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
function balls(model,c,shot=0){for(let i=0;i<3;i++){c=model.trainingRelease(c,shot);if(i<2)c=model.reviewTraining(c)}return c}
function round(model,c){c=model.beginEvent(c);let r=model.currentRound(c),actions=[];while(r.phase!=='finished'){const a=r.phase==='opportunity'?['release',0]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';actions.push(a);r=d.applyAction(r,a);assert.ok(actions.length<=200)}c={...c,round:{...c.round,actions}};assert.deepEqual(model.currentRound(c),r);return model.returnHome(model.recordRound(c))}
test('age is derived from the season, no age-related physics or qualification changes',()=>{
 let c=fresh();assert.equal(m.age(c),16);for(let i=0;i<m.calendarFor(c).length;i++)c=round(m,c);
 const old=project(c),next=m.nextSeason(c,m.nextInvitation(c)??c.tier),ref=prior.nextSeason(old,prior.nextInvitation(old)??old.tier);
 assert.equal(m.age(next),17);assert.deepEqual(m.profile(next),prior.profile(ref));assert.deepEqual(next.skills,ref.skills);assert.equal(next.credits,ref.credits);assert.deepEqual(next.schedules,ref.schedules);assert.deepEqual(next.results,c.results);s.decode(JSON.stringify(next));
 assert.equal(m.ageForSeason(25),40);assert.equal(m.ageForSeason(26),41);
});
test('optional specialist focus improves only earned playable practice gain; no changed release',()=>{
 let c=fresh(),base=prior.createGolfer('Gav','life-regression');c=m.startPlan(c);const plan=m.currentPlan(c),cost=plan.cost;assert.equal(c.credits,200-cost);assert.throws(()=>m.startPlan(c));
 c=m.beginTraining(c,'practice',plan.focus);base=prior.beginTraining(base,'practice',plan.focus);
 for(let i=0;i<3;i++){assert.deepEqual(exercise(c,i).spec,exercise(base,i).spec);c=m.trainingRelease(c,0);base=prior.trainingRelease(base,0);if(i<2){c=m.reviewTraining(c);base=prior.reviewTraining(base)}}
 const summary=m.trainingSummary(c),old=prior.trainingSummary(base);assert.equal(summary.points,old.points);assert.deepEqual(summary.shots,old.shots);assert.equal(summary.gain,Math.round(old.gain*1.25*100)/100);
 const next=m.completeTraining(c);assert.equal(next.skills[plan.focus],Math.round((base.skills[plan.focus]+summary.gain)*100)/100);assert.equal(m.currentPlan(next).uses.length,1);assert.equal(next.credits,200-cost);s.decode(JSON.stringify(next));
 const bad=structuredClone(next);bad.life.plans[0].cost++;assert.throws(()=>s.decode(JSON.stringify(bad)));
});
test('coach loyalty benefits only new coaching sessions, and imported unfinished practice stays byte-equivalent',()=>{
 let old={...prior.createGolfer('Gav','life-regression'),coach:75};old=prior.beginTraining(old,'coach','drive');old=prior.trainingRelease(old,0);old=prior.reviewTraining(old);
 const store=memory();let source=oldStore.commit(store,old,null),fresh=m.migrate(old);
 assert.deepEqual(project(fresh),old);assert.equal(fresh.life.inheritedTraining,true);const imported=s.importLegacy(store);assert.deepEqual(imported.career,fresh);assert.equal(store.getItem(oldStore.SAVE_KEY),source);
 for(let i=1;i<3;i++){old=prior.trainingRelease(old,0);fresh=m.trainingRelease(fresh,0);if(i<2){old=prior.reviewTraining(old);fresh=m.reviewTraining(fresh)}}
 assert.equal(m.trainingSummary(fresh).gain,prior.trainingSummary(old).gain);
 old=prior.completeTraining(old);fresh=m.completeTraining(fresh);assert.deepEqual(project(fresh),old);assert.equal(fresh.life.inheritedTraining,false);
 const a=balls(m,m.beginTraining(fresh,'coach','putt')),b=balls(prior,prior.beginTraining(old,'coach','putt'));assert.equal(m.trainingSummary(a).gain,Math.round(prior.trainingSummary(b).gain*1.15*100)/100);assert.equal(m.trainingSummary(a).cost,prior.trainingSummary(b).cost);
 assert.equal(store.getItem(oldStore.SAVE_KEY),source);s.decode(JSON.stringify(m.completeTraining(a)));
});
test('enhanced recovery is optional, priced upfront and mutually exclusive with free rest',()=>{
 let c={...fresh(),energy:55};const offer=m.recoveryOffer(c);assert.equal(offer.gain,36);assert.equal(offer.cost,18);assert.equal(offer.available,true);
 const free=m.recover(c),paid=m.enhancedRecovery(c);assert.equal(free.energy,79);assert.equal(free.credits,c.credits);assert.equal(paid.energy,91);assert.equal(paid.credits,c.credits-offer.cost);assert.throws(()=>m.recover(paid));assert.throws(()=>m.enhancedRecovery(free));assert.equal(m.seasonSpending(paid).recovery,18);s.decode(JSON.stringify(paid));
 const low={...c,credits:0};assert.equal(m.recoveryOffer(low).available,false);assert.equal(m.recover(low).credits,0);assert.doesNotThrow(()=>m.beginEvent(low));
});
test('club support is returned only on an actual accepted qualifying invitation',()=>{
 let c=fresh();for(let i=0;i<4;i++)c=round(m,c);c={...c,reputation:60,energy:100};const invite=m.offers(c).find(o=>o.kind==='invite');assert.ok(invite?.available);
 const declined=m.decideOpportunity(c,invite.id,false);assert.equal(declined.credits,c.credits);assert.equal(declined.life.support.length,0);
 const next=m.decideOpportunity(c,invite.id,true),ref=prior.decideOpportunity(project(c),invite.id,true);assert.equal(next.credits,ref.credits+15);assert.deepEqual(next.opportunities,ref.opportunities);assert.throws(()=>m.decideOpportunity(next,invite.id,true));s.decode(JSON.stringify(next));
});
test('five commentary entries without changing event log, no pending legacy duplicate',()=>{
 const events=Array.from({length:8},(_,i)=>({text:'Line '+i}));const r={events,phase:'opportunity',director:{version:'3.3.0'}};
 assert.deepEqual(commentaryEntries(r),events.slice(-5));assert.equal(events.length,8);
 assert.deepEqual(commentaryEntries({...r,director:{version:'3.0.0'}}),events.slice(2,7));assert.equal(commentaryEntries({...r,events:events.slice(0,2)}).length,2);
});
test('migration preserves exact active round and prior namespace; new journal stays optional',()=>{
 const old=prior.beginEvent(prior.createGolfer('Gav','life-regression')),c=m.migrate(old),store=memory();const raw=oldStore.commit(store,old,null);const i=s.importLegacy(store);
 assert.deepEqual(m.currentRound(c),prior.currentRound(old));assert.deepEqual(project(c),old);assert.equal(store.getItem(oldStore.SAVE_KEY),raw);assert.deepEqual(s.read(store).career,i.career);
 let x=fresh();for(let i=0;i<8;i++){if(x.phase==='season')break;x=round(m,x);const notice=m.pendingDispatch(x);if(notice){const dismissed=m.reviewDispatch(x,notice.id,'dismissed');for(const key of ['energy','skills','credits','results','round'])assert.deepEqual(dismissed[key],x[key]);x=dismissed;}s.decode(JSON.stringify(x))}
 assert.ok(x.dispatches.length>0);assert.ok(x.dispatches.every((a,i)=>!i||a.after-x.dispatches[i-1].after>=2));
});
