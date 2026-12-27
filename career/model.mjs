import {CALENDAR,eventAt} from './calendar.mjs';
import * as round from './round.mjs';
export const VERSION='0.3A.0',SAVE_KEY='tiptour.career.v3a';
export const SKILLS=['drive','approach','touch','putt'];
export const SKILL_NAMES={drive:'Long game',approach:'Approach',touch:'Short game',putt:'Putting'};
export const STARTS={beginner:{drive:44,approach:42,touch:45,putt:48},club:{drive:50,approach:48,touch:46,putt:44},short:{drive:42,approach:44,touch:51,putt:50}};
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),r2=v=>Math.round(v*100)/100;
export const ability=c=>Math.round(SKILLS.reduce((n,k)=>n+c.skills[k],0)/4);
export const activeEvent=c=>eventAt(c.event,c.tier);
export const readyLabel=n=>n>=80?'Fresh':n>=58?'Ready':n>=35?'Tired':'Fatigued';
export function createCareer(name,background='beginner',seed='career-1'){
 name=String(name).trim();
 if(!name||name.length>24||!STARTS[background]||typeof seed!=='string'||seed.length>64||!seed)throw Error('Choose a valid golfer name and background.');
 return {version:VERSION,seed,name,background,skills:{...STARTS[background]},readiness:90,credits:250,reputation:0,season:1,event:0,tier:'local',phase:'home',prep:null,results:[],seasons:[],round:null,result:null};
}
export function profile(c){
 const condition=(c.readiness-80)*.13;
 const skills=Object.fromEntries(SKILLS.map(k=>[k,r2(clamp(c.skills[k]+condition,22,92))]));
 return {...skills,composure:r2(clamp(ability(c)+condition+c.reputation*.06,25,90)),id:'career',name:c.name};
}
export function prepare(c,kind,skill='putt'){
 if(c.phase!=='home'||c.prep)throw Error('Preparation already completed.');
 if(!['practice','rest','coaching'].includes(kind)||!SKILLS.includes(skill))throw Error('Choose preparation.');
 const next={...c,skills:{...c.skills},prep:{kind,skill,gain:0,credits:0}};
 if(kind==='rest'){next.readiness=clamp(c.readiness+32,0,100);next.prep.gain=next.readiness-c.readiness;return next}
 if(kind==='coaching'&&c.credits<65)throw Error('Not enough credits for coaching.');
 const boost=kind==='coaching'?2.8:1.75,condition=.55+c.readiness*.0045;
 next.skills[skill]=r2(Math.min(90,c.skills[skill]+boost*condition*Math.max(.22,(95-c.skills[skill])/52)));
 next.prep.gain=r2(next.skills[skill]-c.skills[skill]);next.readiness=clamp(c.readiness-(kind==='coaching'?12:15),25,100);
 if(kind==='coaching'){next.credits-=65;next.prep.credits=-65}return next;
}
export function enter(c){
 if(c.phase!=='home'||c.event>=CALENDAR.length)throw Error('Cannot enter this event.');
 const event=activeEvent(c),seed=c.seed+'|s'+c.season+'|e'+c.event+'|'+c.tier;
 return {...c,phase:'round',round:round.newTournament({seed,profile:profile(c),event,tier:c.tier})};
}
const points=[100,75,60,48,38,30,24,18],credits=[65,45,35,25,20,15,12,10];
function award(rows,row,table){const tied=rows.filter(r=>r.place===row.place).length;return Math.floor(table.slice(row.place-1,row.place-1+tied).reduce((n,v)=>n+v,0)/tied)}
export function settle(c){
 if(c.phase!=='round'||c.round?.phase!=='finished')throw Error('Round not complete or already settled.');
 const board=round.leaderboard(c.round),p=board.find(x=>x.id==='player'),sum=round.summary(c.round);
 const result={id:c.season+'-'+c.event,season:c.season,index:c.event,event:c.round.event.name,tier:c.tier,board:board.map(r=>({...r,points:award(board,r,points)})),score:p.relative,place:p.place,tied:p.tied,credits:award(board,p,credits),points:award(board,p,points),card:c.round.cards.map((h,i)=>({hole:i+1,par:c.round.course[i].par,strokes:h.strokes})),manual:sum.manual,windows:sum.windows,penalties:sum.penalties,types:c.round.events.filter(e=>e.kind==='opportunity'||e.kind==='follow-up').map(e=>e.type),reputation:p.place===1?5:p.place<=3?3:1};
 if(c.results.some(x=>x.id===result.id))throw Error('Event already recorded.');
 return {...c,phase:'result',result,results:[...c.results,result],credits:c.credits+result.credits,reputation:Math.min(100,c.reputation+result.reputation),readiness:clamp(c.readiness-18+10,25,100),round:null};
}
export function tick(c){if(c.phase!=='round')return c;const next=round.tick(c.round);return next.phase==='finished'?settle({...c,round:next}):{...c,round:next}}
export function play(c,plan,timing,input=null){if(c.phase!=='round')throw Error('No round in progress');return {...c,round:round.playOpportunity(c.round,plan,timing,input)}}
export function standings(c,season=c.season){
 const rows=new Map();
 for(const e of c.results.filter(x=>x.season===season))for(const r of e.board){
  const prior=rows.get(r.id)||{id:r.id,name:r.name,points:0,wins:0,strokes:0,events:0};
  rows.set(r.id,{...prior,points:prior.points+r.points,wins:prior.wins+(r.place===1?1:0),strokes:prior.strokes+r.total,events:prior.events+1});
 }
 if(!rows.has('player'))rows.set('player',{id:'player',name:'You',points:0,wins:0,strokes:0,events:0});
 const sorted=[...rows.values()].sort((a,b)=>b.points-a.points||b.wins-a.wins||a.strokes-b.strokes||a.id.localeCompare(b.id));
 return sorted.map((r,i)=>({...r,rank:i+1}));
}
export function continueCareer(c){
 if(c.phase!=='result')throw Error('No result to continue.');
 if(c.event===CALENDAR.length-1){
  const table=standings(c),p=table.find(r=>r.id==='player'),summary={season:c.season,tier:c.tier,rank:p.rank,wins:p.wins,points:p.points,ability:ability(c),credits:c.credits,promoted:c.tier==='local'&&(p.rank<=3||p.wins>=2)};
  return {...c,phase:'season',seasons:[...c.seasons,summary],result:null};
 }
 return {...c,phase:'home',event:c.event+1,prep:null,result:null};
}
export function nextSeason(c,tier=c.tier){
 if(c.phase!=='season'||!['local','regional'].includes(tier))throw Error('No completed season.');
 if(tier==='regional'&&c.tier==='local'&&!c.seasons.at(-1)?.promoted)throw Error('Regional invitation not yet earned.');
 return {...c,season:c.season+1,event:0,tier,phase:'home',prep:null,readiness:Math.max(90,c.readiness),result:null};
}
export const records=c=>({events:c.results.length,wins:c.results.filter(r=>r.place===1).length,top3:c.results.filter(r=>r.place<=3).length,earnings:c.results.reduce((n,r)=>n+r.credits,0),best:c.results.length?Math.min(...c.results.map(r=>r.score)):null});
