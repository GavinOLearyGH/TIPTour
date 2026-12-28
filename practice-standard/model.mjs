import * as prior from '../career-director/model.mjs';
import * as life from '../golfer-life/life.mjs';
import * as base from '../connection/model.mjs';
import {ensureAmbition} from '../career-director/stories.mjs';
import {outcome} from './facilities.mjs';
export * from '../career-director/model.mjs';
export const VERSION='0.6F.1',SAVE_KEY='tiptour.practice-standard.v6f1';
export const PRACTICE_RULE='gold-only-v1';
const keep=c=>({...c,version:VERSION});
const rule=(c,inheritedTraining)=>({...c,practiceStandard:{version:PRACTICE_RULE,inheritedTraining}});
export const project=c=>{const {practiceStandard,...p}=c;return {...p,version:prior.VERSION}};
export const goldScoring=c=>!c.practiceStandard.inheritedTraining;
export function createGolfer(name,seed){return keep(rule(prior.createGolfer(name,seed),false))}
export function migrate(c){if(c.version===VERSION)return c;const p=c.version===prior.VERSION?c:prior.migrate(c);return keep(rule(p,p.phase==='training'))}
export const beginTraining=(c,a,k)=>keep(rule(prior.beginTraining(c,a,k),false));
export const cancelTraining=c=>keep(rule(prior.cancelTraining(c),false));
export function trainingSummary(c){
 const old=prior.trainingSummary(c);
 if(!goldScoring(c))return old;
 const shots=c.training.releases.map((impact,i)=>outcome(c,i,impact)),points=shots.reduce((n,x)=>n+x.points,0);
 // No floor and no growth from green/amber/red. Retain the original full-session
 // potential, taper, coaching/focus multipliers and ability ceiling.
 const gain=life.round2(Math.min(90-c.skills[c.training.skill],old.max*(points/9)*old.factor));
 return life.trainingBenefit(c,{...old,shots,points,gain,golds:points/3});
}
export function completeTraining(c){
 if(!goldScoring(c))return keep(rule(prior.completeTraining(c),false));
 if(c.phase!=='training'||c.training.releases.length!==3||c.training.reviewed!==2)throw Error('Complete all three practice balls first.');
 const t=c.training,s=trainingSummary(c),p=c.ground.active;
 if(!p)throw Error('No locked practice drill.');
 const full=base.develop({...c,phase:'home'},t.action,t.skill);
 // Keep the compatibility scale of 0–9 (three points per gold); display golds
 // out of three. Prior history is retained verbatim and marked separately.
 const session={action:t.action,skill:t.skill,gain:s.baseGain,performance:{points:s.points,shots:s.shots.map(x=>x.points),standard:PRACTICE_RULE}};
 const name=base.SKILLS.find(k=>k.id===t.skill).name;
 const next={...full,training:null,period:{...full.period,sessions:[...c.period.sessions,session]},developmentSeason:{season:c.season,sessions:c.developmentSeason.sessions+1},news:prior.drillName(p.drill)+' · '+s.golds+'/3 gold strikes · '+name+' +'+s.baseGain+' · '+s.energy+' energy used.'};
 const done=life.applyTrainingBenefit(c,next,s),record={season:c.season,event:c.event,session:done.period.sessions.length,action:t.action,skill:t.skill,drill:p.drill,variants:[...p.variants],points:s.points,standard:PRACTICE_RULE};
 return keep(rule(ensureAmbition({...done,ground:{...c.ground,active:null,inheritedTraining:false,history:[...c.ground.history,record]}}),false));
}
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
export const recordRound=c=>keep(prior.recordRound(c));
export const returnHome=c=>keep(prior.returnHome(c));
export const nextSeason=(c,tier=c.tier)=>keep(prior.nextSeason(c,tier));
