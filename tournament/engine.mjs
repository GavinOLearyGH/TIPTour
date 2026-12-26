import {HOLES,PAR} from './course.mjs';
import * as s from './shots.mjs';
export {HOLES,PAR};
export {PROFILES,profileById,distance,lieAt,scoreLabel,holeLabel,recommendedPlan,puttingRead,gestureShot,CLUBS,clubOf,carry,availableClubs,clubRange,sweetSpot,planShot} from './shots.mjs';
export const MODEL_VERSION='0.2B.0',MAX_STROKES=10;
const RIVALS=[['r1','Maya Bennett',64,1],['r2','Finn Keane',63,0],['r3','Lena Hart',59,-1],['r4','Rory Quinn',52,1],['r5','Niamh Vale',47,-1],['r6','Cian Doyle',56,0],['r7','Aoife Walsh',67,0]];
const fmt=d=>d<15?Math.round(d*3)+' ft':Math.round(d)+' yd';
function newHole(index){return {index,ball:{...HOLES[index].tee},strokes:0,shots:[],holed:false,pickedUp:false,windows:0,manualInWindow:0}}
export function opportunitySchedule(seed){
 // Seeded stratification guarantees planned windows spread around the course.
 const pick=(list,tag)=>list[Math.floor(s.seedValue(seed,tag)*list.length)];
 const chosen=new Map([[pick([0,1],'early'),'tee'],[pick([2,3,4],'middle'),'approach'],[pick([5,6,7],'late'),'short'],[8,'finish']]);
 const count=4+Math.floor(s.seedValue(seed,'count')*3);
 const extras=Array.from({length:8},(_,i)=>i).filter(i=>!chosen.has(i)).sort((a,b)=>s.seedValue(seed,'extra'+a)-s.seedValue(seed,'extra'+b));
 for(let j=0;j<count-4;j++)chosen.set(extras[j],['approach','short'][j]);
 return Array.from(chosen,([index,type])=>({index,type})).sort((a,b)=>a.index-b.index);
}
function withEvent(state,kind,text,data={}){
 const event={id:state.events.length+1,hole:state.hole.index+1,kind,text,...data};
 return {...state,events:[...state.events,event]};
}
function applyShot(hs,p,seed,plan,timing,source){
 if(hs.holed||hs.pickedUp)throw Error('Hole already complete');
 const r=s.resolveShot({hole:HOLES[hs.index],ball:hs.ball,profile:p,plan,timing,seed,stroke:hs.shots.length});
 const strokes=Math.min(MAX_STROKES,hs.strokes+1+r.penalty);
 return {...hs,ball:r.ball,strokes,shots:[...hs.shots,{...r,source,stroke:hs.strokes+1}],holed:r.holed,pickedUp:!r.holed&&strokes>=MAX_STROKES};
}
function botShot(hs,p,seed){
 const h=HOLES[hs.index],lie=s.lieAt(h,hs.ball),plan=s.botPlan(h,hs.ball,p);
 const timing=lie==='green'&&s.distance(hs.ball,h.pin)<.85?0:(s.seedValue(seed,h.id+'|bot|'+hs.shots.length)*2-1)*(.82-p.composure*.0045);
 return applyShot(hs,p,seed,plan,timing,'auto');
}
function rivalHole(index,skill,seed){
 const p={drive:skill,approach:skill,touch:skill,putt:skill,composure:skill};let h=newHole(index);
 while(!h.holed&&!h.pickedUp)h=botShot(h,p,seed);
 return h.strokes;
}
function syncRivals(state,final=false){
 const n=state.cards.length;
 const rivals=state.rivals.map(r=>{
  const target=final?9:Math.max(0,Math.min(9,n+r.offset));
  const scores=[...r.scores];
  while(scores.length<target)scores.push(rivalHole(scores.length,r.skill,state.seed+'|'+r.id));
  return {...r,scores};
 });
 return {...state,rivals};
}
export const parThrough=n=>HOLES.slice(0,n).reduce((acc,h)=>acc+h.par,0);
export function leaderboard(state){
 const players=[{id:'player',name:'You',scores:state.cards.map(h=>h.strokes)},...state.rivals];
 const rows=players.map(r=>{const thru=r.scores.length,total=r.scores.reduce((a,b)=>a+b,0);return {id:r.id,name:r.name,thru,total,relative:total-parThrough(thru)}});
 rows.sort((a,b)=>Number(b.thru>0)-Number(a.thru>0)||a.relative-b.relative||b.thru-a.thru||a.id.localeCompare(b.id));
 return rows.map(r=>({...r,place:r.thru?rows.findIndex(a=>a.thru&&a.relative===r.relative)+1:null,tied:r.thru>0&&rows.filter(a=>a.thru&&a.relative===r.relative).length>1}));
}
export const placeLabel=r=>r?.place?(r.tied?'T':'')+r.place:'—';
export function summary(state){
 const cards=state.cards;
 return {thru:cards.length,strokes:cards.reduce((n,h)=>n+h.strokes,0),par:parThrough(cards.length),manual:cards.flatMap(h=>h.shots).filter(q=>q.source==='manual').length,auto:cards.flatMap(h=>h.shots).filter(q=>q.source==='auto').length,windows:cards.reduce((n,h)=>n+h.windows,0),penalties:cards.flatMap(h=>h.shots).reduce((n,q)=>n+q.penalty,0)};
}
export function newTournament({seed='brackenwood-1',profile='rookie'}={}){
 if(typeof seed!=='string'||!seed||seed.length>80||!s.profileById(profile))throw Error('Invalid tournament');
 let state={version:MODEL_VERSION,seed,profile:s.profileById(profile),schedule:opportunitySchedule(seed),hole:newHole(0),cards:[],rivals:RIVALS.map(([id,name,skill,offset])=>({id,name,skill,offset,scores:[]})),phase:'broadcast',events:[]};
 state=withEvent(state,'start','The opening group is under way at Brackenwood. Your round is about to begin.');
 return withEvent(state,'hole-start','Hole 1 · '+HOLES[0].name+' · Par '+HOLES[0].par+'. '+HOLES[0].description);
}
export function situation(state){
 const hs=state.hole,h=HOLES[hs.index],lie=s.lieAt(h,hs.ball),d=s.distance(hs.ball,h.pin);
 const previous=hs.shots.at(-1),next=hs.strokes+1;
 if(lie==='green'){
  const label=next<h.par?'A birdie opportunity':next===h.par?'A putt to save par':'Limit the damage';
  return {type:'putt',title:next<h.par-1?'An eagle opportunity':label,body:fmt(d)+' to the cup. '+(next<h.par?'Make it to gain '+(h.par-next)+' on par.':next===h.par?'This is for par.':'Try to finish the hole without another dropped shot.')};
 }
 if(previous?.penalty||lie==='bunker'||lie==='rough')return {type:'recovery',title:previous?.penalty?'Back in play':lie==='bunker'?'A bunker recovery':'A difficult lie',body:(previous?.penalty?'A penalty has been added. ':lie==='bunker'?'The sand limits your club choice. ':'The rough reduces carry. ')+fmt(d)+' to the pin.'};
 if(lie==='tee')return {type:'tee',title:'Take the tee shot',body:h.description+' Choose the safe line or aim aggressively.'};
 if(d<=65)return {type:'short',title:'Around the green',body:fmt(d)+' to the pin. Judge your landing area.'};
 return {type:'approach',title:'The approach',body:fmt(d)+' to the pin. Choose a safe landing area or attack the flag.'};
}
function shouldIntervene(state){
 const hs=state.hole,entry=state.schedule.find(x=>x.index===hs.index);
 if(!entry||hs.windows||hs.holed||hs.pickedUp)return false;
 const h=HOLES[hs.index],lie=s.lieAt(h,hs.ball),d=s.distance(hs.ball,h.pin);
 if(entry.type==='tee')return hs.strokes===0;
 if(entry.type==='approach')return hs.shots.length>=1;
 if(entry.type==='short')return lie==='green'||lie==='bunker'||hs.shots.length>=1&&d<=65||hs.shots.length>=3;
 return lie==='green'||lie==='bunker'||hs.shots.length>=3;
}
function openOpportunity(state,follow=false){
 const context=situation(state),hole={...state.hole,windows:state.hole.windows+(follow?0:1),manualInWindow:follow?state.hole.manualInWindow:0};
 return withEvent({...state,hole,phase:'opportunity',context},follow?'follow-up':'opportunity',context.title+'. '+context.body,{type:context.type});
}
function shotText(shot,manual){
 const actor=manual?'Your shot':'Your golfer';
 if(shot.penalty)return actor+' finds '+(shot.landingLie==='water'?'water':'out of bounds')+'. One penalty; replay from the previous lie.';
 if(shot.holed)return manual?'In the cup!':shot.club==='putter'?'The putt is holed.':'The shot goes in!';
 if(shot.lie==='green')return actor+' '+(manual?'finishes':'finds the green')+' '+fmt(shot.remaining)+' from the cup.';
 return actor+' '+(manual?'finishes in':'plays into')+' '+(shot.lie==='fairway'?'the fairway':shot.lie==='rough'?'the rough':shot.lie==='bunker'?'a bunker':'the teeing area')+' · '+fmt(shot.remaining)+' left.';
}
function addShot(state,hole,manual){
 const shot=hole.shots.at(-1),club=s.CLUBS.find(c=>c.id===shot.club).name;
 return withEvent({...state,hole,phase:'broadcast',context:null},manual?'manual-shot':'simulated-shot',(manual?shot.quality+' · ':club+' · ')+shotText(shot,manual),{shot});
}
function finishHole(state){
 const h=state.hole,cards=[...state.cards,h],course=HOLES[h.index],before=leaderboard(state).find(r=>r.id==='player');
 let next=syncRivals({...state,cards,phase:'between'},cards.length===9);
 const after=leaderboard(next).find(r=>r.id==='player'),leader=leaderboard(next)[0],change=before.place?before.place-after.place:0;
 const label=h.pickedUp?'Picked up at '+MAX_STROKES:s.holeLabel(h.strokes,course.par);
 const lead=after.place===1?'You '+(after.tied?'share':'hold')+' the lead.':Math.abs(after.relative-leader.relative)+' off the lead. '+leader.name+' leads at '+s.scoreLabel(leader.relative,0)+' through '+leader.thru+'.';
 next=withEvent(next,'hole-score','Hole '+(h.index+1)+' · '+label+' ('+h.strokes+'). '+s.scoreLabel(after.relative,0)+' through '+cards.length+'. '+(change>0?'Up '+change+' position'+(change===1?'':'s')+'. ':change<0?'Down '+(-change)+' position'+(change===-1?'':'s')+'. ':'')+lead);
 return next;
}
export function advance(state){
 if(state.phase==='finished'||state.phase==='opportunity')return state;
 if(state.phase==='between'){
  if(state.cards.length===9)return withEvent({...state,phase:'finished'},'finish','All cards are in. '+placeLabel(leaderboard(state).find(r=>r.id==='player'))+' is your final position.');
  const h=newHole(state.cards.length),next={...state,hole:h,phase:'broadcast'};
  return withEvent(next,'hole-start','Hole '+(h.index+1)+' · '+HOLES[h.index].name+' · Par '+HOLES[h.index].par+'. '+HOLES[h.index].description);
 }
 if(state.hole.holed||state.hole.pickedUp)return finishHole(state);
 if(shouldIntervene(state))return openOpportunity(state);
 const hole=botShot(state.hole,state.profile,state.seed+'|player');
 return addShot(state,hole,false);
}
export function playOpportunity(state,plan,timing){
 if(state.phase!=='opportunity')throw Error('No active opportunity');
 const hole=applyShot(state.hole,state.profile,state.seed+'|player',plan,timing,'manual');hole.manualInWindow++;
 let next=addShot(state,hole,true);
 // One earned follow-up at most, and only from the actual result of the manual
 // shot: a makeable putt or a genuine recovery, never a chosen future outcome.
 if(!hole.holed&&!hole.pickedUp&&hole.manualInWindow===1){
  const shot=hole.shots.at(-1);
  if(shot.penalty||shot.lie==='bunker'||shot.lie==='green'&&shot.remaining<=5){
   next={...next,pendingFollow:true};
  }
 }
 return next;
}
export function tick(state){
 if(state.phase==='broadcast'&&state.pendingFollow){
  const next={...state,pendingFollow:false};return openOpportunity(next,true);
 }
 return advance(state);
}
