// Original TIPTour career-life rules. The underlying course/strike/director
// remain pinned to V0.6B. All prices are virtual credits.
export const LIFE_VERSION='1.0.0';
export const FOCUS_SKILLS=Object.freeze(['drive','approach','touch','putt']);
export const PLAN_USES=4, PLAN_BONUS=.25, RECOVERY_EXTRA=12;
const planPrices=Object.freeze({local:75,regional:125,elite:180});
const recoveryPrices=Object.freeze({local:18,regional:32,elite:48});
export const ageForSeason=season=>15+season;
export const age=c=>ageForSeason(c.season);
export const planPrice=tier=>planPrices[tier];
export const recoveryPrice=tier=>recoveryPrices[tier];
export const coachBonus=coach=>coach>=75?.15:coach>=40?.10:0;
export const clubSupport=reputation=>reputation>=60?15:reputation>=25?10:0;
export const clubLabel=n=>n>=60?'Club ambassador':n>=25?'Established member':'Club member';
export const coachLabel=n=>n>=75?'Established partnership':n>=40?'Trusted coach':n>=20?'Regular coaching':'Getting acquainted';
export const round2=n=>Math.round(n*100)/100;
export function newLife(c){return {version:LIFE_VERSION,since:{season:c.season,event:c.event},inheritedTraining:c.phase==='training',plans:[],recoveries:[],support:[]}}
export const currentPlan=c=>c.life.plans.find(p=>p.season===c.season)??null;
export function recommendedFocus(c){return FOCUS_SKILLS.filter(k=>c.skills[k]<89.5).sort((a,b)=>c.skills[a]-c.skills[b]||FOCUS_SKILLS.indexOf(a)-FOCUS_SKILLS.indexOf(b))[0]??null}
export function planOffer(c){const focus=recommendedFocus(c),cost=planPrice(c.tier),existing=currentPlan(c);return {focus,cost,existing,available:c.phase==='home'&&!existing&&!!focus&&c.credits>=cost}}
export function startPlan(c){
 const offer=planOffer(c);if(!offer.available)throw Error('A specialist plan is not available.');
 const plan={season:c.season,event:c.event,focus:offer.focus,cost:offer.cost,uses:[]};
 return {...c,credits:c.credits-plan.cost,life:{...c.life,plans:[...c.life.plans,plan]},news:'Specialist plan booked. Up to four matching practice or coaching sessions earn 25% more skill gain this season.'};
}
export function trainingBenefit(c,summary){
 const t=c.training,plan=currentPlan(c),eligible=!c.life.inheritedTraining&&FOCUS_SKILLS.includes(t.skill);
 const coach=eligible&&t.action==='coach'?coachBonus(c.coach):0,focus=eligible&&plan?.focus===t.skill&&plan.uses.length<PLAN_USES;
 const gain=round2(Math.min(90-c.skills[t.skill],summary.gain*(1+coach+(focus?PLAN_BONUS:0))));
 return {...summary,gain,baseGain:summary.gain,extra:round2(gain-summary.gain),coachBonus:coach,planUsed:!!focus};
}
export function applyTrainingBenefit(c,next,s){
 const skill=c.training.skill,session={...next.period.sessions.at(-1),gain:s.gain};
 const life={...c.life,inheritedTraining:false,plans:c.life.plans.map(p=>s.planUsed&&p.season===c.season?{...p,uses:[...p.uses,{event:c.event,session:next.period.sessions.length,extra:s.extra}]}:p)};
 return {...next,skills:{...next.skills,[skill]:round2(c.skills[skill]+s.gain)},period:{...next.period,sessions:[...next.period.sessions.slice(0,-1),session]},life,news:s.extra>0?next.news.replace(/\+\d+(?:\.\d+)?(?= ·)/,'+'+s.gain)+' · Includes '+s.extra+' development bonus.':next.news};
}
export function recoveryOffer(c,freeGain){const cost=recoveryPrice(c.tier),gain=Math.min(100-c.energy,freeGain+RECOVERY_EXTRA);return {cost,gain,available:c.phase==='home'&&!c.period.recovered&&gain>freeGain&&c.credits>=cost}}
export function applyRecovery(c,next,freeGain){
 const o=recoveryOffer(c,freeGain);if(!o.available)throw Error('Enhanced recovery is not available.');
 return {...next,credits:c.credits-o.cost,energy:c.energy+o.gain,life:{...c.life,recoveries:[...c.life.recoveries,{season:c.season,event:c.event,cost:o.cost,gain:o.gain}]},news:'Recovery session complete · +'+o.gain+' energy · '+o.cost+' credits.'};
}
export function seasonSpending(c,season=c.season){
 const plans=c.life.plans.filter(x=>x.season===season),recoveries=c.life.recoveries.filter(x=>x.season===season),support=c.life.support.filter(x=>x.season===season);
 return {plans:plans.reduce((n,p)=>n+p.cost,0),recovery:recoveries.reduce((n,p)=>n+p.cost,0),support:support.reduce((n,p)=>n+p.amount,0)};
}
