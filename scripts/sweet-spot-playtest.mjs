// Paired, deterministic synthetic players. Timing errors are illustrative,
// not human measurements; the actual game engine resolves every release.
import assert from 'node:assert/strict';
import * as before from '../season-rhythm/model.mjs';
import * as beforeD from '../season-rhythm/director.mjs';
import * as beforeS from '../season-rhythm/storage.mjs';
import * as after from '../sweet-spot/model.mjs';
import * as afterD from '../sweet-spot/director.mjs';
import * as afterS from '../sweet-spot/storage.mjs';
import {seedValue} from '../collection/world.mjs';
import {exercise} from '../sweet-spot/facilities.mjs';
import {strikePosition,grade,play,ZONES} from '../rhythm/model.mjs';
const policies=['ignore','rest','balanced','invest','overtrain','novice','expert'];
const skills=['drive','approach','touch','putt','craft'];
const num=+(process.env.SEASON_SEEDS??12);
const div=(n,d)=>d?n/d:0;
const timing=(pace,cycle,...key)=>{
 const sd=pace==='novice'?105:pace==='expert'?24:55,lapse=pace==='novice'?.15:pace==='expert'?.025:.07;
 const normal=Math.sqrt(-2*Math.log(Math.max(1e-10,seedValue(...key,'u'))))*Math.cos(2*Math.PI*seedValue(...key,'v'));
 const error=normal*sd*(seedValue(...key,'lapse')<lapse?2.1:1);
 return strikePosition(cycle/4+Math.max(-cycle/4,Math.min(cycle/4,error)),cycle);
};
const mstat=()=>({rounds:0,strokes:0,penalties:0,penaltyRounds:0,manual:0,gold:0,challengeMoments:0,seasonMoments:0,opening:0,closing:0,momentCounts:{},signatures:new Set,venues:{},sessions:0,balls:0,trainingPoints:0,entryEnergy:0,score:0,sharedWins:0,soloWins:0,tiedFirst:0});
function season(m,d,s,c,policy){
 const x=mstat(),steps=m.calendarFor(c).length,initial=m.ability(c);
 for(let i=0;i<steps;i++){
  for(const o of m.offers(c)){if(o.kind==='challenge')c=m.decideOpportunity(c,o.id,true);else if(policy!=='invest')c=m.decideOpportunity(c,o.id,false)}
  if(policy==='rest'){if(m.available(c,'rest'))c=m.recover(c)}
  if(!['ignore','rest'].includes(policy)){
   if(policy==='invest'){
    const item=m.BAG[i%4];if(m.available(c,'buy',item.id)&&c.credits>=m.nextUpgrade(c,item).cost+60)c=m.buy(c,item.id);
    for(const o of m.offers(c))if(o.kind==='invite'&&o.available&&c.credits>=100)c=m.decideOpportunity(c,o.id,true);
   }
   const attempts=policy==='overtrain'?3:1;
   if(policy!=='overtrain'&&c.energy<40&&m.available(c,'rest'))c=m.recover(c);
   for(let j=0;j<attempts;j++){
    const skill=skills[(i+j)%skills.length],action=policy==='invest'&&c.credits>=80&&m.available(c,'coach',skill)?'coach':'practice';
    if(!m.available(c,action,skill))break;
    if(skill==='craft')c=m.develop(c,action,skill);
    else{c=m.beginTraining(c,action,skill);for(let k=0;k<3;k++){const p=exercise(c,k).spec;c=m.trainingRelease(c,timing(policy,p.cycle,c.seed,c.season,i,j,k,'practice'));x.balls++;if(k<2)c=m.reviewTraining(c)}x.trainingPoints+=m.trainingSummary(c).points;c=m.completeTraining(c)}
    x.sessions++;
   }
   if(policy!=='overtrain'&&m.available(c,'rest'))c=m.recover(c);
  }
  x.entryEnergy+=c.energy;s.decode(JSON.stringify(c));c=m.beginEvent(c);let r=m.currentRound(c),actions=[],v=m.activeEvent(c).location;
  while(r.phase!=='finished'){
   const prev=r;let a;
   if(r.phase==='opportunity'){
    const h=r.course[r.index],p=d.careerPrepare(h,r.hole,r.profile),impact=timing(policy,p.cycle,c.seed,c.season,i,h.id,r.hole.strokes,'round');a=['release',impact];x.gold+=Number(grade(impact,p.zones??ZONES)==='gold');
    const o=r.director.offers.at(-1);x.challengeMoments+=Number(o.stake==='challenge');x.seasonMoments+=Number(o.stake==='season');
   }else a=r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
   actions.push(a);assert.ok(actions.length<=200);r=d.applyAction(r,a);
   if(r.shots.length>prev.shots.length){const q=r.shots.at(-1),h=r.course.find(h=>h.id===q.hole);assert.deepEqual(q.after,play(h,q.before,q.impact,q.source==='manual'?d.careerPrepare(h,q.before,r.profile).zones??ZONES:ZONES))}
   for(const f of r.field){const prior=prev.field.find(g=>g.id===f.id);assert.ok(f.thru>=prior.thru);assert.deepEqual(f.card,prior.card)}
  }
  assert.ok(r.moments>=1&&r.moments<=4);assert.ok(r.field.every(f=>f.thru===3));
  x.rounds++;x.manual+=r.moments;x.momentCounts[r.moments]=(x.momentCounts[r.moments]??0)+1;
  x.opening+=Number(r.director.offers.some(o=>o.hole===1&&o.stroke===1));x.closing+=Number(r.director.offers.some(o=>o.hole===3));x.signatures.add(r.director.offers.map(o=>[o.hole,o.stroke,o.type].join(':')).join('|'));
  const penalties=r.shots.reduce((n,q)=>n+q.after.last.penalty,0);x.penalties+=penalties;x.penaltyRounds+=Number(penalties>0);x.strokes+=r.shots.length;
  c={...c,round:{...c.round,actions}};assert.deepEqual(m.currentRound(s.decode(JSON.stringify(c))),r);c=m.recordRound(c);assert.deepEqual(c.result.card.map(h=>h.holeId),m.activeEvent(c).holeIds);s.decode(JSON.stringify(c));
  const g=x.venues[v]??={rounds:0,penalties:0,score:0};g.rounds++;g.penalties+=penalties;g.score+=c.result.score;
  x.score+=c.result.score;x.sharedWins+=Number(c.result.place===1&&c.result.tied);x.soloWins+=Number(c.result.place===1&&!c.result.tied);x.tiedFirst+=Number(c.result.board.filter(z=>z.place===1).length>1);
  c=m.returnHome(c);s.decode(JSON.stringify(c));
 }
 const sum=c.seasons.at(-1);return {c,x:{...x,signatures:[...x.signatures],ability:m.ability(c),gain:m.ability(c)-initial,rank:sum.rank,points:sum.points,promoted:sum.promoted,credits:c.credits,energy:c.energy,tier:c.tier,policy}};
}
function summarize(rs){
 const rounds=rs.reduce((n,x)=>n+x.rounds,0),sum=k=>rs.reduce((n,x)=>n+x[k],0),mean=k=>div(sum(k),rs.length);
 const counts={},venues={};for(const r of rs){for(const [k,v] of Object.entries(r.momentCounts))counts[k]=(counts[k]??0)+v;for(const [k,g] of Object.entries(r.venues)){const v=venues[k]??={rounds:0,penalties:0,score:0};v.rounds+=g.rounds;v.penalties+=g.penalties;v.score+=g.score}}
 const round=x=>Math.round(x*100)/100;
 return {seasons:rs.length,rounds,score:round(div(sum('score'),rounds)),rank:round(mean('rank')),ability:round(mean('ability')),credits:round(mean('credits')),energy:round(div(sum('entryEnergy'),rounds)),promoted:sum('promoted'),penalties:sum('penalties'),strokes:sum('strokes'),penaltyRounds:sum('penaltyRounds'),moments:sum('manual'),gold:round(div(sum('gold'),sum('manual'))*100),challengeMoments:sum('challengeMoments'),seasonMoments:sum('seasonMoments'),opening:round(div(sum('opening'),rounds)*100),closing:round(div(sum('closing'),rounds)*100),counts,uniqueSignatures:new Set(rs.flatMap(x=>x.signatures)).size,uniqueSeasonPct:round(rs.filter(x=>x.signatures.length===x.rounds).length/rs.length*100),sessions:sum('sessions'),balls:sum('balls'),trainingPointsPerBall:round(div(sum('trainingPoints'),sum('balls'))),sharedWins:sum('sharedWins'),soloWins:sum('soloWins'),tiedFirst:sum('tiedFirst'),venues};
}
let baseline=null;
for(const [name,m,d,s] of [['baseline',before,beforeD,beforeS],['sweet-spot',after,afterD,afterS]]){
 if(process.env.SEASON_VARIANT&&process.env.SEASON_VARIANT!==name)continue;
 const first=[],second=[];
 for(let i=1;i<=num;i++)for(const policy of policies){
  let c=m.createGolfer('Golfer','season-review-2026-'+String(i).padStart(2,'0'));const a=season(m,d,s,c,policy);first.push(a.x);c=m.nextSeason(a.c,a.c.seasons.at(-1).promoted?'regional':'local');const b=season(m,d,s,c,policy);second.push(b.x)
 }
 const report={name,pairedSeeds:num,first:summarize(first),second:summarize(second),all:summarize([...first,...second]),byPolicy:policies.map(p=>({policy:p,first:summarize(first.filter(x=>x.policy===p)),regional:summarize(second.filter(x=>x.policy===p&&x.tier==='regional'))}))};
 if(name==='baseline')baseline=report;
 if(name==='sweet-spot'&&num>=12){
  const a=report.all,by=p=>report.byPolicy.find(x=>x.policy===p);
  assert.ok(a.counts[1]>0&&a.counts[4]>0);
  assert.ok(by('expert').first.score<by('novice').first.score);
  assert.ok(by('balanced').first.ability>by('rest').first.ability);
  assert.ok(a.penalties>0&&div(a.penalties,a.strokes)<.03);
  if(baseline){
   assert.ok(a.gold<baseline.all.gold*.7);
   assert.ok(a.trainingPointsPerBall<=baseline.all.trainingPointsPerBall+.05);
   assert.ok(report.first.promoted>0&&report.first.promoted<report.first.seasons);
  }
 }
 console.log(JSON.stringify(report));
}
