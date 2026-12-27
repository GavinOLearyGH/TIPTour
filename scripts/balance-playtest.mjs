import assert from 'node:assert/strict';
import * as m from '../balance/model.mjs';
import * as d from '../balance/director.mjs';
import {decode} from '../balance/storage.mjs';
import {exercise} from '../balance/facilities.mjs';
import {seedValue} from '../connection/world.mjs';
import {strikePosition} from '../rhythm/model.mjs';
const skills=m.SKILLS.map(k=>k.id);
function impact(c,cycle,precision,key){const u=seedValue(c.seed,c.season,c.event,key,'amplitude'),sign=seedValue(c.seed,c.season,c.event,key,'direction')<.5?-1:1;return strikePosition(cycle/4+sign*precision*u**1.35,cycle)}
function session(c,skill,action,precision){
 if(skill==='craft')return m.develop(c,action,skill);
 c=m.beginTraining(c,action,skill);
 for(let i=0;i<3;i++){const p=exercise(c,i).spec;c=m.trainingRelease(c,impact(c,p.cycle,precision,'training-'+i+'-'+c.period.sessions.length));if(i<2)c=m.reviewTraining(c)}
 return m.completeTraining(c);
}
function round(c,precision){
 c=m.beginEvent(c);let r=m.currentRound(c),actions=[];
 while(r.phase!=='finished'){
  const p=r.phase==='opportunity'?d.careerPrepare(r.course[r.index],r.hole,r.profile):null;
  const a=p?['release',impact(c,p.cycle,precision,'round-'+r.index+'-'+r.hole.strokes)]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
  r=d.applyAction(r,a);actions.push(a);
 }
 c={...c,round:{...c.round,actions}};const next=m.recordRound(c);assert.equal(next.result.manual,r.director.offers.length);return {career:next,round:r};
}
const policies=[{name:'compete-only',train:0},{name:'balanced-practice',train:1},{name:'coaching-when-affordable',train:1,coach:true},{name:'intensive-practice',train:2}];
const real=[];
for(const policy of policies){
 let c=m.createGolfer('Career tester','balance-'+policy.name),sessions=0,manual=0,lowEnergy=0;
 const checks={};
 for(let s=1;s<=20;s++){
  for(let i=0;i<8;i++){
   const reserve=policy.coach?60:0;for(const b of m.BAG){const up=m.nextUpgrade(c,b);if(up&&m.available(c,'buy',b.id)&&c.credits-up.cost>=reserve)c=m.buy(c,b.id)}
   for(let n=0;n<policy.train;n++){
    // Balanced players prioritise competing fresh; intensive players train whenever able.
    if(policy.train===1&&c.energy<68)break;
    const skill=skills[sessions%5],action=policy.coach&&m.available(c,'coach',skill)?'coach':'practice';
    if(!m.available(c,action,skill)&&m.available(c,'rest'))c=m.recover(c);
    if(m.available(c,action,skill)){c=session(c,skill,action,130);sessions++}
   }
   if(m.available(c,'rest'))c=m.recover(c);if(c.energy<55)lowEnergy++;
   const x=round(c,130);manual+=x.round.moments;c=m.returnHome(x.career);decode(JSON.stringify(c));
  }
  if([1,5,10,20].includes(s))checks[s]={ability:m.ability(c),credits:c.credits,rank:c.seasons.at(-1).rank,sessions,energy:c.energy,level:m.careerLevel(c).level};
  if(s<20)c=m.nextSeason(c,c.seasons.at(-1).promoted?'regional':c.tier);
 }
 assert.equal(c.results.length,160);assert.equal(c.seasons.length,20);assert.ok(manual>=320&&manual<=640);
 real.push({policy:policy.name,checks,manual,lowEnergy});
}
// Hypothetical 18-event calendar: no new events/courses or fake official records.
// Isolate the seasonal training curve, one recovery opportunity and the
// established 12-energy event cost. Hold payout at illustrative 35 credits/event.
const projection=[];
for(const policy of policies){
 let c=m.createGolfer('Projection tester','projection-'+policy.name),sessions=0,lowEnergy=0,checks={};
 for(let season=1;season<=25;season++){
  c={...c,season,energy:Math.max(85,c.energy),developmentSeason:{season,sessions:0}};
  for(let event=0;event<18;event++){
   c={...c,event,period:{sessions:[],recovered:false}};
   for(let n=0;n<policy.train;n++){
    if(policy.train===1&&c.energy<68)break;
    const skill=skills[sessions%5],action=policy.coach&&m.available(c,'coach',skill)?'coach':'practice';
    if(!m.available(c,action,skill)&&m.available(c,'rest'))c=m.recover(c);
    if(m.available(c,action,skill)){c=session(c,skill,action,130);sessions++}
   }
   if(m.available(c,'rest'))c=m.recover(c);if(c.energy<55)lowEnergy++;
   c={...c,energy:Math.max(15,c.energy-12),credits:c.credits+35};
  }
  if([1,5,10,20,25].includes(season))checks[season]={ability:m.ability(c),sessions,energy:c.energy,seasonSessions:c.developmentSeason.sessions};
 }
 projection.push({policy:policy.name,checks,lowEnergy});
}
const regular=projection.find(x=>x.policy==='balanced-practice'),intensive=projection.find(x=>x.policy==='intensive-practice');
assert.ok(regular.checks[1].ability<50&&regular.checks[10].ability<80&&regular.checks[25].ability>70&&regular.checks[25].ability<90);
assert.ok(intensive.lowEnergy>regular.lowEnergy);
console.log(JSON.stringify({realCareers:4,realSeasons:80,realEvents:640,projectedCareers:4,projectedPeriods:1800,real,projection},null,2));
