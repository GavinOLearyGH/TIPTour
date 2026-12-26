// V0.2C: independent swing inputs and a deterministic carry/roll model.
// The earlier V0.2B implementation and its course are read-only dependencies.
import * as prior from '../tournament/shots.mjs';
export const {PROFILES,CLUBS,availableClubs,clubRange,profileById,distance,lieAt,safeTarget,scoreLabel,holeLabel,puttingRead,planShot,clubOf,clamp,random,seedValue}=prior;
const point=(x,y)=>({x:Math.round(x*1000)/1000,y:Math.round(y*1000)/1000});
const fmt=d=>d<15?Math.round(d*3)+' ft':Math.round(d)+' yd';
export function nominalTotal(ball,p,h,plan){return clubRange(clubOf(plan),p,lieAt(h,ball))*plan.power}
export function targetFromPlan(ball,p,lie,plan){
 const d=clubRange(clubOf(plan),p,lie)*plan.power;return point(ball.x+Math.cos(plan.angle)*d,ball.y+Math.sin(plan.angle)*d);
}
export const carry=nominalTotal; // prior UI API; now always labelled planned total.
const kinds={driver:'drive',hybrid:'approach',iron:'approach',wedge:'approach',chip:'touch',putter:'putt'};
const rhythms={drive:[1280,990],approach:[1190,1110],touch:[1100,1300],recovery:[1170,1170],putt:[1120,1430]};
const carryRatio={driver:.86,hybrid:.90,iron:.94,wedge:.966,chip:.70,putter:0};
export function shotKind(h,ball,plan){
 const lie=lieAt(h,ball);return lie==='green'?'putt':lie==='bunker'||lie==='rough'?'recovery':plan.club==='chip'||nominalKindDistance(h,ball)<=65&&plan.club==='wedge'?'touch':kinds[plan.club];
}
function nominalKindDistance(h,ball){return distance(ball,h.pin)}
export function swingSpec(h,ball,p,plan){
 const lie=lieAt(h,ball),club=clubOf(plan),range=clubRange(club,p,lie),required=range*plan.power,kind=shotKind(h,ball,plan);
 // A proper short putting/chipping stroke has its own useful range, not a
 // fixed tiny fraction of a full-length putter. The range is explicit.
 let maxPower=1;
 if(kind==='putt'){const yards=required<=1.3?2:required<=4?5:required<=12?15:range;maxPower=Math.min(1,yards/range)}
 if(kind==='touch'&&club.id==='chip'&&required<=13)maxPower=Math.min(1,16/range);
 const overdrive=lie==='tee'&&club.id==='driver';
 if(overdrive)maxPower=1.12;
 const [backswing,downswing]=rhythms[kind];
 const band=Math.min(.11,Math.max(.026,(kind==='putt'?.35:kind==='touch'?.8:3)/(range*maxPower)));
 return {kind,range,maxPower,target:clamp(plan.power/maxPower,.001,1),band,backswing,downswing,overdrive,rangeLabel:fmt(range*maxPower),required};
}
export function impactWindow(p,club,lie,power){
 const ability=p[club.kind],base=.105+ability*.0016+p.composure*.00035+(club.kind==='putt'?.028:0);
 return clamp(base*(power>1?.61:lie==='bunker'?.86:1),.075,.32);
}
export function sweetSpot(p,club){return impactWindow(p,club,'fairway',1)}
export const powerAt=(elapsed,spec)=>clamp(elapsed/spec.backswing,0,1);
export const impactAt=(elapsed,duration)=>clamp(elapsed/duration*2-1,-1,1);
export function executeInput(plan,spec,fraction,impact,lateral=0){
 if(![fraction,impact,lateral].every(Number.isFinite))throw Error('Invalid swing input');
 const power=clamp(fraction*spec.maxPower,.01,spec.maxPower),face=clamp(lateral,-1,1)*(spec.kind==='putt'?.16:.11);
 return {plan:{...plan,power,angle:plan.angle+face},timing:clamp(impact,-1,1),input:{power,planned:plan.power,impact:clamp(impact,-1,1),lateral:clamp(lateral,-1,1)}};
}
export function recommendedPlan(h,ball,p,style='safe'){return prior.recommendedPlan(h,ball,p,style)}
export function chooseClub(h,ball,p,plan,clubId){
 const lie=lieAt(h,ball),club=availableClubs(lie).find(c=>c.id===clubId);if(!club)throw Error('Club unavailable');
 return {...plan,club:clubId,power:clamp(nominalTotal(ball,p,h,plan)/clubRange(club,p,lie),.01,1)};
}
export function botPlan(h,ball,p){return prior.botPlan(h,ball,p)}
export function flightDurations(shot){
 if(shot.club==='putter')return {duration:clamp(1450+shot.rollDistance*85,1500,2700),air:0,bounce:0};
 const kind=shot.club==='chip'?'touch':shot.club==='driver'?'drive':'approach';
 return kind==='drive'?{duration:2650,air:.65,bounce:.12}:kind==='touch'?{duration:1900,air:.43,bounce:.14}:{duration:2350,air:.61,bounce:.12};
}
export function flightPhase(shot,t){
 if(t>=1)return 'settled';if(shot.club==='putter')return 'roll';const d=flightDurations(shot);
 return t<d.air?'flight':t<d.air+d.bounce?'bounce':'roll';
}
function impactQuality(t,w){return Math.abs(t)<=w?'Pure strike':Math.abs(t)<=.65?(t<0?'Early strike':'Late strike'):(t<0?'Very early strike':'Very late strike')}
function remapImpact(t,w,old){return Math.sign(t)*(Math.abs(t)<=w?Math.abs(t)/w*old:old+(Math.abs(t)-w)/(1-w)*(1-old))}
export function resolveShot({hole:h,ball,profile:p,plan,timing,seed,stroke}){
 const lie=lieAt(h,ball),club=availableClubs(lie).find(c=>c.id===plan.club),overdrive=lie==='tee'&&plan.club==='driver'&&plan.power>1;
 if(!club||![plan.power,plan.angle,timing].every(Number.isFinite)||plan.power<.01||plan.power>(overdrive?1.12:1)||Math.abs(timing)>1)throw Error('Invalid shot');
 const w=impactWindow(p,club,lie,plan.power),quality=impactQuality(timing,w);
 const normalImpact=remapImpact(timing,w,prior.sweetSpot(p,club));
 if(lie==='green'){
  // V0.2B's real curved putt path; adapt the strike tolerance and allow very
  // delicate (under 1% full-putter range) strokes with the same solver.
  const adjusted={...plan,power:Math.max(.01,plan.power)};
  const r=prior.resolveShot({hole:h,ball,profile:p,plan:adjusted,timing:normalImpact,seed,stroke});
  return {...r,quality,timing,carryPoint:{...ball},carryDistance:0,rollDistance:r.path?.reduce((d,q,i,a)=>i?d+distance(q,a[i-1]):0,0)||distance(ball,r.landing),groundPath:r.path,overdrive:false};
 }
 // Retain the founding club/ability/wind dispersion model; split the nominal
 // total into airborne carry and a surface-sensitive bounce/roll. Both player
 // and rivals use this very same deterministic resolver.
 const skill=p[club.kind],scatter=1-skill/110,miss=Math.max(0,Math.abs(normalImpact)-prior.sweetSpot(p,club)),d=clubRange(club,p,lie)*plan.power;
 const noise=tag=>random(seed+'|'+h.id+'|'+stroke+'|'+tag)*2-1;
 const travel=Math.max(.05,d*(1-miss*.28)+(noise('length')*scatter*Math.min(19,d*.13)));
 const heading=plan.angle+normalImpact*miss*(overdrive?.235:.19)+noise('line')*scatter*(overdrive?.23:.18);
 const ratio=carryRatio[club.id],air=travel*ratio,rollBudget=travel-air,windScale=club.id==='chip'?0:d/95;
 const carryPoint=point(ball.x+Math.cos(heading)*air+h.wind.x*windScale,ball.y+Math.sin(heading)*air+h.wind.y*windScale);
 const landingLie=lieAt(h,carryPoint);let end={...carryPoint},surface=landingLie,path=[{...carryPoint}],penalty=surface==='water'||surface==='out'?1:0,holed=false;
 // The planned club number is total distance on a normal surface. Recovery,
 // rough and sand affect the ground portion, and hazards *along* the roll count.
 if(!penalty){
  const rollFactor=surface==='bunker'?0:surface==='rough'?.38:surface==='green'?(club.id==='chip'?1:.78):1;
  const maxRoll=rollBudget*rollFactor,steps=Math.max(1,Math.ceil(maxRoll/.23));
  for(let i=1;i<=steps;i++){
   const t=i/steps,q=point(carryPoint.x+Math.cos(heading)*maxRoll*t,carryPoint.y+Math.sin(heading)*maxRoll*t),nextLie=lieAt(h,q);
   end=q;surface=nextLie;path.push(q);
   if(nextLie==='water'||nextLie==='out'){penalty=1;break}
   if(nextLie==='bunker'||nextLie==='rough'&&landingLie!=='rough')break;
   if(nextLie==='green'&&distance(q,h.pin)<=.18&&(1-t)*maxRoll<=1.5){holed=true;end={...h.pin};path[path.length-1]=end;break}
  }
  if(!holed&&surface==='green'&&distance(end,h.pin)<=.22&&rollBudget<2){holed=true;end={...h.pin};path.push(end)}
 }
 const finalBall=holed?{...h.pin}:penalty?{...ball}:end;
 return {from:{...ball},landing:end,ball:finalBall,lie:holed?'holed':penalty?lie:surface,landingLie:surface,carryLie:landingLie,carryPoint,carryDistance:distance(ball,carryPoint),rollDistance:distance(carryPoint,end),groundPath:path,holed,penalty,club:club.id,timing,quality,overdrive,remaining:holed?0:distance(finalBall,h.pin)};
}
