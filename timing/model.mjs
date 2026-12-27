// V0.5A.1 — timing is the only stroke input. Course geometry and basic club
// capacities are read from the preserved V0.5A playground; no save access.
import {v,add,sub,mul,dot,length,distance,unit,lerp,rotate,lieAt,shotTarget} from '../playground/course.mjs';
import {prepare as originalPrepare,start as originalStart,distanceLabel,pickUp} from '../playground/physics.mjs';
export {distanceLabel,pickUp};
export const VERSION='0.5A.1';
export const ZONES=Object.freeze({gold:.16,green:.36,amber:.66});
export const PROFILES=Object.freeze({
 amateur:{name:'Club amateur',cycle:1960,consistency:.11,composure:.05},
 developing:{name:'Regional golfer',cycle:2140,consistency:.06,composure:.42},
 professional:{name:'Tour professional',cycle:2330,consistency:.02,composure:.78}
});
export const PRESSURES=Object.freeze({
 practice:{name:'Practice',rate:1.10,stress:0},
 competition:{name:'Competition',rate:.94,stress:.07},
 championship:{name:'Championship',rate:.72,stress:.14}
});
export const SCENARIOS=Object.freeze({tee:'Full hole',approach:'Approach',bunker:'Bunker',putt:'Putting'});
export const PULL_ARM=.40; // threshold only; distance past this point has no effect.
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
function hash(s){let n=2166136261;for(const c of s){n^=c.charCodeAt(0);n=Math.imul(n,16777619)}return (n>>>0)/4294967295}
export function start(h,scenario='tee',profile='amateur',pressure='competition'){
 if(!Object.hasOwn(PROFILES,profile)||!Object.hasOwn(PRESSURES,pressure)||!Object.hasOwn(SCENARIOS,scenario))throw Error('Invalid playtest configuration');
 return {...originalStart(h,scenario),profile,pressure};
}
export function timingCycle(state,kind='swing'){
 const p=PROFILES[state.profile],q=PRESSURES[state.pressure];if(!p||!q)throw Error('Invalid timing profile');
 const variation=(hash(state.hole+'|'+state.scenario+'|'+state.strokes+'|'+kind)*2-1)*p.consistency;
 const pressure=q.stress*(1-p.composure);
 // Predictable within each shot. Championships remain demanding for pros.
 const base=p.cycle*q.rate*(1-pressure)*(1+variation);
 return Math.round(clamp(base*(kind==='putt'?1.04:1),1150, state.pressure==='championship'?1720:2650));
}
// One cycle = left -> right -> left. Exact constant-speed sweep in each
// direction; only the cycle length changes across shots.
export function strikePosition(ms,cycle){const t=((Math.max(0,ms)%cycle)/cycle)*2;return t<=1?-1+2*t:3-2*t}
export function grade(impact){const a=Math.abs(clamp(impact,-1,1));return a<=ZONES.gold?'gold':a<=ZONES.green?'green':a<=ZONES.amber?'amber':'red'}
export const contactLabel=(quality,impact)=>quality==='gold'?'Gold strike':quality==='green'?'Clean strike':quality==='amber'?(impact<0?'Early release':'Late release'):'Missed timing';
export function armed(depth){return Number.isFinite(depth)&&depth>=PULL_ARM}
const CUP=.18;
const hazard=lie=>lie==='water'||lie==='out';
const goodGround=lie=>['fairway','green','tee'].includes(lie);
function line(a,b,step=1){const n=Math.max(1,Math.ceil(distance(a,b)/step));return Array.from({length:n+1},(_,i)=>lerp(a,b,i/n))}
function curve(a,b,side,bend,step=1){return line(a,b,step).map((p,i,arr)=>add(p,mul(side,Math.sin(Math.PI*i/(arr.length-1))*bend)))}
function playableTarget(h,ball,target,reach){
 const delta=sub(target,ball),d=length(delta),dir=unit(delta),side=v(-dir.y,dir.x);
 if(d<=reach&&!hazard(lieAt(h,target)))return target;
 // Search authored geometry around reachable progress down the prepared route.
 // No new courses and no target outside club reach.
 const end=add(ball,mul(dir,Math.min(d,reach)));let best=end,rank=-Infinity;
 for(let forward=.55;forward<=1.001;forward+=.05)for(let offset=-30;offset<=30;offset+=5){
  const p=add(add(ball,mul(dir,Math.min(d,reach)*forward)),mul(side,offset)),lie=lieAt(h,p),travel=distance(ball,p);
  if(travel>reach+.01||travel<4||hazard(lie)||lie==='bunker')continue;
  const value=travel*.20-distance(p,target)+(goodGround(lie)?36:0)-Math.abs(offset)*.09;
  if(value>rank){rank=value;best=p}
 }
 return hazard(lieAt(h,best))?ball:best;
}
function greenTarget(h,ball,d){
 const dir=unit(sub(h.pin,ball)),side=v(-dir.y,dir.x),offset=clamp(d*.025,1.0,4.8);
 // Full shots aim to leave a scoring putt, never an automatic hole-out.
 for(const f of [1,-1,.6,-.6]){const p=add(add(h.pin,mul(side,offset*f)),mul(dir,-offset*.65));if(lieAt(h,p)==='green')return p}
 return add(h.pin,mul(dir,-.6));
}
export function prepare(h,s){
 const raw=originalPrepare(h,s),ball=s.ball,pinDistance=distance(ball,h.pin),dir=unit(sub(h.pin,ball));
 if(raw.putting){
  const holeable=pinDistance<=8.0,goal=holeable?'Hole the putt':'Lag close to the cup';
  const target=holeable?h.pin:add(h.pin,mul(dir,-1.25));
  return {...raw,target,aim:unit(sub(target,ball)),distance:distance(ball,target),pinDistance,goal,goalType:holeable?'hole':'lag',cycle:timingCycle(s,'putt'),window:ZONES.gold};
 }
 const rawTarget=shotTarget(h,ball),reach=raw.range*(1+raw.club.roll*.60),pinReach=pinDistance<=reach+1&&distance(rawTarget,h.pin)<1;
 const desired=pinReach?greenTarget(h,ball,pinDistance):rawTarget,target=playableTarget(h,ball,desired,reach),lie=lieAt(h,target);
 const type=lie==='green'?'green':lie==='fairway'?'fairway':'advance';
 const goal=raw.lie==='bunker'?'Escape the bunker':type==='green'?'Find the green':type==='fairway'?'Find the fairway':'Advance to playable ground';
 return {...raw,target,aim:unit(sub(target,ball)),distance:distance(ball,target),pinDistance,goal,goalType:type,cycle:timingCycle(s),window:ZONES.gold};
}
function errorOf(impact){const a=Math.abs(impact);return a<=ZONES.gold?0:(a-ZONES.gold)/(1-ZONES.gold)}
function groundPath(h,a,b,step=.25,bend=0,side=v(0,1)){
 const points=curve(a,b,side,bend,step),roll=[a];let pos=a,total=0,initial=lieAt(h,a);
 for(const p of points.slice(1)){
  const lie=lieAt(h,p);total+=distance(pos,p);pos=p;roll.push(p);
  if(hazard(lie)||lie==='bunker'&&initial!=='bunker')break;
  if(!['rough','waste'].includes(initial)&&['rough','waste'].includes(lie))break;
 }
 return {roll,finish:pos,rollDistance:total};
}
function putt(h,s,plan,impact){
 const e=errorOf(impact),dir=unit(sub(plan.target,s.ball)),side=v(-dir.y,dir.x),sign=Math.sign(impact),d=plan.distance;
 // A calibrated, smooth ground path. Timing changes pace and start line;
 // slope shapes curvature. No distance input and no arbitrary success roll.
 const lateral=sign*(.22+Math.max(.85,d*.23)*e)*e*3.2;
 const lengthError=sign*e*(.42+d*.26);
 const finish=add(add(plan.target,mul(dir,lengthError)),mul(side,lateral));
 const bend=-dot(h.slope,side)*d*.28;
 const path=groundPath(h,s.ball,finish,.055,bend,side);
 let holed=false,roll=path.roll,final=path.finish,rollDistance=path.rollDistance;
 for(let i=1;i<roll.length;i++){
  const a=roll[i-1],b=roll[i],seg=sub(b,a),t=clamp(dot(sub(h.pin,a),seg)/Math.max(1e-12,dot(seg,seg))),nearest=lerp(a,b,t);
  // Cup capture only when the rolled line reaches it with little pace left.
  const remaining=distance(nearest,finish);
  if(distance(nearest,h.pin)<=CUP&&remaining<.8&&lieAt(h,nearest)==='green'){
   holed=true;roll=[...roll.slice(0,i),{...h.pin}];final={...h.pin};rollDistance=roll.slice(1).reduce((n,p,j)=>n+distance(roll[j],p),0);break;
  }
 }
 return {landing:s.ball,flight:[s.ball],roll,finish:final,holed,carry:0,rollDistance};
}
function fullShot(h,s,plan,impact){
 const e=errorOf(impact),sign=Math.sign(impact),d=plan.distance,dir=unit(sub(plan.target,s.ball)),side=v(-dir.y,dir.x);
 // Gold executes the selected plan. Other releases produce longitudinal
 // and signed lateral errors; the mapped surface resolves the final lie.
 const wind=dot(h.wind,side),lateral=sign*d*.26*e+wind*d*.0028*e;
 const shortLong=(sign<0?-.22:.075)*d*e;
 const stop=add(add(plan.target,mul(dir,shortLong)),mul(side,lateral));
 const direction=unit(sub(stop,s.ball)),plannedRoll=Math.max(.25,Math.min(d*.10, d*plan.club.roll*.62*(h.id==='links'?1.18:1)));
 let landing=sub(stop,mul(direction,plannedRoll));
 if(e===0){
  // A planned gold landing must have a playable ground path to its target.
  // Shorten the rollout, never move the actual target or fabricate a lie.
  for(let i=0;i<10;i++){
   const path=line(landing,stop,.6);if(path.every(p=>{const l=lieAt(h,p);return !hazard(l)&&l!=='bunker'&&(goodGround(l)||!goodGround(lieAt(h,stop)))}))break;
   landing=lerp(landing,stop,.55);
  }
 }
 const firstLie=lieAt(h,landing),flight=curve(s.ball,landing,side,dot(h.wind,side)*d*.002,2.5);
 let roll=[landing],finish=landing,rollDistance=0;
 if(!hazard(firstLie)&&firstLie!=='bunker'){
  const friction=firstLie==='rough'||firstLie==='waste'?.47:1;
  const endpoint=e===0?stop:lerp(landing,stop,friction);
  const path=groundPath(h,landing,endpoint,.25);roll=path.roll;finish=path.finish;rollDistance=path.rollDistance;
 }
 return {landing,flight,roll,finish,holed:false,carry:distance(s.ball,landing),rollDistance};
}
export function play(h,s,impact){
 if(s.hole!==h.id||s.holed||s.pickedUp||!Number.isFinite(impact)||Math.abs(impact)>1.001)throw Error('Invalid timing stroke');
 const timing=clamp(impact,-1,1),plan=prepare(h,s),quality=grade(timing),path=plan.putting?putt(h,s,plan,timing):fullShot(h,s,plan,timing);
 const finalLie=lieAt(h,path.finish),penalty=hazard(finalLie)?1:0,ball=penalty?s.ball:path.finish;
 const last={...path,from:s.ball,club:plan.club.name,lie:finalLie,penalty,timing,quality,contact:contactLabel(quality,timing),goal:plan.goal,goalType:plan.goalType,remaining:distance(ball,h.pin)};
 return {...s,ball,strokes:s.strokes+1+penalty,holed:path.holed&&!penalty,last};
}
