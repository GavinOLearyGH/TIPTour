import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../career-director/model.mjs';
import * as old from '../player-journey/model.mjs';
import * as s from '../career-director/storage.mjs';
import * as d from '../career-director/director.mjs';
import {project,goalProgress,goalText,pendingStory,ensureAmbition} from '../career-director/stories.mjs';
import {playerCommentary,commentaryLabel,commentaryEntries} from '../career-director/commentary.mjs';
import {exercise} from '../career-director/facilities.mjs';
const fresh=()=>m.createGolfer('Gav','director-unit');
const action=r=>r.phase==='opportunity'?['release',.5]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
function finish(c,api=m){
 let r=api.currentRound(c),actions=[...c.round.actions];while(r.phase!=='finished'){const a=action(r);actions.push(a);r=d.applyAction(r,a);assert.ok(actions.length<=200)}
 return api.recordRound({...c,round:{...c.round,actions}});
}
const round=c=>m.returnHome(finish(m.beginEvent(c)));
const storeOf=entries=>{const map=new Map(entries);return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
test('new ambition is deterministic, optional and consumes no resource',()=>{
 const c=fresh(),g=m.currentAmbition(c);assert.deepEqual(c,fresh());assert.deepEqual(project(c),old.createGolfer('Gav','director-unit'));assert.equal(g.kind,'top-five');assert.equal(g.remaining,3);assert.deepEqual(ensureAmbition(c),c);
 const p=m.develop(c,'practice','craft');assert.deepEqual(project(p),old.develop(project(c),'practice','craft'));assert.deepEqual(m.currentAmbition(p),g);
 s.decode(JSON.stringify(p));
});
test('actual official rounds drive fixed ambition windows, rivalry and story history without changing baseline',()=>{
 let c=fresh(),p=project(c),first=c.careerDirector.goals[0];
 for(let i=0;i<7;i++){
  c=finish(m.beginEvent(c));p=finish(old.beginEvent(p),old);assert.deepEqual(project(c),p);
  const r=c.results.at(-1),g=c.careerDirector.goals[0],progress=goalProgress(c,g);
  assert.equal(progress.done,Number(c.results.slice(0,3).some(x=>x.place<=5)));
  if(i<3)assert.deepEqual(g,first);
  c=m.returnHome(c);p=old.returnHome(p);assert.deepEqual(project(c),p);
  assert.equal(c.careerDirector.stories.filter(x=>x.status==='new').length<=1,true);assert.equal(r.id,c.results.at(-1).id);
  s.decode(JSON.stringify(c));
 }
 assert.ok(c.careerDirector.goals.length>=3);assert.equal(c.careerDirector.goals[1].start,3);assert.notEqual(c.careerDirector.goals[1].kind,first.kind);
 const rival=m.featuredRival(c),cards=c.results.slice(-5),deltas=cards.map(r=>r.board.find(b=>r.tier+'-'+b.id===rival.id).relative-r.score);
 assert.equal(rival.close,deltas.filter(d=>Math.abs(d)<=1).length);assert.equal(rival.recentAhead,deltas.filter(d=>d>0).length);
 assert.equal(rival.ahead,m.competitors(c).find(r=>r.id===rival.id).ahead);
});
test('putt ambitions count only personally holed putts in the pinned official window; ties do not beat a rival',()=>{
 const c=fresh(),r={id:'1-0',tier:'local',place:2,score:0,board:[{id:'r1',relative:0,name:'Opponent'}]};
 const x={...c,results:[r,{...r,id:'1-1'}],playerJourney:{...c.playerJourney,rounds:[{id:'1-0',shots:[{source:'manual',skill:'putt',holed:true},{source:'manual',skill:'putt',holed:false},{source:'auto',skill:'putt',holed:true},{source:'manual',skill:'touch',holed:true}]},{id:'1-1',shots:[{source:'manual',skill:'putt',holed:true}]}]}};
 const g={kind:'putts',target:2,start:0,end:2};assert.equal(goalProgress(x,g).done,2);assert.equal(goalProgress(x,{...g,end:1}).done,1);assert.equal(goalProgress(x,{...g,end:1}).status,'closed');
 const rival={...g,kind:'rival',subject:{id:'local-r1',name:'Opponent'},target:1};assert.equal(goalProgress(x,rival).done,0);
});
test('club update respects real offer priority; reviewing or dismissing a director story is observational',()=>{
 let c=round(fresh());const story=pendingStory(c);assert.ok(story);
 if(m.pendingDispatch(c)?.kind==='opportunity'){assert.ok(!m.pendingDispatch(c).id.startsWith('career-'));c=m.reviewDispatch(c,m.pendingDispatch(c).id,'dismissed')}
 assert.equal(m.pendingDispatch(c).id,story.id);const p=project(c);
 const done=m.reviewDispatch(c,story.id,'read');assert.deepEqual(project(done),p);assert.equal(m.pendingDispatch(done),null);assert.ok(m.journalHistory(done).some(x=>x.id===story.id&&x.status==='read'));
 assert.throws(()=>m.reviewDispatch(done,story.id,'dismissed'));s.decode(JSON.stringify(done));
});
test('copy V0.6E preserves old bytes and full active practice, and starts no retroactive story',()=>{
 let p=old.createGolfer('Gav','director-import');p=old.beginTraining(p,'practice','drive');p=old.trainingRelease(p,.5);
 const raw=JSON.stringify(p),store=storeOf([[old.SAVE_KEY,raw],['unrelated','keep']]);let {career:c}=s.importLegacy(store);
 assert.deepEqual(project(c),p);assert.deepEqual(c.careerDirector.goals,[]);assert.equal(c.careerDirector.stories.length,0);assert.deepEqual(exercise(c,0),exercise(p,0));
 c=m.reviewTraining(c);p=old.reviewTraining(p);
 for(let i=1;i<3;i++){c=m.trainingRelease(c,.5);p=old.trainingRelease(p,.5);if(i===1){c=m.reviewTraining(c);p=old.reviewTraining(p)}}
 c=m.completeTraining(c);p=old.completeTraining(p);assert.deepEqual(project(c),p);assert.ok(m.currentAmbition(c));s.commit(store,c,store.getItem(m.SAVE_KEY));assert.equal(store.getItem(old.SAVE_KEY),raw);assert.equal(store.getItem('unrelated'),'keep');
});
test('copy a V0.6E active round, result and season boundary without backfilling ambitions or losing prior career',()=>{
 let p=old.beginEvent(old.createGolfer('Gav','director-active'));for(let i=0;i<4;i++)p=old.roundAction(p,action(old.currentRound(p)));
 let c=m.migrate(p);assert.equal(m.currentAmbition(c),null);assert.deepEqual(m.currentRound(c),old.currentRound(p));c=finish(c);p=finish(p,old);assert.deepEqual(project(c),p);s.decode(JSON.stringify(c));
 const imported=m.migrate(p);assert.equal(imported.careerDirector.stories.length,0);assert.equal(imported.careerDirector.fromResult,p.results.length);
 c=m.returnHome(imported);assert.equal(m.currentAmbition(c).start,p.results.length);
 p=old.returnHome(p);while(p.phase!=='season')p=old.returnHome(finish(old.beginEvent(p),old));
 c=m.migrate(p);s.decode(JSON.stringify(c));const tier=old.nextInvitation(p)||p.tier;c=m.nextSeason(c,tier);p=old.nextSeason(p,tier);assert.deepEqual(project(c),p);assert.equal(c.careerDirector.stories[0].kind,'chapter');assert.equal(c.careerDirector.stories[0].season,2);s.decode(JSON.stringify(c));
});
test('career ledger rejects invalid windows, cross-tier rivals, fabricated result IDs and stale concurrent writes',()=>{
 const c=round(fresh()),raw=JSON.stringify(c);s.decode(raw);
 for(const edit of [x=>x.careerDirector.goals[0].end++,x=>{x.careerDirector.goals[0].kind='rival';x.careerDirector.goals[0].subject={id:'elite-r1',name:'fake'}},x=>x.careerDirector.stories[0].resultId='fake',x=>x.careerDirector.stories[0].after=9999]){const x=JSON.parse(raw);edit(x);assert.throws(()=>s.decode(JSON.stringify(x)))}
 const store=storeOf([[m.SAVE_KEY,raw]]);assert.throws(()=>s.commit(store,c,'outdated'));assert.equal(store.getItem(m.SAVE_KEY),raw);
});
test('gold stripe follows every personal commentary category and leaves unrelated field posts unhighlighted',()=>{
 const rows=[
 [{type:'play',source:'manual',hole:1},true,'YOU'],
 [{type:'play',source:'auto',hole:2},true,'H2'],
 [{type:'moment',hole:2},true,'H2'],
 [{type:'score',hole:3},true,'H3'],
 [{type:'field',kind:'clubhouse',hole:3},true,'H3'],
 [{type:'field',kind:'position-change',hole:3},true,'FIELD'],
 [{type:'field',kind:'stakes',text:'Your club challenge: finish in the top five.',hole:1},true,'H1'],
 [{type:'field',kind:'field-score',hole:1},false,'FIELD'],
 [{type:'field',kind:'clubhouse-target',hole:1},false,'FIELD'],
 [{type:'field',kind:'course',hole:1},false,'FIELD']
 ];
 for(const [e,personal,label] of rows){assert.equal(playerCommentary(e),personal);assert.equal(commentaryLabel(e),label)}
 const c=m.beginEvent(fresh());let r=m.currentRound(c);while(r.phase!=='finished')r=d.applyAction(r,action(r));assert.deepEqual(commentaryEntries(r),r.events.slice(-5));assert.ok(r.events.some(e=>e.source==='manual'&&playerCommentary(e)));assert.ok(r.events.some(e=>e.source==='auto'&&playerCommentary(e)));assert.ok(r.events.some(e=>e.type==='field'&&!playerCommentary(e)));
});
