import * as e from '../lab/engine.mjs';
const results=[];
for(const p of e.PROFILES)for(const mode of ['full','moments'])for(const timing of [0,.88]){
 let totals={score:0,manual:0,auto:0,penalties:0,first:0};
 for(let i=0;i<40;i++){
  let s=e.newRound({mode,profile:p.id,seed:'playtest-'+i});
  while(s.phase!=='finished'){
   if(s.phase==='recap')s=e.nextHole(s);else s=e.playShot(s,e.defaultPlan(e.HOLES[s.hole.index],s.hole.ball,s.profile),timing);
  }
  const sum=e.roundSummary(s);totals.score+=sum.strokes;totals.manual+=sum.manual;totals.auto+=sum.auto;totals.penalties+=sum.penalties;totals.first+=e.leaderboard(s).find(r=>r.id==='player').place===1;
 }
 results.push({profile:p.id,mode,timing:timing===0?'centered':'late',...Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,+(v/40).toFixed(2)]))});
}
console.table(results);
