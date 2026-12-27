// V0.6B changes only the career ladder and newly scheduled upper-tier fields.
import * as base from '../connection/model.mjs';
import * as previous from '../sweet-spot/model.mjs';
import {advanceJournal,closeOpportunityDispatch} from './journal.mjs';
import {tables,award,qualifies,outrightWins,seasonStakes} from './scoring.mjs';
import * as director from './director.mjs';
import {calendarFor,activeEvent,isLadder,isSeason,SEASON_WORLD,LADDER_WORLD,TIERS,playableTiers,nextTier,tierLabel} from './world.mjs';
export * from '../sweet-spot/model.mjs';
export {outrightWins,qualifies,seasonStakes,calendarFor,activeEvent,tierLabel};
export {recentForm,performance,competitors,pendingDispatch,reviewDispatch} from './journal.mjs';
export const VERSION='0.6B',SAVE_KEY='tiptour.career-ladder.v6b';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),keepVersion=c=>({...c,version:VERSION});
export function migrate(c){return c.version===VERSION?c:keepVersion(c.version===previous.VERSION?c:previous.migrate(c))}
export function createGolfer(name,seed){return migrate(previous.createGolfer(name,seed))}
const current=c=>c.round?.directorVersion===director.DIRECTOR_VERSION;
export function profile(c){
 if(!isLadder(c.worldVersion))return previous.profile(c);
 // The existing profile calculation only needs the season rule generation.
 const schedule={season:c.season,tier:'regional',worldVersion:SEASON_WORLD};
 return previous.profile({...c,tier:'regional',worldVersion:SEASON_WORLD,schedules:[...c.schedules.slice(0,-1),schedule]});
}
export function completeTraining(c){return keepVersion(previous.completeTraining(c))}
export function beginEvent(c){
 if(!isLadder(activeEvent(c).worldVersion))return keepVersion(previous.beginEvent(c));
 if(c.phase!=='home')throw Error('Review the current event first.');
 return {...c,phase:'round',round:{eventId:activeEvent(c).id,actions:[],directorVersion:director.DIRECTOR_VERSION},news:'Tournament in progress. Resume whenever you are ready.'};
}
export function currentRound(c){
 if(!current(c))return previous.currentRound(c);
 const e=activeEvent(c);
 if(c.phase!=='round'||c.round.eventId!==e.id||!isLadder(e.worldVersion))throw Error('Invalid ladder round');
 return director.replay(base.roundSeed(c),profile(c),e,c.round.actions,c.round.directorVersion,seasonStakes(c,e));
}
export function roundAction(c,action){
 if(!current(c))return keepVersion(previous.roundAction(c,action));
 director.applyAction(currentRound(c),action);
 return {...c,round:{...c.round,actions:[...c.round.actions,action]}};
}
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

export function offers(c){
 return base.offers(c).map(o=>c.tier==='elite'&&o.kind==='invite'?{...o,title:'Elite Players Invitational'}:o);
}
export function decideOpportunity(c,id,accept){
 if(!isLadder(c.worldVersion))return keepVersion(previous.decideOpportunity(c,id,accept));
 const o=offers(c).find(x=>x.id===id);
 if(c.phase!=='home'||!o||typeof accept!=='boolean'||accept&&!o.available)throw Error('This opportunity is not available.');
 const entry={id,kind:o.kind,title:o.title,season:c.season,event:c.event,status:accept?'accepted':'declined'};
 c=closeOpportunityDispatch(c,id);
 if(!accept)return {...c,opportunities:[...c.opportunities,entry],news:o.title+' declined. Your tour continues.'};
 if(o.kind==='challenge')return {...c,opportunities:[...c.opportunities,entry],news:'Club challenge accepted. Finish top five next event for '+base.CHALLENGE_REWARD+' credits.'};
 const e={...activeEvent(c),name:o.title,pressure:'championship',field:activeEvent(c).field+4};
 const r=director.autoRound(c.seed+'|optional|'+id+'|'+c.tier,profile(c),e),board=director.board(r),p=board.find(x=>x.id==='player'),prize=award(board,p,[130,105,90,75,65,45,30,20]),rep=p.place<=3?3:1;
 Object.assign(entry,{status:'completed',place:p.place,tied:p.tied,score:p.relative,prize,cost:base.INVITE_COST,energy:base.INVITE_ENERGY,reputation:Math.min(100-c.reputation,rep)});
 return {...c,opportunities:[...c.opportunities,entry],credits:c.credits-base.INVITE_COST+prize,energy:c.energy-base.INVITE_ENERGY,reputation:Math.min(100,c.reputation+rep),news:o.title+' complete. '+(p.tied?'T':'')+p.place+' · '+prize+' credits in prize money.'};
}
export function returnHome(c){
 if(!isLadder(c.worldVersion))return keepVersion(previous.returnHome(c));
 if(c.phase!=='result')throw Error('No tournament result to review.');
 if(c.event===calendarFor(c).length-1){
  const p=base.standings(c).find(r=>r.id==='player'),summary={season:c.season,tier:c.tier,rank:p.rank,wins:p.wins,points:p.points,ability:base.ability(c),credits:c.credits,promoted:qualifies(c),outrightWins:outrightWins(c)};
  return advanceJournal({...c,phase:'season',result:null,seasons:[...c.seasons,summary]});
 }
 const next={...c,phase:'home',result:null,event:c.event+1,period:{sessions:[],recovered:false}};
 return advanceJournal(next,offers(next));
}
export function nextSeason(c,tier=c.tier){
 const next=nextTier(c.tier),earned=c.seasons.at(-1)?.promoted&&qualifies(c);
 if(c.phase!=='season'||!playableTiers.includes(tier)||tier!==c.tier&&(tier!==next||!earned))throw Error('This season option is not available.');
 if(tier==='local')return keepVersion(previous.nextSeason(c,tier));
 const n={...c,phase:'home',season:c.season+1,event:0,tier,worldVersion:LADDER_WORLD,schedules:[...c.schedules,{season:c.season+1,tier,worldVersion:LADDER_WORLD}],energy:Math.max(85,c.energy),period:{sessions:[],recovered:false},developmentSeason:{season:c.season+1,sessions:0},news:tier!==c.tier?'Your '+tierLabel(tier)+' invitation opens a new twelve-event circuit.':'A new '+tierLabel(tier)+' season begins.'};
 return advanceJournal(n,offers(n));
}
export function qualification(c){
 const p=base.standings(c).find(r=>r.id==='player'),wins=outrightWins(c),played=c.results.filter(r=>r.season===c.season).length;
 if(c.tier==='elite')return {title:'Elite championship',detail:'Challenge for the season title. The Development Tour is a future release.',rank:p.rank,wins,played,goal:null};
 if(c.tier==='regional'&&!isLadder(c.worldVersion))return {title:'Elite qualification',detail:'The current calendar is preserved. Elite qualification begins next season.',rank:p.rank,wins,played,goal:null};
 const local=c.tier==='local',legacy=local&&!isSeason(c.worldVersion),rule=local?(legacy?'Top three overall or two first-place finishes.':'Top three overall or two outright wins.'):'Top two overall, or top four with two outright wins.';
 return {title:local?'Regional qualification':'Elite qualification',detail:rule,rank:p.rank,wins,played,goal:local?'regional':'elite'};
}
export function nextInvitation(c){const t=nextTier(c.tier);return c.phase==='season'&&playableTiers.includes(t)&&c.seasons.at(-1)?.promoted&&qualifies(c)?t:null}
export function milestones(c){
 const rows=previous.milestones(c).map(x=>x.id==='qualification'?{...x,achieved:c.seasons.some(s=>s.tier==='local'&&s.promoted)}:x.id==='season'?{...x,detail:'Finish a complete scheduled season.'}:x);
 return [...rows,
 {id:'regional-title',title:'Regional champion',detail:'Finish first in the Regional Series standings.',achieved:c.seasons.some(s=>s.tier==='regional'&&s.rank===1)},
 {id:'elite-qualification',title:'Elite qualification',detail:'Top two overall, or top four with two outright wins, in an eligible regional season.',achieved:c.seasons.some(s=>s.tier==='regional'&&s.promoted)},
 {id:'elite-debut',title:'Elite amateur debut',detail:'Complete an Elite Amateur tournament.',achieved:c.results.some(r=>r.tier==='elite')},
 {id:'elite-title',title:'Elite amateur champion',detail:'Finish first in the Elite Amateur Series standings.',achieved:c.seasons.some(s=>s.tier==='elite'&&s.rank===1)}];
}
export function ambition(c){
 const ms=milestones(c);
 const ids=c.tier==='local'?['debut','top5','podium','win','season','qualification']:c.tier==='regional'?['regional','elite-qualification','regional-title']:['elite-debut','elite-title'];
 return ids.map(id=>ms.find(x=>x.id===id)).find(x=>x&&!x.achieved)??{id:'chapter',title:c.tier==='elite'?'Build your elite career':'Build your competitive record',detail:c.tier==='elite'?'Win tournaments and establish your legacy while the Development Tour is prepared.':'Keep competing and developing your golfer.',achieved:false};
}
export function journey(c){
 const i=TIERS.findIndex(t=>t.id===c.tier);
 return TIERS.map((t,j)=>({title:t.name,status:j<i?'Completed':j===i?'Current':j===i+1&&t.playable?(nextInvitation(c)===t.id?'Earned':'Next'):t.playable?'Locked':'Future',detail:j===i?qualification(c).detail:t.id==='regional'?'Top three or two outright wins':t.id==='elite'?'Top two or top four with two outright wins':t.playable?'Eight-event home club series':'Not yet playable'}));
}
