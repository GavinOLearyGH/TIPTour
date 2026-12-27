import * as base from '../connection/model.mjs';
import * as previous from '../season-rhythm/model.mjs';
import {STRIKE_VERSION} from './precision.mjs';
import {outcome} from './facilities.mjs';
import {developmentFactor} from '../balance/model.mjs';
import {advanceJournal,closeOpportunityDispatch} from './journal.mjs';
import {tables,award,qualifies,outrightWins,seasonStakes} from './scoring.mjs';
import * as director from './director.mjs';
import {calendarFor,activeEvent,isCollection,isSeason,SEASON_WORLD} from './world.mjs';
export * from '../season-rhythm/model.mjs';
export {outrightWins,qualifies,seasonStakes};
export {calendarFor,activeEvent} from './world.mjs';
export {recentForm,performance,competitors,pendingDispatch,reviewDispatch} from './journal.mjs';
export const VERSION='0.6A.4',SAVE_KEY='tiptour.sweet-spot.v6a4';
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
export function profile(c){return {...previous.profile(c),strikeSkills:{...c.skills}}}
export function beginTraining(c,action,skill){
 const next=previous.beginTraining(c,action,skill);
 return {...next,training:{...next.training,strikeVersion:STRIKE_VERSION}};
}
export function trainingSummary(c){
 if(c.training?.strikeVersion!==STRIKE_VERSION)return previous.trainingSummary(c);
 if(c.phase!=='training')throw Error('No training session.');
 const t=c.training,shots=t.releases.map((impact,i)=>outcome(c,i,impact)),points=shots.reduce((n,s)=>n+s.points,0);
 const full=base.develop({...c,phase:'home'},t.action,t.skill),max=full.period.sessions.at(-1).gain;
 const factor=developmentFactor(c.developmentSeason.sessions),gain=Math.round(Math.min(90-c.skills[t.skill],max*(.25+.75*points/9)*factor)*100)/100;
 return {shots,points,gain,max,cost:c.credits-full.credits,energy:c.energy-full.energy,factor};
}
export function completeTraining(c){
 if(c.training?.strikeVersion!==STRIKE_VERSION)return keepVersion(previous.completeTraining(c));
 if(c.phase!=='training'||c.training.releases.length!==3||c.training.reviewed!==2)throw Error('Complete all three practice balls first.');
 const t=c.training,s=trainingSummary(c),next=base.develop({...c,phase:'home'},t.action,t.skill);
 const value=Math.round(Math.min(90,c.skills[t.skill]+s.gain)*100)/100,gain=Math.round((value-c.skills[t.skill])*100)/100;
 const session={action:t.action,skill:t.skill,gain,performance:{points:s.points,shots:s.shots.map(x=>x.points)}};
 return {...next,training:null,skills:{...c.skills,[t.skill]:value},period:{...next.period,sessions:[...c.period.sessions,session]},developmentSeason:{season:c.season,sessions:c.developmentSeason.sessions+1},news:base.SKILLS.find(k=>k.id===t.skill).name+' +'+gain+' · '+s.points+'/9 points · '+s.energy+' energy used.'};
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
