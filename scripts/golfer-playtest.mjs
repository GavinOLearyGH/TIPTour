import assert from 'node:assert/strict';
import * as m from '../golfer/model.mjs';
import {decode} from '../golfer/storage.mjs';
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
    c=m.returnHome(decode(JSON.stringify(result)));
   }
   assert.equal(c.phase,'season');assert.equal(c.seasons.length,y+1);if(y===0)stats.firstAbility+=m.ability(c);if(y===seasons-1)stats.lastAbility+=m.ability(c);
   c=m.nextSeason(c,c.seasons.at(-1).promoted?'regional':c.tier);
  }
  stats.credits+=c.credits;stats.regional+=c.tier==='regional';
 }
 console.log(policy,JSON.stringify({season1Score:+(stats.first/(seeds*8)).toFixed(2),season4Score:+(stats.last/(seeds*8)).toFixed(2),season1Ability:+(stats.firstAbility/seeds).toFixed(2),season4Ability:+(stats.lastAbility/seeds).toFixed(2),averageCredits:Math.round(stats.credits/seeds),regional:stats.regional,wins:stats.wins}));
 if(policy==='balanced')assert.ok(stats.lastAbility>stats.firstAbility);
}
console.log('PASS: '+(policies.length*seeds*seasons)+' seasons / '+(policies.length*seeds*seasons*8)+' simulated tournaments; legal resources, persistent progress and season continuity.');
