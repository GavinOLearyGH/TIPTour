import * as e from '../impact/engine.mjs';
const results=[],cases=40,types={};let total=0;
for(const p of e.PROFILES)for(const control of ['gesture','timing'])for(const execution of ['centred','poor']){
 let scores=0,windows=0,shots=0,penalties=0,wins=0,min=Infinity,max=0;
 for(let i=0;i<cases;i++){
  let st=e.newTournament({seed:'impact-'+i,profile:p.id}),steps=0;
  while(st.phase!=='finished'){
   if(++steps>200)throw Error('Round failed to finish');
   if(st.phase==='opportunity'){
    const h=e.HOLES[st.hole.index],ball=st.hole.ball,plan=e.recommendedPlan(h,ball,st.profile),spec=e.swingSpec(h,ball,st.profile,plan);
    types[st.context.type]=(types[st.context.type]||0)+1;
    const q=e.executeInput(plan,spec,execution==='centred'?spec.target:spec.target*.78,execution==='centred'?0:.83,control==='gesture'&&execution==='poor'?.40:0);
    st=e.playOpportunity(st,q.plan,q.timing,q.input);
   }else st=e.tick(st);
  }
  const sum=e.summary(st);scores+=sum.strokes;windows+=sum.windows;shots+=sum.manual;penalties+=sum.penalties;wins+=e.leaderboard(st).find(r=>r.id==='player').place===1;min=Math.min(min,sum.windows);max=Math.max(max,sum.windows);total++;
 }
 results.push({profile:p.id,control,execution,score:+(scores/cases).toFixed(2),moments:+(windows/cases).toFixed(2),played:+(shots/cases).toFixed(2),penalties:+(penalties/cases).toFixed(2),first:+(wins/cases).toFixed(2),range:min+'–'+max});
}
console.table(results);console.log(total+' rounds; actual situations:',types);
