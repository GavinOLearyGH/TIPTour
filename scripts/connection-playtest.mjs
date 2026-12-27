import assert from 'node:assert/strict';
import * as m from '../connection/model.mjs';
import {decode} from '../connection/storage.mjs';
import {applyAction,board,newRound} from '../connection/round.mjs';
import {play} from '../rhythm/model.mjs';
export function finish(c,impact=0,verify=false){
 c=m.beginEvent(c);let r=m.currentRound(c),actions=[],count=0;
 // Drive the exact same persisted actions as the UI, validating selected checkpoints.
 while(r.phase!=='finished'&&count++<200){
  const action=r.phase==='opportunity'?['release',impact]:r.phase==='settled'?'resume':r.phase==='between'?'next':'advance';
  r=applyAction(r,action);actions.push(action);
  if(verify&&count%5===0){const checkpoint={...c,round:{...c.round,actions:[...actions]}};assert.deepEqual(m.currentRound(decode(JSON.stringify(checkpoint))),r)}
 }
 assert.equal(r.phase,'finished');assert.equal(r.card.length,3);assert.ok(r.moments>=3&&r.moments<=4);assert.ok(r.shots.filter(s=>s.source==='manual').length===r.moments);
 for(const shot of r.shots)assert.deepEqual(shot.after,play(r.course.find(h=>h.id===shot.hole),shot.before,shot.impact));
 c={...c,round:{...c.round,actions}};const before=c;
 c=m.recordRound(c);assert.equal(c.result.score,board(r).find(x=>x.id==='player').score);assert.equal(c.result.manual,r.moments);assert.equal(c.credits,before.credits+c.result.credits+(c.result.opportunity?.reward??0));assert.equal(c.energy,Math.max(15,before.energy-12));
 assert.throws(()=>m.recordRound(c));decode(JSON.stringify(c));return c;
}
export function career(seed,impact=0,seasons=2,verify=false){
 let c=m.createGolfer('Test golfer',seed),shots=0,events=0;
 for(let s=0;s<seasons;s++){
  for(let i=0;i<8;i++){
   const skill=m.SKILLS[i%m.SKILLS.length].id;
   if(m.available(c,'practice',skill))c=m.develop(c,'practice',skill);
   if(m.available(c,'rest'))c=m.recover(c);
   if(m.offers(c).some(o=>o.id==='club-challenge'))c=m.decideOpportunity(c,'club-challenge',true);
   if(i===4&&m.offers(c).some(o=>o.kind==='invite'&&o.available))c=m.decideOpportunity(c,'invite-'+c.season,true);
   c=finish(c,impact,verify);events++;shots+=c.result.manual;c=m.returnHome(c);decode(JSON.stringify(c))
  }
  assert.equal(c.phase,'season');assert.equal(c.results.length,(s+1)*8);
  if(s<seasons-1)c=m.nextSeason(c,c.seasons.at(-1).promoted?'regional':c.tier)
 }
 return {c,events,shots}
}
if(process.argv[1]?.endsWith('connection-playtest.mjs')){
 let events=0,shots=0,promoted=0,good=0,bad=0;for(let i=0;i<8;i++)for(const impact of [0,.95]){
  const x=career('career-'+i,impact,2,i===0);events+=x.events;shots+=x.shots;promoted+=x.c.tier==='regional'?1:0;
  const score=x.c.results.reduce((n,r)=>n+r.score,0);if(impact===0)good+=score;else bad+=score;
 }
 assert.ok(good<bad);console.log(JSON.stringify({careers:16,seasons:32,events,manualReleases:shots,promoted,goldMeanRelative:good/128,redMeanRelative:bad/128},null,2))
}
