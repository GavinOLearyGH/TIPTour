// All shots are resolved in shared course coordinates; the renderer never
// determines a lie or scores a stroke. Original isolated V0.5A model.
import {v,add,sub,mul,dot,length,distance,unit,rotate,lerp,lieAt,shotTarget} from './course.mjs';
import {pullFraction,depthForFraction,newClock,advanceClock,strikePosition,CANCEL_DEPTH} from '../arena/controls.mjs';
export {pullFraction,depthForFraction,newClock,advanceClock,strikePosition,CANCEL_DEPTH};
export const VERSION='0.5A.0',CUP_RADIUS=.18;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const CLUBS=[
 {id:'chip',name:'Chip',range:25,roll:.23},
 {id:'pitch',name:'Pitch',range:54,roll:.08},
 {id:'wedge',name:'Wedge',range:96,roll:.04},
 {id:'9i',name:'9 iron',range:127,roll:.045},
 {id:'7i',name:'7 iron',range:155,roll:.06},
 {id:'hybrid',name:'Hybrid',range:194,roll:.085},
 {id:'wood',name:'3 wood',range:222,roll:.10},
 {id:'driver',name:'Driver',range:247,roll:.105}
];
const LIE_POWER={tee:1,fairway:1,rough:.83,waste:.79,bunker:.68};
const FRICTION={green:.91,fairway:.7,tee:.7,rough:.28,waste:.36,bunker:0};
const SLOPE_ACCEL=.95;
export function start(h,scenario='tee'){
 const ball=scenario==='tee'?h.tee:h.practice[scenario];
 if(!ball)throw Error('Unknown practice position');
 return {hole:h.id,scenario,ball:{...ball},strokes:0,holed:false,pickedUp:false,last:null};
}
export function prepare(h,state){
 const ball=state.ball,lie=lieAt(h,ball),putting=lie==='green',pinDistance=distance(ball,h.pin),target=putting?h.pin:shotTarget(h,ball),d=distance(ball,target);
 const factor=LIE_POWER[lie]??1;
 let club,aim,range;
 if(putting){
  range=pinDistance<3.5?5:pinDistance<9?12:25;
  club={id:'putter',name:'Putter',range,roll:0};
  // Approximate compensated start line, not a prescribed stroke power.
  const dir=unit(sub(target,ball)),side=v(-dir.y,dir.x),slopeCross=dot(h.slope,side)*SLOPE_ACCEL;
  aim=unit(sub(sub(target,ball),mul(side,slopeCross*d/1.4)));
 }else{
  const candidates=lie==='bunker'?CLUBS.filter(x=>['pitch','wedge','9i'].includes(x.id)):lie==='tee'?CLUBS:CLUBS.filter(x=>x.id!=='driver');
  club=candidates.find(x=>x.range*factor*(1+x.roll*.65)>=d*1.035)??candidates.at(-1);
  range=club.range*factor;
  // Aim toward the prepared landing area, broadly correcting for wind.
  aim=unit(sub(sub(target,ball),mul(h.wind,d*.0055)));
 }
 return {lie,putting,club,range,aim,target,distance:d,pinDistance,cycle:putting?1750:club.id==='driver'?1400:1550,window:putting?.16:lie==='bunker'?.13:.15};
}
function line(a,b,maxStep=1){const n=Math.max(1,Math.ceil(distance(a,b)/maxStep));return Array.from({length:n+1},(_,i)=>lerp(a,b,i/n))}
export function powerForDepth(spec,depth){return pullFraction(clamp(depth),spec.putting)}
export function contact(spec,impact){return Math.abs(impact)<=spec.window*.32?'Pure strike':Math.abs(impact)<=spec.window?'Clean strike':impact<0?'Early release':'Late release'}
function putt(h,ball,spec,power,error){
 const drag=1.4,nominal=spec.range*power*(1-.14*Math.abs(error));
 let velocity=mul(rotate(spec.aim,error*.14),Math.sqrt(2*drag*nominal)),pos=ball,points=[ball],holed=false;
 const dt=.025;let total=0;
 for(let i=0;i<900;i++){
  const speed=length(velocity);if(speed<.035)break;
  const here=lieAt(h,pos),resistance=here==='green'?drag:here==='fairway'?2.1:3.8;
  const gravity=here==='green'?mul(h.slope,SLOPE_ACCEL):v(0,0);
  const deceleration=mul(unit(velocity),-resistance),acc=add(gravity,deceleration);
  const nextVelocity=add(velocity,mul(acc,dt));
  // No reverse rolling after losing forward momentum.
  if(dot(nextVelocity,velocity)<=0)break;
  const next=add(pos,mul(add(velocity,nextVelocity),dt*.5));
  const seg=sub(next,pos),t=clamp(dot(sub(h.pin,pos),seg)/Math.max(1e-12,dot(seg,seg))),near=lerp(pos,next,t);
  if(distance(near,h.pin)<=CUP_RADIUS&&speed<=2.6){pos={...h.pin};points.push(pos);holed=true;break}
  total+=distance(pos,next);pos=next;velocity=nextVelocity;points.push(pos);
  const lie=lieAt(h,pos);if(lie==='water'||lie==='out'||lie==='bunker')break;
 }
 return {landing:ball,flight:[ball],roll:points,finish:pos,holed,carry:0,rollDistance:total};
}
function fullShot(h,ball,spec,power,error){
 const carry=spec.range*power*(1-.18*Math.abs(error)),direction=rotate(spec.aim,error*(spec.lie==='bunker'?.26:.19));
 const landing=add(add(ball,mul(direction,carry)),mul(h.wind,carry*.007));
 const flight=line(ball,landing,3),lie=lieAt(h,landing);
 let pos=landing,roll=[landing],rollDistance=0,holed=false;
 const amount=carry*spec.club.roll*(FRICTION[lie]??0)*(h.id==='links'?1.28:1);
 const rolling=unit(add(direction,mul(h.slope,.16)));
 for(let i=1,n=Math.max(1,Math.ceil(amount/.35));i<=n;i++){
  const next=add(landing,mul(rolling,amount*i/n)),here=lieAt(h,next);
  rollDistance+=distance(pos,next);pos=next;roll.push(pos);
  if(here==='green'&&distance(pos,h.pin)<CUP_RADIUS&&amount*(1-i/n)<1.2){pos={...h.pin};roll.push(pos);holed=true;break}
  if(['water','out','bunker'].includes(here)||(['rough','waste'].includes(here)&&here!==lie))break;
 }
 if(distance(landing,h.pin)<CUP_RADIUS&&spec.club.id==='chip'&&amount<1){pos={...h.pin};holed=true}
 return {landing,flight,roll,finish:pos,holed,carry,rollDistance};
}
export function play(h,state,depth,impact){
 if(state.holed||state.pickedUp||state.hole!==h.id||!Number.isFinite(depth)||!Number.isFinite(impact)||depth<CANCEL_DEPTH)throw Error('No valid stroke');
 const spec=prepare(h,state),power=powerForDepth(spec,depth),timing=clamp(impact,-1,1),path=spec.putting?putt(h,state.ball,spec,power,timing):fullShot(h,state.ball,spec,power,timing);
 const finalLie=lieAt(h,path.finish),penalty=['water','out'].includes(finalLie)?1:0,ball=penalty?state.ball:path.finish;
 const last={...path,from:state.ball,club:spec.club.name,lie:finalLie,penalty,contact:contact(spec,timing),depth:clamp(depth),impact:timing,power,remaining:distance(ball,h.pin)};
 return {...state,ball,strokes:state.strokes+1+penalty,holed:path.holed&&!penalty,last};
}
export const pickUp=state=>({...state,pickedUp:true});
export const distanceLabel=(d,green=false)=>green||d<10?Math.max(0,Math.round(d*3))+' ft':Math.round(d)+' yd';
