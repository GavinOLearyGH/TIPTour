import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as m from '../golfer/model.mjs';
import {decode,read} from '../golfer/storage.mjs';
const start=()=>m.createGolfer('Rhythm tester','living-0');
const advance=c=>m.returnHome(m.simulate(c));
const base=c=>{const {dispatches,...old}=c;return old};
test('first completed event produces one persisted optional dispatch, and decisions only change journal',()=>{
 const c=advance(start()),d=m.pendingDispatch(c);
 assert.ok(d);assert.equal(d.kind,'opportunity');assert.equal(d.subject,'club-challenge');assert.equal(d.resultId,c.results[0].id);
 assert.deepEqual(decode(JSON.stringify(c)),c);
 for(const decision of ['read','dismissed']){
  const n=m.reviewDispatch(c,d.id,decision);assert.deepEqual(base(n),base(c));assert.equal(m.pendingDispatch(n),null);assert.equal(n.dispatches[0].status,decision);assert.throws(()=>m.reviewDispatch(n,d.id,decision));
  const a=m.simulate(n),b=m.simulate(c);assert.deepEqual(base(a),base(b));
 }
 assert.equal(m.pendingDispatch(m.decideOpportunity(c,'club-challenge',true)),null);
 assert.throws(()=>m.reviewDispatch(m.simulate(c),d.id,'read'));
});
test('journal cadence and source provenance persist across seasons; unread can be ignored',()=>{
 let c=start(),seen=new Set(),count=0;
 for(let y=0;y<4;y++){
  for(let e=0;e<8;e++){
   const a=m.simulate(c);c=m.returnHome(a);
   const d=m.pendingDispatch(c);if(d){count++;seen.add(d.kind)}
   assert.deepEqual(decode(JSON.stringify(c)),c);
   assert.ok(c.dispatches.filter(x=>x.status==='new').length<=1);
   for(let i=1;i<c.dispatches.length;i++){assert.ok(c.dispatches[i].after-c.dispatches[i-1].after>=2);assert.notEqual(c.dispatches[i].kind,c.dispatches[i-1].kind)}
  }
  assert.equal(c.phase,'season');assert.equal(m.pendingDispatch(c),null);c=m.nextSeason(c,c.seasons.at(-1).promoted?'regional':c.tier);
 }
 assert.ok(count>=3&&count<=16);assert.ok(seen.size>=2);assert.ok(c.dispatches.some(d=>d.status==='expired'));
 const first=c.dispatches[0];assert.throws(()=>decode(JSON.stringify({...c,dispatches:[first,first]})));assert.throws(()=>decode(JSON.stringify({...c,dispatches:[{...first,resultId:'fake'}]})));
});
test('form reflects a real tier-specific recent window, not training, credits or invitation results',()=>{
 let c=start();assert.equal(m.recentForm(c).label,'Unrated');
 for(let i=0;i<6;i++){if(m.available(c,'rest'))c=m.recover(c);c=advance(c)}
 const f=m.recentForm(c);assert.equal(f.recent.length,4);assert.deepEqual(f.recent.map(x=>x.id),c.results.slice(-4).map(x=>x.id));
 for(const p of f.recent){assert.ok(p.expected>=1&&p.expected<=8);assert.ok(p.delta>=-7&&p.delta<=7)}
 assert.deepEqual(m.recentForm({...c,credits:9999,energy:99,reputation:100,skills:{drive:90,approach:90,touch:90,putt:90,craft:90}}),f);
 assert.equal(m.recentForm({...c,tier:'regional'}).label,'Unrated');
 const inv=m.offers(c).find(x=>x.kind==='invite');if(inv?.available)assert.deepEqual(m.recentForm(m.decideOpportunity(c,inv.id,true)),f);
 // Opponent field expectations are calculated from prior results only,
 // and a tie is treated as the mid-place of its occupied finishing slots.
 const result=c.results[0],p=m.performance([result])[0];assert.equal(p.expected,5);
 const same=m.performance(c.results);assert.deepEqual(same.slice(0,1),m.performance([result]));
});
test('competitor records are actual head-to-head, scoped to tier even with the same internal IDs',()=>{
 let c=start();for(let i=0;i<8;i++)c=advance(c);
 const rows=m.competitors(c);assert.equal(rows.length,7);
 for(const r of rows){assert.equal(r.meetings,8);assert.equal(r.ahead+r.behind+r.ties,8);assert.ok(r.id.startsWith('local-'));const actual=c.results.map(x=>x.board.find(o=>'local-'+o.id===r.id).relative-x.score);assert.equal(r.ahead,actual.filter(x=>x>0).length);assert.equal(r.ties,actual.filter(x=>x===0).length)}
 // Use the regional round engine with a synthetic promotion flag only for
 // this identity test; normal eligibility is covered by existing tests.
 c=m.nextSeason({...c,seasons:c.seasons.map(s=>({...s,promoted:true}))},'regional');assert.equal(m.competitors(c).length,0);c=advance(c);
 assert.equal(m.competitors(c).length,7);assert.equal(m.competitors(c,'local').length,7);assert.ok(m.competitors(c).every(r=>r.id.startsWith('regional-')&&r.meetings===1));assert.notEqual(m.competitors(c).find(r=>r.id==='regional-r1').name,rows.find(r=>r.id==='local-r1').name);
});
test('V0.4C saves retain every field, including home, pending result, completed season and opportunities; read never rewrites',()=>{
 let c=advance(start());c=m.decideOpportunity(c,'club-challenge',true);
 const home=c,result=m.simulate(c);
 c=m.returnHome(result);while(c.phase==='home')c=advance(c);
 for(const fixture of [home,result,c]){
  const old={...base(fixture),version:'0.4C.0'},raw=JSON.stringify(old),map=new Map([[m.SAVE_KEY,raw]]),storage={getItem:k=>map.get(k)??null,setItem:()=>assert.fail('read wrote storage')};
  const r=read(storage);assert.equal(r.status,'saved');assert.equal(r.raw,raw);assert.deepEqual(base(r.career),{...old,version:m.VERSION});assert.deepEqual(r.career.dispatches,[]);
 }
});
test('exact V0.4C three-season parity including accepted challenge, 3 invitations and promotion',()=>{
 let c=m.createGolfer('Rhythm parity','living-0');
 for(let i=0;i<24;i++){
  if(m.available(c,'rest')&&c.energy<80)c=m.recover(c);
  // Explicitly use the journal on alternating rounds, without affecting gameplay.
  const d=m.pendingDispatch(c);if(d&&i%2===0)c=m.reviewDispatch(c,d.id,'dismissed');
  for(const o of m.offers(c))if(o.available)c=m.decideOpportunity(c,o.id,true);
  const skill=m.SKILLS[i%5].id;if(i%3===0&&m.available(c,'practice',skill))c=m.develop(c,'practice',skill);
  if(i===1&&m.available(c,'buy','putter'))c=m.buy(c,'putter');
  c=m.returnHome(m.simulate(c));if(c.phase==='season')c=m.nextSeason(c,c.seasons.at(-1).promoted?'regional':c.tier);
 }
 const {version,dispatches,...a}=c;
 assert.equal(createHash('sha256').update(JSON.stringify(a)).digest('hex'),'b9542f57c1f0de44a486a8308e50ab84be5dc8b651d1e5d1311f0954da315ee7');
 assert.equal(c.opportunities.filter(x=>x.kind==='invite').length,3);assert.equal(c.seasons.at(-1).tier,'regional');
});
