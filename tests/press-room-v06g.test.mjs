import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../press-room/model.mjs';
import * as prior from '../practice-standard/model.mjs';
import * as old from '../career-director/model.mjs';
import * as s from '../press-room/storage.mjs';
import * as d from '../press-room/director.mjs';
import {exercise} from '../press-room/facilities.mjs';
const fresh=()=>m.createGolfer('Gav','test');
const replay=(c,impact=0,api=m)=>{
 let r=api.currentRound(c),actions=[...c.round.actions];
 while(r.phase!=='finished'){const a=r.phase==='opportunity'?['release',impact]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';actions.push(a);r=d.applyAction(r,a)}
 return api.recordRound({...c,round:{...c.round,actions}});
};
const round=c=>replay(m.beginEvent(c));
const store=entries=>{const map=new Map(entries);return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
test('ambition achievement appears only on the relevant result and is archived immediately, without changing goal windows',()=>{
 let c=round(fresh());assert.equal(m.resultAmbition(c)?.status,'achieved');
 const p=replay(prior.beginEvent(m.project(fresh())),0,prior);assert.deepEqual(m.project(c),p);
 c=m.returnHome(c);assert.equal(m.activeAmbition(c),null);assert.equal(m.currentAmbition(c).status,'achieved');assert.equal(m.ambitionHistory(c)[0].status,'achieved');
 c=round(c);assert.equal(m.resultAmbition(c),null);c=m.returnHome(c);assert.equal(m.activeAmbition(c),null);c=m.returnHome(round(c));assert.ok(m.activeAmbition(c));s.decode(JSON.stringify(c));
});
test('home ambition remains private and is offered only at the relevant venue; archived on actual progress',()=>{
 let found=false;
 for(let seed=0;seed<20&&!found;seed++){
  let c=m.createGolfer('Gav','home-ambition-'+seed);
  for(let year=1;year<=3&&!found;year++){
   while(c.phase==='home'){
    const goal=m.activeAmbition(c),event=m.activeEvent(c);
    if(goal?.kind==='home'){
     assert.equal(Boolean(m.eventAmbition(c)),event.location==='brackenwood');found=true;
    }
    c=round(c);if(goal?.kind==='home'&&event.location!=='brackenwood')assert.equal(m.resultAmbition(c),null);
    c=m.returnHome(c);
   }
   if(!found)c=m.nextSeason(c,c.tier);
  }
 }
 assert.ok(found);
});
test('a real report and optional interview never alter the prior state or publish a private note',()=>{
 const c=round(fresh()),before=m.project(c),i=m.pendingInterview(c),original=m.latestArticle(c);
 assert.ok(i);assert.equal(original.ref,c.result.id);assert.match(original.detail,new RegExp(c.result.event));
 const reply=m.answerInterview(c,i.id,'steady');
 assert.deepEqual(m.project(reply),before);assert.equal(m.latestArticle(reply).quote,'One tournament at a time.');assert.equal(m.pendingInterview(reply),null);
 assert.throws(()=>m.answerInterview(reply,i.id,'work'));s.decode(JSON.stringify(reply));
 const next=m.returnHome(reply);assert.equal(m.latestArticle(next).quote,'One tournament at a time.');
 assert.deepEqual(m.project(next),prior.returnHome(before));assert.deepEqual(m.latestArticle(m.recover(next)),m.latestArticle(next));
 const declined=m.returnHome(c);assert.equal(m.latestArticle(declined).interview,'declined');assert.equal(m.latestArticle(declined).quote,null);
 assert.deepEqual(m.project(declined),prior.returnHome(before));
});
test('explicit import copies prior active gold-only practice, old scoring, active event, result and historical saves without backfilled articles',()=>{
 const home=prior.createGolfer('Gav','copy');
 const active=prior.trainingRelease(prior.beginTraining(home,'practice','approach'),.1);
 for(const p of [home,active,prior.beginEvent(home),replay(prior.beginEvent(home),0,prior)]){
  const raw=JSON.stringify(p),cache=store([[prior.SAVE_KEY,raw],['unrelated','keep']]);const {career:c}=s.importLegacy(cache);
  assert.deepEqual(m.project(c),p);assert.deepEqual(m.newsArchive(c),[]);assert.equal(cache.getItem(prior.SAVE_KEY),raw);assert.equal(cache.getItem('unrelated'),'keep');s.decode(JSON.stringify(c));
 }
 let c=m.migrate(active),p=active;c=m.reviewTraining(c);p=prior.reviewTraining(p);
 for(let j=1;j<3;j++){const z=exercise(c,j).spec.zones,impact=(z.green+z.gold)/2;c=m.trainingRelease(c,impact);p=prior.trainingRelease(p,impact);if(j===1){c=m.reviewTraining(c);p=prior.reviewTraining(p)}}
 c=m.completeTraining(c);p=prior.completeTraining(p);assert.deepEqual(m.project(c),p);assert.deepEqual(m.newsArchive(c),[]);
 const older=old.beginTraining(old.createGolfer('Gav','legacy'),'practice','putt');assert.equal(m.goldScoring(m.migrate(older)),false);
});
test('season review and promotion use actual standings and archive chronology; offers remain private and accessible',()=>{
 let c=fresh();
 while(c.phase==='home'){for(const o of m.offers(c)){const p=prior.decideOpportunity(m.project(c),o.id,o.available);c=m.decideOpportunity(c,o.id,o.available);assert.deepEqual(m.project(c),p)}c=m.returnHome(round(c));s.decode(JSON.stringify(c))}
 assert.equal(m.latestArticle(c).type,'season');assert.equal(m.latestArticle(c).ref,c.season);assert.ok(m.newsArchive(c).some(a=>a.type==='invitation'));
 const tier=m.nextInvitation(c)||c.tier,base=m.project(c),next=m.nextSeason(c,tier);assert.deepEqual(m.project(next),prior.nextSeason(base,tier));if(tier!==c.tier){assert.equal(m.latestArticle(next).type,'promotion');assert.equal(m.latestArticle(next).season,next.season)}s.decode(JSON.stringify(next));
});
test('storage validates source, article uniqueness, interview expiry and preserves stale-write protection',()=>{
 const c=round(fresh()),raw=JSON.stringify(c);for(const edit of [p=>p.pressRoom.articles[0].ref='fake',p=>p.pressRoom.articles[0].angle='win',p=>p.pressRoom.articles.push(p.pressRoom.articles[0]),p=>p.pressRoom.articles=[],p=>p.pressRoom.articles[0].interview='fake']){const p=JSON.parse(raw);edit(p);assert.throws(()=>s.decode(JSON.stringify(p)))}
 const cache=store([[m.SAVE_KEY,raw]]);assert.throws(()=>s.commit(cache,c,'stale'));assert.equal(cache.getItem(m.SAVE_KEY),raw);
});
