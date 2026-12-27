import assert from 'node:assert/strict';
import {TOUR_HOLES,holeById} from '../ropes/course.mjs';
import {newRound,advance,nextHole,playOpportunity,resume,board} from '../ropes/round.mjs';
import {play} from '../rhythm/model.mjs';
export function journey(seed,impact=0,profile='amateur',pressure='competition'){
 let r=newRound(seed,profile,pressure);
 for(let i=0;i<100&&r.phase!=='finished';i++){
  if(r.phase==='opportunity'){
   assert.equal(advance(r),r);const before=r;
   r=playOpportunity(r,impact);assert.equal(r.phase,'settled');assert.equal(advance(r),r);assert.equal(playOpportunity(r,impact),r);assert.deepEqual(r.card,before.card);r=resume(r);
  }else if(r.phase==='between')r=nextHole(r);else r=advance(r);
 }
 assert.equal(r.phase,'finished');assert.equal(r.card.length,3);assert.ok(r.moments>=3&&r.moments<=4);
 for(const shot of r.shots)assert.deepEqual(shot.after,play(holeById(shot.hole),shot.before,shot.impact));
 for(let i=0;i<3;i++){const shots=r.shots.filter(s=>s.hole===TOUR_HOLES[i].id);assert.equal(shots.at(-1).after.strokes,r.card[i]);assert.ok(shots.some(s=>s.source==='manual'))}
 const rows=board(r),you=rows.find(x=>x.name==='You');assert.equal(you.score,r.card.reduce((sum,n,i)=>sum+n-TOUR_HOLES[i].par,0));assert.ok(rows.every(x=>x.thru===3&&x.card.length===3));assert.ok(rows.every((x,i)=>i===0||x.score>=rows[i-1].score));return r;
}
if(process.argv[1]?.endsWith('ropes-playtest.mjs')){
 let shots=0,moments=0,gold=0,miss=0,follow=0;
 for(let seed=0;seed<60;seed++)for(const impact of [0,-.5,.95]){
  const r=journey(seed,impact);shots+=r.shots.length;moments+=r.moments;follow+=r.followUsed?1:0;const total=r.card.reduce((a,b)=>a+b,0);if(impact===0)gold+=total;else if(impact===.95)miss+=total;
 }
 assert.ok(gold<miss);console.log(JSON.stringify({rounds:180,shots,moments,followUps:follow,goldAverage:gold/60,missAverage:miss/60},null,2));
}
