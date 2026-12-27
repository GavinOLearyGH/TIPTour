import * as base from '../connection/model.mjs';
import * as previous from '../tournament-director/model.mjs';
import {advanceJournal,closeOpportunityDispatch} from './journal.mjs';
import {tables,award,qualifies,outrightWins,seasonStakes} from './scoring.mjs';
import * as director from './director.mjs';
import {calendarFor,activeEvent,isCollection,isSeason,SEASON_WORLD} from './world.mjs';
export * from '../tournament-director/model.mjs';
export {outrightWins,qualifies,seasonStakes};
export {calendarFor,activeEvent} from './world.mjs';
export {recentForm,performance,competitors,pendingDispatch,reviewDispatch} from './journal.mjs';
export const VERSION='0.6A.3',SAVE_KEY='tiptour.season-rhythm.v6a3';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Copy the collection career byte-for-byte except its top-level version.
// An active saved round keeps its original Director version and action log.
export function migrate(c){if(c.version===VERSION)return c;const x=c.version===previous.VERSION?c:previous.migrate(c);return {...x,version:VERSION}}
export function createGolfer(name,seed){const c=migrate(previous.createGolfer(name,seed));return {...c,worldVersion:SEASON_WORLD,schedules:[{season:1,tier:'local',worldVersion:SEASON_WORLD}]}}
const current=c=>c.round?.directorVersion===director.DIRECTOR_VERSION;
const keepVersion=c=>({...c,version:VERSION});
const modern=e=>isCollection(e.worldVersion)||isSeason(e.worldVersion);
const stakes=c=>seasonStakes(c,activeEvent(c));
// Freshness above 80 no longer outperforms meaningful development. Retain
// fatigue below 80; amplify earned skill gains modestly, not raw starting skill.
// Only new season calendars use this profile, preserving every old replay.
export function profile(c){
 const p=base.profile(c);if(!isSeason(activeEvent(c).worldVersion))return p;
 const starter={drive:44,approach:42,touch:45,putt:48,craft:32},fresh=Math.max(0,c.energy-80)*.13;
 const r2=x=>Math.round(x*100)/100;
 for(const k of ['drive','approach','touch','putt'])p[k]=r2(clamp(p[k]-fresh+Math.max(0,c.skills[k]-starter[k])*.65,22,92));
 p.composure=r2(clamp(p.composure-fresh+Math.max(0,c.skills.craft-starter.craft)*.65,25,90));
 return p;
}

export function beginEvent(c){
 if(!modern(activeEvent(c)))return keepVersion(previous.beginEvent(c));
 if(c.phase!=='home')throw Error('Review the current event first.');
 return {...c,phase:'round',round:{eventId:activeEvent(c).id,actions:[],directorVersion:director.DIRECTOR_VERSION},news:'Tournament in progress. Resume whenever you are ready.'};
}
export function currentRound(c){
 if(!current(c))return previous.currentRound(c);
 if(c.phase!=='round'||c.round.eventId!==activeEvent(c).id||!modern(activeEvent(c)))throw Error('Invalid tournament round');
 return director.replay(base.roundSeed(c),profile(c),activeEvent(c),c.round.actions,c.round.directorVersion,stakes(c));
}
export function roundAction(c,action){
 if(!current(c))return keepVersion(previous.roundAction(c,action));
 director.applyAction(currentRound(c),action);
 return {...c,round:{...c.round,actions:[...c.round.actions,action]}};
}
// Final score, points, credits, reputation and opportunities use the previous
// exact scoring contract after every competitor card has been revealed.

export function recordRound(c){
 if(!current(c))return keepVersion(previous.recordRound(c));
 const r=currentRound(c);if(r.phase!=='finished')throw Error('Round not complete.');
 const event=activeEvent(c),board=director.board(r),p=board.find(x=>x.id==='player'),rep=p.place===1?5:p.place<=3?3:1,{points,credits}=tables(event);
 const result={id:c.season+'-'+c.event,season:c.season,index:c.event,event:event.name,eventId:event.id,week:event.week,location:event.location,tier:c.tier,place:p.place,tied:p.tied,score:p.relative,points:award(board,p,points),credits:award(board,p,credits),reputation:rep,board:board.map(({card,position,score,...row})=>({...row,points:award(board,row,points)})),card:r.card.map((strokes,i)=>({hole:i+1,holeId:r.course[i].id,par:r.course[i].par,strokes})),simulated:false,manual:r.shots.filter(s=>s.source==='manual').length,worldVersion:event.worldVersion,directorVersion:director.DIRECTOR_VERSION};
 if(c.results.some(x=>x.id===result.id))throw Error('Event already recorded.');
 const active=c.opportunities.find(o=>o.kind==='challenge'&&o.status==='accepted'&&o.season===c.season&&o.event===c.event);
 const reward=active&&p.place<=5?base.CHALLENGE_REWARD:0;
 const opportunities=active?c.opportunities.map(o=>o.id===active.id?{...o,status:reward?'completed':'failed',reward,place:p.place}:o):c.opportunities;
 if(active)result.opportunity={id:active.id,title:active.title,reward,success:reward>0};
 const energy=clamp(c.energy-12,15,100),results=[...c.results,result],level=base.careerLevel({...c,results}).level,oldLevel=base.careerLevel(c).level;
 const news=level>oldLevel?'Career level '+level+' reached.'+(level===3||level===5?' New equipment available!':' Keep building your career.'):p.place===1&&!p.tied&&!c.results.some(r=>r.place===1&&!r.tied)?'Your first outright victory! Brackenwood is celebrating.':p.place<=3&&!c.results.some(r=>r.place<=3)?'Your first top-three finish! Your club is taking notice.':p.place===1?(p.tied?'A share of first place.':'An outright victory. Your club is celebrating.'):p.place<=3?'A strong finish. Your coach is encouraged.':'Your latest card is recorded. Build consistency in training.';
 return {...c,phase:'result',round:null,result,results,opportunities,credits:c.credits+result.credits+reward,energy,reputation:Math.min(100,c.reputation+rep),news};
}


export function decideOpportunity(c,id,accept){
 if(!isSeason(activeEvent(c).worldVersion))return keepVersion(previous.decideOpportunity(c,id,accept));
 const o=base.offers(c).find(x=>x.id===id);
 if(c.phase!=='home'||!o||typeof accept!=='boolean'||accept&&!o.available)throw Error('This opportunity is not available.');
 const entry={id,kind:o.kind,title:o.title,season:c.season,event:c.event,status:accept?'accepted':'declined'};
 c=closeOpportunityDispatch(c,id);
 if(!accept)return {...c,opportunities:[...c.opportunities,entry],news:o.title+' declined. Your tour continues.'};
 if(o.kind==='challenge')return {...c,opportunities:[...c.opportunities,entry],news:'Club challenge accepted. Finish top five next event for '+base.CHALLENGE_REWARD+' credits.'};
 const e={...activeEvent(c),name:o.title,tier:'regional',pressure:'championship',field:activeEvent(c).field+(c.tier==='regional'?4:0)};
 const r=director.autoRound(c.seed+'|optional|'+id+'|'+c.tier,profile(c),e);
 const board=director.board(r),p=board.find(x=>x.id==='player'),prize=award(board,p,[130,105,90,75,65,45,30,20]),rep=p.place<=3?3:1;
 Object.assign(entry,{status:'completed',place:p.place,tied:p.tied,score:p.relative,prize,cost:base.INVITE_COST,energy:base.INVITE_ENERGY,reputation:Math.min(100-c.reputation,rep)});
 return {...c,opportunities:[...c.opportunities,entry],credits:c.credits-base.INVITE_COST+prize,energy:c.energy-base.INVITE_ENERGY,reputation:Math.min(100,c.reputation+rep),news:o.title+' complete. '+(p.tied?'T':'')+p.place+' · '+prize+' credits in prize money.'};
}
export function returnHome(c){
 if(c.phase!=='result')throw Error('No tournament result to review.');
 if(c.event===calendarFor(c).length-1){
  const p=base.standings(c).find(r=>r.id==='player'),summary={season:c.season,tier:c.tier,rank:p.rank,wins:p.wins,points:p.points,ability:base.ability(c),credits:c.credits,promoted:qualifies(c),...(isSeason(c.worldVersion)?{outrightWins:outrightWins(c)}:{})};
  return advanceJournal({...c,phase:'season',result:null,seasons:[...c.seasons,summary]});
 }
 const next={...c,phase:'home',result:null,event:c.event+1,period:{sessions:[],recovered:false}};
 return advanceJournal(next,base.offers(next));
}
export function nextSeason(c,tier=c.tier){
 if(c.phase!=='season'||!['local','regional'].includes(tier)||c.tier==='regional'&&tier!=='regional'||tier==='regional'&&c.tier==='local'&&!c.seasons.at(-1)?.promoted)throw Error('This season option is not available.');
 const next={...c,phase:'home',season:c.season+1,event:0,tier,worldVersion:SEASON_WORLD,schedules:[...c.schedules,{season:c.season+1,tier,worldVersion:SEASON_WORLD}],energy:Math.max(85,c.energy),period:{sessions:[],recovered:false},developmentSeason:{season:c.season+1,sessions:0},news:tier==='regional'&&c.tier==='local'?'Your regional invitation opens a new twelve-event circuit.':tier==='regional'?'A new Regional Series begins. Eight venues await.':'A new season begins. Keep building your career.'};
 return advanceJournal(next,base.offers(next));
}
export function milestones(c){return base.milestones(c).map(x=>x.id==='qualification'?{...x,detail:isSeason(c.worldVersion)?'Finish a club season top three or win twice outright.':'Finish a club season top three or earn two first-place finishes.'}:x.id==='win'?{...x,title:'First-place finish',detail:'Finish first, outright or shared, in a scheduled tournament.'}:x)}
export function ambition(c){return milestones(c).slice(0,7).find(x=>!x.achieved)??base.ambition(c)}
export function journey(c){return base.journey(c).map(x=>x.title==='Regional amateur'&&x.status==='Next'?{...x,detail:isSeason(c.worldVersion)?'Top 3 in season or 2 outright wins':'Top 3 in season or 2 first-place finishes'}:x)}
