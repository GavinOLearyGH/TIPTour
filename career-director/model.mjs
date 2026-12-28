import * as prior from '../player-journey/model.mjs';
import {newDirector,ensureAmbition,observeRound,observeSeason,reviewStory} from './stories.mjs';
export * from '../player-journey/model.mjs';
export {featuredRival,currentAmbition,ambitionHistory,pendingUpdate as pendingDispatch,journalHistory,storySpeaker,seasonStorySummary} from './stories.mjs';
export const VERSION='0.6F',SAVE_KEY='tiptour.career-director.v6f';
const keep=c=>({...c,version:VERSION});
export function createGolfer(name,seed){const p=prior.createGolfer(name,seed);return keep(ensureAmbition({...p,careerDirector:newDirector(p)}))}
export function migrate(c){if(c.version===VERSION)return c;const p=c.version===prior.VERSION?c:prior.migrate(c);return keep(ensureAmbition({...p,careerDirector:newDirector(p)}))}
export const beginTraining=(c,a,k)=>keep(prior.beginTraining(c,a,k));
export const cancelTraining=c=>keep(ensureAmbition(prior.cancelTraining(c)));
export const completeTraining=c=>keep(ensureAmbition(prior.completeTraining(c)));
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
export const reviewDispatch=(c,id,a)=>keep(id.startsWith('career-')?reviewStory(c,id,a):prior.reviewDispatch(c,id,a));
export function recordRound(c){return keep(observeRound(c,prior.recordRound(c)))}
export function returnHome(c){return keep(ensureAmbition(prior.returnHome(c)))}
export function nextSeason(c,tier=c.tier){return keep(ensureAmbition(observeSeason(c,prior.nextSeason(c,tier))))}
