import * as base from '../connection/model.mjs';
import * as previous from '../broadcast/model.mjs';
import * as director from './director.mjs';
import {calendarFor,activeEvent,LEGACY_WORLD,REGIONAL_WORLD} from './world.mjs';
import {advanceJournal,closeOpportunityDispatch} from './journal.mjs';
export * from '../broadcast/model.mjs';
export {calendarFor,activeEvent} from './world.mjs';
export {recentForm,performance,competitors,pendingDispatch,reviewDispatch} from './journal.mjs';
export const VERSION='0.6A.0',SAVE_KEY='tiptour.regional.v6a';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function migrate(c){
 const career=c.version===previous.VERSION?c:previous.migrate(c);
 // Explicit copy: only an unstarted regional season can use the new schedule.
 // Any ongoing season (including active training/rounds) keeps its pinned calendar.
 const adopt=career.tier==='regional'&&career.phase==='home'&&career.event===0&&!career.results.some(r=>r.season===career.season);
 const schedules=Array.from({length:career.season},(_,i)=>({season:i+1,tier:career.seasons.find(s=>s.season===i+1)?.tier??career.tier,worldVersion:adopt&&i+1===career.season?REGIONAL_WORLD:LEGACY_WORLD}));
 return {...career,version:VERSION,worldVersion:schedules.at(-1).worldVersion,schedules};
}
export function createGolfer(name,seed){return migrate(previous.createGolfer(name,seed))}
export function beginEvent(c){
 if(c.worldVersion!==REGIONAL_WORLD)return previous.beginEvent(c);
 if(c.phase!=='home')throw Error('Review the current event first.');
 return {...c,phase:'round',round:{eventId:activeEvent(c).id,actions:[],directorVersion:director.DIRECTOR_VERSION},news:'Tournament in progress. Resume whenever you are ready.'};
}
export function currentRound(c){
 if(c.worldVersion!==REGIONAL_WORLD)return previous.currentRound(c);
 if(c.phase!=='round'||c.round.eventId!==activeEvent(c).id||c.round.directorVersion!==director.DIRECTOR_VERSION)throw Error('Invalid regional round');
 return director.replay(base.roundSeed(c),base.profile(c),activeEvent(c),c.round.actions);
}
export function roundAction(c,action){
 if(c.worldVersion!==REGIONAL_WORLD)return previous.roundAction(c,action);
 director.applyAction(currentRound(c),action);
 return {...c,round:{...c.round,actions:[...c.round.actions,action]}};
}
// Final score, points, credits, reputation and opportunities use the previous
// exact scoring contract after every competitor card has been revealed.
const points=[100,75,60,48,38,30,24,18],credits=[75,52,40,30,25,20,16,12];
function award(rows,row,table){const tied=rows.filter(r=>r.place===row.place).length;return Math.floor(table.slice(row.place-1,row.place-1+tied).reduce((n,v)=>n+v,0)/tied)}
export function recordRound(c){
 if(c.worldVersion!==REGIONAL_WORLD)return previous.recordRound(c);
 const r=currentRound(c);if(r.phase!=='finished')throw Error('Round not complete.');
 const event=activeEvent(c),board=director.board(r),p=board.find(x=>x.id==='player'),rep=p.place===1?5:p.place<=3?3:1;
 const result={id:c.season+'-'+c.event,season:c.season,index:c.event,event:event.name,eventId:event.id,week:event.week,location:event.location,tier:c.tier,place:p.place,tied:p.tied,score:p.relative,points:award(board,p,points),credits:award(board,p,credits),reputation:rep,board:board.map(({card,position,score,...row})=>({...row,points:award(board,row,points)})),card:r.card.map((strokes,i)=>({hole:i+1,holeId:r.course[i].id,par:r.course[i].par,strokes})),simulated:false,manual:r.shots.filter(s=>s.source==='manual').length,worldVersion:c.worldVersion};
 if(c.results.some(x=>x.id===result.id))throw Error('Event already recorded.');
 const active=c.opportunities.find(o=>o.kind==='challenge'&&o.status==='accepted'&&o.season===c.season&&o.event===c.event);
 const reward=active&&p.place<=5?base.CHALLENGE_REWARD:0;
 const opportunities=active?c.opportunities.map(o=>o.id===active.id?{...o,status:reward?'completed':'failed',reward,place:p.place}:o):c.opportunities;
 if(active)result.opportunity={id:active.id,title:active.title,reward,success:reward>0};
 const energy=clamp(c.energy-12,15,100),results=[...c.results,result],level=base.careerLevel({...c,results}).level,oldLevel=base.careerLevel(c).level;
 const news=level>oldLevel?'Career level '+level+' reached.'+(level===3||level===5?' New equipment available!':' Keep building your career.'):p.place===1&&!c.results.some(r=>r.place===1)?'Your first victory! Brackenwood is celebrating.':p.place<=3&&!c.results.some(r=>r.place<=3)?'Your first top-three finish! Your club is taking notice.':p.place===1?'A first-class finish. Your club is celebrating.':p.place<=3?'A strong finish. Your coach is encouraged.':'Your latest card is recorded. Build consistency in training.';
 return {...c,phase:'result',round:null,result,results,opportunities,credits:c.credits+result.credits+reward,energy,reputation:Math.min(100,c.reputation+rep),news};
}

export function decideOpportunity(c,id,accept){
 if(c.worldVersion!==REGIONAL_WORLD)return previous.decideOpportunity(c,id,accept);
 const o=base.offers(c).find(x=>x.id===id);
 if(c.phase!=='home'||!o||typeof accept!=='boolean'||accept&&!o.available)throw Error('This opportunity is not available.');
 const entry={id,kind:o.kind,title:o.title,season:c.season,event:c.event,status:accept?'accepted':'declined'};
 c=closeOpportunityDispatch(c,id);
 if(!accept)return {...c,opportunities:[...c.opportunities,entry],news:o.title+' declined. Your tour continues.'};
 if(o.kind==='challenge')return {...c,opportunities:[...c.opportunities,entry],news:'Club challenge accepted. Finish top five next event for '+base.CHALLENGE_REWARD+' credits.'};
 const e={...activeEvent(c),name:o.title,tier:'regional',pressure:'championship',field:activeEvent(c).field+(c.tier==='regional'?4:0)};
 const r=director.autoRound(c.seed+'|optional|'+id+'|'+c.tier,base.profile(c),e);
 const board=director.board(r),p=board.find(x=>x.id==='player'),prize=award(board,p,[130,105,90,75,65,45,30,20]);
 const rep=p.place<=3?3:1;
 Object.assign(entry,{status:'completed',place:p.place,tied:p.tied,score:p.relative,prize,cost:base.INVITE_COST,energy:base.INVITE_ENERGY,reputation:Math.min(100-c.reputation,rep)});
 return {...c,opportunities:[...c.opportunities,entry],credits:c.credits-base.INVITE_COST+prize,energy:c.energy-base.INVITE_ENERGY,reputation:Math.min(100,c.reputation+rep),news:o.title+' complete. '+(p.tied?'T':'')+p.place+' · '+prize+' credits in prize money.'};
}

export function returnHome(c){
 if(c.phase!=='result')throw Error('No tournament result to review.');
 if(c.event===calendarFor(c).length-1){
  const p=base.standings(c).find(r=>r.id==='player'),summary={season:c.season,tier:c.tier,rank:p.rank,wins:p.wins,points:p.points,ability:base.ability(c),credits:c.credits,promoted:c.tier==='local'&&(p.rank<=3||p.wins>=2)};
  return advanceJournal({...c,phase:'season',result:null,seasons:[...c.seasons,summary]});
 }
 const next={...c,phase:'home',result:null,event:c.event+1,period:{sessions:[],recovered:false}};
 return advanceJournal(next,base.offers(next));
}
export function nextSeason(c,tier=c.tier){
 if(c.phase!=='season'||!['local','regional'].includes(tier)||c.tier==='regional'&&tier!=='regional'||tier==='regional'&&c.tier==='local'&&!c.seasons.at(-1)?.promoted)throw Error('This season option is not available.');
 const worldVersion=tier==='regional'?REGIONAL_WORLD:LEGACY_WORLD;
 const next={...c,phase:'home',season:c.season+1,event:0,tier,worldVersion,schedules:[...c.schedules,{season:c.season+1,tier,worldVersion}],energy:Math.max(85,c.energy),period:{sessions:[],recovered:false},developmentSeason:{season:c.season+1,sessions:0},news:tier==='regional'&&c.tier==='local'?'Your regional invitation opens a new twelve-event circuit.':tier==='regional'?'A new Regional Series begins. Three venues await.':'A new season begins. Keep building your career.'};
 return advanceJournal(next,base.offers(next));
}
