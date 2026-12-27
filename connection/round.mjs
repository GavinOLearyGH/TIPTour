// Career adapter for the unchanged V0.5A.2 strike model; V0.5B broadcast structure.
import {eventCourse,seedValue,LOCAL_FIELD,REGIONAL_FIELD} from './world.mjs';
import {start,prepare,play,pickUp,distanceLabel,MIN_CYCLE} from '../rhythm/model.mjs';
import {SURFACES} from '../ropes/course.mjs';
export const LIMIT=10;
export const scoreText=n=>n===0?'E':n>0?'+'+n:String(n);
const nameScore=n=>n===0?'Par':n===-1?'Birdie':n===-2?'Eagle':n===1?'Bogey':n===2?'Double bogey':scoreText(n);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const skillFor=p=>p.putting?'putt':p.lie==='tee'?'drive':['rough','waste','bunker'].includes(p.lie)||['chip','pitch'].includes(p.club.id)?'touch':'approach';
// Adjust only sweep period. Contact geometry, zones, pull arming and shot resolution stay pinned.
export function careerPrepare(h,s,profile){
 const p=prepare(h,s),skill=profile[skillFor(p)],stability=(profile.composure-40)*.0018;
 const factor=clamp(1+(skill-43)*.008+stability*(s.pressure==='championship'?1.35:1),.80,1.45);
 return {...p,cycle:Math.max(MIN_CYCLE,Math.round(p.cycle*factor)),skill:skillFor(p)};
}
function row(id,name,card,course){const total=card.reduce((a,b)=>a+b,0),relative=card.reduce((n,s,i)=>n+s-course[i].par,0);return {id,name,card,thru:card.length,score:relative,relative,total}}
export function board(r){
 const sorted=[row('player','You',r.card,r.course),...r.field.map(f=>row(f.id,f.name,f.card.slice(0,f.thru),r.course))].sort((a,b)=>Number(!a.thru)-Number(!b.thru)||a.relative-b.relative||b.thru-a.thru||a.id.localeCompare(b.id));
 return sorted.map(a=>{const tied=sorted.filter(b=>b.thru&&b.relative===a.relative).length>1,place=a.thru?sorted.findIndex(b=>b.thru&&b.relative===a.relative)+1:null;return {...a,tied,place,position:place?(tied?'T':'')+place:'—'}});
}
function impactFor(r,id,h,s){
 const u=seedValue(r.seed,id,h.id,s.strokes,'a'),v=seedValue(r.seed,id,h.id,s.strokes,'b');
 const strength=id==='player'?r.profile[skillFor(prepare(h,s))]:clamp((r.event.tier==='regional'?65:48)+r.event.field*2+seedValue(r.seed,id,'ability')*18,30,90);
 const spread=clamp(.98-strength*.006,.40,.86);
 return (u<.5?-1:1)*v**1.6*spread;
}
function rival(r,name,i){const id='r'+(i+1),card=r.course.map(h=>{let s=start(h,'tee','amateur',r.event.pressure);while(!s.holed&&s.strokes<LIMIT)s=play(h,s,impactFor(r,id,h,s));return s.strokes});return {id,name,card,thru:i===0?1:0}}
const append=(r,text,type='play')=>({...r,events:[...r.events,{text,type,hole:r.index+1}]});
export function newRound(seed,profile,event,manual=true){
 const course=eventCourse(event,seed),r={seed,profile,event,course,pressure:event.pressure,index:0,phase:'broadcast',hole:start(course[0],'tee','amateur',event.pressure),card:[],field:[],events:[],shots:[],mainUsed:false,followUsed:false,moments:0,opportunity:null,manual};
 r.field=(event.tier==='regional'?REGIONAL_FIELD:LOCAL_FIELD).map((name,i)=>rival(r,name,i));
 return append(append(r,'Welcome to the '+event.name+'. '+course.length+' holes to make your mark.','field'),r.field[0].name+' posts '+scoreText(r.field[0].card[0]-course[0].par)+' through 1.','field');
}
function describe(s){const a=s.last;if(s.holed)return 'That drops!';if(a.penalty)return 'The ball finds trouble. One penalty stroke.';return a.contact+' · '+SURFACES[a.lie]+' · '+distanceLabel(a.remaining,a.lie==='green')+' remaining.'}
function offer(r,follow=false){
 const h=r.course[r.index],s=r.hole,p=careerPrepare(h,s,r.profile),type=follow?(p.putting?'finish-putt':'recovery'):r.index===0?'opening':r.index===r.course.length-1?'closing':'scoring';
 const title=type==='recovery'?'A chance to recover':type==='finish-putt'?'Finish the job':type==='opening'?'Set up your round':type==='closing'?'Make the closing hole count':p.putting?'A chance to score':'Find the green';
 return append({...r,phase:'opportunity',mainUsed:true,followUsed:r.followUsed||follow,moments:r.moments+1,opportunity:{type,title,goal:p.goal,detail:p.goal+' · '+distanceLabel(p.pinDistance,p.putting)}},title+'. '+p.goal+'.','moment');
}
function apply(r,impact,source,zones){const h=r.course[r.index],next=play(h,r.hole,impact,zones),shot={hole:h.id,before:r.hole,impact,source,after:next};return append({...r,hole:next,shots:[...r.shots,shot],phase:source==='manual'?'settled':'broadcast',opportunity:null},describe(next))}
export function playOpportunity(r,impact,zones){if(r.phase!=='opportunity'||!Number.isFinite(impact)||Math.abs(impact)>1)throw Error('Invalid release');return apply(r,impact,'manual',zones)}
export function resume(r){if(r.phase!=='settled')throw Error('No settled shot');return {...r,phase:'broadcast'}}
export function advance(r){
 if(r.phase!=='broadcast')throw Error('Round is not advancing');
 const h=r.course[r.index],s=r.hole,n=r.course.length;
 if(s.holed||s.strokes>=LIMIT){
  const final=r.index===n-1,card=[...r.card,s.strokes],field=r.field.map((f,i)=>({...f,thru:final?n:Math.min(n,card.length+(i%3===0?1:0))})),updated={...r,hole:s.holed?s:pickUp(s),card,field,phase:final?'finished':'between'};
  const you=board(updated).find(x=>x.id==='player');return append(updated,(s.holed?nameScore(s.strokes-h.par):'Hole picked up ('+s.strokes+' strokes)')+' at '+h.hole+'. '+scoreText(you.score)+' through '+you.thru+' · '+you.position+'.','score');
 }
 if(r.manual&&!r.mainUsed&&(r.index===0||s.strokes>=1||prepare(h,s).putting))return offer(r);
 if(r.manual&&r.mainUsed&&!r.followUsed&&r.shots.at(-1)?.source==='manual'&&(s.last?.penalty||s.last?.lie==='bunker'||(s.last?.lie==='green'&&s.last.remaining<=6)))return offer(r,true);
 return apply(r,impactFor(r,'player',h,s),'auto');
}
export function nextHole(r){
 if(r.phase!=='between')throw Error('Hole is not complete');
 const index=r.index+1,h=r.course[index],leaders=board(r).filter(x=>x.place===1);
 const next=append({...r,index,hole:start(h,'tee','amateur',r.pressure),phase:'broadcast',mainUsed:false,opportunity:null},(leaders[0]?.name??'The field')+' '+(leaders.length>1?'shares the lead':'leads')+' at '+scoreText(leaders[0]?.score??0)+'.','field');
 return append(next,'Hole '+(index+1)+' · '+h.hole+' · Par '+h.par+'.','play');
}
export function applyAction(r,a){
 if(a==='advance')return advance(r);
 if(a==='next')return nextHole(r);
 if(a==='resume')return resume(r);
 if(Array.isArray(a)&&a.length===2&&a[0]==='release')return playOpportunity(r,a[1]);
 throw Error('Unknown tournament action');
}
export function replay(seed,profile,event,actions){
 if(!Array.isArray(actions)||actions.length>200)throw Error('Invalid round log');
 return actions.reduce(applyAction,newRound(seed,profile,event));
}
export function autoRound(seed,profile,event){let r=newRound(seed,profile,event,false);for(let i=0;i<200&&r.phase!=='finished';i++)r=r.phase==='between'?nextHole(r):advance(r);if(r.phase!=='finished')throw Error('Incomplete automatic round');return r}
