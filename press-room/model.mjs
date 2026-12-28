import * as prior from '../practice-standard/model.mjs';
import {newPress,observeRound,observeSeason,observeInvitation,observePromotion,closeInterview,answerInterview} from './news.mjs';
export * from '../practice-standard/model.mjs';
export {activeAmbition,eventAmbition,resultAmbition,pendingInterview,latestArticle,newsArchive} from './news.mjs';
export const VERSION='0.6G',SAVE_KEY='tiptour.press-room.v6g';
const keep=c=>({...c,version:VERSION});
export function project(c){const {pressRoom,...p}=c;return {...p,version:prior.VERSION}}
export function createGolfer(name,seed){const p=prior.createGolfer(name,seed);return keep({...p,pressRoom:newPress(p)})}
export function migrate(c){if(c.version===VERSION)return c;const p=prior.migrate(c);return keep({...p,pressRoom:newPress(p)})}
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
export const reviewDispatch=(c,id,a)=>keep(prior.reviewDispatch(c,id,a));
export const decideOpportunity=(c,id,a)=>keep(observeInvitation(prior.decideOpportunity(c,id,a),id));
export const recordRound=c=>keep(observeRound(prior.recordRound(c)));
export function returnHome(c){const next=prior.returnHome(closeInterview(c));return keep(next.phase==='season'?observeSeason(next):next)}
export const nextSeason=(c,tier=c.tier)=>keep(observePromotion(c,prior.nextSeason(c,tier)));
export {answerInterview};
