import assert from 'node:assert/strict';
import * as m from '../golfer/model.mjs';
import {decode} from '../golfer/storage.mjs';
const journalStats={generated:0,read:0,dismissed:0,expired:0,new:0,kinds:{},form:{}};
function checkJournal(c,mode){
 const f=m.recentForm(c);journalStats.form[f.label]=(journalStats.form[f.label]??0)+1;
 assert.ok(f.recent.length<=4);assert.ok(c.dispatches.filter(x=>x.status==='new').length<=1);
 const d=m.pendingDispatch(c);if(d){
  if(mode==='read'||mode==='dismissed'){const next=m.reviewDispatch(c,d.id,mode);assert.equal(next.credits,c.credits);assert.equal(next.energy,c.energy);assert.deepEqual(next.results,c.results);return next}}
 return c;
}
function collectJournal(c){
 for(const d of c.dispatches){journalStats.generated++;journalStats[d.status]++;journalStats.kinds[d.kind]=(journalStats.kinds[d.kind]??0)+1}
}
const policies=['balanced','training','coaching','equipment','rest','skip','intensive'],seeds=6,seasons=4;
for(const policy of policies){
 const stats={first:0,last:0,firstAbility:0,lastAbility:0,credits:0,regional:0,wins:0};
 for(let seed=0;seed<seeds;seed++){
  let c=m.createGolfer('Career tester','world-test-'+seed);
  for(let y=0;y<seasons;y++){
   for(let e=0;e<8;e++){
    const k=m.SKILLS[(e+y)%m.SKILLS.length].id,gear=m.BAG.find(b=>m.available(c,'buy',b.id));
    if(['balanced','equipment'].includes(policy)&&gear&&(policy==='equipment'||e%3===0))c=m.buy(c,gear.id);
    if(policy==='intensive'&&m.available(c,'rest'))c=m.recover(c);
    if(policy==='rest'||policy==='balanced'&&c.energy<80||['training','coaching','equipment'].includes(policy)&&c.energy<40){if(m.available(c,'rest'))c=m.recover(c)}
    if(['training','balanced','coaching','equipment'].includes(policy)){
     const a=policy==='coaching'&&m.available(c,'coach',k)?'coach':'practice';
     if(m.available(c,a,k))c=m.develop(c,a,k);
     if(policy==='training'&&m.available(c,'practice',k))c=m.develop(c,'practice',k);
    }
    if(policy==='intensive'){let n=0;while(m.available(c,'practice',k)&&n++<12)c=m.develop(c,'practice',k);assert.ok(n<=10)}
    const result=m.simulate(c);assert.equal(result.results.length,y*8+e+1);assert.equal(result.result.card.length,9);assert.equal(result.result.simulated,true);assert.ok(result.credits>=0&&result.energy>=15&&result.energy<=100);assert.ok(Object.values(result.skills).every(v=>v<=90));
    if(y===0)stats.first+=result.result.score;if(y===seasons-1)stats.last+=result.result.score;if(result.result.place===1)stats.wins++;
    c=checkJournal(m.returnHome(decode(JSON.stringify(result))),policy==='balanced'?'read':policy==='skip'?'dismissed':'ignore');
   }
   assert.equal(c.phase,'season');assert.equal(c.seasons.length,y+1);if(y===0)stats.firstAbility+=m.ability(c);if(y===seasons-1)stats.lastAbility+=m.ability(c);
   c=m.nextSeason(c,c.seasons.at(-1).promoted?'regional':c.tier);
  }
  collectJournal(c);stats.credits+=c.credits;stats.regional+=c.tier==='regional';
 }
 console.log(policy,JSON.stringify({season1Score:+(stats.first/(seeds*8)).toFixed(2),season4Score:+(stats.last/(seeds*8)).toFixed(2),season1Ability:+(stats.firstAbility/seeds).toFixed(2),season4Ability:+(stats.lastAbility/seeds).toFixed(2),averageCredits:Math.round(stats.credits/seeds),regional:stats.regional,wins:stats.wins}));
 if(policy==='balanced')assert.ok(stats.lastAbility>stats.firstAbility);
}
console.log('PASS: '+(policies.length*seeds*seasons)+' seasons / '+(policies.length*seeds*seasons*8)+' simulated tournaments; legal resources, persistent progress and season continuity.');
let visits=0,declines=0,challenges=0,successful=0,net=0;
for(const policy of ['accept','decline']){
 for(let seed=0;seed<6;seed++){
  let c=m.createGolfer('Living career tester','living-'+seed);
  for(let y=0;y<4;y++){
   for(let e=0;e<8;e++){
    if(m.available(c,'rest'))c=m.recover(c);
    for(const offer of m.offers(c)){
     if(policy==='accept'&&!offer.available)continue;
     const old=c;c=m.decideOpportunity(c,offer.id,policy==='accept');
     assert.equal(c.event,old.event);assert.deepEqual(c.results,old.results);
     if(policy==='decline'){declines++;assert.equal(c.credits,old.credits)}
     else if(offer.kind==='invite'){visits++;net+=c.credits-old.credits}
    }
    c=m.simulate(c);if(c.result.opportunity){challenges++;successful+=c.result.opportunity.success?1:0;}
    assert.equal(c.results.length,y*8+e+1);assert.ok(c.energy>=15&&c.credits>=0);c=checkJournal(m.returnHome(decode(JSON.stringify(c))),policy==='accept'?'read':'dismissed');
   }
   assert.equal(c.phase,'season');c=m.nextSeason(c,c.seasons.at(-1).promoted?'regional':c.tier);
  }
  collectJournal(c);
 }
}
assert.ok(visits>0&&declines>0&&challenges===6&&successful>0);
console.log('PASS: 48 additional opportunity seasons / 384 scheduled events; '+visits+' optional invitation rounds, '+declines+' declined offers, '+successful+'/'+challenges+' successful challenges, '+net+' net invitation credits.');

assert.ok(journalStats.generated>0&&journalStats.read>0&&journalStats.dismissed>0&&Object.keys(journalStats.kinds).length===5);
assert.equal(journalStats.generated,journalStats.read+journalStats.dismissed+journalStats.expired+journalStats.new);
console.log('CAREER RHYTHM:',JSON.stringify(journalStats));
