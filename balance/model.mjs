import * as base from '../connection/model.mjs';
import * as prior from '../development/model.mjs';
import * as director from './director.mjs';
import {FACILITIES,LIBRARY_VERSION,recipe,outcome} from './facilities.mjs';
export * from '../development/model.mjs';
export {FACILITIES};
export const VERSION='0.5E.0',SAVE_KEY='tiptour.balance.v5e',REST_GAIN=24;
const r2=n=>Math.round(n*100)/100,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// This is a soft learning/consolidation curve, not a hard training quota.
// Its denominator is season sessions, not the number of calendar events.
export const developmentFactor=count=>count<8?1:count<12 ? .50 : .18;
export const developmentStage=c=>developmentFactor(c.developmentSeason.sessions)===1?'Building ability':developmentFactor(c.developmentSeason.sessions)===.5?'Consolidating · 50% growth':'Maintenance · 18% growth';
export function migrate(c){
 return {...c,version:VERSION,developmentSeason:{season:c.season,sessions:c.period.sessions.length},training:c.training??null};
}
export function createGolfer(name,seed){return migrate(prior.createGolfer(name,seed))}
function countSession(c,next){return {...next,developmentSeason:{season:c.season,sessions:c.developmentSeason.sessions+1}}}
export function recover(c){
 if(!base.available(c,'rest'))throw Error('Recovery already used or energy is full.');
 const energy=Math.min(100,c.energy+REST_GAIN);
 return {...c,energy,period:{...c.period,recovered:true},news:'Rested at the club. Energy +'+(energy-c.energy)+'.'};
}
export function develop(c,action,skill){
 if(skill!=='craft')throw Error('Play the training session to develop this skill.');
 const next=prior.develop(c,action,skill),max=next.period.sessions.at(-1).gain,gain=r2(Math.min(90-c.skills[skill],max*developmentFactor(c.developmentSeason.sessions))),value=r2(c.skills[skill]+gain);
 return countSession(c,{...next,skills:{...c.skills,[skill]:value},period:{...next.period,sessions:[...c.period.sessions,{action,skill,gain}]},news:'Coursecraft +'+gain+' · '+(c.energy-next.energy)+' energy used.'});
}
export function beginTraining(c,action,skill){
 const next=prior.beginTraining(c,action,skill);return {...next,training:{...next.training,libraryVersion:LIBRARY_VERSION,recipe:recipe(c,skill)}};
}
export function trainingSummary(c){
 if(c.phase!=='training')throw Error('No training session.');
 if(!c.training.recipe)return prior.trainingSummary(c); // inherited active V0.5D session
 const t=c.training,shots=t.releases.map((impact,i)=>outcome(c,i,impact)),points=shots.reduce((n,s)=>n+s.points,0);
 const full=base.develop({...c,phase:'home'},t.action,t.skill),max=full.period.sessions.at(-1).gain;
 const factor=developmentFactor(c.developmentSeason.sessions),gain=r2(Math.min(90-c.skills[t.skill],max*(.25+.75*points/9)*factor));
 return {shots,points,gain,max,cost:c.credits-full.credits,energy:c.energy-full.energy,factor};
}
export function completeTraining(c){
 if(c.phase!=='training'||c.training.releases.length!==3||c.training.reviewed!==2)throw Error('Complete all three practice balls first.');
 if(!c.training.recipe)return countSession(c,prior.completeTraining(c));
 const t=c.training,s=trainingSummary(c),next=base.develop({...c,phase:'home'},t.action,t.skill);
 const value=r2(Math.min(90,c.skills[t.skill]+s.gain)),gain=r2(value-c.skills[t.skill]);
 const session={action:t.action,skill:t.skill,gain,performance:{points:s.points,shots:s.shots.map(x=>x.points)}};
 return countSession(c,{...next,training:null,skills:{...c.skills,[t.skill]:value},period:{...next.period,sessions:[...c.period.sessions,session]},news:base.SKILLS.find(k=>k.id===t.skill).name+' +'+gain+' · '+s.points+'/9 points · '+s.energy+' energy used.'});
}
export function nextSeason(c,tier=c.tier){const next=base.nextSeason(c,tier);return {...next,developmentSeason:{season:next.season,sessions:0}}}
export function beginEvent(c){const next=base.beginEvent(c);return {...next,round:{...next.round,directorVersion:director.DIRECTOR_VERSION}}}
export function currentRound(c){
 if(!c.round?.directorVersion)return base.currentRound(c);
 if(c.phase!=='round'||c.round.eventId!==base.activeEvent(c).id||c.round.directorVersion!==director.DIRECTOR_VERSION)throw Error('Invalid directed round');
 return director.replay(base.roundSeed(c),base.profile(c),base.activeEvent(c),c.round.actions);
}
export function roundAction(c,action){
 if(!c.round?.directorVersion)return base.roundAction(c,action);
 director.applyAction(currentRound(c),action);
 return {...c,round:{...c.round,actions:[...c.round.actions,action]}};
}
// Same V0.5C score/award/reputation/economy contract, with the directed round
// as the source of the scorecard. An inherited active round uses the old path.
const points=[100,75,60,48,38,30,24,18],credits=[75,52,40,30,25,20,16,12];
function award(rows,row,table){const tied=rows.filter(r=>r.place===row.place).length;return Math.floor(table.slice(row.place-1,row.place-1+tied).reduce((n,v)=>n+v,0)/tied)}
export function recordRound(c){
 if(!c.round?.directorVersion)return base.recordRound(c);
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
