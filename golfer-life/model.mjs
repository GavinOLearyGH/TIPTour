import * as prior from '../career-ladder/model.mjs';
import * as life from './life.mjs';
import {contextualize} from './career-director.mjs';
export * from '../career-ladder/model.mjs';
export {age,ageForSeason,clubLabel,coachLabel,clubSupport,coachBonus,currentPlan,planOffer,seasonSpending,PLAN_USES,PLAN_BONUS,RECOVERY_EXTRA} from './life.mjs';
export const VERSION='0.6C',SAVE_KEY='tiptour.golfer-life.v6c';
const keep=c=>({...c,version:VERSION});
export function migrate(c){if(c.version===VERSION)return c;const p=c.version===prior.VERSION?c:prior.migrate(c);return keep({...p,life:life.newLife(p)})}
export function createGolfer(name,seed){return migrate(prior.createGolfer(name,seed))}
export function startPlan(c){return keep(life.startPlan(c))}
export function recoveryOffer(c){return life.recoveryOffer(c,prior.REST_GAIN)}
export function enhancedRecovery(c){return keep(life.applyRecovery(c,prior.recover(c),prior.REST_GAIN))}
export function beginTraining(c,action,skill){return keep({...prior.beginTraining(c,action,skill),life:{...c.life,inheritedTraining:false}})}
export function cancelTraining(c){return keep({...prior.cancelTraining(c),life:{...c.life,inheritedTraining:false}})}
export function trainingSummary(c){return life.trainingBenefit(c,prior.trainingSummary(c))}
export function completeTraining(c){
 const s=trainingSummary(c),next=prior.completeTraining(c);
 // Imported active sessions retain their exact original gain and announcement.
 if(c.life.inheritedTraining)return keep({...next,life:{...c.life,inheritedTraining:false}});
 return keep(life.applyTrainingBenefit(c,next,s));
}
export function beginEvent(c){return keep(prior.beginEvent(c))}
export function roundAction(c,a){return keep(prior.roundAction(c,a))}
export function recordRound(c){return keep(prior.recordRound(c))}
export function returnHome(c){return keep(contextualize(c,prior.returnHome(c)))}
export function nextSeason(c,tier=c.tier){return keep(contextualize(c,prior.nextSeason(c,tier)))}
export function decideOpportunity(c,id,accept){
 const offer=prior.offers(c).find(o=>o.id===id),next=prior.decideOpportunity(c,id,accept),amount=accept&&offer?.kind==='invite'?life.clubSupport(c.reputation):0;
 if(!amount)return keep(next);
 return keep({...next,credits:next.credits+amount,life:{...c.life,support:[...c.life.support,{season:c.season,event:c.event,id,amount}]},news:next.news+' Club support +'+amount+' credits.'});
}
