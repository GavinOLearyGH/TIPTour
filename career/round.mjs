// Independent V0.3A round orchestration; imports unchanged shot and commentary primitives.
import {HOLES,PAR} from '../tournament/course.mjs';
import {eventCourse} from './calendar.mjs';
import * as s from '../impact/shots.mjs';
import {shotComment,situationText,rivalNews} from '../impact/commentary.mjs';
export {HOLES,PAR};
export {PROFILES,profileById,distance,lieAt,scoreLabel,holeLabel,recommendedPlan,puttingRead,CLUBS,clubOf,carry,availableClubs,clubRange,sweetSpot,planShot,chooseClub,swingSpec,executeInput,impactAt,powerAt,impactWindow,flightDurations,flightPhase,nominalTotal} from '../impact/shots.mjs';
export const MODEL_VERSION='0.3A.0',MAX_STROKES=10;
const RIVALS=[['r1','Maya Bennett',64,1],['r2','Finn Keane',63,0],['r3','Lena Hart',59,-1],['r4','Rory Quinn',52,1],['r5','Niamh Vale',47,-1],['r6','Cian Doyle',56,0],['r7','Aoife Walsh',67,0]];
const fmt=d=>d<15?Math.round(d*3)+' ft':Math.round(d)+' yd';
function newHole(course,index){return {index,ball:{...course[index].tee},strokes:0,shots:[],holed:false,pickedUp:false,windows:0,manualInWindow:0}}
export function opportunitySchedule(seed){
 // Choose real pre-stroke windows across a round, with no compulsory tee or finish.
 const pick=(list,tag)=>list[Math.floor(s.seedValue(seed,tag)*list.length)];
 const choices=['tee','approach','short'];
 const chosen=new Map([[pick([0,1,2],'early'),pick(choices,'early-kind')],[pick([3,4,5],'middle'),pick(['approach','short'],'middle-kind')],[pick([6,7,8],'late'),'short']]);
 if(s.seedValue(seed,'extra')>.66){const unused=Array.from({length:9},(_,i)=>i).filter(i=>!chosen.has(i));chosen.set(pick(unused,'extra-hole'),pick(choices,'extra-kind'))}
 return Array.from(chosen,([index,type])=>({index,type})).sort((a,b)=>a.index-b.index);
}
function withEvent(state,kind,text,data={}){
 const event={id:state.events.length+1,hole:state.hole.index+1,kind,text,...data};
 return {...state,events:[...state.events,event]};
}
function applyShot(course,hs,p,seed,plan,timing,source,input=null){
 if(hs.holed||hs.pickedUp)throw Error('Hole already complete');
 const r=s.resolveShot({hole:course[hs.index],ball:hs.ball,profile:p,plan,timing,seed,stroke:hs.shots.length});
 const strokes=Math.min(MAX_STROKES,hs.strokes+1+r.penalty);
 return {...hs,ball:r.ball,strokes,shots:[...hs.shots,{...r,source,stroke:hs.strokes+1,power:plan.power,input}],holed:r.holed,pickedUp:!r.holed&&strokes>=MAX_STROKES};
}
function botShot(course,hs,p,seed){
 const h=course[hs.index],lie=s.lieAt(h,hs.ball),plan=s.botPlan(h,hs.ball,p);
 const timing=lie==='green'&&s.distance(hs.ball,h.pin)<.85?0:(s.seedValue(seed,h.id+'|bot|'+hs.shots.length)*2-1)*(.82-p.composure*.0045);
 return applyShot(course,hs,p,seed,plan,timing,'auto');
}
function rivalHole(course,index,skill,seed){
 const p={drive:skill,approach:skill,touch:skill,putt:skill,composure:skill};let h=newHole(course,index);
 while(!h.holed&&!h.pickedUp)h=botShot(course,h,p,seed);
 return h.strokes;
}
function syncRivals(state,final=false){
 const n=state.cards.length;
 const rivals=state.rivals.map(r=>{
  const target=final?9:Math.max(0,Math.min(9,n+r.offset));
  const scores=[...r.scores];
  while(scores.length<target)scores.push(rivalHole(state.course,scores.length,r.skill,state.seed+'|'+r.id));
  return {...r,scores};
 });
 return {...state,rivals};
}
export const parThrough=(n,course=HOLES)=>course.slice(0,n).reduce((acc,h)=>acc+h.par,0);
export function leaderboard(state){
 const players=[{id:'player',name:'You',scores:state.cards.map(h=>h.strokes)},...state.rivals];
 const rows=players.map(r=>{const thru=r.scores.length,total=r.scores.reduce((a,b)=>a+b,0);return {id:r.id,name:r.name,thru,total,relative:total-parThrough(thru,state.course)}});
 rows.sort((a,b)=>Number(b.thru>0)-Number(a.thru>0)||a.relative-b.relative||b.thru-a.thru||a.id.localeCompare(b.id));
 return rows.map(r=>({...r,place:r.thru?rows.findIndex(a=>a.thru&&a.relative===r.relative)+1:null,tied:r.thru>0&&rows.filter(a=>a.thru&&a.relative===r.relative).length>1}));
}
export const placeLabel=r=>r?.place?(r.tied?'T':'')+r.place:'—';
export function summary(state){
 const cards=state.cards;
 return {thru:cards.length,strokes:cards.reduce((n,h)=>n+h.strokes,0),par:parThrough(cards.length,state.course),manual:cards.flatMap(h=>h.shots).filter(q=>q.source==='manual').length,auto:cards.flatMap(h=>h.shots).filter(q=>q.source==='auto').length,windows:cards.reduce((n,h)=>n+h.windows,0),penalties:cards.flatMap(h=>h.shots).reduce((n,q)=>n+q.penalty,0)};
}
export function newTournament({seed,profile,event,tier='local'}){
 if(typeof seed!=='string'||!seed||seed.length>120||!profile||!event)throw Error('Invalid tournament');
 const course=eventCourse(event,seed),skills=tier==='regional'?[72,68,64,59,55,62,75]:[54,51,49,43,40,47,57];
 let state={version:MODEL_VERSION,seed,profile,course,event,tier,schedule:opportunitySchedule(seed),hole:newHole(course,0),cards:[],rivals:RIVALS.map(([id,name,skill,offset],i)=>({id,name:tier==='regional'?['Orla Flynn','Jack Mercer','Tara Blake','Owen Reid','Sophie Byrne','Dara Nolan','Evan Shaw'][i]:name,skill:skills[i]+event.field,offset,scores:[]})),phase:'broadcast',events:[]};
 state=withEvent(state,'start',event.name+'. '+event.conditions+'. Your round is about to begin.');
 return withEvent(state,'hole-start','Hole 1 · '+course[0].name+' · Par '+course[0].par+'. '+course[0].description);
}
export function situation(state){
 const rows=leaderboard(state),player=rows.find(r=>r.id==='player'),leader=rows.find(r=>r.thru);
 return situationText({state,h:state.course[state.hole.index],player,leader});
}
function shouldIntervene(state){
 const hs=state.hole,entry=state.schedule.find(x=>x.index===hs.index);
 if(!entry||hs.windows||hs.holed||hs.pickedUp)return false;
 const h=state.course[hs.index],lie=s.lieAt(h,hs.ball),d=s.distance(hs.ball,h.pin);
 if(entry.type==='tee')return hs.strokes===0;
 if(entry.type==='approach')return hs.shots.length>=1;
 if(entry.type==='short')return lie==='green'?d>1.2:lie==='bunker'||hs.shots.length>=1&&d<=65||hs.shots.length>=3;
 return lie==='green'||lie==='bunker'||hs.shots.length>=3&&lie!=='green';
}
function openOpportunity(state,follow=false){
 const context=situation(state),hole={...state.hole,windows:state.hole.windows+(follow?0:1),manualInWindow:follow?state.hole.manualInWindow:0};
 return withEvent({...state,hole,phase:'opportunity',context},follow?'follow-up':'opportunity',context.title+'. '+context.body+(context.stakes?' '+context.stakes:''),{type:context.type});
}
function addShot(state,hole,manual){
 const shot=hole.shots.at(-1),club=s.CLUBS.find(c=>c.id===shot.club).name;
 const text=shotComment(state.course[hole.index],shot,manual,hole.strokes);
 return withEvent({...state,hole,phase:'broadcast',context:null},manual?'manual-shot':'simulated-shot',text,{shot,club});
}
function finishHole(state){
 const h=state.hole,cards=[...state.cards,h],course=state.course[h.index],before=leaderboard(state).find(r=>r.id==='player');
 let next=syncRivals({...state,cards,phase:'between'},cards.length===9);
 const after=leaderboard(next).find(r=>r.id==='player'),leader=leaderboard(next)[0],change=before.place?before.place-after.place:0;
 const label=h.pickedUp?'Picked up at '+MAX_STROKES:s.holeLabel(h.strokes,course.par);
 const lead=after.place===1?'You '+(after.tied?'share':'hold')+' the lead.':Math.abs(after.relative-leader.relative)+' off the lead. '+leader.name+' leads at '+s.scoreLabel(leader.relative,0)+' through '+leader.thru+'.';
 const opening=h.strokes<course.par&&!h.pickedUp?label+' at the '+(h.index+1)+'!':h.strokes===course.par?'Par at the '+(h.index+1)+'.':label+' at the '+(h.index+1)+'.';
 next=withEvent(next,'hole-score',opening+' '+(after.relative===0?'Level par':s.scoreLabel(after.relative,0))+' through '+cards.length+'. '+(change>0?'Up '+change+' position'+(change===1?'':'s')+'. ':change<0?'Down '+(-change)+' position'+(change===-1?'':'s')+'. ':'')+lead);
 return {...next,pendingNews:rivalNews(state.rivals,next.rivals,state.course,leaderboard(state),leaderboard(next))};
}
export function advance(state){
 if(state.phase==='finished'||state.phase==='opportunity')return state;
 if(state.phase==='between'){
  if(state.pendingNews){const {text,...data}=state.pendingNews;return withEvent({...state,pendingNews:null},'rival-news',text,data)}
  if(state.cards.length===9)return withEvent({...state,phase:'finished'},'finish','All cards are in. '+placeLabel(leaderboard(state).find(r=>r.id==='player'))+' is your final position.');
  const h=newHole(state.course,state.cards.length),next={...state,hole:h,phase:'broadcast'};
  return withEvent(next,'hole-start','Hole '+(h.index+1)+' · '+state.course[h.index].name+' · Par '+state.course[h.index].par+'. '+state.course[h.index].description);
 }
 if(state.hole.holed||state.hole.pickedUp)return finishHole(state);
 if(shouldIntervene(state))return openOpportunity(state);
 const hole=botShot(state.course,state.hole,state.profile,state.seed+'|player');
 return addShot(state,hole,false);
}
export function playOpportunity(state,plan,timing,input=null){
 if(state.phase!=='opportunity')throw Error('No active opportunity');
 const hole=applyShot(state.course,state.hole,state.profile,state.seed+'|player',plan,timing,'manual',input);hole.manualInWindow++;
 let next=addShot(state,hole,true);
 // One earned follow-up at most, and only from the actual result of the manual
 // shot: a makeable putt or a genuine recovery, never a chosen future outcome.
 if(!hole.holed&&!hole.pickedUp&&hole.manualInWindow===1&&!state.followUsed){
  const shot=hole.shots.at(-1);
  if(shot.penalty||shot.lie==='bunker'||shot.lie==='green'&&shot.remaining>1.3&&shot.remaining<=5){
   next={...next,pendingFollow:true,followUsed:true};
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
