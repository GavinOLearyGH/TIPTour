// Full 25-season sample with real automatic and manual strokes. Timing errors
// are illustrative, not measured human performance or a final age curve.
import assert from 'node:assert/strict';
import * as m from '../career-ladder/model.mjs';
import * as d from '../career-ladder/director.mjs';
import * as s from '../career-ladder/storage.mjs';
import {exercise} from '../career-ladder/facilities.mjs';
import {seedValue} from '../collection/world.mjs';
import {grade,strikePosition} from '../rhythm/model.mjs';
const policies=['rest','balanced','invest','intensive','novice','expert'],skills=['drive','approach','touch','putt','craft'];
const seeds=Number(process.env.LADDER_SEEDS??3),years=Number(process.env.LADDER_SEASONS??25);
function timing(policy,cycle,...key){
 const sd=policy==='novice'?105:policy==='expert'?24:55,lapse=policy==='novice'?.15:policy==='expert'?.025:.07;
 const normal=Math.sqrt(-2*Math.log(Math.max(1e-10,seedValue(...key,'u'))))*Math.cos(2*Math.PI*seedValue(...key,'v'));
 const error=normal*sd*(seedValue(...key,'lapse')<lapse?2.1:1);
 return strikePosition(cycle/4+Math.max(-cycle/4,Math.min(cycle/4,error)),cycle);
}
function career(seed,policy){
 let c=m.createGolfer('Golfer',seed),summary={seed,policy,rounds:0,moments:0,gold:0,sessions:0,balls:0,entryEnergy:0,lowEnergy:0,firstRegional:null,firstElite:null,tiers:{local:0,regional:0,elite:0},titles:{local:0,regional:0,elite:0},checkpoints:{}};
 for(let season=1;season<=years;season++){
  summary.tiers[c.tier]++;
  if(c.tier==='regional'&&!summary.firstRegional)summary.firstRegional=season;
  if(c.tier==='elite'&&!summary.firstElite)summary.firstElite=season;
  const events=m.calendarFor(c).length;
  for(let i=0;i<events;i++){
   for(const o of m.offers(c))c=m.decideOpportunity(c,o.id,o.kind==='challenge'||policy==='invest'&&o.available);
   if(policy==='invest'){
    const item=m.BAG[i%4];if(m.available(c,'buy',item.id)&&c.credits>=m.nextUpgrade(c,item).cost+80)c=m.buy(c,item.id);
   }
   if(policy!=='rest'){
    if(policy!=='intensive'&&c.energy<40&&m.available(c,'rest'))c=m.recover(c);
    for(let j=0;j<(policy==='intensive'?3:1);j++){
     const skill=skills[(i+j+season)%skills.length],kind=policy==='invest'&&m.available(c,'coach',skill)?'coach':'practice';
     if(!m.available(c,kind,skill))break;
     if(skill==='craft')c=m.develop(c,kind,skill);
     else{
      c=m.beginTraining(c,kind,skill);
      for(let k=0;k<3;k++){const p=exercise(c,k).spec;c=m.trainingRelease(c,timing(policy,p.cycle,seed,season,i,j,k,'training'));summary.balls++;if(k<2)c=m.reviewTraining(c)}
      c=m.completeTraining(c);
     }
     summary.sessions++;
    }
   }
   if(policy!=='intensive'&&m.available(c,'rest'))c=m.recover(c);
   summary.entryEnergy+=c.energy;summary.lowEnergy+=Number(c.energy<55);
   c=m.beginEvent(c);let r=m.currentRound(c),actions=[];
   while(r.phase!=='finished'){
    let a;if(r.phase==='opportunity'){const p=d.careerPrepare(r.course[r.index],r.hole,r.profile),impact=timing(policy,p.cycle,seed,season,i,r.index,r.hole.strokes,'round');a=['release',impact];summary.gold+=Number(grade(impact,p.zones)==='gold');summary.moments++}
    else a=r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
    actions.push(a);assert.ok(actions.length<=200);r=d.applyAction(r,a);
   }
   assert.ok(r.moments>=1&&r.moments<=4);assert.ok(r.field.every(f=>f.thru===3));summary.rounds++;
   c={...c,round:{...c.round,actions}};assert.deepEqual(m.currentRound(c),r);c=m.recordRound(c);c=m.returnHome(c);
   // Full validation at every season end and at a deterministic mid-season
   // checkpoint; every round action log is independently replayed above.
   if(i===Math.floor(events/2)||i===events-1)s.decode(JSON.stringify(c));
  }
  const rec=c.seasons.at(-1);if(rec.rank===1)summary.titles[c.tier]++;
  if([1,5,10,20,25,years].includes(season))summary.checkpoints[season]={tier:c.tier,ageIllustration:15+season,ability:m.ability(c),credits:c.credits,rank:rec.rank,energy:c.energy,bag:Object.values(c.bag).reduce((a,b)=>a+b,0)};
  if(season<years)c=m.nextSeason(c,m.nextInvitation(c)||c.tier);
 }
 assert.equal(c.seasons.length,years);assert.equal(c.results.length,summary.rounds);assert.ok(c.credits>=0&&c.energy>=0&&Object.values(c.skills).every(x=>x<=90));
 return summary;
}
const rows=[];
for(const policy of policies){
 for(let i=1;i<=seeds;i++){const row=career('ladder-lifecycle-'+i,policy);rows.push(row);console.log(JSON.stringify(row))}
}
const mean=(rs,k)=>+(rs.reduce((n,r)=>n+r.checkpoints[years][k],0)/rs.length).toFixed(2);
const combined=policies.map(policy=>{const rs=rows.filter(r=>r.policy===policy),sum=k=>rs.reduce((n,r)=>n+r[k],0);return {policy,careers:rs.length,rounds:sum('rounds'),firstRegional:rs.map(r=>r.firstRegional),firstElite:rs.map(r=>r.firstElite),endAbility:mean(rs,'ability'),endCredits:mean(rs,'credits'),goldPct:+(100*sum('gold')/sum('moments')).toFixed(2),meanEnergy:+(sum('entryEnergy')/sum('rounds')).toFixed(2),lowEnergy:sum('lowEnergy'),sessions:sum('sessions'),eliteTitles:rs.reduce((n,r)=>n+r.titles.elite,0)}});
console.log(JSON.stringify({seeds,years,totalSeasons:rows.length*years,totalRounds:rows.reduce((n,r)=>n+r.rounds,0),combined}));
assert.ok(combined.find(r=>r.policy==='balanced').endAbility>=combined.find(r=>r.policy==='rest').endAbility);
assert.ok(combined.find(r=>r.policy==='expert').goldPct>combined.find(r=>r.policy==='novice').goldPct);
