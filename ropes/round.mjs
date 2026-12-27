// A self-contained tournament: every score is earned by the pinned Rhythm model.
import {TOUR_HOLES} from './course.mjs';
import {start,prepare,play,pickUp,distanceLabel,grade} from '../rhythm/model.mjs';
import {SURFACES} from './course.mjs';
export const FIELD=Object.freeze(['Maya Bennett','Rory Quinn','Finn Keane','Aoife Walsh','Lena Hart','Cian Doyle']);
export const LIMIT=10;
export const scoreText=n=>n===0?'E':n>0?'+'+n:String(n);
const seedValue=(...parts)=>{let h=2166136261;for(const c of parts.join('|')){h=Math.imul(h^c.charCodeAt(0),16777619)}return (h>>>0)/4294967296};
const nameScore=n=>n===0?'par':n===-1?'birdie':n===-2?'eagle':n===1?'bogey':n===2?'double bogey':scoreText(n);
const row=(name,card=[])=>({name,card,thru:card.length,score:card.reduce((n,s,i)=>n+s-TOUR_HOLES[i].par,0)});
export function board(r){
 const sorted=[row('You',r.card),...r.field.map(f=>row(f.name,f.card.slice(0,f.thru)))].sort((a,b)=>Number(!a.thru)-Number(!b.thru)||a.score-b.score||b.thru-a.thru||a.name.localeCompare(b.name));
 return sorted.map(a=>{const tied=sorted.filter(b=>b.thru&&b.score===a.score);return {...a,position:a.thru?(tied.length>1?'T':'')+(sorted.findIndex(b=>b.thru&&b.score===a.score)+1):'—'}});
}
function botImpact(seed,name,h,s){
 // There is no artificial course score: each AI release uses the same geometry.
 const u=seedValue(seed,name,h.id,s.strokes,'a'),v=seedValue(seed,name,h.id,s.strokes,'b');
 return (u<.5?-1:1)*(v**1.6)*(name==='You'? .68 : .54+seedValue(seed,name)*.40);
}
function autoStep(seed,name,h,s){const impact=botImpact(seed,name,h,s);return {impact,next:play(h,s,impact)}}
function rival(seed,name){const card=TOUR_HOLES.map(h=>{
 let s=start(h,'tee','developing','competition');while(!s.holed&&s.strokes<LIMIT)s=autoStep(seed,name,h,s).next;
 return s.strokes;
 });return {name,card,thru:0}}
const append=(r,text,type='play')=>({...r,events:[...r.events,{text,type,hole:r.index+1}]});
export function newRound(seed,profile='amateur',pressure='competition'){
 const hole=TOUR_HOLES[0],r={seed:String(seed),profile,pressure,index:0,phase:'broadcast',hole:start(hole,'tee',profile,pressure),card:[],field:FIELD.map((n,i)=>({...rival(seed,n),thru:i===0?1:0})),events:[],shots:[],mainUsed:false,followUsed:false,moments:0,opportunity:null};
 return append(append(r,'Welcome to the Brackenwood Amateur Open. Three holes to make your mark.','field'),r.field[0].name+' posts '+scoreText(r.field[0].card[0]-hole.par)+' through 1.','field');
}
function describe(s){const a=s.last;if(s.holed)return 'That drops!';if(a.penalty)return 'The ball finds trouble. One penalty stroke.';return a.contact+' · '+SURFACES[a.lie]+' · '+distanceLabel(a.remaining,a.lie==='green')+' remaining.'}
function offer(r,follow=false){const h=TOUR_HOLES[r.index],s=r.hole,p=prepare(h,s),title=follow?(p.lie==='bunker'?'A chance to recover':p.putting?'Finish the job':'Make the recovery count'):r.index===0?'Set up your round':r.index===1?(p.putting?'A chance to score':'Find the green'):'Make the closing hole count';
 return append({...r,phase:'opportunity',mainUsed:true,followUsed:r.followUsed||follow,moments:r.moments+1,opportunity:{title,goal:p.goal,detail:p.goal+' · '+distanceLabel(p.pinDistance,p.putting)}},title+'. '+p.goal+'.','moment');
}
function apply(r,impact,source){
 const h=TOUR_HOLES[r.index],next=play(h,r.hole,impact),shot={hole:h.id,before:r.hole,impact,source,after:next};
 return append({...r,hole:next,shots:[...r.shots,shot],phase:source==='manual'?'settled':'broadcast',opportunity:null},describe(next));
}
export function playOpportunity(r,impact){if(r.phase!=='opportunity')return r;return apply(r,impact,'manual')}
export function resume(r){return r.phase==='settled'?{...r,phase:'broadcast'}:r}
export function advance(r){
 if(r.phase!=='broadcast')return r;
 const h=TOUR_HOLES[r.index],s=r.hole;
 if(s.holed||s.strokes>=LIMIT){
  const final=r.index===TOUR_HOLES.length-1,card=[...r.card,s.strokes],field=r.field.map((f,i)=>({...f,thru:final?3:Math.min(3,card.length+(i%3===0?1:0))}));
  const updated={...r,hole:s.holed?s:pickUp(s),card,field,phase:final?'finished':'between'};
  const you=board(updated).find(x=>x.name==='You');
  return append(updated,(s.holed?nameScore(s.strokes-h.par):'Hole picked up ('+s.strokes+' strokes)')+' at '+h.hole+'. '+scoreText(you.score)+' through '+you.thru+' · '+you.position+'.','score');
 }
 if(!r.mainUsed&&(r.index===0||s.strokes>=1||prepare(h,s).putting))return offer(r);
 if(r.mainUsed&&!r.followUsed&&r.shots.at(-1)?.source==='manual'&&(s.last?.penalty||s.last?.lie==='bunker'||(s.last?.lie==='green'&&s.last.remaining<=6)))return offer(r,true);
 const {impact}=autoStep(r.seed,'You',h,s);return apply(r,impact,'auto');
}
export function nextHole(r){
 if(r.phase!=='between')return r;
 const index=r.index+1,h=TOUR_HOLES[index],leaders=board(r).filter(x=>x.position==='1'||x.position==='T1');
 const next=append({...r,index,hole:start(h,'tee',r.profile,r.pressure),phase:'broadcast',mainUsed:false,opportunity:null},(leaders[0]?.name??'The field')+' '+(leaders.length>1?'shares the lead':'leads')+' at '+scoreText(leaders[0]?.score??0)+'.','field');
 return append(next,'Hole '+(index+1)+' · '+h.hole+' · Par '+h.par+'.','play');
}
