import * as base from '../connection/model.mjs';
import {FACILITIES,outcome} from './facilities.mjs';
export * from '../connection/model.mjs';
export {FACILITIES};
export const VERSION='0.5D.0',SAVE_KEY='tiptour.development.v5d';
const r2=n=>Math.round(n*100)/100;
export function migrate(c){return {...c,version:VERSION,training:null}}
export function createGolfer(name,seed){return migrate(base.createGolfer(name,seed))}
export function develop(c,action,skill){if(skill!=='craft')throw Error('Play the training session to develop this skill.');return base.develop(c,action,skill)}
export function beginTraining(c,action,skill){
 if(!Object.hasOwn(FACILITIES,skill)||!base.available(c,action,skill))throw Error('That training session is not available.');
 return {...c,phase:'training',training:{action,skill,releases:[],reviewed:0}};
}
export function cancelTraining(c){
 if(c.phase!=='training'||c.training.releases.length)throw Error('Finish the started session.');
 return {...c,phase:'home',training:null};
}
export function trainingRelease(c,impact){
 const t=c.training;
 if(c.phase!=='training'||t.releases.length!==t.reviewed||t.releases.length>=3||!Number.isFinite(impact)||Math.abs(impact)>1)throw Error('Invalid training release.');
 return {...c,training:{...t,releases:[...t.releases,impact]}};
}
export function reviewTraining(c){
 const t=c.training;
 if(c.phase!=='training'||t.releases.length!==t.reviewed+1||t.releases.length>=3)throw Error('No next practice ball.');
 return {...c,training:{...t,reviewed:t.reviewed+1}};
}
export function trainingSummary(c){
 if(c.phase!=='training')throw Error('No training session.');
 const t=c.training,shots=t.releases.map((impact,i)=>outcome(c,i,impact)),points=shots.reduce((n,s)=>n+s.points,0);
 const full=base.develop({...c,phase:'home'},t.action,t.skill),max=full.period.sessions.at(-1).gain;
 const gain=r2(Math.min(90-c.skills[t.skill],max*(.25+.75*points/9)));
 return {shots,points,gain,max,cost:c.credits-full.credits,energy:c.energy-full.energy};
}
export function completeTraining(c){
 if(c.phase!=='training'||c.training.releases.length!==3||c.training.reviewed!==2)throw Error('Complete all three practice balls first.');
 const t=c.training,s=trainingSummary(c),next=base.develop({...c,phase:'home'},t.action,t.skill);
 const value=r2(Math.min(90,c.skills[t.skill]+s.gain)),gain=r2(value-c.skills[t.skill]);
 const session={action:t.action,skill:t.skill,gain,performance:{points:s.points,shots:s.shots.map(x=>x.points)}};
 return {...next,training:null,skills:{...c.skills,[t.skill]:value},period:{...next.period,sessions:[...c.period.sessions,session]},news:base.SKILLS.find(k=>k.id===t.skill).name+' +'+gain+' · '+s.points+'/9 points · '+s.energy+' energy used.'};
}
