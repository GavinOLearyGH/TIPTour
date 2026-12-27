import * as base from '../connection/model.mjs';
import * as previous from '../balance/model.mjs';
import * as director from './director.mjs';
import {TEMPO_VERSION} from './facilities.mjs';
export * from '../balance/model.mjs';
export const VERSION='0.5F.0',SAVE_KEY='tiptour.broadcast.v5f';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function migrate(c){
 const career=c.developmentSeason?c:previous.migrate(c);
 return {...career,version:VERSION};
}
export function createGolfer(name,seed){return migrate(previous.createGolfer(name,seed))}
export function beginTraining(c,action,skill){
 const next=previous.beginTraining(c,action,skill);
 return {...next,training:{...next.training,tempoVersion:TEMPO_VERSION}};
}
export function beginEvent(c){const next=previous.beginEvent(c);return {...next,round:{...next.round,directorVersion:director.DIRECTOR_VERSION}}}
export function currentRound(c){
 if(c.round?.directorVersion!==director.DIRECTOR_VERSION)return previous.currentRound(c);
 if(c.phase!=='round'||c.round.eventId!==base.activeEvent(c).id)throw Error('Invalid live round');
 return director.replay(base.roundSeed(c),base.profile(c),base.activeEvent(c),c.round.actions);
}
export function roundAction(c,action){
 if(c.round?.directorVersion!==director.DIRECTOR_VERSION)return previous.roundAction(c,action);
 director.applyAction(currentRound(c),action);
 return {...c,round:{...c.round,actions:[...c.round.actions,action]}};
}
// Final score, points, credits, reputation and opportunities use the previous
// exact scoring contract after every competitor card has been revealed.
const points=[100,75,60,48,38,30,24,18],credits=[75,52,40,30,25,20,16,12];
function award(rows,row,table){const tied=rows.filter(r=>r.place===row.place).length;return Math.floor(table.slice(row.place-1,row.place-1+tied).reduce((n,v)=>n+v,0)/tied)}
export function recordRound(c){
 if(c.round?.directorVersion!==director.DIRECTOR_VERSION)return previous.recordRound(c);
 const r=currentRound(c);if(r.phase!=='finished')throw Error('Round not complete.');
 const event=base.activeEvent(c),board=director.board(r),p=board.find(x=>x.id==='player'),rep=p.place===1?5:p.place<=3?3:1;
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
