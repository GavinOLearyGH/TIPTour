import assert from 'node:assert/strict';
import * as m from '../career/model.mjs';
import {recommendedPlan,opportunitySchedule} from '../career/round.mjs';
import {decode} from '../career/storage.mjs';
const policies=['balanced','train','rest','coach','save','poor'];
const seasons=6,seeds=8,results=[];
for(const policy of policies){
 const stats=Array.from({length:seasons},()=>({wins:0,ability:0,cash:0,regional:0,top3:0,score:0,manual:0,events:0,readiness:0,allWins:0}));
 const types={},patterns=new Set();let maxAbility=0,minCash=Infinity,minReady=100;
 for(let seed=0;seed<seeds;seed++){
  let c=m.createCareer('Test','beginner','playtest-'+seed);
  for(let season=0;season<seasons;season++){
   const st=stats[season];
   for(let event=0;event<8;event++){
    const k=m.SKILLS[(event+season)%4];
    if(policy==='rest'||policy==='balanced'&&c.readiness<68)c=m.prepare(c,'rest');
    else if(policy==='coach'&&c.credits>=65)c=m.prepare(c,'coaching',k);
    else if(policy==='coach'&&c.credits<65||policy==='balanced'&&event%3===0&&c.credits>=65)c=m.prepare(c,c.credits>=65?'coaching':'practice',k);
    else if(policy!=='save')c=m.prepare(c,'practice',k);
    c=m.enter(c);let guard=0;
    while(c.phase==='round'&&guard++<200){
     const r=c.round;
     if(r.phase==='opportunity'){const h=r.course[r.hole.index],plan=recommendedPlan(h,r.hole.ball,r.profile);c=m.play(c,policy==='poor'?{...plan,power:Math.max(.01,plan.power*.63),angle:plan.angle+.15}:plan,policy==='poor'?.82:0)}
     else c=m.tick(c);
    }
    assert.equal(c.phase,'result');assert.equal(c.results.length,season*8+event+1);assert.ok(c.result.manual<=5&&c.result.windows<=4);
    assert.ok(c.result.manual>0);assert.ok(c.credits>=0);assert.ok(c.readiness>=25&&c.readiness<=100);
    const x=c.result;st.events++;st.score+=x.score;st.manual+=x.manual;st.top3+=x.place<=3;patterns.add(x.types.join('/'));x.types.forEach(t=>types[t]=(types[t]||0)+1);
    minCash=Math.min(minCash,c.credits);minReady=Math.min(minReady,c.readiness);c=decode(JSON.stringify(c));c=m.continueCareer(c);
   }
   assert.equal(c.phase,'season');const s=c.seasons.at(-1);st.wins+=s.wins;st.allWins+=s.wins===8;st.ability+=m.ability(c);st.cash+=c.credits;st.readiness+=c.readiness;st.regional+=c.tier==='regional';maxAbility=Math.max(maxAbility,...Object.values(c.skills));
   c=m.nextSeason(c,s.promoted?'regional':c.tier);
  }
 }
 assert.ok(maxAbility<90);
 results.push({policy,minCash,minReady,maxAbility:Number(maxAbility.toFixed(2)),patterns:patterns.size,types,stats:stats.map((x,i)=>({season:i+1,wins:Number((x.wins/seeds).toFixed(2)),ability:Number((x.ability/seeds).toFixed(2)),cash:Math.round(x.cash/seeds),regional:x.regional,top3:Number((x.top3/seeds).toFixed(2)),score:Number((x.score/x.events).toFixed(2)),manual:Number((x.manual/x.events).toFixed(2)),readiness:Math.round(x.readiness/seeds),allWins:x.allWins}))});
}
assert.ok(results[0].stats[5].ability>results[0].stats[0].ability);
assert.ok(results.find(x=>x.policy==='poor').stats[0].score>results.find(x=>x.policy==='balanced').stats[0].score);
assert.ok(results.every(x=>Object.keys(x.types).length>=3&&x.patterns>12));
for(const q of results){console.log(q.policy,JSON.stringify(q))}
console.log('PASS: '+(seasons*seeds*policies.length)+' seasons, '+(seasons*seeds*policies.length*8)+' tournaments; no blocked progression, negative credits or maxed ability; seeded execution and diverse moment sequence checks.');
