import * as lab from '../lab/engine.mjs';
export const {PROFILES,CLUBS,availableClubs,clubRange,sweetSpot,profileById,distance,lieAt,safeTarget,scoreLabel,holeLabel,targetFromPlan,planShot}=lab;
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const round=x=>Math.round(x*1000)/1000;
const point=(x,y)=>({x:round(x),y:round(y)});
export function random(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);h=Math.imul(h^h>>>15,h|1);h^=h+Math.imul(h^h>>>7,h|61);return ((h^h>>>14)>>>0)/4294967296}
export const seedValue=(seed,tag)=>random(seed+'|'+tag);
export const clubOf=plan=>CLUBS.find(c=>c.id===plan.club);
export const carry=(ball,p,h,plan)=>distance(ball,targetFromPlan(ball,p,lieAt(h,ball),plan));
function bend(h,d){const f=Math.pow(d,1.24);return {x:h.slope.x*f,y:h.slope.y*f}}
export function puttingRead(h,ball){
 const a=Math.atan2(h.pin.y-ball.y,h.pin.x-ball.x),cross=h.slope.x*Math.sin(a)-h.slope.y*Math.cos(a),grade=h.slope.x*Math.cos(a)+h.slope.y*Math.sin(a);
 return {break:Math.abs(cross)<.008?'Nearly straight':cross>0?'Left to right':'Right to left',pace:Math.abs(grade)<.009?'Level':grade>0?'Downhill':'Uphill'};
}
export function recommendedPlan(h,ball,p,style='safe'){
 const lie=lieAt(h,ball);
 if(lie==='green'){
  let target={...h.pin};
  // Aim against the read, not at a precomputed outcome. Compensate the nominal
  // break twice; the actual roll still depends on strike, pace and dispersion.
  for(let i=0;i<2;i++){const b=bend(h,distance(ball,target));target={x:h.pin.x-b.x,y:h.pin.y-b.y}}
  return planShot(h,ball,p,target);
 }
 const range=Math.max(...availableClubs(lie).map(c=>clubRange(c,p,lie)));
 const layup=h.layup&&distance(ball,h.pin)>85&&h.layup.y>ball.y+16&&distance(ball,h.layup)<=range*.96;
 const target=style==='flag'?h.pin:layup?h.layup:safeTarget(h,ball,range);
 // Conservative aim goes to the fairway/green center, flag is the aggressive line.
 return planShot(h,ball,p,target);
}
export function botPlan(h,ball,p){
 const lie=lieAt(h,ball),range=Math.max(...availableClubs(lie).map(c=>clubRange(c,p,lie)));
 let plan=lie==='green'?recommendedPlan(h,ball,p):recommendedPlan(h,ball,p,distance(ball,h.pin)<=Math.min(65,range*.9)?'flag':'safe');
 if(lie!=='green'&&plan.club!=='chip'){
  const t=targetFromPlan(ball,p,lie,plan),d=distance(ball,t)/95;
  plan=planShot(h,ball,p,{x:t.x-h.wind.x*d,y:t.y-h.wind.y*d});
 }
 return plan;
}
export function resolveShot({hole:h,ball,profile:p,plan,timing,seed,stroke}){
 if(lieAt(h,ball)!=='green')return lab.resolveShot({hole:h,ball,profile:p,plan,timing,seed,stroke});
 if(plan.club!=='putter'||!Number.isFinite(plan.angle)||!Number.isFinite(plan.power)||plan.power<.01||plan.power>1||!Number.isFinite(timing)||Math.abs(timing)>1)throw Error('Invalid putt');
 const club=clubOf(plan),window=sweetSpot(p,club),miss=Math.max(0,Math.abs(timing)-window),scatter=1-p.putt/110;
 const d=clubRange(club,p,'green')*plan.power,noise=k=>(random(seed+'|'+h.id+'|'+stroke+'|'+k)*2-1);
 const travel=Math.max(.05,d*(1-miss*.27)+noise('roll')*scatter*Math.min(3.2,d*.16));
 const angle=plan.angle+timing*miss*.12+noise('line')*scatter*.17,b=bend(h,travel);
 const roll=t=>point(ball.x+Math.cos(angle)*travel*t+b.x*t*t,ball.y+Math.sin(angle)*travel*t+b.y*t*t);
 const path=[{...ball}];let holed=false;
 // A believable path through the cup with reasonable remaining pace; fast
 // putts that cross the cup can run past. No post-hoc target correction.
 const planned=targetFromPlan(ball,p,'green',plan);
 const near=distance(ball,h.pin);
 if(near<=.85&&distance(planned,h.pin)<.38&&Math.abs(timing)<=window){holed=true;path.push({...h.pin})}
 else {
  const n=Math.max(80,Math.ceil(travel*22));
  for(let i=1;i<=n;i++){
   const t=i/n,q=roll(t);
   if(distance(q,h.pin)<=.13+(p.putt/100)*.035&&(1-t)*travel<=1.55){holed=true;path.push({...h.pin});break}
   if(i%Math.max(1,Math.floor(n/35))===0||i===n)path.push(q);
  }
 }
 const end=holed?{...h.pin}:roll(1),landingLie=holed?'green':lieAt(h,end),penalty=landingLie==='water'||landingLie==='out'?1:0;
 return {from:{...ball},landing:end,ball:penalty?{...ball}:end,path,lie:holed?'holed':penalty?'green':landingLie,landingLie,holed,penalty,club:'putter',timing:round(timing),quality:Math.abs(timing)<=window?'Pure strike':Math.abs(timing)<.65?'Fair strike':'Mishit',remaining:holed?0:round(distance(penalty?ball:end,h.pin))};
}
// A fixed-size pull pad: vertical pull controls relative power and lateral
// drift represents off-centre strike. Both controls share the same resolver.
export function gestureShot(plan,dx,dy,goal=72){
 if(![dx,dy,goal].every(Number.isFinite)||goal<=0)throw Error('Invalid gesture');
 return {plan:{...plan,power:clamp(plan.power*clamp(dy/goal,.12,1.5),.01,1)},timing:clamp(dx/27,-1,1)};
}
