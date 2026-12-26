import * as e from '../tournament/engine.mjs';
const results=[],cases=40,types={};let total=0;
for(const p of e.PROFILES)for(const control of ['gesture','timing'])for(const execution of ['centred','poor']){
 let scores=0,windows=0,shots=0,penalties=0,wins=0,min=Infinity,max=0;
 for(let i=0;i<cases;i++){
  let st=e.newTournament({seed:'playtest-'+i,profile:p.id}),steps=0;
  while(st.phase!=='finished'){
   if(++steps>170)throw Error('Round failed to finish');
   if(st.phase==='opportunity'){
    const plan=e.recommendedPlan(e.HOLES[st.hole.index],st.hole.ball,st.profile,'safe');
    types[st.context.type]=(types[st.context.type]||0)+1;
    const shot=control==='gesture'?e.gestureShot(plan,execution==='centred'?0:24,execution==='centred'?72:52):{plan,timing:execution==='centred'?0:.89};
    st=e.playOpportunity(st,shot.plan,shot.timing);
   }else st=e.tick(st);
  }
  const sum=e.summary(st);scores+=sum.strokes;windows+=sum.windows;shots+=sum.manual;penalties+=sum.penalties;wins+=e.leaderboard(st).find(r=>r.id==='player').place===1;min=Math.min(min,sum.windows);max=Math.max(max,sum.windows);total++;
 }
 results.push({profile:p.id,control,execution,score:+(scores/cases).toFixed(2),moments:+(windows/cases).toFixed(2),played:+(shots/cases).toFixed(2),penalties:+(penalties/cases).toFixed(2),first:+(wins/cases).toFixed(2),range:min+'–'+max});
}
console.table(results);console.log(total+' rounds; actual situation frequencies:',types);
