import * as prior from '../golfer-life/model.mjs';
import * as life from '../golfer-life/life.mjs';
import * as base from '../connection/model.mjs';
import {developmentFactor} from '../balance/model.mjs';
import {outcome} from './drills.mjs';
import {newGround,selectDrill,drillName} from './training-director.mjs';
export * from '../golfer-life/model.mjs';
export {DRILLS,drillsFor} from './drills.mjs';
export {selectDrill,recommendation,drillName} from './training-director.mjs';
export const VERSION='0.6D',SAVE_KEY='tiptour.training-ground.v6d';
const keep=c=>({...c,version:VERSION});
export function migrate(c){if(c.version===VERSION)return c;const p=c.version===prior.VERSION?c:prior.migrate(c);return keep({...p,ground:newGround(p)})}
export function createGolfer(name,seed){return migrate(prior.createGolfer(name,seed))}
export function beginTraining(c,action,skill){const p=selectDrill(c,skill),next=prior.beginTraining(c,action,skill);return keep({...next,ground:{...c.ground,active:p,inheritedTraining:false}})}
const clear=c=>({...c.ground,active:null,inheritedTraining:false});
export function cancelTraining(c){return keep({...prior.cancelTraining(c),ground:clear(c)})}
export function trainingSummary(c){
 if(!c.ground.active)return prior.trainingSummary(c);
 if(c.phase!=='training')throw Error('No training session.');
 const t=c.training,shots=t.releases.map((impact,i)=>outcome(c,i,impact)),points=shots.reduce((n,s)=>n+s.points,0);
 // The V0.6B/C earned gain, costs, season taper and relationship bonuses
 // are unchanged. Only the three actual drill outcomes supply the points.
 const full=base.develop({...c,phase:'home'},t.action,t.skill),max=full.period.sessions.at(-1).gain,factor=developmentFactor(c.developmentSeason.sessions);
 const gain=life.round2(Math.min(90-c.skills[t.skill],max*(.25+.75*points/9)*factor));
 return life.trainingBenefit(c,{shots,points,gain,max,cost:c.credits-full.credits,energy:c.energy-full.energy,factor});
}
export function completeTraining(c){
 if(!c.ground.active)return keep({...prior.completeTraining(c),ground:clear(c)});
 if(c.phase!=='training'||c.training.releases.length!==3||c.training.reviewed!==2)throw Error('Complete all three practice balls first.');
 const t=c.training,s=trainingSummary(c),full=base.develop({...c,phase:'home'},t.action,t.skill),p=c.ground.active;
 const session={action:t.action,skill:t.skill,gain:s.baseGain,performance:{points:s.points,shots:s.shots.map(x=>x.points)}};
 const next={...full,training:null,period:{...full.period,sessions:[...c.period.sessions,session]},developmentSeason:{season:c.season,sessions:c.developmentSeason.sessions+1},news:drillName(p.drill)+' · '+base.SKILLS.find(k=>k.id===t.skill).name+' +'+s.baseGain+' · '+s.points+'/9 points · '+s.energy+' energy used.'};
 const done=life.applyTrainingBenefit(c,next,s),record={season:c.season,event:c.event,session:done.period.sessions.length,action:t.action,skill:t.skill,drill:p.drill,variants:[...p.variants],points:s.points};
 return keep({...done,ground:{...clear(c),history:[...c.ground.history,record]}});
}
export const startPlan=c=>keep(prior.startPlan(c));
export const enhancedRecovery=c=>keep(prior.enhancedRecovery(c));
export const beginEvent=c=>keep(prior.beginEvent(c));
export const roundAction=(c,a)=>keep(prior.roundAction(c,a));
export const recordRound=c=>keep(prior.recordRound(c));
export const returnHome=c=>keep(prior.returnHome(c));
export const nextSeason=(c,tier=c.tier)=>keep(prior.nextSeason(c,tier));
export const decideOpportunity=(c,id,accept)=>keep(prior.decideOpportunity(c,id,accept));
