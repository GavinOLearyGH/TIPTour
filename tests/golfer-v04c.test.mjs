import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as m from '../golfer/model.mjs';
import {decode} from '../golfer/storage.mjs';
const start=(seed='living-0')=>m.createGolfer('Tester',seed);
function advance(c){if(m.available(c,'rest'))c=m.recover(c);return m.returnHome(m.simulate(c))}
function third(c=start()){for(let i=0;i<3;i++)c=advance(c);return c}
test('career milestones reflect actual results, journey never promises unimplemented tiers',()=>{
 let c=start();assert.equal(m.ambition(c).id,'debut');assert.deepEqual(m.offers(c),[]);
 assert.equal(m.journey(c).filter(x=>x.status==='Future').length,3);
 c=advance(c);assert.equal(m.milestones(c).find(x=>x.id==='debut').achieved,true);
 assert.equal(m.milestones(c).find(x=>x.id==='top5').achieved,c.results[0].place<=5);
 assert.equal(m.offers(c)[0].id,'club-challenge');
});
test('club challenge has one genuine reward or failure, never alters official prize or points',()=>{
 for(const seed of ['living-0','living-1']){
  let c=advance(start(seed)),baseline=m.simulate(c),accepted=m.decideOpportunity(c,'club-challenge',true);
  assert.equal(accepted.credits,c.credits);assert.throws(()=>m.decideOpportunity(accepted,'club-challenge',true));
  const r=m.simulate(accepted),{opportunity,...official}=r.result;
  assert.deepEqual(official,baseline.result);assert.equal(r.credits,baseline.credits+(r.result.place<=5?25:0));
  assert.equal(opportunity.success,r.result.place<=5);assert.equal(r.opportunities[0].reward,opportunity.reward);
  assert.deepEqual(decode(JSON.stringify(r)),r);
  assert.throws(()=>m.simulate(r));const home=m.returnHome(r);assert.ok(!m.offers(home).some(x=>x.id==='club-challenge'));
 }
});
test('declined opportunities cost nothing, and cannot be repeated',()=>{
 const c=third(),d=m.decideOpportunity(c,'club-challenge',false),e=m.decideOpportunity(d,'invite-1',false);
 assert.equal(e.credits,c.credits);assert.equal(e.energy,c.energy);assert.deepEqual(e.results,c.results);
 assert.equal(m.offers(e).length,0);assert.throws(()=>m.decideOpportunity(e,'invite-1',true));
});
test('actual separate invitational is deterministic, gated and does not touch calendar, XP, ranking or period',()=>{
 const c=third(),o=m.offers(c).find(x=>x.id==='invite-1');assert.ok(o.available);
 for(const blocked of [{...c,credits:m.INVITE_COST-1},{...c,energy:26}]){
  assert.equal(m.offers(blocked).find(x=>x.id==='invite-1').available,false);
  assert.throws(()=>m.decideOpportunity(blocked,'invite-1',true));
 }
 const n=m.decideOpportunity(c,o.id,true),r=n.opportunities.at(-1);
 assert.deepEqual(n,m.decideOpportunity(c,o.id,true));assert.equal(r.status,'completed');assert.ok(r.place>=1&&r.place<=8);
 assert.equal(n.credits,c.credits-m.INVITE_COST+r.prize);assert.equal(n.energy,c.energy-12);
 for(const key of ['results','seasons','season','event','tier','period','skills','phase'])assert.deepEqual(n[key],c[key]);
 assert.equal(n.reputation,c.reputation+r.reputation);assert.deepEqual(m.careerLevel(n),m.careerLevel(c));assert.deepEqual(m.standings(n),m.standings(c));assert.deepEqual(decode(JSON.stringify(n)),n);
 assert.equal(m.milestones(n).find(x=>x.id==='invitation').achieved,true);assert.throws(()=>m.decideOpportunity(n,o.id,true));
 assert.throws(()=>decode(JSON.stringify({...n,opportunities:[r,r]})));
});
test('V0.4A and V0.4B saves retain history, balances and pending result',()=>{
 const c=m.simulate(advance(start())),{opportunities,dispatches,...base}=c;
 for(const version of ['0.4A.0','0.4B.0'])assert.deepEqual(decode(JSON.stringify({...base,version})),{...c,dispatches:[]});
});
test('unchanged official gameplay: exact 16-event career parity with V0.4B snapshot',()=>{
 let c=m.createGolfer('Parity','living-career-parity');
 for(let i=0;i<16;i++){
  if(m.available(c,'rest')&&c.energy<80)c=m.recover(c);
  const skill=m.SKILLS[i%5].id;if(m.available(c,'practice',skill))c=m.develop(c,'practice',skill);
  if(i===1&&m.available(c,'buy','putter'))c=m.buy(c,'putter');
  c=m.returnHome(m.simulate(c));if(c.phase==='season')c=m.nextSeason(c,c.seasons.at(-1).promoted?'regional':c.tier);
 }
 const {version,opportunities,dispatches,...a}=c;
 assert.equal(createHash('sha256').update(JSON.stringify(a)).digest('hex'),'ab96c43827abba55ad3ce393cd21a4435eef8e4842e29122210a4a30eb376099');
});
