import {HOLES,PAR,distance,lieAt,safeTarget} from './course.mjs';
export {HOLES,PAR,distance,lieAt,safeTarget};
export const MODEL_VERSION='0.2A.0';
export const PROFILES=Object.freeze([
 {id:'rookie',name:'Rookie',drive:44,approach:42,touch:45,putt:48,composure:40},
 {id:'club',name:'Club golfer',drive:64,approach:63,touch:65,putt:64,composure:62},
 {id:'tour',name:'Tour-ready',drive:84,approach:83,touch:86,putt:82,composure:80}
].map(Object.freeze));
export const CLUBS=Object.freeze([
 {id:'driver',name:'Driver',yards:218,kind:'drive'},
 {id:'hybrid',name:'Hybrid',yards:176,kind:'drive'},
 {id:'iron',name:'7 iron',yards:145,kind:'approach'},
 {id:'wedge',name:'Wedge',yards:92,kind:'touch'},
 {id:'chip',name:'Chip',yards:38,kind:'touch'},
 {id:'putter',name:'Putter',yards:32,kind:'putt'}
].map(Object.freeze));
const RIVALS=[['r1','Maya Bennett',67],['r2','Finn Keane',59],['r3','Lena Hart',54],['r4','Rory Quinn',49],['r5','Niamh Vale',43]];
const MAX_STROKES=10;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const round=x=>Math.round(x*100)/100;
const point=(x,y)=>({x:round(x),y:round(y)});
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const rand=s=>{let t=hash(s);t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296};
export const profileById=id=>PROFILES.find(x=>x.id===id);
export const scoreLabel=(strokes,par)=>{const n=strokes-par;return n===0?'E':n>0?'+'+n:String(n)};
export const holeLabel=(strokes,par)=>strokes===1?'Hole-in-one':strokes===par-2?'Eagle':strokes===par-1?'Birdie':strokes===par?'Par':strokes===par+1?'Bogey':strokes===par+2?'Double bogey':scoreLabel(strokes,par);
export function availableClubs(lie){
  if(lie==='green')return CLUBS.filter(c=>c.id==='putter');
  if(lie==='bunker')return CLUBS.filter(c=>c.id==='wedge'||c.id==='chip');
  if(lie==='rough')return CLUBS.filter(c=>c.id!=='driver'&&c.id!=='putter');
  if(lie==='fairway')return CLUBS.filter(c=>c.id!=='putter');
  return CLUBS.filter(c=>c.id!=='putter');
}
export function clubRange(club,profile,lie){
  const skill=profile[club.kind],base=club.kind==='putt'?club.yards:club.yards*(.83+skill*.0025);
  const mod=lie==='rough'?(club.id==='chip'?.93:.82):lie==='bunker'?.61:1;
  return round(base*mod);
}
export const sweetSpot=(profile,club)=>round(.17+profile[club.kind]*.0028+profile.composure*.0007);
export function planShot(h,ball,profile,target=safeTarget(h,ball,clubRange(CLUBS[0],profile,lieAt(h,ball)))){
  const lie=lieAt(h,ball),d=distance(ball,target),available=availableClubs(lie);
  // A small target near the cup uses a lower powered putt; otherwise choose the
  // shortest club which reaches the target, avoiding an artificially weak driver.
  const club=available.slice().sort((a,b)=>clubRange(a,profile,lie)-clubRange(b,profile,lie)).find(c=>clubRange(c,profile,lie)>=d)||available.reduce((a,b)=>clubRange(a,profile,lie)>clubRange(b,profile,lie)?a:b);
  const dir=Math.atan2(target.y-ball.y,target.x-ball.x);
  return {club:club.id,angle:round(dir),power:clamp(round(d/clubRange(club,profile,lie)),.01,1)};
}
export function targetFromPlan(ball,profile,lie,plan){
  const club=CLUBS.find(c=>c.id===plan.club),d=clubRange(club,profile,lie)*plan.power;
  return point(ball.x+Math.cos(plan.angle)*d,ball.y+Math.sin(plan.angle)*d);
}
export function defaultPlan(h,ball,profile){
  const lie=lieAt(h,ball),range=Math.max(...availableClubs(lie).map(c=>clubRange(c,profile,lie)));
  const target=lie==='green'||distance(ball,h.pin)<=range*.96?h.pin:safeTarget(h,ball,range);
  return planShot(h,ball,profile,target);
}
// The exact same shot model resolves manual and automated strokes. No hidden
// precomputed player scores. Shot timing is a signed value in [-1,1].
export function resolveShot({hole,ball,profile,plan,timing,seed,stroke}){
  const lie=lieAt(hole,ball),club=availableClubs(lie).find(c=>c.id===plan.club);
  if(!club||!Number.isFinite(timing)||Math.abs(timing)>1||!Number.isFinite(plan.power)||plan.power<.01||plan.power>1||!Number.isFinite(plan.angle))throw Error('Invalid shot');
  const d=clubRange(club,profile,lie)*plan.power,skill=profile[club.kind],window=sweetSpot(profile,club),miss=Math.max(0,Math.abs(timing)-window);
  const r1=rand(seed+'|'+hole.id+'|'+stroke+'|length')*2-1,r2=rand(seed+'|'+hole.id+'|'+stroke+'|line')*2-1;
  const putt=club.kind==='putt';
  const scatter=(1-skill/110),travel=d*(1-miss*.28)+(r1*scatter*(putt?Math.min(4,d*.22):Math.min(19,d*.13)));
  const heading=plan.angle+timing*miss*(putt?.10:.19)+r2*scatter*(putt?.18:.18);
  const windScale=putt||club.id==='chip'?0:d/95;
  const end=point(ball.x+Math.cos(heading)*Math.max(.05,travel)+hole.wind.x*windScale,ball.y+Math.sin(heading)*Math.max(.05,travel)+hole.wind.y*windScale);
  const endLie=lieAt(hole,end);
  const tapIn=putt&&distance(ball,hole.pin)<=.85&&distance(targetFromPlan(ball,profile,lie,plan),hole.pin)<=.45&&Math.abs(timing)<=window;
  const holed=tapIn||(endLie==='green'&&distance(end,hole.pin)<=(putt?.37:.28));
  const penalty=endLie==='water'||endLie==='out'?1:0;
  return {from:{...ball},landing:holed?{...hole.pin}:end,ball:holed?{...hole.pin}:penalty?{...ball}:end,lie:holed?'holed':penalty?lie:endLie,landingLie:endLie,holed,penalty,club:club.id,timing:round(timing),quality:Math.abs(timing)<=window?'Pure strike':Math.abs(timing)<.65?'Fair strike':'Mishit',remaining:holed?0:round(distance(penalty?ball:end,hole.pin))};
}
function newHole(index){return {index,ball:{...HOLES[index].tee},strokes:0,shots:[],holed:false,pickedUp:false}}
function applyShot(hs,profile,seed,plan,timing,source){
  if(hs.holed||hs.pickedUp)throw Error('Hole complete');
  const result=resolveShot({hole:HOLES[hs.index],ball:hs.ball,profile,plan,timing,seed,stroke:hs.shots.length});
  const count=Math.min(MAX_STROKES,hs.strokes+1+result.penalty);
  return {...hs,ball:result.ball,strokes:count,shots:[...hs.shots,{...result,source,stroke:hs.strokes+1}],holed:result.holed,pickedUp:!result.holed&&count>=MAX_STROKES};
}
function botShot(hs,profile,seed){
  const h=HOLES[hs.index],lie=lieAt(h,hs.ball);
  let plan=defaultPlan(h,hs.ball,profile);
  // Simulated player chooses a sensible safe line and aims for the hole on
  // the green. Its execution is imperfect, with the same ability effects.
  const club=CLUBS.find(c=>c.id===plan.club);
  if(lie==='green'&&distance(hs.ball,h.pin)<.85)return applyShot(hs,profile,seed,plan,0,'auto');
  if(club.kind!=='putt'&&club.id!=='chip'){
    const target=targetFromPlan(hs.ball,profile,lie,plan),d=distance(hs.ball,target)/95;
    plan=planShot(h,hs.ball,profile,{x:target.x-h.wind.x*d,y:target.y-h.wind.y*d});
  }
  const error=(rand(seed+'|'+h.id+'|'+hs.shots.length+'|bot-timing')*2-1)*(.80-profile.composure*.0045);
  return applyShot(hs,profile,seed,plan,error,'auto');
}
function finishAuto(hs,profile,seed){while(!hs.holed&&!hs.pickedUp)hs=botShot(hs,profile,seed);return hs}
function makeRivals(seed){
  return RIVALS.map(([id,name,skill])=>{const p={drive:skill,approach:skill,touch:skill,putt:skill,composure:skill};return {id,name,scores:HOLES.map((_,i)=>finishAuto(newHole(i),p,seed+'|'+id).strokes)}});
}
// Featured opportunities are chosen before the round begins — no selection of
// advantageous outcomes. Hole 1 approach, hole 2 tee, hole 3 later approach.
export function momentPrefix(index){return [1,0,2][index]}
function enterHole(state,index){
  let hole=newHole(index);
  if(state.mode==='moments'){
    for(let k=0;k<momentPrefix(index);k++){const proposed=botShot(hole,state.profile,state.seed+'|player');if(proposed.holed||proposed.pickedUp)break;hole=proposed;}
  }
  return {...state,hole,phase:'playing'};
}
export function newRound({mode,profile='rookie',seed='brackenwood-01'}){
  if(!['full','moments'].includes(mode)||!profileById(profile)||typeof seed!=='string'||seed.length>80||!seed)throw Error('Invalid round');
  return enterHole({version:MODEL_VERSION,mode,profile:profileById(profile),seed,rivals:makeRivals(seed),cards:[],phase:'playing'},0);
}
export function playShot(state,plan,timing){
  if(state.phase!=='playing')throw Error('Round not accepting shots');
  let hole=applyShot(state.hole,state.profile,state.seed+'|player',plan,timing,'manual');
  if(state.mode==='moments')hole=finishAuto(hole,state.profile,state.seed+'|player');
  const complete=hole.holed||hole.pickedUp;
  return {...state,hole,phase:complete?'recap':'playing'};
}
export function nextHole(state){
  if(state.phase!=='recap')throw Error('Finish this hole first');
  const cards=[...state.cards,state.hole];
  if(cards.length===HOLES.length)return {...state,cards,phase:'finished'};
  return enterHole({...state,cards},cards.length);
}
export function playedCards(state){return state.phase==='recap'?[...state.cards,state.hole]:state.cards}
export function leaderboard(state){
  const cards=playedCards(state), count=cards.length;
  const entries=[{id:'player',name:'You',scores:cards.map(h=>h.strokes)},...state.rivals.map(r=>({...r,scores:r.scores.slice(0,count)}))];
  const par=HOLES.slice(0,count).reduce((s,h)=>s+h.par,0);
  entries.forEach(r=>{r.total=r.scores.reduce((a,b)=>a+b,0);r.relative=r.total-par});
  entries.sort((a,b)=>a.total-b.total||a.id.localeCompare(b.id));
  return entries.map((r,i)=>({...r,place:count?entries.findIndex(x=>x.total===r.total)+1:null,tied:count>0&&entries.filter(x=>x.total===r.total).length>1}));
}
export function roundSummary(state){const cards=playedCards(state);return{strokes:cards.reduce((s,h)=>s+h.strokes,0),par:HOLES.slice(0,cards.length).reduce((s,h)=>s+h.par,0),manual:cards.flatMap(h=>h.shots).filter(s=>s.source==='manual').length,auto:cards.flatMap(h=>h.shots).filter(s=>s.source==='auto').length,penalties:cards.flatMap(h=>h.shots).reduce((s,h)=>s+h.penalty,0),holes:cards.length}}
export function currentMoment(state){const h=state.hole,lie=lieAt(HOLES[h.index],h.ball);if(lie==='green')return 'The putt';if(lie==='bunker')return 'The recovery';if(lie==='tee')return 'The tee shot';return distance(h.ball,HOLES[h.index].pin)<45?'The short game':'The approach'}
