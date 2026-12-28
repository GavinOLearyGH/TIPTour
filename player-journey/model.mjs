import * as prior from '../training-ground/model.mjs';
import {newJourney,seasonStart,skillSnapshot,captureRound,tournamentFocus} from './insights.mjs';
export * from '../training-ground/model.mjs';
export {roundInsights,seasonGrowth,seasonHighlights,resultHighlights,milestones,ambition} from './insights.mjs';
export const VERSION='0.6E',SAVE_KEY='tiptour.player-journey.v6e';
const keep=c=>({...c,version:VERSION});
export function createGolfer(name,seed){const c=prior.createGolfer(name,seed);return keep({...c,playerJourney:newJourney(c)})}
export function migrate(c){if(c.version===VERSION)return c;const p=c.version===prior.VERSION?c:prior.migrate(c);return keep({...p,playerJourney:newJourney(p,true)})}
export const beginTraining=(c,a,k)=>keep(prior.beginTraining(c,a,k));
export const cancelTraining=c=>keep(prior.cancelTraining(c));
export const completeTraining=c=>keep(prior.completeTraining(c));
export const trainingRelease=(c,i)=>keep(prior.trainingRelease(c,i));
export const reviewTraining=c=>keep(prior.reviewTraining(c));
export const develop=(c,a,k)=>keep(prior.develop(c,a,k));
export const recover=c=>keep(prior.recover(c));
export const buy=(c,id)=>keep(prior.buy(c,id));
export const startPlan=c=>keep(prior.startPlan(c));
export const enhancedRecovery=c=>keep(prior.enhancedRecovery(c));
export const beginEvent=c=>keep(prior.beginEvent(c));
export const roundAction=(c,a)=>keep(prior.roundAction(c,a));
export const decideOpportunity=(c,id,a)=>keep(prior.decideOpportunity(c,id,a));
export const reviewDispatch=(c,id,a)=>keep(prior.reviewDispatch(c,id,a));
export function recordRound(c){
 const r=prior.currentRound(c),next=prior.recordRound(c),j=c.playerJourney;
 const entry=captureRound(r,next.result.id);
 return keep({...next,playerJourney:{...j,rounds:[...j.rounds,entry]}});
}
export function returnHome(c){
 const next=prior.returnHome(c),j=c.playerJourney;
 if(next.phase!=='season')return keep(next);
 const record={...j.start,end:skillSnapshot(next)};
 return keep({...next,playerJourney:{...j,start:null,seasons:[...j.seasons,record]}});
}
export function nextSeason(c,tier=c.tier){
 const next=prior.nextSeason(c,tier);
 return keep({...next,playerJourney:{...c.playerJourney,start:seasonStart(next)}});
}
export function recommendation(c){
 const old=prior.recommendation(c);
 if(old?.reason==='Specialist focus')return old;
 return tournamentFocus(c)??old;
}
